/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { createServer } from '../../server';
import {
  AUNTY_GYI_CATALOG,
  CHARACTER_FRAME_HEIGHT,
  CHARACTER_FRAME_WIDTH,
  CHARACTER_SPRITE_RES_MULTIPLIER,
  CHARACTER_WORLD_SCALE,
  MAP_CONFIG,
} from '../../src/game/constants';
import {
  HAIR_STYLES_FEMALE,
  HAIR_STYLES_MALE,
  NATURAL_HAIR_COLORS,
  NATURAL_SKIN_TONES,
  getDefaultAppearanceForGender,
  normalizeHairColor,
  normalizeHairStyle,
  normalizeSkinTone,
} from '../../src/game/data/AppearanceCatalog';
import { FARM_COUNTRYSIDE_MARKET_VENDOR } from '../../src/game/farming/wateringConfig';
import { PRE_GRANTED_LEVEL_100_ACCOUNTS } from '../../src/game/progression/levelProgression';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { getCharacterPoseMetrics } from '../../src/game/textures/CharacterAnatomy';
import { NPC_CHARACTER_DESIGN_PRESETS } from '../../src/game/textures/CharacterArtRenderer';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { createStarterInventorySlots } from '../economy/inventoryAuthority';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import {
  DailyTaskAndLevelService,
  STEP83_LEVEL100_REGISTRY_KEY,
} from '../progression/dailyTaskAndLevelService';
import {
  DOPlayerSaveRecord,
  DOStorageAdapter,
  PlayerSaveFoundationService,
  getPlayerSaveStorageKey,
  getStep84TransitionStorageKey,
} from '../save/playerSaveFoundation';

class MemoryDOStorage implements DOStorageAdapter {
  public store = new Map<string, any>();

  public async get<T = any>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (JSON.parse(JSON.stringify(val)) as T);
  }

  public async put<T = any>(key: string, value: T): Promise<void> {
    this.store.set(key, JSON.parse(JSON.stringify(value)));
  }
}

function createMockDOState(storage: MemoryDOStorage) {
  let pending: Promise<any> = Promise.resolve();
  return {
    storage,
    blockConcurrencyWhile: <T>(cb: () => Promise<T>): Promise<T> => {
      const next = pending.then(() => cb());
      pending = next.catch(() => undefined);
      return next;
    },
    waitForReady: () => pending,
  };
}

function testSemiRealisticAnatomyAndHdScale(): void {
  assert.equal(CHARACTER_SPRITE_RES_MULTIPLIER, 3);
  assert.equal(CHARACTER_FRAME_WIDTH, 96);
  assert.equal(CHARACTER_FRAME_HEIGHT, 132);
  assert.ok(Math.abs(CHARACTER_WORLD_SCALE - 1 / 3) < 1e-9);
  assert.ok(Math.abs(CHARACTER_FRAME_WIDTH * CHARACTER_WORLD_SCALE - 32) < 1e-6);
  assert.ok(Math.abs(CHARACTER_FRAME_HEIGHT * CHARACTER_WORLD_SCALE - 44) < 1e-6);

  for (const gender of ['male', 'female'] as const) {
    for (let frame = 0; frame < 20; frame++) {
      const m = getCharacterPoseMetrics(gender, frame);
      for (const [k, v] of Object.entries(m)) {
        if (typeof v === 'number') {
          assert.ok(Number.isFinite(v), `Frame ${frame} ${gender} metric ${k} must be finite`);
        }
      }
      // Feet anchor strictly at ~0.90 of 44 logical units = 39.6
      assert.ok(
        Math.abs(m.groundY - 39.6) < 0.01,
        `Frame ${frame} ${gender} groundY must anchor at 39.6 (got ${m.groundY})`
      );
      // Semi-realistic proportions: head + full torso + leg height ~ 34 logical units (~3.5x-4.0x head height)
      const headHeight = m.headH;
      const bodySpan = m.groundY - m.headTopY;
      const ratio = bodySpan / headHeight;
      assert.ok(
        ratio >= 3.2 && ratio <= 4.3,
        `Frame ${frame} ${gender} head-to-body ratio should be semi-realistic (~3.2-4.3), got ${ratio.toFixed(2)}`
      );
    }
  }

  // Male vs female silhouette differentiation
  const maleIdle = getCharacterPoseMetrics('male', 0);
  const femaleIdle = getCharacterPoseMetrics('female', 0);
  assert.ok(maleIdle.shoulderHalfW > femaleIdle.shoulderHalfW, 'Male shoulders wider than female');
  assert.ok(femaleIdle.waistHalfW < maleIdle.waistHalfW, 'Female waist slimmer than male');

  console.log('✓ Test 1: Semi-realistic anatomy, 3x HD dimensions (96x132), and 0.90 foot anchoring verified');
}

