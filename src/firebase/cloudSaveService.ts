/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, resolvedFirebaseTarget, stagingFirebaseConfigError } from './config';
import {
  assertIsolatedFirestoreOperation,
  resolveClientFirebaseConfig,
  ClientFirebaseConfigShape,
} from '../../server/save/stagingIsolation';
import { handleFirestoreError, OperationType } from './errorHandler';
import { resolveServerHttpBaseUrl } from './officialLaunchService';
import {
  EquippedClothingState,
  PlacedBuilding,
  PlayerProfile,
  PlayerStats,
  PlayerWorldChanges,
  PublicPlayerProfile,
  normalizeVoicePrivacySettings,
} from '../game/types';
import { MAP_CONFIG } from '../game/constants';
import {
  getDefaultAppearanceForGender,
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from '../game/data/AppearanceCatalog';
import { BuildingSystem } from '../game/systems/BuildingSystem';
import { ClothingSystem } from '../game/systems/ClothingSystem';
import { isFenceBuildingType, isFenceGateType, isLampBuildingType } from '../game/systems/FenceTopology';
import { isDecorativePathType } from '../game/systems/PathTopology';
import { CURRENT_SAVE_VERSION, SavedGameState, SaveSystem } from '../game/systems/SaveSystem';

export interface UserProfileDoc {
  uid: string;
  playerName: string;
  gender: 'male' | 'female';
  createdAt: string;
  lastLoginAt: string;
  gameVersion: number;
  lastNameChangedAt?: number | null;
  ownedTitleIds?: string[];
  equippedTitleId?: string | null;
}

export interface DORenameResult {
  ok: boolean;
  status: number;
  playerName?: string;
  lastNameChangedAt?: number | null;
  nextEligibleAt?: number | null;
  remainingDays?: number;
  saveRevision?: number;
  code?: string;
  error?: string;
}

export interface PublicProfileFetchResult {
  ok: boolean;
  status: number;
  profile?: PublicPlayerProfile;
  code?: string;
  reason?: string;
}

export interface PlayerStateDoc {
  positionX: number;
  positionY: number;
  currentZone: string;
  gold: number;
  inventory: { item: string; quantity: number }[];
  equipment: {
    currentTool: string | null;
    facingDirection?: 'down' | 'left' | 'right' | 'up';
    ownedClothing?: string[];
    equippedClothing?: EquippedClothingState;
  };
  playerStats: PlayerStats;
  lastSavedAt: string;
}

export interface StoredChestSnapshot {
  id: string;
  tileX: number;
  tileY: number;
  storage: { item: string; quantity: number }[];
}

export interface WorldStateDoc {
  placedBuildings: PlacedBuilding[];
  storageBoxes: StoredChestSnapshot[];
  playerWorldChanges: PlayerWorldChanges | Record<string, any>;
  lastSavedAt: string;
}

export interface CloudSaveAuthoritativeEconomy {
  gold: number;
  inventorySlots: { item: string; quantity: number }[];
  ownedClothing: string[];
}

export type CloudSaveCutoverMode = 'do_primary' | 'legacy_firestore';

export interface CloudSaveWriteResult {
  ok: true;
  mode?: CloudSaveCutoverMode;
  storageKey?: string;
  saveRevision?: number;
  lastSavedAt?: string;
  deduplicated?: boolean;
  authoritativeEconomy?: CloudSaveAuthoritativeEconomy;
}

export interface CloudSaveOptions {
  saveId?: string;
  expectedRevision?: number;
  baseUrlOverride?: string;
  idTokenOverride?: string;
  fetchImpl?: typeof fetch;
  currentUserOverride?: {
    uid: string;
    getIdToken: (forceRefresh?: boolean) => Promise<string>;
  } | null;
}

export interface DOLoadResult {
  ok: boolean;
  mode: CloudSaveCutoverMode;
  exists: boolean;
  needsCharacterCreation?: boolean;
  fallbackToLegacy?: boolean;
  fallbackAllowed?: boolean;
  source?: 'do_primary' | 'migrated_from_firestore';
  didMigrate?: boolean;
  performedFirestoreReads?: boolean;
  economyPreservedFromDO?: boolean;
  storageKey?: string;
  saveRevision?: number;
  step84TransitionUnequipped?: boolean;
  officialResetEpoch?: string | null;
  profile?: UserProfileDoc;
  gameState?: SavedGameState;
  authoritativeEconomy?: CloudSaveAuthoritativeEconomy;
  code?: string;
  error?: string;
  status?: number;
}

export interface DOInitResult {
  ok: true;
  mode: CloudSaveCutoverMode;
  storageKey: string;
  saveRevision: number;
  lastSavedAt: string;
  profile: UserProfileDoc;
  gameState: SavedGameState;
  authoritativeEconomy: CloudSaveAuthoritativeEconomy;
}

export class CloudSaveRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly retryable: boolean;
  public readonly authoritativeEconomy?: CloudSaveAuthoritativeEconomy;
  public readonly retryAfterSeconds?: number;
  public readonly saveRevision?: number;
  public readonly fallbackAllowed?: boolean;

  constructor(
    message: string,
    status: number,
    code: string,
    retryable: boolean,
    authoritativeEconomy?: CloudSaveAuthoritativeEconomy,
    retryAfterSeconds?: number,
    saveRevision?: number,
    fallbackAllowed?: boolean
  ) {
    super(message);
    this.name = 'CloudSaveRequestError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.authoritativeEconomy = authoritativeEconomy;
    this.retryAfterSeconds = retryAfterSeconds;
    this.saveRevision = saveRevision;
    this.fallbackAllowed = fallbackAllowed;
  }
}

