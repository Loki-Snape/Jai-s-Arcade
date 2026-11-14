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

  return (
    <main className="ac-page" data-theme={theme}>
      <button
        type="button"
        className="return-arcade-button"
        onClick={onBack || (() => navigate('/'))}
        aria-label="Return to Arcade"
      >
        Return to Arcade
      </button>
      <section className="ac-shell" aria-label={title}>
        <div className="ac-scoreboard" aria-live="polite">{scoreboard}</div>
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
    </main>
  );
}
