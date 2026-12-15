import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Leaderboard from './Leaderboard.jsx';
import '../styles/endOverlay.css';

export default function EndOverlay({
  mode,
  title,
  subtitle,
  score,
  scoreSubmit,
  gameId,
  onPrimary,
  primaryLabel,
  onBack,
  extra,
  leaderboardTitle,
  secondaryLabel,
  onSecondary
}) {
  const primaryButtonRef = useRef(null);

  useEffect(() => {
    primaryButtonRef.current?.focus();
  }, [mode]);

  const handleKeyDown = (event) => {
    event.stopPropagation();
    if (event.repeat) {
      event.preventDefault();
    }
  };

  return (
    <div
      className={`end-overlay end-overlay--${mode}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-overlay-title"
      onKeyDown={handleKeyDown}
    >
      <div className="end-overlay__panel">
        <h2 className="end-overlay__title" id="end-overlay-title">{title}</h2>
        {subtitle ? <p className="end-overlay__subtitle">{subtitle}</p> : null}
        {mode === 'menu' ? (
          <div className="end-overlay__actions">
            <button
              ref={primaryButtonRef}
              className="end-overlay__button end-overlay__button--primary"
              type="button"
              onClick={onPrimary}
            >
              {primaryLabel}
            </button>
            {secondaryLabel && onSecondary ? (
              <button
                className="end-overlay__button end-overlay__button--back"
                type="button"
                onClick={onSecondary}
              >
                {secondaryLabel}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <p className="end-overlay__final-score">
              Final score: {Number.isSafeInteger(Number(score)) && Number(score) >= 0
                ? Number(score).toLocaleString('en-US')
                : '0'}
            </p>
            <div className="end-overlay__save" aria-live="polite">
              {scoreSubmit?.status === 'login_required' ? (
                <>
                  <span>{scoreSubmit.message || 'Log in to save your score'}</span>
                  <Link className="end-overlay__link" to="/auth">Log in</Link>
                </>
              ) : (
                <>
                  <span>{scoreSubmit?.message || (
                    scoreSubmit?.status === 'saving' ? 'Saving score...' : ''
                  )}</span>
                  {scoreSubmit?.status === 'error' ? (
                    <button
                      type="button"
                      className="end-overlay__retry"
                      onClick={() => scoreSubmit.submitScore?.(score)}
                    >
                      Retry
                    </button>
                  ) : null}
                </>
              )}
            </div>
            <Leaderboard
              gameId={gameId}
              refreshKey={extra?.refreshKey ?? 0}
              title={leaderboardTitle}
            />
            <div className="end-overlay__actions">
              <button
                ref={primaryButtonRef}
                className="end-overlay__button end-overlay__button--primary"
                type="button"
                onClick={onPrimary}
              >
                {primaryLabel}
              </button>
              <button
                className="end-overlay__button end-overlay__button--back"
                type="button"
                onClick={onBack}
              >
                Back to lobby
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
