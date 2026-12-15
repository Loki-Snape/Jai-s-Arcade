import { useEffect, useRef, useState } from 'react';
import Navbar from '../components/Navbar';
import GameCard from '../components/GameCard';
import { games } from '../data/games';

const PREF_KEY = 'arcade_lobby_music';

export default function Lobby() {
  const [musicState, setMusicState] = useState('waiting');
  const audioRef = useRef(null);
  const gestureListenersRef = useRef({ add: () => {}, remove: () => {} });
  const playMusicRef = useRef(() => {});

  useEffect(() => {
    const audio = new Audio('/assets/lobby/audio/lobby_bgm.wav');
    audio.loop = true;
    audioRef.current = audio;
    let cancelled = false;
    let listenersAttached = false;
    let playAttempt = 0;

    const removeGestureListeners = () => {
      if (!listenersAttached) {
        return;
      }
      for (const eventName of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) {
        window.removeEventListener(eventName, handleGesture, true);
      }
      listenersAttached = false;
    };

    const addGestureListeners = () => {
      if (cancelled || listenersAttached) {
        return;
      }
      for (const eventName of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) {
        window.addEventListener(eventName, handleGesture, true);
      }
      listenersAttached = true;
    };

    const startPlayback = (savePreference = false) => {
      const attempt = ++playAttempt;
      try {
        Promise.resolve(audio.play())
          .then(() => {
            if (cancelled) {
              audio.pause();
              audio.currentTime = 0;
              return;
            }
            if (attempt !== playAttempt) {
              return;
            }
            if (audio.paused) {
              setMusicState('waiting');
              return;
            }
            setMusicState('on');
            if (savePreference) {
              try {
                window.localStorage.setItem(PREF_KEY, 'on');
              } catch {}
            }
            removeGestureListeners();
          })
          .catch(() => {
            if (!cancelled && attempt === playAttempt) {
              setMusicState('waiting');
              addGestureListeners();
            }
          });
      } catch {
        if (!cancelled && attempt === playAttempt) {
          setMusicState('waiting');
          addGestureListeners();
        }
      }
    };

    function handleGesture(event) {
      if (event.target?.closest?.('.lobby-music-toggle')) {
        return;
      }
      if (
        event.type === 'keydown' &&
        ['Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)
      ) {
        return;
      }
      startPlayback();
    }

    gestureListenersRef.current = {
      add: addGestureListeners,
      remove: removeGestureListeners,
    };
    playMusicRef.current = (savePreference) => startPlayback(savePreference);

    let savedPreference;
    try {
      savedPreference = window.localStorage.getItem(PREF_KEY);
    } catch {}

    if (savedPreference === 'off') {
      setMusicState('off');
    } else {
      startPlayback();
    }

    return () => {
      cancelled = true;
      playAttempt += 1;
      removeGestureListeners();
      gestureListenersRef.current = { add: () => {}, remove: () => {} };
      playMusicRef.current = () => {};
      audio.pause();
      audio.currentTime = 0;
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
    };
  }, []);

  const handleMusicToggle = () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (musicState === 'on') {
      audio.pause();
      gestureListenersRef.current.remove();
      setMusicState('off');
      try {
        window.localStorage.setItem(PREF_KEY, 'off');
      } catch {}
      return;
    }

    try {
      window.localStorage.setItem(PREF_KEY, 'on');
    } catch {}
    setMusicState('waiting');
    playMusicRef.current(true);
    gestureListenersRef.current.add();
  };

  const musicLabel = {
    on: '🎵 Music: ON',
    off: '🔇 Music: OFF',
    waiting: '🔇 Music: click anywhere to start',
  }[musicState];
  const compactMusicLabel = {
    on: '🎵 ON',
    off: '🔇 OFF',
    waiting: '🔊'
  }[musicState];
  const musicAriaLabel = musicState === 'on'
    ? 'Turn lobby music off'
    : musicState === 'off'
      ? 'Turn lobby music on'
      : 'Click anywhere to start lobby music';
  const musicToggle = (
    <button
      type="button"
      className="lobby-music-toggle"
      onClick={handleMusicToggle}
      aria-pressed={musicState === 'on'}
      aria-label={musicAriaLabel}
    >
      <span className="lobby-music-toggle__wide">{musicLabel}</span>
      <span className="lobby-music-toggle__compact" aria-hidden="true">{compactMusicLabel}</span>
    </button>
  );

  return (
    <main className="lobby-page-shell">
      <Navbar musicToggle={musicToggle} />
      <header className="lobby-masthead">
        <p className="lobby-kicker">Press start</p>
        <h1 className="lobby-title">JAI&apos;S ARCADE</h1>
        <p className="lobby-subtitle">Twenty games. One neon cabinet wall.</p>
      </header>
      <section className="game-grid">
        {games.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </section>
    </main>
  );
}