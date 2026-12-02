/*
 * Bell / bell-audio-vault.js
 *
 * The only place Bell keeps microphone PCM for hear-back. Exactly two bounded
 * mono buffers live here (current + prior at 24 kHz), in RAM. A slice playback
 * gets a fresh AudioBufferSourceNode and a 12 ms raised-cosine gain envelope.
 * purgeAll() stops playback, zeroes both arrays in place, drops the references
 * and suspends the playback context.
 *
 * BellRefSynth is the deliberate, manual reference voice. It is never started
 * by a take, a timer, or a page event. No AudioWorklet is used, which avoids
 * the packaged asar/CSP addModule hazard entirely.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BellAudio = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PLAYBACK_RATE = 24000;
  var MAX_SECONDS = 60;
  var FADE_SECONDS = 0.012;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function midiToHz(midi) {
    return 440 * Math.pow(2, (Number(midi) - 69) / 12);
  }

  function resampleLinear(samples, sourceRate, targetRate) {
    if (!samples || !samples.length) return new Float32Array(0);
    if (sourceRate === targetRate) return Float32Array.from(samples);
    var ratio = sourceRate / targetRate;
    var length = Math.max(1, Math.floor(samples.length / ratio));
    var out = new Float32Array(length);
    for (var i = 0; i < length; i++) {
      var at = i * ratio;
      var index = Math.floor(at);
      var fraction = at - index;
      var a = samples[Math.min(samples.length - 1, Math.max(0, index))] || 0;
      var b = samples[Math.min(samples.length - 1, index + 1)] || a;
      out[i] = a + (b - a) * fraction;
    }
    return out;
  }

  function AudioVault() {
    this.current = null;
    this.prior = null;
    this.ctx = null;
    this.source = null;
    this.output = null;
    this.lastPlayed = null;
  }

  AudioVault.prototype.ensureContext = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
      return this.ctx;
    }
    var AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return null;
    try {
      this.ctx = new AC({ sampleRate: PLAYBACK_RATE });
    } catch (error) {
      try { this.ctx = new AC(); } catch (error2) { this.ctx = null; }
    }
    return this.ctx;
  };

  AudioVault.prototype.copyFromAudioBuffer = function (buffer) {
    if (!buffer || !buffer.length || !buffer.sampleRate) return null;
    var channels = Math.max(1, buffer.numberOfChannels || 1);
    var length = buffer.length;
    var mono = new Float32Array(length);
    for (var channel = 0; channel < channels; channel++) {
      var data = buffer.getChannelData(channel);
      for (var i = 0; i < length; i++) mono[i] += data[i] / channels;
    }
    return this.storeSamples(mono, buffer.sampleRate, { duration: buffer.duration });
  };

  AudioVault.prototype.storeSamples = function (samples, sourceRate, meta) {
    if (!samples || !samples.length || !isFiniteNumber(sourceRate) || sourceRate <= 0) return false;
    var resampled = resampleLinear(samples, sourceRate, PLAYBACK_RATE);
    var maxLength = MAX_SECONDS * PLAYBACK_RATE;
    if (resampled.length > maxLength) resampled = resampled.slice(0, maxLength);
    if (!resampled.length) return false;

    // The old prior slot is deterministically erased; the old current becomes
    // the new A/B prior without a copy so the pair stays bounded.
    if (this.prior) {
      this.prior.samples.fill(0);
      this.prior = null;
    }
    if (this.current) this.prior = this.current;

    this.current = {
      samples: resampled,
      sampleRate: PLAYBACK_RATE,
      duration: resampled.length / PLAYBACK_RATE,
      meta: Object.assign({}, meta || {}, {
        duration: resampled.length / PLAYBACK_RATE,
        storedAt: Date.now()
      })
    };
    return true;
  };

  AudioVault.prototype.hasCurrent = function () {
    return !!(this.current && this.current.samples && this.current.samples.length);
  };

  AudioVault.prototype.hasPrior = function () {
    return !!(this.prior && this.prior.samples && this.prior.samples.length);
  };

  AudioVault.prototype.currentDuration = function () {
    return this.hasCurrent() ? this.current.duration : 0;
  };

  AudioVault.prototype.priorDuration = function () {
    return this.hasPrior() ? this.prior.duration : 0;
  };

  AudioVault.prototype.snapshot = function () {
    return {
      rate: PLAYBACK_RATE,
      currentDuration: this.currentDuration(),
      priorDuration: this.priorDuration(),
      currentSamples: this.hasCurrent() ? this.current.samples.length : 0,
      priorSamples: this.hasPrior() ? this.prior.samples.length : 0,
      sourceLive: !!this.source,
      mode: this.lastPlayed ? this.lastPlayed.mode : null
    };
  };

  AudioVault.prototype.stopPlayback = function () {
    if (!this.source) return;
    try { this.source.onended = null; this.source.stop(); } catch (error) {}
    try { this.source.disconnect(); } catch (error) {}
    this.source = null;
  };

  AudioVault.prototype.buildBuffer = function (slot) {
    var ctx = this.ensureContext();
    if (!ctx || !slot || !slot.samples.length) return null;
    var buffer = ctx.createBuffer(1, slot.samples.length, PLAYBACK_RATE);
    buffer.copyToChannel(slot.samples, 0);
    return buffer;
  };

  AudioVault.prototype.playSlot = function (slot, startSeconds, durationSeconds, mode) {
    if (!slot || !slot.samples.length) return false;
    var ctx = this.ensureContext();
    if (!ctx) return false;
    var offset = clamp(Number(startSeconds) || 0, 0, Math.max(0, slot.duration - 0.01));
    var duration = clamp(Number(durationSeconds) || 0.2, 0.05, slot.duration - offset);
    var buffer = this.buildBuffer(slot);
    if (!buffer) return false;

    this.stopPlayback();
    var source = ctx.createBufferSource();
    source.buffer = buffer;
    var gain = ctx.createGain();
    var now = ctx.currentTime;
    var attack = Math.min(FADE_SECONDS, duration * 0.35);
    var release = Math.min(FADE_SECONDS, duration * 0.35);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + attack);
    gain.gain.setValueAtTime(1, now + Math.max(attack, duration - release));
    gain.gain.linearRampToValueAtTime(0.0001, now + duration);

    var tail = gain;
    if (mode === 'skull') {
      var low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.setValueAtTime(300, now);
      low.gain.setValueAtTime(5.5, now);
      var peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.setValueAtTime(850, now);
      peak.Q.setValueAtTime(1.1, now);
      peak.gain.setValueAtTime(4.5, now);
      var lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(1800, now);
      lowpass.Q.setValueAtTime(0.707, now);
      var makeup = ctx.createGain();
      makeup.gain.setValueAtTime(Math.pow(10, -4.5 / 20), now);
      tail.connect(low);
      low.connect(peak);
      peak.connect(lowpass);
      lowpass.connect(makeup);
      tail = makeup;
    }
    tail.connect(ctx.destination);
    source.connect(gain);
    source.start(now, offset, duration);
    source.onended = () => {
      if (this.source === source) this.source = null;
      try { gain.disconnect(); } catch (error) {}
      try { tail.disconnect(); } catch (error) {}
    };
    this.source = source;
    this.lastPlayed = { mode: mode || 'room', start: offset, duration: duration };
    return true;
  };

  AudioVault.prototype.playCurrent = function (startSeconds, durationSeconds, mode) {
    return this.playSlot(this.current, startSeconds, durationSeconds, mode);
  };

  AudioVault.prototype.playPrior = function (startSeconds, durationSeconds) {
    return this.playSlot(this.prior, startSeconds, durationSeconds, 'room');
  };

  AudioVault.prototype.playRange = function (start, duration, mode) {
    return this.playCurrent(start, duration, mode);
  };

  AudioVault.prototype.playWord = function (index, total, word) {
    if (!this.hasCurrent() || total <= 0) return false;
    var start;
    var duration;
    if (word && isFiniteNumber(Number(word.sliceStart))) {
      start = Number(word.sliceStart);
      duration = Number(word.sliceDur) || this.current.duration / total;
    } else {
      start = (clamp(Number(index) || 0, 0, total - 1) / total) * this.current.duration;
      duration = this.current.duration / total;
    }
    return this.playRange(start, Math.max(0.12, duration), 'room');
  };

  /*
   * Five explicit teardown triggers (panic, hide, erase, replay, unload) call
   * this. It is idempotent and never depends on the garbage collector.
   */
  AudioVault.prototype.purgeAll = function () {
    this.stopPlayback();
    [this.current, this.prior].forEach(function (slot) {
      if (!slot || !slot.samples) return;
      slot.samples.fill(0);
      slot.samples = null;
      slot.meta = null;
    });
    this.current = null;
    this.prior = null;
    this.lastPlayed = null;
    if (this.ctx) {
      try { this.ctx.suspend(); } catch (error) {}
    }
    return true;
  };

  function RefSynth() {
    this.ctx = null;
    this.nodes = [];
  }

  RefSynth.prototype.ensureContext = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
      return this.ctx;
    }
    var AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
    if (!AC) return null;
    try { this.ctx = new AC(); } catch (error) { this.ctx = null; }
    return this.ctx;
  };

  RefSynth.prototype.note = function (midi, when, duration, options) {
    var ctx = this.ensureContext();
    if (!ctx) return false;
    var opts = options || {};
    var start = (Number(when) || 0) + ctx.currentTime;
    var length = clamp(Number(duration) || 0.42, 0.1, 3);
    var hz = midiToHz(midi);
    var lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1800, start);
    lowpass.Q.setValueAtTime(0.7, start);
    var master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, start);
    master.gain.linearRampToValueAtTime(0.16, start + 0.02);
    master.gain.setValueAtTime(0.16, start + Math.max(0.03, length - 0.08));
    master.gain.linearRampToValueAtTime(0.0001, start + length);
    lowpass.connect(master);
    master.connect(ctx.destination);

    var levels = [1, Math.pow(10, -12 / 20), Math.pow(10, -20 / 20)];
    var created = [lowpass, master];
    for (var h = 1; h <= 3; h++) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = h === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz * h, start);
      gain.gain.setValueAtTime(levels[h - 1], start);
      osc.connect(gain);
      gain.connect(lowpass);
      osc.start(start);
      osc.stop(start + length + 0.02);
      created.push(osc, gain);
    }
    if (opts.vowel && opts.vowel.f1 && opts.vowel.f2) {
      var source = ctx.createOscillator();
      source.type = 'sawtooth';
      source.frequency.setValueAtTime(hz, start);
      var f1 = ctx.createBiquadFilter();
      var f2 = ctx.createBiquadFilter();
      [f1, f2].forEach(function (filter) { filter.type = 'bandpass'; filter.Q.setValueAtTime(5, start); });
      f1.frequency.setValueAtTime(opts.vowel.f1, start);
      f2.frequency.setValueAtTime(opts.vowel.f2, start);
      var sum = ctx.createGain();
      sum.gain.setValueAtTime(0.22, start);
      source.connect(f1);
      source.connect(f2);
      f1.connect(sum);
      f2.connect(sum);
      sum.connect(lowpass);
      source.start(start);
      source.stop(start + length + 0.02);
      created.push(source, f1, f2, sum);
    }
    created.forEach((node) => { node.onended = null; });
    this.nodes.push({
      ctx: ctx,
      nodes: created,
      end: start + length + 0.05
    });
    return true;
  };

  RefSynth.prototype.pitchPipe = function (rootMidi, offset, duration) {
    return this.note(Number(rootMidi) + (Number(offset) || 0), 0, duration || 1.2);
  };

  RefSynth.prototype.sequence = function (rootMidi, intervals, perNote) {
    if (!Array.isArray(intervals) || !intervals.length) return false;
    var gap = clamp(Number(perNote) || 0.42, 0.18, 1.2);
    for (var i = 0; i < intervals.length; i++) {
      this.note(Number(rootMidi) + Number(intervals[i] || 0), i * gap, Math.max(0.16, gap - 0.03));
    }
    return true;
  };

  RefSynth.prototype.sustainCue = function (rootMidi, offset) {
    return this.note(Number(rootMidi) + (Number(offset) || 0), 0, 1.0);
  };

  RefSynth.prototype.vowelTarget = function (rootMidi, f1, f2) {
    return this.note(Number(rootMidi), 0, 1.1, { vowel: { f1: f1, f2: f2 } });
  };

  RefSynth.prototype.stopAll = function () {
    var ctx = this.ctx;
    this.nodes.forEach(function (entry) {
      entry.nodes.forEach(function (node) {
        try { if (node.stop) node.stop(entry.ctx.currentTime); } catch (error) {}
      });
    });
    this.nodes = [];
    if (ctx && ctx.state === 'running') {
      // Do not suspend the shared reference context here; purgeAll owns the
      // session teardown and this method is only a manual stop.
    }
  };

  RefSynth.prototype.purgeAll = function () {
    this.stopAll();
    if (this.ctx) {
      try { this.ctx.suspend(); } catch (error) {}
    }
    this.nodes = [];
    return true;
  };

  var vault = new AudioVault();
  var refSynth = new RefSynth();

  return {
    PLAYBACK_RATE: PLAYBACK_RATE,
    MAX_SECONDS: MAX_SECONDS,
    AudioVault: AudioVault,
    RefSynth: RefSynth,
    vault: vault,
    refSynth: refSynth,
    midiToHz: midiToHz,
    purgeAll: function () {
      vault.purgeAll();
      refSynth.purgeAll();
      return true;
    }
  };
});