export class CloudSaveService {
  /**
   * Client-side rollback feature flag (`VITE_DO_SAVE_CUTOVER_ENABLED=false` reverts immediately to legacy Firestore path).
   */
  public static isDOPrimaryEnabled(envOverride?: Record<string, any>): boolean {
    const raw =
      envOverride?.VITE_DO_SAVE_CUTOVER_ENABLED ??
      (import.meta as any)?.env?.VITE_DO_SAVE_CUTOVER_ENABLED;
    if (typeof raw === 'string' && raw.trim().toLowerCase() === 'false') {
      return false;
    }
    return true;
  }

  /**
   * True when built with `vite build --mode staging` (`VITE_APP_ENV=staging`).
   * Used client-side to prevent staging sessions from writing metadata (`lastLoginAt`, `users/{uid}`)
   * into Production Firestore.
   */
  public static isStagingEnvironment(envOverride?: Record<string, any>): boolean {
    const raw =
      envOverride?.VITE_APP_ENV ??
      (import.meta as any)?.env?.VITE_APP_ENV;
    return typeof raw === 'string' && raw.trim().toLowerCase() === 'staging';
  }

  public static validateClientFirebaseTarget(
    viteEnv: Record<string, any>,
    productionAppletConfig: ClientFirebaseConfigShape
  ) {
    return resolveClientFirebaseConfig(viteEnv, productionAppletConfig);
  }

  private static assertClientFirestoreAllowed(): void {
    if (stagingFirebaseConfigError || !db) {
      throw new CloudSaveRequestError(
        stagingFirebaseConfigError || 'Firebase client is not configured for this environment.',
        503,
        'STAGING_CLIENT_FIREBASE_NOT_CONFIGURED',
        false,
        undefined,
        undefined,
        undefined,
        false
      );
    }

    if (this.isStagingEnvironment()) {
      const appProjectId =
        (db as any)?.app?.options?.projectId || resolvedFirebaseTarget.projectId;
      const guard = assertIsolatedFirestoreOperation({
        appEnv: 'staging',
        projectId: appProjectId,
        databaseId: resolvedFirebaseTarget.databaseId,
      });
      if (!guard.ok) {
        throw new CloudSaveRequestError(
          guard.error,
          guard.statusCode,
          guard.code,
          false,
          undefined,
          undefined,
          undefined,
          false
        );
      }
    }
  }

  private static isAuthNetworkError(err: any): boolean {
    const code = typeof err?.code === 'string' ? err.code : '';
    const msg = typeof err?.message === 'string' ? err.message : '';
    return (
      code === 'auth/network-request-failed' ||
      err?.name === 'AbortError' ||
      /auth\/network-request-failed|network-request-failed|failed to fetch|load failed|network error/i.test(
        msg
      )
    );
  }

  private static async resolveAuthToken(
    uid: string,
    options?: Pick<CloudSaveOptions, 'idTokenOverride' | 'fetchImpl' | 'currentUserOverride'>
  ): Promise<{
    idToken: string;
    currentUser:
      | (typeof auth)['currentUser']
      | { uid: string; getIdToken: (forceRefresh?: boolean) => Promise<string> };
  }> {
    const currentUser =
      options?.currentUserOverride !== undefined
        ? options.currentUserOverride
        : auth?.currentUser ?? null;
    let idToken = options?.idTokenOverride?.trim() || '';
    if (!idToken) {
      if (!currentUser || currentUser.uid !== uid) {
        throw new CloudSaveRequestError(
          'Authentication required before accessing player cloud save.',
          401,
          'AUTH_REQUIRED',
          false,
          undefined,
          undefined,
          undefined,
          false
        );
      }

      const fetchTokenWithRetry = async (allowRetry: boolean): Promise<string> => {
        try {
          return await currentUser.getIdToken(false);
        } catch (tokenErr: any) {
          if (this.isAuthNetworkError(tokenErr)) {
            if (allowRetry) {
              await this.waitForBackendWarmup(
                Boolean(options?.fetchImpl || options?.currentUserOverride)
              );
              return fetchTokenWithRetry(false);
            }
            throw new CloudSaveRequestError(
              'Network error while refreshing authentication session; saved locally and retrying.',
              0,
              'NETWORK_ERROR',
              true,
              undefined,
              undefined,
              undefined,
              true
            );
          }
          throw new CloudSaveRequestError(
            tokenErr?.message || 'Authentication session could not be refreshed.',
            401,
            'AUTH_REQUIRED',
            false,
            undefined,
            undefined,
            undefined,
            false
          );
        }
      };

      idToken = await fetchTokenWithRetry(true);
    }

    if (!idToken) {
      throw new CloudSaveRequestError(
        'Missing Firebase ID token for cloud save.',
        401,
        'AUTH_REQUIRED',
        false,
        undefined,
        undefined,
        undefined,
        false
      );
    }

    return { idToken, currentUser };
  }

  private static async parseJsonResponse(res: Response): Promise<{
    data: any;
    isNonJsonHtmlFallback: boolean;
  }> {
    const contentType = (res.headers?.get?.('content-type') || '').toLowerCase();
    let data: any = null;
    let isNonJsonHtmlFallback = false;

    if (typeof res.text === 'function') {
      const rawText = await res.text().catch(() => '');
      const trimmed = rawText.trim();
      if (trimmed.length > 0) {
        try {
          data = JSON.parse(trimmed);
        } catch {
          if (contentType.includes('text/html') || trimmed.startsWith('<')) {
            isNonJsonHtmlFallback = true;
          }
        }
      }
    } else if (typeof res.json === 'function') {
      data = await res.json().catch(() => null);
    }

    return { data, isNonJsonHtmlFallback };
  }

  private static isTransientHtmlWarmup(status: number, isNonJsonHtmlFallback: boolean): boolean {
    return isNonJsonHtmlFallback && (status === 200 || status >= 500 || status === 0);
  }

  private static async waitForBackendWarmup(hasCustomFetch: boolean): Promise<void> {
    const delayMs = hasCustomFetch ? 0 : 750;
    if (delayMs <= 0) {
      await Promise.resolve();
      return;
    }
    await new Promise<void>((resolve) => setTimeout(resolve, delayMs));
  }

