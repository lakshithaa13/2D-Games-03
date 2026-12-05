(function (ns) {
  if (!ns) {
    console.error("GEODE SHIFT: Game namespace not loaded.");
    return;
  }

  const { CONFIG, GeodeShiftGame, InputController, GameRenderer } = ns;

  if (!CONFIG || !GeodeShiftGame || !InputController || !GameRenderer) {
    console.error("GEODE SHIFT: Required game modules are missing.");
    return;
  }
  // Polyfill roundRect for older browsers / embedded webviews
  if (
    typeof CanvasRenderingContext2D !== 'undefined' &&
    !CanvasRenderingContext2D.prototype.roundRect
  ) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
      const radius = Math.min(r, w / 2, h / 2);
      this.moveTo(x + radius, y);
      this.arcTo(x + w, y, x + w, y + h, radius);
      this.arcTo(x + w, y + h, x, y + h, radius);
      this.arcTo(x, y + h, x, y, radius);
      this.arcTo(x, y, x + w, y, radius);
      this.closePath();
      return this;
    };
  }

  const canvas = document.getElementById('game-canvas');
  const stage = document.getElementById('canvas-stage');

  if (!canvas || !stage) {
    console.error("GEODE SHIFT: Canvas or stage element is missing.");
    return;
  }

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    console.error("GEODE SHIFT: Canvas 2D context is unavailable.");
    return;
  }

  const hudScore = document.getElementById('hud-score');
  const hudHealth = document.getElementById('hud-health');
  const hudDepth = document.getElementById('hud-depth');
  const hudObjective = document.getElementById('hud-objective');
  const hudWestChute = document.getElementById('hud-west-chute');
  const hudEastChute = document.getElementById('hud-east-chute');
  const hudTension = document.getElementById('hud-tension');
  const hudTensionBar = document.getElementById('hud-tension-bar');
  const hudBarge = document.getElementById('hud-barge');
  const hudBargeBar = document.getElementById('hud-barge-bar');

  const btnLevels = document.getElementById('btn-levels');
  const btnPause = document.getElementById('btn-pause');
  const btnRestart = document.getElementById('btn-restart');
  const btnSettings = document.getElementById('btn-settings');

  const overlay = document.getElementById('overlay-screen');
  const overlayHeading = document.getElementById('overlay-heading');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const levelSelectWrap = document.getElementById('level-select-wrap');
  const levelSelectEl = document.getElementById('level-select');
  const btnStart = document.getElementById('btn-start');
  const btnOverlayRestart = document.getElementById('btn-overlay-restart');
  const btnMainMenu = document.getElementById('btn-main-menu');
  const btnMenuLevels = document.getElementById('btn-menu-levels');
  const btnInstructions = document.getElementById('btn-instructions');
  const btnMenuSettings = document.getElementById('btn-menu-settings');

  const instructionsModal = document.getElementById('instructions-modal');
  const btnCloseInstructions = document.getElementById('btn-close-instructions');

  const settingsModal = document.getElementById('settings-modal');
  const btnCloseSettings = document.getElementById('btn-close-settings');
  const optMusic = document.getElementById('opt-music');
  const optSfx = document.getElementById('opt-sfx');
  const optShake = document.getElementById('opt-shake');

  const logicalSize = {
    width: CONFIG.LOGICAL_WIDTH,
    height: CONFIG.LOGICAL_HEIGHT,
  };

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const availW = Math.max(1, Math.floor(rect.width * dpr));
    const availH = Math.max(1, Math.floor(rect.height * dpr));

    const targetAspect = logicalSize.width / logicalSize.height;
    const stageAspect = availW / availH;

    let drawW = availW;
    let drawH = availH;
    if (stageAspect > targetAspect) {
      drawW = Math.floor(availH * targetAspect);
    } else {
      drawH = Math.floor(availW / targetAspect);
    }

    canvas.width = drawW;
    canvas.height = drawH;
    canvas.style.width = `${Math.floor(drawW / dpr)}px`;
    canvas.style.height = `${Math.floor(drawH / dpr)}px`;

    const scale = drawW / logicalSize.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function closeModals() {
    settingsModal.classList.remove('visible');
    instructionsModal.classList.remove('visible');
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
        'The cavern holds its breath. Resume, restart this chamber, or return to the main menu.';
      btnStart.textContent = 'RESUME';
      btnOverlayRestart.classList.remove('hidden');
      btnMainMenu.classList.remove('hidden');
    } else if (mode === 'victory') {
      btnPause.textContent = 'PAUSE';
      overlayHeading.textContent = 'SANCTUM MASTERED';
      overlaySubtitle.innerHTML = `All five cavern levels balanced! Final Resonance: <strong>${summary.score ?? 0}</strong>.`;
      btnStart.textContent = 'PLAY AGAIN';
      btnOverlayRestart.classList.add('hidden');
      btnMainMenu.classList.remove('hidden');
    } else if (mode === 'gameover') {
      btnPause.textContent = 'PAUSE';
      overlayHeading.textContent = 'CORE SHATTERED';
      overlaySubtitle.innerHTML = `You reached <strong>Level ${summary.depthLabel || 'I'}</strong> with <strong>${summary.score ?? 0}</strong> Resonance.`;
      btnStart.textContent = 'RETRY LEVEL';
      btnOverlayRestart.classList.add('hidden');
      btnMainMenu.classList.remove('hidden');
    } else {
      btnPause.textContent = 'PAUSE';
      overlayHeading.textContent = 'GEODE SHIFT';
      overlaySubtitle.textContent =
        'Channel the obsidian core, command mechanical capstans, and balance crystalline supply barges against shifting cavern currents.';
      btnStart.textContent = 'PLAY';
      btnOverlayRestart.classList.add('hidden');
      btnMainMenu.classList.add('hidden');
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
      btn.title = `Level ${item.numeral}: ${item.name}${item.bestScore ? ` (Best: ${item.bestScore})` : ''}`;
      btn.textContent = item.completed ? `${item.numeral} ✓` : item.numeral;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        btn.blur();
        closeModals();
        game.startLevel(item.index);
      });
      levelSelectEl.appendChild(btn);
    }
  }

  function renderHealthPips(health, maxHealth) {
    hudHealth.innerHTML = '';
    for (let i = 0; i < maxHealth; i++) {
      const pip = document.createElement('span');
      pip.className = i < health ? 'health-pip' : 'health-pip empty';
      pip.textContent = '◆';
      hudHealth.appendChild(pip);
    }
  }

  const input = new InputController(canvas, logicalSize);
  const renderer = new GameRenderer(ctx);
  const game = new GeodeShiftGame({
    onHudUpdate: ({
      score,
      health,
      maxHealth,
      depthLabel,
      objectiveName,
      maxImbalance,
      westChute,
      westTarget,
      eastChute,
      eastTarget,
      chainTension,
      bargeProgress,
    }) => {
      hudScore.textContent = String(score);
      renderHealthPips(health, maxHealth);
      hudDepth.textContent = `LVL ${depthLabel}`;
      hudObjective.textContent = `${objectiveName} · Δ≤${maxImbalance}`;
      hudWestChute.textContent = `${westChute}/${westTarget}`;
      hudEastChute.textContent = `${eastChute}/${eastTarget}`;
      hudTension.textContent = `${chainTension}%`;
      hudTensionBar.style.width = `${chainTension}%`;
      hudBarge.textContent = `${bargeProgress}%`;
      hudBargeBar.style.width = `${bargeProgress}%`;
    },
    onStateChange: (mode, summary) => {
      updateOverlay(mode, summary);
    },
    onProgressUpdate: (summary, currentIndex) => {
      renderLevelSelector(summary, currentIndex);
    },
  });

  renderLevelSelector(game.progress.getSummary(), game.levelIndex);
  game._emitHud();

  input.setActionHandlers({
    onShiftFacet: (indexOrDelta, absolute) => game.shiftFacet(indexOrDelta, absolute),
    onJump: () => {
      game.sfx.unlock();
      if (game.player.onGround || game.player.coyoteTimer > 0) {
        game.sfx.playJump();
      }
      game.player.queueJump();
    },
    onJumpRelease: () => game.player.releaseJump(),
    onInteract: () => game.interactChain(),
    onRestart: () => {
      closeModals();
      game.restartCurrentLevel();
    },
    onPulse: () => game.triggerPulse(),
    onPause: () => {
      if (settingsModal.classList.contains('visible')) {
        settingsModal.classList.remove('visible');
        return;
      }
      if (instructionsModal.classList.contains('visible')) {
        instructionsModal.classList.remove('visible');
        return;
      }
      game.togglePause();
    },
  });

  function bindButton(button, handler) {
    if (!button) return;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      button.blur();
      handler(event);
    });
  }

  bindButton(btnStart, () => {
    closeModals();
    if (game.mode === 'paused') {
      game.togglePause();
    } else if (game.mode === 'gameover') {
      game.restartCurrentLevel();
    } else if (game.mode === 'victory') {
      game.startNewRun();
    } else {
      game.startLevel(0);
    }
  });

  bindButton(btnOverlayRestart, () => {
    closeModals();
    game.restartCurrentLevel();
  });

  bindButton(btnMainMenu, () => {
    closeModals();
    levelSelectWrap.classList.add('hidden');
    game.returnToMenu();
  });

  bindButton(btnMenuLevels, () => {
    closeModals();
    renderLevelSelector(game.progress.getSummary(), game.levelIndex);
    levelSelectWrap.classList.toggle('hidden');
  });

  bindButton(btnInstructions, () => {
    settingsModal.classList.remove('visible');
    instructionsModal.classList.add('visible');
  });

  bindButton(btnCloseInstructions, () => {
    instructionsModal.classList.remove('visible');
  });

  bindButton(btnMenuSettings, () => {
    instructionsModal.classList.remove('visible');
    settingsModal.classList.add('visible');
  });

  bindButton(btnLevels, () => {
    closeModals();
    renderLevelSelector(game.progress.getSummary(), game.levelIndex);
    levelSelectWrap.classList.remove('hidden');
    if (game.mode === 'playing') {
      game.togglePause();
    } else {
      overlay.classList.add('visible');
    }
  });

  bindButton(btnPause, () => {
    closeModals();
    if (game.mode === 'playing' || game.mode === 'paused') {
      game.togglePause();
    }
  });

  bindButton(btnRestart, () => {
    closeModals();
    game.restartCurrentLevel();
  });

  bindButton(btnSettings, () => {
    instructionsModal.classList.remove('visible');
    if (game.mode === 'playing') {
      game.togglePause();
    }
    settingsModal.classList.add('visible');
  });

  bindButton(btnCloseSettings, () => {
    settingsModal.classList.remove('visible');
  });

  optMusic.addEventListener('change', () => {
    game.sfx.setMusicMuted(!optMusic.checked);
  });

  optSfx.addEventListener('change', () => {
    game.sfx.setSfxMuted(!optSfx.checked);
  });

  optShake.addEventListener('change', () => {
    game.settings.screenShake = optShake.checked;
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
})(window.GeodeShift);
