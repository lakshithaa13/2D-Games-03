(function (ns) {
  const { CONFIG } = ns;

  /**
   * Heavy subterranean supply barges with weight, resistance, friction,
   * and gradual movement driven by anchor chain tension.
   */
  class BargeSystem {
  constructor() {
    this.barges = this._createInitialBarges();
  }

  reset() {
    this.barges = this._createInitialBarges();
  }

  loadLevel(levelCfg) {
    if (!levelCfg?.barges) {
      this.reset();
      return;
    }
    this.barges = levelCfg.barges.map((b) => ({
      ...b,
      vx: 0,
      hasCargo: true,
      reloadTimer: 0,
      strain: 0,
      moving: false,
      rumbleY: 0,
      feedbackAccum: 0,
      soundCooldown: 0,
    }));
  }

  _createInitialBarges() {
    return [
      {
        id: 'west-barge',
        chainId: 'west-capstan',
        name: 'Amethyst Ore Barge',
        facetIndex: 0,
        x: 375,
        y: 230,
        width: 118,
        height: 28,
        restX: 390,
        hauledX: 215,
        // Custom physics variables
        vx: 0,
        weight: 190,
        resistance: 0.42,
        friction: 48,
        tensionThreshold: 0.56,
        // Delivery & cargo distribution state
        hasCargo: true,
        reloadTimer: 0,
        westDeliveryX: 235,
        eastDeliveryX: null,
        // Feedback state
        strain: 0,
        moving: false,
        rumbleY: 0,
        feedbackAccum: 0,
        soundCooldown: 0,
      },
      {
        id: 'altar-barge',
        chainId: 'altar-capstan',
        name: 'Sanctum Core Barge',
        facetIndex: 2,
        x: 660,
        y: 318,
        width: 132,
        height: 30,
        restX: 760,
        hauledX: 545,
        // Heaviest barge — distributes to BOTH West & East chutes
        vx: 0,
        weight: 245,
        resistance: 0.52,
        friction: 58,
        tensionThreshold: 0.64,
        hasCargo: true,
        reloadTimer: 0,
        westDeliveryX: 565,
        eastDeliveryX: 740,
        strain: 0,
        moving: false,
        rumbleY: 0,
        feedbackAccum: 0,
        soundCooldown: 0,
      },
      {
        id: 'east-barge',
        chainId: 'east-capstan',
        name: 'Ember Slag Barge',
        facetIndex: 1,
        x: 905,
        y: 222,
        width: 118,
        height: 28,
        restX: 890,
        hauledX: 1065,
        vx: 0,
        weight: 205,
        resistance: 0.45,
        friction: 50,
        tensionThreshold: 0.58,
        hasCargo: true,
        reloadTimer: 0,
        westDeliveryX: null,
        eastDeliveryX: 1045,
        strain: 0,
        moving: false,
        rumbleY: 0,
        feedbackAccum: 0,
        soundCooldown: 0,
      },
    ];
  }

  /**
   * Update barge physics from connected chain tension and shifting water currents.
   * @param {number} dt
   * @param {Array} chains
   * @param {number} [currentForce=0] - signed current force (-1..+1)
   * @param {{ onMoveFeedback?: (barge: object) => void, onGroan?: (barge: object) => void }} [hooks]
   */
  update(dt, chains, currentForce = 0, hooks = {}) {
    const chainMap = new Map(chains.map((c) => [c.id, c]));

    for (const barge of this.barges) {
      const chain = chainMap.get(barge.chainId);
      if (!chain) continue;

      if (barge.soundCooldown > 0) {
        barge.soundCooldown = Math.max(0, barge.soundCooldown - dt);
      }

      const canPull =
        chain.attached && !chain.released && chain.tension >= barge.tensionThreshold;

      let netForce = 0;
      if (canPull) {
        // Excess tension above threshold overcomes static resistance & hauls toward hauledX
        const excess = chain.tension - barge.tensionThreshold;
        const dir = Math.sign(barge.hauledX - barge.x);
        const dist = Math.abs(barge.hauledX - barge.x);
        if (dist > 2) {
          const pullStrength = (excess / (1 - barge.tensionThreshold)) * 240;
          netForce = dir * Math.max(0, pullStrength - barge.resistance * 20);
        }
        barge.strain = Math.min(1, excess * 2.2);
      } else {
        // Low tension or released: counterweight drift slowly returns barge toward restX
        const dir = Math.sign(barge.restX - barge.x);
        const dist = Math.abs(barge.restX - barge.x);
        if (dist > 2) {
          netForce = dir * (chain.released ? 42 : 18);
        }
        barge.strain = Math.max(0, barge.strain - dt * 2.5);
      }

      // Apply shifting subterranean water current force (capped so high tension always wins)
      netForce += currentForce * 42;

      // Apply acceleration scaled by heavy barge weight
      const accel = (netForce / barge.weight) * 140;
      barge.vx += accel * dt;

      // Apply rail friction & drag resistance
      const drag = barge.friction * (1 + barge.resistance * 0.5) * dt;
      if (Math.abs(barge.vx) <= drag && Math.abs(netForce) < 5) {
        barge.vx = 0;
      } else {
        barge.vx -= Math.sign(barge.vx) * Math.min(Math.abs(barge.vx), drag);
      }

      // Cap gradual max speed based on weight
      const maxSpeed = 4800 / barge.weight;
      if (Math.abs(barge.vx) > maxSpeed) {
        barge.vx = Math.sign(barge.vx) * maxSpeed;
      }

      barge.x += barge.vx * dt;

      // Clamp between hauledX and restX bounds
      const minX = Math.min(barge.hauledX, barge.restX);
      const maxX = Math.max(barge.hauledX, barge.restX);
      if (barge.x <= minX) {
        barge.x = minX;
        if (barge.vx < 0) barge.vx = 0;
      } else if (barge.x >= maxX) {
        barge.x = maxX;
        if (barge.vx > 0) barge.vx = 0;
      }

      barge.moving = Math.abs(barge.vx) > 3.5;
      barge.rumbleY = barge.moving
        ? Math.sin(performance.now() * 0.045) * 1.3
        : 0;

      // Connect chain anchor hitch directly to the moving barge hull
      chain.anchor.x = barge.x;
      chain.anchor.y = barge.y + barge.height / 2;

      // Supply delivery & reload tracking
      if (!barge.hasCargo) {
        barge.reloadTimer -= dt;
        const awayFromWest =
          barge.westDeliveryX === null || barge.x > barge.westDeliveryX + 35;
        const awayFromEast =
          barge.eastDeliveryX === null || barge.x < barge.eastDeliveryX - 35;
        if (barge.reloadTimer <= 0 && awayFromWest && awayFromEast) {
          barge.hasCargo = true;
        }
      } else {
        if (barge.westDeliveryX !== null && barge.x <= barge.westDeliveryX) {
          barge.hasCargo = false;
          barge.reloadTimer = 2.0;
          hooks.onDeliver?.(barge, 'west');
        } else if (barge.eastDeliveryX !== null && barge.x >= barge.eastDeliveryX) {
          barge.hasCargo = false;
          barge.reloadTimer = 2.0;
          hooks.onDeliver?.(barge, 'east');
        }
      }

      if (barge.moving) {
        barge.feedbackAccum += Math.abs(barge.vx) * dt;
        if (barge.feedbackAccum >= 14) {
          barge.feedbackAccum = 0;
          hooks.onMoveFeedback?.(barge);
        }
        if (barge.soundCooldown <= 0) {
          barge.soundCooldown = 0.65;
          hooks.onGroan?.(barge);
        }
      }
    }
  }

  /**
   * Return one-way platform colliders for the barge decks so the player can stand on them.
   */
  getPlatformColliders() {
    return this.barges.map((b) => ({
      x: b.x - b.width / 2,
      y: b.y - b.height / 2,
      w: b.width,
      h: b.height,
      solid: false,
      vx: b.vx,
    }));
  }

  render(ctx) {
    for (const barge of this.barges) {
      this._drawRailTrack(ctx, barge);
      this._drawBargeHull(ctx, barge);
    }
  }

  _drawRailTrack(ctx, barge) {
    const minX = Math.min(barge.hauledX, barge.restX) - barge.width * 0.45;
    const maxX = Math.max(barge.hauledX, barge.restX) + barge.width * 0.45;
    const trackY = barge.y - barge.height / 2 - 8;

    ctx.save();
    ctx.strokeStyle = 'rgba(130, 114, 158, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(minX, trackY);
    ctx.lineTo(maxX, trackY);
    ctx.stroke();

    // End stops
    ctx.fillStyle = '#47395f';
    ctx.fillRect(minX - 3, trackY - 6, 6, 12);
    ctx.fillRect(maxX - 3, trackY - 6, 6, 12);
    ctx.restore();
  }

  _drawBargeHull(ctx, barge) {
    const facet = CONFIG.FACETS[barge.facetIndex];
    const halfW = barge.width / 2;
    const halfH = barge.height / 2;

    ctx.save();
    ctx.translate(barge.x, barge.y + barge.rumbleY);

    // Overhead rail hangers
    ctx.strokeStyle = '#7e7164';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.6, -halfH);
    ctx.lineTo(-halfW * 0.6, -halfH - 8);
    ctx.moveTo(halfW * 0.6, -halfH);
    ctx.lineTo(halfW * 0.6, -halfH - 8);
    ctx.stroke();

    // Heavy armored barge hull
    ctx.fillStyle = '#1b1427';
    ctx.strokeStyle = barge.moving ? '#f3d28f' : '#584973';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-halfW, -halfH);
    ctx.lineTo(halfW, -halfH);
    ctx.lineTo(halfW - 12, halfH);
    ctx.lineTo(-halfW + 12, halfH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ore cargo crystals sitting on deck (bright when loaded, dim when empty)
    ctx.fillStyle = barge.hasCargo ? facet.primary : '#2f2542';
    ctx.shadowColor = facet.primary;
    ctx.shadowBlur = barge.hasCargo ? (barge.moving ? 14 : 8) : 0;
    ctx.beginPath();
    ctx.moveTo(-22, -halfH);
    ctx.lineTo(-14, -halfH - 12);
    ctx.lineTo(-4, -halfH);
    ctx.lineTo(6, -halfH - 16);
    ctx.lineTo(18, -halfH);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Movement / strain status bar on hull side
    const barW = barge.width * 0.56;
    const barH = 4;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(-barW / 2, 0, barW, barH);
    ctx.fillStyle = barge.moving ? '#f3d28f' : facet.primary;
    ctx.fillRect(-barW / 2, 0, barW * barge.strain, barH);

    // Subtle rail-glow trail while hauling
    if (barge.moving) {
      ctx.fillStyle = facet.glow;
      ctx.beginPath();
      ctx.ellipse(-Math.sign(barge.vx) * (halfW + 6), -halfH - 6, 12, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

  ns.BargeSystem = BargeSystem;
})((window.GeodeShift = window.GeodeShift || {}));
