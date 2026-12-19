/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerPresenceState } from '../../src/game/multiplayer/types';
import {
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from '../../src/game/data/AppearanceCatalog';
import { ClothingSystem } from '../../src/game/systems/ClothingSystem';
import {
  buildVerifiedCollections,
  EMPTY_PROFILE_POST_SECTION_STATE,
} from '../../src/game/systems/CollectionSystem';
import { resolveVerifiedTitleState } from '../../src/game/systems/TitleSystem';
import {
  normalizeVoicePrivacySettings,
  PlacedBuilding,
  PublicPlayerProfile,
  VoicePrivacySettings,
} from '../../src/game/types';
import { KnownPlayerRecord } from '../admin/adminService';
import {
  DOPlayerSaveRecord,
  DOStorageAdapter,
  getPlayerSaveStorageKey,
} from '../save/playerSaveFoundation';
import {
  getPlayerProgressionStorageKey,
  PlayerProgressionRecord,
} from '../progression/dailyTaskAndLevelService';
import {
  clampPlayerLevel,
  MAX_PLAYER_LEVEL,
  MIN_PLAYER_LEVEL,
  PRE_GRANTED_LEVEL_100_ACCOUNTS,
} from '../../src/game/progression/levelProgression';

const VALID_TARGET_UID_REGEX = /^[a-zA-Z0-9_\-:.]{1,128}$/;

export interface PublicProfileLookupResult {
  ok: boolean;
  statusCode: number;
  code?: string;
  reason?: string;
  profile?: PublicPlayerProfile;
}

/**
 * Resolves a strictly stripped, server-verified Public Player Profile DTO.
 * Never returns coins/gold, inventory, email, raw login credentials, stats, cooldown timestamps, or coordinates.
 */
export async function buildServerVerifiedPublicProfile(params: {
  targetUid: unknown;
  onlinePlayers: ReadonlyMap<string, PlayerPresenceState>;
  placedBuildings: readonly PlacedBuilding[];
  knownPlayers?: ReadonlyMap<string, KnownPlayerRecord>;
  storage?: DOStorageAdapter;
  isTargetInVoiceCall?: boolean;
  targetVoicePrivacy?: VoicePrivacySettings;
}): Promise<PublicProfileLookupResult> {
  const targetUid = typeof params.targetUid === 'string' ? params.targetUid.trim() : '';
  if (!targetUid || !VALID_TARGET_UID_REGEX.test(targetUid)) {
    return {
      ok: false,
      statusCode: 400,
      code: 'INVALID_TARGET_UID',
      reason: 'ကစားသမား ID မှားယွင်းနေပါသည်။',
    };
  }

  const onlinePlayer = params.onlinePlayers.get(targetUid);
  const knownPlayer = params.knownPlayers?.get(targetUid);

  let doRecord: DOPlayerSaveRecord | undefined;
  if (params.storage) {
    try {
      doRecord = await params.storage.get<DOPlayerSaveRecord | undefined>(
        getPlayerSaveStorageKey(targetUid)
      );
      if (doRecord && doRecord.uid !== targetUid) {
        doRecord = undefined;
      }
    } catch {
      doRecord = undefined;
    }
  }

  if (!onlinePlayer && !doRecord && !knownPlayer) {
    return {
      ok: false,
      statusCode: 404,
      code: 'PLAYER_NOT_FOUND',
      reason: 'ကစားသမား၏ အများမြင် ပရိုဖိုင်ကို ရှာမတွေ့ပါ။',
    };
  }

  const gender: 'male' | 'female' =
    onlinePlayer?.gender === 'female' ||
    (!onlinePlayer &&
      (doRecord?.player?.gender === 'female' || knownPlayer?.gender === 'female'))
      ? 'female'
      : 'male';

  const displayName =
    doRecord?.player?.name ||
    onlinePlayer?.playerName ||
    knownPlayer?.playerName ||
    'ကစားသမား';

  const equippedClothing = ClothingSystem.normalizeEquippedClothing(
    onlinePlayer?.equippedClothing ?? doRecord?.player?.equippedClothing,
    undefined,
    gender
  );

  const titleState = resolveVerifiedTitleState({
    ownedTitleIds: doRecord?.player?.ownedTitleIds,
    equippedTitleId: doRecord?.player?.equippedTitleId,
  });

  const collections = buildVerifiedCollections({
    targetUid,
    placedBuildings: params.placedBuildings,
    ownedVehicleIds: doRecord?.player?.ownedVehicleIds,
    ownedOtherAssetIds: doRecord?.player?.ownedOtherAssetIds,
  });

  const effectivePrivacy = normalizeVoicePrivacySettings(
    params.targetVoicePrivacy ?? doRecord?.player?.voicePrivacy
  );
  const acceptsVoiceCalls =
    onlinePlayer?.acceptsVoiceCalls !== undefined
      ? Boolean(onlinePlayer.acceptsVoiceCalls)
      : effectivePrivacy.allowIncomingCalls;

  let level = PRE_GRANTED_LEVEL_100_ACCOUNTS[targetUid] ? MAX_PLAYER_LEVEL : MIN_PLAYER_LEVEL;
  if (typeof onlinePlayer?.level === 'number' && Number.isFinite(onlinePlayer.level)) {
    level = clampPlayerLevel(onlinePlayer.level);
  }
  if (params.storage) {
    try {
      const progRec = await params.storage.get<PlayerProgressionRecord | undefined>(
        getPlayerProgressionStorageKey(targetUid)
      );
      if (progRec && progRec.uid === targetUid && typeof progRec.level === 'number') {
        level = clampPlayerLevel(progRec.level);
      }
    } catch {
      // Ignore storage read failure and use online/fallback level
    }
  }

  const faceShape = normalizeFaceShape(
    onlinePlayer?.faceShape ?? doRecord?.player?.faceShape,
    gender
  );
  const hairStyle = normalizeHairStyle(
    onlinePlayer?.hairStyle ?? doRecord?.player?.hairStyle,
    gender
  );
  const hairColor = normalizeHairColor(
    onlinePlayer?.hairColor ?? doRecord?.player?.hairColor,
    gender
  );
  const skinTone = normalizeSkinTone(
    onlinePlayer?.skinTone ?? doRecord?.player?.skinTone,
    gender
  );

  // Construct strictly stripped public DTO (whitelist only)
  const profile: PublicPlayerProfile = {
    targetId: targetUid,
    displayName,
    gender,
    faceShape,
    hairStyle,
    hairColor,
    skinTone,
    level,
    isOnline: Boolean(onlinePlayer),
    isInVoiceCall: Boolean(
      onlinePlayer && params.isTargetInVoiceCall && !effectivePrivacy.hideActiveCallStatus
    ),
    acceptsVoiceCalls,
    equippedClothing,
    equippedTitle: titleState.equippedTitle,
    collections,
    postsState: {
      posts: [],
      canPost: false,
      placeholderTitle: EMPTY_PROFILE_POST_SECTION_STATE.placeholderTitle,
      placeholderSubtitle: EMPTY_PROFILE_POST_SECTION_STATE.placeholderSubtitle,
    },
  };

  return {
    ok: true,
    statusCode: 200,
    profile,
  };
}