  private static formatNetworkErrorMessage(
    networkErr: any,
    timedOut: boolean,
    actionLabel: string
  ): string {
    const raw = typeof networkErr?.message === 'string' ? networkErr.message : '';
    const isAbort =
      timedOut ||
      networkErr?.name === 'AbortError' ||
      /abort/i.test(raw);
    if (isAbort) {
      return `Request timed out while ${actionLabel}; saved locally and retrying.`;
    }
    return raw || `Network error while ${actionLabel}.`;
  }

  /**
   * Staged Phase 1: Load player save from Durable Object (`GET /api/player/load`),
   * triggering Read-Only legacy Firestore migration on first login if needed.
   */
  public static async loadGameStateFromDO(
    uid: string,
    options?: Pick<CloudSaveOptions, 'baseUrlOverride' | 'idTokenOverride' | 'fetchImpl'>
  ): Promise<DOLoadResult> {
    const fetchFn = options?.fetchImpl || fetch;
    const base =
      options?.baseUrlOverride !== undefined
        ? options.baseUrlOverride
        : resolveServerHttpBaseUrl();

    const { idToken, currentUser } = await this.resolveAuthToken(uid, options);
    let idTokenForRetry = idToken;

    const getLoad = async (token: string, allowNetworkRetry = true): Promise<Response> => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      const timer = controller
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, 8000)
        : null;
      try {
        return await fetchFn(`${base}/api/player/load`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
          ...(controller ? { signal: controller.signal } : {}),
        });
      } catch (networkErr: any) {
        if (allowNetworkRetry && !timedOut) {
          await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
          return getLoad(token, false);
        }
        throw new CloudSaveRequestError(
          this.formatNetworkErrorMessage(networkErr, timedOut, 'loading player save from server'),
          0,
          'NETWORK_ERROR',
          true,
          undefined,
          undefined,
          undefined,
          true
        );
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    let res = await getLoad(idToken);
    if (res.status === 401 && !options?.idTokenOverride && currentUser && currentUser.uid === uid) {
      const refreshed = await currentUser.getIdToken(true).catch(() => '');
      if (refreshed) {
        idTokenForRetry = refreshed;
        res = await getLoad(refreshed);
      }
    }

    let parsedLoad = await this.parseJsonResponse(res);
    if (this.isTransientHtmlWarmup(res.status, parsedLoad.isNonJsonHtmlFallback)) {
      await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
      res = await getLoad(idTokenForRetry);
      parsedLoad = await this.parseJsonResponse(res);
    }
    const { data, isNonJsonHtmlFallback } = parsedLoad;

    if (isNonJsonHtmlFallback) {
      return {
        ok: false,
        mode: 'do_primary',
        exists: false,
        fallbackAllowed: true,
        code: 'BACKEND_ROUTE_UNAVAILABLE',
        error: `DO load API returned HTML instead of JSON (${res.status}).`,
        status: res.status,
      };
    }

    if (!res.ok || !data?.ok) {
      const code = data?.code || `HTTP_${res.status}`;
      const authRejected = res.status === 401 || res.status === 403 || code === 'UID_MISMATCH';
      const fallbackAllowed = authRejected ? false : data?.fallbackAllowed !== false;
      return {
        ok: false,
        mode: data?.mode === 'legacy_firestore' ? 'legacy_firestore' : 'do_primary',
        exists: false,
        fallbackAllowed,
        code,
        error: data?.error || `DO player load failed (${res.status}).`,
        status: res.status,
      };
    }

    if (data.fallbackToLegacy) {
      return {
        ok: true,
        mode: 'legacy_firestore',
        exists: false,
        fallbackToLegacy: true,
        fallbackAllowed: true,
        officialResetEpoch:
          typeof data.officialResetEpoch === 'string' ? data.officialResetEpoch : null,
        status: res.status,
      };
    }

    if (data.needsCharacterCreation || !data.exists || !data.gameState || !data.profile) {
      return {
        ok: true,
        mode: data.mode === 'legacy_firestore' ? 'legacy_firestore' : 'do_primary',
        exists: false,
        needsCharacterCreation: Boolean(data.needsCharacterCreation),
        performedFirestoreReads: Boolean(data.performedFirestoreReads),
        officialResetEpoch:
          typeof data.officialResetEpoch === 'string' ? data.officialResetEpoch : null,
        status: res.status,
      };
    }

    const profile: UserProfileDoc = {
      uid: String(data.profile.uid || uid),
      playerName: String(data.profile.playerName || 'Settler'),
      gender: data.profile.gender === 'female' ? 'female' : 'male',
      createdAt: String(data.profile.createdAt || new Date().toISOString()),
      lastLoginAt: String(data.profile.lastLoginAt || new Date().toISOString()),
      gameVersion:
        typeof data.profile.gameVersion === 'number'
          ? data.profile.gameVersion
          : CURRENT_SAVE_VERSION,
      lastNameChangedAt:
        typeof data.profile.lastNameChangedAt === 'number'
          ? data.profile.lastNameChangedAt
          : null,
      ownedTitleIds: Array.isArray(data.profile.ownedTitleIds)
        ? data.profile.ownedTitleIds
        : [],
      equippedTitleId:
        typeof data.profile.equippedTitleId === 'string'
          ? data.profile.equippedTitleId
          : null,
    };

    const normalizedState = SaveSystem.migrateGameState(
      data.gameState as Partial<SavedGameState>,
      profile.playerName,
      profile.gender
    );

    return {
      ok: true,
      mode: data.mode === 'legacy_firestore' ? 'legacy_firestore' : 'do_primary',
      exists: true,
      source: data.source === 'migrated_from_firestore' ? 'migrated_from_firestore' : 'do_primary',
      didMigrate: Boolean(data.didMigrate),
      performedFirestoreReads: Boolean(data.performedFirestoreReads),
      economyPreservedFromDO: Boolean(data.economyPreservedFromDO),
      storageKey: typeof data.storageKey === 'string' ? data.storageKey : undefined,
      saveRevision: typeof data.saveRevision === 'number' ? data.saveRevision : 1,
      step84TransitionUnequipped: Boolean(data.step84TransitionUnequipped),
      officialResetEpoch:
        typeof data.officialResetEpoch === 'string' ? data.officialResetEpoch : null,
      profile,
      gameState: normalizedState,
      authoritativeEconomy: data.authoritativeEconomy,
      status: res.status,
    };
  }

  /**
   * Initialize a brand-new character save directly inside DO (`POST /api/player/init`).
   */
  public static async initPlayerSaveInDO(
    uid: string,
    playerName: string,
    gender: 'male' | 'female',
    options?: Pick<CloudSaveOptions, 'baseUrlOverride' | 'idTokenOverride' | 'fetchImpl'> & {
      appearance?: {
        faceShape?: string;
        hairStyle?: string;
        hairColor?: string;
        skinTone?: string;
      };
    }
  ): Promise<DOInitResult> {
    const fetchFn = options?.fetchImpl || fetch;
    const base =
      options?.baseUrlOverride !== undefined
        ? options.baseUrlOverride
        : resolveServerHttpBaseUrl();

    const { idToken, currentUser } = await this.resolveAuthToken(uid, options);
    let idTokenForRetry = idToken;

    const postInit = async (token: string, allowNetworkRetry = true): Promise<Response> => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      const timer = controller
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, 10000)
        : null;
      try {
        return await fetchFn(`${base}/api/player/init`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            uid,
            playerName: playerName.trim(),
            gender,
            ...(options?.appearance?.faceShape ? { faceShape: options.appearance.faceShape } : {}),
            ...(options?.appearance?.hairStyle ? { hairStyle: options.appearance.hairStyle } : {}),
            ...(options?.appearance?.hairColor ? { hairColor: options.appearance.hairColor } : {}),
            ...(options?.appearance?.skinTone ? { skinTone: options.appearance.skinTone } : {}),
          }),
          cache: 'no-store',
          ...(controller ? { signal: controller.signal } : {}),
        });
      } catch (networkErr: any) {
        if (allowNetworkRetry && !timedOut) {
          await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
          return postInit(token, false);
        }
        throw new CloudSaveRequestError(
          this.formatNetworkErrorMessage(networkErr, timedOut, 'initializing player save'),
          0,
          'NETWORK_ERROR',
          true
        );
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    let res = await postInit(idToken);
    if (res.status === 401 && !options?.idTokenOverride && currentUser && currentUser.uid === uid) {
      const refreshed = await currentUser.getIdToken(true).catch(() => '');
      if (refreshed) {
        idTokenForRetry = refreshed;
        res = await postInit(refreshed);
      }
    }

    let parsedInit = await this.parseJsonResponse(res);
    if (this.isTransientHtmlWarmup(res.status, parsedInit.isNonJsonHtmlFallback)) {
      await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
      res = await postInit(idTokenForRetry);
      parsedInit = await this.parseJsonResponse(res);
    }
    const { data, isNonJsonHtmlFallback } = parsedInit;
    if (!res.ok || !data?.ok || !data?.profile || !data?.gameState) {
      const code = isNonJsonHtmlFallback
        ? 'BACKEND_ROUTE_UNAVAILABLE'
        : data?.code || `HTTP_${res.status}`;
      const message = isNonJsonHtmlFallback
        ? `DO init API returned HTML instead of JSON (${res.status}).`
        : data?.error || `Failed to initialize player save in DO (${res.status}).`;
      const isTransientWarmupHtml = this.isTransientHtmlWarmup(res.status, isNonJsonHtmlFallback);
      const nonRetryable =
        (isNonJsonHtmlFallback && !isTransientWarmupHtml) ||
        res.status === 400 ||
        res.status === 401 ||
        res.status === 403 ||
        res.status === 404;
      throw new CloudSaveRequestError(message, res.status, code, !nonRetryable);
    }

    const profile: UserProfileDoc = {
      uid: String(data.profile.uid || uid),
      playerName: String(data.profile.playerName || playerName.trim()),
      gender: data.profile.gender === 'female' ? 'female' : 'male',
      createdAt: String(data.profile.createdAt || new Date().toISOString()),
      lastLoginAt: String(data.profile.lastLoginAt || new Date().toISOString()),
      gameVersion:
        typeof data.profile.gameVersion === 'number'
          ? data.profile.gameVersion
          : CURRENT_SAVE_VERSION,
      lastNameChangedAt:
        typeof data.profile.lastNameChangedAt === 'number'
          ? data.profile.lastNameChangedAt
          : null,
      ownedTitleIds: Array.isArray(data.profile.ownedTitleIds)
        ? data.profile.ownedTitleIds
        : [],
      equippedTitleId:
        typeof data.profile.equippedTitleId === 'string'
          ? data.profile.equippedTitleId
          : null,
    };

    return {
      ok: true,
      mode: data.mode === 'legacy_firestore' ? 'legacy_firestore' : 'do_primary',
      storageKey: String(data.storageKey || `player_save:${uid}`),
      saveRevision: typeof data.saveRevision === 'number' ? data.saveRevision : 1,
      lastSavedAt: String(data.lastSavedAt || new Date().toISOString()),
      profile,
      gameState: SaveSystem.migrateGameState(data.gameState, profile.playerName, profile.gender),
      authoritativeEconomy: data.authoritativeEconomy,
    };
  }

  /**
   * Load existing player profile document from users/{uid}
   */
  public static async loadUserProfile(uid: string): Promise<UserProfileDoc | null> {
    this.assertClientFirestoreAllowed();
    const path = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) {
        return null;
      }
      return snap.data() as UserProfileDoc;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }

  /**
   * Create new player profile on users/{uid}
   */
  public static async createUserProfile(
    uid: string,
    playerName: string,
    gender: 'male' | 'female'
  ): Promise<UserProfileDoc> {
    this.assertClientFirestoreAllowed();
    const path = `users/${uid}`;
    const now = new Date().toISOString();
    const profile: UserProfileDoc = {
      uid,
      playerName: playerName.trim(),
      gender,
      createdAt: now,
      lastLoginAt: now,
      gameVersion: CURRENT_SAVE_VERSION,
    };

    try {
      await setDoc(doc(db, 'users', uid), profile);
      return profile;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  /**
   * Update login timestamp on users/{uid}
   */
  public static async updateLastLogin(uid: string): Promise<void> {
    this.assertClientFirestoreAllowed();
    try {
      await updateDoc(doc(db, 'users', uid), {
        lastLoginAt: new Date().toISOString(),
      });
    } catch (err) {
      console.warn('Could not update last login timestamp:', err);
    }
  }

  /**
   * Authoritative 30-day player rename via POST /api/player/rename.
   */
  public static async renamePlayerInDO(
    uid: string,
    newName: string,
    options?: Pick<CloudSaveOptions, 'baseUrlOverride' | 'idTokenOverride' | 'fetchImpl'>
  ): Promise<DORenameResult> {
    const fetchFn = options?.fetchImpl || fetch;
    const base =
      options?.baseUrlOverride !== undefined
        ? options.baseUrlOverride
        : resolveServerHttpBaseUrl();

    let idToken = '';
    let currentUser:
      | (typeof auth)['currentUser']
      | { uid: string; getIdToken: (forceRefresh?: boolean) => Promise<string> } = null;
    try {
      const resolved = await this.resolveAuthToken(uid, options);
      idToken = resolved.idToken;
      currentUser = resolved.currentUser;
    } catch (authErr: any) {
      return {
        ok: false,
        status: authErr instanceof CloudSaveRequestError ? authErr.status : 0,
        code: authErr instanceof CloudSaveRequestError ? authErr.code : 'NETWORK_ERROR',
        error:
          authErr?.message || 'ဆာဗာနှင့် ချိတ်ဆက်၍ အမည်ပြောင်းလဲ၍ မရနိုင်သေးပါ။',
      };
    }
    let idTokenForRetry = idToken;

    const postRename = async (token: string, allowNetworkRetry = true): Promise<Response> => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      const timer = controller
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, 10000)
        : null;
      try {
        return await fetchFn(`${base}/api/player/rename`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ uid, newName: newName.trim() }),
          cache: 'no-store',
          ...(controller ? { signal: controller.signal } : {}),
        });
      } catch (networkErr: any) {
        if (allowNetworkRetry && !timedOut) {
          await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
          return postRename(token, false);
        }
        return {
          ok: false,
          status: 0,
          headers: new Headers(),
          text: async () =>
            JSON.stringify({
              ok: false,
              code: 'NETWORK_ERROR',
              error: this.formatNetworkErrorMessage(networkErr, timedOut, 'updating player name'),
            }),
        } as unknown as Response;
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    let res = await postRename(idToken);
    if (res.status === 401 && !options?.idTokenOverride && currentUser && currentUser.uid === uid) {
      const refreshed = await currentUser.getIdToken(true).catch(() => '');
      if (refreshed) {
        idTokenForRetry = refreshed;
        res = await postRename(refreshed);
      }
    }

    let parsed = await this.parseJsonResponse(res);
    if (this.isTransientHtmlWarmup(res.status, parsed.isNonJsonHtmlFallback)) {
      await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
      res = await postRename(idTokenForRetry);
      parsed = await this.parseJsonResponse(res);
    }

    const { data, isNonJsonHtmlFallback } = parsed;
    if (isNonJsonHtmlFallback || !data || typeof data !== 'object') {
      return {
        ok: false,
        status: res.status || 503,
        code: 'BACKEND_ROUTE_UNAVAILABLE',
        error: 'ဆာဗာနှင့် ချိတ်ဆက်၍ အမည်ပြောင်းလဲ၍ မရနိုင်သေးပါ။',
      };
    }

    return {
      ok: Boolean(res.ok && data.ok),
      status: res.status,
      playerName: typeof data.playerName === 'string' ? data.playerName : undefined,
      lastNameChangedAt:
        typeof data.lastNameChangedAt === 'number' ? data.lastNameChangedAt : null,
      nextEligibleAt:
        typeof data.nextEligibleAt === 'number' ? data.nextEligibleAt : null,
      remainingDays: typeof data.remainingDays === 'number' ? data.remainingDays : undefined,
      saveRevision: typeof data.saveRevision === 'number' ? data.saveRevision : undefined,
      code: typeof data.code === 'string' ? data.code : undefined,
      error: typeof data.error === 'string' ? data.error : undefined,
    };
  }

  /**
   * Fetches strictly public-only player profile via GET /api/player/public-profile.
   */
  public static async fetchPublicProfile(
    uid: string,
    targetPlayerId: string,
    options?: Pick<CloudSaveOptions, 'baseUrlOverride' | 'idTokenOverride' | 'fetchImpl'>
  ): Promise<PublicProfileFetchResult> {
    const cleanTarget = targetPlayerId.trim();
    if (!cleanTarget) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_TARGET_UID',
        reason: 'ကစားသမား ID မှားယွင်းနေပါသည်။',
      };
    }

    const fetchFn = options?.fetchImpl || fetch;
    const base =
      options?.baseUrlOverride !== undefined
        ? options.baseUrlOverride
        : resolveServerHttpBaseUrl();

    let idToken = '';
    let currentUser:
      | (typeof auth)['currentUser']
      | { uid: string; getIdToken: (forceRefresh?: boolean) => Promise<string> } = null;
    try {
      const resolved = await this.resolveAuthToken(uid, options);
      idToken = resolved.idToken;
      currentUser = resolved.currentUser;
    } catch (authErr: any) {
      return {
        ok: false,
        status: authErr instanceof CloudSaveRequestError ? authErr.status : 0,
        code: authErr instanceof CloudSaveRequestError ? authErr.code : 'NETWORK_ERROR',
        reason: authErr?.message || 'အများမြင် ပရိုဖိုင် ဖတ်ယူ၍ မရနိုင်သေးပါ။',
      };
    }
    let idTokenForRetry = idToken;

    const getProfile = async (token: string, allowNetworkRetry = true): Promise<Response> => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      const timer = controller
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, 8000)
        : null;
      try {
        return await fetchFn(
          `${base}/api/player/public-profile?targetId=${encodeURIComponent(cleanTarget)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: 'no-store',
            ...(controller ? { signal: controller.signal } : {}),
          }
        );
      } catch (networkErr: any) {
        if (allowNetworkRetry && !timedOut) {
          await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
          return getProfile(token, false);
        }
        return {
          ok: false,
          status: 0,
          headers: new Headers(),
          text: async () =>
            JSON.stringify({
              ok: false,
              code: 'NETWORK_ERROR',
              reason: this.formatNetworkErrorMessage(networkErr, timedOut, 'loading public profile'),
            }),
        } as unknown as Response;
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    let res = await getProfile(idToken);
    if (res.status === 401 && !options?.idTokenOverride && currentUser && currentUser.uid === uid) {
      const refreshed = await currentUser.getIdToken(true).catch(() => '');
      if (refreshed) {
        idTokenForRetry = refreshed;
        res = await getProfile(refreshed);
      }
    }

    let parsed = await this.parseJsonResponse(res);
    if (this.isTransientHtmlWarmup(res.status, parsed.isNonJsonHtmlFallback)) {
      await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
      res = await getProfile(idTokenForRetry);
      parsed = await this.parseJsonResponse(res);
    }

    const { data, isNonJsonHtmlFallback } = parsed;
    if (isNonJsonHtmlFallback || !data || typeof data !== 'object') {
      return {
        ok: false,
        status: res.status || 503,
        code: 'BACKEND_ROUTE_UNAVAILABLE',
        reason: 'အများမြင် ပရိုဖိုင် ဖတ်ယူ၍ မရနိုင်သေးပါ။',
      };
    }

    return {
      ok: Boolean(res.ok && data.ok),
      status: res.status,
      profile: data.profile as PublicPlayerProfile | undefined,
      code: typeof data.code === 'string' ? data.code : undefined,
      reason: typeof data.reason === 'string' ? data.reason : undefined,
    };
  }

  /**
   * Update player name in Firestore profile (legacy / secondary sync)
   */
  public static async updatePlayerName(
    uid: string,
    newName: string,
    lastNameChangedAt?: number
  ): Promise<void> {
    this.assertClientFirestoreAllowed();
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        playerName: newName.trim(),
        ...(typeof lastNameChangedAt === 'number' ? { lastNameChangedAt } : {}),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }

  /**
   * Load entire game state: playerState and worldState, migrating v1 docs cleanly to v2
   */
  public static async loadGameState(uid: string, profile: UserProfileDoc): Promise<SavedGameState | null> {
    this.assertClientFirestoreAllowed();
    const playerStatePath = `users/${uid}/gameData/playerState`;
    const worldStatePath = `users/${uid}/gameData/worldState`;

    try {
      const [playerSnap, worldSnap] = await Promise.all([
        getDoc(doc(db, 'users', uid, 'gameData', 'playerState')),
        getDoc(doc(db, 'users', uid, 'gameData', 'worldState')),
      ]);

      if (!playerSnap.exists() && !worldSnap.exists()) {
        return null;
      }

      const fallbackDefaults = SaveSystem.getDefaultState(profile.playerName, profile.gender);
      const playerDoc: Partial<PlayerStateDoc> = playerSnap.exists()
        ? (playerSnap.data() as PlayerStateDoc)
        : {
            positionX: fallbackDefaults.position.tileX,
            positionY: fallbackDefaults.position.tileY,
            currentZone: fallbackDefaults.currentZone,
            gold: fallbackDefaults.inventory.coins,
            inventory: fallbackDefaults.inventory.slots,
            equipment: {
              currentTool: fallbackDefaults.player.currentTool || 'axe_basic',
              facingDirection: 'down',
              ownedClothing: [],
              equippedClothing: {},
            },
            playerStats: fallbackDefaults.playerStats,
          };
      const worldDoc = worldSnap.exists() ? (worldSnap.data() as WorldStateDoc) : null;

      const ownedClothing = ClothingSystem.normalizeOwnedClothing(
        playerDoc.equipment?.ownedClothing
      );
      const equippedClothing = ClothingSystem.normalizeEquippedClothing(
        playerDoc.equipment?.equippedClothing,
        ownedClothing,
        profile.gender
      );
      const facingDirection = SaveSystem.normalizeDirection(playerDoc.equipment?.facingDirection);

      const safePosX =
        typeof playerDoc.positionX === 'number' && Number.isFinite(playerDoc.positionX)
          ? Math.max(MAP_CONFIG.MIN_X, Math.min(MAP_CONFIG.MAX_X, playerDoc.positionX))
          : 30;
      const safePosY =
        typeof playerDoc.positionY === 'number' && Number.isFinite(playerDoc.positionY)
          ? Math.max(MAP_CONFIG.MIN_Y, Math.min(MAP_CONFIG.MAX_Y, playerDoc.positionY))
          : 30;
      const safeGold =
        typeof playerDoc.gold === 'number' && Number.isFinite(playerDoc.gold)
          ? Math.max(0, playerDoc.gold)
          : 25;

      const defaultAppearance = getDefaultAppearanceForGender(profile.gender);
      const playerProfile: PlayerProfile = {
        name: profile.playerName,
        gender: profile.gender,
        skinTone: defaultAppearance.skinTone,
        faceShape: defaultAppearance.faceShape,
        hairStyle: defaultAppearance.hairStyle,
        hairColor: defaultAppearance.hairColor,
        clothesColor: defaultAppearance.clothesColor,
        coins: safeGold,
        currentTool: (playerDoc.equipment?.currentTool as any) ?? 'axe_basic',
        facingDirection,
        ownedClothing,
        equippedClothing,
      };

      // Rehydrate placedBuildings and restore storageBoxes snapshot if building.storage is missing
      const chestMap = new Map<string, any[]>();
      if (Array.isArray(worldDoc?.storageBoxes)) {
        for (const box of worldDoc.storageBoxes) {
          if (box?.id && Array.isArray(box.storage)) {
            chestMap.set(box.id, box.storage);
          }
        }
      }

      const hydratedBuildings: PlacedBuilding[] = ((worldDoc?.placedBuildings as PlacedBuilding[]) || []).map((b) => {
        const fp = BuildingSystem.getFootprint(b.type);
        const restoredStorage =
          Array.isArray(b.storage) && b.storage.length > 0
            ? b.storage
            : chestMap.get(b.id) || (b.type === 'storage_box' ? [] : undefined);

        return {
          ...b,
          width: b.width || fp.width,
          height: b.height || fp.height,
          rotation:
            isFenceBuildingType(b.type) || isDecorativePathType(b.type)
              ? BuildingSystem.normalizeRotation(b.rotation)
              : 0,
          isOpen: isFenceGateType(b.type) ? Boolean(b.isOpen) : undefined,
          ...(b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)
            ? { attachedLampType: b.attachedLampType }
            : {}),
          ownerId: b.ownerId || uid,
          storage: restoredStorage,
        };
      });

      const parsedTime = Math.max(
        Date.parse(playerDoc.lastSavedAt || '') || 0,
        Date.parse(worldDoc?.lastSavedAt || '') || 0
      );

      const rawState: Partial<SavedGameState> = {
        version: profile.gameVersion || 1,
        lastSaved: parsedTime || Date.now(),
        currentZone: playerDoc.currentZone || 'Central Plaza (Main City)',
        player: playerProfile,
        position: {
          tileX: safePosX,
          tileY: safePosY,
          facingDirection,
        },
        inventory: {
          slots: (playerDoc.inventory as any) || [],
          coins: safeGold,
        },
        buildings: hydratedBuildings,
        playerStats: {
          ...SaveSystem.getDefaultStats(),
          ...(playerDoc.playerStats || {}),
        },
        playerWorldChanges: worldDoc?.playerWorldChanges as PlayerWorldChanges,
      };

      return SaveSystem.migrateGameState(rawState, profile.playerName, profile.gender);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `${playerStatePath} & ${worldStatePath}`);
    }
  }

  /**
   * Build strictly non-economy save payload for Backend-Mediated Cloud Save (`POST /api/player/save`).
   * Server ignores/rejects client economy manipulation and injects authoritative Gold, Inventory & Owned Clothing.
   */
  public static buildClientSavePayload(
    uid: string,
    state: SavedGameState,
    currentZone = 'Central Plaza (Main City)',
    saveId?: string
  ): Record<string, any> {
    const safeSavedMs =
      typeof state.lastSaved === 'number' && Number.isFinite(state.lastSaved) && state.lastSaved > 0
        ? Math.floor(state.lastSaved)
        : Date.now();

    const stats: PlayerStats = {
      ...SaveSystem.getDefaultStats(),
      ...(state.playerStats || {}),
    };

    const worldChanges: PlayerWorldChanges = {
      ...SaveSystem.getDefaultWorldChanges(),
      ...(state.playerWorldChanges || {}),
    };

    const ownedClothing = ClothingSystem.normalizeOwnedClothing(state.player.ownedClothing);
    const equippedClothing = ClothingSystem.normalizeEquippedClothing(
      state.player.equippedClothing,
      ownedClothing,
      state.player.gender
    );
    const facingDirection = SaveSystem.normalizeDirection(
      state.position?.facingDirection ?? state.player?.facingDirection
    );

    const safePosX =
      typeof state.position?.tileX === 'number' && Number.isFinite(state.position.tileX)
        ? Math.max(
            MAP_CONFIG.MIN_X,
            Math.min(MAP_CONFIG.MAX_X, Math.round(state.position.tileX * 100) / 100)
          )
        : 30;
    const safePosY =
      typeof state.position?.tileY === 'number' && Number.isFinite(state.position.tileY)
        ? Math.max(
            MAP_CONFIG.MIN_Y,
            Math.min(MAP_CONFIG.MAX_Y, Math.round(state.position.tileY * 100) / 100)
          )
        : 30;

    const serializedBuildings: PlacedBuilding[] = state.buildings.slice(0, 500).map((b) => {
      const fp = BuildingSystem.getFootprint(b.type);
      return {
        id: b.id,
        type: b.type,
        tileX: b.tileX,
        tileY: b.tileY,
        width: b.width || fp.width,
        height: b.height || fp.height,
        rotation:
          isFenceBuildingType(b.type) || isDecorativePathType(b.type)
            ? BuildingSystem.normalizeRotation(b.rotation)
            : 0,
        ...(isFenceGateType(b.type) ? { isOpen: Boolean(b.isOpen) } : {}),
        ...(b.type === 'fence_corner_post' && isLampBuildingType(b.attachedLampType)
          ? { attachedLampType: b.attachedLampType }
          : {}),
        ownerId: uid,
        placedBy: b.placedBy || state.player.name,
        createdAt: b.createdAt,
        storage: b.storage ? b.storage.map((s) => ({ item: s.item, quantity: s.quantity })) : [],
      };
    });

    const storageBoxes: StoredChestSnapshot[] = serializedBuildings
      .filter((b) => b.type === 'storage_box')
      .slice(0, 200)
      .map((b) => ({
        id: b.id,
        tileX: b.tileX,
        tileY: b.tileY,
        storage: (b.storage || []).map((s) => ({ item: s.item, quantity: s.quantity })),
      }));

    const safeGender: 'male' | 'female' = state.player.gender === 'female' ? 'female' : 'male';
    return {
      ...(saveId ? { saveId } : {}),
      clientTimestamp: safeSavedMs,
      positionX: safePosX,
      positionY: safePosY,
      currentZone: (state.currentZone || currentZone).slice(0, 128),
      gender: safeGender,
      playerName: (state.player.name || 'Settler').slice(0, 16),
      skinTone: normalizeSkinTone(state.player.skinTone, safeGender),
      faceShape: normalizeFaceShape(state.player.faceShape, safeGender),
      hairStyle: normalizeHairStyle(state.player.hairStyle, safeGender),
      hairColor: normalizeHairColor(state.player.hairColor, safeGender),
      equipment: {
        currentTool: state.player.currentTool || null,
        facingDirection,
        equippedClothing,
      },
      playerStats: stats,
      voicePrivacy: normalizeVoicePrivacySettings(state.player.voicePrivacy),
      placedBuildings: serializedBuildings,
      storageBoxes,
      playerWorldChanges: worldChanges,
    };
  }

  /**
   * Backend-Mediated Cloud Save: routes playerState & worldState persistence exclusively
   * through authenticated `POST /api/player/save` (DO Primary or Legacy Firestore rollback mode).
   */
  public static async saveGameState(
    uid: string,
    state: SavedGameState,
    currentZone = 'Central Plaza (Main City)',
    options?: CloudSaveOptions
  ): Promise<CloudSaveWriteResult> {
    const fetchFn = options?.fetchImpl || fetch;
    const base =
      options?.baseUrlOverride !== undefined
        ? options.baseUrlOverride
        : resolveServerHttpBaseUrl();

    const { idToken, currentUser } = await this.resolveAuthToken(uid, options);
    let idTokenForRetry = idToken;

    const payload = {
      ...this.buildClientSavePayload(uid, state, currentZone, options?.saveId),
      ...(typeof options?.expectedRevision === 'number' &&
      Number.isInteger(options.expectedRevision) &&
      options.expectedRevision >= 0
        ? { expectedRevision: options.expectedRevision }
        : {}),
    };

    const postSave = async (token: string, allowNetworkRetry = true): Promise<Response> => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      let timedOut = false;
      const timer = controller
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, 12000)
        : null;
      try {
        return await fetchFn(`${base}/api/player/save`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
          cache: 'no-store',
          ...(controller ? { signal: controller.signal } : {}),
        });
      } catch (networkErr: any) {
        if (allowNetworkRetry && !timedOut) {
          await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
          return postSave(token, false);
        }
        throw new CloudSaveRequestError(
          this.formatNetworkErrorMessage(networkErr, timedOut, 'saving to server'),
          0,
          'NETWORK_ERROR',
          true
        );
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    let res = await postSave(idToken);
    if (res.status === 401 && !options?.idTokenOverride && currentUser && currentUser.uid === uid) {
      const refreshed = await currentUser.getIdToken(true).catch(() => '');
      if (refreshed) {
        idTokenForRetry = refreshed;
        res = await postSave(refreshed);
      }
    }

    let parsedSave = await this.parseJsonResponse(res);
    if (this.isTransientHtmlWarmup(res.status, parsedSave.isNonJsonHtmlFallback)) {
      await this.waitForBackendWarmup(Boolean(options?.fetchImpl));
      res = await postSave(idTokenForRetry);
      parsedSave = await this.parseJsonResponse(res);
    }
    const { data, isNonJsonHtmlFallback } = parsedSave;

    if (!res.ok || !data?.ok) {
      const code = isNonJsonHtmlFallback
        ? 'BACKEND_ROUTE_UNAVAILABLE'
        : data?.code || `HTTP_${res.status}`;
      const message = isNonJsonHtmlFallback
        ? `Cloud save API returned HTML instead of JSON (${res.status}). Ensure the backend /api/player/save endpoint is active.`
        : data?.error || `Server cloud save failed (${res.status}).`;
      const isTransientWarmupHtml = this.isTransientHtmlWarmup(res.status, isNonJsonHtmlFallback);
      const nonRetryable =
        (isNonJsonHtmlFallback && !isTransientWarmupHtml) ||
        res.status === 400 ||
        res.status === 401 ||
        res.status === 403 ||
        res.status === 404 ||
        code === 'SERVER_CREDENTIALS_MISSING' ||
        (res.status === 409 && (code === 'STALE_SAVE' || code === 'SAVE_REVISION_CONFLICT'));
      const retryAfterRaw = res.headers?.get?.('Retry-After');
      const retryAfterParsed = retryAfterRaw ? parseInt(retryAfterRaw, 10) : NaN;
      const retryAfterSeconds =
        Number.isFinite(retryAfterParsed) && retryAfterParsed > 0 ? retryAfterParsed : undefined;
      const serverRevision =
        typeof data?.saveRevision === 'number' ? data.saveRevision : undefined;
      const fallbackAllowed =
        typeof data?.fallbackAllowed === 'boolean' ? data.fallbackAllowed : undefined;
      throw new CloudSaveRequestError(
        message,
        res.status,
        code,
        !nonRetryable,
        data?.authoritativeEconomy,
        retryAfterSeconds,
        serverRevision,
        fallbackAllowed
      );
    }

    return {
      ok: true,
      mode: data.mode === 'legacy_firestore' ? 'legacy_firestore' : 'do_primary',
      storageKey: typeof data.storageKey === 'string' ? data.storageKey : undefined,
      saveRevision: data.saveRevision,
      lastSavedAt: data.lastSavedAt,
      deduplicated: Boolean(data.deduplicated),
      authoritativeEconomy: data.authoritativeEconomy,
    };
  }
}
