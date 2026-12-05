(function (ns) {
  const { CONFIG } = ns;

  const TOOTH_STEP = Math.PI / 4;

  /**
   * Interactive quartz-facet capstan machines and anchor chains.
   * Connects keyboard capstan rotation to chain length, tension,
   * counterweight movement, mechanical animations, and audio feedback.
   */
  class ChainSystem {
  constructor() {
    this.chains = this._createInitialChains();
  }

  reset() {
    this.chains = this._createInitialChains();
  }

  loadLevel(levelCfg) {
    this.reset();
    if (!levelCfg?.platforms) return;
    const [westPlat, centerPlat, eastPlat] = levelCfg.platforms;
    const hasAltarBarge = levelCfg.barges?.some((b) => b.chainId === 'altar-capstan');

    const west = this.chains.find((c) => c.id === 'west-capstan');
    const altar = this.chains.find((c) => c.id === 'altar-capstan');
    const east = this.chains.find((c) => c.id === 'east-capstan');

    if (west && westPlat) {
      west.capstan.x = westPlat.x + westPlat.w * 0.5;
      west.capstan.y = westPlat.y;
    }
    if (altar && centerPlat) {
      altar.capstan.x = centerPlat.x + centerPlat.w * 0.5;
      altar.capstan.y = centerPlat.y;
      altar.enabled = Boolean(hasAltarBarge);
    }
    if (east && eastPlat) {
      east.capstan.x = eastPlat.x + eastPlat.w * 0.5;
      east.capstan.y = eastPlat.y;
    }
  }

  _createInitialChains() {
    const definitions = [
      {
        id: 'west-capstan',
        name: 'Amethyst Capstan',
        capstanX: 245,
        capstanY: 486,
        anchorX: 265,
        anchorY: 56,
        facetIndex: 0,
      },
      {
        id: 'altar-capstan',
        name: 'Aether Capstan',
        capstanX: 640,
        capstanY: 554,
        anchorX: 640,
        anchorY: 48,
        facetIndex: 2,
      },
      {
        id: 'east-capstan',
        name: 'Ember Capstan',
        capstanX: 1035,
        capstanY: 472,
        anchorX: 1020,
        anchorY: 56,
        facetIndex: 1,
      },
    ];

    return definitions.map((def, idx) => {
      const restLength = Math.hypot(def.anchorX - def.capstanX, def.anchorY - def.capstanY);
      return {
        id: def.id,
        name: def.name,
        facetIndex: def.facetIndex,
        capstan: {
          x: def.capstanX,
          y: def.capstanY,
          radius: 19,
          gearAngle: idx * 0.6,
          pinionAngle: -idx * 0.9,
          pawlKick: 0,
          rotationDir: 0,
          feedbackTimer: 0,
          toothAccumulator: 0,
        },
        anchor: {
          x: def.anchorX,
          y: def.anchorY,
        },
        // Chain & mechanical state variables
        restLength,
        minLength: restLength - 24,
        maxLength: restLength + 110,
        length: restLength,
        tension: 0.82,
        attached: true,
        released: false,
        inRange: false,
        enabled: true,
        swayPhase: idx * 1.4,
      };
    });
  }

  /**
   * Update capstan proximity, manual keyboard rotation, chain length,
   * tension, counterweight movement, and mechanical animations.
   * @param {number} dt
   * @param {{ x: number, y: number }} player
   * @param {number} rotateAxis - -1 (slacken/CCW), 0, or +1 (tighten/CW)
   * @param {{ onRatchet?: (chain: object) => void, eastOverdrive?: boolean }} [hooks]
   */
  update(dt, player, rotateAxis = 0, hooks = {}) {
    let activeTarget = null;
    let bestDist = Infinity;

    for (const chain of this.chains) {
      if (!chain.enabled) {
        chain.inRange = false;
        continue;
      }
      const dist = Math.hypot(
        player.x - chain.capstan.x,
        player.y - (chain.capstan.y - 16)
      );
      chain.inRange = dist <= CONFIG.CHAINS.INTERACT_RADIUS;
      if (chain.inRange && dist < bestDist) {
        bestDist = dist;
        activeTarget = chain;
      }

      chain.swayPhase += dt * (chain.released ? 3.2 : 1.5);
      chain.capstan.pawlKick = Math.max(0, chain.capstan.pawlKick - dt * 5.5);
      chain.capstan.feedbackTimer = Math.max(0, chain.capstan.feedbackTimer - dt);
      if (chain.capstan.feedbackTimer <= 0) {
        chain.capstan.rotationDir = 0;
      }
    }

    // Apply player keyboard rotation to the nearest in-range capstan
    if (activeTarget && rotateAxis !== 0) {
      this._applyManualRotation(activeTarget, rotateAxis, dt, hooks);
    }

    // Passive settle when released or auto-reeling
    for (const chain of this.chains) {
      if (chain === activeTarget && rotateAxis !== 0) continue;

      if (chain.released) {
        if (chain.length < chain.maxLength) {
          const delta = CONFIG.CHAINS.RELEASE_SPEED * 0.75 * dt;
          chain.length = Math.min(chain.maxLength, chain.length + delta);
          this._advanceGear(chain, -3.8 * dt, hooks);
        }
        chain.tension = Math.max(0.06, chain.tension - 1.8 * dt);
      } else {
        // Gentle tension stabilization based on current chain length
        const norm =
          (chain.length - chain.minLength) /
          Math.max(1, chain.maxLength - chain.minLength);
        const targetTension = Math.max(0.15, Math.min(1.0, 1.0 - norm * 0.85));
        chain.tension += (targetTension - chain.tension) * Math.min(1, dt * 4);
      }
    }
  }

  _applyManualRotation(chain, dir, dt, hooks) {
    const torqueMult =
      chain.id === 'east-capstan' && hooks.eastOverdrive ? 1.65 : 1.0;
    const spinSpeed = 4.6 * dir * torqueMult;
    this._advanceGear(chain, spinSpeed * dt, hooks);

    chain.capstan.rotationDir = dir;
    chain.capstan.feedbackTimer = 0.22;

    if (dir > 0) {
      // Clockwise: wind chain tighter, increase tension, pull counterweight up
      chain.released = false;
      chain.attached = true;
      chain.length = Math.max(
        chain.minLength,
        chain.length - CONFIG.CHAINS.REEL_SPEED * torqueMult * dt
      );
      chain.tension = Math.min(1.0, chain.tension + 0.95 * torqueMult * dt);
    } else {
      // Counter-clockwise: unwind chain, lower tension, drop counterweight
      chain.length = Math.min(
        chain.maxLength,
        chain.length + CONFIG.CHAINS.RELEASE_SPEED * 0.7 * dt
      );
      chain.tension = Math.max(0.06, chain.tension - 0.95 * dt);
      if (chain.length >= chain.maxLength - 8) {
        chain.released = true;
        chain.attached = false;
      }
    }
  }

  _advanceGear(chain, angleDelta, hooks) {
    chain.capstan.gearAngle += angleDelta;
    chain.capstan.pinionAngle -= angleDelta * 1.65;
    chain.capstan.toothAccumulator += Math.abs(angleDelta);

    if (chain.capstan.toothAccumulator >= TOOTH_STEP) {
      chain.capstan.toothAccumulator -= TOOTH_STEP;
      chain.capstan.pawlKick = 1;
      hooks.onRatchet?.(chain);
    }
  }

  /**
   * Toggle quick-latch / quick-release on the nearest in-range capstan.
   * @param {{ x: number, y: number }} player
   * @returns {{ chain: object, action: 'released' | 'attached' } | null}
   */
  activateNearest(player) {
    let best = null;
    let bestDist = Infinity;

    for (const chain of this.chains) {
      if (!chain.enabled) {
        chain.inRange = false;
        continue;
      }
      const dist = Math.hypot(
        player.x - chain.capstan.x,
        player.y - (chain.capstan.y - 16)
      );
      if (dist <= CONFIG.CHAINS.INTERACT_RADIUS && dist < bestDist) {
        bestDist = dist;
        best = chain;
      }
    }

    if (!best) return null;

    if (best.released) {
      best.released = false;
      best.attached = true;
      best.length = best.restLength;
      best.tension = 0.85;
      best.capstan.pawlKick = 1;
      return { chain: best, action: 'attached' };
    }

    best.released = true;
    best.attached = false;
    best.capstan.pawlKick = 1;
    return { chain: best, action: 'released' };
  }

  render(ctx, elapsed) {
    for (const chain of this.chains) {
      if (!chain.enabled) continue;
      this._drawChainLine(ctx, chain, elapsed);
      this._drawAnchorMount(ctx, chain);
      this._drawCapstanMachine(ctx, chain);
      if (chain.inRange) {
        this._drawPrompt(ctx, chain);
      }
    }
  }

  _drawChainLine(ctx, chain, elapsed) {
    const facet = CONFIG.FACETS[chain.facetIndex];
    const startX = chain.capstan.x;
    const startY = chain.capstan.y - 16;

    // Counterweight / hanging end moves vertically with chain length
    const extension = Math.max(0, chain.length - chain.minLength);
    const dropY = extension * 0.78;
    const swayX =
      Math.sin(chain.swayPhase) * (chain.released ? 24 : 4 * (1 - chain.tension));

    const endX = chain.anchor.x + swayX;
    const endY = chain.anchor.y + dropY;

    const sag =
      (1 - chain.tension) * 52 +
      Math.sin(elapsed * 2 + chain.swayPhase) * (chain.released ? 8 : 2);
    const segments = CONFIG.CHAINS.SEGMENTS;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Metallic chain spine
    ctx.strokeStyle = chain.tension > 0.72 ? '#ccb693' : '#6e6357';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = startX + (endX - startX) * t + Math.sin(t * Math.PI) * sag * 0.35;
      const py = startY + (endY - startY) * t + Math.sin(t * Math.PI) * sag;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Alternating glowing link highlights (animated dash offset on rotation/release)
    ctx.strokeStyle = chain.attached ? facet.core : '#9b8d7a';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -chain.capstan.gearAngle * 8;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = startX + (endX - startX) * t + Math.sin(t * Math.PI) * sag * 0.35;
      const py = startY + (endY - startY) * t + Math.sin(t * Math.PI) * sag;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Moving quartz counterweight / anchor crystal at the chain's upper end
    ctx.save();
    ctx.translate(endX, endY);
    ctx.fillStyle = facet.primary;
    ctx.strokeStyle = facet.core;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = facet.primary;
    ctx.shadowBlur = 10 + chain.tension * 10;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 2);
    ctx.lineTo(0, 14);
    ctx.lineTo(-7, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  _drawAnchorMount(ctx, chain) {
    const facet = CONFIG.FACETS[chain.facetIndex];
    ctx.save();
    ctx.translate(chain.anchor.x, chain.anchor.y);
    ctx.fillStyle = '#231b35';
    ctx.strokeStyle = chain.attached ? facet.primary : '#594e6e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawCapstanMachine(ctx, chain) {
    const { x, y, radius, gearAngle, pinionAngle, pawlKick, rotationDir, feedbackTimer } =
      chain.capstan;
    const facet = CONFIG.FACETS[chain.facetIndex];

    ctx.save();
    ctx.translate(x, y - 16);

    // Pedestal housing with tension indicator strip
    ctx.fillStyle = '#181224';
    ctx.strokeStyle = chain.inRange ? '#f3d28f' : '#4a3c66';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-20, 16);
    ctx.lineTo(-12, -2);
    ctx.lineTo(12, -2);
    ctx.lineTo(20, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Secondary interlocking pinion gear (top-right)
    ctx.save();
    ctx.translate(18, -8);
    ctx.rotate(pinionAngle);
    this._drawGearPolygon(ctx, 9, 6, '#241c33', '#9b8d7a');
    ctx.restore();

    // Main rotating gear wheel
    ctx.save();
    ctx.rotate(gearAngle);
    this._drawGearPolygon(
      ctx,
      radius,
      8,
      '#2a2038',
      chain.attached ? '#e8b966' : '#7b708f'
    );

    // Faceted quartz crystal core inside the capstan hub
    ctx.shadowColor = facet.primary;
    ctx.shadowBlur = 10 + chain.tension * 12;
    ctx.fillStyle = facet.primary;
    ctx.strokeStyle = facet.core;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * 7.5;
      const py = Math.sin(a) * 7.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Spring-loaded mechanical ratchet pawl
    ctx.save();
    ctx.translate(-16, -15);
    ctx.rotate(-0.35 - pawlKick * 0.35);
    ctx.fillStyle = '#d4a65a';
    ctx.beginPath();
    ctx.roundRect(0, -2.5, 13, 5, 2);
    ctx.fill();
    ctx.restore();

    // Rotation feedback arc when player is actively turning the capstan
    if (feedbackTimer > 0 && rotationDir !== 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, feedbackTimer * 4.5);
      ctx.strokeStyle = facet.core;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (rotationDir > 0) {
        ctx.arc(0, 0, radius + 7, -Math.PI * 0.75, Math.PI * 0.1);
      } else {
        ctx.arc(0, 0, radius + 7, Math.PI * 0.9, Math.PI * 1.75);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawGearPolygon(ctx, radius, teeth, fillColor, strokeColor) {
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const step = (Math.PI * 2) / teeth;
      const rOuter = radius;
      const rInner = radius - 4.5;
      ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
      ctx.lineTo(Math.cos(a + step * 0.25) * rOuter, Math.sin(a + step * 0.25) * rOuter);
      ctx.lineTo(Math.cos(a + step * 0.35) * rInner, Math.sin(a + step * 0.35) * rInner);
      ctx.lineTo(Math.cos(a + step * 0.8) * rInner, Math.sin(a + step * 0.8) * rInner);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  _drawPrompt(ctx, chain) {
    const { x, y } = chain.capstan;
    const tensionPct = Math.round(chain.tension * 100);
    const facet = CONFIG.FACETS[chain.facetIndex];

    ctx.save();
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const boxW = 176;
    const boxH = 38;
    const boxX = x - boxW / 2;
    const boxY = y - 78;

    ctx.fillStyle = 'rgba(13, 10, 22, 0.92)';
    ctx.strokeStyle = '#e8b966';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f3d28f';
    ctx.fillText('Z / X  ROTATE   ·   F  LATCH', x, boxY + 13);

    // Tension bar inside prompt
    const barW = 140;
    const barH = 5;
    const barX = x - barW / 2;
    const barY = boxY + 25;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = facet.primary;
    ctx.fillRect(barX, barY, barW * chain.tension, barH);

    ctx.font = '500 10px Inter, sans-serif';
    ctx.fillStyle = '#bfb4d4';
    ctx.fillText(`${chain.name.toUpperCase()} · ${tensionPct}%`, x, boxY - 9);
    ctx.restore();
  }
}

  ns.ChainSystem = ChainSystem;
})((window.GeodeShift = window.GeodeShift || {}));
