import { findGame } from '../../data/games';
import { playManagedAudio, registerManagedAudio, stopAllManagedAudio } from '../../utils/audioManager.js';
import {
  applyPenalty,
  getOpponentIntervalMs,
  isLevelComplete,
  nextLevelTimeMs,
  opponentStep,
  START_TIME_MS
} from './rules.js';

export const game = findGame('game1-felix');

// Ralph movement speed on roof
const RALPH_MOVE_SPEED = 140;

const GRID_ROWS = 4;
const GRID_COLS = 9;
const WINDOW_DRAW_WIDTH = 50;
const WINDOW_DRAW_HEIGHT = 60;
const FELIX_DRAW_WIDTH = 56;
const FELIX_DRAW_HEIGHT = 56;
const RALPH_DRAW_WIDTH = 104;
const RALPH_DRAW_HEIGHT = 92;
const LEVEL_BANNER_MS = 2000;

const WINDOW_STATES = {
  fixed: 0,
  broken: 1
};

const GAME_STATES = {
  LOADING: 'LOADING',
  ERROR: 'ERROR',
  MENU: 'MENU',
  FELIX_MODE: 'FELIX_MODE',
  RALPH_MODE: 'RALPH_MODE',
  GAME_OVER: 'GAME_OVER'
};

const ASSET_PATHS = {
  bg: '/assets/game01_felix/sprites/building_bg.png',
  brokenWindow: '/assets/game01_felix/sprites/Broken_window.png',
  fixedWindow: '/assets/game01_felix/sprites/Fixed_Window.png',
  ralph: '/assets/game01_felix/sprites/ralph_sheet.png',
  felix: '/assets/game01_felix/sprites/felix_sheet.png',
  medals: '/assets/game01_felix/sprites/ui_medals.png',
  bgm: '/assets/game01_felix/audio/bgm.mp3',
  fix: '/assets/game01_felix/audio/fix.wav',
  smash: '/assets/game01_felix/audio/smash.wav',
  jump: '/assets/game01_felix/audio/jump.wav'
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function loadImage(src, trackPendingLoad, trackImage) {
  const image = new Image();
  trackImage(image);

  const promise = new Promise((resolve, reject) => {
    let settled = false;
    let unregister = () => {};
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
    };
    const cancel = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      image.removeAttribute('src');
      unregister();
      reject(new Error('Asset loading cancelled'));
    };

    unregister = trackPendingLoad(cancel);
    image.onload = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      unregister();
      resolve(image);
    };
    image.onerror = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      unregister();
      reject(new Error(`Failed to load image: ${src}`));
    };
  });

  image.src = src;
  return { image, promise };
}

function loadAudio(src, trackPendingLoad, trackAudio) {
  const audio = new Audio();
  trackAudio(audio);
  const promise = new Promise((resolve, reject) => {
    let settled = false;
    let unregister = () => {};
    const cleanup = () => {
      audio.removeEventListener('canplaythrough', onReady);
      audio.removeEventListener('loadeddata', onReady);
      audio.removeEventListener('error', onError);
    };
    const cancel = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch (_error) {
        // Ignore media shutdown errors while cancelling a load.
      }
      unregister();
      reject(new Error('Asset loading cancelled'));
    };

    const onReady = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      unregister();
      resolve(audio);
    };

    const onError = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      unregister();
      reject(new Error(`Failed to load audio: ${src}`));
    };

    unregister = trackPendingLoad(cancel);
    audio.addEventListener('canplaythrough', onReady, { once: true });
    audio.addEventListener('loadeddata', onReady, { once: true });
    audio.addEventListener('error', onError, { once: true });
    audio.src = src;
    audio.load();
  });

  return { audio, promise };
}

function createWindowGrid(initialState = WINDOW_STATES.broken) {
  return Array.from({ length: GRID_ROWS }, (_, rowIndex) =>
    Array.from({ length: GRID_COLS }, (_, columnIndex) => ({
      rowIndex,
      columnIndex,
      state: initialState
    }))
  );
}

