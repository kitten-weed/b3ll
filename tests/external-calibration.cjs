'use strict';

/*
 * Independent External Calibration Suite (B3LL v1.5.1)
 *
 * Cross-validates B3LL's offline-v4-hybrid acoustic backend against:
 *   1. Hillenbrand et al. (1995), JASA 97(5), Table V:
 *      Published mean formant frequencies (F1, F2, F3) for 11 American English vowels
 *      across BOTH Women (48 talkers) and Men (45 talkers) = 22 independent vowel targets.
 *   2. Iseli & Alwan (2004) / Iseli, Shue & Alwan (2007), JASA 121(4):
 *      Synthesizes an UNSEEN glottal source model (KLGLOTT88: g(t) = 2at - 3bt^2, alpha=2/3)
 *      — completely different from the Rosenberg pulse used to train bell-neural.js —
 *      and measures exact H1*-H2* inverse-filtering error vs. the true raw source H1-H2 (no vocal tract).
 */

const assert = require('assert');
const BellDSP = require('../src/bell-dsp.js');
const SR = 16000;

// KLGLOTT88 glottal flow model (unseen during bell-neural.js training!)
function synthKlglott88({ f0, formants, bandwidths, oq = 0.55, durSec = 0.85, includeVocalTract = true }) {
  const n = Math.floor(durSec * SR);
  const period = SR / f0;
  const openLen = period * oq;
  const src = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ph = i % period;
    if (ph < openLen) {
      const u = ph / openLen; // normalized [0, 1]
      // KLGLOTT88 polynomial: 27/4 * (u^2 - u^3) -> derivative ~ 2u - 3u^2
      src[i] = 6.75 * (u * u - u * u * u);
    }
  }
  // Lip radiation (+6 dB/oct)
  let sig = new Float64Array(n);
  for (let i = 1; i < n; i++) sig[i] = src[i] - 0.96 * src[i - 1];

  if (includeVocalTract) {
    for (let m = 0; m < formants.length; m++) {
      const f = formants[m];
      const b = bandwidths[m];
      const r = Math.exp((-Math.PI * b) / SR);
      const a1 = -2 * r * Math.cos((2 * Math.PI * f) / SR);
      const a2 = r * r;
      const gain = 1 + a1 + a2;
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        out[i] = gain * sig[i] - a1 * (i >= 1 ? out[i - 1] : 0) - a2 * (i >= 2 ? out[i - 2] : 0);
      }
      sig = out;
    }
  }
  let sq = 0;
  for (let i = 0; i < n; i++) sq += sig[i] * sig[i];
  const rms = Math.sqrt(sq / n) || 1;
  const out32 = new Float32Array(n);
  for (let i = 0; i < n; i++) out32[i] = (sig[i] / rms) * 0.18;
  return out32;
}

// Published Hillenbrand et al. (1995) Table V mean F1, F2, F3 (Hz)
const HILLENBRAND_1995 = [
  // Women (W, typical F0 = 220 Hz)
  { group: 'W', v: '/i/',  f0: 220, f1: 437, f2: 2761, f3: 3372 },
  { group: 'W', v: '/I/',  f0: 220, f1: 483, f2: 2365, f3: 3053 },
  { group: 'W', v: '/e/',  f0: 220, f1: 536, f2: 2530, f3: 3047 },
  { group: 'W', v: '/E/',  f0: 220, f1: 731, f2: 2058, f3: 2979 },
  { group: 'W', v: '/ae/', f0: 220, f1: 669, f2: 2349, f3: 2972 },
  { group: 'W', v: '/a/',  f0: 220, f1: 936, f2: 1551, f3: 2815 },
  { group: 'W', v: '/O/',  f0: 220, f1: 781, f2: 1136, f3: 2824 },
  { group: 'W', v: '/o/',  f0: 220, f1: 555, f2: 1035, f3: 2828 },
  { group: 'W', v: '/U/',  f0: 220, f1: 519, f2: 1225, f3: 2827 },
  { group: 'W', v: '/u/',  f0: 220, f1: 459, f2: 1105, f3: 2735 },
  { group: 'W', v: '/^/',  f0: 220, f1: 753, f2: 1426, f3: 2933 },
  // Men (M, typical F0 = 130 Hz)
  { group: 'M', v: '/i/',  f0: 130, f1: 342, f2: 2322, f3: 3000 },
  { group: 'M', v: '/I/',  f0: 130, f1: 427, f2: 2034, f3: 2684 },
  { group: 'M', v: '/e/',  f0: 130, f1: 476, f2: 2089, f3: 2691 },
  { group: 'M', v: '/E/',  f0: 130, f1: 580, f2: 1799, f3: 2605 },
  { group: 'M', v: '/ae/', f0: 130, f1: 588, f2: 1952, f3: 2601 },
  { group: 'M', v: '/a/',  f0: 130, f1: 768, f2: 1333, f3: 2522 },
  { group: 'M', v: '/O/',  f0: 130, f1: 652, f2: 997,  f3: 2538 },
  { group: 'M', v: '/o/',  f0: 130, f1: 497, f2: 910,  f3: 2459 },
  { group: 'M', v: '/U/',  f0: 130, f1: 469, f2: 1122, f3: 2434 },
  { group: 'M', v: '/u/',  f0: 130, f1: 378, f2: 997,  f3: 2343 },
  { group: 'M', v: '/^/',  f0: 130, f1: 623, f2: 1200, f3: 2550 }
];

