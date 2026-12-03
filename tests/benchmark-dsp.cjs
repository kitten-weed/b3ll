'use strict';

/*
 * B3LL Acoustic Validation & Benchmark Suite (Layer 3)
 *
 * Generates mathematically exact ground-truth synthetic speech signals using:
 *   - Rosenberg glottal pulse source (controllable F0 + Open Quotient OQ for vocal weight)
 *   - 4-formant Klatt-style digital cascade vocal tract (exact F1-F4, B1-B4)
 *   - Lip radiation filter (+6 dB/oct)
 *   - Optional microphone EQ coloration (+8 dB high-shelf bright condenser vs -8 dB warm laptop mic)
 *   - Optional additive room noise (20 dB SNR)
 *
 * Compares Legacy (Levinson autocorrelation peak-picker + raw Alpha Ratio)
 * against Layer 1 (Burg LPC + Aberth-Ehrlich roots + Viterbi tracking + Iseli H1*-H2* + 2D CPPS).
 */

const assert = require('assert');
const BellDSP = require('../src/bell-dsp.js');

const SR = 16000;

// Rosenberg-C glottal derivative pulse (OQ in [0.35 heavy .. 0.85 breathy/light])
function synthKlattVowel({ f0, formants, bandwidths, oq = 0.55, durSec = 0.9, sr = SR, eqTilt = 0, snrDb = null }) {
  const n = Math.floor(durSec * sr);
  const src = new Float64Array(n);
  const period = sr / f0;
  const openLen = period * oq;
  const riseLen = openLen * 0.72;

  for (let i = 0; i < n; i++) {
    const ph = i % period;
    let g = 0;
    if (ph < riseLen) {
      g = Math.sin((Math.PI * ph) / (2 * riseLen));
    } else if (ph < openLen) {
      g = Math.cos((Math.PI * (ph - riseLen)) / (2 * (openLen - riseLen)));
    }
    src[i] = g;
  }

  // Lip radiation (first difference of glottal flow)
  const rad = new Float64Array(n);
  for (let i = 1; i < n; i++) rad[i] = src[i] - 0.96 * src[i - 1];

  // Cascade 2nd-order digital resonators for each formant (F1..F4)
  let sig = rad;
  for (let m = 0; m < formants.length; m++) {
    const f = formants[m];
    const b = bandwidths[m];
    const r = Math.exp((-Math.PI * b) / sr);
    const a1 = -2 * r * Math.cos((2 * Math.PI * f) / sr);
    const a2 = r * r;
    const gain = 1 + a1 + a2;
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const y1 = i >= 1 ? out[i - 1] : 0;
      const y2 = i >= 2 ? out[i - 2] : 0;
      out[i] = gain * sig[i] - a1 * y1 - a2 * y2;
    }
    sig = out;
  }

  // Optional mic EQ coloration (1st-order tilt filter simulating bright condenser vs muffled laptop mic)
  if (eqTilt !== 0) {
    const colored = new Float64Array(n);
    const c = Math.max(-0.85, Math.min(0.85, eqTilt));
    if (c > 0) {
      // Bright condenser boost (+highs)
      for (let i = 1; i < n; i++) colored[i] = sig[i] - c * sig[i - 1];
    } else {
      // Muffled laptop mic roll-off (-highs)
      const a = -c;
      for (let i = 1; i < n; i++) colored[i] = (1 - a) * sig[i] + a * colored[i - 1];
    }
    sig = colored;
  }

  // Normalize RMS to 0.18
  let sq = 0;
  for (let i = 0; i < n; i++) sq += sig[i] * sig[i];
  const rms = Math.sqrt(sq / n) || 1;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (sig[i] / rms) * 0.18;

  // Optional deterministic pseudo-random room noise
  if (snrDb !== null) {
    let seed = 1337;
    const noiseAmp = 0.18 / Math.pow(10, snrDb / 20);
    for (let i = 0; i < n; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const u = (seed / 4294967296) * 2 - 1;
      out[i] += u * noiseAmp * 1.73;
    }
  }
  return out;
}

// Legacy formant median helper for direct A/B comparison
function legacyFormantsOnBuffer(buf) {
  const f1s = [], f2s = [];
  for (let s = 0; s + 640 <= buf.length; s += 320) {
    const res = BellDSP.lpcFormantsLegacy(buf.subarray(s, s + 640), SR);
    if (res && res.f1) f1s.push(res.f1);
    if (res && res.f2) f2s.push(res.f2);
  }
  return { f1: BellDSP.median(f1s), f2: BellDSP.median(f2s) };
}

console.log('=== B3LL v1.3.0 Acoustic Validation & A/B Benchmark ===\n');

