/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import workerDefault from '../cloudflare/worker';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { buildServerVerifiedPublicProfile } from '../player/publicProfileService';
import {
  DOStorageAdapter,
  PlayerSaveFoundationService,
  buildHydratedClientBundleFromDO,
} from '../save/playerSaveFoundation';
import {
  NAME_CHANGE_COOLDOWN_MS,
  formatCooldownDateLabel,
  getNameChangeCooldownStatus,
  validatePlayerName,
} from '../../src/game/systems/PlayerIdentitySystem';
import {
  EMPTY_PROFILE_POST_SECTION_STATE,
  buildVerifiedCollections,
} from '../../src/game/systems/CollectionSystem';
import { resolveVerifiedTitleState } from '../../src/game/systems/TitleSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { InventorySystem } from '../../src/game/systems/InventorySystem';
import { PlacedBuilding, TitleDefinition } from '../../src/game/types';
import { PlayerPresenceState } from '../../src/game/multiplayer/types';

class MemoryDOStorage implements DOStorageAdapter {
  public store = new Map<string, any>();
  public failNextPutKey: string | null = null;

  public async get<T = any>(key: string): Promise<T | undefined> {
    const val = this.store.get(key);
    return val === undefined ? undefined : (JSON.parse(JSON.stringify(val)) as T);
  }

  public async put<T = any>(key: string, value: T): Promise<void> {
    if (this.failNextPutKey && (this.failNextPutKey === '*' || this.failNextPutKey === key)) {
      this.failNextPutKey = null;
      throw new Error(`Simulated storage write error for ${key}`);
    }
    this.store.set(key, JSON.parse(JSON.stringify(value)));
  }
}