function gridLayout(canvas) {
  const gridLeft = Math.round(canvas.width * 0.085);
  const gridTop = Math.round(canvas.height * 0.31);
  const gridWidth = Math.round(canvas.width * 0.83);
  const gridHeight = Math.round(canvas.height * 0.58);
  const cellWidth = gridWidth / GRID_COLS;
  const cellHeight = gridHeight / GRID_ROWS;

  return {
    gridLeft,
    gridTop,
    gridWidth,
    gridHeight,
    cellWidth,
    cellHeight
  };
}

function getWindowBounds(canvas, rowIndex, columnIndex) {
  const layout = gridLayout(canvas);
  return {
    x: layout.gridLeft + columnIndex * layout.cellWidth + (layout.cellWidth - WINDOW_DRAW_WIDTH) / 2,
    y: layout.gridTop + rowIndex * layout.cellHeight + (layout.cellHeight - WINDOW_DRAW_HEIGHT) / 2,
    width: WINDOW_DRAW_WIDTH,
    height: WINDOW_DRAW_HEIGHT
  };
}

function getPlayerBounds(canvas, gridX, gridY, gameState) {
  const layout = gridLayout(canvas);
  const playerWidth = gameState === GAME_STATES.FELIX_MODE ? FELIX_DRAW_WIDTH : RALPH_DRAW_WIDTH;
  const playerHeight = gameState === GAME_STATES.FELIX_MODE ? FELIX_DRAW_HEIGHT : RALPH_DRAW_HEIGHT;

  return {
    x: layout.gridLeft + gridX * layout.cellWidth + (layout.cellWidth - playerWidth) / 2,
    y: layout.gridTop + gridY * layout.cellHeight + (layout.cellHeight - playerHeight) / 2,
    width: playerWidth,
    height: playerHeight
  };
}

function getOpponentBounds(canvas, xPos, gameState) {
  const layout = gridLayout(canvas);
  const opponentWidth = gameState === GAME_STATES.FELIX_MODE ? RALPH_DRAW_WIDTH : FELIX_DRAW_WIDTH;
  const opponentHeight = gameState === GAME_STATES.FELIX_MODE ? RALPH_DRAW_HEIGHT : FELIX_DRAW_HEIGHT;
  const roofY = layout.gridTop - opponentHeight - 12;

  return {
    x: clamp(xPos, 0, canvas.width - opponentWidth),
    y: roofY,
    width: opponentWidth,
    height: opponentHeight
  };
}

function drawImage(ctx, image, x, y, width, height) {
  if (image) {
    ctx.drawImage(image, x, y, width, height);
  }
}

function isEnterKey(event) {
  return event.key === 'Enter' || event.code === 'Enter' || event.keyCode === 13 || event.which === 13;
}