function testAllTwelveIndividualizedNpcs(): void {
  const expectedKeys = [
    'npc_elder',
    'npc_clerk',
    'npc_baker',
    'npc_merchant',
    'npc_west_merchant',
    'npc_settler',
    'npc_market_vendor',
    'npc_blacksmith',
    'npc_grocer',
    'npc_florist',
    'npc_countryside_vendor',
    'npc_farmer',
  ];

  assert.equal(Object.keys(NPC_CHARACTER_DESIGN_PRESETS).length, 12, 'Exactly 12 NPC presets required');
  for (const key of expectedKeys) {
    assert.ok(NPC_CHARACTER_DESIGN_PRESETS[key], `Missing NPC design preset: ${key}`);
  }

  // Verify zero clone visual signatures across all 12 NPCs
  const signatures = new Set<string>();
  for (const key of expectedKeys) {
    const p = NPC_CHARACTER_DESIGN_PRESETS[key];
    const sig = [
      p.gender,
      p.build,
      p.hairStyle,
      p.hairColor,
      p.skinColor,
      p.clothesColor,
      p.accentColor,
      p.irisColor,
      p.facialHair || 'none',
      p.headwear || 'none',
      p.prop || 'none',
      p.glasses ? 'glasses' : 'no_glasses',
    ].join('|');
    assert.equal(signatures.has(sig), false, `Duplicate NPC design signature for ${key}: ${sig}`);
    signatures.add(sig);
  }

  assert.equal(FARM_COUNTRYSIDE_MARKET_VENDOR.spriteKey, 'npc_countryside_vendor');

  // Verify WorldScene.ts wires all individualized NPC keys and uses CHARACTER_WORLD_SCALE (no 0.5 sprite scales)
  const worldSceneSrc = fs.readFileSync(path.resolve('src/game/scenes/WorldScene.ts'), 'utf8');
  const pixelGenSrc = fs.readFileSync(path.resolve('src/game/textures/PixelArtGenerator.ts'), 'utf8');
  assert.ok(pixelGenSrc.includes('NPC_CHARACTER_DESIGN_PRESETS'), 'PixelArtGenerator.ts must iterate NPC_CHARACTER_DESIGN_PRESETS');
  for (const key of expectedKeys) {
    if (key === 'npc_countryside_vendor') {
      assert.ok(
        worldSceneSrc.includes('FARM_COUNTRYSIDE_MARKET_VENDOR.spriteKey'),
        'WorldScene.ts must spawn npc_countryside_vendor via FARM_COUNTRYSIDE_MARKET_VENDOR.spriteKey'
      );
    } else {
      assert.ok(worldSceneSrc.includes(`'${key}'`), `WorldScene.ts must reference ${key}`);
    }
  }
  const interiorSceneSrc = fs.readFileSync(path.resolve('src/game/scenes/HouseInteriorScene.ts'), 'utf8');
  assert.ok(
    worldSceneSrc.includes('CHARACTER_WORLD_SCALE') && interiorSceneSrc.includes('CHARACTER_WORLD_SCALE'),
    'Both scenes must scale characters using CHARACTER_WORLD_SCALE'
  );
  assert.ok(
    !/sprite\.setScale\(\s*0\.5/.test(worldSceneSrc) && !/sprite\.setScale\(\s*0\.5/.test(interiorSceneSrc),
    'Legacy chibi 0.5 character sprite scaling must be fully replaced'
  );

  console.log('✓ Test 2: All 12 individualized NPCs (zero clones) and HD scene scale verified');
}

function testAppearanceCatalogAndFashionPreservation(): void {
  assert.ok(HAIR_STYLES_MALE.length >= 6);
  assert.ok(HAIR_STYLES_FEMALE.length >= 6);
  assert.ok(NATURAL_HAIR_COLORS.length >= 7);
  assert.equal(NATURAL_SKIN_TONES.length, 5);

  // Legacy hex tones migrate cleanly without crashing or keeping plastic defaults
  assert.ok(normalizeSkinTone('#d97706', 'male') !== '#d97706');
  assert.ok(normalizeHairColor('#292524', 'male') !== '#292524');
  assert.equal(normalizeHairStyle('unknown_legacy_style', 'female'), 'countryside_waves');
  assert.equal(normalizeHairStyle('tidy_crop', 'male'), 'tidy_crop');
  // Cross-gender style guard falls back safely
  assert.equal(normalizeHairStyle('braided_crown', 'male'), 'classic_taper');

  // Legacy Save V2 migration with missing hairStyle
  const migrated = SaveSystem.migrateGameState({
    version: 2,
    player: {
      name: 'LegacyPlayer',
      gender: 'female',
      skinTone: '#f59e0b',
      hairColor: '#78350f',
      clothesColor: '#10b981',
      coins: 999,
      currentTool: 'axe_basic',
      ownedClothing: ['hat_straw_sun', 'suit_rose_dress'],
      equippedClothing: { hat: 'hat_straw_sun', suit: 'suit_rose_dress' },
    },
  });
  assert.equal(migrated.version, CURRENT_SAVE_VERSION);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.player.hairStyle, 'countryside_waves');
  assert.equal(migrated.inventory.coins, 999);
  assert.deepEqual(migrated.player.ownedClothing, ['hat_straw_sun', 'suit_rose_dress']);

  // Verify all 12 AUNTY_GYI_CATALOG items keep exact original IDs, categories & Gold prices
  const expectedCatalog: Array<{ id: string; price: number; slot: string }> = [
    { id: 'suit_noble_coat', price: 90, slot: 'suit' },
    { id: 'suit_rose_dress', price: 90, slot: 'suit' },
    { id: 'hat_straw_sun', price: 35, slot: 'hat' },
    { id: 'hat_plum_beret', price: 45, slot: 'hat' },
    { id: 'shoes_leather_boots', price: 30, slot: 'shoes' },
    { id: 'shoes_sky_sneakers', price: 40, slot: 'shoes' },
    { id: 'tshirt_coral_sunset', price: 25, slot: 'tshirt' },
    { id: 'tshirt_mint_breeze', price: 32, slot: 'tshirt' },
    { id: 'pants_classic_denim', price: 30, slot: 'pants' },
    { id: 'pants_olive_chino', price: 38, slot: 'pants' },
    { id: 'acc_crimson_scarf', price: 28, slot: 'accessory' },
    { id: 'acc_satchel_bag', price: 42, slot: 'accessory' },
  ];
  assert.ok(AUNTY_GYI_CATALOG.length >= 28);
  for (const exp of expectedCatalog) {
    const item = AUNTY_GYI_CATALOG.find((x) => x.itemId === exp.id);
    assert.ok(item, `Missing clothing item: ${exp.id}`);
    assert.equal(item.goldPrice, exp.price, `${exp.id} price must remain ${exp.price}`);
    assert.equal(item.equipmentSlot, exp.slot, `${exp.id} slot must remain ${exp.slot}`);
  }

  console.log('✓ Test 3: Appearance catalog, legacy save fallback & all 12 clothing items/prices verified');
}

async function testIdempotentServerMigrationAndGameRoomDO(): Promise<void> {
  const storage = new MemoryDOStorage();
  const ledger = new FarmPlotServerLedger();
  const foundation = new PlayerSaveFoundationService();

  // Confirmed Level 100 Owner UID with existing clothes, gold, inventory & ownedClothing
  const ownerUid = 'vASBuI8hZBSJn6zLxOtIfuWg0hr2';
  const ownerEmail = PRE_GRANTED_LEVEL_100_ACCOUNTS[ownerUid];
  assert.ok(ownerEmail, 'Owner UID exists in confirmed Level 100 registry');

  const initialSlots = [
    ...createStarterInventorySlots(),
    { item: 'wood' as any, quantity: 45 },
    { item: 'crop_rice' as any, quantity: 12 },
  ];
  ledger.seedAuthoritativeEconomy(
    ownerUid,
    {
      gold: 5000,
      inventorySlots: initialSlots,
      ownedClothing: ['hat_straw_sun', 'tshirt_coral_sunset', 'pants_classic_denim', 'suit_noble_coat'],
    },
    true
  );
  await storage.put('playerGoldBalances', ledger.getEconomyPersistPayload().goldBalances);
  await storage.put('playerInventories', ledger.getEconomyPersistPayload().inventories);
  await storage.put('playerOwnedClothing', ledger.getEconomyPersistPayload().ownedClothing);

  const progService = new DailyTaskAndLevelService(storage, ledger);
  await progService.applyOneTimeLevel100Grants(Date.now());
  const registryBefore = await storage.get<any>(STEP83_LEVEL100_REGISTRY_KEY);
  assert.ok(registryBefore?.grantedUids?.includes(ownerUid));

  const legacyDORecord: DOPlayerSaveRecord = {
    schemaVersion: 2,
    uid: ownerUid,
    saveRevision: 14,
    lastSavedAt: '2026-08-01T00:00:00.000Z',
    lastClientTimestamp: 1775000000000,
    currentZone: 'Central Plaza (Main City)',
    player: {
      name: 'OwnerPika',
      gender: 'male',
      skinTone: '#d97706',
      hairColor: '#292524',
      clothesColor: '#3b82f6',
      currentTool: 'rod_basic',
      facingDirection: 'down',
      equippedClothing: {
        hat: 'hat_straw_sun',
        tshirt: 'tshirt_coral_sunset',
        pants: 'pants_classic_denim',
      },
    },
    position: { tileX: 35, tileY: 38, facingDirection: 'down' },
    playerStats: {
      health: 100,
      stamina: 95,
      totalGathered: 40,
      totalCrafted: 12,
      totalBuilt: 7,
      totalSoldGold: 1800,
    },
    playerWorldChanges: {
      tutorialCompleted: true,
      discoveredZones: ['Central Plaza (Main City)', 'Riverside'],
    },
    migration: {
      status: 'active_do_primary',
      source: 'do_direct',
      migratedAt: '2026-08-01T00:00:00.000Z',
      economyPreservedFromDO: true,
      legacyPersonalBuildingsCount: 2,
    },
  };
  await storage.put(getPlayerSaveStorageKey(ownerUid), legacyDORecord);

  const mockDOState = createMockDOState(storage);
  const doInstance = new GameRoomDO(mockDOState as any, {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
  } as any);
  (doInstance as any).testHooks = {
    tokenVerifier: async (token: string, projectId = 'intrepid-cyclist-mbvhw') => {
      const uid = token;
      const email = PRE_GRANTED_LEVEL_100_ACCOUNTS[uid] || `${uid}@example.com`;
      const nowSec = Math.floor(Date.now() / 1000);
      return {
        valid: true,
        claims: {
          uid,
          email,
          email_verified: true,
          name: uid,
          iss: `https://securetoken.google.com/${projectId}`,
          aud: projectId,
          sub: uid,
          auth_time: nowSec - 60,
          iat: nowSec - 60,
          exp: nowSec + 3600,
        },
      };
    },
  };
  await mockDOState.waitForReady();

  // 1. First GET /api/player/load triggers one-time Step 84 Unequip Migration
  const load1Res = await doInstance.fetch(
    new Request('https://game.example.com/api/player/load', {
      headers: { Authorization: `Bearer ${ownerUid}` },
    })
  );
  assert.equal(load1Res.status, 200);
  const load1Json = (await load1Res.json()) as any;
  assert.equal(load1Json.ok, true);
  assert.equal(load1Json.step84TransitionUnequipped, true, 'First login must report transition unequip');
  assert.equal(load1Json.saveRevision, 14, 'saveRevision preserved so client expectedRevision works');
  assert.deepEqual(load1Json.gameState.player.equippedClothing, {}, 'Old equippedClothing cleared');
  assert.equal(load1Json.gameState.version, 2, 'Save V2 preserved');
  assert.equal(load1Json.gameState.inventory.coins, 5000, 'Gold 5000 preserved');
  assert.equal(
    load1Json.gameState.inventory.slots.some((s: any) => s.item === 'wood' && s.quantity === 45),
    true,
    'Inventory wood preserved'
  );
  assert.deepEqual(
    [...load1Json.gameState.player.ownedClothing].sort(),
    ['hat_straw_sun', 'pants_classic_denim', 'suit_noble_coat', 'tshirt_coral_sunset'].sort(),
    'Owned clothing 100% preserved'
  );
  assert.equal(load1Json.gameState.player.hairStyle, 'classic_taper');

  const marker = await storage.get<any>(getStep84TransitionStorageKey(ownerUid));
  assert.equal(marker?.applied, true);
  assert.equal(marker?.reason, 'legacy_unequip');
  assert.equal(marker?.unequippedCount, 3);

  // 2. Player re-equips new outfit post-transition -> saved to DO
  const saveRes = await doInstance.fetch(
    new Request('https://game.example.com/api/player/save', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerUid}`,
      },
      body: JSON.stringify({
        expectedRevision: 14,
        clientTimestamp: Date.now(),
        positionX: 36,
        positionY: 39,
        hairStyle: 'tidy_crop',
        hairColor: '#4a2c1d',
        skinTone: '#e9b78f',
        equipment: {
          currentTool: 'rod_basic',
          facingDirection: 'right',
          equippedClothing: { hat: 'hat_straw_sun', suit: 'suit_noble_coat' },
        },
      }),
    })
  );
  assert.equal(saveRes.status, 200);
  const saveJson = (await saveRes.json()) as any;
  assert.equal(saveJson.ok, true);
  assert.equal(saveJson.saveRevision, 15);

  // 3. Second GET /api/player/load MUST BE IDEMPOTENT (never strip newly equipped outfit!)
  const load2Res = await doInstance.fetch(
    new Request('https://game.example.com/api/player/load', {
      headers: { Authorization: `Bearer ${ownerUid}` },
    })
  );
  assert.equal(load2Res.status, 200);
  const load2Json = (await load2Res.json()) as any;
  assert.equal(load2Json.step84TransitionUnequipped, false, 'Second login must NOT re-trigger unequip');
  assert.deepEqual(
    load2Json.gameState.player.equippedClothing,
    { hat: 'hat_straw_sun', suit: 'suit_noble_coat' },
    'Post-transition newly equipped outfit must stay equipped'
  );
  assert.equal(load2Json.gameState.player.hairStyle, 'tidy_crop');
  assert.equal(load2Json.gameState.player.hairColor, '#4a2c1d');
  assert.equal(load2Json.gameState.player.skinTone, '#e9b78f');

  // 4. Stale client offline save cannot resurrect cleared pre-transition clothes on a fresh legacy UID
  const legacyUid2 = 'C1wWm97Fw7WtMjM1K3YLoIGHmZR2';
  const ledger2 = new FarmPlotServerLedger();
  ledger2.seedAuthoritativeEconomy(
    legacyUid2,
    { gold: 880, inventorySlots: createStarterInventorySlots(), ownedClothing: ['hat_plum_beret'] },
    true
  );
  const storage2 = new MemoryDOStorage();
  await storage2.put(getPlayerSaveStorageKey(legacyUid2), {
    ...legacyDORecord,
    uid: legacyUid2,
    player: {
      ...legacyDORecord.player,
      name: 'AyeChan',
      equippedClothing: { hat: 'hat_plum_beret' },
    },
  });
  const step84Pre = await foundation.applyStep84CharacterTransitionIfNeeded(storage2, legacyUid2);
  assert.equal(step84Pre.transitionedNow, true);
  assert.deepEqual(step84Pre.record?.player.equippedClothing, {});
  const step84Repeat = await foundation.applyStep84CharacterTransitionIfNeeded(storage2, legacyUid2);
  assert.equal(step84Repeat.transitionedNow, false);
  assert.equal(step84Repeat.alreadyTransitioned, true);

  // 5. Brand-new post-Step-84 player created via POST /api/player/init preserves custom appearance and marker
  const newUid = 'post_step84_new_user_1';
  const initRes = await doInstance.fetch(
    new Request('https://game.example.com/api/player/init', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${newUid}`,
      },
      body: JSON.stringify({
        uid: newUid,
        playerName: 'SuSu',
        gender: 'female',
        hairStyle: 'braided_crown',
        hairColor: '#7c3621',
        skinTone: '#dfa373',
      }),
    })
  );
  assert.equal(initRes.status, 200);
  const initJson = (await initRes.json()) as any;
  assert.equal(initJson.ok, true);
  assert.equal(initJson.gameState.player.hairStyle, 'braided_crown');
  assert.equal(initJson.gameState.player.hairColor, '#7c3621');
  assert.equal(initJson.gameState.player.skinTone, '#dfa373');
  assert.deepEqual(initJson.gameState.player.equippedClothing, {});

  const newMarker = await storage.get<any>(getStep84TransitionStorageKey(newUid));
  assert.equal(newMarker?.applied, true);
  assert.equal(newMarker?.reason, 'new_player_post_step84');

  // Public profile DTO exposes custom appearance cleanly without leaking private fields
  const pubRes = await doInstance.fetch(
    new Request(`https://game.example.com/api/player/public-profile?targetId=${encodeURIComponent(ownerUid)}`, {
      headers: { Authorization: `Bearer ${newUid}` },
    })
  );
  assert.equal(pubRes.status, 200);
  const pubJson = (await pubRes.json()) as any;
  assert.equal(pubJson.profile.hairStyle, 'tidy_crop');
  assert.equal(pubJson.profile.hairColor, '#4a2c1d');
  assert.equal(pubJson.profile.skinTone, '#e9b78f');
  assert.equal(pubJson.profile.level, 100);
  assert.equal(pubJson.profile.coins, undefined);

  console.log('✓ Test 4: GameRoomDO idempotent Step 84 unequip migration, data preservation, custom appearance & public profile verified');
}

