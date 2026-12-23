/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Local-only preference key for the Contextual HUD Visibility Toggle (Screenshot Mode).
 * Deliberately stored ONLY in localStorage — never persisted in Save Version 2 or server player records.
 */
export const CONTEXTUAL_HUD_STORAGE_KEY = 'rc_contextual_hud_visible_v1';

export interface ContextualHudVisibilityRules {
  hudVisible: boolean;
  // Contextual UI hidden when HUD is OFF
  showContextualPrompts: boolean;
  showOwnershipLabels: boolean;
  showPlotOverlays: boolean;
  showZoneEntryBanner: boolean;
  showMerchantGuide: boolean;
  showOnboardingToast: boolean;
  showWaterPrompt: boolean;
  showInteriorRoomBar: boolean;
  showCombatCueText: boolean;
  // Essential world identity labels ALWAYS visible even when HUD is OFF
  showNpcNames: true;
  showLocationZoneNames: true;
  showOtherPlayerNames: true;
  showLocalPlayerNameplate: true;
  // Gameplay interaction remains active regardless of HUD visibility
  interactionsEnabled: true;
}

export function loadContextualHudVisibility(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return true;
  }
  try {
    const raw = window.localStorage.getItem(CONTEXTUAL_HUD_STORAGE_KEY);
    if (raw === 'off' || raw === '0' || raw === 'false') {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function saveContextualHudVisibility(visible: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(CONTEXTUAL_HUD_STORAGE_KEY, visible ? 'on' : 'off');
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

export function resolveScreenshotModeVisibility(
  hudVisible: boolean
): ContextualHudVisibilityRules {
  const on = Boolean(hudVisible);
  return {
    hudVisible: on,
    showContextualPrompts: on,
    showOwnershipLabels: on,
    showPlotOverlays: on,
    showZoneEntryBanner: on,
    showMerchantGuide: on,
    showOnboardingToast: on,
    showWaterPrompt: on,
    showInteriorRoomBar: on,
    showCombatCueText: on,
    showNpcNames: true,
    showLocationZoneNames: true,
    showOtherPlayerNames: true,
    showLocalPlayerNameplate: true,
    interactionsEnabled: true,
  };
}
