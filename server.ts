/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import dotenv from 'dotenv';
import {
  ActiveAnnouncement,
  ClientMessage,
  PlayerPresenceState,
  ServerMessage,
  WorldSyncState,
  ChatMessage,
} from './src/game/multiplayer/types';
import { ITEMS, MAP_CONFIG } from './src/game/constants';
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
} from './src/game/types';
import { ClothingSystem } from './src/game/systems/ClothingSystem';
import {
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from './src/game/data/AppearanceCatalog';
import { resolveVerifiedTitleState } from './src/game/systems/TitleSystem';
import {
  ALL_FIXED_BENCHES,
  FIXED_BENCH_BY_ID,
  resolveBenchDef,
} from './src/game/data/LakesideBenches';
import {
  isFenceBuildingType,
  isFenceGateType,
  isLampBuildingType,
  normalizeFenceRotation,
} from './src/game/systems/FenceTopology';
import { isDecorativePathType } from './src/game/systems/PathTopology';
import {
  createAuthoritativeServerMap,
  findAttachableCornerPost,
  getAuthoritativeFootprint,
  validateDismantleAction,
  validateServerOrClientBuild,
} from './src/game/systems/LandOwnershipSystem';
import { buildServerVerifiedPublicProfile } from './server/player/publicProfileService';
import { verifyFirebaseIdToken } from './server/auth/tokenVerifier';
import {
  fetchVerifiedFirestorePlayerEconomy,
  VerifiedGoldSeedResult,
  VerifiedPlayerEconomySeedResult,
} from './server/farm/firestoreGoldSync';
import { EconomyPersistPayload, FarmPlotServerLedger } from './server/farm/farmPlotService';
import { LandParcelService } from './server/land/landParcelService';
import { RanchLandService } from './server/ranch/ranchLandService';
import { PetService } from './server/pets/petService';
import { LivestockService } from './server/ranch/livestockService';
import { LivestockCareService } from './server/ranch/livestockCareService';
import {
  RANCH_ECONOMY_LEDGER_KEY,
  RANCH_PRODUCT_STORAGE_KEY,
  RanchEconomyService,
} from './server/ranch/ranchEconomyService';
import { RanchBuildingService } from './server/ranch/ranchBuildingService';
import { RanchAnimalSimulation } from './server/ranch/ranchAnimalSimulation';
import {
  getFeedUnitPrice,
  isLivestockFeedItemId,
  RANCH_BREEDING_STORAGE_KEY,
  RANCH_CARE_STATE_STORAGE_KEY,
} from './src/game/data/LivestockBreedingConfig';
import {
  isHouseType,
  normalizeHousePrivacy,
} from './src/game/data/HouseInteriorCatalog';
import {
  buildFurnitureCandidate,
  canDismantleHouseInteriorCheck,
  canPlayerEnterHouseInterior,
  getHouseOccupants,
  getOrCreateHouseInteriorRecord,
  hydrateHouseInteriorsMap,
  resolveSafeOutdoorExitForHouse,
} from './server/house/houseInteriorService';
import {
  FirestorePlayerSaveDocs,
  FirestoreSaveWriterResult,
  buildAuthenticatedSaveCorsHeaders,
  commitPlayerAndWorldStateToFirestore,
} from './server/firebase/firestoreServerSave';
import {
  DOStorageAdapter,
  PlayerSaveFoundationService,
  SaveCutoverMode,
  VOICE_PRIVACY_STORAGE_PREFIX,
  buildHydratedClientBundleFromDO,
  resolveSaveCutoverMode,
  validateAuthenticatedUidAccess,
} from './server/save/playerSaveFoundation';
import {
  PRODUCTION_FIREBASE_DATABASE_ID,
  PRODUCTION_FIREBASE_PROJECT_ID,
  checkStagingAccess,
  resolveAppEnvironment,
  resolveIsolatedServerFirebaseTarget,
} from './server/save/stagingIsolation';
import { FishingSessionTracker } from './server/fishing/fishingService';
import { WildlifeAuthority } from './server/wildlife/wildlifeAuthority';
import {
  applyRainyDayWatering,
  getServerWorldClockSnapshot,
  waterFarmPlotManual,
} from './server/world/worldClockAndWeather';
import { FARMING_SERVICE_ZONE } from './src/game/farming/wateringConfig';
import { sanitizeOwnerName } from './src/game/systems/FarmPlotOwnershipSystem';
import {
  createPlantedCropRecord,
  reconcileAllCropsWithClock,
  validateHarvestCropTarget,
  validatePlantCropTarget,
  waterAllCropsInPlot,
  waterSelectedCropTilesBatch,
  waterSingleCropTile,
} from './server/farm/cropGrowthService';
import { ResourceSystem } from './src/game/systems/ResourceSystem';
import { createStarterInventorySlots, normalizeStorageSlots } from './server/economy/inventoryAuthority';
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
} from './server/admin/adminService';
import { VoiceSignalingService, VoiceTargetedDelivery } from './server/voice/voiceSignalingService';
import { MailboxService } from './server/mailbox/mailboxService';
import { DailyLoginRewardService } from './server/rewards/dailyLoginRewardService';
import {
  DailyTaskAndLevelService,
  GameplayProgressActionType,
} from './server/progression/dailyTaskAndLevelService';
import {
  buildOwnerPlayerActivityList,
  markKnownPlayerDisconnected,
  touchKnownPlayerSessionActivity,
} from './server/player/ownerPlayerActivityService';
import { JUMP_DURATION_MS, validateServerJumpRequest } from './src/game/player/jumpController';

dotenv.config();

