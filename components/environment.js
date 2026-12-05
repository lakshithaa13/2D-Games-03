(function (ns) {
  const { CONFIG } = ns;

  /**
   * Generates and renders the layered underground crystalline geode environment
   * within the single-screen 1280x720 cavern.
   */
  class GeodeEnvironment {
  constructor() {
    this.width = CONFIG.LOGICAL_WIDTH;
    this.height = CONFIG.LOGICAL_HEIGHT;

    this.lightShafts = this._createLightShafts();
    this.farSpires = this._createFarSpires();
    this.cavernWalls = this._createCavernWalls();
    this.platforms = this._createGroundPlatforms();
    this.solidColliders = this._createSolidColliders();
    this.crystalFormations = this._createCrystalFormations();
    this.decorations = this._createCrystalDecorations();
    this.particles = this._createAtmosphericParticles();
    this._staticLayer = document.createElement('canvas');
    this._staticLayer.width = this.width;
    this._staticLayer.height = this.height;
    this._rebuildStaticLayer();
  }

  _createLightShafts() {
    return [
      { x: 290, topW: 55, bottomW: 210, angle: 0.14, color: 'rgba(168, 85, 247, 0.075)', phase: 0.0 },
      { x: 640, topW: 85, bottomW: 290, angle: -0.04, color: 'rgba(56, 189, 248, 0.065)', phase: 1.7 },
      { x: 980, topW: 60, bottomW: 220, angle: -0.15, color: 'rgba(245, 158, 11, 0.06)', phase: 3.1 },
    ];
  }

  _createFarSpires() {
    return [
      // Distant background stalagmites & quartz silhouettes
      { x: 150, baseY: 640, w: 70, h: 210, tilt: -0.08, color: '#130d24', glow: 'rgba(168, 85, 247, 0.14)' },
      { x: 230, baseY: 645, w: 46, h: 145, tilt: 0.12, color: '#16102b', glow: 'rgba(168, 85, 247, 0.12)' },
      { x: 460, baseY: 650, w: 80, h: 175, tilt: -0.04, color: '#110d22', glow: 'rgba(56, 189, 248, 0.12)' },
      { x: 830, baseY: 650, w: 74, h: 190, tilt: 0.06, color: '#140e24', glow: 'rgba(56, 189, 248, 0.12)' },
      { x: 1060, baseY: 645, w: 86, h: 220, tilt: 0.09, color: '#160f23', glow: 'rgba(245, 158, 11, 0.12)' },
      // Distant ceiling stalactites
      { x: 350, baseY: 30, w: 62, h: 140, tilt: 0.05, inverted: true, color: '#120c21', glow: 'rgba(168, 85, 247, 0.1)' },
      { x: 650, baseY: 20, w: 76, h: 120, tilt: -0.03, inverted: true, color: '#100c1e', glow: 'rgba(56, 189, 248, 0.1)' },
      { x: 930, baseY: 28, w: 58, h: 150, tilt: -0.07, inverted: true, color: '#140d20', glow: 'rgba(245, 158, 11, 0.1)' },
    ];
  }

  _createCavernWalls() {
    // Left rocky wall polygon
    const leftWall = [
      [0, 0],
      [115, 0],
      [96, 85],
      [118, 175],
      [82, 270],
      [98, 370],
      [74, 470],
      [104, 565],
      [125, 650],
      [125, 720],
      [0, 720],
    ];

    // Right rocky wall polygon
    const rightWall = [
      [1280, 0],
      [1165, 0],
      [1186, 95],
      [1160, 190],
      [1196, 285],
      [1176, 390],
      [1202, 485],
      [1172, 575],
      [1155, 650],
      [1155, 720],
      [1280, 720],
    ];

    // Rocky ceiling arch
    const ceiling = [
      [0, 0],
      [1280, 0],
      [1280, 56],
      [1140, 62],
      [1010, 40],
      [875, 58],
      [740, 34],
      [640, 48],
      [515, 32],
      [390, 56],
      [255, 38],
      [130, 62],
      [0, 52],
    ];

    return { leftWall, rightWall, ceiling };
  }

  _createGroundPlatforms() {
    return [
      // Main cavern floor (solid)
      {
        x: 70,
        y: 638,
        w: 1140,
        h: 82,
        solid: true,
        veinColor: 'rgba(168, 85, 247, 0.32)',
        points: [
          [70, 646],
          [240, 638],
          [460, 643],
          [640, 636],
          [850, 644],
          [1060, 638],
          [1210, 646],
          [1210, 720],
          [70, 720],
        ],
      },
      // Left elevated stone ledge (one-way)
      {
        x: 135,
        y: 486,
        w: 220,
        h: 34,
        solid: false,
        veinColor: 'rgba(168, 85, 247, 0.48)',
        points: [
          [135, 492],
          [205, 486],
          [310, 488],
          [355, 494],
          [332, 518],
          [230, 522],
          [150, 516],
        ],
      },
      // Right elevated stone ledge (one-way)
      {
        x: 925,
        y: 472,
        w: 225,
        h: 34,
        solid: false,
        veinColor: 'rgba(245, 158, 11, 0.45)',
        points: [
          [925, 478],
          [990, 472],
          [1095, 475],
          [1150, 482],
          [1130, 506],
          [1020, 510],
          [945, 503],
        ],
      },
      // Center-low altar platform (one-way)
      {
        x: 495,
        y: 554,
        w: 290,
        h: 32,
        solid: false,
        veinColor: 'rgba(56, 189, 248, 0.42)',
        points: [
          [495, 560],
          [565, 554],
          [715, 554],
          [785, 560],
          [762, 584],
          [640, 588],
          [518, 584],
        ],
      },
    ];
  }

  _createSolidColliders() {
    const bounds = CONFIG.CAVERN_BOUNDS;
    return [
      // Left rocky cavern wall
      { x: 0, y: 0, w: bounds.LEFT, h: this.height, kind: 'wall' },
      // Right rocky cavern wall
      { x: bounds.RIGHT, y: 0, w: this.width - bounds.RIGHT, h: this.height, kind: 'wall' },
      // Cavern ceiling arch
      { x: 0, y: 0, w: this.width, h: bounds.TOP, kind: 'ceiling' },
      // Main cavern ground floor
      { x: 70, y: 638, w: 1140, h: 82, kind: 'ground' },
    ];
  }

  getCollisionWorld() {
    return {
      solids: this.solidColliders,
      platforms: this.platforms,
    };
  }

  /**
   * Reconfigure elevated stone ledges and platform quartz clusters for a level.
   * @param {object} levelCfg
   */
  loadLevel(levelCfg) {
    if (!levelCfg?.platforms) return;
    const floor = this.platforms[0];
    const ledges = levelCfg.platforms.map((p) => ({
      x: p.x,
      y: p.y,
      w: p.w,
      h: 34,
      solid: false,
      veinColor: p.veinColor,
      points: [
        [p.x, p.y + 6],
        [p.x + p.w * 0.3, p.y],
        [p.x + p.w * 0.75, p.y + 2],
        [p.x + p.w, p.y + 8],
        [p.x + p.w - 20, p.y + 32],
        [p.x + p.w * 0.45, p.y + 36],
        [p.x + 16, p.y + 30],
      ],
    }));
    this.platforms = [floor, ...ledges];

    // Align platform-mounted quartz clusters with new ledge heights
    if (this.crystalFormations[1] && ledges[0]) {
      this.crystalFormations[1].x = ledges[0].x + 42;
      this.crystalFormations[1].y = ledges[0].y + 2;
    }
    if (this.crystalFormations[3] && ledges[2]) {
      this.crystalFormations[3].x = ledges[2].x + ledges[2].w - 52;
      this.crystalFormations[3].y = ledges[2].y + 3;
    }
    this._rebuildStaticLayer();
  }

  _rebuildStaticLayer() {
    const sctx = this._staticLayer.getContext('2d');
    const cx = this.width / 2;
    const cy = this.height * 0.46;

    // Deep subterranean gradient
    const bgGrad = sctx.createRadialGradient(cx, cy, 40, cx, cy, this.width * 0.72);
    bgGrad.addColorStop(0, '#1e1435');
    bgGrad.addColorStop(0.5, '#100b1e');
    bgGrad.addColorStop(1, '#050409');
    sctx.fillStyle = bgGrad;
    sctx.fillRect(0, 0, this.width, this.height);

    // Subtle ambient crystal floor glow
    const floorGlow = sctx.createLinearGradient(0, 440, 0, this.height);
    floorGlow.addColorStop(0, 'rgba(0, 0, 0, 0)');
    floorGlow.addColorStop(0.65, 'rgba(88, 28, 135, 0.12)');
    floorGlow.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    sctx.fillStyle = floorGlow;
    sctx.fillRect(0, 440, this.width, this.height - 440);

    // Distant jagged spires
    for (const spire of this.farSpires) {
      sctx.save();
      sctx.translate(spire.x, spire.baseY);
      sctx.rotate(spire.tilt);
      const dir = spire.inverted ? 1 : -1;

      sctx.fillStyle = spire.color;
      sctx.beginPath();
      sctx.moveTo(-spire.w / 2, 0);
      sctx.lineTo(-spire.w * 0.18, dir * spire.h * 0.72);
      sctx.lineTo(0, dir * spire.h);
      sctx.lineTo(spire.w * 0.26, dir * spire.h * 0.65);
      sctx.lineTo(spire.w / 2, 0);
      sctx.closePath();
      sctx.fill();

      sctx.strokeStyle = spire.glow;
      sctx.lineWidth = 1.5;
      sctx.stroke();
      sctx.restore();
    }

    // Rocky cavern walls, ceiling, and ground platforms
    this._drawRockPolygon(sctx, this.cavernWalls.leftWall, '#141020', '#2a2040');
    this._drawRockPolygon(sctx, this.cavernWalls.rightWall, '#141020', '#2a2040');
    this._drawRockPolygon(sctx, this.cavernWalls.ceiling, '#110d1b', '#261d3a');

    for (const plat of this.platforms) {
      this._drawPlatform(sctx, plat);
    }
  }

  _createCrystalFormations() {
    // Clusters of glowing quartz crystals anchored to walls, ceiling, and platforms
    return [
      // Left wall amethyst cluster
      {
        x: 92,
        y: 350,
        facetIndex: 0,
        shimmerSpeed: 1.4,
        crystals: [
          { angle: 0.85, len: 68, width: 18 },
          { angle: 1.18, len: 92, width: 22 },
          { angle: 1.48, len: 58, width: 15 },
        ],
      },
      // Left platform quartz cluster
      {
        x: 178,
        y: 488,
        facetIndex: 0,
        shimmerSpeed: 1.8,
        crystals: [
          { angle: -0.32, len: 54, width: 15 },
          { angle: -0.05, len: 74, width: 19 },
          { angle: 0.28, len: 46, width: 13 },
        ],
      },
      // Right wall ember-quartz cluster
      {
        x: 1184,
        y: 320,
        facetIndex: 1,
        shimmerSpeed: 1.5,
        crystals: [
          { angle: -0.95, len: 64, width: 17 },
          { angle: -1.25, len: 88, width: 21 },
          { angle: -1.55, len: 52, width: 14 },
        ],
      },
      // Right platform ember cluster
      {
        x: 1095,
        y: 475,
        facetIndex: 1,
        shimmerSpeed: 1.65,
        crystals: [
          { angle: -0.28, len: 48, width: 14 },
          { angle: 0.04, len: 72, width: 18 },
          { angle: 0.36, len: 50, width: 14 },
        ],
      },
      // Floor left-center aether cluster
      {
        x: 345,
        y: 641,
        facetIndex: 2,
        shimmerSpeed: 1.3,
        crystals: [
          { angle: -0.26, len: 60, width: 16 },
          { angle: 0.06, len: 82, width: 20 },
          { angle: 0.34, len: 52, width: 14 },
        ],
      },
      // Floor right-center aether/amethyst cluster
      {
        x: 910,
        y: 642,
        facetIndex: 2,
        shimmerSpeed: 1.7,
        crystals: [
          { angle: -0.35, len: 52, width: 14 },
          { angle: -0.04, len: 78, width: 19 },
          { angle: 0.25, len: 56, width: 15 },
        ],
      },
      // Ceiling hanging quartz clusters
      {
        x: 265,
        y: 42,
        facetIndex: 0,
        shimmerSpeed: 1.2,
        crystals: [
          { angle: Math.PI - 0.22, len: 52, width: 14 },
          { angle: Math.PI + 0.08, len: 68, width: 17 },
        ],
      },
      {
        x: 745,
        y: 36,
        facetIndex: 2,
        shimmerSpeed: 1.45,
        crystals: [
          { angle: Math.PI - 0.18, len: 48, width: 13 },
          { angle: Math.PI + 0.12, len: 64, width: 16 },
        ],
      },
      {
        x: 1020,
        y: 42,
        facetIndex: 1,
        shimmerSpeed: 1.35,
        crystals: [
          { angle: Math.PI - 0.15, len: 54, width: 14 },
          { angle: Math.PI + 0.2, len: 44, width: 12 },
        ],
      },
    ];
  }

  _createCrystalDecorations() {
    return {
      floorShards: [
        { x: 140, y: 642, h: 22, w: 8, angle: -0.2, facetIndex: 0 },
        { x: 215, y: 639, h: 28, w: 9, angle: 0.15, facetIndex: 0 },
        { x: 520, y: 556, h: 24, w: 8, angle: -0.18, facetIndex: 2 },
        { x: 755, y: 556, h: 24, w: 8, angle: 0.18, facetIndex: 2 },
        { x: 1025, y: 640, h: 26, w: 9, angle: -0.14, facetIndex: 1 },
        { x: 1125, y: 644, h: 20, w: 7, angle: 0.22, facetIndex: 1 },
      ],
      hangingTendrils: [
        { x: 190, y: 48, len: 64, facetIndex: 0, phase: 0.3 },
        { x: 440, y: 46, len: 52, facetIndex: 2, phase: 1.1 },
        { x: 610, y: 45, len: 70, facetIndex: 0, phase: 2.0 },
        { x: 855, y: 50, len: 56, facetIndex: 2, phase: 2.8 },
        { x: 1110, y: 54, len: 60, facetIndex: 1, phase: 0.9 },
      ],
    };
  }

  _createAtmosphericParticles() {
    const particles = [];
    const layers = [
      { count: 28, speedMin: 6, speedMax: 12, sizeMin: 1.0, sizeMax: 1.8, alphaMax: 0.25 }, // far
      { count: 26, speedMin: 12, speedMax: 24, sizeMin: 1.5, sizeMax: 2.6, alphaMax: 0.48 }, // mid
      { count: 12, speedMin: 20, speedMax: 34, sizeMin: 2.4, sizeMax: 3.8, alphaMax: 0.28 }, // foreground bokeh
    ];

    layers.forEach((layer, layerIndex) => {
      for (let i = 0; i < layer.count; i++) {
        const facetIndex = i % CONFIG.FACETS.length;
        particles.push({
          layer: layerIndex,
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 14,
          vy: -(layer.speedMin + Math.random() * (layer.speedMax - layer.speedMin)),
          size: layer.sizeMin + Math.random() * (layer.sizeMax - layer.sizeMin),
          alpha: 0.1 + Math.random() * layer.alphaMax,
          facetIndex,
          phase: Math.random() * Math.PI * 2,
        });
      }
    });

    return particles;
  }

  update(dt) {
    for (const p of this.particles) {
      p.x += (p.vx + Math.sin(p.y * 0.015 + p.phase) * 6) * dt;
      p.y += p.vy * dt;

      if (p.y < -12) {
        p.y = this.height + 12;
        p.x = 90 + Math.random() * (this.width - 180);
      }
      if (p.x < 0) p.x = this.width;
      if (p.x > this.width) p.x = 0;
    }
  }

  /**
   * Layer 1 & 2: Deep background lighting, volumetric shafts, far spires, and far particles.
   */
  renderBackground(ctx, elapsed) {
    const cx = this.width / 2;

    // Blit pre-rendered static cavern, spires, walls, and platforms in one drawImage
    ctx.drawImage(this._staticLayer, 0, 0);

    // Volumetric light shafts
    for (const shaft of this.lightShafts) {
      const pulse = 0.78 + 0.22 * Math.sin(elapsed * 0.7 + shaft.phase);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = shaft.color;
      const dx = Math.sin(shaft.angle) * this.height;
      ctx.beginPath();
      ctx.moveTo(shaft.x - shaft.topW / 2, 0);
      ctx.lineTo(shaft.x + shaft.topW / 2, 0);
      ctx.lineTo(shaft.x + dx + shaft.bottomW / 2, this.height);
      ctx.lineTo(shaft.x + dx - shaft.bottomW / 2, this.height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Far-layer atmospheric dust
    this._drawParticleLayer(ctx, 0, elapsed);

    // Subtle arcane sanctum floor rings behind gameplay
    ctx.save();
    ctx.translate(cx, this.height * 0.5);
    ctx.strokeStyle = CONFIG.PALETTE.RUNE_RING;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 200, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = CONFIG.PALETTE.RUNE_LINE;
    ctx.beginPath();
    ctx.arc(0, 0, 290, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(elapsed * 0.05);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 176, Math.sin(a) * 176);
      ctx.lineTo(Math.cos(a) * 224, Math.sin(a) * 224);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Layer 3 & 4: Glowing quartz formations, tendrils, and mid particles.
   */
  renderMidground(ctx, elapsed) {
    // Hanging luminescent tendrils
    for (const t of this.decorations.hangingTendrils) {
      const facet = CONFIG.FACETS[t.facetIndex];
      const sway = Math.sin(elapsed * 1.1 + t.phase) * 4;
      ctx.save();
      ctx.strokeStyle = facet.glow;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.quadraticCurveTo(t.x + sway * 0.5, t.y + t.len * 0.5, t.x + sway, t.y + t.len);
      ctx.stroke();

      ctx.fillStyle = facet.core;
      ctx.beginPath();
      ctx.arc(t.x + sway, t.y + t.len, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Small crystal decorations on floor/platforms
    for (const s of this.decorations.floorShards) {
      const facet = CONFIG.FACETS[s.facetIndex];
      this._drawSingleCrystal(ctx, s.x, s.y, s.angle, s.h, s.w, facet, 0.75);
    }

    // Main glowing quartz formations
    for (const cluster of this.crystalFormations) {
      const facet = CONFIG.FACETS[cluster.facetIndex];
      const pulse = 0.8 + 0.2 * Math.sin(elapsed * cluster.shimmerSpeed + cluster.x * 0.02);

      // Soft ambient bloom behind cluster
      ctx.save();
      const bloom = ctx.createRadialGradient(cluster.x, cluster.y, 4, cluster.x, cluster.y, 92);
      bloom.addColorStop(0, facet.glow);
      bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 0.45 * pulse;
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(cluster.x, cluster.y, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      for (const c of cluster.crystals) {
        this._drawSingleCrystal(ctx, cluster.x, cluster.y, c.angle, c.len, c.width, facet, pulse);
      }
    }

    // Mid-layer glowing particles
    this._drawParticleLayer(ctx, 1, elapsed);
  }

  /**
   * Layer 5: Foreground bokeh particles and subtle cavern vignette.
   */
  renderForeground(ctx, elapsed) {
    this._drawParticleLayer(ctx, 2, elapsed);

    const vignette = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      this.width * 0.34,
      this.width / 2,
      this.height / 2,
      this.width * 0.65
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(4, 3, 8, 0.45)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawRockPolygon(ctx, points, fillColor, rimColor) {
    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawPlatform(ctx, plat) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
    grad.addColorStop(0, '#271e3b');
    grad.addColorStop(0.35, '#171225');
    grad.addColorStop(1, '#0b0812');

    ctx.fillStyle = grad;
    ctx.beginPath();
    plat.points.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();

    // Glowing crystalline rim along top surface
    ctx.strokeStyle = plat.veinColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < Math.min(4, plat.points.length); i++) {
      const [px, py] = plat.points[i];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawSingleCrystal(ctx, x, y, angle, len, width, facet, intensity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const halfW = width / 2;
    const shoulderY = -len * 0.72;

    // Left lit facet (lightweight glow without expensive per-frame shadowBlur)
    ctx.fillStyle = facet.primary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-halfW, -len * 0.14);
    ctx.lineTo(-halfW * 0.85, shoulderY);
    ctx.lineTo(0, -len);
    ctx.closePath();
    ctx.fill();

    // Right shaded facet
    ctx.fillStyle = 'rgba(12, 8, 22, 0.38)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(halfW, -len * 0.14);
    ctx.lineTo(halfW * 0.85, shoulderY);
    ctx.lineTo(0, -len);
    ctx.closePath();
    ctx.fill();

    // Specular ridge highlight
    ctx.strokeStyle = facet.core;
    ctx.globalAlpha = 0.75 * intensity;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.08);
    ctx.lineTo(0, -len);
    ctx.stroke();

    ctx.restore();
  }

  _drawParticleLayer(ctx, layerIndex, elapsed) {
    for (const p of this.particles) {
      if (p.layer !== layerIndex) continue;
      const facet = CONFIG.FACETS[p.facetIndex];
      const flicker = 0.65 + 0.35 * Math.sin(elapsed * 2.2 + p.phase);

      ctx.save();
      ctx.globalAlpha = p.alpha * flicker;
      ctx.fillStyle = layerIndex === 0 ? '#dcd0f5' : facet.core;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

  ns.GeodeEnvironment = GeodeEnvironment;
})((window.GeodeShift = window.GeodeShift || {}));