console.log('=== External Calibration 1: Hillenbrand et al. (1995) Table V (22 Vowels, Unseen KLGLOTT88 Source) ===');
let wF1 = 0, wF2 = 0, mF1 = 0, mF2 = 0;
let wVtlSum = 0, mVtlSum = 0;

for (const row of HILLENBRAND_1995) {
  const f4 = row.group === 'W' ? 4100 : 3550;
  const sig = synthKlglott88({
    f0: row.f0,
    formants: [row.f1, row.f2, row.f3, f4],
    bandwidths: [65, 100, 150, 210],
    oq: row.group === 'W' ? 0.62 : 0.48
  });
  const res = BellDSP.analyseBuffer(sig, SR);
  const e1 = Math.abs((res.f1 || 0) - row.f1);
  const e2 = Math.abs((res.f2 || 0) - row.f2);
  if (row.group === 'W') { wF1 += e1; wF2 += e2; wVtlSum += (res.vtlCm || 0); }
  else { mF1 += e1; mF2 += e2; mVtlSum += (res.vtlCm || 0); }
}

console.log(`  Women (11 vowels): F1 MAE = ${(wF1/11).toFixed(1)} Hz | F2 MAE = ${(wF2/11).toFixed(1)} Hz | Mean Est VTL = ${(wVtlSum/11).toFixed(2)} cm (Fitch & Giedd 1999 ref: ~14.1-15.2 cm)`);
console.log(`  Men   (11 vowels): F1 MAE = ${(mF1/11).toFixed(1)} Hz | F2 MAE = ${(mF2/11).toFixed(1)} Hz | Mean Est VTL = ${(mVtlSum/11).toFixed(2)} cm (Fitch & Giedd 1999 ref: ~16.5-17.8 cm)`);
assert(wF1 / 11 < 50 && wF2 / 11 < 60, 'Hillenbrand Women MAE exceeded threshold');
assert(mF1 / 11 < 40 && mF2 / 11 < 60, 'Hillenbrand Men MAE exceeded threshold');
assert(wVtlSum / 11 < mVtlSum / 11 - 1.5, 'VTL must separate Women vs Men cleanly');

console.log('\n=== External Calibration 2: Iseli & Alwan (2004/2007) Exact H1*-H2* Inverse-Filter Error (KLGLOTT88) ===');
// Compare measured H1*-H2* WITH vocal tract (/u/ F1=459 Hz, where raw H1-H2 is heavily distorted by F1!)
// against true source H1-H2 WITHOUT vocal tract!
const rawSrc = synthKlglott88({ f0: 186, formants: [], bandwidths: [], oq: 0.60, includeVocalTract: false });
const withVt = synthKlglott88({ f0: 186, formants: [459, 1105, 2735, 4050], bandwidths: [65, 100, 150, 210], oq: 0.60, includeVocalTract: true });

// Measure true source H1-H2 (no formants) vs raw uncorrected H1-H2 vs Iseli-corrected H1*-H2*
const trueH1H2 = BellDSP.iseliGlottalWeight(rawSrc.subarray(1600, 2240), SR, 186, null).h1h2Star;
const rawUncorr = BellDSP.iseliGlottalWeight(withVt.subarray(1600, 2240), SR, 186, null).h1h2Star;
const resWithVt = BellDSP.analyseBuffer(withVt, SR);
const rawErr = Math.abs(rawUncorr - trueH1H2);
const corrErr = Math.abs(resWithVt.h1h2Star - trueH1H2);
console.log(`  KLGLOTT88 /u/ (F0=186 Hz, OQ=0.60): True Source H1-H2 = ${trueH1H2.toFixed(1)} dB`);
console.log(`  Uncorrected H1-H2 (distorted by F1=459 Hz): ${rawUncorr.toFixed(1)} dB (error = ${rawErr.toFixed(1)} dB)`);
console.log(`  B3LL Iseli-corrected H1*-H2*:               ${resWithVt.h1h2Star.toFixed(1)} dB (error = ${corrErr.toFixed(1)} dB)`);
assert(corrErr < rawErr, 'Iseli correction must reduce H1-H2 formant distortion error');
console.log('\nALL EXTERNAL CALIBRATION CHECKS PASSED!');
