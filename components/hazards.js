(function (ns) {
  const { CONFIG, aabbOverlap, getEntityAABB } = ns;

  /**
   * Manages dangerous resonant crystal shard obstacles with clear
   * warning telegraphs, fair hitboxes, and readable danger visuals.
   */
  class HazardSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.hazards = [];
    this.spawnTimer = 2.4;
    this.enabled = true;
    this.allowSpires = true;
    this.spawnInterval = 4.0;
    this.lanceSpeed = 250;
  }

  loadLevel(levelCfg) {
    this.reset();
    if (levelCfg?.hazards) {
      this.enabled = Boolean(levelCfg.hazards.enabled);
      this.allowSpires = Boolean(levelCfg.hazards.allowSpires);
      this.spawnInterval = levelCfg.hazards.spawnInterval ?? 4.0;
      this.lanceSpeed = levelCfg.hazards.lanceSpeed ?? 250;
      this.spawnTimer = 2.0;
    }
  }

  update(dt, depth = 1) {
    if (!this.enabled) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnHazard(depth);
      this.spawnTimer = Math.max(2.0, this.spawnInterval - (depth - 1) * 0.12);
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.pulsePhase += dt * 7;

      if (h.phase === 'warning') {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.phase = 'active';
          h.timer = h.activeDuration;
        }
        continue;
      }

      if (h.kind === 'lance') {
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        const margin = 80;
        if (
          h.x < -margin ||
          h.x > CONFIG.LOGICAL_WIDTH + margin ||
          h.y < -margin ||
          h.y > CONFIG.LOGICAL_HEIGHT + margin
        ) {
          this.hazards.splice(i, 1);
        }
      } else {
        // Erupting floor/platform crystal spire
        h.timer -= dt;
        if (h.timer <= 0) {
          this.hazards.splice(i, 1);
        }
      }
    }
  }

  _spawnHazard(depth) {
    const isLance = !this.allowSpires || Math.random() < 0.55;
    if (isLance) {
      // Horizontal resonant crystal lance across cavern with 1.15s warning telegraph
      const fromLeft = Math.random() < 0.5;
      const yOptions = [245, 345, 455, 595];
      const y = yOptions[Math.floor(Math.random() * yOptions.length)];
      const speed = this.lanceSpeed + (depth - 1) * 12;

      this.hazards.push({
        kind: 'lance',
        phase: 'warning',
        timer: 1.15,
        warningDuration: 1.15,
        activeDuration: 6.0,
        x: fromLeft ? CONFIG.CAVERN_BOUNDS.LEFT + 18 : CONFIG.CAVERN_BOUNDS.RIGHT - 18,
        y,
        vx: fromLeft ? speed : -speed,
        vy: 0,
        dir: fromLeft ? 1 : -1,
        width: 38,
        height: 18,
        pulsePhase: 0,
      });
    } else {
      // Erupting resonant crystal cluster on the main cavern floor
      const minX = CONFIG.CAVERN_BOUNDS.LEFT + 70;
      const maxX = CONFIG.CAVERN_BOUNDS.RIGHT - 70;
      const x = minX + Math.random() * (maxX - minX);
      const y = 638;

      this.hazards.push({
        kind: 'spire',
        phase: 'warning',
        timer: 1.25,
        warningDuration: 1.25,
        activeDuration: 2.3,
        x,
        y,
        vx: 0,
        vy: 0,
        width: 34,
        height: 48,
        pulsePhase: 0,
      });
    }
  }

  /**
   * Check AABB collision between player and active hazards (forgiving hitbox).
   * @param {object} player
   * @returns {object | null}
   */
  checkPlayerCollision(player) {
    if (player.isInvulnerable()) return null;

    const playerBox = getEntityAABB(player);
    // Slightly inset player box for fair dodging
    playerBox.x += 5;
    playerBox.y += 5;
    playerBox.w -= 10;
    playerBox.h -= 10;

    for (const h of this.hazards) {
      if (h.phase !== 'active') continue;

      const hazardBox =
        h.kind === 'spire'
          ? {
              x: h.x - h.width * 0.38,
              y: h.y - h.height * 0.84,
              w: h.width * 0.76,
              h: h.height * 0.84,
            }
          : {
              x: h.x - h.width * 0.4,
              y: h.y - h.height * 0.38,
              w: h.width * 0.8,
              h: h.height * 0.76,
            };

      if (aabbOverlap(playerBox, hazardBox)) {
        return h;
      }
    }
    return null;
  }

  render(ctx) {
    for (const h of this.hazards) {
      if (h.phase === 'warning') {
        this._drawWarning(ctx, h);
      } else if (h.kind === 'lance') {
        this._drawLance(ctx, h);
      } else {
        this._drawSpire(ctx, h);
      }
    }
  }

  _drawWarning(ctx, h) {
    const progress = 1 - Math.max(0, h.timer / h.warningDuration);
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(h.pulsePhase * 1.4));

    ctx.save();
    if (h.kind === 'lance') {
      // Dashed trajectory preview line across the cavern
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.22 + progress * 0.45})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(CONFIG.CAVERN_BOUNDS.LEFT, h.y);
      ctx.lineTo(CONFIG.CAVERN_BOUNDS.RIGHT, h.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warning diamond beacon at launch wall
      ctx.translate(h.x, h.y);
      ctx.globalAlpha = blink;
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(12 * h.dir, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-8 * h.dir, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Ground fissure glow & rising warning rune before spire eruption
      ctx.translate(h.x, h.y);
      ctx.globalAlpha = blink;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 * (0.6 + progress * 0.5), 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, -24 - progress * 10);
      ctx.stroke();

      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(0, -4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLance(ctx, h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(h.dir, 1);

    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1.8;

    // Jagged resonant crystal spearhead
    ctx.beginPath();
    ctx.moveTo(-20, -4);
    ctx.lineTo(-6, -10);
    ctx.lineTo(22, 0);
    ctx.lineTo(-6, 10);
    ctx.lineTo(-20, 4);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright core
    ctx.fillStyle = '#fee2e2';
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(12, 0);
    ctx.lineTo(-6, 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawSpire(ctx, h) {
    const eruptScale = Math.min(1, (h.activeDuration - h.timer) * 6 + 0.25);

    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(1, eruptScale);

    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#fecaca';
    ctx.lineWidth = 1.6;

    // Three jagged resonant hazard spikes
    const spikes = [
      { ox: -11, h: 32, w: 9, tilt: -0.18 },
      { ox: 0, h: 48, w: 12, tilt: 0 },
      { ox: 11, h: 30, w: 9, tilt: 0.18 },
    ];

    for (const s of spikes) {
      ctx.save();
      ctx.translate(s.ox, 0);
      ctx.rotate(s.tilt);
      ctx.beginPath();
      ctx.moveTo(-s.w / 2, 0);
      ctx.lineTo(0, -s.h);
      ctx.lineTo(s.w / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}

  ns.HazardSystem = HazardSystem;
})((window.GeodeShift = window.GeodeShift || {}));