function createMockDurableObjectState(storage: MemoryDOStorage) {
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

function createDOHarness() {
  const storage = new MemoryDOStorage();
  const state = createMockDurableObjectState(storage);
  const tokenMap: Record<string, { uid: string; name?: string; email?: string }> = {
    tok_alice: { uid: 'uid_alice', name: 'Alice' },
    tok_bob: { uid: 'uid_bob', name: 'Bob' },
    tok_charlie: { uid: 'uid_charlie', name: 'Charlie' },
  };
  const verifier = async (token: string) => {
    const entry = tokenMap[token.trim()];
    if (!entry) {
      return { valid: false, error: 'Invalid test token' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      valid: true,
      claims: {
        uid: entry.uid,
        name: entry.name || entry.uid,
        email: entry.email || `${entry.uid}@example.com`,
        email_verified: true,
        iss: 'https://securetoken.google.com/intrepid-cyclist-mbvhw',
        aud: 'intrepid-cyclist-mbvhw',
        sub: entry.uid,
        auth_time: nowSec - 60,
        iat: nowSec - 60,
        exp: nowSec + 3600,
      },
    };
  };
  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
    GAME_ROOM: {
      idFromName: (name: string) => ({ name }),
      get: () => ({
        fetch: async (req: Request) => {
          await state.waitForReady();
          return room.fetch(req);
        },
      }),
    },
  };
  const room = new GameRoomDO(state, env, {
    fetchImpl: async () => new Response(JSON.stringify({ error: { message: 'not found' } }), { status: 404 }),
    tokenVerifier: verifier as any,
  });

  const workerFetch = async (urlOrReq: RequestInfo | URL, init?: RequestInit) => {
    await state.waitForReady();
    const req = urlOrReq instanceof Request ? urlOrReq : new Request(String(urlOrReq), init);
    return workerDefault.fetch(req, env);
  };

  return { storage, state, room, env, workerFetch };
}

function testNameValidationAndCooldownHelpers(): void {
  assert.equal(validatePlayerName('', 'Alice').code, 'EMPTY_NAME');
  assert.equal(validatePlayerName('Ab', 'Alice').code, 'TOO_SHORT');
  assert.equal(validatePlayerName('ThisNameIsWayTooLong123', 'Alice').code, 'TOO_LONG');
  assert.equal(validatePlayerName('<script>', 'Alice').code, 'INVALID_CHARS');
  assert.equal(validatePlayerName('12345', 'Alice').code, 'INVALID_CHARS');
  assert.equal(validatePlayerName('Admin', 'Alice').code, 'RESERVED_OR_INAPPROPRIATE');
  assert.equal(validatePlayerName('Moderator', 'Alice').code, 'RESERVED_OR_INAPPROPRIATE');
  assert.equal(validatePlayerName('Alice', 'Alice').code, 'SAME_NAME');

  const validMy = validatePlayerName('မောင်မောင်', 'Alice');
  assert.equal(validMy.valid, true);
  assert.equal(validMy.normalizedName, 'မောင်မောင်');

  const validEn = validatePlayerName('  Ko   Zaw  ', 'Alice');
  assert.equal(validEn.valid, true);
  assert.equal(validEn.normalizedName, 'Ko Zaw');

  const baseNow = 1_770_000_000_000;
  const fresh = getNameChangeCooldownStatus(null, baseNow);
  assert.equal(fresh.eligible, true);
  assert.equal(fresh.remainingDays, 0);

  const locked = getNameChangeCooldownStatus(baseNow, baseNow + 24 * 60 * 60 * 1000);
  assert.equal(locked.eligible, false);
  assert.equal(locked.remainingDays, 29);
  assert.equal(locked.nextEligibleAt, baseNow + NAME_CHANGE_COOLDOWN_MS);
  assert.notEqual(formatCooldownDateLabel(locked.nextEligibleAt), '—');

  const unlocked = getNameChangeCooldownStatus(baseNow, baseNow + NAME_CHANGE_COOLDOWN_MS + 1);
  assert.equal(unlocked.eligible, true);
  assert.equal(unlocked.remainingDays, 0);
}

async function testRenameCooldownPersistenceAndErrorPreservation(): Promise<void> {
  const storage = new MemoryDOStorage();
  const ledger = new FarmPlotServerLedger();
  const service = new PlayerSaveFoundationService();

  const init = await service.initializeNewPlayerSaveToDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    playerName: 'Alice',
    gender: 'female',
  });
  assert.equal(init.ok, true);

  const t0 = Date.now() + 100_000;

  // Failed rename attempts BEFORE any successful rename must NOT consume cooldown
  const badShort = await service.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'Al',
    nowMs: t0,
  });
  assert.equal(badShort.ok, false);
  assert.equal(badShort.statusCode, 400);
  assert.equal(badShort.lastNameChangedAt ?? null, null);

  const badReserved = await service.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'Admin',
    nowMs: t0,
  });
  assert.equal(badReserved.ok, false);
  assert.equal(badReserved.statusCode, 400);
  assert.equal(badReserved.lastNameChangedAt ?? null, null);

  const badSame = await service.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'Alice',
    nowMs: t0,
  });
  assert.equal(badSame.ok, false);
  assert.equal(badSame.statusCode, 400);

  const badCrossUid = await service.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_bob',
    targetUid: 'uid_alice',
    newName: 'HackedName',
    nowMs: t0,
  });
  assert.equal(badCrossUid.ok, false);
  assert.equal(badCrossUid.statusCode, 403);

  // Storage failure must NOT consume cooldown either
  storage.failNextPutKey = '*';
  const storageFail = await service.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'MaAlice',
    nowMs: t0,
  });
  assert.equal(storageFail.ok, false);
  assert.equal(storageFail.statusCode, 500);
  assert.equal((await service.getPlayerSave(storage, 'uid_alice'))?.player.lastNameChangedAt ?? null, null);

  // Eligible first rename succeeds cleanly
  const firstRename = await service.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'MaAlice',
    nowMs: t0,
  });
  assert.equal(firstRename.ok, true);
  assert.equal(firstRename.statusCode, 200);
  assert.equal(firstRename.playerName, 'MaAlice');
  assert.equal(firstRename.lastNameChangedAt, t0);

  // Attempt to bypass cooldown via regular /api/player/save write fails to override name/cooldown
  const spoofSave = await service.savePlayerRecordToDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    input: {
      playerName: 'BypassedName',
      positionX: 44,
      positionY: 45,
      clientTimestamp: t0 + 1000,
    },
  });
  assert.equal(spoofSave.ok, true);
  assert.equal(spoofSave.record?.player.name, 'MaAlice', 'Regular save must never overwrite renamed player.name');
  assert.equal(spoofSave.record?.player.lastNameChangedAt, t0, 'Regular save must preserve lastNameChangedAt');

  // Fresh service instantiation (re-hydrate) still enforces the 30-day cooldown
  const freshService = new PlayerSaveFoundationService();
  const secondTooSoon = await freshService.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'QueenAlice',
    nowMs: t0 + 5 * 24 * 60 * 60 * 1000,
  });
  assert.equal(secondTooSoon.ok, false);
  assert.equal(secondTooSoon.statusCode, 429);
  assert.equal(secondTooSoon.code, 'NAME_CHANGE_COOLDOWN');
  assert.equal(secondTooSoon.remainingDays, 25);
  assert.equal(secondTooSoon.lastNameChangedAt, t0);

  // After 30 days elapsed, rename succeeds cleanly again
  const tAfter30Days = t0 + NAME_CHANGE_COOLDOWN_MS + 1000;
  const thirdEligible = await freshService.renamePlayerInDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'uid_alice',
    newName: 'စုစု',
    nowMs: tAfter30Days,
  });
  assert.equal(thirdEligible.ok, true);
  assert.equal(thirdEligible.playerName, 'စုစု');
  assert.equal(thirdEligible.lastNameChangedAt, tAfter30Days);

  // Hydrated client bundle includes updated name and cooldown timestamp while keeping save version/economy
  const hydrated = buildHydratedClientBundleFromDO({
    record: thirdEligible.record!,
    farmLedger: ledger,
    placedBuildings: [],
  });
  assert.equal(hydrated.profile.playerName, 'စုစု');
  assert.equal(hydrated.profile.lastNameChangedAt, tAfter30Days);
  assert.equal(hydrated.gameState.version, CURRENT_SAVE_VERSION);
  assert.equal(hydrated.gameState.player.name, 'စုစု');
  assert.equal(hydrated.gameState.player.lastNameChangedAt, tAfter30Days);
  assert.equal(hydrated.gameState.inventory.coins, 25);
}

