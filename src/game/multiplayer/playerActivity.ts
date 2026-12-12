/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { OwnerPlayerActivityRecord } from './types';
import { RemotePlayer } from '../systems/NetworkSystem';

export const ONE_MINUTE_MS = 60_000;
export const ONE_HOUR_MS = 60 * ONE_MINUTE_MS;
export const ONE_DAY_MS = 24 * ONE_HOUR_MS;
export const ONE_WEEK_MS = 7 * ONE_DAY_MS;

/**
 * Format player activity status for verified Owner display.
 * - Online players -> "Online now"
 * - Offline < 1 minute -> "Just now"
 * - Offline 1..59 minutes -> "N minute(s) ago"
 * - Offline 1..23 hours -> "N hour(s) ago"
 * - Offline 1..6 days -> "N day(s) ago"
 * - Offline >= 7 days -> strictly capped at "1 week ago"
 */
export function formatPlayerLastSeenLabel(
  isOnline: boolean,
  lastSeenAt?: number | null,
  nowMs: number = Date.now()
): string {
  if (isOnline) {
    return 'Online now';
  }
  if (typeof lastSeenAt !== 'number' || !Number.isFinite(lastSeenAt) || lastSeenAt <= 0) {
    return 'Offline';
  }

  const elapsedMs = Math.max(0, nowMs - lastSeenAt);
  if (elapsedMs < ONE_MINUTE_MS) {
    return 'Just now';
  }
  if (elapsedMs < ONE_HOUR_MS) {
    const mins = Math.max(1, Math.floor(elapsedMs / ONE_MINUTE_MS));
    return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (elapsedMs < ONE_DAY_MS) {
    const hours = Math.max(1, Math.floor(elapsedMs / ONE_HOUR_MS));
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }
  if (elapsedMs < ONE_WEEK_MS) {
    const days = Math.max(1, Math.floor(elapsedMs / ONE_DAY_MS));
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  }
  return '1 week ago';
}

export function buildOwnerOfflineActivityRecords(params: {
  activityRecords?: OwnerPlayerActivityRecord[] | null;
  onlinePlayers: RemotePlayer[];
  currentUserId?: string;
}): OwnerPlayerActivityRecord[] {
  const { activityRecords, onlinePlayers, currentUserId } = params;
  if (!Array.isArray(activityRecords) || activityRecords.length === 0) {
    return [];
  }

  const onlineIds = new Set<string>();
  if (currentUserId) {
    onlineIds.add(currentUserId);
  }
  for (const peer of onlinePlayers) {
    if (peer?.id) {
      onlineIds.add(peer.id);
    }
  }

  return activityRecords
    .filter((rec) => rec && rec.uid && !rec.isOnline && !onlineIds.has(rec.uid))
    .slice()
    .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));
}
