/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ActiveAnnouncement,
  ChatMessage,
  ClientMessage,
  ConnectionStatus,
  OwnerPlayerActivityRecord,
  PlayerPresenceState,
  ServerMessage,
  WorldSyncState,
} from '../multiplayer/types';
import {
  ActionToolKind,
  EquippedClothingState,
  FarmCropTilesMap,
  FarmPlotOwnersMap,
  FarmPlotWaterStateMap,
  FenceRotation,
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  InteriorFurnitureType,
  InventorySlot,
  ItemId,
  LandParcelsMap,
  MailboxParcel,
  RanchPlotsMap,
  LivestockGender,
  LivestockKind,
  LivestockFeedItemId,
  RanchAnimalsMap,
  RanchBreedingJobsMap,
  RanchCareStateRecord,
  RanchEconomyPlayerLedger,
  RanchProductItemId,
  RanchProductStorageMap,
  RanchBuildingsMap,
  RanchBuildingType,
  RanchAnimalMotionMap,
  NightMushroomNodeSnapshot,
  PlacedBuilding,
  PlacedInteriorFurniture,
  PlantedCropTileState,
  PublicPlayerProfile,
  TitleDefinition,
  VoicePrivacySettings,
  WildlifeStateSnapshot,
  WorldClockSnapshot,
  normalizeVoicePrivacySettings,
} from '../types';
import { DailyRewardClientState } from '../rewards/dailyLoginReward';
import { DailyTasksClientState } from '../progression/dailyTasks';
import {
  MIN_PLAYER_LEVEL,
  PlayerProgressionSnapshot,
  buildProgressionSnapshot,
  clampPlayerLevel,
} from '../progression/levelProgression';
import { ClothingSystem } from './ClothingSystem';
import {
  normalizeFaceShape,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from '../data/AppearanceCatalog';

export interface RemotePlayer {
  id: string;
  name: string;
  gender: 'male' | 'female';
  faceShape?: string;
  hairStyle?: string;
  hairColor?: string;
  skinTone?: string;
  tileX: number;
  tileY: number;
  targetTileX: number;
  targetTileY: number;
  worldX: number;
  worldY: number;
  direction: 'down' | 'left' | 'right' | 'up';
  isMoving: boolean;
  action?: 'gathering' | 'building' | 'fishing' | 'idle';
  actionTool?: ActionToolKind;
  equippedClothing?: EquippedClothingState;
  equippedTitle?: TitleDefinition | null;
  seatedBenchId?: string;
  seatedSeatIndex?: number;
  acceptsVoiceCalls?: boolean;
  isInVoiceCall?: boolean;
  interiorHouseId?: string | null;
  level?: number;
  color: string;
}

export type NetworkEventType =
  | 'status_changed'
  | 'player_joined'
  | 'player_moved'
  | 'player_outfit'
  | 'player_renamed'
  | 'rename_result'
  | 'public_profile'
  | 'player_left'
  | 'building_placed'
  | 'building_dismantled'
  | 'build_rejected'
  | 'dismantle_rejected'
  | 'farm_plot_updated'
  | 'farm_plot_purchase_result'
  | 'land_parcels_updated'
  | 'land_parcel_purchase_result'
  | 'ranch_plots_updated'
  | 'ranch_plot_purchase_result'
  | 'ranch_animals_updated'
  | 'pet_purchase_result'
  | 'pet_food_result'
  | 'pet_action_result'
  | 'pets_updated'
  | 'pet_pos_updated'
  | 'ranch_animal_purchase_result'
  | 'ranch_buildings_updated'
  | 'ranch_building_result'
  | 'ranch_animal_assign_result'
  | 'ranch_animals_motion'
  | 'ranch_feed_purchase_result'
  | 'ranch_feed_result'
  | 'ranch_breeding_result'
  | 'ranch_care_updated'
  | 'ranch_collect_result'
  | 'ranch_product_sale_result'
  | 'ranch_animal_sale_result'
  | 'ranch_economy_updated'
  | 'shop_trade_result'
  | 'fishing_result'
  | 'inventory_sync'
  | 'craft_result'
  | 'storage_transfer_result'
  | 'discard_result'
  | 'bench_state'
  | 'gate_toggled'
  | 'server_error'
  | 'resource_harvested'
  | 'resource_respawned'
  | 'chat_message'
  | 'room_state'
  | 'world_sync'
  | 'official_reset'
  | 'auth_error'
  | 'announcement'
  | 'kicked'
  | 'banned'
  | 'world_clock'
  | 'wildlife_sync'
  | 'wildlife_attack_result'
  | 'mushroom_sync'
  | 'mushroom_gather_result'
  | 'farm_water_sync'
  | 'farm_water_result'
  | 'farm_crops_sync'
  | 'crop_action_result'
  | 'well_fetch_result'
  | 'water_batch_result'
  | 'voice_invite_sent'
  | 'voice_incoming_call'
  | 'voice_call_accepted'
  | 'voice_call_rejected'
  | 'voice_signal'
  | 'voice_call_state'
  | 'voice_call_ended'
  | 'voice_error'
  | 'voice_privacy_updated'
  | 'player_voice_status'
  | 'mailbox_inbox'
  | 'mailbox_send_result'
  | 'mailbox_claim_result'
  | 'mailbox_notification'
  | 'player_jumped'
  | 'owner_player_activity'
  | 'daily_reward_state'
  | 'daily_reward_claim_result'
  | 'daily_tasks_state'
  | 'daily_task_claim_result'
  | 'progression_sync'
  | 'player_level_updated'
  | 'house_enter_result'
  | 'house_exit_result'
  | 'house_interior_sync'
  | 'house_privacy_updated'
  | 'house_furniture_rejected'
  | 'house_evicted';

export interface NetworkEvent {
  type: NetworkEventType;
  payload: any;
  timestamp: number;
}

export class NetworkSystem {
  public socket: WebSocket | null = null;
  public status: ConnectionStatus = 'disconnected';
  public roomName = 'random-city-main';
  public maxPlayers = 10;
  public playerCount = 1;
  public localPlayerId: string | null = null;
  public remotePlayers = new Map<string, RemotePlayer>();
  public benchSeats = new Map<string, (string | null)[]>();
  public farmPlotOwners: FarmPlotOwnersMap = {};
  public landParcels: LandParcelsMap = {};
  public ranchPlots: RanchPlotsMap = {};
  public ranchAnimals: RanchAnimalsMap = {};
  public ranchBuildings: RanchBuildingsMap = {};
  public ranchAnimalStates: RanchAnimalMotionMap = {};
  public ranchBreedingJobs: RanchBreedingJobsMap = {};
  public ranchCareState: RanchCareStateRecord | null = null;
  public ranchProductStorage: RanchProductStorageMap = {};
  public ranchEconomyLedger: RanchEconomyPlayerLedger | null = null;
  public playerPets: Record<string, any> = {};
  public petStates: Record<string, any> = {};
  public petCareState: Record<string, any> = {};
  public petFurnitureAssignments: Record<string, any> = {};
  public farmPlotWaterState: FarmPlotWaterStateMap = {};
  public farmCropTiles: FarmCropTilesMap = {};
  public playerWaterUnits = 0;
  public playerMaxWaterUnits = 0;
  public worldClock: WorldClockSnapshot | null = null;
  public wildlifeStates: WildlifeStateSnapshot[] = [];
  public nightMushrooms: NightMushroomNodeSnapshot[] = [];
  public chatMessages: ChatMessage[] = [];
  public errorMessage: string | null = null;
  public lastRoomState: WorldSyncState | null = null;
  public activeAnnouncement: ActiveAnnouncement | null = null;
  public unclaimedMailboxCount = 0;
  public voicePrivacy: VoicePrivacySettings = normalizeVoicePrivacySettings(undefined);
  public ownerPlayerActivity: OwnerPlayerActivityRecord[] = [];
  public dailyRewardState: DailyRewardClientState | null = null;
  public localProgression: PlayerProgressionSnapshot = buildProgressionSnapshot(MIN_PLAYER_LEVEL, 0);
  public dailyTasksState: DailyTasksClientState | null = null;

  private listeners = new Map<NetworkEventType, ((event: NetworkEvent) => void)[]>();
  private reconnectAttempts = 0;
  private reconnectTimer: any = null;
  private lastMoveSendTime = 0;
  private moveMinIntervalMs = 90;
  private isBackgrounded = false;
  private lastSentMoveSig = '';
  private lastSentMoveAt = 0;
  private cachedAuthData: { idToken: string; profile: any } | null = null;
  private tokenRefresher?: () => Promise<string>;
  private lastBroadcastOutfitSig: string | null = null;
  private preventReconnect = false;
  private hasSyncedRoomOnce = false;
  private txSeq = 0;

  constructor(roomName = 'random-city-main', maxPlayers = 10) {
    this.roomName = roomName;
    this.maxPlayers = maxPlayers;
  }

  /**
   * Determine the WebSocket URL:
   * Defaults to local express server `/ws` (or env/custom Cloudflare Worker URL)
   */
  public getWebSocketUrl(): string {
    const envWsUrl = (import.meta as any).env?.VITE_WS_URL;
    if (envWsUrl && typeof envWsUrl === 'string' && envWsUrl.trim()) {
      return envWsUrl.trim();
    }
    if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public getServerHttpBaseUrl(): string {
    const envWsUrl = (import.meta as any).env?.VITE_WS_URL;
    if (envWsUrl && typeof envWsUrl === 'string' && envWsUrl.trim()) {
      return envWsUrl
        .trim()
        .replace(/^wss:/i, 'https:')
        .replace(/^ws:/i, 'http:')
        .replace(/\/ws\/?$/i, '');
    }
    return '';
  }

  /**
   * Connect to authoritative multiplayer room with Firebase Auth credentials
   */
  public connect(
    idToken: string,
    profile: {
      name: string;
      gender: 'male' | 'female';
      faceShape?: string;
      hairStyle?: string;
      hairColor?: string;
      skinTone?: string;
      positionX: number;
      positionY: number;
      facingDirection?: 'down' | 'left' | 'right' | 'up';
      equippedClothing?: EquippedClothingState;
      coins?: number;
      voicePrivacy?: VoicePrivacySettings;
    },
    tokenRefresher?: () => Promise<string>
  ): void {
    const cleanOutfit = ClothingSystem.normalizeEquippedClothing(
      profile.equippedClothing,
      undefined,
      profile.gender
    );
    const normalizedProfile = {
      ...profile,
      equippedClothing: cleanOutfit,
    };
    this.lastBroadcastOutfitSig = ClothingSystem.getOutfitSignature(cleanOutfit);
    this.cachedAuthData = { idToken, profile: normalizedProfile };
    if (tokenRefresher) {
      this.tokenRefresher = tokenRefresher;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }

    this.preventReconnect = false;
    this.lastSentMoveSig = '';
    this.lastSentMoveAt = 0;
    this.setStatus('connecting');
    const wsUrl = this.getWebSocketUrl();

    try {
      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        this.setStatus('connected');
        this.reconnectAttempts = 0;
        this.errorMessage = null;

        // Send auth join handshake
        const joinMsg: ClientMessage = {
          type: 'c:auth_join',
          payload: {
            idToken,
            profile: normalizedProfile,
          },
        };
        this.send(joinMsg);
      };

      this.socket.onmessage = (event: MessageEvent) => {
        try {
          const msg = JSON.parse(event.data) as ServerMessage;
          this.handleServerMessage(msg);
        } catch (e) {
          console.error('Error parsing incoming WS message:', e);
        }
      };

      this.socket.onclose = (event: CloseEvent) => {
        if (event.code === 4001 || event.code === 4003 || this.preventReconnect) {
          this.setStatus(event.code === 4003 ? 'auth_error' : 'disconnected');
          return;
        }

        if (event.code === 1008 && event.reason.includes('full')) {
          this.setStatus('room_full');
          this.errorMessage = 'Random City is at max capacity (10/10 settlers).';
          return;
        }

        if (event.code === 1008 && (event.reason.includes('Auth') || event.reason.includes('auth'))) {
          this.setStatus('auth_error');
          this.errorMessage = event.reason || 'Authentication failed: Invalid or expired token.';
          // If we have a token refresher, try refreshing after delay, otherwise do not loop
          if (!this.tokenRefresher) return;
        }

        this.setStatus('disconnected');
        this.scheduleReconnect();
      };

      this.socket.onerror = () => {
        this.setStatus('disconnected');
      };
    } catch (err: any) {
      console.warn('Could not establish WebSocket connection. Falling back to local mode.', err);
      this.setStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.status === 'room_full' || this.preventReconnect) return;
    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 12000);
    this.setStatus('reconnecting');

    this.reconnectTimer = setTimeout(async () => {
      if (this.cachedAuthData) {
        let tokenToUse = this.cachedAuthData.idToken;
        if (this.tokenRefresher) {
          try {
            const fresh = await this.tokenRefresher();
            if (fresh) {
              tokenToUse = fresh;
              this.cachedAuthData.idToken = fresh;
            }
          } catch (e) {
            console.warn('Failed to refresh token before reconnecting:', e);
          }
        }
        this.connect(tokenToUse, this.cachedAuthData.profile, this.tokenRefresher);
      }
    }, delay);
  }

  private setStatus(status: ConnectionStatus): void {
    this.status = status;
    this.emit('status_changed', { status, playerCount: this.playerCount });
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 's:room_state': {
        const state: WorldSyncState = msg.payload;
        this.lastRoomState = state;
        this.hasSyncedRoomOnce = true;
        this.playerCount = state.playerCount;
        this.chatMessages = state.recentChat || [];
        this.activeAnnouncement = state.activeAnnouncement ?? null;
        this.farmPlotOwners = state.farmPlotOwners ? { ...state.farmPlotOwners } : {};
        this.landParcels = state.landParcels ? { ...state.landParcels } : {};
        this.ranchPlots = state.ranchPlots ? { ...state.ranchPlots } : {};
        this.ranchAnimals = state.ranchAnimals ? { ...state.ranchAnimals } : {};
        this.ranchBuildings = state.ranchBuildings ? { ...state.ranchBuildings } : {};
        this.ranchAnimalStates = state.ranchAnimalStates ? { ...state.ranchAnimalStates } : {};
        this.ranchBreedingJobs = state.ranchBreedingJobs ? { ...state.ranchBreedingJobs } : {};
        this.ranchCareState = state.ranchCareState ? { ...state.ranchCareState } : null;
        this.ranchProductStorage = state.ranchProductStorage ? { ...state.ranchProductStorage } : {};
        this.ranchEconomyLedger = state.ranchEconomyLedger ?? null;
        this.playerPets = state.playerPets ? { ...state.playerPets } : {};
        this.petStates = state.petStates ? { ...state.petStates } : {};
        this.petCareState = state.petCareState ? { ...state.petCareState } : {};
        this.petFurnitureAssignments = state.petFurnitureAssignments
          ? { ...state.petFurnitureAssignments }
          : {};
        this.farmPlotWaterState = state.farmPlotWaterState ? { ...state.farmPlotWaterState } : {};
        this.farmCropTiles = state.farmCropTiles ? { ...state.farmCropTiles } : {};
        if (state.playerWater) {
          this.playerWaterUnits = Math.max(0, Math.round(state.playerWater.units ?? 0));
          this.playerMaxWaterUnits = Math.max(0, Math.round(state.playerWater.maxUnits ?? 0));
        } else {
          this.playerWaterUnits = 0;
          this.playerMaxWaterUnits = 0;
        }
        this.worldClock = state.worldClock ?? null;
        this.wildlifeStates = Array.isArray(state.wildlife) ? [...state.wildlife] : [];
        this.nightMushrooms = Array.isArray(state.nightMushrooms) ? [...state.nightMushrooms] : [];
        this.unclaimedMailboxCount = Math.max(0, Math.round(state.unclaimedMailboxCount ?? 0));
        if (state.voicePrivacy) {
          this.voicePrivacy = normalizeVoicePrivacySettings(state.voicePrivacy);
        }
        this.ownerPlayerActivity = Array.isArray(state.ownerPlayerActivity)
          ? [...state.ownerPlayerActivity]
          : [];
        this.dailyRewardState = state.dailyReward ?? null;
        if (state.progression) {
          this.localProgression = { ...state.progression };
        }
        this.dailyTasksState = state.dailyTasks ?? null;

        // Hydrate remote players
        this.remotePlayers.clear();
        for (const [pid, p] of Object.entries(state.players)) {
          if (pid !== this.localPlayerId) {
            this.remotePlayers.set(pid, {
              id: p.playerId,
              name: p.playerName,
              gender: p.gender,
              faceShape: normalizeFaceShape(p.faceShape, p.gender),
              hairStyle: normalizeHairStyle(p.hairStyle, p.gender),
              hairColor: normalizeHairColor(p.hairColor, p.gender),
              skinTone: normalizeSkinTone(p.skinTone, p.gender),
              tileX: p.positionX,
              tileY: p.positionY,
              targetTileX: p.positionX,
              targetTileY: p.positionY,
              worldX: 0,
              worldY: 0,
              direction: p.facingDirection,
              isMoving: p.movementState === 'walking',
              action:
                p.movementState === 'fishing' || p.animationState === 'fishing'
                  ? 'fishing'
                  : p.animationState === 'gathering'
                  ? 'gathering'
                  : p.animationState === 'building'
                  ? 'building'
                  : 'idle',
              actionTool: p.actionTool,
              equippedClothing: ClothingSystem.normalizeEquippedClothing(
                p.equippedClothing,
                undefined,
                p.gender
              ),
              equippedTitle: p.equippedTitle ?? null,
              seatedBenchId: p.seatedBenchId,
              seatedSeatIndex: p.seatedSeatIndex,
              acceptsVoiceCalls: p.acceptsVoiceCalls ?? true,
              isInVoiceCall: Boolean(p.isInVoiceCall),
              interiorHouseId: p.interiorHouseId ?? null,
              level: typeof p.level === 'number' ? clampPlayerLevel(p.level) : MIN_PLAYER_LEVEL,
              color: p.color,
            });
          }
        }

        this.applyBenchSeatsSnapshot(state.benchSeats);
        this.emit('room_state', state);
        this.emit('announcement', { announcement: this.activeAnnouncement });
        break;
      }

      case 's:room_full': {
        this.setStatus('room_full');
        this.errorMessage = msg.payload.message;
        break;
      }

      case 's:player_joined': {
        const { player, playerCount } = msg.payload;
        this.playerCount = playerCount;

        if (player.playerId !== this.localPlayerId) {
          this.remotePlayers.set(player.playerId, {
            id: player.playerId,
            name: player.playerName,
            gender: player.gender,
            faceShape: normalizeFaceShape(player.faceShape, player.gender),
            hairStyle: normalizeHairStyle(player.hairStyle, player.gender),
            hairColor: normalizeHairColor(player.hairColor, player.gender),
            skinTone: normalizeSkinTone(player.skinTone, player.gender),
            tileX: player.positionX,
            tileY: player.positionY,
            targetTileX: player.positionX,
            targetTileY: player.positionY,
            worldX: 0,
            worldY: 0,
            direction: player.facingDirection,
            isMoving: player.movementState === 'walking',
            action:
              player.movementState === 'fishing' || player.animationState === 'fishing'
                ? 'fishing'
                : player.animationState === 'gathering'
                ? 'gathering'
                : player.animationState === 'building'
                ? 'building'
                : 'idle',
            actionTool: player.actionTool,
            equippedClothing: ClothingSystem.normalizeEquippedClothing(
              player.equippedClothing,
              undefined,
              player.gender
            ),
            equippedTitle: player.equippedTitle ?? null,
            acceptsVoiceCalls: player.acceptsVoiceCalls ?? true,
            isInVoiceCall: Boolean(player.isInVoiceCall),
            interiorHouseId: player.interiorHouseId ?? null,
            level: typeof player.level === 'number' ? clampPlayerLevel(player.level) : MIN_PLAYER_LEVEL,
            color: player.color,
          });
        }

        this.emit('player_joined', msg.payload);
        break;
      }

      case 's:player_left': {
        const { playerId, playerCount } = msg.payload;
        this.playerCount = playerCount;
        this.remotePlayers.delete(playerId);
        for (const seats of this.benchSeats.values()) {
          for (let i = 0; i < seats.length; i++) {
            if (seats[i] === playerId) seats[i] = null;
          }
        }
        this.emit('player_left', msg.payload);
        break;
      }

      case 's:player_moved': {
        const { playerId, x, y, direction, isMoving, action, actionTool, interiorHouseId } = msg.payload;
        if (playerId === this.localPlayerId) return;

        const peer = this.remotePlayers.get(playerId);
        if (peer) {
          peer.targetTileX = x;
          peer.targetTileY = y;
          peer.direction = direction;
          peer.isMoving = isMoving;
          if ('interiorHouseId' in msg.payload) {
            const prevHouseId = peer.interiorHouseId ?? null;
            const nextHouseId = interiorHouseId ?? null;
            peer.interiorHouseId = nextHouseId;
            if (prevHouseId !== nextHouseId) {
              peer.tileX = x;
              peer.tileY = y;
            }
          }
          if (action !== undefined) {
            peer.action = action;
            peer.actionTool = action === 'gathering' ? actionTool : undefined;
          } else if (isMoving) {
            peer.action = 'idle';
            peer.actionTool = undefined;
          }
        }

        this.emit('player_moved', msg.payload);
        break;
      }

      case 's:player_jumped': {
        const { playerId, startedAt, durationMs } = msg.payload || {};
        if (!playerId || playerId === this.localPlayerId) return;
        this.emit('player_jumped', { playerId, startedAt, durationMs });
        break;
      }

      case 's:player_outfit': {
        const { playerId, equippedClothing } = msg.payload;
        if (playerId === this.localPlayerId) return;

        const peer = this.remotePlayers.get(playerId);
        if (peer) {
          peer.equippedClothing = ClothingSystem.normalizeEquippedClothing(
            equippedClothing,
            undefined,
            peer.gender
          );
          this.emit('player_outfit', {
            playerId,
            equippedClothing: peer.equippedClothing,
          });
        }
        break;
      }

      case 's:resource_harvested': {
        this.emit('resource_harvested', msg.payload);
        break;
      }

      case 's:resource_respawned': {
        this.emit('resource_respawned', msg.payload);
        break;
      }

      case 's:building_placed': {
        this.emit('building_placed', msg.payload.building);
        break;
      }

      case 's:building_dismantled': {
        this.emit('building_dismantled', msg.payload);
        break;
      }

      case 's:chat': {
        this.chatMessages.push(msg.payload);
        if (this.chatMessages.length > 50) this.chatMessages.shift();
        this.emit('chat_message', msg.payload);
        break;
      }

      case 's:official_reset': {
        this.emit('official_reset', msg.payload);
        break;
      }

      case 's:bench_state': {
        this.applyBenchSeatsSnapshot(msg.payload.benchSeats);
        this.emit('bench_state', msg.payload);
        break;
      }

      case 's:gate_toggled': {
        this.emit('gate_toggled', msg.payload);
        break;
      }

      case 's:build_rejected': {
        this.emit('build_rejected', msg.payload);
        break;
      }

      case 's:dismantle_rejected': {
        this.emit('dismantle_rejected', msg.payload);
        break;
      }

      case 's:farm_plot_purchase_result': {
        if (msg.payload?.ok && msg.payload?.owner && msg.payload?.plotId) {
          this.farmPlotOwners = {
            ...this.farmPlotOwners,
            [msg.payload.plotId]: msg.payload.owner,
          };
        }
        if (msg.payload?.playerWater) {
          this.playerWaterUnits = Math.max(0, Math.round(msg.payload.playerWater.units ?? this.playerWaterUnits));
          this.playerMaxWaterUnits = Math.max(0, Math.round(msg.payload.playerWater.maxUnits ?? this.playerMaxWaterUnits));
        }
        this.emit('farm_plot_purchase_result', msg.payload);
        break;
      }

      case 's:farm_plot_updated': {
        this.farmPlotOwners = msg.payload?.farmPlotOwners
          ? { ...msg.payload.farmPlotOwners }
          : msg.payload?.plotId && msg.payload?.owner
          ? { ...this.farmPlotOwners, [msg.payload.plotId]: msg.payload.owner }
          : this.farmPlotOwners;
        this.emit('farm_plot_updated', msg.payload);
        break;
      }

      case 's:land_parcel_purchase_result': {
        if (msg.payload?.landParcels) {
          this.landParcels = { ...msg.payload.landParcels };
        } else if (msg.payload?.ok && msg.payload?.owner && msg.payload?.parcelId) {
          this.landParcels = {
            ...this.landParcels,
            [msg.payload.parcelId]: msg.payload.owner,
          };
        }
        this.emit('land_parcel_purchase_result', msg.payload);
        break;
      }

      case 's:land_parcels_updated': {
        this.landParcels = msg.payload?.landParcels
          ? { ...msg.payload.landParcels }
          : msg.payload?.parcelId && msg.payload?.owner
          ? { ...this.landParcels, [msg.payload.parcelId]: msg.payload.owner }
          : this.landParcels;
        this.emit('land_parcels_updated', msg.payload);
        break;
      }

      case 's:ranch_plot_purchase_result': {
        if (msg.payload?.ranchPlots) {
          this.ranchPlots = { ...msg.payload.ranchPlots };
        } else if (msg.payload?.ok && msg.payload?.owner && msg.payload?.plotId) {
          this.ranchPlots = {
            ...this.ranchPlots,
            [msg.payload.plotId]: msg.payload.owner,
          };
        }
        this.emit('ranch_plot_purchase_result', msg.payload);
        break;
      }

      case 's:ranch_plots_updated': {
        this.ranchPlots = msg.payload?.ranchPlots
          ? { ...msg.payload.ranchPlots }
          : msg.payload?.plotId && msg.payload?.owner
          ? { ...this.ranchPlots, [msg.payload.plotId]: msg.payload.owner }
          : this.ranchPlots;
        this.emit('ranch_plots_updated', msg.payload);
        break;
      }

      case 's:ranch_animal_purchase_result': {
        if (msg.payload?.ranchAnimals) {
          this.ranchAnimals = { ...msg.payload.ranchAnimals };
        } else if (msg.payload?.ok && msg.payload?.animal) {
          this.ranchAnimals = {
            ...this.ranchAnimals,
            [msg.payload.animal.animalId]: msg.payload.animal,
          };
        }
        this.emit('ranch_animal_purchase_result', msg.payload);
        break;
      }

      case 's:ranch_animals_updated': {
        this.ranchAnimals = msg.payload?.ranchAnimals
          ? { ...msg.payload.ranchAnimals }
          : msg.payload?.animal
          ? { ...this.ranchAnimals, [msg.payload.animal.animalId]: msg.payload.animal }
          : this.ranchAnimals;
        this.emit('ranch_animals_updated', msg.payload);
        break;
      }

      case 's:pet_purchase_result': {
        if (msg.payload?.ok && msg.payload.pet) {
          this.playerPets = { ...this.playerPets, [msg.payload.pet.petId]: msg.payload.pet };
          if (msg.payload.petState) {
            this.petStates = { ...this.petStates, [msg.payload.pet.petId]: msg.payload.petState };
          }
          if (msg.payload.careState) {
            this.petCareState = { ...this.petCareState, [msg.payload.pet.petId]: msg.payload.careState };
          }
          if (msg.payload.assignment) {
            this.petFurnitureAssignments = {
              ...this.petFurnitureAssignments,
              [msg.payload.assignment.furnitureId]: msg.payload.assignment,
            };
          }
        }
        this.emit('pet_purchase_result', msg.payload);
        break;
      }

      case 's:pet_food_result': {
        this.emit('pet_food_result', msg.payload);
        break;
      }

      case 's:pet_action_result': {
        if (msg.payload?.pet) {
          this.playerPets = { ...this.playerPets, [msg.payload.pet.petId]: msg.payload.pet };
        }
        if (msg.payload?.petState) {
          this.petStates = { ...this.petStates, [msg.payload.petState.petId]: msg.payload.petState };
        }
        if (msg.payload?.careState) {
          this.petCareState = { ...this.petCareState, [msg.payload.careState.petId]: msg.payload.careState };
        }
        this.emit('pet_action_result', msg.payload);
        break;
      }

      case 's:pets_updated': {
        if (msg.payload?.playerPets) this.playerPets = { ...msg.payload.playerPets };
        if (msg.payload?.petStates) this.petStates = { ...msg.payload.petStates };
        if (msg.payload?.petCareState) this.petCareState = { ...msg.payload.petCareState };
        if (msg.payload?.petFurnitureAssignments) {
          this.petFurnitureAssignments = { ...msg.payload.petFurnitureAssignments };
        }
        this.emit('pets_updated', msg.payload);
        break;
      }

      case 's:pet_pos_updated': {
        const ps = msg.payload?.petState;
        if (ps && ps.petId) {
          this.petStates = { ...this.petStates, [ps.petId]: ps };
          this.emit('pet_pos_updated', msg.payload);
        }
        break;
      }

      case 's:ranch_building_result': {
        if (msg.payload?.ranchBuildings) {
          this.ranchBuildings = { ...msg.payload.ranchBuildings };
        }
        this.emit('ranch_building_result', msg.payload);
        break;
      }

      case 's:ranch_buildings_updated': {
        if (msg.payload?.ranchBuildings) {
          this.ranchBuildings = { ...msg.payload.ranchBuildings };
        }
        this.emit('ranch_buildings_updated', msg.payload);
        break;
      }

      case 's:ranch_animal_assign_result': {
        if (msg.payload?.ranchAnimals) {
          this.ranchAnimals = { ...msg.payload.ranchAnimals };
        } else if (msg.payload?.ok && msg.payload?.animal) {
          this.ranchAnimals = {
            ...this.ranchAnimals,
            [msg.payload.animal.animalId]: msg.payload.animal,
          };
        }
        this.emit('ranch_animal_assign_result', msg.payload);
        break;
      }

      case 's:ranch_animals_motion': {
        if (msg.payload?.states) {
          this.ranchAnimalStates = { ...msg.payload.states };
        }
        this.emit('ranch_animals_motion', msg.payload);
        break;
      }

      case 's:ranch_feed_purchase_result': {
        this.emit('ranch_feed_purchase_result', msg.payload);
        break;
      }

      case 's:ranch_feed_result': {
        if (msg.payload?.ranchAnimals) {
          this.ranchAnimals = { ...msg.payload.ranchAnimals };
        }
        this.emit('ranch_feed_result', msg.payload);
        break;
      }

      case 's:ranch_breeding_result': {
        if (msg.payload?.ranchAnimals) {
          this.ranchAnimals = { ...msg.payload.ranchAnimals };
        }
        if (msg.payload?.ranchBreedingJobs) {
          this.ranchBreedingJobs = { ...msg.payload.ranchBreedingJobs };
        }
        this.emit('ranch_breeding_result', msg.payload);
        break;
      }

      case 's:ranch_care_updated': {
        if (msg.payload?.ranchBreedingJobs) {
          this.ranchBreedingJobs = { ...msg.payload.ranchBreedingJobs };
        }
        if (msg.payload?.ranchCareState) {
          this.ranchCareState = { ...msg.payload.ranchCareState };
        }
        this.emit('ranch_care_updated', msg.payload);
        break;
      }

      case 's:ranch_collect_result': {
        if (msg.payload?.ranchProductStorage) {
          this.ranchProductStorage = { ...msg.payload.ranchProductStorage };
        }
        if (msg.payload?.ranchEconomyLedger) {
          this.ranchEconomyLedger = msg.payload.ranchEconomyLedger;
        }
        this.emit('ranch_collect_result', msg.payload);
        break;
      }

      case 's:ranch_product_sale_result': {
        if (msg.payload?.ranchProductStorage) {
          this.ranchProductStorage = { ...msg.payload.ranchProductStorage };
        }
        if (msg.payload?.ranchEconomyLedger) {
          this.ranchEconomyLedger = msg.payload.ranchEconomyLedger;
        }
        this.emit('ranch_product_sale_result', msg.payload);
        break;
      }

      case 's:ranch_animal_sale_result': {
        if (msg.payload?.ranchAnimals) {
          this.ranchAnimals = { ...msg.payload.ranchAnimals };
        }
        if (msg.payload?.ranchEconomyLedger) {
          this.ranchEconomyLedger = msg.payload.ranchEconomyLedger;
        }
        this.emit('ranch_animal_sale_result', msg.payload);
        break;
      }

      case 's:ranch_economy_updated': {
        if (msg.payload?.ranchProductStorage) {
          this.ranchProductStorage = { ...msg.payload.ranchProductStorage };
        }
        if (msg.payload?.ranchEconomyLedger) {
          this.ranchEconomyLedger = msg.payload.ranchEconomyLedger;
        }
        this.emit('ranch_economy_updated', msg.payload);
        break;
      }

      case 's:shop_trade_result': {
        this.emit('shop_trade_result', msg.payload);
        break;
      }

      case 's:fishing_result': {
        this.emit('fishing_result', msg.payload);
        break;
      }

      case 's:inventory_sync': {
        this.emit('inventory_sync', msg.payload);
        break;
      }

      case 's:craft_result': {
        this.emit('craft_result', msg.payload);
        break;
      }

      case 's:storage_transfer_result': {
        this.emit('storage_transfer_result', msg.payload);
        break;
      }

      case 's:discard_result': {
        this.emit('discard_result', msg.payload);
        break;
      }

      case 's:announcement': {
        this.activeAnnouncement = msg.payload?.announcement ?? null;
        this.emit('announcement', { announcement: this.activeAnnouncement });
        break;
      }

      case 's:kicked': {
        this.preventReconnect = true;
        this.errorMessage = msg.payload?.reason || 'Admin မှ ဂိမ်းခန်းမှ ထုတ်ပယ်လိုက်ပါသည်။';
        this.emit('kicked', msg.payload);
        break;
      }

      case 's:banned': {
        this.preventReconnect = true;
        this.setStatus('auth_error');
        this.errorMessage = msg.payload?.reason || 'Admin မှ ဂိမ်းဝင်ခွင့် ပိတ်ပင်ထားပါသည်။';
        this.emit('banned', msg.payload);
        break;
      }

      case 's:auth_error': {
        this.setStatus('auth_error');
        this.errorMessage = msg.payload.message;
        this.emit('auth_error', msg.payload);
        break;
      }

      case 's:world_clock': {
        this.worldClock = msg.payload;
        this.emit('world_clock', msg.payload);
        break;
      }

      case 's:wildlife_sync': {
        this.wildlifeStates = Array.isArray(msg.payload?.wildlife) ? [...msg.payload.wildlife] : [];
        this.emit('wildlife_sync', msg.payload);
        break;
      }

      case 's:wildlife_attack_result': {
        const updated = msg.payload?.updated;
        if (updated) {
          const idx = this.wildlifeStates.findIndex((w) => w.id === updated.id);
          if (idx !== -1) this.wildlifeStates[idx] = updated;
          else this.wildlifeStates.push(updated);
        }
        this.emit('wildlife_attack_result', msg.payload);
        break;
      }

      case 's:mushroom_sync': {
        this.nightMushrooms = Array.isArray(msg.payload?.nightMushrooms)
          ? [...msg.payload.nightMushrooms]
          : [];
        this.emit('mushroom_sync', msg.payload);
        break;
      }

      case 's:mushroom_gather_result': {
        const node = msg.payload?.node;
        if (node) {
          const idx = this.nightMushrooms.findIndex((m) => m.id === node.id);
          if (idx !== -1) this.nightMushrooms[idx] = node;
        }
        this.emit('mushroom_gather_result', msg.payload);
        break;
      }

      case 's:farm_water_sync': {
        this.farmPlotWaterState = msg.payload?.farmPlotWaterState
          ? { ...msg.payload.farmPlotWaterState }
          : {};
        this.emit('farm_water_sync', msg.payload);
        break;
      }

      case 's:farm_water_result': {
        if (msg.payload?.farmPlotWaterState) {
          this.farmPlotWaterState = { ...msg.payload.farmPlotWaterState };
        } else if (msg.payload?.ok && msg.payload?.record && msg.payload?.plotId) {
          this.farmPlotWaterState = {
            ...this.farmPlotWaterState,
            [msg.payload.plotId]: msg.payload.record,
          };
        }
        this.emit('farm_water_result', msg.payload);
        break;
      }

      case 's:farm_crops_sync': {
        this.farmCropTiles = msg.payload?.farmCropTiles
          ? { ...msg.payload.farmCropTiles }
          : {};
        this.emit('farm_crops_sync', msg.payload);
        break;
      }

      case 's:crop_action_result': {
        if (msg.payload?.farmCropTiles) {
          this.farmCropTiles = { ...msg.payload.farmCropTiles };
        }
        if (typeof msg.payload?.waterUnits === 'number' && Number.isFinite(msg.payload.waterUnits)) {
          this.playerWaterUnits = Math.max(0, Math.round(msg.payload.waterUnits));
        }
        if (typeof msg.payload?.maxWaterUnits === 'number' && Number.isFinite(msg.payload.maxWaterUnits)) {
          this.playerMaxWaterUnits = Math.max(0, Math.round(msg.payload.maxWaterUnits));
        }
        this.emit('crop_action_result', msg.payload);
        break;
      }

      case 's:well_fetch_result': {
        if (typeof msg.payload?.waterUnits === 'number' && Number.isFinite(msg.payload.waterUnits)) {
          this.playerWaterUnits = Math.max(0, Math.round(msg.payload.waterUnits));
        }
        if (typeof msg.payload?.maxWaterUnits === 'number' && Number.isFinite(msg.payload.maxWaterUnits)) {
          this.playerMaxWaterUnits = Math.max(0, Math.round(msg.payload.maxWaterUnits));
        }
        this.emit('well_fetch_result', msg.payload);
        break;
      }

      case 's:water_batch_result': {
        if (msg.payload?.farmCropTiles) {
          this.farmCropTiles = { ...msg.payload.farmCropTiles };
        }
        if (typeof msg.payload?.waterUnits === 'number' && Number.isFinite(msg.payload.waterUnits)) {
          this.playerWaterUnits = Math.max(0, Math.round(msg.payload.waterUnits));
        }
        if (typeof msg.payload?.maxWaterUnits === 'number' && Number.isFinite(msg.payload.maxWaterUnits)) {
          this.playerMaxWaterUnits = Math.max(0, Math.round(msg.payload.maxWaterUnits));
        }
        this.emit('water_batch_result', msg.payload);
        break;
      }

      case 's:rename_result': {
        if (msg.payload?.ok && msg.payload.playerName && this.cachedAuthData?.profile) {
          this.cachedAuthData.profile.name = msg.payload.playerName;
        }
        this.emit('rename_result', msg.payload);
        break;
      }

      case 's:player_renamed': {
        const { playerId, playerName, lastNameChangedAt } = msg.payload;
        if (playerId === this.localPlayerId) {
          if (this.cachedAuthData?.profile) {
            this.cachedAuthData.profile.name = playerName;
          }
        } else {
          const peer = this.remotePlayers.get(playerId);
          if (peer) {
            peer.name = playerName;
          }
        }
        this.emit('player_renamed', { playerId, playerName, lastNameChangedAt });
        break;
      }

      case 's:public_profile': {
        this.emit('public_profile', msg.payload);
        break;
      }

      case 's:voice_invite_sent': {
        this.emit('voice_invite_sent', msg.payload);
        break;
      }

      case 's:voice_incoming_call': {
        this.emit('voice_incoming_call', msg.payload);
        break;
      }

      case 's:voice_call_accepted': {
        this.emit('voice_call_accepted', msg.payload);
        break;
      }

      case 's:voice_call_rejected': {
        this.emit('voice_call_rejected', msg.payload);
        break;
      }

      case 's:voice_signal': {
        this.emit('voice_signal', msg.payload);
        break;
      }

      case 's:voice_call_state': {
        this.emit('voice_call_state', msg.payload);
        break;
      }

      case 's:voice_call_ended': {
        this.emit('voice_call_ended', msg.payload);
        break;
      }

      case 's:voice_error': {
        this.emit('voice_error', msg.payload);
        break;
      }

      case 's:voice_privacy_updated': {
        this.voicePrivacy = normalizeVoicePrivacySettings(msg.payload?.voicePrivacy);
        if (this.cachedAuthData?.profile) {
          this.cachedAuthData.profile.voicePrivacy = this.voicePrivacy;
        }
        this.emit('voice_privacy_updated', {
          ok: Boolean(msg.payload?.ok),
          voicePrivacy: this.voicePrivacy,
        });
        break;
      }

      case 's:player_voice_status': {
        const { playerId, acceptsVoiceCalls, isInVoiceCall } = msg.payload || {};
        if (playerId && playerId !== this.localPlayerId) {
          const peer = this.remotePlayers.get(playerId);
          if (peer) {
            peer.acceptsVoiceCalls = acceptsVoiceCalls !== false;
            peer.isInVoiceCall = Boolean(isInVoiceCall);
          }
        }
        this.emit('player_voice_status', msg.payload);
        break;
      }

      case 's:mailbox_inbox': {
        this.unclaimedMailboxCount = Math.max(0, Math.round(msg.payload?.unclaimedCount ?? 0));
        this.emit('mailbox_inbox', msg.payload);
        break;
      }

      case 's:mailbox_send_result': {
        this.emit('mailbox_send_result', msg.payload);
        break;
      }

      case 's:mailbox_claim_result': {
        if (typeof msg.payload?.unclaimedCount === 'number' && Number.isFinite(msg.payload.unclaimedCount)) {
          this.unclaimedMailboxCount = Math.max(0, Math.round(msg.payload.unclaimedCount));
        }
        this.emit('mailbox_claim_result', msg.payload);
        break;
      }

      case 's:mailbox_notification': {
        this.unclaimedMailboxCount = Math.max(
          0,
          Math.round(msg.payload?.unclaimedCount ?? this.unclaimedMailboxCount)
        );
        this.emit('mailbox_notification', msg.payload);
        break;
      }

      case 's:owner_player_activity': {
        const list = Array.isArray(msg.payload?.players) ? [...msg.payload.players] : [];
        this.ownerPlayerActivity = list;
        this.emit('owner_player_activity', {
          players: list,
          updatedAt: msg.payload?.updatedAt ?? Date.now(),
        });
        break;
      }

      case 's:daily_reward_state': {
        this.dailyRewardState = msg.payload ?? null;
        this.emit('daily_reward_state', msg.payload);
        break;
      }

      case 's:daily_reward_claim_result': {
        if (msg.payload?.state) {
          this.dailyRewardState = msg.payload.state;
        }
        this.emit('daily_reward_claim_result', msg.payload);
        break;
      }

      case 's:daily_tasks_state': {
        this.dailyTasksState = msg.payload ?? null;
        this.emit('daily_tasks_state', msg.payload);
        break;
      }

      case 's:daily_task_claim_result': {
        if (msg.payload?.tasksState) {
          this.dailyTasksState = msg.payload.tasksState;
        }
        if (msg.payload?.progression) {
          this.localProgression = { ...msg.payload.progression };
        }
        this.emit('daily_task_claim_result', msg.payload);
        break;
      }

      case 's:progression_sync': {
        if (msg.payload?.progression) {
          this.localProgression = { ...msg.payload.progression };
        }
        if (msg.payload?.dailyTasks) {
          this.dailyTasksState = msg.payload.dailyTasks;
        }
        this.emit('progression_sync', msg.payload);
        break;
      }

      case 's:player_level_updated': {
        const pid = msg.payload?.playerId;
        const lv = typeof msg.payload?.level === 'number' ? clampPlayerLevel(msg.payload.level) : null;
        if (pid && lv !== null) {
          if (pid === this.localPlayerId) {
            this.localProgression = buildProgressionSnapshot(lv, this.localProgression.exp);
          } else {
            const peer = this.remotePlayers.get(pid);
            if (peer) {
              peer.level = lv;
            }
          }
          this.emit('player_level_updated', {
            playerId: pid,
            level: lv,
            leveledUp: Boolean(msg.payload?.leveledUp),
          });
        }
        break;
      }

      case 's:house_enter_result': {
        if (msg.payload?.ok && Array.isArray(msg.payload?.occupants)) {
          for (const occ of msg.payload.occupants) {
            if (!occ || occ.playerId === this.localPlayerId) continue;
            const peer = this.remotePlayers.get(occ.playerId);
            if (peer) {
              peer.interiorHouseId = msg.payload.buildingId;
              peer.tileX = occ.positionX;
              peer.tileY = occ.positionY;
              peer.targetTileX = occ.positionX;
              peer.targetTileY = occ.positionY;
              peer.direction = occ.facingDirection;
              peer.isMoving = occ.movementState === 'walking';
            }
          }
        }
        this.emit('house_enter_result', msg.payload);
        break;
      }

      case 's:house_exit_result': {
        this.emit('house_exit_result', msg.payload);
        break;
      }

      case 's:house_interior_sync': {
        this.emit('house_interior_sync', msg.payload);
        break;
      }

      case 's:house_privacy_updated': {
        this.emit('house_privacy_updated', msg.payload);
        break;
      }

      case 's:house_furniture_rejected': {
        this.emit('house_furniture_rejected', msg.payload);
        break;
      }

      case 's:house_evicted': {
        this.emit('house_evicted', msg.payload);
        break;
      }

      case 's:error': {
        if (msg.payload.code === 'AUTH_FAILED') {
          this.setStatus('auth_error');
          this.errorMessage = msg.payload.message;
        }
        console.warn('Multiplayer Server error:', msg.payload.message);
        this.emit('server_error', msg.payload);
        break;
      }
    }
  }

  private applyBenchSeatsSnapshot(snapshot?: Record<string, (string | null)[]>): void {
    this.benchSeats.clear();
    if (snapshot) {
      for (const [benchId, seats] of Object.entries(snapshot)) {
        if (Array.isArray(seats) && seats.length >= 1) {
          this.benchSeats.set(benchId, seats.map((s) => s ?? null));
        }
      }
    }
    // Sync seatedBenchId / seatedSeatIndex across remotePlayers
    for (const rp of this.remotePlayers.values()) {
      rp.seatedBenchId = undefined;
      rp.seatedSeatIndex = undefined;
    }
    for (const [benchId, seats] of this.benchSeats.entries()) {
      for (let seatIdx = 0; seatIdx < seats.length; seatIdx++) {
        const occId = seats[seatIdx];
        if (occId && this.remotePlayers.has(occId)) {
          const rp = this.remotePlayers.get(occId)!;
          rp.seatedBenchId = benchId;
          rp.seatedSeatIndex = seatIdx;
        }
      }
    }
  }

  public send(msg: ClientMessage): void {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(JSON.stringify(msg));
      } catch (e) {
        console.error('Failed to send WS message:', e);
      }
    }
  }

  public setMoveThrottleMs(ms: number): void {
    if (!Number.isFinite(ms)) return;
    this.moveMinIntervalMs = Math.max(60, Math.min(300, Math.round(ms)));
  }

  public setBackgroundMode(hidden: boolean): void {
    this.isBackgrounded = hidden;
  }

  public ensureOnlineSyncOnForeground(
    tileX: number,
    tileY: number,
    direction: 'down' | 'left' | 'right' | 'up'
  ): void {
    const rx = Math.round(tileX * 100) / 100;
    const ry = Math.round(tileY * 100) / 100;
    if (this.cachedAuthData?.profile) {
      this.cachedAuthData.profile.positionX = rx;
      this.cachedAuthData.profile.positionY = ry;
      this.cachedAuthData.profile.facingDirection = direction;
    }

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.lastSentMoveSig = '';
      this.lastMoveSendTime = 0;
      this.broadcastPosition(rx, ry, direction, false, 'idle');
      return;
    }

    if (
      this.status !== 'connecting' &&
      this.status !== 'room_full' &&
      !this.preventReconnect &&
      this.cachedAuthData
    ) {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      const cached = this.cachedAuthData;
      if (this.tokenRefresher) {
        void this.tokenRefresher()
          .then((fresh) => {
            const tokenToUse = fresh || cached.idToken;
            if (fresh && this.cachedAuthData) {
              this.cachedAuthData.idToken = fresh;
            }
            if (!this.preventReconnect && (!this.socket || this.socket.readyState !== WebSocket.OPEN)) {
              this.connect(tokenToUse, cached.profile, this.tokenRefresher);
            }
          })
          .catch(() => {
            if (!this.preventReconnect && (!this.socket || this.socket.readyState !== WebSocket.OPEN)) {
              this.connect(cached.idToken, cached.profile, this.tokenRefresher);
            }
          });
      } else {
        this.connect(cached.idToken, cached.profile, this.tokenRefresher);
      }
    }
  }

  /**
   * Broadcast local player movement (adaptive rate-limited + duplicate stationary state deduplication)
   */
  public broadcastPosition(
    tileX: number,
    tileY: number,
    direction: 'down' | 'left' | 'right' | 'up',
    isMoving: boolean,
    action: 'idle' | 'gathering' | 'building' | 'fishing' = 'idle',
    actionTool?: ActionToolKind,
    interiorHouseId?: string | null
  ): void {
    const now = Date.now();
    const minInterval = this.isBackgrounded
      ? Math.max(this.moveMinIntervalMs, 1000)
      : this.moveMinIntervalMs;
    if (now - this.lastMoveSendTime < minInterval) return;

    const rx = Math.round(tileX * 100) / 100;
    const ry = Math.round(tileY * 100) / 100;
    const sig = `${rx}|${ry}|${direction}|${isMoving ? 1 : 0}|${action}|${actionTool || ''}|${interiorHouseId ?? ''}`;
    if (sig === this.lastSentMoveSig && now - this.lastSentMoveAt < 1500) {
      return;
    }

    this.lastMoveSendTime = now;
    this.lastSentMoveSig = sig;
    this.lastSentMoveAt = now;

    this.send({
      type: 'c:player_move',
      payload: {
        x: rx,
        y: ry,
        direction,
        isMoving,
        action,
        actionTool,
        ...(interiorHouseId !== undefined ? { interiorHouseId } : {}),
      },
    });
  }

  /**
   * Immediately broadcast an action state change (e.g. starting/stopping fishing or gathering)
   */
  public broadcastActionState(
    tileX: number,
    tileY: number,
    direction: 'down' | 'left' | 'right' | 'up',
    action: 'idle' | 'gathering' | 'building' | 'fishing',
    actionTool?: ActionToolKind,
    interiorHouseId?: string | null
  ): void {
    const now = Date.now();
    const rx = Math.round(tileX * 100) / 100;
    const ry = Math.round(tileY * 100) / 100;
    this.lastMoveSendTime = now;
    this.lastSentMoveSig = `${rx}|${ry}|${direction}|0|${action}|${actionTool || ''}|${interiorHouseId ?? ''}`;
    this.lastSentMoveAt = now;

    this.send({
      type: 'c:player_move',
      payload: {
        x: rx,
        y: ry,
        direction,
        isMoving: false,
        action,
        actionTool,
        ...(interiorHouseId !== undefined ? { interiorHouseId } : {}),
      },
    });
  }

  /**
   * Notify peers when local player jumps (non-persistent transient visual event).
   */
  public triggerJump(startedAt: number = Date.now()): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'c:player_jump',
      payload: { startedAt },
    });
  }

  /**
   * Request latest owner-only player last-seen/activity snapshot (enforced strictly server-side).
   */
  public requestOwnerPlayerActivity(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'c:get_owner_player_activity',
      payload: {},
    });
  }

  /**
   * Request latest server-authoritative 7-day daily reward progress (Myanmar Time UTC+06:30).
   */
  public requestDailyRewardState(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'c:daily_reward_get',
      payload: {},
    });
  }

  /**
   * Claim today's authoritative 7-day daily login reward. Server computes day & gold amount.
   */
  public claimDailyReward(txId?: string): string {
    const cleanTxId =
      typeof txId === 'string' && txId.trim().length > 0
        ? txId.trim()
        : `daily_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.send({
      type: 'c:daily_reward_claim',
      payload: { txId: cleanTxId },
    });
    return cleanTxId;
  }

  /**
   * Request latest server-authoritative daily tasks (3 per player per Myanmar day UTC+06:30).
   */
  public requestDailyTasksState(): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.send({
      type: 'c:daily_tasks_get',
      payload: {},
    });
  }

  /**
   * Claim a completed daily task reward (strictly server-verified: 200 Gold + scaled EXP).
   */
  public claimDailyTask(taskId: string, txId?: string): string {
    const cleanTxId =
      typeof txId === 'string' && txId.trim().length > 0
        ? txId.trim()
        : `dtask_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.send({
      type: 'c:daily_task_claim',
      payload: { taskId, txId: cleanTxId },
    });
    return cleanTxId;
  }

  /**
   * Broadcast equipped outfit changes only when the outfit signature actually changes.
   */
  public broadcastOutfit(equippedClothing: EquippedClothingState | undefined | null): boolean {
    const clean = ClothingSystem.normalizeEquippedClothing(
      equippedClothing,
      undefined,
      this.cachedAuthData?.profile?.gender
    );
    if (this.cachedAuthData?.profile) {
      this.cachedAuthData.profile.equippedClothing = clean;
    }

    const sig = ClothingSystem.getOutfitSignature(clean);
    if (sig === this.lastBroadcastOutfitSig) {
      return false;
    }
    this.lastBroadcastOutfitSig = sig;

    this.send({
      type: 'c:outfit_update',
      payload: { equippedClothing: clean },
    });
    return true;
  }

  /**
   * Request shared resource harvest
   */
  public broadcastHarvest(nodeId: string): void {
    this.send({
      type: 'c:gather_request',
      payload: { nodeId },
    });
  }

  /**
   * Register an authoritative fishing cast session with the multiplayer server.
   */
  public startFishingSession(nodeId: string, sessionId: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.send({
      type: 'c:fishing_start',
      payload: { nodeId, sessionId },
    });
    return true;
  }

  /**
   * Submit a catch attempt; server ignores client amounts and decides 3 fish (success) or 0 fish (miss).
   */
  public claimFishingCatch(nodeId: string, sessionId: string, inSuccessZone: boolean): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.send({
      type: 'c:fishing_catch',
      payload: { nodeId, sessionId, inSuccessZone: Boolean(inSuccessZone) },
    });
    return true;
  }

  /**
   * Broadcast newly placed building
   */
  public broadcastBuilding(building: PlacedBuilding, useRawFenceMaterials?: boolean): void {
    this.send({
      type: 'c:build_request',
      payload: useRawFenceMaterials ? { building, useRawFenceMaterials: true } : { building },
    });
  }

  /**
   * Request building dismantle
   */
  public broadcastDismantle(buildingId: string): void {
    this.send({
      type: 'c:dismantle_request',
      payload: { buildingId },
    });
  }

  /**
   * Purchase an unowned Farming Plot via authoritative server Gold check
   */
  public buyFarmPlot(plotId: string, txId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.txSeq += 1;
    const resolvedTxId = txId || `farm_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:buy_farm_plot',
      payload: { txId: resolvedTxId, plotId },
    });
    return true;
  }

  /**
   * Purchase an unowned Homestead Land Parcel via authoritative server Gold check
   */
  public buyLandParcel(parcelId: string, txId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.txSeq += 1;
    const resolvedTxId = txId || `land_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:buy_land_parcel',
      payload: { txId: resolvedTxId, parcelId },
    });
    return true;
  }

  /**
   * Step 86: Purchase an unowned Northern Ranch Zone plot via authoritative server Gold check
   */
  public buyRanchPlot(plotId: string, txId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.txSeq += 1;
    const resolvedTxId = txId || `ranch_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:buy_ranch_plot',
      payload: { txId: resolvedTxId, plotId },
    });
    return true;
  }

  /**
   * Step 87: Purchase a livestock animal via authoritative server Gold & Ranch Plot validation
   */
  public buyRanchAnimal(
    animalType: LivestockKind,
    ranchPlotId: string,
    gender?: LivestockGender,
    txId?: string
  ): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.txSeq += 1;
    const resolvedTxId = txId || `animal_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:buy_ranch_animal',
      payload: { txId: resolvedTxId, animalType, ranchPlotId, gender },
    });
    return true;
  }

  /** Step 88: Ranch Building placement, move, remove, and animal assignment senders */
  public placeRanchBuilding(
    type: RanchBuildingType,
    ranchPlotId: string,
    tileX: number,
    tileY: number,
    txId?: string
  ): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.txSeq += 1;
    this.send({
      type: 'c:place_ranch_building',
      payload: { txId: txId || `rb_place_${Date.now()}_${this.txSeq}`, type, ranchPlotId, tileX, tileY },
    });
    return true;
  }

  public moveRanchBuilding(buildingId: string, tileX: number, tileY: number, txId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.txSeq += 1;
    this.send({
      type: 'c:move_ranch_building',
      payload: { txId: txId || `rb_move_${Date.now()}_${this.txSeq}`, buildingId, tileX, tileY },
    });
    return true;
  }

  public removeRanchBuilding(buildingId: string, txId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.txSeq += 1;
    this.send({
      type: 'c:remove_ranch_building',
      payload: { txId: txId || `rb_rm_${Date.now()}_${this.txSeq}`, buildingId },
    });
    return true;
  }

  public assignRanchAnimal(animalId: string, buildingId: string | null, txId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.txSeq += 1;
    this.send({
      type: 'c:assign_ranch_animal',
      payload: { txId: txId || `ra_assign_${Date.now()}_${this.txSeq}`, animalId, buildingId },
    });
    return true;
  }

  /** Step 89: Feed shop, animal feeding & breeding senders */
  public buyRanchFeed(itemId: LivestockFeedItemId | string, quantity: number, txId?: string): string | null {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return null;
    this.txSeq += 1;
    const resolvedTxId = txId || `rfeed_buy_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:buy_ranch_feed',
      payload: { txId: resolvedTxId, itemId, quantity },
    });
    return resolvedTxId;
  }

  public feedRanchAnimals(params: {
    animalIds?: string[];
    ranchPlotId?: string;
    buildingId?: string;
    txId?: string;
  }): string | null {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return null;
    this.txSeq += 1;
    const resolvedTxId = params.txId || `rfeed_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:feed_ranch_animals',
      payload: {
        txId: resolvedTxId,
        animalIds: params.animalIds,
        ranchPlotId: params.ranchPlotId,
        buildingId: params.buildingId,
      },
    });
    return resolvedTxId;
  }

  public startRanchBreeding(
    maleAnimalId: string,
    femaleAnimalId: string,
    txId?: string
  ): string | null {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return null;
    this.txSeq += 1;
    const resolvedTxId = txId || `rbreed_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:start_ranch_breeding',
      payload: { txId: resolvedTxId, maleAnimalId, femaleAnimalId },
    });
    return resolvedTxId;
  }

  /** Step 90: Whole-building product collection, Egg/Milk selling & Live Adult Animal selling */
  public collectRanchProducts(buildingId: string, txId?: string): string | null {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return null;
    this.txSeq += 1;
    const resolvedTxId = txId || `rcol_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:collect_ranch_products',
      payload: { txId: resolvedTxId, buildingId },
    });
    return resolvedTxId;
  }

  public sellRanchProducts(params: {
    productId: RanchProductItemId | string;
    source?: 'inventory' | 'storage';
    buildingId?: string;
    quantity?: number;
    sellAll?: boolean;
    txId?: string;
  }): string | null {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return null;
    this.txSeq += 1;
    const resolvedTxId = params.txId || `rpsale_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:sell_ranch_products',
      payload: {
        txId: resolvedTxId,
        productId: params.productId,
        source: params.source,
        buildingId: params.buildingId,
        quantity: params.quantity,
        sellAll: params.sellAll,
      },
    });
    return resolvedTxId;
  }

  public sellLiveAnimal(animalId: string, txId?: string): string | null {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return null;
    this.txSeq += 1;
    const resolvedTxId = txId || `rasale_${Date.now()}_${this.txSeq}`;
    this.send({
      type: 'c:sell_live_animal',
      payload: { txId: resolvedTxId, animalId },
    });
    return resolvedTxId;
  }

  /**
   * Execute verified shop/clothing trade online and wait for server confirmation (no offline queueing).
   */
  public executeShopTrade(
    action: 'sell_item' | 'buy_item' | 'buy_clothing',
    itemId: string,
    quantity = 1,
    shopSource?: 'farmer_npc' | 'town_center'
  ): Promise<{
    ok: boolean;
    txId?: string;
    action?: 'sell_item' | 'buy_item' | 'buy_clothing';
    itemId?: string;
    quantity?: number;
    balance?: number;
    inventorySlots?: InventorySlot[];
    ownedClothing?: string[];
    reason?: string;
    code?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        action,
        itemId,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ဈေးဝယ်/ရောင်းချနိုင်ပါသည်',
      });
    }

    const cleanQty = Math.max(1, Math.min(99, Math.floor(Number.isFinite(quantity) ? quantity : 1)));
    this.txSeq += 1;
    const txId = `tx_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          action,
          itemId,
          quantity: cleanQty,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('shop_trade_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            action,
            itemId,
            quantity: cleanQty,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:shop_trade',
        payload: shopSource
          ? { txId, action, itemId, quantity: cleanQty, shopSource }
          : { txId, action, itemId, quantity: cleanQty },
      });
    });
  }

  /**
   * Request authoritative crafting via WebSocket server.
   */
  public requestCraft(recipeId: string): Promise<{
    ok: boolean;
    txId?: string;
    recipeId: string;
    resultItem?: ItemId;
    resultCount?: number;
    inventorySlots?: InventorySlot[];
    reason?: string;
    code?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        recipeId,
        code: 'OFFLINE',
        reason: 'Offline mode',
      });
    }

    this.txSeq += 1;
    const txId = `craft_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          recipeId,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည်',
        });
      }, 8000);

      unsubResult = this.on('craft_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            recipeId,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:craft_request',
        payload: { txId, recipeId },
      });
    });
  }

  /**
   * Request authoritative Storage Box deposit / withdraw via WebSocket server.
   */
  public requestStorageTransfer(
    buildingId: string,
    direction: 'deposit' | 'withdraw',
    itemId: ItemId,
    quantity = 1
  ): Promise<{
    ok: boolean;
    txId?: string;
    buildingId: string;
    direction: 'deposit' | 'withdraw';
    itemId: string;
    quantity: number;
    inventorySlots?: InventorySlot[];
    storage?: InventorySlot[];
    reason?: string;
    code?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        buildingId,
        direction,
        itemId,
        quantity,
        code: 'OFFLINE',
        reason: 'Offline mode',
      });
    }

    const cleanQty = Math.max(1, Math.min(99, Math.floor(Number.isFinite(quantity) ? quantity : 1)));
    this.txSeq += 1;
    const txId = `st_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          buildingId,
          direction,
          itemId,
          quantity: cleanQty,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည်',
        });
      }, 8000);

      unsubResult = this.on('storage_transfer_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            buildingId,
            direction,
            itemId,
            quantity: cleanQty,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:storage_transfer',
        payload: { txId, buildingId, direction, itemId, quantity: cleanQty },
      });
    });
  }

  /**
   * Request authoritative inventory item discard via WebSocket server.
   */
  public requestDiscardItem(
    itemId: ItemId,
    quantity = 1
  ): Promise<{
    ok: boolean;
    txId?: string;
    itemId: string;
    quantity: number;
    inventorySlots?: InventorySlot[];
    reason?: string;
    code?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        itemId,
        quantity,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ပစ္စည်းစွန့်ပစ်နိုင်ပါသည်',
      });
    }

    const cleanQty = Math.max(1, Math.min(99, Math.floor(Number.isFinite(quantity) ? quantity : 1)));
    this.txSeq += 1;
    const txId = `disc_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          itemId,
          quantity: cleanQty,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('discard_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            itemId,
            quantity: cleanQty,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:discard_item',
        payload: { txId, itemId, quantity: cleanQty },
      });
    });
  }

  /**
   * Request sitting on a lakeside 2-seater bench
   */
  public sitOnBench(benchId: string, seatIndex?: number): void {
    this.send({
      type: 'c:bench_sit',
      payload: { benchId, seatIndex },
    });
  }

  /**
   * Notify server when standing up from a bench
   */
  public standFromBench(): void {
    this.send({
      type: 'c:bench_stand',
      payload: {},
    });
  }

  /**
   * Toggle open/closed state of a placed fence gate
   */
  public toggleGate(buildingId: string): void {
    this.send({
      type: 'c:toggle_gate',
      payload: { buildingId },
    });
  }

  public attackWildlife(wildlifeId: string, toolUsed?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:wildlife_attack',
      payload: { wildlifeId, ...(toolUsed ? { toolUsed } : {}) },
    });
    return true;
  }

  public gatherMushroom(nodeId: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:mushroom_gather',
      payload: { nodeId },
    });
    return true;
  }

  public waterFarmPlot(plotId: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:water_farm_plot',
      payload: { plotId },
    });
    return true;
  }

  private sendCropAction(
    type: 'c:plant_crop' | 'c:water_crop' | 'c:harvest_crop',
    payload: { tx: number; ty: number; seedItemId?: string }
  ): Promise<{
    ok: boolean;
    txId?: string;
    action: 'plant' | 'water' | 'harvest';
    tx: number;
    ty: number;
    cropId?: string;
    itemId?: ItemId;
    quantity?: number;
    code?: string;
    reason?: string;
    crop?: PlantedCropTileState | null;
    inventorySlots?: InventorySlot[];
    farmCropTiles?: FarmCropTilesMap;
  }> {
    const action: 'plant' | 'water' | 'harvest' =
      type === 'c:plant_crop' ? 'plant' : type === 'c:water_crop' ? 'water' : 'harvest';

    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        action,
        tx: payload.tx,
        ty: payload.ty,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ စိုက်ပျိုး/ရေလောင်း/ရိတ်သိမ်းနိုင်ပါသည်',
      });
    }

    this.txSeq += 1;
    const txId = `crop_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          action,
          tx: payload.tx,
          ty: payload.ty,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('crop_action_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            action,
            tx: payload.tx,
            ty: payload.ty,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      if (type === 'c:plant_crop') {
        this.send({
          type,
          payload: {
            txId,
            tx: payload.tx,
            ty: payload.ty,
            seedItemId: payload.seedItemId || '',
          },
        });
      } else {
        this.send({
          type,
          payload: {
            txId,
            tx: payload.tx,
            ty: payload.ty,
          },
        });
      }
    });
  }

  public plantCrop(tx: number, ty: number, seedItemId: string) {
    return this.sendCropAction('c:plant_crop', { tx, ty, seedItemId });
  }

  public waterCrop(tx: number, ty: number) {
    return this.sendCropAction('c:water_crop', { tx, ty });
  }

  public harvestCrop(tx: number, ty: number) {
    return this.sendCropAction('c:harvest_crop', { tx, ty });
  }

  public fetchWaterFromWell(): Promise<{
    ok: boolean;
    txId?: string;
    waterUnits: number;
    maxWaterUnits: number;
    addedUnits?: number;
    code?: string;
    reason?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        waterUnits: this.playerWaterUnits,
        maxWaterUnits: this.playerMaxWaterUnits,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ရေခပ်နိုင်ပါသည်',
      });
    }

    this.txSeq += 1;
    const txId = `well_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          waterUnits: this.playerWaterUnits,
          maxWaterUnits: this.playerMaxWaterUnits,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('well_fetch_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            waterUnits: this.playerWaterUnits,
            maxWaterUnits: this.playerMaxWaterUnits,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:well_fetch_water',
        payload: { txId },
      });
    });
  }

  public waterCropsBatch(tiles: Array<{ tx: number; ty: number }>): Promise<{
    ok: boolean;
    txId?: string;
    wateredTiles: Array<{ tx: number; ty: number }>;
    skippedTiles?: Array<{ tx: number; ty: number; reason: string }>;
    waterUnits: number;
    maxWaterUnits: number;
    code?: string;
    reason?: string;
    farmCropTiles?: FarmCropTilesMap;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        wateredTiles: [],
        waterUnits: this.playerWaterUnits,
        maxWaterUnits: this.playerMaxWaterUnits,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ရေလောင်းနိုင်ပါသည်',
      });
    }

    this.txSeq += 1;
    const txId = `wbatch_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          wateredTiles: [],
          waterUnits: this.playerWaterUnits,
          maxWaterUnits: this.playerMaxWaterUnits,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('water_batch_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            wateredTiles: [],
            waterUnits: this.playerWaterUnits,
            maxWaterUnits: this.playerMaxWaterUnits,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:water_crops_batch',
        payload: {
          txId,
          tiles: tiles.map((t) => ({ tx: Math.round(t.tx), ty: Math.round(t.ty) })),
        },
      });
    });
  }

  /**
   * Request a strictly public, server-verified profile for a target player via WebSocket
   */
  public requestPublicProfile(
    targetPlayerId: string,
    timeoutMs = 5000
  ): Promise<{ ok: boolean; profile?: PublicPlayerProfile; code?: string; reason?: string }> {
    const cleanId = targetPlayerId.trim();
    if (!cleanId || !this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return Promise.resolve({
        ok: false,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်မှု မရှိသေးပါ။',
      });
    }

    return new Promise((resolve) => {
      let done = false;
      let timer: any = null;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: {
        ok: boolean;
        profile?: PublicPlayerProfile;
        code?: string;
        reason?: string;
      }) => {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        if (unsubResult) unsubResult();
        if (unsubStatus) unsubStatus();
        resolve(res);
      };

      timer = setTimeout(() => {
        finish({
          ok: false,
          code: 'TIMEOUT',
          reason: 'ပရိုဖိုင် ဖတ်ယူချိန် ကျော်လွန်သွားပါသည်။',
        });
      }, timeoutMs);

      unsubResult = this.on('public_profile', (evt) => {
        const p = evt.payload;
        if (!p || p.targetPlayerId !== cleanId) return;
        finish({
          ok: Boolean(p.ok),
          profile: p.profile,
          code: p.code,
          reason: p.reason,
        });
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:get_public_profile',
        payload: { targetPlayerId: cleanId },
      });
    });
  }

  /**
   * Send room chat message
   */
  public sendChatMessage(text: string): void {
    const clean = text.trim().slice(0, 120);
    if (!clean) return;

    this.send({
      type: 'c:chat',
      payload: { text: clean },
    });
  }

  public sendVoiceInvite(targetPlayerId: string): boolean {
    const cleanId = targetPlayerId.trim();
    if (!cleanId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:voice_invite',
      payload: {
        targetPlayerId: cleanId,
        ...(this.localPlayerId ? { senderUid: this.localPlayerId } : {}),
      },
    });
    return true;
  }

  public acceptVoiceCall(callId: string): boolean {
    if (!callId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:voice_accept',
      payload: {
        callId,
        ...(this.localPlayerId ? { senderUid: this.localPlayerId } : {}),
      },
    });
    return true;
  }

  public rejectVoiceCall(callId: string, reason?: string): boolean {
    if (!callId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:voice_reject',
      payload: {
        callId,
        ...(this.localPlayerId ? { senderUid: this.localPlayerId } : {}),
        ...(reason ? { reason } : {}),
      },
    });
    return true;
  }

  public sendVoiceSignal(payload: {
    callId: string;
    targetUid: string;
    signalType: 'offer' | 'answer' | 'ice';
    sdp?: { type: 'offer' | 'answer'; sdp: string };
    candidate?: {
      candidate: string;
      sdpMid?: string | null;
      sdpMLineIndex?: number | null;
      usernameFragment?: string | null;
    };
  }): boolean {
    if (!payload.callId || !payload.targetUid || !this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.send({
      type: 'c:voice_signal',
      payload: {
        ...payload,
        ...(this.localPlayerId ? { senderUid: this.localPlayerId } : {}),
      },
    });
    return true;
  }

  public sendVoiceConnectionState(
    callId: string,
    state: 'connecting' | 'connected' | 'failed',
    reason?: string
  ): boolean {
    if (!callId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:voice_conn_state',
      payload: {
        callId,
        state,
        ...(this.localPlayerId ? { senderUid: this.localPlayerId } : {}),
        ...(reason ? { reason } : {}),
      },
    });
    return true;
  }

  public updateVoicePrivacy(voicePrivacy: VoicePrivacySettings): boolean {
    const clean = normalizeVoicePrivacySettings(voicePrivacy);
    this.voicePrivacy = clean;
    if (this.cachedAuthData?.profile) {
      this.cachedAuthData.profile.voicePrivacy = clean;
    }
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.send({
      type: 'c:update_voice_privacy',
      payload: { voicePrivacy: clean },
    });
    return true;
  }

  public requestMailboxInbox(timeoutMs = 6000): Promise<{
    ok: boolean;
    unclaimedCount: number;
    maxCapacity: number;
    parcels: MailboxParcel[];
    reason?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        unclaimedCount: this.unclaimedMailboxCount,
        maxCapacity: 20,
        parcels: [],
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ စာတိုက်ပုံးဖွင့်ကြည့်နိုင်ပါသည်',
      });
    }

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          unclaimedCount: this.unclaimedMailboxCount,
          maxCapacity: 20,
          parcels: [],
          reason: 'စာတိုက်ပုံးအချက်အလက် ဖတ်ယူချိန် ကြာမြင့်နေပါသည်',
        });
      }, timeoutMs);

      unsubResult = this.on('mailbox_inbox', (evt) => {
        finish(evt.payload);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            unclaimedCount: this.unclaimedMailboxCount,
            maxCapacity: 20,
            parcels: [],
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({ type: 'c:mailbox_get_inbox', payload: {} });
    });
  }

  public sendMailboxGift(params: {
    recipientUid: string;
    recipientName?: string;
    items: Array<{ itemId: ItemId | string; quantity: number }>;
    note?: string;
  }): Promise<{
    ok: boolean;
    txId?: string;
    recipientUid: string;
    recipientUnclaimedCount?: number;
    parcel?: MailboxParcel;
    inventorySlots?: InventorySlot[];
    code?: string;
    reason?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        recipientUid: params.recipientUid,
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ လက်ဆောင်ပေးပို့နိုင်ပါသည်',
      });
    }

    this.txSeq += 1;
    const txId = `gift_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          recipientUid: params.recipientUid,
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('mailbox_send_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            recipientUid: params.recipientUid,
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:mailbox_send_gift',
        payload: {
          txId,
          recipientUid: params.recipientUid,
          recipientName: params.recipientName,
          items: params.items,
          note: params.note,
        },
      });
    });
  }

  public claimMailboxParcel(parcelId: string): Promise<{
    ok: boolean;
    txId?: string;
    parcelId: string;
    parcel?: MailboxParcel;
    unclaimedCount: number;
    parcels: MailboxParcel[];
    slotsNeeded?: number;
    inventorySlots?: InventorySlot[];
    code?: string;
    reason?: string;
  }> {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return Promise.resolve({
        ok: false,
        parcelId,
        unclaimedCount: this.unclaimedMailboxCount,
        parcels: [],
        code: 'OFFLINE',
        reason: 'အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ ပါဆယ်ထုတ်ယူနိုင်ပါသည်',
      });
    }

    this.txSeq += 1;
    const txId = `claim_${Date.now()}_${this.txSeq}`;

    return new Promise((resolve) => {
      let settled = false;
      let unsubResult: (() => void) | null = null;
      let unsubStatus: (() => void) | null = null;

      const finish = (res: any) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubResult?.();
        unsubStatus?.();
        resolve(res);
      };

      const timer = setTimeout(() => {
        finish({
          ok: false,
          txId,
          parcelId,
          unclaimedCount: this.unclaimedMailboxCount,
          parcels: [],
          code: 'TIMEOUT',
          reason: 'ဆာဗာမှ တုံ့ပြန်မှု ကြာမြင့်နေပါသည် — ထပ်မံကြိုးစားပါ',
        });
      }, 8000);

      unsubResult = this.on('mailbox_claim_result', (evt) => {
        const p = evt.payload;
        if (!p) return;
        if (p.txId && p.txId !== txId) return;
        finish(p);
      });

      unsubStatus = this.on('status_changed', (evt) => {
        const st = evt.payload?.status || evt.payload;
        if (st !== 'connected') {
          finish({
            ok: false,
            txId,
            parcelId,
            unclaimedCount: this.unclaimedMailboxCount,
            parcels: [],
            code: 'OFFLINE',
            reason: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်',
          });
        }
      });

      this.send({
        type: 'c:mailbox_claim_parcel',
        payload: { txId, parcelId },
      });
    });
  }

  public enterHouse(buildingId: string): boolean {
    const cleanId = buildingId.trim();
    if (!cleanId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:enter_house',
      payload: { buildingId: cleanId },
    });
    return true;
  }

  public exitHouse(buildingId?: string): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:exit_house',
      payload: buildingId ? { buildingId } : {},
    });
    return true;
  }

  public setHousePrivacy(houseId: string, visitorPrivacy: HouseInteriorPrivacy): boolean {
    const cleanId = houseId.trim();
    if (!cleanId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:set_house_privacy',
      payload: { houseId: cleanId, visitorPrivacy },
    });
    return true;
  }

  public placeOrMoveInteriorFurniture(params: {
    houseId: string;
    furnitureId?: string;
    type: InteriorFurnitureType;
    tileX: number;
    tileY: number;
    rotation?: FenceRotation | number;
  }): boolean {
    if (!params.houseId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.txSeq += 1;
    this.send({
      type: 'c:interior_place_furniture',
      payload: {
        houseId: params.houseId,
        txId: `furn_${Date.now()}_${this.txSeq}`,
        ...(params.furnitureId ? { furnitureId: params.furnitureId } : {}),
        type: params.type,
        tileX: Math.round(params.tileX),
        tileY: Math.round(params.tileY),
        rotation: params.rotation ?? 0,
      },
    });
    return true;
  }

  public removeInteriorFurniture(houseId: string, furnitureId: string): boolean {
    if (!houseId || !furnitureId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.txSeq += 1;
    this.send({
      type: 'c:interior_remove_furniture',
      payload: {
        houseId,
        txId: `furn_rm_${Date.now()}_${this.txSeq}`,
        furnitureId,
      },
    });
    return true;
  }

  public endVoiceCall(callId: string, reason?: string): boolean {
    if (!callId || !this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.send({
      type: 'c:voice_end',
      payload: {
        callId,
        ...(this.localPlayerId ? { senderUid: this.localPlayerId } : {}),
        ...(reason ? { reason } : {}),
      },
    });
    return true;
  }

  public getOnlinePlayers(): RemotePlayer[] {
    return Array.from(this.remotePlayers.values());
  }

  public on(eventType: NetworkEventType, callback: (event: NetworkEvent) => void): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType)!.push(callback);
    return () => this.off(eventType, callback);
  }

  public off(eventType: NetworkEventType, callback: (event: NetworkEvent) => void): void {
    const handlers = this.listeners.get(eventType);
    if (handlers) {
      this.listeners.set(eventType, handlers.filter((h) => h !== callback));
    }
  }

  public emit(eventType: NetworkEventType, payload: any): void {
    const event: NetworkEvent = {
      type: eventType,
      payload,
      timestamp: Date.now(),
    };
    const handlers = this.listeners.get(eventType);
    if (handlers) {
      for (const h of handlers) {
        h(event);
      }
    }
  }

  public disconnect(): void {
    this.preventReconnect = true;
    this.cachedAuthData = null;
    this.tokenRefresher = undefined;
    this.lastBroadcastOutfitSig = null;
    this.activeAnnouncement = null;
    this.unclaimedMailboxCount = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.onopen = null;
      this.socket.onmessage = null;
      this.socket.onclose = null;
      this.socket.onerror = null;
      this.socket.close();
      this.socket = null;
    }
    this.setStatus('disconnected');
    this.remotePlayers.clear();
    this.benchSeats.clear();
    this.farmPlotOwners = {};
    this.landParcels = {};
    this.ranchPlots = {};
    this.ranchAnimals = {};
    this.ranchBuildings = {};
    this.ranchAnimalStates = {};
    this.ranchBreedingJobs = {};
    this.ranchCareState = null;
    this.ranchProductStorage = {};
    this.ranchEconomyLedger = null;
    this.playerPets = {};
    this.petStates = {};
    this.petCareState = {};
    this.petFurnitureAssignments = {};
    this.farmPlotWaterState = {};
    this.farmCropTiles = {};
    this.playerWaterUnits = 0;
    this.playerMaxWaterUnits = 0;
    this.worldClock = null;
    this.wildlifeStates = [];
    this.nightMushrooms = [];
    this.hasSyncedRoomOnce = false;
    this.lastRoomState = null;
    this.ownerPlayerActivity = [];
  }

  private lastPetPosSyncAt = new Map<string, number>();

  public sendBuyPet(breedId: string, name?: string, txId?: string): void {
    this.send({
      type: 'c:buy_pet',
      payload: {
        breedId,
        name,
        txId: txId || `pet_buy_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      },
    });
  }

  public sendBuyPetFood(itemId: string, quantity: 1 | 5 | 10, txId?: string): void {
    this.send({
      type: 'c:buy_pet_food',
      payload: {
        itemId: itemId as any,
        quantity,
        txId: txId || `pet_food_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      },
    });
  }

  public sendFeedPet(petId: string, foodItemId: string, txId?: string): void {
    this.send({
      type: 'c:feed_pet',
      payload: {
        petId,
        foodItemId: foodItemId as any,
        txId: txId || `pet_feed_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      },
    });
  }

  public sendRenamePet(petId: string, name: string): void {
    this.send({
      type: 'c:rename_pet',
      payload: { petId, name },
    });
  }

  public sendSetPetMode(
    petId: string,
    mode: 'home' | 'follow' | 'roam_indoor' | 'roam_outdoor' | 'carried',
    opts?: { locationScope?: 'world' | 'interior'; tileX?: number; tileY?: number }
  ): void {
    this.send({
      type: 'c:set_pet_mode',
      payload: {
        petId,
        mode,
        ...opts,
      },
    });
  }

  public sendSetPetCarry(
    petId: string,
    carry: boolean,
    opts?: { dropTileX?: number; dropTileY?: number; locationScope?: 'world' | 'interior' }
  ): void {
    this.send({
      type: 'c:set_pet_carry',
      payload: {
        petId,
        carry,
        ...opts,
      },
    });
  }

  public sendPlayPet(petId: string): void {
    this.send({
      type: 'c:play_pet',
      payload: { petId },
    });
  }

  /**
   * Low-frequency throttled pet position sync (free-plan friendly: max ~2.5Hz per pet).
   */
  public sendSyncPetPos(
    petId: string,
    tileX: number,
    tileY: number,
    facing: 'down' | 'left' | 'right' | 'up',
    animation: 'idle' | 'walk' | 'run' | 'sit' | 'sleep' | 'eat' | 'happy' | 'groom' | 'meow',
    locationScope: 'world' | 'interior' = 'world'
  ): void {
    const now = Date.now();
    const last = this.lastPetPosSyncAt.get(petId) || 0;
    if (now - last < 420) return;
    this.lastPetPosSyncAt.set(petId, now);
    this.send({
      type: 'c:sync_pet_pos',
      payload: { petId, tileX, tileY, facing, animation, locationScope },
    });
  }
}
