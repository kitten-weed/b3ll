'use strict';

/*
 * Bell / tests/check.cjs
 *
 * Zero-dependency Node regression, DSP, curriculum, data, audio-vault,
 * glossary-integrity, and privacy/CSP verification suite.
 * Run: node tests/check.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');

const BellData = require(path.join(SRC, 'bell-data.js'));
const BellCurriculum = require(path.join(SRC, 'bell-curriculum.js'));
const BellDSP = require(path.join(SRC, 'bell-dsp.js'));
const BellAudio = require(path.join(SRC, 'bell-audio-vault.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    failed += 1;
    console.error(`  FAIL: ${name}\n    ${err && err.stack ? err.stack.split('\n')[0] : err}`);
  }
}

function synthSine(hz, sr, seconds, amp = 0.5) {
  const n = Math.floor(sr * seconds);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = amp * Math.sin(2 * Math.PI * hz * (i / sr));
  }
  return out;
}

function synthVowel(f0, f1, f2, sr, seconds) {
  const n = Math.floor(sr * seconds);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (let h = 1; h <= 24; h++) {
      const fh = f0 * h;
      if (fh >= sr * 0.45) break;
      const g1 = Math.exp(-Math.pow((fh - f1) / 140, 2));
      const g2 = Math.exp(-Math.pow((fh - f2) / 220, 2));
      const gain = (0.04 + 2.2 * g1 + 1.6 * g2) / Math.pow(h, 1.6);
      s += gain * Math.sin(2 * Math.PI * fh * t);
    }
    out[i] = s * 0.12;
  }
  return out;
}

console.log('Running Bell v1.2.0 zero-dependency verification suite...');

// ---- 1. BellData ----
test('BellData: default profile is v3 with valid defaults', () => {
  const p = BellData.defaultProfile();
  assert.equal(p.version, 3);
  assert.equal(p.trackId, 'fem');
  assert.equal(p.singRootMidi, 57);
  assert.deepEqual(p.takes, []);
  assert.equal(p.settings.psx, true);
});

test('BellData: migrates v1/v2 15-node path to 19-node v2 schema', () => {
  const legacy = {
    visited: true,
    trackId: 'masc',
    takes: [
      { trackId: 'masc', avgF0: 118, avgF2: 1210, ts: 1700000000000, dur: 4.2 },
      { trackId: 'bad', avgF0: 99999, avgF2: 50, ts: -1 },
      null
    ],
    path: { nodeIndex: 5, xp: 60, streak: 3, restDays: 1, completed: ['f1', 'f2', 'f3', 'f4', 'f5'] }
  };
  const p = BellData.sanitizeProfile(legacy);
  assert.equal(p.takes.length, 1);
  assert.equal(p.path.schema, 2);
  assert.equal(p.path.nodeIndex, 6);
  assert.ok(p.path.completed.includes('n6'));
});

test('BellData: enforces 400-take cap and chronological sort', () => {
  const takes = [];
  for (let i = 0; i < 450; i++) {
    takes.push({ trackId: 'fem', avgF0: 205, avgF2: 2150, ts: 1700000000000 + (450 - i) * 1000, dur: 3.1 });
  }
  const p = BellData.sanitizeProfile({ takes });
  assert.equal(p.takes.length, 400);
  assert.ok(p.takes[0].ts < p.takes[p.takes.length - 1].ts);
});

test('BellData: formats 24-column CSV with escaping', () => {
  const headerCols = BellData.CSV_HEADER.split(',');
  assert.equal(headerCols.length, 24);
  const csv = BellData.formatCSV([{
    trackId: 'singer',
    avgF0: 220,
    avgF2: 2040,
    ts: 1700000000000,
    dur: 5.5,
    somatic: 'easy',
    acoustics: { f1: 500, cpps: 14.2, hnr: 18.4, confidence: 0.91, f0P5: 198, tilt: -6.2, weightLabel: 'light' },
    singing: { rootMidi: 57, centsMed: 4.2, centsIqr: 11.5, rangeLoHz: 195, rangeHiHz: 330, sprDb: -4.1, vibRateHz: 5.8, vibExtCents: 38, glideBreaks: 0 }
  }]);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[1].split(',').length, 24);
});

test('BellData: summarize ignores demo takes and computes deltas', () => {
  const sum = BellData.summarize([
    { trackId: 'fem', avgF0: 190, avgF2: 1900, ts: 1000, dur: 3, demo: false },
    { trackId: 'fem', avgF0: 240, avgF2: 2500, ts: 2000, dur: 3, demo: true },
    { trackId: 'fem', avgF0: 210, avgF2: 2150, ts: 3000, dur: 3, demo: false }
  ], 'fem');
  assert.equal(sum.count, 2);
  assert.equal(sum.demoCount, 1);
  assert.equal(sum.deltaF0, 20);
  assert.equal(sum.deltaF2, 250);
});

// ---- 2. BellCurriculum ----
test('BellCurriculum: 19 nodes across 3 units (6 + 7 + 6)', () => {
  assert.equal(BellCurriculum.TOTAL_LESSONS, 19);
  assert.equal(BellCurriculum.UNITS.length, 3);
  assert.deepEqual(BellCurriculum.UNITS.map((u) => u.lessons.length), [6, 7, 6]);
});

test('BellCurriculum: 28 authored deck lines for every track', () => {
  ['fem', 'masc', 'nb', 'singer'].forEach((id) => {
    assert.equal(BellCurriculum.DECKS[id].length, 28, `${id} deck length`);
    BellCurriculum.DECKS[id].forEach((line, idx) => {
      assert.ok(line.text && line.text.length > 0, `${id} slot ${idx} text`);
      assert.ok(Array.isArray(line.words) && line.words.length > 0, `${id} slot ${idx} words`);
    });
  });
});

test('BellCurriculum: track-tailored goalFor, cueFor, whyFor work across all 19 nodes', () => {
  BellCurriculum.LESSONS.forEach(({ lesson }) => {
    ['fem', 'masc', 'nb', 'singer'].forEach((track) => {
      assert.ok(BellCurriculum.goalFor(lesson, track).length > 10, `${lesson.id} goalFor ${track}`);
      assert.ok(BellCurriculum.cueFor(lesson, track).length > 10, `${lesson.id} cueFor ${track}`);
      assert.ok(lesson.scripts[track] && lesson.scripts[track].text.length > 0, `${lesson.id} script ${track}`);
    });
    assert.ok(BellCurriculum.whyFor(lesson).length > 15, `${lesson.id} why`);
  });
});

test('BellCurriculum: streak + 2 rest days + node completion progression', () => {
  let pathState = BellCurriculum.defaultPath();
  const day1 = new Date('2026-11-01T12:00:00').getTime();
  const day3 = new Date('2026-11-03T12:00:00').getTime();
  const day4 = new Date('2026-11-04T12:00:00').getTime();

  let res = BellCurriculum.recordPractice(pathState, { now: day1, lessonId: 'n1', minutes: 4, xp: 10 });
  assert.equal(res.event.completed, true);
  assert.equal(res.path.nodeIndex, 1);
  assert.equal(res.path.streak, 1);

  // Skip 1 day -> uses 1 banked rest day, keeps streak
  res = BellCurriculum.recordPractice(res.path, { now: day3, lessonId: 'n2', minutes: 5, xp: 10 });
  assert.equal(res.event.restUsed, true);
  assert.equal(res.path.restDays, 1);
  assert.equal(res.path.streak, 1);

  // Consecutive next day -> increments streak
  res = BellCurriculum.recordPractice(res.path, { now: day4, lessonId: 'n3', minutes: 5, xp: 10 });
  assert.equal(res.path.streak, 2);
  assert.equal(res.path.nodeIndex, 3);
});

test('BellCurriculum: singing note names and MIDI->Hz math', () => {
  assert.equal(BellCurriculum.noteName(69), 'A4');
  assert.equal(BellCurriculum.noteName(57), 'A3');
  assert.ok(Math.abs(BellCurriculum.midiToHz(69) - 440) < 0.01);
  assert.equal(BellCurriculum.noteForInterval(57, 7), 'E4');
});

// ---- 3. BellDSP ----
[16000, 44100, 48000].forEach((sr) => {
  [110, 220, 330, 440].forEach((hz) => {
    test(`BellDSP: YIN tracks ${hz} Hz at ${sr} Hz`, () => {
      const sig = synthSine(hz, sr, 0.45);
      const res = BellDSP.analyseBuffer(sig, sr);
      assert.ok(res && Number.isFinite(res.f0), 'f0 present');
      assert.ok(Math.abs(res.f0 - hz) / hz < 0.03, `expected ~${hz}, got ${res.f0}`);
    });
  });
});

test('BellDSP: handles silence, DC offset, and empty input without NaN', () => {
  const silence = new Float32Array(16000);
  const dc = new Float32Array(16000).fill(0.25);
  const r1 = BellDSP.analyseBuffer(silence, 16000);
  const r2 = BellDSP.analyseBuffer(dc, 16000);
  assert.ok(r1 === null || r1.f0 === null || r1.voicedFrames === 0);
  assert.ok(r2 === null || r2.f0 === null || r2.voicedFrames === 0);
  assert.equal(BellDSP.analyseBuffer(new Float32Array(0), 16000), null);
});

test('BellDSP: LPC formants distinguish front vs back synthetic vowels', () => {
  const front = synthVowel(210, 350, 2250, 16000, 0.5);
  const back = synthVowel(130, 500, 1000, 16000, 0.5);
  const rFront = BellDSP.analyseBuffer(front, 16000);
  const rBack = BellDSP.analyseBuffer(back, 16000);
  assert.ok(rFront && rBack);
  assert.ok(rFront.f2 > rBack.f2 + 300, `front F2 (${rFront.f2}) should exceed back F2 (${rBack.f2})`);
});

test('BellDSP: centsFromHz and vibratoFromContour', () => {
  assert.ok(Math.abs(BellDSP.centsFromHz(440, 440)) < 0.01);
  assert.ok(Math.abs(BellDSP.centsFromHz(880, 440) - 1200) < 0.5);
  const contour = [];
  const indices = [];
  for (let i = 0; i < 80; i++) {
    contour.push(220 * Math.pow(2, (35 * Math.sin(2 * Math.PI * 5.8 * (i * 0.02))) / 1200));
    indices.push(i);
  }
  const vib = BellDSP.vibratoFromContour(contour, indices, 0.02);
  const vr = vib && (vib.vibRateHz ?? vib.rateHz);
  assert.ok(vr >= 4.5 && vr <= 7.5, `vibrato rate ${vr}`);
});

// ---- 4. BellAudio Vault ----
test('BellAudio: 2-slot RAM vault, 60s bound, deterministic zeroing on purgeAll', () => {
  const v = new BellAudio.AudioVault();
  const s1 = new Float32Array(24000 * 2).fill(0.5);
  const s2 = new Float32Array(24000 * 70).fill(0.25); // exceeds 60s cap
  assert.equal(v.storeSamples(s1, 24000), true);
  assert.equal(v.hasCurrent(), true);
  assert.equal(v.hasPrior(), false);

  assert.equal(v.storeSamples(s2, 24000), true);
  assert.equal(v.hasPrior(), true);
  assert.equal(v.currentDuration(), 60); // clamped to 60s

  const refCurrent = v.current.samples;
  const refPrior = v.prior.samples;
  v.purgeAll();
  assert.equal(v.hasCurrent(), false);
  assert.equal(v.hasPrior(), false);
  assert.equal(refCurrent[0], 0);
  assert.equal(refPrior[0], 0);
});

// ---- 5. Glossary, Diagrams, Curriculum & Security/Privacy Integrity ----
test('Integrity: every HTML data-jargon, lesson.concept, and [[key|word]] resolves in BELL_ANSWERS', () => {
  const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(SRC, 'app.js'), 'utf8');

  const mAns = appJs.match(/const BELL_ANSWERS = \{([\s\S]*?)\n  \};/);
  assert.ok(mAns, 'BELL_ANSWERS block found');
  const answerKeys = new Set([...mAns[1].matchAll(/^\s{4}([a-z0-9_]+):\s*\{/gm)].map((m) => m[1]));

  const mDiag = appJs.match(/function renderDiagramSVG\(type\) \{([\s\S]*?)\n  \}/);
  assert.ok(mDiag, 'renderDiagramSVG found');
  const diagKeys = new Set([
    ...[...mDiag[1].matchAll(/([a-z0-9_]+):\s*`/g)].map((m) => m[1]),
    ...[...mDiag[1].matchAll(/type === '([a-z0-9_]+)'/g)].map((m) => m[1])
  ]);

  // All HTML data-jargon
  for (const m of html.matchAll(/data-jargon="([^"]+)"/g)) {
    assert.ok(answerKeys.has(m[1]), `HTML data-jargon="${m[1]}" missing from BELL_ANSWERS`);
  }

  // All curriculum lesson concepts
  for (const { lesson } of BellCurriculum.LESSONS) {
    assert.ok(answerKeys.has(lesson.concept), `lesson ${lesson.id} concept "${lesson.concept}" missing from BELL_ANSWERS`);
  }

  // All [[key|label]] tokens in BELL_ANSWERS & app.js strings (ignoring doc comment placeholder)
  for (const m of appJs.matchAll(/\[\[([a-z0-9_]+)\|[^\]]+\]\]/g)) {
    if (m[1] === 'key') continue;
    assert.ok(answerKeys.has(m[1]), `[[${m[1]}|...]] missing from BELL_ANSWERS`);
  }

  // All diagram references in BELL_ANSWERS resolve in renderDiagramSVG
  for (const m of mAns[1].matchAll(/diagram:\s*'([^']+)'/g)) {
    assert.ok(diagKeys.has(m[1]), `BELL_ANSWERS diagram '${m[1]}' missing from renderDiagramSVG`);
  }
});

test('Security & Privacy: strict offline CSP and zero outbound network calls in src/', () => {
  const html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  assert.ok(html.includes("connect-src 'none'"), 'CSP must lock connect-src to none');
  const jsFiles = fs.readdirSync(SRC).filter((f) => f.endsWith('.js') && f !== 'sw.js');
  jsFiles.forEach((f) => {
    const content = fs.readFileSync(path.join(SRC, f), 'utf8');
    assert.ok(!/\bfetch\s*\(/.test(content), `${f} must not call fetch()`);
    assert.ok(!/\bXMLHttpRequest\b/.test(content), `${f} must not use XMLHttpRequest`);
    assert.ok(!/\bWebSocket\b/.test(content), `${f} must not use WebSocket`);
  });
});

test('BellData: wordMemory round-trip persists struggled words', () => {
  const p = BellData.sanitizeProfile({
    wordMemory: [{ word: 'Silver', trackId: 'fem', misses: 2, hits: 1, lastMissed: 1700000000000, lastCue: 'keep jaw loose' }]
  });
  assert.strictEqual(p.wordMemory.length, 1);
  assert.strictEqual(p.wordMemory[0].word, 'silver');
  assert.strictEqual(p.wordMemory[0].misses, 2);
});


// --- Forced Acoustic Word Alignment Tests (v1.7.0) ---
(function testForcedWordAlignment() {
  const sr = 16000;
  function makeSpokenPhrase(specs, leadSec, trailSec) {
    const totalSec = leadSec + specs.reduce((s, x) => s + x.dur + (x.pause || 0), 0) + trailSec;
    const buf = new Float32Array(Math.round(totalSec * sr));
    // Subtle room noise floor (~ -58 dB)
    for (let i = 0; i < buf.length; i++) {
      buf[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.0008;
    }
    const groundTruth = [];
    let cursor = leadSec;
    specs.forEach((sp) => {
      const s0 = Math.round(cursor * sr);
      const len = Math.round(sp.dur * sr);
      const f0 = sp.f0 || 210;
      const f2 = sp.f2 || 1950;
      for (let i = 0; i < len && s0 + i < buf.length; i++) {
        const t = i / sr;
        const env = Math.sin(Math.PI * (i / len));
        // Harmonic pulse + formant resonance
        const sig = 0.25 * Math.sin(2 * Math.PI * f0 * t)
                  + 0.18 * Math.sin(2 * Math.PI * (f0 * 2) * t)
                  + 0.14 * Math.sin(2 * Math.PI * f2 * t);
        buf[s0 + i] += env * sig;
      }
      groundTruth.push({ word: sp.word, start: cursor, end: cursor + sp.dur });
      cursor += sp.dur + (sp.pause || 0);
    });
    return { buf, groundTruth };
  }

  // Test 1: Heavy leading/trailing silence (1.8s lead, 1.6s trail) + uneven word lengths + mid-phrase pause!
  const specs = [
    { word: 'The',         dur: 0.16, pause: 0.05, f0: 215, f2: 1700 },
    { word: 'twilight',    dur: 0.48, pause: 0.07, f0: 225, f2: 2150 },
    { word: 'lanterns',    dur: 0.46, pause: 0.24, f0: 220, f2: 1850 }, // 240ms breath pause!
    { word: 'glow',        dur: 0.34, pause: 0.06, f0: 210, f2: 1250 },
    { word: 'softly',      dur: 0.42, pause: 0.06, f0: 218, f2: 1550 },
    { word: 'over',        dur: 0.32, pause: 0.05, f0: 212, f2: 1350 },
    { word: 'the',         dur: 0.15, pause: 0.04, f0: 205, f2: 1650 },
    { word: 'observatory', dur: 0.78, pause: 0.00, f0: 198, f2: 1750 },
  ];
  const { buf, groundTruth } = makeSpokenPhrase(specs, 1.8, 1.6);
  // Inject a 15ms mic click at 0.12s to verify click rejection!
  for (let i = 0; i < 200; i++) buf[Math.round(0.12 * sr) + i] += 0.22 * Math.sin(i * 0.5);

  const analysis = BellDSP.analyseBuffer(buf, sr);
  const aligned = BellDSP.alignWords(buf, sr, specs.map((s) => s.word), analysis);
  assert(aligned && aligned.words.length === specs.length, 'alignWords returns all words');
  assert(aligned.spokenCount === specs.length, `all words detected as spoken (got ${aligned.spokenCount}/${specs.length})`);
  assert(aligned.activeStart >= 1.65 && aligned.activeStart <= 1.85, `leading silence + click trimmed (activeStart=${aligned.activeStart}s)`);

  let maxMidErr = 0;
  for (let i = 0; i < specs.length; i++) {
    const gt = groundTruth[i];
    const al = aligned.words[i];
    const gtMid = (gt.start + gt.end) * 0.5;
    const alMid = al.sliceStart + al.sliceDur * 0.5;
    const err = Math.abs(alMid - gtMid);
    if (err > maxMidErr) maxMidErr = err;
    // Verify each aligned word actually overlaps its ground-truth word!
    const overlap = Math.min(gt.end, al.sliceStart + al.sliceDur) - Math.max(gt.start, al.sliceStart);
    assert(overlap > 0.05, `word "${gt.word}" overlaps ground truth (overlap=${overlap.toFixed(3)}s, al=[${al.sliceStart},${(al.sliceStart+al.sliceDur).toFixed(2)}], gt=[${gt.start.toFixed(2)},${gt.end.toFixed(2)}])`);
  }
  assert(maxMidErr < 0.18, `word midpoint error stays tight across uneven lengths & pauses (maxMidErr=${maxMidErr.toFixed(3)}s)`);
  console.log(`  [PASS] Forced Word Aligner: ${aligned.spokenCount}/${specs.length} spoken, activeStart=${aligned.activeStart}s (gt 1.80s), maxMidErr=${(maxMidErr*1000).toFixed(0)}ms`);
})();


// --- Rigorous Zero-Fake & Continuous Speech Stress Tests (v1.7.0) ---
(function testAlignmentRigorousEdgeCases() {
  const sr = 16000;

  // Case A: Pure silence / room noise ONLY -> MUST return null (ZERO fake measurements!)
  const silentBuf = new Float32Array(sr * 3);
  for (let i = 0; i < silentBuf.length; i++) silentBuf[i] = (Math.sin(i * 17.3) % 1) * 0.0004;
  const silentAl = BellDSP.alignWords(silentBuf, sr, ['The', 'twilight', 'lanterns'], BellDSP.analyseBuffer(silentBuf, sr));
  assert(silentAl === null, 'pure silence MUST return null (zero fake measurements)');

  // Case B: Continuous connected speech (ZERO silence gaps between words, only ~6dB consonant dips!)
  const connSpecs = [
    { word: 'Sweet',  dur: 0.34, f0: 230, f2: 2550 },
    { word: 'silver', dur: 0.44, f0: 225, f2: 2050 },
    { word: 'tea',    dur: 0.30, f0: 235, f2: 2650 },
    { word: 'glows',  dur: 0.46, f0: 210, f2: 1180 },
  ];
  const lead = 0.65, trail = 0.75;
  const totalSec = lead + connSpecs.reduce((s, x) => s + x.dur, 0) + trail;
  const connBuf = new Float32Array(Math.round(totalSec * sr));
  for (let i = 0; i < connBuf.length; i++) connBuf[i] = (Math.sin(i * 12.9898) % 1) * 0.0007;
  let cur = lead;
  const connGt = [];
  connSpecs.forEach((sp) => {
    const s0 = Math.round(cur * sr), len = Math.round(sp.dur * sr);
    for (let i = 0; i < len && s0 + i < connBuf.length; i++) {
      const t = i / sr;
      // Dip only to 0.35x at boundaries (never silent!) to simulate true connected speech
      const env = 0.35 + 0.65 * Math.sin(Math.PI * (i / len));
      connBuf[s0 + i] += env * (0.24 * Math.sin(2 * Math.PI * sp.f0 * t) + 0.16 * Math.sin(2 * Math.PI * sp.f2 * t));
    }
    connGt.push({ word: sp.word, start: cur, end: cur + sp.dur });
    cur += sp.dur;
  });
  const connAn = BellDSP.analyseBuffer(connBuf, sr);
  const connAl = BellDSP.alignWords(connBuf, sr, connSpecs.map((s) => s.word), connAn);
  assert(connAl && connAl.spokenCount === 4, `connected speech aligns all 4 words (got ${connAl && connAl.spokenCount})`);
  let connMaxErr = 0;
  for (let i = 0; i < 4; i++) {
    const gtMid = (connGt[i].start + connGt[i].end) * 0.5;
    const alMid = connAl.words[i].sliceStart + connAl.words[i].sliceDur * 0.5;
    connMaxErr = Math.max(connMaxErr, Math.abs(alMid - gtMid));
    assert(connAl.words[i].measured === true, `connected word "${connGt[i].word}" has real measured acoustics`);
  }
  assert(connMaxErr < 0.14, `connected speech midpoint error tight (${(connMaxErr*1000).toFixed(0)}ms)`);

  // Case C: Unvoiced whisper / breath only (high-freq noise, zero F0 voicing) -> MUST NOT fabricate F0/F2!
  const whisperBuf = new Float32Array(sr * 2);
  let seed = 42;
  for (let i = Math.round(0.4 * sr); i < Math.round(1.5 * sr); i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    whisperBuf[i] = ((seed / 4294967296) - 0.5) * 0.18;
  }
  const whAn = BellDSP.analyseBuffer(whisperBuf, sr);
  const whAl = BellDSP.alignWords(whisperBuf, sr, ['soft', 'breath'], whAn);
  if (whAl) {
    whAl.words.forEach((w) => {
      assert(w.measured === false && w.f0 === null && w.f2 === null, `unvoiced whisper "${w.word}" must not fabricate F0/F2 (got f0=${w.f0}, f2=${w.f2})`);
    });
  }

  // Case D: Truncated take (only 2 words spoken for an 8-word phrase -> MUST NOT stretch into 8 fake words!)
  const truncBuf = new Float32Array(sr * 2);
  for (let i = Math.round(0.4 * sr); i < Math.round(0.95 * sr); i++) {
    const t = i / sr;
    truncBuf[i] = 0.25 * Math.sin(2 * Math.PI * 220 * t) + 0.14 * Math.sin(2 * Math.PI * 2100 * t);
  }
  const trAn = BellDSP.analyseBuffer(truncBuf, sr);
  const trAl = BellDSP.alignWords(truncBuf, sr, ['The', 'twilight', 'lanterns', 'glow', 'softly', 'over', 'the', 'water'], trAn);
  assert(trAl && trAl.partialTake === true, 'short 0.55s speech for 8-word phrase MUST be flagged partialTake=true');
  assert(trAl.measuredCount < 5, `truncated take must leave trailing unspoken words unmeasured (got ${trAl.measuredCount}/8)`);
  assert(trAl.words[7].measured === false && trAl.words[7].f0 === null, 'unspoken final word must have measured=false and f0=null');

  console.log(`  [PASS] Rigorous Zero-Fake & Connected-Speech Calibration: silence=null, connected maxErr=${(connMaxErr*1000).toFixed(0)}ms, whisper=ungraded (0 fake Hz)`);
})();

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
