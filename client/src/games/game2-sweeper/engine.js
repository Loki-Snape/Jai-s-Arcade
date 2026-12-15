import { findGame } from '../../data/games';
import { playManagedAudio, registerManagedAudio, stopAllManagedAudio } from '../../utils/audioManager.js';
import {
  getGhostIntervalMs,
  levelBonus,
  LEVEL_BANNER_MS,
  ORBS_PER_LEVEL,
  pickGhostSpawn,
  pickOrbTiles,
  reachableTiles
} from './rules.js';

export const game = findGame('game2-sweeper');

const GRID_ROWS = 15;
const GRID_COLS = 20;

const TILE_VALUES = {
  FLOOR: 0,
  WALL: 1,
  NODE: 2
};

const GAME_STATES = {
  LOADING: 'LOADING',
  PLAYING: 'PLAYING',
  GAME_OVER: 'GAME_OVER',
  ERROR: 'ERROR'
};

const ASSET_PATHS = {
  wall: '/assets/game02_sweeper/sprites/wall.png',
  floor: '/assets/game02_sweeper/sprites/floor.png',
  player: '/assets/game02_sweeper/sprites/player.png',
  node: '/assets/game02_sweeper/sprites/node.png',
  entity: '/assets/game02_sweeper/sprites/entity.png'
};

const AUDIO_PATHS = {
  bgm: '/assets/game02_sweeper/audio/bgm.wav',
  collect: '/assets/game02_sweeper/audio/collect.mp3',
  caught: '/assets/game02_sweeper/audio/caught.wav',
  levelup: '/assets/game02_sweeper/audio/levelup.wav'
};

function makeGrid(rows, cols, fillValue) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fillValue));
}

function loadImageAsset(src, trackPendingLoad) {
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

function loadAudioAsset(src, trackPendingLoad, trackAudioAsset) {
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    trackAudioAsset(audio);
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

function buildLevelMatrix() {
  const levelMatrix = makeGrid(GRID_ROWS, GRID_COLS, TILE_VALUES.FLOOR);

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let column = 0; column < GRID_COLS; column += 1) {
      if (row === 0 || column === 0 || row === GRID_ROWS - 1 || column === GRID_COLS - 1) {
        levelMatrix[row][column] = TILE_VALUES.WALL;
      }
    }
  }

  [
    [2, 2], [2, 3], [2, 4], [2, 5],
    [4, 6], [5, 6], [6, 6],
    [8, 2], [8, 3], [8, 4],
    [10, 10], [10, 11], [10, 12],
    [11, 12], [12, 12],
    [5, 14], [6, 14], [7, 14],
    [9, 15], [10, 15], [11, 15]
  ].forEach(([row, column]) => {
    levelMatrix[row][column] = TILE_VALUES.WALL;
  });

  return levelMatrix;
}

function countOrbs(levelMatrix) {
  let total = 0;
  levelMatrix.forEach((row) => {
    row.forEach((cell) => {
      if (cell === TILE_VALUES.NODE) {
        total += 1;
      }
    });
  });
  return total;
}

function isWalkable(levelMatrix, x, y) {
  return y >= 0 && y < GRID_ROWS && x >= 0 && x < GRID_COLS && levelMatrix[y][x] !== TILE_VALUES.WALL;
}

function shuffledDirections() {
  const directions = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];

  for (let index = directions.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [directions[index], directions[swapIndex]] = [directions[swapIndex], directions[index]];
  }

  return directions;
}

function bfsNextStep(levelMatrix, startX, startY, goalX, goalY) {
  const visited = makeGrid(GRID_ROWS, GRID_COLS, false);
  const queue = [{ x: startX, y: startY, path: [] }];
  visited[startY][startX] = true;

  while (queue.length > 0) {
    const current = queue.shift();

    if (current.x === goalX && current.y === goalY) {
      return current.path[0] || { x: startX, y: startY };
    }

    for (const [dx, dy] of shuffledDirections()) {
      const nextX = current.x + dx;
      const nextY = current.y + dy;

      if (!isWalkable(levelMatrix, nextX, nextY) || visited[nextY][nextX]) {
        continue;
      }

      visited[nextY][nextX] = true;
      queue.push({
        x: nextX,
        y: nextY,
        path: [...current.path, { x: nextX, y: nextY }]
      });
    }
  }

  return { x: startX, y: startY };
}

function createFallbackTexture(label, fillStyle, textColor = '#ffffff') {
  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = 64;
  fallbackCanvas.height = 64;
  const fallbackContext = fallbackCanvas.getContext('2d');

  if (!fallbackContext) {
    return null;
  }

  fallbackContext.fillStyle = fillStyle;
  fallbackContext.fillRect(0, 0, 64, 64);
  if (label) {
    fallbackContext.fillStyle = textColor;
    fallbackContext.font = 'bold 12px sans-serif';
    fallbackContext.textAlign = 'center';
    fallbackContext.fillText(label, 32, 36);
  }
  return fallbackCanvas;
}