// -------------------------------------------------------------------------
// BENCHMARK 1: Formant Tracking Accuracy across Feminine, Androgynous & Masculine Vowels
// -------------------------------------------------------------------------
const VOWEL_CASES = [
  { name: 'Fem /i/ (235 Hz)',   f0: 235, formants: [310, 2790, 3310, 4200], bandwidths: [60, 100, 140, 200] },
  { name: 'Fem /e/ (220 Hz)',   f0: 220, formants: [480, 2380, 3020, 4100], bandwidths: [70, 110, 150, 200] },
  { name: 'Fem /a/ (215 Hz)',   f0: 215, formants: [820, 1380, 2810, 4050], bandwidths: [85, 115, 160, 220] },
  { name: 'Fem /u/ (240 Hz)',   f0: 240, formants: [370, 950,  2670, 3950], bandwidths: [65, 95,  150, 220] },
  { name: 'NB  /ae/ (170 Hz)',  f0: 170, formants: [680, 1850, 2620, 3750], bandwidths: [75, 110, 150, 200] },
  { name: 'Masc /a/ (115 Hz)',  f0: 115, formants: [710, 1120, 2440, 3500], bandwidths: [80, 105, 150, 200] },
  { name: 'Masc /i/ (120 Hz)',  f0: 120, formants: [280, 2250, 2890, 3650], bandwidths: [60, 95,  140, 190] },
  { name: 'Fem /a/ + 20dB SNR', f0: 220, formants: [820, 1380, 2810, 4050], bandwidths: [85, 115, 160, 220], snrDb: 20 }
];

let oldF1Err = 0, oldF2Err = 0, newF1Err = 0, newF2Err = 0, f0Err = 0;
console.log('1) Formant Tracking (Legacy Autocorrelation Peak-Pick vs. Burg Root-Solved + Viterbi)');
console.log('Case                 | True F1/F2  | Legacy F1/F2 | Burg+Viterbi F1/F2 | F0');
console.log('---------------------|-------------|--------------|--------------------|-------');

for (const c of VOWEL_CASES) {
  const sig = synthKlattVowel(c);
  const leg = legacyFormantsOnBuffer(sig);
  const res = BellDSP.analyseBuffer(sig, SR);
  const tf1 = c.formants[0], tf2 = c.formants[1];
  oldF1Err += Math.abs((leg.f1 || 0) - tf1);
  oldF2Err += Math.abs((leg.f2 || 0) - tf2);
  newF1Err += Math.abs((res.f1 || 0) - tf1);
  newF2Err += Math.abs((res.f2 || 0) - tf2);
  f0Err += Math.abs((res.f0 || 0) - c.f0);
  console.log(
    `${c.name.padEnd(20)} | ${String(tf1).padStart(4)}/${String(tf2).padEnd(5)} | ` +
    `${String(Math.round(leg.f1||0)).padStart(4)}/${String(Math.round(leg.f2||0)).padEnd(6)} | ` +
    `${String(res.f1||0).padStart(4)}/${String(res.f2||0).padEnd(13)} | ${res.f0} Hz`
  );
}

const nV = VOWEL_CASES.length;
console.log(`\n   F0 MAE:     ${(f0Err / nV).toFixed(2)} Hz`);
console.log(`   Legacy MAE: F1 = ${(oldF1Err / nV).toFixed(1)} Hz | F2 = ${(oldF2Err / nV).toFixed(1)} Hz`);
console.log(`   Burg   MAE: F1 = ${(newF1Err / nV).toFixed(1)} Hz | F2 = ${(newF2Err / nV).toFixed(1)} Hz`);

assert(newF1Err / nV < 45, `Burg F1 MAE too high: ${newF1Err / nV}`);
assert(newF2Err / nV < 95, `Burg F2 MAE too high: ${newF2Err / nV}`);
assert(newF2Err < oldF2Err, 'Expected Burg+Viterbi F2 MAE to beat Legacy Levinson peak-picking');

// -------------------------------------------------------------------------
// BENCHMARK 2: Vocal Weight (Open Quotient Sweep) + Mic-EQ Resilience
// -------------------------------------------------------------------------
console.log('\n2) Vocal Weight Monotonicity & Mic-EQ Resilience (Raw Alpha Ratio vs. Iseli H1*-H2*)');
const oqHeavy = BellDSP.analyseBuffer(synthKlattVowel({ f0: 195, formants: [650, 1650, 2750, 3850], bandwidths: [75, 110, 155, 200], oq: 0.38 }), SR);
const oqModal = BellDSP.analyseBuffer(synthKlattVowel({ f0: 195, formants: [650, 1650, 2750, 3850], bandwidths: [75, 110, 155, 200], oq: 0.60 }), SR);
const oqLight = BellDSP.analyseBuffer(synthKlattVowel({ f0: 195, formants: [650, 1650, 2750, 3850], bandwidths: [75, 110, 155, 200], oq: 0.84 }), SR);

