export function normalizeRows(apiResponse) {
  const rows = Array.isArray(apiResponse)
    ? apiResponse
    : Array.isArray(apiResponse?.leaderboard)
      ? apiResponse.leaderboard
      : [];

  return rows.slice(0, 10).map((row, index) => {
    const rawRank = Number(row?.rank);
    const rawScore = Number(row?.score);
    return {
      rank: Number.isSafeInteger(rawRank) && rawRank > 0 ? rawRank : index + 1,
      username: typeof row?.username === 'string' && row.username.trim()
        ? row.username.trim()
        : 'Player',
      score: Number.isSafeInteger(rawScore) && rawScore >= 0 ? rawScore : 0
    };
  });
}

export function normalizeMyScores(apiResponse) {
  const rows = Array.isArray(apiResponse?.games) ? apiResponse.games : [];

  return rows.flatMap((row) => {
    if (typeof row?.game_id !== 'string' || row.game_id.trim() === '') {
      return [];
    }

    const bestScore = Number(row.best_score);
    const bestRank = Number(row.best_rank);
    const plays = Number(row.plays);

    return [{
      gameId: row.game_id,
      bestScore: Number.isSafeInteger(bestScore) && bestScore >= 0 ? bestScore : 0,
      bestRank: Number.isSafeInteger(bestRank) && bestRank > 0 ? bestRank : 0,
      plays: Number.isSafeInteger(plays) && plays >= 0 ? plays : 0
    }];
  });
}
