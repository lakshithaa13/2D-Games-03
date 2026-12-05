import { CONFIG, DEPTH_NUMERALS } from './config.js';

/**
 * Core game state and simulation for GEODE SHIFT.
 */
export class GeodeShiftGame {
  /**
   * @param {{ onHudUpdate?: (hud: { score: number, depthLabel: string }) => void, onStateChange?: (mode: string, summary?: object) => void }} callbacks
   */
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.mode = 'title'; // 'title' | 'playing' | 'paused' | 'gameover'
    this.elapsed = 0;
    this.score = 0;
    this.depth = 1;
    this.spawnTimer = 0;

    this.player = this._createInitialPlayer();
    this.shards = [];
    this.particles = [];
    this.pulses = [];
    this.motes = this._createAmbientMotes();
  }

  _createInitialPlayer() {
    return {
      x: CONFIG.LOGICAL_WIDTH / 2,
      y: CONFIG.LOGICAL_HEIGHT / 2,
      radius: CONFIG.PLAYER.RADIUS,
      facetIndex: 0,
      integrity: CONFIG.PLAYER.MAX_INTEGRITY,
      pulseCooldown: 0,
    };
  }

  _createAmbientMotes() {
    const motes = [];
    for (let i = 0; i < CONFIG.AMBIENT.MOTE_COUNT; i++) {
      motes.push({
        x: Math.random() * CONFIG.LOGICAL_WIDTH,
        y: Math.random() * CONFIG.LOGICAL_HEIGHT,
        vx: (Math.random() - 0.5) * 14,
        vy: -8 - Math.random() * 14,
        size: 1 + Math.random() * 2,
        alpha: 0.15 + Math.random() * 0.35,
      });
    }
    return motes;
  }

  startNewRun() {
    this.mode = 'playing';
    this.score = 0;
    this.depth = 1;
    this.spawnTimer = 0.5;
    this.player = this._createInitialPlayer();
    this.shards = [];
    this.particles = [];
    this.pulses = [];
    this._emitHud();
    this.callbacks.onStateChange?.(this.mode);
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.callbacks.onStateChange?.(this.mode);
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.callbacks.onStateChange?.(this.mode);
    }
  }

  shiftFacet(indexOrDelta, absolute = false) {
    if (this.mode !== 'playing') return;
    const count = CONFIG.FACETS.length;
    if (absolute) {
      this.player.facetIndex = ((indexOrDelta % count) + count) % count;
    } else {
      this.player.facetIndex = (this.player.facetIndex + indexOrDelta + count) % count;
    }
  }

  triggerPulse() {
    if (this.mode !== 'playing' || this.player.pulseCooldown > 0) return;

    this.player.pulseCooldown = CONFIG.PLAYER.PULSE_COOLDOWN;
    this.pulses.push({
      x: this.player.x,
      y: this.player.y,
      radius: this.player.radius,
      alpha: 0.95,
      facetIndex: this.player.facetIndex,
    });

    // Attune nearby matching shards immediately
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const shard = this.shards[i];
      const dist = Math.hypot(shard.x - this.player.x, shard.y - this.player.y);
      if (dist <= CONFIG.PLAYER.PULSE_RADIUS && shard.facetIndex === this.player.facetIndex) {
        this._spawnBurst(shard.x, shard.y, CONFIG.FACETS[shard.facetIndex].primary);
        this.shards.splice(i, 1);
        this._addScore(15);
      }
    }
  }

  update(dt, input) {
    this.elapsed += dt;
    this._updateMotes(dt);

    if (this.mode !== 'playing') {
      return;
    }

    this._updatePlayer(dt, input);
    this._updateSpawning(dt);
    this._updateShards(dt);
    this._updatePulses(dt);
    this._updateParticles(dt);
  }

  _updateMotes(dt) {
    for (const mote of this.motes) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      if (mote.y < -6) {
        mote.y = CONFIG.LOGICAL_HEIGHT + 6;
        mote.x = Math.random() * CONFIG.LOGICAL_WIDTH;
      }
      if (mote.x < -6) mote.x = CONFIG.LOGICAL_WIDTH + 6;
      if (mote.x > CONFIG.LOGICAL_WIDTH + 6) mote.x = -6;
    }
  }

  _updatePlayer(dt, input) {
    if (this.player.pulseCooldown > 0) {
      this.player.pulseCooldown = Math.max(0, this.player.pulseCooldown - dt);
    }

    const move = input.getMoveVector();
    if (move.x !== 0 || move.y !== 0) {
      this.player.x += move.x * CONFIG.PLAYER.SPEED * dt;
      this.player.y += move.y * CONFIG.PLAYER.SPEED * dt;
    } else if (input.pointer.active) {
      const dx = input.pointer.x - this.player.x;
      const dy = input.pointer.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const step = Math.min(dist, CONFIG.PLAYER.SPEED * dt);
        this.player.x += (dx / dist) * step;
        this.player.y += (dy / dist) * step;
      }
    }

    const pad = this.player.radius + 14;
    this.player.x = Math.max(pad, Math.min(CONFIG.LOGICAL_WIDTH - pad, this.player.x));
    this.player.y = Math.max(pad, Math.min(CONFIG.LOGICAL_HEIGHT - pad - 44, this.player.y));
  }

  _updateSpawning(dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnShard();
      const interval = Math.max(
        CONFIG.SHARDS.SPAWN_INTERVAL_MIN,
        CONFIG.SHARDS.SPAWN_INTERVAL_START - (this.depth - 1) * 0.09
      );
      this.spawnTimer = interval;
    }
  }

  _spawnShard() {
    const edge = Math.floor(Math.random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) {
      x = Math.random() * CONFIG.LOGICAL_WIDTH;
      y = -24;
    } else if (edge === 1) {
      x = CONFIG.LOGICAL_WIDTH + 24;
      y = Math.random() * CONFIG.LOGICAL_HEIGHT;
    } else if (edge === 2) {
      x = Math.random() * CONFIG.LOGICAL_WIDTH;
      y = CONFIG.LOGICAL_HEIGHT + 24;
    } else {
      x = -24;
      y = Math.random() * CONFIG.LOGICAL_HEIGHT;
    }

    const targetX = this.player.x + (Math.random() - 0.5) * 140;
    const targetY = this.player.y + (Math.random() - 0.5) * 140;
    const angle = Math.atan2(targetY - y, targetX - x);
    const speed =
      CONFIG.SHARDS.BASE_SPEED + (this.depth - 1) * CONFIG.SHARDS.SPEED_PER_DEPTH;
    const radius =
      CONFIG.SHARDS.RADIUS_MIN +
      Math.random() * (CONFIG.SHARDS.RADIUS_MAX - CONFIG.SHARDS.RADIUS_MIN);

    this.shards.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle: angle + Math.PI / 2,
      radius,
      facetIndex: Math.floor(Math.random() * CONFIG.FACETS.length),
    });
  }

  _updateShards(dt) {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const shard = this.shards[i];
      shard.x += shard.vx * dt;
      shard.y += shard.vy * dt;

      const dist = Math.hypot(shard.x - this.player.x, shard.y - this.player.y);
      if (dist <= shard.radius + this.player.radius) {
        if (shard.facetIndex === this.player.facetIndex) {
          this._spawnBurst(shard.x, shard.y, CONFIG.FACETS[shard.facetIndex].primary);
          this._addScore(10);
        } else {
          this._spawnBurst(shard.x, shard.y, '#ef4444');
          this.player.integrity -= 1;
          if (this.player.integrity <= 0) {
            this.shards.splice(i, 1);
            this.mode = 'gameover';
            this.callbacks.onStateChange?.(this.mode, {
              score: this.score,
              depthLabel: this._getDepthLabel(),
            });
            return;
          }
        }
        this.shards.splice(i, 1);
        continue;
      }

      const margin = 80;
      if (
        shard.x < -margin ||
        shard.x > CONFIG.LOGICAL_WIDTH + margin ||
        shard.y < -margin ||
        shard.y > CONFIG.LOGICAL_HEIGHT + margin
      ) {
        this.shards.splice(i, 1);
      }
    }
  }

  _updatePulses(dt) {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pulse = this.pulses[i];
      pulse.radius += 420 * dt;
      pulse.alpha -= 2.2 * dt;
      if (pulse.alpha <= 0 || pulse.radius >= CONFIG.PLAYER.PULSE_RADIUS) {
        this.pulses.splice(i, 1);
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  _spawnBurst(x, y, color) {
    for (let i = 0; i < CONFIG.AMBIENT.BURST_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 140;
      const maxLife = 0.35 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2 + Math.random() * 2.5,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  _addScore(points) {
    this.score += points;
    this.depth = Math.min(DEPTH_NUMERALS.length, 1 + Math.floor(this.score / 100));
    this._emitHud();
  }

  _getDepthLabel() {
    return DEPTH_NUMERALS[Math.min(this.depth - 1, DEPTH_NUMERALS.length - 1)];
  }

  _emitHud() {
    this.callbacks.onHudUpdate?.({
      score: this.score,
      depthLabel: this._getDepthLabel(),
    });
  }
}
