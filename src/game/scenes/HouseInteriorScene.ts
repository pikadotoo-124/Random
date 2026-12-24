/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as Phaser from 'phaser';
import {
  CHARACTER_WORLD_SCALE,
  CLOTHING_RENDER_LAYER_ORDER,
  MAP_CONFIG,
  MOVEMENT_SPEEDS,
} from '../constants';
import {
  INTERIOR_FURNITURE_CATALOG,
  findNearestInteriorWalkableTile,
  getHouseInteriorTemplate,
  isInteriorTileWalkable,
  normalizeFurnitureRotation,
  validateInteriorFurniturePlacement,
} from '../data/HouseInteriorCatalog';
import { getPetBreedDef, PET_HUNGRY_THRESHOLD } from '../data/PetCatalog';
import type { PetCareState, PetMotionState, PlayerPetRecord } from '../types';
import type { PlayerScreenAnchor } from '../farming/waterPromptPosition';
import {
  JUMP_COOLDOWN_MS,
  JUMP_DURATION_MS,
  canTriggerLocalJump,
  resolveJumpSpriteFramePose,
  sampleJumpVisualState,
} from '../player/jumpController';
import {
  AdaptiveGraphicsController,
  QualityProfile,
} from '../performance/AdaptiveGraphicsSystem';
import { isTouchPointerInput } from '../systems/buildPlacementController';
import { ClothingSystem } from '../systems/ClothingSystem';
import { InventorySystem } from '../systems/InventorySystem';
import { MapSystem } from '../systems/MapSystem';
import { NetworkSystem, RemotePlayer } from '../systems/NetworkSystem';
import { resolveVerifiedTitleState } from '../systems/TitleSystem';
import { createCrispWorldText } from '../utils/WorldText';
import { PlayerNameplateVisual } from '../utils/PlayerNameplate';
import { PixelArtGenerator } from '../textures/PixelArtGenerator';
import {
  ClothingEquipmentSlot,
  EquippedClothingState,
  FacingDirection,
  FenceRotation,
  HouseInteriorRecord,
  InteriorFurnitureType,
  PlacedInteriorFurniture,
  PlayerProfile,
} from '../types';
import { isDomTextInputFocused } from '../utils/domInputGuard';
import { SoundSynth } from '../utils/SoundSynth';
import { WorldScene } from './WorldScene';

export interface InteriorBuildHudStatus {
  active: boolean;
  furnitureType: InteriorFurnitureType | null;
  movingFurnitureId: string | null;
  tileX: number;
  tileY: number;
  rotation: FenceRotation;
  valid: boolean;
  reason?: string;
  isPinned: boolean;
}

export interface InteriorSelectedFurnitureInfo {
  furniture: PlacedInteriorFurniture;
  title: string;
  icon: string;
}

export class HouseInteriorScene extends Phaser.Scene {
  private static readonly WALK_FRAME_SEQUENCE = [1, 0, 2, 0] as const;
  private static readonly MOVE_SPEED_TILES_PER_SEC = MOVEMENT_SPEEDS.WALK;
  private static readonly PLAYER_COLLISION_RADIUS = 0.24;

  public mapSystem!: MapSystem;
  public inventorySystem!: InventorySystem;
  public networkSystem!: NetworkSystem;
  public graphicsController!: AdaptiveGraphicsController;
  public qualityProfile!: QualityProfile;
  public playerProfile!: PlayerProfile;

  public joystickVector: { x: number; y: number } = { x: 0, y: 0 };
  public isUiOverlayOpen = false;
  public activeInterior: HouseInteriorRecord | null = null;
  public isOwner = false;

  public playerTileX = 3;
  public playerTileY = 5;
  public playerDirection: FacingDirection = 'up';

  // Callbacks wired by GameManager / App.tsx
  public onInteractionChange?: (
    prompt: {
      type: string;
      title: string;
      subtitle: string;
      actionKey: string;
      targetId?: string;
      manageBuilding?: null;
    } | null
  ) => void;
  public onPlayerScreenAnchorChange?: (anchor: PlayerScreenAnchor | null) => void;
  public onBuildTargetScreenAnchorChange?: (anchor: PlayerScreenAnchor | null) => void;
  public onRequestExitHouse?: () => void;
  public onPlacementStatusChange?: (status: InteriorBuildHudStatus) => void;
  public onSelectedFurnitureChange?: (selected: InteriorSelectedFurnitureInfo | null) => void;
  public onCommitPlaceFurniture?: (params: {
    houseId: string;
    furnitureId?: string;
    type: InteriorFurnitureType;
    tileX: number;
    tileY: number;
    rotation: FenceRotation;
  }) => void;
  public onCommitRemoveFurniture?: (houseId: string, furnitureId: string) => void;
  public onNotice?: (message: string, tone?: 'info' | 'warning' | 'error') => void;
  public onSelectRemotePlayer?: (player: RemotePlayer) => void;
  public onSelectPet?: (petId: string) => void;
  private indoorPetVisuals = new Map<
    string,
    {
      sprite: Phaser.GameObjects.Sprite;
      label: Phaser.GameObjects.Text;
      tileX: number;
      tileY: number;
      targetX: number;
      targetY: number;
      nextThinkAt: number;
      pose: 0 | 1 | 2 | 3 | 4 | 5;
      flipX: boolean;
    }
  >();

  private isSceneCreated = false;
  private isMoving = false;
  private wasMovingLastFrame = false;
  private playerAnimCycle = 0;
  private playerLastStep = 0;
  private playerSettleMs = 0;
  private smoothMoveX = 0;
  private smoothMoveY = 0;
  private netPositionAccumMs = 0;

  private localJumpStartedAt = 0;
  private localJumpDurationMs = JUMP_DURATION_MS;
  private lastLocalJumpEndAt = 0;
  private spaceKey?: Phaser.Input.Keyboard.Key;
  private interactKey?: Phaser.Input.Keyboard.Key;
  private rotateKey?: Phaser.Input.Keyboard.Key;
  private escKey?: Phaser.Input.Keyboard.Key;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasdKeys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  private playerSprite?: Phaser.GameObjects.Sprite;
  private playerShadow?: Phaser.GameObjects.Image;
  private playerNameText?: Phaser.GameObjects.Image | Phaser.GameObjects.Text;
  private playerNameplate?: PlayerNameplateVisual;
  private playerClothingLayerSlots: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>> = {};

  private roomObjects: Phaser.GameObjects.GameObject[] = [];
  private furnitureSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private furnitureGlowObjects: Phaser.GameObjects.GameObject[] = [];
  private selectedHighlightGfx?: Phaser.GameObjects.Graphics;
  private buildPreviewGfx?: Phaser.GameObjects.Graphics;
  private buildPreviewSprite?: Phaser.GameObjects.Sprite;
  private doorExitIndicator?: Phaser.GameObjects.Graphics;

  private remotePlayerSprites = new Map<
    string,
    {
      sprite: Phaser.GameObjects.Sprite;
      shadow: Phaser.GameObjects.Image;
      nameText: Phaser.GameObjects.Image | Phaser.GameObjects.Text;
      nameplate: PlayerNameplateVisual;
      clothingLayers: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>>;
      animCycle: number;
      settleMs: number;
      lastStep: number;
      jumpStartedAt: number;
      jumpDurationMs: number;
    }
  >();

  private buildFurnitureType: InteriorFurnitureType | null = null;
  private movingFurnitureId: string | null = null;
  private placementRotation: FenceRotation = 0;
  private placementTile: { tx: number; ty: number } = { tx: 3, ty: 3 };
  private isPlacementPinned = false;
  private selectedFurnitureId: string | null = null;

  private nearbyExitDoor = false;
  private nearbyFurniture: PlacedInteriorFurniture | null = null;
  private lastEmittedPromptId: string | null = null;
  private lastPlayerAnchorKey = '';
  private lastBuildAnchorKey = '';
  private lastPinTapAt = 0;
  private netUnsubs: Array<() => void> = [];
  public contextualHudVisible = true;

  public setContextualHudVisible(visible: boolean): void {
    this.contextualHudVisible = Boolean(visible);
  }

  constructor() {
    super({ key: 'HouseInteriorScene' });
  }

  public setupData(data: {
    mapSystem: MapSystem;
    inventorySystem: InventorySystem;
    networkSystem: NetworkSystem;
    graphicsController: AdaptiveGraphicsController;
    playerProfile: PlayerProfile;
  }): void {
    this.mapSystem = data.mapSystem;
    this.inventorySystem = data.inventorySystem;
    this.networkSystem = data.networkSystem;
    this.graphicsController = data.graphicsController;
    this.qualityProfile = data.graphicsController.getProfile();
    this.playerProfile = data.playerProfile;
  }

  public setUiOverlayOpen(open: boolean): void {
    this.isUiOverlayOpen = open;
    if (open) {
      this.joystickVector = { x: 0, y: 0 };
    }
  }

  public applyQualityProfile(profile: QualityProfile): void {
    this.qualityProfile = profile;
    if (this.isSceneCreated && this.activeInterior) {
      this.rebuildFurnitureVisuals();
    }
  }

  public init(data?: {
    interior?: HouseInteriorRecord;
    isOwner?: boolean;
  }): void {
    this.isMoving = false;
    this.wasMovingLastFrame = false;
    this.smoothMoveX = 0;
    this.smoothMoveY = 0;
    this.localJumpStartedAt = 0;
    this.netPositionAccumMs = 0;
    this.buildFurnitureType = null;
    this.movingFurnitureId = null;
    this.placementRotation = 0;
    this.isPlacementPinned = false;
    this.selectedFurnitureId = null;
    this.nearbyExitDoor = false;
    this.nearbyFurniture = null;
    this.lastEmittedPromptId = null;
    this.lastPlayerAnchorKey = '';
    this.lastBuildAnchorKey = '';

    if (data?.interior) {
      this.activeInterior = data.interior;
    }
    if (typeof data?.isOwner === 'boolean') {
      this.isOwner = data.isOwner;
    }
  }

