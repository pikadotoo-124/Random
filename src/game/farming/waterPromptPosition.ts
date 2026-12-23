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
  const vh = Math.max(300, anchor?.viewportHeight ?? 720);
  const isCompactLandscape = Boolean(options?.isMobile && vw > vh && vh <= 500);
  const isMobile = options?.isMobile ?? (vw < 640 || isCompactLandscape);
  const maxWidth = isMobile ? Math.min(188, vw - 24) : 206;
  const cardW = options?.cardWidth ?? maxWidth;
  const cardH = options?.cardHeight ?? (isCompactLandscape ? 68 : isMobile ? 76 : 74);

  // Fallback safe corner-side position before scene camera emits first projection
  const rawX = anchor && Number.isFinite(anchor.x) ? anchor.x : vw * 0.5;
  const rawY = anchor && Number.isFinite(anchor.y) ? anchor.y : vh * 0.5;

  const sideOffsetX = isMobile ? 42 : 54;
  const verticalOffsetY = isCompactLandscape ? -38 : isMobile ? -44 : -46;

  const marginLeft = isMobile ? 12 : 16;
  const marginRight = isMobile ? 12 : 16;
  const minTop = isCompactLandscape ? 60 : isMobile ? 112 : 82;
  const maxBottomReserve = isCompactLandscape ? 126 : isMobile ? 172 : 86;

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
  options?: {
    isMobile?: boolean;
    cardWidth?: number;
    cardHeight?: number;
    topReserveExtra?: number;
  }
): ContextualPromptLayout {
  const vw = Math.max(320, anchor?.viewportWidth ?? 1280);
  const vh = Math.max(300, anchor?.viewportHeight ?? 720);
  const isCompactLandscape = Boolean(options?.isMobile && vw > vh && vh <= 500);
  const isMobile = options?.isMobile ?? (vw < 640 || isCompactLandscape);
  const maxWidth = isMobile ? Math.min(204, vw - 24) : 224;
  const cardW = options?.cardWidth ?? maxWidth;
  const cardH = options?.cardHeight ?? (isMobile ? 50 : 54);

  const rawX = anchor && Number.isFinite(anchor.x) ? anchor.x : vw * 0.5;
  const rawY = anchor && Number.isFinite(anchor.y) ? anchor.y : vh * 0.5;

  const sideOffsetX = isMobile ? 40 : 54;
  const verticalOffsetY = isMobile ? -40 : -44;
  const marginLeft = isMobile ? 12 : 16;
  const marginRight = isMobile ? 12 : 16;
  const topReserveExtra = Math.max(0, Math.round(options?.topReserveExtra ?? 0));
  const minTop = (isCompactLandscape ? 60 : isMobile ? 108 : 78) + topReserveExtra;
  const maxBottomReserve = isCompactLandscape ? 124 : isMobile ? 182 : 74;
  const maxTop = Math.max(minTop, vh - maxBottomReserve - cardH);

  const playerBox: ScreenRect = {
    left: rawX - 24,
    top: rawY - 38,
    width: 48,
    height: 58,
  };

  const joystickAvoidBox: ScreenRect | null = isMobile
    ? {
        left: 0,
        top: Math.max(0, vh - (isCompactLandscape ? 132 : 168)),
        width: isCompactLandscape ? 128 : 152,
        height: isCompactLandscape ? 132 : 168,
      }
    : null;

  const rightButtonsAvoidBox: ScreenRect | null = isMobile
    ? {
        left: Math.max(0, vw - (isCompactLandscape ? 156 : 172)),
        top: Math.max(0, vh - (isCompactLandscape ? 114 : 146)),
        width: isCompactLandscape ? 156 : 172,
        height: isCompactLandscape ? 114 : 146,
      }
    : null;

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

  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const rect: ScreenRect = { left: c.left, top: c.top, width: cardW, height: cardH };
    const score =
      overlapArea(rect, playerBox) * 8 +
      (joystickAvoidBox ? overlapArea(rect, joystickAvoidBox) * 12 : 0) +
      (rightButtonsAvoidBox ? overlapArea(rect, rightButtonsAvoidBox) * 12 : 0) +
      i * 4;
    if (score === 0) {
      return { left: c.left, top: c.top, placement: c.placement, maxWidth };
    }
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return {
    left: best.left,
    top: best.top,
    placement: best.placement,
    maxWidth,
  };
}

