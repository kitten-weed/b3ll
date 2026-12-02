'use strict';

/*
 * Bell's new recessed low-poly HUD.  The geometry here is the
 * recessed_low_poly_retro_three_js_tiles reference translated into a
 * camera-mounted HUD group.  It deliberately owns only presentation:
 * app state and the accessible DOM controls remain in app.js.
 */

(function () {
  const THREE = window.THREE;
  const PALETTE = {
    slabBody: 0x262638, rimBright: 0x45475a,
    recessPlate: 0x1e1e2e, grooveDeep: 0x140a1f,
    mauveAccent: 0xc58fff, pinkAccent: 0xff85bc,
    roseAccent: 0xff5fa8, pinkSoft: 0xffa6cf,
    peachAccent: 0xff9bd2, cyanAccent: 0x72fae0,
    creamWhite: 0xfaf2ff, edgeLilac: 0xc58fff,
    edgePink: 0xff85bc, edgeCyan: 0x72fae0
  };

  // Match the terminal's established type pairing rather than introducing a
  // third pixel face.  Pixelify labels the hardware; VT323 carries readouts.
  const HUD_LABEL_FONT = '"Pixelify Sans", "VT323", "SFMono-Regular", monospace';
  const HUD_VALUE_FONT = '"VT323", "SFMono-Regular", monospace';
  const hudLabelFont = (size, weight = 600) => `${weight} ${size}px ${HUD_LABEL_FONT}`;
  const hudValueFont = (size) => `${size}px ${HUD_VALUE_FONT}`;

  // The labels are drawn once, so warm both faces before the first hover.  A
  // later font load still repaints a hovered plaque because its signature
  // includes document.fonts.status.
  if (document.fonts && document.fonts.load) {
    document.fonts.load('600 24px "Pixelify Sans"').catch(() => {});
    document.fonts.load('400 30px "VT323"').catch(() => {});
  }

  // Panels carry two-times canvas backing stores while keeping their authored
  // 660 x 256 layout coordinates.  This makes the small HUD copy substantially
  // cleaner on Retina displays without changing any geometry or hit boxes.
  function beginInfoCanvas(panel) {
    const scale = panel.textScale || 1;
    const { ctx, canvas } = panel;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    return { ctx, w: panel.textW || canvas.width / scale, h: panel.textH || canvas.height / scale };
  }

    function createHexContour(radius, isPath = false, seed = 0, jitter = 0.025) {
      const contour = isPath ? new THREE.Path() : new THREE.Shape();
      const sides = 6;
      const pts = [];

      for (let i = 0; i < sides; i++) {
        // Pointy-top hex starts at +90 deg (Math.PI / 2)
        const angle = Math.PI / 2 + (i * Math.PI * 2) / sides;
        // Deterministic subtle low-poly asymmetry
        const wobble = jitter === 0 ? 0 : Math.sin(seed * 13.7 + i * 2.4) * jitter;
        const r = radius * (1 + wobble);
        pts.push(new THREE.Vector2(Math.cos(angle) * r, Math.sin(angle) * r));
      }

      // Outer shapes are CCW; holes use CW winding for clean normals
      if (isPath) pts.reverse();

      contour.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        contour.lineTo(pts[i].x, pts[i].y);
      }
      contour.closePath();
      return contour;
    }

    /**
     * Creates a low-poly faceted regular polygon Path (clockwise for holes)
     * or Shape (counter-clockwise).
     */
    function createPolyContour(cx, cy, radius, segments, isPath = true, startAngle = 0) {
      const contour = isPath ? new THREE.Path() : new THREE.Shape();
      const pts = [];
      for (let i = 0; i < segments; i++) {
        const a = startAngle + (i / segments) * Math.PI * 2;
        pts.push(new THREE.Vector2(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius));
      }
      if (isPath) pts.reverse();
      contour.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) contour.lineTo(pts[i].x, pts[i].y);
      contour.closePath();
      return contour;
    }

    /**
     * Creates a chamfered low-poly rectangle Path or Shape (ideal for retro cassettes & slots).
     */
    function createChamferRect(cx, cy, width, height, chamfer, isPath = true) {
      const hw = width / 2;
      const hh = height / 2;
      const c = Math.min(chamfer, hw * 0.45, hh * 0.45);
      const pts = [
        new THREE.Vector2(cx - hw + c, cy - hh),
        new THREE.Vector2(cx + hw - c, cy - hh),
        new THREE.Vector2(cx + hw, cy - hh + c),
        new THREE.Vector2(cx + hw, cy + hh - c),
        new THREE.Vector2(cx + hw - c, cy + hh),
        new THREE.Vector2(cx - hw + c, cy + hh),
        new THREE.Vector2(cx - hw, cy + hh - c),
        new THREE.Vector2(cx - hw, cy - hh + c)
      ];
      if (isPath) pts.reverse();

      const contour = isPath ? new THREE.Path() : new THREE.Shape();
      contour.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) contour.lineTo(pts[i].x, pts[i].y);
      contour.closePath();
      return contour;
    }

    /**
     * Creates a curved faceted arc-band Path (used for vinyl shine grooves & headphone arch).
     */
    function createArcBandPath(cx, cy, rInner, rOuter, startDeg, endDeg, steps = 8, isPath = true) {
      const pts = [];
      const a0 = THREE.MathUtils.degToRad(startDeg);
      const a1 = THREE.MathUtils.degToRad(endDeg);

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = a0 + (a1 - a0) * t;
        pts.push(new THREE.Vector2(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter));
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const a = a0 + (a1 - a0) * t;
        pts.push(new THREE.Vector2(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner));
      }

      if (isPath) pts.reverse();
      const contour = isPath ? new THREE.Path() : new THREE.Shape();
      contour.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) contour.lineTo(pts[i].x, pts[i].y);
      contour.closePath();
      return contour;
    }

    /**
     * Helper to attach crisp stylized low-poly edge outlines to any mesh.
     */
    function addRetroEdges(mesh, colorHex, opacity = 0.55, thresholdAngle = 22) {
      const edgeGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
      const edgeMat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: opacity
      });
      const lines = new THREE.LineSegments(edgeGeo, edgeMat);
      lines.visible = true;
      mesh.add(lines);
      return lines;
    }

    /**
     * Helper to construct a crisp flat-shaded MeshStandardMaterial.
     */
    function retroMat(colorHex, opts = {}) {
      return new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: opts.roughness !== undefined ? opts.roughness : 0.64,
        metalness: opts.metalness !== undefined ? opts.metalness : 0.14,
        emissive: opts.emissive !== undefined ? opts.emissive : 0x000000,
        emissiveIntensity: opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0.0,
        flatShading: true
      });
    }

    // =========================================================================
    // 3. SHARED BASE HEX TILE BUILDER (MATCHES RIGHT-SIDE PATH MODULES)
    // =========================================================================

    /**
     * Builds the shared chunky low-poly beveled hexagonal chassis:
     *   - Layer 0: Thick beveled back/side hex body
     *   - Layer 1: Deep inner engraved groove floor
     *   - Layer 3: Raised bright lilac outer hexagonal bezel frame
     * Returns references so each specific tile can mount its custom Layer 2
     * recessed engraving plate and Layer 4 kinetic inserts cleanly inside.
     */
    function createHexTileChassis({
      seed = 1,
      accentColor = PALETTE.pinkAccent,
      edgeColor = PALETTE.edgeLilac,
      rimColor = PALETTE.rimBright,
      bodyColor = PALETTE.slabBody,
      grooveEmissive = 0x260c3d
    }) {
      const root = new THREE.Group();
      const depthContainer = new THREE.Group(); // Scaled dynamically by DEPTH slider
      root.add(depthContainer);

      // --- LAYER 0: Chunky beveled hexagonal backing slab ---
      const slabShape = createHexContour(1.0, false, seed, 0.022);
      const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
        depth: 0.20,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.075,
        bevelThickness: 0.085
      });
      slabGeo.translate(0, 0, -0.24);

      const slabMesh = new THREE.Mesh(slabGeo, retroMat(bodyColor, { roughness: 0.68, metalness: 0.16 }));
      addRetroEdges(slabMesh, edgeColor, 0.35, 24);
      root.add(slabMesh);

      // --- LAYER 1: Deep engraved groove floor (visible through Layer 2 cutouts) ---
      const floorShape = createHexContour(0.86, false, seed, 0.015);
      const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
        depth: 0.04,
        bevelEnabled: false
      });
      floorGeo.translate(0, 0, -0.02);

      const floorMat = retroMat(PALETTE.grooveDeep, {
        roughness: 0.82,
        metalness: 0.05,
        emissive: grooveEmissive,
        emissiveIntensity: 0.55
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      root.add(floorMesh);

      // --- LAYER 3: Raised Faceted Outer Hex Rim Frame (creates the iconic sunken dish) ---
      const rimShape = createHexContour(1.0, false, seed, 0.022);
      const rimHole = createHexContour(0.80, true, seed, 0.015);
      rimShape.holes.push(rimHole);

      const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.035,
        bevelThickness: 0.038
      });
      rimGeo.translate(0, 0, 0.02);

      const rimMat = retroMat(rimColor, { roughness: 0.52, metalness: 0.18 });
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      const rimEdges = addRetroEdges(rimMesh, edgeColor, 0.65, 22);
      depthContainer.add(rimMesh);

      // Subtle glowing chamfered corner accent pip on the outer hex bezel
      const pipGeo = new THREE.OctahedronGeometry(0.045, 0);
      const pipMat = retroMat(accentColor, {
        emissive: accentColor,
        emissiveIntensity: 0.75,
        roughness: 0.3
      });
      const pipMesh = new THREE.Mesh(pipGeo, pipMat);
      pipMesh.position.set(0, -0.89, 0.19);
      pipMesh.scale.set(1.2, 0.7, 0.6);
      depthContainer.add(pipMesh);

      return {
        root,
        depthContainer,
        floorMat,
        rimMat,
        rimEdges,
        pipMat,
        seed
      };
    }

    // =========================================================================
    // 4. TILE A: RECORD TILE (RECESSED VINYL ENGRAVING + KINETIC DISC)
    // =========================================================================

    function buildRecordTile() {
      const chassis = createHexTileChassis({
        seed: 1.4,
        accentColor: PALETTE.roseAccent,
        edgeColor: PALETTE.edgePink,
        rimColor: 0x45475a,
        bodyColor: 0x262638,
        grooveEmissive: 0x4d1035
      });

      const { root, depthContainer, seed } = chassis;

      // --- LAYER 2: Recessed Faceplate with Circular Vinyl Basin & REC Pip Cutouts ---
      const plateShape = createHexContour(0.83, false, seed, 0.015);
      // Primary 18-sided low-poly circular vinyl socket cutout
      plateShape.holes.push(createPolyContour(0, -0.02, 0.52, 18, true, Math.PI / 18));
      // Small carved tonearm / REC indicator pill notch in upper-right corner
      plateShape.holes.push(createPolyContour(0.45, 0.41, 0.062, 6, true, Math.PI / 6));

      const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.085,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.015,
        bevelThickness: 0.016
      });
      plateGeo.translate(0, 0, 0.02);

      const plateMesh = new THREE.Mesh(plateGeo, retroMat(PALETTE.recessPlate, { roughness: 0.72 }));
      addRetroEdges(plateMesh, PALETTE.edgePink, 0.45, 25);
      depthContainer.add(plateMesh);

      // --- LAYER 4: Recessed Vinyl Disc Assembly (sits INSIDE the circular basin) ---
      const vinylGroup = new THREE.Group();
      vinylGroup.position.set(0, -0.02, 0.02);
      depthContainer.add(vinylGroup);

      // 4a. Engraved Vinyl Platter Ring with carved specular arc-grooves
      const discShape = createPolyContour(0, 0, 0.49, 18, false, Math.PI / 18);
      // Center hole carved out for the recessed pink label
      discShape.holes.push(createPolyContour(0, 0, 0.21, 12, true));
      // Two deeply carved concentric shine-arc channels (true 3D grooves!)
      discShape.holes.push(createArcBandPath(0, 0, 0.36, 0.425, 25, 82, 5, true));
      discShape.holes.push(createArcBandPath(0, 0, 0.28, 0.325, 205, 265, 5, true));

      const discGeo = new THREE.ExtrudeGeometry(discShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.008,
        bevelThickness: 0.01
      });

      const vinylMat = retroMat(0x211130, {
        roughness: 0.42,
        metalness: 0.34
      });
      const discMesh = new THREE.Mesh(discGeo, vinylMat);
      addRetroEdges(discMesh, PALETTE.edgePink, 0.58, 22);
      vinylGroup.add(discMesh);

      // 4b. Recessed Subtle Concentric Mid-Groove Ridge (adds extra multi-step depth)
      const midRingShape = createPolyContour(0, 0, 0.355, 18, false, Math.PI / 18);
      midRingShape.holes.push(createPolyContour(0, 0, 0.335, 18, true, Math.PI / 18));
      const midRingGeo = new THREE.ExtrudeGeometry(midRingShape, {
        depth: 0.015,
        bevelEnabled: false
      });
      midRingGeo.translate(0, 0, 0.055);
      const midRingMesh = new THREE.Mesh(midRingGeo, retroMat(0x7c4f9e, { roughness: 0.46 }));
      vinylGroup.add(midRingMesh);

      // 4c. Recessed Bell Pastel-Pink Center Label (matches Bell's iconic pastel pink vinyl!)
      const labelShape = createPolyContour(0, 0, 0.195, 12, false);
      // Deeply punched hexagonal spindle hole right in the center
      labelShape.holes.push(createPolyContour(0, 0, 0.068, 6, true));

      const labelGeo = new THREE.ExtrudeGeometry(labelShape, {
        depth: 0.042,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.009,
        bevelThickness: 0.01
      });
      const labelMat = retroMat(PALETTE.pinkSoft, {
        roughness: 0.40,
        metalness: 0.10,
        emissive: 0x731d4c,
        emissiveIntensity: 0.45
      });
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      addRetroEdges(labelMesh, 0xffd6ec, 0.72, 25);
      vinylGroup.add(labelMesh);

      // 4d. Glowing REC Indicator Jewel recessed inside the upper-right carved notch
      const recGemGeo = new THREE.CylinderGeometry(0.038, 0.044, 0.03, 6);
      recGemGeo.rotateX(Math.PI / 2);
      const recGemMat = retroMat(PALETTE.roseAccent, {
        emissive: PALETTE.roseAccent,
        emissiveIntensity: 0.6,
        roughness: 0.28
      });
      const recGemMesh = new THREE.Mesh(recGemGeo, recGemMat);
      recGemMesh.position.set(0.45, 0.41, 0.045);
      depthContainer.add(recGemMesh);

      return {
        key: 'obj_record',
        kind: 'record',
        root,
        chassis,
        vinylGroup,
        labelMat,
        recGemMat,
        basePos: new THREE.Vector3(-0.35, 0.92, 0.05),
        baseRot: new THREE.Euler(0.08, 0.16, -0.04)
      };
    }

    // =========================================================================
    // 5. TILE B: EYE / LEDGER TILE (RECESSED ALMOND EYE + CAT CROWN + TRACKING IRIS)
    // =========================================================================

    function buildEyeTile() {
      const chassis = createHexTileChassis({
        seed: 2.8,
        accentColor: PALETTE.cyanAccent,
        edgeColor: PALETTE.edgeCyan,
        rimColor: 0x45475a,
        bodyColor: 0x262638,
        grooveEmissive: 0x0e3d38
      });

      const { root, depthContainer, seed } = chassis;

      // --- LAYER 2: Recessed Faceplate with Almond Eye, Headphone Arch & Twin Cat-Ears ---
      const plateShape = createHexContour(0.83, false, seed, 0.015);

      // 2a. Low-poly faceted Almond Eye Socket cutout (CW hole)
      const eyeHole = new THREE.Path();
      const eyePts = [
        new THREE.Vector2(-0.52, -0.08),
        new THREE.Vector2(-0.30, 0.11),
        new THREE.Vector2(0.00, 0.18),
        new THREE.Vector2(0.30, 0.11),
        new THREE.Vector2(0.52, -0.08),
        new THREE.Vector2(0.30, -0.27),
        new THREE.Vector2(0.00, -0.34),
        new THREE.Vector2(-0.30, -0.27)
      ];
      // Ensure clockwise winding for hole
      eyePts.reverse();
      eyeHole.moveTo(eyePts[0].x, eyePts[0].y);
      for (let i = 1; i < eyePts.length; i++) eyeHole.lineTo(eyePts[i].x, eyePts[i].y);
      eyeHole.closePath();
      plateShape.holes.push(eyeHole);

      // 2b. Recessed Headphone Band Arch above the eye
      plateShape.holes.push(createArcBandPath(0, -0.04, 0.28, 0.345, 42, 138, 6, true));

      // 2c. Twin Carved Cat-Ear / Jester Horn Chevrons (homage to original Ledger Eye!)
      const leftEar = new THREE.Path();
      const lPts = [
        new THREE.Vector2(-0.44, 0.22),
        new THREE.Vector2(-0.33, 0.46),
        new THREE.Vector2(-0.22, 0.34)
      ];
      lPts.reverse();
      leftEar.moveTo(lPts[0].x, lPts[0].y);
      leftEar.lineTo(lPts[1].x, lPts[1].y);
      leftEar.lineTo(lPts[2].x, lPts[2].y);
      leftEar.closePath();
      plateShape.holes.push(leftEar);

      const rightEar = new THREE.Path();
      const rPts = [
        new THREE.Vector2(0.22, 0.34),
        new THREE.Vector2(0.33, 0.46),
        new THREE.Vector2(0.44, 0.22)
      ];
      rPts.reverse();
      rightEar.moveTo(rPts[0].x, rPts[0].y);
      rightEar.lineTo(rPts[1].x, rPts[1].y);
      rightEar.lineTo(rPts[2].x, rPts[2].y);
      rightEar.closePath();
      plateShape.holes.push(rightEar);

      // 2d. Subtle Bottom Ledger Bar Engraving
      plateShape.holes.push(createChamferRect(0, -0.47, 0.38, 0.055, 0.018, true));

      const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.088,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.015,
        bevelThickness: 0.016
      });
      plateGeo.translate(0, 0, 0.02);

      const plateMesh = new THREE.Mesh(plateGeo, retroMat(PALETTE.recessPlate, { roughness: 0.7 }));
      addRetroEdges(plateMesh, PALETTE.edgeCyan, 0.48, 24);
      depthContainer.add(plateMesh);

      // --- LAYER 4: Recessed Eyeball, Tracking Cyan Iris & Mechanical Blink Shutters ---
      const eyeSocketGroup = new THREE.Group();
      eyeSocketGroup.position.set(0, -0.08, 0.02);
      depthContainer.add(eyeSocketGroup);

      // 4a. Recessed Low-Poly Sclera Plate inside the carved almond cavity
      const scleraShape = new THREE.Shape();
      const scPts = [
        new THREE.Vector2(-0.46, 0.0),
        new THREE.Vector2(-0.26, 0.16),
        new THREE.Vector2(0.0, 0.22),
        new THREE.Vector2(0.26, 0.16),
        new THREE.Vector2(0.46, 0.0),
        new THREE.Vector2(0.26, -0.16),
        new THREE.Vector2(0.0, -0.22),
        new THREE.Vector2(-0.26, -0.16)
      ];
      scleraShape.moveTo(scPts[0].x, scPts[0].y);
      for (let i = 1; i < scPts.length; i++) scleraShape.lineTo(scPts[i].x, scPts[i].y);
      scleraShape.closePath();

      const scleraGeo = new THREE.ExtrudeGeometry(scleraShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.01,
        bevelThickness: 0.01
      });
      const scleraMesh = new THREE.Mesh(scleraGeo, retroMat(PALETTE.creamWhite, { roughness: 0.55 }));
      eyeSocketGroup.add(scleraMesh);

      // 4b. Pointer-Tracking Iris & Recessed Pupil Assembly
      const irisGroup = new THREE.Group();
      irisGroup.position.set(0, 0, 0.036);
      eyeSocketGroup.add(irisGroup);

      // Recessed Mint-Cyan Faceted Iris Ring
      const irisShape = createPolyContour(0, 0, 0.155, 10, false);
      irisShape.holes.push(createPolyContour(0, 0, 0.072, 8, true));
      const irisGeo = new THREE.ExtrudeGeometry(irisShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.007,
        bevelThickness: 0.008
      });
      const irisMat = retroMat(PALETTE.cyanAccent, {
        emissive: PALETTE.cyanAccent,
        emissiveIntensity: 0.45,
        roughness: 0.32
      });
      const irisMesh = new THREE.Mesh(irisGeo, irisMat);
      addRetroEdges(irisMesh, 0xc7fff4, 0.65, 24);
      irisGroup.add(irisMesh);

      // Deep Dark Pupil Core
      const pupilGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.016, 8);
      pupilGeo.rotateX(Math.PI / 2);
      const pupilMesh = new THREE.Mesh(pupilGeo, retroMat(0x11061c, { roughness: 0.9 }));
      pupilMesh.position.z = 0.005;
      irisGroup.add(pupilMesh);

      // Crisp Low-Poly Catchlight Facet
      const glintGeo = new THREE.BoxGeometry(0.036, 0.036, 0.014);
      const glintMesh = new THREE.Mesh(glintGeo, retroMat(0xffffff, {
        emissive: 0xffffff,
        emissiveIntensity: 0.85
      }));
      glintMesh.position.set(0.055, 0.055, 0.028);
      glintMesh.rotation.z = Math.PI / 4;
      irisGroup.add(glintMesh);

      // 4c. Recessed Mechanical Blink Eyelid Shutter (closes when clicked)
      const eyelidGeo = new THREE.BoxGeometry(0.92, 0.24, 0.02);
      const eyelidMat = retroMat(0x2a183d, { roughness: 0.60 });
      const upperLid = new THREE.Mesh(eyelidGeo, eyelidMat);
      upperLid.position.set(0, 0.26, 0.068);
      upperLid.scale.y = 0.01;
      eyeSocketGroup.add(upperLid);

      return {
        key: 'obj_book',
        kind: 'eye',
        root,
        chassis,
        irisGroup,
        irisMat,
        upperLid,
        basePos: new THREE.Vector3(-1.82, -0.58, 0.12),
        baseRot: new THREE.Euler(0.06, 0.24, 0.05)
      };
    }

    // =========================================================================
    // 6. TILE C: TAPE / CASSETTE TILE (RECESSED SHELL + DUAL ROTATING REELS)
    // =========================================================================

    function buildTapeTile() {
      const chassis = createHexTileChassis({
        seed: 4.1,
        accentColor: PALETTE.mauveAccent,
        edgeColor: PALETTE.edgeLilac,
        rimColor: 0x45475a,
        bodyColor: 0x262638,
        grooveEmissive: 0x2b1347
      });

      const { root, depthContainer, seed } = chassis;

      // --- LAYER 2: Recessed Faceplate with Classic Cassette Shell Cutout ---
      const plateShape = createHexContour(0.83, false, seed, 0.015);
      // Generous chamfered cassette cutout well inside the hex apothem
      plateShape.holes.push(createChamferRect(0, 0.0, 1.02, 0.66, 0.055, true));

      const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.09,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.015,
        bevelThickness: 0.016
      });
      plateGeo.translate(0, 0, 0.02);

      const plateMesh = new THREE.Mesh(plateGeo, retroMat(PALETTE.recessPlate, { roughness: 0.72 }));
      addRetroEdges(plateMesh, PALETTE.edgeLilac, 0.45, 25);
      depthContainer.add(plateMesh);

      // --- LAYER 4: Recessed Cassette Body, Label Grooves & Dual Rotating Spools ---
      const tapeGroup = new THREE.Group();
      tapeGroup.position.set(0, 0, 0.02);
      depthContainer.add(tapeGroup);

      // 4a. Recessed Cassette Face Frame (sits deeply inside Layer 2 cavity)
      // Contains two cutout cavities: the top label trough & central reel window!
      const shellShape = createChamferRect(0, 0, 0.96, 0.60, 0.04, false);
      // Top recessed label strip ("SIDE A · MOM" groove)
      shellShape.holes.push(createChamferRect(0, 0.17, 0.80, 0.125, 0.02, true));
      // Central dual-reel viewing window cutout
      shellShape.holes.push(createChamferRect(0, -0.025, 0.68, 0.175, 0.03, true));

      const shellGeo = new THREE.ExtrudeGeometry(shellShape, {
        depth: 0.048,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.008,
        bevelThickness: 0.008
      });
      const shellMat = retroMat(0x1b1029, { roughness: 0.52, metalness: 0.26 });
      const shellMesh = new THREE.Mesh(shellGeo, shellMat);
      addRetroEdges(shellMesh, PALETTE.edgeLilac, 0.62, 24);
      tapeGroup.add(shellMesh);

      // 4b. Recessed Label Accent Strip inside the top label trough (Bell's pink-lilac)
      const labelStripGeo = new THREE.BoxGeometry(0.74, 0.055, 0.018);
      const labelStripMat = retroMat(PALETTE.pinkAccent, {
        emissive: 0x611944,
        emissiveIntensity: 0.48,
        roughness: 0.42
      });
      const labelStrip = new THREE.Mesh(labelStripGeo, labelStripMat);
      labelStrip.position.set(0, 0.17, 0.016);
      tapeGroup.add(labelStrip);

      // Tiny recessed Cyan "SIDE A" indicator pip on left of label strip
      const sidePipGeo = new THREE.BoxGeometry(0.11, 0.032, 0.024);
      const sidePipMesh = new THREE.Mesh(sidePipGeo, retroMat(PALETTE.cyanAccent, {
        emissive: PALETTE.cyanAccent,
        emissiveIntensity: 0.5
      }));
      sidePipMesh.position.set(-0.27, 0.17, 0.022);
      tapeGroup.add(sidePipMesh);

      // 4c. Bottom Signature Cassette Trapezoidal Bridge (with 2 recessed pin wells)
      const trapShape = new THREE.Shape();
      trapShape.moveTo(-0.30, -0.295);
      trapShape.lineTo(0.30, -0.295);
      trapShape.lineTo(0.24, -0.175);
      trapShape.lineTo(-0.24, -0.175);
      trapShape.closePath();
      // Recessed capstan pin holes
      trapShape.holes.push(createPolyContour(-0.14, -0.24, 0.028, 6, true));
      trapShape.holes.push(createPolyContour(0.14, -0.24, 0.028, 6, true));

      const trapGeo = new THREE.ExtrudeGeometry(trapShape, {
        depth: 0.018,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.006,
        bevelThickness: 0.006
      });
      const trapMesh = new THREE.Mesh(trapGeo, retroMat(0x301e4a, { roughness: 0.56 }));
      trapMesh.position.z = 0.048;
      addRetroEdges(trapMesh, PALETTE.edgeLilac, 0.52, 25);
      tapeGroup.add(trapMesh);

      // 4d. Dual Rotating 6-Tooth Low-Poly Tape Reels inside the central carved window
      function createReelSpool() {
        const reel = new THREE.Group();

        // Outer magnetic tape pack ring
        const packShape = createPolyContour(0, 0, 0.115, 12, false);
        packShape.holes.push(createPolyContour(0, 0, 0.072, 6, true));
        const packGeo = new THREE.ExtrudeGeometry(packShape, { depth: 0.018, bevelEnabled: false });
        const packMesh = new THREE.Mesh(packGeo, retroMat(0x140a1f, { roughness: 0.72 }));
        reel.add(packMesh);

        // Cream-lavender notched spool hub
        const hubShape = createPolyContour(0, 0, 0.074, 6, false);
        hubShape.holes.push(createPolyContour(0, 0, 0.032, 6, true));
        const hubGeo = new THREE.ExtrudeGeometry(hubShape, {
          depth: 0.028,
          bevelEnabled: true,
          bevelSegments: 1,
          bevelSize: 0.004,
          bevelThickness: 0.004
        });
        const hubMesh = new THREE.Mesh(hubGeo, retroMat(PALETTE.creamWhite, {
          emissive: 0x3b2359,
          emissiveIntensity: 0.35,
          roughness: 0.45
        }));
        reel.add(hubMesh);

        // 3 radial gear teeth inside the hub so rotation is unmistakable!
        const toothGeo = new THREE.BoxGeometry(0.024, 0.014, 0.028);
        const toothMat = retroMat(PALETTE.pinkAccent, {
          emissive: PALETTE.pinkAccent,
          emissiveIntensity: 0.62
        });
        for (let i = 0; i < 3; i++) {
          const angle = (i * Math.PI * 2) / 3;
          const tooth = new THREE.Mesh(toothGeo, toothMat);
          tooth.position.set(Math.cos(angle) * 0.038, Math.sin(angle) * 0.038, 0.016);
          tooth.rotation.z = angle;
          reel.add(tooth);
        }

        return reel;
      }

      const leftReel = createReelSpool();
      leftReel.position.set(-0.20, -0.025, 0.014);
      tapeGroup.add(leftReel);

      const rightReel = createReelSpool();
      rightReel.position.set(0.20, -0.025, 0.014);
      rightReel.rotation.z = 0.5;
      tapeGroup.add(rightReel);

      // Subtle glowing magnetic tape bridge connecting the two spools inside the window
      const bridgeGeo = new THREE.BoxGeometry(0.20, 0.032, 0.014);
      const bridgeMat = retroMat(PALETTE.cyanAccent, {
        emissive: PALETTE.cyanAccent,
        emissiveIntensity: 0.25,
        roughness: 0.4
      });
      const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
      bridgeMesh.position.set(0, -0.025, 0.012);
      tapeGroup.add(bridgeMesh);

      return {
        key: 'obj_cassette',
        kind: 'tape',
        root,
        chassis,
        leftReel,
        rightReel,
        bridgeMat,
        basePos: new THREE.Vector3(1.10, -0.58, 0.08),
        baseRot: new THREE.Euler(0.06, -0.18, -0.04)
      };

    }

    function buildDrillPips() {
      const group = new THREE.Group();
      group.position.set(-3.60, 1.35, 0.20);
      group.visible = false;
      const pips = [];
      for (let i = 0; i < 3; i += 1) {
        const mat = new THREE.MeshBasicMaterial({ color: 0x241633, toneMapped: false });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.045, 6), mat);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set((i - 1) * 0.30, 0, 0);
        addRetroEdges(mesh, PALETTE.edgeLilac, 0.78, 24);
        group.add(mesh);
        const glowMat = new THREE.MeshBasicMaterial({
          color: PALETTE.roseAccent, transparent: true, opacity: 0.9, toneMapped: false
        });
        const glow = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.017, 4, 6), glowMat);
        glow.rotation.z = Math.PI / 6;
        glow.position.copy(mesh.position);
        glow.visible = false;
        group.add(glow);
        pips.push({ mesh, mat, glow, glowMat });
      }

      const label = createFloatingPixelPlaque(1.70, 0.36, 440, 94);
      label.mesh.position.set(0, -0.34, 0.04);
      label.mesh.visible = false;
      group.add(label.mesh);
      let labelStep = -1;
      function paintLabel(step) {
        const { ctx, w, h } = beginInfoCanvas(label);
        const { texture } = label;
        ctx.fillStyle = 'rgba(10, 6, 18, 0.92)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#c58fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, w - 4, h - 4);
        // A single calibrated line reads cleanly on the narrow dock and at
        // the 900 x 620 minimum; the old two-column plaque collided at the
        // larger type floor.
        const drillLabel = 'DRILL';
        const stepLabel = '  STEP ' + (step + 1) + ' / 3';
        ctx.font = hudLabelFont(46);
        const drillW = ctx.measureText(drillLabel).width;
        ctx.font = hudValueFont(58);
        const stepW = ctx.measureText(stepLabel).width;
        const totalW = drillW + stepW;
        let labelX = Math.max(14, (w - totalW) / 2);
        ctx.font = hudLabelFont(46);
        ctx.fillStyle = '#ff85bc';
        ctx.fillText(drillLabel, labelX, 60);
        ctx.font = hudValueFont(58);
        ctx.fillStyle = '#faf2ff';
        ctx.fillText(stepLabel, labelX + drillW, 64);
        texture.needsUpdate = true;
      }
      return {
        group,
        update(data, time) {
          const active = !!(data && data.drillActive);
          group.visible = active;
          label.mesh.visible = active;
          pips.forEach((pip) => {
            pip.mesh.visible = active;
            if (!active) {
              pip.mesh.scale.setScalar(0.0001);
              pip.glow.visible = false;
            }
          });
          if (!active) return;
          const step = Math.max(0, Math.min(3, Number(data.drillStep) || 0));
          if (step !== labelStep) {
            paintLabel(step);
            labelStep = step;
          }
          pips.forEach((pip, index) => {
            const done = index < step;
            const current = index === step;
            const color = done ? PALETTE.cyanAccent : (current ? PALETTE.roseAccent : 0x3a2448);
            pip.mat.color.setHex(color);
            pip.mesh.rotation.z = current ? Math.sin(time * 2.6) * 0.12 : 0;
            pip.mesh.scale.setScalar(current ? 1.12 : 1);
            pip.glow.visible = current;
            pip.glow.scale.setScalar(current ? 1.05 + Math.sin(time * 3.4) * 0.08 : 1);
          });
        }
      };
    }

    function createFloatingPixelPlaque(width, height, canvasW = 320, canvasH = 72, textScale = 2) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(canvasW * textScale);
      canvas.height = Math.round(canvasH * textScale);
      const ctx = canvas.getContext('2d');
      const texture = new THREE.CanvasTexture(canvas);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = 4;
      texture.encoding = THREE.sRGBEncoding;

      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
      return { mesh, canvas, ctx, texture, textW: canvasW, textH: canvasH, textScale };
    }

    /**
     * Reusable builder for chunky beveled low-poly 3D HUD Tablets matching the
     * exact recessed visual language of the floating hex tiles:
     *   - Layer 0: Chamfered dark-lilac backing slab
     *   - Layer 1: Raised bright-lilac faceted outer bezel frame with EdgesGeometry
     *   - Layer 2: Deeply recessed obsidian screen well with projected CanvasTexture
     */
    function createRecessed3DTablet({
      width,
      height,
      chamfer = 0.12,
      rimThickness = 0.085,
      depth = 0.14,
      canvasW = 640,
      canvasH = 260,
      textScale = 2,
      rimColor = 0x7d58b0,
      bodyColor = 0x3b205e,
      edgeColor = PALETTE.edgeLilac
    }) {
      const root = new THREE.Group();
      const depthContainer = new THREE.Group();
      root.add(depthContainer);

      // Layer 0: Chunky beveled backing tablet
      const slabShape = createChamferRect(0, 0, width, height, chamfer, false);
      const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
        depth: depth,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.042,
        bevelThickness: 0.048
      });
      slabGeo.translate(0, 0, -depth - 0.02);
      const slabMesh = new THREE.Mesh(slabGeo, retroMat(bodyColor, { roughness: 0.68, metalness: 0.16 }));
      addRetroEdges(slabMesh, edgeColor, 0.36, 24);
      root.add(slabMesh);

      // Layer 1: Raised faceted outer bezel frame (creates the recessed well!)
      const innerW = width - rimThickness * 2;
      const innerH = height - rimThickness * 2;
      const rimShape = createChamferRect(0, 0, width, height, chamfer, false);
      rimShape.holes.push(createChamferRect(0, 0, innerW, innerH, chamfer * 0.6, true));

      const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
        depth: 0.10,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.022,
        bevelThickness: 0.024
      });
      rimGeo.translate(0, 0, 0.0);
      const rimMesh = new THREE.Mesh(rimGeo, retroMat(rimColor, { roughness: 0.52, metalness: 0.2 }));
      addRetroEdges(rimMesh, edgeColor, 0.68, 22);
      depthContainer.add(rimMesh);

      // Layer 2: Recessed dark Bell-CRT display backing + crisp projected CanvasTexture screen
      const screenBackGeo = new THREE.PlaneGeometry(innerW + 0.04, innerH + 0.04);
      const screenBack = new THREE.Mesh(screenBackGeo, retroMat(0x12081c, { roughness: 0.92 }));
      screenBack.position.z = 0.108;
      root.add(screenBack);

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(canvasW * textScale);
      canvas.height = Math.round(canvasH * textScale);
      const ctx = canvas.getContext('2d');

      const texture = new THREE.CanvasTexture(canvas);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = 4;
      texture.encoding = THREE.sRGBEncoding;

      const screenMat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: false
      });
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), screenMat);
      // Sit the screen on the front face of the bezel. The reference tablet
      // is recessed, but the bezel casting is intentionally low-poly and a
      // sub-pixel z offset inside the hole can disappear on the HUD camera.
      // A front-mounted dark well keeps the telemetry readable at every size.
      screenMesh.position.z = 0.116;
      screenMesh.renderOrder = 5;
      root.add(screenMesh);

      return { root, depthContainer, canvas, ctx, texture, innerW, innerH, textW: canvasW, textH: canvasH, textScale };
    }

    /**
     * Builds the Top-Left 3D Recessed Voice Telemetry Panel (+ VOICE / PITCH / RESONANCE / WEIGHT / TAKE).
     */

    /* ---------------------------------------------------------------------
       Panels, plaques and the camera-space mounting.
    --------------------------------------------------------------------- */

    function attachTileLabel(tile, title, colorHex) {
      const plaque = createFloatingPixelPlaque(2.30, 0.85, 460, 170);
      plaque.mesh.position.set(0, -1.48, 0.16);
      plaque.mesh.visible = false;
      tile.root.add(plaque.mesh);
      tile.labelPlaque = plaque;
      tile.labelTitle = title;
      tile.labelColor = colorHex;
      drawTileLabel(tile, 'READY');
    }

    function drawTileLabel(tile, subtitle) {
      if (!tile.labelPlaque) return;
      const { ctx, w, h } = beginInfoCanvas(tile.labelPlaque);
      const { texture } = tile.labelPlaque;

      // A small recessed plaque plate makes the hover-only copy legible over
      // the parlor's wallpaper without becoming a permanent HUD label.
      const x = 8, y = 4, pw = w - 16, ph = h - 8, c = 8;
      ctx.beginPath();
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + pw - c, y);
      ctx.lineTo(x + pw, y + c);
      ctx.lineTo(x + pw, y + ph - c);
      ctx.lineTo(x + pw - c, y + ph);
      ctx.lineTo(x + c, y + ph);
      ctx.lineTo(x, y + ph - c);
      ctx.lineTo(x, y + c);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10, 6, 18, 0.86)';
      ctx.fill();
      ctx.strokeStyle = tile.labelColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x + 3, y + 3, pw - 6, 1);

      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(255, 133, 188, 0.34)';
      ctx.shadowBlur = 6;
      ctx.font = hudLabelFont(70);
      ctx.fillStyle = tile.labelColor;
      ctx.fillText(tile.labelTitle, w / 2, 75);
      ctx.shadowBlur = 0;
      ctx.font = hudValueFont(70);
      ctx.fillStyle = /REC|PLAY/i.test(subtitle) ? '#ff5fa8' : '#c9a6e8';
      ctx.fillText(subtitle, w / 2, 150);
      ctx.textAlign = 'left';
      texture.needsUpdate = true;
    }

    function buildVoicePanel() {
      const panel = createRecessed3DTablet({
        width: 2.95, height: 1.12, chamfer: 0.09, rimThickness: 0.072,
        canvasW: 660, canvasH: 256, rimColor: 0x45475a,
        bodyColor: 0x262638, edgeColor: PALETTE.edgePink
      });
      panel.basePos = new THREE.Vector3(-3.60, 2.02, 0.20);
      panel.baseRot = new THREE.Euler(0.04, 0.14, 0.0);
      panel.root.position.copy(panel.basePos);
      panel.root.rotation.copy(panel.baseRot);
      return panel;
    }

    function drawVoicePanel(panel, data) {
      if (!panel || !data) return;
      const { ctx, w, h } = beginInfoCanvas(panel);
      const { texture } = panel;
      const recording = data.phase === 'recording';
      const playing = data.playing;
      const status = recording ? '● REC LIVE' : (playing ? '▶ SIDE A' : 'NO TAKE');

      ctx.fillStyle = '#140a1f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255, 133, 188, 0.045)';
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(18, 13, w - 36, 1);

      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#ff85bc';
      ctx.shadowColor = 'rgba(255, 92, 177, 0.42)';
      ctx.shadowBlur = 7;
      ctx.fillText('+ VOICE', 24, 43);
      ctx.shadowBlur = 0;
      ctx.font = hudLabelFont(44);
      ctx.fillStyle = recording ? '#ff5fa8' : '#72fae0';
      const sw = ctx.measureText(status).width;
      ctx.fillText(status, w - sw - 24, 42);

      ctx.fillStyle = '#381e54';
      ctx.fillRect(22, 58, w - 44, 3);

      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#c58fff';
      ctx.fillText('PITCH', 24, 88);
      ctx.font = hudValueFont(42);
      ctx.fillStyle = '#faf2ff';
      ctx.fillText(data.pitch || '-- Hz', 24, 134);

      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#c58fff';
      ctx.fillText('WEIGHT', 24, 172);
      const active = recording
        ? Math.max(1, Math.min(6, Math.round((data.rms || 0.04) * 18) + 1))
        : (playing ? 4 : 0);
      for (let i = 0; i < 6; i++) {
        const bx = 24 + i * 24;
        const bh = 16 + i * 6;
        const by = 232 - bh;
        ctx.fillStyle = i < active ? (i > 3 ? '#ff5fa8' : '#ff85bc') : '#221033';
        ctx.fillRect(bx, by, 16, bh);
        ctx.strokeStyle = i < active ? '#ffd6ec' : '#5e346e';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, 16, bh);
      }

      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#c58fff';
      ctx.fillText(data.resLabel || 'RESONANCE', 328, 88);
      ctx.font = hudValueFont(48);
      ctx.fillStyle = '#faf2ff';
      ctx.fillText(data.res || '-- Hz', 328, 134);

      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#c58fff';
      ctx.fillText('TAKE', 328, 172);
      ctx.font = hudValueFont(58);
      ctx.fillStyle = recording ? '#ff85bc' : '#faf2ff';
      ctx.shadowColor = 'rgba(255, 92, 177, 0.34)';
      ctx.shadowBlur = 5;
      ctx.fillText(data.take || '0:00', 328, 235);
      ctx.shadowBlur = 0;

      texture.needsUpdate = true;
    }

    function buildMissionHeader() {
      const panel = createRecessed3DTablet({
        width: 2.95, height: 1.12, chamfer: 0.09, rimThickness: 0.072,
        canvasW: 660, canvasH: 256, rimColor: 0x45475a,
        bodyColor: 0x262638, edgeColor: PALETTE.edgeLilac
      });
      panel.basePos = new THREE.Vector3(3.60, 2.02, 0.20);
      panel.baseRot = new THREE.Euler(0.04, -0.14, 0.0);
      panel.root.position.copy(panel.basePos);
      panel.root.rotation.copy(panel.baseRot);
      return panel;
    }

    function drawMissionHeader(panel, data) {
      if (!panel || !data) return;
      const { ctx, w, h } = beginInfoCanvas(panel);
      const { texture } = panel;
      ctx.fillStyle = '#140a1f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255, 133, 188, 0.045)';
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(18, 13, w - 36, 1);

      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#d5a8ff';
      ctx.fillText(`UNIT ${data.unit} / ${data.unitCount}`, 24, 42);
      ctx.font = hudValueFont(42);
      ctx.fillStyle = '#72fae0';
      const progress = `${data.done} / ${data.count}`;
      const pw = ctx.measureText(progress).width;
      ctx.fillText(progress, w - pw - 24, 43);

      ctx.font = hudValueFont(48);
      ctx.fillStyle = '#faf2ff';
      ctx.shadowColor = 'rgba(255, 92, 177, 0.30)';
      ctx.shadowBlur = 6;
      ctx.fillText(data.title || 'FOUNDATION', 22, 114);
      ctx.shadowBlur = 0;

      for (let i = 0; i < data.unitCount; i++) {
        ctx.fillStyle = i === data.unit - 1 ? '#ff85bc' : '#3a2052';
        ctx.fillRect(w - 104 + i * 28, 92, 14, 14);
      }

      ctx.fillStyle = '#381e54';
      ctx.fillRect(22, 142, w - 44, 3);

      ctx.font = hudValueFont(48);
      ctx.fillStyle = '#ff85bc';
      ctx.fillText(`+ ${data.xp || 0} XP`, 24, 205);
      ctx.font = hudLabelFont(44);
      ctx.fillStyle = '#c58fff';
      ctx.fillText('REST', 252, 203);
      const rest = Math.max(0, Math.min(2, Number(data.rest) || 0));
      for (let i = 0; i < 2; i += 1) {
        const px = 366 + i * 22;
        ctx.fillStyle = i < rest ? '#72fae0' : '#2a163a';
        ctx.fillRect(px, 187, 13, 13);
        ctx.strokeStyle = i < rest ? '#b6fff2' : '#5b2e74';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px, 187, 13, 13);
      }
      ctx.font = hudValueFont(48);
      ctx.fillStyle = '#faf2ff';
      ctx.fillText(`+ ${data.days || 0} DAYS`, 462, 205);
      texture.needsUpdate = true;
    }

    function buildLessonBanner() {
      const banner = createRecessed3DTablet({
        width: 2.92, height: 0.42, chamfer: 0.055, rimThickness: 0.048,
        depth: 0.08, canvasW: 660, canvasH: 104,
        rimColor: 0x45475a, bodyColor: 0x262638, edgeColor: PALETTE.edgePink
      });
      banner.basePos = new THREE.Vector3(3.60, 1.20, 0.22);
      banner.baseRot = new THREE.Euler(0.03, -0.14, 0.0);
      banner.root.position.copy(banner.basePos);
      banner.root.rotation.copy(banner.baseRot);
      return banner;
    }

    function drawLessonBanner(banner, data) {
      if (!banner || !data) return;
      const { ctx, w, h } = beginInfoCanvas(banner);
      const { texture } = banner;
      ctx.fillStyle = '#140a1f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255, 133, 188, 0.045)';
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);

      const complete = !!data.complete;
      const state = complete ? 'COMPLETE' : (data.lessonState || 'CURRENT');
      ctx.font = hudLabelFont(44);
      ctx.fillStyle = complete ? '#72fae0' : '#ff85bc';
      ctx.fillText(complete ? '+ PATH CLEAR' : '> ' + state, 22, 62);

      ctx.font = hudValueFont(42);
      ctx.fillStyle = '#faf2ff';
      const title = String(complete ? 'ALL NODES CLEARED' : (data.lesson || 'VOICE PATH')).toUpperCase();
      ctx.fillText(title, 280, 64);

      if (!complete) {
        const count = `${data.node || 1} / ${data.total || 19}`;
        ctx.font = hudValueFont(42);
        ctx.fillStyle = '#c58fff';
        const tw = ctx.measureText(count).width;
        ctx.fillText(count, w - tw - 22, 63);
      }
      texture.needsUpdate = true;
    }

    function buildPathToggle(makeInteractive) {
      const button = createRecessed3DTablet({
        width: 0.74, height: 0.46, chamfer: 0.065, rimThickness: 0.05,
        depth: 0.08, canvasW: 180, canvasH: 112,
        rimColor: 0x45475a, bodyColor: 0x262638, edgeColor: PALETTE.edgeLilac
      });
      button.root.position.set(1.66, 2.02, 0.24);
      button.root.rotation.set(0.03, 0.16, 0);
      button.paint = (collapsed) => {
        const { ctx, w, h } = beginInfoCanvas(button);
        const { texture } = button;
        ctx.fillStyle = '#140a1f';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255, 133, 188, 0.05)';
        for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
        ctx.textAlign = 'center';
        ctx.font = hudValueFont(66);
        ctx.fillStyle = '#ff85bc';
        ctx.fillText(collapsed ? '>' : '<', w / 2, 70);
        ctx.font = hudLabelFont(44);
        ctx.fillStyle = '#d5a8ff';
        ctx.fillText(collapsed ? 'OPEN' : 'FOLD', w / 2, 97);
        ctx.textAlign = 'left';
        texture.needsUpdate = true;
      };
      button.paint(false);
      const hit = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.60),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
      );
      hit.position.z = 0.20;
      hit.userData.sculpt = true;
      makeInteractive(hit, 'path_toggle');
      button.root.add(hit);
      button.hit = hit;
      return button;
    }

    function polyFromCoords(coords, isPath = true) {
      const pts = coords.map(([x, y]) => new THREE.Vector2(x, y));
      if (isPath) pts.reverse();
      const contour = isPath ? new THREE.Path() : new THREE.Shape();
      contour.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) contour.lineTo(pts[i].x, pts[i].y);
      contour.closePath();
      return contour;
    }

    /**
     * Returns mathematically clean, non-self-intersecting CCW polygon contours
     * for recessed bold retro glyphs ('1'..'6' and '>'), plus optional inner
     * counter islands (for '4' and '6') rendered at exact Layer-2 depth!
     */
    function getGlyphSpec(symbol) {
      const specs = {
        '1': {
          outer: [
            [-0.18, -0.32], [0.20, -0.32], [0.20, -0.19], [0.07, -0.19],
            [0.07, 0.32], [-0.07, 0.32], [-0.20, 0.18], [-0.12, 0.08],
            [-0.05, 0.15], [-0.05, -0.19], [-0.18, -0.19]
          ],
          islands: []
        },
        '2': {
          outer: [
            [-0.22, -0.32], [0.22, -0.32], [0.22, -0.19], [-0.05, -0.19],
            [0.22, 0.04], [0.22, 0.24], [0.13, 0.32], [-0.15, 0.32],
            [-0.22, 0.23], [-0.22, 0.11], [-0.09, 0.11], [-0.09, 0.19],
            [0.08, 0.19], [0.08, 0.08], [-0.22, -0.16]
          ],
          islands: []
        },
        '3': {
          outer: [
            [-0.21, -0.23], [-0.13, -0.32], [0.14, -0.32], [0.22, -0.23],
            [0.22, -0.05], [0.14, 0.00], [0.22, 0.05], [0.22, 0.23],
            [0.14, 0.32], [-0.13, 0.32], [-0.21, 0.23], [-0.21, 0.13],
            [-0.08, 0.13], [-0.08, 0.19], [0.08, 0.19], [0.08, 0.06],
            [-0.08, 0.06], [-0.08, -0.06], [0.08, -0.06], [0.08, -0.19],
            [-0.08, -0.19], [-0.08, -0.13], [-0.21, -0.13]
          ],
          islands: []
        },
        '4': {
          outer: [
            [0.04, -0.32], [0.18, -0.32], [0.18, -0.15], [0.25, -0.15],
            [0.25, -0.02], [0.18, -0.02], [0.18, 0.32], [0.02, 0.32],
            [-0.24, -0.02], [-0.24, -0.15], [0.04, -0.15]
          ],
          islands: [
            [[-0.09, -0.02], [0.04, -0.02], [0.04, 0.14]]
          ]
        },
        '5': {
          outer: [
            [-0.21, -0.23], [-0.13, -0.32], [0.13, -0.32], [0.22, -0.22],
            [0.22, 0.01], [0.13, 0.08], [-0.08, 0.08], [-0.08, 0.19],
            [0.20, 0.19], [0.20, 0.32], [-0.21, 0.32], [-0.21, -0.04],
            [0.08, -0.04], [0.08, -0.19], [-0.08, -0.19], [-0.08, -0.13],
            [-0.21, -0.13]
          ],
          islands: []
        },
        '6': {
          outer: [
            [-0.13, -0.32], [0.13, -0.32], [0.22, -0.22], [0.22, 0.00],
            [0.13, 0.08], [-0.08, 0.08], [-0.08, 0.19], [0.17, 0.19],
            [0.17, 0.32], [-0.13, 0.32], [-0.22, 0.22], [-0.22, -0.22]
          ],
          islands: [
            [[-0.08, -0.19], [0.08, -0.19], [0.08, -0.04], [-0.08, -0.04]]
          ]
        },
        '7': {
          outer: [
            [-0.22, 0.32], [0.22, 0.32], [0.22, 0.18],
            [0.00, 0.18], [-0.16, -0.32], [-0.03, -0.32],
            [0.10, 0.06], [0.22, 0.06]
          ],
          islands: []
        },
        '>': {
          outer: [
            [-0.16, -0.28], [-0.02, -0.28], [0.20, 0.00],
            [-0.02, 0.28], [-0.16, 0.28], [0.06, 0.00]
          ],
          islands: []
        }
      };
      return specs[String(symbol)] || specs['1'];
    }

    /**
     * Builds an individual Mission Path Hex Tile with true 3D recessed glyph
     * engravings ('1'..'6' or '>') matching the exact layered bevel architecture
     * of the Record, Eye, and Tape tiles.
     */
    function buildMissionGlyphTile(symbol, index, basePos, baseRot, tileScale = 0.38) {
      const chassis = createHexTileChassis({
        seed: 5.2 + index * 1.37,
        accentColor: index === 0 ? PALETTE.roseAccent : PALETTE.mauveAccent,
        edgeColor: index === 0 ? PALETTE.edgePink : PALETTE.edgeLilac,
        rimColor: 0x45475a,
        bodyColor: 0x262638,
        grooveEmissive: index === 0 ? 0x521238 : 0x24103d
      });

      const { root, depthContainer, seed } = chassis;
      const spec = getGlyphSpec(symbol);

      // --- LAYER 2: Recessed Faceplate with Carved 3D Glyph Cutout ---
      const plateShape = createHexContour(0.83, false, seed, 0.015);
      plateShape.holes.push(polyFromCoords(spec.outer, true));

      // Subtle decorative engraved corner notch on each mission tile for high-craft detail
      if (symbol !== '>') {
        plateShape.holes.push(createPolyContour(-0.44, -0.34, 0.055, 4, true, Math.PI / 4));
      }

      const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
        depth: 0.09,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.015,
        bevelThickness: 0.016
      });
      plateGeo.translate(0, 0, 0.02);

      const plateMat = retroMat(0x1e1e2e, { roughness: 0.64 });
      const plateMesh = new THREE.Mesh(plateGeo, plateMat);
      addRetroEdges(plateMesh, PALETTE.edgeLilac, 0.55, 25);
      depthContainer.add(plateMesh);

      // Add any inner counter islands (e.g. inside '4' and '6') at identical Layer-2 depth
      spec.islands.forEach((islandCoords) => {
        const islandGeo = new THREE.ExtrudeGeometry(polyFromCoords(islandCoords, false), {
          depth: 0.09,
          bevelEnabled: true,
          bevelSegments: 1,
          bevelSize: 0.012,
          bevelThickness: 0.014
        });
        islandGeo.translate(0, 0, 0.02);
        const islandMesh = new THREE.Mesh(islandGeo, plateMat);
        addRetroEdges(islandMesh, PALETTE.edgeLilac, 0.5, 25);
        depthContainer.add(islandMesh);
      });

      // Recessed luminous glyph backing plate inside the deep channel (Bell's interior glow!)
      const inlayGeo = new THREE.ExtrudeGeometry(polyFromCoords(spec.outer, false), {
        depth: 0.018,
        bevelEnabled: false
      });
      inlayGeo.translate(0, 0, 0.012);
      const inlayMat = retroMat(0x160b24, {
        emissive: index === 0 ? PALETTE.pinkAccent : PALETTE.mauveAccent,
        emissiveIntensity: index === 0 ? 0.88 : 0.56,
        roughness: 0.42
      });
      const inlayMesh = new THREE.Mesh(inlayGeo, inlayMat);
      depthContainer.add(inlayMesh);

      root.scale.setScalar(tileScale);
      root.position.copy(basePos);
      root.rotation.copy(baseRot);

      return {
        key: symbol === '>' ? 'unitNext' : `mission_${index}`,
        missionIndex: index,
        symbol,
        root,
        chassis,
        plateMat,
        inlayMat,
        basePos: basePos.clone(),
        baseRot: baseRot.clone(),
        hoverAmount: 0
      };
    }

    /**
     * Constructs the complete 6-node S-curve Foundation Mission Path on the right side,
     * with mathematically verified node spacing (zero overlap, clear of Header & Dialogue Box),
     * glowing 3D stepping beads, the selection chevron, '>' hex button, and docked 3D banner.
     */


    function buildMissionPath(makeInteractive) {
      // The app's path has seven authored nodes in its middle unit, so the
      // new mission rack carries seven slots but shows only the current unit.
      // Positions are camera-space coordinates inside the sculpt group.
      const layout = [
        { pos: new THREE.Vector3(2.15, 0.62, 0.24), rot: new THREE.Euler( 0.03, -0.14, -0.02) },
        { pos: new THREE.Vector3(3.05, 0.56, 0.20), rot: new THREE.Euler( 0.03, -0.16,  0.03) },
        { pos: new THREE.Vector3(3.95, 0.50, 0.26), rot: new THREE.Euler( 0.02, -0.20, -0.03) },
        { pos: new THREE.Vector3(4.85, 0.44, 0.22), rot: new THREE.Euler(-0.02, -0.16,  0.02) },
        { pos: new THREE.Vector3(2.60, 0.18, 0.26), rot: new THREE.Euler(-0.03, -0.14, -0.02) },
        { pos: new THREE.Vector3(3.50, 0.12, 0.20), rot: new THREE.Euler(-0.04, -0.17,  0.02) },
        { pos: new THREE.Vector3(4.40, 0.06, 0.24), rot: new THREE.Euler(-0.04, -0.18, -0.02) }
      ];

      const root = new THREE.Group();
      const nodes = [];
      const hits = [];
      const links = [];

      layout.forEach((cfg, index) => {
        const symbol = String(index + 1);
        const node = buildMissionGlyphTile(symbol, index, cfg.pos, cfg.rot, 0.26);
        node.key = 'path_node_' + index;
        node.root.scale.setScalar(0.26);
        root.add(node.root);
        nodes.push(node);

        const hit = new THREE.Mesh(
          new THREE.PlaneGeometry(1.12, 1.12),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        hit.position.set(0, 0, 0.30);
        hit.userData.sculpt = true;
        makeInteractive(hit, node.key);
        node.root.add(hit);
        hits.push(hit);
      });

      const activeRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.018, 4, 16),
        new THREE.MeshBasicMaterial({ color: 0xff5fa8, transparent: true, opacity: 0.82, depthWrite: false })
      );
      activeRing.renderOrder = 3;
      activeRing.visible = false;
      root.add(activeRing);

      for (let i = 0; i < nodes.length - 1; i += 1) {
        const a = layout[i].pos;
        const b = layout[i + 1].pos;
        const geo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(a.x, a.y, a.z + 0.01),
          new THREE.Vector3(b.x, b.y, b.z + 0.01)
        ]);
        const linkMat = new THREE.LineBasicMaterial({
          color: 0xff85bc, transparent: true, opacity: 0.55, depthWrite: false
        });
        const line = new THREE.Line(geo, linkMat);
        line.renderOrder = 2;
        root.add(line);
        links.push({ line, mat: linkMat });
      }

      return {
        root, nodes, hits, links,
        update(data, time, hoverKey) {
          const states = data && data.pathStates ? data.pathStates : [];
          nodes.forEach((node, index) => {
            const state = states[index];
            const visible = !!state;
            node.root.visible = visible;
            if (!visible) return;
            const current = state.state === 'current';
            const done = state.state === 'done';
            const hovered = hoverKey === 'path_node_' + index;
            const active = current || hovered;
            node.root.position.y = node.basePos.y + (active ? 0.035 : 0) + Math.sin(time * 1.4 + index) * 0.007;
            node.root.scale.setScalar(0.26 * (active ? 1.08 : 1));
            node.inlayMat.emissive.setHex(done ? PALETTE.cyanAccent : (active ? PALETTE.roseAccent : PALETTE.mauveAccent));
            node.inlayMat.emissiveIntensity = done ? 0.94 : (active ? 0.92 : 0.40);
            node.plateMat.color.setHex(done ? 0x233a46 : (active ? 0x3c2039 : 0x1e1e2e));
            node.chassis.rimMat.color.setHex(done ? 0x72fae0 : (active ? 0xff85bc : 0x45475a));
          });
          links.forEach((link, index) => {
            const a = states[index];
            const b = states[index + 1];
            const reached = !!(b && b.state === 'done');
            link.line.visible = !!(a && b);
            link.mat.color.setHex(reached ? 0x72fae0 : 0xff85bc);
            link.mat.opacity = reached ? 0.74 : 0.44;
          });
          const activeIndex = states.findIndex((state) => state && state.state === 'current');
          activeRing.visible = activeIndex >= 0;
          if (activeIndex >= 0 && layout[activeIndex]) {
            const p = layout[activeIndex].pos;
            activeRing.position.set(p.x, p.y, p.z + 0.06);
            activeRing.material.color.setHex(0xff5fa8);
            activeRing.rotation.z = time * 0.35;
            activeRing.scale.setScalar(0.96 + Math.sin(time * 2.2) * 0.04);
          }
        }
      };
    }


    const sculptUniforms = {
      time: { value: 0 },
      on: { value: 1 },
      res: { value: new THREE.Vector2(1024, 640) }
    };

    /**
     * A HUD-only shader pass. It shares Bell's chunky vertex snapping, then
     * adds a restrained fresnel rim and fine CRT scanline so the HUD reads as
     * a different physical material from the room and from Bell's plush body.
     */
    function sculptifyMaterial(material) {
      if (!material || !material.isMeshStandardMaterial || material.userData.sculptShader) return material;
      material.userData.sculptShader = true;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uSculptTime = sculptUniforms.time;
        shader.uniforms.uSculptOn = sculptUniforms.on;
        shader.uniforms.uSculptRes = sculptUniforms.res;
        shader.vertexShader = 'uniform float uSculptOn;\nuniform vec2 uSculptRes;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          [
            '#include <project_vertex>',
            'if (uSculptOn > 0.5 && gl_Position.w > 0.0001) {',
            '  vec2 sculptNdc = gl_Position.xy / gl_Position.w;',
            '  sculptNdc = floor(sculptNdc * uSculptRes + 0.5) / uSculptRes;',
            '  gl_Position.xy = sculptNdc * gl_Position.w;',
            '}'
          ].join('\n')
        );
        shader.fragmentShader = 'uniform float uSculptTime;\nuniform float uSculptOn;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(/\}\s*$/, [
          '  if (uSculptOn > 0.5) {',
          '    vec3 sculptN = normalize(normal);',
          '    vec3 sculptV = normalize(vViewPosition);',
          '    float sculptFres = pow(1.0 - clamp(dot(sculptN, sculptV), 0.0, 1.0), 2.25);',
          '    float sculptHue = 0.5 + 0.5 * sin(uSculptTime * 0.38);',
          '    vec3 sculptRim = mix(vec3(1.0, 0.42, 0.67), vec3(0.42, 1.0, 0.88), sculptHue);',
          '    gl_FragColor.rgb += sculptRim * sculptFres * 0.25;',
          '    float sculptLip = clamp(sculptN.y * 0.5 + 0.5, 0.0, 1.0);',
          '    gl_FragColor.rgb += vec3(0.10, 0.075, 0.12) * sculptLip * 0.10;',
          '    float sculptScan = 0.5 + 0.5 * sin(gl_FragCoord.y * 0.62 - uSculptTime * 1.15);',
          '    gl_FragColor.rgb *= 0.948 + sculptScan * 0.052;',
          '    vec2 sculptCell = floor(mod(gl_FragCoord.xy, 4.0));',
          '    float sculptBayer = mod(sculptCell.x * 8.0 + sculptCell.y * 2.0 + floor(sculptCell.x * sculptCell.y * 0.5), 16.0) / 16.0 - 0.46875;',
          '    gl_FragColor.rgb = floor(gl_FragColor.rgb * 24.0 + sculptBayer + 0.5) / 24.0;',
          '  }',
          '}'
        ].join('\n'));
      };
      material.customProgramCacheKey = () => 'bell-sculpt-hud-v2';
      material.needsUpdate = true;
      return material;
    }

    function applySculptShader(root) {
      root.traverse((object) => {
        if (!object.isMesh) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(sculptifyMaterial);
      });
    }


    function buildDialogueFrame() {
      // A physical frame for the rich DOM dialogue. The DOM remains the
      // accessible text and button surface; this recessed tablet supplies the
      // 3D shell, rim and dark CRT well behind it.
      // Same chamfered lilac rim, dark well and hard edge as the mission and
      // voice tablets. The old frame was thinner and nearly black, so the
      // rich DOM copy read as a web panel pasted over the primitive HUD.
      const frame = createRecessed3DTablet({
        width: 5.2, height: 2.35, chamfer: 0.12, rimThickness: 0.082,
        depth: 0.15, canvasW: 16, canvasH: 16,
        rimColor: 0x45475a, bodyColor: 0x262638, edgeColor: PALETTE.edgeLilac
      });
      frame.ctx.fillStyle = '#140a1f';
      frame.ctx.fillRect(0, 0, 16, 16);
      frame.texture.needsUpdate = true;
      frame.root.position.set(0, -2.25, 0.10);
      frame.root.visible = false;
      return frame;
    }

    function createHudSculpt({ camera, makeInteractive }) {
      if (!camera || !makeInteractive) throw new Error('HUD sculpt needs a camera and hit-test registry');

      const root = new THREE.Group();
      root.position.set(0, 0, -2.2);
      root.scale.setScalar(0.19);
      root.renderOrder = 4;
      root.visible = false;
      camera.add(root);

      const record = buildRecordTile();
      const eye = buildEyeTile();
      const tape = buildTapeTile();
      const drill = buildDrillPips();

      // The old HUD clustered these along the left edge.  Keep that readable
      // silhouette, but give each tile the new recessed chassis and hover lift.
      record.basePos.set(-3.55, 0.62, 0.05);
      record.baseRot.set(0.08, 0.16, -0.04);
      eye.basePos.set(-4.26, -0.58, 0.12);
      eye.baseRot.set(0.05, 0.18, 0.02);
      tape.basePos.set(-2.82, -0.58, 0.08);
      tape.baseRot.set(0.06, -0.18, -0.04);

      const tiles = { record, eye, tape };
      Object.values(tiles).forEach((tile) => {
        tile.root.position.copy(tile.basePos);
        tile.root.rotation.copy(tile.baseRot);
        tile.root.scale.setScalar(0.54);
        tile.hoverAmount = 0;
        tile.root.userData.sculptTile = true;
        root.add(tile.root);

        // A zero-opacity plane is the pointer surface.  It inherits the
        // tile's transform, so the old desk-prop keys keep working without
        // keeping any of the old HUD geometry on screen.
        const hit = new THREE.Mesh(
          new THREE.PlaneGeometry(2.25, 2.25),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        hit.position.set(0, 0, 0.32);
        hit.userData.tileKey = tile.key;
        hit.userData.sculpt = true;
        makeInteractive(hit, tile.key);
        tile.root.add(hit);
      });

      attachTileLabel(record, 'RECORD', '#ff85bc');
      attachTileLabel(eye, 'LEDGER', '#72fae0');
      attachTileLabel(tape, 'SIDE A', '#c58fff');

      const voice = buildVoicePanel();
      const header = buildMissionHeader();
      const lesson = buildLessonBanner();
      const path = buildMissionPath(makeInteractive);
      const toggle = buildPathToggle(makeInteractive);
      const dialogue = buildDialogueFrame();
      root.add(voice.root);
      root.add(drill.group);
      root.add(header.root);
      root.add(lesson.root);
      root.add(path.root);
      root.add(toggle.root);
      root.add(dialogue.root);

      // The three unit pips are already drawn on the mission tablet. Give
      // them real hit surfaces instead of leaving the old floating dots as
      // the only unit switch.
      const unitHits = [];
      for (let i = 0; i < 3; i += 1) {
        const hit = new THREE.Mesh(
          new THREE.PlaneGeometry(0.18, 0.20),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
        );
        hit.position.set(0.96 + i * 0.12, 0.14, 0.20);
        hit.userData.sculpt = true;
        makeInteractive(hit, 'path_unit_' + i);
        header.root.add(hit);
        unitHits.push(hit);
      }

      applySculptShader(root);

      const state = {
        hoverKey: null, visible: false, _voiceDrawn: 0, _headerDrawn: 0,
        _toggleCollapsed: null
      };

      function update(dt, time, hoverKey, data, visible) {
        root.visible = Boolean(visible);
        if (!root.visible) return;
        sculptUniforms.time.value = time;
        state.hoverKey = hoverKey;
        path.root.visible = !data || data.pathVisible !== false;
        path.update(data, time, hoverKey);
        drill.update(data && data.voice, time);

        Object.values(tiles).forEach((tile) => {
          const active = hoverKey === tile.key;
          const target = active ? 0.055 : 0;
          tile.hoverAmount = THREE.MathUtils.damp(tile.hoverAmount, target, 10, dt);
          tile.root.position.y = tile.basePos.y + tile.hoverAmount + Math.sin(time * 1.2 + tile.basePos.x) * 0.008;
          tile.root.rotation.z = tile.baseRot.z + (active ? 0.025 : 0) + Math.sin(time * 0.8 + tile.basePos.x) * 0.006;
          if (tile.labelPlaque) {
            tile.labelPlaque.mesh.visible = active;
            if (active) {
              const subtitle = tile.kind === 'record'
                ? (data && data.recordStatus ? data.recordStatus : 'READY')
                : (tile.kind === 'eye'
                  ? (data && data.ledgerStatus ? data.ledgerStatus : 'LEDGER')
                  : (data && data.tapeStatus ? data.tapeStatus : 'SIDE A'));
              const fontState = document.fonts ? document.fonts.status : 'loaded';
              const sig = tile.labelTitle + '|' + subtitle + '|' + fontState;
              if (tile.labelSig !== sig) {
                drawTileLabel(tile, subtitle);
                tile.labelSig = sig;
              }
            }
          }
        });

        const collapsed = !!(data && data.pathCollapsed);
        if (state._toggleCollapsed !== collapsed) {
          toggle.paint(collapsed);
          state._toggleCollapsed = collapsed;
        }
        const toggleActive = hoverKey === 'path_toggle';
        toggle.root.scale.setScalar(toggleActive ? 1.05 : 1);

        if (data && data.dialogueFrame) {
          const r = data.dialogueFrame;
          const worldScale = root.scale.x;
          const w = Math.max(0.12, r.w) / worldScale;
          const rawH = Math.max(0.06, r.h) / worldScale;
          // A one-line reply should still read as the same chunky recessed
          // console as long node copy. Anchor the extra height at the bottom
          // so short copy grows the frame upward instead of shrinking it.
          const h = Math.max(rawH, 1.12);
          const y = r.y / worldScale + (rawH - h) * 0.5;
          dialogue.root.visible = true;
          dialogue.root.position.set(r.x / worldScale, y, 0.10);
          dialogue.root.scale.set(w / 5.2, h / 2.35, Math.min(w / 5.2, h / 2.35));
        } else {
          dialogue.root.visible = false;
        }

        if (data) {
          const now = time * 1000;
          if (now - state._voiceDrawn > 120) {
            drawVoicePanel(voice, data.voice);
            state._voiceDrawn = now;
          }
          if (now - state._headerDrawn > 260) {
            drawMissionHeader(header, data.header);
            drawLessonBanner(lesson, data.header);
            state._headerDrawn = now;
          }
        }
      }

      return { root, tiles, voice, drill, header, lesson, path, toggle, dialogue, unitHits, update };
    }

    window.BellHudSculpt = {
      PALETTE, createHudSculpt, createFloatingPixelPlaque,
      createRecessed3DTablet, createHexTileChassis,
      buildRecordTile, buildEyeTile, buildTapeTile
    };
  })();
