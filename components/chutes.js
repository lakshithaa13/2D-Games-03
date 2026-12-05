(function (ns) {
  const { CONFIG } = ns;

  const OBJECTIVES = [
  {
    name: 'TWIN RESONANCE',
    westTarget: 3,
    eastTarget: 2,
    maxImbalance: 2,
    bonusScore: 120,
  },
  {
    name: 'EMBER SURGE',
    westTarget: 2,
    eastTarget: 4,
    maxImbalance: 2,
    bonusScore: 160,
  },
  {
    name: 'AMETHYST CRUCIBLE',
    westTarget: 5,
    eastTarget: 3,
    maxImbalance: 2,
    bonusScore: 200,
  },
  {
    name: 'GRAND EQUILIBRIUM',
    westTarget: 5,
    eastTarget: 5,
    maxImbalance: 1,
    bonusScore: 260,
  },
];

/**
 * Two competing subterranean supply output chutes (West & East)
 * with asymmetric delivery requirements, supply distribution puzzle rules,
 * balance rewards, and real-time visual feedback.
 */
class ChuteSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.objectiveIndex = 0;
    const obj = OBJECTIVES[0];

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
        target: obj.westTarget,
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
        target: obj.eastTarget,
        flashTimer: 0,
      },
    };

    this.maxImbalance = obj.maxImbalance;
    this.objectiveName = obj.name;
    this.bonusScore = obj.bonusScore;
    this.popups = [];
    this.rewardBannerTimer = 0;
    this.rewardBannerText = '';
  }

  loadLevel(levelCfg) {
    this.reset();
    const obj = levelCfg?.objective;
    if (!obj) return;
    this.objectiveName = obj.name;
    this.maxImbalance = obj.maxImbalance;
    this.bonusScore = obj.bonusScore;
    this.chutes.west.target = obj.westTarget;
    this.chutes.east.target = obj.eastTarget;
  }

  getBalanceState() {
    const diff = this.chutes.west.deliveries - this.chutes.east.deliveries;
    const absDiff = Math.abs(diff);
    const balanced = absDiff <= this.maxImbalance;
    const westDone = this.chutes.west.deliveries >= this.chutes.west.target;
    const eastDone = this.chutes.east.deliveries >= this.chutes.east.target;
    return {
      diff,
      absDiff,
      balanced,
      westDone,
      eastDone,
      complete: westDone && eastDone && balanced,
    };
  }

  /**
   * Record a supply delivery and check if the balancing puzzle objective is complete.
   * @param {'west' | 'east'} chuteId
   * @param {number} [amount=1]
   * @param {number} [sourceX]
   * @param {number} [sourceY]
   * @returns {{ completed: boolean, bonusScore: number, balanced: boolean }}
   */
  recordDelivery(chuteId, amount = 1, sourceX, sourceY) {
    const chute = this.chutes[chuteId];
    if (!chute) return { completed: false, bonusScore: 0, balanced: true };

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

    const state = this.getBalanceState();
    if (state.complete) {
      const earned = this.bonusScore;
      this.rewardBannerText = `${this.objectiveName} COMPLETE · +${earned} RESONANCE`;
      this.rewardBannerTimer = 2.8;
      return { completed: true, bonusScore: earned, balanced: true };
    }

    if (!state.balanced) {
      const targetHint = state.diff > 0 ? 'EAST FORGE' : 'WEST KILN';
      this.popups.push({
        x: CONFIG.LOGICAL_WIDTH / 2,
        y: 112,
        text: `IMBALANCED — DELIVER TO ${targetHint}`,
        color: '#f87171',
        life: 1.4,
        maxLife: 1.4,
      });
    }

    return { completed: false, bonusScore: 0, balanced: state.balanced };
  }

  _advanceObjective() {
    this.objectiveIndex = (this.objectiveIndex + 1) % OBJECTIVES.length;
    const next = OBJECTIVES[this.objectiveIndex];
    this.objectiveName = next.name;
    this.maxImbalance = next.maxImbalance;
    this.bonusScore = next.bonusScore;
    this.chutes.west.deliveries = 0;
    this.chutes.west.target = next.westTarget;
    this.chutes.east.deliveries = 0;
    this.chutes.east.target = next.eastTarget;
  }

  getSummary() {
    return {
      west: this.chutes.west.deliveries,
      westTarget: this.chutes.west.target,
      east: this.chutes.east.deliveries,
      eastTarget: this.chutes.east.target,
      objectiveName: this.objectiveName,
    };
  }

  update(dt) {
    for (const key of ['west', 'east']) {
      const chute = this.chutes[key];
      if (chute.flashTimer > 0) {
        chute.flashTimer = Math.max(0, chute.flashTimer - dt);
      }
    }

    if (this.rewardBannerTimer > 0) {
      this.rewardBannerTimer = Math.max(0, this.rewardBannerTimer - dt);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y -= 26 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  render(ctx) {
    const balance = this.getBalanceState();
    this._drawChute(ctx, this.chutes.west, !balance.balanced && balance.diff > 0);
    this._drawChute(ctx, this.chutes.east, !balance.balanced && balance.diff < 0);
    this._drawBalanceGauge(ctx, balance);
    this._drawPopups(ctx);
    if (this.rewardBannerTimer > 0) {
      this._drawRewardBanner(ctx);
    }
  }

  _drawChute(ctx, chute, isOverloaded) {
    const facet = CONFIG.FACETS[chute.facetIndex];
    const progress = Math.min(1, chute.deliveries / Math.max(1, chute.target));
    const flashing = chute.flashTimer > 0;
    const met = chute.deliveries >= chute.target;

    ctx.save();
    ctx.translate(chute.x, chute.y);

    // Chute hopper funnel
    ctx.fillStyle = '#181226';
    ctx.strokeStyle = isOverloaded
      ? '#f87171'
      : met
      ? '#34d399'
      : flashing
      ? facet.core
      : facet.primary;
    ctx.lineWidth = flashing || isOverloaded ? 2.6 : 1.8;
    if (flashing || isOverloaded) {
      ctx.shadowColor = isOverloaded ? '#ef4444' : facet.primary;
      ctx.shadowBlur = 16;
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
    ctx.fillStyle = met ? '#34d399' : facet.primary;
    ctx.fillRect(barX, barY - fillH, 8, fillH);

    // Label & live target counter above chute
    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isOverloaded ? '#fca5a5' : met ? '#6ee7b7' : facet.core;
    ctx.fillText(
      `${chute.name} ${chute.deliveries}/${chute.target}`,
      chute.width / 2,
      -chute.height / 2 - 18
    );

    ctx.restore();
  }

  _drawBalanceGauge(ctx, balance) {
    const cx = CONFIG.LOGICAL_WIDTH / 2;
    const y = 62;
    const boxW = 264;
    const boxH = 34;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 9, 19, 0.84)';
    ctx.strokeStyle = balance.balanced ? 'rgba(232, 185, 102, 0.45)' : '#f87171';
    ctx.lineWidth = balance.balanced ? 1.2 : 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - boxW / 2, y, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = balance.balanced ? '#f3d28f' : '#fca5a5';
    const lagging = balance.diff > 0 ? 'EAST' : 'WEST';
    const status = balance.balanced
      ? `W ${this.chutes.west.deliveries}/${this.chutes.west.target} · E ${this.chutes.east.deliveries}/${this.chutes.east.target} · MAX Δ ${this.maxImbalance}`
      : `IMBALANCED (Δ ${balance.absDiff} > ${this.maxImbalance}) · HAUL TO ${lagging}`;
    ctx.fillText(status, cx, y + 11);

    // Balance needle bar
    const trackW = 148;
    const trackX = cx - trackW / 2;
    const trackY = y + 23;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(trackX, trackY, trackW, 4);

    // Center safe tick
    ctx.fillStyle = '#e8b966';
    ctx.fillRect(cx - 1, trackY - 2, 2, 8);

    const clamped = Math.max(-3, Math.min(3, -balance.diff));
    const needleX = cx + (clamped / 3) * (trackW / 2 - 6);
    ctx.fillStyle = balance.balanced ? '#34d399' : '#ef4444';
    ctx.beginPath();
    ctx.arc(needleX, trackY + 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRewardBanner(ctx) {
    const cx = CONFIG.LOGICAL_WIDTH / 2;
    const y = 122;
    const alpha = Math.min(1, this.rewardBannerTimer);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20, 15, 34, 0.92)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 170, y - 15, 340, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 12px Cinzel, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(this.rewardBannerText, cx, y);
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

  ns.ChuteSystem = ChuteSystem;
})((window.GeodeShift = window.GeodeShift || {}));
