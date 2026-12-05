import { CONFIG } from './config.js';

/**
 * Two competing subterranean supply output chutes (West & East)
 * with separate supply counters, delivery tracking, and visual progress.
 */
export class ChuteSystem {
  constructor() {
    this.quota = 10;
    this.reset();
  }

  reset() {
    this.chutes = {
      west: {
        id: 'west',
        name: 'WEST KILN',
        x: CONFIG.CAVERN_BOUNDS.LEFT,
        y: 226,
        width: 34,
        height: 64,
        side: 'left',
        facetIndex: 0,
        deliveries: 0,
        flashTimer: 0,
      },
      east: {
        id: 'east',
        name: 'EAST FORGE',
        x: CONFIG.CAVERN_BOUNDS.RIGHT - 34,
        y: 218,
        width: 34,
        height: 64,
        side: 'right',
        facetIndex: 1,
        deliveries: 0,
        flashTimer: 0,
      },
    };
    this.popups = [];
  }

  /**
   * Record a supply delivery to either 'west' or 'east' chute.
   * @param {'west' | 'east'} chuteId
   * @param {number} [amount=1]
   * @param {number} [sourceX]
   * @param {number} [sourceY]
   */
  recordDelivery(chuteId, amount = 1, sourceX, sourceY) {
    const chute = this.chutes[chuteId];
    if (!chute) return;

    chute.deliveries += amount;
    chute.flashTimer = 0.45;

    this.popups.push({
      x: sourceX ?? chute.x + chute.width / 2,
      y: (sourceY ?? chute.y) - 18,
      text: `+${amount} ${chute.name}`,
      color: CONFIG.FACETS[chute.facetIndex].core,
      life: 1.0,
      maxLife: 1.0,
    });
  }

  getSummary() {
    return {
      west: this.chutes.west.deliveries,
      east: this.chutes.east.deliveries,
      quota: this.quota,
    };
  }

  update(dt) {
    for (const key of ['west', 'east']) {
      const chute = this.chutes[key];
      if (chute.flashTimer > 0) {
        chute.flashTimer = Math.max(0, chute.flashTimer - dt);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= 28 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  render(ctx) {
    this._drawChute(ctx, this.chutes.west);
    this._drawChute(ctx, this.chutes.east);
    this._drawPopups(ctx);
  }

  _drawChute(ctx, chute) {
    const facet = CONFIG.FACETS[chute.facetIndex];
    const progress = Math.min(1, chute.deliveries / this.quota);
    const flashing = chute.flashTimer > 0;

    ctx.save();
    ctx.translate(chute.x, chute.y);

    // Chute hopper funnel
    ctx.fillStyle = '#181226';
    ctx.strokeStyle = flashing ? facet.core : facet.primary;
    ctx.lineWidth = flashing ? 2.6 : 1.8;
    if (flashing) {
      ctx.shadowColor = facet.primary;
      ctx.shadowBlur = 18;
    }

    ctx.beginPath();
    if (chute.side === 'left') {
      ctx.moveTo(0, -chute.height / 2);
      ctx.lineTo(chute.width + 10, -chute.height / 2 - 8);
      ctx.lineTo(chute.width, chute.height / 2);
      ctx.lineTo(0, chute.height / 2);
    } else {
      ctx.moveTo(chute.width, -chute.height / 2);
      ctx.lineTo(-10, -chute.height / 2 - 8);
      ctx.lineTo(0, chute.height / 2);
      ctx.lineTo(chute.width, chute.height / 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Vertical delivery progress fill inside chute
    const innerH = chute.height - 12;
    const fillH = innerH * progress;
    const barX = chute.side === 'left' ? 7 : chute.width - 15;
    const barY = chute.height / 2 - 6;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(barX, barY - innerH, 8, innerH);
    ctx.fillStyle = facet.primary;
    ctx.fillRect(barX, barY - fillH, 8, fillH);

    // Label & live counter above chute
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = facet.core;
    ctx.fillText(
      `${chute.name} ${chute.deliveries}/${this.quota}`,
      chute.width / 2,
      -chute.height / 2 - 18
    );

    ctx.restore();
  }

  _drawPopups(ctx) {
    ctx.save();
    ctx.font = '700 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (const p of this.popups) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}
