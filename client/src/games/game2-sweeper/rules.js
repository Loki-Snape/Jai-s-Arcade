export const BASE_GHOST_INTERVAL_MS = 600;
export const GHOST_SPEEDUP = 0.92;
export const MIN_GHOST_INTERVAL_MS = 180;
export const ORBS_PER_LEVEL = 15;
export const LEVEL_BONUS_BASE = 250;
export const LEVEL_BANNER_MS = 1200;

export function getGhostIntervalMs(level) {
  return Math.max(
    MIN_GHOST_INTERVAL_MS,
    Math.round(BASE_GHOST_INTERVAL_MS * GHOST_SPEEDUP ** (level - 1))
  );
}

export function levelBonus(level) {
  return LEVEL_BONUS_BASE * level;
}

function hasTile(collection, key) {
  return collection instanceof Set ? collection.has(key) : collection.includes(key);
}

function randomIndex(length, rng) {
  return Math.max(0, Math.min(Math.floor(rng() * length), length - 1));
}

export function reachableTiles(matrix, wallValue, startX, startY) {
  const keys = new Set();
  if (!matrix[startY] || matrix[startY][startX] === undefined || matrix[startY][startX] === wallValue) {
    return keys;
  }

  const queue = [{ x: startX, y: startY }];
  keys.add(`${startX},${startY}`);
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  for (let index = 0; index < queue.length; index += 1) {
    const { x, y } = queue[index];
    for (const [dx, dy] of directions) {
      const nextX = x + dx;
      const nextY = y + dy;
      const key = `${nextX},${nextY}`;
      if (
        !matrix[nextY] ||
        matrix[nextY][nextX] === undefined ||
        matrix[nextY][nextX] === wallValue ||
        keys.has(key)
      ) {
        continue;
      }
      keys.add(key);
      queue.push({ x: nextX, y: nextY });
    }
  }

  return keys;
}

export function pickOrbTiles(matrix, { floorValue, reachable, forbidden, count, rng = Math.random }) {
  const available = [];
  matrix.forEach((row, y) => {
    row.forEach((tile, x) => {
      const key = `${x},${y}`;
      if (
        tile === floorValue &&
        hasTile(reachable, key) &&
        !hasTile(forbidden, key)
      ) {
        available.push({ x, y });
      }
    });
  });

  const selected = [];
  while (available.length > 0 && selected.length < count) {
    selected.push(available.splice(randomIndex(available.length, rng), 1)[0]);
  }
  return selected;
}

export function pickGhostSpawn(matrix, { wallValue, reachable, player, rng = Math.random }) {
  let candidates = [];
  let maxDistance = -1;

  for (const key of reachable) {
    const [x, y] = key.split(',').map(Number);
    if (matrix[y]?.[x] === undefined || matrix[y][x] === wallValue || (x === player.x && y === player.y)) {
      continue;
    }

    const distance = Math.abs(x - player.x) + Math.abs(y - player.y);
    if (distance > maxDistance) {
      candidates = [{ x, y }];
      maxDistance = distance;
    } else if (distance === maxDistance) {
      candidates.push({ x, y });
    }
  }

  if (candidates.length === 0) {
    return { x: player.x, y: player.y };
  }
  return candidates[randomIndex(candidates.length, rng)];
}