function testCollectionsTitlesAndPostsIsolation(): void {
  const buildings: PlacedBuilding[] = [
    {
      id: 'h_alice_1',
      type: 'house_small',
      tileX: 35,
      tileY: 35,
      width: 2,
      height: 2,
      ownerId: 'uid_alice',
      placedBy: 'Alice',
      createdAt: 100,
    },
    {
      // Duplicate id edge case must be deduplicated cleanly
      id: 'h_alice_1',
      type: 'house_small',
      tileX: 35,
      tileY: 35,
      width: 2,
      height: 2,
      ownerId: 'uid_alice',
      placedBy: 'Alice',
      createdAt: 100,
    },
    {
      id: 'h_alice_2',
      type: 'house_large',
      tileX: 45,
      tileY: 45,
      width: 3,
      height: 3,
      ownerId: 'uid_alice',
      placedBy: 'Alice',
      createdAt: 200,
    },
    {
      id: 'h_bob_1',
      type: 'house_medium',
      tileX: 55,
      tileY: 55,
      width: 3,
      height: 2,
      ownerId: 'uid_bob',
      placedBy: 'Bob',
      createdAt: 150,
    },
    {
      id: 'town_mayor_house',
      type: 'house_large',
      tileX: 25,
      tileY: 25,
      width: 3,
      height: 3,
      ownerId: 'uid_alice', // even if ownerId matches, town_* landmark must never be claimed as player collection
      placedBy: 'Town',
      createdAt: 50,
    },
    {
      id: 'unowned_house',
      type: 'house_small',
      tileX: 28,
      tileY: 28,
      width: 2,
      height: 2,
      placedBy: 'Alice', // missing ownerId must NEVER be claimed!
      createdAt: 60,
    },
    {
      id: 'fence_alice',
      type: 'fence_wood',
      tileX: 33,
      tileY: 35,
      width: 1,
      height: 1,
      ownerId: 'uid_alice',
      placedBy: 'Alice',
      createdAt: 120,
    },
    {
      id: 'chest_alice',
      type: 'storage_box',
      tileX: 34,
      tileY: 35,
      width: 1,
      height: 1,
      ownerId: 'uid_alice',
      placedBy: 'Alice',
      createdAt: 125,
    },
  ];

  const aliceCollections = buildVerifiedCollections({
    targetUid: 'uid_alice',
    placedBuildings: buildings,
  });

  assert.equal(aliceCollections.homes.length, 2, 'Only Alice verified unique player houses included');
  assert.deepEqual(
    aliceCollections.homes.map((h) => h.id),
    ['h_alice_1', 'h_alice_2']
  );
  assert.equal(aliceCollections.vehicles.length, 3);
  assert.deepEqual(
    aliceCollections.vehicles.map((v) => v.categoryId),
    ['horse', 'motorcycle', 'bicycle']
  );
  assert.equal(aliceCollections.vehicles.every((v) => v.owned === false), true);
  assert.equal(aliceCollections.otherAssets.length, 0);

  const charlieCollections = buildVerifiedCollections({
    targetUid: 'uid_charlie',
    placedBuildings: buildings,
  });
  assert.equal(charlieCollections.homes.length, 0);

  // Title foundation rejects unowned/non-existent titles & stays empty by default
  const unownedTitleCheck = resolveVerifiedTitleState({
    ownedTitleIds: ['fake_title'],
    equippedTitleId: 'fake_title',
  });
  assert.equal(unownedTitleCheck.equippedTitle, null);
  assert.equal(unownedTitleCheck.ownedTitleIds.length, 0);

  const testRegistry: Record<string, TitleDefinition> = {
    pioneer: {
      id: 'pioneer',
      name: 'Town Pioneer',
      nameMy: 'မြို့တော်ရှေ့ဆောင်',
      description: 'Official Pioneer',
      icon: '🏅',
    },
  };
  const validTitle = resolveVerifiedTitleState({
    ownedTitleIds: ['pioneer'],
    equippedTitleId: 'pioneer',
    registry: testRegistry,
  });
  assert.equal(validTitle.equippedTitle?.id, 'pioneer');

  // Cannot equip a registry title you do NOT own
  const spoofEquip = resolveVerifiedTitleState({
    ownedTitleIds: [],
    equippedTitleId: 'pioneer',
    registry: testRegistry,
  });
  assert.equal(spoofEquip.equippedTitle, null);

  // Profile Posts foundation stays empty and locked cleanly
  assert.equal(EMPTY_PROFILE_POST_SECTION_STATE.posts.length, 0);
  assert.equal(EMPTY_PROFILE_POST_SECTION_STATE.canPost, false);
}

