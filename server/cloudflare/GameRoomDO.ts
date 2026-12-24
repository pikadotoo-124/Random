/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ActiveAnnouncement,
  ClientMessage,
  PlayerPresenceState,
  ServerMessage,
  WorldSyncState,
  ChatMessage,
} from '../../src/game/multiplayer/types';
import { ITEMS, MAP_CONFIG } from '../../src/game/constants';
import {
  FarmCropTilesMap,
  FarmPlotWaterStateMap,
  HouseInteriorRecord,
  LampBuildingType,
  LandParcelsMap,
  PlacedBuilding,
  RanchPlotsMap,
  RanchAnimalsMap,
  RanchBuildingsMap,
  RanchAnimalMotionMap,
  VoicePrivacySettings,
  normalizeVoicePrivacySettings,
} from '../../src/game/types';
import { ClothingSystem } from '../../src/game/systems/ClothingSystem';
import {
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from '../../src/game/data/AppearanceCatalog';
import { resolveVerifiedTitleState } from '../../src/game/systems/TitleSystem';
import {
  ALL_FIXED_BENCHES,
  FIXED_BENCH_BY_ID,
  resolveBenchDef,
} from '../../src/game/data/LakesideBenches';
import {
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
  normalizeFenceRotation,
} from '../../src/game/systems/FenceTopology';
import { isDecorativePathType } from '../../src/game/systems/PathTopology';
import {
  createAuthoritativeServerMap,
  findAttachableCornerPost,
  getAuthoritativeFootprint,
  validateDismantleAction,
  validateServerOrClientBuild,
} from '../../src/game/systems/LandOwnershipSystem';
import { buildServerVerifiedPublicProfile } from '../player/publicProfileService';
import { verifyFirebaseIdToken } from '../auth/tokenVerifier';
import { fetchVerifiedFirestorePlayerEconomy } from '../farm/firestoreGoldSync';
import { EconomyPersistPayload, FarmPlotServerLedger } from '../farm/farmPlotService';
import { LandParcelService } from '../land/landParcelService';
import { RanchLandService } from '../ranch/ranchLandService';
import { LivestockService } from '../ranch/livestockService';
import { LivestockCareService } from '../ranch/livestockCareService';
import {
  RANCH_ECONOMY_LEDGER_KEY,
  RANCH_PRODUCT_STORAGE_KEY,
  RanchEconomyService,
} from '../ranch/ranchEconomyService';
import { RanchBuildingService } from '../ranch/ranchBuildingService';
import { RanchAnimalSimulation } from '../ranch/ranchAnimalSimulation';
import { PetService } from '../pets/petService';
import {
  getFeedUnitPrice,
  isLivestockFeedItemId,
  RANCH_BREEDING_STORAGE_KEY,
  RANCH_CARE_STATE_STORAGE_KEY,
} from '../../src/game/data/LivestockBreedingConfig';
import type {
  RanchBreedingJobsMap,
  RanchCareStateRecord,
  RanchEconomyLedgerMap,
  RanchProductStorageMap,
} from '../../src/game/types';
import {
  isHouseType,
  normalizeHousePrivacy,
} from '../../src/game/data/HouseInteriorCatalog';
import {
  buildFurnitureCandidate,
  canDismantleHouseInteriorCheck,
  canPlayerEnterHouseInterior,
  getHouseOccupants,
  getOrCreateHouseInteriorRecord,
  hydrateHouseInteriorsMap,
  resolveSafeOutdoorExitForHouse,
} from '../house/houseInteriorService';
import {
  MAX_PLAYER_SAVE_BYTES,
  buildAuthenticatedSaveCorsHeaders,
  commitPlayerAndWorldStateToFirestore,
} from '../firebase/firestoreServerSave';
import {
  DOPlayerSaveRecord,
  PlayerMigrationResult,
  PlayerSaveFoundationService,
  PlayerSaveMigrationStatusReport,
  SaveCutoverMode,
  VOICE_PRIVACY_STORAGE_PREFIX,
  buildHydratedClientBundleFromDO,
  getPlayerSaveStorageKey,
  resolveSaveCutoverMode,
  validateAuthenticatedUidAccess,
} from '../save/playerSaveFoundation';
import {
  PRODUCTION_FIREBASE_DATABASE_ID,
  PRODUCTION_FIREBASE_PROJECT_ID,
  checkStagingAccess,
  resolveAppEnvironment,
  resolveIsolatedServerFirebaseTarget,
} from '../save/stagingIsolation';
import { FishingSessionTracker } from '../fishing/fishingService';
import { WildlifeAuthority } from '../wildlife/wildlifeAuthority';
import {
  applyRainyDayWatering,
  getServerWorldClockSnapshot,
  normalizeFarmPlotWaterState,
  waterFarmPlotManual,
} from '../world/worldClockAndWeather';
import { FARMING_SERVICE_ZONE } from '../../src/game/farming/wateringConfig';
import { sanitizeOwnerName } from '../../src/game/systems/FarmPlotOwnershipSystem';
import {
  createPlantedCropRecord,
  normalizeFarmCropTiles,
  reconcileAllCropsWithClock,
  validateHarvestCropTarget,
  validatePlantCropTarget,
  waterAllCropsInPlot,
  waterSelectedCropTilesBatch,
  waterSingleCropTile,
} from '../farm/cropGrowthService';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { createStarterInventorySlots, normalizeStorageSlots } from '../economy/inventoryAuthority';
import {
  AdminOverviewResponse,
  AdminRateLimiter,
  BannedUserRecord,
  KnownPlayerRecord,
  PROJECT_OWNER_EMAIL,
  ServerErrorEntry,
  SessionCheckResponse,
  buildAdminPlayersList,
  isVerifiedOwnerClaims,
  recordServerError,
  sanitizeAdminReason,
  sanitizeOptionalName,
  upsertKnownPlayerRecord,
  validateAnnouncementMessage,
  validateTargetUid,
} from '../admin/adminService';
import { VoiceSignalingService, VoiceTargetedDelivery } from '../voice/voiceSignalingService';
import { MailboxService } from '../mailbox/mailboxService';
import { DailyLoginRewardService } from '../rewards/dailyLoginRewardService';
import {
  DailyTaskAndLevelService,
  GameplayProgressActionType,
} from '../progression/dailyTaskAndLevelService';
import {
  buildOwnerPlayerActivityList,
  markKnownPlayerDisconnected,
  touchKnownPlayerSessionActivity,
} from '../player/ownerPlayerActivityService';
import { JUMP_DURATION_MS, validateServerJumpRequest } from '../../src/game/player/jumpController';

// Ambient declarations for Cloudflare Workers / Durable Objects environment
declare class WebSocketPair {
  0: any;
  1: any;
  [key: string]: any;
}

interface DurableObjectState {
  storage: {
    get<T = any>(key: string): Promise<T | undefined>;
    put<T = any>(key: string, value: T): Promise<void>;
  };
  blockConcurrencyWhile<T>(callback: () => Promise<T>): Promise<T>;
}

interface DurableObjectNamespace {
  idFromName(name: string): any;
  get(id: any): any;
}

export interface Env {
  GAME_ROOM: DurableObjectNamespace;
  GAME_ROOM_STAGING?: DurableObjectNamespace;
  ASSETS?: {
    fetch(request: Request): Promise<Response>;
  };
  APP_ENV?: string;
  STAGING_ALLOWED_TEST_UIDS?: string;
  STAGING_ALLOWED_TEST_EMAILS?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  FIREBASE_SERVICE_ACCOUNT_JSON?: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
  DO_SAVE_CUTOVER_MODE?: string;
}

export interface StagingEnv extends Omit<Env, 'GAME_ROOM'> {
  GAME_ROOM?: DurableObjectNamespace;
  GAME_ROOM_STAGING: DurableObjectNamespace;
}

export interface GameRoomDOTestHooks {
  fetchImpl?: typeof fetch;
  tokenVerifier?: typeof verifyFirebaseIdToken;
}

/**
 * Cloudflare Durable Object class for Random City Room authoritative sync
 */
export class GameRoomDO {
  private state: DurableObjectState;
  private env: Env | StagingEnv;

  // Authoritative In-Memory State
  private roomName = 'random-city-main';
  private maxPlayers = 10;
  private players = new Map<string, PlayerPresenceState>();
  private sockets = new Map<any, string>(); // WebSocket -> playerId
  private socketIsOwner = new Map<any, boolean>();
  private lastJumpAt = new Map<string, number>();
  private depletedResources = new Map<string, number>(); // nodeId -> respawnAt
  private placedBuildings: PlacedBuilding[] = [];
  private houseInteriors: Record<string, HouseInteriorRecord> = {};
  private benchSeats = new Map<string, (string | null)[]>();
  private serverMap = createAuthoritativeServerMap();
  private serverResources = (() => {
    const rs = new ResourceSystem();
    rs.generateResources(this.serverMap);
    return rs;
  })();
  private fishingTracker = new FishingSessionTracker(
    this.serverResources.nodes.filter((n) => n.type === 'lake_fish').map((n) => n.id)
  );
  private chatHistory: ChatMessage[] = [];
  private officialResetEpoch: string | null = null;
  private officialResetExecutedAt: string | null = null;
  private farmLedger = new FarmPlotServerLedger();
  private landParcelService = new LandParcelService();
  private ranchLandService = new RanchLandService();
  private livestockService = new LivestockService();
  private livestockCareService = new LivestockCareService();
  private ranchEconomyService = new RanchEconomyService();
  private ranchBuildingService = new RanchBuildingService();
  private ranchAnimalSimulation = new RanchAnimalSimulation();
  private petService = new PetService();
  private lastRanchAnimalTickAt = 0;
  private lastRanchAnimalBroadcastAt = 0;
  private lastRanchAnimalPersistAt = 0;
  private lastRanchGameDayChecked = 0;
  private saveFoundation = new PlayerSaveFoundationService();
  private farmPlotWaterState: FarmPlotWaterStateMap = {};
  private farmCropTiles: FarmCropTilesMap = {};
  private wildlifeAuthority = new WildlifeAuthority(this.serverMap, this.serverResources.nodes);
  private lastClockBroadcastAt = 0;
  private lastClockPhaseKey = '';
  private lastWildlifeSyncAt = 0;

  // Admin & Moderation State
  private bannedUsers = new Map<string, BannedUserRecord>();
  private knownPlayers = new Map<string, KnownPlayerRecord>();
  private activeAnnouncement: ActiveAnnouncement | null = null;
  private recentErrors: ServerErrorEntry[] = [];
  private rateLimiter = new AdminRateLimiter();
  private startedAtMs = Date.now();
  private startedAtIso = new Date().toISOString();
  private testHooks?: GameRoomDOTestHooks;
  private voiceSignaling = new VoiceSignalingService();
  private playerVoicePrivacy = new Map<string, VoicePrivacySettings>();
  private mailboxService: MailboxService;
  private dailyRewardService: DailyLoginRewardService;
  private progressionService: DailyTaskAndLevelService;

  constructor(state: DurableObjectState, env: Env | StagingEnv, testHooks?: GameRoomDOTestHooks) {
    this.state = state;
    this.env = env;
    this.testHooks = testHooks;
    this.mailboxService = new MailboxService(this.state.storage, this.farmLedger);
    this.dailyRewardService = new DailyLoginRewardService(this.state.storage, this.farmLedger);
    this.progressionService = new DailyTaskAndLevelService(this.state.storage, this.farmLedger);

    // Load persisted world buildings, launch metadata, ban list, known players, farm plots, gold, inventories, clothing, and announcement
    this.state.blockConcurrencyWhile(async () => {
      const savedBuildings = (await this.state.storage.get<PlacedBuilding[]>('placedBuildings')) || [];
      this.placedBuildings = savedBuildings;
      const savedEpoch = await this.state.storage.get<string | null>('officialResetEpoch');
      this.officialResetEpoch = savedEpoch ?? null;
      const savedExecutedAt = await this.state.storage.get<string | null>('officialResetExecutedAt');
      this.officialResetExecutedAt = savedExecutedAt ?? null;

      const [
        savedPlotOwners,
        savedLandParcelOwners,
        savedRanchPlotOwners,
        savedRanchAnimals,
        savedRanchBuildings,
        savedRanchAnimalStates,
        savedRanchBreedingJobs,
        savedRanchCareState,
        savedRanchProductStorage,
        savedRanchEconomyLedgers,
        savedGoldBalances,
        savedInventories,
        savedOwnedClothing,
        savedSaveRevisions,
        savedFarmWaterState,
        savedFarmCropTiles,
        savedWaterBalances,
        savedHouseInteriors,
        savedPlayerPets,
        savedPetStates,
        savedPetCareState,
        savedPetFurnitureAssignments,
      ] = await Promise.all([
        this.state.storage.get<any>('farmPlotOwners'),
        this.state.storage.get<LandParcelsMap>('landParcelOwners'),
        this.state.storage.get<RanchPlotsMap>('ranchPlotOwners'),
        this.state.storage.get<RanchAnimalsMap>('ranchAnimals'),
        this.state.storage.get<RanchBuildingsMap>('ranchBuildings'),
        this.state.storage.get<RanchAnimalMotionMap>('ranchAnimalStates'),
        this.state.storage.get<RanchBreedingJobsMap>(RANCH_BREEDING_STORAGE_KEY),
        this.state.storage.get<RanchCareStateRecord>(RANCH_CARE_STATE_STORAGE_KEY),
        this.state.storage.get<RanchProductStorageMap>(RANCH_PRODUCT_STORAGE_KEY),
        this.state.storage.get<RanchEconomyLedgerMap>(RANCH_ECONOMY_LEDGER_KEY),
        this.state.storage.get<Record<string, number>>('playerGoldBalances'),
        this.state.storage.get<Record<string, any>>('playerInventories'),
        this.state.storage.get<Record<string, string[]>>('playerOwnedClothing'),
        this.state.storage.get<Record<string, number>>('playerSaveRevisions'),
        this.state.storage.get<any>('farmPlotWaterState'),
        this.state.storage.get<any>('farmCropTiles'),
        this.state.storage.get<Record<string, number>>('playerWaterBalances'),
        this.state.storage.get<Record<string, HouseInteriorRecord>>('houseInteriors'),
        this.state.storage.get<any>('playerPets'),
        this.state.storage.get<any>('petStates'),
        this.state.storage.get<any>('petCareState'),
        this.state.storage.get<any>('petFurnitureAssignments'),
      ]);
      this.houseInteriors = hydrateHouseInteriorsMap(savedHouseInteriors, this.placedBuildings);
      this.petService.hydrateFromStorage({
        playerPets: savedPlayerPets,
        petStates: savedPetStates,
        petCareState: savedPetCareState,
        petFurnitureAssignments: savedPetFurnitureAssignments,
      });
      this.farmLedger.hydrateFromStorage(
        savedPlotOwners,
        savedGoldBalances,
        savedInventories,
        savedOwnedClothing,
        savedWaterBalances
      );
      this.farmLedger.hydrateSaveRevisions(savedSaveRevisions);
      this.landParcelService.hydrateFromStorage(savedLandParcelOwners);
      this.ranchLandService.hydrateFromStorage(savedRanchPlotOwners);
      this.livestockService.hydrateFromStorage(savedRanchAnimals);
      this.livestockCareService.hydrateFromStorage(savedRanchBreedingJobs, savedRanchCareState);
      this.ranchEconomyService.hydrateFromStorage(savedRanchProductStorage, savedRanchEconomyLedgers);
      this.ranchBuildingService.hydrateFromStorage(savedRanchBuildings);
      this.ranchAnimalSimulation.hydrateFromStorage(savedRanchAnimalStates);
      this.ranchAnimalSimulation.syncEntities({
        animals: this.livestockService.getAllOwnedAnimals(),
        buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
        serverMap: this.serverMap,
        nowMs: Date.now(),
      });
      const bootParcels = this.landParcelService.reconcileWithBuildings(this.placedBuildings);
      if (bootParcels.changed) {
        await this.state.storage.put('landParcelOwners', bootParcels.landParcels);
      }
      this.farmPlotWaterState = normalizeFarmPlotWaterState(savedFarmWaterState);
      this.farmCropTiles = normalizeFarmCropTiles(savedFarmCropTiles);
      const bootClock = getServerWorldClockSnapshot();
      const bootWater = applyRainyDayWatering({
        owners: this.farmLedger.serializeOwners(),
        waterState: this.farmPlotWaterState,
        clock: bootClock,
      });
      if (bootWater.changed) {
        this.farmPlotWaterState = bootWater.nextState;
        await this.state.storage.put('farmPlotWaterState', this.farmPlotWaterState);
      }
      const bootCrops = reconcileAllCropsWithClock({
        crops: this.farmCropTiles,
        clock: bootClock,
      });
      if (bootCrops.changed) {
        this.farmCropTiles = bootCrops.nextCrops;
        await this.state.storage.put('farmCropTiles', this.farmCropTiles);
      }
      this.wildlifeAuthority.tick(Date.now(), bootClock, [], this.placedBuildings);

      const savedBans = (await this.state.storage.get<BannedUserRecord[]>('bannedUsers')) || [];
      if (Array.isArray(savedBans)) {
        for (const b of savedBans) {
          if (b && typeof b.uid === 'string' && b.uid.trim()) {
            this.bannedUsers.set(b.uid, b);
          }
        }
      }

      const savedKnown = (await this.state.storage.get<KnownPlayerRecord[]>('knownPlayers')) || [];
      if (Array.isArray(savedKnown)) {
        for (const k of savedKnown) {
          if (k && typeof k.uid === 'string' && k.uid.trim()) {
            this.knownPlayers.set(k.uid, k);
          }
        }
      }

      const savedAnnouncement = await this.state.storage.get<ActiveAnnouncement | null>('activeAnnouncement');
      this.activeAnnouncement = savedAnnouncement ?? null;

      // Apply idempotent Step 83 one-time Level 100 grants ONLY to the 3 verified UIDs
      await this.progressionService.applyOneTimeLevel100Grants();
    });

    // Background interval for resource respawns, world clock, rain watering, wildlife AI & night mushrooms
    setInterval(() => {
      this.checkResourceRespawns();
      this.tickWorldSystems();
    }, 1200);
  }

  private jsonResponse(body: any, status = 200, extraHeaders?: Record<string, string>): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        ...(extraHeaders || {}),
      },
    });
  }

  private async persistBannedUsers(): Promise<void> {
    await this.state.storage.put('bannedUsers', Array.from(this.bannedUsers.values()));
  }

  private async persistKnownPlayers(): Promise<void> {
    await this.state.storage.put('knownPlayers', Array.from(this.knownPlayers.values()));
  }

  private async persistEconomyStorage(economy?: EconomyPersistPayload): Promise<void> {
    const payload = economy || this.farmLedger.getEconomyPersistPayload();
    await Promise.all([
      this.state.storage.put('playerGoldBalances', payload.goldBalances),
      this.state.storage.put('playerInventories', payload.inventories),
      this.state.storage.put('playerOwnedClothing', payload.ownedClothing),
    ]);
  }

  private async applyServerGameplayProgress(params: {
    playerId: string;
    action: GameplayProgressActionType;
    amount?: number;
    itemId?: string;
    dedupKey?: string;
    nowMs?: number;
  }): Promise<void> {
    const outcome = await this.progressionService.recordGameplayAction({
      uid: params.playerId,
      action: params.action,
      amount: params.amount,
      itemId: params.itemId,
      dedupKey: params.dedupKey,
      nowMs: params.nowMs,
    });
    if (!outcome.ok || outcome.deduplicated) return;
    const onlinePlayer = this.players.get(params.playerId);
    if (onlinePlayer) {
      onlinePlayer.level = outcome.newLevel;
    }
    if (outcome.expGranted > 0 || outcome.tasksChanged || outcome.leveledUp) {
      this.sendToPlayer(params.playerId, {
        type: 's:progression_sync',
        payload: {
          progression: outcome.progression,
          dailyTasks: outcome.tasksState,
          expGained: outcome.expGranted,
          leveledUp: outcome.leveledUp,
          previousLevel: outcome.previousLevel,
        },
      });
    }
    if (outcome.leveledUp) {
      this.broadcast({
        type: 's:player_level_updated',
        payload: {
          playerId: params.playerId,
          level: outcome.newLevel,
          leveledUp: true,
        },
      });
    }
  }

  private async resolveAuthoritativeOwnerName(playerId: string): Promise<string> {
    const onlineName = this.players.get(playerId)?.playerName;
    if (onlineName && onlineName.trim()) {
      return sanitizeOwnerName(onlineName, 'Settler');
    }
    const knownName = this.knownPlayers.get(playerId)?.playerName;
    if (knownName && knownName.trim()) {
      return sanitizeOwnerName(knownName, 'Settler');
    }
    const savedRecord = await this.saveFoundation.getPlayerSave(this.state.storage, playerId);
    return sanitizeOwnerName(savedRecord?.player.name, 'Settler');
  }

  public getPlayerSaveStorageKey(uid: string): string {
    return getPlayerSaveStorageKey(uid);
  }

  public async getPlayerSaveRecord(uid: string): Promise<DOPlayerSaveRecord | null> {
    return this.saveFoundation.getPlayerSave(this.state.storage, uid);
  }

  public async getPlayerSaveMigrationStatus(uid: string): Promise<PlayerSaveMigrationStatusReport> {
    return this.saveFoundation.getMigrationStatus({
      storage: this.state.storage,
      uid,
      farmLedger: this.farmLedger,
      placedBuildings: this.placedBuildings,
      officialResetEpoch: this.officialResetEpoch,
    });
  }

  private resolveFirebaseTarget() {
    return resolveIsolatedServerFirebaseTarget(
      this.env as unknown as Record<string, unknown>,
      {
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      }
    );
  }

  public async prepareZeroLossPlayerSaveFoundation(params: {
    authenticatedUid: string | null | undefined;
    targetUid?: string | null;
    idToken: string | null | undefined;
    fallbackName?: string;
    fallbackGender?: 'male' | 'female';
    fetchImpl?: typeof fetch;
  }): Promise<PlayerMigrationResult> {
    const fbTarget = this.resolveFirebaseTarget();
    if (!fbTarget.ok) {
      return {
        ok: false,
        statusCode: fbTarget.statusCode,
        code: fbTarget.code,
        error: fbTarget.error,
        uid: typeof params.targetUid === 'string' ? params.targetUid : '',
        storageKey: '',
        didMigrate: false,
        alreadyMigrated: false,
        performedFirestoreReads: false,
        economyPreservedFromDO: false,
      };
    }

    return this.saveFoundation.migratePlayerFromFirestoreReadOnly({
      storage: this.state.storage,
      farmLedger: this.farmLedger,
      authenticatedUid: params.authenticatedUid,
      targetUid: params.targetUid,
      idToken: params.idToken,
      projectId: fbTarget.projectId,
      databaseId: fbTarget.databaseId,
      appEnv: fbTarget.isStaging ? 'staging' : 'production',
      env: this.env as unknown as Record<string, unknown>,
      fallbackName: params.fallbackName,
      fallbackGender: params.fallbackGender,
      fetchImpl: params.fetchImpl || this.testHooks?.fetchImpl,
      persistEconomy: () => this.persistEconomyStorage(),
    });
  }

  public resolveCutoverMode(): SaveCutoverMode {
    return resolveSaveCutoverMode(this.env as unknown as Record<string, unknown>);
  }

  private disconnectPlayerSockets(
    targetUid: string,
    closeCode: number,
    closeReason: string,
    finalMessage?: ServerMessage
  ): boolean {
    let disconnected = false;
    for (const [socket, pid] of Array.from(this.sockets.entries())) {
      if (pid === targetUid) {
        disconnected = true;
        this.sockets.delete(socket);
        this.socketIsOwner.delete(socket);
        if (finalMessage) {
          try {
            socket.send(JSON.stringify(finalMessage));
          } catch {}
        }
        try {
          socket.close(closeCode, closeReason);
        } catch {}
      }
    }
    const prevPlayer = this.players.get(targetUid);
    this.lastJumpAt.delete(targetUid);
    this.releasePlayerBenchSeat(targetUid, true);
    this.deliverVoiceMessages(this.voiceSignaling.handlePlayerDisconnect(targetUid));
    if (this.players.delete(targetUid)) {
      disconnected = true;
      if (markKnownPlayerDisconnected(this.knownPlayers, targetUid, prevPlayer, Date.now())) {
        void this.persistKnownPlayers();
      }
      this.broadcast({
        type: 's:player_left',
        payload: {
          playerId: targetUid,
          playerCount: this.players.size,
        },
      });
      this.broadcastOwnerActivityUpdate();
    }
    return disconnected;
  }

  private broadcastOwnerActivityUpdate(excludeWs?: any): void {
    const list = buildOwnerPlayerActivityList({
      onlinePlayers: this.players,
      knownPlayers: this.knownPlayers,
      isVerifiedOwner: true,
    });
    if (!list) return;
    const payload = JSON.stringify({
      type: 's:owner_player_activity',
      payload: {
        players: list,
        updatedAt: Date.now(),
      },
    } satisfies ServerMessage);
    for (const [sock] of this.sockets.entries()) {
      if (sock !== excludeWs && this.socketIsOwner.get(sock) === true) {
        try {
          sock.send(payload);
        } catch {}
      }
    }
  }

  private async verifyAuthenticatedUser(
    request: Request
  ): Promise<
    | { ok: true; uid: string; idToken: string; email?: string; isOwner: boolean }
    | { ok: false; response: Response }
  > {
    const authHeader = request.headers.get('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      return {
        ok: false,
        response: this.jsonResponse({ ok: false, error: 'Missing Authorization Bearer token.' }, 401),
      };
    }

    const fbTarget = this.resolveFirebaseTarget();
    if (!fbTarget.ok) {
      return {
        ok: false,
        response: this.jsonResponse(
          { ok: false, code: fbTarget.code, error: fbTarget.error, fallbackAllowed: false },
          fbTarget.statusCode
        ),
      };
    }

    const idToken = match[1].trim();
    const projectId = fbTarget.projectId;
    const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
    const result = await verifyFn(idToken, projectId);
    if (!result.valid || !result.claims) {
      return {
        ok: false,
        response: this.jsonResponse({ ok: false, error: result.error || 'Invalid Firebase ID token.' }, 401),
      };
    }

    const stagingGate = checkStagingAccess({
      env: this.env as unknown as Record<string, unknown>,
      uid: result.claims.uid,
      email: result.claims.email,
      emailVerified: result.claims.email_verified,
    });
    if (!stagingGate.allowed) {
      return {
        ok: false,
        response: this.jsonResponse(
          {
            ok: false,
            code: stagingGate.code,
            error: stagingGate.error,
            fallbackAllowed: false,
          },
          stagingGate.statusCode
        ),
      };
    }

    return {
      ok: true,
      uid: result.claims.uid,
      idToken,
      email: result.claims.email,
      isOwner: isVerifiedOwnerClaims(result.claims),
    };
  }

  private async verifyAdminRequest(
    request: Request,
    actionType: 'read' | 'write' = 'read'
  ): Promise<{ ok: true; uid: string; email: string } | { ok: false; response: Response }> {
    const authHeader = request.headers.get('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      return {
        ok: false,
        response: this.jsonResponse({ ok: false, error: 'Missing Authorization Bearer token.' }, 401),
      };
    }

    const fbTarget = this.resolveFirebaseTarget();
    if (!fbTarget.ok) {
      return {
        ok: false,
        response: this.jsonResponse(
          { ok: false, code: fbTarget.code, error: fbTarget.error },
          fbTarget.statusCode
        ),
      };
    }

    const projectId = fbTarget.projectId;
    const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
    const result = await verifyFn(match[1].trim(), projectId);
    if (!result.valid || !result.claims) {
      return {
        ok: false,
        response: this.jsonResponse({ ok: false, error: result.error || 'Invalid Firebase ID token.' }, 401),
      };
    }

    const stagingGate = checkStagingAccess({
      env: this.env as unknown as Record<string, unknown>,
      uid: result.claims.uid,
      email: result.claims.email,
      emailVerified: result.claims.email_verified,
    });
    if (!stagingGate.allowed) {
      return {
        ok: false,
        response: this.jsonResponse(
          {
            ok: false,
            code: stagingGate.code,
            error: stagingGate.error,
          },
          stagingGate.statusCode
        ),
      };
    }

    if (!isVerifiedOwnerClaims(result.claims)) {
      return {
        ok: false,
        response: this.jsonResponse(
          { ok: false, error: 'Forbidden: Only the verified Project Owner can access admin controls.' },
          403
        ),
      };
    }

    const maxRequests = actionType === 'write' ? 30 : 90;
    const rate = this.rateLimiter.check(`admin:${result.claims.uid}:${actionType}`, maxRequests, 60000);
    if (!rate.allowed) {
      return {
        ok: false,
        response: this.jsonResponse(
          { ok: false, error: 'Too many admin requests. Please wait a moment and try again.' },
          429,
          { 'Retry-After': String(rate.retryAfterSeconds) }
        ),
      };
    }

    return {
      ok: true,
      uid: result.claims.uid,
      email: (result.claims.email || PROJECT_OWNER_EMAIL).toLowerCase().trim(),
    };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/player/load') {
      const loadCors = buildAuthenticatedSaveCorsHeaders(
        request.headers.get('Origin'),
        url.origin
      );
      const respondLoad = (body: any, status = 200, extra?: Record<string, string>) =>
        new Response(JSON.stringify(body), {
          status,
          headers: {
            'Content-Type': 'application/json',
            ...loadCors,
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            ...(extra || {}),
          },
        });

      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: { ...loadCors, 'Access-Control-Allow-Methods': 'GET, OPTIONS' },
        });
      }
      if (request.method !== 'GET') {
        return respondLoad({ ok: false, error: 'Method not allowed.' }, 405);
      }

      const authHeader = request.headers.get('Authorization') || '';
      const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!tokenMatch || !tokenMatch[1]) {
        return respondLoad(
          { ok: false, code: 'AUTH_REQUIRED', error: 'Missing Authorization Bearer token.', fallbackAllowed: false },
          401
        );
      }

      const fbTarget = this.resolveFirebaseTarget();
      if (!fbTarget.ok) {
        return respondLoad(
          {
            ok: false,
            mode: this.resolveCutoverMode(),
            code: fbTarget.code,
            error: fbTarget.error,
            fallbackAllowed: false,
          },
          fbTarget.statusCode
        );
      }

      const idToken = tokenMatch[1].trim();
      const projectId = fbTarget.projectId;
      const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
      const tokenResult = await verifyFn(idToken, projectId);
      if (!tokenResult.valid || !tokenResult.claims) {
        return respondLoad(
          {
            ok: false,
            code: 'AUTH_FAILED',
            error: tokenResult.error || 'Invalid or expired Firebase ID token.',
            fallbackAllowed: false,
          },
          401
        );
      }

      const verifiedUid = tokenResult.claims.uid;
      const stagingGate = checkStagingAccess({
        env: this.env as unknown as Record<string, unknown>,
        uid: verifiedUid,
        email: tokenResult.claims.email,
        emailVerified: tokenResult.claims.email_verified,
      });
      if (!stagingGate.allowed) {
        return respondLoad(
          {
            ok: false,
            mode: this.resolveCutoverMode(),
            code: stagingGate.code,
            error: stagingGate.error,
            fallbackAllowed: false,
          },
          stagingGate.statusCode
        );
      }

      const requestedUid = url.searchParams.get('uid');
      const uidAccess = validateAuthenticatedUidAccess({
        authenticatedUid: verifiedUid,
        targetUid: requestedUid,
      });
      if (!uidAccess.ok) {
        return respondLoad(
          { ok: false, code: uidAccess.code, error: uidAccess.error, fallbackAllowed: false },
          uidAccess.statusCode
        );
      }

      const rate = this.rateLimiter.check(`player_load:${verifiedUid}`, 60, 60000);
      if (!rate.allowed) {
        return respondLoad(
          {
            ok: false,
            code: 'RATE_LIMITED',
            error: 'Too many load requests. Please wait a moment.',
            fallbackAllowed: true,
          },
          429,
          { 'Retry-After': String(rate.retryAfterSeconds) }
        );
      }

      const cutoverMode = this.resolveCutoverMode();
      const loadRes = await this.saveFoundation.loadOrMigratePlayerSave({
        storage: this.state.storage,
        farmLedger: this.farmLedger,
        authenticatedUid: verifiedUid,
        targetUid: requestedUid,
        idToken,
        mode: cutoverMode,
        projectId,
        databaseId: fbTarget.databaseId,
        appEnv: fbTarget.isStaging ? 'staging' : 'production',
        env: this.env as unknown as Record<string, unknown>,
        fallbackName: this.players.get(verifiedUid)?.playerName || tokenResult.claims.name,
        fetchImpl: this.testHooks?.fetchImpl,
        persistEconomy: () => this.persistEconomyStorage(),
      });

      if (loadRes.fallbackToLegacy) {
        return respondLoad(
          {
            ok: true,
            mode: 'legacy_firestore',
            fallbackToLegacy: true,
            officialResetEpoch: this.officialResetEpoch,
          },
          200
        );
      }

      if (!loadRes.ok) {
        return respondLoad(
          {
            ok: false,
            mode: loadRes.mode,
            code: loadRes.code,
            error: loadRes.error,
            fallbackAllowed: Boolean(loadRes.fallbackAllowed),
          },
          loadRes.statusCode
        );
      }

      if (loadRes.needsCharacterCreation || !loadRes.record) {
        return respondLoad(
          {
            ok: true,
            mode: loadRes.mode,
            exists: false,
            needsCharacterCreation: true,
            performedFirestoreReads: loadRes.performedFirestoreReads,
            officialResetEpoch: this.officialResetEpoch,
          },
          200
        );
      }

      // Ensure starter economy exists if a DO player_save record had somehow unverified economy
      if (!this.farmLedger.isEconomyFullyVerified(verifiedUid)) {
        const seeded = this.farmLedger.seedAuthoritativeEconomy(
          verifiedUid,
          {
            gold: 25,
            inventorySlots: createStarterInventorySlots(),
            ownedClothing: [],
          },
          true
        );
        if (seeded.seededGold || seeded.seededInventory || seeded.seededClothing) {
          await this.persistEconomyStorage();
        }
      }

      const step84LoadRes = await this.saveFoundation.applyStep84CharacterTransitionIfNeeded(
        this.state.storage,
        loadRes.record.uid
      );
      const hydratedRecord = step84LoadRes.record || loadRes.record;

      const bundle = buildHydratedClientBundleFromDO({
        record: hydratedRecord,
        farmLedger: this.farmLedger,
        placedBuildings: this.placedBuildings,
      });

      return respondLoad(
        {
          ok: true,
          mode: loadRes.mode,
          exists: true,
          source: loadRes.source,
          didMigrate: loadRes.didMigrate,
          performedFirestoreReads: loadRes.performedFirestoreReads,
          economyPreservedFromDO: loadRes.economyPreservedFromDO,
          storageKey: loadRes.storageKey,
          saveRevision: hydratedRecord.saveRevision,
          step84TransitionUnequipped: Boolean(step84LoadRes.transitionedNow),
          officialResetEpoch: this.officialResetEpoch,
          profile: bundle.profile,
          gameState: bundle.gameState,
          authoritativeEconomy: bundle.authoritativeEconomy,
        },
        200
      );
    }

    if (url.pathname === '/api/player/init') {
      const initCors = buildAuthenticatedSaveCorsHeaders(
        request.headers.get('Origin'),
        url.origin
      );
      const respondInit = (body: any, status = 200) =>
        new Response(JSON.stringify(body), {
          status,
          headers: {
            'Content-Type': 'application/json',
            ...initCors,
          },
        });

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: initCors });
      }
      if (request.method !== 'POST') {
        return respondInit({ ok: false, error: 'Method not allowed.' }, 405);
      }

      const authHeader = request.headers.get('Authorization') || '';
      const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!tokenMatch || !tokenMatch[1]) {
        return respondInit({ ok: false, code: 'AUTH_REQUIRED', error: 'Unauthorized.' }, 401);
      }

      const fbTarget = this.resolveFirebaseTarget();
      if (!fbTarget.ok) {
        return respondInit(
          { ok: false, code: fbTarget.code, error: fbTarget.error, fallbackAllowed: false },
          fbTarget.statusCode
        );
      }

      const projectId = fbTarget.projectId;
      const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
      const tokenResult = await verifyFn(tokenMatch[1].trim(), projectId);
      if (!tokenResult.valid || !tokenResult.claims) {
        return respondInit({ ok: false, code: 'AUTH_FAILED', error: 'Invalid Firebase ID token.' }, 401);
      }

      const verifiedUid = tokenResult.claims.uid;
      const stagingGate = checkStagingAccess({
        env: this.env as unknown as Record<string, unknown>,
        uid: verifiedUid,
        email: tokenResult.claims.email,
        emailVerified: tokenResult.claims.email_verified,
      });
      if (!stagingGate.allowed) {
        return respondInit(
          {
            ok: false,
            code: stagingGate.code,
            error: stagingGate.error,
            fallbackAllowed: false,
          },
          stagingGate.statusCode
        );
      }

      let body: any = null;
      try {
        body = await request.json();
      } catch {
        return respondInit({ ok: false, code: 'INVALID_JSON', error: 'Invalid JSON body.' }, 400);
      }

      const claimedUid =
        typeof body?.uid === 'string' && body.uid.trim() ? body.uid.trim() : undefined;
      const uidAccess = validateAuthenticatedUidAccess({
        authenticatedUid: verifiedUid,
        targetUid: claimedUid,
      });
      if (!uidAccess.ok) {
        return respondInit({ ok: false, code: uidAccess.code, error: uidAccess.error }, uidAccess.statusCode);
      }

      const playerName = typeof body?.playerName === 'string' ? body.playerName.trim() : '';
      if (playerName.length < 3 || playerName.length > 16) {
        return respondInit(
          { ok: false, code: 'INVALID_NAME', error: 'Player Name must be between 3 and 16 characters.' },
          400
        );
      }

      const initRes = await this.saveFoundation.initializeNewPlayerSaveToDO({
        storage: this.state.storage,
        farmLedger: this.farmLedger,
        authenticatedUid: verifiedUid,
        playerName,
        gender: body?.gender,
        skinTone: body?.skinTone,
        faceShape: body?.faceShape,
        hairStyle: body?.hairStyle,
        hairColor: body?.hairColor,
        officialResetEpoch: this.officialResetEpoch,
        persistEconomy: () => this.persistEconomyStorage(),
      });

      if (!initRes.ok || !initRes.record) {
        return respondInit(
          { ok: false, code: initRes.code || 'DO_INIT_FAILED', error: initRes.error },
          initRes.statusCode || 500
        );
      }

      const bundle = buildHydratedClientBundleFromDO({
        record: initRes.record,
        farmLedger: this.farmLedger,
        placedBuildings: this.placedBuildings,
      });

      return respondInit(
        {
          ok: true,
          mode: this.resolveCutoverMode(),
          storageKey: initRes.storageKey,
          saveRevision: initRes.saveRevision,
          lastSavedAt: initRes.lastSavedAt,
          profile: bundle.profile,
          gameState: bundle.gameState,
          authoritativeEconomy: bundle.authoritativeEconomy,
        },
        200
      );
    }

    if (url.pathname === '/api/player/save') {
      const saveCorsHeaders = buildAuthenticatedSaveCorsHeaders(
        request.headers.get('Origin'),
        url.origin
      );
      const saveJson = (body: any, status = 200, extra?: Record<string, string>) =>
        new Response(JSON.stringify(body), {
          status,
          headers: {
            'Content-Type': 'application/json',
            ...saveCorsHeaders,
            ...(extra || {}),
          },
        });

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: saveCorsHeaders });
      }
      if (request.method !== 'POST') {
        return saveJson({ ok: false, error: 'Method not allowed.' }, 405);
      }

      const authHeader = request.headers.get('Authorization') || '';
      const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
      if (!tokenMatch || !tokenMatch[1]) {
        return saveJson(
          { ok: false, code: 'AUTH_REQUIRED', error: 'Missing Authorization Bearer token.' },
          401
        );
      }

      const fbTarget = this.resolveFirebaseTarget();
      if (!fbTarget.ok) {
        return saveJson(
          {
            ok: false,
            code: fbTarget.code,
            error: fbTarget.error,
            fallbackAllowed: false,
          },
          fbTarget.statusCode
        );
      }

      const idToken = tokenMatch[1].trim();
      const projectId = fbTarget.projectId;
      const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
      const tokenResult = await verifyFn(idToken, projectId);
      if (!tokenResult.valid || !tokenResult.claims) {
        return saveJson(
          {
            ok: false,
            code: 'AUTH_FAILED',
            error: tokenResult.error || 'Invalid or expired Firebase ID token.',
          },
          401
        );
      }

      const verifiedUid = tokenResult.claims.uid;
      const stagingGate = checkStagingAccess({
        env: this.env as unknown as Record<string, unknown>,
        uid: verifiedUid,
        email: tokenResult.claims.email,
        emailVerified: tokenResult.claims.email_verified,
      });
      if (!stagingGate.allowed) {
        return saveJson(
          {
            ok: false,
            code: stagingGate.code,
            error: stagingGate.error,
            fallbackAllowed: false,
          },
          stagingGate.statusCode
        );
      }

      const rate = this.rateLimiter.check(`player_save:${verifiedUid}`, 90, 60000);
      if (!rate.allowed) {
        return saveJson(
          {
            ok: false,
            code: 'RATE_LIMITED',
            error: 'Cloud save requests are too frequent. Please wait a moment.',
          },
          429,
          { 'Retry-After': String(rate.retryAfterSeconds) }
        );
      }

      const contentLengthHeader = request.headers.get('Content-Length');
      if (contentLengthHeader) {
        const len = parseInt(contentLengthHeader, 10);
        if (Number.isFinite(len) && len > MAX_PLAYER_SAVE_BYTES) {
          return saveJson(
            { ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'Save payload exceeds 512KB limit.' },
            413
          );
        }
      }

      let rawBody: unknown;
      try {
        const rawText = await request.text();
        if (new TextEncoder().encode(rawText).length > MAX_PLAYER_SAVE_BYTES) {
          return saveJson(
            { ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'Save payload exceeds 512KB limit.' },
            413
          );
        }
        rawBody = JSON.parse(rawText);
      } catch {
        return saveJson(
          { ok: false, code: 'INVALID_JSON', error: 'Invalid JSON request body.' },
          400
        );
      }

      if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
        return saveJson(
          { ok: false, code: 'INVALID_PAYLOAD', error: 'Save payload must be a JSON object.' },
          400
        );
      }

      const cutoverMode = this.resolveCutoverMode();
      if (cutoverMode === 'legacy_firestore') {
        const saveResult = await this.farmLedger.executeAuthoritativePlayerSave({
          uid: verifiedUid,
          rawBody,
          serverPlacedBuildings: this.placedBuildings,
          fallbackPlayerName:
            this.players.get(verifiedUid)?.playerName || tokenResult.claims.name || 'Settler',
          ensureEconomySeeded: async () => {
            const seedRes = await fetchVerifiedFirestorePlayerEconomy({
              uid: verifiedUid,
              idToken,
              projectId,
              databaseId: fbTarget.databaseId,
              appEnv: fbTarget.isStaging ? 'staging' : 'production',
              env: this.env as unknown as Record<string, unknown>,
              fetchImpl: this.testHooks?.fetchImpl,
            });
            const seeded = this.farmLedger.seedAuthoritativeEconomy(
              verifiedUid,
              {
                gold: seedRes.gold,
                inventorySlots: seedRes.inventorySlots,
                ownedClothing: seedRes.ownedClothing,
              },
              seedRes.ok
            );
            if (seeded.seededGold || seeded.seededInventory || seeded.seededClothing) {
              await this.persistEconomyStorage();
            }
          },
          commitToFirestore: (docs) =>
            commitPlayerAndWorldStateToFirestore({
              uid: verifiedUid,
              docs,
              appEnv: fbTarget.isStaging ? 'staging' : 'production',
              env: {
                ...(this.env as unknown as Record<string, string | undefined>),
                FIREBASE_PROJECT_ID: projectId,
                FIREBASE_DATABASE_ID: fbTarget.databaseId,
              },
              userIdToken: idToken,
              fetchImpl: this.testHooks?.fetchImpl,
            }),
          persistSaveRevisions: async (revisions) => {
            await this.state.storage.put('playerSaveRevisions', revisions);
          },
        });

        return saveJson(
          {
            ok: saveResult.ok,
            mode: 'legacy_firestore',
            saveRevision: saveResult.saveRevision,
            lastSavedAt: saveResult.lastSavedAt,
            ...(saveResult.deduplicated ? { deduplicated: true } : {}),
            ...(saveResult.stale ? { stale: true } : {}),
            ...(saveResult.code ? { code: saveResult.code } : {}),
            ...(saveResult.error ? { error: saveResult.error } : {}),
            ...(saveResult.authoritativeEconomy
              ? { authoritativeEconomy: saveResult.authoritativeEconomy }
              : {}),
          },
          saveResult.statusCode
        );
      }

      // Phase 2 — DO Save (Primary):
      const body = rawBody as Record<string, unknown>;
      const claimedUid =
        typeof body.uid === 'string' && body.uid.trim()
          ? body.uid.trim()
          : typeof body.playerId === 'string' && body.playerId.trim()
          ? body.playerId.trim()
          : undefined;
      const uidAccess = validateAuthenticatedUidAccess({
        authenticatedUid: verifiedUid,
        targetUid: claimedUid,
      });
      if (!uidAccess.ok) {
        return saveJson({ ok: false, code: uidAccess.code, error: uidAccess.error }, uidAccess.statusCode);
      }

      // If DO doesn't hold player_save:${uid} yet, perform zero-loss Read-Only migration BEFORE applying client save
      // so legacy Firestore data and DO economy are preserved before writing.
      const existingDORecord = await this.saveFoundation.getPlayerSave(this.state.storage, verifiedUid);
      if (!existingDORecord) {
        const preMigrate = await this.saveFoundation.loadOrMigratePlayerSave({
          storage: this.state.storage,
          farmLedger: this.farmLedger,
          authenticatedUid: verifiedUid,
          idToken,
          mode: 'do_primary',
          projectId,
          databaseId: fbTarget.databaseId,
          appEnv: fbTarget.isStaging ? 'staging' : 'production',
          env: this.env as unknown as Record<string, unknown>,
          fallbackName:
            typeof body.playerName === 'string'
              ? body.playerName
              : this.players.get(verifiedUid)?.playerName || tokenResult.claims.name,
          fallbackGender: body.gender === 'female' ? 'female' : 'male',
          fetchImpl: this.testHooks?.fetchImpl,
          persistEconomy: () => this.persistEconomyStorage(),
        });
        if (!preMigrate.ok) {
          return saveJson(
            {
              ok: false,
              mode: 'do_primary',
              code: preMigrate.code || 'MIGRATION_FAILED',
              error: preMigrate.error || 'Failed to verify legacy save before DO write; legacy data preserved.',
              fallbackAllowed: Boolean(preMigrate.fallbackAllowed),
            },
            preMigrate.statusCode
          );
        }
      }

      // Ensure verified DO economy exists without overwriting pre-existing DO values
      if (!this.farmLedger.isEconomyFullyVerified(verifiedUid)) {
        const seeded = this.farmLedger.seedAuthoritativeEconomy(
          verifiedUid,
          {
            gold: 25,
            inventorySlots: createStarterInventorySlots(),
            ownedClothing: [],
          },
          true
        );
        if (seeded.seededGold || seeded.seededInventory || seeded.seededClothing) {
          await this.persistEconomyStorage();
        }
      }

      const eqRaw =
        body.equipment && typeof body.equipment === 'object' && !Array.isArray(body.equipment)
          ? (body.equipment as Record<string, unknown>)
          : {};
      const statsRaw =
        body.playerStats && typeof body.playerStats === 'object' && !Array.isArray(body.playerStats)
          ? (body.playerStats as Record<string, unknown>)
          : undefined;
      const wcRaw =
        body.playerWorldChanges &&
        typeof body.playerWorldChanges === 'object' &&
        !Array.isArray(body.playerWorldChanges)
          ? (body.playerWorldChanges as Record<string, unknown>)
          : undefined;

      if (
        body.clientTimestamp !== undefined &&
        (typeof body.clientTimestamp !== 'number' ||
          !Number.isFinite(body.clientTimestamp) ||
          body.clientTimestamp <= 0)
      ) {
        return saveJson(
          { ok: false, code: 'INVALID_TIMESTAMP', error: 'Invalid clientTimestamp.' },
          400
        );
      }

      const expectedRevRaw = body.expectedRevision;
      const expectedRevision =
        typeof expectedRevRaw === 'number' && Number.isInteger(expectedRevRaw) && expectedRevRaw >= 0
          ? expectedRevRaw
          : undefined;

      const step84PreSave = await this.saveFoundation.applyStep84CharacterTransitionIfNeeded(
        this.state.storage,
        verifiedUid
      );

      const doSaveRes = await this.saveFoundation.savePlayerRecordToDO({
        storage: this.state.storage,
        farmLedger: this.farmLedger,
        authenticatedUid: verifiedUid,
        input: {
          uid: claimedUid,
          saveId: typeof body.saveId === 'string' ? body.saveId : undefined,
          expectedRevision,
          clientTimestamp:
            typeof body.clientTimestamp === 'number' ? Math.floor(body.clientTimestamp) : undefined,
          currentZone: typeof body.currentZone === 'string' ? body.currentZone : undefined,
          playerName: typeof body.playerName === 'string' ? body.playerName : undefined,
          gender: body.gender === 'female' ? 'female' : body.gender === 'male' ? 'male' : undefined,
          skinTone: typeof body.skinTone === 'string' ? body.skinTone : undefined,
          faceShape: typeof body.faceShape === 'string' ? body.faceShape : undefined,
          hairStyle: typeof body.hairStyle === 'string' ? body.hairStyle : undefined,
          hairColor: typeof body.hairColor === 'string' ? body.hairColor : undefined,
          positionX: typeof body.positionX === 'number' ? body.positionX : undefined,
          positionY: typeof body.positionY === 'number' ? body.positionY : undefined,
          facingDirection: eqRaw.facingDirection as any,
          currentTool:
            eqRaw.currentTool === null
              ? null
              : typeof eqRaw.currentTool === 'string'
              ? eqRaw.currentTool
              : undefined,
          equippedClothing: step84PreSave.transitionedNow ? {} : (eqRaw.equippedClothing as any),
          voicePrivacy:
            body.voicePrivacy !== undefined
              ? normalizeVoicePrivacySettings(body.voicePrivacy)
              : undefined,
          playerStats: statsRaw as any,
          playerWorldChanges: wcRaw
            ? {
                tutorialCompleted:
                  wcRaw.tutorialCompleted !== undefined ? Boolean(wcRaw.tutorialCompleted) : undefined,
                discoveredZones: Array.isArray(wcRaw.discoveredZones)
                  ? (wcRaw.discoveredZones as string[])
                  : undefined,
                resetEpoch: typeof wcRaw.resetEpoch === 'string' ? wcRaw.resetEpoch : undefined,
              }
            : undefined,
        },
      });
      if (doSaveRes.ok && doSaveRes.record?.player.voicePrivacy) {
        this.playerVoicePrivacy.set(
          verifiedUid,
          normalizeVoicePrivacySettings(doSaveRes.record.player.voicePrivacy)
        );
        this.syncAndBroadcastPlayerVoiceStatus(verifiedUid);
      }

      const authoritativeEconomy = this.farmLedger.getAuthoritativeEconomySnapshot(verifiedUid);

      return saveJson(
        {
          ok: doSaveRes.ok,
          mode: 'do_primary',
          storageKey: doSaveRes.storageKey,
          saveRevision: doSaveRes.saveRevision,
          lastSavedAt: doSaveRes.lastSavedAt,
          ...(doSaveRes.deduplicated ? { deduplicated: true } : {}),
          ...(doSaveRes.stale ? { stale: true } : {}),
          ...(doSaveRes.code ? { code: doSaveRes.code } : {}),
          ...(doSaveRes.error ? { error: doSaveRes.error } : {}),
          authoritativeEconomy,
        },
        doSaveRes.statusCode
      );
    }

    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          },
        });
      }

      if (url.pathname === '/api/session/check' && request.method === 'GET') {
        const authCheck = await this.verifyAuthenticatedUser(request);
        if (!authCheck.ok) return authCheck.response;

        const rate = this.rateLimiter.check(`session:${authCheck.uid}`, 60, 60000);
        if (!rate.allowed) {
          return this.jsonResponse(
            { ok: false, error: 'Rate limit exceeded.' },
            429,
            { 'Retry-After': String(rate.retryAfterSeconds) }
          );
        }

        const ban = authCheck.isOwner ? undefined : this.bannedUsers.get(authCheck.uid);
        const payload: SessionCheckResponse = {
          ok: true,
          uid: authCheck.uid,
          banned: Boolean(ban),
          banReason: ban?.reason || null,
          bannedAt: ban?.bannedAt || null,
          announcement: this.activeAnnouncement,
          isOwner: authCheck.isOwner,
        };
        return this.jsonResponse(payload);
      }

      if (url.pathname === '/api/launch-status' && request.method === 'GET') {
        return this.jsonResponse({
          ok: true,
          officialResetEpoch: this.officialResetEpoch,
          officialResetExecutedAt: this.officialResetExecutedAt,
          buildingCount: this.placedBuildings.length,
        });
      }

      if (url.pathname === '/api/player/rename') {
        const renameCors = buildAuthenticatedSaveCorsHeaders(
          request.headers.get('Origin'),
          url.origin
        );
        const respondRename = (body: any, status = 200, extra?: Record<string, string>) =>
          new Response(JSON.stringify(body), {
            status,
            headers: {
              'Content-Type': 'application/json',
              ...renameCors,
              ...(extra || {}),
            },
          });

        if (request.method === 'OPTIONS') {
          return new Response(null, {
            status: 204,
            headers: { ...renameCors, 'Access-Control-Allow-Methods': 'POST, OPTIONS' },
          });
        }
        if (request.method !== 'POST') {
          return respondRename({ ok: false, error: 'Method not allowed.' }, 405);
        }

        const authHeader = request.headers.get('Authorization') || '';
        const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
        if (!tokenMatch || !tokenMatch[1]) {
          return respondRename({ ok: false, code: 'AUTH_REQUIRED', error: 'Unauthorized.' }, 401);
        }

        const fbTarget = this.resolveFirebaseTarget();
        if (!fbTarget.ok) {
          return respondRename({ ok: false, code: fbTarget.code, error: fbTarget.error }, fbTarget.statusCode);
        }

        const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
        const tokenResult = await verifyFn(tokenMatch[1].trim(), fbTarget.projectId);
        if (!tokenResult.valid || !tokenResult.claims) {
          return respondRename({ ok: false, code: 'AUTH_FAILED', error: 'Invalid Firebase ID token.' }, 401);
        }

        const verifiedUid = tokenResult.claims.uid;
        const stagingGate = checkStagingAccess({
          env: this.env as unknown as Record<string, unknown>,
          uid: verifiedUid,
          email: tokenResult.claims.email,
          emailVerified: tokenResult.claims.email_verified,
        });
        if (!stagingGate.allowed) {
          return respondRename({ ok: false, code: stagingGate.code, error: stagingGate.error }, stagingGate.statusCode);
        }

        const rate = this.rateLimiter.check(`player_rename:${verifiedUid}`, 15, 60000);
        if (!rate.allowed) {
          return respondRename(
            { ok: false, code: 'RATE_LIMITED', error: 'အမည်ပြောင်းလဲမှု ကြိမ်နှုန်း များနေပါသည်။ ခဏစောင့်ပါ။' },
            429,
            { 'Retry-After': String(rate.retryAfterSeconds) }
          );
        }

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return respondRename({ ok: false, code: 'INVALID_JSON', error: 'Invalid JSON request body.' }, 400);
        }

        const claimedUid =
          typeof body?.uid === 'string' && body.uid.trim() ? body.uid.trim() : undefined;
        const onlinePeer = this.players.get(verifiedUid);
        const renameRes = await this.saveFoundation.renamePlayerInDO({
          storage: this.state.storage,
          farmLedger: this.farmLedger,
          authenticatedUid: verifiedUid,
          targetUid: claimedUid,
          newName: body?.newName,
          fallbackPlayer: onlinePeer
            ? {
                name: onlinePeer.playerName,
                gender: onlinePeer.gender,
                positionX: onlinePeer.positionX,
                positionY: onlinePeer.positionY,
                equippedClothing: onlinePeer.equippedClothing,
              }
            : undefined,
        });

        if (renameRes.ok && renameRes.playerName) {
          if (onlinePeer) {
            onlinePeer.playerName = renameRes.playerName;
            onlinePeer.lastUpdate = Date.now();
          }
          const knownChanged = upsertKnownPlayerRecord(this.knownPlayers, {
            uid: verifiedUid,
            playerName: renameRes.playerName,
            gender: onlinePeer?.gender || renameRes.record?.player.gender || 'male',
            lastSeenAt: Date.now(),
          });
          if (knownChanged) {
            void this.persistKnownPlayers();
          }
          let buildingsUpdated = false;
          for (const b of this.placedBuildings) {
            if (b.ownerId === verifiedUid && b.placedBy !== renameRes.playerName) {
              b.placedBy = renameRes.playerName;
              buildingsUpdated = true;
            }
          }
          if (buildingsUpdated) {
            void this.state.storage.put('placedBuildings', this.placedBuildings);
          }
          this.broadcast({
            type: 's:player_renamed',
            payload: {
              playerId: verifiedUid,
              playerName: renameRes.playerName,
              lastNameChangedAt: renameRes.lastNameChangedAt ?? null,
            },
          });
        }

        return respondRename(
          {
            ok: renameRes.ok,
            ...(renameRes.playerName ? { playerName: renameRes.playerName } : {}),
            ...(renameRes.lastNameChangedAt !== undefined
              ? { lastNameChangedAt: renameRes.lastNameChangedAt }
              : {}),
            ...(renameRes.nextEligibleAt !== undefined
              ? { nextEligibleAt: renameRes.nextEligibleAt }
              : {}),
            ...(renameRes.remainingDays !== undefined
              ? { remainingDays: renameRes.remainingDays }
              : {}),
            ...(renameRes.saveRevision !== undefined
              ? { saveRevision: renameRes.saveRevision }
              : {}),
            ...(renameRes.code ? { code: renameRes.code } : {}),
            ...(renameRes.error ? { error: renameRes.error } : {}),
          },
          renameRes.statusCode
        );
      }

      if (url.pathname === '/api/player/public-profile') {
        const pubCors = buildAuthenticatedSaveCorsHeaders(
          request.headers.get('Origin'),
          url.origin
        );
        const respondPublic = (body: any, status = 200, extra?: Record<string, string>) =>
          new Response(JSON.stringify(body), {
            status,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
              ...pubCors,
              ...(extra || {}),
            },
          });

        if (request.method === 'OPTIONS') {
          return new Response(null, {
            status: 204,
            headers: { ...pubCors, 'Access-Control-Allow-Methods': 'GET, OPTIONS' },
          });
        }
        if (request.method !== 'GET') {
          return respondPublic({ ok: false, error: 'Method not allowed.' }, 405);
        }

        const authHeader = request.headers.get('Authorization') || '';
        const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
        if (!tokenMatch || !tokenMatch[1]) {
          return respondPublic({ ok: false, code: 'AUTH_REQUIRED', error: 'Unauthorized.' }, 401);
        }

        const fbTarget = this.resolveFirebaseTarget();
        if (!fbTarget.ok) {
          return respondPublic({ ok: false, code: fbTarget.code, error: fbTarget.error }, fbTarget.statusCode);
        }

        const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
        const tokenResult = await verifyFn(tokenMatch[1].trim(), fbTarget.projectId);
        if (!tokenResult.valid || !tokenResult.claims) {
          return respondPublic({ ok: false, code: 'AUTH_FAILED', error: 'Invalid Firebase ID token.' }, 401);
        }

        const verifiedUid = tokenResult.claims.uid;
        const stagingGate = checkStagingAccess({
          env: this.env as unknown as Record<string, unknown>,
          uid: verifiedUid,
          email: tokenResult.claims.email,
          emailVerified: tokenResult.claims.email_verified,
        });
        if (!stagingGate.allowed) {
          return respondPublic({ ok: false, code: stagingGate.code, error: stagingGate.error }, stagingGate.statusCode);
        }

        const rate = this.rateLimiter.check(`public_profile:${verifiedUid}`, 60, 60000);
        if (!rate.allowed) {
          return respondPublic(
            { ok: false, code: 'RATE_LIMITED', error: 'Too many profile lookups. Please wait a moment.' },
            429,
            { 'Retry-After': String(rate.retryAfterSeconds) }
          );
        }

        const targetUid = url.searchParams.get('targetId') || url.searchParams.get('uid') || '';
        const targetVoicePrivacy = await this.loadOrGetVoicePrivacy(targetUid);
        const lookup = await buildServerVerifiedPublicProfile({
          targetUid,
          onlinePlayers: this.players,
          placedBuildings: this.placedBuildings,
          knownPlayers: this.knownPlayers,
          storage: this.state.storage,
          isTargetInVoiceCall: Boolean(this.voiceSignaling.getCallForPlayer(targetUid)),
          targetVoicePrivacy,
        });

        return respondPublic(
          {
            ok: lookup.ok,
            ...(lookup.profile ? { profile: lookup.profile } : {}),
            ...(lookup.code ? { code: lookup.code } : {}),
            ...(lookup.reason ? { reason: lookup.reason } : {}),
          },
          lookup.statusCode
        );
      }

      if (url.pathname === '/api/player/save-foundation/status') {
        const statusCors = buildAuthenticatedSaveCorsHeaders(
          request.headers.get('Origin'),
          url.origin
        );
        const respondStatus = (body: any, status = 200) =>
          new Response(JSON.stringify(body), {
            status,
            headers: {
              'Content-Type': 'application/json',
              ...statusCors,
            },
          });

        if (request.method === 'OPTIONS') {
          return new Response(null, { status: 204, headers: { ...statusCors, 'Access-Control-Allow-Methods': 'GET, OPTIONS' } });
        }
        if (request.method !== 'GET') {
          return respondStatus({ ok: false, error: 'Method not allowed.' }, 405);
        }

        const authCheck = await this.verifyAuthenticatedUser(request);
        if (!authCheck.ok) {
          const cloned = await authCheck.response.json().catch(() => ({ ok: false, code: 'AUTH_REQUIRED', error: 'Unauthorized.' }));
          return respondStatus(cloned, authCheck.response.status);
        }

        const requestedUid = url.searchParams.get('uid');
        const access = validateAuthenticatedUidAccess({
          authenticatedUid: authCheck.uid,
          targetUid: requestedUid,
        });
        if (!access.ok) {
          return respondStatus({ ok: false, code: access.code, error: access.error }, access.statusCode);
        }

        const report = await this.getPlayerSaveMigrationStatus(access.uid);
        return respondStatus({ ok: true, status: report }, 200);
      }

      if (url.pathname === '/api/admin/overview' && request.method === 'GET') {
        const authCheck = await this.verifyAdminRequest(request, 'read');
        if (!authCheck.ok) return authCheck.response;

        const playersList = buildAdminPlayersList({
          onlinePlayers: this.players,
          knownPlayers: this.knownPlayers,
          bannedUsers: this.bannedUsers,
          ownerUid: authCheck.uid,
        });

        const overview: AdminOverviewResponse = {
          ok: true,
          owner: {
            uid: authCheck.uid,
            email: authCheck.email,
          },
          serverStatus: {
            health: this.recentErrors.length >= 5 ? 'degraded' : 'healthy',
            runtime: 'cloudflare-do',
            roomName: this.roomName,
            connectionStatus: 'online',
            onlineCount: this.players.size,
            maxPlayers: this.maxPlayers,
            startedAt: this.startedAtIso,
            uptimeMs: Math.max(0, Date.now() - this.startedAtMs),
            recentErrorCount: this.recentErrors.length,
            recentErrors: [...this.recentErrors].reverse(),
          },
          players: playersList,
          bannedCount: this.bannedUsers.size,
          activeAnnouncement: this.activeAnnouncement,
          officialResetEpoch: this.officialResetEpoch,
          officialResetExecutedAt: this.officialResetExecutedAt,
          buildingCount: this.placedBuildings.length,
        };
        return this.jsonResponse(overview);
      }

      if (url.pathname === '/api/admin/kick' && request.method === 'POST') {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return this.jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
        }

        const uidCheck = validateTargetUid(body?.uid);
        if (!uidCheck.ok) {
          return this.jsonResponse({ ok: false, error: uidCheck.error }, 400);
        }
        if (uidCheck.uid === authCheck.uid || this.knownPlayers.get(uidCheck.uid)?.isOwner) {
          return this.jsonResponse({ ok: false, error: 'Cannot kick the Project Owner.' }, 400);
        }

        const reason = sanitizeAdminReason(body?.reason, 'Admin မှ ဂိမ်းခန်းမှ ထုတ်ပယ်လိုက်ပါသည်။');
        const kicked = this.disconnectPlayerSockets(uidCheck.uid, 4001, 'Kicked by owner', {
          type: 's:kicked',
          payload: {
            reason,
            kickedAt: new Date().toISOString(),
          },
        });

        return this.jsonResponse({
          ok: true,
          uid: uidCheck.uid,
          kicked,
          onlineCount: this.players.size,
        });
      }

      if (url.pathname === '/api/admin/ban' && request.method === 'POST') {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return this.jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
        }

        const uidCheck = validateTargetUid(body?.uid);
        if (!uidCheck.ok) {
          return this.jsonResponse({ ok: false, error: uidCheck.error }, 400);
        }
        if (uidCheck.uid === authCheck.uid || this.knownPlayers.get(uidCheck.uid)?.isOwner) {
          return this.jsonResponse({ ok: false, error: 'Cannot ban the Project Owner.' }, 400);
        }

        const reason = sanitizeAdminReason(body?.reason, 'Admin မှ ဂိမ်းဝင်ခွင့် ပိတ်ပင်ထားပါသည်။');
        const known = this.knownPlayers.get(uidCheck.uid);
        const online = this.players.get(uidCheck.uid);
        const banRecord: BannedUserRecord = {
          uid: uidCheck.uid,
          playerName: online?.playerName || known?.playerName || sanitizeOptionalName(body?.playerName),
          reason,
          bannedAt: new Date().toISOString(),
          bannedBy: authCheck.email,
        };

        this.bannedUsers.set(uidCheck.uid, banRecord);
        await this.persistBannedUsers();

        const disconnectedOnline = this.disconnectPlayerSockets(uidCheck.uid, 4003, 'Banned by owner', {
          type: 's:banned',
          payload: {
            reason: banRecord.reason,
            bannedAt: banRecord.bannedAt,
          },
        });

        return this.jsonResponse({
          ok: true,
          banned: banRecord,
          disconnectedOnline,
          onlineCount: this.players.size,
        });
      }

      if (url.pathname === '/api/admin/unban' && request.method === 'POST') {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return this.jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
        }

        const uidCheck = validateTargetUid(body?.uid);
        if (!uidCheck.ok) {
          return this.jsonResponse({ ok: false, error: uidCheck.error }, 400);
        }

        const existed = this.bannedUsers.delete(uidCheck.uid);
        if (existed) {
          await this.persistBannedUsers();
        }

        return this.jsonResponse({
          ok: true,
          uid: uidCheck.uid,
          unbanned: existed,
        });
      }

      if (url.pathname === '/api/admin/announcement' && request.method === 'POST') {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return this.jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
        }

        const msgCheck = validateAnnouncementMessage(body?.message);
        if (!msgCheck.ok) {
          return this.jsonResponse({ ok: false, error: msgCheck.error }, 400);
        }

        const now = Date.now();
        this.activeAnnouncement = {
          id: `ann_${now}`,
          message: msgCheck.message,
          createdAt: this.activeAnnouncement?.createdAt || now,
          updatedAt: now,
        };
        await this.state.storage.put('activeAnnouncement', this.activeAnnouncement);

        this.broadcast({
          type: 's:announcement',
          payload: { announcement: this.activeAnnouncement },
        });

        return this.jsonResponse({
          ok: true,
          announcement: this.activeAnnouncement,
        });
      }

      if (
        (url.pathname === '/api/admin/announcement' && request.method === 'DELETE') ||
        (url.pathname === '/api/admin/announcement/clear' && request.method === 'POST')
      ) {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        this.activeAnnouncement = null;
        await this.state.storage.put('activeAnnouncement', null);

        this.broadcast({
          type: 's:announcement',
          payload: { announcement: null },
        });

        return this.jsonResponse({
          ok: true,
          announcement: null,
        });
      }

      if (url.pathname === '/api/admin/backup-world' && request.method === 'GET') {
        const authCheck = await this.verifyAdminRequest(request, 'read');
        if (!authCheck.ok) return authCheck.response;

        const ownerCounts = new Map<string, { ownerId: string; ownerName: string; count: number }>();
        for (const b of this.placedBuildings) {
          const oid = b.ownerId || b.placedBy || 'unknown';
          const existing = ownerCounts.get(oid);
          if (existing) {
            existing.count += 1;
          } else {
            ownerCounts.set(oid, {
              ownerId: oid,
              ownerName: b.placedBy || oid,
              count: 1,
            });
          }
        }

        const fbTarget = this.resolveFirebaseTarget();
        return this.jsonResponse({
          backupVersion: 1,
          exportedAt: new Date().toISOString(),
          projectId: fbTarget.ok ? fbTarget.projectId : 'unconfigured',
          roomName: this.roomName,
          officialResetEpoch: this.officialResetEpoch,
          officialResetExecutedAt: this.officialResetExecutedAt,
          buildingCount: this.placedBuildings.length,
          uniqueOwnerCount: ownerCounts.size,
          ownerSummary: Array.from(ownerCounts.values()),
          placedBuildings: this.placedBuildings,
        });
      }

      if (url.pathname === '/api/admin/restore-world' && request.method === 'POST') {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return this.jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
        }

        if (!body || !Array.isArray(body.placedBuildings)) {
          return this.jsonResponse({ ok: false, error: 'Backup payload must include placedBuildings array.' }, 400);
        }

        const sanitized: PlacedBuilding[] = [];
        for (const item of body.placedBuildings) {
          if (
            !item ||
            typeof item.id !== 'string' ||
            typeof item.type !== 'string' ||
            typeof item.tileX !== 'number' ||
            typeof item.tileY !== 'number' ||
            !Number.isFinite(item.tileX) ||
            !Number.isFinite(item.tileY)
          ) {
            return this.jsonResponse({ ok: false, error: 'Invalid building entry detected in backup JSON.' }, 400);
          }
          sanitized.push(item as PlacedBuilding);
        }

        this.placedBuildings = sanitized;
        await this.state.storage.put('placedBuildings', this.placedBuildings);
        const restoredParcels = this.landParcelService.reconcileWithBuildings(this.placedBuildings);
        if (restoredParcels.changed) {
          await this.state.storage.put('landParcelOwners', restoredParcels.landParcels);
        }
        this.broadcast({
          type: 's:land_parcels_updated',
          payload: { landParcels: this.landParcelService.serializeParcels() },
        });

        for (const b of this.placedBuildings) {
          this.broadcast({
            type: 's:building_placed',
            payload: { building: b },
          });
        }

        return this.jsonResponse({
          ok: true,
          restoredCount: this.placedBuildings.length,
        });
      }

      if (url.pathname === '/api/admin/official-reset' && request.method === 'POST') {
        const authCheck = await this.verifyAdminRequest(request, 'write');
        if (!authCheck.ok) return authCheck.response;

        let body: any = null;
        try {
          body = await request.json();
        } catch {
          return this.jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
        }

        if (!body || body.confirmText !== 'RESET') {
          return this.jsonResponse(
            { ok: false, error: 'Confirmation failed: confirmText must equal "RESET".' },
            400
          );
        }

        if (body.backupVerified !== true) {
          return this.jsonResponse(
            { ok: false, error: 'Backup verification required before running Official Reset.' },
            400
          );
        }

        if (this.officialResetEpoch && body.forceNewEpoch !== true) {
          return this.jsonResponse({
            ok: true,
            alreadyReset: true,
            epoch: this.officialResetEpoch,
            executedAt: this.officialResetExecutedAt,
            clearedBuildingsCount: 0,
          });
        }

        const clearedBuildingsCount = this.placedBuildings.length;
        const epoch = `official_launch_${Date.now()}`;
        const executedAt = new Date().toISOString();

        this.placedBuildings = [];
        this.landParcelService.hydrateFromStorage({});
        this.officialResetEpoch = epoch;
        this.officialResetExecutedAt = executedAt;

        await this.state.storage.put('placedBuildings', this.placedBuildings);
        await this.state.storage.put('landParcelOwners', {});
        await this.state.storage.put('officialResetEpoch', epoch);
        await this.state.storage.put('officialResetExecutedAt', executedAt);

        this.broadcast({
          type: 's:official_reset',
          payload: {
            epoch,
            message: 'Random City Official Launch Reset ပြီးစီးပါပြီ။ အစကနေ ပြန်လည်စတင်ပါမည်။',
          },
        });

        return this.jsonResponse({
          ok: true,
          alreadyReset: false,
          epoch,
          executedAt,
          clearedBuildingsCount,
        });
      }

      return this.jsonResponse({ ok: false, error: 'API endpoint not found.' }, 404);
    }

    const upgradeHeader = request.headers.get('Upgrade');
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    // Check player limit
    if (this.players.size >= this.maxPlayers) {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.accept();
      const fullMsg: ServerMessage = {
        type: 's:room_full',
        payload: {
          message: 'The Random City world room is currently full (10/10 players). Please try again shortly.',
          maxPlayers: this.maxPlayers,
        },
      };
      server.send(JSON.stringify(fullMsg));
      server.close(1008, 'Room is full');
      return new Response(null, { status: 101, webSocket: client } as any);
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.handleSession(server);

    return new Response(null, {
      status: 101,
      webSocket: client,
    } as any);
  }

  private handleSession(ws: any): void {
    ws.accept();

    ws.addEventListener('message', async (event: MessageEvent) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data as ArrayBuffer);
        const msg = JSON.parse(raw) as ClientMessage;
        await this.handleClientMessage(ws, msg);
      } catch (err: any) {
        console.error('Error handling WebSocket message in DO:', err);
        recordServerError(this.recentErrors, 'ws_message', err?.message || String(err));
      }
    });

    ws.addEventListener('close', () => {
      this.handleClientDisconnect(ws);
    });

    ws.addEventListener('error', () => {
      this.handleClientDisconnect(ws);
    });
  }

  private async handleClientMessage(ws: any, msg: ClientMessage): Promise<void> {
    switch (msg.type) {
      case 'c:auth_join': {
        const { idToken, profile } = msg.payload;

        const fbTarget = this.resolveFirebaseTarget();
        if (!fbTarget.ok) {
          ws.send(JSON.stringify({
            type: 's:auth_error',
            payload: { message: fbTarget.error },
          }));
          ws.send(JSON.stringify({
            type: 's:error',
            payload: { code: fbTarget.code, message: fbTarget.error },
          }));
          ws.close(4003, fbTarget.code);
          return;
        }

        // Cryptographically verify Firebase ID token using Google JWKS
        const projectId = fbTarget.projectId;
        const verifyFn = this.testHooks?.tokenVerifier || verifyFirebaseIdToken;
        const authResult = await verifyFn(idToken, projectId);

        if (!authResult.valid || !authResult.claims) {
          const errorReason = authResult.error || 'Authentication failed: Invalid or expired Firebase ID token.';
          ws.send(JSON.stringify({
            type: 's:auth_error',
            payload: { message: errorReason },
          }));
          ws.send(JSON.stringify({
            type: 's:error',
            payload: { code: 'AUTH_FAILED', message: errorReason },
          }));
          ws.close(1008, 'Authentication failed');
          return;
        }

        // CRITICAL: Strictly use verified UID from Google
        const verifiedUid = authResult.claims.uid;
        const stagingGate = checkStagingAccess({
          env: this.env as unknown as Record<string, unknown>,
          uid: verifiedUid,
          email: authResult.claims.email,
          emailVerified: authResult.claims.email_verified,
        });
        if (!stagingGate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:auth_error',
              payload: { message: stagingGate.error || 'Staging access denied.' },
            })
          );
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: stagingGate.code || 'STAGING_ACCOUNT_NOT_ALLOWED',
                message: stagingGate.error || 'Staging access denied.',
              },
            })
          );
          ws.close(4003, stagingGate.code || 'Staging access denied');
          return;
        }

        const isOwnerUser = isVerifiedOwnerClaims(authResult.claims);
        const existingSavedRecord = await this.saveFoundation.getPlayerSave(this.state.storage, verifiedUid);
        const playerName = (
          existingSavedRecord?.player.name ||
          profile?.name ||
          authResult.claims.name ||
          'Settler'
        ).slice(0, 16);

        // Enforce server-side ban check (Owner can never be locked out)
        const banRecord = !isOwnerUser ? this.bannedUsers.get(verifiedUid) : undefined;
        if (banRecord) {
          ws.send(JSON.stringify({
            type: 's:banned',
            payload: {
              reason: banRecord.reason,
              bannedAt: banRecord.bannedAt,
            },
          }));
          ws.send(JSON.stringify({
            type: 's:auth_error',
            payload: { message: `သင့်အကောင့်ကို Admin မှ ပိတ်ပင်ထားပါသည် (${banRecord.reason})` },
          }));
          ws.close(4003, 'Banned by owner');
          return;
        }

        // Verify player capacity limit (allow reconnecting player already in room)
        if (!this.players.has(verifiedUid) && this.players.size >= this.maxPlayers) {
          const fullMsg: ServerMessage = {
            type: 's:room_full',
            payload: {
              message: 'Room capacity reached (10/10).',
              maxPlayers: this.maxPlayers,
            },
          };
          ws.send(JSON.stringify(fullMsg));
          ws.close(1008, 'Room full');
          return;
        }

        // Seed authoritative Gold, Inventory, and Clothing ledgers via verified Firestore REST read ONLY if not yet verified.
        // Never trust client-supplied `profile.coins`. Existing DO state remains 100% preserved.
        if (
          !this.farmLedger.isGoldVerified(verifiedUid) ||
          !this.farmLedger.isInventoryVerified(verifiedUid) ||
          !this.farmLedger.isClothingVerified(verifiedUid)
        ) {
          const seedRes = await fetchVerifiedFirestorePlayerEconomy({
            uid: verifiedUid,
            idToken,
            projectId,
            databaseId: fbTarget.databaseId,
            appEnv: fbTarget.isStaging ? 'staging' : 'production',
            env: this.env as unknown as Record<string, unknown>,
            fetchImpl: this.testHooks?.fetchImpl,
          });
          const seeded = this.farmLedger.seedAuthoritativeEconomy(
            verifiedUid,
            {
              gold: seedRes.gold,
              inventorySlots: seedRes.inventorySlots,
              ownedClothing: seedRes.ownedClothing,
            },
            seedRes.ok
          );
          if (seeded.seededGold || seeded.seededInventory || seeded.seededClothing) {
            void this.persistEconomyStorage();
          }
        }

        // Disconnect previous session of the same player if exists
        this.releasePlayerBenchSeat(verifiedUid, true);
        let replacedExistingSession = false;
        for (const [s, pid] of this.sockets.entries()) {
          if (pid === verifiedUid && s !== ws) {
            replacedExistingSession = true;
            try {
              s.close(1000, 'Replaced by new session');
            } catch (e) {}
            this.sockets.delete(s);
            this.socketIsOwner.delete(s);
          }
        }
        if (replacedExistingSession) {
          this.deliverVoiceMessages(this.voiceSignaling.handlePlayerDisconnect(verifiedUid));
        }

        const joinNow = Date.now();
        const gender = profile?.gender === 'female' ? 'female' : 'male';
        const step84Join = existingSavedRecord
          ? await this.saveFoundation.applyStep84CharacterTransitionIfNeeded(
              this.state.storage,
              verifiedUid,
              joinNow
            )
          : null;
        const authoritativeRecord = step84Join?.record ?? existingSavedRecord ?? undefined;
        const step84TransitionUnequipped = Boolean(step84Join?.transitionedNow);
        const authoritativeOwnedForJoin = this.farmLedger.isClothingVerified(verifiedUid)
          ? this.farmLedger.getPlayerOwnedClothing(verifiedUid)
          : undefined;
        const equippedClothing = ClothingSystem.normalizeEquippedClothing(
          step84TransitionUnequipped
            ? {}
            : authoritativeRecord
            ? authoritativeRecord.player.equippedClothing
            : profile?.equippedClothing,
          authoritativeOwnedForJoin,
          gender
        );
        const titleState = resolveVerifiedTitleState({
          ownedTitleIds: authoritativeRecord?.player.ownedTitleIds,
          equippedTitleId: authoritativeRecord?.player.equippedTitleId,
        });
        const hasStoredVoicePrivacy = Boolean(
          authoritativeRecord?.player.voicePrivacy ||
            (await this.state.storage.get(`${VOICE_PRIVACY_STORAGE_PREFIX}${verifiedUid}`))
        );
        const resolvedVoicePrivacy = hasStoredVoicePrivacy
          ? await this.saveFoundation.getPlayerVoicePrivacy(this.state.storage, verifiedUid)
          : normalizeVoicePrivacySettings(profile?.voicePrivacy);
        this.playerVoicePrivacy.set(verifiedUid, resolvedVoicePrivacy);

        const progInit = await this.progressionService.ensurePlayerProgression({
          uid: verifiedUid,
          email: authResult.claims.email,
          nowMs: joinNow,
        });
        if (progInit.emailMismatch) {
          console.warn(
            `[Step83] Email mismatch on c:auth_join for UID ${verifiedUid}; Level 100 grant withheld.`
          );
        }

        const rawDir = profile?.facingDirection;
        const facingDirection: 'down' | 'left' | 'right' | 'up' =
          rawDir === 'up' || rawDir === 'left' || rawDir === 'right' || rawDir === 'down'
            ? rawDir
            : 'down';
        const newPlayer: PlayerPresenceState = {
          playerId: verifiedUid,
          playerName,
          gender,
          faceShape: normalizeFaceShape(
            profile?.faceShape ?? authoritativeRecord?.player.faceShape,
            gender
          ),
          hairStyle: normalizeHairStyle(
            profile?.hairStyle ?? authoritativeRecord?.player.hairStyle,
            gender
          ),
          hairColor: normalizeHairColor(
            profile?.hairColor ?? authoritativeRecord?.player.hairColor,
            gender
          ),
          skinTone: normalizeSkinTone(
            profile?.skinTone ?? authoritativeRecord?.player.skinTone,
            gender
          ),
          positionX: Math.max(MAP_CONFIG.MIN_X, Math.min(MAP_CONFIG.MAX_X, profile?.positionX ?? 30)),
          positionY: Math.max(MAP_CONFIG.MIN_Y, Math.min(MAP_CONFIG.MAX_Y, profile?.positionY ?? 30)),
          facingDirection,
          movementState: 'idle',
          equippedClothing,
          equippedTitle: titleState.equippedTitle,
          acceptsVoiceCalls: resolvedVoicePrivacy.allowIncomingCalls,
          isInVoiceCall:
            Boolean(this.voiceSignaling.getCallForPlayer(verifiedUid)) &&
            !resolvedVoicePrivacy.hideActiveCallStatus,
          interiorHouseId: null,
          level: progInit.progression.level,
          color: gender === 'female' ? '#10b981' : '#3b82f6',
          lastUpdate: Date.now(),
        };

        this.players.set(verifiedUid, newPlayer);
        this.sockets.set(ws, verifiedUid);
        this.socketIsOwner.set(ws, isOwnerUser);

        const knownChanged = upsertKnownPlayerRecord(this.knownPlayers, {
          uid: verifiedUid,
          playerName,
          gender,
          lastSeenAt: Date.now(),
          isOwner: isOwnerUser,
        });
        if (knownChanged) {
          void this.persistKnownPlayers();
        }

        // 1. Send full authoritative room sync to this joined player (including authoritative Gold balance)
        const joinClock = getServerWorldClockSnapshot(joinNow);
        this.wildlifeAuthority.tick(
          joinNow,
          joinClock,
          Array.from(this.players.values()).map((p) => ({
            uid: p.playerId,
            x: p.positionX,
            y: p.positionY,
          })),
          this.placedBuildings
        );
        const unclaimedMailboxCount = await this.mailboxService.getUnclaimedCount(verifiedUid);
        const dailyReward = await this.dailyRewardService.getClientState(verifiedUid, joinNow);
        const ownerPlayerActivity = isOwnerUser
          ? buildOwnerPlayerActivityList({
              onlinePlayers: this.players,
              knownPlayers: this.knownPlayers,
              isVerifiedOwner: true,
              now: joinNow,
            }) ?? undefined
          : undefined;
        const joinParcels = this.landParcelService.reconcileWithBuildings(this.placedBuildings);
        if (joinParcels.changed) {
          await this.state.storage.put('landParcelOwners', joinParcels.landParcels);
        }
        await this.syncRanchGameDay(joinNow, joinClock, false);
        const syncState: WorldSyncState = {
          roomName: this.roomName,
          maxPlayers: this.maxPlayers,
          playerCount: this.players.size,
          players: Object.fromEntries(this.players),
          depletedResources: Object.fromEntries(this.depletedResources),
          placedBuildings: [...this.placedBuildings],
          farmPlotOwners: this.farmLedger.serializeOwners(),
          landParcels: this.landParcelService.serializeParcels(),
          ranchPlots: this.ranchLandService.serializePlots(),
          ranchAnimals: this.livestockService.serializeAnimals(),
          ranchBuildings: this.ranchBuildingService.serializeBuildings(),
          ranchAnimalStates: this.ranchAnimalSimulation.serializeStates(),
          ranchBreedingJobs: this.livestockCareService.serializeBreedingJobs(),
          ranchCareState: this.livestockCareService.serializeCareState(),
          ranchProductStorage: this.ranchEconomyService.serializeProductStorage(),
          ranchEconomyLedger: this.ranchEconomyService.getPlayerLedger(verifiedUid),
          ...this.petService.serializeBundle(),
          farmPlotWaterState: { ...this.farmPlotWaterState },
          farmCropTiles: reconcileAllCropsWithClock({ crops: this.farmCropTiles, clock: joinClock }).nextCrops,
          playerWater: (() => {
            const w = this.farmLedger.getPlayerWaterState(verifiedUid);
            return { units: w.units, maxUnits: w.maxUnits };
          })(),
          worldClock: joinClock,
          wildlife: this.wildlifeAuthority.getWildlifeSnapshot(),
          nightMushrooms: this.wildlifeAuthority.getNightMushroomsSnapshot(),
          goldBalance: this.farmLedger.getPlayerGold(verifiedUid),
          goldLedgerVerified: this.farmLedger.isGoldVerified(verifiedUid),
          inventorySlots: this.farmLedger.getPlayerInventory(verifiedUid),
          inventoryVerified: this.farmLedger.isInventoryVerified(verifiedUid),
          ownedClothing: this.farmLedger.getPlayerOwnedClothing(verifiedUid),
          localEquippedClothing: equippedClothing,
          ...(step84TransitionUnequipped ? { step84TransitionUnequipped: true } : {}),
          benchSeats: this.serializeBenchSeats(),
          recentChat: this.chatHistory.slice(-20),
          officialResetEpoch: this.officialResetEpoch,
          activeAnnouncement: this.activeAnnouncement,
          voicePrivacy: resolvedVoicePrivacy,
          unclaimedMailboxCount,
          dailyReward,
          progression: progInit.progression,
          dailyTasks: progInit.tasksState,
          ...(ownerPlayerActivity ? { ownerPlayerActivity } : {}),
        };

        const stateMsg: ServerMessage = {
          type: 's:room_state',
          payload: syncState,
        };
        ws.send(JSON.stringify(stateMsg));

        // 2. Broadcast player_joined to everyone else
        const joinMsg: ServerMessage = {
          type: 's:player_joined',
          payload: {
            player: newPlayer,
            playerCount: this.players.size,
          },
        };
        this.broadcast(joinMsg, ws);
        this.broadcastOwnerActivityUpdate(ws);
        break;
      }

      case 'c:player_move': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;

        const player = this.players.get(playerId);
        if (!player) return;

        // Validate movement bounds (expanded 152x120 map: X -32..119, Y 0..119)
        const targetX = Math.max(MAP_CONFIG.MIN_X, Math.min(MAP_CONFIG.MAX_X, msg.payload.x));
        const targetY = Math.max(MAP_CONFIG.MIN_Y, Math.min(MAP_CONFIG.MAX_Y, msg.payload.y));
        const action = msg.payload.action || 'idle';
        const actionTool = action === 'gathering' ? msg.payload.actionTool : undefined;

        player.positionX = targetX;
        player.positionY = targetY;
        player.facingDirection = msg.payload.direction;
        player.movementState = action === 'fishing' ? 'fishing' : msg.payload.isMoving ? 'walking' : 'idle';
        player.animationState = action === 'fishing' ? 'fishing' : action === 'gathering' ? 'gathering' : action === 'building' ? 'building' : 'none';
        player.actionTool = actionTool;
        const moveNow = Date.now();
        player.lastUpdate = moveNow;
        touchKnownPlayerSessionActivity(this.knownPlayers, playerId, moveNow);

        if (player.seatedBenchId) {
          const bench = resolveBenchDef(player.seatedBenchId, this.placedBuildings);
          if (
            msg.payload.isMoving ||
            !bench ||
            Math.hypot(targetX - bench.tileX, targetY - bench.tileY) > 1.8
          ) {
            this.releasePlayerBenchSeat(playerId, true);
          }
        }

        // Broadcast move update to other clients
        const moveMsg: ServerMessage = {
          type: 's:player_moved',
          payload: {
            playerId,
            x: targetX,
            y: targetY,
            direction: msg.payload.direction,
            isMoving: msg.payload.isMoving,
            action,
            actionTool,
            interiorHouseId: player.interiorHouseId ?? null,
          },
        };
        this.broadcast(moveMsg, ws);
        break;
      }

      case 'c:player_jump': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;
        const nowMs = Date.now();
        const check = validateServerJumpRequest({
          lastJumpAt: this.lastJumpAt.get(playerId),
          nowMs,
          isSeated: Boolean(player.seatedBenchId),
          animationState: player.animationState,
          movementState: player.movementState,
        });
        if (!check.allowed) return;
        this.lastJumpAt.set(playerId, nowMs);
        player.lastUpdate = nowMs;
        this.broadcast(
          {
            type: 's:player_jumped',
            payload: {
              playerId,
              startedAt: nowMs,
              durationMs: JUMP_DURATION_MS,
            },
          },
          ws
        );
        break;
      }

      case 'c:outfit_update': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;

        const player = this.players.get(playerId);
        if (!player) return;

        const cleanOutfit = ClothingSystem.normalizeEquippedClothing(
          msg.payload?.equippedClothing,
          undefined,
          player.gender
        );
        player.equippedClothing = cleanOutfit;
        player.lastUpdate = Date.now();

        const outfitMsg: ServerMessage = {
          type: 's:player_outfit',
          payload: {
            playerId,
            equippedClothing: cleanOutfit,
          },
        };
        this.broadcast(outfitMsg, ws);
        break;
      }

      case 'c:gather_request': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;

        const nodeId = typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId.trim() : '';
        if (!nodeId) return;
        const node = this.serverResources.nodes.find((n) => n.id === nodeId);
        if (!node || node.type === 'lake_fish') return;

        const rate = this.rateLimiter.check(`gather:${playerId}`, 60, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:inventory_sync',
              payload: {
                ok: false,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
                code: 'RATE_LIMITED',
                reason: 'သယံဇာတ စုဆောင်းမှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }

        const gatherRes = await this.farmLedger.gatherResourceAtomic({
          uid: playerId,
          nodeId,
          yieldItem: node.yieldItem,
          yieldAmount: node.yieldAmount,
          respawnDurationMs: node.respawnTimeSeconds * 1000,
          depletedResources: this.depletedResources,
          persist: async (economy) => {
            await this.state.storage.put('playerInventories', economy.inventories);
          },
        });

        ws.send(
          JSON.stringify({
            type: 's:inventory_sync',
            payload: {
              ok: gatherRes.ok,
              inventorySlots: gatherRes.inventorySlots,
              code: gatherRes.code,
              reason: gatherRes.reason,
            },
          })
        );

        if (gatherRes.ok && gatherRes.respawnAt) {
          const harvestMsg: ServerMessage = {
            type: 's:resource_harvested',
            payload: {
              nodeId,
              respawnAt: gatherRes.respawnAt,
              harvestedBy: playerId,
            },
          };
          this.broadcast(harvestMsg);

          const progressAction: GameplayProgressActionType | null =
            node.type === 'tree'
              ? 'gather_wood'
              : node.type === 'rock'
              ? 'gather_stone'
              : node.type === 'bush'
              ? 'gather_fiber'
              : node.type === 'animal'
              ? 'gather_animal_meat'
              : null;
          if (progressAction) {
            await this.applyServerGameplayProgress({
              playerId,
              action: progressAction,
              amount: node.type === 'tree' || node.type === 'rock' ? 1 : node.yieldAmount,
              dedupKey: `gather:${nodeId}:${gatherRes.respawnAt}`,
            });
          }
        }
        break;
      }

      case 'c:fishing_start': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`fishing_start:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:fishing_result',
              payload: {
                ok: false,
                sessionId: typeof msg.payload?.sessionId === 'string' ? msg.payload.sessionId : undefined,
                nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
                caught: false,
                itemId: 'fish',
                quantity: 0,
                code: 'RATE_LIMITED',
                reason: 'ငါးမျှားတောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }
        const res = this.fishingTracker.startCast({
          playerId,
          nodeId: msg.payload?.nodeId,
          sessionId: msg.payload?.sessionId,
          depletedResources: this.depletedResources,
        });
        if (!res.ok) {
          ws.send(
            JSON.stringify({
              type: 's:fishing_result',
              payload: {
                ok: false,
                sessionId: typeof msg.payload?.sessionId === 'string' ? msg.payload.sessionId : undefined,
                nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
                caught: false,
                itemId: 'fish',
                quantity: 0,
                code: res.code,
                reason: res.reason,
              },
            })
          );
        }
        break;
      }

      case 'c:fishing_catch': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`fishing_catch:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:fishing_result',
              payload: {
                ok: false,
                sessionId: typeof msg.payload?.sessionId === 'string' ? msg.payload.sessionId : undefined,
                nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
                caught: false,
                itemId: 'fish',
                quantity: 0,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
                code: 'RATE_LIMITED',
                reason: 'ငါးမျှားတောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }
        const claim = await this.farmLedger.claimFishingCatchAtomic({
          uid: playerId,
          nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
          sessionId: typeof msg.payload?.sessionId === 'string' ? msg.payload.sessionId : '',
          inSuccessZone: Boolean(msg.payload?.inSuccessZone),
          fishingTracker: this.fishingTracker,
          depletedResources: this.depletedResources,
          persist: async (economy) => {
            await this.state.storage.put('playerInventories', economy.inventories);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:fishing_result',
            payload: claim,
          })
        );
        if (claim.ok && claim.caught && claim.respawnAt) {
          this.broadcast({
            type: 's:resource_harvested',
            payload: {
              nodeId: claim.nodeId,
              respawnAt: claim.respawnAt,
              harvestedBy: playerId,
            },
          });
          await this.applyServerGameplayProgress({
            playerId,
            action: 'fish_catch',
            amount: 1,
            dedupKey: `fish:${claim.sessionId || `${claim.nodeId}:${claim.respawnAt}`}`,
          });
        }
        break;
      }

      case 'c:build_request': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;

        const { building, useRawFenceMaterials } = msg.payload || ({} as any);
        if (!building || typeof building.id !== 'string') return;

        const authoritativePlacedBy = await this.resolveAuthoritativeOwnerName(playerId);
        const existingIdx = this.placedBuildings.findIndex((b) => b.id === building.id);
        const isMove = existingIdx !== -1;
        const prevBuilding = isMove ? this.placedBuildings[existingIdx] : undefined;
        const sanitizedBuilding: PlacedBuilding = {
          ...building,
          tileX: Math.round(building.tileX),
          tileY: Math.round(building.tileY),
          ownerId: playerId,
          placedBy: authoritativePlacedBy,
          rotation:
            isFenceBuildingType(building.type) || isDecorativePathType(building.type)
              ? normalizeFenceRotation(building.rotation)
              : 0,
          ...(isFenceGateType(building.type)
            ? { isOpen: isMove ? Boolean(prevBuilding?.isOpen) : Boolean(building.isOpen) }
            : {}),
          ...(building.type === 'fence_corner_post' &&
          isMove &&
          isLampBuildingType(prevBuilding?.attachedLampType)
            ? { attachedLampType: prevBuilding!.attachedLampType }
            : {}),
          storage:
            building.type === 'storage_box'
              ? isMove
                ? normalizeStorageSlots(prevBuilding?.storage || [])
                : []
              : undefined,
        };
        if (building.type !== 'fence_corner_post') {
          delete sanitizedBuilding.attachedLampType;
        }
        const fp = getAuthoritativeFootprint(sanitizedBuilding.type);
        sanitizedBuilding.width = fp.width;
        sanitizedBuilding.height = fp.height;

        const validation = validateServerOrClientBuild(
          this.placedBuildings,
          sanitizedBuilding,
          playerId,
          this.serverMap,
          {
            excludeBuildingId: isMove ? building.id : undefined,
            farmPlotOwners: this.farmLedger.serializeOwners(),
            landParcels: this.landParcelService.serializeParcels(),
            crops: this.farmCropTiles,
          }
        );

        if (!validation.allowed) {
          const rejectMsg: ServerMessage = {
            type: 's:build_rejected',
            payload: {
              buildingId: building.id,
              code: validation.code || 'BUILD_REJECTED',
              message: validation.reason || 'ဤနေရာတွင် ဆောက်လုပ်ခွင့်မရှိပါ',
              isMove,
              prevBuilding,
              inventorySlots: this.farmLedger.getPlayerInventory(playerId),
            },
          };
          ws.send(JSON.stringify(rejectMsg));
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: validation.code || 'BUILD_REJECTED',
                message: validation.reason || 'ဤနေရာတွင် ဆောက်လုပ်ခွင့်မရှိပါ',
              },
            })
          );
          return;
        }

        const attachTarget = !isMove
          ? findAttachableCornerPost(
              this.placedBuildings,
              sanitizedBuilding.type,
              sanitizedBuilding.tileX,
              sanitizedBuilding.tileY,
              playerId
            )
          : null;
        const broadcastBuilding = attachTarget || sanitizedBuilding;

        const commitRes = await this.farmLedger.commitBuildWithWorldAtomic({
          uid: playerId,
          buildingType: sanitizedBuilding.type,
          isMove,
          useRawFenceMaterials: Boolean(useRawFenceMaterials),
          commitWorld: () => {
            if (isMove) {
              this.placedBuildings[existingIdx] = sanitizedBuilding;
            } else if (attachTarget && isLampBuildingType(sanitizedBuilding.type)) {
              attachTarget.attachedLampType = sanitizedBuilding.type as LampBuildingType;
            } else {
              this.placedBuildings.push(sanitizedBuilding);
            }
          },
          rollbackWorld: () => {
            if (isMove && prevBuilding) {
              this.placedBuildings[existingIdx] = prevBuilding;
            } else if (attachTarget) {
              delete attachTarget.attachedLampType;
            } else if (!isMove) {
              const rmIdx = this.placedBuildings.findIndex((b) => b.id === sanitizedBuilding.id);
              if (rmIdx !== -1) this.placedBuildings.splice(rmIdx, 1);
            }
          },
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('placedBuildings', this.placedBuildings),
              this.state.storage.put('playerInventories', economy.inventories),
            ]);
          },
        });

        if (!commitRes.ok) {
          ws.send(
            JSON.stringify({
              type: 's:build_rejected',
              payload: {
                buildingId: building.id,
                code: commitRes.code || 'BUILD_REJECTED',
                message: commitRes.reason || 'ဆောက်လုပ်၍မရပါ',
                isMove,
                prevBuilding,
                inventorySlots: commitRes.inventorySlots,
              },
            })
          );
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: commitRes.code || 'BUILD_REJECTED',
                message: commitRes.reason || 'ဆောက်လုပ်၍မရပါ',
              },
            })
          );
          return;
        }

        if (!isMove && isHouseType(broadcastBuilding.type)) {
          const { created } = getOrCreateHouseInteriorRecord(this.houseInteriors, broadcastBuilding);
          if (created) {
            await this.state.storage.put('houseInteriors', this.houseInteriors);
          }
        }

        if (!isMove) {
          ws.send(
            JSON.stringify({
              type: 's:inventory_sync',
              payload: {
                ok: true,
                inventorySlots: commitRes.inventorySlots,
              },
            })
          );
        }

        // Broadcast to ALL players
        const buildMsg: ServerMessage = {
          type: 's:building_placed',
          payload: {
            building: broadcastBuilding,
          },
        };
        this.broadcast(buildMsg);
        break;
      }

      case 'c:dismantle_request': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;

        const { buildingId } = msg.payload;
        const check = validateDismantleAction(
          this.placedBuildings,
          buildingId,
          playerId,
          this.farmLedger.serializeOwners()
        );
        if (!check.allowed) {
          const target =
            check.code === 'NOT_FOUND'
              ? undefined
              : this.placedBuildings.find((b) => b.id === buildingId);
          ws.send(
            JSON.stringify({
              type: 's:dismantle_rejected',
              payload: {
                buildingId,
                code: check.code || 'FORBIDDEN',
                message: check.reason || 'You can only dismantle your own structures.',
                building: target,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: check.code || 'FORBIDDEN',
                message: check.reason || 'You can only dismantle your own structures.',
              },
            })
          );
          return;
        }

        const idx = this.placedBuildings.findIndex((b) => b.id === buildingId);
        if (idx === -1) return;
        const target = this.placedBuildings[idx];

        const interiorCheck = canDismantleHouseInteriorCheck(target, this.houseInteriors[buildingId]);
        if (!interiorCheck.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:dismantle_rejected',
              payload: {
                buildingId,
                code: interiorCheck.code || 'HOUSE_INTERIOR_NOT_EMPTY',
                message: interiorCheck.reason || 'အိမ်ထဲတွင် ကိုယ်ပိုင်ပရိဘောဂများ ရှိနေပါသေးသည်',
                building: target,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: interiorCheck.code || 'HOUSE_INTERIOR_NOT_EMPTY',
                message: interiorCheck.reason || 'အိမ်ထဲတွင် ကိုယ်ပိုင်ပရိဘောဂများ ရှိနေပါသေးသည်',
              },
            })
          );
          return;
        }

        const prevInterior = this.houseInteriors[buildingId];
        const dismantleRes = await this.farmLedger.commitDismantleWithWorldAtomic({
          uid: playerId,
          buildingType: target.type,
          extraRefundItem:
            target.type === 'fence_corner_post' && isLampBuildingType(target.attachedLampType)
              ? target.attachedLampType
              : undefined,
          commitWorld: () => {
            const currentIdx = this.placedBuildings.findIndex((b) => b.id === buildingId);
            if (currentIdx !== -1) this.placedBuildings.splice(currentIdx, 1);
            if (this.houseInteriors[buildingId]) {
              delete this.houseInteriors[buildingId];
            }
          },
          rollbackWorld: () => {
            if (!this.placedBuildings.some((b) => b.id === buildingId)) {
              this.placedBuildings.splice(Math.min(idx, this.placedBuildings.length), 0, target);
            }
            if (prevInterior) {
              this.houseInteriors[buildingId] = prevInterior;
            }
          },
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('placedBuildings', this.placedBuildings),
              this.state.storage.put('playerInventories', economy.inventories),
              ...(prevInterior ? [this.state.storage.put('houseInteriors', this.houseInteriors)] : []),
            ]);
          },
        });

        if (!dismantleRes.ok) {
          ws.send(
            JSON.stringify({
              type: 's:dismantle_rejected',
              payload: {
                buildingId,
                code: dismantleRes.code || 'DISMANTLE_REJECTED',
                message: dismantleRes.reason || 'ဖျက်သိမ်း၍မရပါ',
                building: target,
                inventorySlots: dismantleRes.inventorySlots,
              },
            })
          );
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: dismantleRes.code || 'DISMANTLE_REJECTED',
                message: dismantleRes.reason || 'ဖျက်သိမ်း၍မရပါ',
              },
            })
          );
          return;
        }

        if (isHouseType(target.type)) {
          const exitPos = resolveSafeOutdoorExitForHouse(target);
          for (const occ of getHouseOccupants(this.players.values(), buildingId)) {
            occ.interiorHouseId = null;
            occ.positionX = exitPos.tileX;
            occ.positionY = exitPos.tileY;
            occ.movementState = 'idle';
            occ.lastUpdate = Date.now();
            this.sendToPlayer(occ.playerId, {
              type: 's:house_evicted',
              payload: {
                houseId: buildingId,
                exitTileX: exitPos.tileX,
                exitTileY: exitPos.tileY,
                reason: 'အိမ်ကို ဖျက်သိမ်းလိုက်သဖြင့် အပြင်သို့ ပြန်ထွက်ပေးလိုက်ပါသည်',
              },
            });
            this.broadcast({
              type: 's:player_moved',
              payload: {
                playerId: occ.playerId,
                x: occ.positionX,
                y: occ.positionY,
                direction: occ.facingDirection,
                isMoving: false,
                action: 'idle',
                interiorHouseId: null,
              },
            });
          }
        }

        this.releaseBenchById(buildingId, true);

        ws.send(
          JSON.stringify({
            type: 's:inventory_sync',
            payload: {
              ok: true,
              inventorySlots: dismantleRes.inventorySlots,
            },
          })
        );

        const dismantleMsg: ServerMessage = {
          type: 's:building_dismantled',
          payload: {
            buildingId,
          },
        };
        this.broadcast(dismantleMsg);
        break;
      }

      case 'c:craft_request': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`craft:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:craft_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                recipeId: typeof msg.payload?.recipeId === 'string' ? msg.payload.recipeId : '',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
                code: 'RATE_LIMITED',
                reason: 'ဖန်တီးမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }
        const craftRes = await this.farmLedger.craftRecipeAtomic({
          uid: playerId,
          recipeId: msg.payload?.recipeId,
          txId: msg.payload?.txId,
          persist: async (economy) => {
            await this.state.storage.put('playerInventories', economy.inventories);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:craft_result',
            payload: craftRes,
          })
        );
        break;
      }

      case 'c:storage_transfer': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`storage:${playerId}`, 45, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:storage_transfer_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                buildingId: typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId : '',
                direction: msg.payload?.direction === 'withdraw' ? 'withdraw' : 'deposit',
                itemId: typeof msg.payload?.itemId === 'string' ? msg.payload.itemId : '',
                quantity: 0,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
                code: 'RATE_LIMITED',
                reason: 'သေတ္တာအသုံးပြုမှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }
        const targetBox = this.placedBuildings.find((b) => b.id === msg.payload?.buildingId);
        const transferRes = await this.farmLedger.transferStorageBoxAtomic({
          uid: playerId,
          txId: msg.payload?.txId,
          building: targetBox,
          direction: msg.payload?.direction,
          itemId: msg.payload?.itemId,
          quantity: msg.payload?.quantity,
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('placedBuildings', this.placedBuildings),
              this.state.storage.put('playerInventories', economy.inventories),
            ]);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:storage_transfer_result',
            payload: transferRes,
          })
        );
        break;
      }

      case 'c:discard_item': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`discard:${playerId}`, 45, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:discard_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                itemId: typeof msg.payload?.itemId === 'string' ? msg.payload.itemId : '',
                quantity: typeof msg.payload?.quantity === 'number' ? msg.payload.quantity : 0,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
                code: 'RATE_LIMITED',
                reason: 'ပစ္စည်းစွန့်ပစ်မှု တောင်းဆိုမှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }
        const discardRes = await this.farmLedger.discardItemAtomic({
          uid: playerId,
          txId: msg.payload?.txId,
          itemId: msg.payload?.itemId,
          quantity: msg.payload?.quantity,
          persist: async (economy) => {
            await this.state.storage.put('playerInventories', economy.inventories);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:discard_result',
            payload: discardRes,
          })
        );
        break;
      }

      case 'c:shop_trade': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`shop_trade:${playerId}`, 45, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:shop_trade_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                action: msg.payload?.action,
                itemId: msg.payload?.itemId,
                quantity: typeof msg.payload?.quantity === 'number' ? msg.payload.quantity : undefined,
                balance: this.farmLedger.getPlayerGold(playerId),
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
                ownedClothing: this.farmLedger.getPlayerOwnedClothing(playerId),
                code: 'RATE_LIMITED',
                reason: 'အရောင်းအဝယ် တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              },
            })
          );
          return;
        }
        const trade = await this.farmLedger.applyVerifiedShopTradeAtomic({
          uid: playerId,
          payload: msg.payload || {},
          persist: async (economy) => {
            await this.persistEconomyStorage(economy);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:shop_trade_result',
            payload: {
              ok: trade.ok,
              txId: trade.txId,
              action: trade.action,
              itemId: trade.itemId,
              quantity: trade.quantity,
              balance: trade.balance,
              inventorySlots: trade.inventorySlots,
              ownedClothing: trade.ownedClothing,
              reason: trade.reason,
              code: trade.code,
              deduplicated: trade.deduplicated,
            },
          })
        );
        if (
          trade.ok &&
          !trade.deduplicated &&
          trade.action === 'sell_item' &&
          trade.itemId &&
          ITEMS[trade.itemId as keyof typeof ITEMS]?.category === 'crop'
        ) {
          await this.applyServerGameplayProgress({
            playerId,
            action: 'sell_crop',
            amount: trade.quantity || 1,
            itemId: trade.itemId,
            dedupKey: trade.txId ? `sell:${trade.txId}` : undefined,
          });
        }
        break;
      }

      case 'c:buy_farm_plot': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`buy_farm_plot:${playerId}`, 12, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:farm_plot_purchase_result',
              payload: {
                ok: false,
                plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                code: 'PURCHASE_IN_PROGRESS',
                message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                remainingGold: this.farmLedger.getPlayerGold(playerId),
              },
            })
          );
          return;
        }
        const player = this.players.get(playerId);
        const result = await this.farmLedger.purchasePlotAtomic({
          txId: msg.payload?.txId,
          plotId: msg.payload?.plotId,
          buyerUid: playerId,
          buyerName: player?.playerName || 'Settler',
          persist: async (owners, goldBalances) => {
            await Promise.all([
              this.state.storage.put('farmPlotOwners', owners),
              this.state.storage.put('playerGoldBalances', goldBalances),
            ]);
          },
        });
        const postWaterState = this.farmLedger.getPlayerWaterState(playerId);
        ws.send(
          JSON.stringify({
            type: 's:farm_plot_purchase_result',
            payload: {
              ...result,
              playerWater: {
                units: postWaterState.units,
                maxUnits: postWaterState.maxUnits,
              },
            },
          })
        );
        if (result.ok && result.owner) {
          this.broadcast({
            type: 's:farm_plot_updated',
            payload: {
              plotId: result.plotId,
              owner: result.owner,
              farmPlotOwners: this.farmLedger.serializeOwners(),
            },
          });
        }
        break;
      }

      case 'c:buy_land_parcel': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`buy_land_parcel:${playerId}`, 16, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:land_parcel_purchase_result',
              payload: {
                ok: false,
                parcelId: typeof msg.payload?.parcelId === 'string' ? msg.payload.parcelId : '',
                code: 'PURCHASE_IN_PROGRESS',
                message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                remainingGold: this.farmLedger.getPlayerGold(playerId),
              },
            })
          );
          return;
        }
        const player = this.players.get(playerId);
        const result = await this.landParcelService.purchaseParcelAtomic({
          txId: msg.payload?.txId,
          parcelId: msg.payload?.parcelId,
          buyerUid: playerId,
          buyerName: player?.playerName || 'Settler',
          farmLedger: this.farmLedger,
          persist: async (landParcels, goldBalances) => {
            await Promise.all([
              this.state.storage.put('landParcelOwners', landParcels),
              this.state.storage.put('playerGoldBalances', goldBalances),
            ]);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:land_parcel_purchase_result',
            payload: result,
          })
        );
        if (result.ok && result.owner) {
          this.broadcast({
            type: 's:land_parcels_updated',
            payload: {
              parcelId: result.parcelId,
              owner: result.owner,
              landParcels: this.landParcelService.serializeParcels(),
            },
          });
        }
        break;
      }

      case 'c:buy_ranch_plot': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`buy_ranch_plot:${playerId}`, 16, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:ranch_plot_purchase_result',
              payload: {
                ok: false,
                plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                code: 'PURCHASE_IN_PROGRESS',
                message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                remainingGold: this.farmLedger.getPlayerGold(playerId),
              },
            })
          );
          return;
        }
        const player = this.players.get(playerId);
        const result = await this.ranchLandService.purchasePlotAtomic({
          txId: msg.payload?.txId,
          plotId: msg.payload?.plotId,
          buyerUid: playerId,
          buyerName: player?.playerName || 'Settler',
          farmLedger: this.farmLedger,
          persist: async (ranchPlots, goldBalances) => {
            await Promise.all([
              this.state.storage.put('ranchPlotOwners', ranchPlots),
              this.state.storage.put('playerGoldBalances', goldBalances),
            ]);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:ranch_plot_purchase_result',
            payload: result,
          })
        );
        if (result.ok && result.owner) {
          this.broadcast({
            type: 's:ranch_plots_updated',
            payload: {
              plotId: result.plotId,
              owner: result.owner,
              ranchPlots: this.ranchLandService.serializePlots(),
            },
          });
        }
        break;
      }

      case 'c:buy_pet': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`buy_pet:${playerId}`, 12, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:pet_purchase_result',
            payload: { ok: false, code: 'RATE_LIMITED', message: 'ခဏစောင့်ပြီး ထပ်မံကြိုးစားပါ' },
          }));
          return;
        }
        const player = this.players.get(playerId);
        const result = await this.petService.buyPetAtomic({
          txId: msg.payload?.txId,
          buyerUid: playerId,
          buyerName: player?.playerName || 'Settler',
          breedId: msg.payload?.breedId,
          customName: msg.payload?.name,
          placedBuildings: this.placedBuildings,
          houseInteriors: this.houseInteriors,
          farmLedger: this.farmLedger,
          persist: async (bundle, goldBalances) => {
            await Promise.all([
              this.state.storage.put('playerPets', bundle.playerPets),
              this.state.storage.put('petStates', bundle.petStates),
              this.state.storage.put('petCareState', bundle.petCareState),
              this.state.storage.put('petFurnitureAssignments', bundle.petFurnitureAssignments),
              this.state.storage.put('playerGoldBalances', goldBalances),
            ]);
          },
        });
        ws.send(JSON.stringify({ type: 's:pet_purchase_result', payload: result }));
        if (result.ok) {
          this.broadcast({ type: 's:pets_updated', payload: this.petService.serializeBundle() });
        }
        break;
      }

      case 'c:buy_pet_food': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = await this.petService.buyPetFoodAtomic({
          txId: msg.payload?.txId,
          buyerUid: playerId,
          itemId: msg.payload?.itemId,
          quantity: msg.payload?.quantity,
          farmLedger: this.farmLedger,
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('playerGoldBalances', economy.goldBalances),
              this.state.storage.put('playerInventories', economy.inventories),
            ]);
          },
        });
        ws.send(JSON.stringify({ type: 's:pet_food_result', payload: result }));
        break;
      }

      case 'c:feed_pet': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = await this.petService.feedPetAtomic({
          txId: msg.payload?.txId,
          actorUid: playerId,
          petId: msg.payload?.petId,
          foodItemId: msg.payload?.foodItemId,
          farmLedger: this.farmLedger,
          persist: async (economy, bundle) => {
            await Promise.all([
              this.state.storage.put('playerInventories', economy.inventories),
              this.state.storage.put('petCareState', bundle.petCareState),
              this.state.storage.put('petStates', bundle.petStates),
            ]);
          },
        });
        ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
        if (result.ok) {
          this.broadcast({ type: 's:pets_updated', payload: this.petService.serializeBundle() });
        }
        break;
      }

      case 'c:rename_pet': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = this.petService.renamePet({
          actorUid: playerId,
          petId: msg.payload?.petId,
          newName: msg.payload?.name,
        });
        ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
        if (result.ok) {
          void this.state.storage.put('playerPets', this.petService.serializePets());
          this.broadcast({ type: 's:pets_updated', payload: { playerPets: this.petService.serializePets() } });
        }
        break;
      }

      case 'c:set_pet_mode': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = this.petService.setPetMode({
          actorUid: playerId,
          petId: msg.payload?.petId,
          mode: msg.payload?.mode,
          locationScope: msg.payload?.locationScope,
          tileX: msg.payload?.tileX,
          tileY: msg.payload?.tileY,
        });
        ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
        if (result.ok) {
          void this.state.storage.put('petStates', this.petService.serializeStates());
          this.broadcast({ type: 's:pets_updated', payload: { petStates: this.petService.serializeStates() } });
        }
        break;
      }

      case 'c:set_pet_carry': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = this.petService.setPetCarry({
          actorUid: playerId,
          petId: msg.payload?.petId,
          carry: Boolean(msg.payload?.carry),
          dropTileX: msg.payload?.dropTileX,
          dropTileY: msg.payload?.dropTileY,
          locationScope: msg.payload?.locationScope,
        });
        ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
        if (result.ok) {
          void this.state.storage.put('petStates', this.petService.serializeStates());
          this.broadcast({ type: 's:pets_updated', payload: { petStates: this.petService.serializeStates() } });
        }
        break;
      }

      case 'c:play_pet': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = this.petService.interactPetPlay({
          actorUid: playerId,
          petId: msg.payload?.petId,
        });
        ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
        if (result.ok) {
          void this.state.storage.put('petCareState', this.petService.serializeCare());
          this.broadcast({
            type: 's:pets_updated',
            payload: { petCareState: this.petService.serializeCare(), petStates: this.petService.serializeStates() },
          });
        }
        break;
      }

      case 'c:sync_pet_pos': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const updated = this.petService.syncPetPosition({
          actorUid: playerId,
          petId: msg.payload?.petId,
          tileX: msg.payload?.tileX,
          tileY: msg.payload?.tileY,
          facing: msg.payload?.facing,
          animation: msg.payload?.animation,
          locationScope: msg.payload?.locationScope,
        });
        if (updated) {
          this.broadcast({ type: 's:pet_pos_updated', payload: { petState: updated } });
        }
        break;
      }

      case 'c:buy_ranch_animal': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`buy_ranch_animal:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:ranch_animal_purchase_result',
              payload: {
                ok: false,
                animalType: typeof msg.payload?.animalType === 'string' ? msg.payload.animalType : '',
                ranchPlotId: typeof msg.payload?.ranchPlotId === 'string' ? msg.payload.ranchPlotId : '',
                code: 'PURCHASE_IN_PROGRESS',
                message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                remainingGold: this.farmLedger.getPlayerGold(playerId),
              },
            })
          );
          return;
        }
        const player = this.players.get(playerId);
        const result = await this.livestockService.purchaseAnimalAtomic({
          txId: msg.payload?.txId,
          animalType: msg.payload?.animalType,
          ranchPlotId: msg.payload?.ranchPlotId,
          requestedGender: msg.payload?.gender,
          buyerUid: playerId,
          buyerName: player?.playerName || 'Settler',
          farmLedger: this.farmLedger,
          ranchLandService: this.ranchLandService,
          persist: async (ranchAnimals, goldBalances) => {
            await Promise.all([
              this.state.storage.put('ranchAnimals', ranchAnimals),
              this.state.storage.put('playerGoldBalances', goldBalances),
            ]);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:ranch_animal_purchase_result',
            payload: result,
          })
        );
        if (result.ok && result.animal) {
          const buyNow = Date.now();
          const buyClock = getServerWorldClockSnapshot(buyNow);
          if (!result.deduplicated) {
            const nextLedger = this.ranchEconomyService.recordAnimalPurchase({
              ownerId: playerId,
              animalType: result.animal.animalType,
              animalId: result.animal.animalId,
              goldPaid: result.animal.purchasePrice,
              gameDay: buyClock.dayNumber,
              nowMs: buyNow,
              txId: result.txId,
            });
            await this.state.storage.put(
              RANCH_ECONOMY_LEDGER_KEY,
              this.ranchEconomyService.serializeEconomyLedgers()
            );
            ws.send(JSON.stringify({
              type: 's:ranch_economy_updated',
              payload: {
                ranchProductStorage: this.ranchEconomyService.serializeProductStorage(),
                ranchEconomyLedger: nextLedger,
                currentGameDay: buyClock.dayNumber,
              },
            }));
          }
          await this.syncRanchGameDay(buyNow, buyClock, false);
          this.ranchAnimalSimulation.syncEntities({
            animals: this.livestockService.getAllOwnedAnimals(),
            buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
            serverMap: this.serverMap,
            nowMs: buyNow,
          });
          this.broadcast({
            type: 's:ranch_animals_updated',
            payload: {
              animal: this.livestockService.getAnimal(result.animal.animalId) || result.animal,
              ranchAnimals: this.livestockService.serializeAnimals(),
            },
          });
        }
        break;
      }

      case 'c:place_ranch_building': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`ranch_build:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_building_result',
            payload: { ok: false, action: 'place', code: 'RATE_LIMITED', message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)' },
          }));
          return;
        }
        const player = this.players.get(playerId);
        const result = await this.ranchBuildingService.placeBuildingAtomic({
          txId: msg.payload?.txId,
          type: msg.payload?.type,
          ranchPlotId: msg.payload?.ranchPlotId,
          tileX: msg.payload?.tileX,
          tileY: msg.payload?.tileY,
          actorUid: playerId,
          actorName: player?.playerName || 'Settler',
          ranchLandService: this.ranchLandService,
          serverMap: this.serverMap,
          placedBuildings: this.placedBuildings,
          persist: async (ranchBuildings) => {
            await this.state.storage.put('ranchBuildings', ranchBuildings);
          },
        });
        ws.send(JSON.stringify({ type: 's:ranch_building_result', payload: result }));
        if (result.ok) {
          this.broadcast({
            type: 's:ranch_buildings_updated',
            payload: { ranchBuildings: this.ranchBuildingService.serializeBuildings() },
          });
        }
        break;
      }

      case 'c:move_ranch_building': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = await this.ranchBuildingService.moveBuildingAtomic({
          txId: msg.payload?.txId,
          buildingId: msg.payload?.buildingId,
          tileX: msg.payload?.tileX,
          tileY: msg.payload?.tileY,
          actorUid: playerId,
          serverMap: this.serverMap,
          placedBuildings: this.placedBuildings,
          persist: async (ranchBuildings) => {
            await this.state.storage.put('ranchBuildings', ranchBuildings);
          },
        });
        ws.send(JSON.stringify({ type: 's:ranch_building_result', payload: result }));
        if (result.ok) {
          this.ranchAnimalSimulation.syncEntities({
            animals: this.livestockService.getAllOwnedAnimals(),
            buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
            serverMap: this.serverMap,
            nowMs: Date.now(),
          });
          this.broadcast({
            type: 's:ranch_buildings_updated',
            payload: { ranchBuildings: this.ranchBuildingService.serializeBuildings() },
          });
        }
        break;
      }

      case 'c:remove_ranch_building': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = await this.ranchBuildingService.removeBuildingAtomic({
          txId: msg.payload?.txId,
          buildingId: msg.payload?.buildingId,
          actorUid: playerId,
          unassignAnimals: (bId) => this.livestockService.unassignAnimalsFromBuilding(bId),
          rollbackUnassign: (ids, bId) => this.livestockService.rollbackUnassign(ids, bId),
          persist: async (ranchBuildings) => {
            await Promise.all([
              this.state.storage.put('ranchBuildings', ranchBuildings),
              this.state.storage.put('ranchAnimals', this.livestockService.serializeAnimals()),
            ]);
          },
        });
        ws.send(JSON.stringify({ type: 's:ranch_building_result', payload: result }));
        if (result.ok) {
          const now = Date.now();
          this.ranchAnimalSimulation.syncEntities({
            animals: this.livestockService.getAllOwnedAnimals(),
            buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
            serverMap: this.serverMap,
            nowMs: now,
          });
          const nextStates = this.ranchAnimalSimulation.serializeStates();
          void this.state.storage.put('ranchAnimalStates', nextStates);
          this.broadcast({
            type: 's:ranch_buildings_updated',
            payload: { ranchBuildings: this.ranchBuildingService.serializeBuildings() },
          });
          this.broadcast({
            type: 's:ranch_animals_updated',
            payload: { ranchAnimals: this.livestockService.serializeAnimals() },
          });
          this.broadcast({
            type: 's:ranch_animals_motion',
            payload: { states: nextStates, serverTime: now },
          });
        }
        break;
      }

      case 'c:assign_ranch_animal': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const result = await this.livestockService.assignAnimalToBuildingAtomic({
          txId: msg.payload?.txId,
          animalId: msg.payload?.animalId,
          buildingId: msg.payload?.buildingId ?? null,
          actorUid: playerId,
          ranchBuildingService: this.ranchBuildingService,
          persist: async (ranchAnimals) => {
            await this.state.storage.put('ranchAnimals', ranchAnimals);
          },
        });
        ws.send(JSON.stringify({ type: 's:ranch_animal_assign_result', payload: result }));
        if (result.ok) {
          const now = Date.now();
          this.ranchAnimalSimulation.syncEntities({
            animals: this.livestockService.getAllOwnedAnimals(),
            buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
            serverMap: this.serverMap,
            nowMs: now,
          });
          const nextStates = this.ranchAnimalSimulation.serializeStates();
          void this.state.storage.put('ranchAnimalStates', nextStates);
          this.broadcast({
            type: 's:ranch_animals_updated',
            payload: { animal: result.animal, ranchAnimals: this.livestockService.serializeAnimals() },
          });
          this.broadcast({
            type: 's:ranch_animals_motion',
            payload: { states: nextStates, serverTime: now },
          });
        }
        break;
      }

      case 'c:buy_ranch_feed': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`buy_ranch_feed:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_feed_purchase_result',
            payload: {
              ok: false,
              itemId: typeof msg.payload?.itemId === 'string' ? msg.payload.itemId : '',
              quantity: Number(msg.payload?.quantity) || 0,
              code: 'RATE_LIMITED',
              message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              remainingGold: this.farmLedger.getPlayerGold(playerId),
            },
          }));
          return;
        }
        const result = await this.livestockCareService.buyFeedAtomic({
          txId: msg.payload?.txId,
          itemId: msg.payload?.itemId,
          quantity: msg.payload?.quantity,
          buyerUid: playerId,
          farmLedger: this.farmLedger,
          persistEconomy: async (economy) => {
            await Promise.all([
              this.state.storage.put('playerGoldBalances', economy.goldBalances),
              this.state.storage.put('playerInventories', economy.inventories),
            ]);
          },
        });
        ws.send(JSON.stringify({
          type: 's:ranch_feed_purchase_result',
          payload: result,
        }));
        if (result.ok && !result.deduplicated && isLivestockFeedItemId(result.itemId)) {
          const feedNow = Date.now();
          const feedClock = getServerWorldClockSnapshot(feedNow);
          const actualGoldPaid = getFeedUnitPrice(result.itemId) * result.quantity;
          const nextLedger = this.ranchEconomyService.recordFeedPurchase({
            ownerId: playerId,
            feedItemId: result.itemId,
            quantity: result.quantity,
            goldPaid: actualGoldPaid,
            gameDay: feedClock.dayNumber,
            nowMs: feedNow,
            txId: result.txId,
          });
          await this.state.storage.put(
            RANCH_ECONOMY_LEDGER_KEY,
            this.ranchEconomyService.serializeEconomyLedgers()
          );
          ws.send(JSON.stringify({
            type: 's:ranch_economy_updated',
            payload: {
              ranchProductStorage: this.ranchEconomyService.serializeProductStorage(),
              ranchEconomyLedger: nextLedger,
              currentGameDay: feedClock.dayNumber,
            },
          }));
        }
        break;
      }

      case 'c:feed_ranch_animals': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`feed_ranch:${playerId}`, 40, 60000);
        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_feed_result',
            payload: {
              ok: false,
              code: 'RATE_LIMITED',
              message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              fedAnimalIds: [],
              skippedAnimalIds: [],
              feedConsumed: {},
              currentGameDay: clock.dayNumber,
            },
          }));
          return;
        }
        await this.syncRanchGameDay(now, clock, true);
        const result = await this.livestockCareService.feedAnimalsAtomic({
          txId: msg.payload?.txId,
          actorUid: playerId,
          animalIds: msg.payload?.animalIds,
          ranchPlotId: msg.payload?.ranchPlotId,
          buildingId: msg.payload?.buildingId,
          currentGameDay: clock.dayNumber,
          nowMs: now,
          farmLedger: this.farmLedger,
          livestockService: this.livestockService,
          ranchLandService: this.ranchLandService,
          persist: async ({ economy, ranchAnimals }) => {
            await Promise.all([
              this.state.storage.put('playerInventories', economy.inventories),
              this.state.storage.put('ranchAnimals', ranchAnimals),
            ]);
          },
        });
        ws.send(JSON.stringify({
          type: 's:ranch_feed_result',
          payload: result,
        }));
        if (result.ok) {
          this.broadcast({
            type: 's:ranch_animals_updated',
            payload: {
              ranchAnimals: this.livestockService.serializeAnimals(),
            },
          });
        }
        break;
      }

      case 'c:start_ranch_breeding': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`start_breeding:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_breeding_result',
            payload: {
              ok: false,
              code: 'RATE_LIMITED',
              message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
              remainingGold: this.farmLedger.getPlayerGold(playerId),
            },
          }));
          return;
        }
        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        await this.syncRanchGameDay(now, clock, true);
        const player = this.players.get(playerId);
        const result = await this.livestockCareService.startBreedingAtomic({
          txId: msg.payload?.txId,
          actorUid: playerId,
          actorName: player?.playerName || 'Settler',
          maleAnimalId: msg.payload?.maleAnimalId,
          femaleAnimalId: msg.payload?.femaleAnimalId,
          currentGameDay: clock.dayNumber,
          nowMs: now,
          farmLedger: this.farmLedger,
          livestockService: this.livestockService,
          ranchLandService: this.ranchLandService,
          persist: async ({ goldBalances, ranchAnimals, ranchBreedingJobs }) => {
            await Promise.all([
              this.state.storage.put('playerGoldBalances', goldBalances),
              this.state.storage.put('ranchAnimals', ranchAnimals),
              this.state.storage.put(RANCH_BREEDING_STORAGE_KEY, ranchBreedingJobs),
            ]);
          },
        });
        ws.send(JSON.stringify({
          type: 's:ranch_breeding_result',
          payload: result,
        }));
        if (result.ok) {
          this.broadcast({
            type: 's:ranch_animals_updated',
            payload: { ranchAnimals: this.livestockService.serializeAnimals() },
          });
          this.broadcast({
            type: 's:ranch_care_updated',
            payload: {
              ranchBreedingJobs: this.livestockCareService.serializeBreedingJobs(),
              ranchCareState: this.livestockCareService.serializeCareState(),
              currentGameDay: clock.dayNumber,
            },
          });
        }
        break;
      }

      case 'c:collect_ranch_products': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`collect_ranch:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_collect_result',
            payload: {
              ok: false,
              buildingId: typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId : '',
              collectedQty: 0,
              remainingPending: 0,
              code: 'RATE_LIMITED',
              message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
            },
          }));
          return;
        }
        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        await this.syncRanchGameDay(now, clock, true);
        const result = await this.ranchEconomyService.collectProductsAtomic({
          txId: msg.payload?.txId,
          actorUid: playerId,
          buildingId: msg.payload?.buildingId,
          currentGameDay: clock.dayNumber,
          nowMs: now,
          ranchBuildingService: this.ranchBuildingService,
          economyLedger: this.farmLedger,
          persistAll: async ({ economy, ranchProductStorage, ranchEconomyLedgers }) => {
            await Promise.all([
              this.state.storage.put('playerInventories', economy.inventories),
              this.state.storage.put(RANCH_PRODUCT_STORAGE_KEY, ranchProductStorage),
              this.state.storage.put(RANCH_ECONOMY_LEDGER_KEY, ranchEconomyLedgers),
            ]);
          },
        });
        ws.send(JSON.stringify({
          type: 's:ranch_collect_result',
          payload: result,
        }));
        if (result.ok) {
          this.broadcast({
            type: 's:ranch_economy_updated',
            payload: {
              ranchProductStorage: this.ranchEconomyService.serializeProductStorage(),
              currentGameDay: clock.dayNumber,
            },
          });
        }
        break;
      }

      case 'c:sell_ranch_products': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`sell_ranch_prod:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_product_sale_result',
            payload: {
              ok: false,
              productId: typeof msg.payload?.productId === 'string' ? msg.payload.productId : '',
              source: msg.payload?.source === 'storage' ? 'storage' : 'inventory',
              soldQty: 0,
              unitPrice: 0,
              goldEarned: 0,
              code: 'RATE_LIMITED',
              message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
            },
          }));
          return;
        }
        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        const result = await this.ranchEconomyService.sellProductsAtomic({
          txId: msg.payload?.txId,
          actorUid: playerId,
          productId: msg.payload?.productId,
          source: msg.payload?.source,
          buildingId: msg.payload?.buildingId,
          quantity: msg.payload?.quantity,
          sellAll: msg.payload?.sellAll,
          currentGameDay: clock.dayNumber,
          nowMs: now,
          ranchBuildingService: this.ranchBuildingService,
          economyLedger: this.farmLedger,
          persistAll: async ({ economy, ranchProductStorage, ranchEconomyLedgers }) => {
            await Promise.all([
              this.state.storage.put('playerGoldBalances', economy.goldBalances),
              this.state.storage.put('playerInventories', economy.inventories),
              this.state.storage.put(RANCH_PRODUCT_STORAGE_KEY, ranchProductStorage),
              this.state.storage.put(RANCH_ECONOMY_LEDGER_KEY, ranchEconomyLedgers),
            ]);
          },
        });
        ws.send(JSON.stringify({
          type: 's:ranch_product_sale_result',
          payload: result,
        }));
        if (result.ok && result.source === 'storage') {
          this.broadcast({
            type: 's:ranch_economy_updated',
            payload: {
              ranchProductStorage: this.ranchEconomyService.serializeProductStorage(),
              currentGameDay: clock.dayNumber,
            },
          });
        }
        break;
      }

      case 'c:sell_live_animal': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`sell_animal:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          ws.send(JSON.stringify({
            type: 's:ranch_animal_sale_result',
            payload: {
              ok: false,
              animalId: typeof msg.payload?.animalId === 'string' ? msg.payload.animalId : '',
              saleCategory: 'live_animal_sale',
              goldEarned: 0,
              code: 'RATE_LIMITED',
              message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
            },
          }));
          return;
        }
        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        const result = await this.ranchEconomyService.sellLiveAnimalAtomic({
          txId: msg.payload?.txId,
          actorUid: playerId,
          animalId: msg.payload?.animalId,
          currentGameDay: clock.dayNumber,
          nowMs: now,
          livestockService: this.livestockService,
          livestockCareService: this.livestockCareService,
          economyLedger: this.farmLedger,
          persistAll: async ({ economy, ranchAnimals, ranchEconomyLedgers }) => {
            await Promise.all([
              this.state.storage.put('playerGoldBalances', economy.goldBalances),
              this.state.storage.put('ranchAnimals', ranchAnimals),
              this.state.storage.put(RANCH_ECONOMY_LEDGER_KEY, ranchEconomyLedgers),
            ]);
          },
        });
        ws.send(JSON.stringify({
          type: 's:ranch_animal_sale_result',
          payload: result,
        }));
        if (result.ok) {
          this.ranchAnimalSimulation.syncEntities({
            animals: this.livestockService.getAllOwnedAnimals(),
            buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
            serverMap: this.serverMap,
            nowMs: now,
          });
          const nextStates = this.ranchAnimalSimulation.serializeStates();
          await this.state.storage.put('ranchAnimalStates', nextStates);
          this.broadcast({
            type: 's:ranch_animals_updated',
            payload: { ranchAnimals: this.livestockService.serializeAnimals() },
          });
          this.broadcast({
            type: 's:ranch_animals_motion',
            payload: { states: nextStates, serverTime: now },
          });
        }
        break;
      }

      case 'c:bench_sit': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const bench = resolveBenchDef(msg.payload?.benchId, this.placedBuildings);
        if (!bench) {
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: { code: 'BENCH_NOT_FOUND', message: 'ထိုင်ခုံတည်နေရာ မတွေ့ရှိပါ' },
            })
          );
          return;
        }

        if (Math.hypot(player.positionX - bench.tileX, player.positionY - bench.tileY) > 3.6) {
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: { code: 'BENCH_TOO_FAR', message: 'ထိုင်ခုံနှင့် အနီးကပ်သွားပြီးမှ ထိုင်ပါ' },
            })
          );
          return;
        }

        this.releasePlayerBenchSeat(playerId, false);
        const maxOccupants = bench.maxOccupants ?? 2;
        const seats = this.getOrInitBenchPair(bench.id, maxOccupants);
        const preferred = msg.payload?.seatIndex;
        let chosen: number | null = null;
        if (
          typeof preferred === 'number' &&
          Number.isInteger(preferred) &&
          preferred >= 0 &&
          preferred < maxOccupants
        ) {
          if (seats[preferred] === null || seats[preferred] === playerId) {
            chosen = preferred;
          }
        }
        if (chosen === null) {
          for (let i = 0; i < maxOccupants; i++) {
            if (seats[i] === null || seats[i] === playerId) {
              chosen = i;
              break;
            }
          }
        }

        if (chosen === null) {
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: 'BENCH_FULL',
                message:
                  maxOccupants === 1
                    ? 'ဤနေရာတွင် အခြားကစားသမား အသုံးပြုနေပါသည်'
                    : maxOccupants > 2
                    ? `ဤ ${maxOccupants} ဦးထိုင် နားနေနေရာတွင် နေရာအားလုံး ပြည့်နေပါပြီ`
                    : 'ဤ ၂ ဦးထိုင်ခုံတွင် နေရာအားလုံး ပြည့်နေပါပြီ',
              },
            })
          );
          return;
        }

        seats[chosen] = playerId;
        player.seatedBenchId = bench.id;
        player.seatedSeatIndex = chosen;
        player.facingDirection = bench.seatOffsets[chosen]?.facing ?? bench.facing;
        player.movementState = 'idle';
        player.animationState = 'none';
        player.lastUpdate = Date.now();

        this.broadcast({
          type: 's:bench_state',
          payload: { benchSeats: this.serializeBenchSeats() },
        });
        break;
      }

      case 'c:bench_stand': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        this.releasePlayerBenchSeat(playerId, true);
        break;
      }

      case 'c:toggle_gate': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const buildingId = typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId : '';
        if (!buildingId) return;

        const target = this.placedBuildings.find((b) => b.id === buildingId);
        if (!target || !isFenceGateType(target.type)) return;

        if (Math.hypot(player.positionX - target.tileX, player.positionY - target.tileY) > 4.2) {
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: { code: 'GATE_TOO_FAR', message: 'တံခါးနှင့် အနီးကပ်သွားပြီးမှ ဖွင့်/ပိတ်ပါ' },
            })
          );
          return;
        }

        target.isOpen = !Boolean(target.isOpen);
        await this.state.storage.put('placedBuildings', this.placedBuildings);
        this.broadcast({
          type: 's:gate_toggled',
          payload: {
            buildingId: target.id,
            isOpen: Boolean(target.isOpen),
          },
        });
        break;
      }

      case 'c:chat': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const text = msg.payload.text?.trim().slice(0, 120);
        if (!text) return;

        const chatMsg: ChatMessage = {
          id: `chat_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          senderId: playerId,
          senderName: player.playerName,
          text,
          timestamp: Date.now(),
        };

        this.chatHistory.push(chatMsg);
        if (this.chatHistory.length > 50) this.chatHistory.shift();

        this.broadcast({
          type: 's:chat',
          payload: chatMsg,
        });
        break;
      }

      case 'c:wildlife_attack': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const rate = this.rateLimiter.check(`wildlife_attack:${playerId}`, 35, 15000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:wildlife_attack_result',
              payload: {
                ok: false,
                wildlifeId: typeof msg.payload?.wildlifeId === 'string' ? msg.payload.wildlifeId : '',
                damage: 0,
                hp: 0,
                maxHp: 0,
                killed: false,
                code: 'RATE_LIMITED',
                reason: 'တိုက်ခိုက်မှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const attackRes = this.wildlifeAuthority.processAttack({
          uid: playerId,
          wildlifeId: typeof msg.payload?.wildlifeId === 'string' ? msg.payload.wildlifeId : '',
          weaponItemId: typeof msg.payload?.toolUsed === 'string' ? msg.payload.toolUsed : undefined,
          playerX: player.positionX,
          playerY: player.positionY,
          inventorySlots: this.farmLedger.getPlayerInventory(playerId),
        });

        if (!attackRes.ok) {
          ws.send(
            JSON.stringify({
              type: 's:wildlife_attack_result',
              payload: {
                ...attackRes,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        if (attackRes.killed && attackRes.dropItem) {
          const grantRes = await this.farmLedger.grantVerifiedItemAtomic({
            uid: playerId,
            itemId: attackRes.dropItem,
            quantity: attackRes.dropQty || 1,
            persist: async (economy) => {
              await this.state.storage.put('playerInventories', economy.inventories);
            },
          });

          if (!grantRes.ok) {
            this.wildlifeAuthority.rollbackKill(attackRes.wildlifeId, attackRes.damage);
            ws.send(
              JSON.stringify({
                type: 's:wildlife_attack_result',
                payload: {
                  ok: false,
                  wildlifeId: attackRes.wildlifeId,
                  kind: attackRes.kind,
                  damage: 0,
                  hp: Math.min(attackRes.maxHp, attackRes.damage),
                  maxHp: attackRes.maxHp,
                  killed: false,
                  code: grantRes.code,
                  reason: grantRes.reason,
                  inventorySlots: grantRes.inventorySlots,
                },
              })
            );
            return;
          }

          ws.send(
            JSON.stringify({
              type: 's:wildlife_attack_result',
              payload: {
                ...attackRes,
                inventorySlots: grantRes.inventorySlots,
              },
            })
          );

          const wildlifeAction: GameplayProgressActionType | null =
            attackRes.kind === 'crocodile'
              ? 'hunt_crocodile'
              : attackRes.kind === 'boar'
              ? 'hunt_boar'
              : attackRes.kind === 'leopard'
              ? 'hunt_leopard'
              : null;
          if (wildlifeAction) {
            await this.applyServerGameplayProgress({
              playerId,
              action: wildlifeAction,
              amount: attackRes.kind === 'crocodile' ? 1 : attackRes.dropQty || 1,
              dedupKey: `wildlife:${attackRes.wildlifeId}:${attackRes.respawnAt || Date.now()}`,
            });
          }
        } else {
          ws.send(
            JSON.stringify({
              type: 's:wildlife_attack_result',
              payload: {
                ...attackRes,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
        }

        this.broadcast({
          type: 's:wildlife_sync',
          payload: {
            wildlife: this.wildlifeAuthority.getWildlifeSnapshot(),
          },
        });
        break;
      }

      case 'c:mushroom_gather': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const rate = this.rateLimiter.check(`mushroom:${playerId}`, 25, 30000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:mushroom_gather_result',
              payload: {
                ok: false,
                nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထပ်မံခူးဆွတ်ပါ',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const clock = getServerWorldClockSnapshot();
        const harvestRes = this.wildlifeAuthority.processMushroomHarvest({
          uid: playerId,
          nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
          clock,
          playerX: player.positionX,
          playerY: player.positionY,
        });

        if (!harvestRes.ok || !harvestRes.itemId) {
          ws.send(
            JSON.stringify({
              type: 's:mushroom_gather_result',
              payload: {
                ...harvestRes,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const grantRes = await this.farmLedger.grantVerifiedItemAtomic({
          uid: playerId,
          itemId: harvestRes.itemId,
          quantity: harvestRes.quantity || 1,
          persist: async (economy) => {
            await this.state.storage.put('playerInventories', economy.inventories);
          },
        });

        if (!grantRes.ok) {
          this.wildlifeAuthority.rollbackMushroomHarvest(harvestRes.nodeId);
          ws.send(
            JSON.stringify({
              type: 's:mushroom_gather_result',
              payload: {
                ok: false,
                nodeId: harvestRes.nodeId,
                code: grantRes.code,
                reason: grantRes.reason,
                inventorySlots: grantRes.inventorySlots,
              },
            })
          );
          return;
        }

        ws.send(
          JSON.stringify({
            type: 's:mushroom_gather_result',
            payload: {
              ...harvestRes,
              inventorySlots: grantRes.inventorySlots,
            },
          })
        );
        this.broadcast({
          type: 's:mushroom_sync',
          payload: {
            nightMushrooms: this.wildlifeAuthority.getNightMushroomsSnapshot(),
          },
        });
        break;
      }

      case 'c:water_farm_plot': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`water_plot:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:farm_water_result',
              payload: {
                ok: false,
                plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ရေလောင်းပါ',
                farmPlotWaterState: { ...this.farmPlotWaterState },
              },
            })
          );
          return;
        }

        const clock = getServerWorldClockSnapshot();
        const waterRes = waterFarmPlotManual({
          uid: playerId,
          plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
          owners: this.farmLedger.serializeOwners(),
          waterState: this.farmPlotWaterState,
          clock,
        });

        if (waterRes.ok && waterRes.changed) {
          this.farmPlotWaterState = waterRes.nextState;
          await this.state.storage.put('farmPlotWaterState', this.farmPlotWaterState);
        }

        let plotCropsChanged = false;
        if (waterRes.ok) {
          const cropsRes = waterAllCropsInPlot({
            uid: playerId,
            plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
            owners: this.farmLedger.serializeOwners(),
            crops: this.farmCropTiles,
            clock,
          });
          if (cropsRes.changed) {
            this.farmCropTiles = cropsRes.nextCrops;
            await this.state.storage.put('farmCropTiles', this.farmCropTiles);
            plotCropsChanged = true;
          }
        }

        ws.send(
          JSON.stringify({
            type: 's:farm_water_result',
            payload: {
              ok: waterRes.ok,
              plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
              code: waterRes.code,
              reason: waterRes.reason,
              record: waterRes.record,
              farmPlotWaterState: { ...this.farmPlotWaterState },
            },
          })
        );

        if (waterRes.ok && waterRes.changed) {
          this.broadcast({
            type: 's:farm_water_sync',
            payload: {
              farmPlotWaterState: { ...this.farmPlotWaterState },
            },
          });
        }
        if (plotCropsChanged) {
          this.broadcast({
            type: 's:farm_crops_sync',
            payload: {
              farmCropTiles: { ...this.farmCropTiles },
            },
          });
        }
        break;
      }

      case 'c:plant_crop': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        const tx = typeof msg.payload?.tx === 'number' ? Math.trunc(msg.payload.tx) : -1;
        const ty = typeof msg.payload?.ty === 'number' ? Math.trunc(msg.payload.ty) : -1;
        const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;
        const seedItemId = typeof msg.payload?.seedItemId === 'string' ? msg.payload.seedItemId : '';

        const rate = this.rateLimiter.check(`crop_act:${playerId}`, 90, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:crop_action_result',
              payload: {
                ok: false,
                txId,
                action: 'plant',
                tx,
                ty,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ဆက်လက်စိုက်ပျိုးပါ',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        const val = validatePlantCropTarget({
          uid: playerId,
          tx,
          ty,
          seedItemId,
          owners: this.farmLedger.serializeOwners(),
          crops: this.farmCropTiles,
          placedBuildings: this.placedBuildings,
        });
        if (!val.ok || !val.plot || !val.spec || !val.key) {
          ws.send(
            JSON.stringify({
              type: 's:crop_action_result',
              payload: {
                ok: false,
                txId,
                action: 'plant',
                tx,
                ty,
                code: val.code,
                reason: val.reason,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const newRecord = createPlantedCropRecord({
          uid: playerId,
          ownerName: player?.playerName || this.knownPlayers.get(playerId)?.playerName || 'Settler',
          tx,
          ty,
          plot: val.plot,
          spec: val.spec,
          clock,
          nowMs: now,
        });
        const prevSnapshot = { ...this.farmCropTiles };
        const commitRes = await this.farmLedger.consumeSeedAndPlantAtomic({
          uid: playerId,
          txId,
          seedItemId: val.spec.seedItemId,
          commitWorld: () => {
            this.farmCropTiles[val.key!] = newRecord;
          },
          rollbackWorld: () => {
            this.farmCropTiles = prevSnapshot;
          },
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('playerInventories', economy.inventories),
              this.state.storage.put('farmCropTiles', this.farmCropTiles),
            ]);
          },
        });

        ws.send(
          JSON.stringify({
            type: 's:crop_action_result',
            payload: {
              ok: commitRes.ok,
              txId,
              action: 'plant',
              tx,
              ty,
              cropId: val.spec.id,
              itemId: val.spec.seedItemId,
              quantity: commitRes.quantity,
              code: commitRes.code,
              reason: commitRes.reason,
              deduplicated: commitRes.deduplicated,
              crop: commitRes.ok ? this.farmCropTiles[val.key] : null,
              inventorySlots: commitRes.inventorySlots,
              farmCropTiles: { ...this.farmCropTiles },
            },
          })
        );

        if (commitRes.ok && !commitRes.deduplicated) {
          this.broadcast({
            type: 's:farm_crops_sync',
            payload: {
              farmCropTiles: { ...this.farmCropTiles },
            },
          });
          await this.applyServerGameplayProgress({
            playerId,
            action: 'plant_crop',
            amount: 1,
            dedupKey: txId ? `plant:${txId}` : `plant:${val.key}:${now}`,
            nowMs: now,
          });
        }
        break;
      }

      case 'c:well_fetch_water': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;
        const rate = this.rateLimiter.check(`well_fetch:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          const curWater = this.farmLedger.getPlayerWaterState(playerId);
          ws.send(
            JSON.stringify({
              type: 's:well_fetch_result',
              payload: {
                ok: false,
                txId,
                waterUnits: curWater.units,
                maxWaterUnits: curWater.maxUnits,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ရေခပ်ပါ',
              },
            })
          );
          return;
        }

        const dist = Math.hypot(
          player.positionX - FARMING_SERVICE_ZONE.well.tileX,
          player.positionY - FARMING_SERVICE_ZONE.well.tileY
        );
        if (dist > 3.2) {
          const curWater = this.farmLedger.getPlayerWaterState(playerId);
          ws.send(
            JSON.stringify({
              type: 's:well_fetch_result',
              payload: {
                ok: false,
                txId,
                waterUnits: curWater.units,
                maxWaterUnits: curWater.maxUnits,
                code: 'WELL_TOO_FAR',
                reason: '💧 ရွာရေတွင်း (35, 87) အနီးသို့ သွားပြီးမှ ရေခပ်ပါ',
              },
            })
          );
          return;
        }

        const fetchRes = await this.farmLedger.fetchWaterFromWellAtomic({
          uid: playerId,
          txId,
          persist: async (waterBalances) => {
            await this.state.storage.put('playerWaterBalances', waterBalances);
          },
        });
        ws.send(
          JSON.stringify({
            type: 's:well_fetch_result',
            payload: fetchRes,
          })
        );
        break;
      }

      case 'c:water_crop': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const tx = typeof msg.payload?.tx === 'number' ? Math.trunc(msg.payload.tx) : -1;
        const ty = typeof msg.payload?.ty === 'number' ? Math.trunc(msg.payload.ty) : -1;
        const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;

        const rate = this.rateLimiter.check(`crop_act:${playerId}`, 90, 60000);
        if (!rate.allowed) {
          const curWater = this.farmLedger.getPlayerWaterState(playerId);
          ws.send(
            JSON.stringify({
              type: 's:crop_action_result',
              payload: {
                ok: false,
                txId,
                action: 'water',
                tx,
                ty,
                waterUnits: curWater.units,
                maxWaterUnits: curWater.maxUnits,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ရေလောင်းပါ',
              },
            })
          );
          return;
        }

        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        const prevSnapshot = { ...this.farmCropTiles };
        let lastWorldCrop: any = null;

        const commitRes = await this.farmLedger.consumeWaterAndWaterSingleCropAtomic({
          uid: playerId,
          commitWorld: () => {
            const waterRes = waterSingleCropTile({
              uid: playerId,
              tx,
              ty,
              owners: this.farmLedger.serializeOwners(),
              crops: this.farmCropTiles,
              clock,
              nowMs: now,
            });
            lastWorldCrop = waterRes.crop || null;
            if (waterRes.ok && waterRes.changed) {
              this.farmCropTiles = waterRes.nextCrops;
            }
            return waterRes;
          },
          rollbackWorld: () => {
            this.farmCropTiles = prevSnapshot;
          },
          persist: async (waterBalances) => {
            await Promise.all([
              this.state.storage.put('farmCropTiles', this.farmCropTiles),
              this.state.storage.put('playerWaterBalances', waterBalances),
            ]);
          },
        });

        ws.send(
          JSON.stringify({
            type: 's:crop_action_result',
            payload: {
              ok: commitRes.ok,
              txId,
              action: 'water',
              tx,
              ty,
              cropId: lastWorldCrop?.cropId,
              waterUnits: commitRes.waterUnits,
              maxWaterUnits: commitRes.maxWaterUnits,
              code: commitRes.code,
              reason: commitRes.reason,
              crop: lastWorldCrop,
              farmCropTiles: { ...this.farmCropTiles },
            },
          })
        );

        if (commitRes.ok) {
          this.broadcast({
            type: 's:farm_crops_sync',
            payload: {
              farmCropTiles: { ...this.farmCropTiles },
            },
          });
        }
        break;
      }

      case 'c:water_crops_batch': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;
        const rawTiles = Array.isArray(msg.payload?.tiles) ? msg.payload.tiles : [];

        const rate = this.rateLimiter.check(`crop_batch:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          const curWater = this.farmLedger.getPlayerWaterState(playerId);
          ws.send(
            JSON.stringify({
              type: 's:water_batch_result',
              payload: {
                ok: false,
                txId,
                wateredTiles: [],
                count: 0,
                waterUnits: curWater.units,
                maxWaterUnits: curWater.maxUnits,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ရေလောင်းပါ',
              },
            })
          );
          return;
        }

        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        const prevSnapshot = { ...this.farmCropTiles };

        const batchRes = await this.farmLedger.waterCropsBatchAtomic({
          uid: playerId,
          txId,
          executeBatch: (availableWaterUnits) => {
            const res = waterSelectedCropTilesBatch({
              uid: playerId,
              tiles: rawTiles,
              owners: this.farmLedger.serializeOwners(),
              crops: this.farmCropTiles,
              clock,
              availableWaterUnits,
              nowMs: now,
            });
            if (res.ok && res.changed) {
              this.farmCropTiles = res.nextCrops;
            }
            return res;
          },
          rollbackWorld: () => {
            this.farmCropTiles = prevSnapshot;
          },
          persist: async (waterBalances) => {
            await Promise.all([
              this.state.storage.put('farmCropTiles', this.farmCropTiles),
              this.state.storage.put('playerWaterBalances', waterBalances),
            ]);
          },
        });

        ws.send(
          JSON.stringify({
            type: 's:water_batch_result',
            payload: {
              ...batchRes,
              farmCropTiles: { ...this.farmCropTiles },
            },
          })
        );

        if (batchRes.ok && batchRes.count > 0 && !batchRes.deduplicated) {
          this.broadcast({
            type: 's:farm_crops_sync',
            payload: {
              farmCropTiles: { ...this.farmCropTiles },
            },
          });
        }
        break;
      }

      case 'c:harvest_crop': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const tx = typeof msg.payload?.tx === 'number' ? Math.trunc(msg.payload.tx) : -1;
        const ty = typeof msg.payload?.ty === 'number' ? Math.trunc(msg.payload.ty) : -1;
        const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;

        const rate = this.rateLimiter.check(`crop_act:${playerId}`, 90, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:crop_action_result',
              payload: {
                ok: false,
                txId,
                action: 'harvest',
                tx,
                ty,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ရိတ်သိမ်းပါ',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const now = Date.now();
        const clock = getServerWorldClockSnapshot(now);
        const val = validateHarvestCropTarget({
          uid: playerId,
          tx,
          ty,
          owners: this.farmLedger.serializeOwners(),
          crops: this.farmCropTiles,
          clock,
          nowMs: now,
        });
        if (!val.ok || !val.key || !val.spec) {
          ws.send(
            JSON.stringify({
              type: 's:crop_action_result',
              payload: {
                ok: false,
                txId,
                action: 'harvest',
                tx,
                ty,
                code: val.code,
                reason: val.reason,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const prevSnapshot = { ...this.farmCropTiles };
        const commitRes = await this.farmLedger.harvestCropAndGrantAtomic({
          uid: playerId,
          txId,
          cropItemId: val.spec.cropItemId,
          quantity: val.spec.harvestYield,
          commitWorld: () => {
            delete this.farmCropTiles[val.key!];
          },
          rollbackWorld: () => {
            this.farmCropTiles = prevSnapshot;
          },
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('playerInventories', economy.inventories),
              this.state.storage.put('farmCropTiles', this.farmCropTiles),
            ]);
          },
        });

        ws.send(
          JSON.stringify({
            type: 's:crop_action_result',
            payload: {
              ok: commitRes.ok,
              txId,
              action: 'harvest',
              tx,
              ty,
              cropId: val.spec.id,
              itemId: val.spec.cropItemId,
              quantity: commitRes.quantity,
              code: commitRes.code,
              reason: commitRes.reason,
              deduplicated: commitRes.deduplicated,
              crop: null,
              inventorySlots: commitRes.inventorySlots,
              farmCropTiles: { ...this.farmCropTiles },
            },
          })
        );

        if (commitRes.ok && !commitRes.deduplicated) {
          this.broadcast({
            type: 's:farm_crops_sync',
            payload: {
              farmCropTiles: { ...this.farmCropTiles },
            },
          });
          await this.applyServerGameplayProgress({
            playerId,
            action: 'harvest_crop',
            amount: val.spec.harvestYield,
            dedupKey: txId ? `harvest:${txId}` : `harvest:${val.key}:${now}`,
            nowMs: now,
          });
        }
        break;
      }

      case 'c:rename_player': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);

        const rate = this.rateLimiter.check(`ws_rename:${playerId}`, 12, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:rename_result',
              payload: {
                ok: false,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထပ်မံကြိုးစားပါ။',
              },
            })
          );
          return;
        }

        const renameRes = await this.saveFoundation.renamePlayerInDO({
          storage: this.state.storage,
          farmLedger: this.farmLedger,
          authenticatedUid: playerId,
          newName: msg.payload?.newName,
          fallbackPlayer: player
            ? {
                name: player.playerName,
                gender: player.gender,
                positionX: player.positionX,
                positionY: player.positionY,
                equippedClothing: player.equippedClothing,
              }
            : undefined,
        });

        ws.send(
          JSON.stringify({
            type: 's:rename_result',
            payload: {
              ok: renameRes.ok,
              playerName: renameRes.playerName,
              lastNameChangedAt: renameRes.lastNameChangedAt ?? null,
              nextEligibleAt: renameRes.nextEligibleAt ?? null,
              remainingDays: renameRes.remainingDays,
              code: renameRes.code,
              reason: renameRes.error,
            },
          })
        );

        if (renameRes.ok && renameRes.playerName) {
          if (player) {
            player.playerName = renameRes.playerName;
            player.lastUpdate = Date.now();
          }
          const knownChanged = upsertKnownPlayerRecord(this.knownPlayers, {
            uid: playerId,
            playerName: renameRes.playerName,
            gender: player?.gender || renameRes.record?.player.gender || 'male',
            lastSeenAt: Date.now(),
          });
          if (knownChanged) {
            void this.persistKnownPlayers();
          }
          let buildingsUpdated = false;
          for (const b of this.placedBuildings) {
            if (b.ownerId === playerId && b.placedBy !== renameRes.playerName) {
              b.placedBy = renameRes.playerName;
              buildingsUpdated = true;
            }
          }
          if (this.landParcelService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
            const nextParcels = this.landParcelService.serializeParcels();
            void this.state.storage.put('landParcelOwners', nextParcels);
            this.broadcast({
              type: 's:land_parcels_updated',
              payload: { landParcels: nextParcels },
            });
          }
          if (this.ranchLandService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
            const nextRanchPlots = this.ranchLandService.serializePlots();
            void this.state.storage.put('ranchPlotOwners', nextRanchPlots);
            this.broadcast({
              type: 's:ranch_plots_updated',
              payload: { ranchPlots: nextRanchPlots },
            });
          }
          if (this.livestockService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
            const nextRanchAnimals = this.livestockService.serializeAnimals();
            void this.state.storage.put('ranchAnimals', nextRanchAnimals);
            this.broadcast({
              type: 's:ranch_animals_updated',
              payload: { ranchAnimals: nextRanchAnimals },
            });
          }
          if (this.ranchBuildingService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
            const nextRanchBuildings = this.ranchBuildingService.serializeBuildings();
            void this.state.storage.put('ranchBuildings', nextRanchBuildings);
            this.broadcast({
              type: 's:ranch_buildings_updated',
              payload: { ranchBuildings: nextRanchBuildings },
            });
          }
          if (buildingsUpdated) {
            void this.state.storage.put('placedBuildings', this.placedBuildings);
          }
          this.broadcast({
            type: 's:player_renamed',
            payload: {
              playerId,
              playerName: renameRes.playerName,
              lastNameChangedAt: renameRes.lastNameChangedAt ?? null,
            },
          });
          this.broadcastOwnerActivityUpdate();
        }
        break;
      }

      case 'c:get_public_profile': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const targetPlayerId =
          typeof msg.payload?.targetPlayerId === 'string'
            ? msg.payload.targetPlayerId.trim()
            : '';

        const rate = this.rateLimiter.check(`ws_pub_prof:${playerId}`, 60, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:public_profile',
              payload: {
                ok: false,
                targetPlayerId,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထပ်မံကြည့်ရှုပါ။',
              },
            })
          );
          return;
        }

        const targetVoicePrivacy = await this.loadOrGetVoicePrivacy(targetPlayerId);
        const lookup = await buildServerVerifiedPublicProfile({
          targetUid: targetPlayerId,
          onlinePlayers: this.players,
          placedBuildings: this.placedBuildings,
          knownPlayers: this.knownPlayers,
          storage: this.state.storage,
          isTargetInVoiceCall: Boolean(this.voiceSignaling.getCallForPlayer(targetPlayerId)),
          targetVoicePrivacy,
        });

        ws.send(
          JSON.stringify({
            type: 's:public_profile',
            payload: {
              ok: lookup.ok,
              targetPlayerId,
              ...(lookup.profile ? { profile: lookup.profile } : {}),
              ...(lookup.code ? { code: lookup.code } : {}),
              ...(lookup.reason ? { reason: lookup.reason } : {}),
            },
          })
        );
        break;
      }

      case 'c:voice_invite': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const deliveries = this.voiceSignaling.handleInvite({
          authenticatedUid: playerId,
          payload: msg.payload,
          onlinePlayers: this.players,
          isPlayerConnected: (uid) => this.isPlayerSocketConnected(uid),
          getVoicePrivacy: (uid) => this.getVoicePrivacyForPlayer(uid),
        });
        this.deliverVoiceMessages(deliveries);
        break;
      }

      case 'c:voice_accept': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const deliveries = this.voiceSignaling.handleAccept({
          authenticatedUid: playerId,
          payload: msg.payload,
        });
        this.deliverVoiceMessages(deliveries);
        break;
      }

      case 'c:voice_reject': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const deliveries = this.voiceSignaling.handleReject({
          authenticatedUid: playerId,
          payload: msg.payload,
        });
        this.deliverVoiceMessages(deliveries);
        break;
      }

      case 'c:voice_signal': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const deliveries = this.voiceSignaling.handleSignal({
          authenticatedUid: playerId,
          payload: msg.payload,
        });
        this.deliverVoiceMessages(deliveries);
        break;
      }

      case 'c:voice_conn_state': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const deliveries = this.voiceSignaling.handleConnectionState({
          authenticatedUid: playerId,
          payload: msg.payload,
        });
        this.deliverVoiceMessages(deliveries);
        break;
      }

      case 'c:voice_end': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const deliveries = this.voiceSignaling.handleEnd({
          authenticatedUid: playerId,
          payload: msg.payload,
        });
        this.deliverVoiceMessages(deliveries);
        break;
      }

      case 'c:update_voice_privacy': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const updated = await this.saveFoundation.updatePlayerVoicePrivacy(
          this.state.storage,
          playerId,
          msg.payload?.voicePrivacy
        );
        this.playerVoicePrivacy.set(playerId, updated);
        ws.send(
          JSON.stringify({
            type: 's:voice_privacy_updated',
            payload: {
              ok: true,
              voicePrivacy: updated,
            },
          })
        );
        this.syncAndBroadcastPlayerVoiceStatus(playerId);
        break;
      }

      case 'c:mailbox_get_inbox': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const summary = await this.mailboxService.getInboxSummary(playerId);
        ws.send(
          JSON.stringify({
            type: 's:mailbox_inbox',
            payload: {
              ok: true,
              unclaimedCount: summary.unclaimedCount,
              maxCapacity: summary.maxCapacity,
              parcels: summary.parcels,
            },
          })
        );
        break;
      }

      case 'c:mailbox_send_gift': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        const rate = this.rateLimiter.check(`mailbox_send:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:mailbox_send_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                recipientUid: typeof msg.payload?.recipientUid === 'string' ? msg.payload.recipientUid : '',
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထပ်မံပေးပို့ပါ။',
              },
            })
          );
          return;
        }
        const res = await this.mailboxService.sendGiftParcel({
          senderUid: playerId,
          senderName: player?.playerName || 'ကစားသမား',
          recipientUid: msg.payload?.recipientUid,
          recipientName: msg.payload?.recipientName,
          placedBuildings: this.placedBuildings,
          items: msg.payload?.items,
          note: msg.payload?.note,
          txId: msg.payload?.txId,
          persistEconomy: (economy) => this.persistEconomyStorage(economy),
        });
        ws.send(
          JSON.stringify({
            type: 's:mailbox_send_result',
            payload: res,
          })
        );
        if (res.ok && res.parcel && !res.deduplicated) {
          this.sendToPlayer(res.recipientUid, {
            type: 's:mailbox_notification',
            payload: {
              unclaimedCount: res.recipientUnclaimedCount ?? 1,
              latestParcel: res.parcel,
            },
          });
        }
        break;
      }

      case 'c:mailbox_claim_parcel': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`mailbox_claim:${playerId}`, 30, 60000);
        if (!rate.allowed) {
          ws.send(
            JSON.stringify({
              type: 's:mailbox_claim_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                parcelId: typeof msg.payload?.parcelId === 'string' ? msg.payload.parcelId : '',
                unclaimedCount: await this.mailboxService.getUnclaimedCount(playerId),
                parcels: [],
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထုတ်ယူပါ။',
              },
            })
          );
          return;
        }
        const res = await this.mailboxService.claimGiftParcel({
          uid: playerId,
          parcelId: msg.payload?.parcelId,
          txId: msg.payload?.txId,
          persistEconomy: (economy) => this.persistEconomyStorage(economy),
        });
        ws.send(
          JSON.stringify({
            type: 's:mailbox_claim_result',
            payload: res,
          })
        );
        break;
      }

      case 'c:get_owner_player_activity': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        if (this.socketIsOwner.get(ws) !== true) {
          ws.send(
            JSON.stringify({
              type: 's:error',
              payload: {
                code: 'FORBIDDEN_OWNER_ONLY',
                message: 'Owner permission required.',
              },
            })
          );
          return;
        }
        const list =
          buildOwnerPlayerActivityList({
            onlinePlayers: this.players,
            knownPlayers: this.knownPlayers,
            isVerifiedOwner: true,
            now: Date.now(),
          }) || [];
        ws.send(
          JSON.stringify({
            type: 's:owner_player_activity',
            payload: {
              players: list,
              updatedAt: Date.now(),
            },
          })
        );
        break;
      }

      case 'c:daily_reward_get': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const state = await this.dailyRewardService.getClientState(playerId, Date.now());
        ws.send(
          JSON.stringify({
            type: 's:daily_reward_state',
            payload: state,
          })
        );
        break;
      }

      case 'c:daily_reward_claim': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`daily_reward_claim:${playerId}`, 20, 60000);
        if (!rate.allowed) {
          const state = await this.dailyRewardService.getClientState(playerId, Date.now());
          ws.send(
            JSON.stringify({
              type: 's:daily_reward_claim_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                goldBalance: this.farmLedger.getPlayerGold(playerId),
                state,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထပ်မံထုတ်ယူပါ။',
              },
            })
          );
          return;
        }
        const res = await this.dailyRewardService.claimDailyReward({
          uid: playerId,
          txId: msg.payload?.txId,
          nowMs: Date.now(),
          persistEconomy: (economy) => this.persistEconomyStorage(economy),
        });
        ws.send(
          JSON.stringify({
            type: 's:daily_reward_claim_result',
            payload: res,
          })
        );
        break;
      }

      case 'c:daily_tasks_get': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const ensured = await this.progressionService.ensurePlayerProgression({
          uid: playerId,
          nowMs: Date.now(),
        });
        ws.send(
          JSON.stringify({
            type: 's:daily_tasks_state',
            payload: ensured.tasksState,
          })
        );
        break;
      }

      case 'c:daily_task_claim': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const rate = this.rateLimiter.check(`daily_task_claim:${playerId}`, 25, 60000);
        if (!rate.allowed) {
          const ensured = await this.progressionService.ensurePlayerProgression({
            uid: playerId,
            nowMs: Date.now(),
          });
          ws.send(
            JSON.stringify({
              type: 's:daily_task_claim_result',
              payload: {
                ok: false,
                txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                taskId: typeof msg.payload?.taskId === 'string' ? msg.payload.taskId : '',
                goldBalance: this.farmLedger.getPlayerGold(playerId),
                tasksState: ensured.tasksState,
                progression: ensured.progression,
                code: 'RATE_LIMITED',
                reason: 'ခဏစောင့်ပြီးမှ ထပ်မံထုတ်ယူပါ။',
              },
            })
          );
          return;
        }
        const res = await this.progressionService.claimDailyTask({
          uid: playerId,
          taskId: msg.payload?.taskId,
          txId: msg.payload?.txId,
          nowMs: Date.now(),
          persistEconomy: (economy) => this.persistEconomyStorage(economy),
        });
        if (res.ok && res.progression) {
          const onlinePlayer = this.players.get(playerId);
          if (onlinePlayer) {
            onlinePlayer.level = res.progression.level;
          }
          if (res.leveledUp) {
            this.broadcast({
              type: 's:player_level_updated',
              payload: {
                playerId,
                level: res.progression.level,
                leveledUp: true,
              },
            });
          }
        }
        ws.send(
          JSON.stringify({
            type: 's:daily_task_claim_result',
            payload: res,
          })
        );
        break;
      }

      case 'c:enter_house': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const buildingId = typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId.trim() : '';
        const building = this.placedBuildings.find((b) => b.id === buildingId);
        const existingInterior = building && isHouseType(building.type)
          ? getOrCreateHouseInteriorRecord(this.houseInteriors, building)
          : null;
        if (existingInterior?.created) {
          await this.state.storage.put('houseInteriors', this.houseInteriors);
        }

        const access = canPlayerEnterHouseInterior({
          building,
          interior: existingInterior?.interior,
          playerId,
        });
        if (!access.allowed || !building || !existingInterior) {
          ws.send(
            JSON.stringify({
              type: 's:house_enter_result',
              payload: {
                ok: false,
                buildingId,
                code: access.code || 'HOUSE_ENTER_DENIED',
                reason: access.reason || 'အိမ်ထဲသို့ ဝင်ရောက်၍မရပါ',
              },
            })
          );
          return;
        }

        if (player.seatedBenchId) {
          this.releasePlayerBenchSeat(playerId, true);
        }

        player.interiorHouseId = building.id;
        player.movementState = 'idle';
        player.animationState = 'none';
        player.lastUpdate = Date.now();

        const occupants = getHouseOccupants(this.players.values(), building.id);
        ws.send(
          JSON.stringify({
            type: 's:house_enter_result',
            payload: {
              ok: true,
              buildingId: building.id,
              interior: existingInterior.interior,
              occupants,
            },
          })
        );

        this.broadcast(
          {
            type: 's:player_moved',
            payload: {
              playerId,
              x: player.positionX,
              y: player.positionY,
              direction: player.facingDirection,
              isMoving: false,
              action: 'idle',
              interiorHouseId: building.id,
            },
          },
          ws
        );
        break;
      }

      case 'c:exit_house': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const player = this.players.get(playerId);
        if (!player) return;

        const targetHouseId =
          player.interiorHouseId ||
          (typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId.trim() : '');
        const building = targetHouseId
          ? this.placedBuildings.find((b) => b.id === targetHouseId)
          : undefined;
        const exitPos = building
          ? resolveSafeOutdoorExitForHouse(building)
          : { tileX: player.positionX, tileY: player.positionY };

        player.interiorHouseId = null;
        player.positionX = exitPos.tileX;
        player.positionY = exitPos.tileY;
        player.facingDirection = 'down';
        player.movementState = 'idle';
        player.animationState = 'none';
        player.lastUpdate = Date.now();

        ws.send(
          JSON.stringify({
            type: 's:house_exit_result',
            payload: {
              ok: true,
              buildingId: targetHouseId || undefined,
              exitTileX: exitPos.tileX,
              exitTileY: exitPos.tileY,
            },
          })
        );

        this.broadcast(
          {
            type: 's:player_moved',
            payload: {
              playerId,
              x: exitPos.tileX,
              y: exitPos.tileY,
              direction: 'down',
              isMoving: false,
              action: 'idle',
              interiorHouseId: null,
            },
          },
          ws
        );
        break;
      }

      case 'c:set_house_privacy': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const houseId = typeof msg.payload?.houseId === 'string' ? msg.payload.houseId.trim() : '';
        const building = this.placedBuildings.find((b) => b.id === houseId);
        if (!building || !isHouseType(building.type)) {
          ws.send(
            JSON.stringify({
              type: 's:house_privacy_updated',
              payload: {
                ok: false,
                houseId,
                visitorPrivacy: 'owner_only',
                code: 'HOUSE_NOT_FOUND',
                reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
              },
            })
          );
          return;
        }
        if ((building.ownerId || '') !== playerId) {
          ws.send(
            JSON.stringify({
              type: 's:house_privacy_updated',
              payload: {
                ok: false,
                houseId,
                visitorPrivacy: this.houseInteriors[houseId]?.visitorPrivacy || 'owner_only',
                code: 'FORBIDDEN_OWNER_ONLY',
                reason: '🔒 အိမ်ပိုင်ရှင်သာ ဝင်ခွင့်စနစ်ကို ပြောင်းလဲနိုင်ပါသည်',
              },
            })
          );
          return;
        }

        const { interior } = getOrCreateHouseInteriorRecord(this.houseInteriors, building);
        const nextPrivacy = normalizeHousePrivacy(msg.payload?.visitorPrivacy);
        interior.visitorPrivacy = nextPrivacy;
        interior.updatedAt = Date.now();
        await this.state.storage.put('houseInteriors', this.houseInteriors);

        ws.send(
          JSON.stringify({
            type: 's:house_privacy_updated',
            payload: {
              ok: true,
              houseId,
              visitorPrivacy: nextPrivacy,
            },
          })
        );

        // If restricted to owner_only, evict any non-owner visitors currently inside
        if (nextPrivacy === 'owner_only') {
          const exitPos = resolveSafeOutdoorExitForHouse(building);
          for (const occ of getHouseOccupants(this.players.values(), houseId)) {
            if (occ.playerId === playerId) continue;
            occ.interiorHouseId = null;
            occ.positionX = exitPos.tileX;
            occ.positionY = exitPos.tileY;
            occ.movementState = 'idle';
            occ.lastUpdate = Date.now();
            this.sendToPlayer(occ.playerId, {
              type: 's:house_evicted',
              payload: {
                houseId,
                exitTileX: exitPos.tileX,
                exitTileY: exitPos.tileY,
                reason: '🔒 အိမ်ပိုင်ရှင်မှ ဧည့်သည်ဝင်ခွင့်ကို ပိတ်လိုက်သဖြင့် အပြင်သို့ ပြန်ထွက်ပေးလိုက်ပါသည်',
              },
            });
            this.broadcast({
              type: 's:player_moved',
              payload: {
                playerId: occ.playerId,
                x: occ.positionX,
                y: occ.positionY,
                direction: occ.facingDirection,
                isMoving: false,
                action: 'idle',
                interiorHouseId: null,
              },
            });
          }
        }

        for (const occ of getHouseOccupants(this.players.values(), houseId)) {
          this.sendToPlayer(occ.playerId, {
            type: 's:house_interior_sync',
            payload: {
              houseId,
              interior,
              lastAction: 'privacy',
            },
          });
        }
        break;
      }

      case 'c:interior_place_furniture': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const houseId = typeof msg.payload?.houseId === 'string' ? msg.payload.houseId.trim() : '';
        const building = this.placedBuildings.find((b) => b.id === houseId);
        if (!building || !isHouseType(building.type)) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: 'HOUSE_NOT_FOUND',
                reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }
        if ((building.ownerId || '') !== playerId) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: 'FORBIDDEN_OWNER_ONLY',
                reason: '🔒 အိမ်ပိုင်ရှင်သာ အတွင်းပရိဘောဂ ပြင်ဆင်နိုင်ပါသည်',
                interior: this.houseInteriors[houseId],
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const { interior } = getOrCreateHouseInteriorRecord(this.houseInteriors, building);
        const prep = buildFurnitureCandidate({
          interior,
          furnitureId: msg.payload?.furnitureId,
          type: msg.payload?.type,
          tileX: msg.payload?.tileX,
          tileY: msg.payload?.tileY,
          rotation: msg.payload?.rotation,
        });
        if (!prep.ok || !prep.candidate) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: prep.code || 'PLACEMENT_INVALID',
                reason: prep.reason || 'ဤနေရာတွင် ပရိဘောဂ ချ၍မရပါ',
                interior,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const candidate = prep.candidate;
        const commitRes = await this.farmLedger.commitInteriorFurniturePlaceAtomic({
          uid: playerId,
          furnitureType: candidate.type,
          isMove: prep.isMove,
          commitInterior: () => {
            if (prep.isMove && prep.existingIndex !== -1) {
              interior.furniture[prep.existingIndex] = candidate;
            } else {
              interior.furniture.push(candidate);
            }
            interior.updatedAt = Date.now();
          },
          rollbackInterior: () => {
            if (prep.isMove && prep.prevItem && prep.existingIndex !== -1) {
              interior.furniture[prep.existingIndex] = prep.prevItem;
            } else if (!prep.isMove) {
              const rmIdx = interior.furniture.findIndex((f) => f.id === candidate.id);
              if (rmIdx !== -1) interior.furniture.splice(rmIdx, 1);
            }
          },
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('houseInteriors', this.houseInteriors),
              this.state.storage.put('playerInventories', economy.inventories),
            ]);
          },
        });

        if (!commitRes.ok) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: commitRes.code || 'FURNITURE_REJECTED',
                reason: commitRes.reason || 'ပရိဘောဂ ထားရှိ၍မရပါ',
                interior,
                inventorySlots: commitRes.inventorySlots,
              },
            })
          );
          return;
        }

        if (!prep.isMove) {
          ws.send(
            JSON.stringify({
              type: 's:inventory_sync',
              payload: {
                ok: true,
                inventorySlots: commitRes.inventorySlots,
              },
            })
          );
        }

        for (const occ of getHouseOccupants(this.players.values(), houseId)) {
          this.sendToPlayer(occ.playerId, {
            type: 's:house_interior_sync',
            payload: {
              houseId,
              interior,
              ...(occ.playerId === playerId ? { inventorySlots: commitRes.inventorySlots } : {}),
              lastAction: prep.isMove ? 'move' : 'place',
              furniture: candidate,
            },
          });
        }
        break;
      }

      case 'c:interior_remove_furniture': {
        const playerId = this.sockets.get(ws);
        if (!playerId) return;
        const houseId = typeof msg.payload?.houseId === 'string' ? msg.payload.houseId.trim() : '';
        const furnitureId = typeof msg.payload?.furnitureId === 'string' ? msg.payload.furnitureId.trim() : '';
        const building = this.placedBuildings.find((b) => b.id === houseId);
        if (!building || !isHouseType(building.type)) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: 'HOUSE_NOT_FOUND',
                reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }
        if ((building.ownerId || '') !== playerId) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: 'FORBIDDEN_OWNER_ONLY',
                reason: '🔒 အိမ်ပိုင်ရှင်သာ ပရိဘောဂ ဖယ်ရှားနိုင်ပါသည်',
                interior: this.houseInteriors[houseId],
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const { interior } = getOrCreateHouseInteriorRecord(this.houseInteriors, building);
        const fIdx = interior.furniture.findIndex((f) => f.id === furnitureId);
        if (fIdx === -1) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: 'FURNITURE_NOT_FOUND',
                reason: 'ပရိဘောဂ ရှာမတွေ့ပါ',
                interior,
                inventorySlots: this.farmLedger.getPlayerInventory(playerId),
              },
            })
          );
          return;
        }

        const removed = interior.furniture[fIdx];
        const removeRes = await this.farmLedger.commitInteriorFurnitureRemoveAtomic({
          uid: playerId,
          furnitureType: removed.type,
          isStarter: Boolean(removed.isStarter),
          commitInterior: () => {
            const cur = interior.furniture.findIndex((f) => f.id === furnitureId);
            if (cur !== -1) interior.furniture.splice(cur, 1);
            interior.updatedAt = Date.now();
          },
          rollbackInterior: () => {
            if (!interior.furniture.some((f) => f.id === furnitureId)) {
              interior.furniture.splice(Math.min(fIdx, interior.furniture.length), 0, removed);
            }
          },
          persist: async (economy) => {
            await Promise.all([
              this.state.storage.put('houseInteriors', this.houseInteriors),
              this.state.storage.put('playerInventories', economy.inventories),
            ]);
          },
        });

        if (!removeRes.ok) {
          ws.send(
            JSON.stringify({
              type: 's:house_furniture_rejected',
              payload: {
                houseId,
                code: removeRes.code || 'REMOVE_REJECTED',
                reason: removeRes.reason || 'ပရိဘောဂ ပြန်သိမ်း၍မရပါ',
                interior,
                inventorySlots: removeRes.inventorySlots,
              },
            })
          );
          return;
        }

        ws.send(
          JSON.stringify({
            type: 's:inventory_sync',
            payload: {
              ok: true,
              inventorySlots: removeRes.inventorySlots,
            },
          })
        );

        for (const occ of getHouseOccupants(this.players.values(), houseId)) {
          this.sendToPlayer(occ.playerId, {
            type: 's:house_interior_sync',
            payload: {
              houseId,
              interior,
              ...(occ.playerId === playerId ? { inventorySlots: removeRes.inventorySlots } : {}),
              lastAction: 'remove',
              furniture: removed,
            },
          });
        }
        break;
      }
    }
  }

  private getOrInitBenchPair(benchId: string, maxOccupants = 2): (string | null)[] {
    const targetLen = maxOccupants > 2 ? maxOccupants : 2;
    let seats = this.benchSeats.get(benchId);
    if (!seats) {
      seats = Array.from({ length: targetLen }, () => null);
      this.benchSeats.set(benchId, seats);
    } else if (seats.length < targetLen) {
      while (seats.length < targetLen) seats.push(null);
    }
    return seats;
  }

  private serializeBenchSeats(): Record<string, (string | null)[]> {
    const out: Record<string, (string | null)[]> = {};
    for (const b of ALL_FIXED_BENCHES) {
      const seats = this.benchSeats.get(b.id);
      out[b.id] = seats ? [seats[0] ?? null, seats[1] ?? null] : [null, null];
    }
    for (const [benchId, seats] of this.benchSeats.entries()) {
      if (FIXED_BENCH_BY_ID.has(benchId)) continue;
      if (seats.some(Boolean)) {
        out[benchId] = seats.map((s) => s ?? null);
      }
    }
    return out;
  }

  private releaseBenchById(benchId: string, broadcastUpdate: boolean): boolean {
    const seats = this.benchSeats.get(benchId);
    if (!seats) return false;
    const hadOccupants = seats.some(Boolean);
    for (const pid of seats) {
      if (!pid) continue;
      const p = this.players.get(pid);
      if (p && p.seatedBenchId === benchId) {
        p.seatedBenchId = undefined;
        p.seatedSeatIndex = undefined;
      }
    }
    this.benchSeats.delete(benchId);
    if (hadOccupants && broadcastUpdate) {
      this.broadcast({
        type: 's:bench_state',
        payload: { benchSeats: this.serializeBenchSeats() },
      });
    }
    return hadOccupants;
  }

  private releasePlayerBenchSeat(playerId: string, broadcastUpdate: boolean): boolean {
    let changed = false;
    for (const [benchId, seats] of Array.from(this.benchSeats.entries())) {
      for (let i = 0; i < seats.length; i++) {
        if (seats[i] === playerId) {
          seats[i] = null;
          changed = true;
        }
      }
      if (!FIXED_BENCH_BY_ID.has(benchId) && !seats.some(Boolean)) {
        this.benchSeats.delete(benchId);
      }
    }
    const player = this.players.get(playerId);
    if (player && (player.seatedBenchId || player.seatedSeatIndex !== undefined)) {
      player.seatedBenchId = undefined;
      player.seatedSeatIndex = undefined;
      changed = true;
    }
    if (changed && broadcastUpdate) {
      this.broadcast({
        type: 's:bench_state',
        payload: { benchSeats: this.serializeBenchSeats() },
      });
    }
    return changed;
  }

  private handleClientDisconnect(ws: any): void {
    const playerId = this.sockets.get(ws);
    this.socketIsOwner.delete(ws);
    if (!playerId) return;

    const prevPlayer = this.players.get(playerId);
    this.sockets.delete(ws);
    this.lastJumpAt.delete(playerId);
    this.fishingTracker.clearPlayer(playerId);
    this.releasePlayerBenchSeat(playerId, true);
    const settledPets = this.petService.onPlayerDisconnect(playerId);
    if (settledPets.length > 0) {
      void this.state.storage.put('petStates', this.petService.serializeStates());
      this.broadcast({ type: 's:pets_updated', payload: { petStates: this.petService.serializeStates() } });
    }
    this.deliverVoiceMessages(this.voiceSignaling.handlePlayerDisconnect(playerId));
    this.players.delete(playerId);
    if (markKnownPlayerDisconnected(this.knownPlayers, playerId, prevPlayer, Date.now())) {
      void this.persistKnownPlayers();
    }

    const leaveMsg: ServerMessage = {
      type: 's:player_left',
      payload: {
        playerId,
        playerCount: this.players.size,
      },
    };
    this.broadcast(leaveMsg);
    this.broadcastOwnerActivityUpdate();
  }

  private checkResourceRespawns(): void {
    const now = Date.now();
    for (const [nodeId, respawnAt] of this.depletedResources.entries()) {
      if (respawnAt <= now) {
        this.depletedResources.delete(nodeId);
        this.broadcast({
          type: 's:resource_respawned',
          payload: { nodeId },
        });
      }
    }
  }

  private async syncRanchGameDay(
    now: number,
    clock: ReturnType<typeof getServerWorldClockSnapshot>,
    broadcastUpdates: boolean
  ): Promise<void> {
    const res = this.livestockCareService.processGameDayAdvance({
      currentGameDay: clock.dayNumber,
      nowMs: now,
      livestockService: this.livestockService,
      ranchBuildingService: this.ranchBuildingService,
      ranchEconomyService: this.ranchEconomyService,
    });
    this.lastRanchGameDayChecked = clock.dayNumber;
    if (!res.changed && !res.productionChanged) return;

    const saves: Promise<unknown>[] = [
      this.state.storage.put('ranchAnimals', res.ranchAnimals),
      this.state.storage.put(RANCH_BREEDING_STORAGE_KEY, res.ranchBreedingJobs),
      this.state.storage.put(RANCH_CARE_STATE_STORAGE_KEY, res.ranchCareState),
    ];
    if (res.productionChanged && res.ranchProductStorage && res.ranchEconomyLedgers) {
      saves.push(
        this.state.storage.put(RANCH_PRODUCT_STORAGE_KEY, res.ranchProductStorage),
        this.state.storage.put(RANCH_ECONOMY_LEDGER_KEY, res.ranchEconomyLedgers)
      );
    }
    await Promise.all(saves);

    if (res.bornOffspring.length > 0) {
      this.ranchAnimalSimulation.syncEntities({
        animals: this.livestockService.getAllOwnedAnimals(),
        buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
        serverMap: this.serverMap,
        nowMs: now,
      });
      const nextStates = this.ranchAnimalSimulation.serializeStates();
      void this.state.storage.put('ranchAnimalStates', nextStates);
      if (broadcastUpdates && this.players.size > 0) {
        this.broadcast({
          type: 's:ranch_animals_motion',
          payload: { states: nextStates, serverTime: now },
        });
      }
    }

    if (broadcastUpdates && this.players.size > 0) {
      this.broadcast({
        type: 's:ranch_animals_updated',
        payload: { ranchAnimals: res.ranchAnimals },
      });
      this.broadcast({
        type: 's:ranch_care_updated',
        payload: {
          ranchBreedingJobs: res.ranchBreedingJobs,
          ranchCareState: res.ranchCareState,
          currentGameDay: clock.dayNumber,
          bornOffspringIds: res.bornOffspring.map((a) => a.animalId),
        },
      });
      if (res.productionChanged) {
        const storageSnap = this.ranchEconomyService.serializeProductStorage();
        for (const [sock, uid] of this.sockets.entries()) {
          if (sock.readyState === 1) {
            sock.send(JSON.stringify({
              type: 's:ranch_economy_updated',
              payload: {
                ranchProductStorage: storageSnap,
                ranchEconomyLedger: this.ranchEconomyService.getPlayerLedger(uid),
                currentGameDay: clock.dayNumber,
              },
            }));
          }
        }
      }
    }
  }

  private tickWorldSystems(): void {
    const now = Date.now();
    this.deliverVoiceMessages(this.voiceSignaling.reconcileExpiredCalls(now));
    const clock = getServerWorldClockSnapshot(now);

    if (clock.dayNumber > this.lastRanchGameDayChecked) {
      this.lastRanchGameDayChecked = clock.dayNumber;
      void this.syncRanchGameDay(now, clock, true);
    }

    const rainWater = applyRainyDayWatering({
      owners: this.farmLedger.serializeOwners(),
      waterState: this.farmPlotWaterState,
      clock,
      nowMs: now,
    });
    if (rainWater.changed) {
      this.farmPlotWaterState = rainWater.nextState;
      void this.state.storage.put('farmPlotWaterState', this.farmPlotWaterState);
      if (this.players.size > 0) {
        this.broadcast({
          type: 's:farm_water_sync',
          payload: {
            farmPlotWaterState: { ...this.farmPlotWaterState },
          },
        });
      }
    }

    const cropSync = reconcileAllCropsWithClock({
      crops: this.farmCropTiles,
      clock,
      nowMs: now,
    });
    if (cropSync.changed) {
      this.farmCropTiles = cropSync.nextCrops;
      void this.state.storage.put('farmCropTiles', this.farmCropTiles);
      if (this.players.size > 0) {
        this.broadcast({
          type: 's:farm_crops_sync',
          payload: {
            farmCropTiles: { ...this.farmCropTiles },
          },
        });
      }
    }

    const activePlayers = Array.from(this.players.values()).map((p) => ({
      uid: p.playerId,
      x: p.positionX,
      y: p.positionY,
    }));
    const tickRes = this.wildlifeAuthority.tick(now, clock, activePlayers, this.placedBuildings);

    if (this.players.size <= 0) return;

    if (tickRes.mushroomsUpdated) {
      this.broadcast({
        type: 's:mushroom_sync',
        payload: {
          nightMushrooms: this.wildlifeAuthority.getNightMushroomsSnapshot(),
        },
      });
    }

    if (tickRes.wildlifeUpdated && now - this.lastWildlifeSyncAt >= 900) {
      this.lastWildlifeSyncAt = now;
      this.broadcast({
        type: 's:wildlife_sync',
        payload: {
          wildlife: this.wildlifeAuthority.getWildlifeSnapshot(),
        },
      });
    }

    // Step 88: Server-authoritative living ranch animal simulation (throttled broadcast & lazy persist)
    if (now - this.lastRanchAnimalTickAt >= 750) {
      const dtMs = this.lastRanchAnimalTickAt > 0 ? now - this.lastRanchAnimalTickAt : 750;
      this.lastRanchAnimalTickAt = now;
      const ranchMotion = this.ranchAnimalSimulation.tick({
        dtMs,
        nowMs: now,
        buildings: Object.values(this.ranchBuildingService.serializeBuildings()),
        serverMap: this.serverMap,
      });
      if (ranchMotion.changed && now - this.lastRanchAnimalBroadcastAt >= 1400) {
        this.lastRanchAnimalBroadcastAt = now;
        this.broadcast({
          type: 's:ranch_animals_motion',
          payload: {
            states: ranchMotion.states,
            serverTime: now,
          },
        });
        if (now - this.lastRanchAnimalPersistAt >= 20000) {
          this.lastRanchAnimalPersistAt = now;
          void this.state.storage.put('ranchAnimalStates', ranchMotion.states);
        }
      }
    }

    const clockPhaseKey = `${clock.season}:${clock.phase}:${clock.weather}:${clock.isNight}`;
    if (clockPhaseKey !== this.lastClockPhaseKey || now - this.lastClockBroadcastAt >= 15000) {
      this.lastClockPhaseKey = clockPhaseKey;
      this.lastClockBroadcastAt = now;
      this.broadcast({
        type: 's:world_clock',
        payload: clock,
      });
    }
  }

  private isPlayerSocketConnected(targetUid: string): boolean {
    for (const [, pid] of this.sockets.entries()) {
      if (pid === targetUid) return true;
    }
    return false;
  }

  private sendToPlayer(targetUid: string, message: ServerMessage): boolean {
    const payload = JSON.stringify(message);
    let sent = false;
    for (const [socket, pid] of this.sockets.entries()) {
      if (pid === targetUid) {
        try {
          socket.send(payload);
          sent = true;
        } catch {
          // Socket might have closed
        }
      }
    }
    return sent;
  }

  private getVoicePrivacyForPlayer(uid: string): VoicePrivacySettings {
    return normalizeVoicePrivacySettings(this.playerVoicePrivacy.get(uid));
  }

  private async loadOrGetVoicePrivacy(uid: string): Promise<VoicePrivacySettings> {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) return normalizeVoicePrivacySettings(undefined);
    const cached = this.playerVoicePrivacy.get(cleanUid);
    if (cached) return normalizeVoicePrivacySettings(cached);
    return this.saveFoundation.getPlayerVoicePrivacy(this.state.storage, cleanUid);
  }

  private syncAndBroadcastPlayerVoiceStatus(uid: string): void {
    const player = this.players.get(uid);
    if (!player) return;
    const privacy = this.getVoicePrivacyForPlayer(uid);
    const acceptsVoiceCalls = privacy.allowIncomingCalls;
    const isInVoiceCall =
      Boolean(this.voiceSignaling.getCallForPlayer(uid)) && !privacy.hideActiveCallStatus;
    player.acceptsVoiceCalls = acceptsVoiceCalls;
    player.isInVoiceCall = isInVoiceCall;
    this.broadcast({
      type: 's:player_voice_status',
      payload: {
        playerId: uid,
        acceptsVoiceCalls,
        isInVoiceCall,
      },
    });
  }

  private deliverVoiceMessages(deliveries: VoiceTargetedDelivery[]): void {
    const affectedUids = new Set<string>();
    for (const delivery of deliveries) {
      this.sendToPlayer(delivery.targetUid, delivery.message);
      const msgType = delivery.message.type;
      if (
        msgType === 's:voice_call_accepted' ||
        msgType === 's:voice_call_state' ||
        msgType === 's:voice_call_ended' ||
        msgType === 's:voice_call_rejected' ||
        msgType === 's:voice_invite_sent'
      ) {
        const payload = delivery.message.payload as { callerUid?: string; receiverUid?: string };
        if (payload?.callerUid) affectedUids.add(payload.callerUid);
        if (payload?.receiverUid) affectedUids.add(payload.receiverUid);
      }
    }
    for (const uid of affectedUids) {
      this.syncAndBroadcastPlayerVoiceStatus(uid);
    }
  }

  private broadcast(message: ServerMessage, excludeWs?: any): void {
    const payload = JSON.stringify(message);
    for (const [socket] of this.sockets.entries()) {
      if (socket !== excludeWs) {
        try {
          socket.send(payload);
        } catch (e) {
          // Socket might have closed
        }
      }
    }
  }
}
