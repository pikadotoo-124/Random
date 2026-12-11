/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PlayerScreenAnchor {
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
}

export interface ContextualPromptLayout {
  left: number;
  top: number;
  placement: 'right' | 'left';
  maxWidth: number;
}

/**
 * Computes a compact screen-space coordinate right beside the player character
 * so contextual RPG prompts never cover the character sprite, crops, or farm plots,
 * while clamping cleanly inside Desktop & Mobile safe viewport margins.
 */
export function computeContextualWaterPromptAnchor(
  anchor: PlayerScreenAnchor | null | undefined,
  options?: { isMobile?: boolean; cardWidth?: number; cardHeight?: number }
): ContextualPromptLayout {
  const vw = Math.max(320, anchor?.viewportWidth ?? 1280);
  const vh = Math.max(420, anchor?.viewportHeight ?? 720);
  const isMobile = options?.isMobile ?? vw < 640;
  const maxWidth = isMobile ? Math.min(188, vw - 24) : 206;
  const cardW = options?.cardWidth ?? maxWidth;
  const cardH = options?.cardHeight ?? (isMobile ? 76 : 74);

  // Fallback safe corner-side position before scene camera emits first projection
  const rawX = anchor && Number.isFinite(anchor.x) ? anchor.x : vw * 0.5;
  const rawY = anchor && Number.isFinite(anchor.y) ? anchor.y : vh * 0.5;

  const sideOffsetX = isMobile ? 40 : 54;
  const verticalOffsetY = isMobile ? -44 : -46;

  const marginLeft = isMobile ? 12 : 16;
  const marginRight = isMobile ? 12 : 16;
  const minTop = isMobile ? 112 : 82;
  const maxBottomReserve = isMobile ? 172 : 86;

  const rightCandidate = rawX + sideOffsetX;
  const leftCandidate = rawX - sideOffsetX - cardW;

  let placement: 'right' | 'left' = 'right';
  let left = rightCandidate;

  // Flip to left side of player if placing on right would crowd right HUD / viewport edge
  if (rightCandidate + cardW > vw - marginRight && leftCandidate >= marginLeft) {
    placement = 'left';
    left = leftCandidate;
  }

  left = Math.max(marginLeft, Math.min(vw - marginRight - cardW, Math.round(left)));
  const maxTop = Math.max(minTop, vh - maxBottomReserve - cardH);
  const top = Math.max(minTop, Math.min(maxTop, Math.round(rawY + verticalOffsetY)));

  return {
    left,
    top,
    placement,
    maxWidth,
  };
}

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function rectsOverlap(a: ScreenRect, b: ScreenRect): boolean {
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

function overlapArea(a: ScreenRect, b: ScreenRect): number {
  const ox = Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left));
  const oy = Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));
  return ox * oy;
}

/**
 * Computes a compact, non-blocking screen position beside the player for unified action prompts.
 * Never obscures the character sprite, avoids top HUD & mobile controls, and clamps cleanly inside Desktop & Mobile viewports.
 */
export function computeContextualActionPromptLayout(
  anchor: PlayerScreenAnchor | null | undefined,
  options?: { isMobile?: boolean; cardWidth?: number; cardHeight?: number }
): ContextualPromptLayout {
  const vw = Math.max(320, anchor?.viewportWidth ?? 1280);
  const vh = Math.max(420, anchor?.viewportHeight ?? 720);
  const isMobile = options?.isMobile ?? vw < 640;
  const maxWidth = isMobile ? Math.min(204, vw - 24) : 224;
  const cardW = options?.cardWidth ?? maxWidth;
  const cardH = options?.cardHeight ?? (isMobile ? 52 : 56);

  const rawX = anchor && Number.isFinite(anchor.x) ? anchor.x : vw * 0.5;
  const rawY = anchor && Number.isFinite(anchor.y) ? anchor.y : vh * 0.5;

  const sideOffsetX = isMobile ? 40 : 54;
  const verticalOffsetY = isMobile ? -40 : -44;
  const marginLeft = isMobile ? 12 : 16;
  const marginRight = isMobile ? 12 : 16;
  const minTop = isMobile ? 108 : 78;
  const maxBottomReserve = isMobile ? 182 : 74;
  const maxTop = Math.max(minTop, vh - maxBottomReserve - cardH);

  const playerBox: ScreenRect = {
    left: rawX - 24,
    top: rawY - 38,
    width: 48,
    height: 58,
  };

  const candidates: Array<{ left: number; top: number; placement: 'right' | 'left' }> = [
    {
      left: Math.max(marginLeft, Math.min(vw - marginRight - cardW, Math.round(rawX + sideOffsetX))),
      top: Math.max(minTop, Math.min(maxTop, Math.round(rawY + verticalOffsetY))),
      placement: 'right',
    },
    {
      left: Math.max(marginLeft, Math.min(vw - marginRight - cardW, Math.round(rawX - sideOffsetX - cardW))),
      top: Math.max(minTop, Math.min(maxTop, Math.round(rawY + verticalOffsetY))),
      placement: 'left',
    },
    {
      left: Math.max(marginLeft, Math.min(vw - marginRight - cardW, Math.round(rawX - cardW * 0.5))),
      top: Math.max(minTop, Math.min(maxTop, Math.round(rawY - 52 - cardH))),
      placement: 'right',
    },
    {
      left: Math.max(marginLeft, Math.min(vw - marginRight - cardW, Math.round(rawX - cardW * 0.5))),
      top: Math.max(minTop, Math.min(maxTop, Math.round(rawY + 30))),
      placement: 'right',
    },
  ];

  for (const c of candidates) {
    const rect: ScreenRect = { left: c.left, top: c.top, width: cardW, height: cardH };
    if (!rectsOverlap(rect, playerBox)) {
      return { left: c.left, top: c.top, placement: c.placement, maxWidth };
    }
  }

  return {
    left: candidates[0].left,
    top: candidates[0].top,
    placement: candidates[0].placement,
    maxWidth,
  };
}

