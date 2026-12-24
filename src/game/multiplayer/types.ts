/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ActionToolKind,
  EquippedClothingState,
  FarmCropTilesMap,
  FarmPlotOwnerRecord,
  FarmPlotOwnersMap,
  FarmPlotWaterStateMap,
  FarmPlotWaterStateRecord,
  FenceRotation,
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  InteriorFurnitureType,
  InventorySlot,
  ItemId,
  LandParcelOwnerRecord,
  LandParcelsMap,
  RanchPlotOwnerRecord,
  RanchPlotsMap,
  LivestockGender,
  LivestockKind,
  LivestockFeedItemId,
  RanchAnimalRecord,
  RanchAnimalsMap,
  RanchBreedingJobRecord,
  RanchBreedingJobsMap,
  RanchCareStateRecord,
  RanchEconomyPlayerLedger,
  RanchProductItemId,
  RanchProductStorageMap,
  RanchBuildingRecord,
  RanchBuildingsMap,
  RanchBuildingType,
  RanchAnimalMotionMap,
  PetBehaviorMode,
  PetCareState,
  PetCareStateMap,
  PetFoodItemId,
  PetFurnitureAssignment,
  PetFurnitureAssignmentsMap,
  PetLocationScope,
  PetMotionState,
  PetStatesMap,
  PlayerPetRecord,
  PlayerPetsMap,
  MailboxParcel,
  NightMushroomNodeSnapshot,
  PlacedBuilding,
  PlacedInteriorFurniture,
  PlantedCropTileState,
  PublicPlayerProfile,
  TitleDefinition,
  VoicePrivacySettings,
  WildlifeKind,
  WildlifeStateSnapshot,
  WorldClockSnapshot,
} from '../types';
import { DailyRewardClaimResult, DailyRewardClientState } from '../rewards/dailyLoginReward';
import { DailyTaskClaimResult, DailyTasksClientState } from '../progression/dailyTasks';
import { PlayerProgressionSnapshot } from '../progression/levelProgression';

