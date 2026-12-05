import { CONFIG, DEPTH_NUMERALS } from './config.js';
import { LEVELS } from './levels.js';
import { ProgressTracker } from './progress.js';
import { GeodeEnvironment } from './environment.js';
import { Player } from './player.js';
import { ChainSystem } from './chains.js';
import { BargeSystem } from './barges.js';
import { WaterCurrentSystem } from './currents.js';
import { ChuteSystem } from './chutes.js';
import { HazardSystem } from './hazards.js';
import { MechanismSystem } from './mechanisms.js';
import { SoundEffects } from './audio.js';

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
    this.levelIndex = 0;
    this.depth = 1;
    this.spawnTimer = 0;
    this.levelBannerTimer = 0;
    this.levelBannerText = '';
    this.transition = null;

    this.progress = new ProgressTracker();
    this.player = new Player();
    this.shards = [];
    this.particles = [];
    this.pulses = [];
    this.environment = new GeodeEnvironment();
    this.chainSystem = new ChainSystem();
    this.bargeSystem = new BargeSystem();
    this.waterCurrents = new WaterCurrentSystem();
    this.chuteSystem = new ChuteSystem();
    this.hazardSystem = new HazardSystem();
    this.mechanismSystem = new MechanismSystem();
    this.sfx = new SoundEffects();
    this.settings = {
      screenShake: true,
    };
    this.hudSyncTimer = 0;
    this.shakeTimer = 0;
    this.damageFlashTimer = 0;
    this._applyLevel(0, false);
  }

  _applyLevel(index, showBanner = true) {
    this.levelIndex = index;
    const cfg = LEVELS[index];
    this.depth = cfg.number;
    this.environment.loadLevel(cfg);
    this.chainSystem.loadLevel(cfg);
    this.bargeSystem.loadLevel(cfg);
    this.waterCurrents.loadLevel(cfg);
    this.chuteSystem.loadLevel(cfg);
    this.hazardSystem.loadLevel(cfg);
    this.mechanismSystem.loadLevel(cfg);

    // Place player cleanly on the center platform for this level
    const centerPlat = cfg.platforms?.[1];
    if (centerPlat) {
      this.player.x = centerPlat.x + centerPlat.w / 2;
      this.player.y = centerPlat.y - this.player.height / 2;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.onGround = true;
    }

    if (showBanner) {
      this.levelBannerText = `LEVEL ${cfg.numeral} · ${cfg.name}`;
      this.levelBannerTimer = 2.8;
    }
    this._emitHud();
  }

  startNewRun() {
    this.startLevel(0);
  }

  restartCurrentLevel() {
    this.startLevel(this.levelIndex);
  }

  returnToMenu() {
    this.mode = 'title';
    this.transition = null;
    this.callbacks.onStateChange?.(this.mode);
  }

  /**
   * Launch or replay any level (0..4) directly.
   * @param {number} index
   */
  startLevel(index = 0) {
    if (index < 0 || index >= LEVELS.length) return;
    this.sfx.unlock();
    this.mode = 'playing';
    this.score = 0;
    this.spawnTimer = 0.5;
    this.shakeTimer = 0;
    this.damageFlashTimer = 0;
    this.transition = null;
    this.player.reset();
    this.shards = [];
    this.particles = [];
    this.pulses = [];
    this._applyLevel(index, true);
    this.callbacks.onStateChange?.(this.mode);
    this.callbacks.onProgressUpdate?.(this.progress.getSummary(), this.levelIndex);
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
    this.sfx.unlock();
    this.player.shiftFacet(indexOrDelta, absolute);
    this.sfx.playCrystalChime(this.player.facetIndex);
  }

  interactChain() {
    if (this.mode !== 'playing') return;
    this.sfx.unlock();

    const nearSwitch = this.mechanismSystem.getNearestInteractable(this.player);
    if (nearSwitch) {
      const sw = this.mechanismSystem.activateSwitch(nearSwitch.item);
      this.sfx.playChainLatch(sw.active);
      this._spawnBurst(sw.x, sw.y - 16, CONFIG.FACETS[sw.facetIndex].primary);
      return;
    }

    const result = this.chainSystem.activateNearest(this.player);
    if (!result) return;

    this.sfx.playChainLatch(result.action === 'attached');
    const color =
      result.action === 'attached'
        ? CONFIG.FACETS[result.chain.facetIndex].primary
        : '#e8b966';
    this._spawnBurst(result.chain.capstan.x, result.chain.capstan.y - 16, color);
  }

  triggerPulse() {
    if (this.mode !== 'playing' || this.player.pulseCooldown > 0) return;

    this.sfx.unlock();
    this.sfx.playPulse();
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
    if (this.mode === 'paused') {
      return;
    }

    this.elapsed += dt;
    this.environment.update(dt);
    this.waterCurrents.update(dt, this.elapsed);

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    }
    if (this.levelBannerTimer > 0) {
      this.levelBannerTimer = Math.max(0, this.levelBannerTimer - dt);
    }

    if (this.mode !== 'playing') {
      return;
    }

    if (this.transition) {
      this._updateTransition(dt);
      return;
    }

    const world = this.environment.getCollisionWorld();
    const collisionWorld = {
      solids: [...world.solids, ...this.mechanismSystem.getSolidColliders()],
      platforms: [
        ...world.platforms,
        ...this.bargeSystem.getPlatformColliders(),
        ...this.mechanismSystem.getPlatformColliders(),
      ],
    };
    const collisions = this.player.update(dt, input, collisionWorld);
    for (const hit of collisions) {
      this._spawnCollisionDust(hit.x, hit.y, hit.side);
    }
    this.mechanismSystem.update(dt, this.player);
    const rotateAxis = input.getCapstanRotateAxis();
    if (rotateAxis !== 0) {
      this.sfx.unlock();
    }
    this.chainSystem.update(dt, this.player, rotateAxis, {
      eastOverdrive: this.mechanismSystem.isEastClutchActive(),
      onRatchet: (chain) => {
        this.sfx.playRatchetClick(chain.tension);
        this._spawnCollisionDust(chain.capstan.x, chain.capstan.y - 26, 'top');
      },
    });
    this.bargeSystem.update(
      dt,
      this.chainSystem.chains,
      this.waterCurrents.getForce(),
      {
        onMoveFeedback: (barge) => {
          this._spawnCollisionDust(barge.x, barge.y - barge.height / 2 - 6, 'bottom');
        },
        onGroan: (barge) => {
          this.sfx.playBargeGroan(barge.strain);
        },
        onDeliver: (barge, chuteId) => {
          const outcome = this.chuteSystem.recordDelivery(
            chuteId,
            1,
            barge.x,
            barge.y
          );
          const facetIdx = chuteId === 'west' ? 0 : 1;
          this._spawnBurst(barge.x, barge.y, CONFIG.FACETS[facetIdx].primary);
          this.sfx.playCrystalChime(facetIdx);

          if (outcome.completed) {
            this.player.integrity = Math.min(
              CONFIG.PLAYER.MAX_INTEGRITY,
              this.player.integrity + 1
            );
            this._spawnBurst(this.player.x, this.player.y, '#34d399');
            this._addScore(25 + outcome.bonusScore);

            this.progress.markCompleted(this.levelIndex, this.score);
            this.callbacks.onProgressUpdate?.(this.progress.getSummary(), this.levelIndex);

            if (this.levelIndex + 1 < LEVELS.length) {
              const curr = LEVELS[this.levelIndex];
              this.transition = {
                phase: 'out',
                timer: 0,
                halfDuration: 0.85,
                totalDuration: 1.7,
                nextLevelIndex: this.levelIndex + 1,
                title: `LEVEL ${curr.numeral} COMPLETE`,
              };
            } else {
              this.mode = 'victory';
              this.callbacks.onStateChange?.(this.mode, {
                score: this.score,
                depthLabel: this._getDepthLabel(),
              });
            }
          } else {
            this._addScore(25);
          }
        },
      }
    );
    this.chuteSystem.update(dt);
    this.hazardSystem.update(dt, this.depth);
    const hazardHit = this.hazardSystem.checkPlayerCollision(this.player);
    if (hazardHit) {
      this._handlePlayerDamage(hazardHit.x, hazardHit.y);
      if (this.mode === 'gameover') return;
    }
    this._updateSpawning(dt);
    this._updateShards(dt);
    this._updatePulses(dt);
    this._updateParticles(dt);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this._emitHud();
    }
  }

  _updateTransition(dt) {
    const tr = this.transition;
    tr.timer += dt;

    if (tr.phase === 'out' && tr.timer >= tr.halfDuration) {
      tr.phase = 'in';
      this.player.reset();
      this.shards = [];
      this.particles = [];
      this.pulses = [];
      this._applyLevel(tr.nextLevelIndex, true);
      this.callbacks.onProgressUpdate?.(this.progress.getSummary(), this.levelIndex);
    } else if (tr.phase === 'in' && tr.timer >= tr.totalDuration) {
      this.transition = null;
    }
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
          this.sfx.playCrystalChime(shard.facetIndex);
          this._addScore(10);
        } else {
          this._handlePlayerDamage(shard.x, shard.y);
          if (this.mode === 'gameover') {
            this.shards.splice(i, 1);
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

  _handlePlayerDamage(sourceX, sourceY) {
    if (this.player.isInvulnerable()) return;

    const shattered = this.player.takeDamage(sourceX);
    this._spawnBurst(sourceX, sourceY, '#ef4444');
    this.sfx.playDamage();
    if (this.settings.screenShake) {
      this.shakeTimer = 0.25;
    }
    this.damageFlashTimer = 0.35;
    this._emitHud();

    if (shattered) {
      this.mode = 'gameover';
      this.callbacks.onStateChange?.(this.mode, {
        score: this.score,
        depthLabel: this._getDepthLabel(),
      });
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

  _spawnCollisionDust(x, y, side) {
    if (this.particles.length >= 90) return;
    const color = CONFIG.FACETS[this.player.facetIndex].core;
    const count = 6;
    for (let i = 0; i < count; i++) {
      let angle = Math.random() * Math.PI * 2;
      if (side === 'top') angle = -Math.PI + Math.random() * Math.PI;
      else if (side === 'bottom') angle = Math.random() * Math.PI;
      else if (side === 'left') angle = (Math.random() - 0.5) * Math.PI;
      else if (side === 'right') angle = Math.PI + (Math.random() - 0.5) * Math.PI;

      const speed = 35 + Math.random() * 85;
      const maxLife = 0.22 + Math.random() * 0.2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.5 + Math.random() * 1.8,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  _spawnBurst(x, y, color) {
    for (let i = 0; i < CONFIG.AMBIENT.BURST_PARTICLES; i++) {
      if (this.particles.length >= 90) break;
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
    this._emitHud();
  }

  _getDepthLabel() {
    return LEVELS[this.levelIndex]?.numeral || DEPTH_NUMERALS[0];
  }

  _emitHud() {
    const chutes = this.chuteSystem.getSummary();
    const enabledChains = this.chainSystem.chains.filter((c) => c.enabled);
    const activeChain =
      enabledChains.find((c) => c.inRange) || enabledChains[0] || null;
    const chainTension = activeChain ? Math.round(activeChain.tension * 100) : 0;

    let bargeProgress = 0;
    if (this.bargeSystem.barges.length > 0) {
      const targetBarge =
        (activeChain &&
          this.bargeSystem.barges.find((b) => b.chainId === activeChain.id)) ||
        this.bargeSystem.barges[0];
      const span = Math.max(1, Math.abs(targetBarge.hauledX - targetBarge.restX));
      const traveled = Math.abs(targetBarge.x - targetBarge.restX);
      bargeProgress = Math.min(100, Math.round((traveled / span) * 100));
    }

    this.callbacks.onHudUpdate?.({
      score: this.score,
      health: this.player.integrity,
      maxHealth: CONFIG.PLAYER.MAX_INTEGRITY,
      depthLabel: this._getDepthLabel(),
      objectiveName: chutes.objectiveName,
      maxImbalance: this.chuteSystem.maxImbalance,
      westChute: chutes.west,
      westTarget: chutes.westTarget,
      eastChute: chutes.east,
      eastTarget: chutes.eastTarget,
      chainTension,
      bargeProgress,
    });
  }
}
