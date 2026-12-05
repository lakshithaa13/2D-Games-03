(function (ns) {
  const { CONFIG } = ns;

  const INTERACT_RADIUS = 76;

  /**
   * Interactive switches, levers, doors/barriers, and mechanical platforms
   * connected via visible arcane conduits to puzzle mechanisms & capstans.
   */
  class MechanismSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.enabled = true;
    this.switches = [
      {
        id: 'west-gate-lever',
        kind: 'lever',
        label: 'SANCTUM GATE',
        x: 410,
        y: 638,
        active: false,
        animAngle: -0.55,
        inRange: false,
        facetIndex: 0,
        targetIds: ['west-barrier'],
      },
      {
        id: 'bridge-lever',
        kind: 'lever',
        label: 'BRIDGE LIFT',
        x: 560,
        y: 554,
        active: false,
        animAngle: -0.55,
        inRange: false,
        facetIndex: 2,
        targetIds: ['center-lift'],
      },
      {
        id: 'east-rune-switch',
        kind: 'switch',
        label: 'EAST LIFT & CLUTCH',
        x: 860,
        y: 638,
        active: false,
        pressProgress: 0,
        inRange: false,
        facetIndex: 1,
        targetIds: ['east-lift', 'east-capstan'],
      },
    ];

    this.doors = [
      {
        id: 'west-barrier',
        x: 326,
        y: 520,
        w: 22,
        h: 118,
        openProgress: 0,
        facetIndex: 0,
      },
    ];

    this.platforms = [
      {
        id: 'center-lift',
        x: 382,
        y: 560,
        w: 102,
        h: 18,
        restY: 560,
        activeY: 452,
        vy: 0,
        active: false,
        facetIndex: 2,
      },
      {
        id: 'east-lift',
        x: 795,
        y: 564,
        w: 104,
        h: 18,
        restY: 564,
        activeY: 448,
        vy: 0,
        active: false,
        facetIndex: 1,
      },
    ];
  }

  loadLevel(levelCfg) {
    this.reset();
    const cfg = levelCfg?.mechanisms;
    if (!cfg) return;

    // Gate starts open unless gateClosed is true
    const gateLever = this.switches.find((s) => s.id === 'west-gate-lever');
    const door = this.doors[0];
    if (gateLever && door) {
      gateLever.active = !cfg.gateClosed;
      gateLever.animAngle = gateLever.active ? 0.55 : -0.55;
      door.openProgress = gateLever.active ? 1 : 0;
    }

    // Align bridge lever with center platform height
    const bridgeLever = this.switches.find((s) => s.id === 'bridge-lever');
    const centerPlat = levelCfg.platforms?.[1];
    if (bridgeLever && centerPlat) {
      bridgeLever.y = centerPlat.y;
    }

    // Toggle mechanical lifts availability
    this.liftsEnabled = Boolean(cfg.liftsEnabled);
    if (!this.liftsEnabled) {
      this.platforms = [];
      this.switches = this.switches.filter((s) => s.id === 'west-gate-lever');
    }
  }

  /**
   * Returns true if the East Capstan clutch overdrive is energized.
   */
  isEastClutchActive() {
    const sw = this.switches.find((s) => s.id === 'east-rune-switch');
    return Boolean(sw?.active);
  }

  /**
   * Find the nearest switch/lever within interaction range.
   */
  getNearestInteractable(player) {
    let best = null;
    let bestDist = Infinity;

    for (const sw of this.switches) {
      const dist = Math.hypot(player.x - sw.x, player.y - (sw.y - 16));
      if (dist <= INTERACT_RADIUS && dist < bestDist) {
        bestDist = dist;
        best = sw;
      }
    }
    return best ? { item: best, dist: bestDist } : null;
  }

  /**
   * Activate a specific switch/lever and toggle its linked doors/platforms.
   */
  activateSwitch(sw) {
    sw.active = !sw.active;

    for (const plat of this.platforms) {
      if (sw.targetIds.includes(plat.id)) {
        plat.active = sw.active;
      }
    }

    return sw;
  }

  update(dt, player) {
    for (const sw of this.switches) {
      const dist = Math.hypot(player.x - sw.x, player.y - (sw.y - 16));
      sw.inRange = dist <= INTERACT_RADIUS;

      if (sw.kind === 'lever') {
        const targetAngle = sw.active ? 0.55 : -0.55;
        sw.animAngle += (targetAngle - sw.animAngle) * Math.min(1, dt * 10);
      } else {
        const targetPress = sw.active ? 1 : 0;
        sw.pressProgress += (targetPress - sw.pressProgress) * Math.min(1, dt * 10);
      }
    }

    // Update doors/barriers (sync with linked lever)
    const gateLever = this.switches.find((s) => s.id === 'west-gate-lever');
    for (const door of this.doors) {
      const targetOpen = gateLever?.active ? 1 : 0;
      door.openProgress += (targetOpen - door.openProgress) * Math.min(1, dt * 6);
    }

    // Update mechanical platforms
    for (const plat of this.platforms) {
      const targetY = plat.active ? plat.activeY : plat.restY;
      const diff = targetY - plat.y;
      if (Math.abs(diff) < 1) {
        plat.y = targetY;
        plat.vy = 0;
      } else {
        const speed = 110;
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
        plat.vy = step / Math.max(dt, 0.0001);
        plat.y += step;
      }
    }
  }

  getSolidColliders() {
    const solids = [];
    for (const door of this.doors) {
      const remainingH = door.h * (1 - door.openProgress);
      if (remainingH > 12) {
        solids.push({
          x: door.x,
          y: door.y,
          w: door.w,
          h: remainingH,
          kind: 'door',
        });
      }
    }
    return solids;
  }

  getPlatformColliders() {
    return this.platforms.map((p) => ({
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      solid: false,
      vy: p.vy,
    }));
  }

  render(ctx, elapsed, chains = []) {
    this._drawConduits(ctx, elapsed, chains);
    for (const door of this.doors) {
      this._drawDoor(ctx, door);
    }
    for (const plat of this.platforms) {
      this._drawMechanicalPlatform(ctx, plat);
    }
    for (const sw of this.switches) {
      this._drawSwitch(ctx, sw);
      if (sw.inRange) {
        this._drawPrompt(ctx, sw);
      }
    }
  }

  _drawConduits(ctx, elapsed, chains) {
    const chainMap = new Map(chains.map((c) => [c.id, c]));

    for (const sw of this.switches) {
      const facet = CONFIG.FACETS[sw.facetIndex];
      for (const targetId of sw.targetIds) {
        let tx = null;
        let ty = null;

        const door = this.doors.find((d) => d.id === targetId);
        const plat = this.platforms.find((p) => p.id === targetId);
        const chain = chainMap.get(targetId);

        if (door) {
          tx = door.x + door.w / 2;
          ty = door.y + door.h;
        } else if (plat) {
          tx = plat.x + plat.w / 2;
          ty = plat.y + plat.h / 2;
        } else if (chain) {
          tx = chain.capstan.x;
          ty = chain.capstan.y - 12;
        }

        if (tx === null) continue;

        ctx.save();
        ctx.strokeStyle = sw.active ? facet.primary : 'rgba(130, 114, 158, 0.25)';
        ctx.lineWidth = sw.active ? 2 : 1.2;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = sw.active ? -elapsed * 28 : 0;
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y - 6);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  _drawDoor(ctx, door) {
    const facet = CONFIG.FACETS[door.facetIndex];
    const visibleH = door.h * (1 - door.openProgress);
    if (visibleH <= 2) return;

    ctx.save();
    ctx.fillStyle = '#1d152e';
    ctx.strokeStyle = facet.primary;
    ctx.lineWidth = 2;
    ctx.fillRect(door.x, door.y, door.w, visibleH);
    ctx.strokeRect(door.x, door.y, door.w, visibleH);

    // Glowing rune seal on barrier
    if (visibleH > 28) {
      ctx.fillStyle = facet.core;
      ctx.beginPath();
      ctx.arc(door.x + door.w / 2, door.y + visibleH / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMechanicalPlatform(ctx, plat) {
    const facet = CONFIG.FACETS[plat.facetIndex];
    ctx.save();

    // Vertical guide rail
    ctx.strokeStyle = 'rgba(155, 141, 122, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(plat.x + plat.w / 2, plat.activeY - 8);
    ctx.lineTo(plat.x + plat.w / 2, plat.restY + plat.h + 8);
    ctx.stroke();

    // Platform deck
    ctx.fillStyle = '#241b36';
    ctx.strokeStyle = plat.active ? facet.core : '#7b708f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 4);
    ctx.fill();
    ctx.stroke();

    // Glowing crystal trim
    ctx.fillStyle = plat.active ? facet.primary : '#47395f';
    ctx.fillRect(plat.x + 12, plat.y + 5, plat.w - 24, 4);

    ctx.restore();
  }

  _drawSwitch(ctx, sw) {
    const facet = CONFIG.FACETS[sw.facetIndex];
    ctx.save();
    ctx.translate(sw.x, sw.y);

    if (sw.kind === 'lever') {
      // Lever base
      ctx.fillStyle = '#1b1428';
      ctx.strokeStyle = sw.inRange ? '#f3d28f' : '#584973';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-12, -10, 24, 10, 3);
      ctx.fill();
      ctx.stroke();

      // Rotating lever arm
      ctx.save();
      ctx.translate(0, -8);
      ctx.rotate(sw.animAngle);
      ctx.strokeStyle = '#d4a65a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -24);
      ctx.stroke();

      ctx.fillStyle = sw.active ? facet.core : facet.primary;
      ctx.shadowColor = facet.primary;
      ctx.shadowBlur = sw.active ? 12 : 6;
      ctx.beginPath();
      ctx.arc(0, -25, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Floor rune pressure switch
      const depress = sw.pressProgress * 5;
      ctx.fillStyle = '#181224';
      ctx.strokeStyle = sw.inRange ? '#f3d28f' : '#584973';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-16, -6, 32, 6);
      ctx.strokeRect(-16, -6, 32, 6);

      ctx.fillStyle = sw.active ? facet.core : facet.primary;
      ctx.shadowColor = facet.primary;
      ctx.shadowBlur = sw.active ? 12 : 4;
      ctx.fillRect(-12, -12 + depress, 24, 6);
    }

    ctx.restore();
  }

  _drawPrompt(ctx, sw) {
    const action = sw.kind === 'lever' ? 'PULL LEVER' : 'TOGGLE SWITCH';
    const stateText = sw.active ? 'ON' : 'OFF';

    ctx.save();
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const boxW = 166;
    const boxH = 26;
    const boxX = sw.x - boxW / 2;
    const boxY = sw.y - 62;

    ctx.fillStyle = 'rgba(13, 10, 22, 0.92)';
    ctx.strokeStyle = '#e8b966';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f3d28f';
    ctx.fillText(`F · ${action} (${stateText})`, sw.x, boxY + 13);

    ctx.font = '500 10px Inter, sans-serif';
    ctx.fillStyle = '#bfb4d4';
    ctx.fillText(sw.label, sw.x, boxY - 9);
    ctx.restore();
  }
}

  ns.MechanismSystem = MechanismSystem;
})((window.GeodeShift = window.GeodeShift || {}));
