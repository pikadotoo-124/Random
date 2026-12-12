/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BuildTileCoord {
  tx: number;
  ty: number;
}

export interface BuildPlacementInputState {
  selectedTile: BuildTileCoord;
  isPlacementPinned: boolean;
  isDraggingPlacement: boolean;
  hasDragged: boolean;
  dragStartScreen: { x: number; y: number } | null;
}

export interface BuildPointerLike {
  isDown?: boolean;
  wasTouch?: boolean;
  pointerType?: string;
  event?: { pointerType?: string } | Event | null;
  x?: number;
  y?: number;
}

export function createInitialBuildPlacementInputState(
  initialTile: BuildTileCoord = { tx: 30, ty: 30 }
): BuildPlacementInputState {
  return {
    selectedTile: { tx: initialTile.tx, ty: initialTile.ty },
    isPlacementPinned: false,
    isDraggingPlacement: false,
    hasDragged: false,
    dragStartScreen: null,
  };
}

/**
 * Determines whether a pointer input represents touch rather than mouse/pen,
 * avoiding false-positive touch locks on hybrid touch-screen laptops using a mouse.
 */
export function isTouchPointerInput(pointer?: BuildPointerLike | null): boolean {
  if (!pointer) return false;
  const ev = pointer.event;
  const eventPointerType =
    ev && typeof ev === 'object' && 'pointerType' in ev && typeof ev.pointerType === 'string'
      ? ev.pointerType
      : undefined;
  const pType = eventPointerType ?? pointer.pointerType;
  if (pType === 'mouse' || pType === 'pen') return false;
  if (pType === 'touch') return true;
  return Boolean(pointer.wasTouch);
}

export function handleBuildModePointerDown(
  state: BuildPlacementInputState,
  params: {
    buildModeActive: boolean;
    isUiOverlayOpen: boolean;
    isPinching: boolean;
    nowMs: number;
    placementCooldownUntil: number;
    tx: number;
    ty: number;
    screenX: number;
    screenY: number;
  }
): {
  handled: boolean;
  shouldUpdatePreview: boolean;
  nextState: BuildPlacementInputState;
} {
  if (!params.buildModeActive || params.isUiOverlayOpen || params.isPinching) {
    return { handled: false, shouldUpdatePreview: false, nextState: state };
  }
  if (params.nowMs < params.placementCooldownUntil) {
    return { handled: true, shouldUpdatePreview: false, nextState: state };
  }

  return {
    handled: true,
    shouldUpdatePreview: true,
    nextState: {
      selectedTile: { tx: params.tx, ty: params.ty },
      isPlacementPinned: true,
      isDraggingPlacement: true,
      hasDragged: false,
      dragStartScreen: { x: params.screenX, y: params.screenY },
    },
  };
}

export function handleBuildModePointerMove(
  state: BuildPlacementInputState,
  params: {
    buildModeActive: boolean;
    isUiOverlayOpen: boolean;
    isPinching: boolean;
    nowMs: number;
    pinchCooldownUntil: number;
    placementCooldownUntil: number;
    isPointerDown: boolean;
    isTouchPointer: boolean;
    tx: number;
    ty: number;
    screenX: number;
    screenY: number;
  }
): {
  shouldUpdatePreview: boolean;
  nextState: BuildPlacementInputState;
} {
  if (
    !params.buildModeActive ||
    params.isUiOverlayOpen ||
    params.isPinching ||
    params.nowMs < params.pinchCooldownUntil
  ) {
    return { shouldUpdatePreview: false, nextState: state };
  }

  // Active pointer drag (works equally for Desktop mouse-drag and Mobile touch-drag)
  if (params.isPointerDown || state.isDraggingPlacement) {
    if (params.nowMs < params.placementCooldownUntil) {
      return { shouldUpdatePreview: false, nextState: state };
    }
    const movedScreen = state.dragStartScreen
      ? Math.hypot(
          params.screenX - state.dragStartScreen.x,
          params.screenY - state.dragStartScreen.y
        ) >= 6
      : true;
    const tileChanged =
      state.selectedTile.tx !== params.tx || state.selectedTile.ty !== params.ty;

    const nextState: BuildPlacementInputState = {
      ...state,
      selectedTile: { tx: params.tx, ty: params.ty },
      isPlacementPinned: true,
      isDraggingPlacement: params.isPointerDown,
      hasDragged: state.hasDragged || movedScreen,
    };

    return {
      shouldUpdatePreview: tileChanged,
      nextState,
    };
  }

  // Desktop mouse hover tracking (follow cursor freely whenever not pinned)
  if (!params.isTouchPointer && !state.isPlacementPinned) {
    const tileChanged =
      state.selectedTile.tx !== params.tx || state.selectedTile.ty !== params.ty;
    return {
      shouldUpdatePreview: tileChanged,
      nextState: {
        ...state,
        selectedTile: { tx: params.tx, ty: params.ty },
      },
    };
  }

  return { shouldUpdatePreview: false, nextState: state };
}

export function handleBuildModePointerUp(
  state: BuildPlacementInputState
): BuildPlacementInputState {
  if (!state.isDraggingPlacement && !state.hasDragged && !state.dragStartScreen) {
    return state;
  }
  return {
    ...state,
    isDraggingPlacement: false,
    hasDragged: false,
    dragStartScreen: null,
  };
}

export function handleBuildModePlacementConfirmed(
  state: BuildPlacementInputState,
  options?: { nextAutoTile?: BuildTileCoord }
): BuildPlacementInputState {
  return {
    selectedTile: options?.nextAutoTile
      ? { tx: options.nextAutoTile.tx, ty: options.nextAutoTile.ty }
      : { ...state.selectedTile },
    // Reset pin after placement so mouse hover or next tap/drag moves immediately
    isPlacementPinned: false,
    isDraggingPlacement: false,
    hasDragged: false,
    dragStartScreen: null,
  };
}

export function handleBuildModeUnpin(
  state: BuildPlacementInputState
): BuildPlacementInputState {
  return {
    ...state,
    isPlacementPinned: false,
    isDraggingPlacement: false,
    hasDragged: false,
    dragStartScreen: null,
  };
}