export interface SafeAreaInsets {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface BuildHudLayout {
  left: number;
  top: number;
  width: number;
  maxWidth: number;
  placement: 'bottom_right' | 'top_right' | 'top_left' | 'bottom_left';
}

/**
 * Computes a guaranteed non-clipping, non-blocking Build Mode HUD position across
 * Desktop, Mobile Portrait (360x800, 390x844), and Mobile Landscape viewports,
 * honoring safe-area insets and avoiding TopNavHUD, Mobile Joystick, Player, and Target Footprint.
 */
export function computeNonBlockingBuildHudLayout(
  playerAnchor: PlayerScreenAnchor | null | undefined,
  targetAnchor: PlayerScreenAnchor | null | undefined,
  options?: {
    isMobile?: boolean;
    cardWidth?: number;
    cardHeight?: number;
    safeArea?: SafeAreaInsets;
    targetFootprint?: { width: number; height: number };
    topReserveExtra?: number;
    extraAvoidBoxes?: ScreenRect[];
  }
): BuildHudLayout {
  const vw = Math.max(320, playerAnchor?.viewportWidth ?? targetAnchor?.viewportWidth ?? 1280);
  const vh = Math.max(300, playerAnchor?.viewportHeight ?? targetAnchor?.viewportHeight ?? 720);
  const isCompactLandscape = Boolean(options?.isMobile && vw > vh && vh <= 500);
  const isNarrowPortrait = vw < 640;
  const isMobile = options?.isMobile ?? (isNarrowPortrait || isCompactLandscape);

  const safeTop = Math.max(0, Math.round(options?.safeArea?.top ?? 0));
  const safeRight = Math.max(0, Math.round(options?.safeArea?.right ?? 0));
  const safeBottom = Math.max(0, Math.round(options?.safeArea?.bottom ?? 0));
  const safeLeft = Math.max(0, Math.round(options?.safeArea?.left ?? 0));
  const topReserveExtra = Math.max(0, Math.round(options?.topReserveExtra ?? 0));

  const marginLeft = (isMobile ? 10 : 16) + safeLeft;
  const marginRight = (isMobile ? 10 : 16) + safeRight;
  const marginBottom = (isMobile ? 12 : 18) + safeBottom;
  const topY = (isCompactLandscape ? 62 : isMobile ? 106 : 78) + safeTop + topReserveExtra;

  const usableW = Math.max(180, vw - marginLeft - marginRight);
  const defaultWidth = isNarrowPortrait
    ? Math.min(220, usableW)
    : isCompactLandscape
    ? Math.min(256, usableW)
    : Math.min(276, usableW);
  const width = Math.max(180, Math.min(usableW, Math.round(options?.cardWidth ?? defaultWidth)));
  const defaultHeight = isNarrowPortrait ? 126 : 118;
  const height = Math.max(
    84,
    Math.min(Math.max(84, vh - topY - marginBottom), Math.round(options?.cardHeight ?? defaultHeight))
  );

  const bottomY = Math.max(topY, vh - height - marginBottom);

  const px = playerAnchor && Number.isFinite(playerAnchor.x) ? playerAnchor.x : vw * 0.5;
  const py = playerAnchor && Number.isFinite(playerAnchor.y) ? playerAnchor.y : vh * 0.5;
  const tx = targetAnchor && Number.isFinite(targetAnchor.x) ? targetAnchor.x : px;
  const ty = targetAnchor && Number.isFinite(targetAnchor.y) ? targetAnchor.y : py;

  const fpW = Math.max(1, options?.targetFootprint?.width ?? 1);
  const fpH = Math.max(1, options?.targetFootprint?.height ?? 1);
  const targetHalfW = 36 + fpW * 18;
  const targetHalfH = 26 + fpH * 14;

  const playerBox: ScreenRect = { left: px - 28, top: py - 46, width: 56, height: 68 };
  const targetBox: ScreenRect = {
    left: tx - targetHalfW,
    top: ty - targetHalfH,
    width: targetHalfW * 2,
    height: targetHalfH * 1.75,
  };
  const joystickAvoidBox: ScreenRect | null = isMobile
    ? {
        left: 0,
        top: Math.max(0, vh - (isCompactLandscape ? 140 : 178) - safeBottom),
        width: (isCompactLandscape ? 132 : 158) + safeLeft,
        height: (isCompactLandscape ? 140 : 178) + safeBottom,
      }
    : null;
  const extraAvoidBoxes = options?.extraAvoidBoxes || [];

  const rightX = Math.max(marginLeft, vw - marginRight - width);
  const leftX = Math.min(rightX, marginLeft);

  const candidates: Array<{
    left: number;
    top: number;
    placement: BuildHudLayout['placement'];
    priorityPenalty: number;
  }> = isMobile
    ? [
        { left: rightX, top: bottomY, placement: 'bottom_right', priorityPenalty: 0 },
        { left: rightX, top: topY, placement: 'top_right', priorityPenalty: 10 },
        { left: leftX, top: topY, placement: 'top_left', priorityPenalty: 20 },
        {
          left: Math.min(rightX, joystickAvoidBox ? joystickAvoidBox.width + 8 : leftX),
          top: bottomY,
          placement: 'bottom_left',
          priorityPenalty: 35,
        },
      ]
    : [
        { left: rightX, top: bottomY, placement: 'bottom_right', priorityPenalty: 0 },
        { left: leftX, top: bottomY, placement: 'bottom_left', priorityPenalty: 5 },
        { left: rightX, top: topY, placement: 'top_right', priorityPenalty: 12 },
        { left: leftX, top: topY, placement: 'top_left', priorityPenalty: 18 },
      ];

  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;

  for (const c of candidates) {
    const clampedLeft = Math.max(marginLeft, Math.min(vw - marginRight - width, c.left));
    const clampedTop = Math.max(topY, Math.min(vh - marginBottom - height, c.top));
    const rect: ScreenRect = { left: clampedLeft, top: clampedTop, width, height };
    let extraOverlap = 0;
    for (const avoid of extraAvoidBoxes) {
      extraOverlap += overlapArea(rect, avoid) * 12;
    }
    const score =
      overlapArea(rect, playerBox) * 5 +
      overlapArea(rect, targetBox) * 6 +
      (joystickAvoidBox ? overlapArea(rect, joystickAvoidBox) * 14 : 0) +
      extraOverlap +
      c.priorityPenalty;
    if (score < bestScore) {
      bestScore = score;
      best = {
        ...c,
        left: clampedLeft,
        top: clampedTop,
      };
    }
  }

  const finalLeft = Math.max(marginLeft, Math.min(vw - marginRight - width, Math.round(best.left)));
  const finalTop = Math.max(topY, Math.min(vh - marginBottom - height, Math.round(best.top)));

  return {
    left: finalLeft,
    top: finalTop,
    width: Math.round(width),
    maxWidth: Math.round(usableW),
    placement: best.placement,
  };
}

export interface InteriorRoomBarLayout {
  left: number;
  top: number;
  maxWidth: number;
  avoidBox: ScreenRect;
}

/**
 * Coordinates the HouseInteriorHUD top room bar against TopNavHUD's header & expandable right menu
 * so they never collide on Desktop, Tablet, Mobile Portrait (360x800), or Mobile Landscape (844x390).
 */
export function computeInteriorRoomBarLayout(options: {
  viewportWidth: number;
  viewportHeight: number;
  safeArea?: SafeAreaInsets;
  isHudExpanded: boolean;
  isBuildActive: boolean;
}): InteriorRoomBarLayout {
  const vw = Math.max(320, Math.round(options.viewportWidth));
  const safeTop = Math.max(0, Math.round(options.safeArea?.top ?? 0));
  const safeLeft = Math.max(0, Math.round(options.safeArea?.left ?? 0));
  const safeRight = Math.max(0, Math.round(options.safeArea?.right ?? 0));

  const isNarrowPortrait = vw < 640;
  const isDesktopNavLabels = vw >= 768;

  const navReserveWidth = options.isBuildActive
    ? 0
    : !options.isHudExpanded
    ? isDesktopNavLabels
      ? 106
      : 64
    : isDesktopNavLabels
    ? 444
    : 256;

  if (isNarrowPortrait) {
    const left = 10 + safeLeft;
    const top = (!options.isBuildActive && options.isHudExpanded ? 110 : 56) + safeTop;
    const maxWidth = Math.max(
      180,
      vw - 20 - safeLeft - safeRight - (options.isHudExpanded ? 0 : navReserveWidth)
    );
    return {
      left,
      top,
      maxWidth,
      avoidBox: { left, top, width: maxWidth, height: 42 },
    };
  }

  const left = 12 + safeLeft;
  const top = 64 + safeTop;
  const maxWidth = Math.max(220, vw - 24 - safeLeft - safeRight - navReserveWidth);
  return {
    left,
    top,
    maxWidth,
    avoidBox: { left, top, width: Math.min(maxWidth, 480), height: 42 },
  };
}