export interface PlayerPresenceState {
  playerId: string; // Firebase UID
  playerName: string;
  gender: 'male' | 'female';
  positionX: number; // tileX
  positionY: number; // tileY
  facingDirection: 'down' | 'left' | 'right' | 'up';
  movementState: 'idle' | 'walking' | 'fishing';
  animationState?: 'none' | 'gathering' | 'building' | 'fishing';
  actionTool?: ActionToolKind;
  equippedClothing?: EquippedClothingState;
  equippedTitle?: TitleDefinition | null;
  faceShape?: string;
  hairStyle?: string;
  hairColor?: string;
  skinTone?: string;
  seatedBenchId?: string;
  seatedSeatIndex?: number;
  acceptsVoiceCalls?: boolean;
  isInVoiceCall?: boolean;
  interiorHouseId?: string | null;
  level?: number;
  color: string;
  lastUpdate: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface ActiveAnnouncement {
  id: string;
  message: string;
  createdAt: number;
  updatedAt: number;
}

export interface OwnerPlayerActivityRecord {
  uid: string;
  playerName: string;
  gender: 'male' | 'female';
  isOnline: boolean;
  lastSeenAt: number;
  isOwner?: boolean;
}

export interface WorldSyncState {
  roomName: string;
  maxPlayers: number;
  playerCount: number;
  players: Record<string, PlayerPresenceState>;
  depletedResources: Record<string, number>; // nodeId -> respawnTimestamp
  placedBuildings: PlacedBuilding[];
  farmPlotOwners?: FarmPlotOwnersMap;
  landParcels?: LandParcelsMap;
  ranchPlots?: RanchPlotsMap;
  ranchAnimals?: RanchAnimalsMap;
  ranchBuildings?: RanchBuildingsMap;
  ranchAnimalStates?: RanchAnimalMotionMap;
  ranchBreedingJobs?: RanchBreedingJobsMap;
  ranchCareState?: RanchCareStateRecord;
  ranchProductStorage?: RanchProductStorageMap;
  ranchEconomyLedger?: RanchEconomyPlayerLedger;
  playerPets?: PlayerPetsMap;
  petStates?: PetStatesMap;
  petCareState?: PetCareStateMap;
  petFurnitureAssignments?: PetFurnitureAssignmentsMap;
  farmPlotWaterState?: FarmPlotWaterStateMap;
  farmCropTiles?: FarmCropTilesMap;
  playerWater?: { units: number; maxUnits: number };
  worldClock?: WorldClockSnapshot;
  wildlife?: WildlifeStateSnapshot[];
  nightMushrooms?: NightMushroomNodeSnapshot[];
  goldBalance?: number;
  goldLedgerVerified?: boolean;
  inventorySlots?: InventorySlot[];
  inventoryVerified?: boolean;
  ownedClothing?: string[];
  localEquippedClothing?: EquippedClothingState;
  step84TransitionUnequipped?: boolean;
  benchSeats?: Record<string, (string | null)[]>;
  recentChat: ChatMessage[];
  officialResetEpoch?: string | null;
  activeAnnouncement?: ActiveAnnouncement | null;
  voicePrivacy?: VoicePrivacySettings;
  unclaimedMailboxCount?: number;
  ownerPlayerActivity?: OwnerPlayerActivityRecord[];
  dailyReward?: DailyRewardClientState;
  progression?: PlayerProgressionSnapshot;
  dailyTasks?: DailyTasksClientState;
}

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'room_full'
  | 'auth_error';

export type ClientMessage =
  | {
      type: 'c:auth_join';
      payload: {
        idToken: string;
        profile: {
          name: string;
          gender: 'male' | 'female';
          positionX: number;
          positionY: number;
          facingDirection?: 'down' | 'left' | 'right' | 'up';
          equippedClothing?: EquippedClothingState;
          faceShape?: string;
          hairStyle?: string;
          hairColor?: string;
          skinTone?: string;
          coins?: number;
          voicePrivacy?: VoicePrivacySettings;
        };
      };
    }
  | {
      type: 'c:player_move';
      payload: {
        x: number;
        y: number;
        direction: 'down' | 'left' | 'right' | 'up';
        isMoving: boolean;
        action?: 'idle' | 'gathering' | 'building' | 'fishing';
        actionTool?: ActionToolKind;
        interiorHouseId?: string | null;
      };
    }
  | {
      type: 'c:gather_request';
      payload: {
        nodeId: string;
        toolUsed?: string;
      };
    }
  | {
      type: 'c:build_request';
      payload: {
        building: PlacedBuilding;
        useRawFenceMaterials?: boolean;
      };
    }
  | {
      type: 'c:dismantle_request';
      payload: {
        buildingId: string;
      };
    }
  | {
      type: 'c:craft_request';
      payload: {
        txId?: string;
        recipeId: string;
      };
    }
  | {
      type: 'c:storage_transfer';
      payload: {
        txId?: string;
        buildingId: string;
        direction: 'deposit' | 'withdraw';
        itemId: ItemId | string;
        quantity?: number;
      };
    }
  | {
      type: 'c:chat';
      payload: {
        text: string;
      };
    }
  | {
      type: 'c:outfit_update';
      payload: {
        equippedClothing: EquippedClothingState;
      };
    }
  | {
      type: 'c:bench_sit';
      payload: {
        benchId: string;
        seatIndex?: number;
      };
    }
  | {
      type: 'c:bench_stand';
      payload: Record<string, never>;
    }
  | {
      type: 'c:toggle_gate';
      payload: {
        buildingId: string;
      };
    }
  | {
      type: 'c:discard_item';
      payload: {
        txId?: string;
        itemId: ItemId | string;
        quantity?: number;
      };
    }
  | {
      type: 'c:buy_farm_plot';
      payload: {
        txId?: string;
        plotId: string;
      };
    }
  | {
      type: 'c:buy_land_parcel';
      payload: {
        txId?: string;
        parcelId: string;
      };
    }
  | {
      type: 'c:buy_ranch_plot';
      payload: {
        txId?: string;
        plotId: string;
      };
    }
  | {
      type: 'c:buy_ranch_animal';
      payload: {
        txId?: string;
        animalType: LivestockKind;
        ranchPlotId: string;
        gender?: LivestockGender;
      };
    }
  | {
      type: 'c:buy_pet';
      payload: {
        txId?: string;
        breedId: string;
        name?: string;
      };
    }
  | {
      type: 'c:buy_pet_food';
      payload: {
        txId?: string;
        itemId: PetFoodItemId;
        quantity: number;
      };
    }
  | {
      type: 'c:feed_pet';
      payload: {
        txId?: string;
        petId: string;
        foodItemId: PetFoodItemId;
      };
    }
  | {
      type: 'c:rename_pet';
      payload: {
        petId: string;
        name: string;
      };
    }
  | {
      type: 'c:set_pet_mode';
      payload: {
        petId: string;
        mode: PetBehaviorMode;
        locationScope?: PetLocationScope;
        tileX?: number;
        tileY?: number;
      };
    }
  | {
      type: 'c:set_pet_carry';
      payload: {
        petId: string;
        carry: boolean;
        dropTileX?: number;
        dropTileY?: number;
        locationScope?: PetLocationScope;
      };
    }
  | {
      type: 'c:play_pet';
      payload: {
        petId: string;
      };
    }
  | {
      type: 'c:sync_pet_pos';
      payload: {
        petId: string;
        tileX: number;
        tileY: number;
        facing?: 'down' | 'left' | 'right' | 'up';
        animation?: PetMotionState['animation'];
        locationScope?: PetLocationScope;
      };
    }
  | {
      type: 'c:place_ranch_building';
      payload: {
        txId?: string;
        type: RanchBuildingType;
        ranchPlotId: string;
        tileX: number;
        tileY: number;
      };
    }
  | {
      type: 'c:move_ranch_building';
      payload: {
        txId?: string;
        buildingId: string;
        tileX: number;
        tileY: number;
      };
    }
  | {
      type: 'c:remove_ranch_building';
      payload: {
        txId?: string;
        buildingId: string;
      };
    }
  | {
      type: 'c:assign_ranch_animal';
      payload: {
        txId?: string;
        animalId: string;
        buildingId: string | null;
      };
    }
  | {
      type: 'c:buy_ranch_feed';
      payload: {
        txId?: string;
        itemId: LivestockFeedItemId | string;
        quantity: number;
      };
    }
  | {
      type: 'c:feed_ranch_animals';
      payload: {
        txId?: string;
        animalIds?: string[];
        ranchPlotId?: string;
        buildingId?: string;
      };
    }
  | {
      type: 'c:start_ranch_breeding';
      payload: {
        txId?: string;
        maleAnimalId: string;
        femaleAnimalId: string;
      };
    }
  | {
      type: 'c:collect_ranch_products';
      payload: {
        txId?: string;
        buildingId: string;
      };
    }
  | {
      type: 'c:sell_ranch_products';
      payload: {
        txId?: string;
        productId: RanchProductItemId | string;
        source?: 'inventory' | 'storage';
        buildingId?: string;
        quantity?: number;
        sellAll?: boolean;
      };
    }
  | {
      type: 'c:sell_live_animal';
      payload: {
        txId?: string;
        animalId: string;
      };
    }
  | {
      type: 'c:shop_trade';
      payload: {
        txId?: string;
        action: 'sell_item' | 'buy_item' | 'buy_clothing';
        itemId: string;
        quantity?: number;
        shopSource?: 'farmer_npc' | 'town_center';
      };
    }
  | {
      type: 'c:fishing_start';
      payload: {
        nodeId: string;
        sessionId: string;
      };
    }
  | {
      type: 'c:fishing_catch';
      payload: {
        nodeId: string;
        sessionId: string;
        inSuccessZone: boolean;
      };
    }
  | {
      type: 'c:wildlife_attack';
      payload: {
        wildlifeId: string;
        toolUsed?: string;
      };
    }
  | {
      type: 'c:mushroom_gather';
      payload: {
        nodeId: string;
      };
    }
  | {
      type: 'c:water_farm_plot';
      payload: {
        plotId: string;
      };
    }
  | {
      type: 'c:plant_crop';
      payload: {
        txId?: string;
        tx: number;
        ty: number;
        seedItemId: string;
      };
    }
  | {
      type: 'c:water_crop';
      payload: {
        txId?: string;
        tx: number;
        ty: number;
      };
    }
  | {
      type: 'c:well_fetch_water';
      payload: {
        txId?: string;
      };
    }
  | {
      type: 'c:water_crops_batch';
      payload: {
        txId?: string;
        tiles: Array<{ tx: number; ty: number }>;
      };
    }
  | {
      type: 'c:harvest_crop';
      payload: {
        txId?: string;
        tx: number;
        ty: number;
      };
    }
  | {
      type: 'c:rename_player';
      payload: {
        newName: string;
      };
    }
  | {
      type: 'c:get_public_profile';
      payload: {
        targetPlayerId: string;
      };
    }
  | {
      type: 'c:voice_invite';
      payload: {
        targetPlayerId: string;
        senderUid?: string;
      };
    }
  | {
      type: 'c:voice_accept';
      payload: {
        callId: string;
        senderUid?: string;
      };
    }
  | {
      type: 'c:voice_reject';
      payload: {
        callId: string;
        senderUid?: string;
        reason?: string;
      };
    }
  | {
      type: 'c:voice_signal';
      payload: {
        callId: string;
        targetUid: string;
        senderUid?: string;
        signalType: 'offer' | 'answer' | 'ice';
        sdp?: {
          type: 'offer' | 'answer';
          sdp: string;
        };
        candidate?: {
          candidate: string;
          sdpMid?: string | null;
          sdpMLineIndex?: number | null;
          usernameFragment?: string | null;
        };
      };
    }
  | {
      type: 'c:voice_conn_state';
      payload: {
        callId: string;
        senderUid?: string;
        state: 'connecting' | 'connected' | 'failed';
        reason?: string;
      };
    }
  | {
      type: 'c:voice_end';
      payload: {
        callId: string;
        senderUid?: string;
        reason?: string;
      };
    }
  | {
      type: 'c:update_voice_privacy';
      payload: {
        voicePrivacy: VoicePrivacySettings;
      };
    }
  | {
      type: 'c:mailbox_get_inbox';
      payload?: Record<string, never>;
    }
  | {
      type: 'c:mailbox_send_gift';
      payload: {
        txId?: string;
        recipientUid: string;
        recipientName?: string;
        items: Array<{ itemId: ItemId | string; quantity: number }>;
        note?: string;
      };
    }
  | {
      type: 'c:mailbox_claim_parcel';
      payload: {
        txId?: string;
        parcelId: string;
      };
    }
  | {
      type: 'c:player_jump';
      payload?: {
        startedAt?: number;
      };
    }
  | {
      type: 'c:get_owner_player_activity';
      payload?: Record<string, never>;
    }
  | {
      type: 'c:daily_reward_get';
      payload?: Record<string, never>;
    }
  | {
      type: 'c:daily_reward_claim';
      payload?: {
        txId?: string;
      };
    }
  | {
      type: 'c:enter_house';
      payload: {
        buildingId: string;
      };
    }
  | {
      type: 'c:exit_house';
      payload?: {
        buildingId?: string;
      };
    }
  | {
      type: 'c:set_house_privacy';
      payload: {
        houseId: string;
        visitorPrivacy: HouseInteriorPrivacy;
      };
    }
  | {
      type: 'c:interior_place_furniture';
      payload: {
        houseId: string;
        txId?: string;
        furnitureId?: string;
        type: InteriorFurnitureType;
        tileX: number;
        tileY: number;
        rotation?: FenceRotation | number;
      };
    }
  | {
      type: 'c:interior_remove_furniture';
      payload: {
        houseId: string;
        txId?: string;
        furnitureId: string;
      };
    }
  | {
      type: 'c:daily_tasks_get';
      payload?: Record<string, never>;
    }
  | {
      type: 'c:daily_task_claim';
      payload: {
        taskId: string;
        txId?: string;
      };
    };

export type ServerMessage =
  | {
      type: 's:room_state';
      payload: WorldSyncState;
    }
  | {
      type: 's:room_full';
      payload: {
        message: string;
        maxPlayers: number;
      };
    }
  | {
      type: 's:auth_error';
      payload: {
        message: string;
      };
    }
  | {
      type: 's:player_joined';
      payload: {
        player: PlayerPresenceState;
        playerCount: number;
      };
    }
  | {
      type: 's:player_left';
      payload: {
        playerId: string;
        playerCount: number;
      };
    }
  | {
      type: 's:player_moved';
      payload: {
        playerId: string;
        x: number;
        y: number;
        direction: 'down' | 'left' | 'right' | 'up';
        isMoving: boolean;
        action?: 'idle' | 'gathering' | 'building' | 'fishing';
        actionTool?: ActionToolKind;
        interiorHouseId?: string | null;
      };
    }
  | {
      type: 's:resource_harvested';
      payload: {
        nodeId: string;
        respawnAt: number;
        harvestedBy: string;
      };
    }
  | {
      type: 's:resource_respawned';
      payload: {
        nodeId: string;
      };
    }
  | {
      type: 's:building_placed';
      payload: {
        building: PlacedBuilding;
      };
    }
  | {
      type: 's:building_dismantled';
      payload: {
        buildingId: string;
      };
    }
  | {
      type: 's:chat';
      payload: ChatMessage;
    }
  | {
      type: 's:player_outfit';
      payload: {
        playerId: string;
        equippedClothing: EquippedClothingState;
      };
    }
  | {
      type: 's:official_reset';
      payload: {
        epoch: string;
        message: string;
      };
    }
  | {
      type: 's:bench_state';
      payload: {
        benchSeats: Record<string, (string | null)[]>;
      };
    }
  | {
      type: 's:gate_toggled';
      payload: {
        buildingId: string;
        isOpen: boolean;
      };
    }
  | {
      type: 's:build_rejected';
      payload: {
        buildingId: string;
        code: string;
        message: string;
        isMove?: boolean;
        prevBuilding?: PlacedBuilding;
        inventorySlots?: InventorySlot[];
      };
    }
  | {
      type: 's:dismantle_rejected';
      payload: {
        buildingId: string;
        code: string;
        message: string;
        building?: PlacedBuilding;
        inventorySlots?: InventorySlot[];
      };
    }
  | {
      type: 's:farm_plot_purchase_result';
      payload: {
        ok: boolean;
        txId?: string;
        plotId: string;
        code?: string;
        message: string;
        owner?: FarmPlotOwnerRecord;
        remainingGold?: number;
        playerWater?: { units: number; maxUnits: number };
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:farm_plot_updated';
      payload: {
        plotId: string;
        owner: FarmPlotOwnerRecord;
        farmPlotOwners: FarmPlotOwnersMap;
      };
    }
  | {
      type: 's:land_parcel_purchase_result';
      payload: {
        ok: boolean;
        txId?: string;
        parcelId: string;
        code?: string;
        message: string;
        owner?: LandParcelOwnerRecord;
        remainingGold?: number;
        landParcels?: LandParcelsMap;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:land_parcels_updated';
      payload: {
        parcelId?: string;
        owner?: LandParcelOwnerRecord;
        landParcels: LandParcelsMap;
      };
    }
  | {
      type: 's:ranch_plot_purchase_result';
      payload: {
        ok: boolean;
        txId?: string;
        plotId: string;
        code?: string;
        message: string;
        owner?: RanchPlotOwnerRecord;
        remainingGold?: number;
        ranchPlots?: RanchPlotsMap;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_plots_updated';
      payload: {
        plotId?: string;
        owner?: RanchPlotOwnerRecord;
        ranchPlots: RanchPlotsMap;
      };
    }
  | {
      type: 's:ranch_animal_purchase_result';
      payload: {
        ok: boolean;
        txId?: string;
        animalType: string;
        ranchPlotId: string;
        code?: string;
        message: string;
        animal?: RanchAnimalRecord;
        remainingGold?: number;
        ranchAnimals?: RanchAnimalsMap;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_animals_updated';
      payload: {
        animal?: RanchAnimalRecord;
        ranchAnimals: RanchAnimalsMap;
      };
    }
  | {
      type: 's:ranch_building_result';
      payload: {
        ok: boolean;
        action: 'place' | 'move' | 'remove';
        txId?: string;
        buildingId?: string;
        code?: string;
        message: string;
        building?: RanchBuildingRecord;
        ranchBuildings?: RanchBuildingsMap;
        unassignedAnimalIds?: string[];
      };
    }
  | {
      type: 's:ranch_buildings_updated';
      payload: {
        ranchBuildings: RanchBuildingsMap;
      };
    }
  | {
      type: 's:ranch_animal_assign_result';
      payload: {
        ok: boolean;
        txId?: string;
        animalId: string;
        buildingId: string | null;
        code?: string;
        message: string;
        animal?: RanchAnimalRecord;
        ranchAnimals?: RanchAnimalsMap;
      };
    }
  | {
      type: 's:ranch_animals_motion';
      payload: {
        states: RanchAnimalMotionMap;
        serverTime: number;
      };
    }
  | {
      type: 's:ranch_feed_purchase_result';
      payload: {
        ok: boolean;
        txId?: string;
        itemId: string;
        quantity: number;
        code?: string;
        message: string;
        remainingGold?: number;
        inventorySlots?: InventorySlot[];
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_feed_result';
      payload: {
        ok: boolean;
        txId?: string;
        code?: string;
        message: string;
        fedAnimalIds: string[];
        skippedAnimalIds: string[];
        feedConsumed: Partial<Record<LivestockFeedItemId, number>>;
        inventorySlots?: InventorySlot[];
        ranchAnimals?: RanchAnimalsMap;
        currentGameDay: number;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_breeding_result';
      payload: {
        ok: boolean;
        txId?: string;
        code?: string;
        message: string;
        job?: RanchBreedingJobRecord;
        remainingGold?: number;
        ranchAnimals?: RanchAnimalsMap;
        ranchBreedingJobs?: RanchBreedingJobsMap;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_care_updated';
      payload: {
        ranchBreedingJobs: RanchBreedingJobsMap;
        ranchCareState: RanchCareStateRecord;
        currentGameDay?: number;
        bornOffspringIds?: string[];
      };
    }
  | {
      type: 's:ranch_collect_result';
      payload: {
        ok: boolean;
        txId?: string;
        buildingId: string;
        productId?: RanchProductItemId;
        collectedQty: number;
        remainingPending: number;
        partial?: boolean;
        code?: string;
        message: string;
        inventorySlots?: InventorySlot[];
        ranchProductStorage?: RanchProductStorageMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_product_sale_result';
      payload: {
        ok: boolean;
        txId?: string;
        productId: string;
        source: 'inventory' | 'storage';
        buildingId?: string;
        soldQty: number;
        unitPrice: number;
        goldEarned: number;
        remainingGold?: number;
        code?: string;
        message: string;
        inventorySlots?: InventorySlot[];
        ranchProductStorage?: RanchProductStorageMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_animal_sale_result';
      payload: {
        ok: boolean;
        txId?: string;
        animalId: string;
        animalType?: LivestockKind;
        saleCategory: 'live_animal_sale';
        goldEarned: number;
        remainingGold?: number;
        code?: string;
        message: string;
        ranchAnimals?: RanchAnimalsMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:ranch_economy_updated';
      payload: {
        ranchProductStorage: RanchProductStorageMap;
        ranchEconomyLedger?: RanchEconomyPlayerLedger;
        currentGameDay?: number;
      };
    }
  | {
      type: 's:pet_purchase_result';
      payload: {
        ok: boolean;
        txId?: string;
        code?: string;
        message: string;
        pet?: PlayerPetRecord;
        petState?: PetMotionState;
        careState?: PetCareState;
        assignment?: PetFurnitureAssignment;
        remainingGold?: number;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:pet_food_result';
      payload: {
        ok: boolean;
        txId?: string;
        code?: string;
        message: string;
        itemId?: PetFoodItemId;
        quantity?: number;
        totalCost?: number;
        remainingGold?: number;
        inventorySlots?: InventorySlot[];
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:pet_action_result';
      payload: {
        ok: boolean;
        txId?: string;
        code?: string;
        message: string;
        pet?: PlayerPetRecord;
        petState?: PetMotionState;
        careState?: PetCareState;
        inventorySlots?: InventorySlot[];
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:pets_updated';
      payload: {
        playerPets?: PlayerPetsMap;
        petStates?: PetStatesMap;
        petCareState?: PetCareStateMap;
        petFurnitureAssignments?: PetFurnitureAssignmentsMap;
      };
    }
  | {
      type: 's:pet_pos_updated';
      payload: {
        petState: PetMotionState;
      };
    }
  | {
      type: 's:shop_trade_result';
      payload: {
        ok: boolean;
        txId?: string;
        action?: 'sell_item' | 'buy_item' | 'buy_clothing';
        itemId?: string;
        quantity?: number;
        balance: number;
        inventorySlots?: InventorySlot[];
        ownedClothing?: string[];
        reason?: string;
        code?: string;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:fishing_result';
      payload: {
        ok: boolean;
        sessionId?: string;
        nodeId: string;
        caught: boolean;
        itemId: 'fish';
        quantity: number;
        respawnAt?: number;
        inventorySlots?: InventorySlot[];
        reason?: string;
        code?: string;
      };
    }
  | {
      type: 's:inventory_sync';
      payload: {
        ok?: boolean;
        inventorySlots: InventorySlot[];
        reason?: string;
        code?: string;
      };
    }
  | {
      type: 's:craft_result';
      payload: {
        ok: boolean;
        txId?: string;
        recipeId: string;
        resultItem?: ItemId;
        resultCount?: number;
        inventorySlots: InventorySlot[];
        reason?: string;
        code?: string;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:storage_transfer_result';
      payload: {
        ok: boolean;
        txId?: string;
        buildingId: string;
        direction: 'deposit' | 'withdraw';
        itemId: string;
        quantity: number;
        inventorySlots: InventorySlot[];
        storage?: InventorySlot[];
        reason?: string;
        code?: string;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:discard_result';
      payload: {
        ok: boolean;
        txId?: string;
        itemId: string;
        quantity: number;
        inventorySlots: InventorySlot[];
        reason?: string;
        code?: string;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:announcement';
      payload: {
        announcement: ActiveAnnouncement | null;
      };
    }
  | {
      type: 's:kicked';
      payload: {
        reason: string;
        kickedAt: string;
      };
    }
  | {
      type: 's:banned';
      payload: {
        reason: string;
        bannedAt: string;
      };
    }
  | {
      type: 's:world_clock';
      payload: WorldClockSnapshot;
    }
  | {
      type: 's:wildlife_sync';
      payload: {
        wildlife: WildlifeStateSnapshot[];
      };
    }
  | {
      type: 's:wildlife_attack_result';
      payload: {
        ok: boolean;
        wildlifeId: string;
        kind?: WildlifeKind;
        damage: number;
        hp: number;
        maxHp: number;
        killed: boolean;
        dropItem?: ItemId;
        dropQty?: number;
        respawnAt?: number;
        resisted?: boolean;
        warning?: string;
        code?: string;
        reason?: string;
        inventorySlots?: InventorySlot[];
        updated?: WildlifeStateSnapshot;
      };
    }
  | {
      type: 's:mushroom_sync';
      payload: {
        nightMushrooms: NightMushroomNodeSnapshot[];
      };
    }
  | {
      type: 's:mushroom_gather_result';
      payload: {
        ok: boolean;
        nodeId: string;
        itemId?: ItemId;
        quantity?: number;
        respawnAt?: number;
        code?: string;
        reason?: string;
        inventorySlots?: InventorySlot[];
        node?: NightMushroomNodeSnapshot;
      };
    }
  | {
      type: 's:farm_water_sync';
      payload: {
        farmPlotWaterState: FarmPlotWaterStateMap;
      };
    }
  | {
      type: 's:farm_water_result';
      payload: {
        ok: boolean;
        plotId: string;
        code?: string;
        reason?: string;
        record?: FarmPlotWaterStateRecord;
        farmPlotWaterState?: FarmPlotWaterStateMap;
      };
    }
  | {
      type: 's:farm_crops_sync';
      payload: {
        farmCropTiles: FarmCropTilesMap;
      };
    }
  | {
      type: 's:crop_action_result';
      payload: {
        ok: boolean;
        txId?: string;
        action: 'plant' | 'water' | 'harvest';
        tx: number;
        ty: number;
        cropId?: string;
        itemId?: ItemId;
        quantity?: number;
        waterUnits?: number;
        maxWaterUnits?: number;
        code?: string;
        reason?: string;
        deduplicated?: boolean;
        crop?: PlantedCropTileState | null;
        inventorySlots?: InventorySlot[];
        farmCropTiles?: FarmCropTilesMap;
      };
    }
  | {
      type: 's:well_fetch_result';
      payload: {
        ok: boolean;
        txId?: string;
        waterUnits: number;
        maxWaterUnits: number;
        code?: string;
        reason?: string;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:water_batch_result';
      payload: {
        ok: boolean;
        txId?: string;
        wateredTiles: Array<{ tx: number; ty: number }>;
        count: number;
        waterUnits: number;
        maxWaterUnits: number;
        code?: string;
        reason?: string;
        deduplicated?: boolean;
        farmCropTiles?: FarmCropTilesMap;
      };
    }
  | {
      type: 's:rename_result';
      payload: {
        ok: boolean;
        playerName?: string;
        lastNameChangedAt?: number | null;
        nextEligibleAt?: number | null;
        remainingDays?: number;
        code?: string;
        reason?: string;
      };
    }
  | {
      type: 's:player_renamed';
      payload: {
        playerId: string;
        playerName: string;
        lastNameChangedAt?: number | null;
      };
    }
  | {
      type: 's:public_profile';
      payload: {
        ok: boolean;
        targetPlayerId: string;
        profile?: PublicPlayerProfile;
        code?: string;
        reason?: string;
      };
    }
  | {
      type: 's:error';
      payload: {
        code: string;
        message: string;
      };
    }
  | {
      type: 's:voice_invite_sent';
      payload: {
        callId: string;
        callerUid: string;
        receiverUid: string;
        receiverName: string;
        receiverGender: 'male' | 'female';
        receiverClothing?: EquippedClothingState;
        expiresAt: number;
      };
    }
  | {
      type: 's:voice_incoming_call';
      payload: {
        callId: string;
        callerUid: string;
        callerName: string;
        callerGender: 'male' | 'female';
        callerClothing?: EquippedClothingState;
        receiverUid: string;
        expiresAt: number;
      };
    }
  | {
      type: 's:voice_call_accepted';
      payload: {
        callId: string;
        callerUid: string;
        receiverUid: string;
        state: 'connecting';
      };
    }
  | {
      type: 's:voice_call_rejected';
      payload: {
        callId: string;
        callerUid: string;
        receiverUid: string;
        byUid: string;
        reason: string;
      };
    }
  | {
      type: 's:voice_signal';
      payload: {
        callId: string;
        fromUid: string;
        toUid: string;
        signalType: 'offer' | 'answer' | 'ice';
        sdp?: {
          type: 'offer' | 'answer';
          sdp: string;
        };
        candidate?: {
          candidate: string;
          sdpMid?: string | null;
          sdpMLineIndex?: number | null;
          usernameFragment?: string | null;
        };
      };
    }
  | {
      type: 's:voice_call_state';
      payload: {
        callId: string;
        callerUid: string;
        receiverUid: string;
        state: 'connecting' | 'connected';
      };
    }
  | {
      type: 's:voice_call_ended';
      payload: {
        callId: string;
        callerUid: string;
        receiverUid: string;
        endedBy?: string;
        state: 'ended' | 'cancelled' | 'expired' | 'failed' | 'disconnected';
        reason: string;
      };
    }
  | {
      type: 's:voice_error';
      payload: {
        callId?: string;
        code: string;
        message: string;
      };
    }
  | {
      type: 's:voice_privacy_updated';
      payload: {
        ok: boolean;
        voicePrivacy: VoicePrivacySettings;
      };
    }
  | {
      type: 's:player_voice_status';
      payload: {
        playerId: string;
        acceptsVoiceCalls: boolean;
        isInVoiceCall: boolean;
      };
    }
  | {
      type: 's:mailbox_inbox';
      payload: {
        ok: boolean;
        unclaimedCount: number;
        maxCapacity: number;
        parcels: MailboxParcel[];
      };
    }
  | {
      type: 's:mailbox_send_result';
      payload: {
        ok: boolean;
        txId?: string;
        recipientUid: string;
        recipientUnclaimedCount?: number;
        parcel?: MailboxParcel;
        inventorySlots?: InventorySlot[];
        code?: string;
        reason?: string;
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:mailbox_claim_result';
      payload: {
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
        deduplicated?: boolean;
      };
    }
  | {
      type: 's:mailbox_notification';
      payload: {
        unclaimedCount: number;
        latestParcel?: MailboxParcel;
      };
    }
  | {
      type: 's:player_jumped';
      payload: {
        playerId: string;
        startedAt: number;
        durationMs: number;
      };
    }
  | {
      type: 's:owner_player_activity';
      payload: {
        players: OwnerPlayerActivityRecord[];
        updatedAt: number;
      };
    }
  | {
      type: 's:daily_reward_state';
      payload: DailyRewardClientState;
    }
  | {
      type: 's:daily_reward_claim_result';
      payload: DailyRewardClaimResult;
    }
  | {
      type: 's:house_enter_result';
      payload: {
        ok: boolean;
        buildingId: string;
        interior?: HouseInteriorRecord;
        occupants?: PlayerPresenceState[];
        code?: string;
        reason?: string;
      };
    }
  | {
      type: 's:house_exit_result';
      payload: {
        ok: boolean;
        buildingId?: string;
        exitTileX: number;
        exitTileY: number;
        code?: string;
        reason?: string;
      };
    }
  | {
      type: 's:house_interior_sync';
      payload: {
        houseId: string;
        interior: HouseInteriorRecord;
        inventorySlots?: InventorySlot[];
        lastAction?: 'place' | 'move' | 'remove' | 'privacy' | 'sync';
        furniture?: PlacedInteriorFurniture;
      };
    }
  | {
      type: 's:house_privacy_updated';
      payload: {
        ok: boolean;
        houseId: string;
        visitorPrivacy: HouseInteriorPrivacy;
        code?: string;
        reason?: string;
      };
    }
  | {
      type: 's:house_furniture_rejected';
      payload: {
        houseId: string;
        code: string;
        reason: string;
        interior?: HouseInteriorRecord;
        inventorySlots?: InventorySlot[];
      };
    }
  | {
      type: 's:house_evicted';
      payload: {
        houseId: string;
        exitTileX: number;
        exitTileY: number;
        reason: string;
      };
    }
  | {
      type: 's:daily_tasks_state';
      payload: DailyTasksClientState;
    }
  | {
      type: 's:daily_task_claim_result';
      payload: DailyTaskClaimResult & { progression?: PlayerProgressionSnapshot };
    }
  | {
      type: 's:progression_sync';
      payload: {
        progression: PlayerProgressionSnapshot;
        dailyTasks: DailyTasksClientState;
        expGained?: number;
        leveledUp?: boolean;
        previousLevel?: number;
      };
    }
  | {
      type: 's:player_level_updated';
      payload: {
        playerId: string;
        level: number;
        leveledUp?: boolean;
      };
    };
