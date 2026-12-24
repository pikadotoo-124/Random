/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, Droplets, Loader2, Mail, Megaphone, X } from 'lucide-react';
import { ChatBox } from './components/ChatBox';
import { ActionPromptHUD } from './components/ActionPromptHUD';
import { AdminPanelModal } from './components/AdminPanelModal';
import { BuildingPlacementHUD } from './components/BuildingPlacementHUD';
import { BuildingManageModal } from './components/BuildingManageModal';
import { BuildMenuModal } from './components/BuildMenuModal';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { ClothingShopModal } from './components/ClothingShopModal';
import { DailyRewardModal } from './components/DailyRewardModal';
import { DailyTasksModal } from './components/DailyTasksModal';
import { FarmPlotPurchaseModal } from './components/FarmPlotPurchaseModal';
import { FoodCraftingModal } from './components/FoodCraftingModal';
import { HouseInteriorHUD } from './components/HouseInteriorHUD';
import { InventoryModal } from './components/InventoryModal';
import { LandParcelModal } from './components/LandParcelModal';
import { RanchPlotModal } from './components/RanchPlotModal';
import { RanchManagementModal } from './components/RanchManagementModal';
import { LivestockShopModal } from './components/LivestockShopModal';
import { PetShopModal } from './components/PetShopModal';
import { PetInteractionModal } from './components/PetInteractionModal';
import { RANCH_PLOTS } from './game/data/RanchPlots';
import { LoginScreen } from './components/LoginScreen';
import { MailboxModal } from './components/MailboxModal';
import { MobileControls } from './components/MobileControls';
import { PlayerProfileModal, PublicPlayerProfileModal } from './components/PlayerProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { StorageBoxModal } from './components/StorageBoxModal';
import { TopNavHUD } from './components/TopNavHUD';
import { VoiceCallHUD } from './components/VoiceCallHUD';
import { WorldMapModal } from './components/WorldMapModal';
import { UI_THEME } from './components/uiTheme';
import type { BuildMenuCategoryId } from './game/data/BuildingCatalog';
import { CropSeedItemId, getCropBySeedItemId } from './game/farming/cropCatalog';
import {
  computeContextualWaterPromptAnchor,
  type PlayerScreenAnchor,
} from './game/farming/waterPromptPosition';
import {
  loadContextualHudVisibility,
  saveContextualHudVisibility,
} from './game/systems/HudVisibilityPreference';
import { AuthProvider, useAuth } from './firebase/AuthContext';
import { CloudSaveService } from './firebase/cloudSaveService';
import { auth } from './firebase/config';
import { GameManager, SelectiveWateringHudState } from './game/GameManager';
import {
  ActiveAnnouncement,
  ChatMessage,
  ConnectionStatus,
  OwnerPlayerActivityRecord,
} from './game/multiplayer/types';
import type {
  DailyRewardClaimResult,
  DailyRewardClientState,
} from './game/rewards/dailyLoginReward';
import {
  buildEmptyDailyTasksClientState,
  type DailyTaskClaimResult,
  type DailyTasksClientState,
} from './game/progression/dailyTasks';
import {
  MIN_PLAYER_LEVEL,
  buildProgressionSnapshot,
  type PlayerProgressionSnapshot,
} from './game/progression/levelProgression';
import type {
  InteriorBuildHudStatus,
  InteriorSelectedFurnitureInfo,
} from './game/scenes/HouseInteriorScene';
import type { FishingHudState } from './game/scenes/WorldScene';
import type {
  FarmPlotHudInfo,
  NearbyPlotWaterPrompt,
} from './game/systems/FarmPlotOwnershipSystem';
import { RemotePlayer } from './game/systems/NetworkSystem';
import { SaveSystem } from './game/systems/SaveSystem';
import { AtmosphereSnapshot, WorldAtmosphereSystem } from './game/systems/WorldAtmosphereSystem';
import {
  GraphicsQualityLevel,
  GraphicsQualityPreference,
  loadSavedGraphicsQualityPreference,
} from './game/performance/AdaptiveGraphicsSystem';
import {
  createIdleVoiceSnapshot,
  VoiceCallManager,
  VoiceCallSnapshot,
} from './game/voice/VoiceCallManager';
import { resolvePublicProfileVoiceCallState } from './game/voice/voiceCallUiState';
import {
  BuildingType,
  ClothingEquipmentSlot,
  EquippedClothingState,
  FarmCropTilesMap,
  FarmPlotDefinition,
  FarmPlotOwnersMap,
  FarmPlotWaterStateMap,
  FenceRotation,
  HouseInteriorPrivacy,
  HouseInteriorRecord,
  LandParcelDefinition,
  LandParcelsMap,
  RanchPlotDefinition,
  RanchPlotsMap,
  LivestockMerchantDef,
  RanchAnimalsMap,
  RanchBreedingJobsMap,
  RanchEconomyPlayerLedger,
  RanchProductStorageMap,
  RanchBuildingsMap,
  MerchantGuideInfo,
  PlacedBuilding,
  PlayerProfile,
  PublicPlayerProfile,
  ShopCategoryId,
  TitleDefinition,
  PlayerPetsMap,
  PetStatesMap,
  PetCareStateMap,
  PetFurnitureAssignmentsMap,
} from './game/types';
import { computeWorldClockSnapshot } from './game/systems/WorldClockShared';

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const hasCoarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) || 'ontouchstart' in window;
  return hasCoarse || (hasTouch && w <= 1180) || w < 768 || (w <= 1024 && h <= 540);
}

/**
 * GamePlay component mounted only after authentication, profile, and cloud gameState are hydrated
 */
