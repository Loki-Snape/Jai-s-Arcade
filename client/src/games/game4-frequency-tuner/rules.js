export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const HITS_PER_LIFE = 5;
export const LEVEL_BONUS_BASE = 250;
export const MAX_ZONES = 8;
export const MIN_GAP = 8;
export const LEVEL_CLEAR_MIN_MS = 1500;
export const LEVEL_CLEAR_MAX_MS = 8000;
export const DISPLAY_RECT = { x: 0.285, y: 0.35, w: 0.44, h: 0.30 };

export function zonesForLevel(level) {
  return Math.min(3 + (level - 1), MAX_ZONES);
}

export function speedMultiplier(level) {
  return Math.min(2, 1.06 ** (level - 1));
}

export function zoneWidthRange(level) {
  const min = Math.max(22, Math.round(30 * 0.97 ** (level - 1)));
  const max = Math.max(min + 4, Math.round(60 * 0.97 ** (level - 1)));
  return { min, max };
}

export function levelBonus(level) {
  return LEVEL_BONUS_BASE * level;
}

export function livesAfterHit(totalHits, lives) {
  return totalHits % HITS_PER_LIFE === 0 && lives < MAX_LIVES
    ? lives + 1
    : lives;
}

export function hitIndex(centreX, zones) {
  return zones.findIndex((zone) => centreX >= zone.x && centreX <= zone.x + zone.width);
}

function randomBetween(min, max, rng) {
  return min + Math.max(0, Math.min(rng(), 1)) * (max - min);
}

export function generateZones(
  count,
  { left, right, minWidth, maxWidth, minGap = MIN_GAP, rng = Math.random }
) {
  const availableWidth = Math.max(0, right - left);
  const requestedCount = Math.max(0, Math.floor(count));
  if (requestedCount === 0 || availableWidth < 12) {
    return [];
  }

  const gap = minGap + 1e-9;
  const maxFit = Math.floor((availableWidth + gap) / (12 + gap));
  const zoneCount = Math.min(requestedCount, maxFit);
  if (zoneCount === 0) {
    return [];
  }

  const widths = Array.from({ length: zoneCount }, () => (
    randomBetween(minWidth, maxWidth, rng)
  ));
  const widthBudget = availableWidth - gap * (zoneCount - 1);
  const minWidthsTotal = 12 * zoneCount;

  let adjustedWidths = widths;
  const requestedTotal = widths.reduce((sum, width) => sum + width, 0);
  if (requestedTotal > widthBudget) {
    const scalableTotal = widths.reduce((sum, width) => sum + Math.max(0, width - 12), 0);
    const scale = scalableTotal > 0
      ? Math.max(0, (widthBudget - minWidthsTotal) / scalableTotal)
      : 0;
    adjustedWidths = widths.map((width) => 12 + Math.max(0, width - 12) * scale);
  }

  const slack = Math.max(
    0,
    availableWidth - adjustedWidths.reduce((sum, width) => sum + width, 0) - gap * (zoneCount - 1)
  );
  const slots = Array.from({ length: zoneCount + 1 }, () => Math.max(0, rng()));
  const slotTotal = slots.reduce((sum, value) => sum + value, 0);
  const slackBySlot = slotTotal > 0
    ? slots.map((value) => slack * value / slotTotal)
    : slots.map(() => slack / slots.length);

  let x = left + slackBySlot[0];
  return adjustedWidths.map((width, index) => {
    const zone = { x, width, locked: false };
    x += width + gap + slackBySlot[index + 1];
    return zone;
  });
}

export function displayBounds(canvasWidth, canvasHeight) {
  return {
    left: Math.round(DISPLAY_RECT.x * canvasWidth),
    right: Math.round((DISPLAY_RECT.x + DISPLAY_RECT.w) * canvasWidth),
    top: Math.round(DISPLAY_RECT.y * canvasHeight),
    height: Math.round(DISPLAY_RECT.h * canvasHeight)
  };
}
