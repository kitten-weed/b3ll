/* Bell's expression firmware.
 *
 * The expression sheets are reference drawings, not runtime sprites. The face
 * is rebuilt from the same visual grammar at the CRT's true 64 x 56 grid:
 * a heavy lash bar, dotted lower lid, one big flat iris, brow ticks and cheek
 * hatches. Every mood is a small parameter preset for one eye renderer, so a
 * new expression is a few numbers instead of another traced bitmap.
 */
(function () {
  'use strict';

  const W = 64;
  const H = 56;

  const PALETTE = {
    ink: '#ff58bb',
    inkSoft: '#cf4595',
    inkDim: '#8a2d64',
    iris: '#bd76b0',
    irisLight: '#d394c6',
    irisShade: '#8f4f86',
    pupil: '#1b0a1f',
    blush: '#df6aa6',
    tear: '#79d8d2',
    star: '#ffd98f',
    heart: '#ff5d8f',
    violet: '#a070d2',
    mouthBottom: 48
  };

  const EYE = {
    centers: [16, 48],
    top: 14,
    bottom: 31,
    halfW: 10.5
  };

  /* --------------------------------------------------------------------- */
  /* pixel helpers                                                          */
  /* --------------------------------------------------------------------- */

  function px(ctx, x, y, color) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }

  function line(ctx, x0, y0, x1, y1, color) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0);
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      px(ctx, x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // Plot a sampled curve as a dashed/dotted stroke. Duplicate cells from
  // dense sampling are skipped so the dot rhythm stays even.
  function dotted(ctx, points, color, every) {
    const step = every || 2;
    const seen = new Set();
    let n = 0;
    for (const [x, y] of points) {
      const cx = Math.round(x);
      const cy = Math.round(y);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue;
      const key = cx + ',' + cy;
      if (seen.has(key)) continue;
      seen.add(key);
      if (n % step === 0) px(ctx, cx, cy, color);
      n += 1;
    }
  }

  function ellipse(ctx, cx, cy, rx, ry, color, filled) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x - cx) / rx;
        const v = (y - cy) / ry;
        const d = u * u + v * v;
        if (d > 1) continue;
        if (!filled && d < 0.55) continue;
        px(ctx, x, y, color);
      }
    }
  }

  /* --------------------------------------------------------------------- */
  /* eyes                                                                   */
  /* --------------------------------------------------------------------- */

  function eyeOpen(dx, dy, eye) {
    if (dy < 1) return false;
    if (Math.abs(dx) > eye.halfW) return false;
    const flat = eye.sideEnd;
    if (dy <= flat) return true;
    const u = (dy - flat) / (eye.bottom - eye.top - flat);
    if (u > 1) return false;
    return Math.abs(dx) <= eye.halfW * Math.sqrt(1 - u * u);
  }

  function eyeOutline(ctx, cx, eye) {
    const pts = [];
    for (let dy = 1; dy <= eye.sideEnd; dy += 0.4) {
      pts.push([cx - eye.halfW, eye.top + dy]);
      pts.push([cx + eye.halfW, eye.top + dy]);
    }
    for (let a = Math.PI; a >= 0; a -= 0.07) {
      pts.push([
        cx + eye.halfW * Math.cos(a),
        eye.top + eye.sideEnd + (eye.bottom - eye.top - eye.sideEnd) * Math.sin(a)
      ]);
    }
    dotted(ctx, pts, PALETTE.ink, 2);
    // Lower-lid catch: the solid little bar at the bottom of the still.
    const barY = eye.bottom - 1;
    for (let x = cx - 3; x <= cx + 3; x++) px(ctx, x, barY, PALETTE.ink);
  }

  function drawIris(ctx, cx, eye, preset) {
    if (preset.blank) {
      for (let dy = 1; dy <= eye.bottom - eye.top; dy++) {
        for (let dx = -eye.halfW; dx <= eye.halfW; dx++) {
          if (!eyeOpen(dx, dy, eye)) continue;
          ctx.fillStyle = 'rgba(224, 165, 214, 0.13)';
          ctx.fillRect(Math.round(cx + dx), Math.round(eye.top + dy), 1, 1);
        }
      }
      return;
    }

    const irisTop = eye.top + 1;
    const irisW = preset.irisW || 6.6;
    const irisH = preset.irisH || 10;
    const dull = preset.dull;

    for (let dy = 0; dy <= irisH; dy++) {
      const u = dy / irisH;
      const half = irisW * (1 - 0.62 * u * u);
      for (let dx = -Math.ceil(half); dx <= Math.ceil(half); dx++) {
        if (Math.abs(dx) > half) continue;
        const y = eye.top + 1 + dy;
        if (!eyeOpen(dx + (cx - Math.round(cx)), y - eye.top, eye)) continue;
        let color = PALETTE.iris;
        if (u > 0.55) color = PALETTE.irisShade;
        if (dy === 0) color = PALETTE.irisLight;
        if (dull) color = u > 0.55 ? '#7c5177' : '#9b6d94';
        px(ctx, cx + dx, y, color);
      }
    }

    // The still's cat-pupil notch: a soft dark wedge opening at the bottom
    // of the iris, never a full black circle.
    if (preset.notch) {
      const baseY = irisTop + irisH - 1;
      for (let row = 0; row < 3; row++) {
        const half = 0.4 + row * 0.6;
        for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
          px(ctx, cx + dx, baseY - 2 + row, PALETTE.pupil);
        }
      }
    }

    if (preset.star) {
      const sx = cx;
      const sy = irisTop + 3;
      px(ctx, sx, sy - 3, PALETTE.star);
      px(ctx, sx, sy - 2, PALETTE.star);
      for (let dx = -1; dx <= 1; dx++) {
        px(ctx, sx + dx, sy - 1, PALETTE.star);
        px(ctx, sx + dx, sy, PALETTE.star);
      }
      for (let dx = -2; dx <= 2; dx++) px(ctx, sx + dx, sy + 1, PALETTE.star);
      px(ctx, sx - 2, sy, PALETTE.irisLight);
      px(ctx, sx + 2, sy, PALETTE.irisLight);
    }

    if (preset.heart) {
      const hx = cx;
      const hy = irisTop + 3;
      const rows = [
        '.XX.XX.',
        'XXXXXXX',
        'XXXXXXX',
        '.XXXXX.',
        '..XXX..',
        '...X...'
      ];
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === 'X') px(ctx, hx - 3 + rx, hy + ry, PALETTE.heart);
        }
      });
      px(ctx, hx - 2, hy + 1, PALETTE.irisLight);
    }

    if (preset.spiral) {
      const sx = cx;
      const sy = irisTop + 3;
      line(ctx, sx - 1, sy - 2, sx + 2, sy - 2, PALETTE.inkSoft);
      line(ctx, sx + 2, sy - 2, sx + 2, sy + 2, PALETTE.inkSoft);
      line(ctx, sx + 2, sy + 2, sx - 2, sy + 2, PALETTE.inkSoft);
      line(ctx, sx - 2, sy + 2, sx - 2, sy - 1, PALETTE.inkSoft);
      line(ctx, sx - 2, sy - 1, sx + 1, sy - 1, PALETTE.inkSoft);
    }
  }

  function drawLash(ctx, cx, s, eye, preset) {
    const top = eye.top;
    const tilt = preset.tilt || 0;
    const yAt = (x) => top + tilt * ((x - cx) / eye.halfW) * 0.5;

    // Main lash bar, one cell thick, spanning just past the eye.
    for (let x = -11; x <= 11; x++) {
      px(ctx, cx + x, yAt(cx + x), PALETTE.ink);
    }
    // Extra weight on the outer half.
    for (let x = s * 3; s < 0 ? x >= -11 : x <= 11; x += s) {
      px(ctx, cx + x, yAt(cx + x) + 1, PALETTE.ink);
    }
    // Outer flick, joined to the end of the lash.
    px(ctx, cx + s * 12, yAt(cx + s * 12) - 1, PALETTE.ink);
    px(ctx, cx + s * 13, yAt(cx + s * 13) - 2, PALETTE.ink);
  }

  function drawBrow(ctx, cx, s, eye, style) {
    const y = eye.top;
    if (!style || style === 'none') return;
    if (style === 'soft') {
      line(ctx, cx + s * 10, y - 5, cx - s * 1, y - 5, PALETTE.ink);
      line(ctx, cx - s * 2, y - 8, cx - s * 8, y - 8, PALETTE.ink);
    } else if (style === 'raised') {
      line(ctx, cx + s * 10, y - 9, cx - s * 1, y - 9, PALETTE.inkSoft);
      line(ctx, cx - s * 2, y - 11, cx - s * 8, y - 11, PALETTE.inkSoft);
    } else if (style === 'angry' || style === 'angryHard') {
      const drop = style === 'angryHard' ? 6 : 5;
      line(ctx, cx + s * 10, y - 9, cx - s * 8, y - 9 + drop, PALETTE.ink);
      if (style === 'angryHard') {
        line(ctx, cx + s * 10, y - 8, cx - s * 8, y - 8 + drop, PALETTE.ink);
      }
    } else if (style === 'worried') {
      line(ctx, cx + s * 10, y - 4, cx - s * 8, y - 9, PALETTE.inkSoft);
    } else if (style === 'shock') {
      line(ctx, cx - 6, y - 12, cx - 6, y - 9, PALETTE.ink);
      line(ctx, cx + 6, y - 12, cx + 6, y - 9, PALETTE.ink);
    } else if (style === 'flat') {
      line(ctx, cx - 5, y - 7, cx + 5, y - 7, PALETTE.inkSoft);
    } else if (style === 'raisedOne') {
      if (s < 0) line(ctx, cx - 10, y - 9, cx + 1, y - 8, PALETTE.inkSoft);
      else line(ctx, cx - 5, y - 7, cx + 5, y - 7, PALETTE.inkSoft);
    }
  }

  function drawClosedEye(ctx, cx, s, eye, preset) {
    const squeeze = preset.closed === 'squeeze';
    const wave = (x) => {
      const u = x / 9;
      return eye.top + 5 + (squeeze ? -3.2 : 2.6) * (1 - u * u);
    };
    for (let x = -9; x <= 9; x++) {
      const y = wave(x);
      px(ctx, cx + x, y, PALETTE.ink);
      px(ctx, cx + x, y + 1, PALETTE.ink);
    }
    // Outer lash flick.
    px(ctx, cx + s * 10, wave(s * 10) - 1, PALETTE.ink);
    px(ctx, cx + s * 10, wave(s * 10) - 2, PALETTE.inkSoft);
    px(ctx, cx + s * 11, wave(s * 11) - 2, PALETTE.inkSoft);
    // Sparse lashes under the lid.
    px(ctx, cx - 5, wave(-5) + 2, PALETTE.inkSoft);
    px(ctx, cx, wave(0) + 2, PALETTE.inkSoft);
    px(ctx, cx + 5, wave(5) + 2, PALETTE.inkSoft);
  }

  function drawTears(ctx, cx, s, eye, preset) {
    if (!preset.tears) return;
    const x = cx + s * 8;
    for (let y = eye.top + 14; y < 33; y += 2) px(ctx, x, y, PALETTE.tear);
    px(ctx, x, 33, PALETTE.tear);
    px(ctx, x - 1, 34, PALETTE.tear);
    px(ctx, x + 1, 34, PALETTE.tear);
    px(ctx, x, 35, PALETTE.tear);
  }

  function drawEye(ctx, cx, s, preset) {
    const eye = {
      top: preset.top || EYE.top,
      bottom: preset.bottom || EYE.bottom,
      halfW: EYE.halfW,
      sideEnd: preset.sideEnd || 8
    };
    drawBrow(ctx, cx, s, eye, preset.brow);
    if (preset.closed) {
      drawClosedEye(ctx, cx, s, eye, preset);
    } else {
      drawIris(ctx, cx, eye, preset);
      eyeOutline(ctx, cx, eye);
      drawLash(ctx, cx, s, eye, preset);
    }
    drawTears(ctx, cx, s, eye, preset);
  }

  function drawCheek(ctx, s) {
    for (let i = 0; i < 3; i++) {
      const x = 32 + s * (24 + i * 3);
      line(ctx, x, 41, x - s * 4, 37, PALETTE.inkSoft);
    }
  }

  /* --------------------------------------------------------------------- */
  /* mouths                                                                 */
  /* --------------------------------------------------------------------- */

  function drawMouth(ctx, name) {
    const cx = 32;
    const ink = PALETTE.ink;

    if (name === 'omega') {
      // Two shallow bowls sharing a peak, ends curled up. Thick on purpose:
      // a hairline omega reads as a moustache at this resolution.
      for (const side of [-1, 1]) {
        const bx = cx + side * 4;
        for (let a = 0; a <= Math.PI + 0.01; a += 0.08) {
          const x = bx + 4 * Math.cos(a);
          const y = 42 + 4 * Math.sin(a);
          px(ctx, x, y, ink);
          px(ctx, x, y + 1, ink);
        }
      }
      // Centre hump and the little upturned corners.
      for (let dx = -1; dx <= 1; dx++) px(ctx, cx + dx, 41, ink);
      for (const side of [-1, 1]) {
        px(ctx, cx + side * 8, 41, ink);
        px(ctx, cx + side * 8, 40, ink);
      }
      return;
    }

    if (name === 'smile') {
      for (let a = 0.15; a <= Math.PI - 0.15; a += 0.06) {
        px(ctx, cx + 7.5 * Math.cos(a), 39 + 6 * Math.sin(a), ink);
      }
      px(ctx, cx - 8, 38, ink);
      px(ctx, cx + 8, 38, ink);
      return;
    }

    if (name === 'flat') {
      for (let x = -5; x <= 5; x++) px(ctx, cx + x, 43, PALETTE.inkSoft);
      return;
    }

    if (name === 'lip') {
      line(ctx, cx - 4, 42, cx, 44, ink);
      line(ctx, cx, 44, cx + 4, 42, ink);
      px(ctx, cx, 45, PALETTE.inkSoft);
      return;
    }

    if (name === 'i') {
      for (let a = 0.2; a <= Math.PI - 0.2; a += 0.08) {
        px(ctx, cx + 4.5 * Math.cos(a), 41 + 3 * Math.sin(a), ink);
      }
      return;
    }

    if (name === 'e') {
      ellipse(ctx, cx, 43, 5.5, 3, ink, false);
      px(ctx, cx - 5, 41, PALETTE.inkSoft);
      px(ctx, cx + 5, 41, PALETTE.inkSoft);
      return;
    }

    if (name === 'o') {
      ellipse(ctx, cx, 43, 3.2, 3.6, PALETTE.pupil, true);
      ellipse(ctx, cx, 43, 3.2, 3.6, ink, false);
      return;
    }

    // 'open' and 'a' — a tall dark vowel with a bright rim.
    const rx = name === 'a' ? 4.6 : 3.8;
    const ry = name === 'a' ? 5.4 : 4.6;
    ellipse(ctx, cx, 43, rx, ry, PALETTE.pupil, true);
    ellipse(ctx, cx, 43, rx, ry, ink, false);
    px(ctx, cx - 1, 46, PALETTE.inkSoft);
  }

  /* --------------------------------------------------------------------- */
  /* expression presets                                                     */
  /* --------------------------------------------------------------------- */

  const EXPRESSIONS = {
    normal: { brow: 'soft', notch: true },
    blink: { closed: 'flat' },
    surprised: { top: 10, bottom: 30, irisW: 4.6, irisH: 6, brow: 'raised', notch: false },
    crying: { closed: 'squeeze', tears: true, brow: 'worried' },
    angry: { tilt: 3, irisW: 5.6, brow: 'angry', notch: true },
    shocked: { top: 9, bottom: 31, irisW: 3.8, irisH: 5, brow: 'shock', notch: false },
    angry2: { tilt: 4, top: 13, irisW: 4.8, irisH: 6, brow: 'angryHard', notch: true },
    what: { blank: true, brow: 'raisedOne' },
    confused: { spiral: true, brow: 'raisedOne' },
    wow: { irisW: 7, irisH: 8, star: true, brow: 'soft', notch: false },
    babycry: { closed: 'squeeze', tears: true, brow: 'worried' },
    lifeless: { top: 16, bottom: 29, sideEnd: 4, irisW: 5.4, irisH: 5, dull: true, brow: 'flat', notch: false },
    love: { heart: true, brow: 'soft', notch: false }
  };

  const MOUTHS = ['omega', 'open', 'o', 'e', 'i', 'smile', 'flat', 'lip'];

  const VOWELS = ['open', 'o', 'e', 'i'];

  /* --------------------------------------------------------------------- */
  /* recording-only traces                                                  */
  /* --------------------------------------------------------------------- */

  const TRACE_MODES = [
    'flat', 'floor', 'weight', 'arc', 'lift',
    'interval_steps', 'messa_diamond', 'vibrato_wave'
  ];
  const TRACE_INK = '#f4cfe2';
  const TRACE_DIM = 'rgba(244, 207, 226, 0.44)';
  const TRACE_FAINT = 'rgba(244, 207, 226, 0.20)';

  function dashedH(ctx, y, x0, x1) {
    for (let x = x0; x <= x1; x += 3) px(ctx, x, y, TRACE_FAINT);
  }

  function traceFlat(ctx, progress) {
    dashedH(ctx, 28, 3, 60);
    for (let x = 4; x <= 59; x++) {
      const wobble = Math.sin(x * 0.52) * (x < 4 + progress * 55 ? 1.4 : 0.25);
      px(ctx, x, 28 + wobble, TRACE_INK);
    }
    dashedH(ctx, 15, 4, 58);
    for (let x = 4; x <= 12; x++) px(ctx, x, 15, TRACE_INK);
  }

  function traceFloor(ctx, progress) {
    dashedH(ctx, 40, 3, 60);
    line(ctx, 4, 22, 25, 22, TRACE_DIM);
    line(ctx, 25, 22, 34, 37, TRACE_INK);
    line(ctx, 34, 37, 47, 36, TRACE_INK);
    line(ctx, 47, 36, 60, 38, TRACE_DIM);
    const tip = 4 + Math.round(progress * 54);
    px(ctx, tip, 22 + Math.round(progress * 15), PALETTE.star);
    px(ctx, tip, 23 + Math.round(progress * 15), PALETTE.star);
  }

  function traceWeight(ctx, progress) {
    dashedH(ctx, 29, 3, 60);
    for (let x = 4; x <= 59; x++) {
      const u = (x - 4) / 55;
      const swell = 0.4 + 0.6 * Math.sin(Math.min(1, u) * Math.PI);
      const thick = 1 + Math.round(swell * 5);
      for (let dy = -thick; dy <= thick; dy++) {
        const edge = Math.abs(dy) === thick ? TRACE_DIM : TRACE_INK;
        if (x <= 4 + progress * 55) px(ctx, x, 29 + dy, edge);
      }
    }
    for (let y = 12; y <= 45; y += 4) px(ctx, 61, y, TRACE_FAINT);
  }

  function traceArc(ctx, progress) {
    dashedH(ctx, 43, 3, 60);
    for (let x = 4; x <= 59; x++) {
      const u = (x - 4) / 55;
      const y = 42 - 22 * Math.sin(u * Math.PI);
      px(ctx, x, y, x <= 4 + progress * 55 ? TRACE_INK : TRACE_FAINT);
      if (x <= 4 + progress * 55) px(ctx, x, y + 1, TRACE_DIM);
    }
    dotted(ctx, [[4, 43], [10, 43], [16, 42]], TRACE_DIM, 1);
  }

  function traceLift(ctx, progress) {
    dashedH(ctx, 34, 3, 60);
    for (let x = 4; x <= 59; x++) {
      const u = (x - 4) / 55;
      const y = 36 - Math.pow(Math.max(0, u - 0.55) / 0.45, 1.7) * 22;
      px(ctx, x, y, x <= 4 + progress * 55 ? TRACE_INK : TRACE_FAINT);
    }
    px(ctx, 58, 14, PALETTE.star);
    px(ctx, 57, 13, TRACE_DIM);
    px(ctx, 59, 13, TRACE_DIM);
  }

  function traceIntervalSteps(ctx, progress) {
    dashedH(ctx, 46, 3, 60);
    const steps = [[4, 38], [14, 32], [24, 26], [34, 20], [44, 25], [54, 33]];
    for (let i = 0; i < steps.length; i++) {
      const [x, y] = steps[i];
      const nx = steps[i + 1] ? steps[i + 1][0] : 60;
      const nextY = steps[i + 1] ? steps[i + 1][1] : y;
      line(ctx, x, y, nx, y, i / steps.length < progress ? TRACE_INK : TRACE_DIM);
      if (steps[i + 1]) line(ctx, nx, y, nx, nextY, TRACE_DIM);
      px(ctx, x, y, TRACE_INK);
    }
  }

  function traceMessa(ctx, progress) {
    dashedH(ctx, 28, 3, 60);
    const cx = 32;
    const peak = 8;
    for (let x = 4; x <= 59; x++) {
      const u = (x - 4) / 55;
      const distance = Math.abs(x - cx) / 27;
      const y = 28 - peak * (1 - distance);
      px(ctx, x, y, x <= 4 + progress * 55 ? TRACE_INK : TRACE_FAINT);
      px(ctx, x, 56 - y, TRACE_DIM);
    }
    line(ctx, cx, 20, cx, 36, PALETTE.star);
    for (let dy = -2; dy <= 2; dy++) px(ctx, cx + 4, 28 + dy, TRACE_DIM);
    for (let dy = -2; dy <= 2; dy++) px(ctx, cx - 4, 28 + dy, TRACE_DIM);
  }

  function traceVibrato(ctx, progress) {
    dashedH(ctx, 28, 3, 60);
    for (let x = 4; x <= 59; x++) {
      const u = (x - 4) / 55;
      const bloom = u < 0.42 ? 0.3 : Math.min(1, (u - 0.42) / 0.28);
      const y = 28 + Math.sin(x * 0.9) * 6.5 * bloom;
      px(ctx, x, y, x <= 4 + progress * 55 ? TRACE_INK : TRACE_FAINT);
    }
    line(ctx, 4, 28, 26, 28, TRACE_DIM);
    for (let x = 35; x <= 53; x += 4) {
      px(ctx, x, 14 + (x % 8 === 3 ? 1 : 0), TRACE_FAINT);
    }
  }

  function drawTrace(ctx, mode, options) {
    const opts = options || {};
    const known = TRACE_MODES.indexOf(mode) >= 0;
    if (!known) return false;
    const progress = Math.max(0, Math.min(1, Number(opts.progress) || 0));
    dashedH(ctx, 3, 3, 60);
    dashedH(ctx, 53, 3, 60);
    if (mode === 'flat') traceFlat(ctx, progress);
    else if (mode === 'floor') traceFloor(ctx, progress);
    else if (mode === 'weight') traceWeight(ctx, progress);
    else if (mode === 'arc') traceArc(ctx, progress);
    else if (mode === 'lift') traceLift(ctx, progress);
    else if (mode === 'interval_steps') traceIntervalSteps(ctx, progress);
    else if (mode === 'messa_diamond') traceMessa(ctx, progress);
    else if (mode === 'vibrato_wave') traceVibrato(ctx, progress);
    return true;
  }

  function vowelFor(t, energy) {
    const speed = 5.5 + Math.max(0, Math.min(1, energy || 0)) * 9;
    return VOWELS[Math.floor(t * speed) % VOWELS.length];
  }

  function drawFace(ctx, options) {
    const opts = options || {};
    if (opts.trace && drawTrace(ctx, opts.trace, opts)) return;
    const name = EXPRESSIONS[opts.expression] ? opts.expression : 'normal';
    const preset = EXPRESSIONS[name];

    EYE.centers.forEach((cx, i) => {
      const side = i === 0 ? -1 : 1;
      const eyePreset = preset.spiral && i === 0
        ? Object.assign({}, preset, { spiral: false, notch: true })
        : preset;
      drawEye(ctx, cx, side, eyePreset);
    });
    drawCheek(ctx, -1);
    drawCheek(ctx, 1);

    const mouth = MOUTHS.indexOf(opts.mouth) >= 0 ? opts.mouth : 'omega';
    drawMouth(ctx, mouth);
  }

  window.BellFace = {
    drawFace,
    drawTrace,
    vowelFor,
    expressions: Object.keys(EXPRESSIONS),
    traceModes: TRACE_MODES,
    mouths: MOUTHS,
    palette: PALETTE
  };
})();
