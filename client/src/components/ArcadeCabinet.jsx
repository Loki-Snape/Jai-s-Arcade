import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/arcadeCabinet.css';

export default function ArcadeCabinet({
  theme = 'cyan',
  title,
  scoreboard,
  canvasRef,
  canvasProps = {},
  overlay = null,
  onBack,
  children
}) {
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.add('ac-lock');
    document.body.classList.add('ac-lock');

    return () => {
      document.documentElement.classList.remove('ac-lock');
      document.body.classList.remove('ac-lock');
    };
  }, []);

  return (
    <main className="ac-page" data-theme={theme}>
      <header className="ac-topbar">
        <button
          type="button"
          className="ac-back"
          onClick={onBack || (() => navigate('/'))}
          aria-label="Return to Arcade"
        >
          Return to Arcade
        </button>
        <div className="ac-scoreboard" aria-live="polite">
          <span className="ac-scoreboard-text">{scoreboard}</span>
        </div>
        <span className="ac-back ac-back--ghost" aria-hidden="true">
          Return to Arcade
        </span>
      </header>
      <div className="ac-viewport">
        <section className="ac-shell" aria-label={title}>
          <div className="ac-bezel">
            <div className="ac-stage">
              <canvas
                ref={canvasRef}
                className="ac-canvas"
                width={800}
                height={600}
                tabIndex={0}
                aria-label={title}
                {...canvasProps}
              />
              {overlay ? <div className="ac-overlay">{overlay}</div> : null}
              {children}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
