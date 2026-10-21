import { useEffect, useRef, useState } from 'react';
import Navbar from '../components/Navbar';
import GameCard from '../components/GameCard';
import { games } from '../data/games';

export default function Lobby() {
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const audioRef = useRef(null);
  const userChoseOff = useRef(false);
  const removeInteractionListeners = useRef(() => {});

  useEffect(() => {
    const audio = new Audio('/assets/lobby/audio/lobby_bgm.wav');
    audio.loop = true;
    audioRef.current = audio;
    let active = true;

    const clearInteractionListeners = () => {
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      removeInteractionListeners.current = () => {};
    };

    const handlePause = () => {
      if (active && audioRef.current === audio) {
        setIsMusicPlaying(false);
      }
    };
    audio.addEventListener('pause', handlePause);

    const playAudio = (fromAutoplay = false) => {
      try {
        Promise.resolve(audio.play())
          .then(() => {
            if (active && audioRef.current === audio && !audio.paused) {
              setIsMusicPlaying(true);
            } else {
              audio.pause();
              audio.currentTime = 0;
            }
          })
          .catch(() => {
            if (active && audioRef.current === audio) {
              setIsMusicPlaying(false);
              if (fromAutoplay) {
                window.addEventListener('pointerdown', handleInteraction);
                window.addEventListener('keydown', handleInteraction);
                removeInteractionListeners.current = clearInteractionListeners;
              }
            }
          });
      } catch {
        setIsMusicPlaying(false);
        if (fromAutoplay && active && audioRef.current === audio) {
          window.addEventListener('pointerdown', handleInteraction);
          window.addEventListener('keydown', handleInteraction);
          removeInteractionListeners.current = clearInteractionListeners;
        }
      }
    };

    function handleInteraction(event) {
      if (event.target?.closest?.('.lobby-music-toggle')) {
        return;
      }
      clearInteractionListeners();
      if (!userChoseOff.current) {
        playAudio();
      }
    }

    playAudio(true);

    return () => {
      active = false;
      clearInteractionListeners();
      removeInteractionListeners.current();
      audio.removeEventListener('pause', handlePause);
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

    removeInteractionListeners.current();
    if (!audio.paused) {
      userChoseOff.current = true;
      audio.pause();
      setIsMusicPlaying(false);
      return;
    }

    userChoseOff.current = false;
    try {
      Promise.resolve(audio.play())
        .then(() => {
          if (audioRef.current === audio && !audio.paused) {
            setIsMusicPlaying(true);
          } else {
            audio.pause();
            audio.currentTime = 0;
          }
        })
        .catch(() => {
          if (audioRef.current === audio) {
            setIsMusicPlaying(false);
          }
        });
    } catch {
      if (audioRef.current === audio) {
        setIsMusicPlaying(false);
      }
    }
  };

  return (
    <main className="lobby-page-shell">
      <button
        type="button"
        className="lobby-music-toggle"
        onClick={handleMusicToggle}
        aria-pressed={isMusicPlaying}
        aria-label={isMusicPlaying ? 'Turn lobby music off' : 'Turn lobby music on'}
      >
        {isMusicPlaying ? '🎵 Music: ON' : '🔇 Music: OFF'}
      </button>

      <Navbar />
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