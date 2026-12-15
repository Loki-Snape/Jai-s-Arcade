export const GRID_COLS = 20;
export const GRID_ROWS = 15;
export const TILE_VALUES = {
  floor: 0,
  wall: 1
};
export const SCORE_PER_ARTIFACT = 10;
export const WIN_MARGIN = 4;
export const LEVEL_COUNT = 10;
export const START_TARGET = 8;
export const LEVEL_POINTS = [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];
export const FINAL_BONUS = 100000;
export const BANNER_MS = 2000;

function makeGrid(rows, cols, fillValue) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fillValue));
}

export function createLevelMatrix() {
  const levelMatrix = makeGrid(GRID_ROWS, GRID_COLS, TILE_VALUES.floor);

  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let column = 0; column < GRID_COLS; column += 1) {
      if (row === 0 || column === 0 || row === GRID_ROWS - 1 || column === GRID_COLS - 1) {
        levelMatrix[row][column] = TILE_VALUES.wall;
      }
    }
  }

  [
    [3, 3], [3, 4], [3, 5], [3, 6],
    [5, 10], [6, 10], [7, 10],
    [8, 3], [8, 4], [8, 5], [8, 6], [8, 7],
    [10, 13], [11, 13], [12, 13],
    [4, 15], [5, 15], [6, 15]
  ].forEach(([row, column]) => {
    if (row > 0 && row < GRID_ROWS - 1 && column > 0 && column < GRID_COLS - 1) {
      levelMatrix[row][column] = TILE_VALUES.wall;
    }
  });

  return levelMatrix;
}

export function countMovableTiles(matrix, floorValue) {
  return matrix.reduce(
    (total, row) => total + row.filter((tile) => tile === floorValue).length,
    0
  );
}

export function getWinLength(movableTiles) {
  return Math.max(2, movableTiles - WIN_MARGIN);
}

export function scoreForArtifacts(artifactCount) {
  return artifactCount * SCORE_PER_ARTIFACT;
}

export function getLevelTargets(winLength, levelCount = LEVEL_COUNT, start = START_TARGET) {
  const maxLevels = Math.max(1, Math.floor(levelCount));
  const firstTarget = Math.min(start, winLength);
  const targetCount = winLength >= start
    ? Math.min(maxLevels, winLength - start + 1)
    : 1;

  if (targetCount === 1) {
    return [winLength];
  }

  const interval = (winLength - firstTarget) / (targetCount - 1);
  return Array.from({ length: targetCount }, (_, index) => (
    index === targetCount - 1
      ? winLength
      : Math.round(firstTarget + interval * index)
  ));
}

export function pointsForLevel(levelIndex) {
  return LEVEL_POINTS[Math.min(levelIndex, LEVEL_POINTS.length - 1)];
}

export function evaluateProgress(length, targets, levelIndex) {
  const cleared = length >= targets[levelIndex];
  return {
    cleared,
    final: cleared && levelIndex === targets.length - 1
  };
}

export function parseTargetsParam(search, winLength) {
  const value = new URLSearchParams(search).get('targets');
  if (value === null || value.length === 0) {
    return null;
  }

  const parts = value.split(',');
  const targets = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!/^\d+$/.test(trimmed)) {
      return null;
    }
    const target = Number(trimmed);
    if (
      target < 2 ||
      target > winLength ||
      (targets.length > 0 && target <= targets[targets.length - 1])
    ) {
      return null;
    }
    targets.push(target);
  }
  return targets.length > 0 ? targets : null;
}

export function isOpposite(a, b) {
  return (
    (a.dx !== 0 || a.dy !== 0) &&
    a.dx === -b.dx &&
    a.dy === -b.dy
  );
}

export function enqueueDirection(queue, current, next, maxQueue = 2, length = 1) {
  const nextQueue = [...queue];
  if (nextQueue.length >= maxQueue) {
    return nextQueue;
  }

  const reference = nextQueue.length > 0 ? nextQueue[nextQueue.length - 1] : current;
  const sameDirection = next.dx === reference.dx && next.dy === reference.dy;
  if (sameDirection || (length > 1 && isOpposite(next, reference))) {
    return nextQueue;
  }

  nextQueue.push({ dx: next.dx, dy: next.dy });
  return nextQueue;
}

export function stepSnake(thread, dir, { matrix, wallValue, cols, rows, artifact }) {
  const unchangedThread = thread.map((segment) => ({ ...segment }));
  const newHead = {
    x: thread[0].x + dir.dx,
    y: thread[0].y + dir.dy
  };

  if (
    newHead.x < 0 ||
    newHead.x >= cols ||
    newHead.y < 0 ||
    newHead.y >= rows ||
    matrix[newHead.y][newHead.x] === wallValue
  ) {
    return { status: 'wall', thread: unchangedThread };
  }

  const collected = Boolean(artifact && newHead.x === artifact.x && newHead.y === artifact.y);
  const tail = thread[thread.length - 1];
  const hitsTail = newHead.x === tail.x && newHead.y === tail.y;
  const hitsBody = thread.some((segment) => segment.x === newHead.x && segment.y === newHead.y);

  if (hitsBody && !(hitsTail && !collected)) {
    return { status: 'self', thread: unchangedThread };
  }

  const nextThread = [{ x: newHead.x, y: newHead.y }, ...thread.slice(0, collected ? undefined : -1)];
  return {
    status: collected ? 'collected' : 'moved',
    thread: nextThread
  };
}