function drawTexture(context, texture, fallback, x, y, size) {
  context.drawImage(texture || fallback, x, y, size, size);
}

function playAudio(audio) {
  if (!audio) {
    return Promise.resolve();
  }

  try {
    audio.currentTime = 0;
    return Promise.resolve(audio.play()).catch((error) => {
      console.warn('[sweeper] audio play failed:', error && error.name);
    });
  } catch (error) {
    console.warn('[sweeper] audio play failed:', error && error.name);
    return Promise.resolve();
  }
}

export function createEngine(canvas, { onStateUpdate = () => {}, onGameOver = () => {} } = {}) {
  let disposed = false;

  const context = canvas.getContext('2d');
  if (!context) {
    onStateUpdate({
      score: 0,
      level: 1,
      gameState: GAME_STATES.ERROR,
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

  const player = { gridX: 1, gridY: 1 };
  const entity = { gridX: 18, gridY: 13 };

  const textures = {
    wall: null,
    floor: null,
    player: null,
    node: null,
    entity: null
  };

  const audio = {
    bgm: null,
    collect: null,
    caught: null,
    levelup: null
  };

  const fallbackTextures = {
    wall: createFallbackTexture('W', '#334155'),
    floor: createFallbackTexture('F', '#0f172a'),
    player: createFallbackTexture('P', '#22d3ee', '#0f172a'),
    node: createFallbackTexture('N', '#8b5cf6'),
    entity: createFallbackTexture('E', '#ef4444')
  };

  let overlayTexture = createFallbackTexture('', '#000000');

  let levelMatrix = buildLevelMatrix();
  let gameState = GAME_STATES.LOADING;
  let score = 0;
  let level = 1;
  let running = false;
  let gameOverMessage = '';
  let animationFrameId = 0;
  let lastTimestamp = 0;
  let ghostTimerMs = 0;
  let levelBannerElapsedMs = LEVEL_BANNER_MS;
  let levelBannerLevel = 0;
  let errorMessage = '';
  let startBgmOnGesture = null;
  let lastEmittedState = null;
  const pendingAssetLoads = new Set();
  const audioAssets = new Set();
  const managedAudioCleanups = new Set();

  const trackPendingLoad = (cancel) => {
    pendingAssetLoads.add(cancel);
    return () => pendingAssetLoads.delete(cancel);
  };

  const cancelPendingAssetLoads = () => {
    [...pendingAssetLoads].forEach((cancel) => cancel());
  };

  const clearBgmGestureListeners = () => {
    if (!startBgmOnGesture) {
      return;
    }
    window.removeEventListener('pointerdown', startBgmOnGesture);
    window.removeEventListener('keydown', startBgmOnGesture);
    startBgmOnGesture = null;
  };

  const playBgm = () => {
    return playManagedAudio(audio.bgm, { loop: true, volume: 0.45 });
  };

  const tileSize = () => canvas.width / GRID_COLS;

  const notifyState = () => {
    const nextState = {
      score,
      level,
      gameState,
      ...(gameState === GAME_STATES.ERROR ? { error: errorMessage } : {})
    };
    if (
      lastEmittedState &&
      lastEmittedState.score === nextState.score &&
      lastEmittedState.level === nextState.level &&
      lastEmittedState.gameState === nextState.gameState &&
      lastEmittedState.error === nextState.error
    ) {
      return;
    }
    lastEmittedState = nextState;
    onStateUpdate(nextState);
  };

  const resizeCanvas = () => {
    if (disposed) {
      return;
    }
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || canvas.getBoundingClientRect().width || 800;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round((canvas.width / GRID_COLS) * GRID_ROWS);
  };

  const placeLevelContents = (initialRound = false) => {
    levelMatrix = buildLevelMatrix();
    let reachable = reachableTiles(levelMatrix, TILE_VALUES.WALL, player.gridX, player.gridY);
    if (!initialRound) {
      const spawn = pickGhostSpawn(levelMatrix, {
        wallValue: TILE_VALUES.WALL,
        reachable,
        player: { x: player.gridX, y: player.gridY }
      });
      entity.gridX = spawn.x;
      entity.gridY = spawn.y;
    }

    reachable = reachableTiles(levelMatrix, TILE_VALUES.WALL, player.gridX, player.gridY);
    const forbidden = new Set([
      `${player.gridX},${player.gridY}`,
      `${entity.gridX},${entity.gridY}`
    ]);
    pickOrbTiles(levelMatrix, {
      floorValue: TILE_VALUES.FLOOR,
      reachable,
      forbidden,
      count: ORBS_PER_LEVEL
    }).forEach(({ x, y }) => {
      levelMatrix[y][x] = TILE_VALUES.NODE;
    });
  };

  const resetGame = () => {
    player.gridX = 1;
    player.gridY = 1;
    entity.gridX = 18;
    entity.gridY = 13;
    score = 0;
    level = 1;
    gameState = GAME_STATES.PLAYING;
    gameOverMessage = '';
    errorMessage = '';
    ghostTimerMs = 0;
    lastTimestamp = 0;
    levelBannerElapsedMs = LEVEL_BANNER_MS;
    levelBannerLevel = 0;
    running = false;
    placeLevelContents(true);
    notifyState();
  };

  const draw = () => {
    const size = tileSize();
    const width = canvas.width;
    const height = canvas.height;

    context.clearRect(0, 0, width, height);

    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let column = 0; column < GRID_COLS; column += 1) {
        const x = column * size;
        const y = row * size;

        drawTexture(context, textures.floor, fallbackTextures.floor, x, y, size);

        if (levelMatrix[row][column] === TILE_VALUES.WALL) {
          drawTexture(context, textures.wall, fallbackTextures.wall, x, y, size);
        } else if (levelMatrix[row][column] === TILE_VALUES.NODE) {
          drawTexture(context, textures.node, fallbackTextures.node, x, y, size);
        }
      }
    }

    drawTexture(context, textures.entity, fallbackTextures.entity, entity.gridX * size, entity.gridY * size, size);
    drawTexture(context, textures.player, fallbackTextures.player, player.gridX * size, player.gridY * size, size);

    if (levelBannerElapsedMs < LEVEL_BANNER_MS) {
      context.fillStyle = 'rgba(0, 0, 0, 0.5)';
      context.fillRect(0, 0, width, height);
      context.save();
      context.fillStyle = '#f8fafc';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = '700 32px Inter, system-ui, sans-serif';
      context.fillText(`LEVEL ${levelBannerLevel}`, width / 2, height / 2);
      context.restore();
    }

    if (gameState === GAME_STATES.GAME_OVER) {
      context.drawImage(overlayTexture, 0, 0, width, height);
      context.save();
      context.fillStyle = '#f8fafc';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = '700 32px Inter, system-ui, sans-serif';
      context.fillText(gameOverMessage, width / 2, height / 2);
      context.restore();
    }
  };

  const endGame = () => {
    if (disposed || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    gameState = GAME_STATES.GAME_OVER;
    gameOverMessage = 'CAUGHT! Press ENTER to Restart';
    running = false;
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = 0;
    lastTimestamp = 0;
    audio.bgm?.pause();
    clearBgmGestureListeners();
    playAudio(audio.caught);
    notifyState();
    onGameOver(score);
    draw();
  };

  function moveEntity() {
    if (disposed || !running || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    const nextStep = bfsNextStep(levelMatrix, entity.gridX, entity.gridY, player.gridX, player.gridY);
    entity.gridX = nextStep.x;
    entity.gridY = nextStep.y;

    if (entity.gridX === player.gridX && entity.gridY === player.gridY) {
      endGame();
    }
  }

  const startMotion = () => {
    if (disposed) {
      return;
    }
    running = true;
    lastTimestamp = 0;
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = window.requestAnimationFrame(loop);
  };

  const restartGame = () => {
    if (disposed) {
      return;
    }
    clearBgmGestureListeners();
    resetGame();
    startMotion();
    playBgm().catch((error) => {
      console.warn('[sweeper] bgm play failed:', error && error.name);
    });
  };

  const completeLevel = () => {
    const clearedLevel = level;
    score += levelBonus(level);
    level += 1;
    levelBannerLevel = clearedLevel;
    levelBannerElapsedMs = 0;
    ghostTimerMs = 0;
    placeLevelContents(false);
    playAudio(audio.levelup || audio.collect);
    notifyState();
  };

  const handleKeyDown = (event) => {
    if (disposed) {
      return;
    }
    if (gameState === GAME_STATES.GAME_OVER) {
      if (event.key === 'Enter' || event.code === 'Enter') {
        restartGame();
        event.preventDefault();
      }
      return;
    }

    const moves = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0]
    };

    const delta = moves[event.key];
    if (!delta) {
      return;
    }

    const targetX = player.gridX + delta[0];
    const targetY = player.gridY + delta[1];

    if (!isWalkable(levelMatrix, targetX, targetY)) {
      return;
    }

    player.gridX = targetX;
    player.gridY = targetY;

    if (player.gridX === entity.gridX && player.gridY === entity.gridY) {
      event.preventDefault();
      endGame();
      return;
    }

    if (levelMatrix[targetY][targetX] === TILE_VALUES.NODE) {
      levelMatrix[targetY][targetX] = TILE_VALUES.FLOOR;
      score += 100;
      if (countOrbs(levelMatrix) === 0) {
        completeLevel();
      } else {
        playAudio(audio.collect);
        notifyState();
      }
    }

    event.preventDefault();
  };

  const loop = (timestamp) => {
    if (disposed) {
      return;
    }
    if (gameState !== GAME_STATES.PLAYING) {
      draw();
      return;
    }

    const deltaTime = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
    lastTimestamp = timestamp;

    if (levelBannerElapsedMs < LEVEL_BANNER_MS) {
      levelBannerElapsedMs = Math.min(LEVEL_BANNER_MS, levelBannerElapsedMs + deltaTime * 1000);
    } else {
      ghostTimerMs += deltaTime * 1000;
      const interval = getGhostIntervalMs(level);
      while (ghostTimerMs >= interval && running && gameState === GAME_STATES.PLAYING) {
        ghostTimerMs -= interval;
        moveEntity();
      }
    }

    draw();
    if (running && gameState === GAME_STATES.PLAYING) {
      animationFrameId = window.requestAnimationFrame(loop);
    }
  };

  const loadAllAssets = async () => {
    const levelupPromise = loadAudioAsset(
      AUDIO_PATHS.levelup,
      trackPendingLoad,
      (asset) => audioAssets.add(asset)
    ).catch((error) => {
      if (!disposed && error.message !== 'Asset loading cancelled') {
        console.warn('[sweeper] optional level-up audio failed:', error && error.name);
      }
      return null;
    });
    const [wall, floor, playerImage, node, entityImage, bgm, collect, caught, levelup] = await Promise.all([
      loadImageAsset(ASSET_PATHS.wall, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.floor, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.player, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.node, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.entity, trackPendingLoad),
      loadAudioAsset(AUDIO_PATHS.bgm, trackPendingLoad, (asset) => audioAssets.add(asset)),
      loadAudioAsset(AUDIO_PATHS.collect, trackPendingLoad, (asset) => audioAssets.add(asset)),
      loadAudioAsset(AUDIO_PATHS.caught, trackPendingLoad, (asset) => audioAssets.add(asset)),
      levelupPromise
    ]);

    if (disposed) {
      return;
    }

    textures.wall = wall;
    textures.floor = floor;
    textures.player = playerImage;
    textures.node = node;
    textures.entity = entityImage;
    audio.bgm = bgm;
    audio.collect = collect;
    audio.caught = caught;
    audio.levelup = levelup;
    managedAudioCleanups.add(registerManagedAudio(audio.bgm));
  };

  const start = async () => {
    notifyState();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    try {
      stopAllManagedAudio();
      await loadAllAssets();
      if (disposed) {
        return;
      }

      resetGame();
      window.addEventListener('keydown', handleKeyDown, true);

      if (audio.bgm) {
        try {
          await playBgm();
          if (disposed) {
            return;
          }
        } catch (error) {
          if (disposed) {
            return;
          }
          console.warn('[sweeper] autoplay blocked; waiting for a user gesture:', error && error.name);
          startBgmOnGesture = () => {
            if (disposed) {
              return;
            }
            clearBgmGestureListeners();
            playBgm().catch((playError) => {
              console.warn('[sweeper] bgm play failed:', playError && playError.name);
            });
          };
          window.addEventListener('pointerdown', startBgmOnGesture, { once: true });
          window.addEventListener('keydown', startBgmOnGesture, { once: true });
        }
      }
      if (disposed) {
        return;
      }
      startMotion();
    } catch (error) {
      if (disposed) {
        return;
      }
      cancelPendingAssetLoads();
      console.error('Failed to load game assets');
      running = false;
      gameState = GAME_STATES.ERROR;
      errorMessage = 'Failed to load game assets';
      notifyState();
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
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = 0;
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', handleKeyDown, true);
      clearBgmGestureListeners();
      cancelPendingAssetLoads();
      stopAllManagedAudio();
      audioAssets.forEach((asset) => {
        try {
          asset.pause();
          asset.currentTime = 0;
          asset.removeAttribute('src');
          asset.load();
        } catch (_error) {
          // Ignore media shutdown errors during disposal.
        }
      });
      managedAudioCleanups.forEach((unregister) => unregister());
      managedAudioCleanups.clear();
      audioAssets.clear();
      pendingAssetLoads.clear();
      audio.bgm = null;
      audio.collect = null;
      audio.caught = null;
      audio.levelup = null;
      Object.keys(textures).forEach((key) => {
        textures[key] = null;
      });
      Object.keys(fallbackTextures).forEach((key) => {
        fallbackTextures[key] = null;
      });
      overlayTexture = null;
    }
  };
}