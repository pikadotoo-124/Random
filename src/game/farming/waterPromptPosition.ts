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
