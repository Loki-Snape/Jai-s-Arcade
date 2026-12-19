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
