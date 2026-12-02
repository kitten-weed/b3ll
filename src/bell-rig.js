/*
 * Bell / bell-rig.js
 *
 * The rigged PSX shortstack from the supplied concept, rebuilt as a plain
 * Three.js module so it can live inside the parlor without a bundler. The
 * silhouette, fabric seams, machined joints, wireframe tail, chest plate and
 * ASCII face are the concept's, drawn 1:1 from the supplied model.
 *
 * Exposes window.BellRig.
 */
(function () {
  'use strict';

  const PALETTE = {
    casing: 0x5a4b6d,
    casingEdge: 0x5e5072,
    bezel: 0x0d0814,
    armor: 0x1e1728,
    armorEdge: 0x32283f,
    trim: 0xff5fae,
    trimDeep: 0xa8276c,
    metal: 0x5a5364,
    bowLeft: 0xff66b8,
    bowRight: 0x5e3c8f,
    screen: 0x08050f,
    neon: 0xff58bb,
    cyan: 0x7bdede
  };

  const POSES = {
    idle: {
      hipsY: 0.80,
      hipsRot: [0.04, 0.12, -0.06],
      waistRot: [-0.02, -0.06, 0.04],
      chestRot: [0.02, -0.04, 0.03],
      headRot: [0.04, -0.08, -0.07],
      shL: [0.30, 0.10, 0.84],
      elL: [-0.46, 0.08, 0.20],
      shR: [-0.82, -0.22, -0.70],
      elR: [-1.04, 0.12, -0.18],
      hipL: [-0.06, 0.13, 0.06],
      kneeL: [0.10, 0, 0],
      hipR: [0.07, -0.11, -0.06],
      kneeR: [0.07, 0, 0]
    },
    record: {
      hipsY: 0.805,
      hipsRot: [-0.03, 0.16, -0.07],
      waistRot: [-0.04, -0.10, 0.07],
      chestRot: [-0.04, -0.08, 0.05],
      headRot: [-0.02, -0.12, 0.05],
      shL: [0.20, -0.10, 0.46],
      elL: [-0.32, 0.02, 0.16],
      shR: [-1.12, -0.36, -0.48],
      elR: [-1.28, 0.26, 0.08],
      hipL: [0.08, 0.15, 0.08],
      kneeL: [0.06, 0, 0],
      hipR: [-0.14, -0.09, -0.08],
      kneeR: [0.10, 0, 0]
    },
    reach: {
      hipsY: 0.795,
      hipsRot: [0.05, -0.12, 0.07],
      waistRot: [-0.03, 0.10, -0.06],
      chestRot: [0.02, 0.08, -0.03],
      headRot: [0.06, 0.12, 0.10],
      shL: [-0.52, 0.16, 0.92],
      elL: [-1.06, -0.20, 0.34],
      shR: [0.22, -0.14, -0.90],
      elR: [-0.52, 0.12, -0.16],
      hipL: [-0.12, 0.16, 0.08],
      kneeL: [0.20, 0, 0],
      hipR: [0.06, -0.14, -0.07],
      kneeR: [0.12, 0, 0]
    },
    shy: {
      hipsY: 0.785,
      hipsRot: [0.08, 0.06, 0.03],
      waistRot: [0.03, -0.05, -0.03],
      chestRot: [0.05, 0, 0],
      headRot: [0.10, 0.05, -0.13],
      shL: [-0.30, 0.30, 1.02],
      elL: [-0.88, 0.20, 0.40],
      shR: [-0.30, -0.30, -1.02],
      elR: [-0.88, -0.20, -0.40],
      hipL: [-0.10, -0.20, 0.07],
      kneeL: [0.22, 0, 0],
      hipR: [-0.10, 0.20, -0.07],
      kneeR: [0.22, 0, 0]
    }
  };

  /*
   * The idle pool. Each clip is a small additive performance layer on top of
   * the base pose, with its own duration and weight. The scheduler never
   * repeats the same clip twice in a row and always keeps at least one idle
   * beat available, so a rigged Bell is never a statue between takes.
   */
  const IDLE_CLIPS = [
    { name: 'idle_breathe', duration: 8.2, weight: 0.55 },
    { name: 'idle_sway', duration: 6.8, weight: 0.62 },
    { name: 'idle_tail_flick', duration: 5.4, weight: 0.72 },
    { name: 'idle_ear_perk', duration: 6.0, weight: 0.5 },
    { name: 'idle_hum', duration: 5.8, weight: 0.48 },
    { name: 'idle_glance', duration: 7.2, weight: 0.58 }
  ];

  function canvasTexture(size, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = false;
    return tex;
  }

  function makeTextures() {
    // CRT shell: smoked plum plastic grain with panel seams and a small vent.
    const crt = canvasTexture(64, (ctx, s) => {
      ctx.fillStyle = '#7c6c8c';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const v = ((x * 13 + y * 29) & 7);
          if (v === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.fillRect(x, y, 2, 2);
          } else if (v === 1) {
            ctx.fillStyle = 'rgba(8,5,14,0.26)';
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
      ctx.strokeStyle = 'rgba(8, 5, 14, 0.46)';
      ctx.lineWidth = 2;
      ctx.strokeRect(3, 3, s - 6, s - 6);
      ctx.fillStyle = 'rgba(7, 4, 12, 0.5)';
      for (let i = 0; i < 4; i++) ctx.fillRect(9, 15 + i * 7, 14, 3);
    });

    // The concept's B3LL stencil, untouched.
    const chest = canvasTexture(128, (ctx, s) => {
      ctx.fillStyle = '#42325a';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = (y % 4 === 0 ? 0 : 1); x < s; x += 4) {
          ctx.fillStyle = 'rgba(10, 7, 18, 0.12)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(0, 4, s, 3);
      ctx.fillStyle = 'rgba(6, 4, 12, 0.36)';
      ctx.fillRect(0, s - 9, s, 3);
      ctx.fillStyle = '#120b1a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 33px ui-monospace, Menlo, monospace';
      ctx.fillText('B3LL', s * 0.5, s * 0.50);
      ctx.fillStyle = 'rgba(8, 5, 14, 0.62)';
      [[9, 12], [s - 13, 12], [9, s - 18], [s - 13, s - 18]].forEach(([rx, ry]) => {
        ctx.fillRect(rx, ry, 4, 4);
      });
    });

    // Berry stitched plush for the thighs.
    const plushThigh = canvasTexture(64, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0.00, '#4a2c40');
      g.addColorStop(0.35, '#663c56');
      g.addColorStop(0.75, '#4f3043');
      g.addColorStop(1.00, '#2f1b2b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const hash = ((x * 37 + y * 17) ^ (x * y)) & 7;
          if (hash === 0 || hash === 3) {
            ctx.fillStyle = 'rgba(255, 194, 225, 0.20)';
            ctx.fillRect(x, y, 2, 1);
          } else if (hash === 1 || hash === 2) {
            ctx.fillStyle = 'rgba(24, 10, 22, 0.28)';
            ctx.fillRect(x, y, 1, 2);
          }
        }
      }
      [8, 24, 40, 56].forEach((sx) => {
        ctx.fillStyle = 'rgba(18, 8, 20, 0.55)';
        ctx.fillRect(sx, 0, 2, s);
        for (let y = 2; y < s; y += 6) {
          ctx.fillStyle = '#291326';
          ctx.fillRect(sx - 2, y, 6, 2);
          ctx.fillStyle = '#ff8ecb';
          ctx.fillRect(sx - 1, y + 2, 4, 1);
        }
      });
      [[11, 22], [43, 30]].forEach(([px, py]) => {
        ctx.fillStyle = '#5a2f49';
        ctx.fillRect(px, py, 10, 10);
        ctx.fillStyle = '#241020';
        ctx.fillRect(px - 1, py - 1, 3, 2);
        ctx.fillRect(px + 8, py - 1, 3, 2);
        ctx.fillRect(px - 1, py + 9, 3, 2);
        ctx.fillRect(px + 8, py + 9, 3, 2);
        ctx.fillStyle = '#ff6fbb';
        ctx.fillRect(px + 3, py + 3, 2, 2);
        ctx.fillRect(px + 5, py + 3, 2, 2);
        ctx.fillRect(px + 4, py + 5, 2, 2);
      });
    });

    // Dark berry stitched lower leg with a deeper cuff.
    const plushShin = canvasTexture(64, (ctx, s) => {
      ctx.fillStyle = '#422839';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#602b49';
      ctx.fillRect(0, 0, s, 14);
      for (let y = 0; y < s; y += 2) {
        for (let x = (y % 4 === 0 ? 0 : 1); x < s; x += 2) {
          ctx.fillStyle = (y % 4 === 0) ? 'rgba(255, 200, 230, 0.13)' : 'rgba(18, 8, 20, 0.24)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      for (let x = 1; x < s; x += 5) {
        ctx.fillStyle = '#291326';
        ctx.fillRect(x, 12, 3, 3);
        ctx.fillStyle = '#ff9ad3';
        ctx.fillRect(x, 11, 3, 1);
      }
      [8, 24, 40, 56].forEach((sx) => {
        ctx.fillStyle = 'rgba(18, 8, 20, 0.52)';
        ctx.fillRect(sx, 14, 2, s - 14);
        for (let y = 17; y < s; y += 6) {
          ctx.fillStyle = '#291326';
          ctx.fillRect(sx - 2, y, 6, 2);
          ctx.fillStyle = '#ff9ad3';
          ctx.fillRect(sx - 1, y + 2, 4, 1);
        }
      });
    });

    // Machined ribs for the waist, upper arms, knees and neck.
    const metal = canvasTexture(64, (ctx, s) => {
      ctx.fillStyle = '#3a3442';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 8) {
        ctx.fillStyle = '#767080';
        ctx.fillRect(0, y, s, 2);
        ctx.fillStyle = '#5b5564';
        ctx.fillRect(0, y + 2, s, 3);
        ctx.fillStyle = '#282330';
        ctx.fillRect(0, y + 5, s, 3);
      }
      for (let x = 0; x < s; x += 6) {
        ctx.fillStyle = (x % 12 === 0) ? 'rgba(255,255,255,0.14)' : 'rgba(5,4,9,0.20)';
        ctx.fillRect(x, 0, 2, s);
      }
    });

    // Pelvis plate with a V seam.
    const pelvis = canvasTexture(64, (ctx, s) => {
      ctx.fillStyle = '#463a53';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        for (let x = (y % 4 === 0 ? 0 : 1); x < s; x += 4) {
          ctx.fillStyle = 'rgba(8, 5, 14, 0.18)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.strokeStyle = 'rgba(8, 5, 14, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, 8);
      ctx.lineTo(s * 0.5, s - 10);
      ctx.lineTo(s - 6, 8);
      ctx.stroke();
    });

    return { crt, chest, plushThigh, plushShin, metal, pelvis };
  }

  /* -------------------------------------------------------------------------
     THE MODEL'S OWN FACE
     A direct port of the concept's AsciiFaceRenderer: stepped brows, hollow
     ASCII eyelashes, chunky pixel-block irises, diagonal blush slashes and the
     pixel "w" cat mouth, with the ASCII spectrum lip when a take is live.
  ------------------------------------------------------------------------- */
  class ModelFace {
    constructor() {
      this.width = 384;
      this.height = 288;
      this.canvas = document.createElement('canvas');
      this.canvas.width = this.width;
      this.canvas.height = this.height;
      this.ctx = this.canvas.getContext('2d');
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.minFilter = THREE.NearestFilter;
      this.texture.magFilter = THREE.NearestFilter;
      this.texture.generateMipmaps = false;
      this.lookX = 0;
      this.lookY = 0;
      this.blinkTimer = 2.6;
      this.blinkAmount = 0;
      this.accum = 0.05;
      this.glow = 1.2;
    }

    _px(ctx, x, y, w, h) {
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    _mouth(ctx, cx, cy, color) {
      const s = 4.6;
      const art = [
        '..##.......##..',
        '.##.........##.',
        '##....###....##',
        '##...##.##...##',
        '.#####...#####.',
        '..###.....###..'
      ];
      const ox = cx - (art[0].length * s) * 0.5;
      const oy = cy - (art.length * s) * 0.5;
      ctx.fillStyle = color;
      for (let r = 0; r < art.length; r++) {
        for (let c = 0; c < art[r].length; c++) {
          if (art[r][c] === '#') this._px(ctx, ox + c * s, oy + r * s, s, s);
        }
      }
    }

    _eye(ctx, cx, cy, side, expr, time, blink, eyeColor, bgCol) {
      const isRightWink = expr === 'baitey_wink' && side === 1;
      const effBlink = isRightWink ? 1.0 : blink;
      const px = this.lookX * 12;
      const py = this.lookY * 7;

      ctx.fillStyle = eyeColor;
      ctx.font = 'bold 13px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const browY = cy - 64;
      if (expr === 'pout_angy') {
        this._px(ctx, cx - 26, browY + (side < 0 ? 4 : 11), 28, 5);
        this._px(ctx, cx - 2, browY + (side < 0 ? 11 : 4), 28, 5);
      } else if (expr === 'crying_moe' || expr === 'flustered') {
        this._px(ctx, cx - 28, browY + (side < 0 ? 11 : 2), 26, 5);
        this._px(ctx, cx + 2, browY + (side < 0 ? 2 : 11), 26, 5);
      } else {
        this._px(ctx, cx + (side < 0 ? -30 : -14), browY + 6, 44, 5);
        this._px(ctx, cx + (side < 0 ? 4 : -26), browY - 2, 22, 5);
      }

      if (effBlink > 0.82) {
        this._px(ctx, cx - 44, cy - 2, 88, 6);
        this._px(ctx, cx + side * 34, cy - 10, 14, 5);
        this._px(ctx, cx + side * 38, cy + 6, 12, 4);
        this._px(ctx, cx - 18, cy + 28, 36, 4);
        return;
      }

      const isHalfLid = expr === 'pur03_smug' || expr === 'teasing_cat' || expr === 'pout_angy';
      const lidDrop = (isHalfLid ? 0 : -18) + effBlink * 36;
      const topY = cy - 16 + lidDrop;
      const botY = cy + 38;
      const halfW = 46;

      this._px(ctx, cx - halfW, topY, halfW * 2, 6);
      this._px(ctx, cx - halfW + 4, topY - 12, 4, 4);
      this._px(ctx, cx + halfW - 8, topY - 12, 4, 4);
      this._px(ctx, cx + side * (halfW - 2), topY - 18, 5, 5);

      const sideH = Math.max(8, botY - topY - 16);
      this._px(ctx, cx - halfW + 2, topY + 10, 4, sideH);
      this._px(ctx, cx + halfW - 6, topY + 10, 4, sideH);

      ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
      ctx.fillText('\\', cx - halfW + 10, botY - 12);
      ctx.fillText('o', cx - halfW + 19, botY - 4);
      this._px(ctx, cx - 22, botY - 2, 44, 4);
      ctx.fillText('o', cx + halfW - 19, botY - 4);
      ctx.fillText('/', cx + halfW - 10, botY - 12);
      this._px(ctx, cx - 16, botY + 11, 32, 4);

      const irisCx = cx + px;
      const irisCy = Math.max(topY + 16, Math.min(botY - 16, (topY + botY) * 0.44 + py));

      if (expr === 'heart_trance') {
        const s = 5;
        const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
        ctx.fillStyle = '#ff3b8d';
        for (let r = 0; r < heart.length; r++) {
          for (let c = 0; c < heart[r].length; c++) {
            if (heart[r][c] === '#') this._px(ctx, irisCx + (c - 3.5) * s, irisCy + (r - 2.8) * s, s, s);
          }
        }
        ctx.fillStyle = '#ffffff';
        this._px(ctx, irisCx - 8, irisCy - 7, 5, 5);
      } else if (expr === 'star_idol') {
        const s = 5;
        const star = ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.'];
        ctx.fillStyle = '#ffe57f';
        for (let r = 0; r < star.length; r++) {
          for (let c = 0; c < star[r].length; c++) {
            if (star[r][c] === '#') this._px(ctx, irisCx + (c - 3.5) * s, irisCy + (r - 3) * s, s, s);
          }
        }
      } else if (expr === 'hypno_spiral') {
        ctx.font = 'bold 34px ui-monospace, Menlo, monospace';
        ctx.fillText('@', irisCx, irisCy + 2);
      } else if (expr === 'teasing_cat') {
        this._px(ctx, irisCx - 6, topY + 6, 12, Math.max(14, botY - topY - 14));
        this._px(ctx, irisCx - 10, topY + 10, 20, Math.max(8, botY - topY - 24));
      } else {
        const pw = isHalfLid ? 34 : 38;
        const ph = isHalfLid ? 24 : 34;
        const pyTop = isHalfLid ? (topY + 5) : (irisCy - ph * 0.5);
        ctx.fillStyle = eyeColor;
        this._px(ctx, irisCx - pw * 0.5, pyTop, pw, ph - 10);
        this._px(ctx, irisCx - pw * 0.42, pyTop + ph - 10, pw * 0.84, 5);
        this._px(ctx, irisCx - pw * 0.28, pyTop + ph - 5, pw * 0.56, 5);
        if (!isHalfLid) {
          ctx.fillStyle = bgCol;
          this._px(ctx, irisCx - 9, pyTop + 6, 7, 7);
          this._px(ctx, irisCx + 7, pyTop + 17, 4, 4);
        }
      }

      if (expr === 'crying_moe') {
        ctx.fillStyle = '#7dd3fc';
        const drop = Math.sin(time * 6.0 + side) * 4;
        this._px(ctx, cx + side * 20, botY + 8 + drop, 8, 12);
        this._px(ctx, cx + side * 22, botY + 22 + drop, 5, 6);
      }
    }

    update(dt, time, opts) {
      const o = opts || {};
      this.lookX += (Math.max(-1, Math.min(1, o.lookX || 0)) - this.lookX) * Math.min(1, dt * 8);
      this.lookY += (Math.max(-1, Math.min(1, o.lookY || 0)) - this.lookY) * Math.min(1, dt * 8);

      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) this.blinkTimer = 2.4 + Math.random() * 3.2;
      const win = 0.15;
      this.blinkAmount = this.blinkTimer < win ? Math.sin((this.blinkTimer / win) * Math.PI) : 0;
      if (o.forceBlink) this.blinkAmount = 1;

      this.accum += dt;
      if (this.accum < 0.033) return;
      this.accum = 0;

      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const expr = o.expression || 'pur03_smug';
      const bgCol = '#060914';
      const eyeColor = '#ff8ad4';

      ctx.fillStyle = bgCol;
      ctx.fillRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.5, w * 0.65);
      grad.addColorStop(0, 'rgba(255, 110, 199, 0.09)');
      grad.addColorStop(1, 'rgba(2, 4, 10, 0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.shadowColor = '#ff5ec4';
      ctx.shadowBlur = 12 * this.glow;

      const eyeY = h * 0.45;
      this._eye(ctx, w * 0.26, eyeY, -1, expr, time, this.blinkAmount, eyeColor, bgCol);
      this._eye(ctx, w * 0.74, eyeY, 1, expr, time, this.blinkAmount, eyeColor, bgCol);

      ctx.fillStyle = eyeColor;
      ctx.font = 'bold 26px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const blushY = h * 0.77;
      ctx.fillText('/////', w * 0.16, blushY);
      ctx.fillText('/////', w * 0.84, blushY);

      if (o.spectro && o.bands && o.bands.length) {
        const bands = o.bands;
        const totalW = w * 0.54;
        const startX = (w - totalW) * 0.5;
        const step = totalW / bands.length;
        const spectroY = h * 0.79;
        ctx.font = 'bold 12px ui-monospace, Menlo, monospace';
        for (let i = 0; i < bands.length; i++) {
          const v = Math.max(0, Math.min(1, bands[i]));
          const bx = startX + (i + 0.5) * step;
          const levels = Math.max(1, Math.min(4, Math.ceil(v * 4.5)));
          ctx.fillStyle = v > 0.55 ? '#ffffff' : eyeColor;
          for (let lv = 0; lv < levels; lv++) {
            const glyph = lv === levels - 1 ? (v > 0.65 ? '@' : '#') : '=';
            const dy = (lv - (levels - 1) * 0.5) * 9;
            ctx.fillText(glyph, bx, spectroY + dy);
          }
        }
      } else {
        this._mouth(ctx, w * 0.5, h * 0.78, eyeColor);
      }

      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
      this.texture.needsUpdate = true;
    }
  }

  class BellRig {
    constructor(options) {
      this.root = new THREE.Group();
      this.root.name = 'bellRig';
      this.joints = {};
      this.meshRecords = [];
      this.ears = [];
      this.whiskers = [];
      this.tailSegments = [];
      this.hitMeshes = { head: [], body: [] };
      this.poses = POSES;
      this.poseKey = 'idle';
      this.pose = POSES.idle;
      this.targetPose = POSES.idle;
      this.clipPool = IDLE_CLIPS;
      this.idleClip = 'idle_breathe';
      this.clipStarted = -1;
      this.clipEnds = 0;
      this.clipSerial = 0;
      this.clipSwitches = 0;
      this.screenLight = null;
      this.screenMesh = null;
      this.face = new ModelFace();

      this.snap = {
        value: { value: 1.0 },
        res: { value: 148.0 }
      };

      const tex = makeTextures();
      this.mats = this._buildMaterials(tex);
      this._buildHierarchy(tex);
      this._buildScreenGlow();
    }

    _psx(material) {
      const snap = this.snap.value;
      const res = this.snap.res;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uSnap = snap;
        shader.uniforms.uSnapRes = res;
        shader.vertexShader = 'uniform float uSnap;\nuniform float uSnapRes;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          [
            '#include <project_vertex>',
            'if (uSnap > 0.5 && gl_Position.w > 0.0001) {',
            '  vec4 snapped = gl_Position;',
            '  snapped.xyz /= snapped.w;',
            '  snapped.xy = floor(snapped.xy * uSnapRes + 0.5) / uSnapRes;',
            '  snapped.xyz *= snapped.w;',
            '  gl_Position = snapped;',
            '}'
          ].join('\n')
        );
        // Soft PSX plush shader: twilight shadow lift, pastel velvet Fresnel rim,
        // and gentle 4x4 ordered Bayer dithering for authentic cozy PS1 shading.
        if (material.isMeshStandardMaterial) {
          shader.fragmentShader = 'uniform float uSnap;\n' + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace(/\}\s*$/, [
            '  if (uSnap > 0.5) {',
            '    vec3 bellN = normalize(normal);',
            '    vec3 bellV = normalize(vViewPosition);',
            '    float bellEdge = pow(1.0 - clamp(dot(bellN, bellV), 0.0, 1.0), 2.35);',
            '    float bellLum = clamp(dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);',
            '    gl_FragColor.rgb += vec3(0.058, 0.036, 0.082) * (1.0 - bellLum) * 0.85;',
            '    gl_FragColor.rgb += vec3(0.96, 0.68, 0.90) * bellEdge * 0.26;',
            '    vec2 bCell = floor(mod(gl_FragCoord.xy, 4.0));',
            '    float bayer = mod(bCell.x * 8.0 + bCell.y * 2.0 + floor(bCell.x * bCell.y * 0.5), 16.0) / 16.0 - 0.46875;',
            '    gl_FragColor.rgb = clamp(floor(gl_FragColor.rgb * 28.0 + bayer * 0.68 + 0.5) / 28.0, 0.0, 1.0);',
            '  }',
            '}'
          ].join('\n'));
        }
      };
      material.customProgramCacheKey = () => 'bell-psx-soft-v4';
      return material;
    }

    _standard(opts) {
      const mat = new THREE.MeshStandardMaterial(Object.assign({
        flatShading: true,
        roughness: 0.74,
        metalness: 0.06,
        envMapIntensity: 0.34
      }, opts));
      return this._psx(mat);
    }

    _buildMaterials(tex) {
      return {
        casing: this._standard({ map: tex.crt, color: PALETTE.casing, roughness: 0.82, metalness: 0.02 }),
        casingEdge: this._standard({ color: PALETTE.casingEdge, roughness: 0.76 }),
        bezel: this._standard({ color: PALETTE.bezel, roughness: 0.52, metalness: 0.16 }),
        armor: this._standard({ map: tex.pelvis, color: PALETTE.armor, roughness: 0.64 }),
        chest: new THREE.MeshBasicMaterial({ map: tex.chest, toneMapped: false, side: THREE.DoubleSide }),
        chestPlain: this._standard({ color: PALETTE.armor, roughness: 0.66 }),
        trim: new THREE.MeshBasicMaterial({ color: PALETTE.trim, toneMapped: false }),
        metal: this._standard({ map: tex.metal, color: PALETTE.metal, roughness: 0.58, metalness: 0.30 }),
        plushThigh: this._standard({ map: tex.plushThigh, color: 0xffffff, roughness: 0.94 }),
        plushShin: this._standard({ map: tex.plushShin, color: 0xffffff, roughness: 0.92 }),
        bowLeft: this._standard({ color: PALETTE.bowLeft, roughness: 0.5, emissive: 0x5c123e, emissiveIntensity: 0.18 }),
        bowRight: this._standard({ color: PALETTE.bowRight, roughness: 0.52, emissive: 0x2a134f, emissiveIntensity: 0.18 }),
        screen: new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: this.face.texture,
          toneMapped: false
        }),
        neon: new THREE.MeshBasicMaterial({ color: PALETTE.neon, wireframe: true, toneMapped: false }),
        neonSolid: new THREE.MeshBasicMaterial({ color: PALETTE.neon, toneMapped: false }),
        cyan: new THREE.MeshBasicMaterial({ color: PALETTE.cyan, wireframe: true, toneMapped: false })
      };
    }

    _add(parent, geo, mat, pos, rot, group) {
      const mesh = new THREE.Mesh(geo, mat);
      if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
      if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
      mesh.castShadow = group !== 'screen';
      mesh.receiveShadow = group !== 'screen';
      parent.add(mesh);
      this.meshRecords.push(mesh);
      if (group === 'head') this.hitMeshes.head.push(mesh);
      if (group === 'body') this.hitMeshes.body.push(mesh);
      return mesh;
    }

    _buildHierarchy(tex) {
      const mats = this.mats;

      // 1. Hips, pelvis armor and belt.
      const hips = new THREE.Group();
      hips.position.set(0, 0.80, 0);
      this.root.add(hips);
      this.joints.hips = hips;

      const pelvisGeo = new THREE.CylinderGeometry(0.19, 0.30, 0.20, 8);
      pelvisGeo.scale(1.24, 1.0, 0.94);
      this._add(hips, pelvisGeo, mats.armor, [0, 0.02, 0], [0, Math.PI / 8, 0], 'body');

      const beltGeo = new THREE.CylinderGeometry(0.30, 0.315, 0.04, 8);
      beltGeo.scale(1.20, 1.0, 0.94);
      this._add(hips, beltGeo, mats.trim, [0, -0.075, 0], [0, Math.PI / 8, 0], 'body');

      // 2. Short, wide ribbed waist column.
      const waist = new THREE.Group();
      waist.position.set(0, 0.11, 0);
      hips.add(waist);
      this.joints.waist = waist;

      this._add(waist, new THREE.CylinderGeometry(0.145, 0.155, 0.22, 8), mats.metal, [0, 0.10, 0], null, 'body');
      for (let i = 0; i < 3; i++) {
        this._add(waist, new THREE.CylinderGeometry(0.16, 0.16, 0.024, 8), mats.metal, [0, 0.04 + i * 0.062, 0], null, 'body');
      }

      // 3. Angular chest housing with the concept's B3LL plate.
      const chest = new THREE.Group();
      chest.position.set(0, 0.19, 0);
      waist.add(chest);
      this.joints.chest = chest;

      this._add(chest, new THREE.BoxGeometry(0.52, 0.25, 0.30), mats.chestPlain, [0, 0.125, 0], null, 'body');
      this._add(chest, new THREE.PlaneGeometry(0.48, 0.21), mats.chest, [0, 0.13, 0.154], [-0.06, 0, 0], 'body');
      this._add(chest, new THREE.BoxGeometry(0.53, 0.036, 0.315), mats.trim, [0, 0.01, 0], null, 'body');
      this._add(chest, new THREE.BoxGeometry(0.32, 0.18, 0.08), mats.metal, [0, 0.125, -0.17], null, 'body');

      [-1, 1].forEach((side) => {
        this._add(chest, new THREE.CylinderGeometry(0.082, 0.082, 0.08, 8), mats.metal,
          [side * 0.27, 0.155, 0], [0, 0, Math.PI * 0.5], 'body');
      });

      // 4. Neck and oversized CRT head, set lower on a shorter torso.
      const neck = new THREE.Group();
      neck.position.set(0, 0.20, 0);
      chest.add(neck);
      this.joints.neck = neck;

      this._add(neck, new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8), mats.metal, [0, 0.05, 0], null, 'body');

      const head = new THREE.Group();
      head.position.set(0, 0.10, 0);
      head.scale.setScalar(1.08);
      neck.add(head);
      this.joints.head = head;

      const casing = this._add(head, new THREE.BoxGeometry(0.68, 0.54, 0.44), mats.casing, [0, 0.27, 0], null, 'head');
      casing.name = 'crtCasing';
      this._add(head, new THREE.BoxGeometry(0.50, 0.40, 0.16), mats.casing, [0, 0.27, -0.27], null, 'head');

      this._add(head, new THREE.BoxGeometry(0.60, 0.46, 0.05), mats.bezel, [0, 0.27, 0.21], null, 'head');

      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.415), mats.screen);
      screen.position.set(0, 0.27, 0.238);
      screen.name = 'crtScreen';
      head.add(screen);
      this.screenMesh = screen;
      this.hitMeshes.head.push(screen);

      // Cat ears, inner pink. Their bases sit right on the top edge of the
      // glass, so the ears read as part of the screen rather than a hat.
      [-1, 1].forEach((side) => {
        const earPivot = new THREE.Group();
        earPivot.position.set(side * 0.22, 0.47, 0.04);
        earPivot.rotation.z = -side * 0.18;
        head.add(earPivot);

        this._add(earPivot, new THREE.ConeGeometry(0.11, 0.21, 5), mats.casing, [0, 0.10, 0], [0.06, 0, 0], 'head');
        this._add(earPivot, new THREE.ConeGeometry(0.06, 0.13, 4), mats.trim, [0, 0.085, 0.045], [0.10, 0, 0], 'head');

        this.ears.push({ pivot: earPivot, base: earPivot.rotation.z, side });
      });

      // The concept's two folded paper bows, pinned at the screen corners.
      [-1, 1].forEach((side) => {
        const bowMat = side < 0 ? mats.bowLeft : mats.bowRight;
        const bow = new THREE.Group();
        bow.position.set(side * 0.305, 0.475, 0.215);
        bow.rotation.z = -side * 0.34;
        head.add(bow);
        this._add(bow, new THREE.ConeGeometry(0.048, 0.088, 4), bowMat, [-0.044, 0, 0], [0, 0, -Math.PI * 0.5], 'head');
        this._add(bow, new THREE.ConeGeometry(0.048, 0.088, 4), bowMat, [0.044, 0, 0], [0, 0, Math.PI * 0.5], 'head');
        this._add(bow, new THREE.OctahedronGeometry(0.026, 0), mats.neonSolid, [0, 0, 0.018], null, 'head');
      });

      // Antennae.
      [-1, 1].forEach((side) => {
        const ant = new THREE.Group();
        ant.position.set(side * 0.085, 0.54, -0.02);
        ant.rotation.z = -side * 0.34;
        this._add(ant, new THREE.CylinderGeometry(0.010, 0.014, 0.19, 5), mats.neon, [0, 0.095, 0], null, 'head');
        this._add(ant, new THREE.OctahedronGeometry(0.032, 0), mats.neon, [0, 0.20, 0], null, 'head');
        head.add(ant);
      });

      // Wireframe whiskers.
      [-1, 1].forEach((side) => {
        const angles = [0.24, 0.0, -0.24];
        const yOffs = [0.33, 0.26, 0.19];
        angles.forEach((ang, idx) => {
          const whisk = new THREE.Group();
          whisk.position.set(side * 0.345, yOffs[idx], 0.21);
          whisk.rotation.z = side * ang;
          whisk.rotation.y = -side * 0.16;
          this._add(whisk, new THREE.CylinderGeometry(0.012, 0.020, 0.21, 4, 3), mats.neon,
            [side * 0.105, 0, 0], [0, 0, Math.PI * 0.5], 'head');
          this._add(whisk, new THREE.OctahedronGeometry(0.022, 0), mats.neon, [side * 0.215, 0, 0], null, 'head');
          head.add(whisk);
          this.whiskers.push({ pivot: whisk, baseY: yOffs[idx], phase: Math.random() * Math.PI * 2 });
        });
      });

      // 5. Arms: machined upper arms, flared bell sleeves, blocky hands, mic.
      [-1, 1].forEach((side) => {
        const key = side < 0 ? 'L' : 'R';
        const sh = new THREE.Group();
        sh.position.set(side * 0.30, 0.15, 0);
        chest.add(sh);
        this.joints['sh' + key] = sh;

        this._add(sh, new THREE.CylinderGeometry(0.062, 0.058, 0.18, 8), mats.metal,
          [side * 0.09, 0, 0], [0, 0, Math.PI * 0.5], 'body');

        const el = new THREE.Group();
        el.position.set(side * 0.18, 0, 0);
        sh.add(el);
        this.joints['el' + key] = el;

        this._add(el, new THREE.CylinderGeometry(0.086, 0.15, 0.28, 8), mats.chestPlain,
          [side * 0.14, 0, 0], [0, 0, side * Math.PI * 0.5], 'body');
        this._add(el, new THREE.CylinderGeometry(0.130, 0.134, 0.032, 8), mats.trim,
          [side * 0.295, 0, 0], [0, 0, side * Math.PI * 0.5], 'body');
        this._add(el, new THREE.CylinderGeometry(0.098, 0.098, 0.025, 8), mats.metal,
          [side * 0.285, 0, 0], [0, 0, Math.PI * 0.5], 'body');

        const hand = new THREE.Group();
        hand.position.set(side * 0.31, 0, 0);
        el.add(hand);
        this._add(hand, new THREE.BoxGeometry(0.07, 0.065, 0.065), mats.metal, [side * 0.03, 0, 0], null, 'body');
        this._add(hand, new THREE.BoxGeometry(0.065, 0.022, 0.052), mats.chestPlain, [side * 0.085, 0.012, 0], null, 'body');
        this._add(hand, new THREE.BoxGeometry(0.055, 0.022, 0.022), mats.chestPlain,
          [side * 0.055, -0.024, 0.035], [0, side * 0.4, 0], 'body');

        if (side === 1) {
          const mic = new THREE.Group();
          mic.position.set(0.08, 0.02, 0.03);
          mic.rotation.set(0.2, 0, -0.35);
          hand.add(mic);
          this._add(mic, new THREE.CylinderGeometry(0.022, 0.016, 0.16, 6), mats.metal, [0, 0.01, 0], null, 'body');
          this._add(mic, new THREE.IcosahedronGeometry(0.052, 0), mats.neon, [0, 0.11, 0], null, 'body');
          this._add(mic, new THREE.OctahedronGeometry(0.028, 0), mats.neonSolid, [0, 0.11, 0], null, 'body');
          this.mic = mic;
        }
      });

      // 6. Plush shortstack legs.
      const thighPts = [
        new THREE.Vector2(0.00, 0.00),
        new THREE.Vector2(0.138, 0.00),
        new THREE.Vector2(0.188, -0.09),
        new THREE.Vector2(0.196, -0.19),
        new THREE.Vector2(0.158, -0.30),
        new THREE.Vector2(0.098, -0.37)
      ];
      const thighGeo = new THREE.LatheGeometry(thighPts, 8);
      // LatheGeometry lays its U axis up the profile and its V axis around
      // the circumference. The plush canvases are authored the other way
      // around (U around the leg, V up the leg), so swap them or every seam
      // and stitch patch lands on the inner face and turns sideways.
      const orientPlushUV = (geometry) => {
        const uv = geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i);
          const v = uv.getY(i);
          uv.setXY(i, v, u);
        }
        uv.needsUpdate = true;
      };
      orientPlushUV(thighGeo);
      const shinPts = [
        new THREE.Vector2(0.086, 0.00),
        new THREE.Vector2(0.116, -0.08),
        new THREE.Vector2(0.142, -0.24),
        new THREE.Vector2(0.153, -0.34),
        new THREE.Vector2(0.098, -0.35)
      ];
      const shinGeo = new THREE.LatheGeometry(shinPts, 8);
      orientPlushUV(shinGeo);

      [-1, 1].forEach((side) => {
        const key = side < 0 ? 'L' : 'R';
        const hip = new THREE.Group();
        hip.position.set(side * 0.17, -0.05, 0);
        hips.add(hip);
        this.joints['hip' + key] = hip;

        this._add(hip, thighGeo, mats.plushThigh, [0, 0, 0], [0, side * 0.35, 0], 'body');

        const knee = new THREE.Group();
        knee.position.set(0, -0.38, 0);
        hip.add(knee);
        this.joints['knee' + key] = knee;

        this._add(knee, new THREE.CylinderGeometry(0.075, 0.075, 0.09, 8), mats.metal, [0, 0.01, 0], null, 'body');
        this._add(knee, shinGeo, mats.plushShin, [0, -0.02, 0], [0, side * 0.35, 0], 'body');
        this._add(knee, new THREE.CylinderGeometry(0.146, 0.153, 0.028, 8), mats.trim, [0, -0.35, 0], null, 'body');

        const foot = new THREE.Group();
        foot.position.set(0, -0.38, 0.03);
        knee.add(foot);
        this._add(foot, new THREE.BoxGeometry(0.17, 0.055, 0.15), mats.chestPlain, [0, 0, -0.01], null, 'body');
        [-0.048, 0, 0.048].forEach((tx, idx) => {
          this._add(foot, new THREE.BoxGeometry(0.038, 0.042, 0.075), mats.chestPlain,
            [tx, -0.006, idx === 1 ? 0.095 : 0.082], null, 'body');
        });
      });

      // 7. Wireframe USB cat tail.
      const tailBase = new THREE.Group();
      tailBase.position.set(0, -0.02, -0.18);
      hips.add(tailBase);
      this.joints.tailBase = tailBase;

      let prev = tailBase;
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Group();
        if (i > 0) seg.position.set(0, 0, -0.22);
        prev.add(seg);
        this.tailSegments.push(seg);

        this._add(seg, new THREE.CylinderGeometry(0.046 - i * 0.005, 0.054 - i * 0.005, 0.22, 6, 3),
          mats.neon, [0, 0, -0.11], [Math.PI * 0.5, 0, 0], 'body');
        this._add(seg, new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4, 2),
          mats.cyan, [0, 0, -0.11], [Math.PI * 0.5, 0, 0], 'body');
        this._add(seg, new THREE.OctahedronGeometry(0.042, 0), mats.neon, [0, 0, -0.22], null, 'body');
        prev = seg;
      }

      const tip = new THREE.Group();
      tip.position.set(0, 0, -0.25);
      prev.add(tip);
      this._add(tip, new THREE.OctahedronGeometry(0.075, 0), mats.neon, [0, 0, 0.01], null, 'body');
      this._add(tip, new THREE.BoxGeometry(0.095, 0.055, 0.12, 2, 2, 2), mats.neon, [0, 0, -0.09], null, 'body');
      this._add(tip, new THREE.BoxGeometry(0.072, 0.036, 0.085), mats.metal, [0, 0, -0.185], null, 'body');
      this._add(tip, new THREE.BoxGeometry(0.078, 0.042, 0.09, 2, 1, 2), mats.cyan, [0, 0, -0.185], null, 'body');
    }

    _buildScreenGlow() {
      this.screenLight = new THREE.PointLight(0xff67c4, 0.42, 1.6, 2.0);
      this.screenLight.position.set(0, 1.84, 0.43);
      this.root.add(this.screenLight);
    }

    setPose(name) {
      if (POSES[name] && name !== this.poseKey) {
        this.poseKey = name;
        this.targetPose = POSES[name];
      }
    }

    _pickIdleClip(time) {
      const choices = IDLE_CLIPS.filter((clip) => clip.name !== this.idleClip);
      const next = choices[(this.clipSerial * 5 + 1) % choices.length];
      this.clipSerial += 1;
      this.clipSwitches += 1;
      this.idleClip = next.name;
      this.clipStarted = time;
      this.clipEnds = time + next.duration;
    }

    _idleOffsets(time, reduce) {
      const offsets = {
        hipsY: 0,
        hips: [0, 0, 0],
        chest: [0, 0, 0],
        head: [0, 0, 0],
        shL: [0, 0, 0],
        shR: [0, 0, 0],
        tail: 1,
        earL: 0,
        earR: 0
      };
      if (reduce || this.poseKey !== 'idle') return offsets;

      if (this.clipStarted < 0) {
        const clip = IDLE_CLIPS[0];
        this.idleClip = clip.name;
        this.clipStarted = time;
        this.clipEnds = time + clip.duration;
      }
      if (time >= this.clipEnds) this._pickIdleClip(time);

      const clip = IDLE_CLIPS.find((entry) => entry.name === this.idleClip) || IDLE_CLIPS[0];
      const elapsed = Math.max(0, time - this.clipStarted);
      const fade = Math.min(1, elapsed / 0.8, Math.max(0.001, (clip.duration - elapsed) / 0.8));
      const w = fade * clip.weight;
      const phase = (elapsed / clip.duration) * Math.PI * 2;

      switch (clip.name) {
        case 'idle_sway':
          offsets.hips[2] = Math.sin(phase) * 0.040 * w;
          offsets.hips[1] = Math.sin(phase * 0.5) * 0.032 * w;
          offsets.chest[2] = -Math.sin(phase) * 0.018 * w;
          offsets.head[2] = -Math.sin(phase) * 0.030 * w;
          offsets.head[1] = Math.sin(phase * 0.5) * 0.022 * w;
          offsets.tail = 1 + 0.20 * w;
          break;
        case 'idle_tail_flick':
          offsets.hips[1] = Math.sin(phase * 0.7) * 0.025 * w;
          offsets.head[1] = Math.sin(phase * 0.8) * 0.038 * w;
          offsets.head[2] = 0.018 * w;
          offsets.tail = 1 + Math.pow(Math.abs(Math.sin(phase * 2.2)), 3) * 0.55 * w;
          break;
        case 'idle_ear_perk':
          offsets.earL = 0.9 * w;
          offsets.earR = 0.45 * Math.sin(phase * 1.4) * w;
          offsets.head[2] = 0.025 * w;
          offsets.head[0] = -0.012 * w;
          break;
        case 'idle_hum':
          offsets.chest[0] = Math.sin(phase * 2) * 0.012 * w;
          offsets.head[0] = Math.sin(phase * 4) * 0.008 * w;
          offsets.shL[0] = Math.sin(phase * 2) * 0.006 * w;
          offsets.shR[0] = -Math.sin(phase * 2) * 0.006 * w;
          offsets.hipsY = Math.sin(phase * 2) * 0.003 * w;
          break;
        case 'idle_glance':
          offsets.head[1] = Math.sin(phase) * 0.095 * w;
          offsets.head[0] = Math.sin(phase * 0.5) * 0.020 * w;
          offsets.chest[1] = Math.sin(phase) * 0.018 * w;
          offsets.earR = 0.35 * Math.sin(phase * 2) * w;
          break;
        default: // idle_breathe
          offsets.chest[0] = Math.sin(phase) * 0.014 * w;
          offsets.head[0] = Math.sin(phase * 0.7) * 0.010 * w;
          offsets.head[1] = Math.sin(phase * 0.35) * 0.014 * w;
          offsets.shL[2] = Math.sin(phase) * 0.010 * w;
          offsets.shR[2] = -Math.sin(phase) * 0.010 * w;
          offsets.hipsY = Math.sin(phase) * 0.004 * w;
          break;
      }
      return offsets;
    }

    getClipState() {
      return {
        current: this.idleClip,
        pool: this.clipPool.map((clip) => clip.name),
        switches: this.clipSwitches,
        started: this.clipStarted
      };
    }

    _lerpRot(joint, target, alpha, extraX, extraY, extraZ) {
      if (!joint || !target) return;
      joint.rotation.x += ((target[0] + (extraX || 0)) - joint.rotation.x) * alpha;
      joint.rotation.y += ((target[1] + (extraY || 0)) - joint.rotation.y) * alpha;
      joint.rotation.z += ((target[2] + (extraZ || 0)) - joint.rotation.z) * alpha;
    }

    update(dt, time, options) {
      const o = options || {};
      const pose = this.targetPose;
      const a = Math.min(1, dt * 7.5);
      const energy = Math.max(0, Math.min(1, o.energy || 0));
      const reduce = !!o.reduceMotion;
      const breathe = reduce ? 0 : Math.sin(time * 2.1) * 0.012;
      const bounce = reduce ? 0 : energy * 0.03;

      const EXPR_BY_MOOD = {
        idle: 'pur03_smug',
        normal: 'pur03_smug',
        happy: 'star_idol',
        love: 'heart_trance',
        heart: 'heart_trance',
        shy: 'flustered',
        flat: 'pout_angy',
        sad: 'crying_moe',
        thinking: 'hypno_spiral',
        curious: 'teasing_cat',
        listening: 'dreamy_moe',
        sleepy: 'pur03_smug'
      };
      this.face.update(dt, time, {
        lookX: reduce ? 0 : (o.lookX || 0),
        lookY: reduce ? 0 : (o.lookY || 0),
        expression: o.expression || EXPR_BY_MOOD[o.mood] || 'pur03_smug',
        forceBlink: !!o.blink || o.mood === 'blink',
        spectro: !!o.spectro,
        bands: o.bands
      });

      const idle = this._idleOffsets(time, reduce);
      const targetY = pose.hipsY + breathe + bounce + idle.hipsY;
      this.joints.hips.position.y += (targetY - this.joints.hips.position.y) * a;

      this._lerpRot(this.joints.hips, pose.hipsRot, a,
        idle.hips[0],
        (reduce ? 0 : Math.sin(time * 1.15) * 0.025) + idle.hips[1],
        idle.hips[2]);
      this._lerpRot(this.joints.waist, pose.waistRot, a, breathe * 1.2, 0, 0);
      this._lerpRot(this.joints.chest, pose.chestRot, a,
        -breathe + idle.chest[0],
        idle.chest[1],
        idle.chest[2]);

      const lookX = reduce ? 0 : (o.lookX || 0);
      const lookY = reduce ? 0 : (o.lookY || 0);
      const talkNod = (!reduce && o.talking) ? Math.sin(time * 11) * 0.018 : 0;
      this._lerpRot(
        this.joints.head,
        pose.headRot,
        a,
        lookY + talkNod + (o.recording ? 0.02 : 0) + idle.head[0],
        lookX + idle.head[1],
        (reduce ? 0 : Math.sin(time * 1.3) * 0.012) + (o.tilt || 0) + idle.head[2]
      );

      this._lerpRot(this.joints.shL, pose.shL, a, idle.shL[0], idle.shL[1], (reduce ? 0 : Math.sin(time * 1.8) * 0.018) + idle.shL[2]);
      this._lerpRot(this.joints.elL, pose.elL, a);
      this._lerpRot(this.joints.shR, pose.shR, a, idle.shR[0], idle.shR[1], (reduce ? 0 : -Math.sin(time * 1.8) * 0.018) + idle.shR[2]);
      this._lerpRot(this.joints.elR, pose.elR, a);

      this._lerpRot(this.joints.hipL, pose.hipL, a);
      this._lerpRot(this.joints.kneeL, pose.kneeL, a);
      this._lerpRot(this.joints.hipR, pose.hipR, a);
      this._lerpRot(this.joints.kneeR, pose.kneeR, a);

      // Ears: small perk + deliberate twitches from the room.
      this.ears.forEach((ear, i) => {
        const twitch = i === 0 ? (o.earTwitchL || 0) : (o.earTwitchR || 0);
        const perk = o.recording ? 0.09 : (reduce ? 0 : Math.sin(time * 1.7 + i * 1.3) * 0.02);
        const idlePerk = i === 0 ? idle.earL : idle.earR;
        ear.pivot.rotation.z = ear.base - ear.side * perk + twitch * 0.14 * ear.side + idlePerk * 0.11 * ear.side;
      });

      // Whiskers flutter, more when she speaks.
      this.whiskers.forEach((w, i) => {
        const flutter = reduce ? 0 : Math.sin(time * 2.1 + w.phase + i * 0.22) * 0.012;
        w.pivot.rotation.z += ((w.pivot.rotation.z + flutter) - w.pivot.rotation.z) * 0.12;
        w.pivot.position.y = w.baseY + (reduce ? 0 : Math.sin(time * 1.5 + w.phase) * 0.0018);
      });

      // S-curve USB tail.
      const sway = reduce ? 0 : (1 + energy * 0.7) * (o.tailSway === undefined ? 1 : o.tailSway) * idle.tail;
      this.joints.tailBase.rotation.x = 0.22 + Math.sin(time * 2.0) * 0.06 * sway;
      this.joints.tailBase.rotation.y = Math.sin(time * 1.6) * 0.30 * sway;
      this.tailSegments.forEach((seg, idx) => {
        const phase = time * 2.4 - idx * 0.6;
        seg.rotation.y = Math.sin(phase) * (0.22 + idx * 0.05) * sway;
        seg.rotation.x = 0.16 + Math.cos(phase * 0.8) * 0.10 * sway;
      });

      if (this.screenLight) {
        const glow = o.recording ? 0.95 + energy * 0.7 : (o.mood === 'happy' ? 0.85 : 0.62);
        this.screenLight.intensity += (glow - this.screenLight.intensity) * Math.min(1, dt * 6);
        this.screenLight.color.setHex(o.recording ? 0xff3f91 : 0xff67c4);
      }
    }
  }

  window.BellRig = BellRig;
})();
