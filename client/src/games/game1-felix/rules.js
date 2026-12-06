export const START_TIME_MS = 120000;
export const LEVEL_BONUS_MS = 30000;
export const BREAK_PENALTY = 150;
export const SPEEDUP_FACTOR = 0.85;
export const MIN_OPPONENT_INTERVAL_MS = 1200;
export const BASE_OPPONENT_INTERVAL_MS = 5000;

export function getOpponentIntervalMs(level) {
  return Math.max(
    MIN_OPPONENT_INTERVAL_MS,
    Math.round(BASE_OPPONENT_INTERVAL_MS * SPEEDUP_FACTOR ** (level - 1))
  );
}

export function opponentStep(windows, goalState, openState, rng = Math.random) {
  const targets = [];
  windows.forEach((row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      if (cell.state === goalState) {
        targets.push({ cell, row: rowIndex, col: colIndex });
      }
    });
  });

  if (targets.length === 0) {
    return { changed: false, row: null, col: null };
  }

  const index = Math.max(0, Math.min(Math.floor(rng() * targets.length), targets.length - 1));
  const target = targets[index];
  target.cell.state = openState;
  return { changed: true, row: target.row, col: target.col };
}

export function isLevelComplete(windows, goalState) {
  return windows.every((row) => row.every((cell) => cell.state === goalState));
}

export function applyPenalty(score) {
  return Math.max(0, score - BREAK_PENALTY);
}

export function nextLevelTimeMs(timeLeftMs) {
  return timeLeftMs + LEVEL_BONUS_MS;
}
