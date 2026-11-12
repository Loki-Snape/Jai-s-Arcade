import { findGame } from '../../data/games';
import { playManagedAudio, registerManagedAudio, stopAllManagedAudio } from '../../utils/audioManager.js';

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
  WIN: 'WIN',
  GAME_OVER: 'GAME_OVER',
  ERROR: 'ERROR'
};

function generateTargets(canvas) {
  return Array.from({ length: 3 }, () => ({
    x: 50 + Math.random() * Math.max(0, canvas.width - 100 - 50),
    width: 30 + Math.random() * 30,
    locked: false
  }));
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
      lives: 3,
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

  let targetZones = generateTargets(canvas);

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

  let screenY = canvas.height * 0.35;
  let screenHeight = canvas.height * 0.3;

  let lives = 3;
  let score = 0;
  let gameState = GAME_STATES.PLAYING;
  let running = false;
  let animationFrameId = 0;
  let lastTimestamp = 0;
  let needle = { x: 50, width: 40, velocity: 220, direction: 1 };
  let bgmStarted = false;
  let startCanvasListener = null;
  let canvasListenerAttached = false;
  let keydownListenerAttached = false;
  let audioLoadWarningLogged = false;
  let audioGeneration = 0;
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
          if (disposed || generation !== audioGeneration || (sound === audio.white_noise && !running)) {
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
    onStateUpdate({
      score,
      lives,
      gameState
    });
  };

  const resetGame = () => {
    lives = 3;
    score = 0;
    gameState = GAME_STATES.PLAYING;
    needle = { x: 50, width: 40, velocity: 220, direction: 1 };
    targetZones = generateTargets(canvas);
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

    resetGame();
    startLoop();
  };

  const allZonesLocked = () => targetZones.every((zone) => zone.locked);

  const endGame = (nextState) => {
    if (disposed || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    gameState = nextState;
    audio.white_noise?.pause();
    stopLoop();
    draw();
    emitStateUpdate();
    if (nextState === GAME_STATES.WIN) {
      playAudio(audio.ghost_message, { volume: 1.0 });
    }
    onGameOver(score);
  };

  const handleSpace = () => {
    if (disposed || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    let hitAnyZone = false;

    for (const zone of targetZones) {
      if (needle.x > zone.x && needle.x < zone.x + zone.width) {
        hitAnyZone = true;

        if (!zone.locked) {
          zone.locked = true;
          playAudio(audio.hit_lock);
          score += 100;
          emitStateUpdate();
        }

        break;
      }
    }

    if (!hitAnyZone) {
      lives -= 1;
      playAudio(audio.miss_static);
      emitStateUpdate();

      if (lives === 0) {
        endGame(GAME_STATES.GAME_OVER);
        return;
      }
    }

    if (allZonesLocked()) {
      endGame(GAME_STATES.WIN);
    }
  };

  const startAudioPlayback = () => {
    if (disposed || bgmStarted) {
      return;
    }

    bgmStarted = true;
    playAudio(audio.white_noise, { loop: true });
    playAudio(audio.sweep);
  };

  const handleKeyDown = (event) => {
    if (disposed) {
      return;
    }
    if (gameState === GAME_STATES.GAME_OVER || gameState === GAME_STATES.WIN) {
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

    startAudioPlayback();
    handleSpace();
    event.preventDefault();
  };

  const draw = () => {
    const width = canvas.width;
    const height = canvas.height;

    screenY = canvas.height * 0.35;
    screenHeight = canvas.height * 0.3;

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

    context.drawImage(textures.needle || fallbackTextures.needle, needle.x, screenY, needle.width, screenHeight);
  };

  function loop(timestamp) {
    if (disposed || !running || gameState !== GAME_STATES.PLAYING) {
      return;
    }

    const deltaTime = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
    lastTimestamp = timestamp;

    const interference = Math.sin(timestamp / 180) * 120;
    needle.velocity = 220 + interference;
    needle.x += needle.direction * needle.velocity * deltaTime;

    if (needle.x <= 0) {
      needle.x = 0;
      needle.direction = 1;
      playAudio(audio.sweep);
    } else if (needle.x >= canvas.width - needle.width) {
      needle.x = canvas.width - needle.width;
      needle.direction = -1;
      playAudio(audio.sweep);
    }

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
    onStateUpdate({ score: 0, lives: 3, gameState: GAME_STATES.LOADING });

    try {
      await loadAssets();
      if (disposed) {
        return;
      }

      window.addEventListener('keydown', handleKeyDown, true);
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
      onStateUpdate({
        score: 0,
        lives: 3,
        gameState: GAME_STATES.ERROR,
        error: 'Failed to load game assets'
      });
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
        window.removeEventListener('keydown', handleKeyDown, true);
        keydownListenerAttached = false;
      }
      if (canvasListenerAttached && startCanvasListener) {
        canvas.removeEventListener('click', startCanvasListener);
        canvasListenerAttached = false;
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
      audio.white_noise = null;
      audio.sweep = null;
      audio.hit_lock = null;
      audio.miss_static = null;
      audio.ghost_message = null;
    }
  };
}