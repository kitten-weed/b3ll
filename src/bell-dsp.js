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

  function lpcFormants(frame, sampleRate) {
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
      var re = 0;
      var im = 0;
      for (var p = 0; p <= order; p++) {
        re += coefficients[p] * Math.cos(omega * p);
        im -= coefficients[p] * Math.sin(omega * p);
      }
      var magnitude = Math.sqrt(re * re + im * im);
      spectrum[bin] = 20 * Math.log10(Math.max(magnitude, 1e-6));
    }

    // Smooth enough to avoid window ripple, not enough to erase a formant.
    var smooth = new Float64Array(bins + 1);
    for (bin = 0; bin <= bins; bin++) {
      var total = 0;
      var count = 0;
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
      var bestBin = -1;
      var bestScore = -Infinity;
      for (var b = low; b <= high; b++) {
        if (smooth[b] < smooth[b - 1] || smooth[b] < smooth[b + 1]) continue;
        var prominence = smooth[b] - Math.min(smooth[b - 2], smooth[b + 2]);
        var score = smooth[b] + prominence * 0.55;
        if (score > bestScore) {
          bestScore = score;
          bestBin = b;
        }
      }
      if (bestBin < 0) return null;
      return (bestBin / bins) * (sampleRate / 2);
    }

    var f1 = findPeak(250, 1100);
    var f2 = findPeak(850, 3300);
    if (f1 && f2 && f2 < f1 + 240) f2 = findPeak(f1 + 240, 3300);
    return {
      f1: f1 && f1 > 180 ? f1 : null,
      f2: f2 && f2 > 500 ? f2 : null
    };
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
    var centroidValues = [];
    var tiltValues = [];
    var sprValues = [];
    var alphaValues = [];
    var noiseAssumption = noiseFloor;

    entries.forEach(function (entry) {
      if (entry.level < gate) return;
      var estimate = yin(entry.frame, ANALYSIS_SR, 60, 520);
      if (!estimate) return;
      var windowed = hann(entry.frame);
      var shape = spectralShape(windowed, ANALYSIS_SR);
      var formants = lpcFormants(entry.frame, ANALYSIS_SR);
      var cpps = cepstralPeak(windowed, ANALYSIS_SR);
      var hnr = 10 * Math.log10(Math.max(EPS, estimate.clarity) / Math.max(EPS, 1 - estimate.clarity));

      f0Values.push(estimate.f0);
      f0Indices.push(entry.index);
      voicedLevels.push(entry.level);
      voicedRms.push(entry.level);
      voicedFrameIndices.push(entry.index);
      clarityValues.push(estimate.clarity);
      hnrValues.push(clamp(hnr, -20, 60));
      if (cpps !== null) cppsValues.push(cpps);
      if (formants && formants.f1) f1Values.push(formants.f1);
      if (formants && formants.f2) f2Values.push(formants.f2);
      if (shape.centroid) centroidValues.push(shape.centroid);
      if (shape.tilt !== null) tiltValues.push(shape.tilt);
      if (shape.sprDb !== null) sprValues.push(shape.sprDb);
      if (shape.alphaRatio !== null) alphaValues.push(shape.alphaRatio);
    });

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
    var weightNorm = alphaRatio !== null ? clamp((alphaRatio + 28) / 22, 0, 1) : null;

    return {
      method: 'offline-v2',
      f0: f0 ? Math.round(f0 * 10) / 10 : null,
      f0P5: f0P5 ? Math.round(f0P5 * 10) / 10 : null,
      f0P95: f0P95 ? Math.round(f0P95 * 10) / 10 : null,
      f1: median(f1Values) ? Math.round(median(f1Values)) : null,
      f2Lpc: median(f2Values) ? Math.round(median(f2Values)) : null,
      f2Centroid: median(centroidValues) ? Math.round(median(centroidValues)) : null,
      f2: median(f2Values) ? Math.round(median(f2Values)) : (median(centroidValues) ? Math.round(median(centroidValues)) : null),
      cpps: median(cppsValues) !== null ? Math.round(median(cppsValues) * 10) / 10 : null,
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
      calibrated: !!opts.calibrated
    };
  }

  return {
    ANALYSIS_SR: ANALYSIS_SR,
    FRAME_SIZE: FRAME_SIZE,
    resample: resample,
    yin: yin,
    pitch: pitch,
    levinson: levinson,
    lpcFormants: lpcFormants,
    cepstralPeak: cepstralPeak,
    spectralShape: spectralShape,
    vibratoFromContour: vibratoFromContour,
    vibratoFromAudio: vibratoFromAudio,
    glideBreakCount: glideBreakCount,
    messaSymmetry: messaSymmetry,
    centsFromHz: centsFromHz,
    analyseBuffer: analyseBuffer,
    median: median,
    percentile: percentile,
    rms: rms
  };
});
