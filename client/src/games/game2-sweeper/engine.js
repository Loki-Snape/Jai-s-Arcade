import { findGame } from '../../data/games';
import { playManagedAudio, registerManagedAudio, stopAllManagedAudio } from '../../utils/audioManager.js';

export const game = findGame('game2-sweeper');

const GRID_ROWS = 15;
const GRID_COLS = 20;
const ENTITY_MOVE_MS = 600;

const TILE_VALUES = {
  FLOOR: 0,
  WALL: 1,
  NODE: 2
};

const GAME_STATES = {
  LOADING: 'LOADING',
  PLAYING: 'PLAYING',
  WIN: 'WIN',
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
  caught: '/assets/game02_sweeper/audio/caught.wav'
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

  const nodeSlots = [];
  for (let row = 1; row < GRID_ROWS - 1; row += 1) {
    for (let column = 1; column < GRID_COLS - 1; column += 1) {
      if (levelMatrix[row][column] === TILE_VALUES.FLOOR) {
        nodeSlots.push([row, column]);
      }
    }
  }

  for (let index = nodeSlots.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [nodeSlots[index], nodeSlots[swapIndex]] = [nodeSlots[swapIndex], nodeSlots[index]];
  }

  nodeSlots.slice(0, 15).forEach(([row, column]) => {
    levelMatrix[row][column] = TILE_VALUES.NODE;
  });

  return levelMatrix;
}

function countNodes(levelMatrix) {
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
    return Promise.resolve(audio.play()).catch(() => {});
  } catch (_error) {
    return Promise.resolve();
  }
}

export function createEngine(canvas, { onStateUpdate = () => {}, onGameOver = () => {} } = {}) {
  let disposed = false;

  const context = canvas.getContext('2d');
  if (!context) {
    onStateUpdate({ score: 0, gameState: GAME_STATES.ERROR, error: 'Unable to initialize game canvas' });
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
    caught: null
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
  let gameState = GAME_STATES.PLAYING;
  let score = 0;
  let running = false;
  let gameOverMessage = '';
  let animationFrameId = 0;
  let entityTimerId = 0;
  let startBgmOnGesture = null;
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

  const playBgm = () => {
    managedAudioCleanups.add(registerManagedAudio(audio.bgm));
    return playManagedAudio(audio.bgm, { loop: true, volume: 0.45 });
  };

  const tileSize = () => canvas.width / GRID_COLS;

  const notifyState = () => {
    onStateUpdate({ score, gameState });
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

  const resetGame = () => {
    levelMatrix = buildLevelMatrix();
    player.gridX = 1;
    player.gridY = 1;
    entity.gridX = 18;
    entity.gridY = 13;
    score = 0;
    gameState = GAME_STATES.PLAYING;
    gameOverMessage = '';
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

    if (gameState === GAME_STATES.WIN || gameState === GAME_STATES.GAME_OVER) {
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

  const endGame = (nextState, sound) => {
    if (disposed || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    gameState = nextState;
    gameOverMessage = nextState === GAME_STATES.WIN
      ? 'YOU WIN! Press ENTER to Restart'
      : 'CAUGHT! Press ENTER to Restart';
    running = false;
    window.clearInterval(entityTimerId);
    playAudio(sound);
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
      endGame(GAME_STATES.GAME_OVER, audio.caught);
    }
  }

  const startMotion = () => {
    if (disposed) {
      return;
    }
    running = true;
    window.clearInterval(entityTimerId);
    entityTimerId = window.setInterval(moveEntity, ENTITY_MOVE_MS);
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = window.requestAnimationFrame(loop);
  };

  const restartGame = () => {
    if (disposed) {
      return;
    }
    resetGame();
    startMotion();
  };

  const handleKeyDown = (event) => {
    if (disposed) {
      return;
    }
    if (gameState === GAME_STATES.WIN || gameState === GAME_STATES.GAME_OVER) {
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

    if (levelMatrix[targetY][targetX] === TILE_VALUES.NODE) {
      levelMatrix[targetY][targetX] = TILE_VALUES.FLOOR;
      score += 100;
      playAudio(audio.collect);
      notifyState();
    }

    event.preventDefault();
  };

  const loop = () => {
    if (disposed) {
      return;
    }
    if (gameState !== GAME_STATES.PLAYING) {
      draw();
      return;
    }

    if (countNodes(levelMatrix) === 0) {
      endGame(GAME_STATES.WIN, audio.caught);
      return;
    }

    draw();
    animationFrameId = window.requestAnimationFrame(loop);
  };

  const loadAllAssets = async () => {
    const [wall, floor, playerImage, node, entityImage, bgm, collect, caught] = await Promise.all([
      loadImageAsset(ASSET_PATHS.wall, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.floor, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.player, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.node, trackPendingLoad),
      loadImageAsset(ASSET_PATHS.entity, trackPendingLoad),
      loadAudioAsset(AUDIO_PATHS.bgm, trackPendingLoad, (asset) => audioAssets.add(asset)),
      loadAudioAsset(AUDIO_PATHS.collect, trackPendingLoad, (asset) => audioAssets.add(asset)),
      loadAudioAsset(AUDIO_PATHS.caught, trackPendingLoad, (asset) => audioAssets.add(asset))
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
  };

  const start = async () => {
    onStateUpdate({ score: 0, gameState: GAME_STATES.LOADING });
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    try {
      stopAllManagedAudio();
      await loadAllAssets();
      if (disposed) {
        return;
      }

      window.addEventListener('keydown', handleKeyDown, true);

      if (audio.bgm) {
        try {
          await playBgm();
          if (disposed) {
            return;
          }
        } catch (_error) {
          if (disposed) {
            return;
          }
          console.warn('Autoplay blocked, waiting for user gesture to start BGM');
          startBgmOnGesture = () => {
            if (disposed) {
              return;
            }
            window.removeEventListener('pointerdown', startBgmOnGesture);
            window.removeEventListener('keydown', startBgmOnGesture);
            startBgmOnGesture = null;
            try {
              playBgm().catch(() => {});
            } catch (_playError) {
              // Audio playback can be unavailable after a user gesture as well.
            }
          };
          window.addEventListener('pointerdown', startBgmOnGesture, { once: true });
          window.addEventListener('keydown', startBgmOnGesture, { once: true });
        }
      }
      if (disposed) {
        return;
      }
      notifyState();
      startMotion();
    } catch (error) {
      if (disposed) {
        return;
      }
      cancelPendingAssetLoads();
      console.error('Failed to load game assets');
      onStateUpdate({ score: 0, gameState: GAME_STATES.ERROR, error: 'Failed to load game assets' });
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
      window.clearInterval(entityTimerId);
      entityTimerId = 0;
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', handleKeyDown, true);
      if (startBgmOnGesture) {
        window.removeEventListener('pointerdown', startBgmOnGesture);
        window.removeEventListener('keydown', startBgmOnGesture);
        startBgmOnGesture = null;
      }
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