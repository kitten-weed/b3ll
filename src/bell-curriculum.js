/*
 * Bell / bell-curriculum.js
 *
 * The v1.2 practice path: 19 authored nodes across three units (6 + 7 + 6),
 * twelve phrase-deck slots per tape, track-tailored vocal pedagogy cues, and
 * singing scripts written as semitone offsets from the learner's own comfort
 * root. No network, no dependencies.
 * Runs in the renderer (window.BellCurriculum) and in Node for tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BellCurriculum = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SCHEMA = 2;
  var DAILY_SOFT_CAP_MIN = 18;
  var VOCAL_VOWEL_CLASSES = ['FRONT', 'CENTRAL', 'BACK'];
  var SING_ROOT_DEFAULT = 57; // A3

  /* A readable dictionary for the stressed vowels of deck and lesson words.
     Every line is normalized into word records carrying one of the three
     classes, so the app never has to guess from a whole-line label at runtime. */
  var FRONT_WORDS = wordsOf('see seat tea sweet silver sleek geese green keep these neat sheets clean me evening gleam street leaves key please three trees breeze steel needles wire crispy crisp winter wind pine hills hide quiet chime leave read field piece easy brief free speak heat sea beam clear near year here fear cheer beacon ears greet meet treat tiny city pretty hee needle creek pier ceiling steep steeped east easily sleepy week weekday tuesday weekend coffee espresso late-night window silk kitchen kettle whistled library evening ring crisp keel safe bay bake');
  var BACK_WORDS = wordsOf('blue moons moon bloom grove cool spoons spoon cocoa foam warm autumn fog rolls over orchard low clouds gold bowls hold broth oak boats float slow down gorge broad bronze horns mourn along shore old door home coat boat stone soft wool coats hall hollow hammers hum harbor hazy house ocean room open court courtyard tower sound out loud ground mouth vowel whoop knoll oll nyah nay noo noh mah may moo moh loo law dawn drawn small tall wall call fall walk talk water haw paul coal soap throat glow smoke hollow boat boats oak poured story score coat package');
  var CENTRAL_WORDS = wordsOf('the a an of and to in on at for from with by as is are was were be been am I you we they he she it this that these those my your our their its above across under around beside between through toward into onto out up about after before again against along among because behind below beneath beyond during except inside outside since than though until upon within without one two once ever never always sometimes every each another other some any all both few many more most such no not only own same so too very can will just should now mm-hm vvv zzz mmm brrr ah ahhh lah');

  function wordsOf(text) {
    var map = {};
    String(text || '').split(/\s+/).forEach(function (word) {
      var key = normalizedWord(word);
      if (key) map[key] = true;
    });
    return map;
  }

  function normalizedWord(word) {
    return String(word || '')
      .toLowerCase()
      .replace(/[^a-z'-]/g, '')
      .replace(/^['-]+|['-]+$/g, '');
  }

  function vowelClassFor(word) {
    var key = normalizedWord(word);
    if (!key) return 'CENTRAL';
    if (FRONT_WORDS[key]) return 'FRONT';
    if (BACK_WORDS[key]) return 'BACK';
    if (CENTRAL_WORDS[key]) return 'CENTRAL';
    // Fallback by the stressed vowel shape. It is a stored class, not a label
    // invented on the fly by the screen; the curriculum remains the source.
    if (/[aeiouy]/.test(key)) {
      if (/[iey]/.test(key)) return 'FRONT';
      if (/[ou]/.test(key)) return 'BACK';
      if (/a/.test(key)) return 'CENTRAL';
    }
    return 'CENTRAL';
  }

  var F2_CLASS_TARGETS = {
    fem: { FRONT: [1920, 2600], CENTRAL: [1440, 2200], BACK: [1080, 1900] },
    masc: { FRONT: [1200, 2150], CENTRAL: [950, 1460], BACK: [700, 1320] },
    nb: { FRONT: [1900, 2450], CENTRAL: [1280, 1620], BACK: [980, 1240] },
    singer: { FRONT: [1600, 2500], CENTRAL: [1250, 1700], BACK: [980, 1400] }
  };

  function f2TargetFor(trackId, vowelClass) {
    var track = F2_CLASS_TARGETS[trackId] || F2_CLASS_TARGETS.fem;
    return track[String(vowelClass || 'CENTRAL').toUpperCase()] || track.CENTRAL;
  }

  /* --------------------------------------------------------------------- */
  /* Phrase decks                                                          */
  /* --------------------------------------------------------------------- */

  function makeWords(text, fallbackClass) {
    return String(text || '').trim().split(/\s+/).filter(Boolean).map(function (word) {
      return {
        text: word,
        vowel: VOCAL_VOWEL_CLASSES.indexOf(fallbackClass) >= 0
          ? fallbackClass
          : vowelClassFor(word)
      };
    });
  }

  function speechLine(slot, text, category, core) {
    return {
      slot: slot,
      core: !!core,
      text: text,
      category: category || 'CORE',
      words: makeWords(text)
    };
  }

  function singLine(slot, text, intervals, category, core) {
    return {
      slot: slot,
      core: !!core,
      text: text,
      category: category || 'SING',
      intervals: intervals.slice(),
      words: makeWords(text)
    };
  }

  var DECKS = {
    fem: [
      speechLine(1, 'The twilight lanterns glow softly over the water.', 'CORE', true),
      speechLine(2, 'Three sleek geese glide east across the creek.', 'FRONT'),
      speechLine(3, 'Sweet silver tea steeped easily in the evening.', 'FRONT'),
      speechLine(4, 'Keep these neat sheets clean for me.', 'FRONT'),
      speechLine(5, 'Blue moons bloom above the sleepy willow grove.', 'BACK'),
      speechLine(6, 'Warm autumn fog rolls over the orchard.', 'BACK'),
      speechLine(7, 'Two cool spoons stirred the cocoa foam.', 'BACK'),
      speechLine(8, 'Half a halo hovers high over the harbor.', 'ONSET'),
      speechLine(9, 'Could I get an iced oat matcha with lemon, please?', 'DAILY'),
      speechLine(10, 'Hey! Over here, I saved us a window seat.', 'DAILY'),
      speechLine(11, 'Did you grab your headphones before heading out?', 'INTONATION'),
      speechLine(12, 'Thanks so much, have a genuinely lovely afternoon!', 'DAILY'),
      // Research-backed expansion: Titze SOVTE, Verdolini RVT, front-formant ladders, open-quotient weight, real-life prosody
      speechLine(13, 'Mmmm, many mini moons move gently in the mist.', 'RVT'),
      speechLine(14, 'Vvvv, velvet vines weave easily over the ivy.', 'SOVT'),
      speechLine(15, 'Zzzz, breezy bees zip past the sweet pea leaves.', 'SOVT'),
      speechLine(16, 'Nnnn, nine neat rings gleam near the ceiling.', 'RVT'),
      speechLine(17, 'See the breezy cedar leaves leaning east.', 'FRONT'),
      speechLine(18, 'Sheena sipped sweet peach tea beside the sea.', 'FRONT'),
      speechLine(19, 'Easy airy hills help my voice feel light.', 'ONSET'),
      speechLine(20, 'Hello, honey, how is everything holding up today?', 'ONSET'),
      speechLine(21, 'Hi, this is me calling to confirm my appointment for Tuesday.', 'DAILY'),
      speechLine(22, 'Oh, that is so sweet of you, thank you for thinking of me.', 'DAILY'),
      speechLine(23, 'Wait, did you see what just happened? That was actually wild.', 'INTONATION'),
      speechLine(24, 'Honestly, I think the smaller cafe down the street has better pastries.', 'DAILY'),
      speechLine(25, 'I will meet you right outside the library around four thirty.', 'DAILY'),
      speechLine(26, 'Bright little sparks drift upward whenever the fireplace crackles.', 'CORE'),
      speechLine(27, 'Haha, wait a second, let me grab my keys before we head out.', 'INTONATION'),
      speechLine(28, 'When sunlight hits the raindrops, the whole sky turns soft pastel.', 'CORE')
    ],
    masc: [
      speechLine(1, 'Warm cedar smoke drifts slowly across the hollow.', 'CORE', true),
      speechLine(2, 'Dark oak boats float slow down the gorge.', 'BACK'),
      speechLine(3, 'Broad bronze horns mourn along the shore.', 'BACK'),
      speechLine(4, 'Old gold bowls hold warm broth.', 'BACK'),
      speechLine(5, 'Crisp winter wind sweeps cleanly through pine trees.', 'FRONT'),
      speechLine(6, 'Three green needles gleam on steel wire.', 'FRONT'),
      speechLine(7, 'Sweet silver tea steeped easily in the evening.', 'FRONT'),
      speechLine(8, 'Heavy hammers hum along the hollow hall.', 'ONSET'),
      speechLine(9, 'Hold the door, I am right behind you.', 'DAILY'),
      speechLine(10, 'Give me two minutes and I will call you right back.', 'DAILY'),
      speechLine(11, 'We will catch the early train down to the harbor.', 'INTONATION'),
      speechLine(12, 'Sounds good, catch you tomorrow morning.', 'DAILY'),
      // Research-backed expansion: chest-anchored RVT, SOVTE low glides, open-throat low-F2 vowels, grounded everyday cadence
      speechLine(13, 'Mmmm, calm morning fog rolls across the broad valley.', 'RVT'),
      speechLine(14, 'Vvvv, gravel roads curve down toward the low cove.', 'SOVT'),
      speechLine(15, 'Zzzz, slow storms rumble along the north coast.', 'SOVT'),
      speechLine(16, 'Nnnn, long iron anchors hold steady in deep water.', 'RVT'),
      speechLine(17, 'Tall stone walls guard the old harbor road.', 'BACK'),
      speechLine(18, 'Paul poured warm coffee into a broad ceramic mug.', 'BACK'),
      speechLine(19, 'One calm breath settles the whole room down.', 'ONSET'),
      speechLine(20, 'Good morning, could I get a black coffee and a plain bagel?', 'DAILY'),
      speechLine(21, 'Hey, I am calling about the order I placed earlier today.', 'DAILY'),
      speechLine(22, 'No rush at all, just shoot me a text when you get there.', 'DAILY'),
      speechLine(23, 'Let me check the schedule and get back to you before noon.', 'DAILY'),
      speechLine(24, 'Yeah, that makes sense, let us go with the first option.', 'INTONATION'),
      speechLine(25, 'Cold ocean air blows steady off the dark breakwater.', 'CORE'),
      speechLine(26, 'Four bold oarsmen rowed slowly past the wooden dock.', 'BACK'),
      speechLine(27, 'Appreciate the help, man, see you around next week.', 'DAILY'),
      speechLine(28, 'When the sun drops behind the ridge, the whole valley cools down.', 'CORE')
    ],
    nb: [
      speechLine(1, 'Silver rain taps lightly on the observatory glass.', 'CORE', true),
      speechLine(2, 'Clean green leaves gleam in the street.', 'FRONT'),
      speechLine(3, 'Cool stone arches border the old courtyard.', 'BACK'),
      speechLine(4, 'Stay right by the grey stone bay.', 'MID'),
      speechLine(5, 'Quiet echoes travel across the marble atrium.', 'SWING'),
      speechLine(6, 'Warm wool coats hang beside silk scarves.', 'SWING'),
      speechLine(7, 'Low clouds drift past bright glass towers.', 'SWING'),
      speechLine(8, 'Hazy hills hide the quiet old house.', 'ONSET'),
      speechLine(9, 'Is this seat taken? Mind if I plug in here?', 'DAILY'),
      speechLine(10, 'Running five minutes late, grab a table and I will see you soon.', 'DAILY'),
      speechLine(11, 'Wait a second, did you hear that chime?', 'INTONATION'),
      speechLine(12, 'Appreciate it, talk to you later tonight.', 'DAILY'),
      // Research-backed expansion: balanced mid-formant anchors, resonance agility swings, RVT/SOVTE neutral balance
      speechLine(13, 'Mmmm, mellow rain hums steady on the tin awning.', 'RVT'),
      speechLine(14, 'Vvvv, velvet shadows drift over the paved terrace.', 'SOVT'),
      speechLine(15, 'Zzzz, hazy days ease gently into cool evenings.', 'SOVT'),
      speechLine(16, 'Gray waves trace pale shapes along the sand.', 'MID'),
      speechLine(17, 'Paper lanterns sway gently above the narrow lane.', 'MID'),
      speechLine(18, 'Bright bronze bells ring clear across the wide square.', 'SWING'),
      speechLine(19, 'Soft amber light warms the cool slate floor.', 'SWING'),
      speechLine(20, 'Hey, could I get a medium iced latte with oat milk?', 'DAILY'),
      speechLine(21, 'Hi, I have a reservation under my name for seven o clock.', 'DAILY'),
      speechLine(22, 'Honestly, either time works fine for me, whatever is easier.', 'DAILY'),
      speechLine(23, 'Wait, are we meeting at the east entrance or by the fountain?', 'INTONATION'),
      speechLine(24, 'Thanks for sending that over, I will look it through tonight.', 'DAILY'),
      speechLine(25, 'Half-heard melodies drift out from the corner record shop.', 'ONSET'),
      speechLine(26, 'Clear autumn air makes the distant hills look sharp.', 'CORE'),
      speechLine(27, 'Let us take the quiet side street back toward the station.', 'DAILY'),
      speechLine(28, 'When the fog lifts at noon, the harbor turns pale silver.', 'CORE')
    ],
    singer: [
      singLine(1, 'Every quiet ember rises into golden light.', [0, 2, 4, 7, 5, 4, 2, 0], 'CORE', true),
      singLine(2, 'eee', [5], 'VFE'),
      singLine(3, 'brrr', [0, 2, 4, 5, 7, 5, 4, 2, 0], 'SOVT'),
      singLine(4, 'knoll', [0, 12], 'GLIDE'),
      singLine(5, 'whoop', [12, 0], 'GLIDE'),
      singLine(6, 'mah may mee may mah', [0, 4, 7, 4, 0], 'TRIAD'),
      singLine(7, 'ah', [4], 'MESSA'),
      singLine(8, 'ah', [7], 'VIBRATO'),
      singLine(9, 'nyah nay nee', [4, 7, 7], 'RING'),
      singLine(10, 'mee may mah moh moo', [0, 4, 7, 12, 7, 4, 0], 'ARPEGGIO'),
      singLine(11, 'ah aw', [7, 12], 'R1_F0'),
      singLine(12, 'Silver rivers wind toward the sky.', [0, 4, 7, 9, 7, 4, 2, 0], 'LYRIC'),
      // Research-backed vocal pedagogy expansion (Titze SOVTE, Stemple VFE, Sundberg formant tuning)
      singLine(13, 'vvvv', [0, 2, 4, 5, 7, 5, 4, 2, 0], 'SOVT'),
      singLine(14, 'zzzz', [0, 4, 7, 4, 0], 'SOVT'),
      singLine(15, 'mmmm', [0, 2, 4, 2, 0], 'RVT'),
      singLine(16, 'ng-ah', [0, 4, 7, 9, 7, 4, 0], 'RING'),
      singLine(17, 'wee woo wee', [0, 7, 12, 7, 0], 'GLIDE'),
      singLine(18, 'nay nay nay nay nay', [0, 2, 4, 5, 7, 5, 4, 2, 0], 'RING'),
      singLine(19, 'gee goo gee', [0, 4, 7, 12, 7, 4, 0], 'BRIDGE'),
      singLine(20, 'mum mum mum mum mum', [0, 2, 4, 5, 7, 5, 4, 2, 0], 'BRIDGE'),
      singLine(21, 'yee yay yah yoh yoo', [0, 2, 4, 5, 7], 'VOWEL'),
      singLine(22, 'ooo', [7], 'VFE'),
      singLine(23, 'ha ha ha ha ha', [0, 4, 7, 4, 0], 'ONSET'),
      singLine(24, 'Softly over quiet water flows the evening tide.', [0, 2, 4, 7, 9, 7, 5, 4, 2, 0], 'LYRIC'),
      singLine(25, 'Lanterns glow along the harbor wall tonight.', [0, 4, 7, 12, 9, 7, 4, 0], 'LYRIC'),
      singLine(26, 'ah oh oo', [4, 7, 12], 'R1_F0'),
      singLine(27, 'mi me ma mo mu', [0, 2, 4, 5, 7, 9, 7, 5, 4, 2, 0], 'ARPEGGIO'),
      singLine(28, 'Morning breaks in pastel gold across the sea.', [0, 2, 4, 7, 12, 9, 7, 4, 2, 0], 'LYRIC')
    ]
  };

  /* --------------------------------------------------------------------- */
  /* 19 authored nodes                                                     */
  /* --------------------------------------------------------------------- */

  function script(text, intervals, category) {
    var out = { text: text, category: category || 'CORE', words: makeWords(text) };
    if (intervals) out.intervals = intervals.slice();
    return out;
  }

  function nodeScripts(fem, masc, nb, singText, intervals) {
    return {
      fem: script(fem, null, 'CORE'),
      masc: script(masc, null, 'CORE'),
      nb: script(nb, null, 'CORE'),
      singer: script(singText, intervals, 'SING')
    };
  }

  var UNITS = [
    {
      id: 'foundation',
      title: 'Foundation',
      tagline: 'Breath, SOVT, easy onset',
      lessons: [
        {
          id: 'n1',
          title: 'First contact',
          focus: 'breath',
          concept: 'breath',
          goal: 'One easy hum that flows straight into a sentence with zero throat shove.',
          goalByTrack: {
            fem: 'Float an easy "mm-hm" and let the sentence ride out on that exact light buzz.',
            masc: 'Settle a warm, unhurried "mm-hm" and let the sentence drop out of it without pushing.',
            nb: 'Start with a centered, relaxed "mm-hm" and let the sentence carry that calm balance.',
            singer: 'Anchor your comfort root with an easy hum, every later SING node transposes from here.'
          },
          cue: 'Start with a tiny agreeable "mm-hm", feel the buzz at your lips, then let the line ride right out of it. Zero volume contest.',
          cueByTrack: {
            singer: 'Hum one completely lazy comfort note, then sing the line cleanly from there. No audition energy, we are mapping your home base.'
          },
          why: 'Starting on a nasal hum balances air pressure across your vocal folds before consonants can tempt your throat to grab.',
          xp: 10,
          mechanic: 'speech',
          scripts: nodeScripts(
            'Mm-hm, the twilight lanterns glow softly over the water.',
            'Mm-hm, warm cedar smoke drifts slowly across the hollow.',
            'Mm-hm, silver rain taps lightly on the observatory glass.',
            'Every quiet ember rises into golden light.',
            [0, 2, 4, 7, 5, 4, 2, 0]
          )
        },
        {
          id: 'n2',
          title: 'Skull check',
          focus: 'carryover',
          concept: 'skull_conduction',
          goal: 'Catch your cheekbones lying to you, compare bone playback against the room.',
          cue: 'Hum a soft "mmm" for two seconds, then say the line. Afterward, hit **▶ skull** and **▶ room** back-to-back. Your bones add fake bass; the room is what everyone else hears.',
          why: 'Bone conduction boosts low frequencies straight into your inner ear, making a bright or centered voice feel weirdly deep or alien inside your head.',
          xp: 10,
          mechanic: 'skull',
          trace: null,
          scripts: nodeScripts(
            'Mmm, meet me by the quiet pier.',
            'Mmm, hold the door for a second.',
            'Mmm, the rain stopped an hour ago.',
            'mah, may, mee',
            [0, 4, 7]
          )
        },
        {
          id: 'n3',
          title: 'SOVT ladder',
          focus: 'sovt',
          concept: 'sovt',
          goal: 'Use gentle back-pressure so the folds vibrate effortlessly on steady air.',
          cue: 'Glide **vvv → zzz → mmm** into the final two words on one unhurried breath. If your throat tries to help, make the sound smaller instead of louder.',
          cueByTrack: {
            singer: 'Lip-trill or soft **vvv** up and down the 5-note pattern on one ribbon of air. Let the back-pressure do the heavy lifting.'
          },
          why: 'Semi-occluded vocal tract (SOVT) sounds create acoustic back-pressure above the folds, letting them vibrate cleanly with way less muscular effort.',
          xp: 10,
          mechanic: 'sovt',
          trace: 'flat',
          scripts: nodeScripts(
            'vvv, zzz, mmm, very light',
            'vvv, zzz, mmm, very low',
            'vvv, zzz, mmm, very even',
            'vvv',
            [0, 2, 4, 5, 7, 5, 4, 2, 0]
          )
        },
        {
          id: 'n4',
          title: 'Pitch floor / Center',
          focus: 'pitch_floor',
          concept: 'pitch_floor',
          goal: 'Land the end of a sentence on purpose instead of letting the floor fall out.',
          goalByTrack: {
            fem: 'Keep your pitch floor buoyant through the final two words without dipping into fry.',
            masc: 'Settle onto a relaxed, resonant lower floor on the final two words, warm, not gravelly.',
            nb: 'Hold a calm, centered pitch floor right to the period.',
            singer: 'Sustain a centered "eee" at the fifth without letting pitch sag as air runs low.'
          },
          cue: 'Save one tiny pocket of air for the last two words. Trace a level line in the air as you say them so the sentence lands cleanly.',
          why: 'Most pitch crashes happen in the last half-second of a phrase simply because airflow runs empty and the folds go slack.',
          xp: 12,
          mechanic: 'floor',
          trace: 'floor',
          scripts: nodeScripts(
            'See you on Tuesday evening.',
            'We leave before sunrise tomorrow.',
            'Leave the keys on the counter.',
            'eee',
            [5]
          )
        },
        {
          id: 'n5',
          title: 'Oral space / Intervals',
          focus: 'resonance_f2',
          concept: 'resonance_f2',
          goal: 'Hear how moving your tongue changes resonance completely independent of pitch.',
          goalByTrack: {
            fem: 'Shrink the oral room with a soft forward tongue arch, brighter shimmer, zero throat squeeze.',
            masc: 'Feel the contrast from bright "hee" to roomy "haw", then park the sentence in that open space.',
            nb: 'Walk the resonance slider "haw → hay → hee" and park the sentence in the clean middle.',
            singer: 'Keep the vocal tract calm and uncluttered while stepping through five vowels.'
          },
          cue: 'Whisper "haw", then "hee". Notice the pitch did not move, the *room* inside your mouth did. Carry that exact tongue shape into the line.',
          cueByTrack: {
            masc: 'Whisper "hee", then "haw" and feel the back of the mouth open up. Carry that roomy "haw" space right into the sentence without pressing your larynx down.',
            nb: 'Whisper "haw → hay → hee" to feel both edges of the slider, then settle right onto "hay" for the sentence.',
            singer: 'Walk **nee → nay → nah → noh → noo** on the 5-note pattern. Let the vowels shift at the tongue and lips, not in your jaw.'
          },
          why: 'Formant F2 tracks the size of your front oral cavity. Shifting your tongue a few millimeters changes vocal brightness faster and safer than straining pitch.',
          xp: 12,
          mechanic: 'intervals',
          scripts: nodeScripts(
            'Haw, hee. Keep the sweet green tea.',
            'Hee, haw. Call Paul from the long hall.',
            'Haw, hay, hee. Stay right by the bay.',
            'nee nay nah noh noo',
            [0, 2, 4, 5, 7, 5, 4, 2, 0]
          )
        },
        {
          id: 'n6',
          title: 'Checkpoint I',
          focus: 'carryover',
          concept: 'resonance_f2',
          goal: 'Bring breath, easy onset, and oral space together on one full phrase.',
          cue: 'Read your core line once at everyday pace. Keep word one as light as a hum. If anything grabs, restart smaller rather than harder.',
          why: 'Checkpoints measure the same anchor phrase you started with, so your ledger shows real longitudinal change instead of random noise.',
          xp: 18,
          checkpoint: true,
          mechanic: 'speech',
          trace: 'flat',
          scripts: nodeScripts(
            'The twilight lanterns glow softly over the water.',
            'Warm cedar smoke drifts slowly across the hollow.',
            'Silver rain taps lightly on the observatory glass.',
            'Every quiet ember rises into golden light.',
            [0, 4, 7, 12, 7, 4, 0]
          )
        }
      ]
    },
    {
      id: 'resonance',
      title: 'Resonance',
      tagline: 'Bright pocket, open room, weight',
      lessons: [
        {
          id: 'n7',
          title: 'Bright pocket / Ring',
          focus: 'resonance_f2',
          concept: 'ring',
          goal: 'Find clear forward focus and 2–4 kHz ring without nasal pinch.',
          goalByTrack: {
            fem: 'Keep the front pocket crisp and bright through front vowels without tightening the throat.',
            masc: 'Find clean, unmuffled forward clarity, brassy resonance, never swallowed in the back.',
            nb: 'Let the line shimmer clearly right behind the top teeth without tipping shrill or hollow.',
            singer: 'Wake up the 2–4 kHz singer\'s formant ring on a playful "nyah, nay, nee".'
          },
          cue: 'Aim the buzz toward the hard ridge right behind your top teeth. Forward clarity should feel effortless and buzzy, never pinched.',
          why: 'Forward resonance focuses acoustic energy in the 2–4 kHz ring band, carrying your voice across a room without adding vocal weight.',
          xp: 12,
          mechanic: 'ring',
          scripts: nodeScripts(
            'Three sleek geese glide east across the creek.',
            'Clear steel bells ring crisp in the breeze.',
            'Clean green leaves gleam in the street.',
            'nyah, nay, nee',
            [4, 7, 7]
          )
        },
        {
          id: 'n8',
          title: 'Open room / Yawn space',
          focus: 'dark_resonance',
          concept: 'dark_resonance',
          goal: 'Feel roomy back-of-mouth space on purpose, zero throat pressing.',
          goalByTrack: {
            fem: 'Keep back vowels ("warm", "fog", "orchard") from dragging your whole oral room dark.',
            masc: 'Catch the first 10% of a silent yawn and let the line roll effortlessly out of that roomy space.',
            nb: 'Notice how back vowels deepen the room, and hold a calm, balanced middle through them.',
            singer: 'Keep an easy yawn-space tallness across five ascending notes without swallowing the vowel.'
          },
          cue: 'Catch just the first ten percent of a silent yawn, jaw heavy, soft palate floating, and let the line fall out with zero shove.',
          cueByTrack: {
            fem: 'Back vowels naturally pull F2 down. Notice the roomy feeling, then keep a tiny forward smile in your tongue arch so the line stays bright even on "fog" and "orchard".'
          },
          why: 'Knowing how open pharyngeal space feels gives you active control over darkness, whether you want to live there (MASC) or keep back vowels from pulling you down (FEM).',
          xp: 12,
          mechanic: 'open',
          scripts: nodeScripts(
            'Warm autumn fog rolls over the orchard.',
            'Dark oak boats float slow down the gorge.',
            'Cool stone arches border the old courtyard.',
            'oll, oll, oll, oll, oll',
            [0, 2, 4, 5, 7]
          )
        },
        {
          id: 'n9',
          title: 'Weight slider / Messa',
          focus: 'vocal_weight',
          concept: 'messa',
          goal: 'Slide vocal weight smoothly between thin and full fold contact with zero grab.',
          cue: 'On one steady "ah", glide smoothly between full buzz and thin-edge light without changing pitch or shoving air.',
          cueByTrack: {
            singer: 'Messa di voce: start your "ah" whisper-soft, bloom smoothly to full, and taper back to soft on one breath. Watch for symmetry.'
          },
          why: 'Vocal weight (fold contact thickness) is one of the strongest perceptual cues in voice, and sliding across it deliberately teaches your muscles where the dial actually lives.',
          xp: 14,
          mechanic: 'messa',
          trace: 'messa_diamond',
          scripts: nodeScripts(
            'ahhh, heavy to light',
            'ahhh, light to full',
            'ahhh, heavy to balanced',
            'ah',
            [4]
          )
        },
        {
          id: 'n10',
          title: 'Weightless onset',
          focus: 'vocal_weight',
          concept: 'vocal_weight',
          goal: 'Start every word on clean airflow instead of a hard glottal slam.',
          cue: 'Ride the soft "h" right into every vowel. Let the sound arrive like opening a curtain instead of kicking the door in.',
          why: 'Hard glottal attacks slam the vocal folds together before air moves, instantly spiking vocal weight and tiring your voice.',
          xp: 14,
          mechanic: 'onset',
          scripts: nodeScripts(
            'Half a halo hovers high over the harbor.',
            'Heavy hammers hum along the hollow hall.',
            'Hazy hills hide the quiet old house.',
            'ha-ha-ha-ha-haaa',
            [0, 4, 7, 4, 0]
          )
        },
        {
          id: 'n11',
          title: 'Vowel bridge / Turn',
          focus: 'resonance_f2',
          concept: 'passaggio',
          goal: 'Bridge front, mid, and back vowels smoothly without your resonance collapsing.',
          cue: 'Keep your jaw quiet while your tongue glides across the three vowels. Let the room stay cohesive instead of resetting on every word.',
          cueByTrack: {
            singer: 'Glide an easy octave "whoop" up and back down. Narrow the vowel slightly as you climb so you turn through the passaggio instead of pushing chest weight upward.'
          },
          why: 'Real speech mixes bright and dark vowels in the same breath. Bridging them cleanly is what makes a voice sound natural rather than rehearsed.',
          xp: 14,
          mechanic: 'bridge',
          trace: 'arc',
          scripts: nodeScripts(
            'Key, keep, coat. See, seat, soap.',
            'Who, home, heat. Cool, coal, keel.',
            'Say, safe, soft. Bay, bake, boat.',
            'whoop',
            [0, 12, 0]
          )
        },
        {
          id: 'n12',
          title: 'Glide & land / Vibrato',
          focus: 'pitch',
          concept: 'vibrato',
          goal: 'Move pitch expressively without losing your resonance pocket.',
          goalByTrack: {
            singer: 'Hold a calm straight tone for the first half, then let a natural 5–7 Hz vibrato bloom.'
          },
          cue: 'Let your pitch curve naturally on the first phrase, land cleanly, and keep your oral space steady through the turn.',
          cueByTrack: {
            singer: 'Start straight and unhurried on the fifth, then release any jaw tension so a natural 5–7 Hz bloom can arrive. A straight tone is never a flaw.'
          },
          why: 'Intonation is where personality lives, practicing smooth pitch glides keeps your resonance stable even when you get excited or expressive.',
          xp: 14,
          mechanic: 'vibrato',
          trace: 'vibrato_wave',
          scripts: nodeScripts(
            'Oh really? That is genuinely lovely, tell me more.',
            'Alright then, let us take it from the top.',
            'Wait a second, did you hear that sound?',
            'ah',
            [7]
          )
        },
        {
          id: 'n13',
          title: 'Checkpoint II',
          focus: 'carryover',
          concept: 'resonance_f2',
          goal: 'Hold resonance, weight, and vowel transitions together at natural speed.',
          cue: 'Read it once at normal conversation pace. If the room slips, float the tongue arch; if weight climbs, back off the air push.',
          why: 'This checkpoint tests trickier vowel combinations at full speed to confirm your Resonance unit habits are sticking.',
          xp: 20,
          checkpoint: true,
          mechanic: 'speech',
          scripts: nodeScripts(
            'Blue moons bloom above the sleepy willow grove.',
            'Crisp winter wind sweeps cleanly through the pine trees.',
            'Quiet echoes travel slowly across the marble atrium.',
            'mee, may, mah, moh, moo',
            [7, 9, 12, 9, 7, 5, 4, 2, 0]
          )
        }
      ]
    },
    {
      id: 'carryover',
      title: 'Carryover',
      tagline: 'Real speech, real rooms, no performance voice',
      lessons: [
        {
          id: 'n14',
          title: 'Paragraph / Breath carry',
          focus: 'carryover',
          concept: 'carryover',
          goal: 'Hold your pocket across two full sentences, not just one careful line.',
          cue: 'Read both sentences like you are telling a friend a quiet story. Take a silent, unhurried refill breath at the period, let it be a pause, not a cliff.',
          why: 'Multi-sentence speech is where old habits sneak back in on the refill breath. Resetting cleanly at punctuation builds effortless carryover.',
          xp: 14,
          mechanic: 'paragraph',
          scripts: nodeScripts(
            'The kettle whistled as rain tapped the window. I poured two cups beside the lamp.',
            'The workshop stayed quiet after the last train passed. I locked the latch and walked home.',
            'The library closes at nine, though the courtyard stays lit. We can finish our notes outside.',
            'Evening gathers gently along the harbor wall. Every distant lantern answers with a golden flame.',
            [0, 2, 4, 5, 7, 5, 4, 2, 0, 0, 2, 4, 5, 7, 5, 4, 2, 0]
          )
        },
        {
          id: 'n15',
          title: 'Question lift / Agility',
          focus: 'pitch',
          concept: 'pitch',
          goal: 'Lift the end of a question smoothly without flipping or straining.',
          goalByTrack: {
            singer: 'Step lightly up and down a full octave scale on "lah" with clean, agile pitch centers.'
          },
          cue: 'Ask the question like you actually want to know. Let the final word lift gently, then stop, no extra air shove needed.',
          cueByTrack: {
            singer: 'Keep every step on "lah" light and centered as you climb and descend. Think bouncing across stepping stones, not trudging uphill.'
          },
          why: 'Questions demand quick pitch agility at the end of a breath, practicing them removes the awkward stiffness of flat "practice voice".',
          xp: 16,
          mechanic: 'lift',
          trace: 'interval_steps',
          scripts: nodeScripts(
            'Are you heading out already? Wait, did you grab your coat?',
            'Did you catch the score last night? Or turn in early?',
            'Is this seat taken? Mind if I plug in here?',
            'lah',
            [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0]
          )
        },
        {
          id: 'n16',
          title: 'Unscripted talk',
          focus: 'carryover',
          concept: 'carryover',
          goal: 'Speak freely for ten seconds with no script, then inspect the real shape.',
          cue: 'No script to read, just answer the prompt below at your own pace. b3ll cuts the take into four even 3-second slices so you can hear how your voice settles over time.',
          why: 'Reading aloud uses different brain pathways than spontaneous speech. Unscripted 10-second prompts bridge the gap to real-world conversation.',
          xp: 18,
          mechanic: 'slice',
          limitSeconds: 12,
          prompt: {
            fem: 'Tell b3ll about your favorite drink or late-night snack ritual.',
            masc: 'Give quick directions to your favorite coffee spot or hangout.',
            nb: 'Describe today\'s weather and what you\'d trade it for.',
            singer: 'Speak one short thought, then let the last phrase bloom into a sung line.'
          },
          scripts: nodeScripts(
            'Tell b3ll about your favorite drink or late-night snack ritual.',
            'Give quick directions to your favorite coffee spot or hangout.',
            'Describe today\'s weather and what you\'d trade it for.',
            'Speak one short thought, then let the last phrase bloom into a sung line.',
            [0, 4, 7, 4]
          )
        },
        {
          id: 'n17',
          title: 'Room projection / Ring',
          focus: 'vocal_weight',
          concept: 'ring',
          goal: 'Call across a room using resonance and ring instead of slamming vocal weight.',
          cue: 'Aim at the far wall, not the microphone. Send the exact same light, focused sound farther, loudness comes from ring, not throat pressure.',
          why: 'Calling out across a cafe or hallway is where most people accidentally drop back into heavy fold weight. Resonance carries better and protects your voice.',
          xp: 16,
          mechanic: 'performance',
          scripts: nodeScripts(
            'Hey! Over here, I saved you a seat by the window!',
            'Hold the elevator! Give me two seconds, right behind you!',
            'Table four is ready! Right this way past the counter!',
            'Ring out across the open square, bright and clear and free!',
            [7, 12, 7]
          )
        },
        {
          id: 'n18',
          title: 'Voicemail / Mic check',
          focus: 'carryover',
          concept: 'skull_conduction',
          goal: 'Trust the recording over your own skull on a real-world phone or mic check.',
          cue: 'Leave a breezy 10-second voicemail at normal mic distance. Afterward, listen back to slice 1 to hear your real opening onset.',
          why: 'Phone calls and voicemails remove visual context and trigger self-consciousness, practicing a 10-second opener builds instant muscle memory for the first three words.',
          xp: 16,
          mechanic: 'slice',
          limitSeconds: 12,
          prompt: {
            fem: '10 s voicemail: Confirm a Friday afternoon appointment.',
            masc: '10 s voicemail: Ask for a callback about a delivery.',
            nb: '10 s voicemail: Tell a friend you\'re five minutes out.',
            singer: '10 s stage mic-check: say hello + sing a two-bar warm-up triad.'
          },
          scripts: nodeScripts(
            'Confirm a Friday afternoon appointment.',
            'Ask for a callback about a delivery.',
            'Tell a friend you\'re five minutes out.',
            'hello mah may mee',
            [0, 4, 7, 12, 7, 4, 0]
          )
        },
        {
          id: 'n19',
          title: 'Graduation take',
          focus: 'carryover',
          concept: 'resonance_f2',
          goal: 'One unhurried take that simply sounds like you on a good day.',
          cue: 'Zero new technique. Keep whatever landed best along the path, read your core line once, and let the room be quiet when you finish.',
          why: 'Comparing your Graduation take against Node 1 in the ledger shows the whole arc of your own voice, measured honestly, owned completely by you.',
          xp: 24,
          checkpoint: true,
          mechanic: 'graduation',
          scripts: nodeScripts(
            'The twilight lanterns glow softly over the water.',
            'Warm cedar smoke drifts slowly across the hollow.',
            'Silver rain taps lightly on the observatory glass.',
            'Every quiet ember rises into golden light.',
            [0, 2, 4, 7, 9, 7, 4, 2, 0, 12]
          )
        }
      ]
    }
  ];

  function goalFor(lesson, trackId) {
    if (!lesson) return '';
    if (lesson.goalByTrack && lesson.goalByTrack[trackId]) return lesson.goalByTrack[trackId];
    return lesson.goal || '';
  }

  function cueFor(lesson, trackId) {
    if (!lesson) return '';
    if (lesson.cueByTrack && lesson.cueByTrack[trackId]) return lesson.cueByTrack[trackId];
    return lesson.cue || '';
  }

  function whyFor(lesson) {
    return (lesson && lesson.why) || '';
  }

  var LESSONS = [];
  UNITS.forEach(function (unit, unitIndex) {
    unit.lessons.forEach(function (lesson, lessonIndex) {
      lesson.unitId = unit.id;
      lesson.node = LESSONS.length + 1;
      lesson.unitIndex = unitIndex;
      LESSONS.push({
        lesson: lesson,
        unit: unit,
        unitIndex: unitIndex,
        lessonIndex: lessonIndex,
        index: LESSONS.length
      });
    });
  });

  var TOTAL_LESSONS = LESSONS.length;

  // v1.0.0 node order -> v1.1/v1.2 node IDs. The four inserted nodes stay open
  // for review but do not block a migrated learner's current stone.
  var LEGACY_15_TO_19_MAP = {
    f1: 'n1', f2: 'n3', f3: 'n4', f4: 'n5', f5: 'n6',
    r1: 'n7', r2: 'n8', r3: 'n10', r4: 'n12', r5: 'n13',
    c1: 'n14', c2: 'n15', c3: 'n17', c4: 'n18', c5: 'n19'
  };
  var LEGACY_NODE_INDEX_MAP = [0, 2, 3, 4, 5, 6, 7, 9, 11, 12, 13, 14, 16, 17, 18];
  var LEGACY_ORDER = ['f1', 'f2', 'f3', 'f4', 'f5', 'r1', 'r2', 'r3', 'r4', 'r5', 'c1', 'c2', 'c3', 'c4', 'c5'];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function integer(value, fallback) {
    var number = Number(value);
    return Number.isFinite(number) ? Math.round(number) : fallback;
  }

  function dayKey(ts) {
    var date = new Date(ts);
    if (Number.isNaN(date.getTime())) date = new Date();
    var month = date.getMonth() + 1;
    var day = date.getDate();
    return date.getFullYear() + '-' + (month < 10 ? '0' + month : month) + '-' + (day < 10 ? '0' + day : day);
  }

  function validDayKey(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
  }

  function daysBetween(fromKey, toKey) {
    if (!fromKey || !toKey) return null;
    var from = new Date(fromKey + 'T12:00:00');
    var to = new Date(toKey + 'T12:00:00');
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
    return Math.round((to.getTime() - from.getTime()) / 86400000);
  }

  function defaultPath() {
    return {
      schema: SCHEMA,
      nodeIndex: 0,
      xp: 0,
      streak: 0,
      lastDay: '',
      restDays: 2,
      minutes: 0,
      minutesDay: '',
      completed: []
    };
  }

  function lessonAt(index) {
    var safe = clamp(integer(index, 0), 0, TOTAL_LESSONS - 1);
    return LESSONS[safe].lesson;
  }

  function lessonEntryAt(index) {
    var safe = clamp(integer(index, 0), 0, TOTAL_LESSONS - 1);
    return LESSONS[safe];
  }

  function lessonIndexById(id) {
    for (var i = 0; i < LESSONS.length; i++) {
      if (LESSONS[i].lesson.id === id) return i;
    }
    return -1;
  }

  function unitIndexForLesson(index) {
    if (index >= TOTAL_LESSONS) index = TOTAL_LESSONS - 1;
    return LESSONS[clamp(integer(index, 0), 0, TOTAL_LESSONS - 1)].unitIndex;
  }

  function unitForLesson(index) {
    if (index >= TOTAL_LESSONS) index = TOTAL_LESSONS - 1;
    return LESSONS[clamp(integer(index, 0), 0, TOTAL_LESSONS - 1)].unit;
  }

  function unitStartIndex(unitIndex) {
    for (var i = 0; i < LESSONS.length; i++) {
      if (LESSONS[i].unitIndex === unitIndex) return LESSONS[i].index;
    }
    return 0;
  }

  function completedSet(path) {
    var set = {};
    (path.completed || []).forEach(function (id) { set[id] = true; });
    return set;
  }

  function unitStates(path, unitIndex) {
    var safeUnit = clamp(integer(unitIndex, 0), 0, UNITS.length - 1);
    var safe = sanitizePath(path);
    var current = safe.nodeIndex;
    var doneSet = completedSet(safe);
    return UNITS[safeUnit].lessons.map(function (lesson, lessonIndex) {
      var globalIndex = unitStartIndex(safeUnit) + lessonIndex;
      var state;
      if (doneSet[lesson.id]) state = 'done';
      else if (globalIndex === current) state = 'current';
      else if (globalIndex < current) state = 'open';
      else state = 'locked';
      if (current >= TOTAL_LESSONS && doneSet[lesson.id]) state = 'done';
      return {
        lesson: lesson,
        index: globalIndex,
        localIndex: lessonIndex,
        unitIndex: safeUnit,
        state: state
      };
    });
  }

  function allStates(path) {
    var out = [];
    UNITS.forEach(function (_unit, unitIndex) {
      out = out.concat(unitStates(path, unitIndex));
    });
    return out;
  }

  function progress(path) {
    var safe = sanitizePath(path);
    var unitIndex = unitIndexForLesson(Math.min(safe.nodeIndex, TOTAL_LESSONS - 1));
    var start = unitStartIndex(unitIndex);
    var end = start + UNITS[unitIndex].lessons.length;
    var done = 0;
    var doneSet = completedSet(safe);
    UNITS[unitIndex].lessons.forEach(function (lesson) {
      if (doneSet[lesson.id]) done += 1;
    });
    return {
      nodeIndex: safe.nodeIndex,
      total: TOTAL_LESSONS,
      unitIndex: unitIndex,
      unitTitle: UNITS[unitIndex].title,
      unitDone: done,
      unitTotal: end - start,
      percent: Math.round((safe.nodeIndex / TOTAL_LESSONS) * 100),
      complete: safe.nodeIndex >= TOTAL_LESSONS,
      xp: safe.xp,
      streak: safe.streak,
      restDays: safe.restDays,
      nextLesson: safe.nodeIndex < TOTAL_LESSONS ? LESSONS[safe.nodeIndex].lesson : null
    };
  }

  function migrateLegacyPath(raw) {
    var next = defaultPath();
    if (!raw || typeof raw !== 'object') return next;
    var oldNode = clamp(integer(raw.nodeIndex, 0), 0, 15);
    var oldCompleted = Array.isArray(raw.completed) ? raw.completed : [];
    var cleared = oldNode;
    oldCompleted.forEach(function (id) {
      var at = LEGACY_ORDER.indexOf(id);
      if (at >= 0) cleared = Math.max(cleared, at + 1);
    });
    cleared = clamp(cleared, 0, 15);

    next.xp = clamp(integer(raw.xp, 0), 0, 1000000000);
    next.streak = clamp(integer(raw.streak, 0), 0, 100000);
    next.lastDay = validDayKey(raw.lastDay);
    next.restDays = clamp(integer(raw.restDays, 2), 0, 2);
    next.minutes = clamp(integer(raw.minutes, 0), 0, 1440);
    next.minutesDay = validDayKey(raw.minutesDay);

    var mapped = [];
    for (var i = 0; i < cleared; i++) {
      var newId = LEGACY_15_TO_19_MAP[LEGACY_ORDER[i]];
      var newIndex = lessonIndexById(newId);
      if (newIndex >= 0 && mapped.indexOf(newIndex) === -1) mapped.push(newIndex);
      if (newIndex >= 0) next.completed.push(newId);
    }
    next.completed = next.completed.filter(function (id, index, list) {
      return list.indexOf(id) === index;
    });
    next.nodeIndex = cleared >= 15 ? TOTAL_LESSONS : (mapped.length ? Math.max.apply(null, mapped) + 1 : 0);
    return next;
  }

  function sanitizePath(raw) {
    var path = defaultPath();
    if (!raw || typeof raw !== 'object') return path;
    if (raw.schema !== SCHEMA) return sanitizePath(migrateLegacyPath(raw));

    path.nodeIndex = clamp(integer(raw.nodeIndex, 0), 0, TOTAL_LESSONS);
    path.xp = clamp(integer(raw.xp, 0), 0, 1000000000);
    path.streak = clamp(integer(raw.streak, 0), 0, 100000);
    path.lastDay = validDayKey(raw.lastDay);
    path.restDays = clamp(integer(raw.restDays, 2), 0, 2);
    path.minutes = clamp(integer(raw.minutes, 0), 0, 1440);
    path.minutesDay = validDayKey(raw.minutesDay);

    if (Array.isArray(raw.completed)) {
      var seen = {};
      raw.completed.forEach(function (id) {
        if (typeof id !== 'string') return;
        if (seen[id]) return;
        if (lessonIndexById(id) < 0) return;
        seen[id] = true;
        path.completed.push(id);
      });
      path.completed = path.completed.slice(-TOTAL_LESSONS);
    }
    return path;
  }

  function recordPractice(path, options) {
    var next = sanitizePath(path);
    var opts = options || {};
    var now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now();
    var today = dayKey(now);
    var minutes = clamp(Number(opts.minutes) || 0, 0, 120);
    var requestedXp = clamp(integer(opts.xp, 10), 1, 200);
    var lessonId = typeof opts.lessonId === 'string' ? opts.lessonId : '';
    var index = lessonId ? lessonIndexById(lessonId) : -1;

    var previousDay = next.lastDay;
    var gap = previousDay ? daysBetween(previousDay, today) : null;
    var streakChanged = false;
    var restUsed = false;
    var streakReset = false;
    var firstToday = previousDay !== today;

    if (!previousDay) {
      next.streak = 1;
      streakChanged = true;
    } else if (today === previousDay) {
      next.streak = Math.max(1, next.streak);
    } else if (gap === 1) {
      next.streak = Math.max(1, next.streak) + 1;
      streakChanged = true;
    } else if (gap === 2 && next.restDays > 0) {
      next.restDays -= 1;
      next.streak = Math.max(1, next.streak);
      restUsed = true;
    } else {
      next.streak = 1;
      streakReset = true;
      streakChanged = true;
    }
    next.lastDay = today;

    var minutesToday = next.minutesDay === today ? next.minutes : 0;
    minutesToday = clamp(minutesToday + minutes, 0, 1440);
    next.minutesDay = today;
    next.minutes = minutesToday;

    var completed = false;
    var review = false;
    var xpGained = requestedXp;
    if (index >= 0 && index === next.nodeIndex) {
      completed = true;
      next.nodeIndex = Math.min(TOTAL_LESSONS, next.nodeIndex + 1);
      if (next.completed.indexOf(lessonId) === -1) next.completed.push(lessonId);
      next.completed = next.completed.slice(-TOTAL_LESSONS);
      if (next.completed.length > 0 && next.completed.length % 5 === 0 && next.restDays < 2) {
        next.restDays += 1;
      }
    } else if (index >= 0) {
      review = true;
      xpGained = Math.max(2, Math.round(requestedXp * 0.2));
    }
    next.xp = clamp(next.xp + xpGained, 0, 1000000000);

    return {
      path: next,
      event: {
        day: today,
        minutes: Math.round(minutesToday * 10) / 10,
        dailySoftCap: DAILY_SOFT_CAP_MIN,
        overSoftCap: minutesToday >= DAILY_SOFT_CAP_MIN,
        xp: xpGained,
        totalXp: next.xp,
        completed: completed,
        review: review,
        lessonId: lessonId,
        streak: next.streak,
        streakChanged: streakChanged,
        firstToday: firstToday,
        restUsed: restUsed,
        streakReset: streakReset,
        nodeIndex: next.nodeIndex,
        nextIndex: next.nodeIndex < TOTAL_LESSONS ? next.nodeIndex : null
      }
    };
  }

  function isUnlocked(path, index) {
    var safe = sanitizePath(path);
    var target = integer(index, -1);
    return target <= safe.nodeIndex && target >= 0 && target < TOTAL_LESSONS;
  }

  function deckFor(trackId, slot) {
    var deck = DECKS[trackId];
    if (!deck) return null;
    var safe = clamp(integer(slot, 0), 0, deck.length - 1);
    return deck[safe];
  }

  function deckText(trackId, slot) {
    var line = deckFor(trackId, slot);
    return line ? line.text : '';
  }

  function midiToHz(midi) {
    return 440 * Math.pow(2, (Number(midi) - 69) / 12);
  }

  function noteName(midi) {
    var names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    var value = Math.round(Number(midi));
    if (!Number.isFinite(value)) return '';
    return names[((value % 12) + 12) % 12] + (Math.floor(value / 12) - 1);
  }

  function noteForInterval(rootMidi, interval) {
    return noteName(Number(rootMidi) + Number(interval || 0));
  }

  return {
    SCHEMA: SCHEMA,
    DAILY_SOFT_CAP_MIN: DAILY_SOFT_CAP_MIN,
    UNITS: UNITS,
    LESSONS: LESSONS,
    TOTAL_LESSONS: TOTAL_LESSONS,
    DECKS: DECKS,
    VOCAL_VOWEL_CLASSES: VOCAL_VOWEL_CLASSES,
    F2_CLASS_TARGETS: F2_CLASS_TARGETS,
    LEGACY_15_TO_19_MAP: LEGACY_15_TO_19_MAP,
    LEGACY_NODE_INDEX_MAP: LEGACY_NODE_INDEX_MAP,
    SING_ROOT_DEFAULT: SING_ROOT_DEFAULT,
    defaultPath: defaultPath,
    sanitizePath: sanitizePath,
    migrateLegacyPath: migrateLegacyPath,
    recordPractice: recordPractice,
    progress: progress,
    unitStates: unitStates,
    allStates: allStates,
    unitStartIndex: unitStartIndex,
    unitIndexForLesson: unitIndexForLesson,
    unitForLesson: unitForLesson,
    lessonAt: lessonAt,
    lessonEntryAt: lessonEntryAt,
    lessonIndexById: lessonIndexById,
    goalFor: goalFor,
    cueFor: cueFor,
    whyFor: whyFor,
    isUnlocked: isUnlocked,
    dayKey: dayKey,
    daysBetween: daysBetween,
    vowelClassFor: vowelClassFor,
    f2TargetFor: f2TargetFor,
    deckFor: deckFor,
    deckText: deckText,
    midiToHz: midiToHz,
    noteName: noteName,
    noteForInterval: noteForInterval
  };
});
