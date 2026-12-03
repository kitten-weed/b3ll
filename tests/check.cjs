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

console.log(`\nResults: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
