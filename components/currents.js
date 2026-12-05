(function (ns) {
  const { CONFIG } = ns;

  const CURRENT_PRESETS = [
  { label: 'EASTWARD DRIFT', direction: 1, strength: 0.45, duration: 10 },
  { label: 'WESTWARD SURGE', direction: -1, strength: 0.85, duration: 11 },
  { label: 'SLACK TIDE', direction: 0, strength: 0.1, duration: 6 },
  { label: 'EASTWARD TORRENT', direction: 1, strength: 0.95, duration: 11 },
  { label: 'WESTWARD EBB', direction: -1, strength: 0.5, duration: 10 },
];

/**
 * Underground shifting water currents with changing directions/strengths,
 * floating objects, animated current particles, and clear player indicators.
 */
class WaterCurrentSystem {
  constructor() {
    this.waterY = 598;
    this.waterHeight = 44;
    this.reset();
  }

  reset() {
    this.presetIndex = 0;
    this.strengthScale = 1.0;
    this.speedScale = 1.0;
    const first = CURRENT_PRESETS[0];
    this.direction = first.direction;
    this.strength = first.strength;
    this.targetDirection = first.direction;
    this.targetStrength = first.strength;
    this.label = first.label;
    this.phaseTimer = first.duration;
    this.phaseDuration = first.duration;
    this.shiftNoticeTimer = 0;

    this.particles = this._createCurrentParticles();
    this.floaters = this._createFloatingObjects();
  }

  loadLevel(levelCfg) {
    this.reset();
    if (levelCfg?.currents) {
      this.strengthScale = levelCfg.currents.strengthScale ?? 1.0;
      this.speedScale = levelCfg.currents.speedScale ?? 1.0;
    }
  }

  _createCurrentParticles() {
    const list = [];
    for (let i = 0; i < 42; i++) {
      list.push({
        x: CONFIG.CAVERN_BOUNDS.LEFT + Math.random() * (CONFIG.CAVERN_BOUNDS.RIGHT - CONFIG.CAVERN_BOUNDS.LEFT),
        y: this.waterY + 4 + Math.random() * (this.waterHeight - 8),
        len: 10 + Math.random() * 18,
        speedScale: 0.7 + Math.random() * 0.6,
        alpha: 0.2 + Math.random() * 0.4,
      });
    }
    return list;
  }

  _createFloatingObjects() {
    return [
      { x: 260, y: this.waterY + 4, vx: 0, w: 26, h: 12, bobPhase: 0.0, facetIndex: 0 },
      { x: 520, y: this.waterY + 5, vx: 0, w: 22, h: 11, bobPhase: 1.4, facetIndex: 2 },
      { x: 810, y: this.waterY + 4, vx: 0, w: 28, h: 12, bobPhase: 2.7, facetIndex: 1 },
      { x: 1040, y: this.waterY + 5, vx: 0, w: 20, h: 10, bobPhase: 4.1, facetIndex: 2 },
    ];
  }

  /**
   * Net horizontal force applied by the water current.
   * @returns {number}
   */
  getForce() {
    return this.direction * this.strength;
  }

  update(dt, elapsed) {
    this.phaseTimer -= dt;
    if (this.shiftNoticeTimer > 0) {
      this.shiftNoticeTimer = Math.max(0, this.shiftNoticeTimer - dt);
    }

    if (this.phaseTimer <= 0) {
      this.presetIndex = (this.presetIndex + 1) % CURRENT_PRESETS.length;
      const next = CURRENT_PRESETS[this.presetIndex];
      this.targetDirection = next.direction;
      this.targetStrength = next.strength;
      this.label = next.label;
      this.phaseDuration = next.duration;
      this.phaseTimer = next.duration;
      this.shiftNoticeTimer = 2.4;
    }

    // Smoothly ramp direction & strength so changes feel physical and readable
    const ramp = Math.min(1, dt * 1.4 * this.speedScale);
    this.direction += (this.targetDirection - this.direction) * ramp;
    this.strength += (this.targetStrength * this.strengthScale - this.strength) * ramp;

    const minX = CONFIG.CAVERN_BOUNDS.LEFT + 8;
    const maxX = CONFIG.CAVERN_BOUNDS.RIGHT - 8;
    const flowVel = this.direction * this.strength * 190;

    // Update animated current particles
    for (const p of this.particles) {
      const baseDrift = Math.abs(flowVel) < 8 ? 10 : flowVel;
      p.x += baseDrift * p.speedScale * dt;
      if (p.x > maxX) p.x = minX;
      if (p.x < minX) p.x = maxX;
    }

    // Update floating objects (buoys / supply crates)
    for (const obj of this.floaters) {
      const targetVx = this.direction * this.strength * 95;
      obj.vx += (targetVx - obj.vx) * Math.min(1, dt * 2.5);
      obj.x += obj.vx * dt;
      obj.y = this.waterY + 3 + Math.sin(elapsed * 2.6 + obj.bobPhase) * 2.5;

      if (obj.x - obj.w / 2 < minX) {
        obj.x = minX + obj.w / 2;
        obj.vx = Math.abs(obj.vx) * 0.3;
      } else if (obj.x + obj.w / 2 > maxX) {
        obj.x = maxX - obj.w / 2;
        obj.vx = -Math.abs(obj.vx) * 0.3;
      }
    }
  }

  renderWaterAndParticles(ctx, elapsed) {
    const left = CONFIG.CAVERN_BOUNDS.LEFT - 8;
    const right = CONFIG.CAVERN_BOUNDS.RIGHT + 8;
    const width = right - left;

    ctx.save();

    // Translucent bioluminescent subterranean water band
    const waterGrad = ctx.createLinearGradient(0, this.waterY, 0, this.waterY + this.waterHeight);
    waterGrad.addColorStop(0, 'rgba(34, 150, 212, 0.22)');
    waterGrad.addColorStop(0.5, 'rgba(20, 82, 138, 0.34)');
    waterGrad.addColorStop(1, 'rgba(9, 26, 52, 0.55)');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(left, this.waterY, width, this.waterHeight);

    // Animated surface wave line
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = left; x <= right; x += 24) {
      const wave =
        Math.sin(x * 0.03 - elapsed * 2.5 * (this.direction || 0.4)) *
        (1.5 + this.strength * 2.2);
      const y = this.waterY + wave;
      if (x === left) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Directional flow chevrons inside the water so direction is unmistakable
    if (Math.abs(this.direction) > 0.15) {
      const dirSign = Math.sign(this.direction);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.18 + this.strength * 0.25})`;
      ctx.lineWidth = 1.8;
      const offset = ((elapsed * 65 * dirSign) % 140 + 140) % 140;
      for (let x = left + offset; x < right - 20; x += 140) {
        const cy = this.waterY + this.waterHeight * 0.52;
        ctx.beginPath();
        ctx.moveTo(x - 6 * dirSign, cy - 5);
        ctx.lineTo(x + 4 * dirSign, cy);
        ctx.lineTo(x - 6 * dirSign, cy + 5);
        ctx.stroke();
      }
    }

    // Animated current streak particles
    for (const p of this.particles) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha * (0.4 + this.strength * 0.6)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.len * (this.direction || 0.35), p.y);
      ctx.stroke();
    }

    // Floating crystal buoys / supply rafts
    for (const obj of this.floaters) {
      const facet = CONFIG.FACETS[obj.facetIndex];
      ctx.save();
      ctx.translate(obj.x, obj.y);
      ctx.fillStyle = '#241a35';
      ctx.strokeStyle = '#8b7d6b';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-obj.w / 2, -obj.h / 2, obj.w, obj.h);
      ctx.strokeRect(-obj.w / 2, -obj.h / 2, obj.w, obj.h);

      // Glowing crystal beacon on the floater
      ctx.fillStyle = facet.primary;
      ctx.shadowColor = facet.primary;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(0, -obj.h / 2 - 6);
      ctx.lineTo(4, -obj.h / 2);
      ctx.lineTo(-4, -obj.h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Top-center HUD indicator so the player can clearly read current direction,
   * strength, and upcoming current shifts.
   */
  renderIndicator(ctx, width) {
    const cx = width / 2;
    const y = 16;
    const boxW = 248;
    const boxH = 38;
    const imminent = this.phaseTimer <= 2.2;
    const shiftingNow = this.shiftNoticeTimer > 0;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 9, 19, 0.86)';
    ctx.strokeStyle = shiftingNow
      ? '#38bdf8'
      : imminent
      ? '#f59e0b'
      : 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = shiftingNow || imminent ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, y, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    const arrow =
      this.targetDirection > 0.2
        ? '>>>'
        : this.targetDirection < -0.2
        ? '<<<'
        : '—';
    const pct = Math.round(this.strength * 100);

    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = shiftingNow ? '#7dd3fc' : imminent ? '#fcd34d' : '#e0f2fe';

    const title = shiftingNow
      ? `CURRENT SHIFT: ${this.label}`
      : `${arrow}  ${this.label} · ${pct}%  ${arrow}`;
    ctx.fillText(title, cx, y + 13);

    // Phase countdown bar
    const barW = boxW - 32;
    const barH = 4;
    const ratio = Math.max(0, Math.min(1, this.phaseTimer / this.phaseDuration));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(cx - barW / 2, y + 26, barW, barH);
    ctx.fillStyle = imminent ? '#f59e0b' : '#38bdf8';
    ctx.fillRect(cx - barW / 2, y + 26, barW * ratio, barH);

    ctx.restore();
  }
}

  ns.WaterCurrentSystem = WaterCurrentSystem;
})((window.GeodeShift = window.GeodeShift || {}));
