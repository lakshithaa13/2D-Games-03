(function (ns) {
  const { CONFIG } = ns;

  /**
   * Dark fantasy 2D Canvas renderer for GEODE SHIFT.
   */
  class GameRenderer {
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
    if (state.shakeTimer > 0) {
      const mag = 6 * (state.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    state.environment.renderBackground(ctx, state.elapsed);
    state.environment.renderMidground(ctx, state.elapsed);
    state.waterCurrents.renderWaterAndParticles(ctx, state.elapsed);
    state.chuteSystem.render(ctx);
    state.mechanismSystem.render(ctx, state.elapsed, state.chainSystem.chains);
    state.chainSystem.render(ctx, state.elapsed);
    state.bargeSystem.render(ctx);
    state.hazardSystem.render(ctx);
    this._drawPulses(ctx, state.pulses);
    this._drawShards(ctx, state.shards);
    this._drawParticles(ctx, state.particles);
    state.player.render(ctx);
    state.environment.renderForeground(ctx, state.elapsed);
    state.waterCurrents.renderIndicator(ctx, width);
    this._drawFacetSelector(ctx, state.player, width, height);

    if (state.levelBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.levelBannerTimer);
      ctx.fillStyle = 'rgba(13, 10, 22, 0.9)';
      ctx.strokeStyle = '#e8b966';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(width / 2 - 190, 146, 380, 34, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 13px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f3d28f';
      ctx.fillText(state.levelBannerText, width / 2, 163);
      ctx.restore();
    }

    if (state.damageFlashTimer > 0) {
      const alpha = (state.damageFlashTimer / 0.35) * 0.32;
      ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
      ctx.fillRect(0, 0, width, height);
    }

    if (state.transition) {
      this._drawLevelTransition(ctx, state.transition, width, height);
    }

    ctx.restore();
  }

  _drawLevelTransition(ctx, tr, width, height) {
    const progress =
      tr.phase === 'out'
        ? Math.min(1, tr.timer / tr.halfDuration)
        : 1 - Math.min(1, (tr.timer - tr.halfDuration) / (tr.totalDuration - tr.halfDuration));

    ctx.save();
    ctx.fillStyle = `rgba(5, 4, 10, ${progress * 0.92})`;
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const ringRadius = 40 + progress * 240;

    ctx.strokeStyle = `rgba(232, 185, 102, ${progress * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    if (tr.phase === 'out') {
      ctx.font = '700 22px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(243, 210, 143, ${progress})`;
      ctx.fillText(tr.title, cx, cy);
    }

    ctx.restore();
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

  ns.GameRenderer = GameRenderer;
})((window.GeodeShift = window.GeodeShift || {}));