  public create(): void {
    PixelArtGenerator.generateAll(this);
    this.isSceneCreated = true;
    this.cameras.main.setBackgroundColor('#16110c');
    this.cameras.main.setRoundPixels(true);

    // Input setup
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasdKeys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false),
      };
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false);
      this.interactKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E, false);
      this.rotateKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R, false);
      this.escKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC, false);

      this.interactKey.on('down', () => {
        if (this.isUiOverlayOpen || isDomTextInputFocused()) return;
        this.triggerInteraction();
      });
      this.spaceKey.on('down', () => {
        if (this.isUiOverlayOpen || isDomTextInputFocused()) return;
        this.triggerJump();
      });
      this.rotateKey.on('down', () => {
        if (this.isUiOverlayOpen || isDomTextInputFocused()) return;
        if (this.buildFurnitureType) {
          this.rotateBuildPreview();
        } else if (this.selectedFurnitureId) {
          this.rotateSelectedFurnitureInPlace();
        }
      });
      this.escKey.on('down', () => {
        if (this.isUiOverlayOpen || isDomTextInputFocused()) return;
        if (this.buildFurnitureType) {
          this.setFurnitureBuildMode(null);
        } else if (this.selectedFurnitureId) {
          this.selectFurniture(null);
        }
      });
    }

    this.selectedHighlightGfx = this.add.graphics().setDepth(24900);
    this.buildPreviewGfx = this.add.graphics().setDepth(24950);
    this.doorExitIndicator = this.add.graphics().setDepth(60);

    this.createLocalPlayer();
    this.setupPointerHandlers();
    this.setupNetworkSubscriptions();

    if (this.activeInterior) {
      this.loadInterior(this.activeInterior, this.isOwner);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanupSubscriptionsAndSprites();
    });
  }

  private cleanupSubscriptionsAndSprites(): void {
    this.isSceneCreated = false;
    for (const unsub of this.netUnsubs) {
      unsub();
    }
    this.netUnsubs = [];
    this.clearRemoteSprites();
    this.clearRoomVisuals();
    this.playerNameplate?.destroy();
    this.playerNameplate = undefined;
    this.playerNameText = undefined;
    this.playerClothingLayerSlots = {};
  }

  private clearRoomVisuals(): void {
    for (const obj of this.roomObjects) {
      obj.destroy();
    }
    this.roomObjects = [];
    for (const sprite of this.furnitureSprites.values()) {
      sprite.destroy();
    }
    this.furnitureSprites.clear();
    for (const glow of this.furnitureGlowObjects) {
      glow.destroy();
    }
    this.furnitureGlowObjects = [];
    this.buildPreviewSprite?.destroy();
    this.buildPreviewSprite = undefined;
    this.buildPreviewGfx?.clear();
    this.selectedHighlightGfx?.clear();
    this.doorExitIndicator?.clear();
  }

  private clearRemoteSprites(): void {
    for (const entry of this.remotePlayerSprites.values()) {
      for (const l of Object.values(entry.clothingLayers)) {
        l?.destroy();
      }
      entry.sprite.destroy();
      entry.shadow.destroy();
      entry.nameplate.destroy();
    }
    this.remotePlayerSprites.clear();
  }

  private setupNetworkSubscriptions(): void {
    for (const u of this.netUnsubs) u();
    this.netUnsubs = [];

    if (!this.networkSystem) return;

    this.netUnsubs.push(
      this.networkSystem.on('player_jumped', (evt) => {
        const { playerId, durationMs } = evt.payload || {};
        if (!playerId || playerId === this.networkSystem.localPlayerId) return;
        const entry = this.remotePlayerSprites.get(playerId);
        if (!entry) return;
        entry.jumpStartedAt = Date.now();
        entry.jumpDurationMs =
          typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs > 120
            ? durationMs
            : JUMP_DURATION_MS;
      }),
      this.networkSystem.on('player_left', (evt) => {
        const pid = evt.payload?.playerId;
        if (pid) this.destroyRemoteSprite(pid);
      }),
      this.networkSystem.on('player_outfit', (evt) => {
        const { playerId, equippedClothing } = evt.payload || {};
        const entry = this.remotePlayerSprites.get(playerId);
        const peer = this.networkSystem.remotePlayers.get(playerId);
        if (entry && peer) {
          const baseTex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
            gender: peer.gender === 'female' ? 'female' : 'male',
            faceShape: peer.faceShape,
            hairStyle: peer.hairStyle,
            hairColor: peer.hairColor,
            skinTone: peer.skinTone,
            hideBaseSkirt: Boolean(equippedClothing?.pants || equippedClothing?.suit),
            hideBaseBoots: Boolean(equippedClothing?.shoes),
          });
          if (entry.sprite.texture.key !== baseTex) {
            const frameIdx =
              typeof entry.sprite.frame?.name === 'number'
                ? entry.sprite.frame.name
                : Number(entry.sprite.frame?.name) || 0;
            entry.sprite.setTexture(baseTex, frameIdx);
          }
          this.syncOutfitLayerSprites(
            entry.clothingLayers,
            equippedClothing,
            peer.gender === 'female' ? 'female' : 'male',
            entry.sprite
          );
        }
      }),
      this.networkSystem.on('player_renamed', (evt) => {
        const { playerId, playerName } = evt.payload || {};
        if (!playerId || typeof playerName !== 'string') return;
        if (playerId === this.networkSystem.localPlayerId) {
          this.playerProfile.name = playerName;
          this.refreshLocalPlayerNameplate();
          return;
        }
        const entry = this.remotePlayerSprites.get(playerId);
        const peer = this.networkSystem.remotePlayers.get(playerId);
        if (entry) {
          entry.nameplate.update({
            scene: this,
            name: playerName,
            level: peer?.level ?? 1,
            title: peer?.equippedTitle,
          });
        }
      }),
      this.networkSystem.on('player_level_updated', (evt) => {
        const { playerId, level } = (evt.payload || {}) as {
          playerId?: string;
          level?: number;
        };
        if (!playerId || typeof level !== 'number') return;
        if (playerId === this.networkSystem.localPlayerId) {
          this.playerProfile.level = level;
          this.refreshLocalPlayerNameplate();
          return;
        }
        const entry = this.remotePlayerSprites.get(playerId);
        const peer = this.networkSystem.remotePlayers.get(playerId);
        if (entry && peer) {
          entry.nameplate.update({
            scene: this,
            name: peer.name || 'ကစားသမား',
            level,
            title: peer.equippedTitle,
          });
        }
      })
    );
  }

  private getDirectionRowOffset(dir: FacingDirection): number {
    return dir === 'down' ? 0 : dir === 'left' ? 4 : dir === 'right' ? 8 : 12;
  }

  private createLocalPlayer(): void {
    const wp = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
    this.playerShadow = this.add.image(wp.x + 1.5, wp.y + 16.5, 'shadow_round');
    this.playerShadow.setOrigin(0.5, 0.5).setAlpha(0.48).setScale(0.95, 0.72);

    const initEquipped = this.playerProfile?.equippedClothing;
    const tex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
      gender: this.playerProfile?.gender === 'female' ? 'female' : 'male',
      faceShape: this.playerProfile?.faceShape,
      hairStyle: this.playerProfile?.hairStyle,
      hairColor: this.playerProfile?.hairColor,
      skinTone: this.playerProfile?.skinTone,
      hideBaseSkirt: Boolean(initEquipped?.pants || initEquipped?.suit),
      hideBaseBoots: Boolean(initEquipped?.shoes),
    });
    this.playerSprite = this.add.sprite(wp.x, wp.y + 16, tex, this.getDirectionRowOffset(this.playerDirection));
    this.playerSprite.setOrigin(0.5, 0.90).setScale(CHARACTER_WORLD_SCALE);

    const initialTitle = resolveVerifiedTitleState({
      ownedTitleIds: this.playerProfile?.ownedTitleIds,
      equippedTitleId: this.playerProfile?.equippedTitleId,
    });
    const initialLevel =
      this.playerProfile?.level ?? this.networkSystem?.localProgression?.level ?? 1;
    this.playerNameplate = new PlayerNameplateVisual({
      scene: this,
      x: wp.x,
      y: wp.y - 28,
      name: this.playerProfile?.name || 'ကစားသမား',
      level: initialLevel,
      title: initialTitle.equippedTitle,
      isLocal: true,
      depth: 25050,
    });
    this.playerNameText = this.playerNameplate.textObj;

    this.applyEquippedClothing(this.playerProfile?.equippedClothing);
  }

  public refreshLocalPlayerNameplate(): void {
    if (!this.playerProfile || (!this.playerNameplate && !this.playerNameText)) return;
    const initialTitle = resolveVerifiedTitleState({
      ownedTitleIds: this.playerProfile.ownedTitleIds,
      equippedTitleId: this.playerProfile.equippedTitleId,
    });
    const resolvedLevel =
      this.playerProfile.level ?? this.networkSystem?.localProgression?.level ?? 1;
    if (this.playerNameplate) {
      this.playerNameplate.update({
        scene: this,
        name: this.playerProfile.name || 'ကစားသမား',
        level: resolvedLevel,
        title: initialTitle.equippedTitle,
        allowRichFx: !this.qualityProfile || this.qualityProfile.level !== 'low',
      });
    } else if (this.playerNameText && 'setText' in this.playerNameText) {
      this.playerNameText.setText(
        WorldScene.formatPlayerNameplateText(
          this.playerProfile.name || 'ကစားသမား',
          initialTitle.equippedTitle
        )
      );
    }
  }

  public applyEquippedClothing(equipped?: EquippedClothingState | null): void {
    if (!this.playerProfile || !this.playerSprite) return;
    const clean = ClothingSystem.normalizeEquippedClothing(
      equipped !== undefined ? equipped : this.playerProfile.equippedClothing,
      this.playerProfile.ownedClothing,
      this.playerProfile.gender
    );
    this.playerProfile.equippedClothing = clean;
    const baseTex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
      gender: this.playerProfile.gender === 'female' ? 'female' : 'male',
      faceShape: this.playerProfile.faceShape,
      hairStyle: this.playerProfile.hairStyle,
      hairColor: this.playerProfile.hairColor,
      skinTone: this.playerProfile.skinTone,
      hideBaseSkirt: Boolean(clean?.pants || clean?.suit),
      hideBaseBoots: Boolean(clean?.shoes),
    });
    if (this.playerSprite.texture.key !== baseTex) {
      const frameIdx =
        typeof this.playerSprite.frame?.name === 'number'
          ? this.playerSprite.frame.name
          : Number(this.playerSprite.frame?.name) || 0;
      this.playerSprite.setTexture(baseTex, frameIdx);
    }
    this.syncOutfitLayerSprites(
      this.playerClothingLayerSlots,
      clean,
      this.playerProfile.gender,
      this.playerSprite
    );
    this.syncLayerTransformsToBase(
      this.playerClothingLayerSlots,
      this.playerSprite,
      (this.playerTileX + this.playerTileY) * 100 + 52
    );
  }

  private syncOutfitLayerSprites(
    layerMap: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>>,
    equipped: EquippedClothingState | undefined | null,
    gender: 'male' | 'female',
    baseSprite: Phaser.GameObjects.Sprite
  ): void {
    const visibleLayers = ClothingSystem.getEffectiveVisibleOutfit(equipped, gender);
    const desiredBySlot = new Map<ClothingEquipmentSlot, string>();
    for (const layer of visibleLayers) {
      desiredBySlot.set(layer.slot, layer.textureKey);
    }

    const frameIndex =
      typeof baseSprite.frame?.name === 'number'
        ? baseSprite.frame.name
        : Number(baseSprite.frame?.name) || 0;

    for (const slot of CLOTHING_RENDER_LAYER_ORDER) {
      const desiredTex = desiredBySlot.get(slot);
      const existing = layerMap[slot];
      if (!desiredTex || !this.textures.exists(desiredTex)) {
        if (existing) {
          existing.destroy();
          delete layerMap[slot];
        }
        continue;
      }
      if (!existing) {
        const layerSprite = this.add.sprite(baseSprite.x, baseSprite.y, desiredTex, frameIndex);
        layerSprite.setOrigin(0.5, 0.90).setScale(baseSprite.scaleX, baseSprite.scaleY);
        layerMap[slot] = layerSprite;
      } else if (existing.texture.key !== desiredTex) {
        existing.setTexture(desiredTex, frameIndex);
      }
    }
  }

  private syncLayerTransformsToBase(
    layerMap: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>> | undefined,
    baseSprite: Phaser.GameObjects.Sprite,
    baseDepth: number
  ): void {
    if (!layerMap) return;
    const frameIndex =
      typeof baseSprite.frame?.name === 'number'
        ? baseSprite.frame.name
        : Number(baseSprite.frame?.name) || 0;

    for (let i = 0; i < CLOTHING_RENDER_LAYER_ORDER.length; i++) {
      const slot = CLOTHING_RENDER_LAYER_ORDER[i];
      const layerSprite = layerMap[slot];
      if (!layerSprite) continue;
      layerSprite.setPosition(baseSprite.x, baseSprite.y);
      layerSprite.setAngle(baseSprite.angle);
      layerSprite.setScale(baseSprite.scaleX, baseSprite.scaleY);
      layerSprite.setAlpha(baseSprite.alpha);
      layerSprite.setVisible(baseSprite.visible);
      layerSprite.setDepth(baseDepth + (i + 1) * 0.08);
      const layerFrameIndex =
        typeof layerSprite.frame?.name === 'number'
          ? layerSprite.frame.name
          : Number(layerSprite.frame?.name);
      if (layerFrameIndex !== frameIndex) {
        layerSprite.setFrame(frameIndex);
      }
    }
  }

  public loadInterior(interior: HouseInteriorRecord, isOwner: boolean): void {
    this.activeInterior = interior;
    this.isOwner = isOwner;
    this.buildFurnitureType = null;
    this.movingFurnitureId = null;
    this.isPlacementPinned = false;
    this.selectedFurnitureId = null;
    this.lastEmittedPromptId = null;
    this.lastPlayerAnchorKey = '';
    this.lastBuildAnchorKey = '';
    this.onInteractionChange?.(null);
    this.onSelectedFurnitureChange?.(null);
    this.emitPlacementStatus();

    const template = getHouseInteriorTemplate(interior.houseType);
    const spawn = findNearestInteriorWalkableTile(
      interior.houseType,
      interior.furniture,
      template.spawnTile.tx,
      template.spawnTile.ty
    );
    this.playerTileX = spawn.tileX;
    this.playerTileY = spawn.tileY;
    this.playerDirection = 'up';
    this.isMoving = false;
    this.wasMovingLastFrame = false;

    if (!this.isSceneCreated) return;

    this.rebuildRoomArchitecture();
    this.rebuildFurnitureVisuals();
    this.configureCameraForRoom(template.width, template.height);
    this.syncLocalPlayerTransform(Date.now());
    this.clearRemoteSprites();

    this.networkSystem?.broadcastActionState(
      this.playerTileX,
      this.playerTileY,
      this.playerDirection,
      'idle',
      undefined,
      interior.houseId
    );
    this.checkNearbyInteractions();
    this.emitScreenAnchors();
  }

  public syncInterior(interior: HouseInteriorRecord): void {
    if (!this.activeInterior || this.activeInterior.houseId !== interior.houseId) return;
    this.activeInterior = interior;

    if (
      this.selectedFurnitureId &&
      !interior.furniture.some((f) => f.id === this.selectedFurnitureId)
    ) {
      this.selectFurniture(null);
    } else if (this.selectedFurnitureId) {
      const f = interior.furniture.find((x) => x.id === this.selectedFurnitureId);
      if (f) {
        const spec = INTERIOR_FURNITURE_CATALOG[f.type];
        this.onSelectedFurnitureChange?.({
          furniture: f,
          title: spec.title,
          icon: spec.icon,
        });
      }
    }

    if (
      !isInteriorTileWalkable(
        interior.houseType,
        interior.furniture,
        this.playerTileX,
        this.playerTileY
      )
    ) {
      const safe = findNearestInteriorWalkableTile(
        interior.houseType,
        interior.furniture,
        this.playerTileX,
        this.playerTileY
      );
      this.playerTileX = safe.tileX;
      this.playerTileY = safe.tileY;
    }

    if (this.isSceneCreated) {
      this.rebuildFurnitureVisuals();
      this.redrawPlacementPreview();
      this.redrawSelectedHighlight();
    }
    this.checkNearbyInteractions();
  }

  private configureCameraForRoom(width: number, height: number): void {
    const center = MapSystem.tileToWorld((width - 1) / 2, (height - 1) / 2);
    const cam = this.cameras.main;
    const isCompact =
      (this.scale?.width || window.innerWidth) < 640 ||
      (this.scale?.height || window.innerHeight) <= 500;
    const targetZoom = isCompact ? 1.15 : 1.35;
    cam.setBounds(
      center.x - 520,
      center.y - 420,
      1040,
      840
    );
    cam.setZoom(targetZoom);
    if (this.playerSprite) {
      cam.startFollow(this.playerSprite, true, 0.14, 0.14);
    } else {
      cam.centerOn(center.x, center.y);
    }
  }

  public adjustZoom(delta: number): void {
    const cam = this.cameras?.main;
    if (!cam) return;
    const next = Math.max(0.85, Math.min(2.1, Math.round((cam.zoom + delta) * 100) / 100));
    cam.setZoom(next);
  }

  private rebuildRoomArchitecture(): void {
    this.clearRoomVisuals();
    if (!this.activeInterior) return;

    const template = getHouseInteriorTemplate(this.activeInterior.houseType);
    const floorKey = `int_floor_${template.floorTheme}`;

    // Warm dark ambient shadow skirt outside the room diamond
    const skirtGfx = this.add.graphics().setDepth(-5);
    const cTop = MapSystem.tileToWorld(0, 0);
    const cRight = MapSystem.tileToWorld(template.width - 1, 0);
    const cBottom = MapSystem.tileToWorld(template.width - 1, template.height - 1);
    const cLeft = MapSystem.tileToWorld(0, template.height - 1);
    skirtGfx.fillStyle(0x27190e, 0.92);
    skirtGfx.beginPath();
    skirtGfx.moveTo(cTop.x, cTop.y - 26);
    skirtGfx.lineTo(cRight.x + 42, cRight.y);
    skirtGfx.lineTo(cBottom.x, cBottom.y + 26);
    skirtGfx.lineTo(cLeft.x - 42, cLeft.y);
    skirtGfx.closePath();
    skirtGfx.fillPath();
    skirtGfx.lineStyle(3, 0x5c361a, 0.95);
    skirtGfx.strokePath();
    this.roomObjects.push(skirtGfx);

    // 1. Isometric Wood Plank Floor Tiles
    for (let ty = 0; ty < template.height; ty++) {
      for (let tx = 0; tx < template.width; tx++) {
        const { x, y } = MapSystem.tileToWorld(tx, ty);
        const tile = this.add.image(x, y, floorKey).setDepth(0);
        if ((tx + ty) % 2 === 1) {
          tile.setTint(0xf8f0e4);
        }
        this.roomObjects.push(tile);
      }
    }

    // 2. Back NW Wall (ty === 0, facing SE into room)
    for (let tx = 0; tx < template.width; tx++) {
      const { x, y } = MapSystem.tileToWorld(tx, 0);
      const hasWindow = template.windowSpotsNW.includes(tx);
      const wallKey = hasWindow ? 'int_wall_nw_win' : 'int_wall_nw';
      const wall = this.add.image(x, y, wallKey).setOrigin(0.5, 74 / 76).setDepth(tx * 100 + 8);
      this.roomObjects.push(wall);
    }

    // 3. Back NE Wall (tx === 0, facing SW into room)
    for (let ty = 0; ty < template.height; ty++) {
      const { x, y } = MapSystem.tileToWorld(0, ty);
      const hasWindow = template.windowSpotsNE.includes(ty);
      const wallKey = hasWindow ? 'int_wall_ne_win' : 'int_wall_ne';
      const wall = this.add.image(x, y, wallKey).setOrigin(0.5, 74 / 76).setDepth(ty * 100 + 8);
      this.roomObjects.push(wall);
    }

    // 4. Interior Room Partition Walls & Open Archway Doors (medium & large houses)
    for (const seg of template.interiorPartitionSegments) {
      const { x, y } = MapSystem.tileToWorld(seg.tx, seg.ty);
      const texKey = seg.kind === 'arch_door' ? 'int_arch_door' : 'int_partition_wall';
      const obj = this.add
        .image(x, y, texKey)
        .setOrigin(0.5, 50 / 66)
        .setDepth((seg.tx + seg.ty) * 100 + 48);
      this.roomObjects.push(obj);
    }

    // 5. Exit Doormat + Threshold Marker
    const doorW = MapSystem.tileToWorld(template.doorTile.tx, template.doorTile.ty);
    const mat = this.add
      .image(doorW.x, doorW.y, 'int_doormat_exit')
      .setOrigin(0.5, 0.55)
      .setDepth((template.doorTile.tx + template.doorTile.ty) * 100 + 5);
    this.roomObjects.push(mat);

    if (this.doorExitIndicator) {
      this.doorExitIndicator.clear();
      this.doorExitIndicator.setDepth((template.doorTile.tx + template.doorTile.ty) * 100 + 6);
      this.doorExitIndicator.lineStyle(1.5, 0xfbbf24, 0.72);
      this.doorExitIndicator.beginPath();
      this.doorExitIndicator.moveTo(doorW.x, doorW.y - 12);
      this.doorExitIndicator.lineTo(doorW.x + 24, doorW.y);
      this.doorExitIndicator.lineTo(doorW.x, doorW.y + 12);
      this.doorExitIndicator.lineTo(doorW.x - 24, doorW.y);
      this.doorExitIndicator.closePath();
      this.doorExitIndicator.strokePath();
    }

    // 6. Unboxed subtle floor whisper labels (no opaque dark pill over room center)
    for (const zl of template.zoneLabels) {
      const zw = MapSystem.tileToWorld(zl.tx, zl.ty);
      const lbl = createCrispWorldText(this, zw.x, zw.y - 4, zl.labelMy, 'signpost', {
        fontSize: '10px',
        color: '#fef3c7',
        backgroundColor: '',
        padding: { x: 0, y: 0 },
        stroke: '#1b1109',
        strokeThickness: 2,
      })
        .setOrigin(0.5)
        .setAlpha(0.36)
        .setDepth(4);
      this.roomObjects.push(lbl);
    }
  }

  private rebuildFurnitureVisuals(): void {
    for (const s of this.furnitureSprites.values()) {
      s.destroy();
    }
    this.furnitureSprites.clear();
    for (const g of this.furnitureGlowObjects) {
      g.destroy();
    }
    this.furnitureGlowObjects = [];

    if (!this.activeInterior) return;

    const allowGlow = !this.qualityProfile || this.qualityProfile.level !== 'low';

    for (const item of this.activeInterior.furniture) {
      const spec = INTERIOR_FURNITURE_CATALOG[item.type];
      if (!spec) continue;
      const rot = normalizeFurnitureRotation(item.rotation);
      const texKey = `obj_${item.type}_r${rot}`;
      const { x, y } = MapSystem.tileToWorld(item.tileX, item.tileY);

      const sprite = this.add.sprite(
        x,
        y,
        this.textures.exists(texKey) ? texKey : `obj_${item.type}`
      );
      sprite.setOrigin(0.5, spec.originY);
      const depthOffset = spec.isSolid ? 44 : 12;
      sprite.setDepth((item.tileX + item.tileY) * 100 + depthOffset);
      this.furnitureSprites.set(item.id, sprite);

      if (allowGlow && spec.emitsWarmGlow) {
        const glowColor = item.type === 'furn_fireplace' ? 0xf97316 : 0xfbbf24;
        const radius = item.type === 'furn_fireplace' ? 68 : 50;
        const glow = this.add
          .circle(x, y - 6, radius, glowColor, 0.14)
          .setDepth((item.tileX + item.tileY) * 100 + 3)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.furnitureGlowObjects.push(glow);
      }
    }
  }

  // ==================== BUILD & MANAGE FURNITURE MODE ====================

  public setFurnitureBuildMode(
    type: InteriorFurnitureType | null,
    movingFurnitureId?: string,
    initialRotation: FenceRotation = 0
  ): void {
    if (!this.isOwner || !this.activeInterior) {
      this.buildFurnitureType = null;
      this.movingFurnitureId = null;
      this.emitPlacementStatus();
      return;
    }

    this.buildFurnitureType = type;
    this.movingFurnitureId = type && movingFurnitureId ? movingFurnitureId : null;
    this.placementRotation = normalizeFurnitureRotation(initialRotation);
    this.isPlacementPinned = false;
    if (type) {
      this.selectFurniture(null);
      const existing = movingFurnitureId
        ? this.activeInterior.furniture.find((f) => f.id === movingFurnitureId)
        : undefined;
      if (existing) {
        this.placementTile = { tx: existing.tileX, ty: existing.tileY };
        this.placementRotation = normalizeFurnitureRotation(existing.rotation);
      } else {
        const ahead = this.getDefaultPlacementTileAhead();
        this.placementTile = ahead;
      }
    }

    this.redrawPlacementPreview();
    this.emitPlacementStatus();
    this.checkNearbyInteractions();
    this.emitScreenAnchors();
  }

  private getDefaultPlacementTileAhead(): { tx: number; ty: number } {
    if (!this.activeInterior) return { tx: 3, ty: 3 };
    const t = getHouseInteriorTemplate(this.activeInterior.houseType);
    const dx = this.playerDirection === 'left' ? -1 : this.playerDirection === 'right' ? 1 : 0;
    const dy = this.playerDirection === 'up' ? -1 : this.playerDirection === 'down' ? 1 : 0;
    const tx = Math.max(0, Math.min(t.width - 1, Math.round(this.playerTileX + dx)));
    const ty = Math.max(0, Math.min(t.height - 1, Math.round(this.playerTileY + dy)));
    return { tx, ty };
  }

  public rotateBuildPreview(): void {
    if (!this.buildFurnitureType) return;
    this.placementRotation = (((this.placementRotation + 1) % 4) as FenceRotation);
    SoundSynth.playRustle();
    this.redrawPlacementPreview();
    this.emitPlacementStatus();
  }

  public unpinBuildPlacement(): void {
    if (!this.isPlacementPinned) return;
    this.isPlacementPinned = false;
    this.emitPlacementStatus();
  }

  public confirmBuildPlacement(tx?: number, ty?: number): void {
    if (!this.activeInterior || !this.buildFurnitureType || !this.isOwner) return;
    const targetX = typeof tx === 'number' ? Math.round(tx) : this.placementTile.tx;
    const targetY = typeof ty === 'number' ? Math.round(ty) : this.placementTile.ty;

    const check = validateInteriorFurniturePlacement({
      houseType: this.activeInterior.houseType,
      existingFurniture: this.activeInterior.furniture,
      candidate: {
        id: this.movingFurnitureId || 'preview',
        type: this.buildFurnitureType,
        tileX: targetX,
        tileY: targetY,
        rotation: this.placementRotation,
      },
      excludeFurnitureId: this.movingFurnitureId || undefined,
    });

    if (!check.allowed) {
      SoundSynth.playRustle();
      this.onNotice?.(check.reason || 'ဤနေရာတွင် ပရိဘောဂ ချ၍မရပါ', 'error');
      return;
    }

    if (!this.movingFurnitureId && !this.inventorySystem.hasItem(this.buildFurnitureType, 1)) {
      SoundSynth.playRustle();
      this.onNotice?.('🎒 အိတ်ထဲတွင် ပရိဘောဂ မလုံလောက်ပါ', 'error');
      this.setFurnitureBuildMode(null);
      return;
    }

    SoundSynth.playBuild();
    this.onCommitPlaceFurniture?.({
      houseId: this.activeInterior.houseId,
      ...(this.movingFurnitureId ? { furnitureId: this.movingFurnitureId } : {}),
      type: this.buildFurnitureType,
      tileX: targetX,
      tileY: targetY,
      rotation: this.placementRotation,
    });

    // Clear build mode after move or when placing last item; keep open if more stock remains
    const wasMove = Boolean(this.movingFurnitureId);
    const remainingAfter = wasMove
      ? 1
      : this.inventorySystem.getItemCount(this.buildFurnitureType) - 1;
    if (wasMove || remainingAfter <= 0) {
      this.setFurnitureBuildMode(null);
    } else {
      this.isPlacementPinned = false;
      this.redrawPlacementPreview();
      this.emitPlacementStatus();
    }
  }

  public selectFurniture(furnitureId: string | null): void {
    if (!this.isOwner || !this.activeInterior || !furnitureId) {
      this.selectedFurnitureId = null;
      this.redrawSelectedHighlight();
      this.onSelectedFurnitureChange?.(null);
      this.checkNearbyInteractions();
      this.emitScreenAnchors();
      return;
    }
    const found = this.activeInterior.furniture.find((f) => f.id === furnitureId);
    if (!found) {
      this.selectedFurnitureId = null;
      this.redrawSelectedHighlight();
      this.onSelectedFurnitureChange?.(null);
      this.checkNearbyInteractions();
      this.emitScreenAnchors();
      return;
    }
    this.selectedFurnitureId = found.id;
    const spec = INTERIOR_FURNITURE_CATALOG[found.type];
    this.redrawSelectedHighlight();
    this.onSelectedFurnitureChange?.({
      furniture: found,
      title: spec?.title || found.type,
      icon: spec?.icon || '🪑',
    });
    this.checkNearbyInteractions();
    this.emitScreenAnchors();
  }

  public moveSelectedFurniture(): void {
    if (!this.activeInterior || !this.selectedFurnitureId) return;
    const f = this.activeInterior.furniture.find((x) => x.id === this.selectedFurnitureId);
    if (!f) return;
    this.setFurnitureBuildMode(f.type, f.id, f.rotation);
  }

  public rotateSelectedFurnitureInPlace(): void {
    if (!this.isOwner || !this.activeInterior || !this.selectedFurnitureId) return;
    const f = this.activeInterior.furniture.find((x) => x.id === this.selectedFurnitureId);
    if (!f) return;
    const nextRot = (((normalizeFurnitureRotation(f.rotation) + 1) % 4) as FenceRotation);
    SoundSynth.playRustle();
    this.onCommitPlaceFurniture?.({
      houseId: this.activeInterior.houseId,
      furnitureId: f.id,
      type: f.type,
      tileX: f.tileX,
      tileY: f.tileY,
      rotation: nextRot,
    });
  }

  public removeSelectedFurniture(): void {
    if (!this.isOwner || !this.activeInterior || !this.selectedFurnitureId) return;
    const fid = this.selectedFurnitureId;
    SoundSynth.playRustle();
    this.selectFurniture(null);
    this.onCommitRemoveFurniture?.(this.activeInterior.houseId, fid);
  }

  private redrawSelectedHighlight(): void {
    if (!this.selectedHighlightGfx) return;
    this.selectedHighlightGfx.clear();
    if (!this.activeInterior || !this.selectedFurnitureId) return;
    const item = this.activeInterior.furniture.find((f) => f.id === this.selectedFurnitureId);
    if (!item) return;
    const { x, y } = MapSystem.tileToWorld(item.tileX, item.tileY);
    this.selectedHighlightGfx.lineStyle(2, 0xfbbf24, 0.95);
    this.selectedHighlightGfx.fillStyle(0xfbbf24, 0.18);
    this.selectedHighlightGfx.beginPath();
    this.selectedHighlightGfx.moveTo(x, y - 16);
    this.selectedHighlightGfx.lineTo(x + 32, y);
    this.selectedHighlightGfx.lineTo(x, y + 16);
    this.selectedHighlightGfx.lineTo(x - 32, y);
    this.selectedHighlightGfx.closePath();
    this.selectedHighlightGfx.fillPath();
    this.selectedHighlightGfx.strokePath();
  }

  private redrawPlacementPreview(): void {
    if (!this.buildPreviewGfx) return;
    this.buildPreviewGfx.clear();

    if (!this.buildFurnitureType || !this.activeInterior) {
      this.buildPreviewSprite?.setVisible(false);
      return;
    }

    const spec = INTERIOR_FURNITURE_CATALOG[this.buildFurnitureType];
    const check = validateInteriorFurniturePlacement({
      houseType: this.activeInterior.houseType,
      existingFurniture: this.activeInterior.furniture,
      candidate: {
        id: this.movingFurnitureId || 'preview',
        type: this.buildFurnitureType,
        tileX: this.placementTile.tx,
        tileY: this.placementTile.ty,
        rotation: this.placementRotation,
      },
      excludeFurnitureId: this.movingFurnitureId || undefined,
    });

    const { x, y } = MapSystem.tileToWorld(this.placementTile.tx, this.placementTile.ty);
    const col = check.allowed ? 0x34d399 : 0xf43f5e;

    this.buildPreviewGfx.lineStyle(2, col, 0.92);
    this.buildPreviewGfx.fillStyle(col, 0.22);
    this.buildPreviewGfx.beginPath();
    this.buildPreviewGfx.moveTo(x, y - 16);
    this.buildPreviewGfx.lineTo(x + 32, y);
    this.buildPreviewGfx.lineTo(x, y + 16);
    this.buildPreviewGfx.lineTo(x - 32, y);
    this.buildPreviewGfx.closePath();
    this.buildPreviewGfx.fillPath();
    this.buildPreviewGfx.strokePath();

    const texKey = `obj_${this.buildFurnitureType}_r${this.placementRotation}`;
    const resolvedTex = this.textures.exists(texKey) ? texKey : `obj_${this.buildFurnitureType}`;
    if (!this.buildPreviewSprite) {
      this.buildPreviewSprite = this.add.sprite(x, y, resolvedTex);
    } else if (this.buildPreviewSprite.texture.key !== resolvedTex) {
      this.buildPreviewSprite.setTexture(resolvedTex);
    }
    this.buildPreviewSprite
      .setPosition(x, y)
      .setOrigin(0.5, spec?.originY ?? 0.75)
      .setAlpha(0.75)
      .setTint(check.allowed ? 0xffffff : 0xfca5a5)
      .setDepth((this.placementTile.tx + this.placementTile.ty) * 100 + 60)
      .setVisible(true);
  }

  private emitPlacementStatus(): void {
    if (!this.onPlacementStatusChange) return;
    if (!this.buildFurnitureType || !this.activeInterior) {
      this.onPlacementStatusChange({
        active: false,
        furnitureType: null,
        movingFurnitureId: null,
        tileX: 0,
        tileY: 0,
        rotation: 0,
        valid: false,
        isPinned: false,
      });
      return;
    }

    const check = validateInteriorFurniturePlacement({
      houseType: this.activeInterior.houseType,
      existingFurniture: this.activeInterior.furniture,
      candidate: {
        id: this.movingFurnitureId || 'preview',
        type: this.buildFurnitureType,
        tileX: this.placementTile.tx,
        tileY: this.placementTile.ty,
        rotation: this.placementRotation,
      },
      excludeFurnitureId: this.movingFurnitureId || undefined,
    });

    this.onPlacementStatusChange({
      active: true,
      furnitureType: this.buildFurnitureType,
      movingFurnitureId: this.movingFurnitureId,
      tileX: this.placementTile.tx,
      tileY: this.placementTile.ty,
      rotation: this.placementRotation,
      valid: check.allowed,
      reason: check.reason,
      isPinned: this.isPlacementPinned,
    });
  }

  // ==================== POINTER & INTERACTION ====================

  private setupPointerHandlers(): void {
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.isUiOverlayOpen || !this.activeInterior || !this.buildFurnitureType) return;
      if (isTouchPointerInput(pointer) || this.isPlacementPinned) return;
      const wp = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
      const tile = MapSystem.worldToTile(wp.x, wp.y);
      const t = getHouseInteriorTemplate(this.activeInterior.houseType);
      const tx = Math.max(0, Math.min(t.width - 1, tile.tx));
      const ty = Math.max(0, Math.min(t.height - 1, tile.ty));
      if (tx !== this.placementTile.tx || ty !== this.placementTile.ty) {
        this.placementTile = { tx, ty };
        this.redrawPlacementPreview();
        this.emitPlacementStatus();
        this.emitBuildAnchor();
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (this.isUiOverlayOpen || !this.activeInterior) return;
      if (pointer.rightButtonReleased()) {
        if (this.buildFurnitureType) {
          this.setFurnitureBuildMode(null);
        } else if (this.selectedFurnitureId) {
          this.selectFurniture(null);
        }
        return;
      }

      const wp = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;

      // 1. Check remote peer tap for public profile
      if (!this.buildFurnitureType) {
        const hitPeerId = this.pickRemotePeerAtWorld(wp.x, wp.y);
        if (hitPeerId) {
          const peer = this.networkSystem?.remotePlayers.get(hitPeerId);
          if (peer && this.onSelectRemotePlayer) {
            this.onSelectRemotePlayer(peer);
            return;
          }
        }
      }

      const tile = MapSystem.worldToTile(wp.x, wp.y);
      const t = getHouseInteriorTemplate(this.activeInterior.houseType);
      const tx = Math.max(0, Math.min(t.width - 1, tile.tx));
      const ty = Math.max(0, Math.min(t.height - 1, tile.ty));

      if (this.buildFurnitureType && this.isOwner) {
        const isTouch = isTouchPointerInput(pointer);
        this.placementTile = { tx, ty };
        if (isTouch) {
          const now = Date.now();
          if (this.isPlacementPinned && now - this.lastPinTapAt < 450) {
            this.confirmBuildPlacement(tx, ty);
            return;
          }
          this.lastPinTapAt = now;
          this.isPlacementPinned = true;
          this.redrawPlacementPreview();
          this.emitPlacementStatus();
          this.emitBuildAnchor();
          return;
        }
        this.redrawPlacementPreview();
        this.emitPlacementStatus();
        this.confirmBuildPlacement(tx, ty);
        return;
      }

      // 2. Owner clicking furniture selects/deselects it for Move/Rotate/Remove
      if (this.isOwner) {
        const clickedFurn = this.activeInterior.furniture.find(
          (f) => f.tileX === tx && f.tileY === ty
        );
        if (clickedFurn) {
          SoundSynth.playRustle();
          this.selectFurniture(
            this.selectedFurnitureId === clickedFurn.id ? null : clickedFurn.id
          );
          return;
        }
        if (this.selectedFurnitureId) {
          this.selectFurniture(null);
        }
      }

      // 3. Tapping exit doormat while standing near it triggers exit
      if (
        tx === t.doorTile.tx &&
        ty === t.doorTile.ty &&
        Math.hypot(this.playerTileX - t.doorTile.tx, this.playerTileY - t.doorTile.ty) <= 1.65
      ) {
        SoundSynth.playRustle();
        this.onRequestExitHouse?.();
      }
    });
  }

  private pickRemotePeerAtWorld(worldX: number, worldY: number): string | null {
    let bestId: string | null = null;
    let bestDepth = -Infinity;
    for (const [id, entry] of this.remotePlayerSprites) {
      if (!entry.sprite.visible) continue;
      const sb = entry.sprite.getBounds();
      const nb = entry.nameText.getBounds();
      const hit =
        (worldX >= sb.left - 8 &&
          worldX <= sb.right + 8 &&
          worldY >= sb.top - 8 &&
          worldY <= sb.bottom + 8) ||
        (worldX >= nb.left - 8 &&
          worldX <= nb.right + 8 &&
          worldY >= nb.top - 8 &&
          worldY <= nb.bottom + 8);
      if (hit && entry.sprite.depth >= bestDepth) {
        bestDepth = entry.sprite.depth;
        bestId = id;
      }
    }
    return bestId;
  }

  public triggerInteraction(): void {
    if (!this.activeInterior) return;
    if (this.nearbyExitDoor) {
      SoundSynth.playRustle();
      this.onRequestExitHouse?.();
      return;
    }
    if (this.isOwner && this.nearbyFurniture) {
      SoundSynth.playRustle();
      this.selectFurniture(this.nearbyFurniture.id);
    }
  }

  public triggerJump(): boolean {
    const nowMs = Date.now();
    const isAlreadyJumping =
      this.localJumpStartedAt > 0 && nowMs - this.localJumpStartedAt < this.localJumpDurationMs;
    const inCooldown = nowMs - this.lastLocalJumpEndAt < JUMP_COOLDOWN_MS;
    if (
      !canTriggerLocalJump({
        isUiOverlayOpen: this.isUiOverlayOpen,
        isDomTextInputFocused: isDomTextInputFocused(),
        isSeated: false,
        isGathering: false,
        isFishing: false,
        isAlreadyJumping,
        inCooldown,
      })
    ) {
      return false;
    }
    this.localJumpStartedAt = nowMs;
    this.localJumpDurationMs = JUMP_DURATION_MS;
    SoundSynth.playRustle();
    this.networkSystem?.triggerJump(nowMs);
    return true;
  }

  // ==================== UPDATE LOOP ====================

  private isPositionWalkable(tx: number, ty: number): boolean {
    if (!this.activeInterior) return false;
    const r = HouseInteriorScene.PLAYER_COLLISION_RADIUS;
    const corners: Array<[number, number]> = [
      [tx - r, ty - r],
      [tx + r, ty - r],
      [tx - r, ty + r],
      [tx + r, ty + r],
    ];
    for (const [cx, cy] of corners) {
      if (
        !isInteriorTileWalkable(
          this.activeInterior.houseType,
          this.activeInterior.furniture,
          cx,
          cy
        )
      ) {
        return false;
      }
    }
    return true;
  }

  private checkNearbyInteractions(): void {
    if (!this.activeInterior) return;
    const t = getHouseInteriorTemplate(this.activeInterior.houseType);
    const dExit = Math.hypot(
      this.playerTileX - t.doorTile.tx,
      this.playerTileY - t.doorTile.ty
    );
    this.nearbyExitDoor = dExit <= 1.38;

    this.nearbyFurniture = null;
    if (this.isOwner && !this.buildFurnitureType) {
      let bestDist = 1.35;
      for (const item of this.activeInterior.furniture) {
        const d = Math.hypot(this.playerTileX - item.tileX, this.playerTileY - item.tileY);
        if (d <= bestDist) {
          bestDist = d;
          this.nearbyFurniture = item;
        }
      }
    }

    let nextPrompt: {
      type: string;
      title: string;
      subtitle: string;
      actionKey: string;
      targetId: string;
    } | null = null;

    if (this.nearbyExitDoor) {
      nextPrompt = {
        type: 'house_exit',
        title: '🚪 အပြင်ထွက်',
        subtitle: 'မြို့ထဲသို့ ပြန်ထွက်ရန်',
        actionKey: 'E',
        targetId: 'house_exit',
      };
    } else if (this.nearbyFurniture && !this.selectedFurnitureId && !this.buildFurnitureType) {
      const spec = INTERIOR_FURNITURE_CATALOG[this.nearbyFurniture.type];
      nextPrompt = {
        type: 'furniture_manage',
        title: `${spec?.icon || '🪑'} ${spec?.shortName || 'ပရိဘောဂ'}`,
        subtitle: 'ရွှေ့ · လှည့် · သိမ်း',
        actionKey: 'E',
        targetId: `furn_${this.nearbyFurniture.id}`,
      };
    }

    const nextId = nextPrompt ? nextPrompt.targetId : null;
    if (nextId !== this.lastEmittedPromptId) {
      this.lastEmittedPromptId = nextId;
      this.onInteractionChange?.(nextPrompt ? { ...nextPrompt, manageBuilding: null } : null);
    }
  }

  private emitScreenAnchors(): void {
    const cam = this.cameras?.main;
    if (!cam || !this.playerSprite) return;
    const z = cam.zoom && cam.zoom > 0 ? cam.zoom : 1;
    const vw = this.scale?.width || window.innerWidth;
    const vh = this.scale?.height || window.innerHeight;

    if (this.onPlayerScreenAnchorChange) {
      if (
        this.isUiOverlayOpen ||
        (!this.lastEmittedPromptId && !this.buildFurnitureType && !this.selectedFurnitureId)
      ) {
        if (this.lastPlayerAnchorKey !== 'none') {
          this.lastPlayerAnchorKey = 'none';
          this.onPlayerScreenAnchorChange(null);
        }
      } else {
        const sx = Math.round((this.playerSprite.x - cam.worldView.x) * z);
        const sy = Math.round((this.playerSprite.y - 16 - cam.worldView.y) * z);
        const key = `${Math.round(sx / 4)}|${Math.round(sy / 4)}|${Math.round(vw)}|${Math.round(vh)}`;
        if (key !== this.lastPlayerAnchorKey) {
          this.lastPlayerAnchorKey = key;
          this.onPlayerScreenAnchorChange({
            x: sx,
            y: sy,
            viewportWidth: vw,
            viewportHeight: vh,
          });
        }
      }
    }
    this.emitBuildAnchor();
  }

  private emitBuildAnchor(): void {
    if (!this.onBuildTargetScreenAnchorChange) return;
    const cam = this.cameras?.main;
    const selectedFurn =
      !this.buildFurnitureType && this.selectedFurnitureId && this.activeInterior
        ? this.activeInterior.furniture.find((f) => f.id === this.selectedFurnitureId) ?? null
        : null;
    if (!cam || (!this.buildFurnitureType && !selectedFurn) || this.isUiOverlayOpen) {
      if (this.lastBuildAnchorKey !== 'none') {
        this.lastBuildAnchorKey = 'none';
        this.onBuildTargetScreenAnchorChange(null);
      }
      return;
    }
    const z = cam.zoom && cam.zoom > 0 ? cam.zoom : 1;
    const vw = this.scale?.width || window.innerWidth;
    const vh = this.scale?.height || window.innerHeight;
    const targetTile = this.buildFurnitureType
      ? this.placementTile
      : { tx: selectedFurn!.tileX, ty: selectedFurn!.tileY };
    const wp = MapSystem.tileToWorld(targetTile.tx, targetTile.ty);
    const sx = Math.round((wp.x - cam.worldView.x) * z);
    const sy = Math.round((wp.y - cam.worldView.y) * z);
    const key = `${Math.round(sx / 4)}|${Math.round(sy / 4)}|${Math.round(vw)}|${Math.round(vh)}`;
    if (key !== this.lastBuildAnchorKey) {
      this.lastBuildAnchorKey = key;
      this.onBuildTargetScreenAnchorChange({
        x: sx,
        y: sy,
        viewportWidth: vw,
        viewportHeight: vh,
      });
    }
  }

  private syncLocalPlayerTransform(nowMs: number): void {
    if (!this.playerSprite) return;
    const wp = MapSystem.tileToWorld(this.playerTileX, this.playerTileY);
    const jumpSample = sampleJumpVisualState(this.localJumpStartedAt, this.localJumpDurationMs, nowMs);
    if (!jumpSample.isJumping && this.localJumpStartedAt > 0) {
      this.localJumpStartedAt = 0;
      this.lastLocalJumpEndAt = nowMs;
    }
    const elevatedY = wp.y - jumpSample.elevationPx;
    const depth = (this.playerTileX + this.playerTileY) * 100 + 52;
    const rowOffset = this.getDirectionRowOffset(this.playerDirection);

    this.playerSprite.setPosition(wp.x, elevatedY + 16);
    this.playerSprite.setDepth(depth);
    this.playerSprite.setScale(
      jumpSample.isJumping ? jumpSample.scaleX : CHARACTER_WORLD_SCALE,
      jumpSample.isJumping ? jumpSample.scaleY : CHARACTER_WORLD_SCALE
    );
    this.playerSprite.setFrame(
      resolveJumpSpriteFramePose({
        dirRowOffset: rowOffset,
        isMoving: this.isMoving,
        walkStep: this.isMoving ? this.playerLastStep : this.playerSettleMs > 30 ? this.playerLastStep : 0,
        jumpSample,
      })
    );
    this.syncLayerTransformsToBase(this.playerClothingLayerSlots, this.playerSprite, depth);

    if (this.playerShadow) {
      this.playerShadow.setPosition(wp.x + 1.5, wp.y + 16.5);
      this.playerShadow.setDepth((this.playerTileX + this.playerTileY) * 100 + 21);
      if (jumpSample.isJumping) {
        this.playerShadow.setScale(jumpSample.shadowScaleX, jumpSample.shadowScaleY);
        this.playerShadow.setAlpha(jumpSample.shadowAlpha);
      } else {
        this.playerShadow.setScale(0.95, 0.72);
        this.playerShadow.setAlpha(0.48);
      }
    }

    this.playerNameplate?.setPosition(wp.x, elevatedY - 29, this.cameras?.main?.zoom || 1);
    this.playerNameplate?.updateAnimation(
      nowMs,
      !this.qualityProfile || this.qualityProfile.level !== 'low'
    );
  }

  private destroyRemoteSprite(playerId: string): void {
    const entry = this.remotePlayerSprites.get(playerId);
    if (!entry) return;
    for (const l of Object.values(entry.clothingLayers)) {
      l?.destroy();
    }
    entry.sprite.destroy();
    entry.shadow.destroy();
    entry.nameplate.destroy();
    this.remotePlayerSprites.delete(playerId);
  }

  private updateRemotePeersInside(dt: number, delta: number, time: number): void {
    if (!this.activeInterior || !this.networkSystem) return;
    const houseId = this.activeInterior.houseId;
    const t = getHouseInteriorTemplate(this.activeInterior.houseType);

    const activeIdsInHouse = new Set<string>();
    const remoteLerp = 1 - Math.exp(-12 * dt);

    for (const [id, peer] of this.networkSystem.remotePlayers) {
      if ((peer.interiorHouseId ?? null) !== houseId) continue;
      activeIdsInHouse.add(id);

      let entry = this.remotePlayerSprites.get(id);
      const clampedTargetX =
        peer.targetTileX >= 0 && peer.targetTileX <= t.width - 1
          ? peer.targetTileX
          : t.spawnTile.tx;
      const clampedTargetY =
        peer.targetTileY >= 0 && peer.targetTileY <= t.height - 1
          ? peer.targetTileY
          : t.spawnTile.ty;

      if (!entry) {
        const initX =
          peer.tileX >= 0 && peer.tileX <= t.width - 1 ? peer.tileX : clampedTargetX;
        const initY =
          peer.tileY >= 0 && peer.tileY <= t.height - 1 ? peer.tileY : clampedTargetY;
        const wp = MapSystem.tileToWorld(initX, initY);
        const shadow = this.add.image(wp.x + 1.5, wp.y + 16.5, 'shadow_round');
        shadow.setOrigin(0.5, 0.5).setAlpha(0.46).setScale(0.95, 0.72);
        const tex = PixelArtGenerator.ensurePlayerAppearanceTexture(this.textures, {
          gender: peer.gender === 'female' ? 'female' : 'male',
          faceShape: peer.faceShape,
          hairStyle: peer.hairStyle,
          hairColor: peer.hairColor,
          skinTone: peer.skinTone,
          hideBaseSkirt: Boolean(peer.equippedClothing?.pants || peer.equippedClothing?.suit),
          hideBaseBoots: Boolean(peer.equippedClothing?.shoes),
        });
        const sprite = this.add.sprite(wp.x, wp.y + 16, tex, this.getDirectionRowOffset(peer.direction));
        sprite.setOrigin(0.5, 0.90).setScale(CHARACTER_WORLD_SCALE).setInteractive({ useHandCursor: true });
        const nameplate = new PlayerNameplateVisual({
          scene: this,
          x: wp.x,
          y: wp.y - 28,
          name: peer.name || 'ကစားသမား',
          level: peer.level ?? 1,
          title: peer.equippedTitle,
          isLocal: false,
          depth: 25049,
          interactive: true,
        });
        const nameText = nameplate.textObj;

        const clothingLayers: Partial<Record<ClothingEquipmentSlot, Phaser.GameObjects.Sprite | null>> = {};
        this.syncOutfitLayerSprites(
          clothingLayers,
          peer.equippedClothing,
          peer.gender === 'female' ? 'female' : 'male',
          sprite
        );
        entry = {
          sprite,
          shadow,
          nameText,
          nameplate,
          clothingLayers,
          animCycle: 0,
          settleMs: 0,
          lastStep: 0,
          jumpStartedAt: 0,
          jumpDurationMs: JUMP_DURATION_MS,
        };
        this.remotePlayerSprites.set(id, entry);
      }

      const prevX = peer.tileX >= 0 && peer.tileX <= t.width - 1 ? peer.tileX : clampedTargetX;
      const prevY = peer.tileY >= 0 && peer.tileY <= t.height - 1 ? peer.tileY : clampedTargetY;
      const gap = Math.hypot(clampedTargetX - prevX, clampedTargetY - prevY);
      if (gap > 5) {
        peer.tileX = clampedTargetX;
        peer.tileY = clampedTargetY;
      } else {
        peer.tileX = prevX + (clampedTargetX - prevX) * remoteLerp;
        peer.tileY = prevY + (clampedTargetY - prevY) * remoteLerp;
        if (Math.hypot(clampedTargetX - peer.tileX, clampedTargetY - peer.tileY) < 0.01) {
          peer.tileX = clampedTargetX;
          peer.tileY = clampedTargetY;
        }
      }

      const stepDist = Math.hypot(peer.tileX - prevX, peer.tileY - prevY);
      const isPeerMoving = peer.isMoving || stepDist > 0.0025;
      const { x: rx, y: ry } = MapSystem.tileToWorld(peer.tileX, peer.tileY);
      const rNowMs = Date.now();
      const rJump = sampleJumpVisualState(entry.jumpStartedAt, entry.jumpDurationMs, rNowMs);
      if (!rJump.isJumping && entry.jumpStartedAt > 0) {
        entry.jumpStartedAt = 0;
      }
      const rElevatedY = ry - rJump.elevationPx;
      const rDepth = (peer.tileX + peer.tileY) * 100 + 52;
      const rRow = this.getDirectionRowOffset(peer.direction);

      entry.sprite.setPosition(rx, rElevatedY + 16).setDepth(rDepth);
      entry.nameplate.setPosition(rx, rElevatedY - 29, this.cameras?.main?.zoom || 1);
      entry.nameplate.updateAnimation(
        time,
        !this.qualityProfile || this.qualityProfile.level !== 'low'
      );

      if (isPeerMoving) {
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );
        entry.animCycle += dt * 4.5 * 1.65;
        const rStep = HouseInteriorScene.WALK_FRAME_SEQUENCE[Math.floor(entry.animCycle) % 4];
        entry.lastStep = rStep;
        entry.settleMs = rStep !== 0 ? 85 : 0;
        entry.sprite.setFrame(
          resolveJumpSpriteFramePose({
            dirRowOffset: rRow,
            isMoving: true,
            walkStep: rStep,
            jumpSample: rJump,
          })
        );
      } else if (entry.settleMs > 0) {
        entry.settleMs = Math.max(0, entry.settleMs - delta);
        const activeStride = entry.settleMs > 30;
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );
        entry.sprite.setFrame(
          resolveJumpSpriteFramePose({
            dirRowOffset: rRow,
            isMoving: activeStride,
            walkStep: activeStride ? entry.lastStep : 0,
            jumpSample: rJump,
          })
        );
      } else {
        entry.lastStep = 0;
        entry.animCycle = 0;
        const breath = Math.floor(time / 880) % 2 === 0 ? 0 : 3;
        entry.sprite.setScale(
          rJump.isJumping ? rJump.scaleX : CHARACTER_WORLD_SCALE,
          rJump.isJumping ? rJump.scaleY : CHARACTER_WORLD_SCALE
        );
        entry.sprite.setFrame(
          resolveJumpSpriteFramePose({
            dirRowOffset: rRow,
            isMoving: false,
            walkStep: breath,
            jumpSample: rJump,
          })
        );
      }

      this.syncLayerTransformsToBase(entry.clothingLayers, entry.sprite, rDepth);
      entry.shadow.setPosition(rx + 1.5, ry + 16.5).setDepth((peer.tileX + peer.tileY) * 100 + 21);
      if (rJump.isJumping) {
        entry.shadow.setScale(rJump.shadowScaleX, rJump.shadowScaleY).setAlpha(rJump.shadowAlpha);
      } else {
        entry.shadow.setScale(0.95, 0.72).setAlpha(0.46);
      }
    }

    // Remove peers who exited or left room
    for (const id of Array.from(this.remotePlayerSprites.keys())) {
      if (!activeIdsInHouse.has(id)) {
        this.destroyRemoteSprite(id);
      }
    }
  }

  public update(time: number, delta: number): void {
    if (!this.activeInterior || !this.playerSprite) return;

    const dt = Math.min(delta / 1000, 0.05);
    const houseId = this.activeInterior.houseId;

    let rawVx = 0;
    let rawVy = 0;
    const blockKeys = this.isUiOverlayOpen || isDomTextInputFocused();
    if (!blockKeys) {
      if (this.cursors?.left.isDown || this.wasdKeys?.A.isDown) rawVx -= 1;
      if (this.cursors?.right.isDown || this.wasdKeys?.D.isDown) rawVx += 1;
      if (this.cursors?.up.isDown || this.wasdKeys?.W.isDown) rawVy -= 1;
      if (this.cursors?.down.isDown || this.wasdKeys?.S.isDown) rawVy += 1;
    }
    if (
      rawVx === 0 &&
      rawVy === 0 &&
      (Math.abs(this.joystickVector.x) > 0.06 || Math.abs(this.joystickVector.y) > 0.06)
    ) {
      rawVx = this.joystickVector.x;
      rawVy = this.joystickVector.y;
    }

    const inputMag = Math.hypot(rawVx, rawVy);
    let targetVx = 0;
    let targetVy = 0;
    if (inputMag > 0.06) {
      const clamped = Math.min(1, inputMag);
      targetVx = (rawVx / inputMag) * clamped;
      targetVy = (rawVy / inputMag) * clamped;
    }

    const accelRate = targetVx !== 0 || targetVy !== 0 ? 18 : 22;
    const smoothLerp = 1 - Math.exp(-accelRate * dt);
    this.smoothMoveX += (targetVx - this.smoothMoveX) * smoothLerp;
    this.smoothMoveY += (targetVy - this.smoothMoveY) * smoothLerp;
    if (Math.abs(this.smoothMoveX) < 0.015 && targetVx === 0) this.smoothMoveX = 0;
    if (Math.abs(this.smoothMoveY) < 0.015 && targetVy === 0) this.smoothMoveY = 0;

    const smoothMag = Math.hypot(this.smoothMoveX, this.smoothMoveY);
    this.isMoving = smoothMag > 0.04;

    if (this.isMoving) {
      // Same isometric screen-to-tile transform as WorldScene
      const tileDx = this.smoothMoveX / 2 + this.smoothMoveY;
      const tileDy = this.smoothMoveY - this.smoothMoveX / 2;
      const dirLen = Math.hypot(tileDx, tileDy) || 1;
      const stepDist =
        HouseInteriorScene.MOVE_SPEED_TILES_PER_SEC * Math.min(1, smoothMag) * dt;
      const moveX = (tileDx / dirLen) * stepDist;
      const moveY = (tileDy / dirLen) * stepDist;

      if (Math.abs(this.smoothMoveX) > Math.abs(this.smoothMoveY) * 1.15) {
        this.playerDirection = this.smoothMoveX > 0 ? 'right' : 'left';
      } else if (Math.abs(this.smoothMoveY) > Math.abs(this.smoothMoveX) * 1.15) {
        this.playerDirection = this.smoothMoveY > 0 ? 'down' : 'up';
      } else if (Math.abs(moveX) > Math.abs(moveY)) {
        this.playerDirection = moveX > 0 ? 'right' : 'left';
      } else {
        this.playerDirection = moveY > 0 ? 'down' : 'up';
      }

      const nextX = this.playerTileX + moveX;
      const nextY = this.playerTileY + moveY;
      if (this.isPositionWalkable(nextX, nextY)) {
        this.playerTileX = nextX;
        this.playerTileY = nextY;
      } else if (this.isPositionWalkable(nextX, this.playerTileY)) {
        this.playerTileX = nextX;
      } else if (this.isPositionWalkable(this.playerTileX, nextY)) {
        this.playerTileY = nextY;
      }

      const effectiveTiles = Math.min(1, smoothMag) * HouseInteriorScene.MOVE_SPEED_TILES_PER_SEC;
      this.playerAnimCycle += dt * effectiveTiles * 1.65;
      const walkStep =
        HouseInteriorScene.WALK_FRAME_SEQUENCE[Math.floor(this.playerAnimCycle) % 4];
      this.playerLastStep = walkStep;
      this.playerSettleMs = walkStep !== 0 ? 85 : 0;

      this.netPositionAccumMs += delta;
      if (this.netPositionAccumMs >= 90) {
        this.netPositionAccumMs = 0;
        this.networkSystem?.broadcastPosition(
          this.playerTileX,
          this.playerTileY,
          this.playerDirection,
          true,
          'idle',
          undefined,
          houseId
        );
      }
      this.wasMovingLastFrame = true;
    } else {
      if (this.playerSettleMs > 0) {
        this.playerSettleMs = Math.max(0, this.playerSettleMs - delta);
      } else {
        this.playerLastStep = 0;
        this.playerAnimCycle = 0;
      }
      if (this.wasMovingLastFrame) {
        this.wasMovingLastFrame = false;
        this.netPositionAccumMs = 0;
        this.networkSystem?.broadcastActionState(
          this.playerTileX,
          this.playerTileY,
          this.playerDirection,
          'idle',
          undefined,
          houseId
        );
      }
    }

    const nowMs = Date.now();
    this.syncLocalPlayerTransform(nowMs);
    this.updateRemotePeersInside(dt, delta, time);
    this.updateIndoorPets(dt, time);
    this.checkNearbyInteractions();
    this.emitScreenAnchors();

    // Subtle flicker on fireplace/lamp glow pools
    if (this.furnitureGlowObjects.length > 0) {
      const pulse = 0.13 + Math.sin(time * 0.006) * 0.025;
      for (const glow of this.furnitureGlowObjects) {
        (glow as Phaser.GameObjects.Arc).setAlpha(pulse);
      }
    }
  }

  private updateIndoorPets(dt: number, time: number): void {
    if (!this.activeInterior || !this.networkSystem) return;
    const houseId = this.activeInterior.houseId;
    const t = getHouseInteriorTemplate(this.activeInterior.houseType);
    const pets = (this.networkSystem.playerPets || {}) as Record<string, PlayerPetRecord>;
    const states = (this.networkSystem.petStates || {}) as Record<string, PetMotionState>;
    const careMap = (this.networkSystem.petCareState || {}) as Record<string, PetCareState>;
    const localUid = this.networkSystem.localPlayerId || '';
    const active = new Set<string>();

    for (const [petId, rec] of Object.entries(pets)) {
      const st = states[petId];
      if (!st || rec.species !== 'cat' || st.locationScope !== 'interior' || st.houseId !== houseId) continue;
      const breed = getPetBreedDef(rec.breedId);
      if (!breed || !this.textures.exists(breed.spriteKey)) continue;
      active.add(petId);

      let vis = this.indoorPetVisuals.get(petId);
      if (!vis) {
        const wp = MapSystem.tileToWorld(st.tileX, st.tileY);
        const sprite = this.add
          .sprite(wp.x, wp.y + 16, breed.spriteKey, 2)
          .setOrigin(0.5, 0.88)
          .setScale(breed.scale)
          .setInteractive({ useHandCursor: true });
        sprite.on('pointerdown', () => {
          if (this.onSelectPet) this.onSelectPet(petId);
        });
        const label = this.add
          .text(wp.x, wp.y - 24, rec.name, {
            fontSize: '11px',
            color: '#fef3c7',
            backgroundColor: 'rgba(18, 22, 28, 0.78)',
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(25052);
        vis = {
          sprite,
          label,
          tileX: st.tileX,
          tileY: st.tileY,
          targetX: st.tileX,
          targetY: st.tileY,
          nextThinkAt: time + 1800,
          pose: 2,
          flipX: false,
        };
        this.indoorPetVisuals.set(petId, vis);
      }

      const care = careMap[petId];
      const isHungry = Boolean(care && care.hunger < PET_HUNGRY_THRESHOLD);

      if (st.mode === 'carried' && st.carriedByUid) {
        if (st.carriedByUid === localUid) {
          vis.tileX = this.playerTileX;
          vis.tileY = this.playerTileY + 0.08;
        }
        vis.pose = 5; // happy when carried
      } else {
        if (time >= vis.nextThinkAt) {
          vis.nextThinkAt = time + 2600 + Math.random() * 2600;
          if (isHungry && rec.ownerId === localUid) {
            // Hungry cat approaches owner gently with a subtle meow cue
            vis.targetX = this.playerTileX + (Math.random() - 0.5) * 0.8;
            vis.targetY = this.playerTileY + 0.45;
          } else if (st.mode === 'home' || Math.random() < 0.35) {
            vis.targetX = st.homeTileX;
            vis.targetY = st.homeTileY;
          } else {
            // Pick a cozy indoor roaming spot avoiding furniture walls
            const rx = Math.max(0.8, Math.min(t.width - 1.8, Math.random() * (t.width - 2)));
            const ry = Math.max(1.2, Math.min(t.height - 1.4, Math.random() * (t.height - 2)));
            if (isInteriorTileWalkable(this.activeInterior.houseType, this.activeInterior.furniture, rx, ry)) {
              vis.targetX = rx;
              vis.targetY = ry;
            }
          }
        }
        const dx = vis.targetX - vis.tileX;
        const dy = vis.targetY - vis.tileY;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.22) {
          const speed = isHungry ? 1.9 : 1.35;
          const nx = vis.tileX + (dx / dist) * speed * dt;
          const ny = vis.tileY + (dy / dist) * speed * dt;
          if (isInteriorTileWalkable(this.activeInterior.houseType, this.activeInterior.furniture, nx, ny)) {
            vis.tileX = nx;
            vis.tileY = ny;
          } else {
            vis.targetX = vis.tileX;
            vis.targetY = vis.tileY;
          }
          vis.flipX = dx > 0.03;
          vis.pose = isHungry ? ((Math.floor(time / 145) % 2 === 0 ? 2 : 1) as 1 | 2) : ((Math.floor(time / 205) % 2) as 0 | 1);
        } else {
          const nearBed = Math.hypot(vis.tileX - st.homeTileX, vis.tileY - st.homeTileY) < 0.8;
          vis.pose = st.animation === 'happy' ? 5 : nearBed ? 4 : 3;
        }
      }

      const wp = MapSystem.tileToWorld(vis.tileX, vis.tileY);
      const liftY = st.mode === 'carried' ? -22 : 0;
      const breathY = vis.pose === 0 || vis.pose === 4 ? 1 + Math.sin(time * 0.0028) * 0.032 : 1;
      const hop = vis.pose === 5 && st.mode !== 'carried' ? Math.abs(Math.sin(time * 0.009)) * -3.0 : 0;
      vis.sprite.setScale(1, breathY);
      vis.sprite.setPosition(wp.x, wp.y + 16 + liftY + hop);
      vis.sprite.setFrame(vis.pose);
      vis.sprite.setFlipX(vis.flipX);
      vis.sprite.setDepth((vis.tileX + vis.tileY) * 100 + (st.mode === 'carried' ? 60 : 48));
      vis.label.setText(isHungry ? `Meow! 🐟 ${rec.name}` : rec.name);
      vis.label.setPosition(Math.round(wp.x), Math.round(wp.y - 24 + liftY));
      vis.label.setVisible(this.contextualHudVisible || isHungry);
    }

    for (const [petId, vis] of Array.from(this.indoorPetVisuals.entries())) {
      if (!active.has(petId)) {
        vis.sprite.destroy();
        vis.label.destroy();
        this.indoorPetVisuals.delete(petId);
      }
    }
  }
}
