import { findGame } from '../../data/games';
import { playManagedAudio, registerManagedAudio, stopAllManagedAudio } from '../../utils/audioManager.js';
import {
  displayBounds,
  generateZones,
  hitIndex,
  LEVEL_CLEAR_MAX_MS,
  LEVEL_CLEAR_MIN_MS,
  levelBonus,
  livesAfterHit,
  speedMultiplier,
  START_LIVES,
  zoneWidthRange,
  zonesForLevel
} from './rules.js';

export const game = findGame('game4-frequency-tuner');

const ASSET_PATHS = {
  bg: '/assets/game04_tuner/sprites/bg_spiritbox.png',
  needle: '/assets/game04_tuner/sprites/dial_needle.png',
  node: '/assets/game04_tuner/sprites/signal_node.png'
};

const AUDIO_PATHS = {
  white_noise: '/assets/game04_tuner/audio/white_noise.wav',
  sweep: '/assets/game04_tuner/audio/sweep.wav',
  hit_lock: '/assets/game04_tuner/audio/hit_lock.wav',
  miss_static: '/assets/game04_tuner/audio/miss_static.wav',
  ghost_message: '/assets/game04_tuner/audio/ghost_message.mp3'
};

const GAME_STATES = {
  LOADING: 'LOADING',
  PLAYING: 'PLAYING',
  LEVEL_CLEAR: 'LEVEL_CLEAR',
  GAME_OVER: 'GAME_OVER',
  ERROR: 'ERROR'
};

function getDevStartLevel() {
  if (!import.meta.env.DEV) {
    return 1;
  }
  const value = new URLSearchParams(window.location.search).get('startLevel');
  const level = Number(value);
  return value !== null && Number.isInteger(level) && level >= 1 && level <= 40 ? level : 1;
}

function isDebugEnabled() {
  return import.meta.env.DEV && new URLSearchParams(window.location.search).get('debug') === '1';
}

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
    try {
      image.src = src;
    } catch (error) {
      settled = true;
      cleanup();
      unregister();
      reject(error);
    }
  });
}

function loadAudioAsset(audio, src, trackPendingLoad) {
  return new Promise((resolve, reject) => {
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
    audio.preload = 'auto';
    audio.addEventListener('canplaythrough', onReady, { once: true });
    audio.addEventListener('loadeddata', onReady, { once: true });
    audio.addEventListener('error', onError, { once: true });
    try {
      audio.src = src;
      audio.load();
    } catch (error) {
      settled = true;
      cleanup();
      unregister();
      reject(error);
    }
  });
}

function createFallbackTexture(fillStyle) {
  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = 64;
  fallbackCanvas.height = 64;
  const fallbackContext = fallbackCanvas.getContext('2d');

  if (!fallbackContext) {
    return null;
  }

  fallbackContext.fillStyle = fillStyle;
  fallbackContext.fillRect(0, 0, 64, 64);
  return fallbackCanvas;
}

