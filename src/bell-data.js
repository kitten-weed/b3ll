/*
 * Bell's ledger, profile migration and CSV export.
 *
 * v3 keeps the same local-only, 400-take-bounded profile while adding the
 * optional singing evidence and somatic check-in. Older v1/v2 profiles are
 * sanitized and their 15-node path is remapped into v1.1's 19-node path.
 * Runs in the renderer (window.BellData) and in Node for tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BellData = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TRACK_IDS = ['fem', 'masc', 'nb', 'singer'];
  var TRACK_NAMES = {
    fem: 'feminization',
    masc: 'masculinization',
    nb: 'androgyny',
    singer: 'singer extension'
  };
  var MAX_TAKES = 400;
  var MOTION_PREFERENCES = ['system', 'full', 'calm'];
  var CSV_HEADER_BASE = 'date,time,focus,take_type,median_f0_hz,median_f2_hz,f1_lpc_hz,cpps_db,hnr_db,confidence,duration_s';
  var CSV_HEADER = CSV_HEADER_BASE + ',f0_p5_hz,tilt_db,weight_label,somatic_feel,sing_root_midi,cents_med,cents_iqr,range_lo_hz,range_hi_hz,spr_db,vib_rate_hz,vib_ext_cents,glide_breaks';
  var SOMATIC_FEELS = ['easy', 'tight', 'unsure'];

  var LEGACY_ORDER = ['f1', 'f2', 'f3', 'f4', 'f5', 'r1', 'r2', 'r3', 'r4', 'r5', 'c1', 'c2', 'c3', 'c4', 'c5'];
  var LEGACY_15_TO_19_MAP = {
    f1: 'n1', f2: 'n3', f3: 'n4', f4: 'n5', f5: 'n6',
    r1: 'n7', r2: 'n8', r3: 'n10', r4: 'n12', r5: 'n13',
    c1: 'n14', c2: 'n15', c3: 'n17', c4: 'n18', c5: 'n19'
  };
  var NEW_NODE_INDEX = {
    n1: 0, n2: 1, n3: 2, n4: 3, n5: 4, n6: 5,
    n7: 6, n8: 7, n9: 8, n10: 9, n11: 10, n12: 11, n13: 12,
    n14: 13, n15: 14, n16: 15, n17: 16, n18: 17, n19: 18
  };

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function trackIdFor(value) {
    if (TRACK_IDS.indexOf(value) !== -1) return value;
    if (typeof value === 'string') {
      var lowered = value.toLowerCase();
      for (var i = 0; i < TRACK_IDS.length; i++) {
        var id = TRACK_IDS[i];
        if (TRACK_NAMES[id] === lowered) return id;
      }
      if (lowered === 'nb' || lowered === 'nonbinary' || lowered === 'androgynous') return 'nb';
    }
    return null;
  }

  function defaultSettings() {
    return { sound: true, motion: 'system', psx: true, micDeviceId: '' };
  }

  function defaultDeckSlots() {
    return { fem: 0, masc: 0, nb: 0, singer: 0 };
  }

  function defaultProfile() {
    return {
      version: 3,
      visited: false,
      trackId: 'fem',
      preferredMode: 'full_drill',
      singRootMidi: 57,
      deckSlots: defaultDeckSlots(),
      takes: [],
      wordMemory: [],
      sessionsCount: 0,
      path: {},
      settings: defaultSettings()
    };
  }

  function rounded(value, digits) {
    var scale = Math.pow(10, digits);
    return Math.round(value * scale) / scale;
  }

  function metric(raw, min, max, digits) {
    if (raw === null || raw === undefined || raw === '') return null;
    var value = Number(raw);
    if (!isFiniteNumber(value)) return null;
    return rounded(clamp(value, min, max), digits);
  }

  function textChoice(raw, choices) {
    return typeof raw === 'string' && choices.indexOf(raw) !== -1 ? raw : null;
  }

  function weightLabelFor(norm) {
    if (!isFiniteNumber(norm)) return null;
    if (norm <= 0.36) return 'light';
    if (norm >= 0.64) return 'heavy';
    return 'balanced';
  }

  /*
   * Acoustic evidence is optional so older ledgers keep loading. Nothing here
   * is invented: a missing metric stays missing rather than becoming zero.
   */
  function sanitizeAcoustics(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var ac = {
      f0: metric(raw.f0, 40, 1200, 1),
      f0P5: metric(raw.f0P5, 40, 1200, 1),
      f0P95: metric(raw.f0P95, 40, 1200, 1),
      f1: metric(raw.f1, 150, 1500, 0),
      f2Lpc: metric(raw.f2Lpc, 300, 4000, 0),
      f2Centroid: metric(raw.f2Centroid, 300, 6000, 0),
      f2: metric(raw.f2, 300, 6000, 0),
      cpps: metric(raw.cpps, 0, 80, 1),
      hnr: metric(raw.hnr, -20, 60, 1),
      tilt: metric(raw.tilt, -60, 20, 1),
      alphaRatio: metric(raw.alphaRatio, -60, 20, 1),
      weightNorm: metric(raw.weightNorm, 0, 1, 3),
      sprDb: metric(raw.sprDb, -60, 20, 1),
      jitter: metric(raw.jitter, 0, 50, 2),
      shimmer: metric(raw.shimmer, 0, 50, 2),
      snr: metric(raw.snr, -20, 60, 1),
      confidence: metric(raw.confidence, 0, 1, 3),
      centsMed: metric(raw.centsMed, -1200, 1200, 1),
      centsIqr: metric(raw.centsIqr, 0, 1200, 1),
      rangeLoHz: metric(raw.rangeLoHz, 40, 1200, 1),
      rangeHiHz: metric(raw.rangeHiHz, 40, 1200, 1),
      vibRateHz: metric(raw.vibRateHz, 0, 15, 2),
      vibExtCents: metric(raw.vibExtCents, 0, 400, 1),
      vibPurity: metric(raw.vibPurity, 0, 1, 3),
      glideBreaks: metric(raw.glideBreaks, 0, 50, 0),
      messaSym: metric(raw.messaSym, 0, 1, 3),
      voicedFrames: metric(raw.voicedFrames, 0, 400000, 0),
      totalFrames: metric(raw.totalFrames, 0, 400000, 0)
    };

    var hasMetric = Object.keys(ac).some(function (key) { return ac[key] !== null; });
    if (!hasMetric) return null;
    ac.method = typeof raw.method === 'string' ? raw.method.slice(0, 24) : 'offline-v2';
    ac.calibrated = raw.calibrated === true;
    ac.cppsUsable = raw.cppsUsable !== false;
    ac.weightLabel = textChoice(raw.weightLabel, ['light', 'balanced', 'heavy']) || weightLabelFor(ac.weightNorm);
    return ac;
  }

  function sanitizeSinging(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var sing = {
      rootMidi: metric(raw.rootMidi, 24, 96, 0),
      centsMed: metric(raw.centsMed, -1200, 1200, 1),
      centsIqr: metric(raw.centsIqr, 0, 1200, 1),
      rangeLoHz: metric(raw.rangeLoHz, 40, 1200, 1),
      rangeHiHz: metric(raw.rangeHiHz, 40, 1200, 1),
      vibRateHz: metric(raw.vibRateHz, 0, 15, 2),
      vibExtCents: metric(raw.vibExtCents, 0, 400, 1),
      vibPurity: metric(raw.vibPurity, 0, 1, 3),
      sprDb: metric(raw.sprDb, -60, 20, 1),
      glideBreaks: metric(raw.glideBreaks, 0, 50, 0),
      messaSym: metric(raw.messaSym, 0, 1, 3)
    };
    var hasMetric = Object.keys(sing).some(function (key) { return sing[key] !== null; });
    return hasMetric ? sing : null;
  }

  function sanitizeTake(raw) {
    if (!raw || typeof raw !== 'object') return null;

    var trackId = trackIdFor(raw.trackId) || trackIdFor(raw.track);
    if (!trackId) return null;

    var ts = Number(raw.ts);
    if (!isFiniteNumber(ts) || ts <= 0) return null;

    var f0 = Number(raw.avgF0);
    var f2 = Number(raw.avgF2);
    if (!isFiniteNumber(f0) || f0 < 40 || f0 > 1200) return null;
    if (!isFiniteNumber(f2) || f2 < 300 || f2 > 6000) return null;

    var duration = Number(raw.dur);
    if (!isFiniteNumber(duration) || duration < 0) duration = 0;

    var take = {
      trackId: trackId,
      track: TRACK_NAMES[trackId],
      avgF0: Math.round(f0),
      avgF2: Math.round(f2),
      ts: Math.round(ts),
      dur: Math.round(clamp(duration, 0, 3600) * 10) / 10,
      demo: raw.demo === true,
      drill: raw.drill === true,
      step: isFiniteNumber(Number(raw.step)) ? clamp(Math.round(Number(raw.step)), 0, 20) : null
    };

    var acoustics = sanitizeAcoustics(raw.acoustics);
    if (acoustics) take.acoustics = acoustics;
    var singing = sanitizeSinging(raw.singing);
    if (singing) take.singing = singing;
    var somatic = textChoice(raw.somatic, SOMATIC_FEELS);
    if (somatic) take.somatic = somatic;
    return take;
  }

  function sanitizeSettings(raw) {
    var settings = defaultSettings();
    if (!raw || typeof raw !== 'object') return settings;
    if (typeof raw.sound === 'boolean') settings.sound = raw.sound;
    if (typeof raw.psx === 'boolean') settings.psx = raw.psx;
    if (MOTION_PREFERENCES.indexOf(raw.motion) !== -1) settings.motion = raw.motion;
    if (typeof raw.micDeviceId === 'string') {
      settings.micDeviceId = raw.micDeviceId.slice(0, 256);
    }
    return settings;
  }

  function sanitizeDeckSlots(raw) {
    var slots = defaultDeckSlots();
    if (!raw || typeof raw !== 'object') return slots;
    TRACK_IDS.forEach(function (id) {
      var value = Number(raw[id]);
      if (Number.isFinite(value)) slots[id] = clamp(Math.round(value), 0, 11);
    });
    return slots;
  }

  function migrateLegacyPath(raw) {
    var path = {
      schema: 2,
      nodeIndex: 0,
      xp: clamp(Math.round(Number(raw && raw.xp) || 0), 0, 1000000000),
      streak: clamp(Math.round(Number(raw && raw.streak) || 0), 0, 100000),
      lastDay: raw && typeof raw.lastDay === 'string' ? raw.lastDay : '',
      restDays: clamp(Math.round(Number(raw && raw.restDays)), 0, 2),
      minutes: clamp(Math.round(Number(raw && raw.minutes) || 0), 0, 1440),
      minutesDay: raw && typeof raw.minutesDay === 'string' ? raw.minutesDay : '',
      completed: []
    };
    if (!Number.isFinite(Number(raw && raw.restDays))) path.restDays = 2;
    var oldNode = clamp(Math.round(Number(raw && raw.nodeIndex) || 0), 0, 15);
    var oldCompleted = raw && Array.isArray(raw.completed) ? raw.completed : [];
    var cleared = oldNode;
    oldCompleted.forEach(function (id) {
      var at = LEGACY_ORDER.indexOf(id);
      if (at >= 0) cleared = Math.max(cleared, at + 1);
    });
    cleared = clamp(cleared, 0, 15);
    var mapped = [];
    for (var i = 0; i < cleared; i++) {
      var newId = LEGACY_15_TO_19_MAP[LEGACY_ORDER[i]];
      var newIndex = NEW_NODE_INDEX[newId];
      path.completed.push(newId);
      if (Number.isFinite(newIndex)) mapped.push(newIndex);
    }
    path.completed = path.completed.filter(function (id, at, list) { return list.indexOf(id) === at; });
    path.nodeIndex = cleared >= 15 ? 19 : (mapped.length ? Math.max.apply(null, mapped) + 1 : 0);
    return path;
  }

  function sanitizeWordMemory(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    var seen = {};
    for (var i = 0; i < raw.length; i++) {
      var item = raw[i];
      if (!item || typeof item !== 'object') continue;
      var w = typeof item.word === 'string' ? item.word.trim().toLowerCase().slice(0, 32) : '';
      if (!w) continue;
      var tr = trackIdFor(item.trackId) || 'fem';
      var key = tr + ':' + w;
      if (seen[key]) continue;
      seen[key] = true;
      out.push({
        word: w,
        trackId: tr,
        misses: clamp(Math.floor(Number(item.misses) || 0), 0, 999),
        hits: clamp(Math.floor(Number(item.hits) || 0), 0, 999),
        lastMissed: isFiniteNumber(Number(item.lastMissed)) ? Math.floor(Number(item.lastMissed)) : 0,
        lastCue: typeof item.lastCue === 'string' ? item.lastCue.slice(0, 140) : '',
        phrase: typeof item.phrase === 'string' ? item.phrase.slice(0, 140) : ''
      });
    }
    return out.slice(-50);
  }

  function sanitizeProfile(raw) {
    var profile = defaultProfile();
    if (!raw || typeof raw !== 'object') return profile;

    profile.visited = raw.visited === true;
    profile.trackId = trackIdFor(raw.trackId) || 'fem';
    profile.preferredMode = raw.preferredMode === 'quick_take' ? 'quick_take' : 'full_drill';
    profile.singRootMidi = isFiniteNumber(Number(raw.singRootMidi))
      ? clamp(Math.round(Number(raw.singRootMidi)), 24, 96)
      : 57;
    profile.deckSlots = sanitizeDeckSlots(raw.deckSlots);
    profile.sessionsCount = isFiniteNumber(Number(raw.sessionsCount))
      ? clamp(Math.floor(Number(raw.sessionsCount)), 0, 1000000)
      : 0;

    if (Array.isArray(raw.takes)) {
      var takes = raw.takes.map(sanitizeTake).filter(Boolean);
      takes.sort(function (a, b) { return a.ts - b.ts; });
      profile.takes = takes.slice(-MAX_TAKES);
    }

    if (raw.path && typeof raw.path === 'object' && !Array.isArray(raw.path)) {
      // A v1/v2 profile carried the old 15-node graph. Migrate it here so the
      // curriculum receives a clean 19-node envelope. If it already declares
      // the new schema, keep it exactly as-is (the curriculum owns the rest).
      profile.path = raw.path.schema === 2 ? raw.path : migrateLegacyPath(raw.path);
    }

    profile.wordMemory = sanitizeWordMemory(raw.wordMemory);
    profile.settings = sanitizeSettings(raw.settings);
    return profile;
  }

  function csvCell(value) {
    var text = value === null || value === undefined ? '' : String(value);
    if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function localDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function localTime(ts) {
    var d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function takeKind(take) {
    if (take.demo) return 'sample';
    if (take.drill) return 'drill';
    return 'quick';
  }

  function trailingAcousticCells(take) {
    var ac = take.acoustics || {};
    var sing = take.singing || {};
    var weightLabel = ac.weightLabel || weightLabelFor(ac.weightNorm) || '';
    return [
      ac.f0P5 !== undefined ? ac.f0P5 : '',
      ac.tilt !== undefined ? ac.tilt : '',
      weightLabel,
      take.somatic || '',
      sing.rootMidi !== undefined ? sing.rootMidi : '',
      sing.centsMed !== undefined ? sing.centsMed : '',
      sing.centsIqr !== undefined ? sing.centsIqr : '',
      sing.rangeLoHz !== undefined ? sing.rangeLoHz : '',
      sing.rangeHiHz !== undefined ? sing.rangeHiHz : '',
      sing.sprDb !== undefined ? sing.sprDb : '',
      sing.vibRateHz !== undefined ? sing.vibRateHz : '',
      sing.vibExtCents !== undefined ? sing.vibExtCents : '',
      sing.glideBreaks !== undefined ? sing.glideBreaks : ''
    ];
  }

  function formatCSV(takes) {
    var rows = [CSV_HEADER];
    var ordered = (Array.isArray(takes) ? takes : [])
      .map(sanitizeTake)
      .filter(Boolean)
      .sort(function (a, b) { return a.ts - b.ts; });

    ordered.forEach(function (take) {
      var ac = take.acoustics || {};
      var base = [
        localDate(take.ts),
        localTime(take.ts),
        take.track,
        takeKind(take),
        take.avgF0,
        take.avgF2,
        ac.f1 !== null && ac.f1 !== undefined ? ac.f1 : '',
        ac.cpps !== null && ac.cpps !== undefined ? ac.cpps : '',
        ac.hnr !== null && ac.hnr !== undefined ? ac.hnr : '',
        ac.confidence !== null && ac.confidence !== undefined ? ac.confidence : '',
        take.dur.toFixed(1)
      ];
      rows.push(base.concat(trailingAcousticCells(take)).map(csvCell).join(','));
    });

    return rows.join('\n') + '\n';
  }

  function numericDelta(last, first, key) {
    var a = first && first.acoustics ? first.acoustics[key] : null;
    var b = last && last.acoustics ? last.acoustics[key] : null;
    if (!isFiniteNumber(a) || !isFiniteNumber(b)) return null;
    return Math.round((b - a) * 10) / 10;
  }

  function summarize(takes, trackId) {
    var all = (Array.isArray(takes) ? takes : []).map(sanitizeTake).filter(Boolean);
    var trackTakes = all.filter(function (t) { return t.trackId === trackId; });
    var real = trackTakes.filter(function (t) { return !t.demo; });
    var demoCount = trackTakes.length - real.length;
    if (real.length === 0) {
      return {
        count: 0,
        demoCount: demoCount,
        first: null,
        last: null,
        deltaF0: null,
        deltaF2: null,
        deltaF0P5: null,
        deltaCpps: null,
        spanFirst: null,
        spanLast: null,
        firstName: null,
        lastName: null
      };
    }
    var first = real[0];
    var last = real[real.length - 1];
    var firstSong = first.singing || {};
    var lastSong = last.singing || {};
    var spanOf = function (take) {
      var song = take.singing || {};
      var ac = take.acoustics || {};
      var lo = isFiniteNumber(song.rangeLoHz) ? song.rangeLoHz : ac.f0P5;
      var hi = isFiniteNumber(song.rangeHiHz) ? song.rangeHiHz : ac.f0P95;
      return isFiniteNumber(lo) && isFiniteNumber(hi) && lo > 0 && hi > lo
        ? Math.round(12 * Math.log2(hi / lo))
        : null;
    };
    var spanFirst = spanOf(first);
    var spanLast = spanOf(last);
    return {
      count: real.length,
      demoCount: demoCount,
      first: first,
      last: last,
      deltaF0: last.avgF0 - first.avgF0,
      deltaF2: last.avgF2 - first.avgF2,
      deltaF0P5: numericDelta(last, first, 'f0P5'),
      deltaCpps: numericDelta(last, first, 'cpps'),
      deltaSpr: numericDelta(last, first, 'sprDb'),
      deltaCents: isFiniteNumber(firstSong.centsMed) && isFiniteNumber(lastSong.centsMed)
        ? Math.round((lastSong.centsMed - firstSong.centsMed) * 10) / 10
        : null,
      firstWeight: first.acoustics ? first.acoustics.weightLabel || null : null,
      lastWeight: last.acoustics ? last.acoustics.weightLabel || null : null,
      firstName: firstSong.centsMed !== undefined ? firstSong.centsMed : null,
      lastName: lastSong.centsMed !== undefined ? lastSong.centsMed : null,
      spanFirst: spanFirst,
      spanLast: spanLast
    };
  }

  function filedTakes(takes) {
    return (Array.isArray(takes) ? takes : [])
      .map(sanitizeTake)
      .filter(Boolean)
      .sort(function (a, b) { return b.ts - a.ts; });
  }

  return {
    TRACK_IDS: TRACK_IDS,
    TRACK_NAMES: TRACK_NAMES,
    MAX_TAKES: MAX_TAKES,
    MOTION_PREFERENCES: MOTION_PREFERENCES,
    SOMATIC_FEELS: SOMATIC_FEELS,
    CSV_HEADER_BASE: CSV_HEADER_BASE,
    CSV_HEADER: CSV_HEADER,
    LEGACY_15_TO_19_MAP: LEGACY_15_TO_19_MAP,
    defaultProfile: defaultProfile,
    defaultSettings: defaultSettings,
    defaultDeckSlots: defaultDeckSlots,
    sanitizeProfile: sanitizeProfile,
    sanitizeTake: sanitizeTake,
    sanitizeAcoustics: sanitizeAcoustics,
    sanitizeSinging: sanitizeSinging,
    sanitizeSettings: sanitizeSettings,
    migrateLegacyPath: migrateLegacyPath,
    formatCSV: formatCSV,
    summarize: summarize,
    filedTakes: filedTakes,
    localDate: localDate,
    localTime: localTime,
    takeKind: takeKind,
    trackIdFor: trackIdFor,
    csvCell: csvCell,
    weightLabelFor: weightLabelFor
  };
});
