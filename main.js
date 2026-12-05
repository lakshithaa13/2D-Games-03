import { CONFIG } from './components/config.js';
import { GeodeShiftGame } from './components/game.js';
import { InputController } from './components/input.js';
import { GameRenderer } from './components/renderer.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const stage = document.getElementById('canvas-stage');

const hudScore = document.getElementById('hud-score');
const hudDepth = document.getElementById('hud-depth');
const hudWestChute = document.getElementById('hud-west-chute');
const hudEastChute = document.getElementById('hud-east-chute');
const btnLevels = document.getElementById('btn-levels');
const btnPause = document.getElementById('btn-pause');

const overlay = document.getElementById('overlay-screen');
const overlayHeading = document.getElementById('overlay-heading');
const overlaySubtitle = document.getElementById('overlay-subtitle');
const levelSelectEl = document.getElementById('level-select');
const btnStart = document.getElementById('btn-start');

const logicalSize = {
  width: CONFIG.LOGICAL_WIDTH,
  height: CONFIG.LOGICAL_HEIGHT,
};

function resizeCanvas() {
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));

  const scaleX = canvas.width / logicalSize.width;
  const scaleY = canvas.height / logicalSize.height;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
}

function updateOverlay(mode, summary = {}) {
  if (mode === 'playing') {
    overlay.classList.remove('visible');
    btnPause.textContent = 'PAUSE';
    return;
  }

  overlay.classList.add('visible');

  if (mode === 'paused') {
    btnPause.textContent = 'RESUME';
    overlayHeading.textContent = 'SANCTUM PAUSED';
    overlaySubtitle.textContent =
      'The cavern holds its breath. Resume when you are ready to channel again.';
    btnStart.textContent = 'RESUME RUN';
  } else if (mode === 'victory') {
    btnPause.textContent = 'PAUSE';
    overlayHeading.textContent = 'SANCTUM MASTERED';
    overlaySubtitle.innerHTML = `All five cavern levels balanced! Final Resonance: <strong>${summary.score ?? 0}</strong>.`;
    btnStart.textContent = 'PLAY AGAIN';
  } else if (mode === 'gameover') {
    btnPause.textContent = 'PAUSE';
    overlayHeading.textContent = 'CORE SHATTERED';
    overlaySubtitle.innerHTML = `You reached <strong>Depth ${summary.depthLabel || 'I'}</strong> with <strong>${summary.score ?? 0}</strong> Resonance.`;
    btnStart.textContent = 'REFORGE CORE';
  } else {
    btnPause.textContent = 'PAUSE';
    overlayHeading.textContent = 'GEODE SHIFT';
    overlaySubtitle.innerHTML =
      'Channel the obsidian core. Shift between <strong>Amethyst</strong>, <strong>Ember</strong>, and <strong>Aether</strong> facets to attune incoming crystal shards.';
    btnStart.textContent = 'ENTER THE SANCTUM';
  }
}

function renderLevelSelector(summary, currentIndex) {
  levelSelectEl.innerHTML = '';
  for (const item of summary) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'level-chip';
    if (item.completed) btn.classList.add('completed');
    if (item.index === currentIndex) btn.classList.add('active');
    btn.disabled = !item.unlocked;
    btn.title = item.unlocked
      ? `${item.name}${item.bestScore ? ` (Best: ${item.bestScore})` : ''}`
      : `Complete Level ${item.index} to unlock`;
    btn.textContent = item.completed
      ? `${item.numeral} ✓`
      : item.unlocked
      ? item.numeral
      : `${item.numeral} 🔒`;
    btn.addEventListener('click', () => {
      game.startLevel(item.index);
    });
    levelSelectEl.appendChild(btn);
  }
}

const input = new InputController(canvas, logicalSize);
const renderer = new GameRenderer(ctx);
const game = new GeodeShiftGame({
  onHudUpdate: ({ score, depthLabel, westChute, westTarget, eastChute, eastTarget }) => {
    hudScore.textContent = String(score);
    hudDepth.textContent = depthLabel;
    hudWestChute.textContent = `${westChute}/${westTarget}`;
    hudEastChute.textContent = `${eastChute}/${eastTarget}`;
  },
  onStateChange: (mode, summary) => {
    updateOverlay(mode, summary);
  },
  onProgressUpdate: (summary, currentIndex) => {
    renderLevelSelector(summary, currentIndex);
  },
});

renderLevelSelector(game.progress.getSummary(), game.levelIndex);

input.setActionHandlers({
  onShiftFacet: (indexOrDelta, absolute) => game.shiftFacet(indexOrDelta, absolute),
  onJump: () => game.player.queueJump(),
  onJumpRelease: () => game.player.releaseJump(),
  onInteract: () => game.interactChain(),
  onPulse: () => game.triggerPulse(),
  onPause: () => game.togglePause(),
});

btnStart.addEventListener('click', () => {
  if (game.mode === 'paused') {
    game.togglePause();
  } else {
    game.startNewRun();
  }
});

btnLevels.addEventListener('click', () => {
  if (game.mode === 'playing') {
    game.togglePause();
  } else {
    renderLevelSelector(game.progress.getSummary(), game.levelIndex);
    overlay.classList.add('visible');
  }
});

btnPause.addEventListener('click', () => {
  if (game.mode === 'title' || game.mode === 'gameover' || game.mode === 'victory') {
    game.startNewRun();
  } else {
    game.togglePause();
  }
});

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastTimestamp = performance.now();

function gameLoop(timestamp) {
  const rawDt = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;
  const dt = Math.min(rawDt, CONFIG.MAX_DELTA_SECONDS);

  game.update(dt, input);
  renderer.render(game);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
