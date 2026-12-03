(() => {
  'use strict';

  const BellData = window.BellData;
  const Curriculum = window.BellCurriculum;
  const DSP = window.BellDSP;
  const BellAudio = window.BellAudio || null;
  const AudioVault = BellAudio ? BellAudio.vault : null;
  const RefSynth = BellAudio ? BellAudio.refSynth : null;
  const NATIVE = window.bell || null;
  const IS_ELECTRON = !!(NATIVE && NATIVE.isElectron);

  if (IS_ELECTRON) document.body.classList.add('is-electron');

  function showWebGLFallback(reason) {
    const fallback = document.getElementById('webglFallback');
    if (fallback) fallback.hidden = false;
    const enter = document.getElementById('ringBell');
    if (enter) enter.hidden = true;
    const bubble = document.getElementById('speechBubble');
    if (bubble) bubble.style.display = 'none';
    console.error('[bell] the room could not be drawn:', reason);
  }

  if (!BellData) {
    showWebGLFallback('the ledger module did not load');
    return;
  }
  if (!window.THREE) {
    showWebGLFallback('three.js did not load');
    return;
  }

  /* =========================================================================
     1. BELL'S OWN VOICE, PLAYFUL VOCAL PEDAGOGY & CLICKABLE JARGON GLOSSARY
     Any [[key|word]] inside Bell's lines becomes an interactive technique chip.
  ========================================================================= */
  const BELL_ANSWERS = {
    resonance_f2: {
      diagram: 'oral_space',
      caption: 'middle of tongue floats forward -> smaller room -> brighter vowel',
      say: 'okay, my favorite trick in the whole field manual: [[resonance_f2|F2 resonance]] is just the size of the room inside your mouth, totally separate from musical [[pitch|pitch]].\n\ntry this right now for three seconds: whisper "haw" like a big sleepy sigh, then whisper "hee" like a tiny secret. hear how the air jumps brighter even though there is zero pitch in a whisper? that little shift in your [[tongue_arch|tongue arch]] is literally what changes how bright or dark your voice reads.',
      face: ':3'
    },
    oral_space: {
      diagram: 'oral_space',
      caption: 'tongue forward = bright pocket · jaw & back open = warm dark room',
      say: 'your [[oral_space|oral space]] is basically a little handmade synth filter sitting between your tongue and the roof of your mouth.\n\nif you nudge the middle of your tongue forward a few millimeters, the chamber shrinks and sounds bright and close. if you drop your jaw into a lazy [[yawn_space|yawn space]], the room opens up warm and deep. tiny moves make huge differences here, so keep it lazy.',
      face: '✦'
    },
    tongue_arch: {
      diagram: 'oral_space',
      caption: 'tip relaxed behind bottom teeth · middle floats softly up',
      say: 'a [[tongue_arch|tongue arch]] should feel like a sleepy cat stretching, never like you are biting down on a lemon. let the tip rest right behind your bottom teeth while the middle floats softly toward your upper molars.\n\nheads up though: the moment you do this right, your voice can sound weirdly *deeper* inside your own head because of [[skull_conduction|skull conduction]]. your cheekbones are notorious liars, trust the playback.',
      face: ':3'
    },
    vocal_weight: {
      diagram: 'vocal_folds',
      caption: 'thin fold edges = light & clear · thick press = heavy buzz',
      say: '[[vocal_weight|vocal weight]] is how thickly your [[vocal_folds|vocal folds]] slap together on each vibration. try a tiny 5-second slider: hum a heavy, buzzy "mmm" like you are annoyed, then let it thin out into a soft, easy "mmm" like you just saw a cute dog.\n\nif your [[pitch|pitch]] dips a little when you lighten up, please do not panic! that just means your throat is unlearning old habits. weight shifts how a voice reads way faster than straining for high notes.',
      face: 'o.o'
    },
    vocal_folds: {
      diagram: 'vocal_folds',
      caption: 'two tiny ribbons vibrating on easy airflow',
      say: 'your [[vocal_folds|vocal folds]] are two tiny ribbons tucked inside your [[larynx|larynx]]. you can buzz just their thin top edges for a light, clear sound, or press their full thickness together for a rich, heavy rumble.\n\nlearning to slide that thickness on purpose is half of vocal control, and it is way kinder to your voice than forcing volume.',
      face: '✦'
    },
    larynx: {
      diagram: 'oral_space',
      caption: 'gentle float, never a throat squeeze',
      say: 'your [[larynx|larynx]] is the little cartilage box holding your vocal folds. swallow once and feel it bob up, then catch the first tiny bit of a yawn and feel it float down.\n\nrule #1 in this parlor: we *never* muscle the larynx up or down by squeezing the neck. let the vowel shape ([[tongue_arch|tongue arch]] or [[yawn_space|yawn space]]) invite it gently, and stop if your neck feels tight.',
      face: ':3c'
    },
    false_folds: {
      diagram: 'vocal_folds',
      caption: 'silent laugh opens the throat so nothing scratches',
      say: 'the [[false_folds|false vocal folds]] sit right above your real ones. when you lift something heavy or get nervous, they clamp shut and make your voice feel scratchy or effortful.\n\nquick reset: do a completely silent, amused little laugh ("ha" with zero sound) or a tiny silent gasp of surprise. feel that cool, wide-open space in your throat? that is your false folds getting out of the way.',
      face: ':3'
    },
    onset: {
      diagram: 'vocal_folds',
      caption: 'soft /h/ puff -> clean start without a throat click',
      say: 'an [[onset|onset]] is just the first tenth of a second when a word starts. if you start with a hard little click in your throat, your [[vocal_weight|vocal weight]] tends to lock heavy for the whole sentence.\n\ntry sneaking a microscopic, quiet "h" in front of the first vowel (like fogging up a pair of glasses right into the word). smooth entry, zero scrape.',
      face: ':3'
    },
    intonation: {
      diagram: 'pitch_track',
      caption: 'gentle 3-note melodic arc beats flat high pitch',
      say: '[[intonation|intonation]] is the tiny melody your voice rides across a sentence. a completely flat high pitch actually sounds stiffer and more tiring than a slightly lower pitch with easy, natural lift on the words you care about.\n\nexperiment: say "oh, really?" like you are genuinely curious, letting the last syllable float lightly upward instead of pushing louder.',
      face: '♪'
    },
    pitch: {
      diagram: 'pitch_track',
      caption: 'F0 in Hz -> the musical note, only one slice of the voice',
      say: '[[pitch|pitch]] (F0) is the fundamental note your [[vocal_folds|vocal folds]] vibrate at, measured in Hz.\n\neveryone gets hung up on pitch first because it is the easiest number to stare at, but honestly? [[resonance_f2|resonance]] and [[vocal_weight|vocal weight]] do way more of the heavy lifting. a relaxed voice in a comfortable pitch pocket always beats a strained high note.',
      face: '♪'
    },
    pitch_floor: {
      diagram: 'pitch_track',
      caption: 'save one quiet pocket of air for the last two words',
      say: 'your [[pitch_floor|pitch floor]] is the lowest note you land on at the end of a phrase. most of the time it drops only because your [[breath|breath]] runs empty on the last two words and your folds go slack.\n\nkeep one lazy little pocket of air in reserve for the end of the sentence, and picture your last word landing on a flat tabletop instead of falling off a ledge.',
      face: ':3'
    },
    dark_resonance: {
      diagram: 'dark_space',
      caption: 'first 10% of a silent yawn -> roomy back space',
      say: 'darker [[dark_resonance|resonance]] comes from roomy [[yawn_space|yawn space]], never from pressing down on your throat.\n\ntry this: catch just the first 10% of a silent yawn so your jaw feels heavy and the back of your mouth feels wide, then let a lazy "oh" roll right out of that open room.',
      face: ':3'
    },
    yawn_space: {
      diagram: 'dark_space',
      caption: 'soft palate lifts + larynx floats gently down · zero force',
      say: '[[yawn_space|yawn space]] is that cozy stretch right before a real yawn hits. the back of your mouth opens wide and your [[larynx|larynx]] floats down all by itself.\n\nskip the giant cartoon yawn, just the first tiny 10% sigh gives you instant warmth with zero neck strain.',
      face: ':3c'
    },
    breath: {
      diagram: 'pitch_track',
      caption: 'steady gentle ribbon of air · warm and unhurried',
      say: 'good [[breath|breath]] support is way lazier than choir teachers make it sound. imagine quietly fogging up a cold windowpane, warm, steady, and totally unhurried.\n\nshoving extra air slams your [[vocal_weight|vocal weight]] heavy, while running empty makes your [[pitch_floor|pitch floor]] tumble at the end of a line.',
      face: ':3'
    },
    skull_conduction: {
      diagram: 'skull_lie',
      caption: 'bone conduction exaggerates bass inside your own ears',
      say: '[[skull_conduction|skull conduction]] is honestly the biggest prank your own anatomy plays on you. your cheekbones pipe bass straight into your inner ear, so your voice can *feel* weirdly hollow or deeper in your head at the exact moment it sounds bright and clear in the room.\n\ntrust the room playback over whatever your skull is whispering at 2am.',
      face: 'o.o'
    },
    sovt: {
      diagram: 'oral_space',
      caption: 'semi-occluded tract -> gentle back-pressure cushions the folds',
      say: '[[sovt|SOVT]] (semi-occluded vocal tract) means narrowing the front of your mouth, like a soft "vvv", "zzz", lip trill, or humming through a tiny coffee straw.\n\nthat gentle back-pressure acts like little shock absorbers for your [[vocal_folds|vocal folds]], resetting tired muscles in thirty seconds flat. genuinely the best warm-up hack in voice science.',
      face: ':3'
    },
    ring: {
      diagram: 'spectrum',
      caption: '2-4 kHz forward cluster -> carries without throat push',
      say: '[[ring|ring]] is that crisp 2 to 4 kHz acoustic shimmer you feel buzzing right behind your top teeth.\n\nit lets your voice carry across a loud cafe without slamming [[vocal_weight|vocal weight]] or shouting. think bright focus in the front of the face, relaxed throat underneath.',
      face: '♪'
    },
    messa: {
      diagram: 'vocal_folds',
      caption: 'soft -> full -> soft on one pitch · pure weight control',
      say: '[[messa|messa di voce]] is the ultimate vocal weight slider: take one steady note, swell from whisper-light to full, and glide cleanly back down without grabbing.\n\nit isolates the [[vocal_weight|vocal weight]] fader on your mixing board so you can dial in whatever texture you want in speech or song.',
      face: '✦'
    },
    passaggio: {
      diagram: 'pitch_track',
      caption: 'narrow the vowel slightly as pitch climbs -> smooth turn',
      say: 'the [[passaggio|passaggio]] is the little acoustic bridge where your voice wants to shift gears.\n\ninstead of shoving heavy chest weight uphill until it flips, let the vowel narrow just a hair and let your [[vocal_folds|vocal folds]] thin out. smooth turn, zero drama.',
      face: '♪'
    },
    vibrato: {
      diagram: 'pitch_track',
      caption: 'natural 5-7 Hz release · straight tone is totally fine too',
      say: '[[vibrato|vibrato]] is a relaxed 5 to 7 Hz shimmer that shows up when [[breath|breath]] and throat muscles are balanced. you release into it, you never wiggle your jaw to fake it.\n\nand if your tone stays straight and steady? totally valid. straight tone is a real stylistic choice.',
      face: '♪'
    },
    carryover: {
      diagram: 'path_stone',
      caption: 'from practice line -> real rooms & spontaneous speech',
      say: '[[carryover|carryover]] is where a practice habit turns into *your* everyday voice across real sentences, punctuation, and off-the-cuff thoughts.\n\nfive relaxed minutes of real sentences beats an hour of staring at a pitch graph every single time, and nobody is "broken" if it takes patience. muscle memory just moves on its own clock.',
      face: ':3c'
    },

    /* --- FIELD-MANUAL, PATH AND MEASUREMENT TERMS --- */
    ledger: {
      diagram: 'ledger_card',
      caption: 'real takes only -> local, private, yours',
      say: 'this is your local field manual: real takes only, date, tape, length, and honest acoustic numbers. everything stays right here on your device, with no accounts or tracking.\n\n[[sample|samples]] wear a stamp in the room and never touch this book.',
      face: ':3'
    },
    take: {
      diagram: 'record_key',
      caption: 'one real pass on your mic -> measured and filed',
      say: 'a take is one real pass of the line on your mic. i measure it locally, jot it into the [[ledger|ledger]], and if you\'re on a [[path|path]] stone it clears the node.\n\na [[sample|sample]] is just a test signal and never counts.',
      face: ':3'
    },
    sample: {
      diagram: 'ledger_card',
      caption: 'internal smoke demo -> never saved, never counted',
      say: 'a sample is just the internal fallback for automated testing when no mic is hooked up. it wears a big stamp, stays out of the [[ledger|ledger]], and can never move your [[path|path]] or [[xp|XP]].',
      face: ':3'
    },
    tape: {
      diagram: 'tape_reel',
      caption: 'picks the coaching cue -> never a verdict on you',
      say: 'a tape just tells me which acoustic pocket you\'re exploring right now, feminization, masculinization, androgyny, or singer extension. it sets the coaching cue, never a verdict on your voice or who you are.',
      face: '✦'
    },
    path: {
      diagram: 'path_stone',
      caption: 'nineteen stones · three units · reviewable forever',
      say: 'the path is nineteen authored lessons across three units: Foundation (6), Resonance (7), and Carryover (6). one honest take clears the glowing stone, and cleared stones stay open for review forever.',
      face: ':3'
    },
    xp: {
      diagram: 'path_stone',
      caption: 'tracks showing up -> never a voice grade',
      say: 'XP just tracks that you showed up and put in a real take, it is *never* a grade on how your voice sounded. showing up gently opens the next stone on the [[path|path]].',
      face: ':3'
    },
    rest_days: {
      diagram: 'calendar',
      caption: 'two banked rest days -> your throat needs days off',
      say: 'resting your voice is literally part of training! i bank two rest days for you. skip a day and one automatically protects your [[streak|streak]]; take longer off and it resets cleanly to one with zero guilt-tripping.',
      face: ':3'
    },
    streak: {
      diagram: 'calendar',
      caption: 'a gentle habit marker -> never a scoreboard',
      say: 'the streak just marks the habit of checking in, never a voice rating. two banked [[rest_days|rest days]] guard it, and if life gets loud and it resets, we just start fresh.',
      face: ':3'
    },
    drill: {
      diagram: 'drill_mark',
      caption: 'tap a flagged word -> one focused adjustment',
      say: 'after a take, tap any flagged word on the ribbon and i\'ll hand you one concrete, single-variable adjustment for that exact sound. one thing at a time, never ten notes at once.',
      face: ':3'
    },
    confidence: {
      diagram: 'confidence_meter',
      caption: 'clean voiced evidence -> mic clarity, not voice quality',
      say: 'confidence just tells you how much clean voiced signal my mic pipeline caught. low confidence means background noise, distance, or a super short take, never a judgment on your voice.',
      face: ':3'
    },
    yin: {
      diagram: 'pitch_track',
      caption: 'repeat period -> F0, the note you actually landed on',
      say: 'YIN is the pitch tracker under the hood. it measures the exact repeat period of your voiced signal and reports F0 in Hz, clean, honest math, no smoothing over the truth.',
      face: '✦'
    },
    lpc: {
      diagram: 'spectrum',
      caption: 'smooth vocal-tract filter -> F1 & F2 resonance estimate',
      say: 'LPC fits a smooth resonant filter to your take and reads the first two peaks. F2 tracks the front-to-back room in your mouth, a solid acoustic estimate, not a clinical lab scan.',
      face: '✦'
    },
    cpps: {
      diagram: 'spectrum',
      caption: 'harmonic peak vs noise floor -> vocal clarity check',
      say: 'CPPS (cepstral peak prominence) checks how cleanly your harmonic voice rises above room and breath noise. higher means a clearer, steadier signal in this room.',
      face: '✦'
    },
    hnr: {
      diagram: 'spectrum',
      caption: 'harmonics vs noise -> breathiness cue, not a grade',
      say: 'HNR compares harmonic energy against noise. a breathy, airy take lowers it; a pressed take can push it up. it\'s a diagnostic cue for balance, never a pass/fail score.',
      face: '✦'
    },
    spr: {
      diagram: 'spectrum',
      caption: '2–4 kHz ring vs 0–2 kHz body -> singer\'s formant ratio',
      say: 'SPR (singing power ratio) compares peak energy in the 2–4 kHz [[ring|ring]] band against the 0–2 kHz body. i pair it with spectral tilt and loudness so a tense throat never gets praised as ring.',
      face: '♪'
    },
    intonation: {
      diagram: 'pitch_track',
      caption: 'cents from target note -> human pocket, not autotune',
      say: 'intonation is measured in cents from the reference note. i treat ±25 cents as a warm, settled center, humans aren\'t MIDI files, and a rigid 0-cent grid sounds robotic.',
      face: '♪'
    },
    spectral_tilt: {
      diagram: 'spectrum',
      caption: 'low vs high energy -> second cue for vocal weight',
      say: 'spectral tilt compares low-frequency warmth against upper-harmonic brightness. i pair it with energy cues to track [[vocal_weight|vocal weight]], lighter or fuller fold contact, never a verdict.',
      face: '✦'
    },
    audio_privacy: {
      diagram: 'privacy',
      caption: 'decoded in RAM -> zero disk audio, zero network',
      say: 'your audio stays strictly in RAM for hear-back and gets zeroed out when you hide the window, hit **X**, erase data, or quit. everything stays local in memory, and the page CSP locks `connect-src` to `none`.',
      face: ':3'
    },

    /* --- DIRECT ANSWERS FOR THE DESK OBJECTS --- */
    obj_record: {
      diagram: 'record_key',
      caption: 'red key -> real mic, one honest pass',
      say: 'the red **TAKE** key opens your mic for one clean pass, measures it locally, and files the numbers.\n\nreal sentences beat robotic isolated vowels because they show what your [[tongue_arch|tongue]] and [[vocal_folds|vocal folds]] actually do between messy consonants.',
      face: ':3'
    },
    obj_crt: {
      diagram: 'skull_lie',
      caption: 'my face-screen doubles as your live spectrograph',
      say: 'this old CRT is my face, and the spectrograph glowing in it shows what actually left your mouth, because [[skull_conduction|skull conduction]] loves running a bass-boost psyop on your ears.\n\nafter a take, i\'ll yank your wave right out of my screen so we can inspect it together.',
      face: 'o.o'
    },
    obj_cat: {
      diagram: 'cat_face',
      caption: 'tap any glowing term -> instant visual breakdown',
      say: 'hey, watch the hat! i\'m **b3ll**, made out of computers, love, and good DSP, CRT glow, and affectionate spite so you never have to decode a vocal spectrogram alone at 2am.\n\ntap any glowing word whenever you want to see what a muscle is actually doing.',
      face: '^ ^'
    },
    obj_cassette: {
      diagram: 'tape_reel',
      caption: 'click the tape -> swap your active coaching pocket',
      say: 'that cassette holds your active coaching pocket! click it anytime to swap between **feminization**, **masculinization**, **androgyny**, and **singer extension**, i\'ll keep your favorite queued up next time.',
      face: '♪'
    },
  };

  /* Curriculum Tracks & Guided Full-Drill Phrases (Catppuccin Mocha Accent Colors) */
  const TRACKS = {
    fem: {
      name: 'feminization',
      short: 'FEM',
      color: 0xf5c2e7,
      hex: '#f5c2e7',
      phrase: 'The twilight lanterns glow softly over the water.',
      words: ['The', 'twilight', 'lanterns', 'glow', 'softly', 'over', 'the', 'water'],
      drillSteps: [
        {
          title: '1/3 · warm-up',
          intro: 'step 1 of 3: **whisper warm-up**!\nsay this line super lightly - focus on a tiny [[tongue_arch|tongue arch]] and easy [[breath|breath]] before worrying about pitch.',
          phrase: 'Sweet silver tea steeped easily in the evening.',
          words: ['Sweet', 'silver', 'tea', 'steeped', 'easily', 'in', 'the', 'evening']
        },
        {
          title: '2/3 · core take',
          intro: 'step 2 of 3: **core sentence**!\nlet\'s hear your natural speaking flow - watch for [[resonance_f2|F2 resonance]] staying bright through the middle words.',
          phrase: 'The twilight lanterns glow softly over the water.',
          words: ['The', 'twilight', 'lanterns', 'glow', 'softly', 'over', 'the', 'water']
        },
        {
          title: '3/3 · lock-in',
          intro: 'step 3 of 3: **end-of-line lock-in**!\nsave one easy pocket of [[breath|breath]] so your [[pitch_floor|pitch floor]] and [[vocal_weight|vocal weight]] stay breezy all the way to the period.',
          phrase: 'Every quiet syllable floats cleanly into the night.',
          words: ['Every', 'quiet', 'syllable', 'floats', 'cleanly', 'into', 'the', 'night']
        }
      ],
      f0Target: [185, 240],
      f2Target: [1920, 2550],
      sample: [
        { word: 'The',      f0: 204, f2: 2110, weight: 0.34, flat: false },
        { word: 'twilight', f0: 214, f2: 2240, weight: 0.32, flat: false },
        { word: 'lanterns', f0: 196, f2: 1610, weight: 0.46, flat: true, concept: 'resonance_f2',
          cue: 'pitch held at 196 hz on **"lanterns"**, but your [[resonance_f2|F2 resonance]] dropped dark on the "a".\ntry a tiny [[tongue_arch|tongue arch]] forward - remember [[skull_conduction|skull conduction]] makes it feel *deeper* inside your head!' },
        { word: 'glow',     f0: 207, f2: 2060, weight: 0.37, flat: false },
        { word: 'softly',   f0: 198, f2: 2130, weight: 0.68, flat: true, concept: 'vocal_weight',
          cue: 'on **"softly"**, your [[vocal_weight|vocal weight]] pressed heavy.\nease back the [[breath|breath]] shove - totally fine if pitch dips a hair while your [[vocal_folds|vocal folds]] lighten up.' },
        { word: 'over',     f0: 211, f2: 2190, weight: 0.34, flat: false },
        { word: 'the',      f0: 204, f2: 2150, weight: 0.33, flat: false },
        { word: 'water',    f0: 200, f2: 2090, weight: 0.35, flat: false }
      ]
    },
    masc: {
      name: 'masculinization',
      short: 'MASC',
      color: 0x94e2d5,
      hex: '#94e2d5',
      phrase: 'Warm cedar smoke drifts slowly across the hollow.',
      words: ['Warm', 'cedar', 'smoke', 'drifts', 'slowly', 'across', 'the', 'hollow'],
      drillSteps: [
        {
          title: '1/3 · yawn space',
          intro: 'step 1 of 3: **open room warm-up**!\ncatch the first 10% of a [[yawn_space|yawn space]] and let this line roll out with zero throat push.',
          phrase: 'Low oak boats bob calmly along the harbor.',
          words: ['Low', 'oak', 'boats', 'bob', 'calmly', 'along', 'the', 'harbor']
        },
        {
          title: '2/3 · core take',
          intro: 'step 2 of 3: **core sentence**!\nlet\'s check if bright vowels pull your [[oral_space|oral space]] small mid-sentence.',
          phrase: 'Warm cedar smoke drifts slowly across the hollow.',
          words: ['Warm', 'cedar', 'smoke', 'drifts', 'slowly', 'across', 'the', 'hollow']
        },
        {
          title: '3/3 · steady floor',
          intro: 'step 3 of 3: **steady finish**!\nlet gravity settle your jaw so your [[pitch_floor|pitch floor]] stays anchored through the last word.',
          phrase: 'Dark pine shadows lengthen over the cold stone.',
          words: ['Dark', 'pine', 'shadows', 'lengthen', 'over', 'the', 'cold', 'stone']
        }
      ],
      f0Target: [95, 145],
      f2Target: [950, 1520],
      sample: [
        { word: 'Warm',   f0: 122, f2: 1240, weight: 0.72, flat: false },
        { word: 'cedar',  f0: 137, f2: 1840, weight: 0.54, flat: true, concept: 'dark_resonance',
          cue: 'on **"cedar"**, your [[oral_space|oral space]] pinched bright.\nlet a whisper of [[yawn_space|yawn space]] open behind the "ee" without forcing your throat.' },
        { word: 'smoke',  f0: 118, f2: 1180, weight: 0.76, flat: false },
        { word: 'drifts', f0: 125, f2: 1310, weight: 0.68, flat: false },
        { word: 'slowly', f0: 116, f2: 1210, weight: 0.74, flat: false },
        { word: 'across', f0: 132, f2: 1450, weight: 0.62, flat: false },
        { word: 'the',    f0: 121, f2: 1300, weight: 0.69, flat: false },
        { word: 'hollow', f0: 148, f2: 1580, weight: 0.44, flat: true, concept: 'pitch_floor',
          cue: 'your [[pitch_floor|pitch floor]] crept up on **"hollow"**.\nlet gravity drop your jaw on the last syllable with relaxed [[breath|breath]].' }
      ]
    },
    nb: {
      name: 'androgyny',
      short: 'NB',
      color: 0xcba6f7,
      hex: '#cba6f7',
      phrase: 'Silver rain taps lightly on the observatory glass.',
      words: ['Silver', 'rain', 'taps', 'lightly', 'on', 'the', 'observatory', 'glass'],
      drillSteps: [
        {
          title: '1/3 · balance check',
          intro: 'step 1 of 3: **middle pocket warm-up**!\nfeel a neutral [[oral_space|oral space]] - not squeezed bright, not heavy in [[vocal_weight|vocal weight]].',
          phrase: 'Calm amber fog settles softly around the tower.',
          words: ['Calm', 'amber', 'fog', 'settles', 'softly', 'around', 'the', 'tower']
        },
        {
          title: '2/3 · core take',
          intro: 'step 2 of 3: **core sentence**!\nlet\'s watch how your [[resonance_f2|F2 resonance]] rides through longer words.',
          phrase: 'Silver rain taps lightly on the observatory glass.',
          words: ['Silver', 'rain', 'taps', 'lightly', 'on', 'the', 'observatory', 'glass']
        },
        {
          title: '3/3 · clean finish',
          intro: 'step 3 of 3: **smooth landing**!\nsteady [[breath|breath]] all the way across - keep your fold edges supple.',
          phrase: 'Quiet constellations drift above the midnight roof.',
          words: ['Quiet', 'constellations', 'drift', 'above', 'the', 'midnight', 'roof']
        }
      ],
      f0Target: [148, 185],
      f2Target: [1520, 2050],
      sample: [
        { word: 'Silver',      f0: 168, f2: 1820, weight: 0.48, flat: false },
        { word: 'rain',        f0: 172, f2: 1890, weight: 0.46, flat: false },
        { word: 'taps',        f0: 164, f2: 1760, weight: 0.50, flat: false },
        { word: 'lightly',     f0: 175, f2: 1940, weight: 0.44, flat: false },
        { word: 'on',          f0: 162, f2: 1690, weight: 0.52, flat: false },
        { word: 'the',         f0: 165, f2: 1750, weight: 0.49, flat: false },
        { word: 'observatory', f0: 154, f2: 1350, weight: 0.68, flat: true, concept: 'resonance_f2',
          cue: 'halfway through **"observatory"**, [[resonance_f2|F2 resonance]] sank dark.\nkeep a gentle [[tongue_arch|tongue arch]] perched across longer words.' },
        { word: 'glass',       f0: 166, f2: 1810, weight: 0.46, flat: false }
      ]
    },
    singer: {
      name: 'singer extension',
      short: 'SING',
      color: 0xfab387,
      hex: '#fab387',
      phrase: 'Every quiet ember rises into golden light.',
      words: ['Every', 'quiet', 'ember', 'rises', 'into', 'golden', 'light'],
      drillSteps: [
        {
          title: '1/3 · glide warm-up',
          intro: 'step 1 of 3: **easy fold warm-up**!\nride steady [[breath|breath]] so your [[vocal_folds|vocal folds]] stay thin and agile.',
          phrase: 'Gentle humming carries smoothly up the stairs.',
          words: ['Gentle', 'humming', 'carries', 'smoothly', 'up', 'the', 'stairs']
        },
        {
          title: '2/3 · core take',
          intro: 'step 2 of 3: **core line**!\nlet\'s check if climbing pitch pulls extra [[vocal_weight|vocal weight]] along with it.',
          phrase: 'Every quiet ember rises into golden light.',
          words: ['Every', 'quiet', 'ember', 'rises', 'into', 'golden', 'light']
        },
        {
          title: '3/3 · bright finish',
          intro: 'step 3 of 3: **ring & release**!\nkeep [[oral_space|oral space]] clear and buoyant all the way through the final word.',
          phrase: 'Clear melodies echo brightly through the hall.',
          words: ['Clear', 'melodies', 'echo', 'brightly', 'through', 'the', 'hall']
        }
      ],
      f0Target: [140, 320],
      f2Target: [1600, 2500],
      sample: [
        { word: 'Every',  f0: 224, f2: 2140, weight: 0.42, flat: false },
        { word: 'quiet',  f0: 238, f2: 2210, weight: 0.40, flat: false },
        { word: 'ember',  f0: 232, f2: 2080, weight: 0.45, flat: false },
        { word: 'rises',  f0: 268, f2: 2320, weight: 0.66, flat: true, concept: 'vocal_weight',
          cue: 'climbing into **"rises"**, your [[vocal_weight|vocal weight]] pressed heavy.\nthin out your [[vocal_folds|vocal folds]] and float on easier [[breath|breath]] as you climb.' },
        { word: 'into',   f0: 248, f2: 2190, weight: 0.41, flat: false },
        { word: 'golden', f0: 230, f2: 2050, weight: 0.44, flat: false },
        { word: 'light',  f0: 218, f2: 1990, weight: 0.42, flat: false }
      ]
    }
  };

  function deckSlotFor(trackId) {
    const slot = app && app.profile ? app.profile.deckSlots?.[trackId] : 0;
    return Math.max(0, Math.min(11, Math.round(Number(slot) || 0)));
  }

  function studioDeckLine(trackId) {
    if (Curriculum) {
      const line = Curriculum.deckFor(trackId, deckSlotFor(trackId));
      if (line) return line;
    }
    const tr = TRACKS[trackId];
    return {
      text: tr.phrase,
      category: 'CORE',
      words: tr.words.map((text) => ({ text, vowel: Curriculum ? Curriculum.vowelClassFor(text) : 'CENTRAL' }))
    };
  }

  function makeDrillScript(text, words, category, intervals) {
    const script = {
      text,
      category: category || 'DRILL',
      words: (words || []).map((word) => ({
        text: word,
        vowel: Curriculum ? Curriculum.vowelClassFor(word) : 'CENTRAL'
      }))
    };
    if (Array.isArray(intervals)) script.intervals = intervals.slice();
    return script;
  }

  const DRILL_META = {
    fem: [
      { text: 'haw, hee, soft vvv', words: ['haw', 'hee', 'vvv'], intro: 'step 1 of 3 · **warm-up**\nwhisper "haw → hee" to feel the room shrink, then float a tiny "vvv" around 205 hz. soft [[tongue_arch|tongue arch]], easy [[breath|breath]], zero throat grab.' },
      { deck: true, intro: 'step 2 of 3 · **active deck line**\ncarry that exact front [[oral_space|oral space]] and light [[vocal_weight|vocal weight]] straight into the line on the card.' },
      { tail: true, intro: 'step 3 of 3 · **lock-in**\nrepeat the last three words unhurriedly, save a sliver of air so your [[pitch_floor|pitch floor]] stays buoyant above 185 hz.' }
    ],
    masc: [
      { text: 'haw, hee, soft vvv', words: ['haw', 'hee', 'vvv'], intro: 'step 1 of 3 · **warm-up**\ncatch the first 10% of [[yawn_space|yawn space]], glide "hee → haw", then drop a relaxed "vvv" near 120 hz. roomy, never pressed.' },
      { deck: true, intro: 'step 2 of 3 · **active deck line**\nlet the back of the mouth stay wide and let that [[dark_resonance|open room]] do the work for you.' },
      { tail: true, intro: 'step 3 of 3 · **lock-in**\nrepeat the last three words and settle onto a warm, relaxed lower [[pitch_floor|pitch floor]], zero vocal fry.' }
    ],
    nb: [
      { text: 'haw, hay, hee, soft vvv', words: ['haw', 'hay', 'hee', 'vvv'], intro: 'step 1 of 3 · **warm-up**\nwalk the slider "haw, hay, hee" and park on a calm "vvv" near 165 hz, balanced [[oral_space|oral space]], neither bright nor heavy.' },
      { deck: true, intro: 'step 2 of 3 · **active deck line**\nhold steady, supple [[vocal_weight|vocal weight]] across the whole line and let the cadence land centered.' },
      { tail: true, intro: 'step 3 of 3 · **lock-in**\nrepeat the final three words and land cleanly in the middle pocket (148–185 hz).' }
    ],
    singer: [
      { text: 'nee, nay, nah, noh, noo', words: ['nee', 'nay', 'nah', 'noh', 'noo'], intervals: [0, 2, 4, 5, 7, 5, 4, 2, 0], intro: 'step 1 of 3 · **SOVT warm-up**\nlip-trill or soft "vvv" through the 5-note glide on your root. tap **♪ ref** if you want the notes, always your call, never automatic.' },
      { deck: true, intro: 'step 2 of 3 · **active vocalize**\nsing the deck line on the card with easy [[breath|breath]] and clear [[ring|ring]]; **♪ ref** is right here if you want a pitch check.' },
      { text: 'ah', words: ['ah'], intervals: [7], intro: 'step 3 of 3 · **ring & release**\nsustain "ah" for four calm seconds, then let a natural [[vibrato|vibrato]] bloom if it wants to. zero push.' }
    ]
  };

  function drillTakeScript(stepIndex) {
    const meta = DRILL_META[app.trackId] || DRILL_META.fem;
    const step = meta[Math.max(0, Math.min(2, Math.round(Number(stepIndex) || 0)))];
    if (!step) return studioDeckLine(app.trackId);
    if (step.deck) {
      const line = studioDeckLine(app.trackId);
      return Object.assign({}, line, { category: 'DRILL', drillStep: stepIndex });
    }
    if (step.tail) {
      const line = studioDeckLine(app.trackId);
      const tail = scriptWordTexts(line).slice(-3);
      const words = tail.concat(tail);
      return makeDrillScript(tail.join(' ') + ', ' + tail.join(' '), words, 'DRILL', line.intervals ? line.intervals.slice(-3).concat(line.intervals.slice(-3)) : undefined);
    }
    return makeDrillScript(step.text, step.words, 'DRILL', step.intervals);
  }

  function currentTakeScript() {
    const trackId = app.trackId;
    let source = null;
    if (app.pathLessonIndex >= 0 && Curriculum) {
      const lesson = Curriculum.lessonAt(app.pathLessonIndex);
      source = lesson.scripts?.[trackId] || null;
    }
    if (!source && app.drillActive) source = drillTakeScript(app.drillStep);
    if (!source) source = studioDeckLine(trackId);
    return source;
  }

  function scriptWordTexts(script) {
    return (script?.words || []).map((word) => (typeof word === 'string' ? word : word.text));
  }

  function scriptTargetHz(script) {
    if (app.trackId !== 'singer' || !Curriculum || !script) return null;
    const intervals = Array.isArray(script.intervals) ? script.intervals : [];
    if (!intervals.length) return null;
    const root = Number(app.profile.singRootMidi) || Curriculum.SING_ROOT_DEFAULT;
    return Curriculum.midiToHz(root + Number(intervals[0] || 0));
  }

  function scriptTargetHzList(script) {
    if (app.trackId !== 'singer' || !Curriculum || !script) return null;
    const intervals = Array.isArray(script.intervals) ? script.intervals : [];
    if (!intervals.length) return null;
    const root = Number(app.profile.singRootMidi) || Curriculum.SING_ROOT_DEFAULT;
    const list = [];
    intervals.forEach((interval) => {
      const hz = Curriculum.midiToHz(root + Number(interval || 0));
      if (!(hz > 0)) return;
      list.push(hz);
    });
    return list;
  }

  function currentDeckLabel() {
    if (app.pathLessonIndex >= 0) return 'NODE LINE';
    if (app.drillActive) return 'DRILL ' + (app.drillStep + 1) + '/3';
    const slot = deckSlotFor(app.trackId);
    return 'LINE ' + String(slot + 1).padStart(2, '0') + '/12' + (slot === 0 ? ' · CORE' : '');
  }

  function cycleDeck() {
    if (app.phase === 'recording' || app.phase === 'casting' || app.phase === 'pulling') return;
    if (app.pathLessonIndex >= 0) {
      speak('that card is locked to this path stone for a second, finish the take or hop back to the path to flip the deck.', [], { face: ':3' });
      return;
    }
    if (app.drillActive) {
      speak('we\'re mid-drill on this line, wrap the drill or step back to the path before shuffling the deck.', [], { face: ':3' });
      return;
    }
    const current = deckSlotFor(app.trackId);
    const next = (current + 1) % 12;
    app.profile.deckSlots = app.profile.deckSlots || {};
    app.profile.deckSlots[app.trackId] = next;
    ProfileStore.save(app.profile);
    app.deckSlot = next;
    syncSubtleHud();
    AudioEngine.playClick(580);
    const line = studioDeckLine(app.trackId);
    speak(`**line ${next + 1} of 12** · ${line.category}\n"${line.text}"`, [
      { label: '● take this line', primary: true, onClick: () => triggerTake(false) },
      { label: 'next line →', onClick: cycleDeck }
    ], { face: ':3', glyph: '♪' });
  }

  /* Persistent memory, migrated and bounded by BellData. */
  const STORAGE_KEYS = ['bell_vocal_profile_v3', 'bell_vocal_profile_v2', 'bell_vocal_profile_v1'];
  const STORAGE_KEY = STORAGE_KEYS[0];
  const ProfileStore = {
    load() {
      try {
        for (const key of STORAGE_KEYS) {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          const profile = BellData.sanitizeProfile(parsed);
          if (key !== STORAGE_KEY) this.save(profile);
          return profile;
        }
      } catch (e) {}
      return BellData.defaultProfile();
    },
    save(profile) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(BellData.sanitizeProfile(profile)));
      } catch (e) {}
    },
    clearPractice(profile) {
      const next = BellData.sanitizeProfile(profile);
      next.takes = [];
      next.sessionsCount = 0;
      next.visited = false;
      next.preferredMode = 'full_drill';
      next.path = Curriculum ? Curriculum.defaultPath() : {};
      this.save(next);
      return next;
    }
  };

  /* Bell's Inline Animated Vocal-Tract & Physics Sketches */
  function renderDiagramSVG(type) {
    if (type === 'oral_space') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 58 C24 24, 70 12, 134 14 C162 15, 186 24, 198 34" stroke="#a6adc8" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M40 58 C64 56, 86 24, 128 28 C156 30, 174 44, 188 46" stroke="#94e2d5" stroke-width="3.5" stroke-linecap="round">
            <animate attributeName="d" dur="2.6s" repeatCount="indefinite"
              values="M40 58 C64 56, 86 44, 128 46 C156 48, 174 52, 188 52;
                      M40 58 C64 56, 88 22, 132 25 C158 27, 174 42, 188 44;
                      M40 58 C64 56, 86 44, 128 46 C156 48, 174 52, 188 52" />
          </path>
          <circle cx="122" cy="22" r="5" fill="#f9e2af" opacity="0.85">
            <animate attributeName="r" dur="2.6s" repeatCount="indefinite" values="3;6;3"/>
          </circle>
          <text x="14" y="16" fill="#cba6f7" font-family="monospace" font-size="9">palate</text>
          <text x="150" y="64" fill="#94e2d5" font-family="monospace" font-size="9">tongue lift ✦</text>
        </svg>`;
    }
    if (type === 'vocal_folds') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="64" cy="36" rx="44" ry="24" stroke="#45475a" stroke-width="2"/>
          <path d="M64 15 Q52 36 64 57" stroke="#94e2d5" stroke-width="3">
            <animate attributeName="d" dur="1.4s" repeatCount="indefinite" values="M64 15 Q55 36 64 57;M64 15 Q60 36 64 57;M64 15 Q55 36 64 57"/>
          </path>
          <path d="M64 15 Q76 36 64 57" stroke="#94e2d5" stroke-width="3">
            <animate attributeName="d" dur="1.4s" repeatCount="indefinite" values="M64 15 Q73 36 64 57;M64 15 Q68 36 64 57;M64 15 Q73 36 64 57"/>
          </path>
          <text x="42" y="69" fill="#94e2d5" font-family="monospace" font-size="9">light</text>
          <ellipse cx="166" cy="36" rx="44" ry="24" stroke="#45475a" stroke-width="2"/>
          <path d="M166 15 Q148 36 166 57" stroke="#f38ba8" stroke-width="6.5"/>
          <path d="M166 15 Q184 36 166 57" stroke="#f38ba8" stroke-width="6.5"/>
          <text x="145" y="69" fill="#f38ba8" font-family="monospace" font-size="9">heavy</text>
        </svg>`;
    }
    if (type === 'dark_space') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M26 58 C26 16, 86 10, 146 14 C172 16, 192 28, 200 38" stroke="#a6adc8" stroke-width="2.5" stroke-linecap="round"/>
          <ellipse cx="82" cy="40" rx="28" ry="18" fill="#cba6f7" opacity="0.24">
            <animate attributeName="rx" dur="2.8s" repeatCount="indefinite" values="20;34;20"/>
            <animate attributeName="ry" dur="2.8s" repeatCount="indefinite" values="13;21;13"/>
          </ellipse>
          <path d="M52 54 C84 62, 134 58, 186 50" stroke="#cba6f7" stroke-width="3.5" stroke-linecap="round"/>
          <text x="58" y="43" fill="#f5c2e7" font-family="monospace" font-size="9">open room</text>
        </svg>`;
    }
    if (type === 'skull_lie') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="88" cy="38" r="24" stroke="#cba6f7" stroke-width="2.2" fill="#1e1e2e"/>
          <path d="M84 44 C70 36, 70 24, 84 26" stroke="#f38ba8" stroke-width="2.5" stroke-dasharray="3 2"/>
          <text x="12" y="34" fill="#f38ba8" font-family="monospace" font-size="9">skull bass</text>
          <text x="18" y="46" fill="#a6adc8" font-family="monospace" font-size="8">(feels low)</text>
          <path d="M122 38 Q138 22 154 38 T186 38 T216 38" stroke="#94e2d5" stroke-width="2.6" fill="none">
            <animate attributeName="stroke-dashoffset" from="24" to="0" dur="1.4s" repeatCount="indefinite"/>
          </path>
          <text x="134" y="20" fill="#94e2d5" font-family="monospace" font-size="9">actual room wave</text>
        </svg>`;
    }
    if (type === 'ledger_card') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="18" y="9" width="194" height="54" stroke="#79d8d2" stroke-width="2"/>
          <line x1="30" y1="24" x2="198" y2="24" stroke="#79d8d2" stroke-width="1.4" stroke-dasharray="3 3">
            <animate attributeName="stroke-dashoffset" from="12" to="0" dur="1.4s" repeatCount="indefinite"/>
          </line>
          <line x1="30" y1="36" x2="164" y2="36" stroke="#ff9ad8" stroke-width="1.4"/>
          <line x1="30" y1="48" x2="182" y2="48" stroke="#79d8d2" stroke-width="1.4"/>
          <circle cx="203" cy="15" r="5" stroke="#ff9ad8" stroke-width="2"/>
          <text x="27" y="61" fill="#ff9ad8" font-family="monospace" font-size="8">REAL TAKE</text>
        </svg>`;
    }
    if (type === 'tape_reel') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="28" y="16" width="174" height="42" rx="3" stroke="#79d8d2" stroke-width="2"/>
          <circle cx="82" cy="37" r="11" stroke="#ff9ad8" stroke-width="2" stroke-dasharray="4 3">
            <animateTransform attributeName="transform" type="rotate" from="0 82 37" to="360 82 37" dur="2.4s" repeatCount="indefinite"/>
          </circle>
          <circle cx="148" cy="37" r="11" stroke="#ff9ad8" stroke-width="2" stroke-dasharray="4 3">
            <animateTransform attributeName="transform" type="rotate" from="0 148 37" to="360 148 37" dur="2.4s" repeatCount="indefinite"/>
          </circle>
          <line x1="94" y1="37" x2="136" y2="37" stroke="#79d8d2" stroke-width="1.4"/>
          <text x="40" y="67" fill="#79d8d2" font-family="monospace" font-size="8">AIM, NOT A VERDICT</text>
        </svg>`;
    }
    if (type === 'path_stone') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 36 l14 -14 l14 14 l-14 14 z" stroke="#79d8d2" stroke-width="2"/>
          <path d="M76 36 l14 -14 l14 14 l-14 14 z" stroke="#ff9ad8" stroke-width="2">
            <animate attributeName="stroke-opacity" values="1;0.25;1" dur="1.8s" repeatCount="indefinite"/>
          </path>
          <path d="M128 36 l14 -14 l14 14 l-14 14 z" stroke="#79d8d2" stroke-width="2" stroke-dasharray="3 3"/>
          <path d="M180 36 l14 -14 l14 14 l-14 14 z" stroke="#79d8d2" stroke-width="1.5" stroke-dasharray="2 4"/>
          <line x1="40" y1="36" x2="62" y2="36" stroke="#79d8d2" stroke-width="1.2" stroke-dasharray="2 3"/>
          <line x1="104" y1="36" x2="126" y2="36" stroke="#79d8d2" stroke-width="1.2" stroke-dasharray="2 3"/>
          <text x="78" y="65" fill="#ff9ad8" font-family="monospace" font-size="8">EFFORT OPENS THE NEXT</text>
        </svg>`;
    }
    if (type === 'calendar') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="48" y="10" width="134" height="52" stroke="#79d8d2" stroke-width="2"/>
          <line x1="48" y1="23" x2="182" y2="23" stroke="#79d8d2" stroke-width="1.4"/>
          ${[0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((col) => {
            const x = 58 + col * 24;
            const y = 29 + row * 11;
            return `<rect x="${x}" y="${y}" width="9" height="7" stroke="#79d8d2" stroke-width="1"/>`;
          }).join('')).join('')}
          <circle cx="154" cy="48" r="6" stroke="#ff9ad8" stroke-width="2">
            <animate attributeName="r" values="4;7;4" dur="2.2s" repeatCount="indefinite"/>
          </circle>
          <text x="48" y="70" fill="#ff9ad8" font-family="monospace" font-size="8">2 REST DAYS</text>
        </svg>`;
    }
    if (type === 'drill_mark') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M18 40 Q40 20 58 40 T96 40 T134 40 T172 40 T210 40" stroke="#79d8d2" stroke-width="2" fill="none">
            <animate attributeName="stroke-dashoffset" from="30" to="0" dur="2s" repeatCount="indefinite" stroke-dasharray="5 4"/>
          </path>
          <circle cx="134" cy="40" r="10" stroke="#ff9ad8" stroke-width="2"/>
          <text x="118" y="17" fill="#ff9ad8" font-family="monospace" font-size="8">ONE SOUND</text>
          <text x="18" y="65" fill="#79d8d2" font-family="monospace" font-size="8">tap the flagged word</text>
        </svg>`;
    }
    if (type === 'confidence_meter') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <text x="22" y="22" fill="#79d8d2" font-family="monospace" font-size="9">voiced evidence</text>
          ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${24 + i * 22}" y="32" width="14" height="24" stroke="#79d8d2" stroke-width="1.4"><animate attributeName="fill" values="#0d0818;#79d8d2;#0d0818" dur="3s" begin="${i * 0.2}s" repeatCount="indefinite"/></rect>`).join('')}
          <text x="160" y="64" fill="#ff9ad8" font-family="monospace" font-size="8">CUE, NOT A GRADE</text>
        </svg>`;
    }
    if (type === 'pitch_track') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="16" y1="56" x2="214" y2="56" stroke="#ff9ad8" stroke-width="1.4" stroke-dasharray="3 3"/>
          <path d="M18 28 Q52 20 86 30 T154 26 T210 34" stroke="#79d8d2" stroke-width="2.4" fill="none"/>
          <circle cx="18" cy="28" r="4" fill="#79d8d2">
            <animate attributeName="cx" dur="2.6s" repeatCount="indefinite" values="18;210;18"/>
          </circle>
          <text x="18" y="14" fill="#79d8d2" font-family="monospace" font-size="8">repeat period = F0</text>
          <text x="146" y="67" fill="#ff9ad8" font-family="monospace" font-size="8">pitch floor</text>
        </svg>`;
    }
    if (type === 'spectrum') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="16" y1="60" x2="214" y2="60" stroke="#79d8d2" stroke-width="1.2"/>
          ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
            const h = 12 + ((i * 13) % 26);
            return `<line x1="${24 + i * 19}" y1="60" x2="${24 + i * 19}" y2="${60 - h}" stroke="#79d8d2" stroke-width="2"><animate attributeName="y2" values="${60 - h};${60 - h - 10};${60 - h}" dur="2.4s" begin="${i * 0.12}s" repeatCount="indefinite"/></line>`;
          }).join('')}
          <text x="18" y="12" fill="#ff9ad8" font-family="monospace" font-size="8">peaks = resonance</text>
          <text x="18" y="70" fill="#79d8d2" font-family="monospace" font-size="7">an estimate, not a scan</text>
        </svg>`;
    }
    if (type === 'privacy') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="44" y="12" width="26" height="32" rx="13" stroke="#79d8d2" stroke-width="2"/>
          <path d="M32 32 v6 c0 10 8 18 18 18 h14 c10 0 18 -8 18 -18 v-6" stroke="#79d8d2" stroke-width="2"/>
          <line x1="57" y1="56" x2="57" y2="64" stroke="#79d8d2" stroke-width="2"/>
          <path d="M104 20 l32 0 l0 34 l-32 0 z" stroke="#ff9ad8" stroke-width="2" stroke-dasharray="4 3"/>
          <path d="M104 20 l16 10 l16 -10" stroke="#ff9ad8" stroke-width="2"/>
          <text x="104" y="68" fill="#ff9ad8" font-family="monospace" font-size="8">discarded after measure</text>
        </svg>`;
    }
    if (type === 'record_key') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="90" cy="36" r="24" stroke="#79d8d2" stroke-width="2"/>
          <circle cx="90" cy="36" r="15" fill="#ff9ad8">
            <animate attributeName="r" values="13;16;13" dur="1.6s" repeatCount="indefinite"/>
          </circle>
          <circle cx="90" cy="36" r="31" stroke="#ff9ad8" stroke-width="1.2" stroke-dasharray="2 4">
            <animate attributeName="r" values="29;35;29" dur="1.6s" repeatCount="indefinite"/>
          </circle>
          <text x="140" y="31" fill="#79d8d2" font-family="monospace" font-size="9">real mic</text>
          <text x="140" y="46" fill="#ff9ad8" font-family="monospace" font-size="9">one pass</text>
        </svg>`;
    }
    if (type === 'cat_face') {
      return `
        <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M54 42 q-8 -25 6 -22 l14 12 h42 l14 -12 q14 -3 6 22 v14 q0 12 -12 12 h-58 q-12 0 -12 -12 z" stroke="#79d8d2" stroke-width="2"/>
          <circle cx="88" cy="45" r="4" fill="#ff9ad8"><animate attributeName="ry" values="4;1;4" dur="3.4s" repeatCount="indefinite"/></circle>
          <circle cx="132" cy="45" r="4" fill="#ff9ad8"><animate attributeName="ry" values="4;1;4" dur="3.4s" repeatCount="indefinite"/></circle>
          <path d="M105 55 q5 4 10 0" stroke="#ff9ad8" stroke-width="2"/>
          <text x="164" y="38" fill="#79d8d2" font-family="monospace" font-size="8">hi, i'm</text>
          <text x="164" y="50" fill="#ff9ad8" font-family="monospace" font-size="9">BELL</text>
        </svg>`;
    }
    // Default: pitch_wave
    return `
      <svg width="230" height="72" viewBox="0 0 230 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="16" y1="44" x2="214" y2="44" stroke="#45475a" stroke-dasharray="4 4"/>
        <path d="M18 34 Q70 28 124 32 T210 34" stroke="#94e2d5" stroke-width="3" fill="none"/>
        <path d="M124 32 Q168 40 208 60" stroke="#f38ba8" stroke-width="2" stroke-dasharray="3 3" fill="none"/>
        <circle cx="18" cy="34" r="4" fill="#f9e2af">
          <animate attributeName="cx" dur="2.4s" repeatCount="indefinite" values="18;210;18"/>
        </circle>
        <text x="18" y="18" fill="#94e2d5" font-family="monospace" font-size="9">steady breath -> level floor</text>
      </svg>`;
  }

  /* =========================================================================
     2. AUDIO ENGINE: ANIMAL CROSSING BLIPS + LOCAL MIC DSP + SYNTH PLAYBACK
  ========================================================================= */
  const AudioEngine = {
    ctx: null,
    blipsOn: true,
    deviceId: '',
    lastError: null,
    lastReason: '',
    micStream: null,
    analyser: null,
    timeBuf: null,
    freqBuf: null,
    mediaRecorder: null,
    recordedChunks: [],
    recordedAudioBuf: null,
    recordingDone: null,
    liveFrames: [],
    liveEnvelope: [],
    f0Smooth: [],
    f2SmoothLpc: 0,
    liveFormantTick: 0,
    noiseFloor: 0,

    ensure() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (e) {}
    },

    playTalkBlip(ch) {
      if (!this.blipsOn || !ch || /[\s.,!?:;\-*]/.test(ch)) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const code = ch.toLowerCase().charCodeAt(0);
        const pitch = 510 + (code % 11) * 34 + (Math.random() - 0.5) * 20;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(pitch, t);
        o.frequency.exponentialRampToValueAtTime(pitch * 1.12, t + 0.036);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.042, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.046);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + 0.052);
      } catch (e) {}
    },

    playClick(freq = 540) {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 1.24, t + 0.05);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.055, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.058);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + 0.062);
      } catch (e) {}
    },

    playHopBoing() {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(260, t);
        o.frequency.exponentialRampToValueAtTime(640, t + 0.16);
        o.frequency.exponentialRampToValueAtTime(480, t + 0.28);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.075, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.30);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + 0.32);
      } catch (e) {}
    },

    playIntroSwoosh() {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        [330, 440, 554.37, 659.25].forEach((f, idx) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'triangle';
          const st = t + idx * 0.06;
          o.frequency.setValueAtTime(f, st);
          g.gain.setValueAtTime(0.001, st);
          g.gain.linearRampToValueAtTime(0.045, st + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0008, st + 0.32);
          o.connect(g);
          g.connect(this.ctx.destination);
          o.start(st);
          o.stop(st + 0.35);
        });
      } catch (e) {}
    },

    playBellRing() {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        // A small brass bell: inharmonic partials, fast attack, long tail.
        [1046.5, 1568.0, 2093.0, 3136.0].forEach((f, i) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = i === 0 ? 'sine' : 'triangle';
          o.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.055 / (i + 1), t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1 + i * 0.16);
          o.connect(g);
          g.connect(this.ctx.destination);
          o.start(t);
          o.stop(t + 1.5);
        });
      } catch (e) {}
    },

    playTutorialNote(step) {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99];
        const f = notes[Math.max(0, Math.min(notes.length - 1, step - 1))];
        const freqs = step >= 3 ? [f, f * 1.5, f * 2] : [f];
        freqs.forEach((hz, i) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(hz, t + i * 0.035);
          g.gain.setValueAtTime(0.0001, t + i * 0.035);
          g.gain.linearRampToValueAtTime(0.038 / (i + 1), t + i * 0.035 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.035 + 0.5);
          o.connect(g);
          g.connect(this.ctx.destination);
          o.start(t + i * 0.035);
          o.stop(t + i * 0.035 + 0.55);
        });
      } catch (e) {}
    },

    playSpellCast() {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        [392, 493.88, 587.33, 739.99, 880].forEach((f, idx) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sine';
          const st = t + idx * 0.11;
          o.frequency.setValueAtTime(f, st);
          o.frequency.exponentialRampToValueAtTime(f * 1.03, st + 0.28);
          g.gain.setValueAtTime(0.001, st);
          g.gain.linearRampToValueAtTime(0.04, st + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0008, st + 0.34);
          o.connect(g);
          g.connect(this.ctx.destination);
          o.start(st);
          o.stop(st + 0.36);
        });
      } catch (e) {}
    },

    playPullOut() {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(240, t);
        o.frequency.exponentialRampToValueAtTime(760, t + 0.28);
        o.frequency.exponentialRampToValueAtTime(520, t + 0.42);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.06, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.45);
        o.connect(g);
        g.connect(this.ctx.destination);
        o.start(t);
        o.stop(t + 0.48);
      } catch (e) {}
    },

    playWriteScratch() {
      if (!this.blipsOn) return;
      this.ensure();
      if (!this.ctx) return;
      try {
        const t = this.ctx.currentTime;
        [0, 0.14, 0.28, 0.42, 0.56].forEach((off, i) => {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(680 + (i % 3) * 140, t + off);
          o.frequency.exponentialRampToValueAtTime(520 + i * 70, t + off + 0.08);
          g.gain.setValueAtTime(0.0001, t + off);
          g.gain.linearRampToValueAtTime(0.028, t + off + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.09);
          o.connect(g);
          g.connect(this.ctx.destination);
          o.start(t + off);
          o.stop(t + off + 0.10);
        });
      } catch (e) {}
    },

    playWordSlice(wd, idx, total) {
      this.ensure();
      app.playbackWordIdx = idx;
      app.playbackTimer = 0.52;
      app.playbackDur = 0.52;

      // The vault owns the real RAM take. Fall back to the live decode only
      // until the take has been moved into its two bounded slots.
      if (!app.takeIsDemo && AudioVault && AudioVault.hasCurrent()) {
        const slice = wd && Number.isFinite(Number(wd.sliceDur)) ? Number(wd.sliceDur) : 0.52;
        if (AudioVault.playWord(idx, total, wd)) {
          app.playbackTimer = Math.max(0.12, slice);
          app.playbackDur = app.playbackTimer;
          return;
        }
      }
      if (!this.ctx) return;

      // Play user's real recorded audio slice if available
      if (this.recordedAudioBuf && total > 0) {
        try {
          const dur = this.recordedAudioBuf.duration;
          const start = wd && Number.isFinite(Number(wd.sliceStart))
            ? Math.max(0, Math.min(dur - 0.05, Number(wd.sliceStart)))
            : (idx / total) * dur;
          const sliceDur = wd && Number.isFinite(Number(wd.sliceDur))
            ? Math.min(Number(wd.sliceDur), dur - start)
            : Math.max(0.28, dur / total);
          app.playbackTimer = sliceDur;
          app.playbackDur = sliceDur;
          try { if (this._wordSrc) this._wordSrc.stop(); } catch (e) {}
          const src = this.ctx.createBufferSource();
          this._wordSrc = src;
          src.buffer = this.recordedAudioBuf;
          src.connect(this.ctx.destination);
          src.start(0, start, sliceDur);
          return;
        } catch (e) {}
      }

      // Otherwise synthesize a clear vowel formant preview matching the word's f0 & F2
      if (!this.blipsOn) return;
      try {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(wd.f0 || 200, t);
        osc.frequency.linearRampToValueAtTime((wd.f0 || 200) * (wd.flat ? 0.94 : 1.03), t + 0.42);
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(wd.f2 || 1800, t);
        filt.Q.setValueAtTime(3.2, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.085, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
        osc.connect(filt);
        filt.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.46);
      } catch (e) {}
    },

    setDevice(deviceId) {
      this.deviceId = typeof deviceId === 'string' ? deviceId : '';
    },

    micFailure(err) {
      const name = err && err.name ? err.name : '';
      const rawMsg = err && err.message ? String(err.message) : '';
      const inIframe = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
      let reason = 'unavailable';
      let message = 'The microphone did not start.';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        reason = inIframe ? 'iframe_blocked' : 'denied';
        message = inIframe
          ? `Embedded iframe blocked microphone (${name}${rawMsg ? ': ' + rawMsg : ''}). Open in a full tab to unlock the mic.`
          : `Microphone access is turned off (${name}${rawMsg ? ': ' + rawMsg : ''}).`;
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        reason = 'missing';
        message = `No microphone detected (${name}${rawMsg ? ': ' + rawMsg : ''}).`;
      } else if (name === 'NotReadableError' || name === 'AbortError') {
        reason = 'busy';
        message = `Another app is using the microphone (${name}${rawMsg ? ': ' + rawMsg : ''}).`;
      } else if (name || rawMsg) {
        message = `Microphone error (${name || 'Error'}${rawMsg ? ': ' + rawMsg : ''}).`;
      }
      this.lastError = reason;
      this.lastReason = message;
      return { ok: false, reason, message, inIframe };
    },

    async startMic() {
      this.stopMic();
      this.ensure();
      this.liveFrames = [];
      this.liveEnvelope = [];
      this.f0Smooth = [];
      this.f2SmoothLpc = 0;
      this.liveFormantTick = 0;
      this.noiseFloor = 0;
      this.recordedChunks = [];
      this.recordedAudioBuf = null;
      this.lastError = null;
      this.lastReason = '';

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !this.ctx) {
        this.lastError = 'unavailable';
        this.lastReason = 'No microphone input is available to b3ll on this device.';
        return { ok: false, reason: 'unavailable', message: this.lastReason };
      }

      if (NATIVE && typeof NATIVE.requestMic === 'function') {
        try {
          const allowed = await NATIVE.requestMic();
          if (!allowed) {
            this.lastError = 'denied';
            this.lastReason = 'Microphone access is turned off for b3ll.';
            return { ok: false, reason: 'denied', message: this.lastReason };
          }
        } catch (e) {}
      }

      const constraints = {
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        video: false
      };
      if (this.deviceId) constraints.audio.deviceId = { ideal: this.deviceId };

      try {
        this.micStream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        // Fall back cleanly if a saved USB device was unplugged or raw flags are rejected.
        try {
          this.deviceId = '';
          this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        } catch (err2) {
          return this.micFailure(err2);
        }
      }

      try {
        const src = this.ctx.createMediaStreamSource(this.micStream);
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 2048;
        src.connect(this.analyser);
        this.timeBuf = new Float32Array(this.analyser.fftSize);
        this.freqBuf = new Uint8Array(this.analyser.frequencyBinCount);

        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

        if (typeof MediaRecorder !== 'undefined') {
          this.recordedChunks = [];
          this.recordedAudioBuf = null;
          this.mediaRecorder = new MediaRecorder(this.micStream);
          this.mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
          };
          this.mediaRecorder.onstop = async () => {
            try {
              const mime = (this.mediaRecorder && this.mediaRecorder.mimeType) || (this.recordedChunks[0] && this.recordedChunks[0].type) || 'audio/webm';
              const blob = new Blob(this.recordedChunks, { type: mime });
              const ab = await blob.arrayBuffer();
              this.recordedAudioBuf = await this.ctx.decodeAudioData(ab);
            } catch (err) {
              this.recordedAudioBuf = null;
            }
          };
          try { this.mediaRecorder.start(200); } catch (e) { this.mediaRecorder.start(); }
        }
        return { ok: true };
      } catch (err) {
        this.stopMic();
        return this.micFailure(err);
      }
    },

    stopMic() {
      const recorder = this.mediaRecorder;
      this.mediaRecorder = null;
      this.recordingDone = null;
      const stream = this.micStream;
      this.micStream = null;
      const killTracks = () => {
        if (!stream) return;
        try { stream.getTracks().forEach((tr) => tr.stop()); } catch (e) {}
      };
      if (recorder && recorder.state !== 'inactive') {
        this.recordingDone = new Promise((resolve) => {
          const previous = recorder.onstop;
          const guard = setTimeout(killTracks, 250);
          recorder.onstop = async (event) => {
            clearTimeout(guard);
            killTracks();
            try {
              if (previous) await previous.call(recorder, event);
            } finally {
              resolve(this.recordedAudioBuf || null);
            }
          };
          try { if (typeof recorder.requestData === 'function') recorder.requestData(); } catch (e) {}
          try { recorder.stop(); } catch (e) { clearTimeout(guard); killTracks(); resolve(null); }
        });
      } else {
        killTracks();
      }
      this.analyser = null;
      this.timeBuf = null;
      this.freqBuf = null;
    },

    clearRecording() {
      this.recordedAudioBuf = null;
      this.recordedChunks = [];
      this.recordingDone = null;
      this.liveFrames = [];
      this.liveEnvelope = [];
      this.f0Smooth = [];
      this.f2SmoothLpc = 0;
      this.liveFormantTick = 0;
      this.noiseFloor = 0;
    },

    analyseRecording() {
      if (!DSP || !this.recordedAudioBuf) return null;
      try {
        const buffer = this.recordedAudioBuf;
        const channels = buffer.numberOfChannels || 1;
        let samples;
        if (channels === 1) {
          samples = buffer.getChannelData(0);
        } else {
          const length = buffer.length;
          samples = new Float32Array(length);
          for (let c = 0; c < channels; c++) {
            const data = buffer.getChannelData(c);
            for (let i = 0; i < length; i++) samples[i] += data[i] / channels;
          }
        }
        const result = DSP.analyseBuffer(samples, buffer.sampleRate, {
          calibrated: !!this.noiseFloor,
          targetHz: app.analysisTargetHz || undefined,
          targetHzList: app.analysisTargetList || undefined
        });
        if (result && this.noiseFloor > 0) {
          result.calibratedNoiseFloor = Math.round(this.noiseFloor * 100000) / 100000;
        }
        return result;
      } catch (e) {
        return null;
      }
    },

    async finishRecording(timeoutMs = 2500) {
      this.stopMic();
      const done = this.recordingDone;
      if (done) {
        await Promise.race([
          done.catch(() => null),
          new Promise((resolve) => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.analyseRecording();
    },

    sampleLive() {
      if (!this.analyser || !this.timeBuf || !this.freqBuf || !this.ctx) return null;
      this.analyser.getFloatTimeDomainData(this.timeBuf);
      this.analyser.getByteFrequencyData(this.freqBuf);

      let sumSq = 0;
      for (let i = 0; i < this.timeBuf.length; i++) sumSq += this.timeBuf[i] * this.timeBuf[i];
      const rms = Math.sqrt(sumSq / this.timeBuf.length);
      if (rms > 0.0015) {
        this.noiseFloor = this.noiseFloor > 0 ? Math.min(this.noiseFloor, rms) : rms;
      }
      if (rms < 0.008) return { rms, voiced: false, f0: 0, f2: 1700, weight: 0.45, clarity: 0, hnr: -20 };

      const sr = this.ctx.sampleRate;
      const livePitch = DSP ? DSP.pitch(this.timeBuf, sr) : null;
      const clarity = livePitch ? livePitch.clarity : 0;
      const f0Raw = livePitch ? livePitch.f0 : 0;
      const hnr = clarity > 0.02
        ? Math.max(-20, Math.min(60, 10 * Math.log10(clarity / Math.max(0.0001, 1 - clarity))))
        : -20;

      if (f0Raw) {
        this.f0Smooth.push(f0Raw);
        if (this.f0Smooth.length > 5) this.f0Smooth.shift();
      } else if (this.f0Smooth.length) {
        this.f0Smooth.shift();
      }
      const f0 = this.f0Smooth.length >= 3 ? DSP.median(this.f0Smooth) : f0Raw;

      const binHz = sr / this.analyser.fftSize;
      const loBin = Math.floor(800 / binHz);
      const hiBin = Math.min(this.freqBuf.length - 1, Math.floor(3000 / binHz));
      let weightedSum = 0;
      let magSum = 0;
      for (let b = loBin; b <= hiBin; b++) {
        const m = this.freqBuf[b];
        weightedSum += m * (b * binHz);
        magSum += m;
      }
      const f2 = magSum > 10 ? weightedSum / magSum : 1750;

      let lowE = 0;
      let hiE = 0;
      const splitBin = Math.floor(650 / binHz);
      for (let b = 2; b < splitBin; b++) lowE += this.freqBuf[b];
      for (let b = splitBin; b < hiBin; b++) hiE += this.freqBuf[b];
      const weight = Math.max(0.2, Math.min(0.85, lowE / (lowE + hiE * 0.45 + 1)));

      // Live F2 is a fast centroid; LPC is a more honest formant estimate but
      // too expensive for every animation frame. Refresh it a few times a
      // second on a downsampled frame and smooth it across updates.
      this.liveFormantTick = (this.liveFormantTick || 0) + 1;
      if (DSP && this.liveFormantTick % 12 === 0) {
        try {
          const formantFrame = DSP.resample(this.timeBuf, sr, 16000);
          const formants = DSP.lpcFormants(formantFrame, 16000);
          if (formants && formants.f2) {
            this.f2SmoothLpc = this.f2SmoothLpc
              ? this.f2SmoothLpc * 0.7 + formants.f2 * 0.3
              : formants.f2;
          }
        } catch (e) {}
      }
      const f2Report = this.f2SmoothLpc || f2;

      const voiced = f0 >= 75 && f0 <= 500 && clarity > 0.5;
      this.liveEnvelope.push(Math.min(1, rms * 5.2));
      if (this.liveEnvelope.length > 600) this.liveEnvelope.shift();
      if (voiced) {
        this.liveFrames.push({
          f0: Math.round(f0 * 10) / 10,
          f2: Math.round(f2Report),
          f2Centroid: Math.round(f2),
          f2Lpc: Math.round(this.f2SmoothLpc || 0) || null,
          weight,
          rms,
          clarity,
          hnr: Math.round(hnr * 10) / 10,
          ts: performance.now()
        });
      }
      return { rms, voiced, f0, f2: f2Report, weight, clarity, hnr };
    },

    extractRealBars(totalBars) {
      if (this.recordedAudioBuf) {
        try {
          const ch = this.recordedAudioBuf.getChannelData(0);
          const step = Math.max(1, Math.floor(ch.length / totalBars));
          const bars = [];
          let peak = 0.01;
          for (let i = 0; i < totalBars; i++) {
            let sum = 0;
            const start = i * step;
            const end = Math.min(ch.length, start + step);
            for (let j = start; j < end; j += 4) sum += Math.abs(ch[j]);
            const v = sum / Math.max(1, (end - start) / 4);
            if (v > peak) peak = v;
            bars.push(v);
          }
          return bars.map(v => 0.14 + (v / peak) * 0.86);
        } catch (e) {}
      }
      if (this.liveEnvelope.length >= 4) {
        const bars = [];
        for (let i = 0; i < totalBars; i++) {
          const idx = Math.floor((i / totalBars) * this.liveEnvelope.length);
          bars.push(0.16 + Math.min(0.84, this.liveEnvelope[idx] * 0.84));
        }
        return bars;
      }
      return null;
    }
  };

  /* =========================================================================
     3. APPLICATION STATE (WITH PERSISTENT MEMORY & DYNAMIC PROGRESS)
  ========================================================================= */
  const savedProfile = ProfileStore.load();
  if (Curriculum) savedProfile.path = Curriculum.sanitizePath(savedProfile.path);
  const app = {
    mode: 'intro', // 'intro' | 'entering' | 'studio'
    introStage: 'bell', // 'bell' | 'forming' | 'formed' | 'leaving'
    formT: 0,
    introActive: false,
    introStep: 0,
    replayIntro: false,
    panic: false,
    panicReturnFocus: null,
    notesSaveTimer: null,
    enterT: 0,
    phase: 'idle', // 'idle' | 'recording' | 'casting' | 'pulling' | 'breakdown'
    phaseTime: 0,
    profile: savedProfile,
    settings: savedProfile.settings,
    trackId: savedProfile.trackId || 'fem',
    drillActive: false,
    reduceMotion: false,
    overlay: null,
    overlayTab: 'settings',
    micDevices: [],
    recordingStartedAt: 0,
    takeIsDemo: false,
    takeDuration: 0,
    micError: null,
    eraseArmed: false,
    appInfo: null,
    drillStep: 0,
    usedRealMic: false,
    liveRms: 0,
    liveF0: 200,
    liveF2: 1950,
    liveWeight: 0.45,
    wordResults: [],
    selectedWordIdx: -1,
    hoveredWordIdx: -1,
    activeConcept: 'resonance_f2',
    takes: savedProfile.takes || [],
    path: savedProfile.path || (Curriculum ? Curriculum.defaultPath() : null),
    pathLessonIndex: -1,
    pathUnit: null,
    deckSlot: 0,
    currentScript: null,
    takeNode: null,
    takeMode: 'quick',
    analysisTargetHz: null,
    analysisTargetList: null,
    lastTakeIndex: -1,
    lastSomatic: null,
    lastRootCalibrated: null,
    lastPathEvent: null,
    pathCollapsed: false,
    pathCollapseT: 0,
    lastAcoustics: null,
    finishingTake: false,
    idleClip: 'idle_breathe',
    lastSpeakState: null,

    // Playback & Writing Spell choreography
    playbackWordIdx: -1,
    playbackTimer: 0,
    playbackDur: 0.5,
    writingTimer: 0,

    // Camera & pointer interaction
    mouseNdc: new THREE.Vector2(0, 0),
    isDragging: false,
    dragX: 0,
    dragY: 0,
    camYaw: 0,
    camPitch: 0,

    // Bell spring physics & desk hop-up
    hopT: 0,
    hopDone: false,
    introHover: false,
    hoverKey: null,
    pokeBounce: 0,
    hatSpring: 0,
    hatVel: 0,
    talkingTimer: 0,
    speechBob: 0,
    reactEmote: 'none',
    reactTimer: 0,
    earTwitchL: 0,
    earTwitchR: 0,
    nextEarTwitch: 2.2,
    bookOpenAmt: 0,
    cassFlipAngle: 0,
    cassFlipVel: 0,
    prevRms: 0
  };

  /* =========================================================================
     4. THREE.JS SCENE SETUP (CATPPUCCIN MOCHA TWILIGHT PARLOR)
  ========================================================================= */
  const viewportFrame = document.getElementById('viewportFrame');
  const canvas = document.getElementById('threeCanvas');

  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    showWebGLFallback(err && err.message ? err.message : 'WebGL context creation failed');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.outputEncoding = THREE.sRGBEncoding;

  // Survive OS sleep/wake or GPU switching cleanly instead of freezing black.
  let webglContextLost = false;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    webglContextLost = true;
  }, false);
  canvas.addEventListener('webglcontextrestored', () => {
    webglContextLost = false;
    onResize();
  }, false);

  /* -------------------------------------------------------------------------
     PSX HUD PASS
     The desk instruments render through their own tiny shader patch: clipped
     vertices snap to a coarse grid, and a 4x4 ordered dither knocks the
     gradients back to a 24-bit console palette. It only touches the HUD
     meshes, never Bell or the room, and it can be switched off in Room.
  ------------------------------------------------------------------------- */
  const psxUniforms = {
    on: { value: 1 },
    res: { value: new THREE.Vector2(560, 340) }
  };

  function psxifyMaterial(material) {
    if (!material || material.isSpriteMaterial || material.isLineBasicMaterial ||
        material.isLineDashedMaterial || material.isShaderMaterial) return material;
    if (material.userData.psx) return material;
    material.userData.psx = true;
    const lit = material.isMeshStandardMaterial || material.isMeshPhongMaterial;

    const previousCompile = material.onBeforeCompile;
    material.onBeforeCompile = (shader, rendererInstance) => {
      if (previousCompile) previousCompile(shader, rendererInstance);
      shader.uniforms.uPsxOn = psxUniforms.on;
      shader.uniforms.uPsxRes = psxUniforms.res;

      shader.vertexShader = 'uniform float uPsxOn;\nuniform vec2 uPsxRes;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        [
          '#include <project_vertex>',
          'if (uPsxOn > 0.5 && gl_Position.w > 0.0001) {',
          '  vec2 psxNdc = gl_Position.xy / gl_Position.w;',
          '  psxNdc = floor(psxNdc * uPsxRes + 0.5) / uPsxRes;',
          '  gl_Position.xy = psxNdc * gl_Position.w;',
          '}'
        ].join('\n')
      );

      shader.fragmentShader = 'uniform float uPsxOn;\n' + shader.fragmentShader;
      const rim = lit ? [
        '    vec3 psxN = normalize(normal);',
        '    vec3 psxV = normalize(vViewPosition);',
        '    float psxRim = pow(1.0 - clamp(dot(psxN, psxV), 0.0, 1.0), 2.3);',
        '    gl_FragColor.rgb += vec3(0.24, 0.16, 0.28) * psxRim * 0.52;'
      ] : [];
      shader.fragmentShader = shader.fragmentShader.replace(/\}\s*$/, [
        '  if (uPsxOn > 0.5) {',
        ...rim,
        '    vec2 psxCell = floor(mod(gl_FragCoord.xy, 4.0));',
        '    float psxBayer = mod(psxCell.x * 8.0 + psxCell.y * 2.0 + floor(psxCell.x * psxCell.y * 0.5), 16.0) / 16.0 - 0.46875;',
        '    gl_FragColor.rgb = clamp(floor(gl_FragColor.rgb * 20.0 + psxBayer + 0.5) / 20.0, 0.0, 1.0);',
        '  }',
        '}'
      ].join('\n'));
    };
    material.customProgramCacheKey = () => (lit ? 'bell-hud-psx-lit' : 'bell-hud-psx-basic');
    material.needsUpdate = true;
    return material;
  }


  /* -------------------------------------------------------------------------
     ROOM SNAP PASS
     Bell's body already uses her own coarse vertex-snap shader. The room now
     speaks the same low-poly language: walls, desk, mic and CRT share the
     snapping vertex stage, while Bell, the new HUD and the screen textures
     keep their own distinct treatments. No dither is added here, so the room
     stays softer than the console instruments.
  ------------------------------------------------------------------------- */
  const roomSnapUniforms = {
    on: { value: 1 },
    res: { value: new THREE.Vector2(184, 116) }
  };

  function roomSnapifyMaterial(material) {
    if (!material || !material.isMeshStandardMaterial || material.userData.roomSnap) return material;
    material.userData.roomSnap = true;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRoomSnap = roomSnapUniforms.on;
      shader.uniforms.uRoomSnapRes = roomSnapUniforms.res;
      shader.vertexShader = 'uniform float uRoomSnap;\nuniform vec2 uRoomSnapRes;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        [
          '#include <project_vertex>',
          'if (uRoomSnap > 0.5 && gl_Position.w > 0.0001) {',
          '  vec4 roomSnapped = gl_Position;',
          '  roomSnapped.xyz /= roomSnapped.w;',
          '  roomSnapped.xy = floor(roomSnapped.xy * uRoomSnapRes + 0.5) / uRoomSnapRes;',
          '  roomSnapped.xyz *= roomSnapped.w;',
          '  gl_Position = roomSnapped;',
          '}'
        ].join('\n')
      );
      shader.fragmentShader = 'uniform float uRoomSnap;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(/\}\s*$/, [
        '  if (uRoomSnap > 0.5) {',
        '    vec3 roomN = normalize(normal);',
        '    vec3 roomV = normalize(vViewPosition);',
        '    float roomEdge = pow(1.0 - clamp(dot(roomN, roomV), 0.0, 1.0), 2.4);',
        '    float roomLum = clamp(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);',
        '    gl_FragColor.rgb += vec3(0.045, 0.028, 0.068) * (1.0 - roomLum) * 0.75;',
        '    gl_FragColor.rgb += vec3(0.86, 0.62, 0.92) * roomEdge * 0.22;',
        '    float roomLip = clamp(roomN.y * 0.5 + 0.5, 0.0, 1.0);',
        '    gl_FragColor.rgb *= 0.98 + roomLip * 0.04;',
        '    vec2 rCell = floor(mod(gl_FragCoord.xy, 4.0));',
        '    float rBayer = mod(rCell.x * 8.0 + rCell.y * 2.0 + floor(rCell.x * rCell.y * 0.5), 16.0) / 16.0 - 0.46875;',
        '    gl_FragColor.rgb = clamp(floor(gl_FragColor.rgb * 30.0 + rBayer * 0.62 + 0.5) / 30.0, 0.0, 1.0);',
        '  }',
        '}'
      ].join('\n'));
    };
    material.customProgramCacheKey = () => 'bell-room-psx-soft-v4';
    material.needsUpdate = true;
    return material;
  }

  function applyRoomSnap(root, excluded) {
    if (!root) return;
    root.traverse((object) => {
      if (!object.isMesh || !object.material) return;
      let ancestor = object;
      while (ancestor) {
        if (ancestor === excluded) return;
        ancestor = ancestor.parent;
      }
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(roomSnapifyMaterial);
    });
  }

  function applyPsxToHud(root) {
    if (!root) return;
    root.traverse((object) => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(psxifyMaterial);
    });
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a122b);
  scene.fog = new THREE.FogExp2(0x1a122b, 0.032);

  const camera = new THREE.PerspectiveCamera(34, 1.5, 0.1, 60);
  scene.add(camera); // Camera added to scene so the HUD layers render cleanly
  const INTRO_CAM_POS   = new THREE.Vector3(0, 2.52, 5.7);
  const INTRO_CAM_LOOK  = new THREE.Vector3(0, 2.38, 1.4);
  const STUDIO_CAM_BASE_Y = 2.14;
  const STUDIO_LOOK_BASE_Y = 1.66;
  const STUDIO_CAM_POS  = new THREE.Vector3(0.0, STUDIO_CAM_BASE_Y, 4.42);
  const STUDIO_CAM_LOOK = new THREE.Vector3(0.0, STUDIO_LOOK_BASE_Y, 0.05);
  function applyStudioCameraGuard(height) {
    // At the 900 x 620 minimum, lift the framing off the physical TAKE timer.
    const guard = height < 700 ? -0.18 : 0;
    STUDIO_CAM_POS.y = STUDIO_CAM_BASE_Y + guard;
    STUDIO_CAM_LOOK.y = STUDIO_LOOK_BASE_Y + guard;
  }
  // Bell stands in front of the desk lip, not inside its top: the rig is
  // brought close to the lens and scaled down just enough to keep the frame
  // the same size. Her head sits in the open middle air above the console.
  const BELL_SCALE = 1.20;
  const BELL_REST_X = 0.02;
  let BELL_REST_Y = 0.58; // measured against the viewport after the rig is built
  const BELL_REST_Z = 1.90;
  const BELL_TOP_INSET = 10; // CSS px between her wireframe crown and the room's top
  camera.position.copy(INTRO_CAM_POS);
  camera.lookAt(INTRO_CAM_LOOK);

  function flatMat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      flatShading: opts.flat !== false,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.78,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.06,
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity || 0,
      transparent: !!opts.transparent,
      opacity: opts.opacity !== undefined ? opts.opacity : 1
    });
  }

  /* ---- CRISP ASCII GLYPH SPRITE FACTORY ---- */
  const asciiTexCache = new Map();
  function createAsciiSprite(glyph, hexColor, scale = 0.14) {
    const cacheKey = `${glyph}_${hexColor}`;
    let tex = asciiTexCache.get(cacheKey);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const g = c.getContext('2d');
      g.clearRect(0, 0, 64, 64);
      g.font = 'bold 42px "SF Mono", ui-monospace, Menlo, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = hexColor;
      g.shadowBlur = 10;
      g.fillStyle = hexColor;
      g.fillText(glyph, 32, 34);
      tex = new THREE.CanvasTexture(c);
      asciiTexCache.set(cacheKey, tex);
    }
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  /* ---- COZY CATPPUCCIN MOCHA LIGHTING ---- */
  scene.add(new THREE.HemisphereLight(0xffd2f0, 0x26183b, 1.08));

  const keyLight = new THREE.DirectionalLight(0xffe6f7, 1.10); // Cool studio key
  keyLight.position.set(-2.3, 3.8, 3.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.0008;
  keyLight.shadow.normalBias = 0.018;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);

  const mauveRim = new THREE.DirectionalLight(0xff58bb, 0.52); // Neon pink rim
  mauveRim.position.set(2.5, 3.2, -2.5);
  scene.add(mauveRim);

  const cyanRim = new THREE.DirectionalLight(0x7bdede, 0.34); // Cold counter-rim
  cyanRim.position.set(-2.6, 1.6, -1.4);
  scene.add(cyanRim);

  // A low desk bounce keeps the underside of the rig and the desk edge from
  // going to pure black. It is intentionally weak: the room is a night room.
  const deskBounce = new THREE.PointLight(0xffb8df, 0.22, 3.2, 2);
  deskBounce.position.set(0.1, 0.92, 0.95);
  scene.add(deskBounce);

  /*
   * A tiny procedural studio environment gives every PBR material a believable
   * specular response (soft pink on one side, mint on the other, warm overhead)
   * without a network request or an HDR file. It is a lighting aid, not an
   * object in the room.
   */
  function buildStudioEnvironment() {
    try {
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x07040c);
      const panels = [
        [-5.5, 3.2, 0.2, 4.8, 3.6, 0x48162b],
        [5.5, 2.4, 0.2, 3.8, 2.8, 0x10302e],
        [0, 7.2, 0.2, 5.4, 1.2, 0x3a302c],
        [0, 2.4, -6.5, 6.0, 4.0, 0x241536]
      ];
      panels.forEach(([x, y, z, w, h, color]) => {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color }));
        panel.position.set(x, y, z);
        panel.lookAt(0, 2.2, 0);
        envScene.add(panel);
      });
      const generator = new THREE.PMREMGenerator(renderer);
      generator.compileCubemapShader();
      const target = generator.fromScene(envScene, 0.06, 0.1, 30);
      scene.environment = target.texture;
      generator.dispose();
    } catch (e) {
      // WebGL1 fallbacks still light the room with the three-point rig.
    }
  }
  buildStudioEnvironment();

  const crtBounce = new THREE.PointLight(0x94e2d5, 1.05, 4.4, 1.7); // Calm Teal CRT bounce
  crtBounce.position.set(1.22, 1.24, 0.56);
  scene.add(crtBounce);
  crtBounce.visible = false;

  const spellGlow = new THREE.PointLight(0xcba6f7, 0, 6.5, 1.5);
  spellGlow.position.set(0.32, 1.48, 0.45);
  scene.add(spellGlow);

  // Soft camera-mounted fill light so 3D HUD props always catch crisp specular bevels
  const hudLight = new THREE.PointLight(0xf5e0dc, 0.38, 3.0, 1.35);
  hudLight.position.set(0.15, 0.55, -1.15);
  camera.add(hudLight);

  // Interactive Raycast Registry
  const interactables = [];
  function makeInteractive(mesh, key) {
    mesh.userData.interactKey = key;
    interactables.push(mesh);
  }

  /* =========================================================================
     5. THRESHOLD: A PILE OF BLOCKS, A LITTLE RECEPTION BELL, AND THE WORD
     The first screen has no copy at all. The heap of blue, white and pink
     cubes sits in the dark. A small brass reception bell turns above it.
     Ringing the bell makes the same cubes become "Bell", then the parlor
     arrives and Bell hops up onto the desk.
  ========================================================================= */
  const FONT_5X5 = {
    B: ['1110','1001','1110','1001','1110'],
    e: ['0000','0110','1111','1000','0111'],
    l: ['010','010','010','010','011']
  };
  const INTRO_PALETTE = [0x4f7fe8, 0xf7f2ec, 0xf19acb, 0x8fb8ff];

  const introGroup = new THREE.Group();
  introGroup.position.set(0, 2.38, 1.85);
  scene.add(introGroup);

  // A low, deliberately handmade heap. Every cube has a home in the word,
  // so the pile is not decoration that vanishes: it becomes the name.
  const pileSlots = [];
  function addPileLayer(cols, rows, y, spacing, offsetX = 0, offsetZ = 0) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pileSlots.push(new THREE.Vector3(
          (c - (cols - 1) / 2) * spacing + offsetX,
          y,
          (r - (rows - 1) / 2) * spacing + offsetZ
        ));
      }
    }
  }
  addPileLayer(5, 4, -0.62, 0.166);
  addPileLayer(3, 3, -0.455, 0.166, 0.014, 0.012);
  addPileLayer(2, 2, -0.29, 0.16, -0.006, 0.025);
  addPileLayer(2, 1, -0.125, 0.16, 0.03, 0.012);

  const introVoxels = [];
  const wordStr = 'Bell';
  const vSize = 0.138;
  const vGap = 0.152;

  let totalWidth = 0;
  for (const ch of wordStr) totalWidth += (FONT_5X5[ch][0].length + 1) * vGap;
  let cursorX = -totalWidth / 2 + vGap * 0.5;

  const voxelGeo = new THREE.BoxGeometry(vSize, vSize, vSize);
  let voxelIndex = 0;
  for (let ci = 0; ci < wordStr.length; ci++) {
    const ch = wordStr[ci];
    const grid = FONT_5X5[ch];
    const cols = grid[0].length;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] === '1') {
          const color = INTRO_PALETTE[(ci * 7 + r * 3 + c * 5) % INTRO_PALETTE.length];
          const m = flatMat(color, {
            emissive: color,
            emissiveIntensity: 0.30,
            roughness: 0.30
          });
          // ACES tone mapping washes these small, saturated cubes toward white.
          // Opt them out so the blue, white and pink pile stays legible.
          m.toneMapped = false;
          const bx = new THREE.Mesh(voxelGeo, m);
          const home = new THREE.Vector3(cursorX + c * vGap, (2 - r) * vGap, 0);
          const slot = pileSlots[voxelIndex % pileSlots.length].clone();
          slot.x += (Math.random() - 0.5) * 0.07;
          slot.y += (Math.random() - 0.5) * 0.028;
          slot.z += (Math.random() - 0.5) * 0.07;
          const pileRot = new THREE.Euler(
            (Math.random() - 0.5) * 0.30,
            (Math.random() - 0.5) * 1.15,
            (Math.random() - 0.5) * 0.30
          );
          bx.position.copy(slot);
          bx.rotation.copy(pileRot);
          bx.castShadow = true;
          bx.userData = {
            home,
            pile: slot,
            pileRot,
            index: voxelIndex,
            phase: ci * 0.65 + c * 0.3 + r * 0.22,
            flyDelay: (ci / wordStr.length) * 0.24 + Math.random() * 0.1,
            arcUp: 0.35 + Math.random() * 0.6
          };
          introGroup.add(bx);
          introVoxels.push(bx);
          voxelIndex++;
        }
      }
    }
    cursorX += (cols + 1) * vGap;
  }

  // A small low-poly hotel/reception bell. Brass dome, dark base, pink clapper
  // button. It rotates slowly, and the charm on its front makes the turn read.
  const introBellGroup = new THREE.Group();
  introBellGroup.position.set(0, -0.03, 0.03);
  introGroup.add(introBellGroup);

  const bellBrass = flatMat(0xf9e2af, {
    metalness: 0.62,
    roughness: 0.22,
    emissive: 0x6b5528,
    emissiveIntensity: 0.18
  });
  const bellDark = flatMat(0x313244, { metalness: 0.35, roughness: 0.42 });
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.315, 0.05, 10), bellDark);
  bellBase.position.y = 0.025;
  bellBase.castShadow = true;
  const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), bellBrass);
  bellDome.position.y = 0.05;
  bellDome.scale.y = 0.86;
  bellDome.castShadow = true;
  const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.014, 5, 14), bellBrass);
  bellRim.rotation.x = Math.PI / 2;
  bellRim.position.y = 0.052;
  const bellStem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.033, 0.075, 6), bellBrass);
  bellStem.position.y = 0.27;
  const bellButton = new THREE.Mesh(new THREE.SphereGeometry(0.052, 7, 5), flatMat(0xf5c2e7, { roughness: 0.32, emissive: 0x8f4c72, emissiveIntensity: 0.22 }));
  bellButton.position.y = 0.315;
  const bellCharm = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), flatMat(0xf5c2e7, { emissive: 0x8f4c72, emissiveIntensity: 0.35, roughness: 0.3 }));
  bellCharm.position.set(0.14, 0.17, 0.19);
  introBellGroup.add(bellBase, bellDome, bellRim, bellStem, bellButton, bellCharm);

  const introBellHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.40, 0.40, 0.56, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  introBellHit.position.y = 0.18;
  introBellGroup.add(introBellHit);

  // A pool of quiet under the heap, so the cubes sit in a place rather than
  // floating in a void. No room geometry is visible on this screen.
  const introPool = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 36),
    new THREE.MeshBasicMaterial({ color: 0x15141f, transparent: true, opacity: 0.72, depthWrite: false })
  );
  introPool.rotation.x = -Math.PI / 2;
  introPool.position.y = -0.735;
  introGroup.add(introPool);

  const introPoolRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.14, 36),
    new THREE.MeshBasicMaterial({ color: 0xcba6f7, transparent: true, opacity: 0.10, depthWrite: false, side: THREE.DoubleSide })
  );
  introPoolRing.rotation.x = -Math.PI / 2;
  introPoolRing.position.y = -0.732;
  introGroup.add(introPoolRing);

  const introGlow = new THREE.PointLight(0xf5c2e7, 1.3, 4.6, 1.7);
  introGlow.position.set(0.1, 0.5, 1.25);
  introGroup.add(introGlow);

  /* =========================================================================
     6. CATPPUCCIN MOCHA TWILIGHT PARLOR
  ========================================================================= */
  const roomGroup = new THREE.Group();
  roomGroup.visible = false; // the threshold shows only the heap and the bell
  scene.add(roomGroup);

  /* Cute minimalist pastel-dusk parlor wallpaper: soft twilight-lavender stripes,
     delicate scalloped diamond trellis, tiny four-point blush sparkles, and dainty moons. */
  function makeWallpaperTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const g = canvas.getContext('2d');

    // Soft twilight-lavender paper base
    g.fillStyle = '#2d2044';
    g.fillRect(0, 0, 512, 512);

    // Gentle alternating satin vertical stripes
    for (let x = 0; x < 512; x += 64) {
      g.fillStyle = (x / 64) % 2 === 0 ? 'rgba(255, 214, 244, 0.055)' : 'rgba(18, 10, 32, 0.075)';
      g.fillRect(x, 0, 32, 512);
    }
    // Fine vertical paper grain ribs
    for (let x = 0; x < 512; x += 8) {
      g.fillStyle = x % 16 === 0 ? 'rgba(255, 224, 248, 0.035)' : 'rgba(12, 6, 22, 0.045)';
      g.fillRect(x, 0, 1, 512);
    }

    // Minimalist pastel diamond trellis
    g.strokeStyle = 'rgba(244, 180, 230, 0.14)';
    g.lineWidth = 1.5;
    for (let y = -512; y <= 1024; y += 128) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + 512); g.stroke();
      g.beginPath(); g.moveTo(512, y); g.lineTo(0, y + 512); g.stroke();
    }

    // Cute minimalist alternating four-point sparkles & tiny crescents/dots
    const drawSparkle = (cx, cy, r, color) => {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -r);
      g.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
      g.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
      g.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
      g.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
      g.closePath();
      g.fill();
      g.restore();
    };

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = 64 + col * 128;
        const cy = 64 + row * 128;
        if ((row + col) % 2 === 0) {
          // Blush-pink four-point star + mint micro-dots
          drawSparkle(cx, cy, 13, 'rgba(255, 192, 236, 0.36)');
          g.fillStyle = 'rgba(156, 236, 226, 0.30)';
          g.beginPath(); g.arc(cx - 22, cy - 14, 2.2, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(cx + 22, cy + 14, 2.2, 0, Math.PI * 2); g.fill();
        } else {
          // Dainty pastel cream crescent + tiny lavender dot
          g.save();
          g.translate(cx, cy);
          g.strokeStyle = 'rgba(252, 228, 200, 0.28)';
          g.lineWidth = 2.0;
          g.beginPath();
          g.arc(0, 0, 8.5, 0.35 * Math.PI, 1.85 * Math.PI);
          g.stroke();
          g.fillStyle = 'rgba(203, 166, 247, 0.32)';
          g.beginPath(); g.arc(7, -6, 2.3, 0, Math.PI * 2); g.fill();
          g.restore();
        }
      }
    }

    // Soft paper flecks
    let seed = 7;
    for (let i = 0; i < 380; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const x = seed % 512;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const y = seed % 512;
      g.fillStyle = i % 3 === 0 ? 'rgba(156, 234, 226, 0.045)' : 'rgba(255, 224, 245, 0.04)';
      g.fillRect(x, y, 2, 2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4.5, 2.6);
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  const wallpaperTex = makeWallpaperTexture();
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallpaperTex,
    bumpMap: wallpaperTex,
    bumpScale: 0.004,
    color: 0xd8c4ea,
    emissive: 0x24173a,
    emissiveMap: wallpaperTex,
    emissiveIntensity: 0.58,
    roughness: 0.90,
    metalness: 0.0
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 7.5), wallMat);
  backWall.position.set(0, 2.5, -1.85);
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  const sideWallGeometry = new THREE.PlaneGeometry(7.5, 7.5);
  const leftWall = new THREE.Mesh(sideWallGeometry, wallMat);
  leftWall.position.set(-7.0, 2.5, 1.7);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.receiveShadow = true;
  roomGroup.add(leftWall);
  const rightWall = new THREE.Mesh(sideWallGeometry, wallMat);
  rightWall.position.set(7.0, 2.5, 1.7);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.receiveShadow = true;
  roomGroup.add(rightWall);

  // Cozy Catppuccin Mocha Desk (Surface0 + Mantle blotter)
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 2.25), flatMat(0x23172f, { roughness: 0.76 }));
  deskTop.position.set(0, 0.72, 0.25);
  deskTop.receiveShadow = true;
  roomGroup.add(deskTop);

  const blotter = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.012, 1.98), flatMat(0x170f22, { roughness: 0.9 }));
  blotter.position.set(0, 0.794, 0.28);
  blotter.receiveShadow = true;
  roomGroup.add(blotter);

  const catRoot = new THREE.Group();
  catRoot.position.set(0.18, -0.10, -0.26);
  roomGroup.add(catRoot);

  // Contact shadow: a soft ellipse under the rig, so she sits on the desk
  // instead of hovering over it. A shadow map alone cannot ground this camera.
  function makeContactShadow() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    const gradient = g.createRadialGradient(128, 64, 8, 128, 64, 120);
    gradient.addColorStop(0, 'rgba(10, 4, 16, 0.72)');
    gradient.addColorStop(0.45, 'rgba(10, 4, 16, 0.42)');
    gradient.addColorStop(1, 'rgba(10, 4, 16, 0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 256, 128);
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.72 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.82), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0.04, 0.798, 0.12);
    roomGroup.add(mesh);
    return mesh;
  }
  const contactShadow = makeContactShadow();

  const skinMat   = flatMat(0xf5e0dc, { roughness: 0.74 }); // Catppuccin Rosewater
  const hairMat   = flatMat(0x2a273f, { roughness: 0.72, emissive: 0x161424, emissiveIntensity: 0.22 });
  const dressMat  = flatMat(0x392b44, { roughness: 0.70 });
  const skirtMat  = flatMat(0x5b3d58, { flat: false, roughness: 0.56, emissive: 0x2a182b, emissiveIntensity: 0.22 });
  const tealTrim  = flatMat(0x94e2d5, { emissive: 0x3b8c80, emissiveIntensity: 0.28, roughness: 0.45 });
  const pinkBow   = flatMat(0xf5c2e7, { emissive: 0x99658b, emissiveIntensity: 0.25, roughness: 0.45 });
  const neckBowMat = flatMat(0xf38ba8, { emissive: 0x7a304b, emissiveIntensity: 0.38, roughness: 0.42 });
  const mauveTrim = flatMat(0xcba6f7, { emissive: 0x7656a3, emissiveIntensity: 0.30, roughness: 0.45 });

  // Cute Chibi Low-Poly Goth Witch Dress Torso
  const dressMesh = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.48, 6), dressMat);
  dressMesh.position.set(0, 0.24, 0);
  dressMesh.rotation.y = Math.PI / 6;
  dressMesh.castShadow = true;
  catRoot.add(dressMesh);
  makeInteractive(dressMesh, 'obj_cat');

  const overskirt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.335, 0.25, 20, 1, true), skirtMat);
  overskirt.position.set(0, 0.175, 0);
  overskirt.castShadow = true;
  catRoot.add(overskirt);
  const skirtHem = new THREE.Mesh(new THREE.CylinderGeometry(0.337, 0.340, 0.018, 20, 1, true), flatMat(0xf5e0dc, { flat: false, roughness: 0.62 }));
  skirtHem.position.set(0, 0.054, 0);
  catRoot.add(skirtHem);
  const waistBand = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.202, 0.030, 20, 1, true), dressMat);
  waistBand.position.set(0, 0.294, 0);
  catRoot.add(waistBand);

  // A dark pinafore panel breaks up the bell-shaped skirt and gives the body
  // a readable front, like the reference's apron-over-rose silhouette.
  const pinaforeMat = flatMat(0x392b44, { flat: false, roughness: 0.68, side: THREE.DoubleSide });
  const pinafore = new THREE.Mesh(new THREE.CylinderGeometry(0.190, 0.330, 0.22, 20, 1, true, -0.62, 1.24), pinaforeMat);
  pinafore.position.set(0, 0.18, 0);
  catRoot.add(pinafore);
  const pinaforeHem = new THREE.Mesh(new THREE.CylinderGeometry(0.330, 0.332, 0.012, 20, 1, true, -0.62, 1.24), flatMat(0xf5e0dc, { flat: false, roughness: 0.62, side: THREE.DoubleSide }));
  pinaforeHem.position.set(0, 0.073, 0);
  catRoot.add(pinaforeHem);
  const pinaforeButtonMat = flatMat(0xf5e0dc, { flat: false, roughness: 0.5 });
  [0.205, 0.145].forEach((by) => {
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), pinaforeButtonMat);
    button.position.set(0, by, 0.315);
    catRoot.add(button);
  });
  [-0.095, 0.095].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.085, 0.022), pinaforeMat);
    strap.position.set(sx, 0.326, 0.205);
    strap.rotation.x = -0.08;
    catRoot.add(strap);
  });

  // Teal Peter-Pan Collar + Pastel Pink Ribbon Bow
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.175, 0.052, 10), tealTrim);
  collar.position.set(0, 0.36, 0.12);
  collar.rotation.y = Math.PI / 10;
  catRoot.add(collar);

  const bowLeft = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.13, 4), neckBowMat);
  bowLeft.position.set(-0.070, 0.27, 0.305); bowLeft.rotation.z = -Math.PI / 2;
  const bowRight = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.13, 4), neckBowMat);
  bowRight.position.set(0.070, 0.27, 0.305); bowRight.rotation.z = Math.PI / 2;
  const bowKnot = new THREE.Mesh(new THREE.OctahedronGeometry(0.040, 0), neckBowMat);
  bowKnot.position.set(0, 0.27, 0.315);
  catRoot.add(bowLeft, bowRight, bowKnot);

  // Cute Little Sitting Boots
  [-0.12, 0.12].forEach(fx => {
    const foot = new THREE.Mesh(new THREE.OctahedronGeometry(0.082, 0), flatMat(0x313244));
    foot.scale.set(0.95, 0.46, 1.25);
    foot.position.set(fx, 0.025, 0.245);
    catRoot.add(foot);
  });

  // Swishy Low-Poly Cat Tail with Glowing Teal Star Tip
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.24, 0.12, -0.06);
  catRoot.add(tailPivot);
  for (let i = 0; i < 4; i++) {
    const tSeg = new THREE.Mesh(new THREE.OctahedronGeometry(0.055 - i * 0.007, 0), hairMat);
    tSeg.position.set(-i * 0.095, 0.05 + Math.sin(i * 0.9) * 0.075, i * 0.02);
    tailPivot.add(tSeg);
  }
  const tailStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), tealTrim);
  tailStar.position.set(-0.36, 0.15, 0.07);
  tailPivot.add(tailStar);

  // Articulated Chibi Sleeves + Little Paws
  const leftPawPivot = new THREE.Group();
  leftPawPivot.position.set(-0.235, 0.35, 0.13);
  catRoot.add(leftPawPivot);
  const leftArmDir = new THREE.Vector3(0.035, -0.075, 0.275);
  const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.068, leftArmDir.length(), 8), skirtMat);
  leftSleeve.position.copy(leftArmDir).multiplyScalar(0.5);
  leftSleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), leftArmDir.clone().normalize());
  const leftPaw = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
  leftPaw.position.copy(leftArmDir);
  leftPaw.scale.set(1, 0.90, 1);
  const leftPuff = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8), skirtMat);
  leftPuff.position.set(0.005, 0.002, 0.020);
  leftPuff.scale.set(1.02, 0.94, 1.0);
  const leftCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.071, 0.030, 10), neckBowMat);
  leftCuff.position.copy(leftArmDir).multiplyScalar(0.85);
  leftCuff.quaternion.copy(leftSleeve.quaternion);
  leftPawPivot.add(leftSleeve, leftPaw, leftPuff, leftCuff);

  const rightPawPivot = new THREE.Group();
  rightPawPivot.position.set(0.235, 0.35, 0.13);
  catRoot.add(rightPawPivot);
  const rightArmDir = new THREE.Vector3(-0.035, -0.075, 0.275);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.068, rightArmDir.length(), 8), skirtMat);
  rightSleeve.position.copy(rightArmDir).multiplyScalar(0.5);
  rightSleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rightArmDir.clone().normalize());
  const rightPaw = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
  rightPaw.position.copy(rightArmDir);
  rightPaw.scale.set(1, 0.90, 1);
  const rightPuff = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8), skirtMat);
  rightPuff.position.set(-0.005, 0.002, 0.020);
  rightPuff.scale.set(1.02, 0.94, 1.0);
  const rightCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.071, 0.030, 10), neckBowMat);
  rightCuff.position.copy(rightArmDir).multiplyScalar(0.85);
  rightCuff.quaternion.copy(rightSleeve.quaternion);
  rightPawPivot.add(rightSleeve, rightPaw, rightPuff, rightCuff);

  // A little vintage microphone on the freed right side of the desk. The old
  // monitor moved into Bell's head, so the desk keeps one quiet piece of
  // recording furniture instead of a second screen.
  const micGroup = new THREE.Group();
  micGroup.position.set(1.02, 0.80, 0.15);
  micGroup.rotation.y = -0.28;
  roomGroup.add(micGroup);
  const micDark = flatMat(0x232136, { roughness: 0.42, metalness: 0.18 });
  const micBrass = flatMat(0xf9e2af, { metalness: 0.66, roughness: 0.24, emissive: 0x8f7539, emissiveIntensity: 0.22 });
  const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.055, 10), micDark);
  micBase.position.y = 0.028;
  micBase.castShadow = true;
  const micBaseRing = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.012, 5, 12), micBrass);
  micBaseRing.rotation.x = Math.PI / 2;
  micBaseRing.position.y = 0.058;
  const micStand = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.42, 6), micDark);
  micStand.position.y = 0.25;
  const micCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.045, 8), micBrass);
  micCollar.position.y = 0.455;
  const micJoint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), micBrass);
  micJoint.position.y = 0.48;
  const micGrilleCanvas = document.createElement('canvas');
  micGrilleCanvas.width = 256;
  micGrilleCanvas.height = 128;
  const micGrilleCtx = micGrilleCanvas.getContext('2d');
  micGrilleCtx.fillStyle = '#1e1a2b';
  micGrilleCtx.fillRect(0, 0, 256, 128);
  micGrilleCtx.strokeStyle = 'rgba(249, 226, 175, 0.62)';
  micGrilleCtx.lineWidth = 1;
  for (let y = 8; y < 128; y += 7) {
    micGrilleCtx.beginPath(); micGrilleCtx.moveTo(0, y); micGrilleCtx.lineTo(256, y); micGrilleCtx.stroke();
  }
  micGrilleCtx.strokeStyle = 'rgba(148, 226, 213, 0.28)';
  for (let x = 4; x < 256; x += 9) {
    micGrilleCtx.beginPath(); micGrilleCtx.moveTo(x, 0); micGrilleCtx.lineTo(x, 128); micGrilleCtx.stroke();
  }
  const micGrilleTex = new THREE.CanvasTexture(micGrilleCanvas);
  const micBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 18, 12),
    new THREE.MeshStandardMaterial({ map: micGrilleTex, roughness: 0.46, metalness: 0.25 })
  );
  micBall.position.y = 0.57;
  micBall.scale.set(1, 1.08, 0.92);
  micBall.castShadow = true;
  const micEquator = new THREE.Mesh(new THREE.TorusGeometry(0.147, 0.010, 5, 18), micBrass);
  micEquator.rotation.x = Math.PI / 2;
  micEquator.position.y = 0.57;
  const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), micBrass);
  micTip.position.y = 0.742;
  const micYokeL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.20, 0.020), micBrass);
  micYokeL.position.set(-0.158, 0.49, 0);
  micYokeL.rotation.z = 0.12;
  const micYokeR = micYokeL.clone();
  micYokeR.position.x = 0.158;
  micYokeR.rotation.z = -0.12;
  const micPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.035, 8), micBrass);
  micPivot.rotation.z = Math.PI / 2;
  micPivot.position.set(0.158, 0.45, 0);
  const micLedMat = flatMat(0x94e2d5, { emissive: 0x94e2d5, emissiveIntensity: 0.7 });
  const micLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), micLedMat);
  micLed.position.set(0.135, 0.075, 0.085);
  micGroup.add(micBase, micBaseRing, micStand, micCollar, micJoint, micBall, micEquator, micTip, micYokeL, micYokeR, micPivot, micLed);
  micGroup.visible = false;

  // ---- BELL'S LOW-POLY ANIME CATGIRL HEAD, HAIR & PIERCED EARS ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0.02);
  catRoot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), skinMat);
  headMesh.scale.set(1.08, 0.94, 0.98);
  headMesh.castShadow = true;
  headGroup.add(headMesh);
  makeInteractive(headMesh, 'obj_cat');

  // Faceted Goth Bob Hair Cap + Side Locks + Bangs
  const hairCap = new THREE.Mesh(new THREE.IcosahedronGeometry(0.345, 1), hairMat);
  hairCap.scale.set(1.10, 0.96, 1.04);
  hairCap.position.set(0, 0.04, -0.055);
  headGroup.add(hairCap);

  [-0.31, 0.31].forEach((sx, idx) => {
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 5), hairMat);
    sideLock.position.set(sx, -0.10, 0.08);
    sideLock.rotation.z = idx === 0 ? 0.16 : -0.16;
    headGroup.add(sideLock);
  });

  [-0.17, -0.06, 0.06, 0.17].forEach((bx, idx) => {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.19, 4), hairMat);
    bang.position.set(bx, 0.17, 0.255);
    bang.rotation.z = Math.PI + (idx - 1.5) * 0.09;
    bang.rotation.x = -0.18;
    headGroup.add(bang);
  });

  // Expressive Low-Poly Cat Ears with Inner Pink Fur & Silver Piercings
  const ears = [];
  [-1, 1].forEach((side) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.25, 0.26, -0.02);
    earPivot.rotation.z = side * -0.28;
    headGroup.add(earPivot);

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.32, 4), hairMat);
    outerEar.position.y = 0.12;
    outerEar.rotation.y = Math.PI / 4;
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.20, 4), pinkBow);
    innerEar.position.set(0, 0.10, 0.055);
    innerEar.rotation.y = Math.PI / 4;
    earPivot.add(outerEar, innerEar);

    if (side === -1) {
      const ringMat = flatMat(0xf9e2af, { metalness: 0.7, roughness: 0.22 });
      const piercing1 = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 5, 10), ringMat);
      piercing1.position.set(-0.085, 0.14, 0.03);
      piercing1.rotation.y = Math.PI / 2;
      const piercing2 = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 5, 10), ringMat);
      piercing2.position.set(-0.072, 0.19, 0.025);
      piercing2.rotation.y = Math.PI / 2;
      earPivot.add(piercing1, piercing2);
    }
    ears.push(earPivot);
  });

  // ---- EXPRESSIVE ANIME CATGIRL FACE (Larger Half-Moon Eyes, Bigger Pupils, Reactive Moods!) ----
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 176;
  const faceCtx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  const faceMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.38),
    new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false })
  );
  faceMesh.position.set(0, -0.025, 0.314);
  headGroup.add(faceMesh);

  // ---- CARTOONISHLY OVERSIZED HALF-MOON GLASSES ----
  // The lenses sit in front of the painted face and carry their own pixel-ASCII
  // expressions. The frames run wider than her head, with temple arms that
  // disappear into the side locks.
  const glassesGroup = new THREE.Group();
  headGroup.add(glassesGroup);

  const lensCanvasL = document.createElement('canvas');
  const lensCanvasR = document.createElement('canvas');
  [lensCanvasL, lensCanvasR].forEach((c) => { c.width = 96; c.height = 96; });
  const lensCtxL = lensCanvasL.getContext('2d');
  const lensCtxR = lensCanvasR.getContext('2d');
  const lensTexL = new THREE.CanvasTexture(lensCanvasL);
  const lensTexR = new THREE.CanvasTexture(lensCanvasR);
  [lensTexL, lensTexR].forEach((tex) => {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  });

  const lensGeo = new THREE.CircleGeometry(0.155, 28);
  const lensMatL = new THREE.MeshBasicMaterial({ map: lensTexL, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const lensMatR = new THREE.MeshBasicMaterial({ map: lensTexR, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const lensL = new THREE.Mesh(lensGeo, lensMatL);
  const lensR = new THREE.Mesh(lensGeo, lensMatR);
  lensL.position.set(-0.240, 0.105, 0.343);
  lensR.position.set(0.240, 0.105, 0.343);
  lensL.scale.set(1.35, 1, 1);
  lensR.scale.set(1.35, 1, 1);
  glassesGroup.add(lensL, lensR);

  const glassesFrameMat = flatMat(0x191724, { metalness: 0.34, roughness: 0.28, emissive: 0x2b2340, emissiveIntensity: 0.32 });
  const glassesGlintMat = flatMat(0xf9e2af, { metalness: 0.62, roughness: 0.24, emissive: 0x8f7539, emissiveIntensity: 0.32 });
  [-0.240, 0.240].forEach((lx) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.016, 6, 26), glassesFrameMat);
    rim.position.set(lx, 0.105, 0.350);
    rim.scale.set(1.35, 1, 1);
    const halfMoon = new THREE.Mesh(new THREE.TorusGeometry(0.174, 0.0085, 5, 22, Math.PI), glassesGlintMat);
    halfMoon.position.set(lx, 0.105, 0.356);
    halfMoon.scale.set(1.35, 1, 1);
    glassesGroup.add(rim, halfMoon);
  });

  const glassesBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.092, 6), glassesGlintMat);
  glassesBridge.rotation.z = Math.PI / 2;
  glassesBridge.position.set(0, 0.120, 0.352);
  glassesGroup.add(glassesBridge);

  [-1, 1].forEach((side) => {
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.335), glassesFrameMat);
    temple.position.set(side * 0.444, 0.120, 0.172);
    temple.rotation.y = side * 0.055;
    temple.rotation.z = side * 0.025;
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.028, 6), glassesGlintMat);
    hinge.position.set(side * 0.444, 0.120, 0.338);
    hinge.rotation.x = Math.PI / 2;
    glassesGroup.add(temple, hinge);
  });

  function glassesExpression(t) {
    const recording = app.phase === 'recording';
    const pulling = app.phase === 'pulling';
    const casting = app.phase === 'casting' || app.writingTimer > 0;
    const doting = app.reactTimer > 0 && app.reactEmote === 'doting';
    const happy = app.phase === 'breakdown' && app.selectedWordIdx === -1;
    const shy = app.reactTimer > 0 && (app.reactEmote === 'shy' || app.reactEmote === 'blush');
    const blinking = !app.reduceMotion && ((t * 0.28) % 1) > 0.972;
    const coachingFlat = app.phase === 'breakdown' && app.selectedWordIdx >= 0 && app.wordResults[app.selectedWordIdx]?.flat;
    const eager = app.hoverKey === 'obj_record' || app.hoverKey === 'obj_book';
    const talking = app.talkingTimer > 0;

    if (recording) return { left: 'O', right: 'O', color: '#f38ba8' };
    if (pulling) return { left: '>', right: '<', color: '#f9e2af' };
    if (casting) return { left: '*', right: '*', color: '#cba6f7' };
    if (doting) return { left: '♥', right: '♥', color: '#f5c2e7' };
    if (shy) return { left: '>', right: '<', color: '#f5c2e7' };
    if (coachingFlat) return { left: '-', right: '_', color: '#f38ba8' };
    if (happy) return { left: '^', right: '^', color: '#f9e2af' };
    if (eager) return { left: '!', right: '!', color: app.hoverKey === 'obj_book' ? '#79d8d2' : '#f38ba8' };
    if (blinking) return { left: '-', right: '-', color: '#94e2d5' };
    if (talking && !app.reduceMotion && Math.sin(t * 9) > 0) return { left: '^', right: 'o', color: '#f5c2e7' };
    return { left: 'O', right: 'O', color: '#94e2d5' };
  }

  function paintLens(ctx, glyph, colorHex) {
    ctx.clearRect(0, 0, 96, 96);
    const glass = ctx.createLinearGradient(0, 4, 0, 92);
    glass.addColorStop(0, '#11111b');
    glass.addColorStop(0.52, '#1a1728');
    glass.addColorStop(1, '#2b2642');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(48, 48, 45, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(48, 48, 45, 0, Math.PI * 2);
    ctx.clip();

    // A pale half-moon sweep in the upper glass, like a reflection.
    ctx.strokeStyle = 'rgba(249, 226, 175, 0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(26, 20, 64, 0.08 * Math.PI, 0.58 * Math.PI);
    ctx.stroke();

    // Chunky phosphor pixels in the corners.
    ctx.fillStyle = 'rgba(148, 226, 213, 0.22)';
    ctx.fillRect(10, 72, 5, 5);
    ctx.fillRect(17, 72, 5, 5);
    ctx.fillStyle = 'rgba(245, 194, 231, 0.22)';
    ctx.fillRect(76, 12, 4, 4);
    ctx.fillRect(82, 12, 4, 4);

    // Faint pixel grid, so the glass reads as a tiny screen.
    ctx.fillStyle = 'rgba(17, 17, 27, 0.20)';
    for (let y = 4; y < 96; y += 5) ctx.fillRect(0, y, 96, 1);

    ctx.fillStyle = colorHex;
    ctx.shadowColor = colorHex;
    ctx.shadowBlur = 12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 58px "SF Mono", ui-monospace, monospace';
    ctx.fillText(glyph, 48, 51);
    ctx.restore();
  }

  function drawGlasses(t) {
    const mood = glassesExpression(t);
    paintLens(lensCtxL, mood.left, mood.color);
    paintLens(lensCtxR, mood.right, mood.color);
    lensTexL.needsUpdate = true;
    lensTexR.needsUpdate = true;
  }

  // Reactive ASCII Emote Burst Pool around Bell's head
  const bellBursts = [];
  function spawnBellBurst(chars, colorHex, count = 4) {
    if (app.reduceMotion) return;
    for (let i = 0; i < count; i++) {
      const ch = chars[i % chars.length];
      const sp = createAsciiSprite(ch, colorHex, 0.15);
      const ang = -Math.PI * 0.18 + (i / Math.max(1, count - 1)) * Math.PI * 1.36;
      sp.position.set(
        catRoot.position.x + Math.cos(ang) * 0.34,
        catRoot.position.y + 0.92 + Math.sin(ang) * 0.18,
        catRoot.position.z + 0.24
      );
      sp.userData = {
        vx: Math.cos(ang) * (0.35 + Math.random() * 0.25),
        vy: 0.48 + Math.random() * 0.35,
        life: 0.9 + Math.random() * 0.3,
        maxLife: 1.0
      };
      sp.userData.maxLife = sp.userData.life;
      scene.add(sp);
      bellBursts.push(sp);
    }
  }

  function drawCatFace(t) {
    const c = faceCtx;
    c.clearRect(0, 0, 256, 176);

    const blinking = !app.reduceMotion && ((t * 0.28) % 1) > 0.955;
    const listening = app.phase === 'recording';
    const casting = app.phase === 'casting' || app.writingTimer > 0;
    const pulling = app.phase === 'pulling';
    const shySquint = app.reactTimer > 0 && app.reactEmote === 'shy';
    const hoveringCat = app.hoverKey === 'obj_cat';
    const eagerRec = app.hoverKey === 'obj_record' || app.hoverKey === 'obj_book';
    const happy = (app.phase === 'breakdown' && app.selectedWordIdx === -1) || (app.reactTimer > 0 && app.reactEmote === 'happy');
    const doting = app.reactTimer > 0 && app.reactEmote === 'doting';
    const blushy = app.reactTimer > 0 && app.reactEmote === 'blush';
    const coachingFlat = app.phase === 'breakdown' && app.selectedWordIdx >= 0 && app.wordResults[app.selectedWordIdx]?.flat;

    // Rosy pastel cheek blush + cute diagonal anime hatch marks
    const strongBlush = happy || shySquint || hoveringCat || doting || blushy;
    c.fillStyle = strongBlush ? 'rgba(243, 139, 168, 0.48)' : 'rgba(243, 139, 168, 0.28)';
    c.beginPath(); c.ellipse(38, 126, strongBlush ? 23 : 20, strongBlush ? 12 : 10, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(218, 126, strongBlush ? 23 : 20, strongBlush ? 12 : 10, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(243, 139, 168, 0.68)';
    c.lineWidth = 2.6;
    [[29, 121], [39, 121], [210, 121], [220, 121]].forEach(([x, y]) => {
      c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + 5, y); c.stroke();
    });

    const lx = pulling ? 11 : Math.max(-9, Math.min(9, app.mouseNdc.x * 11));
    const ly = Math.max(-6, Math.min(6, -app.mouseNdc.y * 7));

    if (shySquint || pulling) {
      c.strokeStyle = '#181825';
      c.lineWidth = 8.5;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath(); c.moveTo(46, 74); c.lineTo(94, 92); c.lineTo(46, 110); c.stroke();
      c.beginPath(); c.moveTo(210, 74); c.lineTo(162, 92); c.lineTo(210, 110); c.stroke();
    } else if (doting) {
      // Half-lidded, entirely fond. The little hearts sit at the outer lash.
      c.strokeStyle = '#181825';
      c.lineWidth = 7;
      c.lineCap = 'round';
      [70, 186].forEach((ex, idx) => {
        const dir = idx === 0 ? -1 : 1;
        c.beginPath();
        c.moveTo(ex - 28, 94);
        c.quadraticCurveTo(ex, 106, ex + 28, 94);
        c.stroke();
        c.fillStyle = '#f38ba8';
        c.font = 'bold 15px monospace';
        c.textAlign = 'center';
        c.fillText('♥', ex + dir * 34, 88);
      });
    } else if (happy) {
      c.strokeStyle = '#181825';
      c.lineWidth = 9;
      c.lineCap = 'round';
      [70, 186].forEach(ex => {
        c.beginPath(); c.arc(ex, 104, 28, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
      });
      c.fillStyle = '#f9e2af';
      c.font = 'bold 18px monospace';
      c.fillText('✦', 22, 68);
      c.fillText('✦', 220, 68);
    } else if (blinking) {
      c.strokeStyle = '#181825';
      c.lineWidth = 8;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(40, 94); c.quadraticCurveTo(70, 108, 102, 92); c.stroke();
      c.beginPath(); c.moveTo(154, 92); c.quadraticCurveTo(186, 108, 216, 94); c.stroke();
    } else {
      // LARGE EXPRESSIVE HALF-MOON ANIME EYES WITH BIGGER PUPILS
      [70, 186].forEach((ex, idx) => {
        const dir = idx === 0 ? -1 : 1;
        const eyeR = (listening || eagerRec || hoveringCat) ? 35 : 32;
        const lidFlatY = (listening || eagerRec) ? 58 : (coachingFlat ? 68 : 65);

        c.save();
        c.beginPath();
        c.moveTo(ex - eyeR, lidFlatY);
        c.quadraticCurveTo(ex, lidFlatY - ((listening || eagerRec) ? 13 : 4), ex + eyeR, lidFlatY);
        c.arc(ex, lidFlatY + 4, eyeR, 0, Math.PI, false);
        c.closePath();
        c.clip();

        c.fillStyle = '#fff9f7';
        c.fillRect(ex - 42, lidFlatY - 18, 84, 78);

        const irisR = (listening || hoveringCat) ? 25.5 : 23.5;
        const ix = ex + lx * 0.74;
        const iy = lidFlatY + 21 + ly * 0.65;
        const grad = c.createLinearGradient(ix, iy - irisR, ix, iy + irisR);
        grad.addColorStop(0, '#232136');
        grad.addColorStop(0.38, casting ? '#53a89b' : '#7e5ba8');
        grad.addColorStop(0.82, casting ? '#94e2d5' : '#cba6f7');
        grad.addColorStop(1, '#f5c2e7');
        c.fillStyle = grad;
        c.beginPath();
        c.ellipse(ix, iy, irisR, irisR * 1.08, 0, 0, Math.PI * 2);
        c.fill();

        const pupilPulse = listening
          ? (1 + Math.min(0.24, app.liveRms * 1.9))
          : (hoveringCat || eagerRec ? 1.14 : (casting ? 1.12 : 1.0));
        c.fillStyle = '#11111b';
        c.beginPath();
        c.ellipse(ix + lx * 0.14, iy + ly * 0.14, 13.5 * pupilPulse, 16 * pupilPulse, 0, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = casting ? '#94e2d5' : '#f5c2e7';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(ix, iy + 2, irisR - 5, 0.2 * Math.PI, 0.8 * Math.PI);
        c.stroke();

        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(ix - 9, iy - 9, 8.6, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#94e2d5';
        c.beginPath(); c.arc(ix + 10, iy + 9, 5.0, 0, Math.PI * 2); c.fill();

        if (casting || hoveringCat) {
          c.fillStyle = hoveringCat ? '#f5c2e7' : '#94e2d5';
          c.font = 'bold 14px monospace';
          c.textAlign = 'center';
          c.fillText('✦', ix, iy + 5);
        }
        c.restore();

        c.strokeStyle = '#181825';
        c.lineWidth = 8.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(ex - eyeR - 2, lidFlatY + 2);
        c.quadraticCurveTo(ex, lidFlatY - ((listening || eagerRec) ? 13 : 4), ex + eyeR + 2, lidFlatY + 2);
        c.stroke();

        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(ex + dir * (eyeR - 1), lidFlatY + 2);
        c.lineTo(ex + dir * (eyeR + 12), lidFlatY - 8);
        c.stroke();

        c.lineWidth = 3;
        c.strokeStyle = 'rgba(24, 24, 37, 0.45)';
        c.beginPath();
        c.arc(ex, lidFlatY + 4, eyeR, 0.12 * Math.PI, 0.88 * Math.PI);
        c.stroke();

        c.strokeStyle = '#2a273f';
        c.lineWidth = 4.5;
        c.beginPath();
        if (coachingFlat) {
          c.moveTo(ex - dir * 16, lidFlatY - 12); c.lineTo(ex + dir * 14, lidFlatY - 18);
        } else if (casting) {
          c.moveTo(ex - dir * 16, lidFlatY - 18); c.lineTo(ex + dir * 14, lidFlatY - 11);
        } else {
          c.moveTo(ex - 14, lidFlatY - 14); c.quadraticCurveTo(ex, lidFlatY - 19, ex + 14, lidFlatY - 14);
        }
        c.stroke();
      });
    }

    // Tiny button nose
    c.fillStyle = '#eba0ac';
    c.beginPath(); c.arc(128, 121, 3.2, 0, Math.PI * 2); c.fill();

    // Reactive anime cat mouth
    c.strokeStyle = '#181825';
    c.lineWidth = 4.4;
    c.lineCap = 'round';
    if (doting) {
      c.beginPath();
      c.arc(128, 132, 10, 0.12 * Math.PI, 0.88 * Math.PI);
      c.stroke();
    } else if (happy || hoveringCat || (app.talkingTimer > 0 && Math.sin(t * 30) > -0.15)) {
      c.fillStyle = '#f38ba8';
      c.beginPath();
      c.moveTo(114, 130);
      c.quadraticCurveTo(128, 134, 142, 130);
      c.quadraticCurveTo(140, 150, 128, 150);
      c.quadraticCurveTo(116, 150, 114, 130);
      c.fill();
      c.stroke();
    } else if (listening || eagerRec || blushy) {
      c.fillStyle = '#f38ba8';
      c.beginPath();
      c.ellipse(128, 137, 6.5, 8.5, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else {
      c.beginPath();
      c.arc(119, 131, 9, 0.12 * Math.PI, 0.92 * Math.PI);
      c.stroke();
      c.beginPath();
      c.arc(137, 131, 9, 0.08 * Math.PI, 0.88 * Math.PI);
      c.stroke();
    }
    faceTex.needsUpdate = true;
  }

  // ---- BELL'S CROOKED LOW-POLY WITCH HAT WITH SPRING TIP ----
  const hatGroup = new THREE.Group();
  hatGroup.position.set(-0.02, 0.28, -0.02);
  hatGroup.rotation.set(-0.10, 0, 0.14);
  headGroup.add(hatGroup);

  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.49, 0.52, 0.048, 9),
    flatMat(0x232136, { roughness: 0.72 })
  );
  hatBrim.castShadow = true;
  const hatBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255, 0.285, 0.088, 8),
    flatMat(0xcba6f7, { emissive: 0x6f4f9c, emissiveIntensity: 0.34, roughness: 0.42 })
  );
  hatBand.position.y = 0.055;
  const hatBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.068, 0.032),
    flatMat(0xf9e2af, { emissive: 0x9e7d3a, emissiveIntensity: 0.35, metalness: 0.55, roughness: 0.3 })
  );
  hatBuckle.position.set(0, 0.06, 0.265);
  const hatCrown = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.36, 8),
    flatMat(0x232136, { roughness: 0.74 })
  );
  hatCrown.position.y = 0.23;
  hatGroup.add(hatBrim, hatBand, hatBuckle, hatCrown);
  makeInteractive(hatBrim, 'obj_cat');
  makeInteractive(hatCrown, 'obj_cat');

  const hatTipPivot = new THREE.Group();
  hatTipPivot.position.set(0, 0.36, 0);
  hatGroup.add(hatTipPivot);

  const hatTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.145, 0.34, 7),
    flatMat(0x2a273f, { roughness: 0.72 })
  );
  hatTip.position.set(0.09, 0.12, -0.04);
  hatTip.rotation.z = -0.58;
  hatTip.rotation.x = -0.18;
  const hatStarCharm = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.042, 0),
    flatMat(0xf9e2af, { emissive: 0xd4a94e, emissiveIntensity: 0.75, roughness: 0.25 })
  );
  hatStarCharm.position.set(0.22, 0.21, -0.08);
  hatTipPivot.add(hatTip, hatStarCharm);

  /* =========================================================================
     BELL'S CRT HEAD  -  the old painted face and half-moon glasses are retired.
     A warm little monitor becomes the skull; blackberry hair frames the glass,
     cat ears sit on the casing, and the screen itself is the voice instrument.
  ========================================================================= */
  headGroup.children.forEach((child) => { child.visible = false; });
  [headMesh, hatBrim, hatCrown].forEach((object) => {
    const idx = interactables.indexOf(object);
    if (idx >= 0) interactables.splice(idx, 1);
  });

  const headShellMat = flatMat(0xe8d8c5, { flat: false, roughness: 0.36, metalness: 0.02 });
  const headShellShade = flatMat(0xb9a7a6, { flat: false, roughness: 0.58 });
  const headFaceplateMat = flatMat(0xf2e4d3, { flat: false, roughness: 0.32, metalness: 0.02 });
  const headBezelMat = flatMat(0x241c30, { roughness: 0.48 });
  const headBrassMat = flatMat(0xf9e2af, { metalness: 0.62, roughness: 0.25, emissive: 0x8f7539, emissiveIntensity: 0.24 });
  const hairHiMat = flatMat(0x453a5b, { roughness: 0.66, emissive: 0x241d35, emissiveIntensity: 0.30 });
  const hairDeepMat = flatMat(0x201d2e, { roughness: 0.78 });
  [hairMat, hairHiMat, hairDeepMat].forEach((mat) => {
    mat.flatShading = false;
    mat.needsUpdate = true;
  });

  function roundedRectShape(width, height, radius) {
    const x = -width / 2;
    const y = -height / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);
    return shape;
  }

  const headShellGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.93, 0.75, 0.16), {
    depth: 0.30,
    bevelEnabled: true,
    bevelThickness: 0.040,
    bevelSize: 0.028,
    bevelSegments: 5,
    curveSegments: 16
  });
  headShellGeo.center();
  const headShell = new THREE.Mesh(headShellGeo, headShellMat);
  headShell.position.set(0, 0.03, 0.02);
  headShell.castShadow = true;
  headGroup.add(headShell);
  makeInteractive(headShell, 'obj_cat');

  const headFaceplateGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.86, 0.68, 0.14), {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16
  });
  headFaceplateGeo.center();
  const headFaceplate = new THREE.Mesh(headFaceplateGeo, headFaceplateMat);
  headFaceplate.position.set(0, 0.03, 0.185);
  headGroup.add(headFaceplate);

  const headBack = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.48, 0.10), headShellShade);
  headBack.position.set(0, 0.02, -0.185);
  headGroup.add(headBack);

  const headNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.16, 6), hairMat);
  headNeck.position.set(0, -0.34, -0.04);
  headGroup.add(headNeck);

  const headBezelGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.73, 0.59, 0.095), {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 16
  });
  headBezelGeo.center();
  const headBezel = new THREE.Mesh(headBezelGeo, headBezelMat);
  headBezel.position.set(0, 0.03, 0.202);
  headGroup.add(headBezel);
  makeInteractive(headBezel, 'obj_cat');

  // The live face / spectrograph canvas. The screen is transparent in the
  // rounded corners, so the dark bezel frames it like a real CRT.
  const headScreenCanvas = document.createElement('canvas');
  headScreenCanvas.width = 512;
  headScreenCanvas.height = 384;
  const headScreenCtx = headScreenCanvas.getContext('2d');
  const headScreenTex = new THREE.CanvasTexture(headScreenCanvas);
  headScreenTex.magFilter = THREE.NearestFilter;
  headScreenTex.minFilter = THREE.NearestFilter;
  headScreenTex.generateMipmaps = false;
  const headScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.64, 0.48),
    new THREE.MeshBasicMaterial({ map: headScreenTex, transparent: true, depthWrite: false })
  );
  headScreen.position.set(0, 0.03, 0.224);
  headGroup.add(headScreen);
  makeInteractive(headScreen, 'obj_crt');

  // Tiny brass fittings on the chin; deliberately small so the face owns the head.
  [-0.332, 0.332].forEach((sx) => {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.010, 6), headBrassMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(sx, -0.286, 0.220);
    headGroup.add(screw);
  });
  const headLedMat = flatMat(0x94e2d5, { emissive: 0x94e2d5, emissiveIntensity: 0.9 });
  const headLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), headLedMat);
  headLed.position.set(-0.292, -0.282, 0.224);
  const headKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 8), headBrassMat);
  headKnob.rotation.x = Math.PI / 2;
  headKnob.position.set(0.292, -0.282, 0.221);
  headGroup.add(headLed, headKnob);

  const headBrandCanvas = document.createElement('canvas');
  headBrandCanvas.width = 192;
  headBrandCanvas.height = 32;
  const headBrandCtx = headBrandCanvas.getContext('2d');
  headBrandCtx.fillStyle = '#2a2233';
  headBrandCtx.textAlign = 'center';
  headBrandCtx.textBaseline = 'middle';
  headBrandCtx.font = 'bold 17px "SF Mono", ui-monospace, monospace';
  headBrandCtx.fillText('BELL', 78, 16);
  headBrandCtx.font = 'bold 9px "SF Mono", ui-monospace, monospace';
  headBrandCtx.fillText('VOICE / CRT-01', 148, 17);
  const headBrandTex = new THREE.CanvasTexture(headBrandCanvas);
  headBrandTex.magFilter = THREE.LinearFilter;
  const headBrand = new THREE.Mesh(
    new THREE.PlaneGeometry(0.145, 0.024),
    new THREE.MeshBasicMaterial({ map: headBrandTex, transparent: true })
  );
  headBrand.position.set(0, -0.285, 0.222);
  headGroup.add(headBrand);

  // Cat ears grow straight out of the casing and hairline, with Bell's hoops.
  const crtEars = [];
  const earOuterMat = flatMat(0x211c2b, { flat: false, roughness: 0.48, metalness: 0.04 });
  [-1, 1].forEach((side) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.35, 0.39, -0.01);
    earPivot.rotation.z = side * -0.28;
    headGroup.add(earPivot);

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 12), earOuterMat);
    outerEar.position.set(0, 0.15, 0.002);
    outerEar.rotation.y = Math.PI / 4;
    outerEar.castShadow = true;
    const innerEarShape = new THREE.Shape();
    innerEarShape.moveTo(0, 0.075);
    innerEarShape.lineTo(-0.030, -0.004);
    innerEarShape.lineTo(0.030, -0.004);
    innerEarShape.closePath();
    const innerEar = new THREE.Mesh(
      new THREE.ShapeGeometry(innerEarShape),
      flatMat(0xd86f95, { emissive: 0x7a2f47, emissiveIntensity: 0.42, roughness: 0.5, side: THREE.DoubleSide })
    );
    innerEar.position.set(0, 0.165, 0.158);
    const earTuft = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.13, 4), hairMat);
    earTuft.position.set(-side * 0.055, 0.03, 0.015);
    earTuft.rotation.z = side * 0.25;
    earTuft.rotation.y = Math.PI / 4;
    earPivot.add(outerEar, innerEar, earTuft);

    if (side === -1) {
      [0.10, 0.17].forEach((hy, idx) => {
        const hoop = new THREE.Mesh(
          new THREE.TorusGeometry(idx === 0 ? 0.028 : 0.022, 0.006, 4, 9),
          headBrassMat
        );
        hoop.position.set(-0.09, hy, 0.062);
        hoop.rotation.y = Math.PI / 2;
        earPivot.add(hoop);
      });
    }
    crtEars.push({ pivot: earPivot, side, base: side * -0.28 });
  });

  // Layered blackberry hair: a soft back curtain, long side locks, and a few
  // heavy bangs that only kiss the top edge of the screen.
  const backHair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 2), hairMat);
  backHair.scale.set(1.06, 1.15, 0.76);
  backHair.position.set(0, -0.02, -0.24);
  backHair.castShadow = true;
  headGroup.add(backHair);

  const hairLocks = [];
  function addHairLock(x, y, z, length, radius, tilt, material, phase) {
    const lock = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 8), material);
    lock.position.set(x, y, z);
    lock.rotation.z = Math.PI + tilt;
    lock.rotation.x = 0.04 * Math.sign(x || 1);
    lock.castShadow = true;
    headGroup.add(lock);
    hairLocks.push({ mesh: lock, base: Math.PI + tilt, phase });
    return lock;
  }

  // Back lengths, visible around her shoulders and between the side locks.
  [
    [-0.40, -0.08, -0.27, 0.54, 0.095, 0.10],
    [-0.25, -0.03, -0.28, 0.62, 0.105, 0.05],
    [-0.08, -0.09, -0.28, 0.58, 0.110, 0.015],
    [0.08, -0.09, -0.28, 0.58, 0.110, -0.015],
    [0.25, -0.03, -0.28, 0.62, 0.105, -0.05],
    [0.40, -0.08, -0.27, 0.54, 0.095, -0.10]
  ].forEach(([x, y, z, len, rad, tilt], idx) => {
    addHairLock(x, y, z, len, rad, tilt, idx % 2 ? hairMat : hairDeepMat, idx * 0.6);
  });

  // Front side layers frame the glass without covering the screen.
  addHairLock(-0.475, -0.02, 0.105, 0.47, 0.105, 0.07, hairMat, 0.4);
  addHairLock(0.475, -0.02, 0.105, 0.47, 0.105, -0.07, hairMat, 1.0);
  addHairLock(-0.435, -0.14, 0.035, 0.54, 0.105, 0.035, hairDeepMat, 1.6);
  addHairLock(0.435, -0.14, 0.035, 0.54, 0.105, -0.035, hairDeepMat, 2.2);
  addHairLock(-0.405, 0.03, 0.175, 0.35, 0.055, 0.16, hairHiMat, 2.8);
  addHairLock(0.405, 0.03, 0.175, 0.35, 0.055, -0.16, hairHiMat, 3.0);
  addHairLock(-0.495, -0.01, 0.055, 0.44, 0.028, 0.03, hairHiMat, 3.3);
  addHairLock(0.495, -0.01, 0.055, 0.44, 0.028, -0.03, hairHiMat, 3.6);

  // A single sculpted fringe plate replaces the old row of spikes. It has a
  // wavy bottom edge above the screen, with two longer face-framing pieces at
  // the corners so the hair reads as layered rather than as a crown.
  const fringeShape = new THREE.Shape();
  fringeShape.moveTo(-0.45, 0.41);
  fringeShape.lineTo(0.45, 0.41);
  fringeShape.lineTo(0.44, 0.325);
  fringeShape.quadraticCurveTo(0.39, 0.265, 0.33, 0.315);
  fringeShape.quadraticCurveTo(0.28, 0.35, 0.21, 0.305);
  fringeShape.quadraticCurveTo(0.15, 0.265, 0.085, 0.315);
  fringeShape.quadraticCurveTo(0.03, 0.35, -0.04, 0.30);
  fringeShape.quadraticCurveTo(-0.11, 0.255, -0.19, 0.31);
  fringeShape.quadraticCurveTo(-0.27, 0.35, -0.34, 0.29);
  fringeShape.quadraticCurveTo(-0.39, 0.255, -0.44, 0.31);
  fringeShape.closePath();
  const fringeGeo = new THREE.ExtrudeGeometry(fringeShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 4
  });
  const fringe = new THREE.Mesh(fringeGeo, hairDeepMat);
  fringe.position.set(0, 0, 0.182);
  fringe.castShadow = true;
  headGroup.add(fringe);
  fringe.visible = true;
  const fringePart = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.085, 0.006), hairDeepMat);
  fringePart.position.set(0.015, 0.355, 0.253);
  headGroup.add(fringePart);
  fringePart.visible = false;
  function makeSoftBang(width, length, x, y, z, tilt, material) {
    const shape = new THREE.Shape();
    const half = width / 2;
    shape.moveTo(-half, 0);
    shape.quadraticCurveTo(-half * 0.96, -length * 0.58, -half * 0.38, -length);
    shape.quadraticCurveTo(0, -length * 1.12, half * 0.38, -length);
    shape.quadraticCurveTo(half * 0.96, -length * 0.58, half, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.010,
      bevelSize: 0.010,
      bevelSegments: 3,
      curveSegments: 8
    });
    const bang = new THREE.Mesh(geo, material);
    bang.position.set(x, y, z);
    bang.rotation.z = tilt;
    bang.castShadow = true;
    headGroup.add(bang);
    return bang;
  }
  makeSoftBang(0.235, 0.17, -0.300, 0.400, 0.190, 0.12, hairDeepMat);
  makeSoftBang(0.195, 0.125, -0.095, 0.402, 0.198, 0.035, hairMat);
  makeSoftBang(0.200, 0.150, 0.115, 0.401, 0.198, -0.045, hairDeepMat);
  makeSoftBang(0.235, 0.180, 0.315, 0.399, 0.190, -0.12, hairMat);
  makeSoftBang(0.145, 0.225, -0.405, 0.390, 0.200, 0.26, hairHiMat);
  addHairLock(-0.255, 0.30, 0.252, 0.12, 0.034, 0.10, hairHiMat, 3.2);
  addHairLock(-0.02, 0.315, 0.252, 0.11, 0.030, -0.02, hairMat, 3.4);
  addHairLock(0.21, 0.30, 0.252, 0.13, 0.036, 0.06, hairDeepMat, 3.6);
  addHairLock(-0.445, 0.235, 0.205, 0.17, 0.044, 0.34, hairDeepMat, 3.1);
  addHairLock(0.445, 0.245, 0.205, 0.15, 0.042, -0.34, hairDeepMat, 3.5);
  addHairLock(-0.18, 0.315, 0.248, 0.085, 0.038, 0.12, hairHiMat, 3.8);
  addHairLock(0.17, 0.31, 0.248, 0.075, 0.034, -0.10, hairHiMat, 4.1);

  // One bright strand and a tiny witch-hat hair charm keep the old Bell in here.
  const starClip = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), tealTrim);
  starClip.position.set(-0.255, 0.325, 0.255);
  starClip.rotation.z = 0.25;
  headGroup.add(starClip);
  starClip.visible = false;

  const miniHat = new THREE.Group();
  miniHat.position.set(0.30, 0.315, 0.255);
  miniHat.rotation.set(0.08, -0.2, -0.30);
  miniHat.scale.setScalar(0.50);
  const miniBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.018, 8), hairDeepMat);
  const miniCrown = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.14, 7), hairDeepMat);
  miniCrown.position.y = 0.075;
  const miniBand = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.086, 0.030, 7), pinkBow);
  miniBand.position.y = 0.028;
  const miniStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), headBrassMat);
  miniStar.position.set(0.055, 0.155, 0.01);
  miniHat.add(miniBrim, miniCrown, miniBand, miniStar);
  headGroup.add(miniHat);
  miniHat.visible = false;

  // Screen light replaces the old desk monitor's room bounce.
  const headGlow = new THREE.PointLight(0x94e2d5, 0.7, 2.7, 2.0);
  headGlow.position.set(0, 0.03, 0.38);
  headGroup.add(headGlow);

  const HEAD_PIXELS = {
    normal: [
      '  ####  ',
      ' ###### ',
      '##++####',
      '###oo###',
      '###oo###',
      ' ###### ',
      '  ####  '
    ],
    wide: [
      '  ####  ',
      ' ###### ',
      '########',
      '##oooo##',
      '##oooo##',
      '########',
      ' ###### ',
      '  ####  '
    ],
    happy: [
      '  ####  ',
      ' ##  ## ',
      '##    ##'
    ],
    flat: ['########'],
    shyL: [
      '##   ',
      ' ### ',
      '  ###',
      ' ### ',
      '##   '
    ],
    shyR: [
      '   ##',
      ' ### ',
      '###  ',
      ' ### ',
      '   ##'
    ],
    heart: [
      ' ## ##  ',
      '########',
      '########',
      ' ###### ',
      '  ####  ',
      '   ##   '
    ],
    question: [
      ' ### ',
      '## ##',
      '   ##',
      ' ### ',
      '  #  ',
      '     ',
      '  #  '
    ],
    exclaim: [
      '  ##  ',
      '  ##  ',
      '  ##  ',
      '  ##  ',
      '      ',
      '  ##  '
    ],
    star: [
      '   #   ',
      '  ###  ',
      '#######',
      ' ##### ',
      '  ###  ',
      ' ## ## '
    ],
    mouthW: [
      '#     #',
      ' #   # ',
      '  ###  '
    ],
    mouthO: [
      ' ## ',
      '####',
      '####',
      ' ## '
    ],
    mouthSmile: [
      '#    #',
      '######'
    ]
  };

  function roundRectPath(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function drawPixelPattern(g, pattern, cx, cy, block, color, pupilShiftX = 0, pupilShiftY = 0) {
    const rows = pattern.length;
    const cols = Math.max(...pattern.map((row) => row.length));
    const ox = cx - (cols * block) / 2;
    const oy = cy - (rows * block) / 2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < pattern[row].length; col++) {
        const px = pattern[row][col];
        if (px === ' ') continue;
        const isPupil = px === 'o';
        g.fillStyle = isPupil ? '#181021' : (px === '+' ? '#fff8f2' : color);
        g.fillRect(
          ox + col * block + (isPupil ? pupilShiftX * block : 0),
          oy + row * block + (isPupil ? pupilShiftY * block : 0),
          block,
          block
        );
      }
    }
  }

  function headScreenMood(t) {
    const recording = app.phase === 'recording';
    const pulling = app.phase === 'pulling';
    const casting = app.phase === 'casting' || app.writingTimer > 0;
    const doting = app.reactTimer > 0 && app.reactEmote === 'doting';
    const shy = app.reactTimer > 0 && (app.reactEmote === 'shy' || app.reactEmote === 'blush');
    const happy = (app.phase === 'breakdown' && app.selectedWordIdx === -1) || (app.reactTimer > 0 && app.reactEmote === 'happy');
    const coachingFlat = app.phase === 'breakdown' && app.selectedWordIdx >= 0 && app.wordResults[app.selectedWordIdx]?.flat;
    const eager = app.hoverKey === 'obj_record' || app.hoverKey === 'obj_book';
    const blinking = !app.reduceMotion && ((t * 0.28) % 1) > 0.955;

    if (recording) return { left: 'wide', right: 'wide', color: '#f38ba8' };
    if (pulling) return { left: 'shyL', right: 'shyR', color: '#f9e2af' };
    if (casting) return { left: 'star', right: 'star', color: '#cba6f7' };
    if (doting) return { left: 'heart', right: 'heart', color: '#f5c2e7' };
    if (shy) return { left: 'shyL', right: 'shyR', color: '#f5c2e7' };
    if (coachingFlat) return { left: 'flat', right: 'flat', color: '#f38ba8' };
    if (happy) return { left: 'happy', right: 'happy', color: '#f9e2af' };
    if (eager) return { left: 'exclaim', right: 'exclaim', color: app.hoverKey === 'obj_book' ? '#79d8d2' : '#f38ba8' };
    if (blinking) return { left: 'blink', right: 'blink', color: '#94e2d5' };
    return { left: 'normal', right: 'normal', color: '#f5e0dc' };
  }

  function drawHeadScreen(t) {
    const g = headScreenCtx;
    const W = 512;
    const H = 384;
    const tr = TRACKS[app.trackId];
    const recording = app.phase === 'recording';
    const pulling = app.phase === 'pulling';
    const casting = app.phase === 'casting';
    const breakdown = app.phase === 'breakdown';
    const playing = app.playbackTimer > 0;
    const talking = app.talkingTimer > 0;
    const voiceMode = recording || pulling || casting || breakdown || talking || app.introActive;
    const accent = recording ? '#f38ba8' : (casting ? '#cba6f7' : (breakdown ? '#f9e2af' : '#94e2d5'));
    const mood = headScreenMood(t);
    const liveF0 = Math.round(app.liveF0) || 0;
    const liveF2 = Math.round(app.liveF2) || 0;
    const waveT = app.reduceMotion && !recording ? 0 : t;

    g.clearRect(0, 0, W, H);
    g.save();
    roundRectPath(g, 5, 5, W - 10, H - 10, 30);
    g.clip();

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#120d20');
    bg.addColorStop(0.5, '#1e1130');
    bg.addColorStop(1, '#30153f');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // A soft violet phosphor bloom under the face.
    const bloom = g.createRadialGradient(256, 170, 10, 256, 190, 290);
    bloom.addColorStop(0, recording ? 'rgba(243, 139, 168, 0.16)' : 'rgba(203, 166, 247, 0.13)');
    bloom.addColorStop(0.6, 'rgba(148, 226, 213, 0.035)');
    bloom.addColorStop(1, 'rgba(12, 8, 20, 0)');
    g.fillStyle = bloom;
    g.fillRect(0, 0, W, H);

    // Faint instrument grid, strong enough to read as a little monitor.
    g.strokeStyle = `rgba(203, 166, 247, ${voiceMode ? 0.16 : 0.08})`;
    g.lineWidth = 1;
    for (let x = 24; x < W - 16; x += 32) {
      g.beginPath(); g.moveTo(x, 52); g.lineTo(x, 344); g.stroke();
    }
    for (let y = 64; y < 344; y += 32) {
      g.beginPath(); g.moveTo(16, y); g.lineTo(W - 16, y); g.stroke();
    }

    // Header: the instrument is also her nameplate.
    g.fillStyle = 'rgba(15, 10, 24, 0.74)';
    g.fillRect(0, 0, W, 50);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#f5e0dc';
    g.font = 'bold 22px "SF Mono", ui-monospace, monospace';
    g.fillText('BELL', 24, 27);
    g.fillStyle = tr.hex;
    g.font = 'bold 13px "SF Mono", ui-monospace, monospace';
    g.fillText(`CRT-01  /  ${tr.short}`, 98, 28);
    g.textAlign = 'right';
    g.fillStyle = accent;
    g.font = 'bold 16px "SF Mono", ui-monospace, monospace';
    const status = recording ? '● LISTENING' : (pulling ? 'PULLING' : (casting ? 'ANALYSIS' : (breakdown ? 'CAPTURED' : (playing ? 'PLAYBACK' : (talking ? 'SPEAKING' : 'READY')))));
    g.fillText(status, W - 24, 28);
    g.strokeStyle = 'rgba(203, 166, 247, 0.25)';
    g.beginPath(); g.moveTo(0, 50); g.lineTo(W, 50); g.stroke();

    // Spectrogram: a waveform across the lower face and a rolling spectrum
    // along the chin. At rest it is quiet; when she explains voice, it wakes up.
    const waveY = 263;
    const amp = recording
      ? 7 + Math.min(30, app.liveRms * 155)
      : (voiceMode ? 11 + (talking ? 4 : 0) : 4);
    const freq = recording ? Math.max(1.3, app.liveF0 / 58) : (breakdown ? 2.2 : 2.8);
    const trace = () => {
      g.beginPath();
      for (let x = 28; x <= 484; x += 4) {
        const u = (x - 28) / 456;
        const env = Math.sin(u * Math.PI);
        const y = waveY
          + Math.sin(u * Math.PI * freq * 2 + waveT * 6.8) * amp * env
          + Math.cos(u * Math.PI * 8 - waveT * 3.4) * amp * 0.16 * env;
        if (x === 28) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    };
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = accent;
    g.globalAlpha = voiceMode ? 0.16 : 0.08; g.lineWidth = 11; trace(); g.stroke();
    g.globalAlpha = voiceMode ? 0.40 : 0.14; g.lineWidth = 5; trace(); g.stroke();
    g.globalAlpha = voiceMode ? 0.95 : 0.30; g.lineWidth = 2.2; trace(); g.stroke();
    g.restore();

    const f2n = Math.max(0, Math.min(1, (liveF2 - 700) / 1800));
    const bars = 30;
    const step = 456 / bars;
    for (let i = 0; i < bars; i++) {
      const u = i / (bars - 1);
      const resonance = Math.exp(-Math.pow((u - f2n) * 4.8, 2)) * 0.40;
      const motion = Math.abs(Math.sin(i * 0.58 + t * (recording ? 4.1 : 0.7)));
      const h = (voiceMode ? 6 + motion * 20 + resonance * 30 : 3 + motion * 4) * (voiceMode ? 1 : 0.55);
      g.fillStyle = i > bars * 0.86 ? '#f38ba8' : (i > bars * 0.70 ? '#f9e2af' : '#94e2d5');
      g.globalAlpha = voiceMode ? 0.72 : 0.20;
      g.fillRect(28 + i * step, 334 - h, Math.max(2, step - 4), h);
    }
    g.globalAlpha = 1;
    g.strokeStyle = `rgba(148, 226, 213, ${voiceMode ? 0.24 : 0.10})`;
    g.beginPath(); g.moveTo(28, 335); g.lineTo(484, 335); g.stroke();

    // Pixel eyes. The pattern is drawn in chunky phosphor blocks rather than
    // with a font, so it stays crisp at this scale and feels native to the CRT.
    g.save();
    g.shadowColor = mood.color;
    g.shadowBlur = 18;
    const glanceX = Math.round(Math.max(-1, Math.min(1, app.mouseNdc.x * 1.8)));
    const glanceY = Math.round(Math.max(-1, Math.min(1, -app.mouseNdc.y * 1.8)));
    drawPixelPattern(g, HEAD_PIXELS[mood.left] || HEAD_PIXELS.normal, 156, 145, 9, mood.color, glanceX, glanceY);
    drawPixelPattern(g, HEAD_PIXELS[mood.right] || HEAD_PIXELS.normal, 356, 145, 9, mood.color, glanceX, glanceY);
    g.restore();

    // Cheek pixels and a tiny nose bridge keep the monitor from reading as a
    // generic equalizer display.
    g.fillStyle = 'rgba(243, 139, 168, 0.38)';
    [[91, 188], [101, 188], [111, 188], [401, 188], [411, 188], [421, 188]].forEach(([x, y]) => {
      g.fillRect(x, y, 7, 4);
    });
    let mouth = 'mouthW';
    if (mood.left === 'happy') mouth = 'mouthSmile';
    if (mood.left === 'heart' || mood.left === 'shyL') mouth = 'mouthO';
    if (recording || (talking && !app.reduceMotion && Math.sin(t * 10) > -0.1)) mouth = 'mouthO';
    const mouthColor = recording ? '#f38ba8' : (mood.color === '#f5e0dc' ? '#f5c2e7' : mood.color);
    g.save();
    g.shadowColor = mouthColor;
    g.shadowBlur = 13;
    drawPixelPattern(g, HEAD_PIXELS[mouth], 256, 220, 9.0, mouthColor);
    g.restore();

    // Quiet little status line. During a take the numbers are the point; at
    // rest they are only a faint instrument whisper.
    g.globalAlpha = voiceMode ? 0.88 : 0.46;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = 'bold 14px "SF Mono", ui-monospace, monospace';
    g.fillStyle = '#f5e0dc';
    g.fillText(`F0 ${liveF0 || '---'}`, 28, 361);
    g.fillStyle = '#f9e2af';
    g.fillText(`F2 ${liveF2 || '----'}`, 130, 361);
    g.textAlign = 'right';
    g.fillStyle = voiceMode ? accent : '#585b70';
    g.fillText(voiceMode ? 'VOICE / LIVE' : 'CRT / IDLE', W - 28, 361);
    g.globalAlpha = 1;

    if (app.takeIsDemo) {
      g.fillStyle = 'rgba(249, 226, 175, 0.92)';
      g.font = 'bold 12px "SF Mono", ui-monospace, monospace';
      g.textAlign = 'center';
      g.fillText('SAMPLE', 256, 39);
    }

    // Slow phosphor sweep, scanlines, glass glare and a soft vignette.
    if (!app.reduceMotion) {
      const sweep = 58 + ((t * 33) % 258);
      const sweepGrad = g.createLinearGradient(0, sweep - 22, 0, sweep + 22);
      sweepGrad.addColorStop(0, 'rgba(245, 224, 220, 0)');
      sweepGrad.addColorStop(0.5, `rgba(245, 224, 220, ${voiceMode ? 0.045 : 0.022})`);
      sweepGrad.addColorStop(1, 'rgba(245, 224, 220, 0)');
      g.fillStyle = sweepGrad;
      g.fillRect(8, sweep - 22, W - 16, 44);
    }
    g.fillStyle = 'rgba(9, 6, 16, 0.14)';
    for (let y = 8; y < H - 8; y += 4) g.fillRect(8, y, W - 16, 1);
    const glare = g.createLinearGradient(36, 32, 210, 300);
    glare.addColorStop(0, 'rgba(255, 248, 242, 0.055)');
    glare.addColorStop(0.45, 'rgba(255, 248, 242, 0.012)');
    glare.addColorStop(1, 'rgba(255, 248, 242, 0)');
    g.fillStyle = glare;
    g.beginPath();
    g.moveTo(22, 20); g.lineTo(176, 20); g.lineTo(96, 360); g.lineTo(22, 360); g.closePath();
    g.fill();
    const vignette = g.createRadialGradient(256, 186, 100, 256, 186, 294);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, W, H);
    g.restore();

    headScreenTex.needsUpdate = true;
    headLedMat.color.setHex(recording ? 0xf38ba8 : 0x94e2d5);
    headLedMat.emissive.setHex(recording ? 0xf38ba8 : 0x94e2d5);
    headGlow.color.setHex(recording ? 0xf38ba8 : (breakdown ? 0xf9e2af : 0x94e2d5));
  }

  /* =========================================================================
     8. DIEGETIC DESK HARDWARE: CRT OSCILLOSCOPE, RECORD CONSOLE & 3D HUD
  ========================================================================= */
  // --- A. RETRO PHOSPHOR CRT MONITOR (Right Desk) ---
  const crtGroup = new THREE.Group();
  crtGroup.position.set(1.20, 0.80, 0.20);
  crtGroup.rotation.y = -0.24;
  crtGroup.scale.setScalar(1.06);
  roomGroup.add(crtGroup);

  const crtShellMat = flatMat(0x45475a, { roughness: 0.62 });
  const crtDarkMat  = flatMat(0x242438, { roughness: 0.70 });
  const crtStand = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.50), crtDarkMat);
  crtStand.position.y = 0.04;
  const crtBody = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.74, 0.62), crtShellMat);
  crtBody.position.set(0, 0.40, 0);
  crtBody.castShadow = true;
  const crtBack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.26), crtDarkMat);
  crtBack.position.set(0, 0.40, -0.36);
  const crtBezel = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.66, 0.05), flatMat(0x181825, { roughness: 0.5 }));
  crtBezel.position.set(0, 0.44, 0.31);
  crtGroup.add(crtStand, crtBody, crtBack, crtBezel);
  makeInteractive(crtBody, 'obj_crt');
  makeInteractive(crtBezel, 'obj_crt');

  // CRT Live Canvas Screen (Phosphor Wave + Cute Pixel Cat + Active Track)
  const crtCanvas = document.createElement('canvas');
  crtCanvas.width = 512;
  crtCanvas.height = 384;
  const crtCtx = crtCanvas.getContext('2d');
  const crtTex = new THREE.CanvasTexture(crtCanvas);
  const crtScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.58),
    new THREE.MeshBasicMaterial({ map: crtTex })
  );
  crtScreen.position.set(0, 0.44, 0.340);
  crtGroup.add(crtScreen);
  makeInteractive(crtScreen, 'obj_crt');

  // The desk CRT has moved into Bell's head. Keep the old construction hidden
  // during the head prototype, but remove its hit targets from the room.
  crtGroup.visible = false;
  [crtBody, crtBezel, crtScreen].forEach((object) => {
    const idx = interactables.indexOf(object);
    if (idx >= 0) interactables.splice(idx, 1);
  });

  // Power LED on CRT Front
  const crtLedMat = flatMat(0x94e2d5, { emissive: 0x94e2d5, emissiveIntensity: 1.0 });
  const crtLed = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.02), crtLedMat);
  crtLed.position.set(0.375, 0.105, 0.345);
  crtGroup.add(crtLed);

  // Two small front-panel knobs give the enlarged monitor a believable face.
  [[-0.33, 0.105], [-0.24, 0.105]].forEach(([kx, ky]) => {
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.026, 8),
      flatMat(0x585b70, { roughness: 0.36, metalness: 0.34 })
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, ky, 0.345);
    crtGroup.add(knob);
  });

  // Low handle and vent slots on top of the case.
  const crtHandle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.028, 0.10), crtDarkMat);
  crtHandle.position.set(0, 0.805, -0.06);
  crtGroup.add(crtHandle);
  [-0.18, 0, 0.18].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.012, 0.03), flatMat(0x181825, { roughness: 0.8 }));
    vent.position.set(vx, 0.807, 0.04);
    crtGroup.add(vent);
  });

  function updateCRT(t) {
    const g = crtCtx;
    const W = 512;
    const H = 384;
    const waveT = app.reduceMotion && app.phase !== 'recording' ? 0 : t;
    g.fillStyle = '#11111b';
    g.fillRect(0, 0, W, H);

    const tr = TRACKS[app.trackId];
    const recording = app.phase === 'recording';
    const casting = app.phase === 'casting';
    const pulling = app.phase === 'pulling';
    const breakdown = app.phase === 'breakdown';
    const playing = app.playbackTimer > 0;
    const accent = recording ? '#f38ba8' : (casting ? '#cba6f7' : (breakdown ? '#f9e2af' : '#94e2d5'));
    const liveF0 = Math.round(app.liveF0) || 0;
    const liveF2 = Math.round(app.liveF2) || 0;

    // A soft phosphor bloom behind the trace.
    const bloom = g.createRadialGradient(256, 176, 24, 256, 176, 330);
    bloom.addColorStop(0, recording ? 'rgba(243, 139, 168, 0.16)' : 'rgba(148, 226, 213, 0.12)');
    bloom.addColorStop(0.55, 'rgba(203, 166, 247, 0.045)');
    bloom.addColorStop(1, 'rgba(11, 10, 18, 0)');
    g.fillStyle = bloom;
    g.fillRect(0, 0, W, H);

    // Instrument grid, weighted toward the plot area.
    g.strokeStyle = 'rgba(148, 226, 213, 0.13)';
    g.lineWidth = 1;
    for (let x = 24; x <= 488; x += 32) {
      g.beginPath(); g.moveTo(x, 58); g.lineTo(x, 332); g.stroke();
    }
    for (let y = 64; y <= 328; y += 32) {
      g.beginPath(); g.moveTo(24, y); g.lineTo(488, y); g.stroke();
    }

    // Header strip: tape, optional sample stamp, live status.
    g.fillStyle = 'rgba(17, 17, 27, 0.90)';
    g.fillRect(0, 0, W, 54);
    g.fillStyle = tr.hex;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = 'bold 25px "SF Mono", ui-monospace, monospace';
    g.fillText(`TAPE / ${tr.short}`, 24, 32);
    if (app.takeIsDemo) {
      g.fillStyle = '#f9e2af';
      g.font = 'bold 15px "SF Mono", ui-monospace, monospace';
      g.fillText('SAMPLE', 185, 32);
    }
    const status = recording ? '● REC' : (playing ? 'PLAYBACK' : (pulling ? 'PULLING' : (casting ? 'ANALYSIS' : (breakdown ? 'CAPTURED' : 'READY'))));
    g.fillStyle = recording ? '#f38ba8' : (casting ? '#cba6f7' : (breakdown ? '#f9e2af' : '#94e2d5'));
    g.textAlign = 'right';
    g.font = 'bold 21px "SF Mono", ui-monospace, monospace';
    g.fillText(status, W - 24, 32);
    g.strokeStyle = 'rgba(148, 226, 213, 0.20)';
    g.beginPath(); g.moveTo(0, 54); g.lineTo(W, 54); g.stroke();

    // Main oscilloscope trace. Three strokes give it a phosphor halo.
    const amp = recording ? 18 + Math.min(64, app.liveRms * 280) : (casting ? 34 : (breakdown ? 27 : 10));
    const freq = recording ? Math.max(1.4, app.liveF0 / 54) : (breakdown ? 2.1 : 2.6);
    const centerY = 162;
    const trace = () => {
      g.beginPath();
      for (let x = 24; x <= 488; x += 3) {
        const u = (x - 24) / 464;
        const env = Math.sin(u * Math.PI);
        const y = centerY
          + Math.sin(u * Math.PI * freq * 2 + waveT * 7.5) * amp * env
          + Math.cos(u * Math.PI * 9 - waveT * 4.2) * amp * 0.15 * env;
        if (x === 24) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    };
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = accent;
    g.globalAlpha = 0.12; g.lineWidth = 13; trace(); g.stroke();
    g.globalAlpha = 0.26; g.lineWidth = 6; trace(); g.stroke();
    g.globalAlpha = 1; g.lineWidth = 3; trace(); g.stroke();
    g.restore();

    // Rolling spectrum at the bottom of the plot. Resonance sits where F2 is.
    const f2n = Math.max(0, Math.min(1, (liveF2 - 700) / 1800));
    const bars = 34;
    const barStep = 464 / bars;
    for (let i = 0; i < bars; i++) {
      const u = i / (bars - 1);
      const resonance = Math.exp(-Math.pow((u - f2n) * 4.8, 2)) * 0.45;
      const motion = Math.abs(Math.sin(i * 0.55 + t * (recording ? 4.6 : 0.8)));
      const active = recording || breakdown;
      const h = (active ? 9 + motion * 28 + resonance * 56 : 5 + motion * 7) * (active ? 1 : 0.55);
      const color = i > bars * 0.86 ? '#f38ba8' : (i > bars * 0.70 ? '#f9e2af' : '#94e2d5');
      g.globalAlpha = active ? 0.82 : 0.34;
      g.fillStyle = color;
      g.fillRect(24 + i * barStep, 330 - h, Math.max(2, barStep - 3), h);
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(148, 226, 213, 0.18)';
    g.beginPath(); g.moveTo(24, 331); g.lineTo(488, 331); g.stroke();

    // Tiny cat familiar, only while the monitor is resting.
    if (app.phase === 'idle' && !app.takeIsDemo) {
      g.globalAlpha = 0.48;
      g.fillStyle = '#f5c2e7';
      g.textAlign = 'left';
      g.font = 'bold 15px "SF Mono", ui-monospace, monospace';
      g.fillText('=^._.^=  ✦', 30, 78);
      g.globalAlpha = 1;
    }

    // Footer readouts.
    g.fillStyle = 'rgba(17, 17, 27, 0.94)';
    g.fillRect(0, 340, W, 44);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = 'bold 23px "SF Mono", ui-monospace, monospace';
    g.fillStyle = '#f5e0dc';
    g.fillText(`F0 ${liveF0 || '---'} Hz`, 24, 362);
    g.fillStyle = '#f9e2af';
    g.fillText(`F2 ${liveF2 || '----'} Hz`, 176, 362);

    const level = recording
      ? Math.min(1, app.liveRms * 5.0)
      : (playing ? 0.48 + Math.sin(t * 22) * 0.28 : (breakdown ? 0.32 : 0.06));
    g.fillStyle = '#585b70';
    g.font = 'bold 14px "SF Mono", ui-monospace, monospace';
    g.fillText('LEVEL', 382, 362);
    for (let i = 0; i < 8; i++) {
      const lit = level >= (i + 1) / 8;
      g.fillStyle = lit ? (i > 5 ? '#f38ba8' : (i > 3 ? '#f9e2af' : '#94e2d5')) : '#313244';
      g.fillRect(432 + i * 8, 356, 5, 12);
    }

    // A slow scan sweep, then CRT scanlines and edge vignette.
    const sweep = 56 + ((t * 38) % 272);
    const sweepGrad = g.createLinearGradient(0, sweep - 24, 0, sweep + 24);
    sweepGrad.addColorStop(0, 'rgba(148, 226, 213, 0)');
    sweepGrad.addColorStop(0.5, 'rgba(148, 226, 213, 0.055)');
    sweepGrad.addColorStop(1, 'rgba(148, 226, 213, 0)');
    g.fillStyle = sweepGrad;
    g.fillRect(16, sweep - 24, W - 32, 48);

    g.fillStyle = 'rgba(8, 8, 14, 0.16)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    const vignette = g.createRadialGradient(256, 192, 110, 256, 192, 300);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(148, 226, 213, 0.20)';
    g.lineWidth = 2;
    g.strokeRect(8, 8, W - 16, H - 16);

    crtTex.needsUpdate = true;
    crtLedMat.color.setHex(recording ? 0xf38ba8 : 0x94e2d5);
    crtLedMat.emissive.setHex(recording ? 0xf38ba8 : 0x94e2d5);
  }

  function screenHeartPath(g, cx, cy, size) {
    g.beginPath();
    g.moveTo(cx, cy + size * 0.72);
    g.bezierCurveTo(cx - size * 1.05, cy - size * 0.05, cx - size * 0.62, cy - size * 0.86, cx, cy - size * 0.34);
    g.bezierCurveTo(cx + size * 0.62, cy - size * 0.86, cx + size * 1.05, cy - size * 0.05, cx, cy + size * 0.72);
    g.closePath();
  }

  function drawScreenEye(g, cx, cy, rx, ry, opts = {}) {
    const mode = opts.mode || 'normal';
    const pupilX = opts.pupilX || 0;
    const pupilY = opts.pupilY || 0;
    const lid = opts.lid || 0;
    const irisColor = opts.irisColor || '#83d8cb';
    const lineColor = 'rgba(24, 16, 34, 0.92)';

    if (mode === 'happy') {
      g.save();
      g.strokeStyle = lineColor;
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.shadowColor = 'rgba(148, 226, 213, 0.30)';
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(cx, cy + 12, rx * 0.70, Math.PI * 1.14, Math.PI * 1.86);
      g.stroke();
      g.restore();
      return;
    }

    if (mode === 'flat' || mode === 'blink') {
      g.save();
      g.strokeStyle = lineColor;
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.shadowColor = 'rgba(148, 226, 213, 0.22)';
      g.shadowBlur = 10;
      g.beginPath();
      g.moveTo(cx - rx * 0.82, cy);
      g.quadraticCurveTo(cx, cy + (mode === 'flat' ? 2 : 7), cx + rx * 0.82, cy);
      g.stroke();
      g.restore();
      return;
    }

    g.save();
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.fillStyle = '#f8f0e9';
    g.shadowColor = 'rgba(203, 166, 247, 0.30)';
    g.shadowBlur = 18;
    g.fill();
    g.restore();

    g.save();
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.clip();

    const ir = Math.min(rx, ry) * 0.60;
    const ix = cx + pupilX;
    const iy = cy + pupilY + Math.min(12, ry * 0.14);
    if (mode === 'heart') {
      g.save();
      g.shadowColor = '#f5c2e7';
      g.shadowBlur = 16;
      screenHeartPath(g, ix, iy, ir * 0.88);
      g.fillStyle = '#f5c2e7';
      g.fill();
      g.restore();
    } else {
      const irisGrad = g.createRadialGradient(ix, iy - ir * 0.35, ir * 0.12, ix, iy, ir);
      irisGrad.addColorStop(0, '#d7fff5');
      irisGrad.addColorStop(0.28, irisColor);
      irisGrad.addColorStop(0.78, '#4f9f98');
      irisGrad.addColorStop(1, '#3c6770');
      g.fillStyle = irisGrad;
      g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#171021';
      g.beginPath(); g.ellipse(ix, iy + ir * 0.16, ir * (mode === 'wide' ? 0.38 : 0.48), ir * (mode === 'wide' ? 0.52 : 0.62), 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(ix - ir * 0.32, iy - ir * 0.42, ir * 0.22, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.72)';
      g.beginPath(); g.arc(ix + ir * 0.36, iy + ir * 0.36, ir * 0.11, 0, Math.PI * 2); g.fill();
      if (mode === 'star') {
        g.fillStyle = '#f9e2af';
        g.font = 'bold 17px "SF Mono", monospace';
        g.textAlign = 'center';
        g.fillText('✦', ix, iy + 5);
      }
    }

    // Lower teal limbal glow and a dark upper lid.
    g.strokeStyle = 'rgba(117, 202, 193, 0.36)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy + 2, Math.min(rx, ry) * 0.84, 0.14 * Math.PI, 0.86 * Math.PI);
    g.stroke();

    if (lid > 0) {
      g.fillStyle = '#100b19';
      g.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, lid + 2);
    }
    g.restore();

    g.save();
    g.strokeStyle = lineColor;
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    const outer = opts.outer || 1;
    g.moveTo(cx + outer * rx * 0.86, cy - ry * 0.16);
    g.lineTo(cx + outer * (rx + 12), cy - ry * 0.34);
    g.stroke();
    g.restore();
  }

  function drawScreenMouth(g, kind, color, t) {
    g.save();
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.shadowColor = color;
    g.shadowBlur = 13;
    if (kind === 'open') {
      g.beginPath();
      g.ellipse(256, 225, 24, 16, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.28)';
      g.beginPath(); g.ellipse(248, 220, 7, 4, -0.3, 0, Math.PI * 2); g.fill();
    } else if (kind === 'smile') {
      g.beginPath();
      g.arc(256, 218, 26, 0.12 * Math.PI, 0.88 * Math.PI);
      g.stroke();
    } else if (kind === 'flat') {
      g.beginPath();
      g.moveTo(240, 225);
      g.lineTo(272, 225);
      g.stroke();
    } else {
      // A soft omega mouth, the sweet spot between a cat and a CRT mascot.
      g.beginPath();
      g.moveTo(238, 220);
      g.quadraticCurveTo(247, 234, 256, 220);
      g.quadraticCurveTo(265, 234, 274, 220);
      g.stroke();
    }
    g.restore();
  }

  function drawHeadScreen2(t) {
    const g = headScreenCtx;
    const W = 512;
    const H = 384;
    const recording = app.phase === 'recording';
    const pulling = app.phase === 'pulling';
    const casting = app.phase === 'casting';
    const breakdown = app.phase === 'breakdown';
    const playing = app.playbackTimer > 0;
    const talking = app.talkingTimer > 0;
    const voiceMode = recording || pulling || casting || breakdown || playing || talking;
    const accent = recording ? '#f38ba8' : (casting ? '#cba6f7' : (breakdown ? '#f9e2af' : '#94e2d5'));
    const mood = headScreenMood(t);
    const liveF0 = Math.round(app.liveF0) || 0;
    const liveF2 = Math.round(app.liveF2) || 0;
    const waveT = app.reduceMotion && !recording ? 0 : t;

    g.clearRect(0, 0, W, H);
    g.save();
    roundRectPath(g, 5, 5, W - 10, H - 10, 30);
    g.clip();

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d0915');
    bg.addColorStop(0.54, '#1b1028');
    bg.addColorStop(1, '#2a1438');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const bloom = g.createRadialGradient(256, 150, 16, 256, 190, 280);
    bloom.addColorStop(0, 'rgba(203, 166, 247, 0.15)');
    bloom.addColorStop(0.56, 'rgba(148, 226, 213, 0.035)');
    bloom.addColorStop(1, 'rgba(12, 8, 20, 0)');
    g.fillStyle = bloom;
    g.fillRect(0, 0, W, H);

    if (voiceMode) {
      g.strokeStyle = 'rgba(203, 166, 247, 0.11)';
      g.lineWidth = 1;
      for (let x = 32; x < W - 16; x += 48) {
        g.beginPath(); g.moveTo(x, 54); g.lineTo(x, 344); g.stroke();
      }
      for (let y = 68; y < 344; y += 48) {
        g.beginPath(); g.moveTo(20, y); g.lineTo(W - 20, y); g.stroke();
      }
    }

    if (voiceMode) {
      const waveY = 282;
      const amp = recording ? 7 + Math.min(24, app.liveRms * 130) : 8;
      g.save();
      g.strokeStyle = accent;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.globalAlpha = 0.16; g.lineWidth = 10; g.beginPath();
      for (let x = 28; x <= 484; x += 5) {
        const u = (x - 28) / 456;
        const y = waveY + Math.sin(u * Math.PI * 5.3 + waveT * 4.2) * amp * Math.sin(u * Math.PI);
        if (x === 28) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.globalAlpha = 0.62; g.lineWidth = 2; g.stroke();
      g.restore();

      const f2n = Math.max(0, Math.min(1, (liveF2 - 700) / 1800));
      const bars = 26;
      const step = 456 / bars;
      for (let i = 0; i < bars; i++) {
        const u = i / (bars - 1);
        const resonance = Math.exp(-Math.pow((u - f2n) * 4.8, 2)) * 0.36;
        const motion = Math.abs(Math.sin(i * 0.6 + t * (recording ? 3.8 : 0.7)));
        const h = 3 + motion * 11 + resonance * 19;
        g.fillStyle = i > bars * 0.86 ? '#f38ba8' : (i > bars * 0.70 ? '#f9e2af' : '#94e2d5');
        g.globalAlpha = 0.46;
        g.fillRect(28 + i * step, 340 - h, Math.max(2, step - 4), h);
      }
      g.globalAlpha = 1;

      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.font = 'bold 11px "SF Mono", ui-monospace, monospace';
      g.fillStyle = 'rgba(245, 224, 220, 0.72)';
      g.fillText(`F0 ${liveF0 || '---'}   F2 ${liveF2 || '----'}`, 22, 366);
      g.textAlign = 'right';
      g.fillStyle = accent;
      g.fillText(recording ? 'MIC OPEN' : 'VOICE / LIVE', W - 22, 366);
      if (app.takeIsDemo) {
        g.textAlign = 'center';
        g.fillStyle = 'rgba(249, 226, 175, 0.92)';
        g.fillText('SAMPLE', 256, 366);
      }
    }

    // Soft cheeks first; everything else sits on top.
    g.save();
    g.fillStyle = 'rgba(243, 139, 168, 0.20)';
    g.beginPath(); g.ellipse(102, 207, 38, 16, -0.10, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(410, 207, 38, 16, 0.10, 0, Math.PI * 2); g.fill();
    g.restore();

    const glanceX = Math.max(-12, Math.min(12, app.mouseNdc.x * 18));
    const glanceY = Math.max(-7, Math.min(7, -app.mouseNdc.y * 10));
    const mode = mood.left === 'heart' ? 'heart'
      : mood.left === 'happy' ? 'happy'
        : mood.left === 'flat' ? 'flat'
          : mood.left === 'blink' ? 'blink'
            : mood.left === 'shyL' ? 'shy'
            : mood.left === 'wide' ? 'wide'
              : mood.left === 'star' ? 'star'
                : (mood.left === 'question' || mood.right === 'question') ? 'curious'
                  : 'normal';

    const iris = mode === 'wide' ? '#f38ba8' : (recording ? '#f38ba8' : '#83d8cb');
    const eyeY = 147;
    const leftMode = (mode === 'happy' || mode === 'flat') ? mode : (mode === 'shy' ? 'normal' : mode);
    const rightMode = leftMode;

    if (mode === 'happy' || mode === 'flat') {
      drawScreenEye(g, 158, eyeY, 54, 58, { mode, outer: -1 });
      drawScreenEye(g, 354, eyeY, 54, 58, { mode, outer: 1 });
    } else {
      const lid = mode === 'shy' ? 20 : 0;
      drawScreenEye(g, 158, eyeY, mode === 'wide' ? 58 : 52, mode === 'wide' ? 63 : 58, {
        mode: leftMode,
        pupilX: glanceX + (mode === 'shy' ? 7 : 0),
        pupilY: glanceY,
        lid,
        irisColor: iris,
        outer: -1
      });
      drawScreenEye(g, 354, eyeY, mode === 'wide' ? 58 : 52, mode === 'wide' ? 63 : 58, {
        mode: rightMode,
        pupilX: glanceX - (mode === 'shy' ? 7 : 0),
        pupilY: glanceY,
        lid,
        irisColor: iris,
        outer: 1
      });
    }

    if (mode === 'curious') {
      g.save();
      g.fillStyle = '#f9e2af';
      g.font = 'bold 38px "SF Mono", monospace';
      g.textAlign = 'center';
      g.fillText('?', 438, 105);
      g.restore();
    }

    let mouth = 'omega';
    if (mode === 'happy') mouth = 'smile';
    else if (mode === 'flat') mouth = 'flat';
    else if (recording || (talking && !app.reduceMotion && Math.sin(t * 10) > -0.1)) mouth = 'open';
    const mouthColor = mode === 'happy' ? '#f9e2af' : (mode === 'heart' ? '#f5c2e7' : '#f5c2e7');
    drawScreenMouth(g, mouth, mouthColor, t);

    // Glass: slow phosphor sweep only while the instrument is awake, otherwise
    // just a broad diagonal reflection and very fine scanlines.
    if (voiceMode && !app.reduceMotion) {
      const sweep = 58 + ((t * 28) % 240);
      const sweepGrad = g.createLinearGradient(0, sweep - 20, 0, sweep + 20);
      sweepGrad.addColorStop(0, 'rgba(245, 224, 220, 0)');
      sweepGrad.addColorStop(0.5, 'rgba(245, 224, 220, 0.035)');
      sweepGrad.addColorStop(1, 'rgba(245, 224, 220, 0)');
      g.fillStyle = sweepGrad;
      g.fillRect(8, sweep - 20, W - 16, 40);
    }
    g.fillStyle = 'rgba(9, 6, 16, 0.11)';
    for (let y = 8; y < H - 8; y += 4) g.fillRect(8, y, W - 16, 1);
    const glare = g.createLinearGradient(30, 20, 250, 330);
    glare.addColorStop(0, 'rgba(255, 248, 242, 0.11)');
    glare.addColorStop(0.34, 'rgba(255, 248, 242, 0.025)');
    glare.addColorStop(1, 'rgba(255, 248, 242, 0)');
    g.fillStyle = glare;
    g.beginPath();
    g.moveTo(18, 16); g.lineTo(174, 16); g.lineTo(86, 368); g.lineTo(18, 368); g.closePath();
    g.fill();
    const vignette = g.createRadialGradient(256, 186, 100, 256, 186, 294);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, W, H);
    g.restore();

    headScreenTex.needsUpdate = true;
    headLedMat.color.setHex(recording ? 0xf38ba8 : 0x94e2d5);
    headLedMat.emissive.setHex(recording ? 0xf38ba8 : 0x94e2d5);
    headGlow.color.setHex(recording ? 0xf38ba8 : (breakdown ? 0xf9e2af : 0x94e2d5));
  }

  // Questions live in Bell's speech text now, so this corner belongs to the
  // transparent voice readout instead.

  // --- D. TOP-RIGHT 3D HUD: THE VOICE PATH AS FLOATING STEPPING STONES ---
  let hudSculpt = null;
  let hudSculptHeaderData = null;
  const hudRightGroup = new THREE.Group();
  hudRightGroup.visible = false;
  camera.add(hudRightGroup);

  // The path used to be a framed window bolted to the camera. It is now a
  // small constellation of low-poly wireframe stones, so the room keeps its
  // airy silhouette while the same five lessons stay in the same place.
  const hudPathExpandedGroup = new THREE.Group();
  hudRightGroup.add(hudPathExpandedGroup);

  const PATH_RAIL_W = 0.12;
  const PATH_RAIL_H = 0.44;
  const PATH_COLLAPSE_SHIFT = 0.195;
  const PATH_TAB_X = -0.30;

  const PATH_NODE_POINTS = [
    new THREE.Vector3(-0.112, 0.092, 0.010),
    new THREE.Vector3(0.034, 0.008, -0.014),
    new THREE.Vector3(0.124, -0.074, 0.012),
    new THREE.Vector3(0.022, -0.152, -0.016),
    new THREE.Vector3(-0.110, -0.224, 0.008),
    new THREE.Vector3(-0.014, -0.292, -0.010),
    new THREE.Vector3(0.112, -0.352, 0.006)
  ];

  // A soft, edge-free haze keeps the floating labels legible without putting
  // another rectangle around them.
  const pathHazeCanvas = document.createElement('canvas');
  pathHazeCanvas.width = 256;
  pathHazeCanvas.height = 256;
  const pathHazeCtx = pathHazeCanvas.getContext('2d');
  const pathHazeGrad = pathHazeCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
  pathHazeGrad.addColorStop(0, 'rgba(10, 6, 16, 0.92)');
  pathHazeGrad.addColorStop(0.58, 'rgba(10, 6, 16, 0.72)');
  pathHazeGrad.addColorStop(1, 'rgba(10, 6, 16, 0)');
  pathHazeCtx.fillStyle = pathHazeGrad;
  pathHazeCtx.fillRect(0, 0, 256, 256);
  const pathHazeTex = new THREE.CanvasTexture(pathHazeCanvas);
  const pathHaze = new THREE.Mesh(
    new THREE.PlaneGeometry(0.74, 0.80),
    new THREE.MeshBasicMaterial({ map: pathHazeTex, transparent: true, depthWrite: false, toneMapped: false })
  );
  pathHaze.position.set(0, -0.010, -0.05);
  hudPathExpandedGroup.add(pathHaze);

  function hudTextSprite(canvasWidth, canvasHeight, worldWidth) {
    const textCanvas = document.createElement('canvas');
    textCanvas.width = canvasWidth;
    textCanvas.height = canvasHeight;
    const texture = new THREE.CanvasTexture(textCanvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(worldWidth, worldWidth * (canvasHeight / canvasWidth), 1);
    sprite.renderOrder = 7;
    return { canvas: textCanvas, ctx: textCanvas.getContext('2d'), texture, sprite };
  }

  const pathHeader = hudTextSprite(512, 112, 0.50);
  pathHeader.sprite.position.set(0, 0.258, 0.035);
  hudPathExpandedGroup.add(pathHeader.sprite);

  const pathMeta = hudTextSprite(512, 64, 0.46);
  pathMeta.sprite.position.set(0, 0.180, 0.035);
  hudPathExpandedGroup.add(pathMeta.sprite);

  const pathLesson = hudTextSprite(512, 128, 0.25);
  pathLesson.sprite.visible = false;
  pathLesson.sprite.material.opacity = 0;
  hudPathExpandedGroup.add(pathLesson.sprite);

  const pathComplete = hudTextSprite(640, 64, 0.40);
  pathComplete.sprite.position.set(0, -0.392, 0.035);
  pathComplete.sprite.visible = false;
  hudPathExpandedGroup.add(pathComplete.sprite);

  function makePathStoneGeometry(radius) {
    const geometry = new THREE.CylinderGeometry(radius * 0.90, radius, 0.048, 6, 1);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      const angle = Math.atan2(z, x);
      const jitter = 1 + Math.sin(angle * 2.6 + 0.8) * 0.055;
      positions.setX(i, x * jitter);
      positions.setZ(i, z * jitter);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  const pathStones = [];
  PATH_NODE_POINTS.forEach((point, index) => {
    const radius = 0.054;
    const root = new THREE.Group();
    root.position.copy(point);
    root.rotation.set(0.14 + (index % 2) * 0.03, -0.26 + (index % 3) * 0.06, index % 2 ? -0.07 : 0.06);

    const coreMat = flatMat(0x1a0f24, { emissive: 0x120a19, emissiveIntensity: 0.2, roughness: 0.34, metalness: 0.24 });
    const core = new THREE.Mesh(makePathStoneGeometry(radius), coreMat);
    core.rotation.x = Math.PI / 2;
    core.castShadow = false;
    root.add(core);

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x8a5c93,
      wireframe: true,
      transparent: true,
      opacity: 0.6,
      toneMapped: false
    });
    const wire = new THREE.Mesh(core.geometry, wireMat);
    wire.rotation.x = Math.PI / 2;
    wire.scale.setScalar(1.018);
    wire.position.z = 0.001;
    root.add(wire);

    const faceMat = new THREE.MeshBasicMaterial({ color: 0x1a0f24, transparent: true, opacity: 0.96, toneMapped: false });
    const face = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.66, 6), faceMat);
    face.position.z = 0.0255;
    root.add(face);

    // The stone's own glyph canvas carries the number and, for the current
    // node, the fitted left chevron. They therefore share one exact center and
    // cannot drift apart when the low-poly stone tilts.
    const glyph = hudTextSprite(256, 256, 0.150);
    glyph.sprite.position.set(point.x, point.y, point.z + 0.075);
    glyph.sprite.renderOrder = 8;
    hudPathExpandedGroup.add(glyph.sprite);

    const hit = new THREE.Mesh(
      new THREE.CircleGeometry(0.074, 6),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.set(point.x, point.y, point.z + 0.06);
    hudPathExpandedGroup.add(hit);
    makeInteractive(hit, 'path_node_' + index);

    hudPathExpandedGroup.add(root);
    pathStones.push({ root, core, coreMat, wire, wireMat, face, faceMat, glyph, hit, radius });
  });

  const hudPathHits = pathStones.map((stone) => stone.hit);

  const pathHoverRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.067, 0.0032, 3, 6),
    new THREE.MeshBasicMaterial({ color: 0xffa8db, transparent: true, opacity: 0.9, toneMapped: false })
  );
  pathHoverRing.rotation.z = Math.PI / 6;
  pathHoverRing.visible = false;
  hudPathExpandedGroup.add(pathHoverRing);


  const pathLinks = [];
  for (let i = 0; i < PATH_NODE_POINTS.length - 1; i++) {
    const from = PATH_NODE_POINTS[i].clone();
    const to = PATH_NODE_POINTS[i + 1].clone();
    const mid = new THREE.Vector3().lerpVectors(from, to, 0.5);
    mid.x += i % 2 === 0 ? 0.055 : -0.05;
    mid.y += 0.014;
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    const geometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(22));
    const material = new THREE.LineDashedMaterial({
      color: 0xff58bb,
      dashSize: 0.011,
      gapSize: 0.009,
      transparent: true,
      opacity: 0.78,
      toneMapped: false
    });
    const line = new THREE.Line(geometry, material);
    line.computeLineDistances();
    line.position.z = -0.002;
    hudPathExpandedGroup.add(line);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xff58bb, toneMapped: false });
    const arrow = new THREE.Mesh(new THREE.OctahedronGeometry(0.010, 0), arrowMat);
    arrow.position.set(mid.x, mid.y, 0.006);
    hudPathExpandedGroup.add(arrow);
    const beadMat = new THREE.MeshBasicMaterial({ color: 0xff58bb, transparent: true, opacity: 0.9, toneMapped: false });
    const beads = [0.12, 0.26, 0.40, 0.60, 0.74, 0.88].map((t) => {
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.0065, 0), beadMat);
      const at = curve.getPoint(t);
      bead.position.set(at.x, at.y, 0.004);
      hudPathExpandedGroup.add(bead);
      return bead;
    });
    pathLinks.push({ line, mat: material, arrow, arrowMat, beadMat, beads });
  }

  // A single wireframe tab folds the stones toward the right edge. It is a
  // hex tag rather than a plate, so the expanded path has no frame at all.
  const pathToggleCanvas = document.createElement('canvas');
  pathToggleCanvas.width = 128;
  pathToggleCanvas.height = 128;
  const pathToggleCtx = pathToggleCanvas.getContext('2d');
  function drawPathHex(ctx, cx, cy, radius) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = -Math.PI / 2 + (i / 6) * Math.PI * 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function paintPathToggle() {
    const g = pathToggleCtx;
    g.clearRect(0, 0, 128, 128);
    drawPathHex(g, 64, 64, 47);
    g.fillStyle = 'rgba(13, 9, 25, 0.86)';
    g.fill();
    g.strokeStyle = '#ff58bb';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffd5ee';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '700 54px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillText('›', 66, 66);
  }
  paintPathToggle();
  const pathToggleTex = new THREE.CanvasTexture(pathToggleCanvas);
  pathToggleTex.minFilter = THREE.LinearFilter;
  pathToggleTex.magFilter = THREE.LinearFilter;
  pathToggleTex.generateMipmaps = false;
  const pathToggleMat = new THREE.MeshBasicMaterial({ map: pathToggleTex, transparent: true, toneMapped: false });
  const hudPathToggleTab = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.082), pathToggleMat);
  hudPathToggleTab.position.set(PATH_TAB_X, 0.175, 0.048);
  hudPathExpandedGroup.add(hudPathToggleTab);

  const hudPathRailGroup = new THREE.Group();
  hudPathRailGroup.visible = false;
  hudRightGroup.add(hudPathRailGroup);

  const pathRailCanvas = document.createElement('canvas');
  pathRailCanvas.width = 128;
  pathRailCanvas.height = 512;
  const pathRailCtx = pathRailCanvas.getContext('2d');
  const pathRailTex = new THREE.CanvasTexture(pathRailCanvas);
  pathRailTex.minFilter = THREE.LinearFilter;
  pathRailTex.magFilter = THREE.LinearFilter;
  pathRailTex.generateMipmaps = false;
  const pathRailMat = new THREE.MeshBasicMaterial({ map: pathRailTex, transparent: true, toneMapped: false });
  const pathRailFace = new THREE.Mesh(new THREE.PlaneGeometry(PATH_RAIL_W, PATH_RAIL_H), pathRailMat);
  hudPathRailGroup.add(pathRailFace);

  const hudPathToggleHit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.10, 0.16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hudPathToggleHit.position.set(PATH_TAB_X, 0.175, 0.06);
  hudRightGroup.add(hudPathToggleHit);
  makeInteractive(hudPathToggleHit, 'path_toggle');

  // Three unit dots on the open right edge of the path header. They switch
  // the visible 6 / 7 / 6 stone constellation; all 19 lessons stay in the
  // accessible PATH list at the same time.
  const pathUnitDots = [];
  for (let unitDot = 0; unitDot < 3; unitDot++) {
    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = 64;
    dotCanvas.height = 64;
    const dotCtx = dotCanvas.getContext('2d');
    const dotTexture = new THREE.CanvasTexture(dotCanvas);
    dotTexture.minFilter = THREE.LinearFilter;
    dotTexture.magFilter = THREE.LinearFilter;
    dotTexture.generateMipmaps = false;
    const dotSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: dotTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
    }));
    dotSprite.scale.set(0.026, 0.026, 1);
    dotSprite.position.set(0.142 + unitDot * 0.030, 0.232, 0.052);
    dotSprite.renderOrder = 9;
    hudPathExpandedGroup.add(dotSprite);
    const dotHit = new THREE.Mesh(
      new THREE.CircleGeometry(0.022, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    dotHit.position.set(dotSprite.position.x, dotSprite.position.y, 0.060);
    hudPathExpandedGroup.add(dotHit);
    makeInteractive(dotHit, 'path_unit_' + unitDot);
    pathUnitDots.push({ sprite: dotSprite, texture: dotTexture, ctx: dotCtx, hit: dotHit });
  }

  const hudPathLight = new THREE.PointLight(0xff58bb, 0.34, 1.35, 2);
  hudPathLight.position.set(0, 0, 0.18);
  hudRightGroup.add(hudPathLight);

  function pathLocalPoint(index) {
    const point = PATH_NODE_POINTS[index % PATH_NODE_POINTS.length];
    return new THREE.Vector3(point.x, point.y, point.z + 0.082);
  }

  let hudPathStates = [];
  let hudPathCollapsed = false;
  let hudPathHomeX = 0;

  function setPathNodeInteractivity(active) {
    if (hudSculpt) {
      // The mission pips belong to the always-visible dock; folding only
      // retires the node hit surfaces.
      hudSculpt.path.hits.forEach((hit) => {
        const at = interactables.indexOf(hit);
        if (active && at === -1) interactables.push(hit);
        else if (!active && at !== -1) interactables.splice(at, 1);
      });
      hudSculpt.unitHits.forEach((hit) => {
        if (interactables.indexOf(hit) === -1) interactables.push(hit);
      });
      return;
    }
    hudPathHits.concat(pathUnitDots.map((dot) => dot.hit)).forEach((hit) => {
      const at = interactables.indexOf(hit);
      if (active && at === -1) interactables.push(hit);
      else if (!active && at !== -1) interactables.splice(at, 1);
    });
  }

  function setPathCollapsed(collapsed, options = {}) {
    hudPathCollapsed = Boolean(collapsed);
    app.pathCollapsed = hudPathCollapsed;
    if (hudSculpt) {
      // The new mission tablet is the dock in both states. Retire the old
      // floating stones, rail and tab rather than swapping between HUDs.
      hudPathExpandedGroup.visible = false;
      hudPathRailGroup.visible = false;
      if (hudSculpt.toggle) hudSculpt.toggle.paint(hudPathCollapsed);
    } else {
      hudPathExpandedGroup.visible = !hudPathCollapsed;
      hudPathRailGroup.visible = hudPathCollapsed;
    }
    hudPathLight.visible = false;
    setPathNodeInteractivity(!hudPathCollapsed);
    if (hudPathCollapsed) {
      pathHoverRing.visible = false;
      hudPathToggleHit.position.set(0, 0, 0.06);
      hudPathToggleHit.scale.set(1.2, 2.75, 1);
    } else {
      hudPathToggleHit.position.set(PATH_TAB_X, 0.175, 0.06);
      hudPathToggleHit.scale.set(1, 1, 1);
    }
    syncPathToggleControl();
    paintPathPanel();
    if (options.announce) {
      announce(hudPathCollapsed ? 'Voice path folded.' : 'Voice path unfolded.');
    }
  }

  function syncPathToggleControl() {
    const button = document.getElementById('btnDeskPath');
    if (!button) return;
    button.setAttribute('aria-pressed', hudPathCollapsed ? 'false' : 'true');
    button.setAttribute('aria-label', hudPathCollapsed ? 'Show the voice path' : 'Hide the voice path');
  }

  function paintPathStone(index, stateName, globalIndex) {
    const stone = pathStones[index];
    if (!stone) return;
    const done = stateName === 'done';
    const current = stateName === 'current';
    stone.coreMat.color.setHex(done ? 0x1d5a54 : (current ? 0x0b0710 : 0x241531));
    stone.coreMat.emissive.setHex(done ? 0x0f3a36 : (current ? 0x000000 : 0x120a19));
    stone.coreMat.emissiveIntensity = done ? 0.42 : (current ? 0 : 0.16);
    stone.wireMat.color.setHex(done ? 0x79d8d2 : (current ? 0xff58bb : 0x8a5c93));
    stone.wireMat.opacity = done ? 0.92 : (current ? 0.48 : 0.55);
    // A current stone stays a dark tile with a pink wire. The bright edge is
    // the only full-strength highlight, so the eye lands on the cursor rather
    // than a second bright hexagon.
    stone.faceMat.color.setHex(done ? 0x79d8d2 : 0x1a0f24);

    const g = stone.glyph.ctx;
    g.clearRect(0, 0, 256, 256);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (current) {
      // A dark under-stroke makes the coral chevron crisp over the 3D facets.
      const chevron = () => {
        g.beginPath();
        g.moveTo(42, 72);
        g.lineTo(7, 128);
        g.lineTo(42, 184);
        g.stroke();
      };
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = '#090612';
      g.lineWidth = 12;
      chevron();
      g.strokeStyle = '#ff58bb';
      g.lineWidth = 7;
      chevron();
    }
    if (done) {
      g.fillStyle = '#071014';
      g.font = 'bold 66px ui-monospace, Menlo, monospace';
      g.fillText('✓', 128, 132);
    } else {
      g.fillStyle = current ? '#ffd5ee' : '#a98ab8';
      g.font = 'bold 56px ui-monospace, Menlo, monospace';
      g.fillText(String(Number.isInteger(globalIndex) ? globalIndex + 1 : index + 1), 128, 132);
    }
    stone.glyph.texture.needsUpdate = true;
  }

  function paintPathHeader(unitIndex, unit, done, totalUnit) {
    const g = pathHeader.ctx;
    const W = pathHeader.canvas.width;
    g.clearRect(0, 0, W, pathHeader.canvas.height);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = '700 26px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillStyle = '#ff9ad8';
    g.fillText('UNIT ' + (unitIndex + 1) + ' / ' + (Curriculum ? Curriculum.UNITS.length : 3), 4, 24);
    g.textAlign = 'right';
    g.fillStyle = '#79d8d2';
    g.fillText(done + ' / ' + totalUnit, W - 4, 24);
    g.textAlign = 'left';
    g.fillStyle = '#f9e2f5';
    g.font = '700 46px "Pixelify Sans", ui-monospace, Menlo, monospace';
    g.fillText(String(unit.title || '').toUpperCase(), 4, 72);
    g.strokeStyle = 'rgba(255, 88, 187, 0.38)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(4, 92);
    g.lineTo(W - 4, 92);
    g.stroke();
    pathHeader.texture.needsUpdate = true;
  }

  function paintPathMeta(path, progress, highContrast) {
    const g = pathMeta.ctx;
    const W = pathMeta.canvas.width;
    g.clearRect(0, 0, W, pathMeta.canvas.height);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.font = '600 25px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillStyle = highContrast ? '#ffffff' : '#ffa8db';
    g.fillText('✦ ' + (path.xp || 0) + ' XP', 4, 32);
    g.fillStyle = highContrast ? '#ffffff' : '#b9a0b8';
    g.font = '700 25px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillText('REST', 222, 32);
    for (let r = 0; r < 2; r++) {
      g.beginPath();
      g.arc(298 + r * 22, 32, 5.5, 0, Math.PI * 2);
      g.fillStyle = r < (path.restDays || 0)
        ? (highContrast ? '#ffffff' : '#79d8d2')
        : (highContrast ? '#ffffff' : '#8a6f9a');
      g.fill();
    }
    const streak = path.streak || 0;
    g.textAlign = 'right';
    g.fillStyle = highContrast ? '#ffffff' : '#ffa8db';
    g.font = '600 25px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillText('✦ ' + streak + (streak === 1 ? ' DAY' : ' DAYS'), W - 4, 32);
    pathMeta.texture.needsUpdate = true;
  }

  function paintPathLesson(currentState) {
    if (!currentState) {
      pathLesson.sprite.visible = false;
      return;
    }
    const localIndex = Number.isInteger(currentState.localIndex)
      ? currentState.localIndex
      : currentState.index % PATH_NODE_POINTS.length;
    const point = PATH_NODE_POINTS[localIndex % PATH_NODE_POINTS.length];
    const g = pathLesson.ctx;
    const W = pathLesson.canvas.width;
    g.clearRect(0, 0, W, pathLesson.canvas.height);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = '700 52px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillStyle = '#f9e2f5';
    g.shadowColor = '#090612';
    g.shadowOffsetX = 4;
    g.shadowOffsetY = 4;
    g.shadowBlur = 0;

    // Two quiet lines on the open right side of the stone. The title never
    // gets a plate, so the next node and the SOVT ladder stay legible.
    const words = String(currentState.lesson.title || '').split(' ');
    const lines = [];
    let line = '';
    words.forEach((word) => {
      const next = line ? line + ' ' + word : word;
      if (next.length > 13 && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) lines.push(line);
    const shown = lines.slice(0, 2);
    const top = 64 - (shown.length - 1) * 29;
    shown.forEach((text, i) => {
      g.fillStyle = i === 0 ? '#f9e2f5' : '#e5b8da';
      g.fillText(text, 10, top + i * 58);
    });
    g.shadowColor = 'transparent';
    pathLesson.texture.needsUpdate = true;
    pathLesson.sprite.position.set(
      point.x + 0.170,
      point.y + 0.010,
      point.z + 0.09
    );
    pathLesson.sprite.visible = true;
  }

  function paintPathRail(states) {
    const g = pathRailCtx;
    const W = 128;
    const H = 512;
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(255, 88, 187, 0.32)';
    g.lineWidth = 2;
    g.setLineDash([4, 7]);
    g.beginPath();
    g.moveTo(W / 2, 24);
    g.lineTo(W / 2, 438);
    g.stroke();
    g.setLineDash([]);
    states.forEach((state, i) => {
      const y = 48 + i * (states.length > 6 ? 58 : 68);
      const done = state.state === 'done';
      const current = state.state === 'current';
      drawPathHex(g, W / 2, y, 21);
      g.fillStyle = done ? '#79d8d2' : (current ? '#ff58bb' : 'rgba(26, 15, 36, 0.94)');
      g.fill();
      g.strokeStyle = done ? '#c8fff8' : (current ? '#ffd5ee' : 'rgba(255, 88, 187, 0.42)');
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = done ? '#071014' : (current ? '#160812' : '#a98ab8');
      g.font = '600 17px "SF Mono", ui-monospace, Menlo, monospace';
      g.fillText(done ? '✓' : String(state.index + 1), W / 2, y + 1);
    });
    g.fillStyle = '#ffd5ee';
    g.font = '600 46px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillText('‹', W / 2, 482);
    pathRailTex.needsUpdate = true;
  }

  function paintPathUnitDots(unitIndex) {
    pathUnitDots.forEach((dot, index) => {
      const g = dot.ctx;
      g.clearRect(0, 0, 64, 64);
      g.beginPath();
      g.arc(32, 32, index === unitIndex ? 17 : 11, 0, Math.PI * 2);
      g.fillStyle = index === unitIndex ? '#ff58bb' : 'rgba(255, 88, 187, 0.20)';
      g.fill();
      g.strokeStyle = index === unitIndex ? '#ffd5ee' : 'rgba(255, 88, 187, 0.55)';
      g.lineWidth = 3;
      g.stroke();
      dot.texture.needsUpdate = true;
    });
  }

  function hideLegacyPathCore() {
    // The new recessed mission rack owns the path visuals now. Keep the old
    // toggle tab and unit dots as compact controls, but remove the old stones,
    // connectors, header and hover captions so nothing double-draws.
    if (!hudSculpt) return;
    pathStones.forEach((stone) => {
      stone.root.visible = false;
      stone.glyph.sprite.visible = false;
      stone.hit.visible = false;
    });
    pathLinks.forEach((link) => {
      link.line.visible = false;
      link.arrow.visible = false;
      link.beads.forEach((bead) => { bead.visible = false; });
    });
    pathHaze.visible = false;
    pathHeader.sprite.visible = false;
    pathMeta.sprite.visible = false;
    pathLesson.sprite.visible = false;
    pathComplete.sprite.visible = false;
    pathHoverRing.visible = false;
    pathUnitDots.forEach((dot) => {
      dot.sprite.visible = false;
      dot.sprite.material.opacity = 0;
      dot.hit.visible = false;
    });
    // No legacy floating caption survives in the expanded path group.
    hudPathExpandedGroup.traverse((object) => {
      if (object.isSprite) object.visible = false;
    });
  }

  function paintPathPanel() {
    const highContrast = !!(window.matchMedia && window.matchMedia('(prefers-contrast: more)').matches);
    const path = app.path || (Curriculum ? Curriculum.defaultPath() : { nodeIndex: 0, xp: 0, streak: 0, restDays: 0 });
    const total = Curriculum ? Curriculum.TOTAL_LESSONS : 19;
    const currentIndex = Math.min(path.nodeIndex, total - 1);
    const currentNodeUnit = Curriculum ? Curriculum.unitIndexForLesson(currentIndex) : 0;
    const unitIndex = app.pathUnit == null
      ? currentNodeUnit
      : Math.max(0, Math.min(Curriculum ? Curriculum.UNITS.length - 1 : 2, app.pathUnit));
    const unit = Curriculum ? Curriculum.UNITS[unitIndex] : { title: 'Foundation', tagline: 'Breath, SOVT, easy onset' };
    const states = Curriculum ? Curriculum.unitStates(path, unitIndex) : [];
    const progress = Curriculum ? Curriculum.progress(path) : { unitDone: 0, unitTotal: 6, xp: 0, streak: 0, restDays: 0, complete: false };
    hudPathStates = states;

    pathStones.forEach((stone, i) => {
      const state = states[i];
      const visible = !!state;
      stone.root.visible = visible;
      stone.glyph.sprite.visible = visible;
      stone.hit.visible = visible;
      if (visible) paintPathStone(i, state.state, state.index);
    });
    pathLinks.forEach((link, i) => {
      const visible = i < states.length - 1;
      link.line.visible = visible;
      link.arrow.visible = visible;
      link.beads.forEach((bead) => { bead.visible = visible; });
      const reached = states[i] && states[i].state === 'done';
      link.mat.color.setHex(reached ? 0x79d8d2 : 0xff58bb);
      link.mat.opacity = reached ? 0.92 : 0.62;
      link.arrowMat.color.setHex(reached ? 0x79d8d2 : 0xff58bb);
      link.beadMat.color.setHex(reached ? 0x79d8d2 : 0xff58bb);
    });
    pathUnitDots.forEach((dot) => { dot.hit.visible = !hudPathCollapsed; });
    paintPathUnitDots(unitIndex);

    const done = states.filter((state) => state.state === 'done').length;
    paintPathHeader(unitIndex, unit, done, states.length);
    paintPathMeta(path, progress, highContrast);
    const currentState = states.find((state) => state.state === 'current');
    const focusState = currentState || states.find((state) => state.state === 'open') || states[0] || null;
    const completed = path.nodeIndex >= total;
    hudSculptHeaderData = {
      unit: unitIndex + 1,
      unitCount: Curriculum ? Curriculum.UNITS.length : 3,
      title: String(unit.title || '').toUpperCase(),
      done: done,
      count: states.length,
      xp: progress.xp || 0,
      days: path.streak || 0,
      rest: progress.restDays || 0,
      lesson: focusState ? String(focusState.lesson.title || '') : '',
      lessonState: completed ? 'COMPLETE' : (currentState ? 'CURRENT' : 'VIEW'),
      node: focusState ? focusState.localIndex + 1 : 0,
      total: total,
      complete: completed
    };

    paintPathLesson(currentState);
    pathComplete.sprite.visible = completed;
    if (completed) {
      const g = pathComplete.ctx;
      g.clearRect(0, 0, pathComplete.canvas.width, pathComplete.canvas.height);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 24px ui-monospace, Menlo, monospace';
      g.fillStyle = '#79d8d2';
      g.fillText('COMPLETE · TAP A STONE TO REVIEW', pathComplete.canvas.width / 2, 34);
      pathComplete.texture.needsUpdate = true;
    }

    paintPathRail(states);
    renderPathA11y(path, states, unit, progress);
    hideLegacyPathCore();
  }

  function renderPathA11y(path, states, unit, progress) {
    if (!pathSummary || !pathNodeList || !states || !states.length) return;
    const allStates = Curriculum ? Curriculum.allStates(path) : states;
    const streak = path.streak || 0;
    const rest = path.restDays || 0;
    const unitDone = states.filter((state) => state.state === 'done').length;
    const summary = 'Voice path. ' + unit.title + ' unit, ' + states.length + ' nodes. ' +
      unitDone + ' of ' + states.length + ' lessons complete in this unit. ' +
      (path.xp || 0) + ' XP. ' + streak + (streak === 1 ? ' day streak. ' : ' day streak. ') +
      rest + ' of 2 rest days available.' +
      (hudPathCollapsed ? ' The voice path is folded; the full 19-node list is still available.' : ' All 19 nodes are listed.');
    if (pathSummary.textContent !== summary) pathSummary.textContent = summary;

    const signature = allStates.map((state) => [state.index, state.lesson.id, state.state].join(':')).join('|') + '|' + hudPathCollapsed;
    if (pathNodeList.dataset.signature === signature) return;
    pathNodeList.dataset.signature = signature;

    const focusedIndex = document.activeElement && pathNodeList.contains(document.activeElement)
      ? document.activeElement.dataset.pathIndex
      : null;
    const fragment = document.createDocumentFragment();
    allStates.forEach((state) => {
      const lesson = state.lesson;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.pathIndex = String(state.index);
      button.dataset.pathUnit = String(state.unitIndex);
      button.textContent = (state.index + 1) + '. ' + lesson.title;
      button.setAttribute(
        'aria-label',
        'Node ' + (state.index + 1) + ', ' + lesson.title + ', ' + state.state +
          (state.state === 'current' ? ', current lesson' : '') + '. ' +
          (state.state === 'locked' ? 'Locked until the current node is cleared.' : 'Open this lesson.')
      );
      if (state.state === 'current') button.setAttribute('aria-current', 'step');
      button.addEventListener('click', () => {
        app.pathUnit = state.unitIndex;
        handlePathNode(state.index);
      });
      fragment.appendChild(button);
    });
    pathNodeList.replaceChildren(fragment);
    if (focusedIndex) {
      const restored = pathNodeList.querySelector('[data-path-index="' + focusedIndex + '"]');
      if (restored) restored.focus({ preventScroll: true });
    }
  }

  // --- D2. 3D HUD PROP: the horned ledger eye ---
  const hudPropsGroup = new THREE.Group();
  hudPropsGroup.visible = false;
  camera.add(hudPropsGroup);

  const MANUAL_SCALE = 1.0;
  const hudManualGroup = new THREE.Group();
  // The eye and its label sit at the cassette's vertical midpoint. The whole
  // left transport spine was lowered below the timer, so the eye follows it.
  hudManualGroup.position.set(0, -0.005, 0.012);
  hudManualGroup.rotation.set(0.04, -0.10, 0);
  hudManualGroup.scale.setScalar(MANUAL_SCALE);
  hudPropsGroup.add(hudManualGroup);

  const manualWireMat = new THREE.MeshBasicMaterial({
    color: 0x79d8d2,
    wireframe: true,
    transparent: true,
    opacity: 0.34,
    toneMapped: false
  });
  const manualMintMat = new THREE.MeshBasicMaterial({
    color: 0x79d8d2,
    transparent: true,
    opacity: 0.72,
    toneMapped: false
  });
  const manualHeadGroup = new THREE.Group();
  hudManualGroup.add(manualHeadGroup);

  // A single soft eyeball in a dark instrument plate, with two crooked cat
  // horns and a wire lash. It is the field manual's door, not a second mode.
  const eyePlateMat = flatMat(0x120a1b, { roughness: 0.46, metalness: 0.18 });
  const eyeScleraMat = new THREE.MeshStandardMaterial({
    color: 0x9a90b8,
    roughness: 0.52,
    metalness: 0.05,
    flatShading: true,
    emissive: 0x161222,
    emissiveIntensity: 0.08
  });
  const eyeIrisMat = new THREE.MeshBasicMaterial({ color: 0x62bdb9, toneMapped: false });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x08050f, toneMapped: false });
  const eyeSparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const eyeHornMat = flatMat(0x291733, { roughness: 0.38, metalness: 0.16 });
  const eyeHornRimMat = new THREE.MeshBasicMaterial({
    color: 0xff58bb,
    transparent: true,
    opacity: 0.62,
    toneMapped: false
  });

  // The manual door shares the path's recessed hex language: a six-sided
  // socket, a rose lip, and a quieter inner groove around the living eye.
  const eyePlateGeo = new THREE.CylinderGeometry(0.112, 0.120, 0.020, 6);
  eyePlateGeo.rotateY(Math.PI / 6);
  const eyePlate = new THREE.Mesh(eyePlateGeo, eyePlateMat);
  eyePlate.rotation.x = Math.PI / 2;
  eyePlate.position.z = -0.030;
  manualHeadGroup.add(eyePlate);

  const eyeHexRim = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.0034, 3, 6), eyeHornRimMat);
  eyeHexRim.position.z = -0.020;
  eyeHexRim.rotation.z = Math.PI / 6;
  manualHeadGroup.add(eyeHexRim);

  const eyeHexGroove = new THREE.Mesh(new THREE.TorusGeometry(0.099, 0.0018, 3, 6), manualMintMat);
  eyeHexGroove.position.z = -0.019;
  eyeHexGroove.rotation.z = Math.PI / 6;
  manualHeadGroup.add(eyeHexGroove);

  const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 7), eyeScleraMat);
  eyeBall.scale.set(1.22, 0.78, 0.55);
  eyeBall.position.z = 0.012;
  manualHeadGroup.add(eyeBall);

  const eyeIris = new THREE.Mesh(new THREE.CircleGeometry(0.0355, 12), eyeIrisMat);
  eyeIris.position.set(0, 0, 0.0545);
  manualHeadGroup.add(eyeIris);
  const eyePupil = new THREE.Mesh(new THREE.CircleGeometry(0.0142, 10), eyePupilMat);
  eyePupil.position.set(0, 0, 0.0575);
  manualHeadGroup.add(eyePupil);
  const eyeSpark = new THREE.Mesh(new THREE.CircleGeometry(0.0056, 10), eyeSparkMat);
  eyeSpark.position.set(-0.010, 0.010, 0.0595);
  manualHeadGroup.add(eyeSpark);

  const eyeLid = new THREE.Mesh(
    new THREE.TorusGeometry(0.091, 0.0085, 4, 20, Math.PI * 0.94),
    eyeHornMat
  );
  eyeLid.position.z = 0.041;
  eyeLid.rotation.z = 0.03;
  manualHeadGroup.add(eyeLid);
  const eyeLash = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.0024, 3, 18, Math.PI * 0.82), manualWireMat);
  eyeLash.position.z = 0.044;
  eyeLash.rotation.z = 0.10;
  manualHeadGroup.add(eyeLash);

  const eyeHorns = [];
  [-1, 1].forEach((side) => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.148, 5), eyeHornMat);
    horn.position.set(side * 0.074, 0.084, 0.006);
    horn.rotation.z = -side * 0.55;
    horn.rotation.x = -0.10;
    manualHeadGroup.add(horn);

    const hornInner = new THREE.Mesh(new THREE.ConeGeometry(0.0125, 0.088, 4), eyeHornRimMat);
    hornInner.position.set(side * 0.082, 0.090, 0.021);
    hornInner.rotation.z = -side * 0.55;
    hornInner.rotation.x = -0.10;
    manualHeadGroup.add(hornInner);

    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.014, 0), eyeHornRimMat);
    tip.position.set(side * 0.126, 0.158, 0.010);
    manualHeadGroup.add(tip);
    eyeHorns.push(horn);
  });

  // A compact diegetic tag, borrowed from the floating plaque primitive:
  // a title line and a live state line, kept transparent until its instrument
  // is touched. Nothing here is permanent chrome.
  function hudTagSprite(worldWidth) {
    return hudTextSprite(340, 84, worldWidth);
  }
  function paintHudTag(tag, title, detail, color) {
    if (!tag || (tag.labelTitle === title && tag.labelDetail === detail && tag.labelColor === color)) return;
    const g = tag.ctx;
    const W = tag.canvas.width;
    const H = tag.canvas.height;
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#07030d';
    g.shadowOffsetX = 3;
    g.shadowOffsetY = 3;
    g.shadowBlur = 0;
    g.font = '700 30px "Pixelify Sans", "SF Mono", ui-monospace, Menlo, monospace';
    g.fillStyle = color;
    g.fillText(title, W / 2, 30);
    g.font = '700 17px "SF Mono", ui-monospace, Menlo, monospace';
    g.fillStyle = '#d9c0d8';
    g.fillText(detail, W / 2, 62);
    g.shadowColor = 'transparent';
    tag.labelTitle = title;
    tag.labelDetail = detail;
    tag.labelColor = color;
    tag.texture.needsUpdate = true;
  }
  function fadeHudTag(tag, on, dt, reduce) {
    if (!tag) return;
    const target = on ? 1 : 0;
    tag.sprite.material.opacity = reduce
      ? target
      : THREE.MathUtils.lerp(tag.sprite.material.opacity, target, dt * 10);
    tag.sprite.visible = tag.sprite.material.opacity > 0.01;
  }

  const eyeLabel = hudTagSprite(0.20);
  eyeLabel.sprite.position.set(0, -0.098, 0.048);
  function paintEyeLabel() {
    paintHudTag(eyeLabel, 'LEDGER', 'TRACKING', '#79d8d2');
  }
  paintEyeLabel();
  eyeLabel.sprite.material.opacity = 0;
  eyeLabel.sprite.visible = false;
  hudManualGroup.add(eyeLabel.sprite);

  const manualGlow = new THREE.PointLight(0xff58bb, 0.14, 1.1, 2);
  manualGlow.position.set(0, 0.01, 0.15);
  hudManualGroup.add(manualGlow);

  const manualGlyphs = [];
  ['Hz', 'F2', '✦', '~'].forEach((glyph, i) => {
    const sprite = createAsciiSprite(glyph, i % 2 ? '#79d8d2' : '#ff9ad8', 0.055);
    sprite.visible = false;
    sprite.userData.phase = i / 4;
    hudManualGroup.add(sprite);
    manualGlyphs.push(sprite);
  });

  const manualHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.24, 0.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  manualHit.position.z = 0.02;
  hudManualGroup.add(manualHit);
  makeInteractive(manualHit, 'obj_book');

  // The cassette is the little tape deck under the transport buttons.
  const hudCassGroup = new THREE.Group();
  hudCassGroup.position.set(0, -0.174, 0);
  hudCassGroup.rotation.set(0.10, -0.10, 0.015);

  const cassCanvas = document.createElement('canvas');
  cassCanvas.width = 192; cassCanvas.height = 112;
  const cassCtx = cassCanvas.getContext('2d');
  const cassTex = new THREE.CanvasTexture(cassCanvas);

  function paintCassetteLabel(tr) {
    cassCtx.fillStyle = '#0c0714';
    cassCtx.fillRect(0, 0, 192, 112);
    const hex = '#' + tr.color.toString(16).padStart(6, '0');
    cassCtx.fillStyle = hex;
    cassCtx.fillRect(0, 0, 192, 4);
    cassCtx.strokeStyle = hex;
    cassCtx.lineWidth = 1.5;
    cassCtx.strokeRect(7, 12, 178, 92);
    cassCtx.fillStyle = '#f6dcef';
    cassCtx.font = 'bold 17px "SF Mono", monospace';
    cassCtx.fillText(`SIDE A · ${tr.short}`, 15, 32);
    cassCtx.fillStyle = '#07030d';
    cassCtx.fillRect(32, 46, 128, 42);
    cassCtx.strokeStyle = 'rgba(255, 88, 187, 0.4)';
    cassCtx.lineWidth = 1;
    cassCtx.strokeRect(32.5, 46.5, 127, 41);
    cassTex.needsUpdate = true;
  }
  paintCassetteLabel(TRACKS[app.trackId]);

  const cassBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.135, 0.032), flatMat(0x1a0f2a, { roughness: 0.45 }));
  const cassTrapezoid = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.026, 0.038), flatMat(0x09040f, { roughness: 0.5 }));
  cassTrapezoid.position.set(0, -0.056, 0);
  const cassSticker = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.112), new THREE.MeshBasicMaterial({ map: cassTex, toneMapped: false }));
  cassSticker.position.z = 0.0175;
  hudCassGroup.add(cassBody, cassTrapezoid, cassSticker);

  const cassReels = [];
  [-0.042, 0.042].forEach((rx) => {
    const reel = new THREE.Group();
    reel.position.set(rx, -0.012, 0.020);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 6), flatMat(0xff9ad8, { emissive: 0x7a234d, emissiveIntensity: 0.4, roughness: 0.4 }));
    hub.rotation.x = Math.PI / 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.010, 6), flatMat(0x07030d));
    hole.rotation.x = Math.PI / 2;
    reel.add(hub, hole);
    hudCassGroup.add(reel);
    cassReels.push(reel);
  });

  const cassSparkChars = ['✦', '♪', '·'];
  const hudCassSparks = cassSparkChars.map((glyph, i) => {
    const sp = createAsciiSprite(glyph, i === 1 ? '#ff9ad8' : '#79d8d2', 0.055);
    sp.visible = false;
    sp.userData.angle = (i / cassSparkChars.length) * Math.PI * 2;
    hudCassGroup.add(sp);
    return sp;
  });

  const cassHit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.17, 0.10), new THREE.MeshBasicMaterial({ visible: false }));
  hudCassGroup.add(cassHit);
  makeInteractive(cassHit, 'obj_cassette');

  // 2b. THE TAKE KEY with the cassette docked underneath. The horned eye owns
  // the left-hand instrument slot now, so there is no second mode button.
  const hudControlsGroup = new THREE.Group();
  hudControlsGroup.visible = false;
  hudControlsGroup.rotation.set(0.06, -0.08, 0.012);
  camera.add(hudControlsGroup);
  hudControlsGroup.add(hudCassGroup);

  function buildHudButton(color, x) {
    const group = new THREE.Group();
    group.position.set(x, 0, 0);
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.061, 0.061, 0.016, 12),
      new THREE.MeshBasicMaterial({ color: 0x1a1025, toneMapped: false })
    );
    bezel.rotation.x = Math.PI / 2;
    bezel.position.z = 0.016;

    const keyMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0515, 0.0515, 0.024, 12), keyMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.033;
    cap.castShadow = true;

    const glow = new THREE.Mesh(
      new THREE.TorusGeometry(0.0615, 0.0044, 4, 14),
      new THREE.MeshBasicMaterial({ color: 0xff5f7e, transparent: true, opacity: 0.56, toneMapped: false })
    );
    glow.position.z = 0.026;

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.0675, 0.0028, 4, 14),
      new THREE.MeshBasicMaterial({ color: 0xff3f6a, transparent: true, opacity: 0.8, toneMapped: false })
    );
    halo.position.z = 0.018;

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.0545, 0.0032, 4, 14),
      new THREE.MeshBasicMaterial({ color: 0xff6b8a, transparent: true, opacity: 0.98, toneMapped: false })
    );
    rim.position.z = 0.046;

    const iconMat = new THREE.MeshBasicMaterial({ color: 0x0d0919, toneMapped: false });
    const icon = new THREE.Mesh(new THREE.CircleGeometry(0.0145, 20), iconMat);
    icon.position.z = 0.0468;

    group.add(halo, bezel, cap, glow, rim, icon);
    hudControlsGroup.add(group);
    return { group, cap, mat: keyMat, glow, rim };
  }

  // The record key sits on the cassette's centerline, making one vertical
  // transport spine; the eye is deliberately tucked lower-left of it. The
  // key and tape were lowered together so the timer gets a clean 14px gap
  // without breaking the record-over-cassette alignment.
  const HUD_BUTTON_X = 0;
  const hudTake = buildHudButton(0xff5f78, HUD_BUTTON_X);
  hudTake.group.position.y = -0.026;
  hudTake.group.scale.setScalar(1.12);
  makeInteractive(hudTake.cap, 'obj_record');

  const takeLabel = hudTagSprite(0.20);
  takeLabel.sprite.position.set(0, 0.082, 0.04);
  takeLabel.sprite.material.opacity = 0;
  takeLabel.sprite.visible = false;
  hudControlsGroup.add(takeLabel.sprite);
  paintHudTag(takeLabel, 'RECORD', 'STANDBY', '#ff9ad8');

  const tapeLabel = hudTagSprite(0.20);
  tapeLabel.sprite.position.set(0, -0.259, 0.04);
  tapeLabel.sprite.material.opacity = 0;
  tapeLabel.sprite.visible = false;
  hudControlsGroup.add(tapeLabel.sprite);
  paintHudTag(tapeLabel, 'SIDE A · ' + TRACKS[app.trackId].short, 'PAUSED', '#d9a3d2');

  // The HUD instruments are the only meshes that run the PSX pass. Bell and
  // the parlor keep their original shaders.
  applyPsxToHud(hudControlsGroup);
  applyPsxToHud(hudPropsGroup);
  applyPsxToHud(hudRightGroup);

  // The new recessed low-poly tiles and tablets replace the old left cluster
  // and the path heading. The accessible DOM controls remain the source of
  // truth; this camera-mounted layer is the visual instrument panel.
  if (window.BellHudSculpt) {
    hudSculpt = window.BellHudSculpt.createHudSculpt({ camera, makeInteractive });
    hudControlsGroup.visible = false;
    hudManualGroup.visible = false;
    pathHeader.sprite.visible = false;
    pathMeta.sprite.visible = false;
    document.body.classList.add('sculpt-hud');

    // Hidden old hit surfaces must not keep intercepting pointer presses in
    // the empty air where the previous eye/key/cassette used to sit.
    for (let i = interactables.length - 1; i >= 0; i -= 1) {
      const key = interactables[i] && interactables[i].userData
        ? interactables[i].userData.interactKey
        : null;
      const legacyTile = key === 'obj_record' || key === 'obj_cassette' || key === 'obj_book';
      const legacyPathNode = key && key.indexOf('path_node_') === 0;
      const legacyPathUnit = key && key.indexOf('path_unit_') === 0;
      if ((legacyTile || legacyPathNode || legacyPathUnit) && !interactables[i].userData.sculpt) {
        interactables.splice(i, 1);
      }
    }
    hideLegacyPathCore();
    // Detach the retired floating unit dots entirely; the mission tablet's
    // own pips are now the only unit switch.
    pathUnitDots.forEach((dot) => {
      if (dot.sprite.parent) dot.sprite.parent.remove(dot.sprite);
      if (dot.hit.parent) dot.hit.parent.remove(dot.hit);
    });
    hudPathExpandedGroup.visible = false;
    hudPathRailGroup.visible = false;
    if (hudPathToggleHit.parent) hudPathToggleHit.parent.remove(hudPathToggleHit);
    const staleToggleAt = interactables.indexOf(hudPathToggleHit);
    if (staleToggleAt !== -1) interactables.splice(staleToggleAt, 1);
    applyRoomSnap(roomGroup, catRoot);
  }

  function positionHudElements() {
    const dist = 2.2;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * dist;
    const halfW = halfH * camera.aspect;
    const padX = Math.min(0.20, halfW * 0.24);
    const padY = Math.min(0.18, halfH * 0.25);
    // The eye, the take key and the tape sit in one left-hand row; the path
    // stones own the right edge. Both edges give Bell a little more stage.
    const qx = -halfW * 0.545;
    // At the 900 x 620 minimum, the record cluster needs extra air below the
    // TAKE 0:00 readout; camera guard alone leaves the disc under the text.
    const shortStage = window.innerHeight < 700 ? -0.16 : 0;
    hudControlsGroup.position.set(qx, halfH - padY - 0.175 + shortStage, -dist);
    // The eye sits under the voice readout, clear of the deck above and the
    // tape/transport row to its right. It shrinks with the window instead of
    // clipping at the 900 x 620 minimum.
    hudPropsGroup.position.set(qx - 0.22, halfH * 0.1935, -dist);
    hudPropsGroup.scale.setScalar(0.8 * Math.min(0.92, halfW * 0.80));
    hudPathHomeX = halfW - Math.min(0.46, halfW * 0.42);
    hudRightGroup.position.set(
      hudPathHomeX + PATH_COLLAPSE_SHIFT * app.pathCollapseT,
      halfH - padY - 0.205,
      -dist
    );
    // The sill and the console are DOM; the path lives in 3D. A slightly
    // coarser snap grid keeps the HUD chunky without moving the room.
    const size = new THREE.Vector2();
    renderer.getSize(size);
    psxUniforms.res.value.set(
      Math.max(240, Math.round(size.x / 2.25)),
      Math.max(160, Math.round(size.y / 2.25))
    );
  }

  /* =========================================================================
     8b. BELL V2  -  a cute low-poly TV-head catgirl.
     This is a deliberate replacement for the old head/body prototype. The old
     catRoot remains in the file for compatibility, but every visual child is
     hidden below once the new character is built.
  ========================================================================= */
  const B2 = {
    cream: 0x65545a,
    creamLight: 0x806a6b,
    creamShade: 0x3f3036,
    hair: 0x1d1029,
    hairHi: 0x6d2f70,
    hairDeep: 0x0b0612,
    plum: 0x241329,
    plumLight: 0x3a1f3f,
    rose: 0x4a1735,
    pink: 0xb32f6b,
    pinkDeep: 0x701d43,
    neon: 0xff5fbd,
    teal: 0xa9efe2,
    skin: 0xd4c4d2,
    screen: 0x100818
  };

  function b2Mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      flatShading: opts.flat === true,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.66,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.03,
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity || 0,
      side: opts.side || THREE.FrontSide
    });
  }

  function b2Extrude(shape, depth, material, opts = {}) {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: opts.bevel !== false,
      bevelThickness: opts.bevelThickness || 0.006,
      bevelSize: opts.bevelSize || 0.004,
      bevelSegments: opts.bevelSegments || 1,
      curveSegments: opts.curveSegments || 4
    });
    if (opts.center) geo.center();
    return new THREE.Mesh(geo, material);
  }

  function b2Shape(points) {
    const shape = new THREE.Shape();
    points.forEach(([x, y], i) => {
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();
    return shape;
  }

  // Two folded loops and a knot, extruded flat like the still's paper bow.
  function makeB2Bow(span, height, depth) {
    const group = new THREE.Group();
    const half = [
      [0.03, 0.14], [-0.50, 0.48], [-0.98, 0.12],
      [-0.72, -0.30], [-0.18, -0.28], [0.03, -0.12]
    ];
    for (const side of [-1, 1]) {
      const pts = half.map(([x, y]) => [x * side * span, y * height]);
      if (side > 0) pts.reverse();
      const loop = b2Extrude(b2Shape(pts), depth, b2BowMat, {
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 1
      });
      group.add(loop);
    }
    const knotRadius = Math.min(span * 0.32, 0.030);
    const knot = new THREE.Mesh(new THREE.CylinderGeometry(knotRadius, knotRadius, 0.012, 6), b2BowDeepMat);
    knot.rotation.x = Math.PI / 2;
    knot.position.z = depth + 0.010;
    group.add(knot);
    return group;
  }

  function b2Bone(parent, a, b, r1, r2, material) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 7), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const b2HairMat = b2Mat(B2.hair, { flat: true, roughness: 0.52, emissive: 0x0b0912, emissiveIntensity: 0.20 });
  const b2HairHiMat = b2Mat(B2.hairHi, { flat: true, roughness: 0.47, emissive: 0x3a1038, emissiveIntensity: 0.45 });
  const b2HairDeepMat = b2Mat(B2.hairDeep, { flat: true, roughness: 0.62 });
  const b2CreamMat = b2Mat(B2.cream, { roughness: 0.60, metalness: 0.02, flat: true });
  const b2CreamLightMat = b2Mat(B2.creamLight, { roughness: 0.56, flat: true });
  const b2CreamShadeMat = b2Mat(B2.creamShade, { roughness: 0.62, flat: true });
  const b2BowMat = b2Mat(0xa53267, { roughness: 0.50, flat: true, emissive: 0x3c0f26, emissiveIntensity: 0.26, side: THREE.DoubleSide });
  const b2BowDeepMat = b2Mat(0x5c1737, { roughness: 0.56, flat: true, emissive: 0x220913, emissiveIntensity: 0.20, side: THREE.DoubleSide });
  const b2BezelMat = b2Mat(B2.plum, { roughness: 0.34, metalness: 0.12 });
  const b2PinkMat = b2Mat(B2.rose, { roughness: 0.62, emissive: 0x2c121d, emissiveIntensity: 0.18 });
  const b2PinkLightMat = b2Mat(B2.pink, { roughness: 0.56, emissive: 0x3a1a25, emissiveIntensity: 0.14 });
  const b2PinkDeepMat = b2Mat(B2.pinkDeep, { roughness: 0.54 });
  const b2PlumMat = b2Mat(B2.plum, { roughness: 0.58 });
  const b2PlumLightMat = b2Mat(B2.plumLight, { roughness: 0.54 });
  const b2TealMat = b2Mat(B2.teal, { roughness: 0.35, emissive: 0x2e6f67, emissiveIntensity: 0.35 });
  const b2SkinMat = b2Mat(B2.skin, { roughness: 0.72 });
  const b2DressMat = b2Mat(B2.rose, { roughness: 0.56, emissive: 0x240c20, emissiveIntensity: 0.24 });
  const b2AccentMat = b2Mat(B2.pink, { roughness: 0.44, emissive: 0x7a1e4b, emissiveIntensity: 0.38 });
  const b2NeonMat = b2Mat(B2.neon, { roughness: 0.28, emissive: 0xb62c78, emissiveIntensity: 0.95 });
  const b2NeonBasicMat = new THREE.MeshBasicMaterial({ color: B2.neon, toneMapped: false });

  const bellV2 = new THREE.Group();
  bellV2.position.set(0, 0, 0);
  bellV2.rotation.y = -0.10;
  catRoot.add(bellV2);

  // --- Tail, behind the body ------------------------------------------------
  const bellV2Tail = new THREE.Group();
  bellV2Tail.position.set(-0.16, 0.38, -0.08);
  bellV2.add(bellV2Tail);
  const tailPts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.15, -0.04, -0.010),
    new THREE.Vector3(-0.28, 0.00, 0.025),
    new THREE.Vector3(-0.38, 0.10, 0.060),
    new THREE.Vector3(-0.37, 0.19, 0.075)
  ];
  for (let i = 0; i < tailPts.length - 1; i++) {
    b2Bone(bellV2Tail, tailPts[i], tailPts[i + 1], 0.007, 0.006, b2HairDeepMat);
    b2Bone(bellV2Tail, tailPts[i], tailPts[i + 1], 0.015, 0.011, b2NeonBasicMat);
    const a = tailPts[i];
    const b = tailPts[i + 1];
    const mid = new THREE.Vector3().lerpVectors(a, b, 0.52);
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.084 - i * 0.007, 0.011, 0.011), b2HairDeepMat);
    rung.position.copy(mid);
    rung.rotation.z = 0.35 + i * 0.23;
    bellV2Tail.add(rung);
  }
  const tailTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), b2NeonBasicMat);
  tailTip.position.copy(tailPts[tailPts.length - 1]);
  bellV2Tail.add(tailTip);

  // --- Legs and striped stockings ------------------------------------------
  const bellV2Legs = [];
  [-1, 1].forEach((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.085, 0.02, side < 0 ? -0.005 : 0.035);
    bellV2.add(leg);
    for (let i = 0; i < 6; i++) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.050 - i * 0.0015, 0.052 - i * 0.0015, 0.039, 8),
        i % 2 === 0 ? b2AccentMat : b2HairDeepMat
      );
      band.position.y = 0.220 - i * 0.039;
      leg.add(band);
    }
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.073, 7, 5), b2PlumMat);
    shoe.position.set(0, 0.018, 0.035);
    shoe.scale.set(0.92, 0.50, 1.35);
    leg.add(shoe);
    const shoeStrap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, 0.035), b2PinkLightMat);
    shoeStrap.position.set(0, 0.065, 0.05);
    leg.add(shoeStrap);
    bellV2Legs.push(leg);
  });

  // --- Short flared skirt, corset and blouse --------------------------------
  const bellV2SkirtMat = b2Mat(0x21101c, { roughness: 0.64 });
  const bellV2SkirtStripeMat = b2Mat(0x8f2a59, { roughness: 0.56, emissive: 0x260916, emissiveIntensity: 0.22 });
  for (let i = 0; i < 12; i++) {
    const panel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.268, 0.19, 2, 1, true, i * Math.PI / 6, Math.PI / 6),
      i % 2 === 0 ? bellV2SkirtStripeMat : bellV2SkirtMat
    );
    panel.position.set(0, 0.345, 0);
    bellV2.add(panel);
  }
  const bellV2SkirtHem = new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.271, 0.022, 10, 1, true), b2AccentMat);
  bellV2SkirtHem.position.set(0, 0.250, 0);
  bellV2.add(bellV2SkirtHem);
  // A second, shorter pink overskirt gives the silhouette a readable petal edge.
  const bellV2Overskirt = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.230, 0.095, 10, 1, true), b2PinkDeepMat);
  bellV2Overskirt.position.set(0, 0.397, 0);
  bellV2.add(bellV2Overskirt);
  const bellV2SkirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.231, 0.0045, 4, 20), b2NeonBasicMat);
  bellV2SkirtTrim.position.set(0, 0.350, 0);
  bellV2SkirtTrim.rotation.x = Math.PI / 2;
  bellV2.add(bellV2SkirtTrim);

  const bellV2Waist = new THREE.Mesh(new THREE.CylinderGeometry(0.124, 0.157, 0.155, 8), b2PlumMat);
  bellV2Waist.position.set(0, 0.482, 0);
  bellV2.add(bellV2Waist);
  const bellV2WaistBand = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.160, 0.025, 8, 1, true), b2PinkDeepMat);
  bellV2WaistBand.position.set(0, 0.446, 0);
  bellV2.add(bellV2WaistBand);
  for (let i = 0; i < 3; i++) {
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.010, 6, 4), b2CreamLightMat);
    button.position.set(0, 0.515 - i * 0.038, 0.147);
    bellV2.add(button);
  }

  const bellV2Blouse = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.205, 8), b2DressMat);
  bellV2Blouse.position.set(0, 0.625, 0);
  bellV2.add(bellV2Blouse);
  const bellV2Collar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.142, 0.040, 8), b2PlumLightMat);
  bellV2Collar.position.set(0, 0.724, 0);
  bellV2.add(bellV2Collar);
  const bellV2Neck = new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.064, 0.085, 8), b2SkinMat);
  bellV2Neck.position.set(0, 0.735, 0);
  bellV2.add(bellV2Neck);

  // Pinafore straps + chest bow.
  [-0.075, 0.075].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.150, 0.018), b2PlumMat);
    strap.position.set(sx, 0.655, 0.126);
    strap.rotation.x = -0.06;
    bellV2.add(strap);
  });
  const chestBow = makeB2Bow(0.115, 0.115, 0.020);
  chestBow.position.set(0, 0.655, 0.185);
  const b2BowTailL = b2Extrude(b2Shape([[-0.045, 0.630], [-0.012, 0.630], [-0.030, 0.505], [-0.062, 0.545]]), 0.012, b2AccentMat, { bevel: false });
  b2BowTailL.position.z = 0.155;
  const b2BowTailR = b2Extrude(b2Shape([[0.012, 0.630], [0.045, 0.630], [0.062, 0.545], [0.030, 0.505]]), 0.012, b2AccentMat, { bevel: false });
  b2BowTailR.position.z = 0.155;
  bellV2.add(chestBow, b2BowTailL, b2BowTailR);

  // --- Arms: one hand on hip, one lifted near the screen --------------------
  const bellV2RightArm = new THREE.Group();
  bellV2.add(bellV2RightArm);
  const rightShoulder = new THREE.Vector3(0.175, 0.675, 0.070);
  const rightElbow = new THREE.Vector3(0.280, 0.555, 0.145);
  const rightWrist = new THREE.Vector3(0.312, 0.695, 0.255);
  b2Bone(bellV2RightArm, rightShoulder, rightElbow, 0.052, 0.044, b2DressMat);
  b2Bone(bellV2RightArm, rightElbow, rightWrist, 0.042, 0.033, b2SkinMat);
  const b2RightPuff = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), b2DressMat);
  b2RightPuff.position.copy(rightShoulder); bellV2RightArm.add(b2RightPuff);
  const b2RightCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.049, 0.032, 8), b2CreamLightMat);
  b2RightCuff.position.lerpVectors(rightElbow, rightWrist, 0.82);
  b2RightCuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(rightWrist, rightElbow).normalize());
  bellV2RightArm.add(b2RightCuff);
  const b2RightPaw = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), b2SkinMat);
  b2RightPaw.position.copy(rightWrist); b2RightPaw.scale.set(1, 0.90, 0.86);
  bellV2RightArm.add(b2RightPaw);

  // The raised hand is holding a little faceted vocal mic, matching the
  // concept's hand-held instrument silhouette.
  const b2Mic = new THREE.Group();
  b2Mic.position.copy(rightWrist);
  b2Mic.position.x += 0.045;
  b2Mic.position.y += 0.012;
  b2Mic.position.z += 0.025;
  b2Mic.rotation.z = -0.22;
  const micHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.025, 0.195, 6), b2HairDeepMat);
  micHandle.position.y = 0.062;
  const micHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.070, 0), b2CreamLightMat);
  micHead.position.y = 0.182;
  micHead.scale.set(1, 1.12, 0.92);
  const micRing = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.0055, 4, 10), b2NeonBasicMat);
  micRing.position.y = 0.146;
  micRing.rotation.x = Math.PI / 2;
  const micPin = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.030, 0.012), b2NeonBasicMat);
  micPin.position.set(0, 0.112, 0.055);
  const micBand = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.012, 10, 1, true), b2AccentMat);
  micBand.position.y = 0.182;
  const micGrip = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.004, 4, 8), b2AccentMat);
  micGrip.position.y = 0.028;
  micGrip.rotation.x = Math.PI / 2;
  const micGrille = [];
  [-0.022, 0, 0.022].forEach((gx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.044, 0.006), b2HairDeepMat);
    bar.position.set(gx, 0.182, 0.060);
    micGrille.push(bar);
  });
  b2Mic.add(micHandle, micHead, micRing, micPin, micBand, micGrip, ...micGrille);
  bellV2RightArm.add(b2Mic);

  const bellV2LeftArm = new THREE.Group();
  bellV2.add(bellV2LeftArm);
  const leftShoulder = new THREE.Vector3(-0.175, 0.675, 0.070);
  const leftElbow = new THREE.Vector3(-0.270, 0.550, 0.120);
  const leftWrist = new THREE.Vector3(-0.195, 0.430, 0.180);
  b2Bone(bellV2LeftArm, leftShoulder, leftElbow, 0.052, 0.044, b2DressMat);
  b2Bone(bellV2LeftArm, leftElbow, leftWrist, 0.042, 0.033, b2SkinMat);
  const b2LeftPuff = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), b2DressMat);
  b2LeftPuff.position.copy(leftShoulder); bellV2LeftArm.add(b2LeftPuff);
  const b2LeftCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.049, 0.032, 8), b2CreamLightMat);
  b2LeftCuff.position.lerpVectors(leftElbow, leftWrist, 0.82);
  b2LeftCuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(leftWrist, leftElbow).normalize());
  bellV2LeftArm.add(b2LeftCuff);
  const b2LeftPaw = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), b2SkinMat);
  b2LeftPaw.position.copy(leftWrist); b2LeftPaw.scale.set(1, 0.90, 0.86);
  bellV2LeftArm.add(b2LeftPaw);

  // --- Head ----------------------------------------------------------------
  const bellV2Head = new THREE.Group();
  bellV2Head.position.set(0, 0.950, 0);
  bellV2Head.rotation.set(0.0, 0.055, -0.030);
  bellV2.add(bellV2Head);

  // No fringe, side locks or back hair: the still's silhouette is the monitor
  // casing, its cat ears and the little bow. Anything else hides the screen.

  // Casing, faceplate and deep screen well.
  const b2CasingGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.62, 0.545, 0.055), {
    depth: 0.280,
    bevelEnabled: true,
    bevelThickness: 0.020,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 12
  });
  b2CasingGeo.center();
  const bellV2Casing = new THREE.Mesh(b2CasingGeo, b2CreamMat);
  bellV2Casing.castShadow = true;
  bellV2Head.add(bellV2Casing);
  makeInteractive(bellV2Casing, 'obj_crt');

  const b2FaceplateGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.590, 0.515, 0.045), {
    depth: 0.020,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 12
  });
  b2FaceplateGeo.center();
  const bellV2Faceplate = new THREE.Mesh(b2FaceplateGeo, b2CreamLightMat);
  bellV2Faceplate.position.z = 0.166;
  bellV2Head.add(bellV2Faceplate);

  const b2BezelGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.488, 0.424, 0.035), {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 12
  });
  b2BezelGeo.center();
  const bellV2Bezel = new THREE.Mesh(b2BezelGeo, b2BezelMat);
  bellV2Bezel.position.z = 0.183;
  bellV2Head.add(bellV2Bezel);

  const b2ScreenCanvas = document.createElement('canvas');
  b2ScreenCanvas.width = 256;
  b2ScreenCanvas.height = 224;
  const b2ScreenCtx = b2ScreenCanvas.getContext('2d');
  b2ScreenCtx.imageSmoothingEnabled = false;
  const b2FaceCanvas = document.createElement('canvas');
  b2FaceCanvas.width = 64;
  b2FaceCanvas.height = 56;
  const b2FaceCtx = b2FaceCanvas.getContext('2d');
  b2FaceCtx.imageSmoothingEnabled = false;
  const b2ScreenTex = new THREE.CanvasTexture(b2ScreenCanvas);
  b2ScreenTex.magFilter = THREE.NearestFilter;
  b2ScreenTex.minFilter = THREE.NearestFilter;
  b2ScreenTex.generateMipmaps = false;
  const b2ScreenShape = roundedRectShape(0.462, 0.404, 0.020);
  const b2ScreenGeo = new THREE.ShapeGeometry(b2ScreenShape, 10);
  b2ScreenGeo.computeBoundingBox();
  const b2ScreenBox = b2ScreenGeo.boundingBox;
  const b2ScreenPos = b2ScreenGeo.attributes.position;
  const b2ScreenUv = b2ScreenGeo.attributes.uv;
  for (let i = 0; i < b2ScreenPos.count; i++) {
    const sx = b2ScreenPos.getX(i);
    const sy = b2ScreenPos.getY(i);
    b2ScreenUv.setXY(i,
      (sx - b2ScreenBox.min.x) / (b2ScreenBox.max.x - b2ScreenBox.min.x),
      (sy - b2ScreenBox.min.y) / (b2ScreenBox.max.y - b2ScreenBox.min.y)
    );
  }
  const bellV2Screen = new THREE.Mesh(
    b2ScreenGeo,
    new THREE.MeshBasicMaterial({ map: b2ScreenTex, toneMapped: false })
  );
  bellV2Screen.position.z = 0.206;
  bellV2Head.add(bellV2Screen);
  makeInteractive(bellV2Screen, 'obj_crt');

  // Long neon whiskers break out of the glass, like the concept's glowing
  // edge marks. They are physical low-poly bars, not just painted texture.
  const bellV2Whiskers = [];
  [-1, 1].forEach((side) => {
    [
      { y: 0.030, length: 0.200, angle: 0.12, width: 0.0055 },
      { y: -0.018, length: 0.245, angle: 0.015, width: 0.0050 },
      { y: -0.064, length: 0.215, angle: -0.085, width: 0.0045 }
    ].forEach((w) => {
      const whisker = new THREE.Mesh(new THREE.ConeGeometry(w.width, w.length, 4), b2NeonBasicMat);
      whisker.position.set(
        side * (0.230 + Math.cos(w.angle) * w.length / 2),
        w.y + Math.sin(w.angle) * w.length / 2,
        0.232
      );
      whisker.rotation.z = -side * (Math.PI / 2 - w.angle);
      whisker.userData = { side, baseY: w.y, phase: Math.random() * Math.PI * 2 };
      bellV2Head.add(whisker);
      bellV2Whiskers.push(whisker);
    });
  });

  // Plain lower frame, like the still: no buttons or vents on the face.

  // Cat ears: flat black wedges with warm pink inners, not horns.
  const bellV2Ears = [];
  [-1, 1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.235, 0.205, 0.055);
    const base = side < 0 ? 0.22 : -0.22;
    pivot.rotation.z = base;
    const earShape = b2Shape(side < 0
      ? [[-0.150, 0], [0.125, 0], [0.030, 0.215]]
      : [[-0.125, 0], [0.150, 0], [-0.030, 0.215]]);
    const ear = b2Extrude(earShape, 0.032, b2HairMat, { bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1 });
    ear.castShadow = true;
    const innerShape = b2Shape(side < 0
      ? [[-0.056, 0.028], [0.044, 0.028], [0.008, 0.128]]
      : [[-0.044, 0.028], [0.056, 0.028], [-0.008, 0.128]]);
    const inner = b2Extrude(innerShape, 0.005, b2PinkMat, { bevel: false });
    inner.position.z = 0.034;
    pivot.add(ear, inner);
    bellV2Head.add(pivot);
    bellV2Ears.push({ pivot, base, side });
  });

  // The still's only ear jewellery is one star on the right ear.
  const earStarShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.034 : 0.015;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    if (i === 0) earStarShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else earStarShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  earStarShape.closePath();
  const earStar = b2Extrude(earStarShape, 0.010, b2AccentMat, { bevelThickness: 0.003, bevelSize: 0.002 });
  earStar.position.set(0.030, 0.090, 0.042);
  earStar.rotation.z = -0.18;
  bellV2Ears[1].pivot.add(earStar);

  const hairBow = makeB2Bow(0.082, 0.100, 0.018);
  hairBow.position.set(-0.255, 0.245, 0.198);
  hairBow.rotation.z = 0.22;
  bellV2Head.add(hairBow);

  // Two long antennae with glowing ball tips: the concept's signature toy-tech
  // silhouette cue, kept deliberately thin so they do not read as horns.
  const bellV2Antennae = [];
  [-1, 1].forEach((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.105, 0.245, 0.020);
    pivot.rotation.z = side === -1 ? 0.20 : -0.13;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.235, 5), b2NeonBasicMat);
    rod.position.y = 0.117;
    const tip = new THREE.Mesh(new THREE.IcosahedronGeometry(0.020, 0), b2NeonBasicMat);
    tip.position.y = 0.240;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0035, 4, 8), b2AccentMat);
    collar.position.y = 0.220;
    collar.rotation.x = Math.PI / 2;
    pivot.add(rod, tip, collar);
    bellV2Head.add(pivot);
    bellV2Antennae.push({ pivot, base: pivot.rotation.z, side });
  });

  const bellV2Glow = new THREE.PointLight(0xff5fc8, 0.78, 2.0, 2.0);
  bellV2Glow.position.set(0, -0.02, 0.30);
  bellV2Head.add(bellV2Glow);
  const bellV2Rim = new THREE.PointLight(0xff5fc8, 0.60, 4.2, 2.0);
  bellV2Rim.position.set(-1.10, 2.30, -1.10);
  scene.add(bellV2Rim);

  // Three-quarter stance: hips and feet break the front-on symmetry.
  bellV2Legs[0].rotation.z = 0.035;
  bellV2Legs[1].rotation.z = -0.045;
  bellV2Head.rotation.z = -0.035;

  // Retire the old prototype without removing its interaction/animation hooks.
  catRoot.children.forEach((child) => {
    if (child !== bellV2) child.visible = false;
  });
  bellV2.visible = false;

  /* -------------------------------------------------------------------------
     THE RIGGED BELL
     The supplied PSX shortstack now stands in the room. The old hand-built
     monitor figure stays in the file only for the state hooks the interface
     still reads; it is not drawn. The rig's CRT uses the live face texture,
     so every mood, vowel and recording pulse is the same instrument as before.
  ------------------------------------------------------------------------- */
  const bellRig = new window.BellRig();
  bellRig.root.scale.setScalar(0.64);
  bellRig.root.rotation.y = -0.06;
  bellRig.root.position.set(0.0, 0.0, 0.0);
  catRoot.add(bellRig.root);

  // Her wireframe antennae are the tallest thing in the rig. Measure that
  // point once and fit the staging height to the live viewport, so the crown
  // grazes the top of the room at every window size instead of drifting as
  // the camera guard changes the framing.
  const bellRigBounds = new THREE.Box3().setFromObject(bellRig.root);
  const BELL_TOP_LOCAL_Y = Math.max(0.2, bellRigBounds.max.y - catRoot.position.y) * BELL_SCALE;
  const stageFitCamera = new THREE.PerspectiveCamera(34, 1.5, 0.1, 60);
  function fitBellStage() {
    const rect = viewportFrame.getBoundingClientRect();
    const stageW = Math.max(1, rect.width);
    const stageH = Math.max(1, rect.height);
    stageFitCamera.fov = camera.fov;
    stageFitCamera.aspect = stageW / stageH;
    stageFitCamera.position.set(STUDIO_CAM_POS.x, STUDIO_CAM_POS.y, 4.58);
    stageFitCamera.lookAt(STUDIO_CAM_LOOK);
    stageFitCamera.updateProjectionMatrix();
    stageFitCamera.updateMatrixWorld(true);
    const ndcAtZero = new THREE.Vector3(0, 0, BELL_REST_Z).project(stageFitCamera).y;
    const ndcAtOne = new THREE.Vector3(0, 1, BELL_REST_Z).project(stageFitCamera).y;
    const targetNdc = 1 - (2 * BELL_TOP_INSET) / stageH;
    const topY = (targetNdc - ndcAtZero) / (ndcAtOne - ndcAtZero);
    BELL_REST_Y = topY - BELL_TOP_LOCAL_Y;
    if (app.hopDone) catRoot.position.y = BELL_REST_Y;
  }

  // Only the new body should answer pointer rays. The retired figure must not
  // steal clicks from the console or the room's hardware.
  for (let i = interactables.length - 1; i >= 0; i--) {
    let node = interactables[i];
    let insideCharacter = false;
    while (node) {
      if (node === catRoot) { insideCharacter = true; break; }
      node = node.parent;
    }
    if (insideCharacter) interactables.splice(i, 1);
  }
  bellRig.hitMeshes.head.forEach((mesh) => makeInteractive(mesh, 'obj_crt'));
  bellRig.hitMeshes.body.forEach((mesh) => makeInteractive(mesh, 'obj_cat'));

  function bellV2Mood(t) {
    const recording = app.phase === 'recording';
    const pulling = app.phase === 'pulling';
    const casting = app.phase === 'casting' || app.writingTimer > 0;
    const coachingFlat = app.phase === 'breakdown' && app.selectedWordIdx >= 0 && app.wordResults[app.selectedWordIdx]?.flat;
    const happy = (app.phase === 'breakdown' && app.selectedWordIdx === -1) || (app.reactTimer > 0 && app.reactEmote === 'happy');
    const shy = app.reactTimer > 0 && (app.reactEmote === 'shy' || app.reactEmote === 'blush');
    const doting = app.reactTimer > 0 && app.reactEmote === 'doting';
    const blink = !app.reduceMotion && ((t * 0.23) % 1) > 0.955;
    if (recording) return 'recording';
    if (pulling) return 'shy';
    if (doting) return 'heart';
    if (shy) return 'shy';
    if (casting || happy) return 'happy';
    if (coachingFlat) return 'flat';
    if (blink) return 'blink';
    return 'idle';
  }

  function drawBellV2Screen(t) {
    const g = b2ScreenCtx;
    const W = 256, H = 224;
    const mood = bellV2Mood(t);
    const recording = app.phase === 'recording';
    const talking = app.talkingTimer > 0;

    // The CRT is a dark indigo screen, not a light face panel.
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#160b24');
    bg.addColorStop(0.6, '#100718');
    bg.addColorStop(1, '#09040f');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const bloom = g.createRadialGradient(128, 112, 24, 128, 112, 160);
    bloom.addColorStop(0, 'rgba(255, 66, 177, 0.12)');
    bloom.addColorStop(0.55, 'rgba(128, 34, 103, 0.08)');
    bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = bloom;
    g.fillRect(0, 0, W, H);

    // Face expression firmware: ASCII masks sliced from the expression and
    // mouth reference sheets, placed once on the 64 x 56 face grid.
    const fg = b2FaceCtx;
    fg.clearRect(0, 0, 64, 56);
    const expression = mood === 'happy' ? 'wow'
      : mood === 'flat' ? 'lifeless'
      : mood === 'heart' ? 'love'
      : mood === 'shy' ? 'crying'
      : mood === 'recording' ? 'surprised'
      : mood === 'curious' ? 'confused'
      : mood === 'blink' ? 'blink'
      : 'normal';
    let mouthMode = 'omega';
    if (talking) mouthMode = BellFace.vowelFor(t, app.liveRms);
    else if (recording) mouthMode = app.liveRms > 0.08 ? 'open' : 'o';
    else if (mood === 'happy') mouthMode = 'smile';
    else if (mood === 'flat' || mood === 'blink') mouthMode = 'flat';
    else if (mood === 'heart') mouthMode = 'smile';
    else if (mood === 'shy') mouthMode = 'lip';
    else if (mood === 'curious') mouthMode = 'o';
    const trace = recording && app.takeNode ? app.takeNode.trace : null;
    const traceProgress = app.reduceMotion ? 0.55 : Math.min(1, Math.max(0, app.phaseTime / 2.8));
    BellFace.drawFace(fg, { expression, mouth: mouthMode, trace, progress: traceProgress });

    g.imageSmoothingEnabled = false;
    g.drawImage(b2FaceCanvas, 0, 0, W, H);

    // Phosphor scanlines and a pink glass reflection; no daylight glare.
    g.fillStyle = 'rgba(10, 3, 18, 0.22)';
    for (let y = 3; y < H; y += 4) g.fillRect(0, y, W, 1);
    const sweep = (t * 18) % H;
    const sweepGrad = g.createLinearGradient(0, sweep - 20, 0, sweep + 20);
    sweepGrad.addColorStop(0, 'rgba(255, 103, 193, 0)');
    sweepGrad.addColorStop(0.5, app.reduceMotion ? 'rgba(255, 103, 193, 0)' : 'rgba(255, 103, 193, 0.025)');
    sweepGrad.addColorStop(1, 'rgba(255, 103, 193, 0)');
    g.fillStyle = sweepGrad;
    g.fillRect(0, sweep - 20, W, 40);
    const glare = g.createLinearGradient(12, 0, 120, 170);
    glare.addColorStop(0, 'rgba(255, 210, 244, 0.04)');
    glare.addColorStop(0.5, 'rgba(255, 210, 244, 0.006)');
    glare.addColorStop(1, 'rgba(255, 210, 244, 0)');
    g.fillStyle = glare;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(86, 0); g.lineTo(22, H); g.lineTo(0, H); g.closePath();
    g.fill();
    const vignette = g.createRadialGradient(128, 112, 72, 128, 112, 170);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(4, 1, 9, 0.34)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, W, H);
    b2ScreenTex.needsUpdate = true;

    const glowHex = recording ? 0xff3f91 : (mood === 'happy' ? 0xff9fd9 : 0xff5fc8);
    bellV2Glow.color.setHex(glowHex);
    bellV2Glow.intensity = recording ? 1.0 : (mood === 'happy' ? 0.92 : 0.78);
  }

  function animateBellV2(t, dt) {
    if (app.reduceMotion) {
      bellV2Head.rotation.set(0, 0.055, -0.035);
      bellV2Tail.rotation.set(0, 0, 0);
      bellV2Antennae.forEach((a) => { a.pivot.rotation.z = a.base; a.pivot.rotation.x = 0; });
      bellV2Whiskers.forEach((w) => { w.position.y = w.userData.baseY; });
      return;
    }
    const look = Math.max(-0.10, Math.min(0.10, app.mouseNdc.x * 0.12));
    const recording = app.phase === 'recording';
    bellV2Head.rotation.y = THREE.MathUtils.lerp(bellV2Head.rotation.y, 0.055 + look, dt * 4);
    bellV2Head.rotation.x = THREE.MathUtils.lerp(bellV2Head.rotation.x, -app.mouseNdc.y * 0.035, dt * 4);
    bellV2Head.rotation.z = -0.035 + Math.sin(t * 1.4) * 0.010 + (app.talkingTimer > 0 ? Math.sin(t * 8) * 0.012 : 0);
    bellV2Head.position.y = 0.950 + Math.sin(t * 2.2) * 0.004 + (recording ? Math.min(0.018, app.liveRms * 0.10) : 0);
    bellV2Ears.forEach((ear, i) => {
      const twitch = i === 0 ? app.earTwitchL : app.earTwitchR;
      const perk = recording ? 0.10 : Math.sin(t * 1.8 + i) * 0.025;
      ear.pivot.rotation.z = ear.base - ear.side * perk + twitch * 0.16 * ear.side;
    });
    bellV2Antennae.forEach((a, i) => {
      a.pivot.rotation.z = a.base + Math.sin(t * 1.3 + i * 1.7) * 0.025 + (recording ? 0.03 : 0);
      a.pivot.rotation.x = Math.sin(t * 1.7 + i) * 0.020;
    });
    bellV2Whiskers.forEach((w, i) => {
      w.position.y = w.userData.baseY + Math.sin(t * 1.6 + w.userData.phase + i * 0.3) * 0.0025;
    });
    bellV2Tail.rotation.z = Math.sin(t * 2.4) * 0.10 + (app.reactTimer > 0 ? Math.sin(t * 8) * 0.10 : 0);
    bellV2Tail.rotation.x = Math.sin(t * 1.5) * 0.045;
  }

  /* =========================================================================
     9. ASCII SPELLCASTING RUNES + REAL REACTIVE PULLED-OUT 3D WAVEFORM RIBBON
  ========================================================================= */
  const spellGroup = new THREE.Group();
  spellGroup.position.set(0.0, 2.16, 0.55);
  spellGroup.visible = false;
  roomGroup.add(spellGroup);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.012, 5, 24), flatMat(0x94e2d5, { emissive: 0x94e2d5, emissiveIntensity: 0.85 }));
  ringA.rotation.x = Math.PI / 2;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.011, 5, 5), flatMat(0xcba6f7, { emissive: 0xcba6f7, emissiveIntensity: 0.85 }));
  ringB.rotation.x = Math.PI / 2;
  spellGroup.add(ringA, ringB);

  const spellSparks = [];
  const runeChars = ['✦', '✧', '※', '♪', '◈', '~', '♯', '*', '⊹', '∘', '✦', '♪'];
  for (let i = 0; i < 12; i++) {
    const col = i % 3 === 0 ? '#94e2d5' : (i % 3 === 1 ? '#f5c2e7' : '#f9e2af');
    const sp = createAsciiSprite(runeChars[i], col, 0.16);
    sp.userData = { angle: (i / 12) * Math.PI * 2, r: 0.42 + (i % 3) * 0.11 };
    spellGroup.add(sp);
    spellSparks.push(sp);
  }

  const waveRibbon = new THREE.Group();
  waveRibbon.visible = false;
  camera.add(waveRibbon);
  let waveSegments = [];
  let wavePlayhead = null;

  function disposeObject3D(root) {
    if (!root) return;
    while (root.children.length > 0) {
      const child = root.children[0];
      disposeObject3D(child);
      if (child.geometry && typeof child.geometry.dispose === 'function') child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => {
          if (mat.map && typeof mat.map.dispose === 'function') mat.map.dispose();
          if (mat.emissiveMap && typeof mat.emissiveMap.dispose === 'function') mat.emissiveMap.dispose();
          if (typeof mat.dispose === 'function') mat.dispose();
        });
      }
      root.remove(child);
    }
  }

  // Precompute log-frequency rows once so spectrogram generation stays instant.
  const WAVE_BED_LOG_HZ = new Float32Array(96);
  for (let y = 0; y < 96; y++) {
    WAVE_BED_LOG_HZ[y] = Math.log(80 * Math.pow(6000 / 80, 1 - y / 95));
  }


  function highlightBreakdownWord(target) {
    if (!waveSegments || !waveSegments.length) return;
    const norm = typeof target === 'string' ? target.toLowerCase().replace(/[^a-z'-]/g, '') : null;
    waveSegments.forEach((seg, idx) => {
      const segWord = String((seg.data && seg.data.word) || '').toLowerCase().replace(/[^a-z'-]/g, '');
      const match = (target !== null && target !== undefined) && (
        (typeof target === 'number' && idx === target) ||
        (norm && segWord === norm)
      );
      if (seg.mat && seg.mat.color) seg.mat.color.setHex(match ? 0xf9e2af : seg.baseHex);
      if (seg.bead && seg.bead.material && seg.bead.material.color) seg.bead.material.color.setHex(match ? 0xf9e2af : seg.beadBaseHex);
      if (seg.bars && seg.bars[0]) seg.bars[0].scale.set(match ? 1.18 : 1.0, match ? 1.08 : 1.0, match ? 1.18 : 1.0);
      if (seg.hoverPill) seg.hoverPill.visible = !!match;
    });
  }

  function makeDataLabelSprite(text, color, bg, scaleH) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const fontPx = 30;
    ctx.font = `700 ${fontPx}px "Courier New", monospace`;
    const tw = Math.ceil(ctx.measureText(text).width);
    c.width = Math.max(64, tw + 24);
    c.height = 46;
    ctx.font = `700 ${fontPx}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 4, c.width, c.height - 8);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(1.5, 5.5, c.width - 3, c.height - 11);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, c.width / 2, c.height / 2 + 1);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    const h = scaleH || 0.11;
    sp.scale.set(h * (c.width / c.height), h, 1);
    sp.renderOrder = 12;
    return sp;
  }

  function buildWaveformRibbon(wordsData, realBars = null, spectrogram3d = null) {
    disposeObject3D(waveRibbon);
    waveSegments = [];

    // Console-flush 3D Per-Word Histogram (NO back panel, NO floating box):
    // Sprouts directly off the top edge of the speech console during post-take breakdown.
    //   - Column HEIGHT    = Resonance / Brightness (F2 relative to pocket)
    //   - Column THICKNESS = Vocal Weight (slim = light/breezy, wide = heavy/pressed)
    //   - Gold Thread/Bead = Pitch contour (F0 melody across words)
    //   - Mint Guide Line  = Target comfort pocket
    //   - Coral Highlight  = Real stress point with 1-word cause tag (HEAVY / DARK / LOW)
    const count = Math.max(1, wordsData.length);
    const totalW = Math.min(3.15, Math.max(1.85, count * 0.56));
    const step = totalW / count;
    const maxColH = 0.54;

    const f2s = wordsData.map((wd) => wd.f2 || 1800).sort((a, b) => a - b);
    const medianF2 = f2s[Math.floor(f2s.length / 2)] || 1800;

    const histGroup = new THREE.Group();
    histGroup.position.set(0, 0, 0);

    // Subtle baseline rail sitting flush with the top rim of the speech console
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(totalW + 0.14, 0.014, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xcba6f7, transparent: true, opacity: 0.55, toneMapped: false })
    );
    rail.position.set(0, 0, 0);
    histGroup.add(rail);

    // Single whisper-thin horizontal mint target guide line (no heavy grid or backdrop)
    const targetY = maxColH * 0.62;
    histGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-totalW / 2 - 0.04, targetY, -0.02),
        new THREE.Vector3(totalW / 2 + 0.04, targetY, -0.02)
      ]),
      new THREE.LineBasicMaterial({ color: 0x94e2d5, transparent: true, opacity: 0.45 })
    ));

    const pitchPts = [];
    const beadGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const stressBeadGeo = new THREE.OctahedronGeometry(0.038, 0);

    wordsData.forEach((wd, idx) => {
      const seg = new THREE.Group();
      const cx = -totalW / 2 + step * (idx + 0.5);
      seg.position.x = cx;

      const isUnmeasured = wd.measured === false || !Number.isFinite(wd.f2);
      const weight = isUnmeasured ? 0.25 : Math.max(0.20, Math.min(0.92, wd.weight || 0.45));
      const f2 = isUnmeasured ? medianF2 : wd.f2;
      const f0 = Number.isFinite(wd.f0) ? wd.f0 : 190;
      const isStress = !isUnmeasured && (!!wd.flat || weight >= 0.66);

      // Height = Resonance / Oral-space brightness (unmeasured words sit low & muted, zero fake height!)
      const brightNorm = isUnmeasured ? 0.14 : Math.max(0.24, Math.min(1.0, 0.58 + (f2 - 1750) / 1450));
      const colH = maxColH * brightNorm;

      // Thickness = Vocal Weight (sleek 0.065 when light -> hefty 0.19 when heavy)
      const colW = Math.min(step * 0.62, 0.065 + weight * 0.135);
      const colD = 0.075 + weight * 0.06;

      // Vivid unlit saturated pastel colors (muted slate for genuinely quiet/unmeasured words)
      const colHex = isUnmeasured
        ? 0x585b70
        : (isStress ? 0xf38ba8 : (brightNorm >= 0.62 ? 0x5fe0cf : 0xa486e8));

      const colMat = new THREE.MeshBasicMaterial({
        color: colHex,
        transparent: true,
        opacity: 0.92,
        toneMapped: false
      });

      // Main 3D histogram column rising upward from y = 0 (flush with console top!)
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(colW, colH, colD), colMat);
      colMesh.position.set(0, colH / 2 + 0.008, 0);
      seg.add(colMesh);

      // Subtle wireframe edge highlight so the 3D column reads crisp against Bell's parlor
      const colEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(colW, colH, colD)),
        new THREE.LineBasicMaterial({ color: isStress ? 0xffc6d6 : 0xf5e0dc, transparent: true, opacity: 0.55 })
      );
      colEdges.position.copy(colMesh.position);
      seg.add(colEdges);

      // Pitch contour bead floating cleanly above the column (F0 melody arc)
      const pitchNorm = Math.max(0.15, Math.min(1.05, 0.55 + (f0 - 190) / 120));
      const beadY = Math.max(colH + 0.075, maxColH * pitchNorm + 0.06);
      pitchPts.push(new THREE.Vector3(cx, beadY, 0.04));

      const bead = new THREE.Mesh(
        isStress ? stressBeadGeo : beadGeo,
        new THREE.MeshBasicMaterial({ color: isStress ? 0xf38ba8 : 0xf9e2af, toneMapped: false })
      );
      bead.position.set(0, beadY, 0.04);
      seg.add(bead);

      // Clean word label tucked directly along the front bottom edge of the column (flush with console!)
      const wordText = String(wd.word || '').slice(0, 11);
      const wordLabel = makeDataLabelSprite(
        wordText,
        isStress ? '#f38ba8' : '#f5e0dc',
        isStress ? 'rgba(42, 14, 28, 0.92)' : 'rgba(17, 11, 31, 0.88)',
        0.105
      );
      wordLabel.position.set(0, 0.065, colD / 2 + 0.05);
      seg.add(wordLabel);

      // 1-word cognitive cause tag ONLY on stressed words (HEAVY / DARK / LOW)
      if (isStress) {
        let tag = 'STRESS';
        if (weight >= 0.65) tag = 'HEAVY';
        else if (f2 < medianF2 - 180) tag = 'DARK';
        else if (f0 < 175 && app.trackId === 'fem') tag = 'LOW';
        const badge = makeDataLabelSprite(`! ${tag}`, '#f38ba8', 'rgba(38, 12, 24, 0.94)', 0.095);
        badge.position.set(0, beadY + 0.095, 0.05);
        seg.add(badge);
      }

      // Clickable word hit-box so tapping any histogram column plays that word & updates Bell's note
      const hit = new THREE.Mesh(new THREE.BoxGeometry(step * 0.90, maxColH + 0.25, 0.30), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(0, maxColH / 2, 0);
      hit.userData = { wordIdx: idx };
      seg.add(hit);

      // Crisp hover/selected acoustic readout pill (hidden until moused over via dialogue or 3D bar!)
      const detailParts = [`${Math.round(f0)}Hz`, `F2 ${Math.round(f2)}`];
      if (isStress) detailParts.push(weight >= 0.65 ? 'HEAVY' : (f2 < medianF2 - 180 ? 'DARK' : 'LOW'));
      const hoverPill = makeDataLabelSprite(detailParts.join(' · '), '#f9e2af', 'rgba(24, 16, 38, 0.96)', 0.105);
      hoverPill.position.set(0, beadY + (isStress ? 0.205 : 0.115), 0.08);
      hoverPill.visible = false;
      seg.add(hoverPill);

      waveSegments.push({
        group: seg, hit, bars: [colMesh], mat: colMat, baseHex: colHex,
        bead, beadBaseHex: isStress ? 0xf38ba8 : 0xf9e2af,
        hoverPill, data: wd, x: cx, width: step * 0.84
      });
      histGroup.add(seg);
    });

    // Whisper-thin gold pitch trajectory thread connecting the word beads
    if (pitchPts.length >= 2) {
      histGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pitchPts),
        new THREE.LineBasicMaterial({ color: 0xf9e2af, transparent: true, opacity: 0.85 })
      ));
    }

    wavePlayhead = createAsciiSprite('▼', '#f9e2af', 0.13);
    wavePlayhead.visible = false;
    histGroup.add(wavePlayhead);

    waveRibbon.add(histGroup);
    // Anchored flush along the top rim of the speech console in camera space (y = -0.235, z = -2.48)!
    waveRibbon.position.set(0.0, -0.258, -2.48);
    waveRibbon.scale.setScalar(0.32);
  }

  /* =========================================================================
     10. BELL'S DIRECT VOICE CONTROLLER, CLICKABLE JARGON & DYNAMIC ONBOARDING
  ========================================================================= */
  const speechBubble = document.getElementById('speechBubble');
  const nameplateGlyph = document.getElementById('nameplateGlyph');
  const speechText = document.getElementById('speechText');
  if (speechText) {
    speechText.addEventListener('mouseover', (e) => {
      const wr = e.target && e.target.closest && e.target.closest('.word-ref');
      if (wr) { wr.classList.add('active'); highlightBreakdownWord(wr.textContent); }
    });
    speechText.addEventListener('mouseout', (e) => {
      const wr = e.target && e.target.closest && e.target.closest('.word-ref');
      if (wr) { wr.classList.remove('active'); highlightBreakdownWord(null); }
    });
    speechText.addEventListener('click', (e) => {
      const wr = e.target && e.target.closest && e.target.closest('.word-ref');
      if (!wr) return;
      e.stopPropagation();
      const norm = wr.textContent.toLowerCase().replace(/[^a-z'-]/g, '');
      const idx = waveSegments.findIndex((s) => String((s.data && s.data.word) || '').toLowerCase().replace(/[^a-z'-]/g, '') === norm);
      if (idx >= 0 && app.wordResults && app.wordResults[idx]) {
        highlightBreakdownWord(idx);
        inspectWord(idx);
        AudioEngine.playWordSlice(app.wordResults[idx], idx, app.wordResults.length);
      }
    });
    speechText.addEventListener('focusin', (e) => {
      const wr = e.target && e.target.closest && e.target.closest('.word-ref');
      if (wr) { wr.classList.add('active'); highlightBreakdownWord(wr.textContent); }
    });
    speechText.addEventListener('focusout', (e) => {
      const wr = e.target && e.target.closest && e.target.closest('.word-ref');
      if (wr) { wr.classList.remove('active'); highlightBreakdownWord(null); }
    });
    speechText.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const wr = e.target && e.target.closest && e.target.closest('.word-ref');
      if (!wr) return;
      e.preventDefault();
      wr.click();
    });
  }
  const bubbleSketch = document.getElementById('bubbleSketch');
  const speechActions = document.getElementById('speechActions');
  const practiceCard = document.getElementById('practiceCard');
  const practicePhrase = document.getElementById('practicePhrase');
  const wordStrip = document.getElementById('wordStrip');
  const voiceStateEl = document.getElementById('voiceState');
  const voicePitchEl = document.getElementById('voicePitch');
  const voicePitchUnitEl = document.getElementById('voicePitchUnit');
  const voiceNoteEl = document.getElementById('voiceNote');
  const voiceResEl = document.getElementById('voiceRes');
  const voiceResLabelEl = document.getElementById('voiceResLabel');
  const voiceResUnitEl = document.getElementById('voiceResUnit');
  const voiceTakeEl = document.getElementById('voiceTake');
  const voiceTicks = Array.from(document.querySelectorAll('#weightTicks i'));
  const deckCycleEl = document.getElementById('deckCycle');
  const deckCycleCountEl = document.getElementById('deckCycleCount');
  if (deckCycleEl) deckCycleEl.addEventListener('click', () => cycleDeck());
  const consoleLevelEl = document.getElementById('consoleLevel');
  const voiceSummary = document.getElementById('voiceSummary');
  const pathA11y = document.getElementById('pathA11y');
  const pathSummary = document.getElementById('pathSummary');
  const pathNodeList = document.getElementById('pathNodeList');
  const deskA11y = document.getElementById('deskA11y');
  const consoleDock = document.getElementById('consoleDock');
  const consoleSill = document.getElementById('consoleSill');
  const sillGrassEl = document.getElementById('sillGrass');
  const sillCrittersEl = document.getElementById('sillCritters');
  const sillCritters = [];
  let voiceCache = { pitch: '', note: '', res: '', resLabel: '', resUnit: '', pitchUnit: '', weight: -1, take: '', state: '', line: -1 };
  let lastVoiceSummary = '';

  /* The sill is a toy shelf, not a control surface. Nothing here writes to a
     take, a score, or the ledger; the critters only wander and hop. */
  function initSill() {
    if (!sillCrittersEl || sillCritters.length) return;
    if (sillGrassEl) {
      // Three hand-spaced clusters: generous at the corners, deliberately
      // sparse through the middle so Bell's silhouette stays clean.
      [
        ['left', ' .v,,  ;w.,  ,v, ;w. '],
        ['middle', '  ,, .v,  '],
        ['right', ' ,v,, ;w.,  .v, ,, ']
      ].forEach(([side, glyphs]) => {
        const cluster = document.createElement('span');
        cluster.className = `sill-grass-cluster sill-grass-${side}`;
        cluster.textContent = glyphs;
        sillGrassEl.appendChild(cluster);
      });
    }
    ['>ᴗ<', '^._.^', 'o.o'].forEach((glyph, i) => {
      const el = document.createElement('span');
      el.className = 'sill-critter';
      el.textContent = glyph;
      el.setAttribute('role', 'presentation');
      sillCrittersEl.appendChild(el);
      const critter = {
        el,
        x: 24 + i * 46,
        target: 24 + i * 46,
        speed: 14 + i * 4,
        phase: i * 1.7,
        dragging: false,
        moved: 0
      };
      const clampX = () => {
        const max = Math.max(20, (sillCrittersEl ? sillCrittersEl.clientWidth : 500) - 48);
        return Math.max(10, Math.min(max, critter.x));
      };
      el.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        critter.dragging = true;
        critter.moved = 0;
        el.classList.add('dragging');
        el.setPointerCapture(event.pointerId);
      });
      el.addEventListener('pointermove', (event) => {
        if (!critter.dragging || !sillCrittersEl) return;
        const rect = sillCrittersEl.getBoundingClientRect();
        const next = Math.max(10, Math.min(rect.width - 42, event.clientX - rect.left - 8));
        critter.moved += Math.abs(next - critter.x);
        critter.x = next;
        critter.target = next;
      });
      const release = (event) => {
        if (!critter.dragging) return;
        critter.dragging = false;
        el.classList.remove('dragging');
        if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
        critter.x = clampX();
        critter.target = Math.max(10, Math.min((sillCrittersEl ? sillCrittersEl.clientWidth : 500) - 48, critter.x + (Math.random() * 90 - 45)));
        el.classList.remove('hop');
        void el.offsetWidth;
        el.classList.add('hop');
        if (critter.moved < 4) AudioEngine.playClick(760 + i * 90);
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      sillCritters.push(critter);
    });
  }

  function updateSill(t, dt) {
    if (!sillCritters.length) return;
    const width = sillCrittersEl ? sillCrittersEl.clientWidth : 500;
    const max = Math.max(20, width - 48);
    sillCritters.forEach((critter) => {
      if (!critter.dragging) {
        if (Math.abs(critter.x - critter.target) < 1.2) {
          if (Math.random() < dt * 0.22) critter.target = 10 + Math.random() * (max - 10);
        } else {
          critter.x += Math.sign(critter.target - critter.x) * critter.speed * dt;
        }
        critter.x = Math.max(10, Math.min(max, critter.x));
      }
      critter.el.style.transform = `translate3d(${critter.x}px, ${Math.sin(t * 1.9 + critter.phase) * 1.2}px, 0)`;
    });
  }
  initSill();

  /* Opacity is a visual transition, not a substitute for real visibility.
     Keep transient regions out of the tab order and the accessibility tree
     the moment they are not shown. */
  function setRegionVisible(element, visible) {
    if (!element) return;
    element.inert = !visible;
    if (visible) element.removeAttribute('aria-hidden');
    else element.setAttribute('aria-hidden', 'true');
  }

  function syncTransientRegions() {
    setRegionVisible(speechBubble, speechBubble.classList.contains('visible'));
    setRegionVisible(wordStrip, wordStrip.classList.contains('show'));
    setRegionVisible(practiceCard, practiceCard.classList.contains('show'));
  }

  const transientObserver = new MutationObserver(syncTransientRegions);
  [speechBubble, wordStrip, practiceCard].forEach((element) => {
    if (element) transientObserver.observe(element, { attributes: true, attributeFilter: ['class'] });
  });
  syncTransientRegions();

  // Keep the top controls before the conversation in sequential focus order.
  // The visual positions are absolute and do not change.
  if (viewportFrame && consoleDock && deskA11y && pathA11y) {
    viewportFrame.insertBefore(deskA11y, consoleDock);
    viewportFrame.insertBefore(pathA11y, consoleDock);
  }

  /* -------------------------------------------------------------------------
     VOICE DECK
     Just the numbers above the terminal: the take's f0, resonance, level and
     length. The spectrum itself lives in the 3D breakdown, not here.
  ------------------------------------------------------------------------- */
  function formatClock(seconds) {
    const s = Math.max(0, Number(seconds) || 0);
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function updateVoiceDeck() {
    if (!voicePitchEl) return;
    let f0 = null;
    let f2 = null;
    let weight = null;
    let take = null;
    let state = 'NO TAKE';

    if (app.phase === 'recording') {
      f0 = app.liveF0;
      f2 = app.liveF2;
      weight = app.usedRealMic ? app.liveWeight : 0.45;
      take = app.recordingStartedAt ? (performance.now() - app.recordingStartedAt) / 1000 : app.phaseTime;
      state = app.takeIsDemo ? 'SAMPLE' : 'LIVE';
    } else if (app.phase === 'breakdown' && app.wordResults.length) {
      const wd = app.selectedWordIdx >= 0 ? app.wordResults[app.selectedWordIdx] : null;
      const avg = (key) => {
        const vals = app.wordResults.map((w) => w[key]).filter((v) => Number.isFinite(v));
        return vals.length ? Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length) : null;
      };
      const avgW = () => {
        const vals = app.wordResults.map((w) => w.weight).filter((v) => Number.isFinite(v));
        return vals.length ? vals.reduce((sum, v) => sum + v, 0) / vals.length : null;
      };
      f0 = wd ? (Number.isFinite(wd.f0) ? wd.f0 : null) : avg('f0');
      f2 = wd ? (Number.isFinite(wd.f2) ? wd.f2 : null) : avg('f2');
      weight = wd ? (Number.isFinite(wd.weight) ? wd.weight : null) : avgW();
      take = app.takeDuration || null;
      state = app.takeIsDemo ? 'SAMPLE / HOLD' : 'HOLD';
    } else if (app.phase === 'casting' || app.phase === 'pulling') {
      state = app.phase === 'casting' ? 'ANALYZE' : 'PULL';
      take = app.takeDuration || null;
      if (app.wordResults.length) {
        const wv = app.wordResults.map((w) => w.weight).filter((v) => Number.isFinite(v));
        if (wv.length) weight = wv.reduce((sum, v) => sum + v, 0) / wv.length;
      }
    } else if (app.takes.length) {
      const last = app.takes.slice().reverse().find((entry) => entry.trackId === app.trackId);
      if (last) {
        f0 = last.avgF0;
        f2 = last.avgF2;
        take = last.dur;
        state = last.demo ? 'SAMPLE' : 'LAST TAKE';
      }
    }

    const isSinger = app.trackId === 'singer';
    const ring = isSinger && !!f0 && f0 > 280;
    const pitch = f0 ? String(Math.round(f0)) : '--';
    let res = f2 ? String(Math.round(f2)) : '--';
    let note = '';
    if (isSinger && f0) {
      const intervals = app.currentScript && Array.isArray(app.currentScript.intervals) ? app.currentScript.intervals : [];
      const root = Number(app.profile.singRootMidi) || (Curriculum ? Curriculum.SING_ROOT_DEFAULT : 57);
      let target = null;
      intervals.forEach((interval) => {
        const midi = root + Number(interval || 0);
        const hz = Curriculum ? Curriculum.midiToHz(midi) : 440 * Math.pow(2, (midi - 69) / 12);
        if (!(hz > 0)) return;
        const cents = 1200 * Math.log2(f0 / hz);
        if (!target || Math.abs(cents) < Math.abs(target.cents)) target = { midi, cents };
      });
      if (!target) {
        const midi = Math.max(24, Math.min(96, Math.round(69 + 12 * Math.log2(f0 / 440))));
        target = { midi, cents: 1200 * Math.log2(f0 / (440 * Math.pow(2, (midi - 69) / 12))) };
      }
      const cents = Math.round(target.cents);
      note = Curriculum ? Curriculum.noteName(target.midi) + ' ' + (cents >= 0 ? '+' : '−') + Math.abs(cents) + '¢' : '';
    }
    if (ring) {
      const lastSingerTake = app.takes.slice().reverse().find((entry) => entry.trackId === 'singer');
      const spr = (app.phase === 'breakdown' && app.lastAcoustics && Number.isFinite(Number(app.lastAcoustics.sprDb)))
        ? Math.round(Number(app.lastAcoustics.sprDb))
        : (app.phase === 'idle' && lastSingerTake && lastSingerTake.singing && Number.isFinite(Number(lastSingerTake.singing.sprDb))
          ? Math.round(Number(lastSingerTake.singing.sprDb))
          : null);
      res = spr === null ? '--' : String(spr);
    }
    const resLabel = ring ? 'RING' : 'RESONANCE';
    const resUnit = ring ? 'dB' : 'Hz';
    const clock = take === null ? '0:00' : formatClock(take);
    const weightLevel = weight === null
      ? 0
      : Math.max(1, Math.min(5, Math.round(1 + ((Math.max(0.2, Math.min(0.8, weight)) - 0.2) / 0.6) * 4)));
    const weightWords = ['not measured', 'light', 'light-mid', 'middle', 'heavy-mid', 'heavy'];

    const stateChanged = voiceCache.state !== state;
    const summary = 'Voice ' + state.toLowerCase() + '. ' +
      'Pitch ' + (pitch === '--' ? 'not measured' : pitch + ' hertz' + (note ? ', ' + note : '')) + '. ' +
      (ring ? 'Ring ' : 'Resonance ') + (res === '--' ? 'not measured' : res + (ring ? ' decibels' : ' hertz')) + '. ' +
      'Weight ' + weightWords[weightLevel] + '. ' +
      'Take ' + clock + '.';
    if (voiceSummary && summary !== lastVoiceSummary && (stateChanged || app.phase !== 'recording')) {
      voiceSummary.textContent = summary;
      lastVoiceSummary = summary;
    }

    if (voiceCache.pitch !== pitch) { voicePitchEl.textContent = pitch; voiceCache.pitch = pitch; }
    if (voiceCache.note !== note) { voiceNoteEl.textContent = note; voiceCache.note = note; }
    if (voiceCache.res !== res) { voiceResEl.textContent = res; voiceCache.res = res; }
    if (voiceCache.resLabel !== resLabel) { voiceResLabelEl.textContent = resLabel; voiceCache.resLabel = resLabel; }
    if (voiceCache.resUnit !== resUnit) { voiceResUnitEl.textContent = resUnit; voiceCache.resUnit = resUnit; }
    if (voiceCache.pitchUnit !== (isSinger ? '' : 'Hz')) {
      voicePitchUnitEl.textContent = isSinger ? '' : 'Hz';
      voiceCache.pitchUnit = isSinger ? '' : 'Hz';
    }
    if (voiceCache.take !== clock) { voiceTakeEl.textContent = clock; voiceCache.take = clock; }
    if (voiceCache.state !== state) { voiceStateEl.textContent = state; voiceCache.state = state; }
    if (voiceCache.weight !== weightLevel) {
      voiceTicks.forEach((tick, index) => tick.classList.toggle('lit', index < weightLevel));
      voiceCache.weight = weightLevel;
    }

    const line = app.phase === 'recording' && app.usedRealMic
      ? Math.round(Math.min(1, app.liveRms * 6.5) * 100) / 100
      : 0;
    if (consoleLevelEl && line !== voiceCache.line) {
      consoleLevelEl.classList.toggle('live', line > 0.008);
      consoleLevelEl.style.transform = 'scaleX(' + line + ')';
      voiceCache.line = line;
    }
  }

  function voiceBands(t) {
    const out = new Array(16).fill(0);
    if (AudioEngine.analyser && AudioEngine.freqBuf && AudioEngine.ctx && app.phase === 'recording') {
      const binHz = AudioEngine.ctx.sampleRate / AudioEngine.analyser.fftSize;
      for (let i = 0; i < out.length; i++) {
        const hz = 120 * Math.pow(6000 / 120, i / (out.length - 1));
        const bin = Math.max(0, Math.min(AudioEngine.freqBuf.length - 1, Math.round(hz / binHz)));
        out[i] = Math.min(1, Math.sqrt(AudioEngine.freqBuf[bin] / 255) * 1.6);
      }
    } else if (app.phase === 'recording' && app.takeIsDemo) {
      const f0 = app.liveF0 || 196;
      const f2 = app.liveF2 || 1950;
      const bands = [f0, f0 * 2, f2, f2 * 2.1];
      for (let i = 0; i < out.length; i++) {
        const hz = 120 * Math.pow(6000 / 120, i / (out.length - 1));
        let v = 0;
        bands.forEach((f, bi) => {
          const d = Math.log(hz / f);
          v = Math.max(v, Math.exp(-(d * d) / 0.01) * (0.95 - bi * 0.18));
        });
        out[i] = Math.min(1, v * (0.8 + Math.sin(app.phaseTime * 7 + i * 0.7) * 0.2));
      }
    } else if (app.talkingTimer > 0) {
      // She is speaking: a vowel-shaped, moving ASCII spectrum in her mouth.
      const phase = t * 8.5;
      for (let i = 0; i < out.length; i++) {
        const x = i / (out.length - 1);
        const formant1 = Math.exp(-Math.pow((x - 0.28) / 0.17, 2));
        const formant2 = Math.exp(-Math.pow((x - 0.60) / 0.15, 2));
        const formant3 = Math.exp(-Math.pow((x - 0.86) / 0.18, 2));
        const envelope = 0.16 + formant1 * 0.80 + formant2 * 0.52 + formant3 * 0.24;
        const movement = 0.62 + 0.38 * Math.sin(phase + i * 1.15) * Math.cos(phase * 0.57 + i * 0.35);
        out[i] = Math.max(0, Math.min(1, envelope * movement));
      }
    }
    return out;
  }

  function animateBellRig(t, dt) {
    let pose = 'idle';
    if (app.phase === 'recording') pose = 'record';
    else if (app.phase === 'pulling' || app.phase === 'casting') pose = 'reach';
    else if (app.reactTimer > 0 && (app.reactEmote === 'shy' || app.reactEmote === 'blush')) pose = 'shy';
    else if (app.reactTimer > 0 && app.reactEmote === 'happy' && !app.reduceMotion) pose = 'reach';
    bellRig.setPose(pose);

    const lookX = Math.max(-0.24, Math.min(0.24, app.mouseNdc.x * 0.24));
    const lookY = Math.max(-0.10, Math.min(0.10, -app.mouseNdc.y * 0.09));
    const clipState = bellRig.getClipState();
    if (clipState) app.idleClip = clipState.current;
    bellRig.update(dt, t, {
      reduceMotion: app.reduceMotion,
      energy: app.liveRms,
      talking: app.talkingTimer > 0,
      recording: app.phase === 'recording',
      lookX: lookX,
      lookY: lookY,
      tilt: 0,
      earTwitchL: app.earTwitchL,
      earTwitchR: app.earTwitchR,
      tailSway: 1,
      mood: bellV2Mood(t),
      spectro: app.talkingTimer > 0 || (app.phase === 'recording' && app.liveRms > 0.025),
      bands: voiceBands(t)
    });
  }

  let typeTimer = null;
  let eraseTimer = null;
  let announceTimer = null;
  let overlayReturnFocus = null;
  let sheetAnswerKey = null;
  let sheetAnswerReturn = null;

  const byId = (id) => document.getElementById(id);
  const ringBell = byId('ringBell');
  const panicNotes = byId('panicNotes');
  const notesTitle = byId('notesTitle');
  const notesBody = byId('notesBody');
  const notesSaved = byId('notesSaved');
  const notesDate = byId('notesDate');
  const notesSidebarDate = byId('notesSidebarDate');
  const ledgerLayer = byId('ledgerLayer');
  const ledgerSheet = byId('ledgerSheet');
  const ledgerSummary = byId('ledgerSummary');
  const ledgerTable = byId('ledgerTable');
  const ledgerRows = byId('ledgerRows');
  const ledgerEmpty = byId('ledgerEmpty');
  const ledgerExport = byId('btnLedgerExport');
  const settingsLayer = byId('settingsLayer');
  const settingsSheet = byId('settingsSheet');
  const settingsBody = settingsSheet ? settingsSheet.querySelector('.sheet-body') : null;
  const micStatus = byId('micStatus');
  const eraseStatus = byId('eraseStatus');
  const micSelect = byId('micSelect');
  const switchSound = byId('switchSound');
  const switchPsx = byId('switchPsx');
  const eraseButton = byId('btnEraseData');
  const ledgerAnswer = byId('ledgerAnswer');
  const settingsAnswer = byId('settingsAnswer');

  function plainSpeech(raw) {
    return String(raw)
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/\{\{([^}|]+)\|([^}]+)\}\}/g, '$2')
      .replace(/\{\{([^}]+)\}\}/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/\n+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const SPEECH_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function escapeSpeech(value) {
    return String(value).replace(/[&<>"']/g, (character) => SPEECH_ESCAPES[character]);
  }

  // A small inline renderer for Bell's field notes. It keeps the same [[term]]
  // and emphasis markup as her spoken lines, without the typing animation.
  function inlineAnswerHtml(raw) {
    const parts = String(raw).split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part) => {
      if (part.startsWith('[[') && part.endsWith(']]')) {
        const inner = part.slice(2, -2);
        const sep = inner.indexOf('|');
        const key = sep >= 0 ? inner.slice(0, sep) : inner;
        const label = sep >= 0 ? inner.slice(sep + 1) : inner;
        return `<span class="jargon-term" data-jargon="${escapeSpeech(key)}" role="button" tabindex="0">${escapeSpeech(label)}</span>`;
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return `<strong>${escapeSpeech(part.slice(2, -2))}</strong>`;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return `<em>${escapeSpeech(part.slice(1, -1))}</em>`;
      }
      return escapeSpeech(part).replace(/\n/g, '<br/>');
    }).join('');
  }

  function announce(raw) {
    const el = byId('srStatus');
    if (!el) return;
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      el.textContent = plainSpeech(raw);
    }, 90);
  }

  function reportNativeState() {
    if (!NATIVE || typeof NATIVE.reportState !== 'function') return;
    NATIVE.reportState({
      sound: app.settings.sound,
      calm: app.reduceMotion,
      recording: app.phase === 'recording',
      trackId: app.trackId,
      overlay: app.overlay
    });
  }

  function motionIsReduced() {
    if (app.settings.motion === 'calm') return true;
    if (app.settings.motion === 'full') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function applyMotionPreference() {
    app.reduceMotion = motionIsReduced();
    document.body.classList.toggle('reduce-motion', app.reduceMotion);
    reportNativeState();
  }

  function setMotionPreference(value, persist = true) {
    const next = BellData.MOTION_PREFERENCES.includes(value) ? value : 'system';
    app.settings.motion = next;
    app.profile.settings.motion = next;
    if (persist) ProfileStore.save(app.profile);
    applyMotionPreference();
    document.querySelectorAll('input[name="motion"]').forEach((input) => {
      input.checked = input.value === next;
    });
  }

  function setSoundOn(on, opts = {}) {
    app.settings.sound = !!on;
    app.profile.settings.sound = !!on;
    AudioEngine.blipsOn = !!on;

    const button = byId('btnSoundToggle');
    if (button) {
      button.classList.toggle('muted', !on);
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.setAttribute('aria-label', on ? 'Mute desk sounds' : 'Turn desk sounds on');
      button.title = on ? 'Desk sounds on' : 'Desk sounds off';
    }
    if (switchSound) switchSound.setAttribute('aria-checked', on ? 'true' : 'false');

    if (opts.persist !== false) ProfileStore.save(app.profile);
    if (opts.click && on) AudioEngine.playClick(480);
    reportNativeState();
  }

  function setPsxOn(on, persist = true) {
    app.settings.psx = !!on;
    app.profile.settings.psx = !!on;
    psxUniforms.on.value = on ? 1 : 0;
    roomSnapUniforms.on.value = on ? 1 : 0;
    if (bellRig && bellRig.snap && bellRig.snap.value) bellRig.snap.value.value = on ? 1 : 0;
    if (switchPsx) switchPsx.setAttribute('aria-checked', on ? 'true' : 'false');
    if (persist) ProfileStore.save(app.profile);
  }

  function formatHz(value) {
    return Math.round(Number(value) || 0) + ' Hz';
  }

  function signed(value) {
    const n = Math.round(Number(value) || 0);
    return (n >= 0 ? '+' : '') + n;
  }

  function setMicStatus(text) {
    if (micStatus) micStatus.textContent = text;
  }

  function setEraseStatus(text) {
    if (eraseStatus) eraseStatus.textContent = text;
  }

  function resetEraseArm() {
    app.eraseArmed = false;
    clearTimeout(eraseTimer);
    if (eraseButton) {
      eraseButton.textContent = 'Erase practice data';
      eraseButton.setAttribute('aria-pressed', 'false');
    }
    setEraseStatus('');
  }

  function sheetAnswerSurface() {
    if (app.overlay === 'ledger') return { host: ledgerAnswer, text: byId('ledgerAnswerText'), diagram: byId('ledgerAnswerDiagram') };
    if (app.overlay === 'settings') return { host: settingsAnswer, text: byId('settingsAnswerText'), diagram: byId('settingsAnswerDiagram') };
    return null;
  }

  function drawFieldDiagram(canvas, key) {
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 48, 48);
    // One-bit mint line art: a compact vocal-tract map, never a second chart.
    g.fillStyle = '#79d8d2';
    const px = (x, y, w = 2, h = 2) => g.fillRect(x, y, w, h);
    const line = (x1, y1, x2, y2, step = 2) => {
      const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      for (let i = 0; i <= n; i += step) px(Math.round(x1 + (x2 - x1) * i / n), Math.round(y1 + (y2 - y1) * i / n));
    };
    const head = () => {
      line(14, 6, 32, 6); line(32, 6, 38, 12); line(38, 12, 38, 28);
      line(38, 28, 30, 36); line(30, 36, 14, 36); line(14, 36, 8, 28);
      line(8, 28, 8, 14); line(8, 14, 14, 6);
      line(18, 16, 18, 30); // front of throat
    };
    if (key === 'vocal_weight' || key === 'vocal_folds') {
      line(12, 12, 22, 24); line(12, 24, 22, 12);
      line(26, 12, 36, 24); line(26, 24, 36, 12);
      px(22, 26, 4, 2); px(26, 30, 2, 4);
    } else if (key === 'breath') {
      line(10, 20, 14, 14); line(14, 14, 22, 20); line(10, 20, 10, 30);
      line(22, 20, 22, 30); line(10, 30, 22, 30);
      line(26, 18, 30, 12); line(30, 12, 38, 18); line(26, 18, 26, 28);
      line(38, 18, 38, 28); line(26, 28, 38, 28);
      line(12, 38, 36, 38);
    } else if (key === 'pitch_floor' || key === 'intonation') {
      line(6, 34, 12, 30); line(12, 30, 18, 31); line(18, 31, 24, 25);
      line(24, 25, 30, 27); line(30, 27, 36, 22); line(36, 22, 42, 23);
      px(6, 40, 36, 2); px(16, 34, 2, 6); px(30, 40, 2, 6);
    } else if (key === 'skull_conduction') {
      head();
      line(22, 16, 28, 20); line(28, 20, 22, 24); line(22, 24, 28, 28);
      line(32, 14, 32, 30); px(34, 18, 2, 8);
    } else if (key === 'messa' || key === 'vibrato' || key === 'cpps' || key === 'hnr' || key === 'spr') {
      line(8, 30, 14, 30); line(14, 30, 18, 20); line(18, 20, 24, 16);
      line(24, 16, 30, 20); line(30, 20, 34, 30); line(34, 30, 40, 30);
      for (let x = 8; x < 42; x += 4) px(x, 36 + (x % 8 === 0 ? 0 : 2));
    } else if (key === 'yawn_space' || key === 'dark_resonance') {
      head(); line(14, 28, 34, 28); line(20, 22, 28, 22); px(22, 30, 8, 4);
    } else {
      head();
      line(16, 24, 20, 20); line(20, 20, 24, 24); line(24, 24, 28, 20);
      line(28, 20, 32, 24); px(30, 14, 2, 2);
    }
  }

  function showSheetAnswer(key, label, term) {
    const answer = BELL_ANSWERS[key];
    const surface = sheetAnswerSurface();
    if (!answer || !surface || !surface.host || !surface.text) return false;
    surface.host.setAttribute('aria-label', `b3ll explains ${label || key}`);
    drawFieldDiagram(surface.diagram, key);
    surface.text.innerHTML = inlineAnswerHtml(answer.say.replace(/(\[\[[^\]|]+\|)([^\]]+)(\]\])/g, (_m, a, b, c) => a + b.toLowerCase() + c).replace(/(^|\]\]|\}\})([^\[\{]+)/g, (_m, pre, txt) => pre + txt.toLowerCase()));
    surface.host.hidden = false;
    sheetAnswerKey = key;
    sheetAnswerReturn = term || null;
    AudioEngine.playClick(600);
    return true;
  }

  function closeSheetAnswer(opts = {}) {
    if (!sheetAnswerKey) return;
    [ledgerAnswer, settingsAnswer].forEach((host) => { if (host) host.hidden = true; });
    sheetAnswerKey = null;
    const target = sheetAnswerReturn;
    sheetAnswerReturn = null;
    if (!opts.silent && target && typeof target.focus === 'function' && document.contains(target)) {
      try { target.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function handleJargonActivate(term) {
    if (!term || !term.dataset) return;
    const key = term.dataset.jargon;
    if (!key) return;
    const label = (term.textContent || '').trim();
    if (app.overlay && showSheetAnswer(key, label, term)) return;
    bellExplain(key, true);
  }

  function selectSheetTab(tab) {
    const wanted = ['settings', 'guide', 'about'].includes(tab) ? tab : 'settings';
    closeSheetAnswer({ silent: true });
    app.overlayTab = wanted;

    document.querySelectorAll('.sheet-tab').forEach((button) => {
      const on = button.dataset.sheetTab === wanted;
      button.setAttribute('aria-selected', on ? 'true' : 'false');
      button.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('[data-sheet-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.sheetPanel !== wanted;
    });
    if (settingsBody) settingsBody.scrollTop = 0;
  }

  function setOverlayBackgroundInert(active) {
    [consoleDock, deskA11y, pathA11y, byId('titlebar'), ringBell].forEach((element) => {
      if (element) element.inert = active;
    });
  }

  function openOverlay(kind, tab) {
    if (!['ledger', 'settings'].includes(kind)) return;
    if (app.phase === 'recording') finishTakeAndSpellcast();
    closeOverlay({ silent: true });

    const layer = kind === 'ledger' ? ledgerLayer : settingsLayer;
    if (!layer) return;

    app.overlay = kind;
    overlayReturnFocus = document.activeElement;
    closeSheetAnswer({ silent: true });
    layer.hidden = false;
    setOverlayBackgroundInert(true);

    if (kind === 'ledger') renderLedger();
    else {
      selectSheetTab(tab || 'settings');
      renderSettings();
      refreshMicDevices();
    }

    document.body.classList.add('sheet-open');
    AudioEngine.playClick(kind === 'ledger' ? 600 : 540);

    requestAnimationFrame(() => {
      const sheet = kind === 'ledger' ? ledgerSheet : settingsSheet;
      if (!sheet) return;
      const close = sheet.querySelector('.sheet-close');
      (close || sheet).focus({ preventScroll: true });
    });
    reportNativeState();
  }

  function closeOverlay(opts = {}) {
    if (!app.overlay) return;
    closeSheetAnswer({ silent: true });
    const layer = app.overlay === 'ledger' ? ledgerLayer : settingsLayer;
    if (layer) layer.hidden = true;
    app.overlay = null;
    setOverlayBackgroundInert(false);
    document.body.classList.remove('sheet-open');
    resetEraseArm();

    if (!opts.silent) AudioEngine.playClick(420);
    if (overlayReturnFocus && typeof overlayReturnFocus.focus === 'function') {
      try { overlayReturnFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    overlayReturnFocus = null;
    reportNativeState();
  }

  function trapSheetFocus(event) {
    if (!app.overlay) return;
    const layer = app.overlay === 'ledger' ? ledgerLayer : settingsLayer;
    if (!layer) return;
    const focusables = Array.from(layer.querySelectorAll(
      'button:not([disabled]), select:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
    )).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---- PANIC NOTES -------------------------------------------------------
     This is not a Bell surface. It is a plain local text document with its
     own storage key, no speech, no room, no mic, and no ledger access. */
  const NOTES_KEY = 'bell_notes_v1';

  function readNotes() {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      if (!raw) return { title: 'Untitled', body: '', updated: 0 };
      const parsed = JSON.parse(raw);
      return {
        title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.slice(0, 120) : 'Untitled',
        body: typeof parsed.body === 'string' ? parsed.body.slice(0, 200000) : '',
        updated: Number(parsed.updated) || 0
      };
    } catch (e) {
      return { title: 'Untitled', body: '', updated: 0 };
    }
  }

  function writeNotes() {
    if (!notesTitle || !notesBody) return;
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify({
        title: notesTitle.value.trim().slice(0, 120) || 'Untitled',
        body: notesBody.value.slice(0, 200000),
        updated: Date.now()
      }));
    } catch (e) {}
  }

  function renderNotes() {
    const note = readNotes();
    if (notesTitle) notesTitle.value = note.title;
    if (notesBody) notesBody.value = note.body;
    const when = note.updated ? new Date(note.updated) : new Date();
    const longDate = when.toLocaleDateString(undefined, {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
    });
    const shortDate = when.toLocaleDateString(undefined, {
      month: 'long', day: 'numeric', year: 'numeric'
    });
    if (notesDate) notesDate.textContent = longDate;
    if (notesSidebarDate) notesSidebarDate.textContent = shortDate;
    if (notesSaved) notesSaved.textContent = note.updated ? 'Edited just now' : 'New note';
  }

  function queueNotesSave() {
    if (notesSaved) notesSaved.textContent = 'Saving…';
    clearTimeout(app.notesSaveTimer);
    app.notesSaveTimer = setTimeout(() => {
      writeNotes();
      if (notesSaved && app.panic) notesSaved.textContent = 'Edited just now';
    }, 220);
  }

  function enterPanic() {
    if (app.panic) return;
    app.panicReturnFocus = document.activeElement;
    closeOverlay({ silent: true });
    AudioEngine.stopMic();
    if (BellAudio && typeof BellAudio.purgeAll === 'function') BellAudio.purgeAll();
    const wasBusy = app.phase !== 'idle';
    if (wasBusy) resetStudioToIdle();
    // A dialogue or intro line is covered by the notes page, not discarded:
    // Shift+X should return to the same line and the same next button. A
    // canceled take is the exception; its line no longer applies.
    if (wasBusy) {
      clearInterval(typeTimer);
      speechBubble.classList.remove('visible');
    }
    AudioEngine.blipsOn = false;

    app.panic = true;
    if (panicNotes) panicNotes.hidden = false;
    document.body.classList.add('panic-mode');
    document.title = 'Notes';
    if (viewportFrame) viewportFrame.inert = true;
    const titlebar = byId('titlebar');
    if (titlebar) titlebar.inert = true;

    renderNotes();
    if (NATIVE && typeof NATIVE.setPanic === 'function') NATIVE.setPanic(true);
    setTimeout(() => {
      if (!app.panic || !notesBody) return;
      notesBody.focus();
      const end = notesBody.value.length;
      notesBody.setSelectionRange(end, end);
    }, 40);
    reportNativeState();
  }

  function exitPanic() {
    if (!app.panic) return;
    clearTimeout(app.notesSaveTimer);
    writeNotes();

    app.panic = false;
    if (panicNotes) panicNotes.hidden = true;
    document.body.classList.remove('panic-mode');
    document.title = 'Bell';
    if (viewportFrame) viewportFrame.inert = false;
    const titlebar = byId('titlebar');
    if (titlebar) titlebar.inert = false;

    AudioEngine.blipsOn = !!app.settings.sound;
    if (NATIVE && typeof NATIVE.setPanic === 'function') NATIVE.setPanic(false);

    const target = app.panicReturnFocus;
    app.panicReturnFocus = null;
    if (target && typeof target.focus === 'function' && document.contains(target)) {
      try { target.focus({ preventScroll: true }); } catch (e) {}
    }
    reportNativeState();
  }

  function renderLedger() {
    if (!ledgerRows || !ledgerSummary) return;
    ledgerRows.textContent = '';
    ledgerSummary.textContent = '';
    ledgerSummary.hidden = false;

    const takes = BellData.filedTakes(app.takes);
    const summary = BellData.summarize(app.takes, app.trackId);
    const tr = TRACKS[app.trackId];
    const total = app.takes.length;

    if (summary.count === 0) {
      const p = document.createElement('p');
      p.className = 'ledger-summary-empty';
      p.textContent = total > 0
        ? `No takes on the ${tr.name} tape yet.`
        : 'No takes yet.';
      ledgerSummary.appendChild(p);
      // With no takes at all, the table's empty state is the single message.
      ledgerSummary.hidden = total === 0;
    } else {
      const firstBlock = document.createElement('div');
      firstBlock.className = 'summary-block';
      firstBlock.innerHTML = '<span class="summary-label">DAY ONE</span>';
      const firstValue = document.createElement('span');
      firstValue.className = 'summary-value';
      firstValue.innerHTML = formatHz(summary.first.avgF0) +
        ' <small><span class="jargon-term" data-jargon="resonance_f2" role="button" tabindex="0">F2</span> ' +
        summary.first.avgF2 + '</small>';
      firstBlock.appendChild(firstValue);

      const arrow = document.createElement('span');
      arrow.className = 'summary-arrow';
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '→';

      const lastBlock = document.createElement('div');
      lastBlock.className = 'summary-block';
      lastBlock.innerHTML = '<span class="summary-label">LATEST</span>';
      const lastValue = document.createElement('span');
      lastValue.className = 'summary-value';
      lastValue.innerHTML = formatHz(summary.last.avgF0) +
        ' <small><span class="jargon-term" data-jargon="resonance_f2" role="button" tabindex="0">F2</span> ' +
        summary.last.avgF2 + '</small>';
      lastBlock.appendChild(lastValue);

      const delta = document.createElement('div');
      delta.className = 'summary-delta';
      delta.innerHTML =
        '<span class="jargon-term" data-jargon="pitch" role="button" tabindex="0">pitch</span> <strong>' + signed(summary.deltaF0) + ' Hz</strong><br>' +
        '<span class="jargon-term" data-jargon="resonance_f2" role="button" tabindex="0">resonance</span> <strong>' + signed(summary.deltaF2) + ' Hz</strong><br>' +
        '<span class="jargon-term" data-jargon="take" role="button" tabindex="0">' +
        summary.count + (summary.count === 1 ? ' real take' : ' real takes') + '</span>' +
        (summary.demoCount ? ' · ' + summary.demoCount + ' sample' + (summary.demoCount === 1 ? '' : 's') + ' not counted' : '');

      const extra = [];
      const weightLine = summary.firstWeight && summary.lastWeight
        ? '<span class="jargon-term" data-jargon="vocal_weight" role="button" tabindex="0">weight</span> <strong>' + summary.firstWeight + ' → ' + summary.lastWeight + '</strong>'
        : '';
      if (app.trackId === 'fem' && summary.deltaF0P5 !== null) {
        extra.push('<span class="jargon-term" data-jargon="pitch_floor" role="button" tabindex="0">floor</span> <strong>' + signed(summary.deltaF0P5) + ' Hz</strong>');
      }
      if (app.trackId === 'masc' && summary.deltaCpps !== null) {
        extra.push('<span class="jargon-term" data-jargon="cpps" role="button" tabindex="0">clarity</span> <strong>' + signed(summary.deltaCpps) + ' dB</strong>');
      }
      if (app.trackId === 'nb' && summary.spanFirst !== null && summary.spanLast !== null) {
        extra.push('<span class="jargon-term" data-jargon="pitch" role="button" tabindex="0">span</span> <strong>' + summary.spanFirst + ' → ' + summary.spanLast + ' st</strong>');
      }
      if (app.trackId === 'singer') {
        const song = (take) => (take && take.singing) || {};
        const hzName = (hz) => Curriculum ? Curriculum.noteName(Math.max(24, Math.min(96, Math.round(69 + 12 * Math.log2(hz / 440))))) : Math.round(hz) + ' Hz';
        const firstSong = song(summary.first);
        const lastSong = song(summary.last);
        if (Number.isFinite(firstSong.rangeLoHz) && Number.isFinite(lastSong.rangeLoHz)) {
          extra.push('<span class="jargon-term" data-jargon="pitch" role="button" tabindex="0">tessitura</span> <strong>' + hzName(firstSong.rangeLoHz) + '–' + hzName(firstSong.rangeHiHz) + ' → ' + hzName(lastSong.rangeLoHz) + '–' + hzName(lastSong.rangeHiHz) + '</strong>');
        }
        if (Number.isFinite(firstSong.centsMed) && Number.isFinite(lastSong.centsMed)) {
          extra.push('<span class="jargon-term" data-jargon="intonation" role="button" tabindex="0">centering</span> <strong>±' + Math.round(Math.abs(firstSong.centsMed)) + '¢ → ±' + Math.round(Math.abs(lastSong.centsMed)) + '¢</strong>');
        }
        if (summary.deltaSpr !== null) {
          extra.push('<span class="jargon-term" data-jargon="spr" role="button" tabindex="0">ring</span> <strong>' + signed(summary.deltaSpr) + ' dB</strong>');
        }
      }
      if (weightLine) extra.push(weightLine);
      if (extra.length) delta.innerHTML += '<br>' + extra.join('<br>');

      ledgerSummary.append(firstBlock, arrow, lastBlock, delta);
    }

    if (takes.length === 0) {
      if (ledgerTable) ledgerTable.hidden = true;
      if (ledgerEmpty) ledgerEmpty.hidden = false;
    } else {
      if (ledgerTable) ledgerTable.hidden = false;
      if (ledgerEmpty) ledgerEmpty.hidden = true;

      takes.forEach((take) => {
        const row = document.createElement('tr');

        const dateCell = document.createElement('td');
        const dateWrap = document.createElement('div');
        dateWrap.className = 'ledger-date';
        const dateStrong = document.createElement('strong');
        dateStrong.textContent = BellData.localDate(take.ts);
        const dateSpan = document.createElement('span');
        dateSpan.textContent = BellData.localTime(take.ts);
        dateWrap.append(dateStrong, dateSpan);
        dateCell.appendChild(dateWrap);

        const tapeCell = document.createElement('td');
        const tape = document.createElement('span');
        tape.className = 'tape-cell';
        const chip = document.createElement('span');
        chip.className = 'tape-chip ' + take.trackId;
        chip.setAttribute('aria-hidden', 'true');
        const tapeName = document.createElement('span');
        tapeName.textContent = BellData.TRACK_NAMES[take.trackId];
        tape.append(chip, tapeName);
        tapeCell.appendChild(tape);

        const kindCell = document.createElement('td');
        const kind = document.createElement('span');
        const kindName = BellData.takeKind(take);
        kind.className = 'take-kind' + (kindName === 'drill' ? ' drill' : '');
        kind.textContent = kindName;
        kindCell.appendChild(kind);
        if (take.demo) {
          const stamp = document.createElement('span');
          stamp.className = 'demo-stamp';
          stamp.textContent = 'SAMPLE';
          kindCell.appendChild(stamp);
        }

        const f0Cell = document.createElement('td');
        f0Cell.className = 'num';
        f0Cell.textContent = formatHz(take.avgF0);

        const f2Cell = document.createElement('td');
        f2Cell.className = 'num';
        f2Cell.textContent = formatHz(take.avgF2);

        const durCell = document.createElement('td');
        durCell.className = 'num';
        durCell.textContent = take.dur > 0 ? take.dur.toFixed(1) + ' s' : '--';

        row.append(dateCell, tapeCell, kindCell, f0Cell, f2Cell, durCell);
        ledgerRows.appendChild(row);
      });
    }

    if (ledgerExport) {
      ledgerExport.disabled = takes.length === 0;
      ledgerExport.title = takes.length === 0 ? 'No takes to export yet' : 'Export the ledger as a CSV';
    }
  }

  async function exportLedger() {
    if (!app.takes.length) {
      announce('The ledger is empty. Make a real take first, then export.');
      if (app.overlay !== 'ledger') openOverlay('ledger');
      return;
    }

    const csv = BellData.formatCSV(app.takes);
    const filename = 'bell-field-manual-' + BellData.localDate(Date.now()) + '.csv';
    const buttons = [byId('btnLedgerExport'), byId('btnExportFromSettings')].filter(Boolean);
    const original = buttons.map((b) => b.textContent);
    buttons.forEach((b) => { b.disabled = true; b.textContent = 'Saving…'; });

    const finish = (label) => {
      buttons.forEach((b, i) => {
        b.disabled = false;
        b.textContent = label || original[i];
      });
      setTimeout(() => {
        buttons.forEach((b, i) => { b.textContent = original[i]; });
      }, 2600);
    };

    if (NATIVE && typeof NATIVE.saveCSV === 'function') {
      try {
        const result = await NATIVE.saveCSV(csv, filename);
        if (result && result.ok) {
          announce('Field manual exported as a CSV.');
          finish('Saved ✓');
        } else if (result && result.canceled) {
          finish();
        } else {
          announce('The CSV could not be saved.');
          finish('Export failed');
        }
      } catch (err) {
        announce('The CSV could not be saved.');
        finish('Export failed');
      }
      return;
    }

    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      announce('Field manual downloaded as a CSV.');
      finish('Saved ✓');
    } catch (err) {
      announce('The CSV could not be saved.');
      finish('Export failed');
    }
  }

  function erasePracticeData() {
    AudioEngine.stopMic();
    AudioEngine.clearRecording();
    if (BellAudio && typeof BellAudio.purgeAll === 'function') BellAudio.purgeAll();
    clearInterval(typeTimer);
    app.takes = [];
    app.profile = ProfileStore.clearPractice(app.profile);
    app.path = app.profile.path;
    app.pathLessonIndex = -1;
    app.lastPathEvent = null;
    app.settings = app.profile.settings;
    app.drillActive = false;
    app.drillStep = 0;
    app.eraseArmed = false;
    resetStudioToIdle();
    syncSubtleHud();
    closeOverlay({ silent: true });
    replayArrival();
    announce('Practice data erased. The room is reset and no takes are stored.');
  }

  async function revealData() {
    if (!NATIVE || typeof NATIVE.revealData !== 'function') {
      announce('The data folder is only available in the Mac app.');
      return;
    }
    try {
      const result = await NATIVE.revealData();
      if (!result || !result.ok) announce('The data folder could not be opened.');
    } catch (err) {
      announce('The data folder could not be opened.');
    }
  }

  async function openMicSettings() {
    if (NATIVE && typeof NATIVE.openMicSettings === 'function') {
      try {
        await NATIVE.openMicSettings();
        setMicStatus('System Settings opened at Privacy & Security → Microphone.');
        return;
      } catch (err) {}
    }
    setMicStatus('Open System Settings → Privacy & Security → Microphone and allow the app.');
  }

  async function refreshMicDevices() {
    if (!micSelect) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      micSelect.disabled = true;
      setMicStatus('This browser or device does not expose audio input selection.');
      return;
    }

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const allInputs = devices.filter((device) => device.kind === 'audioinput');
      const namedInputs = allInputs.filter((device) => device.deviceId && device.deviceId !== 'default');
      const selected = app.settings.micDeviceId;
      const hasLabels = allInputs.some((device) => device.label);

      micSelect.textContent = '';
      const fallback = document.createElement('option');
      fallback.value = '';
      fallback.textContent = 'System default input';
      micSelect.appendChild(fallback);

      namedInputs.forEach((device, index) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || 'Audio input ' + (index + 1);
        micSelect.appendChild(option);
      });

      if (selected && namedInputs.some((device) => device.deviceId === selected)) {
        micSelect.value = selected;
      } else {
        micSelect.value = '';
      }
      micSelect.disabled = allInputs.length === 0;

      if (allInputs.length === 0) setMicStatus('No microphone is connected.');
      else if (!hasLabels) setMicStatus('Input names stay hidden until mic permission is granted, hit Scan inputs or record once to pick a specific mic.');
      else if (AudioEngine.lastError) setMicStatus(AudioEngine.lastReason || 'The last take could not use that microphone.');
      else setMicStatus(namedInputs.length > 1
        ? `${namedInputs.length} audio inputs ready. Pick any mic or interface above.`
        : 'Microphone ready. b3ll only listens while a take is running.');
    } catch (err) {
      setMicStatus('Microphone devices could not be listed.');
    }
  }

  async function scanMicDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicStatus('Microphone enumeration is not available in this context (web needs HTTPS or localhost).');
      return;
    }
    setMicStatus('Checking available audio inputs...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach((track) => { try { track.stop(); } catch (e) {} });
      await refreshMicDevices();
    } catch (err) {
      const fail = AudioEngine.micFailure(err);
      setMicStatus(fail.message);
    }
  }

  function renderSettings() {
    if (switchSound) switchSound.setAttribute('aria-checked', app.settings.sound ? 'true' : 'false');
    if (switchPsx) switchPsx.setAttribute('aria-checked', app.settings.psx ? 'true' : 'false');
    document.querySelectorAll('input[name="motion"]').forEach((input) => {
      input.checked = input.value === app.settings.motion;
    });
    if (micSelect) micSelect.value = app.settings.micDeviceId || '';
    if (eraseStatus && !app.eraseArmed) eraseStatus.textContent = '';
    fillAppInfo();
  }

  async function fillAppInfo() {
    let info = null;
    if (NATIVE && typeof NATIVE.getInfo === 'function') {
      try { info = await NATIVE.getInfo(); } catch (err) {}
    }
    app.appInfo = info;
    const version = byId('appVersion');
    const build = byId('appBuild');
    if (version) version.textContent = (info && info.version) || '1.7.1';
    if (build) build.textContent = info ? (info.packaged ? 'macOS app' : 'macOS development') : 'web edition';
  }

  function replayArrival() {
    closeOverlay({ silent: true });
    AudioEngine.stopMic();
    AudioEngine.clearRecording();
    if (BellAudio && typeof BellAudio.purgeAll === 'function') BellAudio.purgeAll();
    clearInterval(typeTimer);
    resetStudioToIdle();
    speechBubble.classList.remove('visible');
    speechText.innerHTML = '';
    speechActions.innerHTML = '';
    bubbleSketch.classList.remove('show');
    bubbleSketch.innerHTML = '';
    hudControlsGroup.visible = false;
    hudRightGroup.visible = false;
    hudPropsGroup.visible = false;
    app.introActive = false;

    app.mode = 'intro';
    app.introStage = 'bell';
    app.formT = 0;
    app.enterT = 0;
    app.hopT = 0;
    app.hopDone = false;
    app.takeIsDemo = false;
    app.replayIntro = true;
    catRoot.position.set(0.18, -0.10, -0.26);
    catRoot.scale.set(1, 1, 1);
    roomGroup.visible = false;
    introGroup.visible = true;
    introBellGroup.visible = true;
    introBellGroup.scale.setScalar(1);
    introBellGroup.position.set(0, -0.03, 0.03);
    introBellGroup.rotation.set(0, 0, 0);
    introVoxels.forEach((v) => {
      v.position.copy(v.userData.pile);
      v.scale.setScalar(1);
      v.rotation.copy(v.userData.pileRot);
    });
    camera.position.copy(INTRO_CAM_POS);
    camera.lookAt(INTRO_CAM_LOOK);

    document.body.classList.remove('in-studio');
    if (ringBell) ringBell.hidden = false;
    reportNativeState();
    AudioEngine.playIntroSwoosh();
  }

  function dispatchAction(action) {
    if (action === 'sample' && !(window.bell && (window.bell.smoke || window.bell.a11y))) return;
    switch (action) {
      case 'enter':
        enterStudio();
        break;
      case 'take':
        if (app.overlay) closeOverlay({ silent: true });
        triggerTake(false);
        break;
      case 'drill':
        if (app.overlay) closeOverlay({ silent: true });
        startFullDrill(0);
        break;
      case 'drill-next':
        startFullDrill(Math.min(2, app.drillStep + 1));
        break;
      case 'sample':
        if (app.overlay) closeOverlay({ silent: true });
        triggerTake(true);
        break;
      case 'stop':
        if (app.phase === 'recording') finishTakeAndSpellcast();
        break;
      case 'replay':
        replayArrival();
        break;
      case 'field-manual':
        openOverlay('ledger');
        break;
      case 'settings':
        openOverlay('settings', 'settings');
        break;
      case 'guide':
        openOverlay('settings', 'guide');
        break;
      case 'care':
        openOverlay('settings', 'guide');
        setTimeout(() => {
          const care = document.querySelector('.guide-care');
          if (care) care.scrollIntoView({ block: 'nearest' });
        }, 60);
        break;
      case 'privacy':
        openOverlay('settings', 'about');
        break;
      case 'path':
        if (app.mode === 'studio' && Curriculum) {
          startPathLesson(Math.min(app.path.nodeIndex, Curriculum.TOTAL_LESSONS - 1));
        }
        break;
      case 'toggle-sound':
        setSoundOn(!app.settings.sound, { click: true });
        break;
      case 'toggle-motion':
        setMotionPreference(app.reduceMotion ? 'full' : 'calm');
        break;
      case 'export':
        exportLedger();
        break;
      case 'tape:next': {
        const order = ['fem', 'masc', 'nb', 'singer'];
        const next = order[(order.indexOf(app.trackId) + 1) % order.length];
        selectTrack(next);
        break;
      }
      case 'tape:fem':
      case 'tape:masc':
      case 'tape:nb':
      case 'tape:singer': {
        const id = action.split(':')[1];
        if (app.mode === 'studio') selectTrack(id);
        else selectTrack(id, true);
        break;
      }
      default:
        break;
    }
  }

  function setupChrome() {
    setSoundOn(app.settings.sound, { persist: false });
    setPsxOn(app.settings.psx, false);
    AudioEngine.setDevice(app.settings.micDeviceId || '');
    applyMotionPreference();

    const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    if (motionQuery) {
      const onMotionChange = () => {
        if (app.settings.motion === 'system') applyMotionPreference();
      };
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
    }
    // Chromium's DevTools media emulation updates matchMedia without always
    // dispatching a change event. A light timer keeps the visible calm state
    // honest even when the window is occluded and rAF is throttled.
    setInterval(() => {
      if (app.settings.motion !== 'system') return;
      const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (reduced !== app.reduceMotion) applyMotionPreference();
    }, 250);

    // The path labels live in the canvas, so a live Increase Contrast change
    // must repaint the panel rather than only change CSS tokens.
    const contrastQuery = window.matchMedia ? window.matchMedia('(prefers-contrast: more)') : null;
    if (contrastQuery) {
      const onContrastChange = () => paintPathPanel();
      if (contrastQuery.addEventListener) contrastQuery.addEventListener('change', onContrastChange);
      else if (contrastQuery.addListener) contrastQuery.addListener(onContrastChange);
    }

    if (NATIVE && typeof NATIVE.onAction === 'function') {
      NATIVE.onAction((action) => {
        if (typeof action === 'string') dispatchAction(action);
      });
    }

    const replayButton = byId('btnReplayIntro');
    if (replayButton) replayButton.addEventListener('click', replayArrival);

    const soundButton = byId('btnSoundToggle');
    if (soundButton) soundButton.addEventListener('click', () => {
      setSoundOn(!app.settings.sound, { click: true });
    });

    const settingsButton = byId('btnSettings');
    if (settingsButton) settingsButton.addEventListener('click', () => openOverlay('settings', 'settings'));

    const fakeClose = document.querySelector('.mac-dots .mac-dot.close');
    if (fakeClose) fakeClose.addEventListener('click', replayArrival);

    if (ringBell) ringBell.addEventListener('click', ringArrivalBell);

    [notesTitle, notesBody].forEach((field) => {
      if (!field) return;
      field.addEventListener('input', queueNotesSave);
    });

    if (ledgerExport) ledgerExport.addEventListener('click', exportLedger);

    document.querySelectorAll('[data-close-sheet]').forEach((element) => {
      element.addEventListener('click', () => closeOverlay());
    });

    document.querySelectorAll('[data-close-answer]').forEach((element) => {
      element.addEventListener('click', () => closeSheetAnswer());
    });

    document.querySelectorAll('.sheet-tab').forEach((button) => {
      button.addEventListener('click', () => selectSheetTab(button.dataset.sheetTab));
      button.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const tabs = Array.from(document.querySelectorAll('.sheet-tab'));
        const index = tabs.indexOf(button);
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        tabs[next].focus();
        selectSheetTab(tabs[next].dataset.sheetTab);
      });
    });

    if (switchSound) switchSound.addEventListener('click', () => setSoundOn(!app.settings.sound, { click: true }));
    if (switchPsx) switchPsx.addEventListener('click', () => setPsxOn(!app.settings.psx));

    document.querySelectorAll('input[name="motion"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (input.checked) setMotionPreference(input.value);
      });
    });

    if (micSelect) micSelect.addEventListener('change', () => {
      app.settings.micDeviceId = micSelect.value;
      app.profile.settings.micDeviceId = micSelect.value;
      AudioEngine.setDevice(micSelect.value);
      ProfileStore.save(app.profile);
      setMicStatus(micSelect.value
        ? 'This input will be used on the next take.'
        : 'b3ll will use the system default input.');
    });

    const scanMicsButton = byId('btnScanMics');
    if (scanMicsButton) scanMicsButton.addEventListener('click', scanMicDevices);

    const micSettingsButton = byId('btnMicSettings');
    if (micSettingsButton) micSettingsButton.addEventListener('click', openMicSettings);

    const exportSettingsButton = byId('btnExportFromSettings');
    if (exportSettingsButton) exportSettingsButton.addEventListener('click', exportLedger);

    ['btnRevealData', 'btnAboutReveal'].forEach((id) => {
      const button = byId(id);
      if (button) button.addEventListener('click', revealData);
    });

    const replayArrivalButton = byId('btnReplayArrival');
    if (replayArrivalButton) replayArrivalButton.addEventListener('click', replayArrival);

    const aboutGuideButton = byId('btnAboutGuide');
    if (aboutGuideButton) aboutGuideButton.addEventListener('click', () => selectSheetTab('guide'));

    if (eraseButton) eraseButton.addEventListener('click', () => {
      if (!app.eraseArmed) {
        app.eraseArmed = true;
        eraseButton.textContent = 'Really erase?';
        eraseButton.setAttribute('aria-pressed', 'true');
        setEraseStatus('This clears every take, the ledger and the welcome memory. Settings stay. Press again to confirm.');
        clearTimeout(eraseTimer);
        eraseTimer = setTimeout(resetEraseArm, 6000);
        return;
      }
      erasePracticeData();
    });

    document.querySelectorAll('[data-desk]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.desk;
        if (action === 'take') dispatchAction('take');
        else if (action === 'tape') dispatchAction('tape:next');
        else if (action === 'field-manual') dispatchAction('field-manual');
        else if (action === 'path') setPathCollapsed(!hudPathCollapsed, { announce: true });
        else if (action === 'settings') dispatchAction('settings');
      });
    });

    window.addEventListener('keydown', (event) => {
      if (event.defaultPrevented) return;
      const isX = typeof event.key === 'string' && event.key.toLowerCase() === 'x';

      // The panic page is intentionally a dead end for every other shortcut.
      // Shift+X still works while the note field has focus.
      if (app.panic) {
        if (isX && event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
          event.preventDefault();
          exitPanic();
        }
        return;
      }

      const jargon = event.target && event.target.closest
        ? event.target.closest('.jargon-term')
        : null;
      if (jargon && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        handleJargonActivate(jargon);
        return;
      }

      if (isX && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        enterPanic();
        return;
      }

      const tag = (event.target && event.target.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'select' || tag === 'textarea' || (event.target && event.target.isContentEditable);

      if (event.key === 'Escape') {
        if (sheetAnswerKey) {
          event.preventDefault();
          closeSheetAnswer();
          return;
        }
        if (app.overlay) {
          event.preventDefault();
          closeOverlay();
        }
        return;
      }

      if (app.overlay) {
        if (event.key === 'Tab') trapSheetFocus(event);
        return;
      }

      if (typing) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'Enter' || event.key === ' ') {
        if (app.mode === 'intro') {
          event.preventDefault();
          ringArrivalBell();
        }
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'r') {
        event.preventDefault();
        if (app.phase === 'recording') finishTakeAndSpellcast();
        else triggerTake(false);
      } else if (key === 'g') {
        event.preventDefault();
        openOverlay('ledger');
      } else if (key === 'p') {
        event.preventDefault();
        if (app.mode === 'studio') setPathCollapsed(!hudPathCollapsed, { announce: true });
      } else if (key === 's') {
        event.preventDefault();
        openOverlay('settings', 'settings');
      } else if (event.key >= '1' && event.key <= '4') {
        event.preventDefault();
        const id = ['fem', 'masc', 'nb', 'singer'][Number(event.key) - 1];
        if (app.mode === 'studio') selectTrack(id);
        else selectTrack(id, true);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      if (app.phase === 'recording') {
        finishTakeAndSpellcast().finally(() => {
          if (BellAudio && typeof BellAudio.purgeAll === 'function') BellAudio.purgeAll();
        });
      } else if (BellAudio && typeof BellAudio.purgeAll === 'function') {
        BellAudio.purgeAll();
      }
    });

    window.addEventListener('pagehide', () => {
      if (BellAudio && typeof BellAudio.purgeAll === 'function') BellAudio.purgeAll();
    });

    window.addEventListener('beforeunload', () => {
      AudioEngine.stopMic();
      if (BellAudio && typeof BellAudio.purgeAll === 'function') BellAudio.purgeAll();
      if (!app.panic) return;
      clearTimeout(app.notesSaveTimer);
      writeNotes();
    });

    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', () => {
        if (app.overlay === 'settings') refreshMicDevices();
      });
    }

    fillAppInfo();
    reportNativeState();
  }

  function paintDeckCycle() {
    if (!deckCycleEl) return;
    const slot = deckSlotFor(app.trackId);
    if (deckCycleCountEl) deckCycleCountEl.textContent = String(slot + 1).padStart(2, '0');
    const busy = app.phase === 'recording' || app.phase === 'casting' || app.phase === 'pulling';
    const locked = app.pathLessonIndex >= 0;
    deckCycleEl.disabled = busy || locked;
    deckCycleEl.setAttribute('aria-label', locked
      ? 'Deck line is fixed by the current path node'
      : 'Next deck line, current line ' + (slot + 1) + ' of 12');
  }

  function syncSubtleHud() {
    const tr = TRACKS[app.trackId];
    paintCassetteLabel(tr);
    paintDeckCycle();
    paintPathPanel();
  }

  function pathNote() {
    const event = app.lastPathEvent;
    if (!event) return '';
    let line = `✦ +${event.xp} XP`;
    if (event.completed) line += ' · stone cleared';
    if (event.streakChanged) line += ` · ${event.streak}-day streak`;
    if (event.restUsed) line += ' · banked rest day kept your streak warm';
    if (event.overSoftCap) line += `\n${event.minutes} min today, honestly plenty. go drink some water; rest is where muscle memory actually wires in.`;
    if (event.completed && event.nextIndex === null) line += '\n\n**all nineteen stones cleared.** every lesson stays open whenever you want a tune-up.';
    return line;
  }

  function recordPathTake(acoustics) {
    if (!Curriculum || !app.path) return null;
    const total = Curriculum.TOTAL_LESSONS;
    const requested = app.pathLessonIndex >= 0 && app.pathLessonIndex <= app.path.nodeIndex
      ? app.pathLessonIndex
      : app.path.nodeIndex;
    const index = Math.min(requested, total - 1);
    const lesson = Curriculum.lessonAt(index);
    const confidence = acoustics && Number.isFinite(Number(acoustics.confidence))
      ? Math.max(0, Math.min(1, Number(acoustics.confidence)))
      : 0.5;
    const xp = Math.round((lesson.xp || 10) * (0.75 + confidence * 0.35));
    const result = Curriculum.recordPractice(app.path, {
      now: Date.now(),
      lessonId: lesson.id,
      minutes: Math.max(0.1, (app.takeDuration || 0) / 60),
      xp
    });
    app.path = result.path;
    app.profile.path = result.path;
    app.profile.visited = true;
    app.pathUnit = null;
    app.drillActive = false;
    app.drillStep = 0;
    ProfileStore.save(app.profile);
    return result.event;
  }

  function playVowelReference(trackId) {
    if (!RefSynth) return false;
    // Deliberate manual ear-training cue: plays a soft synthetic vowel formant
    // matching the track's target oral space (never automatic).
    const presets = {
      fem:    { midi: 57, f1: 360, f2: 2250, label: 'bright front oral space' },
      masc:   { midi: 47, f1: 480, f2: 1120, label: 'open warm oral space' },
      nb:     { midi: 53, f1: 420, f2: 1680, label: 'centered oral space' },
      singer: { midi: Number(app.profile.singRootMidi) || 57, f1: 450, f2: 2050, label: 'ringing vowel target' }
    };
    const p = presets[trackId] || presets.fem;
    RefSynth.vowelTarget(p.midi, p.f1, p.f2);
    announce('Manual vowel resonance cue played: ' + p.label + '. Nothing was recorded.');
    return true;
  }



  /* Acoustic-aware somatic scaffolding: turns Layer 1+2 measurements (VTL, H1*-H2*, F2, F0)
     into one concrete, in-character physical hint without adding any new UI panels. */
  function bellAcousticHint(ac, trackId) {
    if (!ac) return '';
    const bits = [];
    if (trackId === 'fem') {
      if (ac.weightNorm !== null && ac.weightNorm >= 0.62) {
        bits.push('your folds pressed a little thick there, try sneaking a tiny silent "h" [[onset|onset]] onto the first word so [[vocal_weight|weight]] stays breezy.');
      } else if (ac.vtlCm !== null && ac.vtlCm >= 16.0) {
        bits.push(`your vocal tract opened wide (~${ac.vtlCm} cm), float a lazy [[tongue_arch|tongue arch]] like a tiny "eee" without pushing pitch.`);
      } else if (ac.f2 !== null && ac.f2 >= 1850 && ac.weightNorm !== null && ac.weightNorm <= 0.45) {
        bits.push(`nice bright room (${ac.f2} hz) and light weight, notice how little effort that actually took.`);
      }
    } else if (trackId === 'masc') {
      if (ac.vtlCm !== null && ac.vtlCm <= 15.2) {
        bits.push(`your mouth space stayed a bit compact (~${ac.vtlCm} cm), catch the first 10% of a silent [[yawn_space|yawn space]] to warm it up.`);
      } else if (ac.weightNorm !== null && ac.weightNorm <= 0.32) {
        bits.push('that came out super airy, let a little more grounded [[vocal_weight|vocal weight]] settle in on a relaxed exhale.');
      } else if (ac.vtlCm !== null && ac.vtlCm >= 16.2) {
        bits.push(`solid open room (~${ac.vtlCm} cm), that warmth came from space rather than throat push.`);
      }
    } else if (trackId === 'nb') {
      if (ac.weightNorm !== null && ac.weightNorm >= 0.68) {
        bits.push('weight leaned a touch heavy, try a quick silent-laugh [[false_folds|false fold]] release and take it 10% softer.');
      } else if (ac.f2 !== null && ac.vtlCm !== null) {
        bits.push(`balanced room (~${ac.vtlCm} cm, F2 ${ac.f2} hz), right in that flexible middle pocket.`);
      }
    }
    return bits.length ? '\n\n' + bits[0] : '';
  }

  /* Persistent per-word struggle memory (zero extra UI chrome) */
  const WordMemory = {
    list() {
      if (!app.profile) return [];
      if (!Array.isArray(app.profile.wordMemory)) app.profile.wordMemory = [];
      return app.profile.wordMemory;
    },
    cleanWord(raw) {
      return String(raw || '').toLowerCase().replace(/[^a-z'-]/g, '').trim();
    },
    recordTake(wordResults, phrase, trackId) {
      if (!Array.isArray(wordResults) || !wordResults.length) return { struggled: [], cleared: [] };
      const mem = this.list();
      const now = Date.now();
      const struggled = [];
      const cleared = [];
      wordResults.forEach((wd) => {
        const w = this.cleanWord(wd && wd.word);
        if (!w || w.length < 3) return;
        let entry = mem.find((m) => m.word === w && m.trackId === trackId);
        if (wd.flat) {
          if (!entry) {
            entry = { word: w, trackId, misses: 0, hits: 0, lastMissed: now, lastCue: '', phrase: String(phrase || '').slice(0, 140) };
            mem.push(entry);
          }
          entry.misses += 1;
          entry.lastMissed = now;
          if (wd.cue) entry.lastCue = String(wd.cue).slice(0, 140);
          struggled.push(w);
        } else if (entry && entry.misses > entry.hits) {
          entry.hits += 1;
          if (entry.hits >= entry.misses) cleared.push(w);
        }
      });
      if (mem.length > 50) app.profile.wordMemory = mem.slice(-50);
      return { struggled, cleared };
    },
    recordSomatic(phrase, trackId) {
      const words = String(phrase || '').split(/\s+/).map((w) => this.cleanWord(w)).filter((w) => w.length >= 4);
      if (!words.length) return;
      const focus = words[Math.min(1, words.length - 1)];
      const mem = this.list();
      let entry = mem.find((m) => m.word === focus && m.trackId === trackId);
      if (!entry) {
        entry = { word: focus, trackId, misses: 0, hits: 0, lastMissed: Date.now(), lastCue: 'felt a bit tight last time', phrase: String(phrase || '').slice(0, 140) };
        mem.push(entry);
      }
      entry.misses += 1;
      entry.lastMissed = Date.now();
      if (mem.length > 50) app.profile.wordMemory = mem.slice(-50);
      ProfileStore.save(app.profile);
    },
    topStruggled(trackId) {
      const mem = this.list().filter((m) => m.trackId === trackId && m.misses > m.hits);
      if (!mem.length) return null;
      mem.sort((a, b) => (b.misses - b.hits) - (a.misses - a.hits) || b.lastMissed - a.lastMissed);
      return mem[0];
    },
    whisperFor(trackId) {
      const top = this.topStruggled(trackId);
      if (!top) return '';
      return `\n\nby the way, "${top.word}" gave you a little trouble last time, so keep your jaw easy if a similar sound comes up.`;
    }
  };

  function startPathLesson(index) {
    if (!Curriculum || !app.path || app.mode !== 'studio') return;
    app.introActive = false;
    const safe = Math.max(0, Math.min(Curriculum.TOTAL_LESSONS - 1, Math.round(Number(index) || 0)));
    if (!Curriculum.isUnlocked(app.path, safe)) {
      AudioEngine.playClick(320);
      speak('that stone is still locked. finish the glowing one first so each step builds on the last.', [], { face: ':3c' });
      return;
    }
    if (app.phase === 'recording') finishTakeAndSpellcast();
    if (app.overlay) closeOverlay({ silent: true });

    const entry = Curriculum.lessonEntryAt(safe);
    const lesson = entry.lesson;
    app.pathLessonIndex = safe;
    app.pathUnit = entry.unitIndex;
    app.drillActive = true;
    app.drillStep = safe % 3;
    app.profile.preferredMode = 'full_drill';
    ProfileStore.save(app.profile);
    resetStudioToIdle();
    app.drillActive = true;
    app.drillStep = safe % 3;
    syncSubtleHud();
    AudioEngine.playClick(620);
    const tr = TRACKS[app.trackId];
    const goalText = Curriculum.goalFor ? Curriculum.goalFor(lesson, app.trackId) : lesson.goal;
    const cueText = Curriculum.cueFor ? Curriculum.cueFor(lesson, app.trackId) : lesson.cue;
    const conceptKey = lesson.concept && BELL_ANSWERS[lesson.concept] ? lesson.concept : null;
    const needsVowelRef = app.trackId !== 'singer' && ['intervals', 'ring', 'open', 'bridge'].includes(lesson.mechanic);
    const actions = [
      { label: '● take the stone', primary: true, onClick: () => triggerTake(false) },
      ...(conceptKey ? [{ label: '? why this works', ariaLabel: 'Explain the vocal science for this lesson', onClick: () => bellExplain(conceptKey, true) }] : []),
      ...(app.trackId === 'singer' ? [{ label: '♪ ref', ariaLabel: 'Play the reference notes', onClick: playReference }] : []),
      ...(needsVowelRef ? [{ label: '♪ hear room', ariaLabel: 'Play a manual vowel resonance cue', onClick: () => playVowelReference(app.trackId) }] : []),
      { label: 'easy', ariaLabel: 'Check in: my throat feels easy', onClick: () => somaticCheckIn('easy', safe) },
      { label: 'tight', ariaLabel: 'Check in: my throat feels tight', onClick: () => somaticCheckIn('tight', safe) },
      { label: 'unsure', ariaLabel: 'Check in: I am not sure how my throat feels', onClick: () => somaticCheckIn('unsure', safe) },
      { label: '← path', onClick: () => { app.pathLessonIndex = -1; app.drillActive = false; app.drillStep = 0; syncSubtleHud(); speak(`**${lesson.title}** stays parked right here whenever you\'re ready.`, [
        { label: '● open it', primary: true, onClick: () => startPathLesson(safe) }
      ], { face: ':3' }); } }
    ];
    const nextEntry = (safe + 1 < Curriculum.TOTAL_LESSONS) ? Curriculum.lessonEntryAt(safe + 1) : null;
    const nextPrepNote = nextEntry ? ` this also sets you up for **${nextEntry.lesson.title}** next.` : '';
    const memNote = WordMemory.whisperFor(app.trackId);
    speak(`**${lesson.title}** · ${entry.unit.title} · stone ${safe + 1}/${Curriculum.TOTAL_LESSONS}\n${goalText}\n\n${cueText}${nextPrepNote}${memNote}\n\n**${tr.short}** tape is slotted. one honest take clears this stone.`, actions, { face: ':3c', glyph: '✦' });
  }

  // A body check is not a score. It gives the next smallest useful action and
  // never touches the path, the ledger, or the streak.
  function somaticCheckIn(feel, lessonIndex) {
    AudioEngine.playClick(feel === 'easy' ? 660 : 420);
    app.earTwitchL = 0.45;
    const back = () => {
      if (Number.isInteger(lessonIndex)) startPathLesson(lessonIndex);
      else startFullDrill(app.drillStep);
    };
    if (feel === 'unsure') {
      speak('being unsure is completely normal, noticing how your throat feels takes practice. take one quiet [[breath|breath]], hum the laziest note you own, and let that be your baseline.', [
        { label: '● take it gently', primary: true, onClick: () => triggerTake(false) },
        { label: '← back to lesson', onClick: back }
      ], { face: ':3', glyph: '○' });
      return;
    }
    if (feel === 'easy') {
      speak('easy is the whole goal. keep your jaw loose and your [[breath|breath]] calm, you don\'t need extra volume.', [
        { label: '● take the stone', primary: true, onClick: () => triggerTake(false) },
        { label: '← back to lesson', onClick: back }
      ], { face: '^ ^', glyph: '✦' });
      return;
    }
    speak('tightness is good feedback to catch early. drop your shoulders, let one silent sigh out, and try a tiny hum before you hit record.\n\nwe can take the line half as loud, [[vocal_weight|weight]] is allowed to stay whisper-light.', [
      { label: '● try a quiet take', primary: true, onClick: () => triggerTake(false) },
      { label: '← back to lesson', onClick: back }
    ], { face: ':3', glyph: '○' });
  }

  function handlePathNode(index) {
    if (!Curriculum || !app.path) return;
    if (app.mode !== 'studio') return;
    if (app.introActive) {
      const savedIntro = app.lastSpeakState;
      const resumeIntro = () => {
        if (savedIntro) {
          speak(savedIntro.rawText, savedIntro.actions, savedIntro.opts);
        } else {
          app.introActive = false;
          app.introStep = 0;
        }
      };
      const jumpToStone = () => {
        app.introActive = false;
        app.introStep = 0;
        handlePathNode(index);
      };
      speak('the path stones open as soon as we wrap up this quick intro. want to finish the intro or jump straight into the path?', [
        { label: '← back to intro', primary: true, onClick: resumeIntro },
        { label: 'open path now', onClick: jumpToStone }
      ], { face: ':3', skipHistory: true });
      return;
    }
    const state = Curriculum.allStates(app.path).find((entry) => entry.index === Number(index));
    if (!state) return;
    app.pathUnit = state.unitIndex;
    paintPathPanel();
    if (state.state === 'locked') {
      AudioEngine.playClick(320);
      speak('that stone is still locked. finish the glowing one first and it\'ll open right up.', [], { face: ':3c' });
      return;
    }
    startPathLesson(state.index);
  }

  const btnToggleSpeech = byId('btnToggleSpeech');
  function setSpeechCollapsed(collapsed) {
    if (!speechBubble) return;
    speechBubble.classList.toggle('collapsed', !!collapsed);
    if (btnToggleSpeech) {
      btnToggleSpeech.textContent = collapsed ? '▴' : '▾';
      btnToggleSpeech.setAttribute('aria-label', collapsed ? 'Show chat box' : 'Hide chat box');
      btnToggleSpeech.title = collapsed ? 'Show chat' : 'Hide chat';
    }
  }
  if (btnToggleSpeech) {
    btnToggleSpeech.addEventListener('click', (e) => {
      e.stopPropagation();
      setSpeechCollapsed(!speechBubble.classList.contains('collapsed'));
    });
  }
  if (speechBubble) {
    speechBubble.addEventListener('click', (e) => {
      if (speechBubble.classList.contains('collapsed') && e.target !== btnToggleSpeech) {
        setSpeechCollapsed(false);
      }
    });
  }

  function speak(rawText, actions = [], opts = {}) {
    clearInterval(typeTimer);
    if (!opts.skipHistory) {
      app.lastSpeakState = { rawText, actions, opts };
    }
    speechBubble.classList.add('visible');
    speechBubble.setAttribute('aria-busy', 'true');
    speechActions.innerHTML = '';
    nameplateGlyph.textContent = opts.glyph || '✦';
    announce(rawText);

    // Intro beats are allowed to leave a mood behind; every later line starts
    // from Bell's ordinary face again unless it asks for one.
    if (app.introActive) {
      app.reactEmote = 'none';
      app.reactTimer = 0;
    }
    if (opts.mood) {
      app.reactEmote = opts.mood;
      app.reactTimer = opts.moodTime || 4.5;
    }
    if (opts.petals) spawnPetals(18);
    if (opts.spooky) spawnSpookyGlyphs(11);

    if (opts.diagram) {
      let sketch = renderDiagramSVG(opts.diagram);
      if (app.reduceMotion) {
        // SVG SMIL ignores the stylesheet's reduced-motion rule. Strip the
        // moving parts so a calm room keeps the diagram, not the animation.
        sketch = sketch.replace(/<animate\b[^>]*\/>/g, '').replace(/<animate\b[\s\S]*?<\/animate>/g, '');
      }
      bubbleSketch.innerHTML = `${sketch}<div class="bubble-sketch-cap">${escapeSpeech(opts.caption || '')}</div>`;
      bubbleSketch.classList.add('show');
    } else {
      bubbleSketch.classList.remove('show');
      bubbleSketch.innerHTML = '';
    }

    const emoticon = opts.face !== undefined ? opts.face : ':3';

    const tokens = [];
    const parts = rawText.split(/(\[\[[^\]]+\]\]|\{\{[^}]+\}\}|\*\*[^*]+\*\*|\*[^*]+\*)/g);
    parts.forEach(p => {
      if (p.startsWith('[[') && p.endsWith(']]')) {
        const inner = p.slice(2, -2);
        const sep = inner.indexOf('|');
        const key = sep >= 0 ? inner.slice(0, sep) : inner;
        const label = (sep >= 0 ? inner.slice(sep + 1) : inner).toLowerCase();
        for (const ch of label) tokens.push({ ch, tag: 'jargon', key });
      } else if (p.startsWith('{{') && p.endsWith('}}')) {
        const inner = p.slice(2, -2);
        const sep = inner.indexOf('|');
        const cls = sep >= 0 ? inner.slice(0, sep) : 'spooky';
        const label = (sep >= 0 ? inner.slice(sep + 1) : inner).toLowerCase();
        for (const ch of label) tokens.push({ ch, tag: 'styled', cls });
      } else if (p.startsWith('**') && p.endsWith('**')) {
        for (const ch of p.slice(2, -2).toLowerCase()) tokens.push({ ch, tag: 'strong' });
      } else if (p.startsWith('*') && p.endsWith('*')) {
        for (const ch of p.slice(1, -1).toLowerCase()) tokens.push({ ch, tag: 'em' });
      } else {
        for (const ch of p.toLowerCase()) tokens.push({ ch, tag: null });
      }
    });

    let i = 0;
    app.talkingTimer = app.reduceMotion ? 0 : Math.min(2.8, tokens.length * 0.028);
    speechText.innerHTML = '';

    function renderUpTo(n) {
      let html = '';
      let k = 0;
      while (k < n) {
        const tk = tokens[k];
        if (!tk.tag) {
          if (tk.ch === '\n') {
            // A double line break is a paragraph gap, not a full empty line.
            // Keeping it at 12px recovers stage without shrinking the type.
            if (k + 1 < n && tokens[k + 1].ch === '\n') {
              html += '<span class="speech-para"></span>';
              k += 2;
            } else {
              html += '<br/>';
              k += 1;
            }
            continue;
          }
          html += escapeSpeech(tk.ch);
          k += 1;
          continue;
        }

        // Keep a whole styled or interactive run in one node. Character-sized
        // buttons made the AX tree unusable and split Bell's words apart.
        const runClass = tk.cls || null;
        let text = '';
        let end = k;
        while (
          end < n &&
          tokens[end].tag === tk.tag &&
          tokens[end].key === tk.key &&
          (tokens[end].cls || null) === runClass
        ) {
          text += tokens[end].ch;
          end += 1;
        }

        if (tk.tag === 'jargon') {
          html += `<span class="jargon-term" data-jargon="${escapeSpeech(tk.key)}" role="button" tabindex="0" aria-label="${escapeSpeech(plainSpeech(text))}, explain">${escapeSpeech(text)}</span>`;
        } else if (tk.tag === 'styled') {
          html += `<span class="${escapeSpeech(runClass || 'spooky')}">${escapeSpeech(text)}</span>`;
        } else if (tk.tag === 'strong') {
          html += `<strong>${escapeSpeech(text)}</strong>`;
        } else if (tk.tag === 'em') {
          html += `<em>${escapeSpeech(text)}</em>`;
        } else {
          html += escapeSpeech(text);
        }
        k = end;
      }
      if (n >= tokens.length && emoticon) {
        html += `<span class="speech-emoticon" aria-hidden="true">${escapeSpeech(emoticon)}</span>`;
      }
      speechText.innerHTML = html;
    }

    function renderActions() {
      speechActions.innerHTML = '';
      speechBubble.setAttribute('aria-busy', 'false');
      actions.forEach(act => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'bubble-link' + (act.primary ? ' primary-ask' : '');
        btn.textContent = act.label;
        if (act.profile) btn.dataset.profile = act.profile;
        if (act.somatic) btn.dataset.somatic = act.somatic;
        if (act.ariaLabel) btn.setAttribute('aria-label', act.ariaLabel);
        btn.addEventListener('click', act.onClick);
        speechActions.appendChild(btn);
      });
      if (opts.focusAction && actions.length) {
        const first = speechActions.querySelector('button');
        if (first) {
          try { first.focus({ preventScroll: true }); } catch (e) {}
        }
      }
    }

    if (app.reduceMotion || opts.instant) {
      renderUpTo(tokens.length);
      renderActions();
      speechBubble.setAttribute('aria-busy', 'false');
      return;
    }

    typeTimer = setInterval(() => {
      i += 2;
      const cur = Math.min(i, tokens.length);
      renderUpTo(cur);
      if (cur > 0 && cur <= tokens.length && cur % 2 === 0) {
        AudioEngine.playTalkBlip(tokens[cur - 1].ch);
        app.speechBob = 1.0;
      }
      if (cur >= tokens.length) {
        clearInterval(typeTimer);
        renderActions();
        speechBubble.setAttribute('aria-busy', 'false');
      }
    }, 26);
  }

  // Click delegation for any highlighted term: in Bell's line, a sheet or the
  // ledger summary. Sheets answer in place; the room answers in the console.
  document.addEventListener('click', (event) => {
    const term = event.target && event.target.closest
      ? event.target.closest('.jargon-term')
      : null;
    if (!term) return;
    handleJargonActivate(term);
  });

  function bellExplain(key, returnable = false, extra = {}) {
    if (key === 'obj_book') {
      bellReadFieldManual();
      return;
    }
    if (key === 'obj_manual') {
      bellReadFieldManual();
      return;
    }
    const ans = BELL_ANSWERS[key];
    if (!ans) return;
    AudioEngine.playClick(600);
    app.pokeBounce = 0.45;
    app.hatVel = 3.2;

    const prev = returnable ? app.lastSpeakState : null;
    let actions = [];
    if (app.phase === 'breakdown' && app.selectedWordIdx >= 0) {
      actions.push({ label: '← back to word', onClick: () => selectWord(app.selectedWordIdx, false) });
    } else if (prev) {
      actions.push({ label: '← back', onClick: () => speak(prev.rawText, prev.actions, prev.opts) });
    }
    if (['resonance_f2', 'vocal_weight', 'pitch_floor', 'dark_resonance', 'yawn_space', 'breath', 'tongue_arch'].includes(key)) {
      actions.push({ label: 'record a take', primary: true, onClick: () => triggerTake(false) });
    }
    if (extra.actions) actions = extra.actions;
    const text = extra.suffix ? ans.say + '\n\n' + extra.suffix : ans.say;
    speak(text, actions, {
      diagram: ans.diagram,
      caption: ans.caption,
      face: ans.face,
      glyph: '✦',
      skipHistory: true,
      focusAction: !!extra.actions
    });
  }

  function triggerWritingSpell() {
    app.writingTimer = 2.4;
    AudioEngine.playWriteScratch();
  }

  function bellReadFieldManual() {
    openOverlay('ledger');
  }

  function spawnPetals(count = 12) {
    if (app.reduceMotion) return;
    const glyphs = ['❀', '✿', '♡', '✧'];
    for (let i = 0; i < count; i++) {
      const sp = createAsciiSprite(glyphs[i % glyphs.length], i % 3 === 0 ? '#f38ba8' : '#f5c2e7', 0.20);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      sp.position.set(
        catRoot.position.x + Math.cos(ang) * (0.40 + Math.random() * 0.18),
        catRoot.position.y + 0.98 + Math.sin(ang) * 0.24,
        catRoot.position.z + 0.26
      );
      sp.userData = {
        vx: Math.cos(ang) * (0.05 + Math.random() * 0.06),
        vy: 0.10 + Math.random() * 0.10,
        gravity: -0.035,
        petal: true,
        sway: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.9,
        life: 3.0 + Math.random() * 1.2,
        maxLife: 4.0
      };
      sp.userData.maxLife = sp.userData.life;
      scene.add(sp);
      bellBursts.push(sp);
    }
  }

  function spawnSpookyGlyphs(count = 9) {
    if (app.reduceMotion) return;
    const glyphs = ['†', '◈', 'ᛟ', '♰', '⌁', 'ʘ', '✧', '♱', '☾'];
    const colors = ['#f5c2e7', '#cba6f7', '#f38ba8'];
    for (let i = 0; i < count; i++) {
      const sp = createAsciiSprite(glyphs[i % glyphs.length], colors[i % colors.length], 0.18);
      const ang = -Math.PI * 0.15 + (i / Math.max(1, count - 1)) * Math.PI * 1.3;
      sp.position.set(
        catRoot.position.x + Math.cos(ang) * (0.40 + Math.random() * 0.20),
        catRoot.position.y + 1.00 + Math.sin(ang) * 0.22,
        catRoot.position.z + 0.30
      );
      sp.userData = {
        vx: Math.cos(ang) * (0.02 + Math.random() * 0.04),
        vy: 0.03 + Math.random() * 0.05,
        gravity: 0,
        spooky: true,
        life: 1.7 + Math.random() * 0.8,
        maxLife: 2.4
      };
      sp.userData.maxLife = sp.userData.life;
      scene.add(sp);
      bellBursts.push(sp);
    }
  }

  function startEntryWalkthrough() {
    document.body.classList.add('in-studio');
    hudControlsGroup.visible = false;
    hudRightGroup.visible = true;
    hudPropsGroup.visible = true;
    syncSubtleHud();
    spawnBellBurst(['✦', '♪', '✧'], '#f5c2e7', 5);
    app.profile.sessionsCount = (app.profile.sessionsCount || 0) + 1;
    const realTakes = app.takes.filter(t => !t.demo);
    const showFullIntro = app.replayIntro || !app.profile.visited;
    app.replayIntro = false;

    if (showFullIntro) {
      app.introActive = true;
      app.introStep = 1;
      showIntroLine(1);
    } else {
      const tr = TRACKS[app.trackId];
      const sameTrack = app.takes.filter(t => t.trackId === app.trackId && !t.demo);
      let memLine = `welcome back! i kept your **${tr.name}** tape queued up.`;
      if (sameTrack.length >= 2) {
        const first = sameTrack[0];
        const last = sameTrack[sameTrack.length - 1];
        const df0 = last.avgF0 - first.avgF0;
        const df2 = last.avgF2 - first.avgF2;
        memLine = `welcome back! (${realTakes.length} takes logged in my field manual)\non **${tr.name}**, you're sitting around **${last.avgF0} hz** (${df0 >= 0 ? '+' : ''}${df0} hz) and **F2 ${last.avgF2} hz** (${df2 >= 0 ? '+' : ''}${df2}).`;
      } else if (sameTrack.length === 1) {
        memLine = `welcome back! last time on **${tr.name}** you hit **${sameTrack[0].avgF0} hz** · [[resonance_f2|F2]] **${sameTrack[0].avgF2} hz**.`;
      }
      const line = studioDeckLine(app.trackId);
      speak(`${memLine}\n**${currentDeckLabel()}** · "${line.text}"\nwant a **3-step full drill**, this deck line, or a quick take?`, [
        { label: '✦ full drill (3 steps)', primary: true, onClick: () => startFullDrill() },
        { label: '● take this line', onClick: () => { app.drillActive = false; syncSubtleHud(); triggerTake(false); } },
        { label: 'next line →', ariaLabel: 'Next deck line', onClick: cycleDeck },
        { label: 'swap tape', onClick: () => openTapeChooser() }
      ], { face: ':3c', glyph: '✦' });
    }
    ProfileStore.save(app.profile);
    reportNativeState();
  }

  function isEmbeddedIframe() {
    try { return window.self !== window.top; } catch (e) { return true; }
  }

  function openInTopTab() {
    try {
      window.open(window.location.href, '_blank', 'noopener');
    } catch (e) {
      window.location.href = window.location.href;
    }
  }

  async function primeMicAndReload(resumeStep = 5) {
    if (NATIVE && typeof NATIVE.requestMic === 'function') {
      try { await NATIVE.requestMic(); } catch (e) {}
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const acts = [];
      if (isEmbeddedIframe()) acts.push({ label: '↗ open in full tab (unlocks mic)', primary: true, onClick: openInTopTab });
      acts.push({ label: 'continue anyway >>', primary: !acts.length, onClick: () => showIntroLine(resumeStep) });
      speak('this browser context cannot reach a microphone, embedded iframes often block mic access until opened in their own tab.', acts, { face: ':3c', glyph: '!' });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
      await refreshMicDevices();
      try {
        sessionStorage.setItem('b3ll_mic_resume', JSON.stringify({ step: resumeStep, inStudio: true }));
      } catch (e) {}
      window.location.reload();
    } catch (err) {
      const fail = AudioEngine.micFailure(err);
      setMicStatus(fail.message);
      const acts = [];
      if (fail.inIframe || isEmbeddedIframe()) {
        acts.push({ label: '↗ open in full tab (unlocks mic)', primary: true, onClick: openInTopTab });
      }
      acts.push({
        label: '↻ reload & check mic',
        primary: !acts.length,
        onClick: () => {
          try { sessionStorage.setItem('b3ll_mic_resume', JSON.stringify({ step: resumeStep, inStudio: true })); } catch (e) {}
          window.location.reload();
        }
      });
      acts.push({ label: 'skip for now >>', onClick: () => showIntroLine(resumeStep) });
      speak((fail.message || 'the microphone did not open.').toLowerCase() + (isEmbeddedIframe() ? '\n\nitch.io embeds run inside a cross-origin iframe that blocks browser microphone access, tap "open in full tab" above to run directly on https with your mic unlocked.' : '\n\nallow the mic in your browser/system settings, then reload so i can detect it.'), acts, { face: ':3c', glyph: '!' });
    }
  }

  function showIntroLine(step) {
    app.introStep = step;

    if (step === 1) {
      speak('Hey! I\'m **b3ll**, welcome to the parlor :3', [
        { label: 'next >>', primary: true, onClick: () => showIntroLine(2) }
      ], { face: ':3', glyph: '✦', focusAction: true });
      return;
    }

    if (step === 2) {
      speak('**Rose** built me out of spare parts, good DSP, and late-night spite to help her with vocal training.\n\nShe\'s graduated now, so my {{spooky|digital ghost}} runs the desk for anyone else building their own voice.', [
        { label: 'next >>', primary: true, onClick: () => showIntroLine(3) }
      ], { face: '♡', glyph: '✧', petals: true, spooky: true, mood: 'doting', moodTime: 3.2, focusAction: true });
      return;
    }

    if (step === 3) {
      AudioEngine.playClick(540);
      speak('Pick the tape you want to start on, you can swap anytime.\n\n{{whisper|( and before you ask... )}} everything here runs 100% offline. zero cloud, zero accounts, zero audio saved to disk.', [
        { label: 'feminization', profile: 'fem', onClick: () => chooseProfile('fem') },
        { label: 'masculinization', profile: 'masc', onClick: () => chooseProfile('masc') },
        { label: 'androgyny', profile: 'nb', onClick: () => chooseProfile('nb') },
        { label: 'singer', profile: 'singer', onClick: () => chooseProfile('singer') }
      ], { face: ':3c', glyph: '✦' });
      return;
    }

    if (step === 4) {
      speak('i\'m fiercely protective about data privacy, especially for people like us. your voice belongs to *you*, not a server.\n\nbefore we start, let\'s wake up your microphone so your browser actually detects it, i\'ll reload once cleanly after you allow it so your inputs show up.', [
        { label: '● allow & detect mic', primary: true, onClick: () => primeMicAndReload(5) },
        { label: 'skip for now >>', onClick: () => showIntroLine(5) }
      ], { face: ':3', glyph: '♥', mood: 'blush', moodTime: 4.2, focusAction: true });
      return;
    }

    if (step === 5) {
      speak('One quiet safety hatch: tap **X** anywhere and the whole parlor vanishes behind an ordinary offline notes page, stops the mic, purges RAM audio, pauses the room.', [
        { label: 'next >>', primary: true, onClick: () => showIntroLine(6) }
      ], { face: ':3c', glyph: '!', focusAction: true });
      return;
    }

    if (step === 6) {
      speak('Hit **Shift+X** whenever the coast is clear to bring the parlor right back.', [
        { label: 'next >>', primary: true, onClick: () => showIntroLine(7) }
      ], { face: ':3', glyph: '✦', focusAction: true });
      return;
    }

    if (step === 7) {
      speak('Hopefully you never need it, but it\'s wired in just in case.', [
        { label: 'next >>', primary: true, onClick: () => showIntroLine(8) }
      ], { face: ':3c', glyph: '✦', focusAction: true });
      return;
    }

    if (step === 8) {
      speak('No mystery jargon in this room.\n\nTap any glowing term, like [[resonance_f2|F2]] or [[vocal_folds|vocal folds]], and I\'ll sketch what your anatomy is doing right here. Poke as many as you like; the lesson waits.', [
        { label: 'got it >>', primary: true, onClick: () => showIntroFinal() }
      ], { face: '^ ^', glyph: '✦', focusAction: true });
      return;
    }
  }

  function chooseProfile(id) {
    if (!TRACKS[id]) return;
    selectTrack(id, true);
    app.profile.visited = true;
    app.profile.trackId = id;
    ProfileStore.save(app.profile);
    AudioEngine.playClick(560);
    spawnBellBurst(['✦', '♪'], TRACKS[id].hex, 4);
    app.reactEmote = 'happy';
    app.reactTimer = 1.0;
    showIntroLine(4);
  }

  function showIntroFinal() {
    app.introStep = 11;
    speak('The parlor\'s yours now.\n\nTap a stone on the path, slot a tape, or hit the red **TAKE** key whenever you\'re ready. We work one variable at a time.\n\nZero gender grades, zero weird scores, just honest ears and a clean ledger of your own craft.', [
      { label: 'make yourself at home ✦', primary: true, onClick: finishIntro }
    ], { face: ':3', glyph: '✦', focusAction: true });
  }

  function finishIntro() {
    app.introActive = false;
    app.introStep = 0;
    app.lastSpeakState = null;
    speechBubble.classList.remove('visible');
    speechBubble.setAttribute('aria-busy', 'false');
    speechText.innerHTML = '';
    speechActions.innerHTML = '';
    bubbleSketch.classList.remove('show');
    bubbleSketch.innerHTML = '';
    app.profile.visited = true;
    ProfileStore.save(app.profile);
    reportNativeState();
  }

  function openTapeChooser() {
    AudioEngine.playClick(520);
    speak('which tape are we slotting into the deck?', [
      { label: 'feminization', primary: app.trackId === 'fem', onClick: () => selectTrack('fem') },
      { label: 'masculinization', primary: app.trackId === 'masc', onClick: () => selectTrack('masc') },
      { label: 'androgyny', primary: app.trackId === 'nb', onClick: () => selectTrack('nb') },
      { label: 'singer', primary: app.trackId === 'singer', onClick: () => selectTrack('singer') }
    ], { face: ':3', glyph: '♪' });
  }

  function startFullDrill(stepIdx = 0) {
    app.drillActive = true;
    app.drillStep = stepIdx;
    app.pathLessonIndex = -1;
    app.profile.preferredMode = 'full_drill';
    ProfileStore.save(app.profile);
    resetStudioToIdle();
    syncSubtleHud();

    const meta = DRILL_META[app.trackId] || DRILL_META.fem;
    const step = meta[Math.max(0, Math.min(2, Number(stepIdx) || 0))];
    const line = step && step.deck ? studioDeckLine(app.trackId) : null;
    const intro = step ? step.intro + (line ? '\n\n"' + line.text + '"' : '') : 'ready for a quiet three-step drill?';
    AudioEngine.playClick(620);
    speak(intro, [
      { label: '● record step', primary: true, onClick: () => triggerTake(false) },
      { label: 'easy', ariaLabel: 'Check in: my throat feels easy', onClick: () => somaticCheckIn('easy', null) },
      { label: 'tight', ariaLabel: 'Check in: my throat feels tight', onClick: () => somaticCheckIn('tight', null) },
      ...(app.trackId === 'singer' ? [{ label: '♪ ref', ariaLabel: 'Play the reference notes', onClick: playReference }] : [])
    ], { face: 'o.o', glyph: '✦' });
  }

  function selectTrack(id, silent = false) {
    if (!TRACKS[id]) return;
    if (app.phase === 'recording') {
      speak('finish this take first - then we can swap the tape.', [
        { label: '■ stop take', primary: true, onClick: finishTakeAndSpellcast }
      ], { face: ':3c' });
      return;
    }
    if (app.overlay) closeOverlay({ silent: true });

    app.trackId = id;
    app.profile.trackId = id;
    app.drillActive = false;
    app.drillStep = 0;
    app.deckSlot = deckSlotFor(id);
    ProfileStore.save(app.profile);
    const tr = TRACKS[id];
    app.cassFlipVel = 16;
    syncSubtleHud();
    if (!silent) {
      AudioEngine.playClick(500);
      resetStudioToIdle();
      spawnBellBurst(['♪', '✦'], tr.hex, 3);
      const line = studioDeckLine(id);
      speak(`slotted in **${tr.name}**! **${currentDeckLabel()}**: "${line.text}"\nwant a **full 3-step drill** or a quick single take?`, [
        { label: '✦ full drill', primary: true, onClick: () => startFullDrill(0) },
        { label: '● quick take', onClick: () => triggerTake(false) },
        { label: 'next line →', onClick: cycleDeck }
      ], { face: ':3' });
    }
    reportNativeState();
  }

  function ringArrivalBell() {
    if (app.mode !== 'intro' || app.introStage !== 'bell') return;
    AudioEngine.playBellRing();
    app.introHover = false;
    app.hatVel = 3.4;

    if (app.reduceMotion) {
      app.introStage = 'formed';
      introBellGroup.visible = false;
      introVoxels.forEach((v) => {
        v.position.copy(v.userData.home);
        v.rotation.set(0, 0, 0);
        v.scale.setScalar(1);
      });
      enterStudio();
      return;
    }

    app.introStage = 'forming';
    app.formT = 0;
  }

  function enterStudio() {
    if (app.mode !== 'intro') return;
    if (ringBell) ringBell.hidden = true;
    if (app.overlay) closeOverlay({ silent: true });
    AudioEngine.playIntroSwoosh();
    app.introStage = 'leaving';
    roomGroup.visible = true;
    catRoot.visible = true;

    if (app.reduceMotion) {
      app.mode = 'studio';
      app.enterT = 1;
      app.hopT = 1;
      app.hopDone = true;
      introGroup.visible = false;
      camera.position.copy(STUDIO_CAM_POS);
      camera.lookAt(STUDIO_CAM_LOOK);
      catRoot.position.set(BELL_REST_X, BELL_REST_Y, BELL_REST_Z);
      catRoot.scale.setScalar(BELL_SCALE);
      document.body.classList.add('in-studio');
      startEntryWalkthrough();
      reportNativeState();
      return;
    }

    app.mode = 'entering';
    app.enterT = 0;
    app.hopT = 0;
    app.hopDone = false;
    catRoot.position.set(0.04, -0.10, -0.26);
    document.body.classList.add('in-studio');
    reportNativeState();
  }



  /* =========================================================================
     11. CORE FLOW: RECORD A TAKE -> SPELLCAST -> BELL REACHES INTO CRT -> BREAKDOWN
  ========================================================================= */
  let demoTimer = null;

  function resetStudioToIdle() {
    clearTimeout(demoTimer);
    if (app.phase === 'recording') AudioEngine.stopMic();
    app.phase = 'idle';
    app.phaseTime = 0;
    app.recordingStartedAt = 0;
    app.usedRealMic = false;
    app.takeIsDemo = false;
    app.takeNode = null;
    app.liveWeight = 0.45;
    const guide = document.getElementById('practiceGuide');
    if (guide) { guide.hidden = true; guide.textContent = ''; }
    practiceCard.classList.remove('trace-guide');
    app.selectedWordIdx = -1;
    spellGroup.visible = false;
    waveRibbon.visible = false;
    practiceCard.classList.remove('show');
    practiceCard.classList.remove('demo');
    wordStrip.classList.remove('show');
    wordStrip.innerHTML = '';
    speechBubble.setAttribute('aria-busy', 'false');
    AudioEngine.clearRecording();
    reportNativeState();
  }

  function showMicFailure(result) {
    const reason = result && result.reason;
    const isMac = /mac/i.test(navigator.platform || navigator.userAgent || '');
    const osLabel = isMac ? 'macOS' : (/win/i.test(navigator.platform || '') ? 'Windows' : 'your system');
    let line = (result && result.message) ? result.message.toLowerCase() : 'the mic didn\'t open, so i have nothing honest to measure.';
    if (reason === 'iframe_blocked' || isEmbeddedIframe()) {
      line = 'itch.io\'s embedded iframe is blocking browser microphone permissions (' + (result && result.message ? result.message.toLowerCase() : 'permissions policy') + '). open b3ll in a full browser tab to unlock your mic!';
    } else if (reason === 'denied') {
      line = `${osLabel} or your browser is holding the microphone door shut, i won\'t fake numbers until it\'s open.`;
    } else if (reason === 'missing') {
      line = 'i don\'t see a microphone plugged in right now.';
    } else if (reason === 'busy') {
      line = 'another app is currently hogging the microphone.';
    } else if (reason === 'unavailable') {
      line = 'this room can\'t reach a microphone right now (web builds need https or localhost).';
    }

    const actions = [];
    if (isEmbeddedIframe()) {
      actions.push({ label: '↗ open in full tab (unlocks mic)', primary: true, onClick: openInTopTab });
    } else if (NATIVE && typeof NATIVE.openMicSettings === 'function') {
      actions.push({ label: 'open mic settings', primary: true, onClick: openMicSettings });
    } else {
      actions.push({
        label: 'how to allow the mic',
        primary: true,
        onClick: () => speak('this browser keeps microphone permission in its own site controls, click the padlock in the address bar, allow microphone, then reload.', [], { face: ':3c' })
      });
    }
    actions.push({
      label: '↻ reload to detect mic',
      onClick: () => {
        try { sessionStorage.setItem('b3ll_mic_resume', JSON.stringify({ step: 0, inStudio: true })); } catch (e) {}
        window.location.reload();
      }
    });
    setMicStatus((result && result.message) || 'The microphone did not start.');
    speak(line + '\n\nnothing was measured and nothing was saved.', actions, { face: ':3c', glyph: '!' });
  }

  async function triggerTake(forceSample = false) {
    if (app.overlay) closeOverlay({ silent: true });
    if (app.mode === 'intro') { enterStudio(); return; }

    if (app.phase === 'recording') {
      finishTakeAndSpellcast();
      return;
    }
    if (app.phase === 'casting' || app.phase === 'pulling' || app.phase === 'arming') return;

    const tr = TRACKS[app.trackId];
    const script = currentTakeScript();
    app.currentScript = script;
    app.takeNode = app.pathLessonIndex >= 0 && Curriculum ? Curriculum.lessonAt(app.pathLessonIndex) : null;
    app.takeMode = app.pathLessonIndex >= 0 ? 'path' : (app.drillActive ? 'drill' : 'quick');
    app.deckSlot = deckSlotFor(app.trackId);
    app.analysisTargetHz = scriptTargetHz(script);
    app.analysisTargetList = scriptTargetHzList(script);
    const prompt = app.takeNode && app.takeNode.mechanic === 'slice' && app.takeNode.prompt
      ? app.takeNode.prompt[app.trackId]
      : null;
    const phraseText = prompt || script.text;
    waveRibbon.visible = false;
    wordStrip.classList.remove('show');
    wordStrip.innerHTML = '';

    app.takeIsDemo = !!forceSample;
    app.micError = null;
    app.lastPathEvent = null;
    app.lastAcoustics = null;
    app.lastTakeIndex = -1;
    app.lastSomatic = null;
    app.lastRootCalibrated = null;

    if (forceSample) {
      AudioEngine.stopMic();
      AudioEngine.clearRecording();
      app.usedRealMic = false;
    } else {
      app.phase = 'arming';
      const mic = await AudioEngine.startMic();
      if (app.panic) {
        AudioEngine.stopMic();
        app.phase = 'idle';
        app.usedRealMic = false;
        reportNativeState();
        return;
      }
      if (!mic || !mic.ok) {
        app.usedRealMic = false;
        app.phase = 'idle';
        app.recordingStartedAt = 0;
        showMicFailure(mic || { reason: 'unavailable' });
        reportNativeState();
        return;
      }
      app.usedRealMic = true;
      refreshMicDevices();
      if (app.settings.micDeviceId !== AudioEngine.deviceId) {
        app.settings.micDeviceId = AudioEngine.deviceId;
        app.profile.settings.micDeviceId = AudioEngine.deviceId;
        ProfileStore.save(app.profile);
      }
    }

    AudioEngine.playClick(620);
    app.phase = 'recording';
    app.phaseTime = 0;
    app.recordingStartedAt = performance.now();
    practiceCard.classList.toggle('demo', app.takeIsDemo);
    practiceCard.classList.toggle('trace-guide', !!app.takeNode && !!app.takeNode.trace);
    const guide = document.getElementById('practiceGuide');
    if (guide) {
      const guideText = app.takeNode && app.takeNode.trace
        ? ({ flat: ', ,  level target , , ', floor: ', ,  hold the floor , , ', weight: '◇ thin → full → thin ◇', arc: '⌒ pitch arc ⌒', lift: '↗ lift and stop', interval_steps: '▁▂▃▄▅ steps', messa_diamond: '◇ swell · release ◇', vibrato_wave: '∿ straight → bloom ∿' }[app.takeNode.trace] || ', ,  target , , ')
        : '';
      guide.textContent = guideText;
      guide.hidden = !guideText;
    }
    const noteGuide = app.trackId === 'singer' && Array.isArray(script.intervals)
      ? '\n' + script.intervals.map((interval) => Curriculum ? Curriculum.noteForInterval(app.profile.singRootMidi || 57, interval) : interval).join(' · ')
      : '';
    practicePhrase.textContent = (app.takeIsDemo ? 'SAMPLE · ' : '') + currentDeckLabel() + ' · “' + phraseText + '”' + noteGuide;
    practiceCard.classList.add('show');

    if (app.usedRealMic) {
      speak('ears perked! read the line below at your normal pace, then tap the red button when you\'re done.\n\ni\'m listening only for this take.', [
        { label: '■ stop take', primary: true, onClick: finishTakeAndSpellcast }
      ], { face: 'o.o', glyph: '●' });
    } else {
      speak('sample take: i\'ll run a make-believe voice through the monitor - no microphone, no measurements saved.\nwatch the readout anyway!', [], { face: 'o.o', glyph: '▶' });
      clearTimeout(demoTimer);
      demoTimer = setTimeout(() => {
        if (app.phase === 'recording') finishTakeAndSpellcast();
      }, 2800);
    }
    reportNativeState();
  }

  async function finishTakeAndSpellcast() {
    clearTimeout(demoTimer);
    if (app.phase !== 'recording' || app.finishingTake) return;
    app.finishingTake = true;

    const isDemo = app.takeIsDemo;
    const duration = app.recordingStartedAt ? (performance.now() - app.recordingStartedAt) / 1000 : 0;
    app.takeDuration = duration;
    if (app.usedRealMic) {
      try {
        app.lastAcoustics = await AudioEngine.finishRecording();
      } catch (e) {
        app.lastAcoustics = null;
      } finally {
        app.finishingTake = false;
      }
    } else {
      app.lastAcoustics = null;
      app.finishingTake = false;
    }
    practiceCard.classList.remove('show');

    const tr = TRACKS[app.trackId];
    const script = app.currentScript || currentTakeScript();
    const sliceTake = app.takeNode && app.takeNode.mechanic === 'slice';
    const activeWords = sliceTake
      ? ['slice 1', 'slice 2', 'slice 3', 'slice 4']
      : (scriptWordTexts(script).length ? scriptWordTexts(script) : tr.words);
    let results = null;
    let refusedFrames = 0;

    if (app.usedRealMic) {
      const frames = AudioEngine.liveFrames || [];
      const recBuf = AudioEngine.recordedAudioBuf;
      const bufDur = (recBuf && Number.isFinite(recBuf.duration) && recBuf.duration > 0.1)
        ? recBuf.duration
        : Math.max(0.12, duration);

      // Run offline Viterbi DP forced word aligner directly on decoded PCM when available
      let alignedPack = null;
      if (!sliceTake && recBuf && DSP && typeof DSP.alignWords === 'function') {
        try {
          const chCount = recBuf.numberOfChannels || 1;
          let mono;
          if (chCount === 1) {
            mono = recBuf.getChannelData(0);
          } else {
            mono = new Float32Array(recBuf.length);
            for (let c = 0; c < chCount; c++) {
              const cd = recBuf.getChannelData(c);
              for (let i = 0; i < recBuf.length; i++) mono[i] += cd[i] / chCount;
            }
          }
          alignedPack = DSP.alignWords(mono, recBuf.sampleRate, activeWords, app.lastAcoustics);
        } catch (e) {
          alignedPack = null;
        }
      }

      const hasAligned = alignedPack && Array.isArray(alignedPack.words) && alignedPack.words.length === activeWords.length && alignedPack.spokenCount > 0;
      const hasLive = frames.length >= Math.max(8, activeWords.length);

      if (hasAligned || hasLive) {
        const n = activeWords.length;
        const takeF0Fallback = (app.lastAcoustics && Number.isFinite(Number(app.lastAcoustics.f0)))
          ? Math.round(Number(app.lastAcoustics.f0))
          : (frames.length ? Math.round(frames.reduce((a, b) => a + b.f0, 0) / frames.length) : tr.f0Target[0]);
        const takeF2Fallback = (app.lastAcoustics && Number.isFinite(Number(app.lastAcoustics.f2)))
          ? Math.round(Number(app.lastAcoustics.f2))
          : (frames.length ? Math.round(frames.reduce((a, b) => a + b.f2, 0) / frames.length) : tr.f2Target[0]);
        const takeWFallback = (app.lastAcoustics && Number.isFinite(Number(app.lastAcoustics.weightNorm)))
          ? Number(app.lastAcoustics.weightNorm)
          : (frames.length ? frames.reduce((a, b) => a + b.weight, 0) / frames.length : 0.45);

        results = activeWords.map((word, idx) => {
          const al = hasAligned ? alignedPack.words[idx] : null;
          let avgF0, avgF2, avgW, sliceStart, sliceDur, spoken, measured;
          if (al) {
            sliceStart = al.sliceStart;
            sliceDur = al.sliceDur;
            spoken = !!al.spoken;
            measured = !!(al.measured && Number.isFinite(al.f0) && Number.isFinite(al.f2));
            avgF0 = measured ? al.f0 : null;
            avgF2 = measured ? al.f2 : null;
            avgW  = (measured && Number.isFinite(al.weight)) ? al.weight : null;
          } else {
            sliceStart = (idx / n) * bufDur;
            sliceDur = Math.max(0.12, bufDur / n);
            const tl = (app.lastAcoustics && Array.isArray(app.lastAcoustics.timeline)) ? app.lastAcoustics.timeline : [];
            const tlWin = tl.filter((x) => x.t >= sliceStart && x.t <= sliceStart + sliceDur);
            if (tlWin.length) {
              const f0s = tlWin.map((x) => x.f0).filter((v) => Number.isFinite(v));
              const f2s = tlWin.map((x) => x.f2).filter((v) => Number.isFinite(v));
              const ws  = tlWin.map((x) => x.weight).filter((v) => Number.isFinite(v));
              avgF0 = f0s.length ? Math.round(DSP.median(f0s)) : null;
              avgF2 = f2s.length ? Math.round(DSP.median(f2s)) : null;
              avgW  = ws.length ? DSP.median(ws) : null;
              spoken = f0s.length > 0;
              measured = f0s.length > 0 && f2s.length > 0;
            } else if (frames.length) {
              const s = Math.floor((idx / n) * frames.length);
              const e = Math.max(s + 1, Math.floor(((idx + 1) / n) * frames.length));
              const sl = frames.slice(s, e);
              avgF0 = Math.round(sl.reduce((a, b) => a + b.f0, 0) / sl.length);
              avgF2 = Math.round(sl.reduce((a, b) => a + b.f2, 0) / sl.length);
              avgW  = sl.reduce((a, b) => a + b.weight, 0) / sl.length;
              spoken = true;
              measured = true;
            } else {
              avgF0 = null; avgF2 = null; avgW = null; spoken = false; measured = false;
            }
          }

          let flat = false, concept = 'resonance_f2', cue = '';
          const vowelClass = Curriculum ? Curriculum.vowelClassFor(word) : 'CENTRAL';
          const f2Range = Curriculum ? Curriculum.f2TargetFor(app.trackId, vowelClass) : tr.f2Target;
          const f2HighGuard = app.trackId === 'singer' && Number.isFinite(avgF0) && avgF0 > 280;
          if (!measured) {
            flat = false; concept = 'quiet';
            cue = `**"${word}"** didn't have enough voiced sound to measure honestly on this take, so i left it ungraded.`;
          } else if (app.trackId === 'fem' && !f2HighGuard && avgF2 < f2Range[0]) {
            flat = true; concept = 'resonance_f2';
            cue = `on **"${word}"** (${avgF0} hz, ${vowelClass.toLowerCase()} vowel), your [[resonance_f2|F2 resonance]] slipped to ${avgF2} hz.\nlift a gentle [[tongue_arch|tongue arch]] forward - remember [[skull_conduction|skull conduction]] makes it feel *deeper* in your head when it lands!`;
          } else if (app.trackId === 'masc' && !f2HighGuard && avgF2 > f2Range[1]) {
            flat = true; concept = 'dark_resonance';
            cue = `on **"${word}"** (${vowelClass.toLowerCase()} vowel), your [[oral_space|oral space]] narrowed to ${avgF2} hz.\nlet a tiny whisper of [[yawn_space|yawn space]] open in the back - zero push.`;
          } else if (app.trackId === 'nb' && !f2HighGuard && (avgF2 < f2Range[0] || avgF2 > f2Range[1])) {
            flat = true; concept = 'resonance_f2';
            cue = `on **"${word}"** (${vowelClass.toLowerCase()} vowel), your resonance left the centered pocket at ${avgF2} hz.\nkeep the room balanced rather than chasing one edge.`;
          } else if (app.trackId === 'singer' && !f2HighGuard && (avgF2 < f2Range[0] || avgF2 > f2Range[1])) {
            flat = true; concept = 'resonance_f2';
            cue = `on **"${word}"** the vowel sat outside its class pocket at ${avgF2} hz.\nlet the vowel stay natural instead of forcing the ring.`;
          } else if (avgW > 0.64 && app.trackId !== 'masc') {
            flat = true; concept = 'vocal_weight';
            cue = `your [[vocal_weight|vocal weight]] pressed heavy on **"${word}"**.\nease off the [[breath|breath]] shove - totally fine if pitch dips slightly while your [[vocal_folds|vocal folds]] thin out.`;
          } else if (app.trackId !== 'singer' && (avgF0 < tr.f0Target[0] - 12 || avgF0 > tr.f0Target[1] + 20)) {
            flat = true; concept = 'pitch_floor';
            cue = `your [[pitch_floor|pitch floor]] drifted to ${avgF0} hz on **"${word}"**.\nsave one easy pocket of [[breath|breath]] for the end of the line!`;
          }
          if (sliceTake) { flat = false; concept = 'slice'; cue = ''; }
          return { word, f0: avgF0, f2: avgF2, weight: avgW, flat, concept, cue, sliceStart, sliceDur, spoken, measured };
        });
      } else {
        refusedFrames = frames.length;
      }
    } else {
      results = activeWords.map((word, idx) => {
        const base = tr.sample[idx % tr.sample.length];
        const cue = base.cue ? base.cue.replace(/"[^"]+"/g, `"${word}"`) : '';
        return { ...base, word, cue, sliceStart: (idx / activeWords.length) * 2.8, sliceDur: 2.8 / activeWords.length };
      });
    }

    if (!results) {
      app.phase = 'idle';
      app.recordingStartedAt = 0;
      app.usedRealMic = false;
      app.takeIsDemo = false;
      setMicStatus('The take had too little voiced sound to measure.');
      speak(`i didn't catch enough voiced sound to measure that honestly (${refusedFrames} frames).\n\nnothing was saved. try again a little closer to the mic, or take a breath first.`, [
        { label: 'try again', primary: true, onClick: () => triggerTake(false) }
      ], { face: ':3c', glyph: '○' });
      reportNativeState();
      return;
    }

    app.wordResults = results;
    const measuredF0s = app.wordResults.map((w) => w.f0).filter((v) => Number.isFinite(v));
    const measuredF2s = app.wordResults.map((w) => w.f2).filter((v) => Number.isFinite(v));
    const avgF0 = measuredF0s.length ? Math.round(measuredF0s.reduce((s, v) => s + v, 0) / measuredF0s.length) : 0;
    const avgF2 = measuredF2s.length ? Math.round(measuredF2s.reduce((s, v) => s + v, 0) / measuredF2s.length) : 0;
    const measuredF0 = app.lastAcoustics && Number.isFinite(Number(app.lastAcoustics.f0))
      ? Math.round(Number(app.lastAcoustics.f0)) : avgF0;
    const measuredF2 = app.lastAcoustics && Number.isFinite(Number(app.lastAcoustics.f2))
      ? Math.round(Number(app.lastAcoustics.f2)) : avgF2;
    const acoustics = app.lastAcoustics
      ? Object.assign({}, app.lastAcoustics, { f0: measuredF0, f2: measuredF2 })
      : null;

    const measuredWordsCount = app.wordResults.filter((w) => w.measured !== false && Number.isFinite(w.f0)).length;
    if (!isDemo && app.usedRealMic && !sliceTake && activeWords.length >= 4 && measuredWordsCount < Math.ceil(activeWords.length * 0.5)) {
      app.lastAcoustics = null;
      app.lastPathEvent = null;
      app.phase = 'idle';
      app.recordingStartedAt = 0;
      app.usedRealMic = false;
      app.takeIsDemo = false;
      setMicStatus(`Only caught ${measuredWordsCount} of ${activeWords.length} words clearly.`);
      speak(`i only caught **${measuredWordsCount} of ${activeWords.length} words** clearly on that take, so nothing was saved and the path did not move.\n\ntry speaking the full line at a comfortable pace so every word gets measured honestly.`, [
        { label: 'try again', primary: true, onClick: () => triggerTake(false) }
      ], { face: ':3c', glyph: '○' });
      reportNativeState();
      return;
    }

    if (!isDemo && app.usedRealMic && (!acoustics || !Number.isFinite(Number(acoustics.f0)) || !Number.isFinite(Number(acoustics.confidence)))) {
      // A failed decode is not a take. Do not fall back to rough live-frame
      // numbers, do not stamp a default confidence, and never move the path.
      app.lastAcoustics = null;
      app.lastPathEvent = null;
      app.phase = 'idle';
      app.recordingStartedAt = 0;
      app.usedRealMic = false;
      app.takeIsDemo = false;
      setMicStatus('That take could not be analysed honestly.');
      speak('i could not decode that take cleanly, so nothing was saved and the path did not move.\n\ntry once more when you are ready.', [
        { label: 'try again', primary: true, onClick: () => triggerTake(false) }
      ], { face: ':3c', glyph: '○' });
      reportNativeState();
      return;
    }

    if (!isDemo) {
      const take = {
        track: tr.name,
        trackId: app.trackId,
        avgF0: Math.max(40, Math.min(1200, measuredF0)),
        avgF2: Math.max(300, Math.min(6000, measuredF2)),
        ts: Date.now(),
        dur: Math.round(duration * 10) / 10,
        demo: false,
        drill: app.takeMode === 'drill',
        step: app.takeMode === 'drill' ? app.drillStep : null
      };
      if (acoustics) take.acoustics = acoustics;
      if (app.trackId === 'singer' && acoustics) {
        take.singing = {
          rootMidi: Number(app.profile.singRootMidi) || 57,
          centsMed: acoustics.centsMed,
          centsIqr: acoustics.centsIqr,
          rangeLoHz: acoustics.rangeLoHz || acoustics.f0P5,
          rangeHiHz: acoustics.rangeHiHz || acoustics.f0P95,
          vibRateHz: acoustics.vibRateHz,
          vibExtCents: acoustics.vibExtCents,
          vibPurity: acoustics.vibPurity,
          sprDb: acoustics.sprDb,
          glideBreaks: acoustics.glideBreaks,
          messaSym: acoustics.messaSym
        };
      }
      if (!isDemo && AudioVault && AudioEngine.recordedAudioBuf) {
        AudioVault.copyFromAudioBuffer(AudioEngine.recordedAudioBuf);
      }
      app.lastSpectrogram3d = acoustics && acoustics.spectrogram3d ? acoustics.spectrogram3d : null;
      app.takes.push(take);
      app.lastTakeIndex = app.takes.length - 1;
      app.profile.takes = app.takes.slice(-BellData.MAX_TAKES);
      app.profile.visited = true;
      if (app.trackId === 'singer' && app.pathLessonIndex === 0 && Number.isFinite(Number(measuredF0))) {
        // Node 1 is the comfort anchor. The learner's own hum, not a fixed
        // voice type, sets the transposition for every later SING node.
        app.profile.singRootMidi = Math.max(24, Math.min(96, Math.round(69 + 12 * Math.log2(Number(measuredF0) / 440))));
        app.lastRootCalibrated = app.profile.singRootMidi;
      }
      app.lastWordMemoryEvent = WordMemory.recordTake(app.wordResults, app.currentScript ? app.currentScript.text : '', app.trackId);
      app.lastPathEvent = app.takeMode === 'path' ? recordPathTake(acoustics) : null;
      if (app.takeMode === 'path') app.pathLessonIndex = -1;
      ProfileStore.save(app.profile);
      app.takes = app.profile.takes;
      syncSubtleHud();
    }

    app.phase = 'casting';
    app.phaseTime = 0;
    app.recordingStartedAt = 0;
    spellGroup.visible = true;
    triggerWritingSpell();
    AudioEngine.playSpellCast();
    speak(isDemo
      ? 'sample take - jotting the imaginary numbers in chalk. nothing is being written into the real ledger...'
      : 'hang on, squinting at your waveform and jotting [[resonance_f2|resonance]], [[vocal_weight|weight]], and tract size into my field manual...',
    [], { face: '✦', glyph: '✎' });

    setTimeout(() => {
      if (app.phase !== 'casting') return;
      app.phase = 'pulling';
      app.phaseTime = 0;
      spellGroup.visible = false;
      const realBars = AudioEngine.extractRealBars(app.wordResults.length * 6);
      // The drawing needs the decoded take; nothing after this does. Release
      // the PCM and encoded chunks now instead of waiting for the next take.
      AudioEngine.recordedAudioBuf = null;
      AudioEngine.recordedChunks = [];
      buildWaveformRibbon(app.wordResults, realBars, isDemo ? null : app.lastSpectrogram3d);
      waveRibbon.visible = true;
      AudioEngine.playPullOut();
      speak(isDemo
        ? 'and here\'s the sample wave - just a demo wave, nothing saved to your log.'
        : 'ooh, spotted something interesting! pulling your wave right out of the monitor for a closer look...',
      [], { face: isDemo ? ':3' : '>_<', glyph: '✦' });

      setTimeout(() => {
        if (app.phase !== 'pulling') return;
        enterBreakdown();
      }, 1050);
    }, 1500);
  }

  function hasTakeAudio() {
    return !app.takeIsDemo && !!(AudioVault && AudioVault.hasCurrent());
  }

  function somaticActions() {
    if (app.takeIsDemo || app.lastTakeIndex < 0) return [];
    return ['easy', 'tight', 'unsure'].map((feel) => ({
      label: feel === 'unsure' ? 'unsure' : feel,
      somatic: feel,
      ariaLabel: 'Somatic check-in: ' + (feel === 'unsure' ? 'not sure yet' : 'my throat feels ' + feel),
      onClick: () => recordSomatic(feel)
    }));
  }

  function recordSomatic(feel) {
    if (BellData.SOMATIC_FEELS.indexOf(feel) === -1) return;
    const take = app.takes[app.lastTakeIndex];
    if (!take) return;
    take.somatic = feel;
    app.lastSomatic = feel;
    app.profile.takes = app.profile.takes.map((entry, index) => {
      if (index === app.profile.takes.length - app.takes.length + app.lastTakeIndex) {
        return Object.assign({}, entry, { somatic: feel });
      }
      return entry;
    });
    ProfileStore.save(app.profile);
    app.takes = app.profile.takes;
    renderLedger();
    announce('Check-in saved: ' + feel + '. This never changes XP or your streak.');
    speak('logged that feel: **' + feel + '**. noted for your next take.' + (feel === 'tight' ? '\n\nshake out your jaw, sigh once, and take the next pass half as loud, [[vocal_weight|weight]] is allowed to float.' : ''), [
      { label: '● another take', primary: true, onClick: () => triggerTake(false) }
    ], { face: ':3', glyph: '✦' });
  }

  function playVaultTake(mode) {
    if (!hasTakeAudio()) return false;
    const duration = Math.min(20, AudioVault.currentDuration() || 0);
    if (!(duration > 0)) return false;
    const ok = AudioVault.playCurrent(0, duration, mode === 'skull' ? 'skull' : 'room');
    if (ok) {
      app.playbackWordIdx = -1;
      app.playbackTimer = duration;
      app.playbackDur = duration;
      announce(mode === 'skull' ? 'Skull-conduction playback. Bones add bass.' : 'Room playback. This is the outside truth.');
    }
    return ok;
  }

  function playVaultPrior() {
    if (!hasTakeAudio() || !AudioVault.hasPrior()) return false;
    const duration = Math.min(12, AudioVault.priorDuration() || 0);
    if (!(duration > 0)) return false;
    const ok = AudioVault.playPrior(0, duration);
    if (ok) {
      app.playbackWordIdx = -1;
      app.playbackTimer = duration;
      app.playbackDur = duration;
      announce('Previous take, from memory only.');
    }
    return ok;
  }

  function playVaultSegment(index) {
    if (!hasTakeAudio()) return false;
    const start = Math.max(0, index) * 3;
    const available = Math.max(0, AudioVault.currentDuration() - start);
    if (!(available > 0.05)) return false;
    const ok = AudioVault.playCurrent(start, Math.min(3, available), 'room');
    if (ok) {
      app.playbackWordIdx = -1;
      app.playbackTimer = Math.min(3, available);
      app.playbackDur = app.playbackTimer;
      announce('Segment ' + (index + 1) + ' of 4.');
    }
    return ok;
  }

  function playReference() {
    if (!RefSynth || !Curriculum) return false;
    const root = Number(app.profile.singRootMidi) || Curriculum.SING_ROOT_DEFAULT;
    const intervals = app.currentScript && Array.isArray(app.currentScript.intervals)
      ? app.currentScript.intervals
      : [0];
    // Reference tones are always a deliberate button press. They never touch
    // the take count, ledger, XP or streak.
    RefSynth.sequence(root, intervals, 0.38);
    announce('Reference notes, played by request. Nothing was recorded.');
    return true;
  }

  function playReferenceNote(interval) {
    if (!RefSynth || !Curriculum) return false;
    const root = Number(app.profile.singRootMidi) || Curriculum.SING_ROOT_DEFAULT;
    RefSynth.pitchPipe(root, interval, 0.9);
    announce('Reference note ' + Curriculum.noteForInterval(root, interval) + '. Nothing was recorded.');
    return true;
  }

  function anchorRootFromHz(hz) {
    if (!(Number(hz) > 0)) return null;
    const midi = Math.max(24, Math.min(96, Math.round(69 + 12 * Math.log2(Number(hz) / 440))));
    app.profile.singRootMidi = midi;
    app.lastRootCalibrated = midi;
    ProfileStore.save(app.profile);
    announce('Comfort root anchored at ' + (Curriculum ? Curriculum.noteName(midi) : midi) + '.');
    speak(`comfort root anchored at **${Curriculum ? Curriculum.noteName(midi) : midi}**. every later SING node now transposes from that note; tap ♪ ref whenever you want to hear it.`, [
      { label: '♪ ref', primary: true, onClick: playReference }
    ], { face: '♪', glyph: '♪' });
    return midi;
  }

  function stripButton(label, onClick, options = {}) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = (options.className || 'w-pill') + (options.primary ? ' primary' : '');
    b.textContent = label;
    if (options.ariaLabel) b.setAttribute('aria-label', options.ariaLabel);
    if (options.disabled) b.disabled = true;
    if (onClick) b.addEventListener('click', onClick);
    wordStrip.appendChild(b);
    return b;
  }

  function renderTakeStrip() {
    wordStrip.innerHTML = '';
    if (app.takeIsDemo) {
      const stamp = document.createElement('span');
      stamp.className = 'sample-strip';
      stamp.textContent = 'SAMPLE · NOT SAVED';
      wordStrip.appendChild(stamp);
    }
    const script = app.currentScript || currentTakeScript();
    const mechanic = app.takeNode ? app.takeNode.mechanic : null;
    const canHear = hasTakeAudio();

    if (app.trackId === 'singer' && mechanic !== 'slice' && mechanic !== 'skull' && mechanic !== 'bridge' && Array.isArray(script.intervals) && script.intervals.length) {
      const label = document.createElement('span');
      label.className = 'strip-label';
      label.textContent = 'NOTE / PHRASE · ' + (Curriculum ? Curriculum.noteName(Number(app.profile.singRootMidi) || 57) : 'A3') + (mechanic === 'graduation' ? ' · FINAL' : '');
      wordStrip.appendChild(label);
      script.intervals.forEach((interval, index) => {
        stripButton(Curriculum ? Curriculum.noteForInterval(Number(app.profile.singRootMidi) || 57, interval) : String(interval), () => playReferenceNote(interval), {
          className: 'w-pill note-pill',
          ariaLabel: 'Play reference note ' + (index + 1)
        });
      });
      stripButton('▶ ref phrase', playReference, { className: 'w-pill ref-pill', ariaLabel: 'Play the whole reference phrase' });
      stripButton('▶ hear take', () => playVaultTake('room'), { className: 'w-pill', disabled: !canHear, ariaLabel: 'Hear the take from memory' });
    } else if (mechanic === 'skull') {
      const label = document.createElement('span');
      label.className = 'strip-label';
      label.textContent = 'BONE / ROOM';
      wordStrip.appendChild(label);
      stripButton('▶ skull', () => playVaultTake('skull'), { className: 'w-pill b-chip', disabled: !canHear, ariaLabel: 'Hear the take through skull conduction' });
      stripButton('▶ room', () => playVaultTake('room'), { className: 'w-pill b-chip', disabled: !canHear, ariaLabel: 'Hear the take through the room' });
      stripButton('▶ hear phrase', () => playVaultTake('room'), { className: 'w-pill', disabled: !canHear });
    } else if (mechanic === 'slice') {
      const label = document.createElement('span');
      label.className = 'strip-label';
      label.textContent = 'TIME SLICE';
      wordStrip.appendChild(label);
      [0, 1, 2, 3].forEach((index) => {
        stripButton((index * 3) + '–' + (index * 3 + 3) + 's', () => playVaultSegment(index), {
          className: 'w-pill slice-pill',
          disabled: !canHear,
          ariaLabel: 'Hear seconds ' + (index * 3) + ' to ' + (index * 3 + 3)
        });
      });
    } else if (mechanic === 'bridge' && app.wordResults.length >= 3) {
      const label = document.createElement('span');
      label.className = 'strip-label';
      label.textContent = 'BRIDGE';
      wordStrip.appendChild(label);
      const f2s = app.wordResults.map((word) => word.f2 || 0).filter(Boolean);
      app.wordResults.slice(0, 3).forEach((wd, idx) => {
        stripButton(wd.word, () => selectWord(idx, true), {
          className: 'w-pill bridge-pill',
          ariaLabel: wd.word + ', bridge word ' + (idx + 1) + ', hear it'
        });
      });
      if (f2s.length >= 2) {
        const span = document.createElement('span');
        span.className = 'strip-delta';
        span.textContent = 'F2 Δ ' + Math.round(Math.max(...f2s) - Math.min(...f2s)) + ' Hz';
        wordStrip.appendChild(span);
      }
    } else if (mechanic === 'graduation') {
      const label = document.createElement('span');
      label.className = 'strip-label';
      label.textContent = 'GRADUATION · CORE + CARRY';
      wordStrip.appendChild(label);
      app.wordResults.slice(0, 6).forEach((wd, idx) => {
        stripButton(wd.word, () => selectWord(idx, true), {
          className: 'w-pill',
          ariaLabel: wd.word + ', final core word ' + (idx + 1)
        });
      });
      stripButton('▶ hear core', () => playVaultTake('room'), { className: 'w-pill', disabled: !canHear });
    } else {
      const wordCount = app.wordResults.length;
      app.wordResults.forEach((wd, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'w-pill' + (wd.flat ? ' flat' : '');
        b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', `${wd.word}, word ${idx + 1} of ${wordCount}${wd.flat ? ', flagged' : ''}`);
        b.innerHTML = `<span class="w-dot" aria-hidden="true"></span><span>${escapeSpeech(wd.word)}</span>`;
        b.addEventListener('mouseenter', () => { app.hoveredWordIdx = idx; });
        b.addEventListener('mouseleave', () => { app.hoveredWordIdx = -1; });
        b.addEventListener('click', () => selectWord(idx, true));
        wordStrip.appendChild(b);
      });
    }

    if (hasTakeAudio() && AudioVault.hasPrior()) {
      stripButton('▶ prev', playVaultPrior, { className: 'w-pill ab-pill', ariaLabel: 'Hear the previous take from memory' });
    }
    wordStrip.classList.add('show');
    wordStrip.setAttribute('aria-hidden', 'false');
    wordStrip.inert = false;
  }

  function drillNextActions() {
    if (!app.drillActive) return [];
    const tr = TRACKS[app.trackId];
    if (app.drillStep < tr.drillSteps.length - 1) {
      return [{ label: `next (${app.drillStep + 2}/3) →`, primary: true, onClick: () => startFullDrill(app.drillStep + 1) }];
    }
    return [{ label: '★ finish drill', primary: true, onClick: finishFullDrill }];
  }

  function singRootAction() {
    if (app.trackId !== 'singer' || app.takeIsDemo) return [];
    const first = app.wordResults.find((word) => Number(word.f0) > 0);
    if (!first) return [];
    return [{ label: '♪ root', ariaLabel: 'Anchor the comfort root to this take', onClick: () => anchorRootFromHz(first.f0) }];
  }

  function enterBreakdown() {
    app.phase = 'breakdown';
    app.phaseTime = 0;

    renderTakeStrip();

    const firstFlat = app.wordResults.findIndex(w => w.flat);
    const nextPath = app.lastPathEvent && app.lastPathEvent.completed && app.lastPathEvent.nextIndex !== null
      ? [{ label: '✦ next node', primary: true, onClick: () => startPathLesson(app.lastPathEvent.nextIndex) }]
      : [];
    const sliceBreakdown = app.takeNode && app.takeNode.mechanic === 'slice';
    const drillNext = drillNextActions();
    const ac = app.lastAcoustics || {};
    const mechanic = app.takeNode ? app.takeNode.mechanic : null;
    const mechanicInsight = (() => {
      if (app.takeIsDemo) return '';
      const bits = [];
      if (mechanic === 'skull') {
        bits.push('hit **▶ skull** then **▶ room** below, hear how much fake bass your bones were adding.');
      } else if (mechanic === 'floor' && Number.isFinite(Number(ac.f0P5))) {
        bits.push(`your 5th-percentile [[pitch_floor|pitch floor]] landed at **${Math.round(ac.f0P5)} hz**.`);
      } else if (mechanic === 'ring' && Number.isFinite(Number(ac.sprDb))) {
        bits.push(`2–4 kHz [[spr|SPR ring]] measured **${ac.sprDb} dB** (${ac.weightLabel || 'balanced'} weight).`);
      } else if (mechanic === 'messa' && Number.isFinite(Number(ac.messaSym))) {
        bits.push(`[[messa|messa]] swell symmetry read **${Math.round(ac.messaSym * 100)}%**, ${ac.messaSym >= 0.7 ? 'super smooth taper' : 'notice where the swell jumped'}.`);
      } else if (mechanic === 'vibrato' && Number.isFinite(Number(ac.vibRateHz)) && ac.vibRateHz > 0) {
        bits.push(`[[vibrato|vibrato]] bloomed around **${ac.vibRateHz} hz** (±${Math.round(ac.vibExtCents || 0)}¢).`);
      } else if (mechanic === 'bridge' && Number.isFinite(Number(ac.glideBreaks))) {
        bits.push(ac.glideBreaks === 0 ? 'clean [[passaggio|bridge]], zero register breaks caught.' : `caught **${ac.glideBreaks}** register bump${ac.glideBreaks === 1 ? '' : 's'}, try narrowing the vowel slightly on the climb.`);
      } else if (mechanic === 'sovt' && Number.isFinite(Number(ac.hnr))) {
        bits.push(`smooth [[sovt|SOVT]] back-pressure, harmonic clarity [[hnr|HNR]] hit **${ac.hnr} dB**.`);
      } else if (mechanic === 'onset') {
        bits.push(`onset landed with **${ac.weightLabel || 'balanced'}** [[vocal_weight|weight]]` + (Number.isFinite(Number(ac.jitter)) ? ` (jitter ${ac.jitter}%)` : '') + '.');
      } else if (mechanic === 'lift' && Number.isFinite(Number(ac.f0P5)) && Number.isFinite(Number(ac.f0P95)) && ac.f0P95 > ac.f0P5) {
        const spanSt = Math.round(12 * Math.log2(ac.f0P95 / ac.f0P5) * 10) / 10;
        bits.push(`question [[pitch|pitch]] curve spanned **${Math.round(ac.f0P5)}–${Math.round(ac.f0P95)} hz** (${spanSt} semitones).`);
      } else if (mechanic === 'paragraph' && Number.isFinite(Number(ac.f0P5))) {
        bits.push(`held [[carryover|carryover]] across both sentences, floor settled at **${Math.round(ac.f0P5)} hz**.`);
      } else if (mechanic === 'performance') {
        bits.push(`projected with **${ac.weightLabel || 'balanced'}** weight` + (Number.isFinite(Number(ac.sprDb)) ? ` and **${ac.sprDb} dB** [[spr|ring]]` : '') + '.');
      } else if (mechanic === 'graduation') {
        bits.push('open the [[ledger|field manual]] anytime to compare this take against day one.');
      }
      if (Number.isFinite(Number(ac.cpps)) && ac.cppsUsable && ac.cpps >= 10) {
        bits.push(`clarity [[cpps|CPPS]] **${ac.cpps} dB**`);
      }
      return bits.length ? '\n' + bits.join(' · ') : '';
    })();

    if (sliceBreakdown) {
      const sliceStats = Number.isFinite(Number(ac.f0))
        ? `median **${Math.round(ac.f0)} hz** · [[resonance_f2|F2]] **${Math.round(ac.f2 || 0)} hz**` + (ac.weightLabel ? ` · **${ac.weightLabel}** weight` : '')
        : '';
      speak('sliced your unscripted take into four 3-second windows on the ribbon, tap **0–3s** through **9–12s** to hear how your voice settled over time.' + (sliceStats ? '\n' + sliceStats : '') + '\n\nno fake word-level nitpicks on free speech, just honest time-slice playback.', nextPath.concat(somaticActions()), { face: ':3', glyph: '▦' });
    } else if (firstFlat >= 0) {
      selectWord(firstFlat, false);
    } else if (app.takeIsDemo) {
      speak('sample run came back clean, nothing written to the [[ledger|ledger]], since that book only keeps real takes.', [], { face: ':3', glyph: '○' });
    } else {
      const note = pathNote();
      const sing = app.trackId === 'singer' && ac.centsMed !== null && ac.centsMed !== undefined
        ? '\n[[intonation|intonation]] ' + (ac.centsMed >= 0 ? '+' : '') + ac.centsMed + '¢ against your reference.'
        : '';
      const root = app.lastRootCalibrated && Curriculum
        ? '\ncomfort root anchored at **' + Curriculum.noteName(app.lastRootCalibrated) + '**, every SING node transposes from here.'
        : '';
      speak('every word landed cleanly on that pass. tap any word below to hear it back in the room.' + mechanicInsight + sing + root + (note ? '\n\n' + note : ''), nextPath.concat(drillNext, singRootAction(), somaticActions()), { face: '^ ^' });
    }
    reportNativeState();
  }

  function selectWord(idx, playAudio) {
    app.selectedWordIdx = idx;
    const wd = app.wordResults[idx];
    if (!wd) return;

    if (app.takeNode && app.takeNode.mechanic === 'slice') {
      const actions = [
        { label: '▶ hear slice', primary: true, onClick: () => playVaultSegment(idx) },
        ...(hasTakeAudio() && AudioVault.hasPrior() ? [{ label: '▶ prev take', onClick: playVaultPrior }] : []),
        ...somaticActions()
      ];
      const slRead = Number.isFinite(wd.f0) && Number.isFinite(wd.f2) ? `slice ${idx + 1} of 4 · ${wd.f0} hz · ${wd.f2} hz` : `slice ${idx + 1} of 4 · quiet window`;
      speak(`${slRead}\nthis is a 3-second slice of your take. tap the next slice to compare the shape.`, actions, { face: ':3', glyph: '▦' });
      return;
    }

    document.querySelectorAll('.w-pill').forEach((el, i) => {
      const on = i === idx;
      el.classList.toggle('selected', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (playAudio) AudioEngine.playWordSlice(wd, idx, app.wordResults.length);

    const actions = [];
    if (wd.flat) {
      app.activeConcept = wd.concept || 'resonance_f2';
      actions.push({ label: '? teach me this', primary: !app.takeIsDemo, onClick: () => bellExplain(app.activeConcept, true) });
      actions.push({ label: '▶ hear it', onClick: () => AudioEngine.playWordSlice(wd, idx, app.wordResults.length) });
    } else {
      actions.push({ label: '▶ hear it', onClick: () => AudioEngine.playWordSlice(wd, idx, app.wordResults.length) });
      actions.push({ label: '? why it worked', onClick: () => bellExplain('resonance_f2', true) });
    }

    if (app.takeIsDemo) {
      actions.push({ label: '● take it for real', primary: true, onClick: () => triggerTake(false) });
    } else if (app.lastPathEvent && app.lastPathEvent.completed && app.lastPathEvent.nextIndex !== null) {
      actions.push({ label: '✦ next node', primary: !actions.some((action) => action.primary), onClick: () => startPathLesson(app.lastPathEvent.nextIndex) });
    } else if (app.lastPathEvent && app.lastPathEvent.completed && app.lastPathEvent.nextIndex === null) {
      actions.push({ label: '✦ path complete', onClick: () => bellReadFieldManual() });
    } else if (app.drillActive) {
      actions.push(...drillNextActions());
    }

    if (app.trackId === 'singer') {
      actions.push({ label: '♪ ref', ariaLabel: 'Play the reference phrase', onClick: playReference });
      if (Number.isFinite(wd.f0) && wd.f0 >= 60) actions.push({ label: '♪ root', ariaLabel: 'Anchor the comfort root to this word', onClick: () => anchorRootFromHz(wd.f0) });
    }
    if (hasTakeAudio() && AudioVault.hasPrior()) {
      actions.push({ label: '▶ prev take', ariaLabel: 'Hear the previous take from memory', onClick: playVaultPrior });
    }
    if (!app.takeIsDemo) actions.push(...somaticActions());

    const prefix = app.takeIsDemo ? 'sample run, nothing saved. ' : '';
    if (wd.measured === false || !Number.isFinite(wd.f0)) {
      speak(prefix + (wd.cue || `**"${wd.word}"** didn't have enough voiced sound to measure honestly on this take, so i left it ungraded.`), actions, { face: ':3' });
    } else if (wd.flat) {
      const lastAc = app.takes.length ? app.takes[app.takes.length - 1].acoustics : null;
      const hintLine = bellAcousticHint(lastAc, app.trackId);
      const peakCue = !app.takeIsDemo && app.lastSpectrogram3d ? `see that coral peak on **"${wd.word}"** on the 3D relief? ` : '';
      speak(prefix + peakCue + (wd.cue || 'this word drifted out of the pocket.') + hintLine, actions, { face: ':3' });
    } else {
      app.reactEmote = 'happy';
      app.reactTimer = 1.1;
      spawnBellBurst(['✦', '♪'], '#94e2d5', 4);
      const clearedList = (app.lastWordMemoryEvent && app.lastWordMemoryEvent.cleared) || [];
      const clearedBit = clearedList.includes(WordMemory.cleanWord(wd.word)) ? ` you smoothed out "${wd.word}" cleanly after it fought you earlier.` : '';
      speak(`${prefix}{{word-ref|${wd.word}}} landed right in the sweet spot (${wd.f0} hz)!${clearedBit}\nremember how effortless your [[oral_space|oral space]] felt on that word.`, actions, { face: ':3c' });
    }
  }

  function finishFullDrill() {
    app.drillActive = false;
    app.drillStep = 0;
    syncSubtleHud();
    resetStudioToIdle();
    triggerWritingSpell();
    app.pokeBounce = 0.9;
    app.hatVel = 6.5;
    app.reactEmote = 'happy';
    app.reactTimer = 2.0;
    spawnBellBurst(['★', '✦', '♪', '♥'], '#f9e2af', 6);
    const note = pathNote();
    speak(`full drill in the books!! ✨ that\'s **${app.takes.filter(t => !t.demo).length} real takes** filed in your [[ledger|field manual]].\n\nfive focused minutes like that rewires real muscle memory, want another pass or a tea break?` + (note ? '\n\n' + note : ''), [
      { label: '✦ check field manual', primary: true, onClick: bellReadFieldManual },
      { label: 'another quick take', onClick: () => triggerTake(false) }
    ], { face: '^ ^', glyph: '★' });
    reportNativeState();
  }

  /* =========================================================================
     12. RAYCASTING & DIRECT-MANIPULATION INTERACTION
  ========================================================================= */
  const raycaster = new THREE.Raycaster();

  function getNdc(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * 2 - 1,
      y: -((clientY - r.top) / r.height) * 2 + 1
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    app.isDragging = true;
    app.dragX = e.clientX;
    app.dragY = e.clientY;
    canvas._dragged = false;
  });

  window.addEventListener('pointermove', (e) => {
    const ndc = getNdc(e.clientX, e.clientY);
    app.mouseNdc.set(ndc.x, ndc.y);

    if (app.isDragging && app.mode === 'studio') {
      const dx = e.clientX - app.dragX;
      const dy = e.clientY - app.dragY;
      if (Math.hypot(dx, dy) > 4) canvas._dragged = true;
      app.camYaw = Math.max(-0.28, Math.min(0.28, app.camYaw - dx * 0.002));
      app.camPitch = Math.max(-0.14, Math.min(0.16, app.camPitch - dy * 0.0016));
      app.dragX = e.clientX;
      app.dragY = e.clientY;
    }

    if (app.mode === 'intro') {
      raycaster.setFromCamera(app.mouseNdc, camera);
      const bellHovered = app.introStage === 'bell' && raycaster.intersectObject(introBellHit, false).length > 0;
      app.introHover = bellHovered;
      canvas.style.cursor = bellHovered ? 'pointer' : 'default';
    } else if (app.mode === 'studio') {
      raycaster.setFromCamera(app.mouseNdc, camera);
      const targets = interactables.concat(waveRibbon.visible ? waveSegments.map(w => w.hit) : []);
      const hits = raycaster.intersectObjects(targets, false);
      const newHover = hits.length > 0 ? (hits[0].object.userData.interactKey || null) : null;
      if (newHover !== app.hoverKey) {
        app.hoverKey = newHover;
        if (newHover === 'obj_cat') {
          app.earTwitchL = 0.9;
          app.hatVel += 2.2;
        } else if (newHover === 'obj_record') {
          app.earTwitchR = 0.7;
        }
      }
      if (waveRibbon.visible) {
        const wHit = hits.find(h => h.object.userData.wordIdx !== undefined);
        app.hoveredWordIdx = wHit ? wHit.object.userData.wordIdx : -1;
      } else {
        app.hoveredWordIdx = -1;
      }
      canvas.style.cursor = hits.length > 0 ? 'pointer' : 'default';
    }
  });

  window.addEventListener('pointerup', () => { app.isDragging = false; });

  canvas.addEventListener('click', (e) => {
    if (canvas._dragged) return;
    if (app.mode === 'intro') {
      const ndc = getNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.intersectObject(introBellHit, false).length > 0) ringArrivalBell();
      return;
    }
    if (app.mode !== 'studio') return;

    const ndc = getNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(ndc, camera);

    if (waveRibbon.visible) {
      const wHits = raycaster.intersectObjects(waveSegments.map(w => w.hit), false);
      if (wHits.length > 0) {
        selectWord(wHits[0].object.userData.wordIdx, true);
        return;
      }
    }

    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length === 0) return;
    const key = hits[0].object.userData.interactKey;

    if (key === 'path_toggle') {
      setPathCollapsed(!hudPathCollapsed, { announce: true });
      return;
    }

    if (key && key.indexOf('path_unit_') === 0) {
      app.pathUnit = Number(key.slice(10));
      paintPathPanel();
      announce('Unit ' + (app.pathUnit + 1) + ' stones shown.');
      AudioEngine.playClick(480);
      return;
    }

    if (key && key.indexOf('path_node_') === 0) {
      const local = Number(key.slice(10));
      const state = hudPathStates[local];
      handlePathNode(state ? state.index : local);
      return;
    }

    if (key === 'obj_record') {
      triggerTake(false);
    } else if (key === 'obj_cassette') {
      const order = ['fem', 'masc', 'nb', 'singer'];
      const next = order[(order.indexOf(app.trackId) + 1) % order.length];
      selectTrack(next);
    } else if (key === 'obj_book') {
      bellReadFieldManual();
    } else if (key === 'obj_crt') {
      bellExplain(key);
    } else if (key === 'obj_cat') {
      app.pokeBounce = 1.0;
      app.hatVel = Math.random() > 0.5 ? 6.4 : -6.4;
      app.reactEmote = 'shy';
      app.reactTimer = 1.0;
      AudioEngine.playClick(640);
      spawnBellBurst(['♥', '✦', '♪'], '#f5c2e7', 5);
      bellExplain('obj_cat');
    }
  });

  /* =========================================================================
     13. RESIZE & 60FPS ANIMATION LOOP
  ========================================================================= */
  function onResize() {
    const r = viewportFrame.getBoundingClientRect();
    const w = Math.max(200, Math.floor(r.width));
    const h = Math.max(200, Math.floor(r.height));
    applyStudioCameraGuard(h);
    fitBellStage();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    const aspect = Math.max(0.5, w / h);
    psxUniforms.res.value.set(Math.round(340 * aspect), 340);
    roomSnapUniforms.res.value.set(Math.round(116 * aspect), 116);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    positionHudElements();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', onResize);

  let lastMs = performance.now();
  // Bell now pulls the take directly out of her own face-screen.
  const crtOrigin = new THREE.Vector3(0.16, 2.52, 0.20);
  const waveCenter = new THREE.Vector3(0.0, -0.258, -2.48);
  const WAVE_SCALE = 0.32;


  function dialogueFrameRect() {
    if (!speechBubble || !speechBubble.classList.contains('visible')) return null;
    const r = speechBubble.getBoundingClientRect();
    const v = viewportFrame.getBoundingClientRect();
    if (!r.width || !r.height || !v.width || !v.height) return null;
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 2.2;
    const halfW = halfH * camera.aspect;
    const pad = 13;
    return {
      x: ((r.left + r.width / 2 - v.left) / v.width * 2 - 1) * halfW,
      y: (1 - (r.top + r.height / 2 - v.top) / v.height * 2) * halfH,
      w: (r.width + pad * 2) / v.width * 2 * halfW,
      h: (r.height + pad * 2) / v.height * 2 * halfH
    };
  }

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  if (reducedMotionQuery && reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', () => {
      if (app.settings.motion === 'system') applyMotionPreference();
    });
  }

  let rafId = 0;
  function scheduleFrame() {
    if (rafId || document.hidden || webglContextLost) return;
    rafId = requestAnimationFrame(animate);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastMs = performance.now();
      scheduleFrame();
    }
  });

  function animate(now) {
    rafId = 0;
    if (document.hidden || webglContextLost) return;
    scheduleFrame();
    const dt = Math.min(0.05, Math.max(0, (now - lastMs) / 1000));
    lastMs = now;
    const t = now / 1000;
    const reduce = app.reduceMotion;
    if (app.panic) return; // the notes page owns the window; the room sleeps
    app.phaseTime += dt;
    if (app.talkingTimer > 0) app.talkingTimer -= dt;
    if (app.writingTimer > 0) app.writingTimer = Math.max(0, app.writingTimer - dt);
    if (app.playbackTimer > 0) app.playbackTimer = Math.max(0, app.playbackTimer - dt);
    if (app.reactTimer > 0) app.reactTimer = Math.max(0, app.reactTimer - dt);
    app.speechBob *= Math.pow(0.008, dt);
    app.earTwitchL *= Math.pow(0.02, dt);
    app.earTwitchR *= Math.pow(0.02, dt);

    const takeLimitMs = app.takeNode && Number(app.takeNode.limitSeconds) > 0
      ? Math.min(60, Number(app.takeNode.limitSeconds)) * 1000
      : 60000;
    if (app.phase === 'recording' && app.usedRealMic && app.recordingStartedAt &&
        performance.now() - app.recordingStartedAt > takeLimitMs) {
      finishTakeAndSpellcast();
    }

    // Occasional organic idle ear twitch
    if (!reduce) {
      app.nextEarTwitch -= dt;
      if (app.nextEarTwitch <= 0) {
        app.nextEarTwitch = 2.4 + Math.random() * 3.4;
        if (Math.random() > 0.5) app.earTwitchL = 0.85;
        else app.earTwitchR = 0.85;
      }
    }

    /* ---- 1. THRESHOLD, THE WORD, AND THE ARRIVAL ---- */
    if (app.mode === 'intro') {
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, app.mouseNdc.x * 0.18, dt * 3);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, 2.52 + app.mouseNdc.y * 0.10, dt * 3);
      camera.lookAt(INTRO_CAM_LOOK);

      if (app.introStage === 'bell') {
        if (reduce) {
          introBellGroup.rotation.y = 0.45;
          introBellGroup.position.y = -0.03;
          introBellGroup.scale.setScalar(1);
        } else {
          introBellGroup.rotation.y = t * 0.82;
          introBellGroup.position.y = -0.03 + Math.sin(t * 1.7) * 0.010;
          introBellGroup.scale.setScalar(1 + (app.introHover ? 0.03 : 0));
          introGlow.intensity = 1.3 + Math.sin(t * 1.9) * 0.12;
        }
      } else if (app.introStage === 'forming') {
        app.formT = Math.min(1, app.formT + dt * 0.66);
        const bellEase = Math.min(1, app.formT * 2.3);
        introBellGroup.rotation.y = t * 2.6 + bellEase * 2.2;
        introBellGroup.position.y = -0.03 + bellEase * 0.38;
        introBellGroup.scale.setScalar(Math.max(0.01, 1 - bellEase));

        introVoxels.forEach((v) => {
          const local = Math.max(0, Math.min(1, (app.formT - v.userData.index * 0.007) / 0.74));
          const e = local * local * (3 - 2 * local);
          v.position.lerpVectors(v.userData.pile, v.userData.home, e);
          v.position.y += Math.sin(e * Math.PI) * (0.16 + (v.userData.index % 5) * 0.035);
          v.rotation.x = THREE.MathUtils.lerp(v.userData.pileRot.x, 0, e);
          v.rotation.y = THREE.MathUtils.lerp(v.userData.pileRot.y, 0, e);
          v.rotation.z = THREE.MathUtils.lerp(v.userData.pileRot.z, 0, e);
          v.scale.setScalar(1);
        });

        if (app.formT >= 1) {
          app.introStage = 'formed';
          app.formT = 0;
          introBellGroup.visible = false;
          AudioEngine.playIntroSwoosh();
        }
      } else if (app.introStage === 'formed') {
        app.formT = Math.min(1, app.formT + dt * 0.55);
        introVoxels.forEach((v) => {
          v.position.y = v.userData.home.y + Math.sin(t * 2.0 + v.userData.phase) * 0.010;
          v.rotation.y = Math.sin(t * 1.2 + v.userData.phase) * 0.030;
        });
        if (app.formT > 0.9) enterStudio();
      }
    } else if (app.mode === 'entering') {
      app.enterT = Math.min(1, app.enterT + dt * 0.92);
      const ease = 1 - Math.pow(1 - app.enterT, 3);

      const crtTarget = new THREE.Vector3(1.25, -1.15, -1.45);
      introVoxels.forEach(v => {
        const localP = Math.max(0, Math.min(1, (app.enterT - v.userData.flyDelay) / 0.65));
        const e = localP * localP * (3 - 2 * localP);
        v.position.lerpVectors(v.userData.home, crtTarget, e);
        v.position.y += Math.sin(e * Math.PI) * v.userData.arcUp;
        v.scale.setScalar(Math.max(0.01, 1 - e));
        v.rotation.x = e * 4;
        v.rotation.y = e * 5;
      });
      camera.position.lerpVectors(INTRO_CAM_POS, STUDIO_CAM_POS, ease);
      const look = new THREE.Vector3().lerpVectors(INTRO_CAM_LOOK, STUDIO_CAM_LOOK, ease);
      camera.lookAt(look);

      if (app.enterT > 0.42 && !app.hopDone) {
        if (app.hopT === 0) AudioEngine.playHopBoing();
        app.hopT = Math.min(1, app.hopT + dt * 2.1);
        const arc = Math.sin(app.hopT * Math.PI) * 0.56;
        catRoot.position.y = THREE.MathUtils.lerp(-0.10, BELL_REST_Y, app.hopT) + arc;
        catRoot.position.z = THREE.MathUtils.lerp(-0.32, BELL_REST_Z, app.hopT);
        const stretch = Math.sin(app.hopT * Math.PI) * 0.16;
        const settledScale = 1 + (BELL_SCALE - 1) * app.hopT;
        catRoot.scale.set(
          settledScale * (1 - stretch * 0.5),
          settledScale * (1 + stretch),
          settledScale * (1 - stretch * 0.5)
        );
        if (app.hopT >= 1) {
          app.hopDone = true;
          app.pokeBounce = 0.95;
          app.hatVel = 7.5;
        }
      }

      if (app.enterT >= 1 && app.hopDone) {
        app.mode = 'studio';
        introGroup.visible = false;
        introBellGroup.visible = false;
        startEntryWalkthrough();
      }
    } else if (reduce) {
      camera.position.copy(STUDIO_CAM_POS);
      camera.lookAt(STUDIO_CAM_LOOK);
    } else {
      const tx = STUDIO_CAM_POS.x + Math.sin(app.camYaw) * 3.8 + app.mouseNdc.x * 0.12;
      const ty = STUDIO_CAM_POS.y + app.camPitch * 1.4 + app.mouseNdc.y * 0.07;
      const tz = Math.cos(app.camYaw) * 4.58;
      camera.position.x = THREE.MathUtils.lerp(camera.position.x, tx, dt * 4);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, ty, dt * 4);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, tz, dt * 4);
      camera.lookAt(STUDIO_CAM_LOOK);
    }

    /* ---- 2. LIVE ACOUSTICS ---- */
    if (app.phase === 'recording') {
      if (app.usedRealMic) {
        const res = AudioEngine.sampleLive();
        if (res) {
          app.liveRms = res.rms;
          app.liveWeight = res.weight;
          if (res.voiced) {
            app.liveF0 = app.liveF0 ? app.liveF0 * 0.7 + res.f0 * 0.3 : res.f0;
            app.liveF2 = app.liveF2 * 0.75 + res.f2 * 0.25;
          }
        }
      } else {
        app.liveRms = 0.08 + Math.abs(Math.sin(t * 5.2)) * 0.13;
        app.liveF0 = 200 + Math.sin(t * 3.2) * 18;
        app.liveF2 = 1920 + Math.cos(t * 2.5) * 340;
        app.liveWeight = 0.45 + Math.sin(t * 1.7) * 0.08;
      }
      // React to vocal onset peaks with tiny hat bounce & floating note
      if (app.liveRms - app.prevRms > 0.065) {
        app.hatVel += 2.6;
        app.earTwitchL = 0.7;
        if (Math.random() > 0.55) spawnBellBurst(['♪', '~'], '#94e2d5', 1);
      }
      app.prevRms = app.liveRms;
    } else {
      app.liveRms *= 0.9;
      app.prevRms = 0;
    }

    /* ---- 3. BELL'S HEIGHTENED ANIME REACTIVITY ---- */
    if (app.hopDone) {
      if (reduce) {
        catRoot.position.x = BELL_REST_X;
        catRoot.position.y = BELL_REST_Y;
        catRoot.position.z = BELL_REST_Z;
        catRoot.scale.setScalar(BELL_SCALE);
      } else {
        const breath = Math.sin(t * 2.5) * 0.014;
        const voiceBob = app.phase === 'recording' ? Math.min(0.04, app.liveRms * 0.22) : 0;
        const talkHop = app.speechBob * 0.022;
        const happySway = (app.reactTimer > 0 && app.reactEmote === 'happy') ? Math.abs(Math.sin(t * 11)) * 0.055 : 0;
        app.pokeBounce *= Math.pow(0.015, dt);
        catRoot.position.y = BELL_REST_Y + breath + voiceBob + talkHop + happySway - app.pokeBounce * 0.055;
        const sx = 1 + app.pokeBounce * 0.12 - talkHop * 1.4;
        const sy = 1 - app.pokeBounce * 0.10 + talkHop * 2.1 + voiceBob * 0.9;
        catRoot.scale.set(BELL_SCALE * sx, BELL_SCALE * sy, BELL_SCALE * sx);
      }
    }

    if (reduce) {
      app.hatVel = 0;
      app.hatSpring = 0;
      hatTipPivot.rotation.z = app.hatSpring;
      ears[0].rotation.z = 0.28;
      ears[1].rotation.z = -0.28;
      tailPivot.rotation.z = 0;
    } else {
      const hatTarget = (app.phase === 'recording' ? -0.15 : 0)
        + Math.sin(t * 1.8) * 0.07;
      app.hatVel += (hatTarget - app.hatSpring) * 18 * dt;
      app.hatVel *= Math.pow(0.11, dt);
      app.hatSpring += app.hatVel * dt;
      hatTipPivot.rotation.z = app.hatSpring;

      const earPerk = app.phase === 'recording' ? (0.14 + Math.min(0.12, app.liveRms * 0.6)) : Math.sin(t * 2.1) * 0.04;
      const talkEar = app.talkingTimer > 0 ? Math.sin(t * 16) * 0.06 : 0;
      ears[0].rotation.z = 0.28 - earPerk - app.earTwitchL * 0.26 + talkEar;
      ears[1].rotation.z = -0.28 + earPerk + app.earTwitchR * 0.26 + talkEar;

      // The CRT head has its own larger ears; keep the same twitch language.
      crtEars[0].pivot.rotation.z = crtEars[0].base - earPerk - app.earTwitchL * 0.20 + talkEar * 1.4;
      crtEars[1].pivot.rotation.z = crtEars[1].base + earPerk + app.earTwitchR * 0.20 + talkEar * 1.4;

      const tailSpeed = (app.reactTimer > 0 || app.hoverKey === 'obj_cat' || app.phase === 'recording') ? 7.2 : 2.7;
      const tailAmp = (app.reactTimer > 0 || app.hoverKey === 'obj_cat') ? 0.34 : 0.20;
      tailPivot.rotation.z = Math.sin(t * tailSpeed) * tailAmp;
    }

    // Head tracks the pointer, hovered desk props, and lively talking bobs.
    let hY = Math.max(-0.36, Math.min(0.36, app.mouseNdc.x * 0.38));
    let hX = Math.max(-0.16, Math.min(0.16, -app.mouseNdc.y * 0.18));
    let hZ = 0;
    if (app.phase === 'pulling') {
      hY = 0.54;
    } else if (app.hoverKey === 'obj_book' || app.hoverKey === 'obj_cassette') {
      hY = 0.34; hX = -0.14; hZ = -0.10;
    } else if (app.talkingTimer > 0) {
      hZ = Math.sin(t * 9) * 0.08;
    } else if (app.phase === 'recording') {
      hX = 0.06;
      hZ = Math.sin(t * 4.2) * 0.06;
    }
    if (reduce) {
      headGroup.rotation.set(0, 0, 0);
    } else {
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, hY, dt * 7);
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, hX, dt * 7);
      headGroup.rotation.z = THREE.MathUtils.lerp(headGroup.rotation.z, hZ, dt * 7);
    }

    if (reduce) {
      const casting = app.phase === 'casting';
      const pulling = app.phase === 'pulling';
      leftPawPivot.rotation.x = casting ? -1.2 : 0;
      rightPawPivot.rotation.x = casting ? -1.2 : (pulling ? -0.75 : 0);
      rightPawPivot.rotation.y = pulling ? -0.15 : 0;
      rightPawPivot.rotation.z = 0;
      rightPawPivot.position.x = 0.20;
    } else if (app.phase === 'casting') {
      leftPawPivot.rotation.x = THREE.MathUtils.lerp(leftPawPivot.rotation.x, -1.2 + Math.sin(t * 7) * 0.16, dt * 7);
      rightPawPivot.rotation.x = THREE.MathUtils.lerp(rightPawPivot.rotation.x, -1.2 + Math.cos(t * 7) * 0.16, dt * 7);
      rightPawPivot.rotation.y = THREE.MathUtils.lerp(rightPawPivot.rotation.y, 0, dt * 6);
    } else if (app.writingTimer > 0 && app.phase === 'idle') {
      // Channels her writing spell toward the field-manual mic
      rightPawPivot.rotation.x = THREE.MathUtils.lerp(rightPawPivot.rotation.x, -1.35 + Math.sin(t * 10) * 0.14, dt * 8);
      rightPawPivot.rotation.y = THREE.MathUtils.lerp(rightPawPivot.rotation.y, 0.35, dt * 6);
      leftPawPivot.rotation.x = THREE.MathUtils.lerp(leftPawPivot.rotation.x, -0.45, dt * 6);
    } else if (app.phase === 'pulling') {
      const p = Math.min(1, app.phaseTime / 1.05);
      rightPawPivot.rotation.x = THREE.MathUtils.lerp(rightPawPivot.rotation.x, -0.75, dt * 8);
      rightPawPivot.rotation.y = THREE.MathUtils.lerp(rightPawPivot.rotation.y, 0.95 * (1 - p) - 0.15 * p, dt * 8);
      rightPawPivot.position.x = THREE.MathUtils.lerp(rightPawPivot.position.x, 0.20 + Math.sin(p * Math.PI) * 0.44, dt * 8);
      leftPawPivot.rotation.x = THREE.MathUtils.lerp(leftPawPivot.rotation.x, -0.55, dt * 6);
    } else if (app.reactTimer > 0 && (app.reactEmote === 'happy' || app.reactEmote === 'shy')) {
      leftPawPivot.rotation.x = THREE.MathUtils.lerp(leftPawPivot.rotation.x, -1.1 + Math.sin(t * 14) * 0.15, dt * 10);
      rightPawPivot.rotation.x = THREE.MathUtils.lerp(rightPawPivot.rotation.x, -1.1 - Math.sin(t * 14) * 0.15, dt * 10);
      rightPawPivot.rotation.y = THREE.MathUtils.lerp(rightPawPivot.rotation.y, 0, dt * 6);
    } else if (app.talkingTimer > 0) {
      leftPawPivot.rotation.x = THREE.MathUtils.lerp(leftPawPivot.rotation.x, -0.4 + Math.sin(t * 11) * 0.22, dt * 8);
      rightPawPivot.rotation.x = THREE.MathUtils.lerp(rightPawPivot.rotation.x, -0.4 + Math.cos(t * 11) * 0.22, dt * 8);
    } else {
      leftPawPivot.rotation.x = THREE.MathUtils.lerp(leftPawPivot.rotation.x, 0, dt * 6);
      rightPawPivot.rotation.x = THREE.MathUtils.lerp(rightPawPivot.rotation.x, 0, dt * 6);
      rightPawPivot.rotation.y = THREE.MathUtils.lerp(rightPawPivot.rotation.y, 0, dt * 6);
      rightPawPivot.rotation.z = THREE.MathUtils.lerp(rightPawPivot.rotation.z, 0, dt * 6);
      rightPawPivot.position.x = THREE.MathUtils.lerp(rightPawPivot.position.x, 0.20, dt * 6);
    }

    drawHeadScreen2(t);
    drawBellV2Screen(t);
    updateVoiceDeck();
    animateBellV2(t, dt);
    animateBellRig(t, dt);
    hairLocks.forEach((lock) => {
      lock.mesh.rotation.z = lock.base + (reduce ? 0 : Math.sin(t * 1.35 + lock.phase) * 0.012);
    });

    // Animate Bell's reactive ASCII emote bursts
    for (let bi = bellBursts.length - 1; bi >= 0; bi--) {
      const sp = bellBursts[bi];
      sp.userData.life -= dt;
      if (sp.userData.life <= 0) {
        scene.remove(sp);
        bellBursts.splice(bi, 1);
      } else {
        if (sp.userData.petal) {
          sp.userData.vx *= Math.pow(0.55, dt);
          sp.position.x += sp.userData.vx * dt + Math.sin(t * 1.8 + sp.userData.sway) * 0.035 * dt;
          sp.position.y += sp.userData.vy * dt;
          sp.userData.vy += sp.userData.gravity * dt;
          sp.material.rotation += sp.userData.spin * dt;
        } else if (sp.userData.spooky) {
          sp.position.x += sp.userData.vx * dt + Math.sin(t * 3.1 + sp.userData.maxLife * 7) * 0.018 * dt;
          sp.position.y += sp.userData.vy * dt;
        } else {
          sp.position.x += sp.userData.vx * dt;
          sp.position.y += sp.userData.vy * dt;
          sp.userData.vy *= Math.pow(0.35, dt);
        }
        sp.material.opacity = Math.min(1, (sp.userData.life / sp.userData.maxLife) * 1.4);
      }
    }

    /* ---- 4. SPELLCASTING RUNES & REAL REACTIVE 3D WAVEFORM RIBBON ---- */
    if (app.phase === 'casting') {
      if (reduce) {
        ringA.rotation.z = 0;
        ringB.rotation.z = 0;
        spellSparks.forEach(sp => {
          const a = sp.userData.angle;
          sp.position.set(Math.cos(a) * sp.userData.r, 0, Math.sin(a) * sp.userData.r);
        });
        spellGlow.intensity = THREE.MathUtils.lerp(spellGlow.intensity, 2.2, dt * 8);
      } else {
        ringA.rotation.z = t * 2.1;
        ringB.rotation.z = -t * 3.0;
        spellSparks.forEach(sp => {
          const a = sp.userData.angle + t * 2.4;
          sp.position.set(
            Math.cos(a) * sp.userData.r,
            Math.sin(t * 4.2 + sp.userData.angle) * 0.16,
            Math.sin(a) * sp.userData.r
          );
        });
        spellGlow.intensity = THREE.MathUtils.lerp(spellGlow.intensity, 2.2 + Math.sin(t * 9) * 0.5, dt * 8);
      }
    } else {
      spellGlow.intensity = THREE.MathUtils.lerp(spellGlow.intensity, 0, dt * 6);
    }

    if (waveRibbon.visible) {
      if (app.phase === 'pulling') {
        if (reduce) {
          waveRibbon.position.copy(waveCenter);
          waveRibbon.scale.setScalar(WAVE_SCALE);
          waveRibbon.rotation.y = 0;
        } else {
          const p = Math.min(1, app.phaseTime / 1.05);
          const ease = 1 - Math.pow(1 - p, 3);
          waveRibbon.position.lerpVectors(crtOrigin, waveCenter, ease);
          waveRibbon.position.y += Math.sin(ease * Math.PI) * 0.24;
          waveRibbon.scale.setScalar(WAVE_SCALE * (0.18 + ease * 0.82));
          waveRibbon.rotation.y = (1 - ease) * 0.65;
        }
      } else if (reduce) {
        waveRibbon.position.copy(waveCenter);
        waveRibbon.scale.setScalar(WAVE_SCALE);
        waveRibbon.rotation.y = 0;
      } else {
        waveRibbon.position.x = THREE.MathUtils.lerp(waveRibbon.position.x, waveCenter.x, dt * 6);
        waveRibbon.position.y = THREE.MathUtils.lerp(waveRibbon.position.y, waveCenter.y + Math.sin(t * 2.2) * 0.025, dt * 6);
        waveRibbon.position.z = THREE.MathUtils.lerp(waveRibbon.position.z, waveCenter.z, dt * 6);
        waveRibbon.scale.setScalar(THREE.MathUtils.lerp(waveRibbon.scale.x, WAVE_SCALE, dt * 8));
        waveRibbon.rotation.y = THREE.MathUtils.lerp(waveRibbon.rotation.y, 0, dt * 6);
      }

      const playing = app.playbackTimer > 0 && app.playbackWordIdx >= 0;
      const playProgress = playing ? 1 - (app.playbackTimer / Math.max(0.01, app.playbackDur)) : 0;

      waveSegments.forEach((seg, idx) => {
        const isSel = idx === app.selectedWordIdx;
        const isHov = idx === app.hoveredWordIdx;
        const isPlay = playing && idx === app.playbackWordIdx;
        const targetY = isSel ? 0.075 : (isHov ? 0.045 : 0);
        seg.group.position.y = THREE.MathUtils.lerp(seg.group.position.y, targetY, dt * 12);
        seg.mat.emissiveIntensity = isPlay ? 1.5 : (isSel ? 1.18 : (isHov ? 0.92 : (seg.data.flat ? 0.74 : 0.42)));

        seg.bars.forEach(bar => {
          let mult = 1.0;
          if (isPlay) {
            const dist = Math.abs(bar.userData.u - playProgress);
            mult = 1.0 + Math.max(0, 1 - dist * 3.8) * 0.85;
          } else if (isSel || isHov) {
            mult = reduce ? 1.12 : 1.12 + Math.sin(t * 9 + bar.userData.u * 8) * 0.14;
          }
          bar.scale.y = THREE.MathUtils.lerp(bar.scale.y, mult, dt * 16);
        });
      });

      if (wavePlayhead) {
        if (playing && waveSegments[app.playbackWordIdx]) {
          const seg = waveSegments[app.playbackWordIdx];
          wavePlayhead.visible = true;
          wavePlayhead.position.set(
            seg.x + (playProgress - 0.5) * seg.width,
            0.34 + (reduce ? 0 : Math.sin(t * 16) * 0.02),
            0.06
          );
        } else {
          wavePlayhead.visible = false;
        }
      }
    }

    /* ---- 5. 3D HUD ELEMENTS, KINO BANNER & AMBIENT ---- */
    headGlow.intensity = app.phase === 'recording'
      ? 0.95 + Math.min(0.75, app.liveRms * 2.0)
      : (reduce ? 0.62 : 0.62 + Math.sin(t * 2.1) * 0.05);

    // The TAKE / SAMPLE buttons are the primary room controls, docked under
    // the transparent voice readout.
    const takeHover = app.hoverKey === 'obj_record';
    paintHudTag(takeLabel, 'RECORD', app.phase === 'recording' ? 'REC LIVE' : 'STANDBY', '#ff9ad8');
    paintHudTag(tapeLabel, 'SIDE A · ' + TRACKS[app.trackId].short, app.playbackTimer > 0 ? '▶ PLAYING' : 'PAUSED', '#d9a3d2');
    fadeHudTag(takeLabel, takeHover, dt, reduce);
    hudTake.cap.scale.setScalar(reduce ? (takeHover ? 1.04 : 1) : THREE.MathUtils.lerp(hudTake.cap.scale.x, takeHover ? 1.045 : 1, dt * 12));
    hudTake.glow.material.opacity = app.phase === 'recording'
      ? 0.78 + Math.sin(t * 8) * 0.16
      : (takeHover ? 0.84 : (reduce ? 0.52 : 0.54 + Math.sin(t * 2.2) * 0.05));

    // The path stones: a still, legible constellation with only the current
    // node alive.
    if (hudRightGroup.visible) {
      if (hudSculpt) pathUnitDots.forEach((dot) => { dot.sprite.visible = false; dot.sprite.material.opacity = 0; });
      const collapseTarget = hudPathCollapsed ? 1 : 0;
      app.pathCollapseT = reduce
        ? collapseTarget
        : THREE.MathUtils.lerp(app.pathCollapseT, collapseTarget, dt * 12);
      hudRightGroup.position.x = hudPathHomeX + PATH_COLLAPSE_SHIFT * app.pathCollapseT;
      hudRightGroup.rotation.y = reduce ? 0 : Math.sin(t * 0.7) * 0.010;
      hudRightGroup.rotation.z = reduce ? 0 : Math.sin(t * 0.9 + 1.2) * 0.0035;
      const pathToggleHover = app.hoverKey === 'path_toggle';
      renderer.domElement.title = pathToggleHover
        ? (hudPathCollapsed ? 'Show the voice path' : 'Hide the voice path')
        : '';
      hudPathToggleTab.scale.setScalar(pathToggleHover ? 1.08 : 1);
      hudPathRailGroup.scale.setScalar(pathToggleHover ? 1.03 : 1);
      pathToggleMat.color.setHex(pathToggleHover ? 0xffd5ee : 0xffffff);
      pathRailMat.color.setHex(pathToggleHover ? 0xffd5ee : 0xffffff);
      const pathHover = app.hoverKey && app.hoverKey.indexOf('path_node_') === 0;
      const pathLabelHover = app.hoverKey && app.hoverKey.indexOf('path_') === 0;
      if (pathHover) {
        const nodeIndex = Number(app.hoverKey.slice(10));
        pathHoverRing.position.copy(pathLocalPoint(nodeIndex));
        pathHoverRing.visible = true;
        pathHoverRing.scale.setScalar(reduce ? 1.06 : 1.02 + Math.sin(t * 5) * 0.05);
      } else {
        pathHoverRing.visible = false;
      }
      // The current lesson title is a caption for the stones, not permanent
      // chrome. It returns as soon as the path is hovered or its rail is used.
      const pathLabelTarget = pathLabelHover ? 1 : 0;
      pathLesson.sprite.material.opacity = reduce
        ? pathLabelTarget
        : THREE.MathUtils.lerp(pathLesson.sprite.material.opacity, pathLabelTarget, dt * 10);
      pathLesson.sprite.visible = pathLesson.sprite.material.opacity > 0.01;
      hudPathLight.intensity = reduce ? 0.22 : 0.19 + Math.sin(t * 1.7) * 0.03;
    }

    // The manual mic and cassette: the tactile pair beneath the buttons.
    if (hudPropsGroup.visible) {
      const writing = app.writingTimer > 0;
      const manualHov = app.hoverKey === 'obj_book';
      const cassHov = app.hoverKey === 'obj_cassette';

      hudPropsGroup.rotation.y = reduce ? 0 : Math.sin(t * 0.8 + 0.8) * 0.008;
      const manualScale = MANUAL_SCALE * ((manualHov || writing) ? 1.09 : 1.0);
      hudManualGroup.scale.setScalar(reduce ? manualScale : THREE.MathUtils.lerp(hudManualGroup.scale.x, manualScale, dt * 10));
      hudManualGroup.rotation.y = -0.28 + (reduce ? 0 : Math.sin(t * 1.2) * 0.03);
      manualHeadGroup.rotation.y = reduce ? 0 : Math.sin(t * 1.4) * 0.10 + (writing ? Math.sin(t * 8) * 0.07 : 0);
      manualHeadGroup.rotation.z = reduce ? 0 : Math.sin(t * 1.1 + 0.6) * 0.018;
      manualWireMat.opacity = writing ? 0.95 : (manualHov ? 0.96 : 0.82);
      manualMintMat.opacity = writing ? 0.9 : (manualHov ? 0.86 : 0.72);
      manualGlow.intensity = writing
        ? (reduce ? 0.75 : 0.75 + Math.sin(t * 9) * 0.2)
        : (manualHov ? 0.38 : 0.14);
      // Diegetic tags surface only while their instrument is hovered. The
      // eye still reads as an eye without a permanent caption under it.
      fadeHudTag(eyeLabel, manualHov, dt, reduce);
      fadeHudTag(tapeLabel, cassHov, dt, reduce);
      manualGlyphs.forEach((sp) => {
        sp.visible = writing;
        if (!writing) return;
        const p = reduce ? 0.5 : (t * 0.9 + sp.userData.phase) % 1;
        const a = sp.userData.phase * Math.PI * 2 + (reduce ? 0 : t * 1.4);
        sp.position.set(Math.cos(a) * (0.10 + p * 0.07), -0.06 + p * 0.24, 0.06 + Math.sin(a) * 0.04);
        sp.material.opacity = reduce ? 0.7 : Math.sin(p * Math.PI) * 0.9;
      });

      app.cassFlipAngle += app.cassFlipVel * dt;
      app.cassFlipVel *= Math.pow(0.015, dt);
      if (Math.abs(app.cassFlipVel) < 0.08) app.cassFlipAngle = THREE.MathUtils.lerp(app.cassFlipAngle, 0, dt * 10);
      const tapeLive = cassHov || app.phase === 'recording' || app.playbackTimer > 0;
      hudCassGroup.position.y = -0.174 + (reduce ? 0 : Math.sin(t * 1.9 + 0.7) * 0.006);
      hudCassGroup.rotation.y = -0.10 + app.cassFlipAngle + (reduce ? 0 : Math.sin(t * 0.85) * 0.045);
      hudCassGroup.rotation.x = 0.10 + (reduce ? 0 : Math.sin(t * 1.3) * 0.02);
      hudCassGroup.rotation.z = 0.015 + (reduce ? 0 : Math.sin(t * 1.4 + 0.5) * 0.022);
      hudCassGroup.scale.setScalar(reduce ? (cassHov ? 1.08 : 1) : THREE.MathUtils.lerp(hudCassGroup.scale.x, cassHov ? 1.08 : 1.0, dt * 10));
      const reelSpin = (app.phase === 'recording' || app.playbackTimer > 0) ? 4.8 : (reduce ? 0 : (cassHov ? 2.4 : 0.45));
      cassReels.forEach((r) => { r.rotation.z -= reelSpin * dt; });
      hudCassSparks.forEach((sp, i) => {
        sp.visible = tapeLive && !reduce;
        if (!sp.visible) return;
        const a = sp.userData.angle + t * 1.7;
        sp.position.set(Math.cos(a) * 0.18, Math.sin(a * 1.3) * 0.10, 0.10);
        sp.material.opacity = 0.55 + Math.sin(t * 3.6 + i * 2.1) * 0.3;
      });

    }

    // The recessed HUD sits in camera space above the old instrument shells.
    // Its values are read from the same DOM state that drives the accessible
    // readout, so the 3D tablet can never disagree with the live app.
    if (hudSculpt) {
      const pitchUnit = voicePitchUnitEl ? voicePitchUnitEl.textContent : 'Hz';
      const resUnit = voiceResUnitEl ? voiceResUnitEl.textContent : 'Hz';
      const pitchText = voicePitchEl ? voicePitchEl.textContent : '--';
      const resText = voiceResEl ? voiceResEl.textContent : '--';
      const track = TRACKS[app.trackId] || { short: 'SIDE A' };
      const takeCount = app.takes ? app.takes.length : 0;
      hudSculpt.update(dt, t, app.hoverKey, {
        voice: {
          phase: app.phase,
          playing: app.playbackTimer > 0,
          pitch: pitchText + (pitchUnit ? ' ' + pitchUnit : ''),
          res: resText + (resUnit ? ' ' + resUnit : ''),
          resLabel: voiceResLabelEl ? voiceResLabelEl.textContent : 'RESONANCE',
          take: voiceTakeEl ? voiceTakeEl.textContent : '0:00',
          rms: app.liveRms || 0,
          drillActive: !!app.drillActive,
          drillStep: app.drillStep || 0
        },
        header: hudSculptHeaderData || {
          unit: 1, unitCount: 3, title: 'FOUNDATION',
          done: 0, count: 6, xp: 0, days: 0, rest: 0,
          lesson: 'FIRST CONTACT', lessonState: 'CURRENT', node: 1, total: 19, complete: false
        },
        pathStates: hudPathStates,
        pathVisible: !hudPathCollapsed,
        pathCollapsed: hudPathCollapsed,
        dialogueFrame: dialogueFrameRect(),
        recordStatus: app.phase === 'recording' ? '● REC LIVE' : 'READY',
        ledgerStatus: takeCount ? takeCount + (takeCount === 1 ? ' TAKE' : ' TAKES') : 'NO TAKES',
        tapeStatus: String(track.short || 'SIDE A').toUpperCase()
      }, app.mode === 'studio' && !app.panic);
    }

    updateSill(t, dt);
    renderer.render(scene, camera);
  }

  // Canvas art is authored in sRGB. Mark every colour map before the first
  // frame so output encoding does not wash out the room or the HUD.
  function applyColorTextureEncoding() {
    scene.traverse((object) => {
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => {
        ['map', 'emissiveMap'].forEach((slot) => {
          if (material[slot] && material[slot].isTexture) {
            material[slot].encoding = THREE.sRGBEncoding;
          }
        });
        material.needsUpdate = true;
      });
    });
  }

  window.onload = function () {
    setupChrome();
    onResize();
    applyColorTextureEncoding();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        paintEyeLabel();
        paintPathToggle();
        paintPathPanel();
      }).catch(() => {});
    }
    scheduleFrame();
    window.__bellReady = true;
    try {
      const rawResume = sessionStorage.getItem('b3ll_mic_resume');
      if (rawResume) {
        sessionStorage.removeItem('b3ll_mic_resume');
        const resume = JSON.parse(rawResume);
        if (resume && resume.inStudio) {
          refreshMicDevices();
          const prevReduce = app.reduceMotion;
          app.reduceMotion = true;
          enterStudio();
          app.reduceMotion = prevReduce;
          if (resume.step && resume.step >= 5) {
            app.introActive = true;
            showIntroLine(resume.step);
          } else {
            finishIntro();
            speak('mic detected and ready! hit the red **take** button whenever you want to start.', [
              { label: '● record a take', primary: true, onClick: () => triggerTake(false) }
            ], { face: '^ ^', glyph: '✦' });
          }
        }
      }
    } catch (e) {}

    if (window.bell && window.bell.dev) {
      window.bellDebug = {
        dispatch: dispatchAction,
        ring: ringArrivalBell,
        panic: enterPanic,
        resume: exitPanic,
        pathNode: (index) => handlePathNode(index),
        togglePath: (collapsed) => setPathCollapsed(
          typeof collapsed === 'boolean' ? collapsed : !hudPathCollapsed,
          { announce: true }
        ),
        pathTogglePoint: () => {
          const p = new THREE.Vector3();
          const hit = hudSculpt && hudSculpt.toggle ? hudSculpt.toggle.hit : hudPathToggleHit;
          hit.getWorldPosition(p);
          p.project(camera);
          const r = renderer.domElement.getBoundingClientRect();
          return {
            x: r.left + (p.x + 1) * 0.5 * r.width,
            y: r.top + (1 - p.y) * 0.5 * r.height
          };
        },
        pathUnitPoint: (index) => {
          const hits = hudSculpt && hudSculpt.unitHits ? hudSculpt.unitHits : null;
          const dot = hits
            ? { hit: hits[Math.max(0, Math.min(hits.length - 1, Number(index) || 0))] }
            : pathUnitDots[Math.max(0, Math.min(pathUnitDots.length - 1, Number(index) || 0))];
          if (!dot || !dot.hit) return null;
          const p = new THREE.Vector3();
          dot.hit.getWorldPosition(p);
          p.project(camera);
          const r = renderer.domElement.getBoundingClientRect();
          return {
            x: r.left + (p.x + 1) * 0.5 * r.width,
            y: r.top + (1 - p.y) * 0.5 * r.height
          };
        },
        pathPoint: (index) => {
          const hits = hudSculpt && hudSculpt.path ? hudSculpt.path.hits : hudPathHits;
          const hit = hits[Math.max(0, Math.min(hits.length - 1, Number(index) || 0))];
          if (!hit) return null;
          const p = new THREE.Vector3();
          hit.getWorldPosition(p);
          p.project(camera);
          const r = renderer.domElement.getBoundingClientRect();
          return {
            x: r.left + (p.x + 1) * 0.5 * r.width,
            y: r.top + (1 - p.y) * 0.5 * r.height
          };
        },
        hudPoint: (which) => {
          const tile = hudSculpt && hudSculpt.tiles
            ? (hudSculpt.tiles[which] || hudSculpt.tiles.record)
            : null;
          const key = tile ? tile.root : hudTake.cap;
          const p = new THREE.Vector3();
          key.getWorldPosition(p);
          p.project(camera);
          const r = renderer.domElement.getBoundingClientRect();
          return {
            x: r.left + (p.x + 1) * 0.5 * r.width,
            y: r.top + (1 - p.y) * 0.5 * r.height
          };
        },
        endOnboarding: () => {
          // Smoke-only shortcut: leave the current line on screen and let the
          // ordinary take flow run.
          app.introActive = false;
          app.introStep = 0;
          app.lastSpeakState = null;
        },
        snapshot: () => ({
          mode: app.mode,
          introStage: app.introStage,
          introActive: app.introActive,
          introStep: app.introStep,
          panic: app.panic,
          phase: app.phase,
          takeMode: app.takeMode,
          drillActive: app.drillActive,
          drillStep: app.drillStep,
          overlay: app.overlay,
          takes: app.takes.length,
          wordMemoryCount: app.profile && Array.isArray(app.profile.wordMemory) ? app.profile.wordMemory.length : 0,
          speechCollapsed: speechBubble ? speechBubble.classList.contains('collapsed') : false,
          realTakes: app.takes.filter(t => !t.demo).length,
          trackId: app.trackId,
          reduceMotion: app.reduceMotion,
          sound: app.settings.sound,
          psx: app.settings.psx,
          weightTicks: voiceTicks.filter((tick) => tick.classList.contains('lit')).length,
          sillCritters: sillCritters.length,
          bubbleVisible: speechBubble.classList.contains('visible'),
          speech: speechText.textContent,
          ledgerRows: ledgerRows ? ledgerRows.children.length : 0,
          sample: app.takeIsDemo,
          usedRealMic: app.usedRealMic,
          frames: AudioEngine.liveFrames.length,
          duration: app.takes.length ? app.takes[app.takes.length - 1].dur : 0,
          path: app.path ? {
            nodeIndex: app.path.nodeIndex,
            xp: app.path.xp,
            streak: app.path.streak,
            restDays: app.path.restDays,
            total: Curriculum ? Curriculum.TOTAL_LESSONS : 19,
            unit: app.pathUnit
          } : null,
          deckSlot: app.deckSlot,
          deckLabel: currentDeckLabel(),
          trackId: app.trackId,
          scriptText: app.currentScript ? app.currentScript.text : '',
          takeNode: app.takeNode ? app.takeNode.id : null,
          lastSinging: (() => {
            const last = app.takes[app.takes.length - 1];
            return last && last.singing ? last.singing : null;
          })(),
          lastSomatic: app.lastSomatic,
          vaultReady: !!(AudioVault && AudioVault.hasCurrent()),
          vaultPrior: !!(AudioVault && AudioVault.hasPrior()),
          pathPanelVisible: hudSculpt && hudSculpt.path ? hudSculpt.path.root.visible : hudRightGroup.visible,
          pathCollapsed: hudPathCollapsed,
          hoverKey: app.hoverKey,
          hoverLabels: hudSculpt
            ? Object.values(hudSculpt.tiles).filter((tile) => tile.labelPlaque && tile.labelPlaque.mesh.visible).length
            : 0,
          pathUnitDots: hudSculpt && hudSculpt.unitHits ? hudSculpt.unitHits.length : pathUnitDots.filter((dot) => dot.sprite.visible).length,
          pathA11yNodes: pathNodeList ? pathNodeList.querySelectorAll('button').length : 0,
          pathRailVisible: hudSculpt ? false : hudPathRailGroup.visible,
          pathDockVisible: hudSculpt && hudSculpt.header ? hudSculpt.header.root.visible : hudPathRailGroup.visible,
          pathVisibleNodes: hudSculpt && hudSculpt.path
            ? hudSculpt.path.nodes.filter((node) => node.root.visible).length
            : 0,
          pathNodesActive: !hudPathCollapsed && hudSculpt && hudSculpt.path
            ? hudSculpt.path.hits.every((hit) => interactables.indexOf(hit) !== -1)
            : hudPathHits.every((hit) => interactables.indexOf(hit) !== -1),
          lastAcoustics: app.takes.length && app.takes[app.takes.length - 1].acoustics
            ? app.takes[app.takes.length - 1].acoustics
            : null,
          idleClip: app.idleClip,
          idlePool: bellRig && bellRig.getClipState ? bellRig.getClipState().pool : [],
          // Development-only framing telemetry: the screen-space top of the
          // rig's measured bounds, so the wireframe crown can be checked at
          // both 1280 x 800 and the 900 x 620 minimum.
          bellTop: (() => {
            if (!bellRig || !bellRig.root) return null;
            const box = new THREE.Box3().setFromObject(bellRig.root);
            const p = new THREE.Vector3((box.min.x + box.max.x) * 0.5, box.max.y, (box.min.z + box.max.z) * 0.5);
            p.project(camera);
            const r = renderer.domElement.getBoundingClientRect();
            return {
              y: r.top + (1 - p.y) * 0.5 * r.height,
              stageTop: r.top,
              stageHeight: r.height
            };
          })()
        })
      };
    }
  };
})();