async function testLiveExpressWsMigrationAndReconnect(): Promise<void> {
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: async (idToken: string, projectId = 'intrepid-cyclist-mbvhw') => {
      const nowSec = Math.floor(Date.now() / 1000);
      const email = PRE_GRANTED_LEVEL_100_ACCOUNTS[idToken] || `${idToken}@example.com`;
      return {
        valid: true,
        claims: {
          uid: idToken,
          email,
          email_verified: true,
          name: idToken,
          iss: `https://securetoken.google.com/${projectId}`,
          aud: projectId,
          sub: idToken,
          auth_time: nowSec - 60,
          iat: nowSec - 60,
          exp: nowSec + 3600,
        },
      };
    },
    economySeedResolver: async () => ({
      ok: true,
      gold: 1200,
      inventorySlots: createStarterInventorySlots(),
      ownedClothing: ['hat_straw_sun', 'suit_noble_coat'],
      source: 'test' as any,
    }),
  });

  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const httpBase = `http://127.0.0.1:${addr.port}`;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const legacyUid = 'RXYEbRf1HoMUEykQf3tLIOuQsop2';
  const connectAndJoin = (equippedClothing: Record<string, string>) =>
    new Promise<{ ws: WebSocket; roomState: any }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 's:room_state') {
          resolve({ ws, roomState: msg.payload });
        }
      });
      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'c:auth_join',
            payload: {
              idToken: legacyUid,
              profile: {
                name: 'BoltSettler',
                gender: 'male',
                hairStyle: 'windswept_layers',
                hairColor: '#a46b39',
                skinTone: '#cb8959',
                positionX: 30,
                positionY: 30,
                equippedClothing,
              },
            },
          })
        );
      });
      ws.on('error', reject);
    });

  // 1. Initial WS join seeds authoritative economy (1200g + ownedClothing) via economySeedResolver
  const wsSeed = await connectAndJoin({});
  assert.equal(wsSeed.roomState.goldBalance, 1200);
  wsSeed.ws.close();

  // 2. Ensure player save exists in localSaveStorage, then save custom appearance & equipped hat
  await fetch(`${httpBase}/api/player/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${legacyUid}` },
    body: JSON.stringify({ uid: legacyUid, playerName: 'BoltSettler', gender: 'male' }),
  });

  const saveRes = await fetch(`${httpBase}/api/player/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${legacyUid}` },
    body: JSON.stringify({
      clientTimestamp: Date.now(),
      hairStyle: 'windswept_layers',
      hairColor: '#a46b39',
      skinTone: '#cb8959',
      equipment: {
        currentTool: 'axe_basic',
        facingDirection: 'down',
        equippedClothing: { hat: 'hat_straw_sun' },
      },
    }),
  });
  assert.equal(saveRes.status, 200);

  // 3. Reconnect via WebSocket with stale empty equippedClothing; server MUST send authoritative localEquippedClothing from DO
  const wsJoin = await connectAndJoin({});

  assert.equal(wsJoin.roomState.goldBalance, 1200);
  assert.deepEqual(wsJoin.roomState.localEquippedClothing, { hat: 'hat_straw_sun' });
  assert.equal(wsJoin.roomState.players[legacyUid].hairStyle, 'windswept_layers');
  assert.equal(wsJoin.roomState.players[legacyUid].hairColor, '#a46b39');
  assert.equal(wsJoin.roomState.players[legacyUid].skinTone, '#cb8959');
  assert.equal(wsJoin.roomState.progression.level, 100);

  wsJoin.ws.close();
  srv.wss?.close();
  srv.server.closeAllConnections?.();
  await new Promise<void>((resolve) => srv.server.close(() => resolve()));

  console.log('✓ Test 5: Live Express WS c:auth_join appearance sync, authoritative clothing & Level 100 preservation verified');
}

async function main() {
  testSemiRealisticAnatomyAndHdScale();
  testAllTwelveIndividualizedNpcs();
  testAppearanceCatalogAndFashionPreservation();
  await testIdempotentServerMigrationAndGameRoomDO();
  await testLiveExpressWsMigrationAndReconnect();
  console.log('\n✅ ALL STEP 84 VERIFICATION TESTS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ STEP 84 VERIFICATION FAILED:', err);
  process.exit(1);
});
