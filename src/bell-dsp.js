/*
 * Bell / bell-dsp.js
 *
 * Offline and live acoustic measurement for Bell. Deliberately dependency-free
 * so it runs in the renderer and in Node tests.
 *
 * What this measures, and why:
 *   - YIN-style F0 with aperiodicity, not a raw peak picker. It survives
 *     creak, room tone and the octave errors that make pitch displays lie.
 *   - HNR from the same periodicity estimate. A voice with a lot of air is not
 *     the same as a voice with a lot of press.
 *   - CPPS from the real cepstrum, the standard robustness check for a
 *     harmonic voice against noise and formant ripple.
 *   - LPC formants (F1/F2) from a Levinson-Durbin fit, relative to the
 *     speaker's own take. This is an estimate, not a clinical measurement.
 *   - Alpha ratio / spectral tilt as a second, independent weight cue.
 *   - Local jitter and shimmer, gated to confidently voiced frames. These are
 *     screening numbers only; a phone mic and a room are not a lab.
 *   - A confidence score and an SNR estimate so the rest of the app can
 *     refuse to present weak evidence as fact.
 *
 * Frames are resampled to 16 kHz for analysis: enough for F0 and the first two
 * formants, cheap enough to run on an ordinary laptop between takes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BellDSP = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EPS = 1e-12;
  function getBellNeural() {
    if (typeof self !== 'undefined' && self.BellNeural) return self.BellNeural;
    if (typeof window !== 'undefined' && window.BellNeural) return window.BellNeural;
    if (typeof require === 'function') {
      try { return require('./bell-neural.js'); } catch (e) { return null; }
    }
    return null;
  }


  // Real-data 3D spectrogram surface builder (32 time cols x 20 log-Hz rows, 120..4500 Hz)
  // plus per-slice tracked F1, F2, and acoustic stress score (heavy weight / clarity dip / F2 drift).
  function buildSpectrogram3d(rawSlices, medF2) {
    if (!rawSlices || !rawSlices.length) return null;
    var COLS = 32;
    var ROWS = 20;
    var grid = new Array(COLS * ROWS);
    var f1Track = new Array(COLS);
    var f2Track = new Array(COLS);
    var stressTrack = new Array(COLS);
    var n = rawSlices.length;
    var refF2 = medF2 || 1750;

    for (var c = 0; c < COLS; c++) {
      var pos = n === 1 ? 0 : (c / (COLS - 1)) * (n - 1);
      var i0 = Math.floor(pos);
      var i1 = Math.min(n - 1, i0 + 1);
      var frac = pos - i0;
      var s0 = rawSlices[i0];
      var s1 = rawSlices[i1];
      for (var r = 0; r < ROWS; r++) {
        var v = s0.bands[r] * (1 - frac) + s1.bands[r] * frac;
        grid[c * ROWS + r] = Math.round(clamp(v, 0, 1) * 1000) / 1000;
      }
      f1Track[c] = s0.f1 && s1.f1 ? Math.round(s0.f1 * (1 - frac) + s1.f1 * frac) : (s0.f1 || s1.f1 || null);
      f2Track[c] = s0.f2 && s1.f2 ? Math.round(s0.f2 * (1 - frac) + s1.f2 * frac) : (s0.f2 || s1.f2 || null);
      var wEst = (s0.weight * (1 - frac) + s1.weight * frac);
      var clEst = (s0.clarity * (1 - frac) + s1.clarity * frac);
      var f2Drop = f2Track[c] ? clamp((refF2 - f2Track[c]) / 650, 0, 1) : 0;
      var wStress = clamp((wEst - 0.58) / 0.34, 0, 1);
      var clStress = clamp((0.68 - clEst) / 0.35, 0, 1);
      var st = clamp(wStress * 0.50 + f2Drop * 0.30 + clStress * 0.20, 0, 1);
      stressTrack[c] = Math.round(st * 1000) / 1000;
    }
    return { cols: COLS, rows: ROWS, fMin: 120, fMax: 4500, grid: grid, f1Track: f1Track, f2Track: f2Track, stressTrack: stressTrack };
  }

  function extract20LogBands(powerSpec, sampleRate) {
    var ROWS = 20;
    var fMin = 120, fMax = 4500;
    var binHz = sampleRate / ((powerSpec.length - 1) * 2);
    var bands = new Float32Array(ROWS);
    var maxDb = -120;
    var rawDb = new Float32Array(ROWS);
    for (var r = 0; r < ROWS; r++) {
      var fa = fMin * Math.pow(fMax / fMin, r / ROWS);
      var fb = fMin * Math.pow(fMax / fMin, (r + 1) / ROWS);
      var k0 = Math.max(1, Math.floor(fa / binHz));
      var k1 = Math.min(powerSpec.length - 1, Math.max(k0, Math.ceil(fb / binHz)));
      var sum = 0;
      for (var k = k0; k <= k1; k++) sum += powerSpec[k];
      var db = 10 * Math.log10(sum / Math.max(1, k1 - k0 + 1) + 1e-10);
      rawDb[r] = db;
      if (db > maxDb) maxDb = db;
    }
    // Dynamic 42 dB range relative to slice peak so formants stand out cleanly in 3D relief
    for (r = 0; r < ROWS; r++) {
      bands[r] = clamp((rawDb[r] - (maxDb - 42)) / 42, 0, 1);
    }
    return bands;
  }

  function powerSpectrum1024(windowedFrame) {
    var spec = spectrumOf(windowedFrame);
    var half = spec.size / 2;
    var pow = new Float64Array(half + 1);
    for (var k = 0; k <= half; k++) {
      pow[k] = spec.re[k] * spec.re[k] + spec.im[k] * spec.im[k];
    }
    return pow;
  }

  var ANALYSIS_SR = 16000;
  var FRAME_SIZE = 640; // 40 ms at 16 kHz
  var HOP_SIZE = 320;
  var MAX_FRAMES = 400;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function median(values) {
    var list = (values || []).filter(isFiniteNumber);
    if (!list.length) return null;
    list.sort(function (a, b) { return a - b; });
    var mid = Math.floor(list.length / 2);
    return list.length % 2 ? list[mid] : (list[mid - 1] + list[mid]) / 2;
  }

  function percentile(values, p) {
    var list = (values || []).filter(isFiniteNumber);
    if (!list.length) return 0;
    list.sort(function (a, b) { return a - b; });
    var index = clamp(p, 0, 1) * (list.length - 1);
    var low = Math.floor(index);
    var high = Math.ceil(index);
    if (low === high) return list[low];
    return list[low] + (list[high] - list[low]) * (index - low);
  }

  function alphaTrimmedWeightedMedian(values, weights) {
    var pairs = [];
    for (var i = 0; i < values.length; i++) {
      if (!isFiniteNumber(values[i])) continue;
      pairs.push({ value: values[i], weight: Math.max(0.0001, Number(weights && weights[i]) || 1) });
    }
    if (!pairs.length) return null;
    pairs.sort(function (a, b) { return a.value - b.value; });
    var cut = Math.floor(pairs.length * 0.1);
    if (pairs.length - cut * 2 >= 3) pairs = pairs.slice(cut, pairs.length - cut);
    var total = pairs.reduce(function (sum, pair) { return sum + pair.weight; }, 0);
    var saw = 0;
    for (var p = 0; p < pairs.length; p++) {
      saw += pairs[p].weight;
      if (saw >= total / 2) return pairs[p].value;
    }
    return pairs[pairs.length - 1].value;
  }

  function centsFromHz(hz, targetHz) {
    if (!(hz > 0) || !(targetHz > 0)) return null;
    return 1200 * Math.log2(hz / targetHz);
  }

  function correlation(a, b) {
    var n = Math.min(a.length, b.length);
    if (n < 4) return null;
    var meanA = 0;
    var meanB = 0;
    for (var i = 0; i < n; i++) { meanA += a[i]; meanB += b[i]; }
    meanA /= n;
    meanB /= n;
    var num = 0;
    var denA = 0;
    var denB = 0;
    for (i = 0; i < n; i++) {
      var da = a[i] - meanA;
      var db = b[i] - meanB;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
    if (denA <= EPS || denB <= EPS) return null;
    return clamp(num / Math.sqrt(denA * denB), -1, 1);
  }

  function resampleSeries(values, count) {
    var n = values.length;
    if (n === 0) return [];
    if (n === 1) return new Array(count).fill(values[0]);
    var out = [];
    for (var i = 0; i < count; i++) {
      var at = (i / Math.max(1, count - 1)) * (n - 1);
      var low = Math.floor(at);
      var high = Math.ceil(at);
      out.push(values[low] + (values[high] - values[low]) * (at - low));
    }
    return out;
  }

  function rms(frame) {
    var sum = 0;
    for (var i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    return Math.sqrt(sum / Math.max(1, frame.length));
  }

  function nextPowerOfTwo(n) {
    var value = 1;
    while (value < n) value <<= 1;
    return value;
  }

  function fft(re, im) {
    var n = re.length;
    if (n <= 1) return;
    if ((n & (n - 1)) !== 0) throw new Error('FFT length must be a power of two');

    for (var i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        var tr = re[i]; re[i] = re[j]; re[j] = tr;
        var ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }

    for (var len = 2; len <= n; len <<= 1) {
      var angle = -2 * Math.PI / len;
      var wRe = Math.cos(angle);
      var wIm = Math.sin(angle);
      for (var start = 0; start < n; start += len) {
        var curRe = 1;
        var curIm = 0;
        for (var k = 0; k < len / 2; k++) {
          var evenIndex = start + k;
          var oddIndex = start + k + len / 2;
          var oddRe = re[oddIndex] * curRe - im[oddIndex] * curIm;
          var oddIm = re[oddIndex] * curIm + im[oddIndex] * curRe;
          re[oddIndex] = re[evenIndex] - oddRe;
          im[oddIndex] = im[evenIndex] - oddIm;
          re[evenIndex] += oddRe;
          im[evenIndex] += oddIm;
          var nextRe = curRe * wRe - curIm * wIm;
          curIm = curRe * wIm + curIm * wRe;
          curRe = nextRe;
        }
      }
    }
  }

  function hann(frame) {
    var out = new Float64Array(frame.length);
    for (var i = 0; i < frame.length; i++) {
      out[i] = frame[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frame.length - 1)));
    }
    return out;
  }

  /*
   * Resample with a three-tap prefilter. For our band of interest this is
   * enough anti-aliasing, and it keeps the conversion deterministic.
   */
  function resample(samples, sourceRate, targetRate) {
    if (!samples || !samples.length) return new Float32Array(0);
    if (sourceRate === targetRate) return Float32Array.from(samples);
    var ratio = sourceRate / targetRate;
    var outLength = Math.max(1, Math.floor(samples.length / ratio));
    var out = new Float32Array(outLength);
    for (var i = 0; i < outLength; i++) {
      var position = i * ratio;
      var index = Math.floor(position);
      var frac = position - index;
      var a = samples[Math.max(0, index - 1)];
      var b = samples[Math.max(0, index)];
      var c = samples[Math.min(samples.length - 1, index + 1)];
      var filtered = (a + b + c) / 3;
      var d = samples[Math.min(samples.length - 1, index + 1)];
      out[i] = filtered + (d - filtered) * frac;
    }
    return out;
  }

  /*
   * YIN: cumulative mean normalized difference, then the first local minimum
   * below threshold. The result carries both the estimate and how confident
   * the estimator is in it.
   */
  function yin(frame, sampleRate, minF0, maxF0) {
    var minFrequency = minF0 || 60;
    var maxFrequency = maxF0 || 500;
    var maxLag = Math.min(Math.floor(sampleRate / minFrequency), Math.floor(frame.length / 2));
    var minLag = Math.max(2, Math.floor(sampleRate / maxFrequency));
    if (maxLag <= minLag + 2) return null;

    var compareLength = frame.length - maxLag;
    if (compareLength < 64) return null;

    var diff = new Float64Array(maxLag + 1);
    for (var lag = 1; lag <= maxLag; lag++) {
      var sum = 0;
      for (var i = 0; i < compareLength; i++) {
        var delta = frame[i] - frame[i + lag];
        sum += delta * delta;
      }
      diff[lag] = sum;
    }

    var cmnd = new Float64Array(maxLag + 1);
    var running = 0;
    cmnd[0] = 1;
    for (lag = 1; lag <= maxLag; lag++) {
      running += diff[lag];
      cmnd[lag] = running > EPS ? (diff[lag] * lag) / running : 1;
    }

    var best = -1;
    var bestValue = Infinity;
    for (lag = minLag; lag <= maxLag; lag++) {
      if (cmnd[lag] < 0.23) {
        while (lag + 1 <= maxLag && cmnd[lag + 1] < cmnd[lag]) lag += 1;
        best = lag;
        bestValue = cmnd[lag];
        break;
      }
    }
    if (best === -1) {
      for (lag = minLag; lag <= maxLag; lag++) {
        if (cmnd[lag] < bestValue) {
          bestValue = cmnd[lag];
          best = lag;
        }
      }
    }
    if (best < 0 || !isFinite(bestValue) || bestValue > 0.62) return null;

    var y0 = cmnd[Math.max(1, best - 1)];
    var y1 = cmnd[best];
    var y2 = cmnd[Math.min(maxLag, best + 1)];
    var denominator = y0 - 2 * y1 + y2;
    var shift = Math.abs(denominator) > EPS ? (0.5 * (y0 - y2)) / denominator : 0;
    shift = clamp(shift, -0.5, 0.5);
    var period = best + shift;
    var f0 = sampleRate / period;
    if (!isFinite(f0) || f0 < minFrequency * 0.85 || f0 > maxFrequency * 1.15) return null;
    // A winner at the longest lag means the real period is longer than the
    // search range; sampleRate / maxLag would invent a voice at the boundary.
    // Room hum, fan tone and DC drift land here, not in the vocal band.
    if (best >= maxLag - 1) return null;

    return {
      f0: f0,
      period: period,
      clarity: clamp(1 - bestValue, 0, 1),
      aperiodicity: clamp(bestValue, 0, 1)
    };
  }

  function pitch(frame, sampleRate) {
    if (!frame || frame.length < 256) return null;
    var data = frame;
    var rate = sampleRate || ANALYSIS_SR;
    if (data.length > 2048) data = data.subarray(data.length - 2048);
    if (rate > 24000) {
      data = resample(data, rate, ANALYSIS_SR);
      rate = ANALYSIS_SR;
    }
    return yin(data, rate, 70, 520);
  }

  function levinson(autocorrelation, order) {
    var a = new Float64Array(order + 1);
    a[0] = 1;
    var error = autocorrelation[0];
    if (!(error > EPS)) return null;

    for (var i = 1; i <= order; i++) {
      var acc = autocorrelation[i];
      for (var j = 1; j < i; j++) acc += a[j] * autocorrelation[i - j];
      var reflection = -acc / error;
      if (!isFinite(reflection)) return null;
      reflection = clamp(reflection, -0.995, 0.995);

      var next = new Float64Array(order + 1);
      next[0] = 1;
      next[i] = reflection;
      for (j = 1; j < i; j++) next[j] = a[j] + reflection * a[i - j];
      a = next;
      error *= 1 - reflection * reflection;
      if (error <= EPS) break;
    }
    return a;
  }

  /* =========================================================================
   * LAYER 1: PRAAT-GRADE ACOUSTIC ENGINE (v1.3.0, offline-v3)
   *   1. Burg LPC (order 12 at 11 kHz) -> Aberth-Ehrlich complex root solver
   *   2. Viterbi dynamic-programming formant tracker (F1, F2, F3) on vowel nuclei
   *   3. Formant Dispersion (Delta-F) & estimated Vocal Tract Length (VTL cm)
   *   4. Iseli-Shuang-Alwan formant-corrected glottal weight (H1*-H2*, H1*-A3*)
   *   5. True 2D time-and-quefrency smoothed CPPS
   * ========================================================================= */

  function lpcFormantsLegacy(frame, sampleRate) {
    if (!frame || frame.length < 256) return null;
    var order = 14;
    var pre = new Float64Array(frame.length);
    pre[0] = frame[0];
    for (var i = 1; i < frame.length; i++) pre[i] = frame[i] - 0.97 * frame[i - 1];
    var windowed = hann(pre);
    var autocorrelation = new Float64Array(order + 1);
    for (var lag = 0; lag <= order; lag++) {
      var sum = 0;
      for (i = 0; i < windowed.length - lag; i++) sum += windowed[i] * windowed[i + lag];
      autocorrelation[lag] = sum;
    }
    if (!(autocorrelation[0] > EPS)) return null;
    var coefficients = levinson(autocorrelation, order);
    if (!coefficients) return null;
    var bins = 256;
    var spectrum = new Float64Array(bins + 1);
    for (var bin = 0; bin <= bins; bin++) {
      var omega = (Math.PI * bin) / bins;
      var re = 0, im = 0;
      for (var p = 0; p <= order; p++) {
        re += coefficients[p] * Math.cos(omega * p);
        im -= coefficients[p] * Math.sin(omega * p);
      }
      spectrum[bin] = 20 * Math.log10(Math.max(Math.sqrt(re * re + im * im), 1e-6));
    }
    var smooth = new Float64Array(bins + 1);
    for (bin = 0; bin <= bins; bin++) {
      var total = 0, count = 0;
      for (var offset = -2; offset <= 2; offset++) {
        var at = bin + offset;
        if (at < 0 || at > bins) continue;
        total += -spectrum[at];
        count += 1;
      }
      smooth[bin] = total / Math.max(1, count);
    }
    function findPeak(lowHz, highHz) {
      var low = Math.max(2, Math.floor((lowHz / (sampleRate / 2)) * bins));
      var high = Math.min(bins - 2, Math.ceil((highHz / (sampleRate / 2)) * bins));
      var bestBin = -1, bestScore = -Infinity;
      for (var b = low; b <= high; b++) {
        if (smooth[b] < smooth[b - 1] || smooth[b] < smooth[b + 1]) continue;
        var prom = smooth[b] - Math.min(smooth[b - 2], smooth[b + 2]);
        var sc = smooth[b] + prom * 0.55;
        if (sc > bestScore) { bestScore = sc; bestBin = b; }
      }
      return bestBin < 0 ? null : (bestBin / bins) * (sampleRate / 2);
    }
    var f1 = findPeak(250, 1100);
    var f2 = findPeak(850, 3300);
    if (f1 && f2 && f2 < f1 + 240) f2 = findPeak(f1 + 240, 3300);
    return { f1: f1 && f1 > 180 ? f1 : null, f2: f2 && f2 > 500 ? f2 : null };
  }

  function burgLpc(x, order) {
    var n = x.length;
    if (n <= order + 2) return null;
    var ef = new Float64Array(n);
    var eb = new Float64Array(n);
    for (var i = 0; i < n; i++) { ef[i] = x[i]; eb[i] = x[i]; }
    var a = new Float64Array(order + 1);
    var aPrev = new Float64Array(order + 1);
    a[0] = 1;
    for (var m = 1; m <= order; m++) {
      var num = 0;
      var den = 0;
      for (i = m; i < n; i++) {
        num += ef[i] * eb[i - 1];
        den += ef[i] * ef[i] + eb[i - 1] * eb[i - 1];
      }
      if (!(den > EPS)) break;
      var k = -2 * num / den;
      k = clamp(k, -0.9995, 0.9995);
      for (i = 0; i < m; i++) aPrev[i] = a[i];
      a[m] = k;
      for (i = 1; i < m; i++) a[i] = aPrev[i] + k * aPrev[m - i];
      for (i = n - 1; i >= m; i--) {
        var fOld = ef[i];
        var bOld = eb[i - 1];
        ef[i] = fOld + k * bOld;
        eb[i] = bOld + k * fOld;
      }
    }
    return a;
  }

  // Aberth-Ehrlich simultaneous complex root finder for A(z) = sum_{k=0}^p a[k] z^{p-k}
  function polyRootsAberth(coeffs) {
    var deg = coeffs.length - 1;
    while (deg > 0 && Math.abs(coeffs[deg]) < 1e-14) deg--;
    if (deg < 2) return [];
    var c = new Float64Array(deg + 1);
    var lead = coeffs[0];
    if (Math.abs(lead) < 1e-14) return [];
    for (var i = 0; i <= deg; i++) c[i] = coeffs[i] / lead;

    // Initial roots on a slightly asymmetric circle inside unit disk
    var zr = new Float64Array(deg);
    var zi = new Float64Array(deg);
    for (i = 0; i < deg; i++) {
      var ang = (2 * Math.PI * i) / deg + 0.137;
      var rad = 0.85 + 0.05 * (i % 3);
      zr[i] = rad * Math.cos(ang);
      zi[i] = rad * Math.sin(ang);
    }

    for (var iter = 0; iter < 55; iter++) {
      var maxStep = 0;
      for (i = 0; i < deg; i++) {
        var xr = zr[i], xi = zi[i];
        // Horner evaluation of P(z) and P'(z)
        var pr = c[0], pi = 0;
        var dr = 0, di = 0;
        for (var k = 1; k <= deg; k++) {
          var ndr = dr * xr - di * xi + pr;
          var ndi = dr * xi + di * xr + pi;
          dr = ndr; di = ndi;
          var npr = pr * xr - pi * xi + c[k];
          var npi = pr * xi + pi * xr;
          pr = npr; pi = npi;
        }
        var dMag2 = dr * dr + di * di;
        if (dMag2 < 1e-24) continue;
        // w = P(z) / P'(z)
        var wr = (pr * dr + pi * di) / dMag2;
        var wi = (pi * dr - pr * di) / dMag2;

        // s = sum_{j != i} 1 / (z_i - z_j)
        var sr = 0, si = 0;
        for (var j = 0; j < deg; j++) {
          if (j === i) continue;
          var rx = xr - zr[j];
          var ry = xi - zi[j];
          var r2 = rx * rx + ry * ry;
          if (r2 < 1e-24) continue;
          sr += rx / r2;
          si -= ry / r2;
        }
        // denom = 1 - w * s
        var qr = 1 - (wr * sr - wi * si);
        var qi = -(wr * si + wi * sr);
        var q2 = qr * qr + qi * qi;
        if (q2 < 1e-24) continue;
        var stepR = (wr * qr + wi * qi) / q2;
        var stepI = (wi * qr - wr * qi) / q2;
        zr[i] -= stepR;
        zi[i] -= stepI;
        var stepMag = Math.sqrt(stepR * stepR + stepI * stepI);
        if (stepMag > maxStep) maxStep = stepMag;
      }
      if (maxStep < 1e-9) break;
    }

    var roots = [];
    for (i = 0; i < deg; i++) {
      if (zi[i] > 1e-6) {
        var r = Math.sqrt(zr[i] * zr[i] + zi[i] * zi[i]);
        if (r > 0.35 && r < 0.9999) {
          roots.push({ re: zr[i], im: zi[i], r: r });
        }
      }
    }
    return roots;
  }

  function downsampleLowpass(frame, fromSr, toSr) {
    if (fromSr <= toSr + 50) return { data: frame, sr: fromSr };
    // Simple 9-tap windowed-sinc anti-aliasing FIR before linear decimation
    var cutoff = (toSr * 0.45) / fromSr;
    var half = 4;
    var kernel = new Float64Array(half * 2 + 1);
    var kSum = 0;
    for (var k = -half; k <= half; k++) {
      var sinc = k === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * k) / (Math.PI * k);
      var win = 0.54 + 0.46 * Math.cos((Math.PI * k) / half);
      kernel[k + half] = sinc * win;
      kSum += kernel[k + half];
    }
    for (k = 0; k < kernel.length; k++) kernel[k] /= kSum;

    var filtered = new Float64Array(frame.length);
    for (var i = 0; i < frame.length; i++) {
      var acc = 0;
      for (k = -half; k <= half; k++) {
        var idx = clamp(i + k, 0, frame.length - 1);
        acc += frame[idx] * kernel[k + half];
      }
      filtered[i] = acc;
    }
    var ratio = fromSr / toSr;
    var outLen = Math.max(64, Math.floor(frame.length / ratio));
    var out = new Float64Array(outLen);
    for (i = 0; i < outLen; i++) {
      var pos = i * ratio;
      var lo = Math.floor(pos);
      var hi = Math.min(filtered.length - 1, lo + 1);
      var frac = pos - lo;
      out[i] = filtered[lo] * (1 - frac) + filtered[hi] * frac;
    }
    return { data: out, sr: toSr };
  }

  function burgFormantCandidates(frame, sampleRate, maxFormantHz) {
    if (!frame || frame.length < 200) return [];
    var targetSr = Math.min(sampleRate, (maxFormantHz || 5500) * 2);
    var ds = downsampleLowpass(frame, sampleRate, targetSr);
    var x = ds.data;
    var sr = ds.sr;
    var pre = new Float64Array(x.length);
    var alpha = Math.exp(-2 * Math.PI * 50 / sr);
    pre[0] = x[0];
    for (var i = 1; i < x.length; i++) pre[i] = x[i] - alpha * x[i - 1];
    // Gaussian-like window (Praat uses Gaussian; Hann is close and zero-sidelobe)
    var windowed = hann(pre);
    var order = 12;
    var a = burgLpc(windowed, order);
    if (!a) return [];
    var roots = polyRootsAberth(a);
    var poles = [];
    for (i = 0; i < roots.length; i++) {
      var freq = (sr / (2 * Math.PI)) * Math.atan2(roots[i].im, roots[i].re);
      var bw = -(sr / Math.PI) * Math.log(roots[i].r);
      if (freq >= 180 && freq <= (sr * 0.47) && bw > 10 && bw <= 650) {
        poles.push({ freq: freq, bw: bw });
      }
    }
    poles.sort(function (u, v) { return u.freq - v.freq; });
    return poles;
  }

  function pickFrameFormants(poles) {
    if (!poles || !poles.length) return null;
    // Build plausible (F1, F2, F3) triplets from sorted narrow-bandwidth poles
    var f1 = null, f2 = null, f3 = null;
    var b1 = 90, b2 = 120, b3 = 160;
    var p1List = poles.filter(function (p) { return p.freq >= 200 && p.freq <= 1150; });
    var p2List = poles.filter(function (p) { return p.freq >= 650 && p.freq <= 3150; });
    var p3List = poles.filter(function (p) { return p.freq >= 1750 && p.freq <= 4400; });

    if (p1List.length) {
      // Prefer lowest narrow pole in F1 band
      p1List.sort(function (a, b) { return (a.bw * 0.35 + a.freq * 0.15) - (b.bw * 0.35 + b.freq * 0.15); });
      f1 = p1List[0].freq; b1 = p1List[0].bw;
    }
    if (p2List.length) {
      var validP2 = p2List.filter(function (p) { return !f1 || p.freq >= f1 + 200; });
      if (validP2.length) {
        // Prefer narrowest/lowest pole above F1 + 200 Hz
        validP2.sort(function (a, b) { return (a.freq + a.bw * 1.4) - (b.freq + b.bw * 1.4); });
        f2 = validP2[0].freq; b2 = validP2[0].bw;
      }
    }
    if (p3List.length) {
      var validP3 = p3List.filter(function (p) { return !f2 || p.freq >= f2 + 250; });
      if (validP3.length) {
        validP3.sort(function (a, b) { return (a.freq + a.bw * 1.1) - (b.freq + b.bw * 1.1); });
        f3 = validP3[0].freq; b3 = validP3[0].bw;
      }
    }
    if (!f1 && !f2) return null;
    return { f1: f1, f2: f2, f3: f3, b1: b1, b2: b2, b3: b3, poles: poles };
  }

  function lpcFormants(frame, sampleRate, maxFormantHz) {
    var poles = burgFormantCandidates(frame, sampleRate, maxFormantHz || 5500);
    return pickFrameFormants(poles);
  }

  // Viterbi dynamic-programming formant tracker across voiced vowel-nucleus frames
  function trackFormantsViterbi(poleFrames) {
    if (!poleFrames || !poleFrames.length) return [];
    // Generate candidate (F1, F2, F3) states per frame
    var stateLists = poleFrames.map(function (poles) {
      var states = [];
      if (poles && poles.length >= 2) {
        for (var i = 0; i < poles.length; i++) {
          if (poles[i].freq < 200 || poles[i].freq > 1150) continue;
          for (var j = i + 1; j < poles.length; j++) {
            if (poles[j].freq < poles[i].freq + 200 || poles[j].freq > 3150) continue;
            var matched3 = false;
            for (var k = j + 1; k < poles.length; k++) {
              if (poles[k].freq < poles[j].freq + 250 || poles[k].freq > 4400) continue;
              states.push({
                f1: poles[i].freq, b1: poles[i].bw,
                f2: poles[j].freq, b2: poles[j].bw,
                f3: poles[k].freq, b3: poles[k].bw
              });
              matched3 = true;
            }
            if (!matched3) {
              states.push({
                f1: poles[i].freq, b1: poles[i].bw,
                f2: poles[j].freq, b2: poles[j].bw,
                f3: null, b3: 180
              });
            }
          }
        }
      }
      if (!states.length) {
        var fallback = pickFrameFormants(poles);
        if (fallback && fallback.f1 && fallback.f2) {
          states.push(fallback);
        }
      }
      return states;
    });

    function emitCost(s) {
      // Gentle physical priors + bandwidth penalty (narrower poles = cleaner resonances)
      var c = Math.pow((s.f1 - 560) / 360, 2) * 0.45
            + Math.pow((s.f2 - 1650) / 780, 2) * 0.35
            + (s.b1 / 420) * 0.55 + (s.b2 / 480) * 0.55;
      if (s.f3) {
        c += Math.pow((s.f3 - 2750) / 700, 2) * 0.30 + (s.b3 / 550) * 0.35;
      } else {
        c += 0.4;
      }
      return c;
    }

    function transCost(a, b) {
      var d1 = (a.f1 - b.f1) / 140;
      var d2 = (a.f2 - b.f2) / 260;
      var d3 = (a.f3 && b.f3) ? (a.f3 - b.f3) / 320 : 0.3;
      return d1 * d1 + d2 * d2 + d3 * d3 * 0.6;
    }

    var T = stateLists.length;
    var dp = new Array(T);
    var back = new Array(T);
    var lastValidIdx = -1;

    for (var t = 0; t < T; t++) {
      var curr = stateLists[t];
      if (!curr.length) { dp[t] = null; back[t] = null; continue; }
      dp[t] = new Float64Array(curr.length);
      back[t] = new Int32Array(curr.length);
      if (lastValidIdx < 0) {
        for (var s = 0; s < curr.length; s++) {
          dp[t][s] = emitCost(curr[s]);
          back[t][s] = -1;
        }
      } else {
        var prev = stateLists[lastValidIdx];
        var gapScale = 1 / Math.max(1, t - lastValidIdx);
        for (s = 0; s < curr.length; s++) {
          var best = Infinity;
          var bestP = 0;
          var ec = emitCost(curr[s]);
          for (var p = 0; p < prev.length; p++) {
            var cand = dp[lastValidIdx][p] + transCost(prev[p], curr[s]) * gapScale + ec;
            if (cand < best) { best = cand; bestP = p; }
          }
          dp[t][s] = best;
          back[t][s] = bestP;
        }
      }
      lastValidIdx = t;
    }

    var tracked = new Array(T).fill(null);
    if (lastValidIdx < 0) return tracked;
    var bestFinal = 0;
    for (var sIdx = 1; sIdx < dp[lastValidIdx].length; sIdx++) {
      if (dp[lastValidIdx][sIdx] < dp[lastValidIdx][bestFinal]) bestFinal = sIdx;
    }
    var curState = bestFinal;
    for (t = lastValidIdx; t >= 0; t--) {
      if (!dp[t]) continue;
      tracked[t] = stateLists[t][curState];
      curState = back[t][curState];
      if (curState < 0) break;
    }
    return tracked;
  }

  // Reby & McComb / Fitch vocal-tract formant dispersion (Delta-F) & VTL (cm)
  function formantDispersionVtl(f1, f2, f3) {
    var nums = [];
    if (f1 && f2 && f3) {
      // Least-squares fit of F_i = (i - 0.5) * DeltaF for i = 1, 2, 3
      // sum((i-0.5)*F_i) / sum((i-0.5)^2) where weights are 0.5, 1.5, 2.5 (sum sq = 8.75)
      var df = (0.5 * f1 + 1.5 * f2 + 2.5 * f3) / 8.75;
      if (df > 650 && df < 1650) {
        return { deltaF: df, vtlCm: 35000 / (2 * df) };
      }
    }
    if (f1 && f2) {
      var df2 = (0.5 * f1 + 1.5 * f2) / 2.5;
      if (df2 > 650 && df2 < 1650) {
        return { deltaF: df2, vtlCm: 35000 / (2 * df2) };
      }
    }
    return null;
  }

  // Analytic 2nd-order digital resonator gain in dB at frequency f (Iseli, Shuang & Alwan 2007)
  function resonatorGainDb(freqHz, formantHz, bwHz, sampleRate) {
    if (!formantHz || !bwHz) return 0;
    var r = Math.exp(-Math.PI * bwHz / sampleRate);
    var omegaF = (2 * Math.PI * formantHz) / sampleRate;
    var omega = (2 * Math.PI * freqHz) / sampleRate;
    // Numerator at DC: 1 - 2r cos(omegaF) + r^2
    var num = 1 - 2 * r * Math.cos(omegaF) + r * r;
    // Denominator at e^{j*omega}: 1 - 2r cos(omegaF) e^{-j*omega} + r^2 e^{-2j*omega}
    var re = 1 - 2 * r * Math.cos(omegaF) * Math.cos(omega) + r * r * Math.cos(2 * omega);
    var im = 2 * r * Math.cos(omegaF) * Math.sin(omega) - r * r * Math.sin(2 * omega);
    var den = Math.sqrt(re * re + im * im);
    return 20 * Math.log10(Math.max(num, 1e-6) / Math.max(den, 1e-6));
  }

  // Formant-corrected glottal vocal weight: H1*-H2* and H1*-A3*
  function iseliGlottalWeight(windowedFrame, sampleRate, f0, formants) {
    if (!f0 || f0 < 60 || f0 > 520) return null;
    var spec = spectrumOf(windowedFrame);
    var size = spec.size;
    var binHz = sampleRate / size;

    function harmonicPeakDb(targetHz, halfWidthHz) {
      var lo = Math.max(1, Math.floor((targetHz - halfWidthHz) / binHz));
      var hi = Math.min(size / 2 - 1, Math.ceil((targetHz + halfWidthHz) / binHz));
      var bestPow = 0;
      for (var k = lo; k <= hi; k++) {
        var pw = spec.re[k] * spec.re[k] + spec.im[k] * spec.im[k];
        if (pw > bestPow) bestPow = pw;
      }
      return bestPow > EPS ? 10 * Math.log10(bestPow) : null;
    }

    var tol = Math.max(16, f0 * 0.16);
    var h1 = harmonicPeakDb(f0, tol);
    var h2 = harmonicPeakDb(2 * f0, tol);
    if (h1 === null || h2 === null) return null;

    var f1 = formants && formants.f1 ? formants.f1 : null;
    var b1 = formants && formants.b1 ? formants.b1 : 90;
    var f2 = formants && formants.f2 ? formants.f2 : null;
    var b2 = formants && formants.b2 ? formants.b2 : 120;
    var f3 = formants && formants.f3 ? formants.f3 : 2700;
    var b3 = formants && formants.b3 ? formants.b3 : 170;

    var vtH1 = resonatorGainDb(f0, f1, b1, sampleRate) + resonatorGainDb(f0, f2, b2, sampleRate);
    var vtH2 = resonatorGainDb(2 * f0, f1, b1, sampleRate) + resonatorGainDb(2 * f0, f2, b2, sampleRate);
    var h1Star = h1 - vtH1;
    var h2Star = h2 - vtH2;
    var h1h2Star = clamp(h1Star - h2Star, -18, 28);

    var a3 = harmonicPeakDb(f3, Math.max(140, f0 * 0.8));
    var h1a3Star = null;
    if (a3 !== null) {
      var vtA3 = resonatorGainDb(f3, f1, b1, sampleRate) + resonatorGainDb(f3, f2, b2, sampleRate) + resonatorGainDb(f3, f3, b3, sampleRate);
      h1a3Star = clamp(h1Star - (a3 - vtA3), -20, 55);
    }

    return {
      h1h2Star: h1h2Star,
      h1a3Star: h1a3Star
    };
  }

  // Raw cepstrum vector for 2D time-and-quefrency smoothed CPPS
  function cepstralVector(frame) {
    var spectrum = spectrumOf(frame);
    var size = spectrum.size;
    var half = size / 2;
    var logMagnitude = new Float64Array(size);
    for (var k = 0; k <= half; k++) {
      var magnitude = Math.sqrt(spectrum.re[k] * spectrum.re[k] + spectrum.im[k] * spectrum.im[k]);
      logMagnitude[k] = 20 * Math.log10(magnitude + 1e-6);
    }
    for (k = 1; k < half; k++) logMagnitude[size - k] = logMagnitude[k];
    var im = new Float64Array(size);
    fft(logMagnitude, im);
    var cep = new Float64Array(half);
    for (k = 0; k < half; k++) cep[k] = logMagnitude[k] / size;
    return cep;
  }

  function compute2dCpps(cepFrames, sampleRate) {
    if (!cepFrames || !cepFrames.length) return null;
    var half = cepFrames[0].length;
    var qMin = Math.max(2, Math.floor(sampleRate / 500));
    var qMax = Math.min(Math.floor(sampleRate / 60), half - 3);
    if (qMax <= qMin + 3) return null;

    var T = cepFrames.length;
    var tHalf = Math.min(2, Math.floor((T - 1) / 2)); // 5-frame time smooth (~80 ms)
    var qHalf = 2; // 5-bin quefrency smooth
    var peaks = [];

    for (var t = 0; t < T; t++) {
      var n = qMax - qMin + 1;
      var smoothed = new Float64Array(n);
      var sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
      for (var q = qMin; q <= qMax; q++) {
        var acc = 0, cnt = 0;
        for (var dt = -tHalf; dt <= tHalf; dt++) {
          var ti = t + dt;
          if (ti < 0 || ti >= T) continue;
          for (var dq = -qHalf; dq <= qHalf; dq++) {
            var qi = q + dq;
            if (qi < 0 || qi >= half) continue;
            acc += cepFrames[ti][qi];
            cnt++;
          }
        }
        var y = acc / Math.max(1, cnt);
        var x = q - qMin;
        smoothed[x] = y;
        sumX += x; sumY += y; sumXY += x * y; sumXX += x * x;
      }
      var den = n * sumXX - sumX * sumX;
      var slope = Math.abs(den) > EPS ? (n * sumXY - sumX * sumY) / den : 0;
      var intercept = (sumY - slope * sumX) / n;
      var peak = -Infinity;
      for (var xi = 0; xi < n; xi++) {
        var diff = smoothed[xi] - (intercept + slope * xi);
        if (diff > peak) peak = diff;
      }
      if (isFinite(peak)) peaks.push(clamp(peak, 0, 80));
    }
    return peaks.length ? median(peaks) : null;
  }

  function spectrumOf(frame) {
    var size = nextPowerOfTwo(Math.max(1024, frame.length));
    var re = new Float64Array(size);
    var im = new Float64Array(size);
    var windowed = hann(frame);
    for (var i = 0; i < windowed.length; i++) re[i] = windowed[i];
    fft(re, im);
    return { re: re, im: im, size: size };
  }

  /*
   * Real cepstrum from the log magnitude spectrum, then a linear-trend
   * removal over the pitch-quefrency band. That peak-above-trend is the
   * cepstral peak prominence used here.
   */
  function cepstralPeak(frame, sampleRate) {
    var spectrum = spectrumOf(frame);
    var size = spectrum.size;
    var half = size / 2;
    var logMagnitude = new Float64Array(size);
    for (var k = 0; k <= half; k++) {
      var magnitude = Math.sqrt(spectrum.re[k] * spectrum.re[k] + spectrum.im[k] * spectrum.im[k]);
      logMagnitude[k] = 20 * Math.log10(magnitude + 1e-6);
    }
    for (k = 1; k < half; k++) logMagnitude[size - k] = logMagnitude[k];

    var im = new Float64Array(size);
    fft(logMagnitude, im);
    var cepstrum = new Float64Array(size);
    for (k = 0; k < size; k++) cepstrum[k] = logMagnitude[k] / size;

    var qMin = Math.max(2, Math.floor(sampleRate / 500));
    var qMax = Math.min(Math.floor(sampleRate / 60), half - 1);
    if (qMax <= qMin + 3) return null;

    var n = qMax - qMin + 1;
    var sumX = 0;
    var sumY = 0;
    var sumXY = 0;
    var sumXX = 0;
    for (var q = qMin; q <= qMax; q++) {
      var x = q - qMin;
      var y = cepstrum[q];
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    }
    var denominator = n * sumXX - sumX * sumX;
    var slope = Math.abs(denominator) > EPS ? (n * sumXY - sumX * sumY) / denominator : 0;
    var intercept = (sumY - slope * sumX) / n;

    var peak = -Infinity;
    for (q = qMin; q <= qMax; q++) {
      var trend = intercept + slope * (q - qMin);
      peak = Math.max(peak, cepstrum[q] - trend);
    }
    return isFinite(peak) ? clamp(peak, 0, 80) : null;
  }

  function spectralShape(frame, sampleRate) {
    var spectrum = spectrumOf(frame);
    var size = spectrum.size;
    var binHz = sampleRate / size;
    var low = 0;
    var high = 0;
    var lowPeak = 0;
    var ringPeak = 0;
    var centroidWeight = 0;
    var centroidEnergy = 0;
    for (var k = 2; k < size / 2; k++) {
      var hz = k * binHz;
      if (hz > 5000) break;
      var power = spectrum.re[k] * spectrum.re[k] + spectrum.im[k] * spectrum.im[k];
      if (hz >= 50 && hz < 1000) low += power;
      if (hz >= 1000 && hz < 5000) high += power;
      if (hz >= 50 && hz < 2000) lowPeak = Math.max(lowPeak, power);
      if (hz >= 2000 && hz < 4000) ringPeak = Math.max(ringPeak, power);
      if (hz >= 800 && hz <= 3000) {
        centroidWeight += hz * power;
        centroidEnergy += power;
      }
    }
    var tilt = 10 * Math.log10((high + EPS) / (low + EPS));
    var centroid = centroidEnergy > EPS ? centroidWeight / centroidEnergy : null;
    var spr = 10 * Math.log10((ringPeak + EPS) / (lowPeak + EPS));
    return {
      tilt: isFinite(tilt) ? clamp(tilt, -60, 20) : null,
      centroid: centroid,
      sprDb: isFinite(spr) ? clamp(spr, -60, 20) : null,
      alphaRatio: isFinite(tilt) ? clamp(tilt, -60, 20) : null
    };
  }

  /*
   * Vibrato is estimated from the F0 contour, not the waveform. The contour is
   * converted to cents, detrended, resampled uniformly at 50 Hz, windowed, and
   * searched for a 3.8–8.2 Hz peak. The purity band is deliberately broad so a
   * natural bloom is not rejected for a little frequency wobble.
   */
  function vibratoFromContour(f0Values, frameIndices, hopSeconds) {
    if (!f0Values || f0Values.length < 24) return null;
    var times = [];
    var cents = [];
    var lows = [];
    var highs = [];
    var medianF0 = median(f0Values);
    if (!(medianF0 > 0)) return null;
    for (var i = 0; i < f0Values.length; i++) {
      var time = frameIndices[i] * hopSeconds;
      if (time < 0.1) continue;
      times.push(time);
      cents.push(centsFromHz(f0Values[i], medianF0));
    }
    if (times.length < 24) return null;
    var lastTime = times[times.length - 1];
    var kept = [];
    for (i = 0; i < times.length; i++) {
      if (times[i] > lastTime - 0.1) continue;
      kept.push({ t: times[i], c: cents[i] });
    }
    if (kept.length < 24) return null;

    // Fill small dropouts by linear interpolation. Big gaps are phrase breaks;
    // the longest continuous segment is the one we trust for vibrato.
    var runs = [];
    var run = [];
    for (i = 0; i < kept.length; i++) {
      if (run.length && kept[i].t - run[run.length - 1].t > 0.12) {
        runs.push(run);
        run = [];
      }
      run.push(kept[i]);
    }
    if (run.length) runs.push(run);
    runs.sort(function (a, b) { return b[b.length - 1].t - b[0].t - (a[a.length - 1].t - a[0].t); });
    run = runs[0];
    if (!run || run.length < 24 || run[run.length - 1].t - run[0].t < 0.75) return null;

    var sampleRate = 50;
    var duration = run[run.length - 1].t - run[0].t;
    var count = Math.max(64, Math.round(duration * sampleRate));
    var uniform = [];
    var cursor = 0;
    for (i = 0; i < count; i++) {
      var at = run[0].t + (i / (count - 1)) * duration;
      while (cursor < run.length - 2 && run[cursor + 1].t < at) cursor += 1;
      var a = run[cursor];
      var b = run[Math.min(run.length - 1, cursor + 1)];
      var span = Math.max(1e-6, b.t - a.t);
      uniform.push(a.c + (b.c - a.c) * clamp((at - a.t) / span, 0, 1));
    }

    // Least-squares linear detrend: a deliberate slide is not vibrato.
    var n = uniform.length;
    var sumX = 0;
    var sumY = 0;
    var sumXY = 0;
    var sumXX = 0;
    for (i = 0; i < n; i++) {
      sumX += i;
      sumY += uniform[i];
      sumXY += i * uniform[i];
      sumXX += i * i;
    }
    var denom = n * sumXX - sumX * sumX;
    var slope = Math.abs(denom) > EPS ? (n * sumXY - sumX * sumY) / denom : 0;
    var intercept = (sumY - slope * sumX) / n;
    var detrended = new Float64Array(n);
    for (i = 0; i < n; i++) detrended[i] = uniform[i] - (intercept + slope * i);

    var fftSize = 512;
    var re = new Float64Array(fftSize);
    var im = new Float64Array(fftSize);
    var windowed = hann(detrended);
    for (i = 0; i < Math.min(n, fftSize); i++) re[i] = windowed[i];
    fft(re, im);
    var binHz = sampleRate / fftSize;
    var totalPower = 0;
    var peakPower = 0;
    var peakBin = -1;
    var minBin = Math.ceil(3.8 / binHz);
    var maxBin = Math.floor(8.2 / binHz);
    for (var bin = Math.ceil(1 / binHz); bin <= Math.floor(15 / binHz); bin++) {
      var power = re[bin] * re[bin] + im[bin] * im[bin];
      totalPower += power;
      if (bin >= minBin && bin <= maxBin && power > peakPower) {
        peakPower = power;
        peakBin = bin;
      }
    }
    if (peakBin < 0 || totalPower <= EPS) return null;
    var rate = peakBin * binHz;
    var bandLow = Math.max(1, Math.ceil((rate - 0.9) / binHz));
    var bandHigh = Math.floor((rate + 0.9) / binHz);
    var bandPower = 0;
    for (bin = bandLow; bin <= bandHigh; bin++) {
      bandPower += re[bin] * re[bin] + im[bin] * im[bin];
    }

    // A least-squares sinusoid at the detected rate measures modulation depth
    // without letting frame noise inflate the RMS extent.
    var ss = 0;
    var cc = 0;
    var sc = 0;
    var ys = 0;
    var yc = 0;
    for (i = 0; i < n; i++) {
      var theta = 2 * Math.PI * rate * i / sampleRate;
      var sin = Math.sin(theta);
      var cos = Math.cos(theta);
      ss += sin * sin;
      cc += cos * cos;
      sc += sin * cos;
      ys += detrended[i] * sin;
      yc += detrended[i] * cos;
    }
    var determinant = ss * cc - sc * sc;
    var sineAmp = Math.abs(determinant) > EPS ? (ys * cc - yc * sc) / determinant : 0;
    var cosineAmp = Math.abs(determinant) > EPS ? (yc * ss - ys * sc) / determinant : 0;
    var extent = Math.sqrt(sineAmp * sineAmp + cosineAmp * cosineAmp);
    return {
      vibRateHz: Math.round(rate * 100) / 100,
      vibExtCents: Math.round(extent * 10) / 10,
      vibPurity: Math.round(clamp(bandPower / totalPower, 0, 1) * 1000) / 1000
    };
  }

  /*
   * A dense instantaneous-F0 contour straight from the waveform. The signal is
   * mixed down by the median F0 and smoothed with a 30 Hz one-pole, leaving the
   * fundamental's phase. Its derivative is the F0 trace at 100 Hz, which avoids
   * the 20 ms frame averaging that flattens a fast vibrato in the YIN contour.
   */
  function vibratoFromAudio(samples, sampleRate, centerHz) {
    if (!(centerHz > 0) || !samples || samples.length < sampleRate) return null;
    var alpha = 1 - Math.exp((-2 * Math.PI * 30) / sampleRate);
    var iState = 0;
    var qState = 0;
    var previousPhase = 0;
    var phaseAccum = 0;
    var interval = Math.max(1, Math.round(sampleRate / 100));
    var warmup = Math.round(sampleRate * 0.1);
    var tail = Math.round(sampleRate * 0.1);
    var count = 0;
    var values = [];
    var indices = [];
    for (var n = 0; n < samples.length - tail; n++) {
      var angle = (2 * Math.PI * centerHz * n) / sampleRate;
      var sample = samples[n];
      iState += alpha * (sample * Math.cos(angle) - iState);
      qState += alpha * (-sample * Math.sin(angle) - qState);
      var phase = Math.atan2(qState, iState);
      var delta = phase - previousPhase;
      while (delta > Math.PI) delta -= 2 * Math.PI;
      while (delta < -Math.PI) delta += 2 * Math.PI;
      previousPhase = phase;
      phaseAccum += delta;
      count += 1;
      if (count >= interval) {
        if (n >= warmup) {
          values.push(centerHz + (phaseAccum / count) * sampleRate / (2 * Math.PI));
          indices.push(values.length);
        }
        phaseAccum = 0;
        count = 0;
      }
    }
    if (values.length < 24) return null;
    return vibratoFromContour(values, indices, interval / sampleRate);
  }

  function glideBreakCount(frameIndices, f0Values, hopSeconds) {
    if (!frameIndices || frameIndices.length < 8) return 0;
    var breaks = 0;
    for (var i = 1; i < frameIndices.length; i++) {
      var gap = frameIndices[i] - frameIndices[i - 1];
      if (gap >= 2 && gap <= 10) breaks += 1;
      var previous = f0Values[i - 1];
      var current = f0Values[i];
      if (previous > 0 && current > 0) {
        var jump = Math.abs(1200 * Math.log2(current / previous));
        if (jump > 450) breaks += 1;
      }
    }
    // Guard against a contour that is only two isolated blips.
    var span = (frameIndices[frameIndices.length - 1] - frameIndices[0]) * hopSeconds;
    return span > 0.3 ? breaks : 0;
  }

  function messaSymmetry(levels) {
    if (!levels || levels.length < 20) return null;
    var peakAt = 0;
    for (var i = 1; i < levels.length; i++) if (levels[i] > levels[peakAt]) peakAt = i;
    if (peakAt < 4 || peakAt > levels.length - 5) return null;
    var rising = levels.slice(0, peakAt + 1);
    var falling = levels.slice(peakAt).reverse();
    var peak = levels[peakAt];
    var floor = Math.min(percentile(levels, 0.05), peak * 0.98);
    if (!(peak - floor > 0.006)) return null;
    var norm = function (values) { return resampleSeries(values, 24).map(function (v) { return (v - floor) / (peak - floor); }); };
    var rise = norm(rising);
    var fall = norm(falling);
    var corr = correlation(rise, fall);
    if (corr === null) return null;
    var symmetry = 1 - Math.abs(1 - corr) / 2;
    return Math.round(clamp(symmetry, 0, 1) * 1000) / 1000;
  }

  function centsStats(values, levels, indices, targetHz, hopSeconds, targetList) {
    var targets = [];
    if (Array.isArray(targetList)) {
      targetList.forEach(function (hz) { if (hz > 0) targets.push(hz); });
    }
    if (targetHz > 0) targets.push(targetHz);
    if (!targets.length) return null;
    if (!values.length) return null;
    var lastTime = indices[indices.length - 1] * hopSeconds;
    var allCents = [];
    var weights = [];
    for (var i = 0; i < values.length; i++) {
      var time = indices[i] * hopSeconds;
      if (time < 0.1 || time > lastTime - 0.1) continue;
      var cents = null;
      for (var t = 0; t < targets.length; t++) {
        var candidate = centsFromHz(values[i], targets[t]);
        if (candidate !== null && (cents === null || Math.abs(candidate) < Math.abs(cents))) cents = candidate;
      }
      if (cents === null) continue;
      allCents.push(cents);
      weights.push(levels[i] || 1);
    }
    if (allCents.length < 3) return null;
    var center = alphaTrimmedWeightedMedian(allCents, weights);
    if (center === null) return null;
    var sorted = allCents.slice().sort(function (a, b) { return a - b; });
    var q1 = percentile(sorted, 0.25);
    var q3 = percentile(sorted, 0.75);
    return {
      centsMed: Math.round(center * 10) / 10,
      centsIqr: Math.round(clamp(q3 - q1, 0, 1200) * 10) / 10
    };
  }

  function seriesDelta(values, consecutive) {
    var diffs = [];
    for (var i = 1; i < values.length; i++) {
      if (consecutive && consecutive[i] !== consecutive[i - 1] + 1) continue;
      var a = values[i - 1];
      var b = values[i];
      var mean = (a + b) / 2;
      if (mean > EPS) diffs.push(Math.abs(b - a) / mean);
    }
    if (!diffs.length) return null;
    return (diffs.reduce(function (sum, value) { return sum + value; }, 0) / diffs.length) * 100;
  }

  function analyseBuffer(samples, sampleRate, options) {
    if (!samples || samples.length < 1024 || !isFiniteNumber(sampleRate)) return null;
    var opts = options || {};
    var data = sampleRate === ANALYSIS_SR ? samples : resample(samples, sampleRate, ANALYSIS_SR);
    if (data.length < FRAME_SIZE) return null;

    var frameSize = Math.max(320, Math.min(FRAME_SIZE, Math.floor(data.length / 2)));
    var hop = Math.max(160, Math.floor(frameSize / 2));
    var possible = Math.floor((data.length - frameSize) / hop) + 1;
    var stride = Math.max(1, Math.floor(possible / MAX_FRAMES));

    var frameRms = [];
    var entries = [];
    for (var index = 0, offset = 0; offset + frameSize <= data.length; index++, offset += hop) {
      if (index % stride !== 0 && frameRms.length > 0 && index !== possible - 1) continue;
      var frame = data.subarray(offset, offset + frameSize);
      var level = rms(frame);
      frameRms.push(level);
      entries.push({ frame: frame, level: level, index: index });
      if (entries.length >= MAX_FRAMES) break;
    }

    // The gate is relative to the loudest frame, not to a percentile of the
    // take. A fully voiced take has no "quiet" frames to learn room tone
    // from, so a percentile gate would throw away the very evidence we want.
    var peakLevel = frameRms.reduce(function (max, value) { return Math.max(max, value); }, 0);
    var gate = Math.max(0.0035, peakLevel * 0.06);
    var noiseFloor = Math.max(0.0005, Math.min(percentile(frameRms, 0.1), gate * 0.5));
    var voicedLevels = [];
    var voicedRms = [];
    var voicedFrameIndices = [];
    var f0Values = [];
    var f0Indices = [];
    var clarityValues = [];
    var hnrValues = [];
    var cppsValues = [];
    var f1Values = [];
    var f2Values = [];
    var f3Values = [];
    var centroidValues = [];
    var tiltValues = [];
    var sprValues = [];
    var alphaValues = [];
    var h1h2Values = [];
    var h1a3Values = [];
    var cepFrames = [];
    var vowelFramesMeta = [];
    var noiseAssumption = noiseFloor;
    var vowelEnergyGate = Math.max(gate, peakLevel * 0.14);

    entries.forEach(function (entry) {
      if (entry.level < gate) return;
      var estimate = yin(entry.frame, ANALYSIS_SR, 60, 520);
      if (!estimate) return;
      var windowed = hann(entry.frame);
      var shape = spectralShape(entry.frame, ANALYSIS_SR);
      var cpps = cepstralPeak(entry.frame, ANALYSIS_SR);
      var hnr = 10 * Math.log10(Math.max(EPS, estimate.clarity) / Math.max(EPS, 1 - estimate.clarity));

      f0Values.push(estimate.f0);
      f0Indices.push(entry.index);
      voicedLevels.push(entry.level);
      voicedRms.push(entry.level);
      voicedFrameIndices.push(entry.index);
      clarityValues.push(estimate.clarity);
      hnrValues.push(clamp(hnr, -20, 60));
      if (cpps !== null) cppsValues.push(cpps);
      cepFrames.push(cepstralVector(entry.frame));
      if (shape.centroid) centroidValues.push(shape.centroid);
      if (shape.tilt !== null) tiltValues.push(shape.tilt);
      if (shape.sprDb !== null) sprValues.push(shape.sprDb);
      if (shape.alphaRatio !== null) alphaValues.push(shape.alphaRatio);

      // Gate formants & glottal weight to confident voiced vowel nuclei
      if (estimate.clarity >= 0.50 && entry.level >= vowelEnergyGate) {
        var maxFormant = estimate.f0 >= 165 ? 5500 : 5000;
        var poles = burgFormantCandidates(entry.frame, ANALYSIS_SR, maxFormant);
        vowelFramesMeta.push({ poles: poles, rawFrame: entry.frame, f0: estimate.f0, clarity: estimate.clarity, level: entry.level, timeSec: (entry.index * hop + frameSize * 0.5) / ANALYSIS_SR });
      }
    });

    // Run Viterbi DP formant tracking across all vowel-nucleus frames,
    // then fuse with Layer 2 INT8 Neural Estimator (inverse-variance Bayesian fusion)
    var neuralModel = getBellNeural();
    var neuralOqValues = [];
    var snrApprox = 20 * Math.log10((median(voicedRms) || 0.01) / Math.max(0.0001, noiseAssumption));
    var snrProxy = clamp((snrApprox - 8) / 32, 0, 1);
    var trackedFormants = trackFormantsViterbi(vowelFramesMeta.map(function (m) { return m.poles; }));

    var rawSpecSlices = [];
    var timeline = [];
    for (var vi = 0; vi < vowelFramesMeta.length; vi++) {
      var tf = trackedFormants[vi];
      var vf = vowelFramesMeta[vi];
      var netPred = null;
      var powSpec = null;
      if (neuralModel && neuralModel.predictFromPowerSpec) {
        powSpec = powerSpectrum1024(vf.rawFrame);
        netPred = neuralModel.predictFromPowerSpec(powSpec, vf.f0, snrProxy);
        if (netPred && isFinite(netPred.oq)) neuralOqValues.push(netPred.oq);
      }
      // Bayesian weight: Burg dominates when clean & F0<=245 Hz; Neural steps up on high F0 (>245 Hz) or noisy mics (<18 dB SNR)
      var dspTrust = (vf.f0 <= 245 && snrApprox >= 18) ? 0.84 : (vf.f0 > 270 || snrApprox < 14 ? 0.42 : 0.62);
      var fusedF1 = (tf && tf.f1) ? (netPred ? tf.f1 * dspTrust + netPred.f1 * (1 - dspTrust) : tf.f1) : (netPred ? netPred.f1 : null);
      var fusedF2 = (tf && tf.f2) ? (netPred ? tf.f2 * dspTrust + netPred.f2 * (1 - dspTrust) : tf.f2) : (netPred ? netPred.f2 : null);
      var fusedF3 = (tf && tf.f3) ? (netPred ? tf.f3 * dspTrust + netPred.f3 * (1 - dspTrust) : tf.f3) : (netPred ? netPred.f3 : null);

      var fusedObj = tf ? { f1: fusedF1, f2: fusedF2, f3: fusedF3, b1: tf.b1, b2: tf.b2, b3: tf.b3 } : (netPred ? { f1: fusedF1, f2: fusedF2, f3: fusedF3, b1: 90, b2: 120, b3: 165 } : null);
      if (fusedF1) f1Values.push(fusedF1);
      if (fusedF2) f2Values.push(fusedF2);
      if (fusedF3) f3Values.push(fusedF3);

      var glot = iseliGlottalWeight(vf.rawFrame, ANALYSIS_SR, vf.f0, fusedObj);
      var sliceW = 0.45;
      if (glot) {
        if (glot.h1h2Star !== null) {
          h1h2Values.push(glot.h1h2Star);
          sliceW = clamp((12 - glot.h1h2Star) / 16, 0, 1);
        }
        if (glot.h1a3Star !== null) h1a3Values.push(glot.h1a3Star);
      }
      var sPow = powSpec || powerSpectrum1024(vf.rawFrame);
      rawSpecSlices.push({
        bands: extract20LogBands(sPow, ANALYSIS_SR),
        f1: fusedF1,
        f2: fusedF2,
        weight: sliceW,
        clarity: vf.clarity || 0.7
      });
      timeline.push({
        t: Math.round(vf.timeSec * 1000) / 1000,
        f0: Math.round(vf.f0 * 10) / 10,
        f1: fusedF1 ? Math.round(fusedF1) : null,
        f2: fusedF2 ? Math.round(fusedF2) : null,
        weight: Math.round(sliceW * 1000) / 1000,
        clarity: Math.round((vf.clarity || 0) * 1000) / 1000,
        level: Math.round((vf.level || 0) * 100000) / 100000
      });
    }
    var cpps2d = compute2dCpps(cepFrames, ANALYSIS_SR);

    var voicedFrames = f0Values.length;
    var totalFrames = entries.length;
    var f0 = median(f0Values);
    var clarity = median(clarityValues) || 0;
    var snr = 20 * Math.log10((median(voicedRms) || 0) / Math.max(0.0001, noiseAssumption));
    var confidence = clamp(
      (voicedFrames / Math.max(1, totalFrames)) * 0.5 +
      clarity * 0.35 +
      clamp((snr - 2) / 28, 0, 1) * 0.15,
      0,
      1
    );

    var jitter = seriesDelta(f0Values, f0Indices);
    var shimmer = seriesDelta(voicedLevels, voicedFrameIndices);
    var f0P5 = f0Values.length ? percentile(f0Values, 0.05) : null;
    var f0P95 = f0Values.length ? percentile(f0Values, 0.95) : null;
    var hopSeconds = hop / ANALYSIS_SR;
    var vibrato = f0 ? vibratoFromAudio(data, ANALYSIS_SR, f0) : null;
    if (!vibrato) vibrato = vibratoFromContour(f0Values, f0Indices, hopSeconds);
    var glideBreaks = glideBreakCount(f0Indices, f0Values, hopSeconds);
    var messaSym = messaSymmetry(frameRms);
    var targetHz = Number(opts.targetHz);
    var targetList = Array.isArray(opts.targetHzList)
      ? opts.targetHzList.map(Number).filter(function (hz) { return isFinite(hz) && hz > 0; })
      : null;
    var target = centsStats(f0Values, voicedLevels, f0Indices, targetHz, hopSeconds, targetList);
    var medianSpl = (median(voicedRms) || 0) > 0 ? 20 * Math.log10(median(voicedRms)) : -80;
    var cppsUsable = !(vibrato && vibrato.vibExtCents > 60) && medianSpl >= -28;
    var cppsGate = !cppsUsable
      ? ((vibrato && vibrato.vibExtCents > 60) ? 'vibrato' : 'soft')
      : null;
    var alphaRatio = median(alphaValues);
    var h1h2Star = median(h1h2Values);
    var h1a3Star = median(h1a3Values);
    var medF1 = median(f1Values);
    var medF2 = median(f2Values);
    var medF3 = median(f3Values);
    var vtlInfo = formantDispersionVtl(medF1, medF2, medF3);
    var spectrogram3d = buildSpectrogram3d(rawSpecSlices, medF2);

    // Formant-corrected vocal weight: lower H1*-H2* = heavier vocal fold closure,
    // higher H1*-H2* = lighter open-quotient weight. Mic- and vowel-resilient!
    var neuralOq = median(neuralOqValues);
    var weightNorm = null;
    if (h1h2Star !== null) {
      var wH1H2 = clamp((12 - h1h2Star) / 16, 0, 1);
      var wH1A3 = h1a3Star !== null ? clamp((30 - h1a3Star) / 28, 0, 1) : wH1H2;
      var wAlpha = alphaRatio !== null ? clamp((alphaRatio + 28) / 22, 0, 1) : wH1H2;
      var wNetOq = neuralOq !== null ? clamp((0.86 - neuralOq) / 0.50, 0, 1) : wH1H2;
      weightNorm = clamp(wH1H2 * 0.48 + wNetOq * 0.24 + wH1A3 * 0.16 + wAlpha * 0.12, 0, 1);
    } else if (neuralOq !== null) {
      weightNorm = clamp((0.86 - neuralOq) / 0.50, 0, 1);
    } else if (alphaRatio !== null) {
      weightNorm = clamp((alphaRatio + 28) / 22, 0, 1);
    }
    var finalCpps = cpps2d !== null ? cpps2d : median(cppsValues);

    return {
      method: neuralModel ? 'offline-v4-hybrid' : 'offline-v3-burg',
      neuralOq: neuralOq !== null ? Math.round(neuralOq * 1000) / 1000 : null,
      f0: f0 ? Math.round(f0 * 10) / 10 : null,
      f0P5: f0P5 ? Math.round(f0P5 * 10) / 10 : null,
      f0P95: f0P95 ? Math.round(f0P95 * 10) / 10 : null,
      f1: median(f1Values) ? Math.round(median(f1Values)) : null,
      f2Lpc: median(f2Values) ? Math.round(median(f2Values)) : null,
      f2Centroid: median(centroidValues) ? Math.round(median(centroidValues)) : null,
      f2: median(f2Values) ? Math.round(median(f2Values)) : (median(centroidValues) ? Math.round(median(centroidValues)) : null),
      f3: medF3 ? Math.round(medF3) : null,
      deltaF: vtlInfo ? Math.round(vtlInfo.deltaF) : null,
      vtlCm: vtlInfo ? Math.round(vtlInfo.vtlCm * 100) / 100 : null,
      h1h2Star: h1h2Star !== null ? Math.round(h1h2Star * 10) / 10 : null,
      h1a3Star: h1a3Star !== null ? Math.round(h1a3Star * 10) / 10 : null,
      cpps: finalCpps !== null ? Math.round(finalCpps * 10) / 10 : null,
      cppsUsable: cppsUsable,
      cppsGate: cppsGate,
      hnr: median(hnrValues) !== null ? Math.round(median(hnrValues) * 10) / 10 : null,
      tilt: median(tiltValues) !== null ? Math.round(median(tiltValues) * 10) / 10 : null,
      alphaRatio: alphaRatio !== null ? Math.round(alphaRatio * 10) / 10 : null,
      weightNorm: weightNorm !== null ? Math.round(weightNorm * 1000) / 1000 : null,
      sprDb: median(sprValues) !== null ? Math.round(median(sprValues) * 10) / 10 : null,
      jitter: jitter !== null ? Math.round(jitter * 100) / 100 : null,
      shimmer: shimmer !== null ? Math.round(shimmer * 100) / 100 : null,
      snr: isFinite(snr) ? Math.round(clamp(snr, -20, 60) * 10) / 10 : null,
      confidence: Math.round(confidence * 1000) / 1000,
      voicedFrames: voicedFrames,
      totalFrames: totalFrames,
      glideBreaks: glideBreaks,
      messaSym: messaSym,
      centsMed: target ? target.centsMed : null,
      centsIqr: target ? target.centsIqr : null,
      rangeLoHz: f0P5 ? Math.round(f0P5 * 10) / 10 : null,
      rangeHiHz: f0P95 ? Math.round(f0P95 * 10) / 10 : null,
      vibRateHz: vibrato ? vibrato.vibRateHz : null,
      vibExtCents: vibrato ? vibrato.vibExtCents : null,
      vibPurity: vibrato ? vibrato.vibPurity : null,
      medianSplDb: isFinite(medianSpl) ? Math.round(medianSpl * 10) / 10 : null,
      noiseFloor: Math.round(noiseFloor * 100000) / 100000,
      durationSec: Math.round((data.length / ANALYSIS_SR) * 1000) / 1000,
      timeline: timeline,
      spectrogram3d: spectrogram3d,
      calibrated: !!opts.calibrated
    };
  }


  // =========================================================================
  // OFFLINE FORCED ACOUSTIC WORD ALIGNER (v1.7.0)
  // 10ms RMS + speech-band energy + ZCR + spectral flux VAD ->
  // English syllable/phoneme duration prior -> Viterbi DP boundary alignment
  // snapped to pauses, energy valleys & onset bursts + timeline fusion.
  // =========================================================================
  var SHORT_FUNC_WORDS = {
    the: 1, a: 1, an: 1, in: 1, on: 1, to: 1, of: 1, at: 1, by: 1, or: 1,
    and: 1, as: 1, is: 1, it: 1, for: 1, up: 1, into: 0
  };

  function estimateWordPhonetics(rawWord, isLast, totalWords) {
    var w = String(rawWord || '').toLowerCase().replace(/[^a-z']/g, '');
    if (!w) return { syllables: 1, weight: 1.0, vowelClass: 'CENTRAL', hasSibilant: false };

    // Count vowel nuclei with silent-e & -le heuristics
    var clean = w.replace(/'/g, '');
    var stripped = clean;
    if (stripped.length > 3 && /e$/.test(stripped) && !/le$/.test(stripped) && !/[aeiouy]e$/.test(stripped)) {
      stripped = stripped.slice(0, -1);
    }
    var groups = stripped.match(/[aeiouy]+/g);
    var syl = groups ? groups.length : 1;
    // Common multi-nucleus adjustments (-ia-, -io-, -eo-, -ua-, -ory, -ery)
    if (/(?:ia|io|eo|ua)/.test(clean)) syl += 1;
    if (/ed$/.test(clean) && !/[td]ed$/.test(clean) && syl > 1) syl -= 1;
    if (/es$/.test(clean) && !/(?:sh|ch|s|x|z|g|c)es$/.test(clean) && syl > 1) syl -= 1;
    syl = Math.max(1, Math.min(7, syl));

    // Consonant cluster & fricative weight
    var consCount = (clean.match(/[^aeiouy]/g) || []).length;
    var hasSibilant = /(?:sh|ch|s|z|x|ce|ci|ti)/.test(clean);
    var weight;
    if (SHORT_FUNC_WORDS[clean]) {
      weight = 0.58;
    } else {
      weight = syl * 0.92 + Math.min(1.1, consCount * 0.085) + (hasSibilant ? 0.14 : 0);
    }
    // English phrase-final lengthening (~1.22x on last word of multi-word phrase)
    if (isLast && totalWords > 1) weight *= 1.22;

    // Rough vowel class prior for light F2 tie-breaker
    var vowelClass = 'CENTRAL';
    if (/(?:ee|ea|ie|ei|ey|ay|ai|i[^aeiou])/.test(clean) && !/(?:oo|ou|ow|oa|au|aw)/.test(clean)) {
      vowelClass = 'FRONT';
    } else if (/(?:oo|ou|ow|oa|au|aw|or|ar|o[^aeiou])/.test(clean)) {
      vowelClass = 'BACK';
    }
    return { syllables: syl, weight: Math.max(0.45, weight), vowelClass: vowelClass, hasSibilant: hasSibilant };
  }

  function alignWords(samples, sampleRate, words, analysis) {
    if (!samples || !samples.length || !Array.isArray(words) || !words.length) return null;
    var sr = sampleRate || 44100;
    var totalDur = samples.length / sr;
    if (!isFinite(totalDur) || totalDur < 0.08) return null;

    var data = sr === ANALYSIS_SR ? samples : resample(samples, sr, ANALYSIS_SR);
    var N = words.length;
    var hop = 160; // 10ms at 16 kHz
    var win = 320; // 20ms at 16 kHz
    var numFrames = Math.max(1, Math.floor((data.length - win) / hop) + 1);

    var eDb = new Float32Array(numFrames);
    var zcr = new Float32Array(numFrames);
    var rawLevels = new Float32Array(numFrames);

    for (var f = 0; f < numFrames; f++) {
      var off = f * hop;
      var sumSq = 0;
      var crossings = 0;
      var prev = data[off] || 0;
      for (var i = 0; i < win; i++) {
        var v = data[off + i] || 0;
        sumSq += v * v;
        if ((v >= 0 && prev < 0) || (v < 0 && prev >= 0)) crossings++;
        prev = v;
      }
      var r = Math.sqrt(sumSq / win);
      rawLevels[f] = r;
      eDb[f] = 20 * Math.log10(r + 1e-6);
      zcr[f] = crossings / win;
    }

    // 3-frame (30ms) triangular smoothing for stable valley/VAD detection
    var eSmooth = new Float32Array(numFrames);
    for (var f = 0; f < numFrames; f++) {
      var a = f > 0 ? eDb[f - 1] : eDb[f];
      var b = eDb[f];
      var c = f + 1 < numFrames ? eDb[f + 1] : eDb[f];
      eSmooth[f] = 0.25 * a + 0.5 * b + 0.25 * c;
    }

    // Adaptive noise floor & peak energy (robust to both quiet and hot mics)
    var sortedDb = Array.prototype.slice.call(eSmooth).sort(function (x, y) { return x - y; });
    var nfDb = sortedDb[Math.floor(sortedDb.length * 0.10)] || -80;
    var pkDb = sortedDb[Math.min(sortedDb.length - 1, Math.floor(sortedDb.length * 0.98))] || -20;
    var dynRange = pkDb - nfDb;
    if (dynRange < 4 || pkDb < -62) {
      // Essentially silent recording
      return null;
    }

    var speechThresh = Math.max(nfDb + Math.min(10, dynRange * 0.30), pkDb - 26);
    speechThresh = Math.min(speechThresh, pkDb - 5);
    var consThresh = Math.max(nfDb + Math.min(5.5, dynRange * 0.18), pkDb - 34);

    // Find contiguous speech islands, ignoring isolated mic-click blips (< 40ms)
    var isSpeech = new Uint8Array(numFrames);
    for (var f = 0; f < numFrames; f++) {
      if (eSmooth[f] >= speechThresh || (eSmooth[f] >= consThresh && zcr[f] >= 0.14)) {
        isSpeech[f] = 1;
      }
    }
    // Bridge micro-dips <= 30ms (plosive closures inside words)
    var gapRun = 0;
    for (var f = 0; f < numFrames; f++) {
      if (isSpeech[f]) {
        if (gapRun > 0 && gapRun <= 3 && f - gapRun > 0 && isSpeech[f - gapRun - 1]) {
          for (var g = f - gapRun; g < f; g++) isSpeech[g] = 1;
        }
        gapRun = 0;
      } else {
        gapRun++;
      }
    }
    // Extract islands and drop isolated < 40ms mic clicks far from speech
    var islands = [];
    var curS = -1;
    for (var f = 0; f < numFrames; f++) {
      if (isSpeech[f] && curS < 0) curS = f;
      else if (!isSpeech[f] && curS >= 0) {
        islands.push({ s: curS, e: f - 1 });
        curS = -1;
      }
    }
    if (curS >= 0) islands.push({ s: curS, e: numFrames - 1 });
    var validIslands = islands.filter(function (isl) {
      var len = isl.e - isl.s + 1;
      if (len >= 4) return true; // >= 40ms
      // Keep short onset burst if within 160ms of a real island
      return islands.some(function (o) {
        return (o.e - o.s + 1) >= 6 && (Math.abs(o.s - isl.e) <= 16 || Math.abs(isl.s - o.e) <= 16);
      });
    });
    if (!validIslands.length) validIslands = islands;
    if (!validIslands.length) return null;

    var activeStart = Math.max(0, validIslands[0].s - 3);
    var activeEnd = Math.min(numFrames - 1, validIslands[validIslands.length - 1].e + 4);
    var T = Math.max(1, activeEnd - activeStart + 1);

    // Partial/truncated take guard: never stretch 1-2 spoken words across an 8-word phrase!
    // Require at least ~105ms per word on multi-word phrases (>=4 words); align only fitCount words.
    var activeDurSec = (T * hop) / ANALYSIS_SR;
    var fitCount = N;
    if (N >= 4 && activeDurSec < N * 0.105) {
      fitCount = Math.max(1, Math.min(N - 1, Math.floor(activeDurSec / 0.145)));
    }
    var origN = N;
    var origWords = words;
    N = fitCount;
    words = origWords.slice(0, fitCount);

    // Precompute cumulative speech-frame count & energy for O(1) span queries
    var prefSpeech = new Int32Array(T + 1);
    var prefEnergy = new Float64Array(T + 1);
    for (var t = 0; t < T; t++) {
      var fi = activeStart + t;
      prefSpeech[t + 1] = prefSpeech[t] + (isSpeech[fi] ? 1 : 0);
      prefEnergy[t + 1] = prefEnergy[t] + Math.max(0, eSmooth[fi] - nfDb);
    }

    // Boundary cost B[t] at frame offset t in [0..T]: lower = better cut point
    var B = new Float32Array(T + 1);
    for (var t = 1; t < T; t++) {
      var fi = activeStart + t;
      var cur = eSmooth[fi];
      if (!isSpeech[fi]) {
        // Real pause / inter-word silence valley -> strongly preferred boundary!
        B[t] = -2.6;
        continue;
      }
      // Check local energy valley within +/- 40ms
      var leftMax = cur, rightMax = cur;
      for (var k = 1; k <= 5; k++) {
        if (fi - k >= 0) leftMax = Math.max(leftMax, eSmooth[fi - k]);
        if (fi + k < numFrames) rightMax = Math.max(rightMax, eSmooth[fi + k]);
      }
      var dip = Math.min(leftMax, rightMax) - cur;
      var flux = (fi + 1 < numFrames ? eDb[fi + 1] : cur) - (fi > 0 ? eDb[fi - 1] : cur);
      if (dip >= 2.0) {
        B[t] = -1.6 * Math.min(1.2, dip / 10.0);
      } else if (flux >= 5.5) {
        B[t] = -0.75; // Sharp syllable/consonant onset burst
      } else {
        // Penalize cutting right through a loud steady vowel nucleus
        var relLoud = clamp((cur - speechThresh) / Math.max(6, pkDb - speechThresh), 0, 1);
        B[t] = 0.4 + 2.0 * relLoud;
      }
    }

    // Phonetic weights for expected words
    var phon = words.map(function (w, idx) {
      return estimateWordPhonetics(w, idx === N - 1, N);
    });
    var sumW = phon.reduce(function (s, p) { return s + p.weight; }, 0) || 1;
    var expFrames = phon.map(function (p) { return (p.weight / sumW) * T; });

    // Optional per-frame F2 map from offline-v4-hybrid timeline for light vowel-class tie-breaker
    var tl = (analysis && Array.isArray(analysis.timeline)) ? analysis.timeline : [];
    var f2AtFrame = new Float32Array(T);
    for (var ti = 0; ti < tl.length; ti++) {
      var fr = Math.round(tl[ti].t * 100) - activeStart;
      if (fr >= 0 && fr < T && tl[ti].f2) f2AtFrame[fr] = tl[ti].f2;
    }

    // Viterbi DP: dp[w * (T+1) + t] = min cost to align words 0..w-1 ending at frame t
    var boundaries;
    if (N === 1) {
      boundaries = [0, T];
    } else {
      var strideT = T + 1;
      var INF = 1e12;
      var dp = new Float64Array((N + 1) * strideT);
      var back = new Int32Array((N + 1) * strideT);
      for (var i = 0; i < dp.length; i++) dp[i] = INF;
      dp[0] = 0;

      for (var w = 1; w <= N; w++) {
        var exp = expFrames[w - 1];
        var minD = Math.max(4, Math.min(Math.floor(T / (N + 1)), Math.floor(exp * 0.35)));
        var maxD = Math.max(minD + 4, Math.min(T, Math.ceil(exp * 2.45)));
        var tMin = (w === N) ? T : Math.max(w * 4, Math.floor(0.25 * w * (T / N)));
        var tMax = (w === N) ? T : Math.min(T - (N - w) * 4, T);
        var vClass = phon[w - 1].vowelClass;

        for (var t = tMin; t <= tMax; t++) {
          var bestCost = INF;
          var bestPrev = -1;
          var pStart = Math.max(0, t - maxD);
          var pEnd = Math.min(t - minD, t - 1);
          if (w === 1) { pStart = 0; pEnd = 0; }

          for (var prev = pStart; prev <= pEnd; prev++) {
            var prevCost = dp[(w - 1) * strideT + prev];
            if (prevCost >= INF * 0.5) continue;
            var dur = t - prev;
            var relErr = (dur - exp) / Math.max(8, exp);
            var durCost = 2.6 * relErr * relErr;
            var speechCnt = prefSpeech[t] - prefSpeech[prev];
            var silencePen = speechCnt < Math.min(3, Math.floor(dur * 0.25)) ? 4.2 : 0;

            // Light acoustic F2 vowel-class tie-breaker (when timeline has F2 in this span)
            var acBonus = 0;
            if (vClass !== 'CENTRAL' && tl.length) {
              var midF2 = f2AtFrame[Math.floor((prev + t) * 0.5)];
              if (midF2 > 0) {
                if (vClass === 'FRONT' && midF2 >= 1850) acBonus = -0.25;
                else if (vClass === 'BACK' && midF2 <= 1450) acBonus = -0.25;
              }
            }

            var bCost = (w < N) ? B[t] : 0;
            var totalCost = prevCost + durCost + silencePen + bCost + acBonus;
            if (totalCost < bestCost) {
              bestCost = totalCost;
              bestPrev = prev;
            }
          }
          dp[w * strideT + t] = bestCost;
          back[w * strideT + t] = bestPrev;
        }
      }

      // Backtrack optimal boundaries; safe fallback to syllable-weighted proportional if DP infeasible
      boundaries = new Array(N + 1);
      if (dp[N * strideT + T] < INF * 0.5) {
        var cur = T;
        boundaries[N] = T;
        for (var w = N; w >= 1; w--) {
          cur = back[w * strideT + cur];
          boundaries[w - 1] = cur >= 0 ? cur : 0;
        }
      } else {
        boundaries[0] = 0;
        var acc = 0;
        for (var w = 0; w < N; w++) {
          acc += expFrames[w];
          boundaries[w + 1] = (w === N - 1) ? T : clamp(Math.round(acc), boundaries[w] + 1, T - (N - 1 - w));
        }
      }
    }

    // Refine each word window by trimming dead inter-word silence on its outer edges
    // and aggregate high-precision offline-v4-hybrid metrics strictly from that window!
    var results = [];
    for (var w = 0; w < N; w++) {
      var sF = activeStart + boundaries[w];
      var eF = Math.max(sF + 1, activeStart + boundaries[w + 1]);

      // Trim leading/trailing silence inside the word slot (keep 20ms onset/offset pad)
      var firstSp = -1, lastSp = -1;
      for (var fi = sF; fi < Math.min(numFrames, eF); fi++) {
        if (isSpeech[fi]) {
          if (firstSp < 0) firstSp = fi;
          lastSp = fi;
        }
      }
      var spoken = firstSp >= 0 && (lastSp - firstSp + 1) >= 2;
      var trimS = spoken ? Math.max(sF, firstSp - 2) : sF;
      var trimE = spoken ? Math.min(eF, lastSp + 3) : eF;
      if (trimE - trimS < 4) trimE = Math.min(numFrames, trimS + 4);

      var sliceStart = clamp((trimS * hop) / ANALYSIS_SR, 0, Math.max(0, totalDur - 0.08));
      var sliceEnd = clamp((trimE * hop + win * 0.5) / ANALYSIS_SR, sliceStart + 0.08, totalDur);
      var sliceDur = Math.max(0.08, sliceEnd - sliceStart);

      // Gather offline-v4-hybrid timeline frames strictly inside this aligned word
      var wFrames = [];
      for (var ti = 0; ti < tl.length; ti++) {
        if (tl[ti].t >= sliceStart - 0.015 && tl[ti].t <= sliceEnd + 0.015) {
          wFrames.push(tl[ti]);
        }
      }
      var f0s = wFrames.map(function (x) { return x.f0; }).filter(function (v) { return v > 0; });
      var f2s = wFrames.map(function (x) { return x.f2; }).filter(function (v) { return v > 0; });
      var ws  = wFrames.map(function (x) { return x.weight; }).filter(function (v) { return isFinite(v); });

      // If the word IS genuinely spoken (e.g. short function word like "The") but fell just
      // below the whole-take vowel gate, measure THIS exact PCM slice directly (never fake!).
      if (spoken && (!f0s.length || !f2s.length)) {
        var sIdx = Math.max(0, Math.floor(sliceStart * ANALYSIS_SR));
        var eIdx = Math.min(data.length, Math.ceil(sliceEnd * ANALYSIS_SR));
        if (eIdx - sIdx >= FRAME_SIZE) {
          var subStep = 160;
          for (var off = sIdx; off + FRAME_SIZE <= eIdx; off += subStep) {
            var fr = data.subarray(off, off + FRAME_SIZE);
            var lvl = rms(fr);
            if (lvl < 0.003) continue;
            var est = yin(fr, ANALYSIS_SR, 60, 520);
            if (!est || est.clarity < 0.45) continue;
            f0s.push(est.f0);
            var poles = burgFormantCandidates(fr, ANALYSIS_SR, est.f0 >= 165 ? 5500 : 5000);
            if (poles && poles.length >= 2) {
              var pSorted = poles.slice().sort(function (a, b) { return a.freq - b.freq; });
              var candF2 = pSorted.find(function (p) { return p.freq >= 700 && p.freq <= 3300 && p.freq > pSorted[0].freq + 180; });
              if (candF2) {
                f2s.push(candF2.freq);
                var gl = iseliGlottalWeight(fr, ANALYSIS_SR, est.f0, { f1: pSorted[0].freq, f2: candF2.freq, f3: pSorted[2] ? pSorted[2].freq : 2700, b1: 90, b2: 120, b3: 165 });
                if (gl && gl.h1h2Star !== null) ws.push(clamp((12 - gl.h1h2Star) / 16, 0, 1));
              }
            }
          }
        }
      }

      var hasRealVoicing = spoken && f0s.length > 0 && f2s.length > 0;
      results.push({
        word: words[w],
        sliceStart: Math.round(sliceStart * 1000) / 1000,
        sliceDur: Math.round(sliceDur * 1000) / 1000,
        spoken: spoken,
        measured: hasRealVoicing,
        frameCount: Math.max(wFrames.length, f0s.length),
        f0: hasRealVoicing ? Math.round(median(f0s)) : null,
        f2: hasRealVoicing ? Math.round(median(f2s)) : null,
        weight: (hasRealVoicing && ws.length) ? Math.round(median(ws) * 1000) / 1000 : null,
        syllables: phon[w].syllables
      });
    }

    // Append genuinely unspoken trailing words (if user stopped early) with ZERO fake measurements
    var activeEndSec = Math.round(clamp((activeEnd * hop + win * 0.5) / ANALYSIS_SR, 0, totalDur) * 1000) / 1000;
    for (var uw = fitCount; uw < origN; uw++) {
      results.push({
        word: origWords[uw],
        sliceStart: Math.max(0, Math.min(totalDur - 0.08, activeEndSec)),
        sliceDur: 0.08,
        spoken: false,
        measured: false,
        frameCount: 0,
        f0: null,
        f2: null,
        weight: null,
        syllables: estimateWordPhonetics(origWords[uw], uw === origN - 1, origN).syllables
      });
    }

    return {
      words: results,
      activeStart: Math.round((activeStart * hop) / ANALYSIS_SR * 1000) / 1000,
      activeEnd: activeEndSec,
      totalDur: Math.round(totalDur * 1000) / 1000,
      partialTake: fitCount < origN,
      spokenCount: results.filter(function (r) { return r.spoken; }).length,
      measuredCount: results.filter(function (r) { return r.measured; }).length
    };
  }

  return {
    ANALYSIS_SR: ANALYSIS_SR,
    FRAME_SIZE: FRAME_SIZE,
    resample: resample,
    yin: yin,
    pitch: pitch,
    levinson: levinson,
    burgLpc: burgLpc,
    polyRootsAberth: polyRootsAberth,
    burgFormantCandidates: burgFormantCandidates,
    trackFormantsViterbi: trackFormantsViterbi,
    formantDispersionVtl: formantDispersionVtl,
    iseliGlottalWeight: iseliGlottalWeight,
    compute2dCpps: compute2dCpps,
    lpcFormantsLegacy: lpcFormantsLegacy,
    lpcFormants: lpcFormants,
    cepstralPeak: cepstralPeak,
    spectralShape: spectralShape,
    vibratoFromContour: vibratoFromContour,
    vibratoFromAudio: vibratoFromAudio,
    glideBreakCount: glideBreakCount,
    messaSymmetry: messaSymmetry,
    centsFromHz: centsFromHz,
    analyseBuffer: analyseBuffer,
    estimateWordPhonetics: estimateWordPhonetics,
    alignWords: alignWords,
    median: median,
    percentile: percentile,
    rms: rms
  };
});
