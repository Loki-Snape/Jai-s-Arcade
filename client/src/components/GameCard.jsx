import { Link } from 'react-router-dom';

export default function GameCard({ game }) {
  const destination = `/games/${game.slug}`;
  const isReady = game.status === 'ready';

  const card = (
    <article className="game-card">
      <div className="game-card__screen">
        <img className="game-card__thumbnail" src={game.thumbnail_url} alt={game.title} loading="lazy" />
        {!isReady ? <span className="game-card__badge">Coming soon</span> : null}
      </div>
      <h3 className="game-card__title">{game.title}</h3>
      <p className="game-card__description">{game.description}</p>
    </article>
  );

  return isReady ? (
    <Link to={destination} className="game-card-link" aria-label={`Play ${game.title}`}>
      {card}
    </Link>
  ) : (
    <div className="game-card-link game-card-link--disabled" aria-disabled="true">
      {card}
    </div>
  );
}
