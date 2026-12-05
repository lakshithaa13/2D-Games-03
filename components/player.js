import { CONFIG } from './config.js';

const SPRITE_FRAME_SIZE = 64;
const ANIM_CONFIG = {
  idle: { startCol: 0, frames: 2, fps: 3.2 },
  run: { startCol: 2, frames: 4, fps: 10 },
  jump: { startCol: 6, frames: 1, fps: 1 },
  fall: { startCol: 7, frames: 1, fps: 1 },
};

/**
 * Player character (Crystal Sentinel) with custom state variables,
 * platformer physics, ground/platform detection, and sprite-based rendering.
 */
export class Player {
  constructor() {
    this.width = CONFIG.PLAYER.WIDTH;
    this.height = CONFIG.PLAYER.HEIGHT;
    this.radius = CONFIG.PLAYER.RADIUS;

    this.spriteSheet = this._buildSpriteSheet();
    this.reset();
  }

  reset() {
    // Position & velocity (x, y represent the center of the character)
    this.x = CONFIG.LOGICAL_WIDTH / 2;
    this.y = 554 - this.height / 2;
    this.vx = 0;
    this.vy = 0;

    // Directional & platformer state variables
    this.facing = 1; // 1 = right, -1 = left
    this.onGround = false;
    this.isJumping = false;
    this.isMoving = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;

    // Geode Shift custom state variables
    this.facetIndex = 0;
    this.integrity = CONFIG.PLAYER.MAX_INTEGRITY;
    this.pulseCooldown = 0;
    this.hurtTimer = 0;
    this.shiftFlashTimer = 0;

    // Animation state variables
    this.animState = 'idle';
    this.animTime = 0;
    this.animFrame = 0;
    this.squashX = 1;
    this.squashY = 1;
  }

  queueJump() {
    this.jumpBufferTimer = CONFIG.PLAYER.JUMP_BUFFER;
  }

  releaseJump() {
    if (this.vy < -160) {
      this.vy *= 0.55;
    }
  }

  shiftFacet(indexOrDelta, absolute = false) {
    const count = CONFIG.FACETS.length;
    const prev = this.facetIndex;
    if (absolute) {
      this.facetIndex = ((indexOrDelta % count) + count) % count;
    } else {
      this.facetIndex = (this.facetIndex + indexOrDelta + count) % count;
    }
    if (this.facetIndex !== prev) {
      this.shiftFlashTimer = 0.22;
      this.squashX = 1.16;
      this.squashY = 0.88;
    }
  }

  takeDamage() {
    this.integrity = Math.max(0, this.integrity - 1);
    this.hurtTimer = 0.35;
    this.squashX = 1.24;
    this.squashY = 0.78;
    return this.integrity <= 0;
  }

  update(dt, input, platforms) {
    if (this.pulseCooldown > 0) {
      this.pulseCooldown = Math.max(0, this.pulseCooldown - dt);
    }
    if (this.hurtTimer > 0) {
      this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    }
    if (this.shiftFlashTimer > 0) {
      this.shiftFlashTimer = Math.max(0, this.shiftFlashTimer - dt);
    }

    const moveDir = input.getHorizontalAxis();
    this.isMoving = moveDir !== 0;

    if (moveDir !== 0) {
      this.facing = moveDir;
      const accel = this.onGround ? CONFIG.PLAYER.MOVE_ACCEL : CONFIG.PLAYER.AIR_ACCEL;
      this.vx += moveDir * accel * dt;
      if (Math.abs(this.vx) > CONFIG.PLAYER.MAX_SPEED) {
        this.vx = moveDir * CONFIG.PLAYER.MAX_SPEED;
      }
    } else {
      const friction = CONFIG.PLAYER.GROUND_FRICTION * (this.onGround ? 1 : 0.45);
      if (Math.abs(this.vx) <= friction * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * friction * dt;
      }
    }

    // Coyote time & jump buffering
    if (this.onGround) {
      this.coyoteTimer = CONFIG.PLAYER.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = -CONFIG.PLAYER.JUMP_FORCE;
      this.onGround = false;
      this.isJumping = true;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashX = 0.82;
      this.squashY = 1.22;
    }

    // Apply gravity
    this.vy = Math.min(CONFIG.PLAYER.MAX_FALL_SPEED, this.vy + CONFIG.PLAYER.GRAVITY * dt);

    const prevBottom = this.y + this.height / 2;
    const wasOnGround = this.onGround;

    // Integrate position
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Clamp horizontally within playable cavern walls
    const bounds = CONFIG.CAVERN_BOUNDS;
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    if (this.x - halfW < bounds.LEFT) {
      this.x = bounds.LEFT + halfW;
      this.vx = 0;
    } else if (this.x + halfW > bounds.RIGHT) {
      this.x = bounds.RIGHT - halfW;
      this.vx = 0;
    }

    // Ceiling clamp
    if (this.y - halfH < bounds.TOP) {
      this.y = bounds.TOP + halfH;
      if (this.vy < 0) this.vy = 0;
    }

    // Ground & platform detection
    this.onGround = false;
    const newBottom = this.y + halfH;

    if (this.vy >= 0) {
      for (const plat of platforms) {
        const withinX = this.x + halfW * 0.65 > plat.x && this.x - halfW * 0.65 < plat.x + plat.w;
        if (!withinX) continue;

        if (prevBottom <= plat.y + 8 && newBottom >= plat.y) {
          this.y = plat.y - halfH;
          this.vy = 0;
          this.onGround = true;
          this.isJumping = false;
          if (!wasOnGround) {
            this.squashX = 1.2;
            this.squashY = 0.82;
          }
          break;
        }
      }
    }

    // Fallback floor clamp inside playable area
    if (this.y + halfH > bounds.BOTTOM + 12) {
      this.y = bounds.BOTTOM + 12 - halfH;
      this.vy = 0;
      this.onGround = true;
      this.isJumping = false;
    }

    this._updateAnimation(dt);
  }