export interface BuildHudLayout {
  left: number;
  top: number;
  width: number;
  placement: 'bottom_right' | 'top_right' | 'top_left' | 'bottom_left';
}

/**
 * Positions the compact Build Mode HUD away from the player character, target placement tile,
 * TopNavHUD, and Mobile Virtual Joystick across Desktop & Mobile viewports.
 */
export function computeNonBlockingBuildHudLayout(
  playerAnchor: PlayerScreenAnchor | null | undefined,
  targetAnchor: PlayerScreenAnchor | null | undefined,
  options?: { isMobile?: boolean; cardWidth?: number; cardHeight?: number }
): BuildHudLayout {
  const vw = Math.max(320, playerAnchor?.viewportWidth ?? targetAnchor?.viewportWidth ?? 1280);
  const vh = Math.max(420, playerAnchor?.viewportHeight ?? targetAnchor?.viewportHeight ?? 720);
  const isMobile = options?.isMobile ?? vw < 640;
  const width = options?.cardWidth ?? (isMobile ? Math.min(222, vw - 166) : 254);
  const height = options?.cardHeight ?? (isMobile ? 116 : 122);

  const marginX = isMobile ? 10 : 16;
  const topY = isMobile ? 106 : 78;
  const bottomY = Math.max(topY, vh - height - (isMobile ? 12 : 18));

  const px = playerAnchor && Number.isFinite(playerAnchor.x) ? playerAnchor.x : vw * 0.5;
  const py = playerAnchor && Number.isFinite(playerAnchor.y) ? playerAnchor.y : vh * 0.5;
  const tx = targetAnchor && Number.isFinite(targetAnchor.x) ? targetAnchor.x : px;
  const ty = targetAnchor && Number.isFinite(targetAnchor.y) ? targetAnchor.y : py;

  const playerBox: ScreenRect = { left: px - 28, top: py - 46, width: 56, height: 68 };
  const targetBox: ScreenRect = { left: tx - 46, top: ty - 42, width: 92, height: 74 };
  const joystickAvoidBox: ScreenRect | null = isMobile
    ? { left: 0, top: vh - 178, width: 158, height: 178 }
    : null;

  const candidates: Array<{ left: number; top: number; placement: BuildHudLayout['placement']; priorityPenalty: number }> =
    isMobile
      ? [
          { left: Math.max(marginX, vw - width - marginX), top: bottomY, placement: 'bottom_right', priorityPenalty: 0 },
          { left: Math.max(marginX, vw - width - marginX), top: topY, placement: 'top_right', priorityPenalty: 10 },
          { left: marginX, top: topY, placement: 'top_left', priorityPenalty: 20 },
        ]
      : [
          { left: Math.max(marginX, vw - width - marginX), top: bottomY, placement: 'bottom_right', priorityPenalty: 0 },
          { left: marginX, top: bottomY, placement: 'bottom_left', priorityPenalty: 5 },
          { left: Math.max(marginX, vw - width - marginX), top: topY, placement: 'top_right', priorityPenalty: 12 },
          { left: marginX, top: topY, placement: 'top_left', priorityPenalty: 18 },
        ];

  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const c of candidates) {
    const rect: ScreenRect = { left: c.left, top: c.top, width, height };
    const score =
      overlapArea(rect, playerBox) * 5 +
      overlapArea(rect, targetBox) * 6 +
      (joystickAvoidBox ? overlapArea(rect, joystickAvoidBox) * 10 : 0) +
      c.priorityPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return {
    left: Math.round(best.left),
    top: Math.round(best.top),
    width: Math.round(width),
    placement: best.placement,
  };
}