function GamePlay() {
  const {
    user,
    profile,
    gameState,
    cloudSyncStatus,
    retryCloudSave,
    applyOfficialReset,
    registerBeforeSignOutSave,
    isSignOutInProgress,
    isVerifiedOwner,
    initialAnnouncement,
    reportServerBan,
    syncAuthoritativeRename,
    signOutUser,
  } = useAuth();
  const gameManagerRef = useRef<GameManager | null>(null);
  const officialResetInProgressRef = useRef<boolean>(false);

  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(() => {
    if (gameState?.player) return gameState.player;
    return {
      name: profile?.playerName || 'Settler',
      gender: profile?.gender || 'male',
      skinTone: profile?.gender === 'female' ? '#f59e0b' : '#d97706',
      hairColor: profile?.gender === 'female' ? '#78350f' : '#292524',
      clothesColor: profile?.gender === 'female' ? '#10b981' : '#3b82f6',
      coins: gameState?.inventory?.coins ?? 25,
      currentTool: 'axe_basic',
    };
  });

  const [coins, setCoins] = useState<number>(() => gameState?.inventory?.coins ?? 25);
  const [currentZone, setCurrentZone] = useState<string>(
    () => gameState?.currentZone || 'Central Plaza (Main City)'
  );
  const [playerCoords, setPlayerCoords] = useState<{ x: number; y: number }>(() => {
    if (gameState?.position) {
      return { x: gameState.position.tileX, y: gameState.position.tileY };
    }
    return { x: 30, y: 30 };
  });

  const [tutorialCompleted, setTutorialCompleted] = useState<boolean>(() =>
    Boolean(gameState?.playerWorldChanges?.tutorialCompleted)
  );
  const [isTouchMode, setIsTouchMode] = useState<boolean>(detectTouchViewport);

  const [interactionPrompt, setInteractionPrompt] = useState<{
    type: string;
    title: string;
    subtitle: string;
    actionKey: string;
    targetId?: string;
    manageBuilding?: { id: string; title: string; isGate: boolean } | null;
  } | null>(null);
  const [fishingHudState, setFishingHudState] = useState<FishingHudState | null>(null);
  const [atmosphereState, setAtmosphereState] = useState<AtmosphereSnapshot | null>(null);
  const [weatherEffectsEnabled, setWeatherEffectsEnabled] = useState<boolean>(() =>
    WorldAtmosphereSystem.loadWeatherPreference()
  );
  const [graphicsQualityPref, setGraphicsQualityPref] = useState<GraphicsQualityPreference>(() =>
    loadSavedGraphicsQualityPreference()
  );
  const [activeGraphicsLevel, setActiveGraphicsLevel] = useState<GraphicsQualityLevel>('high');
  const [enteredZoneBanner, setEnteredZoneBanner] = useState<{ name: string; color: string } | null>(null);
  const [merchantGuide, setMerchantGuide] = useState<MerchantGuideInfo | null>(null);
  const zoneBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Active Modals & Expandable Main HUD State
  const [isHudExpanded, setIsHudExpanded] = useState<boolean>(true);
  const [isContextualHudVisible, setIsContextualHudVisible] = useState<boolean>(() =>
    loadContextualHudVisibility()
  );
  const [activeModal, setActiveModal] = useState<
    | 'profile'
    | 'inventory'
    | 'food'
    | 'building'
    | 'shop'
    | 'farmer_shop'
    | 'shop_info'
    | 'clothing_shop'
    | 'map'
    | 'storage'
    | 'settings'
    | 'admin'
    | 'daily_reward'
    | 'daily_tasks'
    | null
  >(null);
  const [buildMenuCategory, setBuildMenuCategory] = useState<BuildMenuCategoryId>('houses');
  const [shopInitialCategory, setShopInitialCategory] = useState<ShopCategoryId>('seeds');

  const [selectedStorageBuilding, setSelectedStorageBuilding] = useState<PlacedBuilding | null>(null);
  const [selectedManageBuilding, setSelectedManageBuilding] = useState<PlacedBuilding | null>(null);
  const [selectedMailboxBuilding, setSelectedMailboxBuilding] = useState<PlacedBuilding | null>(null);
  const [unclaimedMailboxCount, setUnclaimedMailboxCount] = useState<number>(0);
  const [mailboxToast, setMailboxToast] = useState<{ title: string; subtitle?: string } | null>(null);
  const mailboxToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dailyRewardState, setDailyRewardState] = useState<DailyRewardClientState | null>(null);
  const [isClaimingDailyReward, setIsClaimingDailyReward] = useState<boolean>(false);
  const [dailyRewardFeedback, setDailyRewardFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [progressionState, setProgressionState] = useState<PlayerProgressionSnapshot>(() =>
    buildProgressionSnapshot(MIN_PLAYER_LEVEL, 0)
  );
  const [dailyTasksState, setDailyTasksState] = useState<DailyTasksClientState | null>(null);
  const [claimingDailyTaskId, setClaimingDailyTaskId] = useState<string | null>(null);
  const [dailyTasksFeedback, setDailyTasksFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [selectedFarmPlot, setSelectedFarmPlot] = useState<FarmPlotDefinition | null>(null);
  const [selectedLandParcel, setSelectedLandParcel] = useState<LandParcelDefinition | null>(null);
  const [selectedRanchPlot, setSelectedRanchPlot] = useState<RanchPlotDefinition | null>(null);
  const [managingRanchPlot, setManagingRanchPlot] = useState<RanchPlotDefinition | null>(null);
  const [selectedLivestockMerchant, setSelectedLivestockMerchant] =
    useState<LivestockMerchantDef | null>(null);
  const [farmPlotOwners, setFarmPlotOwners] = useState<FarmPlotOwnersMap>({});
  const [landParcels, setLandParcels] = useState<LandParcelsMap>({});
  const [ranchPlots, setRanchPlots] = useState<RanchPlotsMap>({});
  const [ranchAnimals, setRanchAnimals] = useState<RanchAnimalsMap>({});
  const [ranchBuildings, setRanchBuildings] = useState<RanchBuildingsMap>({});
  const [ranchBreedingJobs, setRanchBreedingJobs] = useState<RanchBreedingJobsMap>({});
  const [ranchProductStorage, setRanchProductStorage] = useState<RanchProductStorageMap>({});
  const [ranchEconomyLedger, setRanchEconomyLedger] = useState<RanchEconomyPlayerLedger | null>(null);
  // Step 95: Premium Pet System state
  const [petShopOpen, setPetShopOpen] = useState(false);
  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [playerPets, setPlayerPets] = useState<PlayerPetsMap>({});
  const [petStates, setPetStates] = useState<PetStatesMap>({});
  const [petCareState, setPetCareState] = useState<PetCareStateMap>({});
  const [petFurnitureAssignments, setPetFurnitureAssignments] = useState<PetFurnitureAssignmentsMap>({});
  const [petShopNotice, setPetShopNotice] = useState<{ text: string; tone: 'success' | 'error' | 'info' } | null>(null);
  const [knownOwnHouseHasCatBed, setKnownOwnHouseHasCatBed] = useState<boolean | null>(null);
  const [currentGameDay, setCurrentGameDay] = useState<number>(
    () => computeWorldClockSnapshot(Date.now()).dayNumber
  );
  const [farmPlotWaterState, setFarmPlotWaterState] = useState<FarmPlotWaterStateMap>({});
  const [farmCropTiles, setFarmCropTiles] = useState<FarmCropTilesMap>({});
  const [activeSeedItemId, setActiveSeedItemId] = useState<CropSeedItemId | null>(null);
  const [waterState, setWaterState] = useState<{ units: number; maxUnits: number }>({
    units: 0,
    maxUnits: 0,
  });
  const [nearbyWaterPrompt, setNearbyWaterPrompt] = useState<NearbyPlotWaterPrompt | null>(null);
  const [nearbyFarmPlotHud, setNearbyFarmPlotHud] = useState<FarmPlotHudInfo | null>(null);
  const [playerWaterAnchor, setPlayerWaterAnchor] = useState<PlayerScreenAnchor | null>(null);
  const [playerScreenAnchor, setPlayerScreenAnchor] = useState<PlayerScreenAnchor | null>(null);
  const lastStablePlayerAnchorRef = useRef<PlayerScreenAnchor | null>(null);
  const [buildTargetScreenAnchor, setBuildTargetScreenAnchor] = useState<PlayerScreenAnchor | null>(null);
  const [dismissedWaterPromptKey, setDismissedWaterPromptKey] = useState<string | null>(null);
  const [selectiveWateringState, setSelectiveWateringState] =
    useState<SelectiveWateringHudState | null>(null);
  const [isWaterConfirmOpen, setIsWaterConfirmOpen] = useState<boolean>(false);
  const [isWaterBatchSubmitting, setIsWaterBatchSubmitting] = useState<boolean>(false);
  const [waterBatchFeedback, setWaterBatchFeedback] = useState<string | null>(null);
  const [activeBuildingPiece, setActiveBuildingPiece] = useState<BuildingType | null>(null);
  const [placementStatus, setPlacementStatus] = useState<{
    active: boolean;
    buildingType: BuildingType | null;
    isMoving: boolean;
    tileX: number;
    tileY: number;
    rotation: FenceRotation;
    valid: boolean;
    reason?: string;
    stockLabel?: string;
    comboHint?: string;
    ownedBuildingAtTile?: PlacedBuilding | null;
    isPinned?: boolean;
  } | null>(null);
  const [placementNotice, setPlacementNotice] = useState<{
    message: string;
    tone: 'success' | 'info' | 'warning' | 'error';
  } | null>(null);
  const placementNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [inventoryVersion, setInventoryVersion] = useState(0);
  const [activeHouseInterior, setActiveHouseInterior] = useState<HouseInteriorRecord | null>(null);
  const [isHouseInteriorOwner, setIsHouseInteriorOwner] = useState<boolean>(false);
  const [interiorBuildStatus, setInteriorBuildStatus] = useState<InteriorBuildHudStatus | null>(null);
  const [selectedInteriorFurniture, setSelectedInteriorFurniture] =
    useState<InteriorSelectedFurnitureInfo | null>(null);
  const [housePrivacyById, setHousePrivacyById] = useState<Record<string, HouseInteriorPrivacy>>({});

  // Multiplayer State
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [economyLedgersVerified, setEconomyLedgersVerified] = useState<boolean>(false);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [onlinePlayers, setOnlinePlayers] = useState<RemotePlayer[]>([]);
  const [ownerPlayerActivity, setOwnerPlayerActivity] = useState<OwnerPlayerActivityRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [roomFullNotice, setRoomFullNotice] = useState<boolean>(false);
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [isWorldReady, setIsWorldReady] = useState<boolean>(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState<ActiveAnnouncement | null>(
    () => initialAnnouncement || null
  );
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string | null>(null);
  const [kickedNotice, setKickedNotice] = useState<{ reason: string } | null>(null);
  const voiceCallManagerRef = useRef<VoiceCallManager | null>(null);
  const [voiceCallState, setVoiceCallState] = useState<VoiceCallSnapshot>(createIdleVoiceSnapshot);

  // Public Profile inspection state (opened when clicking/tapping another player)
  const [selectedPublicTarget, setSelectedPublicTarget] = useState<{
    targetId: string;
    fallbackName: string;
    fallbackGender: 'male' | 'female';
    fallbackLevel?: number;
    fallbackClothing?: EquippedClothingState;
    fallbackTitle?: TitleDefinition | null;
  } | null>(null);
  const [publicProfileData, setPublicProfileData] = useState<PublicPlayerProfile | null>(null);
  const [publicProfileLoading, setPublicProfileLoading] = useState<boolean>(false);
  const [publicProfileError, setPublicProfileError] = useState<string | null>(null);
  const publicProfileReqSeqRef = useRef<number>(0);

  const closePublicProfile = useCallback(() => {
    publicProfileReqSeqRef.current += 1;
    setSelectedPublicTarget(null);
    setPublicProfileData(null);
    setPublicProfileError(null);
    setPublicProfileLoading(false);
  }, []);

  const loadPublicProfile = useCallback(
    async (targetId: string) => {
      const seq = ++publicProfileReqSeqRef.current;
      setPublicProfileLoading(true);
      setPublicProfileError(null);

      try {
        if (user?.uid) {
          const httpRes = await CloudSaveService.fetchPublicProfile(user.uid, targetId);
          if (publicProfileReqSeqRef.current !== seq) return;
          if (httpRes.ok && httpRes.profile) {
            setPublicProfileData(httpRes.profile);
            setPublicProfileLoading(false);
            return;
          }
          // Fall back to WS RPC if DO HTTP route is temporarily unavailable
          if (
            httpRes.code !== 'PLAYER_NOT_FOUND' &&
            gameManagerRef.current?.networkSystem.status === 'connected'
          ) {
            const wsRes = await gameManagerRef.current.networkSystem.requestPublicProfile(targetId);
            if (publicProfileReqSeqRef.current !== seq) return;
            if (wsRes.ok && wsRes.profile) {
              setPublicProfileData(wsRes.profile);
              setPublicProfileLoading(false);
              return;
            }
            setPublicProfileError(
              wsRes.reason || httpRes.reason || 'ပရိုဖိုင် ဖတ်ယူ၍ မရနိုင်သေးပါ။'
            );
            setPublicProfileLoading(false);
            return;
          }
          setPublicProfileError(httpRes.reason || 'ပရိုဖိုင် ဖတ်ယူ၍ မရနိုင်သေးပါ။');
          setPublicProfileLoading(false);
          return;
        }

        if (gameManagerRef.current?.networkSystem.status === 'connected') {
          const wsRes = await gameManagerRef.current.networkSystem.requestPublicProfile(targetId);
          if (publicProfileReqSeqRef.current !== seq) return;
          if (wsRes.ok && wsRes.profile) {
            setPublicProfileData(wsRes.profile);
          } else {
            setPublicProfileError(wsRes.reason || 'ပရိုဖိုင် ဖတ်ယူ၍ မရနိုင်သေးပါ။');
          }
        } else {
          setPublicProfileError('အွန်လိုင်းဆာဗာနှင့် ချိတ်ဆက်ထားမှသာ အများမြင် ပရိုဖိုင်ကို စစ်ဆေးနိုင်ပါမည်။');
        }
      } catch (err: any) {
        if (publicProfileReqSeqRef.current !== seq) return;
        setPublicProfileError(err?.message || 'ပရိုဖိုင် ဖတ်ယူ၍ မရနိုင်သေးပါ။');
      } finally {
        if (publicProfileReqSeqRef.current === seq) {
          setPublicProfileLoading(false);
        }
      }
    },
    [user?.uid]
  );

  const openPublicProfileForPeer = useCallback(
    (peer: RemotePlayer) => {
      if (!peer || !peer.id) return;
      if (user?.uid && peer.id === user.uid) {
        setActiveModal('profile');
        return;
      }
      setSelectedPublicTarget({
        targetId: peer.id,
        fallbackName: peer.name,
        fallbackGender: peer.gender === 'female' ? 'female' : 'male',
        fallbackLevel: peer.level,
        fallbackClothing: peer.equippedClothing,
        fallbackTitle: peer.equippedTitle ?? null,
      });
      setPublicProfileData(null);
      setPublicProfileError(null);
      void loadPublicProfile(peer.id);
    },
    [loadPublicProfile, user?.uid]
  );

  const openPublicProfileByTarget = useCallback(
    (target: {
      targetId: string;
      name: string;
      gender?: 'male' | 'female';
      equippedClothing?: EquippedClothingState;
      equippedTitle?: TitleDefinition | null;
    }) => {
      if (!target?.targetId) return;
      if (user?.uid && target.targetId === user.uid) {
        setActiveModal('profile');
        return;
      }
      const livePeer = gameManagerRef.current?.networkSystem.remotePlayers.get(target.targetId);
      setSelectedPublicTarget({
        targetId: target.targetId,
        fallbackName: livePeer?.name || target.name,
        fallbackGender:
          livePeer?.gender === 'female' || target.gender === 'female' ? 'female' : 'male',
        fallbackLevel: livePeer?.level,
        fallbackClothing: livePeer?.equippedClothing || target.equippedClothing,
        fallbackTitle: livePeer?.equippedTitle ?? target.equippedTitle ?? null,
      });
      setPublicProfileData(null);
      setPublicProfileError(null);
      void loadPublicProfile(target.targetId);
    },
    [loadPublicProfile, user?.uid]
  );

  const openPublicProfileRef = useRef(openPublicProfileForPeer);
  useEffect(() => {
    openPublicProfileRef.current = openPublicProfileForPeer;
  }, [openPublicProfileForPeer]);

  useEffect(() => {
    gameManagerRef.current?.setContextualHudVisible(isContextualHudVisible);
  }, [isContextualHudVisible, isWorldReady]);

  useEffect(() => {
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const updateViewport = () => {
      setIsTouchMode(detectTouchViewport());
      gameManagerRef.current?.syncViewportSize();
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        setIsTouchMode(detectTouchViewport());
        gameManagerRef.current?.syncViewportSize();
      }, 140);
    };
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    return () => {
      if (settleTimer) clearTimeout(settleTimer);
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
    };
  }, []);

  // Initialize Phaser Game instance and Multiplayer
  useEffect(() => {
    if (!user || !gameState) return;

    const initialProf = gameState.player || playerProfile;
    setPlayerProfile(initialProf);
    setCoins(gameState.inventory.coins);
    setPlayerCoords({ x: gameState.position.tileX, y: gameState.position.tileY });
    if (gameState.currentZone) setCurrentZone(gameState.currentZone);
    setTutorialCompleted(Boolean(gameState.playerWorldChanges?.tutorialCompleted));

    const gm = new GameManager(initialProf, user.uid, gameState);
    gameManagerRef.current = gm;
    setPlayerProfile({ ...gm.playerProfile });

    // Register authoritative pre-signout cloud flush BEFORE Phaser cleanup
    registerBeforeSignOutSave(() => gm.flushBeforeSignOut());

    setIsWorldReady(false);
    gm.onSceneReady = () => {
      setIsWorldReady(true);
    };
    gm.onClothingChanged = () => {
      setPlayerProfile({
        ...gm.playerProfile,
        ownedClothing: [...(gm.playerProfile.ownedClothing || [])],
        equippedClothing: { ...(gm.playerProfile.equippedClothing || {}) },
      });
      setCoins(gm.inventorySystem.coins);
      setInventoryVersion((v) => v + 1);
    };
    gm.onPlantingSeedChange = (seedId) => {
      setActiveSeedItemId(seedId);
    };
    gm.onWaterStateChanged = (nextWater) => {
      setWaterState(nextWater);
    };
    gm.onNearbyWaterPromptChanged = (prompt) => {
      setNearbyWaterPrompt(prompt);
      if (!prompt) {
        setDismissedWaterPromptKey(null);
      }
    };
    gm.onNearbyFarmPlotHudChanged = (info) => {
      setNearbyFarmPlotHud(info);
    };
    gm.onPlayerWaterPromptAnchorChanged = (anchor) => {
      setPlayerWaterAnchor(anchor);
    };
    gm.onPlayerScreenAnchorChanged = (anchor) => {
      if (anchor) {
        lastStablePlayerAnchorRef.current = anchor;
      }
      setPlayerScreenAnchor(anchor);
    };
    gm.onBuildTargetScreenAnchorChanged = (anchor) => {
      setBuildTargetScreenAnchor(anchor);
    };
    gm.onSelectiveWateringStateChanged = (nextSel) => {
      setSelectiveWateringState(nextSel.active ? nextSel : null);
      if (!nextSel.active) {
        setIsWaterConfirmOpen(false);
        setWaterBatchFeedback(null);
      }
    };
    gm.onVoicePrivacyChanged = (nextPrivacy) => {
      setPlayerProfile((prev) => ({
        ...prev,
        voicePrivacy: nextPrivacy,
      }));
    };
    gm.onMailboxCountChanged = (count) => {
      setUnclaimedMailboxCount(Math.max(0, Math.round(count)));
    };
    gm.onMailboxNotification = (payload) => {
      setUnclaimedMailboxCount(Math.max(0, Math.round(payload?.unclaimedCount ?? 0)));
      const sender = payload?.latestParcel?.senderName;
      setMailboxToast({
        title: sender
          ? `📬 ${sender} ထံမှ လက်ဆောင်ပါဆယ် ရောက်ရှိပါသည်!`
          : '📬 စာတိုက်ပုံးသို့ လက်ဆောင်အသစ် ရောက်ရှိပါသည်!',
        subtitle:
          payload?.unclaimedCount > 0
            ? `မထုတ်ယူရသေးသော ပါဆယ် ${payload.unclaimedCount} ခု ရှိနေပါသည်`
            : undefined,
      });
      if (mailboxToastTimerRef.current) {
        clearTimeout(mailboxToastTimerRef.current);
      }
      mailboxToastTimerRef.current = setTimeout(() => {
        setMailboxToast(null);
      }, 5500);
    };
    gm.onOpenMailbox = (building) => {
      setSelectedManageBuilding(null);
      setSelectedMailboxBuilding(building);
    };
    gm.onDailyRewardChanged = (nextState) => {
      setDailyRewardState(nextState);
      if (nextState?.isCompleted) {
        setActiveModal((prev) => (prev === 'daily_reward' ? null : prev));
      }
    };
    gm.onProgressionChanged = (nextProg) => {
      setProgressionState(nextProg);
      setPlayerProfile((prev) => ({
        ...prev,
        level: nextProg.level,
        exp: nextProg.exp,
      }));
    };
    gm.onDailyTasksChanged = (nextTasks) => {
      setDailyTasksState(nextTasks);
    };
    gm.onLevelUp = ({ newLevel }) => {
      pushToastNotice(`🎉 Level ${newLevel} သို့ တက်မြောက်ပါပြီ!`, 'success', 3800);
    };
    gm.onGraphicsProfileChanged = (nextProfile, nextPref) => {
      setGraphicsQualityPref(nextPref);
      setActiveGraphicsLevel(nextProfile.level);
    };
    gm.onHouseInteriorStateChanged = (interior, isOwner) => {
      setActiveHouseInterior(interior ? { ...interior, furniture: [...interior.furniture] } : null);
      setIsHouseInteriorOwner(isOwner);
      if (interior) {
        setSelectedManageBuilding(null);
        if (isOwner) {
          const hasCatBed = interior.furniture.some((f) => f.type === 'furn_cat_bed');
          setKnownOwnHouseHasCatBed(hasCatBed);
        }
      } else {
        setInteriorBuildStatus(null);
        setSelectedInteriorFurniture(null);
      }
    };
    gm.onInteriorBuildStatusChanged = (status) => {
      setInteriorBuildStatus(status && status.active ? { ...status } : null);
    };
    gm.onInteriorSelectedFurnitureChanged = (info) => {
      setSelectedInteriorFurniture(info ? { ...info } : null);
    };
    gm.onHousePrivacyCacheChanged = (map) => {
      setHousePrivacyById({ ...map });
    };
    const pushToastNotice = (
      message: string,
      tone: 'success' | 'info' | 'warning' | 'error' = 'info',
      durationMs?: number
    ) => {
      setPlacementNotice({ message, tone });
      if (placementNoticeTimerRef.current) {
        clearTimeout(placementNoticeTimerRef.current);
      }
      const timeoutMs =
        typeof durationMs === 'number' && durationMs > 0
          ? durationMs
          : tone === 'error' || tone === 'warning'
          ? 4500
          : tone === 'success'
          ? 2200
          : 3200;
      placementNoticeTimerRef.current = setTimeout(() => {
        setPlacementNotice(null);
      }, timeoutMs);
    };
    gm.onUiNotice = (notice) => {
      pushToastNotice(notice.message, notice.tone, notice.durationMs);
    };
    setGraphicsQualityPref(gm.getGraphicsQualityPreference());
    setActiveGraphicsLevel(gm.getActiveGraphicsLevel());
    setWaterState(gm.getWaterState());
    setUnclaimedMailboxCount(gm.networkSystem.unclaimedMailboxCount);
    setDailyRewardState(gm.networkSystem.dailyRewardState);
    setIsClaimingDailyReward(false);
    setDailyRewardFeedback(null);
    setProgressionState(gm.networkSystem.localProgression);
    setDailyTasksState(gm.networkSystem.dailyTasksState);
    setClaimingDailyTaskId(null);
    setDailyTasksFeedback(null);
    setMailboxToast(null);
    setNearbyWaterPrompt(null);
    setNearbyFarmPlotHud(null);
    setPlayerWaterAnchor(null);
    setPlayerScreenAnchor(null);
    lastStablePlayerAnchorRef.current = null;
    setBuildTargetScreenAnchor(null);
    setDismissedWaterPromptKey(null);
    setActiveHouseInterior(null);
    setIsHouseInteriorOwner(false);
    setInteriorBuildStatus(null);
    setSelectedInteriorFurniture(null);
    setHousePrivacyById({ ...gm.housePrivacyById });
    gm.initGame('phaser-canvas-container');

    // Subscribe to inventory updates (shop, crafting, chest transfer, building)
    gm.inventorySystem.onUpdate = () => {
      setCoins(gm.inventorySystem.coins);
      setInventoryVersion((v) => v + 1);
      gm.saveCurrentState(false);
    };

    // Connect to Realtime Multiplayer Server with Firebase Auth Token
    gm.networkSystem.localPlayerId = user.uid;
    const voiceMgr = new VoiceCallManager(gm.networkSystem);
    voiceCallManagerRef.current = voiceMgr;
    const unsubVoice = voiceMgr.subscribe((snap) => {
      setVoiceCallState(snap);
    });
    const tokenGetter = async (forceRefresh = false) => {
      try {
        return await user.getIdToken(forceRefresh);
      } catch (err) {
        console.warn('Firebase token retrieval error:', err);
        return '';
      }
    };

    tokenGetter(false).then((token) => {
      if (token) {
        gm.networkSystem.connect(
          token,
          {
            name: gm.playerProfile.name,
            gender: gm.playerProfile.gender,
            faceShape: gm.playerProfile.faceShape,
            hairStyle: gm.playerProfile.hairStyle,
            hairColor: gm.playerProfile.hairColor,
            skinTone: gm.playerProfile.skinTone,
            positionX: gm.initialPosition.tileX,
            positionY: gm.initialPosition.tileY,
            facingDirection: gm.initialPosition.facingDirection,
            equippedClothing: gm.playerProfile.equippedClothing,
            coins: gm.inventorySystem.coins,
            voicePrivacy: gm.getVoicePrivacy(),
          },
          () => tokenGetter(true)
        );
      }
    });

    const triggerOfficialResetReload = async (epoch: string) => {
      if (!epoch || officialResetInProgressRef.current) return;
      officialResetInProgressRef.current = true;
      try {
        await applyOfficialReset(epoch);
      } catch (err) {
        console.warn('[OfficialLaunch] Clean reset sync fallback:', err);
        SaveSystem.clearSave(user.uid);
      }
      window.location.reload();
    };

    // Multiplayer Network Event Listeners
    const unsubs = [
      gm.networkSystem.on('status_changed', (evt) => {
        const status = (evt.payload?.status || evt.payload) as ConnectionStatus;
        setConnectionStatus(status);
        if (status !== 'connected') {
          setEconomyLedgersVerified(false);
          setIsClaimingDailyReward(false);
          setClaimingDailyTaskId(null);
          if (status === 'disconnected' || status === 'auth_error' || status === 'room_full') {
            setOnlinePlayers([]);
            setOwnerPlayerActivity([]);
          }
        } else {
          setOnlinePlayers(gm.networkSystem.getOnlinePlayers());
        }
        if (typeof evt.payload?.playerCount === 'number') {
          setOnlineCount(evt.payload.playerCount);
        }
        if (status === 'room_full') {
          setRoomFullNotice(true);
        }
      }),
      gm.networkSystem.on('room_state', (evt) => {
        const syncState = evt.payload;
        setOnlinePlayers(gm.networkSystem.getOnlinePlayers());
        setOwnerPlayerActivity(
          isVerifiedOwner && Array.isArray(syncState?.ownerPlayerActivity)
            ? [...syncState.ownerPlayerActivity]
            : []
        );
        setEconomyLedgersVerified(
          Boolean(syncState?.goldLedgerVerified && syncState?.inventoryVerified)
        );
        if (typeof syncState?.playerCount === 'number') {
          setOnlineCount(syncState.playerCount);
        }
        if (syncState?.farmPlotOwners) {
          setFarmPlotOwners({ ...syncState.farmPlotOwners });
        }
        if (syncState?.landParcels) {
          setLandParcels({ ...syncState.landParcels });
        }
        if (syncState?.ranchPlots) {
          setRanchPlots({ ...syncState.ranchPlots });
        }
        if (syncState?.ranchAnimals) {
          setRanchAnimals({ ...syncState.ranchAnimals });
        }
        if (syncState?.ranchBuildings) {
          setRanchBuildings({ ...syncState.ranchBuildings });
        }
        if (syncState?.ranchBreedingJobs) {
          setRanchBreedingJobs({ ...syncState.ranchBreedingJobs });
        }
        if (syncState?.ranchProductStorage) {
          setRanchProductStorage({ ...syncState.ranchProductStorage });
        }
        if (syncState?.ranchEconomyLedger !== undefined) {
          setRanchEconomyLedger(syncState.ranchEconomyLedger ?? null);
        }
        if (syncState?.playerPets) {
          setPlayerPets({ ...syncState.playerPets });
        }
        if (syncState?.petStates) {
          setPetStates({ ...syncState.petStates });
        }
        if (syncState?.petCareState) {
          setPetCareState({ ...syncState.petCareState });
        }
        if (syncState?.petFurnitureAssignments) {
          setPetFurnitureAssignments({ ...syncState.petFurnitureAssignments });
        }
        if (syncState?.worldClock?.dayNumber) {
          setCurrentGameDay(syncState.worldClock.dayNumber);
        }
        if (syncState?.farmPlotWaterState) {
          setFarmPlotWaterState({ ...syncState.farmPlotWaterState });
        }
        if (syncState?.farmCropTiles) {
          setFarmCropTiles({ ...syncState.farmCropTiles });
        }
        if (
          syncState?.officialResetEpoch &&
          gameState?.playerWorldChanges?.resetEpoch !== syncState.officialResetEpoch
        ) {
          void triggerOfficialResetReload(syncState.officialResetEpoch);
        }
      }),
      gm.networkSystem.on('farm_plot_updated', (evt) => {
        if (evt.payload?.farmPlotOwners) {
          setFarmPlotOwners({ ...evt.payload.farmPlotOwners });
        } else {
          setFarmPlotOwners({ ...gm.networkSystem.farmPlotOwners });
        }
      }),
      gm.networkSystem.on('farm_plot_purchase_result', (evt) => {
        if (evt.payload?.ok && evt.payload?.owner && evt.payload?.plotId) {
          setFarmPlotOwners({ ...gm.networkSystem.farmPlotOwners });
        }
      }),
      gm.networkSystem.on('land_parcels_updated', (evt) => {
        if (evt.payload?.landParcels) {
          setLandParcels({ ...evt.payload.landParcels });
        } else {
          setLandParcels({ ...gm.networkSystem.landParcels });
        }
      }),
      gm.networkSystem.on('land_parcel_purchase_result', (evt) => {
        if (evt.payload?.ok) {
          setLandParcels({ ...gm.networkSystem.landParcels });
        }
      }),
      gm.networkSystem.on('ranch_plots_updated', (evt) => {
        if (evt.payload?.ranchPlots) {
          setRanchPlots({ ...evt.payload.ranchPlots });
        } else {
          setRanchPlots({ ...gm.networkSystem.ranchPlots });
        }
      }),
      gm.networkSystem.on('ranch_plot_purchase_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchPlots({ ...gm.networkSystem.ranchPlots });
        }
      }),
      gm.networkSystem.on('ranch_animals_updated', (evt) => {
        if (evt.payload?.ranchAnimals) {
          setRanchAnimals({ ...evt.payload.ranchAnimals });
        } else {
          setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
        }
      }),
      gm.networkSystem.on('ranch_animal_purchase_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
        }
      }),
      gm.networkSystem.on('ranch_buildings_updated', (evt) => {
        if (evt.payload?.ranchBuildings) {
          setRanchBuildings({ ...evt.payload.ranchBuildings });
        } else {
          setRanchBuildings({ ...gm.networkSystem.ranchBuildings });
        }
      }),
      gm.networkSystem.on('ranch_building_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchBuildings({ ...gm.networkSystem.ranchBuildings });
        }
      }),
      gm.networkSystem.on('ranch_animal_assign_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
        }
      }),
      gm.networkSystem.on('ranch_care_updated', () => {
        setRanchBreedingJobs({ ...gm.networkSystem.ranchBreedingJobs });
      }),
      gm.networkSystem.on('ranch_breeding_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchBreedingJobs({ ...gm.networkSystem.ranchBreedingJobs });
          setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
        }
      }),
      gm.networkSystem.on('ranch_feed_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
        }
      }),
      gm.networkSystem.on('ranch_economy_updated', () => {
        setRanchProductStorage({ ...gm.networkSystem.ranchProductStorage });
        if (gm.networkSystem.ranchEconomyLedger) {
          setRanchEconomyLedger(gm.networkSystem.ranchEconomyLedger);
        }
      }),
      gm.networkSystem.on('ranch_collect_result', () => {
        setRanchProductStorage({ ...gm.networkSystem.ranchProductStorage });
        if (gm.networkSystem.ranchEconomyLedger) {
          setRanchEconomyLedger(gm.networkSystem.ranchEconomyLedger);
        }
      }),
      gm.networkSystem.on('ranch_product_sale_result', () => {
        setRanchProductStorage({ ...gm.networkSystem.ranchProductStorage });
        if (gm.networkSystem.ranchEconomyLedger) {
          setRanchEconomyLedger(gm.networkSystem.ranchEconomyLedger);
        }
      }),
      gm.networkSystem.on('ranch_animal_sale_result', (evt) => {
        if (evt.payload?.ok) {
          setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
        }
        if (gm.networkSystem.ranchEconomyLedger) {
          setRanchEconomyLedger(gm.networkSystem.ranchEconomyLedger);
        }
      }),
      // Step 95: Pet System real-time sync handlers
      gm.networkSystem.on('pet_purchase_result', (evt) => {
        const p = evt.payload;
        setPlayerPets({ ...gm.networkSystem.playerPets });
        setPetStates({ ...gm.networkSystem.petStates });
        setPetCareState({ ...gm.networkSystem.petCareState });
        setPetFurnitureAssignments({ ...gm.networkSystem.petFurnitureAssignments });
        if (p?.ok && typeof p.remainingGold === 'number') {
          gm.inventorySystem.coins = p.remainingGold;
          setCoins(p.remainingGold);
        }
        if (p?.message) {
          setPetShopNotice({ text: p.message, tone: p.ok ? 'success' : 'error' });
          pushToastNotice(p.message, p.ok ? 'success' : 'warning', 3600);
        }
      }),
      gm.networkSystem.on('pet_food_result', (evt) => {
        const p = evt.payload;
        if (p?.ok) {
          if (typeof p.remainingGold === 'number') {
            gm.inventorySystem.coins = p.remainingGold;
            setCoins(p.remainingGold);
          }
          if (Array.isArray(p.inventorySlots)) {
            gm.inventorySystem.slots = p.inventorySlots.map((s: any) => (s ? { ...s } : null));
            setInventoryVersion((v) => v + 1);
          }
        }
        if (p?.message) {
          setPetShopNotice({ text: p.message, tone: p.ok ? 'success' : 'error' });
          pushToastNotice(p.message, p.ok ? 'success' : 'warning', 3200);
        }
      }),
      gm.networkSystem.on('pet_action_result', (evt) => {
        const p = evt.payload;
        setPlayerPets({ ...gm.networkSystem.playerPets });
        setPetStates({ ...gm.networkSystem.petStates });
        setPetCareState({ ...gm.networkSystem.petCareState });
        if (p?.ok && Array.isArray(p.inventorySlots)) {
          gm.inventorySystem.slots = p.inventorySlots.map((s: any) => (s ? { ...s } : null));
          setInventoryVersion((v) => v + 1);
        }
        if (p?.message) {
          setPetShopNotice({ text: p.message, tone: p.ok ? 'success' : 'error' });
          pushToastNotice(p.message, p.ok ? 'success' : 'warning', 2800);
        }
      }),
      gm.networkSystem.on('pets_updated', () => {
        setPlayerPets({ ...gm.networkSystem.playerPets });
        setPetStates({ ...gm.networkSystem.petStates });
        setPetCareState({ ...gm.networkSystem.petCareState });
        setPetFurnitureAssignments({ ...gm.networkSystem.petFurnitureAssignments });
      }),
      gm.networkSystem.on('pet_pos_updated', () => {
        setPetStates({ ...gm.networkSystem.petStates });
      }),
      gm.networkSystem.on('world_clock', (evt) => {
        if (evt.payload?.dayNumber) {
          setCurrentGameDay(evt.payload.dayNumber);
        }
      }),
      gm.networkSystem.on('farm_water_sync', () => {
        setFarmPlotWaterState({ ...gm.networkSystem.farmPlotWaterState });
      }),
      gm.networkSystem.on('farm_water_result', (evt) => {
        if (evt.payload?.ok) {
          setFarmPlotWaterState({ ...gm.networkSystem.farmPlotWaterState });
        }
      }),
      gm.networkSystem.on('farm_crops_sync', () => {
        setFarmCropTiles({ ...gm.networkSystem.farmCropTiles });
      }),
      gm.networkSystem.on('crop_action_result', () => {
        setFarmCropTiles({ ...gm.networkSystem.farmCropTiles });
      }),
      gm.networkSystem.on('official_reset', (evt) => {
        const epoch = evt.payload?.epoch;
        if (typeof epoch === 'string' && epoch) {
          void triggerOfficialResetReload(epoch);
        }
      }),
      gm.networkSystem.on('player_joined', (evt) => {
        const peers = gm.networkSystem.getOnlinePlayers();
        setOnlinePlayers(peers);
        const count = evt.payload?.playerCount ?? peers.length + 1;
        setOnlineCount(count);
      }),
      gm.networkSystem.on('player_left', (evt) => {
        const peers = gm.networkSystem.getOnlinePlayers();
        setOnlinePlayers(peers);
        const count = evt.payload?.playerCount ?? peers.length + 1;
        setOnlineCount(count);
      }),
      gm.networkSystem.on('player_outfit', () => {
        setOnlinePlayers(gm.networkSystem.getOnlinePlayers());
      }),
      gm.networkSystem.on('owner_player_activity', (evt) => {
        setOwnerPlayerActivity(
          isVerifiedOwner && Array.isArray(evt.payload?.players)
            ? [...evt.payload.players]
            : []
        );
      }),
      gm.networkSystem.on('player_voice_status', (evt) => {
        setOnlinePlayers(gm.networkSystem.getOnlinePlayers());
        const payload = evt.payload;
        if (payload?.playerId) {
          setPublicProfileData((prev) =>
            prev && prev.targetId === payload.playerId
              ? {
                  ...prev,
                  acceptsVoiceCalls: payload.acceptsVoiceCalls,
                  isInVoiceCall: payload.isInVoiceCall,
                }
              : prev
          );
        }
      }),
      gm.networkSystem.on('chat_message', (evt) => {
        const msg = evt.payload as ChatMessage;
        setChatMessages((prev) => [...prev.slice(-50), msg]);
        setIsChatOpen((open) => {
          if (!open) {
            setUnreadChatCount((c) => c + 1);
          }
          return open;
        });
      }),
      gm.networkSystem.on('announcement', (evt) => {
        const ann = (evt.payload?.announcement ?? null) as ActiveAnnouncement | null;
        setActiveAnnouncement(ann);
        if (!ann) {
          setDismissedAnnouncementId(null);
        }
      }),
      gm.networkSystem.on('kicked', (evt) => {
        setKickedNotice({
          reason: evt.payload?.reason || 'Admin မှ ဂိမ်းခန်းမှ ထုတ်ပယ်လိုက်ပါသည်။',
        });
      }),
      gm.networkSystem.on('banned', (evt) => {
        reportServerBan(evt.payload?.reason, evt.payload?.bannedAt);
      }),
      gm.networkSystem.on('player_renamed', (evt) => {
        const { playerId, playerName, lastNameChangedAt } = evt.payload || {};
        if (!playerId || typeof playerName !== 'string') return;
        setSelectedManageBuilding((prev) =>
          prev && prev.ownerId === playerId ? { ...prev, placedBy: playerName } : prev
        );
        if (playerId === user.uid) {
          syncAuthoritativeRename(playerName, lastNameChangedAt);
          setPlayerProfile((prev) => ({
            ...prev,
            name: playerName,
            ...(lastNameChangedAt !== undefined ? { lastNameChangedAt } : {}),
          }));
          gm.playerProfile.name = playerName;
          if (lastNameChangedAt !== undefined) {
            gm.playerProfile.lastNameChangedAt = lastNameChangedAt;
          }
          gm.worldScene?.refreshLocalPlayerNameplate();
        } else {
          setOnlinePlayers(gm.networkSystem.getOnlinePlayers());
          setSelectedPublicTarget((prev) =>
            prev && prev.targetId === playerId ? { ...prev, fallbackName: playerName } : prev
          );
          setPublicProfileData((prev) =>
            prev && prev.targetId === playerId ? { ...prev, displayName: playerName } : prev
          );
        }
      }),
      gm.networkSystem.on('daily_reward_claim_result', (evt) => {
        const res = evt.payload as DailyRewardClaimResult | undefined;
        setIsClaimingDailyReward(false);
        if (!res) return;
        if (typeof res.goldBalance === 'number' && Number.isFinite(res.goldBalance)) {
          setCoins(res.goldBalance);
        }
        if (res.state) {
          setDailyRewardState(res.state);
        }
        if (res.ok) {
          const awardedGold = typeof res.goldAwarded === 'number' ? res.goldAwarded : 0;
          if (res.state?.isCompleted) {
            setActiveModal((prev) => (prev === 'daily_reward' ? null : prev));
            setDailyRewardFeedback(null);
            setPlacementNotice({
              message: `🎉 7-Day Daily Reward ပြီးဆုံးပါပြီ! (+${awardedGold.toLocaleString()} Gold)`,
              tone: 'info',
            });
            if (placementNoticeTimerRef.current) {
              clearTimeout(placementNoticeTimerRef.current);
            }
            placementNoticeTimerRef.current = setTimeout(() => {
              setPlacementNotice(null);
            }, 3800);
          } else {
            setDailyRewardFeedback({
              type: 'success',
              message: `Day ${res.day} ဆုလာဘ် +${awardedGold.toLocaleString()} Gold ရရှိပါပြီ!`,
            });
          }
        } else {
          setDailyRewardFeedback({
            type: 'error',
            message: res.reason || 'ဆုလာဘ် ထုတ်ယူ၍မရပါ',
          });
        }
      }),
      gm.networkSystem.on('daily_task_claim_result', (evt) => {
        const res = evt.payload as
          | (DailyTaskClaimResult & { progression?: PlayerProgressionSnapshot })
          | undefined;
        setClaimingDailyTaskId(null);
        if (!res) return;
        if (typeof res.goldBalance === 'number' && Number.isFinite(res.goldBalance)) {
          setCoins(res.goldBalance);
        }
        if (res.tasksState) {
          setDailyTasksState(res.tasksState);
        }
        if (res.progression) {
          setProgressionState(res.progression);
        }
        if (res.ok) {
          const goldText = `+${(res.goldAwarded ?? 200).toLocaleString()} Gold`;
          const expText =
            typeof res.expAwarded === 'number' && res.expAwarded > 0
              ? ` · +${res.expAwarded} EXP`
              : '';
          setDailyTasksFeedback({
            type: 'success',
            message: `တာဝန်ဆုလာဘ် ${goldText}${expText} ရရှိပါပြီ!`,
          });
        } else {
          setDailyTasksFeedback({
            type: 'error',
            message: res.reason || 'တာဝန်ဆုလာဘ် ထုတ်ယူ၍မရပါ',
          });
        }
      }),
      gm.networkSystem.on('player_level_updated', (evt) => {
        const { playerId, level } = (evt.payload || {}) as {
          playerId?: string;
          level?: number;
        };
        if (!playerId || typeof level !== 'number') return;
        if (playerId !== user.uid) {
          setOnlinePlayers(gm.networkSystem.getOnlinePlayers());
          setSelectedPublicTarget((prev) =>
            prev && prev.targetId === playerId ? { ...prev, fallbackLevel: level } : prev
          );
          setPublicProfileData((prev) =>
            prev && prev.targetId === playerId ? { ...prev, level } : prev
          );
        }
      }),
    ];

    gm.onLandParcelsChanged = (nextParcels) => {
      setLandParcels({ ...nextParcels });
    };
    if (Object.keys(gm.networkSystem.landParcels || {}).length > 0) {
      setLandParcels({ ...gm.networkSystem.landParcels });
    }
    gm.onRanchPlotsChanged = (nextRanchPlots) => {
      setRanchPlots({ ...nextRanchPlots });
    };
    if (Object.keys(gm.networkSystem.ranchPlots || {}).length > 0) {
      setRanchPlots({ ...gm.networkSystem.ranchPlots });
    }
    gm.onRanchAnimalsChanged = (nextRanchAnimals) => {
      setRanchAnimals({ ...nextRanchAnimals });
    };
    if (Object.keys(gm.networkSystem.ranchAnimals || {}).length > 0) {
      setRanchAnimals({ ...gm.networkSystem.ranchAnimals });
    }
    if (Object.keys(gm.networkSystem.playerPets || {}).length > 0) {
      setPlayerPets({ ...gm.networkSystem.playerPets });
      setPetStates({ ...gm.networkSystem.petStates });
      setPetCareState({ ...gm.networkSystem.petCareState });
      setPetFurnitureAssignments({ ...gm.networkSystem.petFurnitureAssignments });
    }
    gm.onRanchBuildingsChanged = (nextRanchBuildings) => {
      setRanchBuildings({ ...nextRanchBuildings });
    };
    if (Object.keys(gm.networkSystem.ranchBuildings || {}).length > 0) {
      setRanchBuildings({ ...gm.networkSystem.ranchBuildings });
    }
    gm.onRanchBreedingJobsChanged = (nextJobs) => {
      setRanchBreedingJobs({ ...nextJobs });
    };
    if (Object.keys(gm.networkSystem.ranchBreedingJobs || {}).length > 0) {
      setRanchBreedingJobs({ ...gm.networkSystem.ranchBreedingJobs });
    }
    gm.onRanchProductStorageChanged = (nextStorage) => {
      setRanchProductStorage({ ...nextStorage });
    };
    if (Object.keys(gm.networkSystem.ranchProductStorage || {}).length > 0) {
      setRanchProductStorage({ ...gm.networkSystem.ranchProductStorage });
    }
    gm.onRanchEconomyLedgerChanged = (nextLedger) => {
      setRanchEconomyLedger(nextLedger);
    };
    if (gm.networkSystem.ranchEconomyLedger) {
      setRanchEconomyLedger(gm.networkSystem.ranchEconomyLedger);
    }

    // Hook up scene callbacks immediately
    if (gm.worldScene) {
      gm.worldScene.onInteractionChange = (prompt) => {
        setInteractionPrompt(prompt);
      };

      gm.worldScene.onPlayerMove = (x, y, zone) => {
        setPlayerCoords((prev) => (prev.x === x && prev.y === y ? prev : { x, y }));
        setCurrentZone((prev) => (prev === zone ? prev : zone));
      };

      gm.worldScene.onZoneEntered = (zone) => {
        setEnteredZoneBanner({ name: zone.name, color: zone.color });
        if (zoneBannerTimerRef.current) {
          clearTimeout(zoneBannerTimerRef.current);
        }
        zoneBannerTimerRef.current = setTimeout(() => {
          setEnteredZoneBanner(null);
        }, 2600);
      };

      gm.worldScene.onFishingStateChange = (state) => {
        setFishingHudState(state);
      };

      gm.worldScene.onAtmosphereChange = (snap) => {
        setAtmosphereState(snap);
      };

      gm.worldScene.onMerchantGuideChange = (guide) => {
        setMerchantGuide(guide);
      };

      gm.worldScene.onOpenUIModal = (modal, data) => {
        if (modal === 'shop' && !gm.worldScene?.isNearShop) {
          gm.worldScene?.showMerchantGuide(
            'ဘားနဘီ ကုန်စုံဆိုင်သို့ သွားပါ',
            'ဆိုင်အနီးသို့ ရောက်မှသာ ဝယ်/ရောင်းပြုလုပ်နိုင်ပါသည်'
          );
          return;
        }
        if (modal === 'farmer_shop') {
          if (!gm.worldScene?.isNearFarmerNpc) {
            return;
          }
          setActiveModal('farmer_shop');
          return;
        }
        if (modal === 'clothing_shop' && !gm.worldScene?.isNearClothingShop) {
          return;
        }
        if (modal === 'storage') {
          setSelectedStorageBuilding(data);
          setActiveModal('storage');
        } else if (modal === 'crafting') {
          setBuildMenuCategory('tools_weapons');
          setActiveModal('building');
        } else if (modal === 'food' || data?.filter === 'campfire') {
          setActiveModal('food');
        } else if (modal === 'building') {
          setBuildMenuCategory('houses');
          setActiveModal('building');
        } else if (modal === 'shop') {
          setShopInitialCategory('seeds');
          setActiveModal('shop');
        } else {
          setActiveModal(modal);
        }
      };

      gm.worldScene.onPlacementStatusChange = (status) => {
        setPlacementStatus(status.active ? status : null);
        if (!status.active) {
          setActiveBuildingPiece(null);
        }
      };

      gm.worldScene.onPlacementNotice = (message, tone = 'warning') => {
        pushToastNotice(message, tone);
      };

      gm.worldScene.onSelectPlacedBuilding = (building) => {
        setSelectedManageBuilding(building);
      };

      gm.worldScene.onSelectFarmPlot = (plot) => {
        setSelectedFarmPlot(plot);
      };

      gm.worldScene.onSelectLandParcel = (parcel) => {
        setSelectedLandParcel(parcel);
      };

      gm.worldScene.onSelectRanchPlot = (plot) => {
        setSelectedRanchPlot(plot);
      };

      gm.worldScene.onSelectRanchBuilding = (building) => {
        const plot = RANCH_PLOTS.find((p) => p.id === building.ranchPlotId);
        if (plot) {
          setManagingRanchPlot(plot);
        }
      };

      gm.worldScene.onSelectLivestockMerchant = (merchant) => {
        setSelectedLivestockMerchant(merchant);
      };

      gm.worldScene.onOpenPetShop = () => {
        setPetShopNotice(null);
        setPetShopOpen(true);
      };

      gm.worldScene.onSelectPet = (petId) => {
        setSelectedPetId(petId);
      };

      gm.worldScene.onSelectRemotePlayer = (peer) => {
        openPublicProfileRef.current(peer);
      };

      gm.worldScene.onResourceGathered = () => {
        gm.recordStat('totalGathered', 1);
      };

      gm.worldScene.onBuildingBuilt = (isMove) => {
        if (!isMove) {
          gm.recordStat('totalBuilt', 1);
        }
      };

      gm.worldScene.onMovementCheckpoint = (immediate) => {
        if (!officialResetInProgressRef.current) {
          gm.saveMovementCheckpoint(immediate);
        }
      };

      gm.worldScene.onStateChanged = () => {
        if (!officialResetInProgressRef.current) {
          gm.saveCurrentState(false);
        }
      };
    }

    // Periodic safety flush every 20 seconds (only flushes if local pending changes remain)
    const autoSaveTimer = setInterval(() => {
      if (!officialResetInProgressRef.current && SaveSystem.hasPendingSync(user.uid)) {
        gm.saveCurrentState(true);
      }
    }, 20000);

    // Reliable flush + background rendering sleep / foreground wake (keeps WebSocket & active Voice Call alive)
    const handleVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      gm.handleAppVisibilityChange(hidden);
      if (
        hidden &&
        !officialResetInProgressRef.current &&
        !isSignOutInProgress()
      ) {
        gm.flushPendingLocalOnly();
        gm.saveCurrentState(true);
      }
    };
    const handlePageHide = () => {
      if (!officialResetInProgressRef.current && !isSignOutInProgress()) {
        gm.flushPendingLocalOnly();
        gm.saveCurrentState(true);
      }
    };
    const handleBeforeUnload = () => {
      if (!officialResetInProgressRef.current && !isSignOutInProgress()) {
        gm.flushPendingLocalOnly();
        gm.saveCurrentState(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(autoSaveTimer);
      if (zoneBannerTimerRef.current) clearTimeout(zoneBannerTimerRef.current);
      if (placementNoticeTimerRef.current) clearTimeout(placementNoticeTimerRef.current);
      if (mailboxToastTimerRef.current) clearTimeout(mailboxToastTimerRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      registerBeforeSignOutSave(null);
      unsubVoice();
      voiceMgr.destroy();
      voiceCallManagerRef.current = null;
      setVoiceCallState(createIdleVoiceSnapshot());
      unsubs.forEach((unsub) => unsub());
      if (
        !isSignOutInProgress() &&
        !officialResetInProgressRef.current &&
        auth?.currentUser?.uid === user.uid
      ) {
        gm.flushPendingLocalOnly();
        gm.saveCurrentState(true);
      }
      gm.destroy();
      gameManagerRef.current = null;
      setIsWorldReady(false);
    };
  }, [user?.uid]);

  // Handle Authoritative Character Name Update from Profile
  const handleNameUpdated = (newName: string, lastNameChangedAt?: number | null) => {
    setPlayerProfile((prev) => ({
      ...prev,
      name: newName,
      ...(lastNameChangedAt !== undefined ? { lastNameChangedAt } : {}),
    }));
    if (gameManagerRef.current) {
      gameManagerRef.current.playerProfile.name = newName;
      if (lastNameChangedAt !== undefined) {
        gameManagerRef.current.playerProfile.lastNameChangedAt = lastNameChangedAt;
      }
      gameManagerRef.current.worldScene?.refreshLocalPlayerNameplate();
      gameManagerRef.current.saveCurrentState(true);
    }
  };

  // Trigger Action
  const handleTriggerAction = useCallback(() => {
    if (!tutorialCompleted) {
      setTutorialCompleted(true);
      gameManagerRef.current?.markTutorialCompleted();
    }
    gameManagerRef.current?.triggerAction();
  }, [tutorialCompleted]);

  const handleTriggerJump = useCallback(() => {
    gameManagerRef.current?.triggerJump();
  }, []);

  const handleDismissTutorial = useCallback(() => {
    setTutorialCompleted(true);
    gameManagerRef.current?.markTutorialCompleted();
  }, []);

  // Mobile Joystick move
  const handleJoystickMove = useCallback((vx: number, vy: number) => {
    gameManagerRef.current?.setJoystickVector(vx, vy);
  }, []);

  // Zoom controls
  const handleZoomIn = () => gameManagerRef.current?.zoomIn();
  const handleZoomOut = () => gameManagerRef.current?.zoomOut();

  // Building placement selection
  const handleSelectBuildingPiece = (type: BuildingType) => {
    setActiveBuildingPiece(type);
    setActiveModal(null);
    gameManagerRef.current?.setBuildMode(type);
  };

  const handleCancelBuildMode = () => {
    setActiveBuildingPiece(null);
    setPlacementStatus(null);
    setInteriorBuildStatus(null);
    gameManagerRef.current?.setBuildMode(null);
    gameManagerRef.current?.startInteriorFurnitureBuild(null);
  };

  const handleRotateBuildPreview = () => {
    gameManagerRef.current?.rotateBuildPreview();
  };

  // Town Chat Toggle & Shortcuts
  const handleToggleChat = () => {
    setIsChatOpen((prev) => {
      const next = !prev;
      if (next) {
        setUnreadChatCount(0);
      }
      return next;
    });
  };

  const handleClaimDailyReward = useCallback(() => {
    if (isClaimingDailyReward) return;
    if (!dailyRewardState || dailyRewardState.isCompleted || !dailyRewardState.canClaimToday) {
      return;
    }
    const net = gameManagerRef.current?.networkSystem;
    if (!net || connectionStatus !== 'connected') {
      setDailyRewardFeedback({
        type: 'error',
        message: 'ဆာဗာနှင့် ချိတ်ဆက်မှု ပြန်လည်စစ်ဆေးပြီးမှ ထုတ်ယူပါ',
      });
      return;
    }
    setDailyRewardFeedback(null);
    setIsClaimingDailyReward(true);
    net.claimDailyReward();
  }, [isClaimingDailyReward, dailyRewardState, connectionStatus]);

  const handleClaimDailyTask = useCallback(
    (taskId: string) => {
      if (claimingDailyTaskId || !taskId) return;
      const net = gameManagerRef.current?.networkSystem;
      if (!net || connectionStatus !== 'connected') {
        setDailyTasksFeedback({
          type: 'error',
          message: 'ဆာဗာနှင့် ချိတ်ဆက်မှု ပြန်လည်စစ်ဆေးပြီးမှ ထုတ်ယူပါ',
        });
        return;
      }
      setDailyTasksFeedback(null);
      setClaimingDailyTaskId(taskId);
      net.claimDailyTask(taskId);
    },
    [claimingDailyTaskId, connectionStatus]
  );

  // Keep Phaser shortcut/movement input paused whenever a modal, chat, or dialog is open
  useEffect(() => {
    const isBlocked = Boolean(
      activeModal ||
        selectedPublicTarget ||
        isChatOpen ||
        selectedManageBuilding ||
        selectedMailboxBuilding ||
        selectedFarmPlot ||
        selectedLandParcel ||
        selectedRanchPlot ||
        managingRanchPlot ||
        selectedLivestockMerchant ||
        petShopOpen ||
        selectedPetId ||
        isWaterConfirmOpen ||
        roomFullNotice ||
        kickedNotice
    );
    gameManagerRef.current?.setUiOverlayOpen(isBlocked);
  }, [
    activeModal,
    selectedPublicTarget,
    isChatOpen,
    selectedManageBuilding,
    selectedMailboxBuilding,
    selectedFarmPlot,
    selectedLandParcel,
    selectedRanchPlot,
    managingRanchPlot,
    selectedLivestockMerchant,
    petShopOpen,
    selectedPetId,
    isWaterConfirmOpen,
    roomFullNotice,
    kickedNotice,
  ]);

  useEffect(() => {
    if (!isVerifiedOwner) {
      setOwnerPlayerActivity([]);
      return;
    }
    if (isChatOpen && connectionStatus === 'connected') {
      gameManagerRef.current?.networkSystem.requestOwnerPlayerActivity();
    }
  }, [isVerifiedOwner, isChatOpen, connectionStatus]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || targetEl?.isContentEditable) {
        if (e.key === 'Escape' && isChatOpen) {
          setIsChatOpen(false);
        }
        return;
      }

      const hasBlockingOverlay = Boolean(
        activeModal ||
          selectedPublicTarget ||
          isChatOpen ||
          selectedManageBuilding ||
          selectedMailboxBuilding ||
          selectedFarmPlot ||
          selectedLandParcel ||
          selectedRanchPlot ||
          managingRanchPlot ||
          selectedLivestockMerchant ||
          petShopOpen ||
          selectedPetId ||
          isWaterConfirmOpen ||
          roomFullNotice ||
          kickedNotice
      );

      if (!hasBlockingOverlay && e.code === 'Space') {
        e.preventDefault();
        if (tag === 'button' && typeof targetEl?.blur === 'function') {
          targetEl.blur();
        }
        return;
      }

      if (e.key === 't' || e.key === 'T') {
        if (
          !activeModal &&
          !selectedPublicTarget &&
          !selectedManageBuilding &&
          !selectedMailboxBuilding &&
          !selectedFarmPlot &&
          !selectedLandParcel &&
          !selectedRanchPlot &&
          !managingRanchPlot &&
          !selectedLivestockMerchant &&
          !petShopOpen &&
          !selectedPetId &&
          !isWaterConfirmOpen &&
          !roomFullNotice
        ) {
          e.preventDefault();
          handleToggleChat();
        }
      } else if (e.key === 'Escape') {
        if (isWaterConfirmOpen) {
          setIsWaterConfirmOpen(false);
          setWaterBatchFeedback(null);
        } else if (selectedPetId) {
          setSelectedPetId(null);
        } else if (petShopOpen) {
          setPetShopOpen(false);
        } else if (selectedLivestockMerchant) {
          setSelectedLivestockMerchant(null);
        } else if (managingRanchPlot) {
          setManagingRanchPlot(null);
        } else if (selectedRanchPlot) {
          setSelectedRanchPlot(null);
        } else if (selectedLandParcel) {
          setSelectedLandParcel(null);
        } else if (selectedFarmPlot) {
          setSelectedFarmPlot(null);
        } else if (selectedMailboxBuilding) {
          setSelectedMailboxBuilding(null);
        } else if (selectedManageBuilding) {
          setSelectedManageBuilding(null);
        } else if (selectedPublicTarget) {
          closePublicProfile();
        } else if (isChatOpen) {
          setIsChatOpen(false);
        } else if (activeModal) {
          setActiveModal(null);
        } else if (selectiveWateringState?.active) {
          gameManagerRef.current?.setSelectiveWateringMode(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeModal,
    selectedPublicTarget,
    closePublicProfile,
    isChatOpen,
    selectedManageBuilding,
    selectedMailboxBuilding,
    selectedFarmPlot,
    selectedLandParcel,
    selectedRanchPlot,
    managingRanchPlot,
    selectedLivestockMerchant,
    isWaterConfirmOpen,
    selectiveWateringState?.active,
    roomFullNotice,
    kickedNotice,
  ]);

  // Reset Game
  const handleResetGame = () => {
    SaveSystem.clearSave(user?.uid);
    if (gameManagerRef.current) {
      gameManagerRef.current.destroy();
      gameManagerRef.current = null;
    }
    window.location.reload();
  };

  const isBuildActive = Boolean(
    placementStatus?.active ||
      activeBuildingPiece ||
      interiorBuildStatus?.active ||
      selectedInteriorFurniture
  );

  const isAnyOverlayOpen = Boolean(
    activeModal ||
      selectedPublicTarget ||
      selectedManageBuilding ||
      selectedMailboxBuilding ||
      selectedFarmPlot ||
      selectedLandParcel ||
      selectedRanchPlot ||
      managingRanchPlot ||
      selectedLivestockMerchant ||
      petShopOpen ||
      selectedPetId ||
      isWaterConfirmOpen ||
      roomFullNotice ||
      kickedNotice
  );

  const isWaterPromptEligible = Boolean(
    nearbyWaterPrompt &&
      !isAnyOverlayOpen &&
      !isBuildActive &&
      !selectiveWateringState?.active &&
      !fishingHudState?.active &&
      !activeSeedItemId &&
      !isChatOpen &&
      !isWaterConfirmOpen &&
      dismissedWaterPromptKey !==
        `${nearbyWaterPrompt.plotId}:${nearbyWaterPrompt.availableWater > 0 ? 'w' : 'e'}`
  );
  const shouldShowWaterPrompt =
    isContextualHudVisible &&
    isWaterPromptEligible &&
    (!interactionPrompt ||
      interactionPrompt.type === 'farm_plot' ||
      interactionPrompt.type === 'crop_water');

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-stone-950 font-sans select-none">
      {/* 1. Phaser 3 Canvas Viewport */}
      <div id="phaser-canvas-container" className="absolute inset-0 w-full h-full" />

      {/* 1B. Non-blocking World Boot Indicator (never steals joystick touch/pointer events) */}
      {!isWorldReady && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center bg-stone-950/70">
          <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#181511]/95 border border-[#4a4134] shadow-2xl text-xs font-semibold text-stone-200">
            <Loader2 size={16} className="animate-spin text-amber-400 shrink-0" />
            <span>ကမ္ဘာကြီး ပြင်ဆင်နေသည်...</span>
          </div>
        </div>
      )}

      {/* 2. Top Navigation, Simplified Player Info & Unified Expandable Main HUD */}
      <TopNavHUD
        playerProfile={playerProfile}
        coins={coins}
        onOpenModal={(modal) => {
          if (modal === 'shop' && !gameManagerRef.current?.worldScene?.isNearShop) {
            gameManagerRef.current?.worldScene?.showMerchantGuide(
              'ဘားနဘီ ကုန်စုံဆိုင်သို့ သွားပါ',
              'ဆိုင်အနီးသို့ ရောက်မှသာ ဝယ်/ရောင်းပြုလုပ်နိုင်ပါသည်'
            );
            return;
          }
          if (modal === 'daily_reward') {
            if (!dailyRewardState || dailyRewardState.isCompleted) {
              return;
            }
            setDailyRewardFeedback(null);
            if (connectionStatus === 'connected') {
              gameManagerRef.current?.networkSystem.requestDailyRewardState();
            }
            setActiveModal('daily_reward');
            return;
          }
          if (modal === 'daily_tasks') {
            setDailyTasksFeedback(null);
            if (connectionStatus === 'connected') {
              gameManagerRef.current?.networkSystem.requestDailyTasksState();
            }
            setActiveModal('daily_tasks');
            return;
          }
          if (modal === 'building') {
            setBuildMenuCategory('houses');
          } else if (modal === 'shop') {
            setShopInitialCategory('seeds');
          }
          setActiveModal(modal);
        }}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        isBuildMode={isBuildActive}
        onCancelBuildMode={handleCancelBuildMode}
        connectionStatus={connectionStatus}
        isChatOpen={isChatOpen}
        unreadChatCount={unreadChatCount}
        onToggleChat={handleToggleChat}
        dailyRewardState={dailyRewardState}
        dailyTasksState={dailyTasksState}
        progression={progressionState}
        atmosphere={atmosphereState}
        isVerifiedOwner={isVerifiedOwner}
        isHudExpanded={isHudExpanded}
        onToggleHudExpanded={() => setIsHudExpanded((prev) => !prev)}
        isContextualHudVisible={isContextualHudVisible}
        onToggleContextualHud={() => {
          setIsContextualHudVisible((prev) => {
            const next = !prev;
            saveContextualHudVisibility(next);
            gameManagerRef.current?.setContextualHudVisible(next);
            return next;
          });
        }}
        isModalOpen={isAnyOverlayOpen}
      />

      {/* 2A. Live Game Announcement Banner (hidden behind modals/chat; clear of interior bar) */}
      {activeAnnouncement &&
        activeAnnouncement.id !== dismissedAnnouncementId &&
        !isAnyOverlayOpen &&
        !isChatOpen && (
          <div
            className={`fixed ${
              activeHouseInterior
                ? isBuildActive || !isHudExpanded
                  ? 'top-[104px] sm:top-[114px]'
                  : 'top-[156px] sm:top-[114px]'
                : 'top-[112px] sm:top-[68px]'
            } left-1/2 -translate-x-1/2 z-20 max-w-xl w-[94%] pointer-events-auto`}
          >
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#241c12]/95 border border-amber-500/55 shadow-xl shadow-black/50 backdrop-blur-md">
              <Megaphone size={16} className="text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wide text-amber-300">
                  မြို့တော် ကြေညာချက်
                </div>
                <p className="text-xs sm:text-sm text-stone-100 leading-snug break-words">
                  {activeAnnouncement.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDismissedAnnouncementId(activeAnnouncement.id)}
                aria-label="ကြေညာချက် ခဏပိတ်မည်"
                className="p-1 rounded-lg text-[#b7ad9d] hover:text-white hover:bg-[#34291b] transition cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

      {/* 2B. Town Chat System (Hidden by default; opens via T key or TopNav button) */}
      <ChatBox
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        messages={chatMessages}
        currentUserId={user?.uid || ''}
        onSendMessage={(text) => {
          gameManagerRef.current?.networkSystem.sendChatMessage(text);
        }}
        onlineCount={onlineCount}
        maxPlayers={10}
        onlinePlayers={onlinePlayers}
        connectionStatus={connectionStatus}
        isVerifiedOwner={isVerifiedOwner}
        ownerPlayerActivity={isVerifiedOwner ? ownerPlayerActivity : []}
        canInitiateVoiceCall={
          connectionStatus === 'connected' &&
          (voiceCallState.phase === 'idle' || voiceCallState.phase === 'ended')
        }
        onOpenPlayerProfile={openPublicProfileByTarget}
        onStartVoiceCall={(peer) => {
          const initiated = voiceCallManagerRef.current?.invitePlayer({
            uid: peer.id,
            name: peer.name,
            gender: peer.gender,
            equippedClothing: peer.equippedClothing,
          });
          if (initiated) {
            setIsChatOpen(false);
          }
        }}
      />

      {/* 2C. Private Two-Player Voice Call HUD (auto-hidden when idle; non-blocking during gameplay) */}
      <VoiceCallHUD
        snapshot={voiceCallState}
        onAccept={() => voiceCallManagerRef.current?.acceptIncomingCall()}
        onReject={() => voiceCallManagerRef.current?.rejectIncomingCall()}
        onEndCall={() => voiceCallManagerRef.current?.endCurrentCall()}
        onToggleMute={() => voiceCallManagerRef.current?.toggleMute()}
        onDismissNotice={() => voiceCallManagerRef.current?.dismissNotice()}
      />

      {/* Room Full Notification Dialog */}
      {roomFullNotice && (
        <div className={UI_THEME.backdrop}>
          <div className={`${UI_THEME.panel} max-w-md p-5 sm:p-6 space-y-4`}>
            <div className="flex items-center gap-3 text-amber-300">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-lg shrink-0">
                ⚠️
              </div>
              <h2 className="text-base sm:text-lg font-bold leading-snug">လူဦးရေပြည့်နေပါသည် (၁၀/၁၀)</h2>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              Random City အွန်လိုင်းဆာဗာတွင် ကစားသူ ၁၀ ဦး ပြည့်နေပါသည်။ အော့ဖ်လိုင်း (တစ်ဦးတည်း) ဆက်လက်ဆော့ကစားနိုင်သလို ပြန်လည်ချိတ်ဆက်ရန်လည်း ကြိုးစားနိုင်ပါသည်။
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRoomFullNotice(false)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-[#27221b] border border-[#453c30] text-stone-200 hover:bg-[#342d24] transition cursor-pointer"
              >
                တစ်ဦးတည်း ဆက်လက်ကစားမည်
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoomFullNotice(false);
                  user
                    ?.getIdToken(true)
                    .then((token) => {
                      if (token) {
                        gameManagerRef.current?.networkSystem.connect(
                          token,
                          {
                            name: playerProfile.name,
                            gender: playerProfile.gender,
                            faceShape: playerProfile.faceShape,
                            hairStyle: playerProfile.hairStyle,
                            hairColor: playerProfile.hairColor,
                            skinTone: playerProfile.skinTone,
                            positionX: playerCoords.x,
                            positionY: playerCoords.y,
                            facingDirection:
                              gameManagerRef.current?.playerProfile.facingDirection || 'down',
                            equippedClothing:
                              gameManagerRef.current?.playerProfile.equippedClothing,
                            coins: gameManagerRef.current?.inventorySystem.coins ?? coins,
                            voicePrivacy: gameManagerRef.current?.getVoicePrivacy(),
                          },
                          () => user.getIdToken(true).catch(() => '')
                        );
                      }
                    })
                    .catch((err) => console.warn('Firebase token retrieval error:', err));
                }}
                className={`px-4 py-2 min-h-[40px] text-xs font-bold rounded-xl ${UI_THEME.primaryAmberBtn}`}
              >
                ပြန်လည်ချိတ်ဆက်မည်
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kicked Notification Dialog */}
      {kickedNotice && (
        <div className={UI_THEME.backdrop}>
          <div className={`${UI_THEME.panel} max-w-md p-5 sm:p-6 space-y-4`}>
            <div className="flex items-center gap-3 text-rose-300">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-lg shrink-0">
                ⚠️
              </div>
              <h2 className="text-base sm:text-lg font-bold leading-snug">
                ဂိမ်းခန်းမှ ယာယီထုတ်ပယ်ခံရပါသည်
              </h2>
            </div>
            <p className="text-xs text-stone-200 leading-relaxed">{kickedNotice.reason}</p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-[#27221b] border border-[#453c30] text-stone-200 hover:bg-[#342d24] transition cursor-pointer"
              >
                အကောင့်ထွက်မည်
              </button>
              <button
                type="button"
                onClick={() => {
                  setKickedNotice(null);
                  user
                    ?.getIdToken(true)
                    .then((token) => {
                      if (token) {
                        gameManagerRef.current?.networkSystem.connect(
                          token,
                          {
                            name: playerProfile.name,
                            gender: playerProfile.gender,
                            faceShape: playerProfile.faceShape,
                            hairStyle: playerProfile.hairStyle,
                            hairColor: playerProfile.hairColor,
                            skinTone: playerProfile.skinTone,
                            positionX: playerCoords.x,
                            positionY: playerCoords.y,
                            facingDirection:
                              gameManagerRef.current?.playerProfile.facingDirection || 'down',
                            equippedClothing:
                              gameManagerRef.current?.playerProfile.equippedClothing,
                            coins: gameManagerRef.current?.inventorySystem.coins ?? coins,
                            voicePrivacy: gameManagerRef.current?.getVoicePrivacy(),
                          },
                          () => user.getIdToken(true).catch(() => '')
                        );
                      }
                    })
                    .catch((err) => console.warn('Firebase token retrieval error:', err));
                }}
                className={`px-4 py-2 min-h-[40px] text-xs font-bold rounded-xl ${UI_THEME.primaryAmberBtn}`}
              >
                ပြန်လည်ချိတ်ဆက်မည်
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2D. Progressive Wood/Parchment Farm Ownership Pill (only when near a farm plot outdoors) */}
      {nearbyFarmPlotHud &&
        !activeHouseInterior &&
        !isAnyOverlayOpen &&
        !isBuildActive &&
        !selectiveWateringState?.active &&
        !activeSeedItemId &&
        !isChatOpen &&
        !enteredZoneBanner &&
        !(activeAnnouncement && activeAnnouncement.id !== dismissedAnnouncementId) && (
          <div
            className="fixed top-[68px] sm:top-[62px] left-1/2 -translate-x-1/2 z-20 max-w-[92vw] pointer-events-auto"
            onTouchStart={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => gameManagerRef.current?.openNearbyFarmPlotModal()}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_6px_18px_rgba(12,7,3,0.6),inset_0_1px_0_rgba(254,243,199,0.2)] text-[#fef3c7] backdrop-blur-sm hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
            >
              <span className="text-[11px] font-bold text-[#fde68a] whitespace-nowrap">
                🌾 {nearbyFarmPlotHud.shortName}
              </span>
              <span className="text-[#a8865d] text-[10px]">•</span>
              <span
                className={`text-[11px] font-semibold truncate max-w-[130px] sm:max-w-[190px] ${
                  nearbyFarmPlotHud.isMine
                    ? 'text-emerald-300'
                    : nearbyFarmPlotHud.isOwned
                    ? 'text-sky-300'
                    : 'text-amber-200'
                }`}
              >
                {nearbyFarmPlotHud.isMine
                  ? '🏡 သင့်မြေ'
                  : nearbyFarmPlotHud.isOwned
                  ? nearbyFarmPlotHud.ownerName || 'ပိုင်ရှင်ရှိပြီး'
                  : nearbyFarmPlotHud.purchaseLocked
                  ? '🔒 မကြာမီဖွင့်မည်'
                  : `🪙 ${nearbyFarmPlotHud.purchasePrice.toLocaleString()}`}
              </span>
              {nearbyFarmPlotHud.readyCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-200 whitespace-nowrap">
                  ✨ {nearbyFarmPlotHud.readyCount}
                </span>
              ) : nearbyFarmPlotHud.dryCount > 0 ? (
                <span className="px-1.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/45 text-[10px] font-bold text-sky-200 whitespace-nowrap">
                  💧 {nearbyFarmPlotHud.dryCount}
                </span>
              ) : nearbyFarmPlotHud.isWateredToday ? (
                <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-bold text-emerald-200 whitespace-nowrap">
                  {nearbyFarmPlotHud.wateredByRain ? '🌧️ စို' : '💧 စို'}
                </span>
              ) : null}
            </button>
          </div>
        )}

      {/* 2E. Cozy House Interior HUD (Room header, exit, privacy toggle, furniture bag & non-blocking placement/selection cards) */}
      {activeHouseInterior && gameManagerRef.current && (
        <HouseInteriorHUD
          interior={activeHouseInterior}
          isOwner={isHouseInteriorOwner}
          indoorPlayerCount={
            1 +
            onlinePlayers.filter(
              (p) => p.interiorHouseId === activeHouseInterior.houseId
            ).length
          }
          inventorySlots={gameManagerRef.current.inventorySystem.slots}
          inventoryVersion={inventoryVersion}
          buildStatus={interiorBuildStatus}
          selectedFurniture={selectedInteriorFurniture}
          isTouchMode={isTouchMode}
          isOverlayOpen={isAnyOverlayOpen || isChatOpen}
          isHudExpanded={isHudExpanded}
          isContextualHudVisible={isContextualHudVisible}
          playerScreenAnchor={playerScreenAnchor || lastStablePlayerAnchorRef.current}
          targetTileScreenAnchor={buildTargetScreenAnchor}
          onExitHouse={() => gameManagerRef.current?.exitHouse()}
          onChangePrivacy={(privacy) =>
            gameManagerRef.current?.setHousePrivacy(activeHouseInterior.houseId, privacy)
          }
          onStartPlaceFurniture={(ftype) =>
            gameManagerRef.current?.startInteriorFurnitureBuild(ftype)
          }
          onCancelBuild={() => gameManagerRef.current?.startInteriorFurnitureBuild(null)}
          onRotateBuild={() => gameManagerRef.current?.rotateInteriorFurniture()}
          onConfirmBuild={() => gameManagerRef.current?.confirmInteriorFurniture()}
          onUnpinBuild={() => gameManagerRef.current?.unpinInteriorFurniture()}
          onMoveSelected={() => gameManagerRef.current?.moveSelectedInteriorFurniture()}
          onRotateSelected={() => gameManagerRef.current?.rotateSelectedInteriorFurniture()}
          onRemoveSelected={() => gameManagerRef.current?.removeSelectedInteriorFurniture()}
          onCloseSelected={() => gameManagerRef.current?.selectInteriorFurniture(null)}
        />
      )}

      {/* 3. Context-sensitive Action Prompt, Zone Entry Toast & Fishing Timing HUD */}
      <ActionPromptHUD
        prompt={interactionPrompt}
        onTrigger={handleTriggerAction}
        onManageBuilding={(buildingId) => {
          gameManagerRef.current?.openManageForBuilding(buildingId);
        }}
        isTouchMode={isTouchMode}
        tutorialCompleted={tutorialCompleted}
        onDismissTutorial={handleDismissTutorial}
        isBuildMode={isBuildActive}
        isOverlayOpen={isAnyOverlayOpen || isChatOpen}
        isInsideHouse={Boolean(activeHouseInterior)}
        isHudExpanded={isHudExpanded}
        isContextualHudVisible={isContextualHudVisible}
        hasActiveWaterPrompt={shouldShowWaterPrompt}
        playerScreenAnchor={playerScreenAnchor}
        enteredZoneBanner={enteredZoneBanner}
        fishingState={fishingHudState}
        onCatchFishing={() => gameManagerRef.current?.triggerFishingCatch()}
        onCancelFishing={() => gameManagerRef.current?.cancelFishing()}
        merchantGuide={merchantGuide}
        onDismissMerchantGuide={() => gameManagerRef.current?.worldScene?.dismissMerchantGuide()}
      />

      {/* 4. Mobile Virtual Joystick, Jump & Touch [E] Controls */}
      <MobileControls
        onJoystickMove={handleJoystickMove}
        onInteract={handleTriggerAction}
        onJump={handleTriggerJump}
        hasNearbyInteraction={Boolean(interactionPrompt || fishingHudState?.active)}
        isBuildMode={isBuildActive}
        isModalOpen={isAnyOverlayOpen}
      />

      {/* 4B. Dedicated Own Player Profile Panel */}
      {activeModal === 'profile' && gameManagerRef.current && (
        <PlayerProfileModal
          playerProfile={playerProfile}
          progression={progressionState}
          userId={user?.uid}
          coins={coins}
          connectionStatus={connectionStatus}
          ownedFarmPlotsCount={
            Object.values(farmPlotOwners).filter((o) => o.ownerId === user?.uid).length
          }
          placedBuildings={gameManagerRef.current.buildingSystem.buildings}
          lastNameChangedAt={
            profile?.lastNameChangedAt ??
            gameState?.player?.lastNameChangedAt ??
            playerProfile.lastNameChangedAt ??
            null
          }
          onNameUpdated={handleNameUpdated}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 4C. Public Remote Player Profile Panel (Opened when clicking/tapping another player) */}
      {selectedPublicTarget && (() => {
        const isTargetInLivePresence = onlinePlayers.some(
          (p) => p.id === selectedPublicTarget.targetId
        );
        const voiceUiState = resolvePublicProfileVoiceCallState({
          currentUserId: user?.uid,
          targetUserId: selectedPublicTarget.targetId,
          connectionStatus,
          isTargetInLivePresence,
          publicProfile: publicProfileData,
          voiceCallPhase: voiceCallState.phase,
        });
        return (
          <PublicPlayerProfileModal
            targetName={selectedPublicTarget.fallbackName}
            targetGender={selectedPublicTarget.fallbackGender}
            fallbackLevel={selectedPublicTarget.fallbackLevel}
            fallbackClothing={selectedPublicTarget.fallbackClothing}
            fallbackTitle={selectedPublicTarget.fallbackTitle}
            profile={publicProfileData}
            isLoading={publicProfileLoading}
            error={publicProfileError}
            resolvedStatusBadge={voiceUiState.statusBadge}
            shouldShowVoiceCall={voiceUiState.shouldShowButton}
            canStartVoiceCall={voiceUiState.canStartVoiceCall}
            voiceCallButtonLabel={voiceUiState.buttonLabel}
            voiceCallDisabledReason={voiceUiState.disabledReason}
            onStartVoiceCall={() => {
              if (!voiceUiState.canStartVoiceCall) return;
              const initiated = voiceCallManagerRef.current?.invitePlayer({
                uid: selectedPublicTarget.targetId,
                name: publicProfileData?.displayName || selectedPublicTarget.fallbackName,
                gender: publicProfileData?.gender || selectedPublicTarget.fallbackGender,
                equippedClothing:
                  publicProfileData?.equippedClothing || selectedPublicTarget.fallbackClothing,
              });
              if (initiated) {
                closePublicProfile();
              }
            }}
            onRetry={() => {
              void loadPublicProfile(selectedPublicTarget.targetId);
            }}
            onClose={closePublicProfile}
          />
        );
      })()}

      {/* 5. Inventory Modal */}
      {activeModal === 'inventory' && gameManagerRef.current && (
        <InventoryModal
          inventory={gameManagerRef.current.inventorySystem}
          onClose={() => setActiveModal(null)}
          onSelectBuilding={handleSelectBuildingPiece}
          onSelectSeed={(seedItemId) => {
            setActiveModal(null);
            gameManagerRef.current?.setPlantingSeed(seedItemId);
          }}
          isOnlineInventoryAvailable={connectionStatus === 'connected' && economyLedgersVerified}
          onDiscardItem={(itemId, quantity) =>
            gameManagerRef.current!.discardItem(itemId, quantity)
          }
          playerGender={playerProfile.gender}
          faceShape={playerProfile.faceShape}
          hairStyle={playerProfile.hairStyle}
          hairColor={playerProfile.hairColor}
          skinTone={playerProfile.skinTone}
          ownedClothing={playerProfile.ownedClothing || []}
          equippedClothing={(playerProfile.equippedClothing || {}) as EquippedClothingState}
          onEquipClothing={(itemId) => gameManagerRef.current!.equipClothing(itemId)}
          onUnequipClothing={(slot: ClothingEquipmentSlot) =>
            gameManagerRef.current!.unequipClothing(slot)
          }
          onUnequipAllClothing={() => gameManagerRef.current!.unequipAllClothing()}
        />
      )}

      {/* 6. Dedicated Food & Cooking Modal */}
      {activeModal === 'food' && gameManagerRef.current && (
        <FoodCraftingModal
          craftingSystem={gameManagerRef.current.craftingSystem}
          inventory={gameManagerRef.current.inventorySystem}
          isNearCampfire={gameManagerRef.current.worldScene?.isNearCampfire ?? false}
          onCraftRecipe={(recipeId) => gameManagerRef.current!.craftRecipe(recipeId)}
          onPlaceCampfire={() => handleSelectBuildingPiece('campfire')}
          onOpenShopDirectory={() => setActiveModal('shop_info')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 7. Merchant General Store Modal (Accessible ONLY when near shop NPC/counter) */}
      {activeModal === 'shop' && gameManagerRef.current && gameManagerRef.current.worldScene?.isNearShop && (
        <ShopModal
          key={`shop-${shopInitialCategory}`}
          shopMode="town_center"
          inventory={gameManagerRef.current.inventorySystem}
          initialCategory={shopInitialCategory}
          isOnlineShopAvailable={connectionStatus === 'connected' && economyLedgersVerified}
          onExecuteTrade={(action, itemId, quantity, shopSource) =>
            gameManagerRef.current!.executeShopItemTrade(action, itemId, quantity, shopSource)
          }
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 7A-NPC. Farmer NPC Seed Shop (Accessible ONLY near Farmer Thomas at 39,90) */}
      {activeModal === 'farmer_shop' &&
        gameManagerRef.current &&
        gameManagerRef.current.worldScene?.isNearFarmerNpc && (
          <ShopModal
            key="farmer-npc-shop"
            shopMode="farmer_npc"
            inventory={gameManagerRef.current.inventorySystem}
            initialCategory="seeds"
            isOnlineShopAvailable={connectionStatus === 'connected' && economyLedgersVerified}
            onExecuteTrade={(action, itemId, quantity, shopSource) =>
              gameManagerRef.current!.executeShopItemTrade(action, itemId, quantity, shopSource)
            }
            onClose={() => setActiveModal(null)}
          />
        )}

      {/* 7A. Standalone Read-Only Shop Directory Modal */}
      {activeModal === 'shop_info' && gameManagerRef.current && (
        <ShopModal
          shopMode="town_center"
          inventory={gameManagerRef.current.inventorySystem}
          isOnlineShopAvailable={false}
          initialTab="info"
          infoOnly
          onExecuteTrade={(action, itemId, quantity, shopSource) =>
            gameManagerRef.current!.executeShopItemTrade(action, itemId, quantity, shopSource)
          }
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 7B. Aunty Gyi Clothing Boutique (Accessible ONLY near Aunty Gyi) */}
      {activeModal === 'clothing_shop' &&
        gameManagerRef.current &&
        gameManagerRef.current.worldScene?.isNearClothingShop && (
          <ClothingShopModal
            coins={coins}
            gender={playerProfile.gender}
            faceShape={playerProfile.faceShape}
            hairStyle={playerProfile.hairStyle}
            hairColor={playerProfile.hairColor}
            skinTone={playerProfile.skinTone}
            ownedClothing={playerProfile.ownedClothing || []}
            equippedClothing={(playerProfile.equippedClothing || {}) as EquippedClothingState}
            isOnlineShopAvailable={connectionStatus === 'connected' && economyLedgersVerified}
            onBuy={(itemId) => gameManagerRef.current!.buyClothing(itemId)}
            onEquip={(itemId) => gameManagerRef.current!.equipClothing(itemId)}
            onUnequip={(slot: ClothingEquipmentSlot) =>
              gameManagerRef.current!.unequipClothing(slot)
            }
            onUnequipAll={() => gameManagerRef.current!.unequipAllClothing()}
            onClose={() => setActiveModal(null)}
          />
        )}

      {/* 8. Modular Building Construction & Crafting Menu */}
      {activeModal === 'building' && gameManagerRef.current && (
        <BuildMenuModal
          key={buildMenuCategory}
          buildingSystem={gameManagerRef.current.buildingSystem}
          craftingSystem={gameManagerRef.current.craftingSystem}
          inventory={gameManagerRef.current.inventorySystem}
          isNearWorkbench={gameManagerRef.current.worldScene?.isNearCraftStation ?? true}
          initialCategory={buildMenuCategory}
          onSelectPiece={handleSelectBuildingPiece}
          onCraftRecipe={(recipeId) => gameManagerRef.current!.craftRecipe(recipeId)}
          onGuideToCraftStation={() => {
            gameManagerRef.current?.worldScene?.showCraftingStationGuide();
          }}
          onOpenShopDirectory={() => setActiveModal('shop_info')}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 9. World Radar Map (120x120 Live Canvas with Zoom & Pan) */}
      {activeModal === 'map' && gameManagerRef.current && (
        <WorldMapModal
          playerCoords={playerCoords}
          currentZone={currentZone}
          mapSystem={gameManagerRef.current.mapSystem}
          placedBuildings={gameManagerRef.current.buildingSystem.buildings}
          farmPlotOwners={farmPlotOwners}
          landParcels={landParcels}
          ranchPlots={ranchPlots}
          currentUserId={user?.uid}
          resourceNodes={gameManagerRef.current.resourceSystem.nodes}
          onlinePlayers={onlinePlayers}
          onClose={() => setActiveModal(null)}
        />
      )}

      {/* 10. Storage Chest Modal */}
      {activeModal === 'storage' && selectedStorageBuilding && gameManagerRef.current && (
        <StorageBoxModal
          building={selectedStorageBuilding}
          inventory={gameManagerRef.current.inventorySystem}
          onTransferItem={async (direction, itemId, quantity) => {
            const res = await gameManagerRef.current!.transferStorageItem(
              selectedStorageBuilding,
              direction,
              itemId,
              quantity
            );
            if (res.ok && res.storage) {
              setSelectedStorageBuilding((prev) =>
                prev ? { ...prev, storage: res.storage } : prev
              );
            }
            return res;
          }}
          onStorageChanged={() => {
            gameManagerRef.current?.saveCurrentState(false);
          }}
          onClose={() => {
            setActiveModal(null);
            setSelectedStorageBuilding(null);
            gameManagerRef.current?.saveCurrentState(true);
          }}
        />
      )}

      {/* 11. Settings & Guide Modal */}
      {activeModal === 'settings' && gameManagerRef.current && (
        <SettingsModal
          playerProfile={playerProfile}
          onClose={() => setActiveModal(null)}
          onSave={() => {
            if (gameManagerRef.current) {
              return gameManagerRef.current.saveCurrentState(true);
            }
            return retryCloudSave();
          }}
          onReset={handleResetGame}
          weatherEffectsEnabled={weatherEffectsEnabled}
          onToggleWeatherEffects={(enabled) => {
            setWeatherEffectsEnabled(enabled);
            gameManagerRef.current?.setWeatherEffectsEnabled(enabled);
          }}
          graphicsQualityPreference={graphicsQualityPref}
          activeGraphicsLevel={activeGraphicsLevel}
          isMobileGraphicsDevice={gameManagerRef.current.graphicsController.isMobileDevice()}
          onChangeGraphicsQuality={(nextPref) => {
            const profile = gameManagerRef.current?.setGraphicsQualityPreference(nextPref);
            setGraphicsQualityPref(nextPref);
            if (profile) {
              setActiveGraphicsLevel(profile.level);
            }
          }}
          onUpdateVoicePrivacy={(nextPrivacy) => {
            const clean = gameManagerRef.current?.updateVoicePrivacy(nextPrivacy);
            if (clean) {
              setPlayerProfile((prev) => ({
                ...prev,
                voicePrivacy: clean,
              }));
            }
          }}
        />
      )}

      {/* 11A. Owner-Only Admin Panel Modal */}
      {activeModal === 'admin' && isVerifiedOwner && (
        <AdminPanelModal
          onClose={() => setActiveModal(null)}
          connectionStatus={connectionStatus}
          onAnnouncementChanged={(ann) => {
            setActiveAnnouncement(ann);
            if (!ann) {
              setDismissedAnnouncementId(null);
            }
          }}
        />
      )}

      {/* 11A-2. 7-Day Daily Login Reward Modal (Compact Wood/Parchment, disappears after Day 7 completion) */}
      {activeModal === 'daily_reward' && dailyRewardState && !dailyRewardState.isCompleted && (
        <DailyRewardModal
          state={dailyRewardState}
          coins={coins}
          isClaiming={isClaimingDailyReward}
          feedback={dailyRewardFeedback}
          onClaim={handleClaimDailyReward}
          onClose={() => {
            setActiveModal(null);
            setDailyRewardFeedback(null);
          }}
        />
      )}

      {/* 11A-3. Daily Tasks Modal (Server-authoritative 3 Daily Tasks with EXP & 200 Gold) */}
      {activeModal === 'daily_tasks' && (
        <DailyTasksModal
          tasksState={
            dailyTasksState ??
            buildEmptyDailyTasksClientState(Date.now(), progressionState.isLevelCap)
          }
          progression={progressionState}
          coins={coins}
          claimingTaskId={claimingDailyTaskId}
          feedback={dailyTasksFeedback}
          onClaimTask={handleClaimDailyTask}
          onClose={() => {
            setActiveModal(null);
            setDailyTasksFeedback(null);
          }}
        />
      )}

      {/* 11B. Compact Non-Blocking Action / Notice Toast (hidden whenever a modal or chat is open) */}
      {placementNotice && !isAnyOverlayOpen && !isChatOpen && (
        <div
          className={`fixed ${
            activeHouseInterior
              ? isBuildActive || !isHudExpanded
                ? 'top-[102px] sm:top-[114px]'
                : 'top-[156px] sm:top-[114px]'
              : 'top-[108px] sm:top-[76px]'
          } left-1/2 -translate-x-1/2 z-40 w-fit max-w-[min(88vw,340px)] pointer-events-none`}
        >
          <div
            className={`rc-toast-enter px-3 py-1.5 rounded-xl border text-[11px] font-semibold shadow-xl text-center backdrop-blur-md leading-snug ${
              placementNotice.tone === 'error'
                ? 'bg-rose-950/94 border-rose-500/65 text-rose-100'
                : placementNotice.tone === 'warning'
                ? 'bg-amber-950/94 border-amber-500/65 text-amber-100'
                : placementNotice.tone === 'success'
                ? 'bg-emerald-950/92 border-emerald-500/60 text-emerald-100'
                : 'bg-[#2b1d10]/94 border-[#c49a6c]/65 text-[#fef3c7]'
            }`}
          >
            {placementNotice.message}
          </div>
        </div>
      )}

      {/* 12. Building Placement HUD (Ghost Preview, Fence Rotation & Position Confirmation) */}
      {placementStatus && placementStatus.active && placementStatus.buildingType && !isAnyOverlayOpen && (
        <BuildingPlacementHUD
          buildingType={placementStatus.buildingType}
          isMoving={placementStatus.isMoving}
          tileX={placementStatus.tileX}
          tileY={placementStatus.tileY}
          rotation={placementStatus.rotation}
          valid={placementStatus.valid}
          reason={placementStatus.reason}
          stockLabel={placementStatus.stockLabel}
          comboHint={placementStatus.comboHint}
          playerScreenAnchor={playerScreenAnchor}
          targetTileScreenAnchor={buildTargetScreenAnchor}
          isTouchMode={isTouchMode}
          ownedBuildingAtTile={placementStatus.ownedBuildingAtTile}
          isPinned={placementStatus.isPinned}
          onUnpin={() => {
            gameManagerRef.current?.unpinBuildPlacement();
          }}
          onManageExisting={(building) => {
            handleCancelBuildMode();
            setSelectedManageBuilding(building);
          }}
          onRotate={handleRotateBuildPreview}
          onConfirm={() => {
            gameManagerRef.current?.confirmBuildPlacement();
          }}
          onCancel={handleCancelBuildMode}
        />
      )}

      {/* 12B. Active Seed Planting Mode HUD Banner */}
      {activeSeedItemId &&
        !activeModal &&
        !selectedManageBuilding &&
        !selectedFarmPlot &&
        !selectedLandParcel &&
        !selectedRanchPlot &&
        !managingRanchPlot &&
        !selectedLivestockMerchant &&
        !isWaterConfirmOpen &&
        gameManagerRef.current && (() => {
          const seedSpec = getCropBySeedItemId(activeSeedItemId);
          const seedQty = gameManagerRef.current!.inventorySystem.getItemCount(activeSeedItemId);
          return (
            <div
              className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 max-w-md w-[92%] pointer-events-auto"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className={`${UI_THEME.hudPill} border-emerald-500/55 px-3.5 py-2 flex items-center justify-between gap-2.5`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center text-lg shrink-0">
                    {seedSpec?.cropIcon || '🌱'}
                  </div>
                  <div className="min-w-0 leading-snug">
                    <div className="text-xs font-bold text-emerald-200 truncate">
                      စိုက်ပျိုးနေသည်: {seedSpec?.seedNameMy || activeSeedItemId} (x{seedQty})
                    </div>
                    <div className="text-[11px] text-[#c7beae] truncate">
                      သင့်မြေကွက်ပေါ်နှိပ်၍ စိုက်ပါ သို့မဟုတ် [E] နှိပ်ပါ
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => gameManagerRef.current?.setPlantingSeed(null)}
                  className="px-3 py-1.5 min-h-[38px] rounded-lg bg-[#27221b] hover:bg-rose-950/60 border border-[#453c30] hover:border-rose-500/45 text-xs font-bold text-stone-100 shrink-0 cursor-pointer"
                >
                  ပိတ်မည်
                </button>
              </div>
            </div>
          );
        })()}

      {/* 12B-2. Step 71 Compact Wood/Parchment Contextual RPG Watering Prompt near Player */}
      {shouldShowWaterPrompt &&
        nearbyWaterPrompt &&
        (() => {
          const layout = computeContextualWaterPromptAnchor(playerWaterAnchor, {
            isMobile: isTouchMode,
          });
          const hasWater = nearbyWaterPrompt.availableWater > 0;
          const promptKey = `${nearbyWaterPrompt.plotId}:${hasWater ? 'w' : 'e'}`;
          const targetWaterCount = Math.min(nearbyWaterPrompt.dryCount, nearbyWaterPrompt.availableWater);
          return (
            <div
              style={{
                left: `${layout.left}px`,
                top: `${layout.top}px`,
                width: `${layout.maxWidth}px`,
              }}
              className="fixed z-20 pointer-events-auto transition-[left,top] duration-150 ease-out"
              onTouchStart={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="rc-toast-enter relative rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 via-[#312012]/95 to-[#24160b]/95 shadow-[0_8px_22px_rgba(12,7,3,0.68),inset_0_1px_0_rgba(254,243,199,0.22)] px-2.5 py-2 text-[#fef3c7] backdrop-blur-sm">
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-[#22150a]/90 border border-[#b08350]/55 flex items-center justify-center text-sky-300 shrink-0 shadow-inner">
                      <Droplets size={13} />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <div className="text-[11px] font-bold text-[#fef3c7] truncate">
                        {hasWater
                          ? nearbyWaterPrompt.isOwner
                            ? 'ရေလောင်းမည်လား?'
                            : '💧 ရေလောင်းကူညီမည်လား?'
                          : 'ရေခပ်ရန်လိုသည်'}
                      </div>
                      <div className="text-[10px] text-[#e6d2b5] font-mono tabular-nums truncate">
                        {nearbyWaterPrompt.isOwner
                          ? nearbyWaterPrompt.plotLabel
                          : nearbyWaterPrompt.ownerName}{' '}
                        · {nearbyWaterPrompt.dryCount}ကွက် · 💧{nearbyWaterPrompt.availableWater}/{nearbyWaterPrompt.maxWater}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="ပိတ်မည်"
                    onClick={() => setDismissedWaterPromptKey(promptKey)}
                    className="w-5 h-5 rounded-md flex items-center justify-center text-[#d6be9b] hover:text-white hover:bg-[#4e341e] shrink-0 cursor-pointer"
                  >
                    <X size={11} />
                  </button>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  {hasWater ? (
                    <button
                      type="button"
                      onClick={() =>
                        gameManagerRef.current?.setSelectiveWateringMode(true, nearbyWaterPrompt.plotId)
                      }
                      className="w-full px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-bold bg-gradient-to-b from-[#d99b38] to-[#b2741b] hover:from-[#e4aa49] hover:to-[#c28121] text-[#1d1105] border border-[#fde68a]/55 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>
                        {nearbyWaterPrompt.isOwner
                          ? `💧 ရွေးလောင်း (${targetWaterCount})`
                          : `💧 ရေလောင်းကူညီရန် (${targetWaterCount})`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => gameManagerRef.current?.guideToWaterWell()}
                      className="w-full px-2.5 py-1.5 min-h-[32px] rounded-lg text-[11px] font-bold bg-[#4e331c]/95 hover:bg-[#5f3f23] text-[#fde68a] border border-[#c49a6c]/50 shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>💧 ရေတွင်းသို့ လမ်းညွှန်</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

      {/* 12C. Selective Crop Watering Mode Compact Wood/Parchment HUD Bar */}
      {selectiveWateringState?.active && !isAnyOverlayOpen && !isBuildActive && (
        <div
          className="fixed top-14 sm:top-16 left-1/2 -translate-x-1/2 z-30 max-w-md w-[90%] sm:w-auto pointer-events-auto"
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="rounded-xl border border-[#c49a6c]/65 bg-gradient-to-b from-[#3d2817]/95 to-[#24160b]/95 px-3 py-2 shadow-xl flex items-center justify-between gap-2.5 text-[#fef3c7] backdrop-blur-sm">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#22150a]/90 border border-[#b08350]/55 flex items-center justify-center text-sky-300 shrink-0">
                <Droplets size={14} />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-bold text-[#fef3c7] truncate font-mono tabular-nums">
                  💧 {selectiveWateringState.currentWater}/{selectiveWateringState.maxCapacity} · ရွေးပြီး {selectiveWateringState.selectedCount}
                </div>
                <div className="text-[10px] text-[#e6d2b5] truncate">
                  {selectiveWateringState.currentWater <= 0
                    ? 'ရေတွင်း (35, 87) မှ ရေခပ်ပါ'
                    : 'သီးနှံကွက်များကို နှိပ်၍ ရွေးပါ'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={selectiveWateringState.selectedCount <= 0}
                onClick={() => {
                  setWaterBatchFeedback(null);
                  setIsWaterConfirmOpen(true);
                }}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold whitespace-nowrap ${
                  selectiveWateringState.selectedCount > 0
                    ? 'bg-gradient-to-b from-[#d99b38] to-[#b2741b] hover:from-[#e4aa49] hover:to-[#c28121] text-[#1d1105] border border-[#fde68a]/55 shadow-sm active:scale-95 cursor-pointer'
                    : UI_THEME.disabledBtn
                }`}
              >
                💧 လောင်း ({selectiveWateringState.selectedCount})
              </button>
              <button
                type="button"
                onClick={() => gameManagerRef.current?.setSelectiveWateringMode(false)}
                className="px-2.5 py-1.5 min-h-[34px] rounded-lg bg-[#2b1b0e] hover:bg-rose-950/70 border border-[#8e6a45]/55 hover:border-rose-500/50 text-[11px] font-bold text-[#fef3c7] whitespace-nowrap cursor-pointer"
              >
                ပိတ်
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 12D. Selective Watering Confirmation Modal */}
      {isWaterConfirmOpen && selectiveWateringState && (
        <div
          className={UI_THEME.backdrop}
          onClick={() => {
            if (!isWaterBatchSubmitting) {
              setIsWaterConfirmOpen(false);
              setWaterBatchFeedback(null);
            }
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`${UI_THEME.panel} max-w-md p-5 sm:p-6 space-y-4`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-cyan-950/75 border border-cyan-500/45 flex items-center justify-center text-cyan-300 shrink-0">
                  <Droplets size={20} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white leading-snug">
                    💧 ရွေးချယ်ရေလောင်းမှု အတည်ပြုရန်
                  </h2>
                  <p className="text-xs text-[#b7ad9d] leading-snug">
                    အောက်ပါ ရေပမာဏနှင့် သီးနှံကွက်များကို စစ်ဆေးပါ
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isWaterBatchSubmitting}
                onClick={() => {
                  setIsWaterConfirmOpen(false);
                  setWaterBatchFeedback(null);
                }}
                aria-label="ပိတ်မည်"
                className={UI_THEME.closeBtn}
              >
                <X size={18} />
              </button>
            </div>

            <div className={`${UI_THEME.subCard} p-3.5 space-y-2 text-xs`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#c7beae]">ရေလောင်းနိုင်သော ပမာဏ</span>
                <span className="font-mono font-bold text-stone-100 tabular-nums">
                  {selectiveWateringState.maxCapacity} ကွက်
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#c7beae]">စိုက်ထားသော သီးနှံ</span>
                <span className="font-mono font-bold text-emerald-300 tabular-nums">
                  {selectiveWateringState.plantedCount} ကွက်
                </span>
              </div>
              <div className="pt-2 border-t border-[#342d24] flex items-center justify-between gap-2">
                <span className="text-[#c7beae]">ရေလောင်းမည့် မြေကွက်</span>
                <span className="font-mono font-bold text-cyan-200 tabular-nums">
                  {selectiveWateringState.selectedCount} ကွက်
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#c7beae]">အသုံးပြုမည့်ရေ</span>
                <span className="font-mono font-bold text-sky-300 tabular-nums">
                  {selectiveWateringState.selectedCount} ယူနစ်
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#c7beae]">ကျန်ရှိမည့်ရေ</span>
                <span className="font-mono font-bold text-amber-200 tabular-nums">
                  {selectiveWateringState.remainingAfter} ယူနစ်
                </span>
              </div>
            </div>

            {waterBatchFeedback && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/45 text-xs font-semibold text-rose-200 leading-snug">
                {waterBatchFeedback}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isWaterBatchSubmitting}
                onClick={() => {
                  setIsWaterConfirmOpen(false);
                  setWaterBatchFeedback(null);
                }}
                className="px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold bg-[#27221b] hover:bg-[#352d24] border border-[#463c2f] text-stone-200 transition cursor-pointer"
              >
                မလုပ်တော့ပါ
              </button>
              <button
                type="button"
                disabled={isWaterBatchSubmitting || selectiveWateringState.selectedCount <= 0}
                onClick={async () => {
                  if (!gameManagerRef.current || isWaterBatchSubmitting) return;
                  setIsWaterBatchSubmitting(true);
                  setWaterBatchFeedback(null);
                  try {
                    const res = await gameManagerRef.current.submitSelectiveWateringBatch();
                    if (res.ok) {
                      setIsWaterConfirmOpen(false);
                    } else {
                      setWaterBatchFeedback(res.reason || 'ရေလောင်းမှု မအောင်မြင်ပါ');
                    }
                  } finally {
                    setIsWaterBatchSubmitting(false);
                  }
                }}
                className={`px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 ${
                  !isWaterBatchSubmitting && selectiveWateringState.selectedCount > 0
                    ? 'bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-500 hover:to-cyan-500 text-white border border-sky-400/45 shadow-lg transition active:scale-[0.98] cursor-pointer'
                    : UI_THEME.disabledBtn
                }`}
              >
                {isWaterBatchSubmitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>ရေလောင်းနေသည်...</span>
                  </>
                ) : (
                  <span>💧 ရေလောင်းမည်</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 13. Building Management Modal (Move / Demolish & Refund / Open Storage / Open Mailbox / Enter House) */}
      {selectedManageBuilding && (
        <BuildingManageModal
          building={selectedManageBuilding}
          playerScreenAnchor={playerScreenAnchor || lastStablePlayerAnchorRef.current}
          isTouchMode={isTouchMode}
          onMove={(b) => {
            setSelectedManageBuilding(null);
            setActiveBuildingPiece(b.type);
            gameManagerRef.current?.setBuildMode(b.type, b.id);
          }}
          onDemolish={(b) => {
            gameManagerRef.current?.dismantleBuilding(b.id);
            setSelectedManageBuilding(null);
          }}
          onOpenStorage={(b) => {
            setSelectedManageBuilding(null);
            setSelectedStorageBuilding(b);
            setActiveModal('storage');
          }}
          onOpenMailbox={(b) => {
            setSelectedManageBuilding(null);
            setSelectedMailboxBuilding(b);
          }}
          unclaimedMailboxCount={unclaimedMailboxCount}
          onToggleGate={(b) => {
            gameManagerRef.current?.toggleGate(b.id);
          }}
          onEnterHouse={(b) => {
            setSelectedManageBuilding(null);
            gameManagerRef.current?.enterHouse(b);
          }}
          housePrivacy={housePrivacyById[selectedManageBuilding.id] ?? 'owner_only'}
          onChangeHousePrivacy={(b, privacy) => {
            gameManagerRef.current?.setHousePrivacy(b.id, privacy);
          }}
          onClose={() => setSelectedManageBuilding(null)}
        />
      )}

      {/* 13B. Personal Wooden Mailbox (Owner Inbox / Visitor Send Gift) */}
      {selectedMailboxBuilding && gameManagerRef.current && (() => {
        const isMailboxOwner = gameManagerRef.current.buildingSystem.isPersonalBuilding(
          selectedMailboxBuilding,
          user?.uid,
          playerProfile.name
        );
        return (
          <MailboxModal
            building={selectedMailboxBuilding}
            isOwner={isMailboxOwner}
            isConnected={connectionStatus === 'connected'}
            inventorySlots={gameManagerRef.current.inventorySystem.slots}
            gameManager={gameManagerRef.current}
            onManageBuilding={
              isMailboxOwner
                ? (b) => {
                    setSelectedMailboxBuilding(null);
                    setSelectedManageBuilding(b);
                  }
                : undefined
            }
            onClose={() => setSelectedMailboxBuilding(null)}
          />
        );
      })()}

      {/* 13C. Live Mailbox Gift Arrival Toast */}
      {mailboxToast && !isAnyOverlayOpen && !isChatOpen && (
        <div
          className={`fixed ${
            activeHouseInterior ? 'top-[116px] sm:top-[118px]' : 'top-20'
          } right-3 sm:right-5 z-40 max-w-xs w-[calc(100vw-1.5rem)] pointer-events-auto`}
          onTouchStart={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="rc-toast-enter rounded-xl border border-amber-500/55 bg-[#221a12]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/45 flex items-center justify-center text-amber-300 shrink-0 mt-0.5">
              <Mail size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-amber-200 leading-snug">
                {mailboxToast.title}
              </div>
              {mailboxToast.subtitle && (
                <div className="text-[11px] text-[#d6cab7] leading-snug mt-0.5">
                  {mailboxToast.subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMailboxToast(null)}
              aria-label="ပိတ်မည်"
              className="p-1 rounded-md text-[#b7ad9d] hover:text-white hover:bg-[#382b1d] transition cursor-pointer shrink-0"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* 14. Farming Plot Ownership & Gold Purchase Modal */}
      {selectedFarmPlot && gameManagerRef.current && (() => {
        const plotCrops = Object.values(farmCropTiles).filter(
          (c) => c.plotId === selectedFarmPlot.id
        );
        const cropSummary = {
          plantedCount: plotCrops.length,
          dryCount: plotCrops.filter((c) => c.stage < 4 && !c.wateredToday).length,
          readyCount: plotCrops.filter((c) => c.stage >= 4).length,
        };
        return (
          <FarmPlotPurchaseModal
            plot={selectedFarmPlot}
            owner={farmPlotOwners[selectedFarmPlot.id]}
            waterState={farmPlotWaterState[selectedFarmPlot.id]}
            currentRainDayKey={atmosphereState?.rainDayKey}
            weather={atmosphereState?.weather}
            currentUserId={user?.uid}
            playerCoins={coins}
            connectionStatus={connectionStatus}
            cropSummary={cropSummary}
            playerWaterState={waterState}
            onEnterSelectiveWatering={() => {
              const targetPlotId = selectedFarmPlot.id;
              setSelectedFarmPlot(null);
              gameManagerRef.current?.setSelectiveWateringMode(true, targetPlotId);
            }}
            onPurchase={(plotId) => gameManagerRef.current!.purchaseFarmPlot(plotId)}
            onWaterPlot={(plotId) => gameManagerRef.current!.waterFarmPlot(plotId)}
            onBuildFence={() => {
              setSelectedFarmPlot(null);
              handleSelectBuildingPiece('fence_wood');
            }}
            onOpenBagForSeeds={() => {
              setSelectedFarmPlot(null);
              setActiveModal('inventory');
            }}
            onClose={() => setSelectedFarmPlot(null)}
          />
        );
      })()}

      {/* 15. Homestead Land Ownership & Gold Purchase Modal */}
      {selectedLandParcel && gameManagerRef.current && (
        <LandParcelModal
          parcel={selectedLandParcel}
          owner={landParcels[selectedLandParcel.id]}
          currentUserId={user?.uid}
          playerCoins={coins}
          connectionStatus={connectionStatus}
          onPurchase={(parcelId) => gameManagerRef.current!.buyLandParcel(parcelId)}
          onOpenBuildMenu={() => {
            setSelectedLandParcel(null);
            setActiveModal('building');
          }}
          onClose={() => setSelectedLandParcel(null)}
        />
      )}

      {/* 16. Step 86: Northern Ranch Zone Land Ownership & Gold Purchase Modal */}
      {selectedRanchPlot && gameManagerRef.current && (
        <RanchPlotModal
          plot={selectedRanchPlot}
          owner={ranchPlots[selectedRanchPlot.id]}
          currentUserId={user?.uid}
          playerCoins={coins}
          connectionStatus={connectionStatus}
          onPurchase={(plotId, txId) => gameManagerRef.current!.buyRanchPlot(plotId, txId)}
          onManageRanch={(plot) => {
            setSelectedRanchPlot(null);
            setManagingRanchPlot(plot);
          }}
          onClose={() => setSelectedRanchPlot(null)}
        />
      )}

      {/* 16B. Step 88 & 89: Ranch Building, Feeding, Growth & Breeding Management Modal */}
      {managingRanchPlot && gameManagerRef.current && (
        <RanchManagementModal
          plot={managingRanchPlot}
          ranchPlots={ranchPlots}
          ranchBuildings={ranchBuildings}
          ranchAnimals={ranchAnimals}
          ranchBreedingJobs={ranchBreedingJobs}
          ranchProductStorage={ranchProductStorage}
          ranchEconomyLedger={ranchEconomyLedger}
          currentGameDay={currentGameDay}
          playerCoins={coins}
          inventorySlots={gameManagerRef.current.inventorySystem.slots}
          currentUserId={user?.uid}
          connectionStatus={connectionStatus}
          onPlaceBuilding={(type, ranchPlotId, tileX, tileY) =>
            gameManagerRef.current!.placeRanchBuilding(type, ranchPlotId, tileX, tileY)
          }
          onMoveBuilding={(buildingId, tileX, tileY) =>
            gameManagerRef.current!.moveRanchBuilding(buildingId, tileX, tileY)
          }
          onRemoveBuilding={(buildingId) =>
            gameManagerRef.current!.removeRanchBuilding(buildingId)
          }
          onAssignAnimal={(animalId, buildingId) =>
            gameManagerRef.current!.assignRanchAnimal(animalId, buildingId)
          }
          onFeedAnimals={(params) =>
            gameManagerRef.current!.feedRanchAnimals(params)
          }
          onStartBreeding={(maleId, femaleId) =>
            gameManagerRef.current!.startRanchBreeding(maleId, femaleId)
          }
          onCollectProducts={(buildingId) =>
            gameManagerRef.current!.collectRanchProducts(buildingId)
          }
          onSellProducts={(params) =>
            gameManagerRef.current!.sellRanchProducts(params)
          }
          onSellLiveAnimal={(animalId) =>
            gameManagerRef.current!.sellLiveAnimal(animalId)
          }
          onClose={() => setManagingRanchPlot(null)}
        />
      )}

      {/* 17. Step 87: Northern Ranch Zone Livestock Merchant Shop Modal */}
      {selectedLivestockMerchant && gameManagerRef.current && (
        <LivestockShopModal
          merchant={selectedLivestockMerchant}
          ranchPlots={ranchPlots}
          ranchAnimals={ranchAnimals}
          inventorySlots={gameManagerRef.current.inventorySystem.slots}
          currentUserId={user?.uid}
          playerCoins={coins}
          connectionStatus={connectionStatus}
          onPurchase={(animalType, ranchPlotId, gender, txId) =>
            gameManagerRef.current!.buyRanchAnimal(animalType, ranchPlotId, gender, txId)
          }
          onBuyFeed={(itemId, quantity) =>
            gameManagerRef.current!.buyRanchFeed(itemId, quantity)
          }
          onClose={() => setSelectedLivestockMerchant(null)}
        />
      )}

      {/* 18. Step 95: Town Center Premium Pet Shop Modal */}
      {petShopOpen && gameManagerRef.current && (() => {
        const gm = gameManagerRef.current!;
        const uid = user?.uid;
        const hasAvailableDogHouse = gm.buildingSystem.buildings.some(
          (b) =>
            b.type === 'dog_house' &&
            b.ownerId === uid &&
            !petFurnitureAssignments[b.id]
        );
        const hasAvailableCatHouse = gm.buildingSystem.buildings.some(
          (b) =>
            b.type === 'cat_house' &&
            b.ownerId === uid &&
            !petFurnitureAssignments[b.id]
        );
        const ownCatBedAssigned = Object.values(petFurnitureAssignments).some(
          (a) => a.ownerId === uid && a.furnitureType === 'furn_cat_bed'
        );
        const hasAvailableCatBed = hasAvailableCatHouse
          ? true
          : knownOwnHouseHasCatBed === null
          ? null
          : knownOwnHouseHasCatBed && !ownCatBedAssigned;
        return (
          <PetShopModal
            playerPets={playerPets}
            petStates={petStates}
            petCareState={petCareState}
            inventorySlots={gm.inventorySystem.slots}
            currentUserId={uid}
            playerCoins={coins}
            connectionStatus={connectionStatus}
            hasAvailableDogHouse={hasAvailableDogHouse}
            hasAvailableCatBed={hasAvailableCatBed}
            statusNotice={petShopNotice}
            onBuyPet={(breedId, customName) =>
              gm.networkSystem.sendBuyPet(breedId, customName)
            }
            onBuyFood={(itemId, quantity) =>
              gm.networkSystem.sendBuyPetFood(itemId, quantity)
            }
            onFeedPet={(petId, foodItemId) =>
              gm.networkSystem.sendFeedPet(petId, foodItemId)
            }
            onRenamePet={(petId, name) =>
              gm.networkSystem.sendRenamePet(petId, name)
            }
            onSetPetMode={(petId, mode) =>
              gm.networkSystem.sendSetPetMode(
                petId,
                mode,
                mode === 'roam_outdoor' && gm.worldScene
                  ? {
                      locationScope: 'world',
                      tileX: Math.round(gm.worldScene.playerTileX || 32),
                      tileY: Math.round((gm.worldScene.playerTileY || 24) + 1),
                    }
                  : undefined
              )
            }
            onSetPetCarry={(petId, carry) =>
              gm.networkSystem.sendSetPetCarry(
                petId,
                carry,
                !carry && gm.worldScene
                  ? {
                      dropTileX: Math.round(gm.worldScene.playerTileX || 32),
                      dropTileY: Math.round((gm.worldScene.playerTileY || 24) + 1),
                      locationScope: activeHouseInterior ? 'interior' : 'world',
                    }
                  : undefined
              )
            }
            onPlayPet={(petId) => gm.networkSystem.sendPlayPet(petId)}
            onClose={() => {
              setPetShopOpen(false);
              setPetShopNotice(null);
            }}
          />
        );
      })()}

      {/* 19. Step 95: Contextual Dog/Cat Interaction Modal */}
      {selectedPetId && playerPets[selectedPetId] && gameManagerRef.current && (() => {
        const gm = gameManagerRef.current!;
        const pet = playerPets[selectedPetId];
        return (
          <PetInteractionModal
            pet={pet}
            petState={petStates[selectedPetId]}
            careState={petCareState[selectedPetId]}
            inventorySlots={gm.inventorySystem.slots}
            currentUserId={user?.uid}
            onSetMode={(petId, mode) =>
              gm.networkSystem.sendSetPetMode(
                petId,
                mode,
                mode === 'roam_outdoor' && gm.worldScene
                  ? {
                      locationScope: 'world',
                      tileX: Math.round(gm.worldScene.playerTileX || 32),
                      tileY: Math.round((gm.worldScene.playerTileY || 24) + 1),
                    }
                  : undefined
              )
            }
            onSetCarry={(petId, carry) =>
              gm.networkSystem.sendSetPetCarry(
                petId,
                carry,
                !carry && gm.worldScene
                  ? {
                      dropTileX: Math.round(gm.worldScene.playerTileX || 32),
                      dropTileY: Math.round((gm.worldScene.playerTileY || 24) + 1),
                      locationScope: activeHouseInterior ? 'interior' : 'world',
                    }
                  : undefined
              )
            }
            onFeed={(petId, foodItemId) => gm.networkSystem.sendFeedPet(petId, foodItemId)}
            onPlay={(petId) => gm.networkSystem.sendPlayPet(petId)}
            onOpenPetShop={() => {
              setPetShopNotice(null);
              setPetShopOpen(true);
            }}
            onClose={() => setSelectedPetId(null)}
          />
        );
      })()}
    </div>
  );
}

/**
 * Root Application Container with strict Cloud Hydration Gate
 */
function RootContainer() {
  const {
    user,
    profile,
    gameState,
    loading,
    creatingProfile,
    cloudLoadError,
    banStatus,
    retryInitialLoad,
    signOutUser,
    createProfileAndStart,
  } = useAuth();

  // 1. Wait for Auth AND Cloud Save hydration before mounting Character Select or GamePlay
  if (loading || (user && !banStatus?.banned && profile && !gameState && !cloudLoadError)) {
    return (
      <div className="w-screen h-[100dvh] flex flex-col items-center justify-center bg-[#14120f] text-stone-200 gap-3 select-none px-4 text-center">
        <Loader2 size={36} className="animate-spin text-amber-400" />
        <div className="text-sm font-semibold leading-snug text-stone-200">
          Random City Cloud သို့ ချိတ်ဆက်နေသည်...
        </div>
      </div>
    );
  }

  // 2. Unauthenticated: Display Google Login Screen
  if (!user) {
    return <LoginScreen />;
  }

  // 2A. Server-Enforced Banned Account Gate
  if (banStatus?.banned) {
    return (
      <div className="w-screen h-[100dvh] flex items-center justify-center bg-[#14120f] px-4 select-none">
        <div className={`${UI_THEME.panel} max-w-md w-full p-6 space-y-4 text-center`}>
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center text-rose-300">
            <Ban size={24} />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            အကောင့် ဝင်ခွင့် ပိတ်ပင်ထားပါသည်
          </h2>
          <p className="text-xs text-stone-300 leading-relaxed">{banStatus.reason}</p>
          <div className="text-[11px] text-[#a99f8e]">
            UID: <span className="font-mono text-stone-200">{user.uid}</span>
          </div>
          <div className="flex items-center justify-center pt-2">
            <button
              type="button"
              onClick={() => signOutUser()}
              className="px-5 py-2 min-h-[40px] text-xs font-bold rounded-xl bg-[#27221b] border border-[#453c30] text-stone-200 hover:bg-[#342d24] transition cursor-pointer"
            >
              အကောင့်ထွက်မည်
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2B. Safe Load Guard: Cloud fetch failed without local fallback — NEVER reset user into CharacterSelectModal!
  if (cloudLoadError && !gameState) {
    return (
      <div className="w-screen h-[100dvh] flex items-center justify-center bg-[#14120f] px-4 select-none">
        <div className={`${UI_THEME.panel} max-w-md w-full p-6 space-y-4 text-center`}>
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-2xl">
            ☁️
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white">
            Cloud Save ဖတ်ယူ၍ မရနိုင်သေးပါ
          </h2>
          <p className="text-xs text-stone-300 leading-relaxed">{cloudLoadError}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => retryInitialLoad()}
              className={`px-4 py-2 min-h-[40px] text-xs font-bold rounded-xl ${UI_THEME.primaryAmberBtn}`}
            >
              ထပ်မံကြိုးစားမည်
            </button>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl bg-[#27221b] border border-[#453c30] text-stone-200 hover:bg-[#342d24] transition cursor-pointer"
            >
              အကောင့်ထွက်မည်
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Authenticated but Verified New User: Display Character Selection
  if (!profile) {
    return (
      <CharacterSelectModal
        onStart={async (chosen) => {
          await createProfileAndStart(chosen.name, chosen.gender, {
            faceShape: chosen.faceShape,
            hairStyle: chosen.hairStyle,
            hairColor: chosen.hairColor,
            skinTone: chosen.skinTone,
          });
        }}
        isLoading={creatingProfile}
      />
    );
  }

  // 4. Authenticated, Profile & Cloud Save ready: Start the World!
  return <GamePlay />;
}

export default function App() {
  return (
    <AuthProvider>
      <RootContainer />
    </AuthProvider>
  );
}
