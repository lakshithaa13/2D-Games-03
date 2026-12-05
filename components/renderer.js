import { CONFIG } from './config.js';

/**
 * Dark fantasy 2D Canvas renderer for GEODE SHIFT.
 */
export class GameRenderer {
  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  constructor(ctx) {
    this.ctx = ctx;
  }

  /**
   * Render a complete frame from the current game state.
   * @param {object} state
   */
  render(state) {
    const { ctx } = this;
    const width = CONFIG.LOGICAL_WIDTH;
    const height = CONFIG.LOGICAL_HEIGHT;

    ctx.save();
    this._drawCavernBackdrop(ctx, width, height, state.elapsed);
    this._drawAmbientMotes(ctx, state.motes);
    this._drawPulses(ctx, state.pulses);
    this._drawShards(ctx, state.shards);
    this._drawParticles(ctx, state.particles);
    this._drawPlayerCore(ctx, state.player, state.elapsed);
    this._drawFacetSelector(ctx, state.player, width, height);
    ctx.restore();
  }

  _drawCavernBackdrop(ctx, width, height, elapsed) {
    const cx = width / 2;
    const cy = height / 2;

    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, width * 0.65);
    bgGrad.addColorStop(0, CONFIG.PALETTE.BG_INNER);
    bgGrad.addColorStop(1, CONFIG.PALETTE.BG_OUTER);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle rotating arcane rune rings in the sanctum floor
    ctx.save();
    ctx.translate(cx, cy);

    ctx.strokeStyle = CONFIG.PALETTE.RUNE_RING;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 210, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = CONFIG.PALETTE.RUNE_LINE;
    ctx.beginPath();
    ctx.arc(0, 0, 310, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(elapsed * 0.06);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 185, Math.sin(angle) * 185);
      ctx.lineTo(Math.cos(angle) * 235, Math.sin(angle) * 235);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAmbientMotes(ctx, motes) {
    for (const mote of motes) {
      ctx.fillStyle = `rgba(220, 195, 255, ${mote.alpha})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawPulses(ctx, pulses) {
    for (const pulse of pulses) {
      const facet = CONFIG.FACETS[pulse.facetIndex];
      ctx.save();
      ctx.strokeStyle = facet.primary;
      ctx.globalAlpha = pulse.alpha;
      ctx.lineWidth = 4;
      ctx.shadowColor = facet.primary;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawShards(ctx, shards) {
    for (const shard of shards) {
      const facet = CONFIG.FACETS[shard.facetIndex];
      ctx.save();
      ctx.translate(shard.x, shard.y);
      ctx.rotate(shard.angle);

      ctx.shadowColor = facet.primary;
      ctx.shadowBlur = 14;
      ctx.fillStyle = facet.primary;
      ctx.strokeStyle = facet.core;
      ctx.lineWidth = 1.5;

      // Elongated crystal diamond
      const r = shard.radius;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.3);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r * 1.3);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPlayerCore(ctx, player, elapsed) {
    const facet = CONFIG.FACETS[player.facetIndex];

    ctx.save();
    ctx.translate(player.x, player.y);

    // Outer resonance aura
    const auraGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, player.radius * 2.1);
    auraGrad.addColorStop(0, facet.glow);
    auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Geode hexagonal body
    ctx.rotate(elapsed * 0.75);
    ctx.shadowColor = facet.primary;
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#181126';
    ctx.strokeStyle = facet.primary;
    ctx.lineWidth = 3;

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * player.radius;
      const py = Math.sin(a) * player.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner glowing crystal core
    ctx.rotate(-elapsed * 1.4);
    ctx.fillStyle = facet.core;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const px = Math.cos(a) * (player.radius * 0.45);
      const py = Math.sin(a) * (player.radius * 0.45);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawFacetSelector(ctx, player, width, height) {
    const pillWidth = 108;
    const gap = 12;
    const totalWidth = CONFIG.FACETS.length * pillWidth + (CONFIG.FACETS.length - 1) * gap;
    const startX = (width - totalWidth) / 2;
    const y = height - 48;

    ctx.save();
    ctx.font = '600 12px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    CONFIG.FACETS.forEach((facet, idx) => {
      const x = startX + idx * (pillWidth + gap);
      const active = idx === player.facetIndex;

      ctx.fillStyle = active ? 'rgba(28, 21, 43, 0.92)' : 'rgba(12, 9, 19, 0.72)';
      ctx.strokeStyle = active ? facet.primary : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = active ? 2 : 1;

      this._roundRect(ctx, x, y, pillWidth, 30, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? facet.core : '#9b92a8';
      ctx.fillText(`${idx + 1} · ${facet.name.toUpperCase()}`, x + pillWidth / 2, y + 15);
    });

    // Integrity pips (top-left of canvas)
    const pipStartX = 24;
    const pipY = 26;
    for (let i = 0; i < CONFIG.PLAYER.MAX_INTEGRITY; i++) {
      ctx.fillStyle =
        i < player.integrity
          ? CONFIG.PALETTE.INTEGRITY_FILL
          : CONFIG.PALETTE.INTEGRITY_EMPTY;
      ctx.beginPath();
      ctx.moveTo(pipStartX + i * 24, pipY - 8);
      ctx.lineTo(pipStartX + i * 24 + 8, pipY);
      ctx.lineTo(pipStartX + i * 24, pipY + 8);
      ctx.lineTo(pipStartX + i * 24 - 8, pipY);
      ctx.closePath();
      ctx.fill();
    }

    // Pulse readiness bar
    const barW = 92;
    const barH = 6;
    const barX = width - barW - 24;
    const barY = 23;
    const readyRatio =
      1 - Math.min(1, player.pulseCooldown / CONFIG.PLAYER.PULSE_COOLDOWN);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    this._roundRect(ctx, barX, barY, barW, barH, 3);
    ctx.fill();

    ctx.fillStyle = readyRatio >= 1 ? '#f3d28f' : '#a855f7';
    this._roundRect(ctx, barX, barY, barW * readyRatio, barH, 3);
    ctx.fill();

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