async function testPublicProfilePrivacyAndDOHttpRoutes(): Promise<void> {
  const h = createDOHarness();

  // Initialize Alice & Bob in DO
  const initAlice = await h.workerFetch('https://game.example.com/api/player/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_alice' },
    body: JSON.stringify({ uid: 'uid_alice', playerName: 'Alice', gender: 'female' }),
  });
  assert.equal(initAlice.status, 200);

  const initBob = await h.workerFetch('https://game.example.com/api/player/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_bob' },
    body: JSON.stringify({ uid: 'uid_bob', playerName: 'Bob', gender: 'male' }),
  });
  assert.equal(initBob.status, 200);

  // Seed Bob with buildings in DO placedBuildings & private gold/stats/position
  const bobHouse: PlacedBuilding = {
    id: 'h_bob_villa',
    type: 'house_large',
    tileX: 70,
    tileY: 70,
    width: 3,
    height: 3,
    ownerId: 'uid_bob',
    placedBy: 'Bob',
    createdAt: 5000,
  };
  await h.storage.put('placedBuildings', [bobHouse]);
  // Re-create room state view by invoking /api/player/save for Bob with sensitive stats & coords
  await h.workerFetch('https://game.example.com/api/player/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_bob' },
    body: JSON.stringify({
      positionX: 81,
      positionY: 92,
      currentZone: 'Secret Riverside',
      playerStats: { health: 99, stamina: 88, totalGathered: 55, totalCrafted: 9, totalBuilt: 4, totalSoldGold: 999 },
    }),
  });

  // 1. Alice renames via POST /api/player/rename
  const renameRes = await h.workerFetch('https://game.example.com/api/player/rename', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_alice' },
    body: JSON.stringify({ uid: 'uid_alice', newName: 'အယ်လစ်' }),
  });
  assert.equal(renameRes.status, 200);
  const renameJson = (await renameRes.json()) as any;
  assert.equal(renameJson.ok, true);
  assert.equal(renameJson.playerName, 'အယ်လစ်');
  assert.ok(typeof renameJson.lastNameChangedAt === 'number');

  // Immediate 2nd rename via HTTP returns 429 cooldown
  const cooldownRes = await h.workerFetch('https://game.example.com/api/player/rename', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_alice' },
    body: JSON.stringify({ uid: 'uid_alice', newName: 'NewAlice' }),
  });
  assert.equal(cooldownRes.status, 429);
  const cooldownJson = (await cooldownRes.json()) as any;
  assert.equal(cooldownJson.code, 'NAME_CHANGE_COOLDOWN');
  assert.equal(cooldownJson.remainingDays, 30);

  // 2. Alice requests Bob's Public Profile via GET /api/player/public-profile
  const pubRes = await h.workerFetch(
    'https://game.example.com/api/player/public-profile?targetId=uid_bob',
    {
      headers: { Authorization: 'Bearer tok_alice' },
    }
  );
  assert.equal(pubRes.status, 200);
  const pubJson = (await pubRes.json()) as any;
  assert.equal(pubJson.ok, true);
  assert.equal(pubJson.profile.displayName, 'Bob');
  assert.equal(pubJson.profile.gender, 'male');

  // Verify public DTO NEVER leaks ANY private keys
  const serialized = JSON.stringify(pubJson.profile);
  const forbiddenKeys = [
    'coins',
    'gold',
    'inventory',
    'inventorySlots',
    'email',
    'positionX',
    'positionY',
    'playerStats',
    'lastNameChangedAt',
    'saveRevision',
    'discoveredZones',
    'partner',
    'Secret Riverside',
  ];
  for (const key of forbiddenKeys) {
    assert.equal(
      serialized.includes(key),
      false,
      `Public profile DTO must NEVER expose private field/value: ${key}`
    );
  }

  // Direct buildServerVerifiedPublicProfile check for online vs offline players & house ownership
  const onlinePlayers = new Map<string, PlayerPresenceState>([
    [
      'uid_alice',
      {
        playerId: 'uid_alice',
        playerName: 'အယ်လစ်',
        gender: 'female',
        positionX: 30,
        positionY: 30,
        facingDirection: 'down',
        movementState: 'idle',
        equippedClothing: { hat: 'hat_straw_sun' },
        equippedTitle: null,
        color: '#ec4899',
        lastUpdate: Date.now(),
      },
    ],
  ]);

  const alicePublic = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_alice',
    onlinePlayers,
    placedBuildings: [bobHouse],
    storage: h.storage,
  });
  assert.equal(alicePublic.ok, true);
  assert.equal(alicePublic.profile?.isOnline, true);
  assert.equal(alicePublic.profile?.displayName, 'အယ်လစ်');
  assert.equal(alicePublic.profile?.collections.homes.length, 0, 'Alice must NOT show Bob house');
  assert.deepEqual(alicePublic.profile?.equippedClothing, { hat: 'hat_straw_sun' });

  const bobPublic = await buildServerVerifiedPublicProfile({
    targetUid: 'uid_bob',
    onlinePlayers,
    placedBuildings: [bobHouse],
    storage: h.storage,
  });
  assert.equal(bobPublic.ok, true);
  assert.equal(bobPublic.profile?.isOnline, false);
  assert.equal(bobPublic.profile?.collections.homes.length, 1);
  assert.equal(bobPublic.profile?.collections.homes[0].id, 'h_bob_villa');
}

