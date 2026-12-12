/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OwnerPlayerActivityRecord, PlayerPresenceState } from '../../src/game/multiplayer/types';
import { KnownPlayerRecord } from '../admin/adminService';

export const KNOWN_PLAYER_HEARTBEAT_INTERVAL_MS = 30_000;

/**
 * Build Player Last Seen / Activity list strictly for verified Owner sockets.
 * Non-owners MUST NEVER receive this list (returns null immediately).
 */
export function buildOwnerPlayerActivityList(params: {
  onlinePlayers: Map<string, PlayerPresenceState>;
  knownPlayers: Map<string, KnownPlayerRecord>;
  isVerifiedOwner: boolean;
  now?: number;
}): OwnerPlayerActivityRecord[] | null {
  if (!params.isVerifiedOwner) {
    return null;
  }

  const now = typeof params.now === 'number' && Number.isFinite(params.now) ? params.now : Date.now();
  const merged = new Map<string, OwnerPlayerActivityRecord>();

  for (const [uid, kp] of params.knownPlayers.entries()) {
    merged.set(uid, {
      uid,
      playerName: kp.playerName || 'Settler',
      gender: kp.gender === 'female' ? 'female' : 'male',
      isOnline: false,
      lastSeenAt: typeof kp.lastSeenAt === 'number' && Number.isFinite(kp.lastSeenAt) ? kp.lastSeenAt : 0,
      isOwner: Boolean(kp.isOwner),
    });
  }

  for (const [uid, online] of params.onlinePlayers.entries()) {
    const existing = merged.get(uid);
    merged.set(uid, {
      uid,
      playerName: online.playerName || existing?.playerName || 'Settler',
      gender: online.gender === 'female' ? 'female' : existing?.gender || 'male',
      isOnline: true,
      lastSeenAt: now,
      isOwner: Boolean(existing?.isOwner),
    });
  }

  return Array.from(merged.values()).sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return (b.lastSeenAt || 0) - (a.lastSeenAt || 0);
  });
}

/**
 * Throttled in-memory session heartbeat so long sessions keep an accurate lastSeenAt
 * without any DB writes on per-movement updates.
 */
export function touchKnownPlayerSessionActivity(
  knownPlayers: Map<string, KnownPlayerRecord>,
  playerId: string,
  now: number = Date.now(),
  minIntervalMs: number = KNOWN_PLAYER_HEARTBEAT_INTERVAL_MS
): boolean {
  const existing = knownPlayers.get(playerId);
  if (!existing) return false;
  if (now - existing.lastSeenAt < minIntervalMs) {
    return false;
  }
  knownPlayers.set(playerId, {
    ...existing,
    lastSeenAt: now,
  });
  return true;
}

/**
 * Mark a player's exact disconnect timestamp in knownPlayers for accurate Last Seen tracking.
 */
export function markKnownPlayerDisconnected(
  knownPlayers: Map<string, KnownPlayerRecord>,
  playerId: string,
  playerSnapshot?: Pick<PlayerPresenceState, 'playerName' | 'gender'>,
  now: number = Date.now()
): boolean {
  const existing = knownPlayers.get(playerId);
  if (!existing && !playerSnapshot) {
    return false;
  }
  knownPlayers.set(playerId, {
    uid: playerId,
    playerName: playerSnapshot?.playerName || existing?.playerName || 'Settler',
    gender:
      playerSnapshot?.gender === 'female' || existing?.gender === 'female' ? 'female' : 'male',
    lastSeenAt: now,
    isOwner: Boolean(existing?.isOwner),
  });
  return true;
}
