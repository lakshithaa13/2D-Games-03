import { CONFIG } from './config.js';

/**
 * Interactive anchor chains connected to mechanical capstans.
 * Tracks length, tension, attachment, and release states, and renders
 * animated chains using Canvas lines.
 */
export class ChainSystem {
  constructor() {
    this.chains = this._createInitialChains();
  }

  reset() {
    this.chains = this._createInitialChains();
  }

  _createInitialChains() {
    const definitions = [
      {
        id: 'west-capstan',
        name: 'West Anchor',
        capstanX: 245,
        capstanY: 486,
        anchorX: 265,
        anchorY: 56,
        facetIndex: 0,
      },
      {
        id: 'altar-capstan',
        name: 'Sanctum Anchor',
        capstanX: 640,
        capstanY: 554,
        anchorX: 640,
        anchorY: 48,
        facetIndex: 2,
      },
      {
        id: 'east-capstan',
        name: 'East Anchor',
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
          radius: 18,
          gearAngle: idx * 0.6,
        },
        anchor: {
          x: def.anchorX,
          y: def.anchorY,
        },
        // Explicit chain state variables
        restLength,
        minLength: restLength,
        maxLength: restLength + 95,
        length: restLength,
        tension: 0.92,
        attached: true,
        released: false,
        inRange: false,
        swayPhase: idx * 1.4,
      };
    });
  }

  /**
   * Update chain proximity, length, tension, attachment/release animation.
   * @param {number} dt
   * @param {{ x: number, y: number }} player
   */
  update(dt, player) {
    for (const chain of this.chains) {
      const dist = Math.hypot(
        player.x - chain.capstan.x,
        player.y - (chain.capstan.y - 16)
      );
      chain.inRange = dist <= CONFIG.CHAINS.INTERACT_RADIUS;
      chain.swayPhase += dt * (chain.released ? 3.2 : 1.4);

      if (chain.released) {
        // Unlatched: length extends, tension drops, gear unwinds
        if (chain.length < chain.maxLength) {
          chain.length = Math.min(
            chain.maxLength,
            chain.length + CONFIG.CHAINS.RELEASE_SPEED * dt
          );
          chain.capstan.gearAngle -= 4.8 * dt;
        }
        chain.tension = Math.max(0.08, chain.tension - 2.4 * dt);
      } else {
        // Reeling / attached: length tightens to restLength, tension builds
        if (chain.length > chain.minLength) {
          chain.length = Math.max(
            chain.minLength,
            chain.length - CONFIG.CHAINS.REEL_SPEED * dt
          );
          chain.capstan.gearAngle += 5.2 * dt;
        } else {
          chain.attached = true;
        }
        chain.tension = Math.min(0.95, chain.tension + 2.1 * dt);
      }
    }
  }

  /**
   * Toggle attachment/release on the nearest in-range capstan.
   * @param {{ x: number, y: number }} player
   * @returns {{ chain: object, action: 'released' | 'attached' } | null}
   */
  activateNearest(player) {
    let best = null;
    let bestDist = Infinity;

    for (const chain of this.chains) {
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
      return { chain: best, action: 'attached' };
    }

    best.released = true;
    best.attached = false;
    return { chain: best, action: 'released' };
  }

  /**
   * Render anchor points, animated Canvas-line chains, mechanical capstans,
   * and interaction prompts.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsed
   */
  render(ctx, elapsed) {
    for (const chain of this.chains) {
      this._drawChainLine(ctx, chain, elapsed);
      this._drawAnchorMount(ctx, chain);
      this._drawCapstan(ctx, chain);
      if (chain.inRange) {
        this._drawPrompt(ctx, chain);
      }
    }
  }

  _drawChainLine(ctx, chain, elapsed) {
    const facet = CONFIG.FACETS[chain.facetIndex];
    const startX = chain.capstan.x;
    const startY = chain.capstan.y - 14;

    // When released, the top end detaches and swings below the anchor
    const releaseDrop = chain.released
      ? Math.min(84, (chain.length - chain.minLength) * 0.85)
      : 0;
    const endX =
      chain.anchor.x +
      (chain.released ? Math.sin(chain.swayPhase) * 26 : 0);
    const endY = chain.anchor.y + releaseDrop;

    const sag = (1 - chain.tension) * 48 + Math.sin(elapsed * 2 + chain.swayPhase) * (chain.released ? 8 : 2);
    const segments = CONFIG.CHAINS.SEGMENTS;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer metallic chain spine
    ctx.strokeStyle = chain.tension > 0.7 ? '#b7a487' : '#6e6357';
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

    // Alternating chain link highlights
    ctx.strokeStyle = chain.attached ? facet.core : '#9b8d7a';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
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

    // Released chain free hook
    if (chain.released) {
      ctx.strokeStyle = '#d4a65a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(endX, endY + 5, 5, 0, Math.PI * 1.4);
      ctx.stroke();
    }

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

  _drawCapstan(ctx, chain) {
    const { x, y, radius, gearAngle } = chain.capstan;
    const facet = CONFIG.FACETS[chain.facetIndex];

    ctx.save();
    ctx.translate(x, y - 14);

    // Pedestal base
    ctx.fillStyle = '#1b1428';
    ctx.strokeStyle = chain.inRange ? '#f3d28f' : '#4a3c66';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-16, 14);
    ctx.lineTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.lineTo(16, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rotating mechanical gear wheel
    ctx.save();
    ctx.rotate(gearAngle);
    ctx.fillStyle = '#2b2238';
    ctx.strokeStyle = chain.attached ? '#d4a65a' : '#7b708f';
    ctx.lineWidth = 2;

    const teeth = 8;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      const rOuter = radius;
      const rInner = radius - 5;
      ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
      ctx.lineTo(Math.cos(a + 0.18) * rOuter, Math.sin(a + 0.18) * rOuter);
      ctx.lineTo(Math.cos(a + 0.25) * rInner, Math.sin(a + 0.25) * rInner);
      ctx.lineTo(Math.cos(a + 0.55) * rInner, Math.sin(a + 0.55) * rInner);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner rune core on capstan axle
    ctx.fillStyle = chain.attached ? facet.primary : '#473e57';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _drawPrompt(ctx, chain) {
    const { x, y } = chain.capstan;
    const label = chain.released ? 'F · ATTACH CHAIN' : 'F · RELEASE CHAIN';
    const tensionPct = Math.round(chain.tension * 100);

    ctx.save();
    ctx.font = '600 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const boxW = 132;
    const boxH = 26;
    const boxX = x - boxW / 2;
    const boxY = y - 62;

    ctx.fillStyle = 'rgba(13, 10, 22, 0.9)';
    ctx.strokeStyle = '#e8b966';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f3d28f';
    ctx.fillText(label, x, boxY + 13);

    // Small tension readout above prompt
    ctx.font = '500 10px Inter, sans-serif';
    ctx.fillStyle = '#bfb4d4';
    ctx.fillText(`TENSION ${tensionPct}%`, x, boxY - 9);
    ctx.restore();
  }
}