function testSavePreservationAndBackwardsCompatibility(): void {
  const inv = new InventorySystem();
  assert.equal(inv.maxSlots, 48, '48-slot inventory preserved');
  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION preserved at 2');

  const migrated = SaveSystem.migrateGameState({
    version: 2,
    lastSaved: Date.now(),
    currentZone: 'Farm District',
    player: {
      name: 'MyaMya',
      gender: 'female',
      skinTone: '#f59e0b',
      hairColor: '#78350f',
      clothesColor: '#10b981',
      coins: 950,
      currentTool: 'hunting_spear',
      ownedClothing: ['hat_straw_sun'],
      equippedClothing: { hat: 'hat_straw_sun' },
      lastNameChangedAt: 1_775_000_000_000,
    },
    position: { tileX: 60, tileY: 75, facingDirection: 'left' },
    inventory: {
      coins: 950,
      slots: [
        { item: 'axe_basic', quantity: 1 },
        { item: 'wood', quantity: 50 },
        { item: 'hunting_spear', quantity: 1 },
      ],
    },
    buildings: [],
    playerWorldChanges: {
      tutorialCompleted: true,
      discoveredZones: ['Central Plaza (Main City)', 'Farm District'],
      ownedFarmPlots: ['farm_plot_1'],
    },
  });

  assert.equal(migrated.player.name, 'MyaMya');
  assert.equal(migrated.player.lastNameChangedAt, 1_775_000_000_000);
  assert.equal(migrated.inventory.coins, 950);
  assert.equal(migrated.position.tileX, 60);
  assert.deepEqual(migrated.playerWorldChanges?.ownedFarmPlots, ['farm_plot_1']);
}

async function run(): Promise<void> {
  testNameValidationAndCooldownHelpers();
  await testRenameCooldownPersistenceAndErrorPreservation();
  testCollectionsTitlesAndPostsIsolation();
  await testPublicProfilePrivacyAndDOHttpRoutes();
  testSavePreservationAndBackwardsCompatibility();
  console.log('ALL STEP 63 VERIFICATION TESTS PASSED');
}

run()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('STEP 63 VERIFICATION FAILED:', err);
    process.exit(1);
  });