  _updateAnimation(dt) {
    // Smoothly relax squash & stretch back to (1, 1)
    const relax = Math.min(1, dt * 14);
    this.squashX += (1 - this.squashX) * relax;
    this.squashY += (1 - this.squashY) * relax;

    let nextState = 'idle';
    if (!this.onGround) {
      nextState = this.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(this.vx) > 22) {
      nextState = 'run';
    }

    if (nextState !== this.animState) {
      this.animState = nextState;
      this.animTime = 0;
      this.animFrame = 0;
    } else {
      this.animTime += dt;
    }

    const cfg = ANIM_CONFIG[this.animState];
    this.animFrame = Math.floor(this.animTime * cfg.fps) % cfg.frames;
  }

  render(ctx) {
    const facet = CONFIG.FACETS[this.facetIndex];
    const cfg = ANIM_CONFIG[this.animState];
    const col = cfg.startCol + this.animFrame;
    const row = this.facetIndex;

    ctx.save();
    ctx.translate(this.x, this.y + this.height / 2);

    // Subtle ground shadow when near/on ground
    if (this.onGround) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18 * this.squashX, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Aura behind character
    const auraRadius = this.shiftFlashTimer > 0 ? 52 : 38;
    const aura = ctx.createRadialGradient(0, -this.height / 2, 4, 0, -this.height / 2, auraRadius);
    aura.addColorStop(0, this.hurtTimer > 0 ? 'rgba(239, 68, 68, 0.6)' : facet.glow);
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -this.height / 2, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // Flip horizontally & apply squash-and-stretch anchored at feet
    ctx.scale(this.facing * this.squashX, this.squashY);

    if (this.hurtTimer > 0 && Math.floor(this.hurtTimer * 24) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    ctx.drawImage(
      this.spriteSheet,
      col * SPRITE_FRAME_SIZE,
      row * SPRITE_FRAME_SIZE,
      SPRITE_FRAME_SIZE,
      SPRITE_FRAME_SIZE,
      -SPRITE_FRAME_SIZE / 2,
      -SPRITE_FRAME_SIZE + 4,
      SPRITE_FRAME_SIZE,
      SPRITE_FRAME_SIZE
    );

    ctx.restore();
  }

  /**
   * Procedurally builds an offscreen 8x3 sprite sheet (64x64 per frame)
   * for the Crystal Sentinel across all 3 facets.
   */
  _buildSpriteSheet() {
    const cols = 8;
    const rows = CONFIG.FACETS.length;
    const canvas = document.createElement('canvas');
    canvas.width = cols * SPRITE_FRAME_SIZE;
    canvas.height = rows * SPRITE_FRAME_SIZE;
    const sctx = canvas.getContext('2d');

    CONFIG.FACETS.forEach((facet, row) => {
      for (let col = 0; col < cols; col++) {
        sctx.save();
        sctx.translate(col * SPRITE_FRAME_SIZE, row * SPRITE_FRAME_SIZE);
        this._drawSpriteFrame(sctx, col, facet);
        sctx.restore();
      }
    });

    return canvas;
  }

  _drawSpriteFrame(ctx, col, facet) {
    // Determine pose offsets per frame
    const isIdle = col <= 1;
    const isRun = col >= 2 && col <= 5;
    const isJump = col === 6;
    const isFall = col === 7;

    const bobY = isIdle ? (col === 1 ? 1.5 : 0) : isRun ? (col % 2 === 0 ? -2 : 1) : 0;
    const lean = isRun ? 0.1 : isJump ? -0.08 : isFall ? 0.08 : 0;
    const legStride = isRun ? Math.sin(((col - 2) / 4) * Math.PI * 2) * 7 : isJump ? 4 : isFall ? -4 : 0;
    const cloakFlare = isFall ? 6 : isJump ? -2 : isRun ? 4 : 0;

    ctx.save();
    ctx.translate(32, 56 + bobY);
    ctx.rotate(lean);

    // Legs / boots
    ctx.fillStyle = '#1b1429';
    ctx.strokeStyle = '#3c2e59';
    ctx.lineWidth = 1.5;

    // Back leg
    ctx.beginPath();
    ctx.roundRect(-7 - legStride * 0.7, -14, 6, 14, 2);
    ctx.fill();
    ctx.stroke();

    // Front leg
    ctx.beginPath();
    ctx.roundRect(1 + legStride * 0.7, -14, 6, 14, 2);
    ctx.fill();
    ctx.stroke();

    // Dark fantasy armored cloak
    ctx.fillStyle = '#150f22';
    ctx.strokeStyle = facet.primary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12 - cloakFlare, -8);
    ctx.lineTo(-9, -32);
    ctx.lineTo(9, -32);
    ctx.lineTo(11 + cloakFlare * 0.4, -8);
    ctx.quadraticCurveTo(0, -4, -12 - cloakFlare, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing geode core on chest
    ctx.fillStyle = facet.core;
    ctx.shadowColor = facet.primary;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(2, -26);
    ctx.lineTo(7, -21);
    ctx.lineTo(2, -16);
    ctx.lineTo(-3, -21);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Hooded helm & crystal crest
    ctx.fillStyle = '#1d1630';
    ctx.strokeStyle = '#47366b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -39, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing visor eye
    ctx.fillStyle = facet.core;
    ctx.fillRect(2, -41, 5, 2.5);

    // Facet crystal horn/crest on helm
    ctx.fillStyle = facet.primary;
    ctx.beginPath();
    ctx.moveTo(-2, -47);
    ctx.lineTo(2, -55);
    ctx.lineTo(6, -46);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