export function createEngine(canvas, { onStateUpdate = () => {}, onGameOver = () => {} } = {}) {
  let disposed = false;

  const context = canvas.getContext('2d');
  if (!context) {
    onStateUpdate({
      score: 0,
      lives: START_LIVES,
      level: getDevStartLevel(),
      zonesLeft: zonesForLevel(getDevStartLevel()),
      gameState: GAME_STATES.ERROR,
      phase: 'playing',
      error: 'Unable to initialize game canvas'
    });
    return {
      restart() {
        if (disposed) {
          return;
        }
      },
      dispose() {
        disposed = true;
      }
    };
  }

  const audio = {
    white_noise: new Audio(),
    sweep: new Audio(),
    hit_lock: new Audio(),
    miss_static: new Audio(),
    ghost_message: new Audio()
  };
  audio.white_noise.loop = true;

  const initialLevel = getDevStartLevel();
  const debugEnabled = isDebugEnabled();
  const getDisplayBounds = () => displayBounds(canvas.width, canvas.height);
  const generateTargetZones = (level) => {
    const bounds = getDisplayBounds();
    const widthRange = zoneWidthRange(level);
    return generateZones(zonesForLevel(level), {
      left: bounds.left,
      right: bounds.right,
      minWidth: widthRange.min,
      maxWidth: widthRange.max
    });
  };
  let level = initialLevel;
  let targetZones = generateTargetZones(level);

  const textures = {
    bg: null,
    needle: null,
    node: null
  };

  const fallbackTextures = {
    bg: createFallbackTexture('#0b1020'),
    needle: createFallbackTexture('#67e8f9'),
    node: createFallbackTexture('#8ef08b')
  };

  let { top: screenY, height: screenHeight } = getDisplayBounds();

  let lives = START_LIVES;
  let score = 0;
  let totalHits = 0;
  let gameState = GAME_STATES.LOADING;
  let running = false;
  let animationFrameId = 0;
  let lastTimestamp = 0;
  const needleWidth = 40;
  let needle = {
    x: getDisplayBounds().left,
    width: needleWidth,
    velocity: 220,
    direction: 1
  };
  let levelClearElapsedMs = 0;
  let levelClearAudioFailed = false;
  let ghostMessageEnded = false;
  let ghostEndedListener = null;
  let errorMessage = '';
  let lastEmittedState = null;
  let audioGeneration = 0;
  let ghostMessageWarningLogged = false;
  let bgmStarted = false;
  let startCanvasListener = null;
  let canvasListenerAttached = false;
  let keydownListenerAttached = false;
  let audioLoadWarningLogged = false;
  const pendingAssetLoads = new Set();
  const audioAssets = new Set(Object.values(audio));
  const managedAudioCleanups = new Map();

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

    const generation = audioGeneration;
    if (!managedAudioCleanups.has(sound)) {
      managedAudioCleanups.set(sound, registerManagedAudio(sound));
    }
    try {
      return playManagedAudio(sound, { loop, volume })
        .then(() => {
          const shouldStopWhiteNoise = sound === audio.white_noise && (
            !running ||
            gameState === GAME_STATES.LEVEL_CLEAR ||
            gameState === GAME_STATES.GAME_OVER
          );
          const staleOneShot = sound !== audio.white_noise && generation !== audioGeneration;
          if (disposed || staleOneShot || shouldStopWhiteNoise) {
            sound.pause();
            sound.currentTime = 0;
          }
        })
        .catch(() => {});
    } catch (_error) {
      return Promise.resolve();
    }
  };

  const resetAudio = () => {
    audioGeneration += 1;
    audioAssets.forEach((sound) => {
      try {
        sound.pause();
        sound.currentTime = 0;
      } catch (_error) {
        // Ignore media shutdown errors.
      }
    });
  };

  const emitStateUpdate = () => {
    const nextState = {
      score,
      lives,
      level,
      zonesLeft: targetZones.filter((zone) => !zone.locked).length,
      gameState,
      phase: gameState === GAME_STATES.GAME_OVER ? 'over' : 'playing',
      ...(gameState === GAME_STATES.ERROR ? { error: errorMessage } : {})
    };
    if (
      lastEmittedState &&
      lastEmittedState.score === nextState.score &&
      lastEmittedState.lives === nextState.lives &&
      lastEmittedState.level === nextState.level &&
      lastEmittedState.zonesLeft === nextState.zonesLeft &&
      lastEmittedState.gameState === nextState.gameState &&
      lastEmittedState.error === nextState.error
    ) {
      return;
    }
    lastEmittedState = nextState;
    onStateUpdate(nextState);
  };

  const removeGhostEndedListener = () => {
    if (ghostEndedListener && audio.ghost_message) {
      audio.ghost_message.removeEventListener('ended', ghostEndedListener);
    }
    ghostEndedListener = null;
    ghostMessageEnded = false;
  };

  const resetGame = (nextLevel = 1) => {
    removeGhostEndedListener();
    level = nextLevel;
    lives = START_LIVES;
    score = 0;
    totalHits = 0;
    gameState = GAME_STATES.PLAYING;
    errorMessage = '';
    targetZones = generateTargetZones(level);
    const bounds = getDisplayBounds();
    needle = { x: bounds.left, width: needleWidth, velocity: 220, direction: 1 };
    levelClearElapsedMs = 0;
    levelClearAudioFailed = false;
    ghostMessageEnded = false;
    bgmStarted = false;
    lastTimestamp = 0;
    resetAudio();
    emitStateUpdate();
  };

  const stopLoop = () => {
    running = false;
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = 0;
  };

  const startLoop = () => {
    if (disposed) {
      return;
    }
    running = true;
    window.cancelAnimationFrame(animationFrameId);
    animationFrameId = window.requestAnimationFrame(loop);
  };

  const restartRound = () => {
    if (
      disposed ||
      gameState === GAME_STATES.PLAYING ||
      gameState === GAME_STATES.LOADING ||
      gameState === GAME_STATES.ERROR
    ) {
      return;
    }

    resetGame(1);
    startLoop();
  };

  const allZonesLocked = () => targetZones.every((zone) => zone.locked);

  const endGame = () => {
    if (disposed || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    gameState = GAME_STATES.GAME_OVER;
    audio.white_noise?.pause();
    stopLoop();
    draw();
    emitStateUpdate();
    onGameOver(score);
  };

  const beginLevelClear = () => {
    score += levelBonus(level);
    gameState = GAME_STATES.LEVEL_CLEAR;
    levelClearElapsedMs = 0;
    levelClearAudioFailed = !audio.ghost_message;
    ghostMessageEnded = false;
    audio.white_noise?.pause();
    emitStateUpdate();

    if (audio.ghost_message) {
      const generation = audioGeneration;
      const previousCleanup = managedAudioCleanups.get(audio.ghost_message);
      if (previousCleanup) {
        previousCleanup();
      }
      managedAudioCleanups.set(audio.ghost_message, registerManagedAudio(audio.ghost_message));
      ghostEndedListener = () => {
        ghostMessageEnded = true;
      };
      audio.ghost_message.addEventListener('ended', ghostEndedListener);
      playManagedAudio(audio.ghost_message, { volume: 1.0 }).catch((error) => {
        if (!disposed && generation === audioGeneration && gameState === GAME_STATES.LEVEL_CLEAR) {
          levelClearAudioFailed = true;
          console.warn('[tuner] level-clear audio play failed:', error && error.name);
        }
      });
    }

    draw();
  };

  const finishLevelClear = () => {
    if (disposed || gameState !== GAME_STATES.LEVEL_CLEAR) {
      return;
    }
    removeGhostEndedListener();
    level += 1;
    targetZones = generateTargetZones(level);
    gameState = GAME_STATES.PLAYING;
    levelClearElapsedMs = 0;
    levelClearAudioFailed = false;
    startAudioPlayback();
    emitStateUpdate();
    draw();
  };

  const handleSpace = () => {
    if (disposed || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    const needleCentre = needle.x + needle.width / 2;
    const index = hitIndex(needleCentre, targetZones);
    if (index >= 0) {
      const zone = targetZones[index];
      if (zone.locked) {
        return;
      }

      zone.locked = true;
      totalHits += 1;
      lives = livesAfterHit(totalHits, lives);
      score += 100;
      playAudio(audio.hit_lock);
      if (allZonesLocked()) {
        beginLevelClear();
      } else {
        emitStateUpdate();
      }
      return;
    }

    lives = Math.max(0, lives - 1);
    playAudio(audio.miss_static);
    if (lives === 0) {
      endGame();
      return;
    }
    emitStateUpdate();
  };

  const startAudioPlayback = () => {
    if (disposed) {
      return;
    }

    if (!bgmStarted) {
      bgmStarted = true;
      playAudio(audio.white_noise, { loop: true });
      playAudio(audio.sweep);
    } else if (audio.white_noise?.paused) {
      playAudio(audio.white_noise, { loop: true });
    }
  };

  const handleKeyDown = (event) => {
    if (disposed) {
      return;
    }
    if (gameState === GAME_STATES.GAME_OVER) {
      if (event.key === 'Enter' || event.code === 'Enter') {
        restartRound();
        event.preventDefault();
      }
      return;
    }

    const isSpaceKey = event.key === ' ' || event.key === 'Spacebar' || event.key === 'Space' || event.code === 'Space';
    if (!isSpaceKey) {
      return;
    }

    if (gameState === GAME_STATES.LEVEL_CLEAR) {
      event.preventDefault();
      return;
    }

    startAudioPlayback();
    handleSpace();
    event.preventDefault();
  };

  const draw = () => {
    const width = canvas.width;
    const height = canvas.height;

    const bounds = getDisplayBounds();
    screenY = bounds.top;
    screenHeight = bounds.height;

    context.clearRect(0, 0, width, height);
    context.drawImage(textures.bg || fallbackTextures.bg, 0, 0, width, height);

    targetZones.forEach((zone) => {
      if (zone.locked) {
        context.drawImage(textures.node || fallbackTextures.node, zone.x, screenY, zone.width, screenHeight);
      } else {
        context.fillStyle = 'rgba(255, 0, 0, 0.4)';
        context.fillRect(zone.x, screenY, zone.width, screenHeight);
      }
    });

    context.drawImage(
      textures.needle || fallbackTextures.needle,
      needle.x,
      screenY,
      needle.width,
      screenHeight
    );

    if (debugEnabled) {
      context.save();
      context.strokeStyle = '#00ffff';
      context.lineWidth = 2;
      context.strokeRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.height);
      context.strokeStyle = '#ff00ff';
      targetZones.forEach((zone) => {
        context.strokeRect(zone.x, bounds.top, zone.width, bounds.height);
      });
      context.restore();
    }

    if (gameState === GAME_STATES.LEVEL_CLEAR) {
      context.save();
      context.fillStyle = 'rgba(0, 0, 0, 0.72)';
      context.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.height);
      context.fillStyle = '#f8fafc';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = '700 24px Inter, system-ui, sans-serif';
      context.fillText('MESSAGE DECODED', (bounds.left + bounds.right) / 2, bounds.top + bounds.height * 0.42);
      context.fillText(
        `LEVEL ${level} CLEARED  +${levelBonus(level)}`,
        (bounds.left + bounds.right) / 2,
        bounds.top + bounds.height * 0.62
      );
      context.restore();
    }
  };

  function loop(timestamp) {
    if (
      disposed ||
      !running ||
      (gameState !== GAME_STATES.PLAYING && gameState !== GAME_STATES.LEVEL_CLEAR)
    ) {
      return;
    }

    const deltaTime = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
    lastTimestamp = timestamp;

    if (gameState === GAME_STATES.LEVEL_CLEAR) {
      levelClearElapsedMs += deltaTime * 1000;
      if (
        ghostMessageEnded ||
        levelClearElapsedMs >= LEVEL_CLEAR_MAX_MS ||
        (levelClearAudioFailed && levelClearElapsedMs >= LEVEL_CLEAR_MIN_MS)
      ) {
        finishLevelClear();
      } else {
        draw();
      }
      animationFrameId = window.requestAnimationFrame(loop);
      return;
    }

    const interference = Math.sin(timestamp / 180) * 120;
    needle.velocity = (220 + interference) * speedMultiplier(level);
    const bounds = getDisplayBounds();
    let needleCentre = needle.x + needle.width / 2;
    needleCentre += needle.direction * needle.velocity * deltaTime;

    if (needleCentre <= bounds.left) {
      needleCentre = bounds.left;
      needle.direction = 1;
      playAudio(audio.sweep);
    } else if (needleCentre >= bounds.right) {
      needleCentre = bounds.right;
      needle.direction = -1;
      playAudio(audio.sweep);
    }
    needle.x = needleCentre - needle.width / 2;

    draw();
    animationFrameId = window.requestAnimationFrame(loop);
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
      if (src === AUDIO_PATHS.ghost_message && !ghostMessageWarningLogged) {
        ghostMessageWarningLogged = true;
        console.warn('[tuner] optional ghost message audio failed:', error && error.name);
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
    const [bg, needleImage, node, whiteNoise, sweep, hitLock, missStatic, ghostMessage] = await Promise.all([
      loadImage(ASSET_PATHS.bg, trackPendingLoad),
      loadImage(ASSET_PATHS.needle, trackPendingLoad),
      loadImage(ASSET_PATHS.node, trackPendingLoad),
      loadOptionalAudio(audio.white_noise, AUDIO_PATHS.white_noise),
      loadOptionalAudio(audio.sweep, AUDIO_PATHS.sweep),
      loadOptionalAudio(audio.hit_lock, AUDIO_PATHS.hit_lock),
      loadOptionalAudio(audio.miss_static, AUDIO_PATHS.miss_static),
      loadOptionalAudio(audio.ghost_message, AUDIO_PATHS.ghost_message)
    ]);

    if (disposed) {
      return;
    }

    textures.bg = bg;
    textures.needle = needleImage;
    textures.node = node;
    audio.white_noise = whiteNoise;
    audio.sweep = sweep;
    audio.hit_lock = hitLock;
    audio.miss_static = missStatic;
    audio.ghost_message = ghostMessage;
    if (audio.white_noise) {
      audio.white_noise.loop = true;
    }
  };

  const start = async () => {
    emitStateUpdate();

    try {
      await loadAssets();
      if (disposed) {
        return;
      }

      window.addEventListener('keydown', handleKeyDown);
      keydownListenerAttached = true;
      startCanvasListener = () => {
        canvasListenerAttached = false;
        startAudioPlayback();
      };
      canvas.addEventListener('click', startCanvasListener, { once: true });
      canvasListenerAttached = true;
      gameState = GAME_STATES.PLAYING;
      emitStateUpdate();
      draw();
      startLoop();
    } catch (_error) {
      if (disposed) {
        return;
      }
      cancelPendingAssetLoads();
      console.error('Failed to load game assets');
      gameState = GAME_STATES.ERROR;
      errorMessage = 'Failed to load game assets';
      emitStateUpdate();
    }
  };

  start();

  return {
    restart() {
      if (disposed || gameState === GAME_STATES.PLAYING) {
        return;
      }
      restartRound();
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      audioGeneration += 1;
      running = false;
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = 0;
      if (keydownListenerAttached) {
        window.removeEventListener('keydown', handleKeyDown);
        keydownListenerAttached = false;
      }
      if (canvasListenerAttached && startCanvasListener) {
        canvas.removeEventListener('click', startCanvasListener);
        canvasListenerAttached = false;
      }
      removeGhostEndedListener();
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
      audio.white_noise = null;
      audio.sweep = null;
      audio.hit_lock = null;
      audio.miss_static = null;
      audio.ghost_message = null;
    }
  };
}