export function createEngine(canvas, { onStateUpdate = () => {}, onGameOver = () => {} } = {}) {
  let disposed = false;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    onStateUpdate({
      score: 0,
      level: 1,
      secondsLeft: Math.ceil(START_TIME_MS / 1000),
      currentMode: GAME_STATES.MENU,
      gameState: GAME_STATES.ERROR,
      error: 'Unable to initialize game canvas'
    });
    return {
      restart() {},
      dispose() {
        disposed = true;
      }
    };
  }

  const pendingAssetLoads = new Set();
  const loadedImages = new Set();
  const audioElements = new Set();
  const managedAudioCleanups = new Map();
  const registerAudioForCleanup = (audio) => {
    if (audio && !managedAudioCleanups.has(audio)) {
      managedAudioCleanups.set(audio, registerManagedAudio(audio));
    }
  };
  const playSound = (audio, options) => {
    if (disposed || !audio) {
      return Promise.resolve();
    }
    registerAudioForCleanup(audio);
    try {
      return playManagedAudio(audio, options).catch(() => {});
    } catch (_error) {
      return Promise.resolve();
    }
  };
  const trackPendingLoad = (cancel) => {
    pendingAssetLoads.add(cancel);
    return () => pendingAssetLoads.delete(cancel);
  };
  const trackImage = (image) => loadedImages.add(image);
  const trackAudio = (audio) => audioElements.add(audio);

  let assetEntries = {
    bg: loadImage(ASSET_PATHS.bg, trackPendingLoad, trackImage),
    brokenWindow: loadImage(ASSET_PATHS.brokenWindow, trackPendingLoad, trackImage),
    fixedWindow: loadImage(ASSET_PATHS.fixedWindow, trackPendingLoad, trackImage),
    ralph: loadImage(ASSET_PATHS.ralph, trackPendingLoad, trackImage),
    felix: loadImage(ASSET_PATHS.felix, trackPendingLoad, trackImage),
    medals: loadImage(ASSET_PATHS.medals, trackPendingLoad, trackImage),
    bgm: loadAudio(ASSET_PATHS.bgm, trackPendingLoad, trackAudio),
    fix: loadAudio(ASSET_PATHS.fix, trackPendingLoad, trackAudio),
    smash: loadAudio(ASSET_PATHS.smash, trackPendingLoad, trackAudio),
    jump: loadAudio(ASSET_PATHS.jump, trackPendingLoad, trackAudio)
  };

  const requiredAssetKeys = new Set(['bg', 'brokenWindow', 'fixedWindow', 'ralph', 'felix']);
  let assetPromises = Object.entries(assetEntries).map(([key, entry]) => {
    if (requiredAssetKeys.has(key)) {
      return entry.promise;
    }

    return entry.promise.catch((error) => {
      if (disposed || error.message === 'Asset loading cancelled') {
        return null;
      }
      console.warn(`Failed to load optional game asset: ${key}`);
      return null;
    });
  });

  const assets = {
    bg: null,
    brokenWindow: null,
    fixedWindow: null,
    ralph: null,
    felix: null,
    medals: null,
    bgm: null,
    fix: null,
    smash: null,
    jump: null
  };
  let loadState = GAME_STATES.LOADING;
  let keydownListenerAdded = false;
  let startBgmOnGesture = null;

  const state = {
    gameState: GAME_STATES.MENU,
    score: 0,
    level: 1,
    timeLeftMs: START_TIME_MS,
    windows: createWindowGrid(),
    playerGridX: 4,
    playerGridY: 3,
    opponentX: 28,
    opponentDirection: 1,
    running: false,
    rafId: 0,
    lastTimestamp: 0,
    opponentTimerMs: 0,
    levelBannerElapsedMs: LEVEL_BANNER_MS,
    levelBannerLevel: 0,
    opponentTickCount: 0,
    gameOverNotified: false
  };
  let lastEmittedState = null;

  const getPublicGameState = () => {
    if (loadState === GAME_STATES.LOADING || loadState === GAME_STATES.ERROR) {
      return loadState;
    }
    if (state.gameState === GAME_STATES.MENU) {
      return GAME_STATES.MENU;
    }
    if (state.gameState === GAME_STATES.FELIX_MODE || state.gameState === GAME_STATES.RALPH_MODE) {
      return 'PLAYING';
    }
    return state.gameState;
  };

  function emitStateUpdate() {
    if (disposed) {
      return;
    }
    const nextState = {
      score: state.score,
      level: state.level,
      secondsLeft: Math.ceil(state.timeLeftMs / 1000),
      currentMode: state.gameState,
      gameState: getPublicGameState()
    };
    if (lastEmittedState && Object.keys(nextState).every((key) => lastEmittedState[key] === nextState[key])) {
      return;
    }
    lastEmittedState = nextState;
    onStateUpdate(nextState);
  }

  const getGoalState = () => (
    state.gameState === GAME_STATES.FELIX_MODE ? WINDOW_STATES.fixed : WINDOW_STATES.broken
  );
  const getOpenState = () => (
    getGoalState() === WINDOW_STATES.fixed ? WINDOW_STATES.broken : WINDOW_STATES.fixed
  );

  function resetModeState(nextState) {
    if (disposed) {
      return;
    }
    state.gameState = nextState;
    state.score = 0;
    state.level = 1;
    state.timeLeftMs = START_TIME_MS;
    state.windows = createWindowGrid(getOpenState());
    state.playerGridX = 4;
    state.playerGridY = 3;
    state.opponentX = 28;
    state.opponentDirection = 1;
    state.running = true;
    state.lastTimestamp = 0;
    state.opponentTimerMs = 0;
    state.levelBannerElapsedMs = LEVEL_BANNER_MS;
    state.levelBannerLevel = 0;
    state.opponentTickCount = 0;
    state.gameOverNotified = false;
  }

  function resetAll() {
    if (disposed) {
      return;
    }
    state.gameState = GAME_STATES.MENU;
    state.score = 0;
    state.level = 1;
    state.timeLeftMs = START_TIME_MS;
    state.windows = createWindowGrid(WINDOW_STATES.broken);
    state.playerGridX = 4;
    state.playerGridY = 3;
    state.opponentX = 28;
    state.opponentDirection = 1;
    state.running = false;
    state.lastTimestamp = 0;
    state.opponentTimerMs = 0;
    state.levelBannerElapsedMs = LEVEL_BANNER_MS;
    state.levelBannerLevel = 0;
    state.opponentTickCount = 0;
    state.gameOverNotified = false;
  }

  function startMode(nextState) {
    if (disposed) {
      return;
    }
    resetModeState(nextState);
    emitStateUpdate();
  }

  function finishGame() {
    if (disposed || state.gameState === GAME_STATES.GAME_OVER || state.gameOverNotified) {
      return;
    }

    state.gameState = GAME_STATES.GAME_OVER;
    state.running = false;
    state.gameOverNotified = true;
    emitStateUpdate();
    queueMicrotask(() => {
      if (disposed) {
        return;
      }
      onGameOver(state.score);
    });
  }

  function completeLevel() {
    if (disposed) {
      return;
    }
    state.levelBannerLevel = state.level;
    state.level += 1;
    state.timeLeftMs = nextLevelTimeMs(state.timeLeftMs);
    state.windows = createWindowGrid(getOpenState());
    state.opponentTimerMs = 0;
    state.levelBannerElapsedMs = 0;
    emitStateUpdate();
  }

  function isLevelBannerActive() {
    return state.levelBannerLevel > 0 && state.levelBannerElapsedMs < LEVEL_BANNER_MS;
  }

  function drawBackground() {
    if (assets.bg) {
      ctx.drawImage(assets.bg, 0, 0, canvas.width, canvas.height);
      return;
    }

    ctx.fillStyle = '#09111f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function drawWindowCell(cell) {
    const bounds = getWindowBounds(canvas, cell.rowIndex, cell.columnIndex);
    const image = cell.state === WINDOW_STATES.fixed ? assets.fixedWindow : assets.brokenWindow;
    drawImage(ctx, image, bounds.x, bounds.y, bounds.width, bounds.height);
  }

  function drawPlayer() {
    const bounds = getPlayerBounds(canvas, state.playerGridX, state.playerGridY, state.gameState);
    const image = state.gameState === GAME_STATES.FELIX_MODE ? assets.felix : assets.ralph;
    drawImage(ctx, image, bounds.x, bounds.y, bounds.width, bounds.height);
  }

  function drawOpponent() {
    const bounds = getOpponentBounds(canvas, state.opponentX, state.gameState);
    const image = state.gameState === GAME_STATES.FELIX_MODE ? assets.ralph : assets.felix;
    drawImage(ctx, image, bounds.x, bounds.y, bounds.width, bounds.height);
  }

  function drawMenu() {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(54, 246, canvas.width - 108, 116);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '700 24px Inter, system-ui, sans-serif';
    ctx.fillText('Press F for Felix Mode', canvas.width / 2, 288);
    ctx.fillText('Press R for Ralph Mode', canvas.width / 2, 322);
    ctx.restore();
  }

  function drawWinOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (assets.medals) {
      const medalSize = 160;
      const medalX = (canvas.width - medalSize) / 2;
      const medalY = (canvas.height - medalSize) / 2 - 60;
      ctx.drawImage(assets.medals, medalX, medalY, medalSize, medalSize);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('YOU WIN! Press ENTER to Restart', canvas.width / 2, canvas.height / 2 + 90);
    ctx.restore();
  }

  function drawGameOverOverlay() {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.68)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ef4444';
    ctx.font = '800 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER! Press ENTER to Restart', canvas.width / 2, canvas.height / 2);
    ctx.restore();
  }

  function drawLevelBanner() {
    const panelWidth = canvas.width * 0.82;
    const panelHeight = canvas.height * 0.62;
    const panelX = (canvas.width - panelWidth) / 2;
    const panelY = (canvas.height - panelHeight) / 2;
    const medal = assets.medals;
    const medalHeight = Math.round(canvas.height * 0.27);
    const medalWidth = medal && medal.naturalHeight
      ? medalHeight * (medal.naturalWidth / medal.naturalHeight)
      : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.fillRect(panelX, panelY, panelWidth, panelHeight);

    if (medal && medalWidth > 0) {
      const progress = Math.min(state.levelBannerElapsedMs / 250, 1);
      const easedProgress = 1 - (1 - progress) ** 2;
      const scale = 0.6 + easedProgress * 0.4;
      const centerX = canvas.width / 2;
      const centerY = panelY + panelHeight * 0.34;
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(scale, scale);
      ctx.drawImage(medal, -medalWidth / 2, -medalHeight / 2, medalWidth, medalHeight);
      ctx.restore();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '800 28px monospace';
    const textY = medal && medalWidth > 0 ? panelY + panelHeight - 78 : panelY + panelHeight / 2 - 12;
    ctx.fillText(`LEVEL ${state.levelBannerLevel} CLEARED!`, canvas.width / 2, textY);
    ctx.fillText(`+30s   NEXT: LEVEL ${state.levelBannerLevel + 1}`, canvas.width / 2, textY + 42);
    ctx.restore();
  }

  function updateMode(deltaTime) {
    if (state.gameState === GAME_STATES.MENU || state.gameState === GAME_STATES.GAME_OVER) {
      return;
    }

    const deltaMs = deltaTime * 1000;
    if (isLevelBannerActive()) {
      state.levelBannerElapsedMs = Math.min(LEVEL_BANNER_MS, state.levelBannerElapsedMs + deltaMs);
      return;
    }

    state.timeLeftMs = Math.max(0, state.timeLeftMs - deltaMs);
    if (state.timeLeftMs === 0) {
      finishGame();
      return;
    }

    state.opponentX += state.opponentDirection * RALPH_MOVE_SPEED * deltaTime;
    if (state.opponentX <= 0) {
      state.opponentX = 0;
      state.opponentDirection = 1;
    } else if (state.opponentX >= canvas.width - RALPH_DRAW_WIDTH) {
      state.opponentX = canvas.width - RALPH_DRAW_WIDTH;
      state.opponentDirection = -1;
    }

    state.opponentTimerMs += deltaMs;
    const opponentIntervalMs = getOpponentIntervalMs(state.level);
    if (state.opponentTimerMs >= opponentIntervalMs) {
      state.opponentTimerMs -= opponentIntervalMs;
      state.opponentTickCount += 1;
      const step = opponentStep(state.windows, getGoalState(), getOpenState());
      if (step.changed) {
        state.score = applyPenalty(state.score);
      }
    }

    emitStateUpdate();
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground();

    if (state.gameState === GAME_STATES.MENU) {
      drawMenu();
      return;
    }

    state.windows.forEach((row) => row.forEach((cell) => drawWindowCell(cell)));
    drawOpponent();
    drawPlayer();

    if (isLevelBannerActive()) {
      drawLevelBanner();
    }

    if (state.gameState === GAME_STATES.GAME_OVER) {
      drawGameOverOverlay();
    }
  }

  function loop(timestamp) {
    if (disposed || !state.running) {
      return;
    }

    const deltaTime = state.lastTimestamp ? Math.min((timestamp - state.lastTimestamp) / 1000, 0.05) : 0;
    state.lastTimestamp = timestamp;
    updateMode(deltaTime);
    draw();

    if (state.running) {
      state.rafId = window.requestAnimationFrame(loop);
    }
  }

  function restartToMenu() {
    if (disposed) {
      return;
    }
    resetAll();
    emitStateUpdate();
    state.running = true;
    window.cancelAnimationFrame(state.rafId);
    state.rafId = window.requestAnimationFrame(loop);
  }

  function handleKeyDown(event) {
    if (disposed) {
      return;
    }
    if (state.gameState === GAME_STATES.GAME_OVER) {
      if (isEnterKey(event)) {
        restartToMenu();
        event.preventDefault();
      }
      return;
    }
    if (isLevelBannerActive()) {
      return;
    }

    if (event.key === 'f' || event.key === 'F') {
      startMode(GAME_STATES.FELIX_MODE);
      event.preventDefault();
      return;
    }

    if (event.key === 'r' || event.key === 'R') {
      startMode(GAME_STATES.RALPH_MODE);
      event.preventDefault();
      return;
    }

    if (state.gameState === GAME_STATES.MENU) {
      if (isEnterKey(event)) {
        startMode(GAME_STATES.FELIX_MODE);
      }
      return;
    }

    if (event.key === 'ArrowLeft') {
      state.playerGridX = clamp(state.playerGridX - 1, 0, GRID_COLS - 1);
      emitStateUpdate();
      event.preventDefault();
      return;
    }

    if (event.key === 'ArrowRight') {
      state.playerGridX = clamp(state.playerGridX + 1, 0, GRID_COLS - 1);
      emitStateUpdate();
      event.preventDefault();
      return;
    }

    if (event.key === 'ArrowUp') {
      const nextGridY = clamp(state.playerGridY - 1, 0, GRID_ROWS - 1);
      if (nextGridY !== state.playerGridY) {
        state.playerGridY = nextGridY;
        playSound(assets.jump, { volume: 0.05 });
      }
      emitStateUpdate();
      event.preventDefault();
      return;
    }

    if (event.key === 'ArrowDown') {
      const nextGridY = clamp(state.playerGridY + 1, 0, GRID_ROWS - 1);
      if (nextGridY !== state.playerGridY) {
        state.playerGridY = nextGridY;
        playSound(assets.jump, { volume: 0.05 });
      }
      emitStateUpdate();
      event.preventDefault();
      return;
    }

    if (event.key === ' ' || event.key === 'Spacebar' || event.key === 'Space' || event.code === 'Space' || event.keyCode === 32 || event.which === 32) {
      const goalState = getGoalState();
      const openState = getOpenState();

      const cell = state.windows[state.playerGridY][state.playerGridX];
      if (cell && cell.state === openState) {
        cell.state = goalState;
        state.score += 100;
        if (state.gameState === GAME_STATES.FELIX_MODE) {
          playSound(assets.fix, { volume: 0.10 });
        } else if (state.gameState === GAME_STATES.RALPH_MODE) {
          playSound(assets.smash, { volume: 0.15 });
        }
        if (isLevelComplete(state.windows, goalState)) {
          completeLevel();
        }
      }

      emitStateUpdate();
      event.preventDefault();
    }
  }

  function removeBgmGestureListeners() {
    if (!startBgmOnGesture) {
      return;
    }
    window.removeEventListener('pointerdown', startBgmOnGesture);
    window.removeEventListener('keydown', startBgmOnGesture);
    startBgmOnGesture = null;
  }

  function attachBgmGestureListeners() {
    if (disposed || startBgmOnGesture) {
      return;
    }
    startBgmOnGesture = () => {
      if (disposed) {
        return;
      }
      removeBgmGestureListeners();
      registerAudioForCleanup(assets.bgm);
      playSound(assets.bgm, { loop: true, volume: 0.45 });
    };
    window.addEventListener('pointerdown', startBgmOnGesture);
    window.addEventListener('keydown', startBgmOnGesture);
  }

  function startBgm() {
    if (disposed || !assets.bgm) {
      return;
    }
    registerAudioForCleanup(assets.bgm);
    playManagedAudio(assets.bgm, { loop: true, volume: 0.45 }).catch(() => {
      if (!disposed) {
        attachBgmGestureListeners();
      }
    });
  }

  lastEmittedState = {
    score: 0,
    level: 1,
    secondsLeft: Math.ceil(START_TIME_MS / 1000),
    currentMode: GAME_STATES.MENU,
    gameState: GAME_STATES.LOADING
  };
  onStateUpdate(lastEmittedState);

  Promise.all(assetPromises)
    .then((loadedAssets) => {
      if (disposed) {
        return;
      }
      Object.keys(assetEntries).forEach((key, index) => {
        assets[key] = loadedAssets[index];
      });
      assetEntries = null;
      assetPromises = null;

      stopAllManagedAudio();
      startBgm();

      if (disposed) {
        return;
      }
      state.running = true;
      state.gameState = GAME_STATES.MENU;
      loadState = null;
      emitStateUpdate();
      if (disposed) {
        return;
      }
      document.addEventListener('keydown', handleKeyDown, true);
      keydownListenerAdded = true;
      state.rafId = window.requestAnimationFrame(loop);
    })
    .catch(() => {
      if (disposed) {
        return;
      }
      [...pendingAssetLoads].forEach((cancel) => cancel());
      assetEntries = null;
      assetPromises = null;
      loadState = GAME_STATES.ERROR;
      console.error('Failed to load game assets');
      lastEmittedState = {
        score: 0,
        level: 1,
        secondsLeft: Math.ceil(START_TIME_MS / 1000),
        currentMode: GAME_STATES.MENU,
        gameState: GAME_STATES.ERROR,
        error: 'Failed to load game assets'
      };
      onStateUpdate(lastEmittedState);
    });

  return {
    restart() {
      if (disposed || state.gameState !== GAME_STATES.GAME_OVER) {
        return;
      }
      restartToMenu();
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      state.running = false;
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
      if (keydownListenerAdded) {
        document.removeEventListener('keydown', handleKeyDown, true);
        keydownListenerAdded = false;
      }
      removeBgmGestureListeners();
      [...pendingAssetLoads].forEach((cancel) => cancel());
      pendingAssetLoads.clear();
      stopAllManagedAudio();
      managedAudioCleanups.forEach((unregister) => unregister());
      managedAudioCleanups.clear();
      audioElements.forEach((audio) => {
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.removeAttribute('src');
          audio.load();
        } catch (_error) {
          // Ignore media shutdown errors during disposal.
        }
      });
      audioElements.clear();
      loadedImages.forEach((image) => {
        image.onload = null;
        image.onerror = null;
        image.removeAttribute('src');
      });
      loadedImages.clear();
      assetEntries = null;
      assetPromises = null;
      Object.keys(assets).forEach((key) => {
        assets[key] = null;
      });
    }
  };
}