console.log(`   Heavy (OQ=0.38): H1*-H2* = ${oqHeavy.h1h2Star} dB | weightNorm = ${oqHeavy.weightNorm}`);
console.log(`   Modal (OQ=0.60): H1*-H2* = ${oqModal.h1h2Star} dB | weightNorm = ${oqModal.weightNorm}`);
console.log(`   Light (OQ=0.84): H1*-H2* = ${oqLight.h1h2Star} dB | weightNorm = ${oqLight.weightNorm}`);
assert(oqLight.h1h2Star > oqHeavy.h1h2Star, 'Lighter open-quotient voice must yield higher H1*-H2*');
assert(oqHeavy.weightNorm > oqLight.weightNorm, 'Heavier voice must yield higher weightNorm');

// Mic EQ stress test: same voice through bright condenser (+0.65) vs muffled laptop mic (-0.65)
const micBright = BellDSP.analyseBuffer(synthKlattVowel({ f0: 210, formants: [580, 1900, 2850, 3900], bandwidths: [70, 105, 150, 200], oq: 0.62, eqTilt: 0.65 }), SR);
const micWarm   = BellDSP.analyseBuffer(synthKlattVowel({ f0: 210, formants: [580, 1900, 2850, 3900], bandwidths: [70, 105, 150, 200], oq: 0.62, eqTilt: -0.65 }), SR);
const alphaDrift = Math.abs(micBright.alphaRatio - micWarm.alphaRatio);
const h1h2Drift  = Math.abs(micBright.h1h2Star - micWarm.h1h2Star);
console.log(`   Mic-EQ Drift (Bright vs Muffled): Raw Alpha Ratio drifted ${alphaDrift.toFixed(1)} dB | Iseli H1*-H2* drifted only ${h1h2Drift.toFixed(1)} dB`);
assert(h1h2Drift < alphaDrift, 'Formant-corrected H1*-H2* must be far more resilient to mic EQ than raw Alpha Ratio');

// -------------------------------------------------------------------------
// BENCHMARK 3: Vocal Tract Length (VTL) / Formant Dispersion Ordering
// -------------------------------------------------------------------------
console.log('\n3) Estimated Vocal Tract Length (VTL) / Formant Dispersion');
const vtlSmall = BellDSP.analyseBuffer(synthKlattVowel({ f0: 230, formants: [620, 1860, 3100, 4340], bandwidths: [70, 105, 150, 200] }), SR);
const vtlLarge = BellDSP.analyseBuffer(synthKlattVowel({ f0: 120, formants: [500, 1500, 2500, 3500], bandwidths: [70, 105, 150, 200] }), SR);
console.log(`   Bright/Small Tract (true ~14.1 cm): est VTL = ${vtlSmall.vtlCm} cm (DeltaF = ${vtlSmall.deltaF} Hz)`);
console.log(`   Dark/Large   Tract (true ~17.5 cm): est VTL = ${vtlLarge.vtlCm} cm (DeltaF = ${vtlLarge.deltaF} Hz)`);
assert(vtlSmall.vtlCm < vtlLarge.vtlCm, 'Smaller vocal tract must measure shorter VTL than larger tract');


// -------------------------------------------------------------------------
// BENCHMARK 4: Layer 1+2 Hybrid Stress Test (High-F0 310 Hz + Noisy 12 dB SNR)
// -------------------------------------------------------------------------
console.log('\n4) Layer 1+2 Hybrid Stress Test (High-F0 310 Hz & 12 dB Noisy Laptop Mic)');
const stressCases = [
  { name: 'High-F0 Fem /e/ (310 Hz)', f0: 310, formants: [490, 2320, 3050, 4150], bandwidths: [70, 110, 150, 200] },
  { name: 'Noisy Fem /a/ (12 dB SNR)', f0: 225, formants: [810, 1410, 2820, 4050], bandwidths: [85, 115, 160, 220], snrDb: 12 }
];
for (const sc of stressCases) {
  const sig = synthKlattVowel(sc);
  const res = BellDSP.analyseBuffer(sig, SR);
  console.log(`   ${sc.name.padEnd(26)} | Method: ${res.method} | True ${sc.formants[0]}/${sc.formants[1]} -> Est ${res.f1}/${res.f2} Hz | OQ=${res.neuralOq}`);
  assert(res.method === 'offline-v4-hybrid', 'Expected Layer 1+2 hybrid mode');
  assert(Math.abs(res.f1 - sc.formants[0]) < 90, 'Stress F1 error too high');
  assert(Math.abs(res.f2 - sc.formants[1]) < 180, 'Stress F2 error too high');
}

console.log('\nALL ACOUSTIC BENCHMARKS PASSED!');
