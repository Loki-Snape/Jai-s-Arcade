import axiosClient from './axiosClient.js';

export async function getLeaderboard(gameId, { signal } = {}) {
  const { data } = await axiosClient.get(`/api/scores/${encodeURIComponent(gameId)}`, { signal });
  return data;
}

export async function getMyScores({ signal } = {}) {
  const { data } = await axiosClient.get('/api/scores/me', { signal });
  return data;
}
