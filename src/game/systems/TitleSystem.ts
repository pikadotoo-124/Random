/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerTitleState, TitleDefinition } from '../types';

/**
 * Modular Game Title Registry.
 * Intentionally empty until official achievements/events award real titles — never invent fake titles.
 */
export const TITLE_REGISTRY: Readonly<Record<string, TitleDefinition>> = {};

export function resolveVerifiedTitleState(params: {
  ownedTitleIds?: readonly string[] | null;
  equippedTitleId?: string | null;
  registry?: Readonly<Record<string, TitleDefinition>>;
}): PlayerTitleState {
  const registry = params.registry || TITLE_REGISTRY;
  const seen = new Set<string>();
  const ownedTitleIds: string[] = [];

  for (const rawId of params.ownedTitleIds || []) {
    if (typeof rawId !== 'string') continue;
    const cleanId = rawId.trim();
    if (!cleanId || seen.has(cleanId)) continue;
    if (!registry[cleanId]) continue;
    seen.add(cleanId);
    ownedTitleIds.push(cleanId);
  }

  const rawEquipped =
    typeof params.equippedTitleId === 'string' ? params.equippedTitleId.trim() : '';
  const validEquippedId =
    rawEquipped && seen.has(rawEquipped) && registry[rawEquipped] ? rawEquipped : null;

  return {
    ownedTitleIds,
    equippedTitleId: validEquippedId,
    equippedTitle: validEquippedId ? registry[validEquippedId] : null,
  };
}
