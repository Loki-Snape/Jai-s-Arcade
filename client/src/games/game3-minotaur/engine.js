import { findGame } from '../../data/games';
import { playManagedAudio, registerManagedAudio, stopAllManagedAudio } from '../../utils/audioManager.js';
import {
  countMovableTiles,
  createLevelMatrix,
  enqueueDirection,
  getWinLength,
  GRID_COLS,
  GRID_ROWS,
  hasWon,
  scoreForArtifacts,
  stepSnake,
  TILE_VALUES
} from './rules.js';

export const game = findGame('game3-minotaur');

const FRAME_MS = 150;

const GAME_STATES = {
  loading: 'LOADING',
  playing: 'PLAYING',
  win: 'WIN',
  gameOver: 'GAME_OVER',
  error: 'ERROR'
};

const ASSET_PATHS = {
  floor: '/assets/game03_minotaur/sprites/floor_stone.png',
  wall: '/assets/game03_minotaur/sprites/wall_brick.png',
  head: '/assets/game03_minotaur/sprites/thread_head.png',
  body: '/assets/game03_minotaur/sprites/thread_body.png',
  artifact: '/assets/game03_minotaur/sprites/artifact.png'
};

const AUDIO_PATHS = {
  bgm: '/assets/game03_minotaur/audio/bgm_myth.wav',
  pickup: '/assets/game03_minotaur/audio/pickup.wav',
  crash: '/assets/game03_minotaur/audio/crash.wav'
};

function loadImage(src, trackPendingLoad) {
  return new Promise((resolve, reject) => {
    const image = new Image();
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
    image.src = src;
  });
}