function resolvePort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      const parsed = parseInt(args[i + 1], 10);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    } else if (args[i].startsWith('--port=')) {
      const parsed = parseInt(args[i].slice('--port='.length), 10);
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  const envPort = process.env.PORT;
  const nginxPort = process.env.NGINX_PORT;
  if (envPort && (!nginxPort || envPort !== nginxPort)) {
    const parsed = parseInt(envPort, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }

  if (process.env.DEFAULT_APP_PORT) {
    const parsed = parseInt(process.env.DEFAULT_APP_PORT, 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }

  return 3000;
}

const isProduction = process.env.NODE_ENV === 'production';
const PORT = resolvePort();

export async function createServer(options?: {
  port?: number;
  skipVite?: boolean;
  tokenVerifier?: typeof verifyFirebaseIdToken;
  goldSeedResolver?: (params: {
    uid: string;
    idToken: string;
    projectId: string;
  }) => Promise<VerifiedGoldSeedResult>;
  economySeedResolver?: (params: {
    uid: string;
    idToken: string;
    projectId: string;
  }) => Promise<VerifiedPlayerEconomySeedResult>;
  allowLockedFarmPurchasesForTest?: boolean;
  persistFarmPlot?: (owners: any, goldBalances: Record<string, number>) => Promise<void>;
  persistLandParcel?: (landParcels: LandParcelsMap, goldBalances: Record<string, number>) => Promise<void>;
  persistRanchPlot?: (ranchPlots: RanchPlotsMap, goldBalances: Record<string, number>) => Promise<void>;
  persistRanchAnimal?: (ranchAnimals: RanchAnimalsMap, goldBalances: Record<string, number>) => Promise<void>;
  persistEconomy?: (economy: EconomyPersistPayload) => Promise<void>;
  initialLandParcels?: LandParcelsMap;
  initialRanchPlots?: RanchPlotsMap;
  initialRanchAnimals?: RanchAnimalsMap;
  initialPlacedBuildings?: PlacedBuilding[];
  firestoreSaveCommitter?: (params: {
    uid: string;
    docs: FirestorePlayerSaveDocs;
  }) => Promise<FirestoreSaveWriterResult>;
  saveCutoverMode?: SaveCutoverMode;
  saveStorageAdapter?: DOStorageAdapter;
  firestoreFetchImpl?: typeof fetch;
}) {
  const app = express();
  const server = http.createServer(app);
  const verifyToken = options?.tokenVerifier || verifyFirebaseIdToken;
  const listenPort = options?.port ?? PORT;

  // Authoritative Room State (random-city-main, max 10 players)
  const roomName = 'random-city-main';
  const maxPlayers = 10;
  const players = new Map<string, PlayerPresenceState>();
  const sockets = new Map<WebSocket, string>(); // ws -> playerId
  const socketIsOwner = new Map<WebSocket, boolean>();
  const lastJumpAt = new Map<string, number>();
  const depletedResources = new Map<string, number>(); // nodeId -> respawnAt
  const placedBuildings: PlacedBuilding[] = Array.isArray(options?.initialPlacedBuildings)
    ? options!.initialPlacedBuildings.map((b) => ({ ...b }))
    : [];
  const benchSeats = new Map<string, (string | null)[]>();
  const serverMap = createAuthoritativeServerMap();
  const serverResources = new ResourceSystem();
  serverResources.generateResources(serverMap);
  const fishingTracker = new FishingSessionTracker(
    serverResources.nodes.filter((n) => n.type === 'lake_fish').map((n) => n.id)
  );
  const farmLedger = new FarmPlotServerLedger();
  const landParcelService = new LandParcelService();
  const ranchLandService = new RanchLandService();
  const livestockService = new LivestockService();
  const livestockCareService = new LivestockCareService();
  const ranchEconomyService = new RanchEconomyService();
  const ranchBuildingService = new RanchBuildingService();
  const ranchAnimalSimulation = new RanchAnimalSimulation();
  const petService = new PetService();
  let lastRanchAnimalTickAt = 0;
  let lastRanchAnimalBroadcastAt = 0;
  let lastRanchAnimalPersistAt = 0;
  let lastRanchGameDayChecked = 0;
  const localSaveMap = new Map<string, any>();
  const localSaveStorage: DOStorageAdapter = options?.saveStorageAdapter || {
    async get<T = any>(key: string): Promise<T | undefined> {
      const v = localSaveMap.get(key);
      return v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as T);
    },
    async put<T = any>(key: string, value: T): Promise<void> {
      localSaveMap.set(key, JSON.parse(JSON.stringify(value)));
    },
  };
  if (options?.initialLandParcels) {
    landParcelService.hydrateFromStorage(options.initialLandParcels);
  } else {
    const persistedParcels = await localSaveStorage.get('landParcelOwners');
    if (persistedParcels && typeof persistedParcels === 'object') {
      landParcelService.hydrateFromStorage(persistedParcels);
    }
  }
  landParcelService.reconcileWithBuildings(placedBuildings);
  if (options?.initialRanchPlots) {
    ranchLandService.hydrateFromStorage(options.initialRanchPlots);
  } else {
    const persistedRanchPlots = await localSaveStorage.get('ranchPlotOwners');
    if (persistedRanchPlots && typeof persistedRanchPlots === 'object') {
      ranchLandService.hydrateFromStorage(persistedRanchPlots);
    }
  }
  if (options?.initialRanchAnimals) {
    livestockService.hydrateFromStorage(options.initialRanchAnimals);
  } else {
    const persistedRanchAnimals = await localSaveStorage.get('ranchAnimals');
    if (persistedRanchAnimals && typeof persistedRanchAnimals === 'object') {
      livestockService.hydrateFromStorage(persistedRanchAnimals);
    }
  }
  const persistedRanchBuildings = await localSaveStorage.get('ranchBuildings');
  if (persistedRanchBuildings && typeof persistedRanchBuildings === 'object') {
    ranchBuildingService.hydrateFromStorage(persistedRanchBuildings);
  }
  const [persistedPets, persistedPetStates, persistedPetCare, persistedPetAssignments] =
    await Promise.all([
      localSaveStorage.get('playerPets'),
      localSaveStorage.get('petStates'),
      localSaveStorage.get('petCareState'),
      localSaveStorage.get('petFurnitureAssignments'),
    ]);
  petService.hydrateFromStorage({
    playerPets: persistedPets,
    petStates: persistedPetStates,
    petCareState: persistedPetCare,
    petFurnitureAssignments: persistedPetAssignments,
  });
  const persistedRanchAnimalStates = await localSaveStorage.get('ranchAnimalStates');
  if (persistedRanchAnimalStates && typeof persistedRanchAnimalStates === 'object') {
    ranchAnimalSimulation.hydrateFromStorage(persistedRanchAnimalStates);
  }
  const [persistedBreedingJobs, persistedCareState, persistedProductStorage, persistedEconomyLedgers] = await Promise.all([
    localSaveStorage.get(RANCH_BREEDING_STORAGE_KEY),
    localSaveStorage.get(RANCH_CARE_STATE_STORAGE_KEY),
    localSaveStorage.get(RANCH_PRODUCT_STORAGE_KEY),
    localSaveStorage.get(RANCH_ECONOMY_LEDGER_KEY),
  ]);
  livestockCareService.hydrateFromStorage(persistedBreedingJobs, persistedCareState);
  ranchEconomyService.hydrateFromStorage(persistedProductStorage, persistedEconomyLedgers);
  ranchAnimalSimulation.syncEntities({
    animals: livestockService.getAllOwnedAnimals(),
    buildings: Object.values(ranchBuildingService.serializeBuildings()),
    serverMap,
    nowMs: Date.now(),
  });
  const persistedHouseInteriors = await localSaveStorage.get('houseInteriors');
  const houseInteriors: Record<string, HouseInteriorRecord> = hydrateHouseInteriorsMap(
    persistedHouseInteriors,
    placedBuildings
  );
  const saveFoundation = new PlayerSaveFoundationService();
  let farmPlotWaterState: FarmPlotWaterStateMap = {};
  let farmCropTiles: FarmCropTilesMap = {};
  const wildlifeAuthority = new WildlifeAuthority(serverMap, serverResources.nodes);
  let lastClockBroadcastAt = 0;
  let lastClockPhaseKey = '';
  let lastWildlifeSyncAt = 0;
  const getActiveCutoverMode = (): SaveCutoverMode =>
    options?.saveCutoverMode || resolveSaveCutoverMode(process.env as Record<string, unknown>);
  const chatHistory: ChatMessage[] = [];
  let officialResetEpoch: string | null = null;
  let officialResetExecutedAt: string | null = null;

  // Admin & Moderation State
  const bannedUsers = new Map<string, BannedUserRecord>();
  const knownPlayers = new Map<string, KnownPlayerRecord>();
  let activeAnnouncement: ActiveAnnouncement | null = null;
  const recentErrors: ServerErrorEntry[] = [];
  const rateLimiter = new AdminRateLimiter();
  const voiceSignaling = new VoiceSignalingService();
  const playerVoicePrivacy = new Map<string, VoicePrivacySettings>();
  const mailboxService = new MailboxService(localSaveStorage, farmLedger);
  const dailyRewardService = new DailyLoginRewardService(localSaveStorage, farmLedger);
  const progressionService = new DailyTaskAndLevelService(localSaveStorage, farmLedger);
  await progressionService.applyOneTimeLevel100Grants();
  const startedAtMs = Date.now();
  const startedAtIso = new Date().toISOString();

  // WebSocket Server on /ws
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('error', (err) => {
    console.error('[Random City] WebSocketServer error:', err);
    recordServerError(recentErrors, 'wss', err?.message || String(err));
  });
  server.on('error', (err) => {
    console.error('[Random City] HTTP server error:', err);
    recordServerError(recentErrors, 'http_server', err?.message || String(err));
    if (!options?.skipVite) {
      process.exit(1);
    }
  });

  function isPlayerSocketConnected(targetUid: string): boolean {
    for (const [ws, pid] of sockets.entries()) {
      if (pid === targetUid && ws.readyState === WebSocket.OPEN) return true;
    }
    return false;
  }

  function sendToPlayer(targetUid: string, message: ServerMessage): boolean {
    const data = JSON.stringify(message);
    let sent = false;
    for (const [ws, pid] of sockets.entries()) {
      if (pid === targetUid && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(data);
          sent = true;
        } catch {
          // Socket closed
        }
      }
    }
    return sent;
  }

  async function applyServerGameplayProgress(params: {
    playerId: string;
    action: GameplayProgressActionType;
    amount?: number;
    itemId?: string;
    dedupKey?: string;
    nowMs?: number;
  }): Promise<void> {
    const outcome = await progressionService.recordGameplayAction({
      uid: params.playerId,
      action: params.action,
      amount: params.amount,
      itemId: params.itemId,
      dedupKey: params.dedupKey,
      nowMs: params.nowMs,
    });
    if (!outcome.ok || outcome.deduplicated) return;
    const onlinePlayer = players.get(params.playerId);
    if (onlinePlayer) {
      onlinePlayer.level = outcome.newLevel;
    }
    if (outcome.expGranted > 0 || outcome.tasksChanged || outcome.leveledUp) {
      sendToPlayer(params.playerId, {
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
      broadcast({
        type: 's:player_level_updated',
        payload: {
          playerId: params.playerId,
          level: outcome.newLevel,
          leveledUp: true,
        },
      });
    }
  }

  function getVoicePrivacyForPlayer(uid: string): VoicePrivacySettings {
    return normalizeVoicePrivacySettings(playerVoicePrivacy.get(uid));
  }

  async function loadOrGetVoicePrivacy(uid: string): Promise<VoicePrivacySettings> {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) return normalizeVoicePrivacySettings(undefined);
    const cached = playerVoicePrivacy.get(cleanUid);
    if (cached) return normalizeVoicePrivacySettings(cached);
    return saveFoundation.getPlayerVoicePrivacy(localSaveStorage, cleanUid);
  }

  function syncAndBroadcastPlayerVoiceStatus(uid: string): void {
    const player = players.get(uid);
    if (!player) return;
    const privacy = getVoicePrivacyForPlayer(uid);
    const acceptsVoiceCalls = privacy.allowIncomingCalls;
    const isInVoiceCall =
      Boolean(voiceSignaling.getCallForPlayer(uid)) && !privacy.hideActiveCallStatus;
    player.acceptsVoiceCalls = acceptsVoiceCalls;
    player.isInVoiceCall = isInVoiceCall;
    broadcast({
      type: 's:player_voice_status',
      payload: {
        playerId: uid,
        acceptsVoiceCalls,
        isInVoiceCall,
      },
    });
  }

  function deliverVoiceMessages(deliveries: VoiceTargetedDelivery[]): void {
    const affectedUids = new Set<string>();
    for (const delivery of deliveries) {
      sendToPlayer(delivery.targetUid, delivery.message);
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
      syncAndBroadcastPlayerVoiceStatus(uid);
    }
  }

  function broadcast(message: ServerMessage, excludeWs?: WebSocket) {
    const data = JSON.stringify(message);
    for (const [ws] of sockets.entries()) {
      if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(data);
        } catch (e) {
          // Socket closed
        }
      }
    }
  }

  function broadcastOwnerActivityUpdate(excludeWs?: WebSocket): void {
    const list = buildOwnerPlayerActivityList({
      onlinePlayers: players,
      knownPlayers,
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
    for (const [sock] of sockets.entries()) {
      if (sock !== excludeWs && socketIsOwner.get(sock) === true && sock.readyState === WebSocket.OPEN) {
        try {
          sock.send(payload);
        } catch {}
      }
    }
  }

  function disconnectPlayerSockets(
    targetUid: string,
    closeCode: number,
    closeReason: string,
    finalMessage?: ServerMessage
  ): boolean {
    let disconnected = false;
    for (const [socket, pid] of Array.from(sockets.entries())) {
      if (pid === targetUid) {
        disconnected = true;
        sockets.delete(socket);
        socketIsOwner.delete(socket);
        if (finalMessage && socket.readyState === WebSocket.OPEN) {
          try {
            socket.send(JSON.stringify(finalMessage));
          } catch {}
        }
        try {
          socket.close(closeCode, closeReason);
        } catch {}
      }
    }
    const prevPlayer = players.get(targetUid);
    lastJumpAt.delete(targetUid);
    releasePlayerBenchSeat(targetUid, true);
    deliverVoiceMessages(voiceSignaling.handlePlayerDisconnect(targetUid));
    if (players.delete(targetUid)) {
      disconnected = true;
      markKnownPlayerDisconnected(knownPlayers, targetUid, prevPlayer, Date.now());
      broadcast({
        type: 's:player_left',
        payload: {
          playerId: targetUid,
          playerCount: players.size,
        },
      });
      broadcastOwnerActivityUpdate();
    }
    return disconnected;
  }

  function getOrInitBenchPair(benchId: string, maxOccupants = 2): (string | null)[] {
    const targetLen = maxOccupants > 2 ? maxOccupants : 2;
    let seats = benchSeats.get(benchId);
    if (!seats) {
      seats = Array.from({ length: targetLen }, () => null);
      benchSeats.set(benchId, seats);
    } else if (seats.length < targetLen) {
      while (seats.length < targetLen) seats.push(null);
    }
    return seats;
  }

  function serializeBenchSeats(): Record<string, (string | null)[]> {
    const out: Record<string, (string | null)[]> = {};
    for (const b of ALL_FIXED_BENCHES) {
      const seats = benchSeats.get(b.id);
      out[b.id] = seats ? [seats[0] ?? null, seats[1] ?? null] : [null, null];
    }
    for (const [benchId, seats] of benchSeats.entries()) {
      if (FIXED_BENCH_BY_ID.has(benchId)) continue;
      if (seats.some(Boolean)) {
        out[benchId] = seats.map((s) => s ?? null);
      }
    }
    return out;
  }

  function releaseBenchById(benchId: string, broadcastUpdate: boolean): boolean {
    const seats = benchSeats.get(benchId);
    if (!seats) return false;
    const hadOccupants = seats.some(Boolean);
    for (const pid of seats) {
      if (!pid) continue;
      const p = players.get(pid);
      if (p && p.seatedBenchId === benchId) {
        p.seatedBenchId = undefined;
        p.seatedSeatIndex = undefined;
      }
    }
    benchSeats.delete(benchId);
    if (hadOccupants && broadcastUpdate) {
      broadcast({
        type: 's:bench_state',
        payload: { benchSeats: serializeBenchSeats() },
      });
    }
    return hadOccupants;
  }

  function releasePlayerBenchSeat(playerId: string, broadcastUpdate: boolean): boolean {
    let changed = false;
    for (const [benchId, seats] of Array.from(benchSeats.entries())) {
      for (let i = 0; i < seats.length; i++) {
        if (seats[i] === playerId) {
          seats[i] = null;
          changed = true;
        }
      }
      if (!FIXED_BENCH_BY_ID.has(benchId) && !seats.some(Boolean)) {
        benchSeats.delete(benchId);
      }
    }
    const player = players.get(playerId);
    if (player && (player.seatedBenchId || player.seatedSeatIndex !== undefined)) {
      player.seatedBenchId = undefined;
      player.seatedSeatIndex = undefined;
      changed = true;
    }
    if (changed && broadcastUpdate) {
      broadcast({
        type: 's:bench_state',
        payload: { benchSeats: serializeBenchSeats() },
      });
    }
    return changed;
  }

  async function syncRanchGameDay(
    now: number,
    clock: ReturnType<typeof getServerWorldClockSnapshot>,
    broadcastUpdates: boolean
  ): Promise<void> {
    const res = livestockCareService.processGameDayAdvance({
      currentGameDay: clock.dayNumber,
      nowMs: now,
      livestockService,
      ranchBuildingService,
      ranchEconomyService,
    });
    lastRanchGameDayChecked = clock.dayNumber;
    if (!res.changed && !res.productionChanged) return;

    const saves: Promise<unknown>[] = [
      localSaveStorage.put('ranchAnimals', res.ranchAnimals),
      localSaveStorage.put(RANCH_BREEDING_STORAGE_KEY, res.ranchBreedingJobs),
      localSaveStorage.put(RANCH_CARE_STATE_STORAGE_KEY, res.ranchCareState),
    ];
    if (res.productionChanged && res.ranchProductStorage && res.ranchEconomyLedgers) {
      saves.push(
        localSaveStorage.put(RANCH_PRODUCT_STORAGE_KEY, res.ranchProductStorage),
        localSaveStorage.put(RANCH_ECONOMY_LEDGER_KEY, res.ranchEconomyLedgers)
      );
    }
    await Promise.all(saves);

    if (res.bornOffspring.length > 0) {
      ranchAnimalSimulation.syncEntities({
        animals: livestockService.getAllOwnedAnimals(),
        buildings: Object.values(ranchBuildingService.serializeBuildings()),
        serverMap,
        nowMs: now,
      });
      const nextStates = ranchAnimalSimulation.serializeStates();
      void localSaveStorage.put('ranchAnimalStates', nextStates);
      if (broadcastUpdates && players.size > 0) {
        broadcast({
          type: 's:ranch_animals_motion',
          payload: { states: nextStates, serverTime: now },
        });
      }
    }

    if (broadcastUpdates && players.size > 0) {
      broadcast({
        type: 's:ranch_animals_updated',
        payload: { ranchAnimals: res.ranchAnimals },
      });
      broadcast({
        type: 's:ranch_care_updated',
        payload: {
          ranchBreedingJobs: res.ranchBreedingJobs,
          ranchCareState: res.ranchCareState,
          currentGameDay: clock.dayNumber,
          bornOffspringIds: res.bornOffspring.map((a) => a.animalId),
        },
      });
      if (res.productionChanged) {
        const storageSnap = ranchEconomyService.serializeProductStorage();
        for (const [sock, uid] of sockets.entries()) {
          if (sock.readyState === 1) {
            sock.send(JSON.stringify({
              type: 's:ranch_economy_updated',
              payload: {
                ranchProductStorage: storageSnap,
                ranchEconomyLedger: ranchEconomyService.getPlayerLedger(uid),
                currentGameDay: clock.dayNumber,
              },
            }));
          }
        }
      }
    }
  }

  // Periodic resource respawn, world clock, rain watering, wildlife AI & night mushroom checker
  const respawnInterval = setInterval(() => {
    const now = Date.now();
    deliverVoiceMessages(voiceSignaling.reconcileExpiredCalls(now));
    for (const [nodeId, respawnAt] of depletedResources.entries()) {
      if (respawnAt <= now) {
        depletedResources.delete(nodeId);
        broadcast({
          type: 's:resource_respawned',
          payload: { nodeId },
        });
      }
    }

    const clock = getServerWorldClockSnapshot(now);
    if (clock.dayNumber > lastRanchGameDayChecked) {
      lastRanchGameDayChecked = clock.dayNumber;
      void syncRanchGameDay(now, clock, true);
    }
    const rainWater = applyRainyDayWatering({
      owners: farmLedger.serializeOwners(),
      waterState: farmPlotWaterState,
      clock,
      nowMs: now,
    });
    if (rainWater.changed) {
      farmPlotWaterState = rainWater.nextState;
      if (players.size > 0) {
        broadcast({
          type: 's:farm_water_sync',
          payload: {
            farmPlotWaterState: { ...farmPlotWaterState },
          },
        });
      }
    }

    const cropSync = reconcileAllCropsWithClock({
      crops: farmCropTiles,
      clock,
      nowMs: now,
    });
    if (cropSync.changed) {
      farmCropTiles = cropSync.nextCrops;
      if (players.size > 0) {
        broadcast({
          type: 's:farm_crops_sync',
          payload: {
            farmCropTiles: { ...farmCropTiles },
          },
        });
      }
    }

    const activePlayers = Array.from(players.values()).map((p) => ({
      uid: p.playerId,
      x: p.positionX,
      y: p.positionY,
    }));
    const tickRes = wildlifeAuthority.tick(now, clock, activePlayers, placedBuildings);
    if (players.size <= 0) return;

    if (tickRes.mushroomsUpdated) {
      broadcast({
        type: 's:mushroom_sync',
        payload: {
          nightMushrooms: wildlifeAuthority.getNightMushroomsSnapshot(),
        },
      });
    }

    if (tickRes.wildlifeUpdated && now - lastWildlifeSyncAt >= 900) {
      lastWildlifeSyncAt = now;
      broadcast({
        type: 's:wildlife_sync',
        payload: {
          wildlife: wildlifeAuthority.getWildlifeSnapshot(),
        },
      });
    }

    // Step 88: Server-authoritative living ranch animal simulation (throttled broadcast & lazy persist)
    if (now - lastRanchAnimalTickAt >= 750) {
      const dtMs = lastRanchAnimalTickAt > 0 ? now - lastRanchAnimalTickAt : 750;
      lastRanchAnimalTickAt = now;
      const ranchMotion = ranchAnimalSimulation.tick({
        dtMs,
        nowMs: now,
        buildings: Object.values(ranchBuildingService.serializeBuildings()),
        serverMap,
      });
      if (ranchMotion.changed && now - lastRanchAnimalBroadcastAt >= 1400) {
        lastRanchAnimalBroadcastAt = now;
        broadcast({
          type: 's:ranch_animals_motion',
          payload: {
            states: ranchMotion.states,
            serverTime: now,
          },
        });
        if (now - lastRanchAnimalPersistAt >= 20000) {
          lastRanchAnimalPersistAt = now;
          void localSaveStorage.put('ranchAnimalStates', ranchMotion.states);
        }
      }
    }

    const clockPhaseKey = `${clock.season}:${clock.phase}:${clock.weather}:${clock.isNight}`;
    if (clockPhaseKey !== lastClockPhaseKey || now - lastClockBroadcastAt >= 15000) {
      lastClockPhaseKey = clockPhaseKey;
      lastClockBroadcastAt = now;
      broadcast({
        type: 's:world_clock',
        payload: clock,
      });
    }
  }, 1200);

  wss.on('connection', (ws: WebSocket) => {
    // Check 10-player room capacity
    if (players.size >= maxPlayers) {
      const fullMsg: ServerMessage = {
        type: 's:room_full',
        payload: {
          message: 'The Random City world room is currently full (10/10 players). Please try again shortly.',
          maxPlayers,
        },
      };
      ws.send(JSON.stringify(fullMsg));
      ws.close(1008, 'Room full');
      return;
    }

    ws.on('message', async (rawData) => {
      try {
        const text = rawData.toString();
        const msg = JSON.parse(text) as ClientMessage;

        switch (msg.type) {
          case 'c:auth_join': {
            const { idToken, profile } = msg.payload;

            const fbTarget = resolveIsolatedServerFirebaseTarget(
              process.env as Record<string, unknown>,
              {
                projectId: PRODUCTION_FIREBASE_PROJECT_ID,
                databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
              }
            );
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

            // Cryptographically verify Firebase ID Token using Google JWKS
            const projectId = fbTarget.projectId;
            const authResult = await verifyToken(idToken, projectId);

            if (!authResult.valid || !authResult.claims) {
              const errorReason = authResult.error || 'Authentication failed: Invalid or expired Firebase ID token.';
              console.warn(`[Multiplayer Auth] Rejected client connection: ${errorReason}`);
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

            // CRITICAL: NEVER trust client-supplied UID/playerId! Strictly use Google-verified UID
            const verifiedUid = authResult.claims.uid;
            const stagingGate = checkStagingAccess({
              env: process.env as Record<string, unknown>,
              uid: verifiedUid,
              email: authResult.claims.email,
              emailVerified: authResult.claims.email_verified,
            });
            if (!stagingGate.allowed) {
              ws.send(JSON.stringify({
                type: 's:auth_error',
                payload: { message: stagingGate.error || 'Staging access denied.' },
              }));
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: stagingGate.code || 'STAGING_ACCOUNT_NOT_ALLOWED',
                  message: stagingGate.error || 'Staging access denied.',
                },
              }));
              ws.close(4003, stagingGate.code || 'Staging access denied');
              return;
            }

            const isOwnerUser = isVerifiedOwnerClaims(authResult.claims);
            const existingSavedRecord = await saveFoundation.getPlayerSave(localSaveStorage, verifiedUid);
            const playerName = (
              existingSavedRecord?.player.name ||
              profile?.name ||
              authResult.claims.name ||
              'Settler'
            ).slice(0, 16);

            // Enforce server-side ban check (Owner can never be locked out)
            const banRecord = !isOwnerUser ? bannedUsers.get(verifiedUid) : undefined;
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

            if (!players.has(verifiedUid) && players.size >= maxPlayers) {
              ws.send(JSON.stringify({
                type: 's:room_full',
                payload: { message: 'Room capacity reached (10/10).', maxPlayers },
              }));
              ws.close(1008, 'Room full');
              return;
            }

            // Seed authoritative Gold, Inventory, and Clothing ledgers from Firestore (or injectable resolver)
            // ONLY for dimensions not yet verified in server ledger. Never trust client-supplied values.
            if (
              !farmLedger.isGoldVerified(verifiedUid) ||
              !farmLedger.isInventoryVerified(verifiedUid) ||
              !farmLedger.isClothingVerified(verifiedUid)
            ) {
              const seedRes = options?.economySeedResolver
                ? await options.economySeedResolver({ uid: verifiedUid, idToken, projectId })
                : options?.goldSeedResolver
                ? await options.goldSeedResolver({ uid: verifiedUid, idToken, projectId }).then((g) => ({
                    ok: g.ok,
                    gold: g.gold,
                    inventorySlots: createStarterInventorySlots(),
                    ownedClothing: [] as string[],
                    source: g.source,
                    error: g.error,
                  }))
                : await fetchVerifiedFirestorePlayerEconomy({
                    uid: verifiedUid,
                    idToken,
                    projectId,
                    databaseId: fbTarget.databaseId,
                    appEnv: fbTarget.isStaging ? 'staging' : 'production',
                    env: process.env as Record<string, unknown>,
                  });

              const seeded = farmLedger.seedAuthoritativeEconomy(
                verifiedUid,
                {
                  gold: seedRes.gold,
                  inventorySlots: seedRes.inventorySlots,
                  ownedClothing: seedRes.ownedClothing,
                },
                seedRes.ok
              );
              if (
                options?.persistEconomy &&
                (seeded.seededGold || seeded.seededInventory || seeded.seededClothing)
              ) {
                try {
                  await options.persistEconomy(farmLedger.getEconomyPersistPayload());
                } catch {}
              }
            }

            if (ws.readyState !== WebSocket.OPEN) {
              return;
            }

            // Close any existing stale socket for this user
            releasePlayerBenchSeat(verifiedUid, true);
            let replacedExistingSession = false;
            for (const [s, pid] of sockets.entries()) {
              if (pid === verifiedUid && s !== ws) {
                replacedExistingSession = true;
                try {
                  s.close(1000, 'Replaced by new session');
                } catch (e) {}
                sockets.delete(s);
                socketIsOwner.delete(s);
              }
            }
            if (replacedExistingSession) {
              deliverVoiceMessages(voiceSignaling.handlePlayerDisconnect(verifiedUid));
            }

            const joinNow = Date.now();
            const gender = profile?.gender === 'female' ? 'female' : 'male';
            const step84Join = existingSavedRecord
              ? await saveFoundation.applyStep84CharacterTransitionIfNeeded(
                  localSaveStorage,
                  verifiedUid,
                  joinNow
                )
              : null;
            const authoritativeRecord = step84Join?.record ?? existingSavedRecord ?? undefined;
            const step84TransitionUnequipped = Boolean(step84Join?.transitionedNow);
            const authoritativeOwnedForJoin = farmLedger.isClothingVerified(verifiedUid)
              ? farmLedger.getPlayerOwnedClothing(verifiedUid)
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
                (await localSaveStorage.get(`${VOICE_PRIVACY_STORAGE_PREFIX}${verifiedUid}`))
            );
            const resolvedVoicePrivacy = hasStoredVoicePrivacy
              ? await saveFoundation.getPlayerVoicePrivacy(localSaveStorage, verifiedUid)
              : normalizeVoicePrivacySettings(profile?.voicePrivacy);
            playerVoicePrivacy.set(verifiedUid, resolvedVoicePrivacy);

            const progInit = await progressionService.ensurePlayerProgression({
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
                Boolean(voiceSignaling.getCallForPlayer(verifiedUid)) &&
                !resolvedVoicePrivacy.hideActiveCallStatus,
              interiorHouseId: null,
              level: progInit.progression.level,
              color: gender === 'female' ? '#10b981' : '#3b82f6',
              lastUpdate: Date.now(),
            };

            players.set(verifiedUid, newPlayer);
            sockets.set(ws, verifiedUid);
            socketIsOwner.set(ws, isOwnerUser);

            upsertKnownPlayerRecord(knownPlayers, {
              uid: verifiedUid,
              playerName,
              gender,
              lastSeenAt: Date.now(),
              isOwner: isOwnerUser,
            });

            // 1. Send authoritative room state to joining player (including authoritative Gold balance)
            const joinClock = getServerWorldClockSnapshot(joinNow);
            wildlifeAuthority.tick(
              joinNow,
              joinClock,
              Array.from(players.values()).map((p) => ({
                uid: p.playerId,
                x: p.positionX,
                y: p.positionY,
              })),
              placedBuildings
            );
            const unclaimedMailboxCount = await mailboxService.getUnclaimedCount(verifiedUid);
            const dailyReward = await dailyRewardService.getClientState(verifiedUid, joinNow);
            const ownerPlayerActivity = isOwnerUser
              ? buildOwnerPlayerActivityList({
                  onlinePlayers: players,
                  knownPlayers,
                  isVerifiedOwner: true,
                  now: joinNow,
                }) ?? undefined
              : undefined;
            const joinParcels = landParcelService.reconcileWithBuildings(placedBuildings);
            if (joinParcels.changed) {
              await localSaveStorage.put('landParcelOwners', joinParcels.landParcels);
            }
            await syncRanchGameDay(joinNow, joinClock, false);
            const syncState: WorldSyncState = {
              roomName,
              maxPlayers,
              playerCount: players.size,
              players: Object.fromEntries(players),
              depletedResources: Object.fromEntries(depletedResources),
              placedBuildings: [...placedBuildings],
              farmPlotOwners: farmLedger.serializeOwners(),
              landParcels: landParcelService.serializeParcels(),
              ranchPlots: ranchLandService.serializePlots(),
              ranchAnimals: livestockService.serializeAnimals(),
              ranchBuildings: ranchBuildingService.serializeBuildings(),
              ranchAnimalStates: ranchAnimalSimulation.serializeStates(),
              ranchBreedingJobs: livestockCareService.serializeBreedingJobs(),
              ranchCareState: livestockCareService.serializeCareState(),
              ranchProductStorage: ranchEconomyService.serializeProductStorage(),
              ranchEconomyLedger: ranchEconomyService.getPlayerLedger(verifiedUid),
              ...petService.serializeBundle(),
              farmPlotWaterState: { ...farmPlotWaterState },
              farmCropTiles: reconcileAllCropsWithClock({ crops: farmCropTiles, clock: joinClock }).nextCrops,
              playerWater: (() => {
                const w = farmLedger.getPlayerWaterState(verifiedUid);
                return { units: w.units, maxUnits: w.maxUnits };
              })(),
              worldClock: joinClock,
              wildlife: wildlifeAuthority.getWildlifeSnapshot(),
              nightMushrooms: wildlifeAuthority.getNightMushroomsSnapshot(),
              goldBalance: farmLedger.getPlayerGold(verifiedUid),
              goldLedgerVerified: farmLedger.isGoldVerified(verifiedUid),
              inventorySlots: farmLedger.getPlayerInventory(verifiedUid),
              inventoryVerified: farmLedger.isInventoryVerified(verifiedUid),
              ownedClothing: farmLedger.getPlayerOwnedClothing(verifiedUid),
              localEquippedClothing: equippedClothing,
              ...(step84TransitionUnequipped ? { step84TransitionUnequipped: true } : {}),
              benchSeats: serializeBenchSeats(),
              recentChat: chatHistory.slice(-20),
              officialResetEpoch,
              activeAnnouncement,
              voicePrivacy: resolvedVoicePrivacy,
              unclaimedMailboxCount,
              dailyReward,
              progression: progInit.progression,
              dailyTasks: progInit.tasksState,
              ...(ownerPlayerActivity ? { ownerPlayerActivity } : {}),
            };

            ws.send(JSON.stringify({
              type: 's:room_state',
              payload: syncState,
            }));

            // 2. Broadcast join to others
            broadcast({
              type: 's:player_joined',
              payload: {
                player: newPlayer,
                playerCount: players.size,
              },
            }, ws);
            broadcastOwnerActivityUpdate(ws);
            break;
          }

          case 'c:player_move': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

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
            touchKnownPlayerSessionActivity(knownPlayers, playerId, moveNow);

            if (player.seatedBenchId) {
              const bench = resolveBenchDef(player.seatedBenchId, placedBuildings);
              if (
                msg.payload.isMoving ||
                !bench ||
                Math.hypot(targetX - bench.tileX, targetY - bench.tileY) > 1.8
              ) {
                releasePlayerBenchSeat(playerId, true);
              }
            }

            broadcast({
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
            }, ws);
            break;
          }

          case 'c:player_jump': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;
            const nowMs = Date.now();
            const check = validateServerJumpRequest({
              lastJumpAt: lastJumpAt.get(playerId),
              nowMs,
              isSeated: Boolean(player.seatedBenchId),
              animationState: player.animationState,
              movementState: player.movementState,
            });
            if (!check.allowed) return;
            lastJumpAt.set(playerId, nowMs);
            player.lastUpdate = nowMs;
            broadcast({
              type: 's:player_jumped',
              payload: {
                playerId,
                startedAt: nowMs,
                durationMs: JUMP_DURATION_MS,
              },
            }, ws);
            break;
          }

          case 'c:outfit_update': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const cleanOutfit = ClothingSystem.normalizeEquippedClothing(
              msg.payload?.equippedClothing,
              undefined,
              player.gender
            );
            player.equippedClothing = cleanOutfit;
            player.lastUpdate = Date.now();

            broadcast({
              type: 's:player_outfit',
              payload: {
                playerId,
                equippedClothing: cleanOutfit,
              },
            }, ws);
            break;
          }

          case 'c:gather_request': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const nodeId = typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId.trim() : '';
            if (!nodeId) return;
            const node = serverResources.nodes.find((n) => n.id === nodeId);
            if (!node || node.type === 'lake_fish') return;

            const rate = rateLimiter.check(`gather:${playerId}`, 60, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:inventory_sync',
                payload: {
                  ok: false,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                  code: 'RATE_LIMITED',
                  reason: 'သယံဇာတ စုဆောင်းမှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
                },
              }));
              return;
            }

            const gatherRes = await farmLedger.gatherResourceAtomic({
              uid: playerId,
              nodeId,
              yieldItem: node.yieldItem,
              yieldAmount: node.yieldAmount,
              respawnDurationMs: node.respawnTimeSeconds * 1000,
              depletedResources,
              persist: options?.persistEconomy,
            });

            ws.send(JSON.stringify({
              type: 's:inventory_sync',
              payload: {
                ok: gatherRes.ok,
                inventorySlots: gatherRes.inventorySlots,
                code: gatherRes.code,
                reason: gatherRes.reason,
              },
            }));

            if (gatherRes.ok && gatherRes.respawnAt) {
              broadcast({
                type: 's:resource_harvested',
                payload: {
                  nodeId,
                  respawnAt: gatherRes.respawnAt,
                  harvestedBy: playerId,
                },
              });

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
                await applyServerGameplayProgress({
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`fishing_start:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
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
              }));
              return;
            }
            const res = fishingTracker.startCast({
              playerId,
              nodeId: msg.payload?.nodeId,
              sessionId: msg.payload?.sessionId,
              depletedResources,
            });
            if (!res.ok) {
              ws.send(JSON.stringify({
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
              }));
            }
            break;
          }

          case 'c:fishing_catch': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`fishing_catch:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:fishing_result',
                payload: {
                  ok: false,
                  sessionId: typeof msg.payload?.sessionId === 'string' ? msg.payload.sessionId : undefined,
                  nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
                  caught: false,
                  itemId: 'fish',
                  quantity: 0,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                  code: 'RATE_LIMITED',
                  reason: 'ငါးမျှားတောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                },
              }));
              return;
            }
            const claim = await farmLedger.claimFishingCatchAtomic({
              uid: playerId,
              nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
              sessionId: typeof msg.payload?.sessionId === 'string' ? msg.payload.sessionId : '',
              inSuccessZone: Boolean(msg.payload?.inSuccessZone),
              fishingTracker,
              depletedResources,
              persist: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:fishing_result',
              payload: claim,
            }));
            if (claim.ok && claim.caught && claim.respawnAt) {
              broadcast({
                type: 's:resource_harvested',
                payload: {
                  nodeId: claim.nodeId,
                  respawnAt: claim.respawnAt,
                  harvestedBy: playerId,
                },
              });
              await applyServerGameplayProgress({
                playerId,
                action: 'fish_catch',
                amount: 1,
                dedupKey: `fish:${claim.sessionId || `${claim.nodeId}:${claim.respawnAt}`}`,
              });
            }
            break;
          }

          case 'c:build_request': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const { building, useRawFenceMaterials } = msg.payload || ({} as any);
            if (!building || typeof building.id !== 'string') return;

            const player = players.get(playerId);
            const savedForOwner =
              player?.playerName || knownPlayers.get(playerId)?.playerName
                ? undefined
                : await saveFoundation.getPlayerSave(localSaveStorage, playerId);
            const authoritativePlacedBy = sanitizeOwnerName(
              player?.playerName || knownPlayers.get(playerId)?.playerName || savedForOwner?.player.name,
              'Settler'
            );
            const existingIdx = placedBuildings.findIndex((b) => b.id === building.id);
            const isMove = existingIdx !== -1;
            const prevBuilding = isMove ? placedBuildings[existingIdx] : undefined;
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
              placedBuildings,
              sanitizedBuilding,
              playerId,
              serverMap,
              {
                excludeBuildingId: isMove ? building.id : undefined,
                farmPlotOwners: farmLedger.serializeOwners(),
                landParcels: landParcelService.serializeParcels(),
                crops: farmCropTiles,
              }
            );
            if (!validation.allowed) {
              ws.send(JSON.stringify({
                type: 's:build_rejected',
                payload: {
                  buildingId: building.id,
                  code: validation.code || 'BUILD_REJECTED',
                  message: validation.reason || 'ဤနေရာတွင် ဆောက်လုပ်ခွင့်မရှိပါ',
                  isMove,
                  prevBuilding,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: validation.code || 'BUILD_REJECTED',
                  message: validation.reason || 'ဤနေရာတွင် ဆောက်လုပ်ခွင့်မရှိပါ',
                },
              }));
              return;
            }

            const attachTarget = !isMove
              ? findAttachableCornerPost(
                  placedBuildings,
                  sanitizedBuilding.type,
                  sanitizedBuilding.tileX,
                  sanitizedBuilding.tileY,
                  playerId
                )
              : null;
            const broadcastBuilding = attachTarget || sanitizedBuilding;

            const commitRes = await farmLedger.commitBuildWithWorldAtomic({
              uid: playerId,
              buildingType: sanitizedBuilding.type,
              isMove,
              useRawFenceMaterials: Boolean(useRawFenceMaterials),
              commitWorld: () => {
                if (isMove) {
                  placedBuildings[existingIdx] = sanitizedBuilding;
                } else if (attachTarget && isLampBuildingType(sanitizedBuilding.type)) {
                  attachTarget.attachedLampType = sanitizedBuilding.type as LampBuildingType;
                } else {
                  placedBuildings.push(sanitizedBuilding);
                }
              },
              rollbackWorld: () => {
                if (isMove && prevBuilding) {
                  placedBuildings[existingIdx] = prevBuilding;
                } else if (attachTarget) {
                  delete attachTarget.attachedLampType;
                } else if (!isMove) {
                  const rmIdx = placedBuildings.findIndex((b) => b.id === sanitizedBuilding.id);
                  if (rmIdx !== -1) placedBuildings.splice(rmIdx, 1);
                }
              },
              persist: options?.persistEconomy,
            });

            if (!commitRes.ok) {
              ws.send(JSON.stringify({
                type: 's:build_rejected',
                payload: {
                  buildingId: building.id,
                  code: commitRes.code || 'BUILD_REJECTED',
                  message: commitRes.reason || 'ဆောက်လုပ်၍မရပါ',
                  isMove,
                  prevBuilding,
                  inventorySlots: commitRes.inventorySlots,
                },
              }));
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: commitRes.code || 'BUILD_REJECTED',
                  message: commitRes.reason || 'ဆောက်လုပ်၍မရပါ',
                },
              }));
              return;
            }

            if (!isMove && isHouseType(broadcastBuilding.type)) {
              const { created } = getOrCreateHouseInteriorRecord(houseInteriors, broadcastBuilding);
              if (created) {
                await localSaveStorage.put('houseInteriors', houseInteriors);
              }
            }

            if (!isMove) {
              ws.send(JSON.stringify({
                type: 's:inventory_sync',
                payload: {
                  ok: true,
                  inventorySlots: commitRes.inventorySlots,
                },
              }));
            }

            broadcast({
              type: 's:building_placed',
              payload: { building: broadcastBuilding },
            });
            break;
          }

          case 'c:dismantle_request': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const { buildingId } = msg.payload;
            const check = validateDismantleAction(
              placedBuildings,
              buildingId,
              playerId,
              farmLedger.serializeOwners()
            );
            if (!check.allowed) {
              const target =
                check.code === 'NOT_FOUND'
                  ? undefined
                  : placedBuildings.find((b) => b.id === buildingId);
              ws.send(JSON.stringify({
                type: 's:dismantle_rejected',
                payload: {
                  buildingId,
                  code: check.code || 'FORBIDDEN',
                  message: check.reason || 'You can only dismantle your own structures.',
                  building: target,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: check.code || 'FORBIDDEN',
                  message: check.reason || 'You can only dismantle your own structures.',
                },
              }));
              return;
            }
            const idx = placedBuildings.findIndex((b) => b.id === buildingId);
            if (idx === -1) return;
            const target = placedBuildings[idx];

            const interiorCheck = canDismantleHouseInteriorCheck(target, houseInteriors[buildingId]);
            if (!interiorCheck.allowed) {
              ws.send(JSON.stringify({
                type: 's:dismantle_rejected',
                payload: {
                  buildingId,
                  code: interiorCheck.code || 'HOUSE_INTERIOR_NOT_EMPTY',
                  message: interiorCheck.reason || 'အိမ်ထဲတွင် ကိုယ်ပိုင်ပရိဘောဂများ ရှိနေပါသေးသည်',
                  building: target,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: interiorCheck.code || 'HOUSE_INTERIOR_NOT_EMPTY',
                  message: interiorCheck.reason || 'အိမ်ထဲတွင် ကိုယ်ပိုင်ပရိဘောဂများ ရှိနေပါသေးသည်',
                },
              }));
              return;
            }

            const prevInterior = houseInteriors[buildingId];
            const dismantleRes = await farmLedger.commitDismantleWithWorldAtomic({
              uid: playerId,
              buildingType: target.type,
              extraRefundItem:
                target.type === 'fence_corner_post' && isLampBuildingType(target.attachedLampType)
                  ? target.attachedLampType
                  : undefined,
              commitWorld: () => {
                const currentIdx = placedBuildings.findIndex((b) => b.id === buildingId);
                if (currentIdx !== -1) placedBuildings.splice(currentIdx, 1);
                if (houseInteriors[buildingId]) {
                  delete houseInteriors[buildingId];
                }
              },
              rollbackWorld: () => {
                if (!placedBuildings.some((b) => b.id === buildingId)) {
                  placedBuildings.splice(Math.min(idx, placedBuildings.length), 0, target);
                }
                if (prevInterior) {
                  houseInteriors[buildingId] = prevInterior;
                }
              },
              persist: async (economy) => {
                if (prevInterior) {
                  await localSaveStorage.put('houseInteriors', houseInteriors);
                }
                if (options?.persistEconomy) {
                  await options.persistEconomy(economy);
                }
              },
            });

            if (!dismantleRes.ok) {
              ws.send(JSON.stringify({
                type: 's:dismantle_rejected',
                payload: {
                  buildingId,
                  code: dismantleRes.code || 'DISMANTLE_REJECTED',
                  message: dismantleRes.reason || 'ဖျက်သိမ်း၍မရပါ',
                  building: target,
                  inventorySlots: dismantleRes.inventorySlots,
                },
              }));
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: dismantleRes.code || 'DISMANTLE_REJECTED',
                  message: dismantleRes.reason || 'ဖျက်သိမ်း၍မရပါ',
                },
              }));
              return;
            }

            if (isHouseType(target.type)) {
              const exitPos = resolveSafeOutdoorExitForHouse(target);
              for (const occ of getHouseOccupants(players.values(), buildingId)) {
                occ.interiorHouseId = null;
                occ.positionX = exitPos.tileX;
                occ.positionY = exitPos.tileY;
                occ.movementState = 'idle';
                occ.lastUpdate = Date.now();
                sendToPlayer(occ.playerId, {
                  type: 's:house_evicted',
                  payload: {
                    houseId: buildingId,
                    exitTileX: exitPos.tileX,
                    exitTileY: exitPos.tileY,
                    reason: 'အိမ်ကို ဖျက်သိမ်းလိုက်သဖြင့် အပြင်သို့ ပြန်ထွက်ပေးလိုက်ပါသည်',
                  },
                });
                broadcast({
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

            releaseBenchById(buildingId, true);

            ws.send(JSON.stringify({
              type: 's:inventory_sync',
              payload: {
                ok: true,
                inventorySlots: dismantleRes.inventorySlots,
              },
            }));

            broadcast({
              type: 's:building_dismantled',
              payload: { buildingId },
            });
            break;
          }

          case 'c:craft_request': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`craft:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:craft_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  recipeId: typeof msg.payload?.recipeId === 'string' ? msg.payload.recipeId : '',
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                  code: 'RATE_LIMITED',
                  reason: 'ဖန်တီးမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                },
              }));
              return;
            }
            const craftRes = await farmLedger.craftRecipeAtomic({
              uid: playerId,
              recipeId: msg.payload?.recipeId,
              txId: msg.payload?.txId,
              persist: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:craft_result',
              payload: craftRes,
            }));
            break;
          }

          case 'c:storage_transfer': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`storage:${playerId}`, 45, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:storage_transfer_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  buildingId: typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId : '',
                  direction: msg.payload?.direction === 'withdraw' ? 'withdraw' : 'deposit',
                  itemId: typeof msg.payload?.itemId === 'string' ? msg.payload.itemId : '',
                  quantity: 0,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                  code: 'RATE_LIMITED',
                  reason: 'သေတ္တာအသုံးပြုမှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
                },
              }));
              return;
            }
            const targetBox = placedBuildings.find((b) => b.id === msg.payload?.buildingId);
            const transferRes = await farmLedger.transferStorageBoxAtomic({
              uid: playerId,
              txId: msg.payload?.txId,
              building: targetBox,
              direction: msg.payload?.direction,
              itemId: msg.payload?.itemId,
              quantity: msg.payload?.quantity,
              persist: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:storage_transfer_result',
              payload: transferRes,
            }));
            break;
          }

          case 'c:discard_item': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`discard:${playerId}`, 45, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:discard_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  itemId: typeof msg.payload?.itemId === 'string' ? msg.payload.itemId : '',
                  quantity: typeof msg.payload?.quantity === 'number' ? msg.payload.quantity : 0,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                  code: 'RATE_LIMITED',
                  reason: 'ပစ္စည်းစွန့်ပစ်မှု တောင်းဆိုမှု မြန်ဆန်လွန်းနေပါသည် (ခဏစောင့်ပါ)',
                },
              }));
              return;
            }
            const discardRes = await farmLedger.discardItemAtomic({
              uid: playerId,
              txId: msg.payload?.txId,
              itemId: msg.payload?.itemId,
              quantity: msg.payload?.quantity,
              persist: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:discard_result',
              payload: discardRes,
            }));
            break;
          }

          case 'c:shop_trade': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`shop_trade:${playerId}`, 45, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:shop_trade_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  action: msg.payload?.action,
                  itemId: msg.payload?.itemId,
                  quantity: typeof msg.payload?.quantity === 'number' ? msg.payload.quantity : undefined,
                  balance: farmLedger.getPlayerGold(playerId),
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                  ownedClothing: farmLedger.getPlayerOwnedClothing(playerId),
                  code: 'RATE_LIMITED',
                  reason: 'အရောင်းအဝယ် တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                },
              }));
              return;
            }
            const trade = await farmLedger.applyVerifiedShopTradeAtomic({
              uid: playerId,
              payload: msg.payload || {},
              persist: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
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
            }));
            if (
              trade.ok &&
              !trade.deduplicated &&
              trade.action === 'sell_item' &&
              trade.itemId &&
              ITEMS[trade.itemId as keyof typeof ITEMS]?.category === 'crop'
            ) {
              await applyServerGameplayProgress({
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`buy_farm_plot:${playerId}`, 12, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:farm_plot_purchase_result',
                payload: {
                  ok: false,
                  plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                  code: 'PURCHASE_IN_PROGRESS',
                  message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                  remainingGold: farmLedger.getPlayerGold(playerId),
                },
              }));
              return;
            }
            const player = players.get(playerId);
            const result = await farmLedger.purchasePlotAtomic({
              txId: msg.payload?.txId,
              plotId: msg.payload?.plotId,
              buyerUid: playerId,
              buyerName: player?.playerName || 'Settler',
              allowLockedForTest: Boolean(options?.allowLockedFarmPurchasesForTest),
              persist:
                options?.persistFarmPlot ||
                (async () => {
                  await Promise.resolve();
                }),
            });
            const postWaterState = farmLedger.getPlayerWaterState(playerId);
            ws.send(JSON.stringify({
              type: 's:farm_plot_purchase_result',
              payload: {
                ...result,
                playerWater: {
                  units: postWaterState.units,
                  maxUnits: postWaterState.maxUnits,
                },
              },
            }));
            if (result.ok && result.owner) {
              broadcast({
                type: 's:farm_plot_updated',
                payload: {
                  plotId: result.plotId,
                  owner: result.owner,
                  farmPlotOwners: farmLedger.serializeOwners(),
                },
              });
            }
            break;
          }

          case 'c:buy_land_parcel': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`buy_land_parcel:${playerId}`, 16, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:land_parcel_purchase_result',
                payload: {
                  ok: false,
                  parcelId: typeof msg.payload?.parcelId === 'string' ? msg.payload.parcelId : '',
                  code: 'PURCHASE_IN_PROGRESS',
                  message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                  remainingGold: farmLedger.getPlayerGold(playerId),
                },
              }));
              return;
            }
            const player = players.get(playerId);
            const result = await landParcelService.purchaseParcelAtomic({
              txId: msg.payload?.txId,
              parcelId: msg.payload?.parcelId,
              buyerUid: playerId,
              buyerName: player?.playerName || 'Settler',
              farmLedger,
              persist:
                options?.persistLandParcel ||
                (async (landParcels, goldBalances) => {
                  await Promise.all([
                    localSaveStorage.put('landParcelOwners', landParcels),
                    localSaveStorage.put('playerGoldBalances', goldBalances),
                  ]);
                }),
            });
            ws.send(JSON.stringify({
              type: 's:land_parcel_purchase_result',
              payload: result,
            }));
            if (result.ok && result.owner) {
              broadcast({
                type: 's:land_parcels_updated',
                payload: {
                  parcelId: result.parcelId,
                  owner: result.owner,
                  landParcels: landParcelService.serializeParcels(),
                },
              });
            }
            break;
          }

          case 'c:buy_ranch_plot': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`buy_ranch_plot:${playerId}`, 16, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:ranch_plot_purchase_result',
                payload: {
                  ok: false,
                  plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                  code: 'PURCHASE_IN_PROGRESS',
                  message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                  remainingGold: farmLedger.getPlayerGold(playerId),
                },
              }));
              return;
            }
            const player = players.get(playerId);
            const result = await ranchLandService.purchasePlotAtomic({
              txId: msg.payload?.txId,
              plotId: msg.payload?.plotId,
              buyerUid: playerId,
              buyerName: player?.playerName || 'Settler',
              farmLedger,
              persist:
                options?.persistRanchPlot ||
                (async (ranchPlots, goldBalances) => {
                  await Promise.all([
                    localSaveStorage.put('ranchPlotOwners', ranchPlots),
                    localSaveStorage.put('playerGoldBalances', goldBalances),
                  ]);
                }),
            });
            ws.send(JSON.stringify({
              type: 's:ranch_plot_purchase_result',
              payload: result,
            }));
            if (result.ok && result.owner) {
              broadcast({
                type: 's:ranch_plots_updated',
                payload: {
                  plotId: result.plotId,
                  owner: result.owner,
                  ranchPlots: ranchLandService.serializePlots(),
                },
              });
            }
            break;
          }

          case 'c:buy_pet': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            const result = await petService.buyPetAtomic({
              txId: msg.payload?.txId,
              buyerUid: playerId,
              buyerName: player?.playerName || 'Settler',
              breedId: msg.payload?.breedId,
              customName: msg.payload?.name,
              placedBuildings,
              houseInteriors,
              farmLedger,
              persist: async (bundle, goldBalances) => {
                await Promise.all([
                  localSaveStorage.put('playerPets', bundle.playerPets),
                  localSaveStorage.put('petStates', bundle.petStates),
                  localSaveStorage.put('petCareState', bundle.petCareState),
                  localSaveStorage.put('petFurnitureAssignments', bundle.petFurnitureAssignments),
                  localSaveStorage.put('playerGoldBalances', goldBalances),
                ]);
              },
            });
            ws.send(JSON.stringify({ type: 's:pet_purchase_result', payload: result }));
            if (result.ok) {
              broadcast({ type: 's:pets_updated', payload: petService.serializeBundle() });
            }
            break;
          }

          case 'c:buy_pet_food': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = await petService.buyPetFoodAtomic({
              txId: msg.payload?.txId,
              buyerUid: playerId,
              itemId: msg.payload?.itemId,
              quantity: msg.payload?.quantity,
              farmLedger,
              persist: async (economy) => {
                await Promise.all([
                  localSaveStorage.put('playerGoldBalances', economy.goldBalances),
                  localSaveStorage.put('playerInventories', economy.inventories),
                ]);
              },
            });
            ws.send(JSON.stringify({ type: 's:pet_food_result', payload: result }));
            break;
          }

          case 'c:feed_pet': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = await petService.feedPetAtomic({
              txId: msg.payload?.txId,
              actorUid: playerId,
              petId: msg.payload?.petId,
              foodItemId: msg.payload?.foodItemId,
              farmLedger,
              persist: async (economy, bundle) => {
                await Promise.all([
                  localSaveStorage.put('playerInventories', economy.inventories),
                  localSaveStorage.put('petCareState', bundle.petCareState),
                  localSaveStorage.put('petStates', bundle.petStates),
                ]);
              },
            });
            ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
            if (result.ok) {
              broadcast({ type: 's:pets_updated', payload: petService.serializeBundle() });
            }
            break;
          }

          case 'c:rename_pet': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = petService.renamePet({
              actorUid: playerId,
              petId: msg.payload?.petId,
              newName: msg.payload?.name,
            });
            ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
            if (result.ok) {
              void localSaveStorage.put('playerPets', petService.serializePets());
              broadcast({ type: 's:pets_updated', payload: { playerPets: petService.serializePets() } });
            }
            break;
          }

          case 'c:set_pet_mode': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = petService.setPetMode({
              actorUid: playerId,
              petId: msg.payload?.petId,
              mode: msg.payload?.mode,
              locationScope: msg.payload?.locationScope,
              tileX: msg.payload?.tileX,
              tileY: msg.payload?.tileY,
            });
            ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
            if (result.ok) {
              void localSaveStorage.put('petStates', petService.serializeStates());
              broadcast({ type: 's:pets_updated', payload: { petStates: petService.serializeStates() } });
            }
            break;
          }

          case 'c:set_pet_carry': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = petService.setPetCarry({
              actorUid: playerId,
              petId: msg.payload?.petId,
              carry: Boolean(msg.payload?.carry),
              dropTileX: msg.payload?.dropTileX,
              dropTileY: msg.payload?.dropTileY,
              locationScope: msg.payload?.locationScope,
            });
            ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
            if (result.ok) {
              void localSaveStorage.put('petStates', petService.serializeStates());
              broadcast({ type: 's:pets_updated', payload: { petStates: petService.serializeStates() } });
            }
            break;
          }

          case 'c:play_pet': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = petService.interactPetPlay({
              actorUid: playerId,
              petId: msg.payload?.petId,
            });
            ws.send(JSON.stringify({ type: 's:pet_action_result', payload: result }));
            if (result.ok) {
              void localSaveStorage.put('petCareState', petService.serializeCare());
              broadcast({
                type: 's:pets_updated',
                payload: { petCareState: petService.serializeCare(), petStates: petService.serializeStates() },
              });
            }
            break;
          }

          case 'c:sync_pet_pos': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const updated = petService.syncPetPosition({
              actorUid: playerId,
              petId: msg.payload?.petId,
              tileX: msg.payload?.tileX,
              tileY: msg.payload?.tileY,
              facing: msg.payload?.facing,
              animation: msg.payload?.animation,
              locationScope: msg.payload?.locationScope,
            });
            if (updated) {
              broadcast({ type: 's:pet_pos_updated', payload: { petState: updated } });
            }
            break;
          }

          case 'c:buy_ranch_animal': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`buy_ranch_animal:${playerId}`, 20, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:ranch_animal_purchase_result',
                payload: {
                  ok: false,
                  animalType: typeof msg.payload?.animalType === 'string' ? msg.payload.animalType : '',
                  ranchPlotId: typeof msg.payload?.ranchPlotId === 'string' ? msg.payload.ranchPlotId : '',
                  code: 'PURCHASE_IN_PROGRESS',
                  message: 'ဝယ်ယူမှု တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                  remainingGold: farmLedger.getPlayerGold(playerId),
                },
              }));
              return;
            }
            const player = players.get(playerId);
            const result = await livestockService.purchaseAnimalAtomic({
              txId: msg.payload?.txId,
              animalType: msg.payload?.animalType,
              ranchPlotId: msg.payload?.ranchPlotId,
              requestedGender: msg.payload?.gender,
              buyerUid: playerId,
              buyerName: player?.playerName || 'Settler',
              farmLedger,
              ranchLandService,
              persist:
                options?.persistRanchAnimal ||
                (async (ranchAnimals, goldBalances) => {
                  await Promise.all([
                    localSaveStorage.put('ranchAnimals', ranchAnimals),
                    localSaveStorage.put('playerGoldBalances', goldBalances),
                  ]);
                }),
            });
            ws.send(JSON.stringify({
              type: 's:ranch_animal_purchase_result',
              payload: result,
            }));
            if (result.ok && result.animal) {
              const buyNow = Date.now();
              const buyClock = getServerWorldClockSnapshot(buyNow);
              if (!result.deduplicated) {
                const nextLedger = ranchEconomyService.recordAnimalPurchase({
                  ownerId: playerId,
                  animalType: result.animal.animalType,
                  animalId: result.animal.animalId,
                  goldPaid: result.animal.purchasePrice,
                  gameDay: buyClock.dayNumber,
                  nowMs: buyNow,
                  txId: result.txId,
                });
                await localSaveStorage.put(
                  RANCH_ECONOMY_LEDGER_KEY,
                  ranchEconomyService.serializeEconomyLedgers()
                );
                ws.send(JSON.stringify({
                  type: 's:ranch_economy_updated',
                  payload: {
                    ranchProductStorage: ranchEconomyService.serializeProductStorage(),
                    ranchEconomyLedger: nextLedger,
                    currentGameDay: buyClock.dayNumber,
                  },
                }));
              }
              await syncRanchGameDay(buyNow, buyClock, false);
              ranchAnimalSimulation.syncEntities({
                animals: livestockService.getAllOwnedAnimals(),
                buildings: Object.values(ranchBuildingService.serializeBuildings()),
                serverMap,
                nowMs: buyNow,
              });
              broadcast({
                type: 's:ranch_animals_updated',
                payload: {
                  animal: livestockService.getAnimal(result.animal.animalId) || result.animal,
                  ranchAnimals: livestockService.serializeAnimals(),
                },
              });
            }
            break;
          }

          case 'c:place_ranch_building': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`ranch_build:${playerId}`, 20, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:ranch_building_result',
                payload: { ok: false, action: 'place', code: 'RATE_LIMITED', message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)' },
              }));
              return;
            }
            const player = players.get(playerId);
            const result = await ranchBuildingService.placeBuildingAtomic({
              txId: msg.payload?.txId,
              type: msg.payload?.type,
              ranchPlotId: msg.payload?.ranchPlotId,
              tileX: msg.payload?.tileX,
              tileY: msg.payload?.tileY,
              actorUid: playerId,
              actorName: player?.playerName || 'Settler',
              ranchLandService,
              serverMap,
              placedBuildings,
              persist: async (ranchBuildings) => {
                await localSaveStorage.put('ranchBuildings', ranchBuildings);
              },
            });
            ws.send(JSON.stringify({ type: 's:ranch_building_result', payload: result }));
            if (result.ok) {
              broadcast({
                type: 's:ranch_buildings_updated',
                payload: { ranchBuildings: ranchBuildingService.serializeBuildings() },
              });
            }
            break;
          }

          case 'c:move_ranch_building': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = await ranchBuildingService.moveBuildingAtomic({
              txId: msg.payload?.txId,
              buildingId: msg.payload?.buildingId,
              tileX: msg.payload?.tileX,
              tileY: msg.payload?.tileY,
              actorUid: playerId,
              serverMap,
              placedBuildings,
              persist: async (ranchBuildings) => {
                await localSaveStorage.put('ranchBuildings', ranchBuildings);
              },
            });
            ws.send(JSON.stringify({ type: 's:ranch_building_result', payload: result }));
            if (result.ok) {
              ranchAnimalSimulation.syncEntities({
                animals: livestockService.getAllOwnedAnimals(),
                buildings: Object.values(ranchBuildingService.serializeBuildings()),
                serverMap,
                nowMs: Date.now(),
              });
              broadcast({
                type: 's:ranch_buildings_updated',
                payload: { ranchBuildings: ranchBuildingService.serializeBuildings() },
              });
            }
            break;
          }

          case 'c:remove_ranch_building': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = await ranchBuildingService.removeBuildingAtomic({
              txId: msg.payload?.txId,
              buildingId: msg.payload?.buildingId,
              actorUid: playerId,
              unassignAnimals: (bId) => livestockService.unassignAnimalsFromBuilding(bId),
              rollbackUnassign: (ids, bId) => livestockService.rollbackUnassign(ids, bId),
              persist: async (ranchBuildings) => {
                await Promise.all([
                  localSaveStorage.put('ranchBuildings', ranchBuildings),
                  localSaveStorage.put('ranchAnimals', livestockService.serializeAnimals()),
                ]);
              },
            });
            ws.send(JSON.stringify({ type: 's:ranch_building_result', payload: result }));
            if (result.ok) {
              const now = Date.now();
              ranchAnimalSimulation.syncEntities({
                animals: livestockService.getAllOwnedAnimals(),
                buildings: Object.values(ranchBuildingService.serializeBuildings()),
                serverMap,
                nowMs: now,
              });
              const nextStates = ranchAnimalSimulation.serializeStates();
              void localSaveStorage.put('ranchAnimalStates', nextStates);
              broadcast({
                type: 's:ranch_buildings_updated',
                payload: { ranchBuildings: ranchBuildingService.serializeBuildings() },
              });
              broadcast({
                type: 's:ranch_animals_updated',
                payload: { ranchAnimals: livestockService.serializeAnimals() },
              });
              broadcast({
                type: 's:ranch_animals_motion',
                payload: { states: nextStates, serverTime: now },
              });
            }
            break;
          }

          case 'c:assign_ranch_animal': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const result = await livestockService.assignAnimalToBuildingAtomic({
              txId: msg.payload?.txId,
              animalId: msg.payload?.animalId,
              buildingId: msg.payload?.buildingId ?? null,
              actorUid: playerId,
              ranchBuildingService,
              persist: async (ranchAnimals) => {
                await localSaveStorage.put('ranchAnimals', ranchAnimals);
              },
            });
            ws.send(JSON.stringify({ type: 's:ranch_animal_assign_result', payload: result }));
            if (result.ok) {
              const now = Date.now();
              ranchAnimalSimulation.syncEntities({
                animals: livestockService.getAllOwnedAnimals(),
                buildings: Object.values(ranchBuildingService.serializeBuildings()),
                serverMap,
                nowMs: now,
              });
              const nextStates = ranchAnimalSimulation.serializeStates();
              void localSaveStorage.put('ranchAnimalStates', nextStates);
              broadcast({
                type: 's:ranch_animals_updated',
                payload: { animal: result.animal, ranchAnimals: livestockService.serializeAnimals() },
              });
              broadcast({
                type: 's:ranch_animals_motion',
                payload: { states: nextStates, serverTime: now },
              });
            }
            break;
          }

          case 'c:buy_ranch_feed': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`buy_ranch_feed:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:ranch_feed_purchase_result',
                payload: {
                  ok: false,
                  itemId: typeof msg.payload?.itemId === 'string' ? msg.payload.itemId : '',
                  quantity: Number(msg.payload?.quantity) || 0,
                  code: 'RATE_LIMITED',
                  message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                  remainingGold: farmLedger.getPlayerGold(playerId),
                },
              }));
              return;
            }
            const result = await livestockCareService.buyFeedAtomic({
              txId: msg.payload?.txId,
              itemId: msg.payload?.itemId,
              quantity: msg.payload?.quantity,
              buyerUid: playerId,
              farmLedger,
              persistEconomy: async (economy) => {
                await Promise.all([
                  localSaveStorage.put('playerGoldBalances', economy.goldBalances),
                  localSaveStorage.put('playerInventories', economy.inventories),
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
              const nextLedger = ranchEconomyService.recordFeedPurchase({
                ownerId: playerId,
                feedItemId: result.itemId,
                quantity: result.quantity,
                goldPaid: actualGoldPaid,
                gameDay: feedClock.dayNumber,
                nowMs: feedNow,
                txId: result.txId,
              });
              await localSaveStorage.put(
                RANCH_ECONOMY_LEDGER_KEY,
                ranchEconomyService.serializeEconomyLedgers()
              );
              ws.send(JSON.stringify({
                type: 's:ranch_economy_updated',
                payload: {
                  ranchProductStorage: ranchEconomyService.serializeProductStorage(),
                  ranchEconomyLedger: nextLedger,
                  currentGameDay: feedClock.dayNumber,
                },
              }));
            }
            break;
          }

          case 'c:feed_ranch_animals': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`feed_ranch:${playerId}`, 40, 60000);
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
            await syncRanchGameDay(now, clock, true);
            const result = await livestockCareService.feedAnimalsAtomic({
              txId: msg.payload?.txId,
              actorUid: playerId,
              animalIds: msg.payload?.animalIds,
              ranchPlotId: msg.payload?.ranchPlotId,
              buildingId: msg.payload?.buildingId,
              currentGameDay: clock.dayNumber,
              nowMs: now,
              farmLedger,
              livestockService,
              ranchLandService,
              persist: async ({ economy, ranchAnimals }) => {
                await Promise.all([
                  localSaveStorage.put('playerInventories', economy.inventories),
                  localSaveStorage.put('ranchAnimals', ranchAnimals),
                ]);
              },
            });
            ws.send(JSON.stringify({
              type: 's:ranch_feed_result',
              payload: result,
            }));
            if (result.ok) {
              broadcast({
                type: 's:ranch_animals_updated',
                payload: { ranchAnimals: livestockService.serializeAnimals() },
              });
            }
            break;
          }

          case 'c:start_ranch_breeding': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`start_breeding:${playerId}`, 20, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:ranch_breeding_result',
                payload: {
                  ok: false,
                  code: 'RATE_LIMITED',
                  message: 'တောင်းဆိုမှု များပြားနေပါသည် (ခဏစောင့်ပါ)',
                  remainingGold: farmLedger.getPlayerGold(playerId),
                },
              }));
              return;
            }
            const now = Date.now();
            const clock = getServerWorldClockSnapshot(now);
            await syncRanchGameDay(now, clock, true);
            const player = players.get(playerId);
            const result = await livestockCareService.startBreedingAtomic({
              txId: msg.payload?.txId,
              actorUid: playerId,
              actorName: player?.playerName || 'Settler',
              maleAnimalId: msg.payload?.maleAnimalId,
              femaleAnimalId: msg.payload?.femaleAnimalId,
              currentGameDay: clock.dayNumber,
              nowMs: now,
              farmLedger,
              livestockService,
              ranchLandService,
              persist: async ({ goldBalances, ranchAnimals, ranchBreedingJobs }) => {
                await Promise.all([
                  localSaveStorage.put('playerGoldBalances', goldBalances),
                  localSaveStorage.put('ranchAnimals', ranchAnimals),
                  localSaveStorage.put(RANCH_BREEDING_STORAGE_KEY, ranchBreedingJobs),
                ]);
              },
            });
            ws.send(JSON.stringify({
              type: 's:ranch_breeding_result',
              payload: result,
            }));
            if (result.ok) {
              broadcast({
                type: 's:ranch_animals_updated',
                payload: { ranchAnimals: livestockService.serializeAnimals() },
              });
              broadcast({
                type: 's:ranch_care_updated',
                payload: {
                  ranchBreedingJobs: livestockCareService.serializeBreedingJobs(),
                  ranchCareState: livestockCareService.serializeCareState(),
                  currentGameDay: clock.dayNumber,
                },
              });
            }
            break;
          }

          case 'c:collect_ranch_products': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`collect_ranch:${playerId}`, 30, 60000);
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
            await syncRanchGameDay(now, clock, true);
            const result = await ranchEconomyService.collectProductsAtomic({
              txId: msg.payload?.txId,
              actorUid: playerId,
              buildingId: msg.payload?.buildingId,
              currentGameDay: clock.dayNumber,
              nowMs: now,
              ranchBuildingService,
              economyLedger: farmLedger,
              persistAll: async ({ economy, ranchProductStorage, ranchEconomyLedgers }) => {
                await Promise.all([
                  localSaveStorage.put('playerInventories', economy.inventories),
                  localSaveStorage.put(RANCH_PRODUCT_STORAGE_KEY, ranchProductStorage),
                  localSaveStorage.put(RANCH_ECONOMY_LEDGER_KEY, ranchEconomyLedgers),
                ]);
              },
            });
            ws.send(JSON.stringify({
              type: 's:ranch_collect_result',
              payload: result,
            }));
            if (result.ok) {
              broadcast({
                type: 's:ranch_economy_updated',
                payload: {
                  ranchProductStorage: ranchEconomyService.serializeProductStorage(),
                  currentGameDay: clock.dayNumber,
                },
              });
            }
            break;
          }

          case 'c:sell_ranch_products': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`sell_ranch_prod:${playerId}`, 30, 60000);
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
            const result = await ranchEconomyService.sellProductsAtomic({
              txId: msg.payload?.txId,
              actorUid: playerId,
              productId: msg.payload?.productId,
              source: msg.payload?.source,
              buildingId: msg.payload?.buildingId,
              quantity: msg.payload?.quantity,
              sellAll: msg.payload?.sellAll,
              currentGameDay: clock.dayNumber,
              nowMs: now,
              ranchBuildingService,
              economyLedger: farmLedger,
              persistAll: async ({ economy, ranchProductStorage, ranchEconomyLedgers }) => {
                await Promise.all([
                  localSaveStorage.put('playerGoldBalances', economy.goldBalances),
                  localSaveStorage.put('playerInventories', economy.inventories),
                  localSaveStorage.put(RANCH_PRODUCT_STORAGE_KEY, ranchProductStorage),
                  localSaveStorage.put(RANCH_ECONOMY_LEDGER_KEY, ranchEconomyLedgers),
                ]);
              },
            });
            ws.send(JSON.stringify({
              type: 's:ranch_product_sale_result',
              payload: result,
            }));
            if (result.ok && result.source === 'storage') {
              broadcast({
                type: 's:ranch_economy_updated',
                payload: {
                  ranchProductStorage: ranchEconomyService.serializeProductStorage(),
                  currentGameDay: clock.dayNumber,
                },
              });
            }
            break;
          }

          case 'c:sell_live_animal': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`sell_animal:${playerId}`, 20, 60000);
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
            const result = await ranchEconomyService.sellLiveAnimalAtomic({
              txId: msg.payload?.txId,
              actorUid: playerId,
              animalId: msg.payload?.animalId,
              currentGameDay: clock.dayNumber,
              nowMs: now,
              livestockService,
              livestockCareService,
              economyLedger: farmLedger,
              persistAll: async ({ economy, ranchAnimals, ranchEconomyLedgers }) => {
                await Promise.all([
                  localSaveStorage.put('playerGoldBalances', economy.goldBalances),
                  localSaveStorage.put('ranchAnimals', ranchAnimals),
                  localSaveStorage.put(RANCH_ECONOMY_LEDGER_KEY, ranchEconomyLedgers),
                ]);
              },
            });
            ws.send(JSON.stringify({
              type: 's:ranch_animal_sale_result',
              payload: result,
            }));
            if (result.ok) {
              ranchAnimalSimulation.syncEntities({
                animals: livestockService.getAllOwnedAnimals(),
                buildings: Object.values(ranchBuildingService.serializeBuildings()),
                serverMap,
                nowMs: now,
              });
              const nextStates = ranchAnimalSimulation.serializeStates();
              await localSaveStorage.put('ranchAnimalStates', nextStates);
              broadcast({
                type: 's:ranch_animals_updated',
                payload: { ranchAnimals: livestockService.serializeAnimals() },
              });
              broadcast({
                type: 's:ranch_animals_motion',
                payload: { states: nextStates, serverTime: now },
              });
            }
            break;
          }

          case 'c:bench_sit': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const bench = resolveBenchDef(msg.payload?.benchId, placedBuildings);
            if (!bench) {
              ws.send(JSON.stringify({
                type: 's:error',
                payload: { code: 'BENCH_NOT_FOUND', message: 'ထိုင်ခုံတည်နေရာ မတွေ့ရှိပါ' },
              }));
              return;
            }

            if (Math.hypot(player.positionX - bench.tileX, player.positionY - bench.tileY) > 3.6) {
              ws.send(JSON.stringify({
                type: 's:error',
                payload: { code: 'BENCH_TOO_FAR', message: 'ထိုင်ခုံနှင့် အနီးကပ်သွားပြီးမှ ထိုင်ပါ' },
              }));
              return;
            }

            releasePlayerBenchSeat(playerId, false);
            const maxOccupants = bench.maxOccupants ?? 2;
            const seats = getOrInitBenchPair(bench.id, maxOccupants);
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
              ws.send(JSON.stringify({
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
              }));
              return;
            }

            seats[chosen] = playerId;
            player.seatedBenchId = bench.id;
            player.seatedSeatIndex = chosen;
            player.facingDirection = bench.seatOffsets[chosen]?.facing ?? bench.facing;
            player.movementState = 'idle';
            player.animationState = 'none';
            player.lastUpdate = Date.now();

            broadcast({
              type: 's:bench_state',
              payload: { benchSeats: serializeBenchSeats() },
            });
            break;
          }

          case 'c:bench_stand': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            releasePlayerBenchSeat(playerId, true);
            break;
          }

          case 'c:toggle_gate': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const buildingId = typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId : '';
            if (!buildingId) return;

            const target = placedBuildings.find((b) => b.id === buildingId);
            if (!target || target.type !== 'fence_gate') return;

            if (Math.hypot(player.positionX - target.tileX, player.positionY - target.tileY) > 4.2) {
              ws.send(JSON.stringify({
                type: 's:error',
                payload: { code: 'GATE_TOO_FAR', message: 'တံခါးနှင့် အနီးကပ်သွားပြီးမှ ဖွင့်/ပိတ်ပါ' },
              }));
              return;
            }

            target.isOpen = !Boolean(target.isOpen);
            if (options?.persistEconomy) {
              await options.persistEconomy(farmLedger.getEconomyPersistPayload());
            }
            broadcast({
              type: 's:gate_toggled',
              payload: {
                buildingId: target.id,
                isOpen: Boolean(target.isOpen),
              },
            });
            break;
          }

          case 'c:chat': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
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

            chatHistory.push(chatMsg);
            if (chatHistory.length > 50) chatHistory.shift();

            broadcast({
              type: 's:chat',
              payload: chatMsg,
            });
            break;
          }

          case 'c:wildlife_attack': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const rate = rateLimiter.check(`wildlife_attack:${playerId}`, 35, 15000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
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
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const attackRes = wildlifeAuthority.processAttack({
              uid: playerId,
              wildlifeId: typeof msg.payload?.wildlifeId === 'string' ? msg.payload.wildlifeId : '',
              weaponItemId: typeof msg.payload?.toolUsed === 'string' ? msg.payload.toolUsed : undefined,
              playerX: player.positionX,
              playerY: player.positionY,
              inventorySlots: farmLedger.getPlayerInventory(playerId),
            });

            if (!attackRes.ok) {
              ws.send(JSON.stringify({
                type: 's:wildlife_attack_result',
                payload: {
                  ...attackRes,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            if (attackRes.killed && attackRes.dropItem) {
              const grantRes = await farmLedger.grantVerifiedItemAtomic({
                uid: playerId,
                itemId: attackRes.dropItem,
                quantity: attackRes.dropQty || 1,
                persist: options?.persistEconomy,
              });

              if (!grantRes.ok) {
                wildlifeAuthority.rollbackKill(attackRes.wildlifeId, attackRes.damage);
                ws.send(JSON.stringify({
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
                }));
                return;
              }

              ws.send(JSON.stringify({
                type: 's:wildlife_attack_result',
                payload: {
                  ...attackRes,
                  inventorySlots: grantRes.inventorySlots,
                },
              }));

              const wildlifeAction: GameplayProgressActionType | null =
                attackRes.kind === 'crocodile'
                  ? 'hunt_crocodile'
                  : attackRes.kind === 'boar'
                  ? 'hunt_boar'
                  : attackRes.kind === 'leopard'
                  ? 'hunt_leopard'
                  : null;
              if (wildlifeAction) {
                await applyServerGameplayProgress({
                  playerId,
                  action: wildlifeAction,
                  amount: attackRes.kind === 'crocodile' ? 1 : attackRes.dropQty || 1,
                  dedupKey: `wildlife:${attackRes.wildlifeId}:${attackRes.respawnAt || Date.now()}`,
                });
              }
            } else {
              ws.send(JSON.stringify({
                type: 's:wildlife_attack_result',
                payload: {
                  ...attackRes,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
            }

            broadcast({
              type: 's:wildlife_sync',
              payload: {
                wildlife: wildlifeAuthority.getWildlifeSnapshot(),
              },
            });
            break;
          }

          case 'c:mushroom_gather': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const rate = rateLimiter.check(`mushroom:${playerId}`, 25, 30000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:mushroom_gather_result',
                payload: {
                  ok: false,
                  nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထပ်မံခူးဆွတ်ပါ',
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const clock = getServerWorldClockSnapshot();
            const harvestRes = wildlifeAuthority.processMushroomHarvest({
              uid: playerId,
              nodeId: typeof msg.payload?.nodeId === 'string' ? msg.payload.nodeId : '',
              clock,
              playerX: player.positionX,
              playerY: player.positionY,
            });

            if (!harvestRes.ok || !harvestRes.itemId) {
              ws.send(JSON.stringify({
                type: 's:mushroom_gather_result',
                payload: {
                  ...harvestRes,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const grantRes = await farmLedger.grantVerifiedItemAtomic({
              uid: playerId,
              itemId: harvestRes.itemId,
              quantity: harvestRes.quantity || 1,
              persist: options?.persistEconomy,
            });

            if (!grantRes.ok) {
              wildlifeAuthority.rollbackMushroomHarvest(harvestRes.nodeId);
              ws.send(JSON.stringify({
                type: 's:mushroom_gather_result',
                payload: {
                  ok: false,
                  nodeId: harvestRes.nodeId,
                  code: grantRes.code,
                  reason: grantRes.reason,
                  inventorySlots: grantRes.inventorySlots,
                },
              }));
              return;
            }

            ws.send(JSON.stringify({
              type: 's:mushroom_gather_result',
              payload: {
                ...harvestRes,
                inventorySlots: grantRes.inventorySlots,
              },
            }));
            broadcast({
              type: 's:mushroom_sync',
              payload: {
                nightMushrooms: wildlifeAuthority.getNightMushroomsSnapshot(),
              },
            });
            break;
          }

          case 'c:water_farm_plot': {
            const playerId = sockets.get(ws);
            if (!playerId) return;

            const rate = rateLimiter.check(`water_plot:${playerId}`, 20, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:farm_water_result',
                payload: {
                  ok: false,
                  plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ရေလောင်းပါ',
                  farmPlotWaterState: { ...farmPlotWaterState },
                },
              }));
              return;
            }

            const clock = getServerWorldClockSnapshot();
            const waterRes = waterFarmPlotManual({
              uid: playerId,
              plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
              owners: farmLedger.serializeOwners(),
              waterState: farmPlotWaterState,
              clock,
            });

            if (waterRes.ok && waterRes.changed) {
              farmPlotWaterState = waterRes.nextState;
            }

            let plotCropsChanged = false;
            if (waterRes.ok) {
              const cropsRes = waterAllCropsInPlot({
                uid: playerId,
                plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                owners: farmLedger.serializeOwners(),
                crops: farmCropTiles,
                clock,
              });
              if (cropsRes.changed) {
                farmCropTiles = cropsRes.nextCrops;
                plotCropsChanged = true;
              }
            }

            ws.send(JSON.stringify({
              type: 's:farm_water_result',
              payload: {
                ok: waterRes.ok,
                plotId: typeof msg.payload?.plotId === 'string' ? msg.payload.plotId : '',
                code: waterRes.code,
                reason: waterRes.reason,
                record: waterRes.record,
                farmPlotWaterState: { ...farmPlotWaterState },
              },
            }));

            if (waterRes.ok && waterRes.changed) {
              broadcast({
                type: 's:farm_water_sync',
                payload: {
                  farmPlotWaterState: { ...farmPlotWaterState },
                },
              });
            }
            if (plotCropsChanged) {
              broadcast({
                type: 's:farm_crops_sync',
                payload: {
                  farmCropTiles: { ...farmCropTiles },
                },
              });
            }
            break;
          }

          case 'c:plant_crop': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            const tx = typeof msg.payload?.tx === 'number' ? Math.trunc(msg.payload.tx) : -1;
            const ty = typeof msg.payload?.ty === 'number' ? Math.trunc(msg.payload.ty) : -1;
            const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;
            const seedItemId = typeof msg.payload?.seedItemId === 'string' ? msg.payload.seedItemId : '';

            const rate = rateLimiter.check(`crop_act:${playerId}`, 90, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:crop_action_result',
                payload: {
                  ok: false,
                  txId,
                  action: 'plant',
                  tx,
                  ty,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ဆက်လက်စိုက်ပျိုးပါ',
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const now = Date.now();
            const clock = getServerWorldClockSnapshot(now);
            const val = validatePlantCropTarget({
              uid: playerId,
              tx,
              ty,
              seedItemId,
              owners: farmLedger.serializeOwners(),
              crops: farmCropTiles,
              placedBuildings,
            });
            if (!val.ok || !val.plot || !val.spec || !val.key) {
              ws.send(JSON.stringify({
                type: 's:crop_action_result',
                payload: {
                  ok: false,
                  txId,
                  action: 'plant',
                  tx,
                  ty,
                  code: val.code,
                  reason: val.reason,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const newRecord = createPlantedCropRecord({
              uid: playerId,
              ownerName: player?.playerName || knownPlayers.get(playerId)?.playerName || 'Settler',
              tx,
              ty,
              plot: val.plot,
              spec: val.spec,
              clock,
              nowMs: now,
            });
            const prevSnapshot = { ...farmCropTiles };
            const commitRes = await farmLedger.consumeSeedAndPlantAtomic({
              uid: playerId,
              txId,
              seedItemId: val.spec.seedItemId,
              commitWorld: () => {
                farmCropTiles[val.key!] = newRecord;
              },
              rollbackWorld: () => {
                farmCropTiles = prevSnapshot;
              },
              persist: options?.persistEconomy,
            });

            ws.send(JSON.stringify({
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
                crop: commitRes.ok ? farmCropTiles[val.key] : null,
                inventorySlots: commitRes.inventorySlots,
                farmCropTiles: { ...farmCropTiles },
              },
            }));

            if (commitRes.ok && !commitRes.deduplicated) {
              broadcast({
                type: 's:farm_crops_sync',
                payload: {
                  farmCropTiles: { ...farmCropTiles },
                },
              });
              await applyServerGameplayProgress({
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;
            const rate = rateLimiter.check(`well_fetch:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              const curWater = farmLedger.getPlayerWaterState(playerId);
              ws.send(JSON.stringify({
                type: 's:well_fetch_result',
                payload: {
                  ok: false,
                  txId,
                  waterUnits: curWater.units,
                  maxWaterUnits: curWater.maxUnits,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ရေခပ်ပါ',
                },
              }));
              return;
            }

            const dist = Math.hypot(
              player.positionX - FARMING_SERVICE_ZONE.well.tileX,
              player.positionY - FARMING_SERVICE_ZONE.well.tileY
            );
            if (dist > 3.2) {
              const curWater = farmLedger.getPlayerWaterState(playerId);
              ws.send(JSON.stringify({
                type: 's:well_fetch_result',
                payload: {
                  ok: false,
                  txId,
                  waterUnits: curWater.units,
                  maxWaterUnits: curWater.maxUnits,
                  code: 'WELL_TOO_FAR',
                  reason: '💧 ရွာရေတွင်း (35, 87) အနီးသို့ သွားပြီးမှ ရေခပ်ပါ',
                },
              }));
              return;
            }

            const fetchRes = await farmLedger.fetchWaterFromWellAtomic({
              uid: playerId,
              txId,
            });
            ws.send(JSON.stringify({
              type: 's:well_fetch_result',
              payload: fetchRes,
            }));
            break;
          }

          case 'c:water_crop': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const tx = typeof msg.payload?.tx === 'number' ? Math.trunc(msg.payload.tx) : -1;
            const ty = typeof msg.payload?.ty === 'number' ? Math.trunc(msg.payload.ty) : -1;
            const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;

            const rate = rateLimiter.check(`crop_act:${playerId}`, 90, 60000);
            if (!rate.allowed) {
              const curWater = farmLedger.getPlayerWaterState(playerId);
              ws.send(JSON.stringify({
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
              }));
              return;
            }

            const now = Date.now();
            const clock = getServerWorldClockSnapshot(now);
            const prevSnapshot = { ...farmCropTiles };
            let lastWorldCrop: any = null;

            const commitRes = await farmLedger.consumeWaterAndWaterSingleCropAtomic({
              uid: playerId,
              commitWorld: () => {
                const waterRes = waterSingleCropTile({
                  uid: playerId,
                  tx,
                  ty,
                  owners: farmLedger.serializeOwners(),
                  crops: farmCropTiles,
                  clock,
                  nowMs: now,
                });
                lastWorldCrop = waterRes.crop || null;
                if (waterRes.ok && waterRes.changed) {
                  farmCropTiles = waterRes.nextCrops;
                }
                return waterRes;
              },
              rollbackWorld: () => {
                farmCropTiles = prevSnapshot;
              },
            });

            ws.send(JSON.stringify({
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
                farmCropTiles: { ...farmCropTiles },
              },
            }));

            if (commitRes.ok) {
              broadcast({
                type: 's:farm_crops_sync',
                payload: {
                  farmCropTiles: { ...farmCropTiles },
                },
              });
            }
            break;
          }

          case 'c:water_crops_batch': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;
            const rawTiles = Array.isArray(msg.payload?.tiles) ? msg.payload.tiles : [];

            const rate = rateLimiter.check(`crop_batch:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              const curWater = farmLedger.getPlayerWaterState(playerId);
              ws.send(JSON.stringify({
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
              }));
              return;
            }

            const now = Date.now();
            const clock = getServerWorldClockSnapshot(now);
            const prevSnapshot = { ...farmCropTiles };

            const batchRes = await farmLedger.waterCropsBatchAtomic({
              uid: playerId,
              txId,
              executeBatch: (availableWaterUnits) => {
                const res = waterSelectedCropTilesBatch({
                  uid: playerId,
                  tiles: rawTiles,
                  owners: farmLedger.serializeOwners(),
                  crops: farmCropTiles,
                  clock,
                  availableWaterUnits,
                  nowMs: now,
                });
                if (res.ok && res.changed) {
                  farmCropTiles = res.nextCrops;
                }
                return res;
              },
              rollbackWorld: () => {
                farmCropTiles = prevSnapshot;
              },
            });

            ws.send(JSON.stringify({
              type: 's:water_batch_result',
              payload: {
                ...batchRes,
                farmCropTiles: { ...farmCropTiles },
              },
            }));

            if (batchRes.ok && batchRes.count > 0 && !batchRes.deduplicated) {
              broadcast({
                type: 's:farm_crops_sync',
                payload: {
                  farmCropTiles: { ...farmCropTiles },
                },
              });
            }
            break;
          }

          case 'c:harvest_crop': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const tx = typeof msg.payload?.tx === 'number' ? Math.trunc(msg.payload.tx) : -1;
            const ty = typeof msg.payload?.ty === 'number' ? Math.trunc(msg.payload.ty) : -1;
            const txId = typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined;

            const rate = rateLimiter.check(`crop_act:${playerId}`, 90, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:crop_action_result',
                payload: {
                  ok: false,
                  txId,
                  action: 'harvest',
                  tx,
                  ty,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ရိတ်သိမ်းပါ',
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const now = Date.now();
            const clock = getServerWorldClockSnapshot(now);
            const val = validateHarvestCropTarget({
              uid: playerId,
              tx,
              ty,
              owners: farmLedger.serializeOwners(),
              crops: farmCropTiles,
              clock,
              nowMs: now,
            });
            if (!val.ok || !val.key || !val.spec) {
              ws.send(JSON.stringify({
                type: 's:crop_action_result',
                payload: {
                  ok: false,
                  txId,
                  action: 'harvest',
                  tx,
                  ty,
                  code: val.code,
                  reason: val.reason,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const prevSnapshot = { ...farmCropTiles };
            const commitRes = await farmLedger.harvestCropAndGrantAtomic({
              uid: playerId,
              txId,
              cropItemId: val.spec.cropItemId,
              quantity: val.spec.harvestYield,
              commitWorld: () => {
                delete farmCropTiles[val.key!];
              },
              rollbackWorld: () => {
                farmCropTiles = prevSnapshot;
              },
              persist: options?.persistEconomy,
            });

            ws.send(JSON.stringify({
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
                farmCropTiles: { ...farmCropTiles },
              },
            }));

            if (commitRes.ok && !commitRes.deduplicated) {
              broadcast({
                type: 's:farm_crops_sync',
                payload: {
                  farmCropTiles: { ...farmCropTiles },
                },
              });
              await applyServerGameplayProgress({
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);

            const rate = rateLimiter.check(`ws_rename:${playerId}`, 12, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:rename_result',
                payload: {
                  ok: false,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထပ်မံကြိုးစားပါ။',
                },
              }));
              return;
            }

            const renameRes = await saveFoundation.renamePlayerInDO({
              storage: localSaveStorage,
              farmLedger,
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

            ws.send(JSON.stringify({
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
            }));

            if (renameRes.ok && renameRes.playerName) {
              if (player) {
                player.playerName = renameRes.playerName;
                player.lastUpdate = Date.now();
              }
              upsertKnownPlayerRecord(knownPlayers, {
                uid: playerId,
                playerName: renameRes.playerName,
                gender: player?.gender || renameRes.record?.player.gender || 'male',
                lastSeenAt: Date.now(),
              });
              for (const b of placedBuildings) {
                if (b.ownerId === playerId && b.placedBy !== renameRes.playerName) {
                  b.placedBy = renameRes.playerName;
                }
              }
              if (landParcelService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
                const nextParcels = landParcelService.serializeParcels();
                void localSaveStorage.put('landParcelOwners', nextParcels);
                broadcast({
                  type: 's:land_parcels_updated',
                  payload: { landParcels: nextParcels },
                });
              }
              if (ranchLandService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
                const nextRanchPlots = ranchLandService.serializePlots();
                void localSaveStorage.put('ranchPlotOwners', nextRanchPlots);
                broadcast({
                  type: 's:ranch_plots_updated',
                  payload: { ranchPlots: nextRanchPlots },
                });
              }
              if (livestockService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
                const nextRanchAnimals = livestockService.serializeAnimals();
                void localSaveStorage.put('ranchAnimals', nextRanchAnimals);
                broadcast({
                  type: 's:ranch_animals_updated',
                  payload: { ranchAnimals: nextRanchAnimals },
                });
              }
              if (ranchBuildingService.updateOwnerDisplayName(playerId, renameRes.playerName)) {
                const nextRanchBuildings = ranchBuildingService.serializeBuildings();
                void localSaveStorage.put('ranchBuildings', nextRanchBuildings);
                broadcast({
                  type: 's:ranch_buildings_updated',
                  payload: { ranchBuildings: nextRanchBuildings },
                });
              }
              broadcast({
                type: 's:player_renamed',
                payload: {
                  playerId,
                  playerName: renameRes.playerName,
                  lastNameChangedAt: renameRes.lastNameChangedAt ?? null,
                },
              });
              broadcastOwnerActivityUpdate();
            }
            break;
          }

          case 'c:get_public_profile': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const targetPlayerId =
              typeof msg.payload?.targetPlayerId === 'string'
                ? msg.payload.targetPlayerId.trim()
                : '';

            const rate = rateLimiter.check(`ws_pub_prof:${playerId}`, 60, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:public_profile',
                payload: {
                  ok: false,
                  targetPlayerId,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထပ်မံကြည့်ရှုပါ။',
                },
              }));
              return;
            }

            const targetVoicePrivacy = await loadOrGetVoicePrivacy(targetPlayerId);
            const lookup = await buildServerVerifiedPublicProfile({
              targetUid: targetPlayerId,
              onlinePlayers: players,
              placedBuildings,
              knownPlayers,
              storage: localSaveStorage,
              isTargetInVoiceCall: Boolean(voiceSignaling.getCallForPlayer(targetPlayerId)),
              targetVoicePrivacy,
            });

            ws.send(JSON.stringify({
              type: 's:public_profile',
              payload: {
                ok: lookup.ok,
                targetPlayerId,
                ...(lookup.profile ? { profile: lookup.profile } : {}),
                ...(lookup.code ? { code: lookup.code } : {}),
                ...(lookup.reason ? { reason: lookup.reason } : {}),
              },
            }));
            break;
          }

          case 'c:voice_invite': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            deliverVoiceMessages(
              voiceSignaling.handleInvite({
                authenticatedUid: playerId,
                payload: msg.payload,
                onlinePlayers: players,
                isPlayerConnected: isPlayerSocketConnected,
                getVoicePrivacy: (uid) => getVoicePrivacyForPlayer(uid),
              })
            );
            break;
          }

          case 'c:voice_accept': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            deliverVoiceMessages(
              voiceSignaling.handleAccept({
                authenticatedUid: playerId,
                payload: msg.payload,
              })
            );
            break;
          }

          case 'c:voice_reject': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            deliverVoiceMessages(
              voiceSignaling.handleReject({
                authenticatedUid: playerId,
                payload: msg.payload,
              })
            );
            break;
          }

          case 'c:voice_signal': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            deliverVoiceMessages(
              voiceSignaling.handleSignal({
                authenticatedUid: playerId,
                payload: msg.payload,
              })
            );
            break;
          }

          case 'c:voice_conn_state': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            deliverVoiceMessages(
              voiceSignaling.handleConnectionState({
                authenticatedUid: playerId,
                payload: msg.payload,
              })
            );
            break;
          }

          case 'c:voice_end': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            deliverVoiceMessages(
              voiceSignaling.handleEnd({
                authenticatedUid: playerId,
                payload: msg.payload,
              })
            );
            break;
          }

          case 'c:update_voice_privacy': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const updated = await saveFoundation.updatePlayerVoicePrivacy(
              localSaveStorage,
              playerId,
              msg.payload?.voicePrivacy
            );
            playerVoicePrivacy.set(playerId, updated);
            ws.send(JSON.stringify({
              type: 's:voice_privacy_updated',
              payload: {
                ok: true,
                voicePrivacy: updated,
              },
            }));
            syncAndBroadcastPlayerVoiceStatus(playerId);
            break;
          }

          case 'c:mailbox_get_inbox': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const summary = await mailboxService.getInboxSummary(playerId);
            ws.send(JSON.stringify({
              type: 's:mailbox_inbox',
              payload: {
                ok: true,
                unclaimedCount: summary.unclaimedCount,
                maxCapacity: summary.maxCapacity,
                parcels: summary.parcels,
              },
            }));
            break;
          }

          case 'c:mailbox_send_gift': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            const rate = rateLimiter.check(`mailbox_send:${playerId}`, 20, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:mailbox_send_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  recipientUid: typeof msg.payload?.recipientUid === 'string' ? msg.payload.recipientUid : '',
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထပ်မံပေးပို့ပါ။',
                },
              }));
              return;
            }
            const res = await mailboxService.sendGiftParcel({
              senderUid: playerId,
              senderName: player?.playerName || 'ကစားသမား',
              recipientUid: msg.payload?.recipientUid,
              recipientName: msg.payload?.recipientName,
              placedBuildings,
              items: msg.payload?.items,
              note: msg.payload?.note,
              txId: msg.payload?.txId,
              persistEconomy: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:mailbox_send_result',
              payload: res,
            }));
            if (res.ok && res.parcel && !res.deduplicated) {
              sendToPlayer(res.recipientUid, {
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`mailbox_claim:${playerId}`, 30, 60000);
            if (!rate.allowed) {
              ws.send(JSON.stringify({
                type: 's:mailbox_claim_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  parcelId: typeof msg.payload?.parcelId === 'string' ? msg.payload.parcelId : '',
                  unclaimedCount: await mailboxService.getUnclaimedCount(playerId),
                  parcels: [],
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထုတ်ယူပါ။',
                },
              }));
              return;
            }
            const res = await mailboxService.claimGiftParcel({
              uid: playerId,
              parcelId: msg.payload?.parcelId,
              txId: msg.payload?.txId,
              persistEconomy: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:mailbox_claim_result',
              payload: res,
            }));
            break;
          }

          case 'c:get_owner_player_activity': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            if (socketIsOwner.get(ws) !== true) {
              ws.send(JSON.stringify({
                type: 's:error',
                payload: {
                  code: 'FORBIDDEN_OWNER_ONLY',
                  message: 'Owner permission required.',
                },
              }));
              return;
            }
            const list = buildOwnerPlayerActivityList({
              onlinePlayers: players,
              knownPlayers,
              isVerifiedOwner: true,
              now: Date.now(),
            }) || [];
            ws.send(JSON.stringify({
              type: 's:owner_player_activity',
              payload: {
                players: list,
                updatedAt: Date.now(),
              },
            }));
            break;
          }

          case 'c:daily_reward_get': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const state = await dailyRewardService.getClientState(playerId, Date.now());
            ws.send(JSON.stringify({
              type: 's:daily_reward_state',
              payload: state,
            }));
            break;
          }

          case 'c:daily_reward_claim': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`daily_reward_claim:${playerId}`, 20, 60000);
            if (!rate.allowed) {
              const state = await dailyRewardService.getClientState(playerId, Date.now());
              ws.send(JSON.stringify({
                type: 's:daily_reward_claim_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  goldBalance: farmLedger.getPlayerGold(playerId),
                  state,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထပ်မံထုတ်ယူပါ။',
                },
              }));
              return;
            }
            const res = await dailyRewardService.claimDailyReward({
              uid: playerId,
              txId: msg.payload?.txId,
              nowMs: Date.now(),
              persistEconomy: options?.persistEconomy,
            });
            ws.send(JSON.stringify({
              type: 's:daily_reward_claim_result',
              payload: res,
            }));
            break;
          }

          case 'c:daily_tasks_get': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const ensured = await progressionService.ensurePlayerProgression({
              uid: playerId,
              nowMs: Date.now(),
            });
            ws.send(JSON.stringify({
              type: 's:daily_tasks_state',
              payload: ensured.tasksState,
            }));
            break;
          }

          case 'c:daily_task_claim': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const rate = rateLimiter.check(`daily_task_claim:${playerId}`, 25, 60000);
            if (!rate.allowed) {
              const ensured = await progressionService.ensurePlayerProgression({
                uid: playerId,
                nowMs: Date.now(),
              });
              ws.send(JSON.stringify({
                type: 's:daily_task_claim_result',
                payload: {
                  ok: false,
                  txId: typeof msg.payload?.txId === 'string' ? msg.payload.txId : undefined,
                  taskId: typeof msg.payload?.taskId === 'string' ? msg.payload.taskId : '',
                  goldBalance: farmLedger.getPlayerGold(playerId),
                  tasksState: ensured.tasksState,
                  progression: ensured.progression,
                  code: 'RATE_LIMITED',
                  reason: 'ခဏစောင့်ပြီးမှ ထပ်မံထုတ်ယူပါ။',
                },
              }));
              return;
            }
            const res = await progressionService.claimDailyTask({
              uid: playerId,
              taskId: msg.payload?.taskId,
              txId: msg.payload?.txId,
              nowMs: Date.now(),
              persistEconomy: options?.persistEconomy,
            });
            if (res.ok && res.progression) {
              const onlinePlayer = players.get(playerId);
              if (onlinePlayer) {
                onlinePlayer.level = res.progression.level;
              }
              if (res.leveledUp) {
                broadcast({
                  type: 's:player_level_updated',
                  payload: {
                    playerId,
                    level: res.progression.level,
                    leveledUp: true,
                  },
                });
              }
            }
            ws.send(JSON.stringify({
              type: 's:daily_task_claim_result',
              payload: res,
            }));
            break;
          }

          case 'c:enter_house': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const buildingId = typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId.trim() : '';
            const building = placedBuildings.find((b) => b.id === buildingId);
            const existingInterior = building && isHouseType(building.type)
              ? getOrCreateHouseInteriorRecord(houseInteriors, building)
              : null;
            if (existingInterior?.created) {
              await localSaveStorage.put('houseInteriors', houseInteriors);
            }

            const access = canPlayerEnterHouseInterior({
              building,
              interior: existingInterior?.interior,
              playerId,
            });
            if (!access.allowed || !building || !existingInterior) {
              ws.send(JSON.stringify({
                type: 's:house_enter_result',
                payload: {
                  ok: false,
                  buildingId,
                  code: access.code || 'HOUSE_ENTER_DENIED',
                  reason: access.reason || 'အိမ်ထဲသို့ ဝင်ရောက်၍မရပါ',
                },
              }));
              return;
            }

            if (player.seatedBenchId) {
              releasePlayerBenchSeat(playerId, true);
            }

            player.interiorHouseId = building.id;
            player.movementState = 'idle';
            player.animationState = 'none';
            player.lastUpdate = Date.now();

            const occupants = getHouseOccupants(players.values(), building.id);
            ws.send(JSON.stringify({
              type: 's:house_enter_result',
              payload: {
                ok: true,
                buildingId: building.id,
                interior: existingInterior.interior,
                occupants,
              },
            }));

            broadcast({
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
            }, ws);
            break;
          }

          case 'c:exit_house': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const player = players.get(playerId);
            if (!player) return;

            const targetHouseId =
              player.interiorHouseId ||
              (typeof msg.payload?.buildingId === 'string' ? msg.payload.buildingId.trim() : '');
            const building = targetHouseId
              ? placedBuildings.find((b) => b.id === targetHouseId)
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

            ws.send(JSON.stringify({
              type: 's:house_exit_result',
              payload: {
                ok: true,
                buildingId: targetHouseId || undefined,
                exitTileX: exitPos.tileX,
                exitTileY: exitPos.tileY,
              },
            }));

            broadcast({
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
            }, ws);
            break;
          }

          case 'c:set_house_privacy': {
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const houseId = typeof msg.payload?.houseId === 'string' ? msg.payload.houseId.trim() : '';
            const building = placedBuildings.find((b) => b.id === houseId);
            if (!building || !isHouseType(building.type)) {
              ws.send(JSON.stringify({
                type: 's:house_privacy_updated',
                payload: {
                  ok: false,
                  houseId,
                  visitorPrivacy: 'owner_only',
                  code: 'HOUSE_NOT_FOUND',
                  reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
                },
              }));
              return;
            }
            if ((building.ownerId || '') !== playerId) {
              ws.send(JSON.stringify({
                type: 's:house_privacy_updated',
                payload: {
                  ok: false,
                  houseId,
                  visitorPrivacy: houseInteriors[houseId]?.visitorPrivacy || 'owner_only',
                  code: 'FORBIDDEN_OWNER_ONLY',
                  reason: '🔒 အိမ်ပိုင်ရှင်သာ ဝင်ခွင့်စနစ်ကို ပြောင်းလဲနိုင်ပါသည်',
                },
              }));
              return;
            }

            const { interior } = getOrCreateHouseInteriorRecord(houseInteriors, building);
            const nextPrivacy = normalizeHousePrivacy(msg.payload?.visitorPrivacy);
            interior.visitorPrivacy = nextPrivacy;
            interior.updatedAt = Date.now();
            await localSaveStorage.put('houseInteriors', houseInteriors);

            ws.send(JSON.stringify({
              type: 's:house_privacy_updated',
              payload: {
                ok: true,
                houseId,
                visitorPrivacy: nextPrivacy,
              },
            }));

            if (nextPrivacy === 'owner_only') {
              const exitPos = resolveSafeOutdoorExitForHouse(building);
              for (const occ of getHouseOccupants(players.values(), houseId)) {
                if (occ.playerId === playerId) continue;
                occ.interiorHouseId = null;
                occ.positionX = exitPos.tileX;
                occ.positionY = exitPos.tileY;
                occ.movementState = 'idle';
                occ.lastUpdate = Date.now();
                sendToPlayer(occ.playerId, {
                  type: 's:house_evicted',
                  payload: {
                    houseId,
                    exitTileX: exitPos.tileX,
                    exitTileY: exitPos.tileY,
                    reason: '🔒 အိမ်ပိုင်ရှင်မှ ဧည့်သည်ဝင်ခွင့်ကို ပိတ်လိုက်သဖြင့် အပြင်သို့ ပြန်ထွက်ပေးလိုက်ပါသည်',
                  },
                });
                broadcast({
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

            for (const occ of getHouseOccupants(players.values(), houseId)) {
              sendToPlayer(occ.playerId, {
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const houseId = typeof msg.payload?.houseId === 'string' ? msg.payload.houseId.trim() : '';
            const building = placedBuildings.find((b) => b.id === houseId);
            if (!building || !isHouseType(building.type)) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: 'HOUSE_NOT_FOUND',
                  reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }
            if ((building.ownerId || '') !== playerId) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: 'FORBIDDEN_OWNER_ONLY',
                  reason: '🔒 အိမ်ပိုင်ရှင်သာ အတွင်းပရိဘောဂ ပြင်ဆင်နိုင်ပါသည်',
                  interior: houseInteriors[houseId],
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const { interior } = getOrCreateHouseInteriorRecord(houseInteriors, building);
            const prep = buildFurnitureCandidate({
              interior,
              furnitureId: msg.payload?.furnitureId,
              type: msg.payload?.type,
              tileX: msg.payload?.tileX,
              tileY: msg.payload?.tileY,
              rotation: msg.payload?.rotation,
            });
            if (!prep.ok || !prep.candidate) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: prep.code || 'PLACEMENT_INVALID',
                  reason: prep.reason || 'ဤနေရာတွင် ပရိဘောဂ ချ၍မရပါ',
                  interior,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const candidate = prep.candidate;
            const commitRes = await farmLedger.commitInteriorFurniturePlaceAtomic({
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
                await localSaveStorage.put('houseInteriors', houseInteriors);
                if (options?.persistEconomy) {
                  await options.persistEconomy(economy);
                }
              },
            });

            if (!commitRes.ok) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: commitRes.code || 'FURNITURE_REJECTED',
                  reason: commitRes.reason || 'ပရိဘောဂ ထားရှိ၍မရပါ',
                  interior,
                  inventorySlots: commitRes.inventorySlots,
                },
              }));
              return;
            }

            if (!prep.isMove) {
              ws.send(JSON.stringify({
                type: 's:inventory_sync',
                payload: {
                  ok: true,
                  inventorySlots: commitRes.inventorySlots,
                },
              }));
            }

            for (const occ of getHouseOccupants(players.values(), houseId)) {
              sendToPlayer(occ.playerId, {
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
            const playerId = sockets.get(ws);
            if (!playerId) return;
            const houseId = typeof msg.payload?.houseId === 'string' ? msg.payload.houseId.trim() : '';
            const furnitureId = typeof msg.payload?.furnitureId === 'string' ? msg.payload.furnitureId.trim() : '';
            const building = placedBuildings.find((b) => b.id === houseId);
            if (!building || !isHouseType(building.type)) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: 'HOUSE_NOT_FOUND',
                  reason: 'အိမ်အဆောက်အအုံ ရှာမတွေ့ပါ',
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }
            if ((building.ownerId || '') !== playerId) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: 'FORBIDDEN_OWNER_ONLY',
                  reason: '🔒 အိမ်ပိုင်ရှင်သာ ပရိဘောဂ ဖယ်ရှားနိုင်ပါသည်',
                  interior: houseInteriors[houseId],
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const { interior } = getOrCreateHouseInteriorRecord(houseInteriors, building);
            const fIdx = interior.furniture.findIndex((f) => f.id === furnitureId);
            if (fIdx === -1) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: 'FURNITURE_NOT_FOUND',
                  reason: 'ပရိဘောဂ ရှာမတွေ့ပါ',
                  interior,
                  inventorySlots: farmLedger.getPlayerInventory(playerId),
                },
              }));
              return;
            }

            const removed = interior.furniture[fIdx];
            const removeRes = await farmLedger.commitInteriorFurnitureRemoveAtomic({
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
                await localSaveStorage.put('houseInteriors', houseInteriors);
                if (options?.persistEconomy) {
                  await options.persistEconomy(economy);
                }
              },
            });

            if (!removeRes.ok) {
              ws.send(JSON.stringify({
                type: 's:house_furniture_rejected',
                payload: {
                  houseId,
                  code: removeRes.code || 'REMOVE_REJECTED',
                  reason: removeRes.reason || 'ပရိဘောဂ ပြန်သိမ်း၍မရပါ',
                  interior,
                  inventorySlots: removeRes.inventorySlots,
                },
              }));
              return;
            }

            ws.send(JSON.stringify({
              type: 's:inventory_sync',
              payload: {
                ok: true,
                inventorySlots: removeRes.inventorySlots,
              },
            }));

            for (const occ of getHouseOccupants(players.values(), houseId)) {
              sendToPlayer(occ.playerId, {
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
      } catch (err: any) {
        console.error('Server WebSocket error:', err);
        recordServerError(recentErrors, 'ws_message', err?.message || String(err));
      }
    });

    const handleDisconnect = () => {
      const playerId = sockets.get(ws);
      socketIsOwner.delete(ws);
      if (!playerId) return;

      const prevPlayer = players.get(playerId);
      sockets.delete(ws);
      lastJumpAt.delete(playerId);
      fishingTracker.clearPlayer(playerId);
      releasePlayerBenchSeat(playerId, true);
      const settledPets = petService.onPlayerDisconnect(playerId);
      if (settledPets.length > 0) {
        void localSaveStorage.put('petStates', petService.serializeStates());
        broadcast({ type: 's:pets_updated', payload: { petStates: petService.serializeStates() } });
      }
      deliverVoiceMessages(voiceSignaling.handlePlayerDisconnect(playerId));
      players.delete(playerId);
      markKnownPlayerDisconnected(knownPlayers, playerId, prevPlayer, Date.now());

      broadcast({
        type: 's:player_left',
        payload: {
          playerId,
          playerCount: players.size,
        },
      });
      broadcastOwnerActivityUpdate();
    };

    ws.on('close', handleDisconnect);
    ws.on('error', handleDisconnect);
  });

  // REST endpoints & Vite integration
  app.use('/api/admin', express.json({ limit: '5mb' }));
  app.use('/api/session', express.json({ limit: '64kb' }));
  app.use('/api/player', express.json({ limit: '512kb' }));
  app.use('/api/player', (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
      res.status(413).json({ ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'Save payload exceeds 512KB limit.' });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ ok: false, code: 'INVALID_JSON', error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  const verifyLocalSessionUser = async (
    req: express.Request,
    res: express.Response
  ): Promise<{ uid: string; idToken: string; name?: string; email?: string; isOwner: boolean } | null> => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      res.status(401).json({ ok: false, code: 'AUTH_REQUIRED', error: 'Missing Authorization Bearer token.' });
      return null;
    }
    const fbTarget = resolveIsolatedServerFirebaseTarget(
      process.env as Record<string, unknown>,
      {
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      }
    );
    if (!fbTarget.ok) {
      res.status(fbTarget.statusCode).json({
        ok: false,
        code: fbTarget.code,
        error: fbTarget.error,
        fallbackAllowed: false,
      });
      return null;
    }

    const idToken = match[1].trim();
    const projectId = fbTarget.projectId;
    const result = await verifyToken(idToken, projectId);
    if (!result.valid || !result.claims) {
      res.status(401).json({
        ok: false,
        code: 'AUTH_FAILED',
        error: result.error || 'Invalid Firebase ID token.',
      });
      return null;
    }
    const stagingGate = checkStagingAccess({
      env: process.env as Record<string, unknown>,
      uid: result.claims.uid,
      email: result.claims.email,
      emailVerified: result.claims.email_verified,
    });
    if (!stagingGate.allowed) {
      res.status(stagingGate.statusCode).json({
        ok: false,
        code: stagingGate.code,
        error: stagingGate.error,
        fallbackAllowed: false,
      });
      return null;
    }
    return {
      uid: result.claims.uid,
      idToken,
      name: result.claims.name,
      email: result.claims.email,
      isOwner: isVerifiedOwnerClaims(result.claims),
    };
  };

  const verifyLocalAdmin = async (
    req: express.Request,
    res: express.Response,
    actionType: 'read' | 'write' = 'read'
  ): Promise<{ uid: string; email: string } | null> => {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      res.status(401).json({ ok: false, error: 'Missing Authorization Bearer token.' });
      return null;
    }
    const fbTarget = resolveIsolatedServerFirebaseTarget(
      process.env as Record<string, unknown>,
      {
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      }
    );
    if (!fbTarget.ok) {
      res.status(fbTarget.statusCode).json({
        ok: false,
        code: fbTarget.code,
        error: fbTarget.error,
      });
      return null;
    }

    const projectId = fbTarget.projectId;
    const result = await verifyToken(match[1].trim(), projectId);
    if (!result.valid || !result.claims) {
      res.status(401).json({ ok: false, error: result.error || 'Invalid Firebase ID token.' });
      return null;
    }
    const stagingGate = checkStagingAccess({
      env: process.env as Record<string, unknown>,
      uid: result.claims.uid,
      email: result.claims.email,
      emailVerified: result.claims.email_verified,
    });
    if (!stagingGate.allowed) {
      res.status(stagingGate.statusCode).json({
        ok: false,
        code: stagingGate.code,
        error: stagingGate.error,
      });
      return null;
    }
    if (!isVerifiedOwnerClaims(result.claims)) {
      res.status(403).json({
        ok: false,
        error: 'Forbidden: Only the verified Project Owner can access admin controls.',
      });
      return null;
    }
    const maxRequests = actionType === 'write' ? 30 : 90;
    const rate = rateLimiter.check(`admin:${result.claims.uid}:${actionType}`, maxRequests, 60000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        error: 'Too many admin requests. Please wait a moment and try again.',
      });
      return null;
    }
    return {
      uid: result.claims.uid,
      email: (result.claims.email || PROJECT_OWNER_EMAIL).toLowerCase().trim(),
    };
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      playersOnline: players.size,
      maxPlayers,
      room: roomName,
    });
  });

  app.get('/api/session/check', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const sessionUser = await verifyLocalSessionUser(req, res);
    if (!sessionUser) return;

    const rate = rateLimiter.check(`session:${sessionUser.uid}`, 60, 60000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({ ok: false, error: 'Rate limit exceeded.' });
      return;
    }

    const ban = sessionUser.isOwner ? undefined : bannedUsers.get(sessionUser.uid);
    const payload: SessionCheckResponse = {
      ok: true,
      uid: sessionUser.uid,
      banned: Boolean(ban),
      banReason: ban?.reason || null,
      bannedAt: ban?.bannedAt || null,
      announcement: activeAnnouncement,
      isOwner: sessionUser.isOwner,
    };
    res.json(payload);
  });

  const applyPlayerCors = (req: express.Request, res: express.Response, methods = 'POST, OPTIONS') => {
    const reqUrlOrigin = req.headers.host ? `${req.protocol}://${req.headers.host}` : undefined;
    const corsHeaders = buildAuthenticatedSaveCorsHeaders(
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      reqUrlOrigin
    );
    for (const [k, v] of Object.entries(corsHeaders)) {
      res.setHeader(k, v);
    }
    res.setHeader('Access-Control-Allow-Methods', methods);
  };

  app.options('/api/player/load', (req, res) => {
    applyPlayerCors(req, res, 'GET, OPTIONS');
    res.status(204).end();
  });

  app.get('/api/player/load', async (req, res) => {
    try {
      applyPlayerCors(req, res, 'GET, OPTIONS');
      const sessionUser = await verifyLocalSessionUser(req, res);
      if (!sessionUser) return;

    const requestedUid = typeof req.query?.uid === 'string' ? req.query.uid : undefined;
    const uidAccess = validateAuthenticatedUidAccess({
      authenticatedUid: sessionUser.uid,
      targetUid: requestedUid,
    });
    if (!uidAccess.ok) {
      res.status(uidAccess.statusCode).json({
        ok: false,
        code: uidAccess.code,
        error: uidAccess.error,
        fallbackAllowed: false,
      });
      return;
    }

    const rate = rateLimiter.check(`player_load:${sessionUser.uid}`, 60, 60000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Too many load requests. Please wait a moment.',
        fallbackAllowed: true,
      });
      return;
    }

    const fbTarget = resolveIsolatedServerFirebaseTarget(
      process.env as Record<string, unknown>,
      {
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      }
    );
    if (!fbTarget.ok) {
      res.status(fbTarget.statusCode).json({
        ok: false,
        mode: getActiveCutoverMode(),
        code: fbTarget.code,
        error: fbTarget.error,
        fallbackAllowed: false,
      });
      return;
    }

    const cutoverMode = getActiveCutoverMode();
    const projectId = fbTarget.projectId;
    const loadRes = await saveFoundation.loadOrMigratePlayerSave({
      storage: localSaveStorage,
      farmLedger,
      authenticatedUid: sessionUser.uid,
      targetUid: requestedUid,
      idToken: sessionUser.idToken,
      mode: cutoverMode,
      projectId,
      databaseId: fbTarget.databaseId,
      appEnv: fbTarget.isStaging ? 'staging' : 'production',
      env: process.env as Record<string, unknown>,
      fallbackName: players.get(sessionUser.uid)?.playerName || sessionUser.name,
      fetchImpl: options?.firestoreFetchImpl,
      persistEconomy: options?.persistEconomy
        ? () => options.persistEconomy!(farmLedger.getEconomyPersistPayload())
        : undefined,
    });

    if (loadRes.fallbackToLegacy) {
      res.status(200).json({
        ok: true,
        mode: 'legacy_firestore',
        fallbackToLegacy: true,
        officialResetEpoch,
      });
      return;
    }

    if (!loadRes.ok) {
      res.status(loadRes.statusCode).json({
        ok: false,
        mode: loadRes.mode,
        code: loadRes.code,
        error: loadRes.error,
        fallbackAllowed: Boolean(loadRes.fallbackAllowed),
      });
      return;
    }

    if (loadRes.needsCharacterCreation || !loadRes.record) {
      res.status(200).json({
        ok: true,
        mode: loadRes.mode,
        exists: false,
        needsCharacterCreation: true,
        performedFirestoreReads: loadRes.performedFirestoreReads,
        officialResetEpoch,
      });
      return;
    }

    if (!farmLedger.isEconomyFullyVerified(sessionUser.uid)) {
      const seeded = farmLedger.seedAuthoritativeEconomy(
        sessionUser.uid,
        {
          gold: 25,
          inventorySlots: createStarterInventorySlots(),
          ownedClothing: [],
        },
        true
      );
      if (
        options?.persistEconomy &&
        (seeded.seededGold || seeded.seededInventory || seeded.seededClothing)
      ) {
        try {
          await options.persistEconomy(farmLedger.getEconomyPersistPayload());
        } catch {}
      }
    }

    const step84LoadRes = await saveFoundation.applyStep84CharacterTransitionIfNeeded(
      localSaveStorage,
      loadRes.record.uid
    );
    const hydratedRecord = step84LoadRes.record || loadRes.record;

    const bundle = buildHydratedClientBundleFromDO({
      record: hydratedRecord,
      farmLedger,
      placedBuildings,
    });

    res.status(200).json({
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
      officialResetEpoch,
      profile: bundle.profile,
      gameState: bundle.gameState,
      authoritativeEconomy: bundle.authoritativeEconomy,
    });
    } catch (err: any) {
      console.error('Error in GET /api/player/load:', err);
      recordServerError(recentErrors, 'player_load', err?.message || String(err));
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          code: 'INTERNAL_LOAD_ERROR',
          error: 'Temporary server error while loading player save.',
          fallbackAllowed: true,
        });
      }
    }
  });

  app.options('/api/player/init', (req, res) => {
    applyPlayerCors(req, res, 'POST, OPTIONS');
    res.status(204).end();
  });

  app.post('/api/player/init', async (req, res) => {
    try {
      applyPlayerCors(req, res, 'POST, OPTIONS');
      const sessionUser = await verifyLocalSessionUser(req, res);
      if (!sessionUser) return;

    const claimedUid =
      typeof req.body?.uid === 'string' && req.body.uid.trim() ? req.body.uid.trim() : undefined;
    const uidAccess = validateAuthenticatedUidAccess({
      authenticatedUid: sessionUser.uid,
      targetUid: claimedUid,
    });
    if (!uidAccess.ok) {
      res.status(uidAccess.statusCode).json({ ok: false, code: uidAccess.code, error: uidAccess.error });
      return;
    }

    const playerName = typeof req.body?.playerName === 'string' ? req.body.playerName.trim() : '';
    if (playerName.length < 3 || playerName.length > 16) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_NAME',
        error: 'Player Name must be between 3 and 16 characters.',
      });
      return;
    }

    const initRes = await saveFoundation.initializeNewPlayerSaveToDO({
      storage: localSaveStorage,
      farmLedger,
      authenticatedUid: sessionUser.uid,
      playerName,
      gender: req.body?.gender,
      skinTone: req.body?.skinTone,
      faceShape: req.body?.faceShape,
      hairStyle: req.body?.hairStyle,
      hairColor: req.body?.hairColor,
      officialResetEpoch,
      persistEconomy: options?.persistEconomy
        ? () => options.persistEconomy!(farmLedger.getEconomyPersistPayload())
        : undefined,
    });

    if (!initRes.ok || !initRes.record) {
      res.status(initRes.statusCode || 500).json({
        ok: false,
        code: initRes.code || 'DO_INIT_FAILED',
        error: initRes.error,
      });
      return;
    }

    const bundle = buildHydratedClientBundleFromDO({
      record: initRes.record,
      farmLedger,
      placedBuildings,
    });

    res.status(200).json({
      ok: true,
      mode: getActiveCutoverMode(),
      storageKey: initRes.storageKey,
      saveRevision: initRes.saveRevision,
      lastSavedAt: initRes.lastSavedAt,
      profile: bundle.profile,
      gameState: bundle.gameState,
      authoritativeEconomy: bundle.authoritativeEconomy,
    });
    } catch (err: any) {
      console.error('Error in POST /api/player/init:', err);
      recordServerError(recentErrors, 'player_init', err?.message || String(err));
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          code: 'INTERNAL_INIT_ERROR',
          error: 'Temporary server error while initializing player save.',
        });
      }
    }
  });

  app.get('/api/player/save-foundation/status', async (req, res) => {
    applyPlayerCors(req, res, 'GET, OPTIONS');
    const sessionUser = await verifyLocalSessionUser(req, res);
    if (!sessionUser) return;

    const requestedUid = typeof req.query?.uid === 'string' ? req.query.uid : undefined;
    const uidAccess = validateAuthenticatedUidAccess({
      authenticatedUid: sessionUser.uid,
      targetUid: requestedUid,
    });
    if (!uidAccess.ok) {
      res.status(uidAccess.statusCode).json({ ok: false, code: uidAccess.code, error: uidAccess.error });
      return;
    }

    const status = await saveFoundation.getMigrationStatus({
      storage: localSaveStorage,
      uid: uidAccess.uid,
      farmLedger,
      placedBuildings,
      officialResetEpoch,
    });
    res.status(200).json({ ok: true, status });
  });

  app.options('/api/player/save', (req, res) => {
    applyPlayerCors(req, res, 'POST, OPTIONS');
    res.status(204).end();
  });

  app.post('/api/player/save', async (req, res) => {
    try {
      applyPlayerCors(req, res, 'POST, OPTIONS');

      const sessionUser = await verifyLocalSessionUser(req, res);
      if (!sessionUser) return;

    const rate = rateLimiter.check(`player_save:${sessionUser.uid}`, 90, 60000);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Cloud save requests are too frequent. Please wait a moment.',
      });
      return;
    }

    const fbTarget = resolveIsolatedServerFirebaseTarget(
      process.env as Record<string, unknown>,
      {
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      }
    );
    if (!fbTarget.ok) {
      res.status(fbTarget.statusCode).json({
        ok: false,
        code: fbTarget.code,
        error: fbTarget.error,
        fallbackAllowed: false,
      });
      return;
    }

    const projectId = fbTarget.projectId;
    const cutoverMode = getActiveCutoverMode();
    if (cutoverMode === 'legacy_firestore') {
      const saveResult = await farmLedger.executeAuthoritativePlayerSave({
        uid: sessionUser.uid,
        rawBody: req.body,
        serverPlacedBuildings: placedBuildings,
        fallbackPlayerName: players.get(sessionUser.uid)?.playerName || sessionUser.name || 'Settler',
        ensureEconomySeeded: async () => {
          const seedRes = options?.economySeedResolver
            ? await options.economySeedResolver({
                uid: sessionUser.uid,
                idToken: sessionUser.idToken,
                projectId,
              })
            : options?.goldSeedResolver
            ? await options
                .goldSeedResolver({
                  uid: sessionUser.uid,
                  idToken: sessionUser.idToken,
                  projectId,
                })
                .then((g) => ({
                  ok: g.ok,
                  gold: g.gold,
                  inventorySlots: createStarterInventorySlots(),
                  ownedClothing: [] as string[],
                  source: g.source,
                  error: g.error,
                }))
            : await fetchVerifiedFirestorePlayerEconomy({
                uid: sessionUser.uid,
                idToken: sessionUser.idToken,
                projectId,
                databaseId: fbTarget.databaseId,
                appEnv: fbTarget.isStaging ? 'staging' : 'production',
                env: process.env as Record<string, unknown>,
                fetchImpl: options?.firestoreFetchImpl,
              });

          const seeded = farmLedger.seedAuthoritativeEconomy(
            sessionUser.uid,
            {
              gold: seedRes.gold,
              inventorySlots: seedRes.inventorySlots,
              ownedClothing: seedRes.ownedClothing,
            },
            seedRes.ok
          );
          if (
            options?.persistEconomy &&
            (seeded.seededGold || seeded.seededInventory || seeded.seededClothing)
          ) {
            try {
              await options.persistEconomy(farmLedger.getEconomyPersistPayload());
            } catch {}
          }
        },
        commitToFirestore: (docs) =>
          options?.firestoreSaveCommitter
            ? options.firestoreSaveCommitter({ uid: sessionUser.uid, docs })
            : commitPlayerAndWorldStateToFirestore({
                uid: sessionUser.uid,
                docs,
                appEnv: fbTarget.isStaging ? 'staging' : 'production',
                env: {
                  ...(process.env as Record<string, string | undefined>),
                  FIREBASE_PROJECT_ID: projectId,
                  FIREBASE_DATABASE_ID: fbTarget.databaseId,
                },
                userIdToken: sessionUser.idToken,
                fetchImpl: options?.firestoreFetchImpl,
              }),
      });

      res.status(saveResult.statusCode).json({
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
      });
      return;
    }

    // Phase 2 — DO Save (Primary):
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : null;
    if (!body) {
      res.status(400).json({ ok: false, code: 'INVALID_PAYLOAD', error: 'Save payload must be a JSON object.' });
      return;
    }

    const claimedUid =
      typeof body.uid === 'string' && body.uid.trim()
        ? body.uid.trim()
        : typeof body.playerId === 'string' && body.playerId.trim()
        ? body.playerId.trim()
        : undefined;
    const uidAccess = validateAuthenticatedUidAccess({
      authenticatedUid: sessionUser.uid,
      targetUid: claimedUid,
    });
    if (!uidAccess.ok) {
      res.status(uidAccess.statusCode).json({ ok: false, code: uidAccess.code, error: uidAccess.error });
      return;
    }

    const existingRecord = await saveFoundation.getPlayerSave(localSaveStorage, sessionUser.uid);
    if (!existingRecord) {
      const preMigrate = await saveFoundation.loadOrMigratePlayerSave({
        storage: localSaveStorage,
        farmLedger,
        authenticatedUid: sessionUser.uid,
        idToken: sessionUser.idToken,
        mode: 'do_primary',
        projectId,
        databaseId: fbTarget.databaseId,
        appEnv: fbTarget.isStaging ? 'staging' : 'production',
        env: process.env as Record<string, unknown>,
        fallbackName:
          typeof body.playerName === 'string'
            ? body.playerName
            : players.get(sessionUser.uid)?.playerName || sessionUser.name,
        fallbackGender: body.gender === 'female' ? 'female' : 'male',
        fetchImpl: options?.firestoreFetchImpl,
        persistEconomy: options?.persistEconomy
          ? () => options.persistEconomy!(farmLedger.getEconomyPersistPayload())
          : undefined,
      });
      if (!preMigrate.ok) {
        res.status(preMigrate.statusCode).json({
          ok: false,
          mode: 'do_primary',
          code: preMigrate.code || 'MIGRATION_FAILED',
          error: preMigrate.error || 'Migration failed; legacy data preserved.',
          fallbackAllowed: Boolean(preMigrate.fallbackAllowed),
        });
        return;
      }
    }

    if (!farmLedger.isEconomyFullyVerified(sessionUser.uid)) {
      const seeded = farmLedger.seedAuthoritativeEconomy(
        sessionUser.uid,
        {
          gold: 25,
          inventorySlots: createStarterInventorySlots(),
          ownedClothing: [],
        },
        true
      );
      if (
        options?.persistEconomy &&
        (seeded.seededGold || seeded.seededInventory || seeded.seededClothing)
      ) {
        try {
          await options.persistEconomy(farmLedger.getEconomyPersistPayload());
        } catch {}
      }
    }

    if (
      body.clientTimestamp !== undefined &&
      (typeof body.clientTimestamp !== 'number' ||
        !Number.isFinite(body.clientTimestamp) ||
        body.clientTimestamp <= 0)
    ) {
      res.status(400).json({ ok: false, code: 'INVALID_TIMESTAMP', error: 'Invalid clientTimestamp.' });
      return;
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

    const step84PreSave = await saveFoundation.applyStep84CharacterTransitionIfNeeded(
      localSaveStorage,
      sessionUser.uid
    );

    const doSaveRes = await saveFoundation.savePlayerRecordToDO({
      storage: localSaveStorage,
      farmLedger,
      authenticatedUid: sessionUser.uid,
      input: {
        uid: claimedUid,
        saveId: typeof body.saveId === 'string' ? body.saveId : undefined,
        expectedRevision:
          typeof body.expectedRevision === 'number' &&
          Number.isInteger(body.expectedRevision) &&
          body.expectedRevision >= 0
            ? body.expectedRevision
            : undefined,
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
      playerVoicePrivacy.set(
        sessionUser.uid,
        normalizeVoicePrivacySettings(doSaveRes.record.player.voicePrivacy)
      );
      syncAndBroadcastPlayerVoiceStatus(sessionUser.uid);
    }

    const authoritativeEconomy = farmLedger.getAuthoritativeEconomySnapshot(sessionUser.uid);

    res.status(doSaveRes.statusCode).json({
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
    });
    } catch (err: any) {
      console.error('Error in POST /api/player/save:', err);
      recordServerError(recentErrors, 'player_save', err?.message || String(err));
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          code: 'INTERNAL_SAVE_ERROR',
          error: 'Temporary server error while saving player state.',
        });
      }
    }
  });

  app.options('/api/player/rename', (req, res) => {
    applyPlayerCors(req, res, 'POST, OPTIONS');
    res.status(204).end();
  });

  app.post('/api/player/rename', async (req, res) => {
    try {
      applyPlayerCors(req, res, 'POST, OPTIONS');
      const sessionUser = await verifyLocalSessionUser(req, res);
      if (!sessionUser) return;

      const rate = rateLimiter.check(`player_rename:${sessionUser.uid}`, 15, 60000);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        res.status(429).json({
          ok: false,
          code: 'RATE_LIMITED',
          error: 'အမည်ပြောင်းလဲမှု ကြိမ်နှုန်း များနေပါသည်။ ခဏစောင့်ပါ။',
        });
        return;
      }

      const claimedUid =
        typeof req.body?.uid === 'string' && req.body.uid.trim() ? req.body.uid.trim() : undefined;
      const onlinePeer = players.get(sessionUser.uid);

      const renameRes = await saveFoundation.renamePlayerInDO({
        storage: localSaveStorage,
        farmLedger,
        authenticatedUid: sessionUser.uid,
        targetUid: claimedUid,
        newName: req.body?.newName,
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
        upsertKnownPlayerRecord(knownPlayers, {
          uid: sessionUser.uid,
          playerName: renameRes.playerName,
          gender: onlinePeer?.gender || renameRes.record?.player.gender || 'male',
          lastSeenAt: Date.now(),
        });
        for (const b of placedBuildings) {
          if (b.ownerId === sessionUser.uid && b.placedBy !== renameRes.playerName) {
            b.placedBy = renameRes.playerName;
          }
        }
        broadcast({
          type: 's:player_renamed',
          payload: {
            playerId: sessionUser.uid,
            playerName: renameRes.playerName,
            lastNameChangedAt: renameRes.lastNameChangedAt ?? null,
          },
        });
      }

      res.status(renameRes.statusCode).json({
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
      });
    } catch (err: any) {
      console.error('Error in POST /api/player/rename:', err);
      recordServerError(recentErrors, 'player_rename', err?.message || String(err));
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          code: 'INTERNAL_RENAME_ERROR',
          error: 'အမည်ပြောင်းလဲရာတွင် ဆာဗာအမှားဖြစ်ပေါ်နေပါသည်။',
        });
      }
    }
  });

  app.options('/api/player/public-profile', (req, res) => {
    applyPlayerCors(req, res, 'GET, OPTIONS');
    res.status(204).end();
  });

  app.get('/api/player/public-profile', async (req, res) => {
    try {
      applyPlayerCors(req, res, 'GET, OPTIONS');
      res.setHeader('Cache-Control', 'no-store');
      const sessionUser = await verifyLocalSessionUser(req, res);
      if (!sessionUser) return;

      const rate = rateLimiter.check(`public_profile:${sessionUser.uid}`, 60, 60000);
      if (!rate.allowed) {
        res.setHeader('Retry-After', String(rate.retryAfterSeconds));
        res.status(429).json({
          ok: false,
          code: 'RATE_LIMITED',
          error: 'Too many profile lookups. Please wait a moment.',
        });
        return;
      }

      const targetUid =
        typeof req.query?.targetId === 'string'
          ? req.query.targetId
          : typeof req.query?.uid === 'string'
          ? req.query.uid
          : '';

      const targetVoicePrivacy = await loadOrGetVoicePrivacy(targetUid);
      const lookup = await buildServerVerifiedPublicProfile({
        targetUid,
        onlinePlayers: players,
        placedBuildings,
        knownPlayers,
        storage: localSaveStorage,
        isTargetInVoiceCall: Boolean(voiceSignaling.getCallForPlayer(targetUid)),
        targetVoicePrivacy,
      });

      res.status(lookup.statusCode).json({
        ok: lookup.ok,
        ...(lookup.profile ? { profile: lookup.profile } : {}),
        ...(lookup.code ? { code: lookup.code } : {}),
        ...(lookup.reason ? { reason: lookup.reason } : {}),
      });
    } catch (err: any) {
      console.error('Error in GET /api/player/public-profile:', err);
      recordServerError(recentErrors, 'public_profile', err?.message || String(err));
      if (!res.headersSent) {
        res.status(500).json({
          ok: false,
          code: 'INTERNAL_PUBLIC_PROFILE_ERROR',
          error: 'အများမြင် ပရိုဖိုင် ဖတ်ယူရာတွင် ဆာဗာအမှားဖြစ်ပေါ်နေပါသည်။',
        });
      }
    }
  });

  app.get('/api/launch-status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      officialResetEpoch,
      officialResetExecutedAt,
      buildingCount: placedBuildings.length,
    });
  });

  app.get('/api/admin/overview', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const admin = await verifyLocalAdmin(req, res, 'read');
    if (!admin) return;

    const playersList = buildAdminPlayersList({
      onlinePlayers: players,
      knownPlayers,
      bannedUsers,
      ownerUid: admin.uid,
    });

    const overview: AdminOverviewResponse = {
      ok: true,
      owner: {
        uid: admin.uid,
        email: admin.email,
      },
      serverStatus: {
        health: recentErrors.length >= 5 ? 'degraded' : 'healthy',
        runtime: 'express-local',
        roomName,
        connectionStatus: 'online',
        onlineCount: players.size,
        maxPlayers,
        startedAt: startedAtIso,
        uptimeMs: Math.max(0, Date.now() - startedAtMs),
        recentErrorCount: recentErrors.length,
        recentErrors: [...recentErrors].reverse(),
      },
      players: playersList,
      bannedCount: bannedUsers.size,
      activeAnnouncement,
      officialResetEpoch,
      officialResetExecutedAt,
      buildingCount: placedBuildings.length,
    };
    res.json(overview);
  });

  app.post('/api/admin/kick', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;

    const uidCheck = validateTargetUid(req.body?.uid);
    if (!uidCheck.ok) {
      res.status(400).json({ ok: false, error: uidCheck.error });
      return;
    }
    if (uidCheck.uid === admin.uid || knownPlayers.get(uidCheck.uid)?.isOwner) {
      res.status(400).json({ ok: false, error: 'Cannot kick the Project Owner.' });
      return;
    }

    const reason = sanitizeAdminReason(req.body?.reason, 'Admin မှ ဂိမ်းခန်းမှ ထုတ်ပယ်လိုက်ပါသည်။');
    const kicked = disconnectPlayerSockets(uidCheck.uid, 4001, 'Kicked by owner', {
      type: 's:kicked',
      payload: {
        reason,
        kickedAt: new Date().toISOString(),
      },
    });

    res.json({
      ok: true,
      uid: uidCheck.uid,
      kicked,
      onlineCount: players.size,
    });
  });

  app.post('/api/admin/ban', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;

    const uidCheck = validateTargetUid(req.body?.uid);
    if (!uidCheck.ok) {
      res.status(400).json({ ok: false, error: uidCheck.error });
      return;
    }
    if (uidCheck.uid === admin.uid || knownPlayers.get(uidCheck.uid)?.isOwner) {
      res.status(400).json({ ok: false, error: 'Cannot ban the Project Owner.' });
      return;
    }

    const reason = sanitizeAdminReason(req.body?.reason, 'Admin မှ ဂိမ်းဝင်ခွင့် ပိတ်ပင်ထားပါသည်။');
    const known = knownPlayers.get(uidCheck.uid);
    const online = players.get(uidCheck.uid);
    const banRecord: BannedUserRecord = {
      uid: uidCheck.uid,
      playerName: online?.playerName || known?.playerName || sanitizeOptionalName(req.body?.playerName),
      reason,
      bannedAt: new Date().toISOString(),
      bannedBy: admin.email,
    };

    bannedUsers.set(uidCheck.uid, banRecord);

    const disconnectedOnline = disconnectPlayerSockets(uidCheck.uid, 4003, 'Banned by owner', {
      type: 's:banned',
      payload: {
        reason: banRecord.reason,
        bannedAt: banRecord.bannedAt,
      },
    });

    res.json({
      ok: true,
      banned: banRecord,
      disconnectedOnline,
      onlineCount: players.size,
    });
  });

  app.post('/api/admin/unban', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;

    const uidCheck = validateTargetUid(req.body?.uid);
    if (!uidCheck.ok) {
      res.status(400).json({ ok: false, error: uidCheck.error });
      return;
    }

    const existed = bannedUsers.delete(uidCheck.uid);
    res.json({
      ok: true,
      uid: uidCheck.uid,
      unbanned: existed,
    });
  });

  app.post('/api/admin/announcement', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;

    const msgCheck = validateAnnouncementMessage(req.body?.message);
    if (!msgCheck.ok) {
      res.status(400).json({ ok: false, error: msgCheck.error });
      return;
    }

    const now = Date.now();
    activeAnnouncement = {
      id: `ann_${now}`,
      message: msgCheck.message,
      createdAt: activeAnnouncement?.createdAt || now,
      updatedAt: now,
    };

    broadcast({
      type: 's:announcement',
      payload: { announcement: activeAnnouncement },
    });

    res.json({
      ok: true,
      announcement: activeAnnouncement,
    });
  });

  const handleClearAnnouncement = async (req: express.Request, res: express.Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;

    activeAnnouncement = null;
    broadcast({
      type: 's:announcement',
      payload: { announcement: null },
    });

    res.json({
      ok: true,
      announcement: null,
    });
  };

  app.delete('/api/admin/announcement', handleClearAnnouncement);
  app.post('/api/admin/announcement/clear', handleClearAnnouncement);

  app.get('/api/admin/backup-world', async (req, res) => {
    const admin = await verifyLocalAdmin(req, res, 'read');
    if (!admin) return;
    const ownerCounts = new Map<string, { ownerId: string; ownerName: string; count: number }>();
    for (const b of placedBuildings) {
      const oid = b.ownerId || b.placedBy || 'unknown';
      const existing = ownerCounts.get(oid);
      if (existing) existing.count += 1;
      else ownerCounts.set(oid, { ownerId: oid, ownerName: b.placedBy || oid, count: 1 });
    }
    const fbTarget = resolveIsolatedServerFirebaseTarget(
      process.env as Record<string, unknown>,
      {
        projectId: PRODUCTION_FIREBASE_PROJECT_ID,
        databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      }
    );
    res.json({
      backupVersion: 1,
      exportedAt: new Date().toISOString(),
      projectId: fbTarget.ok ? fbTarget.projectId : 'unconfigured',
      roomName,
      officialResetEpoch,
      officialResetExecutedAt,
      buildingCount: placedBuildings.length,
      uniqueOwnerCount: ownerCounts.size,
      ownerSummary: Array.from(ownerCounts.values()),
      placedBuildings,
    });
  });

  app.post('/api/admin/restore-world', async (req, res) => {
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;
    const list = req.body?.placedBuildings;
    if (!Array.isArray(list)) {
      res.status(400).json({ ok: false, error: 'Backup payload must include placedBuildings array.' });
      return;
    }
    for (const item of list) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.type !== 'string' ||
        typeof item.tileX !== 'number' ||
        typeof item.tileY !== 'number' ||
        !Number.isFinite(item.tileX) ||
        !Number.isFinite(item.tileY)
      ) {
        res.status(400).json({ ok: false, error: 'Invalid building entry detected in backup JSON.' });
        return;
      }
    }
    placedBuildings.splice(0, placedBuildings.length, ...list);
    for (const b of placedBuildings) {
      broadcast({ type: 's:building_placed', payload: { building: b } });
    }
    res.json({ ok: true, restoredCount: placedBuildings.length });
  });

  app.post('/api/admin/official-reset', async (req, res) => {
    const admin = await verifyLocalAdmin(req, res, 'write');
    if (!admin) return;
    if (req.body?.confirmText !== 'RESET') {
      res.status(400).json({ ok: false, error: 'Confirmation failed: confirmText must equal "RESET".' });
      return;
    }
    if (req.body?.backupVerified !== true) {
      res.status(400).json({ ok: false, error: 'Backup verification required before running Official Reset.' });
      return;
    }
    if (officialResetEpoch && req.body?.forceNewEpoch !== true) {
      res.json({
        ok: true,
        alreadyReset: true,
        epoch: officialResetEpoch,
        executedAt: officialResetExecutedAt,
        clearedBuildingsCount: 0,
      });
      return;
    }
    const clearedBuildingsCount = placedBuildings.length;
    placedBuildings.splice(0, placedBuildings.length);
    officialResetEpoch = `official_launch_${Date.now()}`;
    officialResetExecutedAt = new Date().toISOString();
    broadcast({
      type: 's:official_reset',
      payload: {
        epoch: officialResetEpoch,
        message: 'Random City Official Launch Reset ပြီးစီးပါပြီ။ အစကနေ ပြန်လည်စတင်ပါမည်။',
      },
    });
    res.json({
      ok: true,
      alreadyReset: false,
      epoch: officialResetEpoch,
      executedAt: officialResetExecutedAt,
      clearedBuildingsCount,
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      ok: false,
      code: 'API_NOT_FOUND',
      error: 'API endpoint not found.',
    });
  });

  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const statusCode =
      typeof err?.status === 'number' && err.status >= 400 && err.status < 600
        ? err.status
        : 500;
    console.error('Unhandled /api middleware error:', err);
    if (!res.headersSent) {
      res.status(statusCode).json({
        ok: false,
        code: typeof err?.code === 'string' ? err.code : 'API_INTERNAL_ERROR',
        error: typeof err?.message === 'string' && err.message ? err.message : 'Internal API error.',
      });
    }
  });

  if (!options?.skipVite) {
    if (!isProduction) {
      const hmrDisabled = process.env.DISABLE_HMR === 'true';
      const viteReady = import('vite').then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: !hmrDisabled,
            ws: hmrDisabled ? false : undefined,
            watch: hmrDisabled ? null : {},
          },
          appType: 'spa',
        })
      );

      app.use(async (req, res, next) => {
        try {
          const vite = await viteReady;
          vite.middlewares(req, res, next);
        } catch (err) {
          next(err);
        }
      });
    } else {
      const distPath = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  await new Promise<void>((resolve) => {
    server.listen(listenPort, '0.0.0.0', () => {
      if (!options?.skipVite) {
        console.log(`[Random City] Server listening on http://0.0.0.0:${listenPort} (WebSocket on /ws)`);
      }
      resolve();
    });
  });

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : listenPort;

  return {
    app,
    server,
    wss,
    farmLedger,
    port: actualPort,
    close: async () => {
      clearInterval(respawnInterval);
      for (const client of wss.clients) {
        try {
          client.close(1001, 'Server shutting down');
        } catch {}
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

const isDirectEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  typeof process.argv[1] === 'string' &&
  /(?:^|[\\/])server\.(?:ts|js|mjs|cjs)$/.test(process.argv[1]);

if (isDirectEntry && process.env.RANDOM_CITY_NO_AUTOSTART !== '1') {
  createServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