function loadAudioAsset(audio, src, trackPendingLoad) {
  return new Promise((resolve, reject) => {
    audio.preload = 'auto';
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
        // Ignore media shutdown errors while cancelling an asset request.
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
}

function getArtifactCells(levelMatrix, thread) {
  const blocked = new Set(thread.map((part) => `${part.x},${part.y}`));
  const cells = [];

  for (let y = 0; y < GRID_ROWS; y += 1) {
    for (let x = 0; x < GRID_COLS; x += 1) {
      if (levelMatrix[y][x] === TILE_VALUES.floor && !blocked.has(`${x},${y}`)) {
        cells.push({ x, y });
      }
    }
  }

  return cells;
}

function pickRandomArtifact(levelMatrix, thread) {
  const cells = getArtifactCells(levelMatrix, thread);
  if (cells.length === 0) {
    return null;
  }

  return cells[Math.floor(Math.random() * cells.length)];
}

function createFallbackTexture(label, fillStyle, textColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');

  if (!context) {
    return null;
  }

  context.fillStyle = fillStyle;
  context.fillRect(0, 0, 64, 64);
  context.fillStyle = textColor;
  context.font = 'bold 12px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 32, 32);
  return canvas;
}

function drawTile(context, image, fallback, x, y, size) {
  context.drawImage(image || fallback, x, y, size, size);
}

function getRuntimeWinLength(matrix) {
  const computedWinLength = getWinLength(countMovableTiles(matrix, TILE_VALUES.floor));
  if (!import.meta.env.DEV) {
    return computedWinLength;
  }

  const requestedValue = new URLSearchParams(window.location.search).get('winLength');
  const requestedWinLength = Number(requestedValue);
  return requestedValue !== null &&
    Number.isInteger(requestedWinLength) &&
    requestedWinLength >= 3 &&
    requestedWinLength <= computedWinLength
    ? requestedWinLength
    : computedWinLength;
}

export function createEngine(canvas, { onStateUpdate = () => {}, onGameOver = () => {} } = {}) {
  let disposed = false;

  let levelMatrix = createLevelMatrix();
  let winLength = getRuntimeWinLength(levelMatrix);
  const context = canvas.getContext('2d');
  if (!context) {
    onStateUpdate({
      score: 0,
      length: 1,
      winLength,
      gameState: GAME_STATES.error,
      error: 'Unable to initialize game canvas'
    });
    return {
      restart() {
        if (disposed) {
          return;
        }
      },
      dispose() {
        if (disposed) {
          return;
        }
        disposed = true;
      }
    };
  }

  const audio = {
    bgm: new Audio(),
    pickup: new Audio(),
    crash: new Audio()
  };
  audio.bgm.loop = true;
  Object.values(audio).forEach((sound) => {
    sound.preload = 'auto';
  });

  const textures = {
    floor: null,
    wall: null,
    head: null,
    body: null,
    artifact: null
  };

  const fallbackTextures = {
    floor: createFallbackTexture('F', '#1f2937'),
    wall: createFallbackTexture('W', '#4b5563'),
    head: createFallbackTexture('H', '#14b8a6', '#042f2e'),
    body: createFallbackTexture('B', '#22c55e', '#052e16'),
    artifact: createFallbackTexture('A', '#f59e0b', '#422006')
  };

  let thread = [{ x: 1, y: 1 }];
  let dx = 0;
  let dy = 0;
  let directionQueue = [];
  let artifact = pickRandomArtifact(levelMatrix, thread);
  let artifactsCollected = 0;
  let score = 0;
  let gameState = GAME_STATES.loading;
  let timerId = 0;
  let running = false;
  let keydownListenerAdded = false;
  let audioLoadWarningLogged = false;
  let lastEmittedState = null;
  const pendingAssetLoads = new Set();
  const audioAssets = new Set(Object.values(audio));
  const managedAudioCleanups = new Set();

  const trackPendingLoad = (cancel) => {
    pendingAssetLoads.add(cancel);
    return () => pendingAssetLoads.delete(cancel);
  };

  const cancelPendingAssetLoads = () => {
    [...pendingAssetLoads].forEach((cancel) => cancel());
  };

  const playAudio = (sound, { loop = false, volume = 1 } = {}) => {
    if (disposed || !sound) {
      return Promise.resolve();
    }

    managedAudioCleanups.add(registerManagedAudio(sound));
    try {
      return playManagedAudio(sound, { loop, volume }).catch(() => {});
    } catch (_error) {
      return Promise.resolve();
    }
  };

  const stopBgm = () => {
    if (!audio.bgm) {
      return;
    }
    audio.bgm.pause();
    audio.bgm.currentTime = 0;
  };

  const tileSize = canvas.width / GRID_COLS;

  const emitStateUpdate = () => {
    const nextState = {
      score,
      length: thread.length,
      winLength,
      gameState,
      ...(gameState === GAME_STATES.error ? { error: 'Failed to load game assets' } : {})
    };
    if (
      lastEmittedState &&
      lastEmittedState.score === nextState.score &&
      lastEmittedState.length === nextState.length &&
      lastEmittedState.winLength === nextState.winLength &&
      lastEmittedState.gameState === nextState.gameState &&
      lastEmittedState.error === nextState.error
    ) {
      return;
    }
    lastEmittedState = nextState;
    onStateUpdate(nextState);
  };

  const resetGame = () => {
    levelMatrix = createLevelMatrix();
    winLength = getRuntimeWinLength(levelMatrix);
    thread = [{ x: 1, y: 1 }];
    dx = 0;
    dy = 0;
    directionQueue = [];
    artifactsCollected = 0;
    score = 0;
    artifact = pickRandomArtifact(levelMatrix, thread);
    gameState = GAME_STATES.playing;
    emitStateUpdate();
  };

  const draw = () => {
    const width = canvas.width;
    const height = canvas.height;

    context.clearRect(0, 0, width, height);

    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let column = 0; column < GRID_COLS; column += 1) {
        const x = column * tileSize;
        const y = row * tileSize;
        drawTile(context, textures.floor, fallbackTextures.floor, x, y, tileSize);

        if (levelMatrix[row][column] === TILE_VALUES.wall) {
          drawTile(context, textures.wall, fallbackTextures.wall, x, y, tileSize);
        }
      }
    }

    if (artifact) {
      drawTile(context, textures.artifact, fallbackTextures.artifact, artifact.x * tileSize, artifact.y * tileSize, tileSize);
    }

    thread.forEach((segment, index) => {
      const image = index === 0 ? textures.head : textures.body;
      const fallback = index === 0 ? fallbackTextures.head : fallbackTextures.body;
      drawTile(context, image, fallback, segment.x * tileSize, segment.y * tileSize, tileSize);
    });

    if (gameState === GAME_STATES.win || gameState === GAME_STATES.gameOver) {
      context.save();
      context.fillStyle = 'rgba(0, 0, 0, 0.72)';
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#f8fafc';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = '700 32px Inter, system-ui, sans-serif';
      context.fillText(
        gameState === GAME_STATES.win ? 'YOU WIN! Press ENTER to Restart' : 'GAME OVER! Press ENTER to Restart',
        width / 2,
        height / 2
      );
      context.restore();
    }
  };

  const scheduleNextFrame = () => {
    if (disposed) {
      return;
    }
    window.clearTimeout(timerId);
    timerId = window.setTimeout(loop, FRAME_MS);
  };

  const endGame = (nextState) => {
    if (disposed || gameState !== GAME_STATES.playing) {
      return;
    }

    gameState = nextState;
    running = false;
    window.clearTimeout(timerId);
    stopBgm();
    emitStateUpdate();
    draw();
    onGameOver(score);
  };

  function loop() {
    if (disposed) {
      return;
    }
    if (!running || gameState !== GAME_STATES.playing) {
      return;
    }

    if (directionQueue.length > 0) {
      const nextDirection = directionQueue.shift();
      dx = nextDirection.dx;
      dy = nextDirection.dy;
    }

    if (dx === 0 && dy === 0) {
      scheduleNextFrame();
      return;
    }

    const result = stepSnake(thread, { dx, dy }, {
      matrix: levelMatrix,
      wallValue: TILE_VALUES.wall,
      cols: GRID_COLS,
      rows: GRID_ROWS,
      artifact
    });

    if (result.status === 'wall' || result.status === 'self') {
      playAudio(audio.crash);
      endGame(GAME_STATES.gameOver);
      return;
    }

    thread = result.thread;
    if (result.status === 'collected') {
      playAudio(audio.pickup);
      artifactsCollected += 1;
      score = scoreForArtifacts(artifactsCollected);
      if (hasWon(thread.length, winLength)) {
        endGame(GAME_STATES.win);
        return;
      }

      artifact = pickRandomArtifact(levelMatrix, thread);
      if (!artifact) {
        endGame(GAME_STATES.win);
        return;
      }
    }

    emitStateUpdate();
    draw();
    scheduleNextFrame();
  }

  function restartGame() {
    if (disposed) {
      return;
    }
    resetGame();
    running = true;
    draw();
    scheduleNextFrame();
  }

  function handleKeyDown(event) {
    if (disposed) {
      return;
    }
    if (gameState === GAME_STATES.win || gameState === GAME_STATES.gameOver) {
      if (event.key === 'Enter' || event.code === 'Enter') {
        restartGame();
        event.preventDefault();
      }
      return;
    }

    const nextDirection = {
      ArrowUp: { dx: 0, dy: -1 },
      ArrowDown: { dx: 0, dy: 1 },
      ArrowLeft: { dx: -1, dy: 0 },
      ArrowRight: { dx: 1, dy: 0 }
    }[event.key];

    if (!nextDirection) {
      return;
    }

    const wasIdle = dx === 0 && dy === 0 && directionQueue.length === 0;
    const nextQueue = enqueueDirection(
      directionQueue,
      { dx, dy },
      nextDirection,
      2,
      thread.length
    );
    if (nextQueue.length === directionQueue.length) {
      if (directionQueue.length >= 2) {
        event.preventDefault();
      }
      return;
    }
    directionQueue = nextQueue;

    if (wasIdle && audio.bgm?.paused) {
      managedAudioCleanups.add(registerManagedAudio(audio.bgm));
      playManagedAudio(audio.bgm, { loop: true }).catch((error) => {
        console.warn('[minotaur] bgm play failed:', error && error.name);
      });
    }
    event.preventDefault();
  }

  const loadOptionalAudio = async (sound, src) => {
    try {
      const loadedSound = await loadAudioAsset(sound, src, trackPendingLoad);
      if (disposed) {
        return null;
      }
      return loadedSound;
    } catch (error) {
      if (disposed || error.message === 'Asset loading cancelled') {
        return null;
      }
      if (!audioLoadWarningLogged) {
        audioLoadWarningLogged = true;
        console.warn('Failed to load game audio');
      }
      return null;
    }
  };

  const loadAssets = async () => {
    const [floor, wall, head, body, artifactImage, bgm, pickup, crash] = await Promise.all([
      loadImage(ASSET_PATHS.floor, trackPendingLoad),
      loadImage(ASSET_PATHS.wall, trackPendingLoad),
      loadImage(ASSET_PATHS.head, trackPendingLoad),
      loadImage(ASSET_PATHS.body, trackPendingLoad),
      loadImage(ASSET_PATHS.artifact, trackPendingLoad),
      loadOptionalAudio(audio.bgm, AUDIO_PATHS.bgm),
      loadOptionalAudio(audio.pickup, AUDIO_PATHS.pickup),
      loadOptionalAudio(audio.crash, AUDIO_PATHS.crash)
    ]);

    if (disposed) {
      return;
    }

    textures.floor = floor;
    textures.wall = wall;
    textures.head = head;
    textures.body = body;
    textures.artifact = artifactImage;
    audio.bgm = bgm;
    audio.pickup = pickup;
    audio.crash = crash;
  };

  const start = async () => {
    emitStateUpdate();
    window.clearTimeout(timerId);

    try {
      await loadAssets();
      if (disposed) {
        return;
      }

      window.addEventListener('keydown', handleKeyDown, true);
      keydownListenerAdded = true;
      gameState = GAME_STATES.playing;
      running = true;
      emitStateUpdate();
      draw();
      scheduleNextFrame();
    } catch (_error) {
      if (disposed) {
        return;
      }
      cancelPendingAssetLoads();
      console.error('Failed to load game assets');
      gameState = GAME_STATES.error;
      emitStateUpdate();
    }
  };

  start();

  return {
    restart() {
      if (disposed) {
        return;
      }
      restartGame();
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      running = false;
      window.clearTimeout(timerId);
      timerId = 0;
      if (keydownListenerAdded) {
        window.removeEventListener('keydown', handleKeyDown, true);
        keydownListenerAdded = false;
      }
      cancelPendingAssetLoads();
      stopAllManagedAudio();
      audioAssets.forEach((sound) => {
        try {
          sound.pause();
          sound.currentTime = 0;
          sound.removeAttribute('src');
          sound.load();
        } catch (_error) {
          // Ignore media shutdown errors during disposal.
        }
      });
      managedAudioCleanups.forEach((unregister) => unregister());
      managedAudioCleanups.clear();
      audioAssets.clear();
      pendingAssetLoads.clear();
      Object.keys(textures).forEach((key) => {
        textures[key] = null;
      });
      Object.keys(fallbackTextures).forEach((key) => {
        fallbackTextures[key] = null;
      });
      audio.bgm = null;
      audio.pickup = null;
      audio.crash = null;
    }
  };
}