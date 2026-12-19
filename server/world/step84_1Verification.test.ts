/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { AUNTY_GYI_CATALOG } from '../../src/game/constants';
import {
  FACE_SHAPES_FEMALE,
  FACE_SHAPES_MALE,
  HAIR_STYLES_FEMALE,
  HAIR_STYLES_MALE,
  NATURAL_HAIR_COLORS,
  NATURAL_SKIN_TONES,
  normalizeFaceShape,
  normalizeHairStyle,
} from '../../src/game/data/AppearanceCatalog';
import { formatLevelBadgeText } from '../../src/game/progression/levelProgression';
import { ClothingSystem } from '../../src/game/systems/ClothingSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { formatPrestigeNameplateText } from '../../src/game/utils/PlayerNameplate';
import { validatePlayerName } from '../../src/game/systems/PlayerIdentitySystem';
import { createStarterInventorySlots } from '../economy/inventoryAuthority';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { DOStorageAdapter, PlayerSaveFoundationService } from '../save/playerSaveFoundation';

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

function testExpandedAppearanceCatalog(): void {
  assert.equal(FACE_SHAPES_MALE.length, 4);
  assert.equal(FACE_SHAPES_FEMALE.length, 4);
  assert.equal(HAIR_STYLES_MALE.length, 6);
  assert.equal(HAIR_STYLES_FEMALE.length, 6);
  assert.equal(NATURAL_HAIR_COLORS.length, 7);
  assert.equal(NATURAL_SKIN_TONES.length, 5);

  for (const fsMale of FACE_SHAPES_MALE) {
    assert.equal(normalizeFaceShape(fsMale.id, 'male'), fsMale.id);
  }
  for (const fsFem of FACE_SHAPES_FEMALE) {
    assert.equal(normalizeFaceShape(fsFem.id, 'female'), fsFem.id);
  }
  // Cross-gender faceShape fallback
  assert.equal(normalizeFaceShape('delicate_heart', 'male'), 'natural_oval');
  assert.equal(normalizeFaceShape('sculpted_jaw', 'female'), 'soft_oval');
  assert.equal(normalizeFaceShape('nonexistent_shape', 'female'), 'soft_oval');

  for (const hsMale of HAIR_STYLES_MALE) {
    assert.equal(normalizeHairStyle(hsMale.id, 'male'), hsMale.id);
  }
  for (const hsFem of HAIR_STYLES_FEMALE) {
    assert.equal(normalizeHairStyle(hsFem.id, 'female'), hsFem.id);
  }

  // SaveSystem preserves faceShape cleanly
  const migrated = SaveSystem.migrateGameState({
    version: CURRENT_SAVE_VERSION,
    player: {
      name: 'စမ်းသပ်သူ',
      gender: 'female',
      faceShape: 'delicate_heart',
      hairStyle: 'high_ponytail',
      hairColor: '#5c2827',
      skinTone: '#e9b78f',
      clothesColor: '#10b981',
      coins: 500,
      currentTool: 'axe_basic',
      ownedClothing: ['pants_charcoal_slacks', 'shoes_espresso_loafers'],
      equippedClothing: {
        pants: 'pants_charcoal_slacks',
        shoes: 'shoes_espresso_loafers',
      },
    },
  });
  assert.equal(migrated.version, 2);
  assert.equal(migrated.player.faceShape, 'delicate_heart');
  assert.equal(migrated.player.hairStyle, 'high_ponytail');
  assert.deepEqual(migrated.player.equippedClothing, {
    pants: 'pants_charcoal_slacks',
    shoes: 'shoes_espresso_loafers',
  });

  console.log('✓ Test 1: Expanded appearance catalog (4+4 face shapes, 6+6 hairs, 7 colors, 5 skin tones) verified');
}

function testBoutiqueCatalogAndClothingFitWiring(): void {
  assert.equal(AUNTY_GYI_CATALOG.length, 28);
  const ids = new Set(AUNTY_GYI_CATALOG.map((i) => i.itemId));
  assert.equal(ids.size, 28, 'All 28 Aunty Gyi boutique itemIds must be unique');

  const slotCounts = {
    suit: AUNTY_GYI_CATALOG.filter((i) => i.equipmentSlot === 'suit').length,
    hat: AUNTY_GYI_CATALOG.filter((i) => i.equipmentSlot === 'hat').length,
    shoes: AUNTY_GYI_CATALOG.filter((i) => i.equipmentSlot === 'shoes').length,
    tshirt: AUNTY_GYI_CATALOG.filter((i) => i.equipmentSlot === 'tshirt').length,
    pants: AUNTY_GYI_CATALOG.filter((i) => i.equipmentSlot === 'pants').length,
    accessory: AUNTY_GYI_CATALOG.filter((i) => i.equipmentSlot === 'accessory').length,
  };
  assert.deepEqual(slotCounts, {
    suit: 5,
    hat: 5,
    shoes: 4,
    tshirt: 5,
    pants: 5,
    accessory: 4,
  });

  // Verify outfit layering & suit precedence works with new boutique items
  const layers = ClothingSystem.getEffectiveVisibleOutfit(
    {
      tshirt: 'tshirt_blossom_blouse',
      pants: 'pants_pleated_skirt',
      shoes: 'shoes_ivory_maryjanes',
      accessory: 'acc_floral_ribbon',
    },
    'female'
  );
  assert.equal(layers.length, 4);

  // Verify WorldScene & HouseInteriorScene pass faceShape + hideBaseSkirt + hideBaseBoots dynamically
  const worldSrc = fs.readFileSync(path.resolve('src/game/scenes/WorldScene.ts'), 'utf8');
  const interiorSrc = fs.readFileSync(path.resolve('src/game/scenes/HouseInteriorScene.ts'), 'utf8');
  for (const [label, src] of [
    ['WorldScene.ts', worldSrc],
    ['HouseInteriorScene.ts', interiorSrc],
  ]) {
    assert.ok(src.includes('faceShape:'), `${label} must forward faceShape`);
    assert.ok(src.includes('hideBaseSkirt:'), `${label} must pass hideBaseSkirt`);
    assert.ok(src.includes('hideBaseBoots:'), `${label} must pass hideBaseBoots`);
    assert.ok(
      /this\.qualityProfile\??\.level !== 'low'/.test(src),
      `${label} must gate nameplate shimmer with AdaptiveGraphicsSystem qualityProfile`
    );
  }

  // Verify CharacterRenderer & ClothingRenderer support base-skirt and starter-boot suppression
  const artSrc = fs.readFileSync(path.resolve('src/game/textures/CharacterArtRenderer.ts'), 'utf8');
  const clothSrc = fs.readFileSync(path.resolve('src/game/textures/ClothingRenderer.ts'), 'utf8');
  assert.ok(artSrc.includes('hideBaseSkirt') && artSrc.includes('hideBaseBoots'));
  assert.ok(clothSrc.includes('drawContouredTrousers'));
  assert.ok(clothSrc.includes('const hideBaseSkirt = Boolean(equipped?.pants || equipped?.suit);'));
  assert.ok(clothSrc.includes('const hideBaseBoots = Boolean(equipped?.shoes);'));

  console.log('✓ Test 2: 28-item Aunty Gyi catalog, fit alignment helpers & scene texture wiring verified');
}

function testCharacterCreationUxAndCompactNameplates(): void {
  // Name validation accepts Myanmar & English names cleanly, rejects 1-char / empty
  assert.equal(validatePlayerName('A').valid, false);
  assert.equal(validatePlayerName('   ').valid, false);
  assert.equal(validatePlayerName('မောင်မောင်').valid, true);
  assert.equal(validatePlayerName('KyawKyaw').valid, true);

  // CharacterSelectModal guards: noValidate, sticky CTA bar, submit guard, live idle preview, faceShape UI
  const modalSrc = fs.readFileSync(path.resolve('src/components/CharacterSelectModal.tsx'), 'utf8');
  assert.ok(modalSrc.includes('noValidate'), 'CharacterSelectModal form must use noValidate to prevent clipped HTML5 tooltip traps');
  assert.ok(modalSrc.includes('submitGuardRef'), 'CharacterSelectModal must prevent double submission');
  assert.ok(modalSrc.includes('animateIdle'), 'CharacterSelectModal must animate idle preview');
  assert.ok(modalSrc.includes('getFaceShapesForGender'), 'CharacterSelectModal must render gender-scoped face shapes');

  // AuthContext separates creatingProfile from initial loading so modal stays mounted on errors
  const authSrc = fs.readFileSync(path.resolve('src/firebase/AuthContext.tsx'), 'utf8');
  assert.ok(authSrc.includes('creatingProfile'), 'AuthContext must expose creatingProfile separately from loading');

  // Compact prestige nameplates strictly keep Lv1..Lv100 with zero MAX / MAX LEVEL
  const lv100 = formatPrestigeNameplateText({ name: 'သူရ', level: 100 });
  const lv1 = formatPrestigeNameplateText({ name: 'NewSettler', level: 1 });
  assert.ok(lv100.includes('[Lv100]'));
  assert.ok(lv1.includes('[Lv1]'));
  assert.equal(lv100.includes('MAX'), false);

  const npSrc = fs.readFileSync(path.resolve('src/game/utils/PlayerNameplate.ts'), 'utf8');
  const wtSrc = fs.readFileSync(path.resolve('src/game/utils/WorldText.ts'), 'utf8');
  assert.equal(/\bMAX LEVEL\b/i.test(npSrc), false);
  assert.equal(/['"`]\s*MAX\s*['"`]/i.test(npSrc), false);
  assert.ok(wtSrc.includes("fontSize: '9px'"), 'WorldText player/remotePlayer presets should use compact 9px scale');

  console.log('✓ Test 3: Character creation UX recovery guards & compact Lv1..Lv100 nameplate design verified');
}

async function testServerPersistenceNewUserAndLiveWs(): Promise<void> {
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: async (idToken: string, projectId = 'intrepid-cyclist-mbvhw') => {
      const nowSec = Math.floor(Date.now() / 1000);
      return {
        valid: true,
        claims: {
          uid: idToken,
          email: `${idToken}@example.com`,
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
      gold: 500,
      inventorySlots: createStarterInventorySlots(),
      ownedClothing: [],
      source: 'test' as any,
    }),
  });

  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const httpBase = `http://127.0.0.1:${addr.port}`;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;
  const newUid = 'brand_new_player_uid_84_1';

  // 1. Brand-new player /api/player/init with custom faceShape + hairStyle + hairColor + skinTone
  const initRes = await fetch(`${httpBase}/api/player/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${newUid}` },
    body: JSON.stringify({
      uid: newUid,
      playerName: 'မင်းမင်း',
      gender: 'male',
      faceShape: 'sculpted_jaw',
      hairStyle: 'textured_quiff',
      hairColor: '#4a2c1d',
      skinTone: '#dfa373',
    }),
  });
  assert.equal(initRes.status, 200);
  const initJson: any = await initRes.json();
  assert.equal(initJson.ok, true);
  assert.equal(initJson.gameState.player.faceShape, 'sculpted_jaw');
  assert.equal(initJson.gameState.player.hairStyle, 'textured_quiff');

  // 2. Idempotent double-init keeps original appearance intact
  const initAgainRes = await fetch(`${httpBase}/api/player/init`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${newUid}` },
    body: JSON.stringify({
      uid: newUid,
      playerName: 'OverwriteAttempt',
      gender: 'female',
      faceShape: 'delicate_heart',
    }),
  });
  assert.equal(initAgainRes.status, 200);
  const initAgainJson: any = await initAgainRes.json();
  assert.equal(initAgainJson.gameState.player.faceShape, 'sculpted_jaw');
  assert.equal(initAgainJson.gameState.player.name, 'မင်းမင်း');

  // 3. Public profile returns faceShape cleanly
  const pubRes = await fetch(`${httpBase}/api/player/public-profile?targetId=${encodeURIComponent(newUid)}`, {
    headers: { Authorization: `Bearer ${newUid}` },
  });
  assert.equal(pubRes.status, 200);
  const pubJson: any = await pubRes.json();
  assert.equal(pubJson.profile.faceShape, 'sculpted_jaw');
  assert.equal(pubJson.profile.hairStyle, 'textured_quiff');

  // 4. Update faceShape via /api/player/save and verify reload
  const saveRes = await fetch(`${httpBase}/api/player/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${newUid}` },
    body: JSON.stringify({
      clientTimestamp: Date.now(),
      faceShape: 'refined_slim',
      hairStyle: 'wavy_medium',
      hairColor: '#a46b39',
      skinTone: '#cb8959',
    }),
  });
  assert.equal(saveRes.status, 200);

  const loadRes = await fetch(`${httpBase}/api/player/load`, {
    headers: { Authorization: `Bearer ${newUid}` },
  });
  assert.equal(loadRes.status, 200);
  const loadJson: any = await loadRes.json();
  assert.equal(loadJson.gameState.player.faceShape, 'refined_slim');
  assert.equal(loadJson.gameState.player.hairStyle, 'wavy_medium');

  // 5A. Brand-new player starts at 25g, Level 1, sees faceShape synced over WS, and cannot over-spend
  const wsNewResult = await new Promise<{ roomState: any; tradeResult: any }>((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let roomState: any = null;
    let purchased = false;
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 's:room_state') {
        roomState = msg.payload;
        if (!purchased) {
          purchased = true;
          ws.send(
            JSON.stringify({
              type: 'c:shop_trade',
              payload: {
                txId: `tx_test_new_${Date.now()}`,
                action: 'buy_clothing',
                itemId: 'pants_charcoal_slacks',
                quantity: 1,
                shopSource: 'town_center',
              },
            })
          );
        }
      } else if (msg.type === 's:shop_trade_result') {
        ws.close();
        resolve({ roomState, tradeResult: msg.payload });
      }
    });
    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          type: 'c:auth_join',
          payload: {
            idToken: newUid,
            profile: {
              name: 'မင်းမင်း',
              gender: 'male',
              faceShape: 'refined_slim',
              hairStyle: 'wavy_medium',
              hairColor: '#a46b39',
              skinTone: '#cb8959',
              positionX: 30,
              positionY: 30,
            },
          },
        })
      );
    });
    ws.on('error', reject);
  });

  assert.equal(wsNewResult.roomState.players[newUid].faceShape, 'refined_slim');
  assert.equal(wsNewResult.roomState.players[newUid].hairStyle, 'wavy_medium');
  assert.equal(wsNewResult.roomState.progression.level, 1);
  assert.equal(wsNewResult.tradeResult.ok, false);
  assert.equal(wsNewResult.tradeResult.code, 'INSUFFICIENT_GOLD');

  // 5B. Seeded player with 500g successfully buys new boutique item (pants_charcoal_slacks)
  const richUid = 'rich_player_uid_84_1';
  const wsRichResult = await new Promise<{ roomState: any; tradeResult: any }>((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let roomState: any = null;
    let purchased = false;
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 's:room_state') {
        roomState = msg.payload;
        if (!purchased) {
          purchased = true;
          ws.send(
            JSON.stringify({
              type: 'c:shop_trade',
              payload: {
                txId: `tx_test_boutique_${Date.now()}`,
                action: 'buy_clothing',
                itemId: 'pants_charcoal_slacks',
                quantity: 1,
                shopSource: 'town_center',
              },
            })
          );
        }
      } else if (msg.type === 's:shop_trade_result') {
        ws.close();
        resolve({ roomState, tradeResult: msg.payload });
      }
    });
    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          type: 'c:auth_join',
          payload: {
            idToken: richUid,
            profile: {
              name: 'သူဌေးလေး',
              gender: 'male',
              faceShape: 'sculpted_jaw',
              hairStyle: 'textured_quiff',
              hairColor: '#4a2c1d',
              skinTone: '#dfa373',
              positionX: 30,
              positionY: 30,
            },
          },
        })
      );
    });
    ws.on('error', reject);
  });

  assert.equal(wsRichResult.roomState.goldBalance, 500);
  assert.equal(wsRichResult.roomState.players[richUid].faceShape, 'sculpted_jaw');
  assert.equal(
    wsRichResult.tradeResult.ok,
    true,
    `Expected buy_clothing to succeed, got: ${JSON.stringify(wsRichResult.tradeResult)}`
  );
  assert.ok(wsRichResult.tradeResult.ownedClothing.includes('pants_charcoal_slacks'));

  // Quick DO Foundation check for faceShape cross-gender fallback safety
  const storage = new MemoryDOStorage();
  const ledger = new FarmPlotServerLedger();
  const foundation = new PlayerSaveFoundationService();
  await foundation.initializeNewPlayerSaveToDO({
    storage,
    farmLedger: ledger,
    authenticatedUid: 'do_face_test',
    playerName: 'Tester',
    gender: 'female',
    faceShape: 'sculpted_jaw', // male id passed to female should normalize safely
  });
  const doSave = await foundation.getPlayerSave(storage, 'do_face_test');
  assert.equal(doSave?.player.faceShape, 'soft_oval');

  srv.wss?.close();
  srv.server.closeAllConnections?.();
  await new Promise<void>((resolve) => srv.server.close(() => resolve()));

  console.log('✓ Test 4: New player DO init, idempotency, faceShape save/load, public profile & boutique WS purchase verified');
}

async function main() {
  testExpandedAppearanceCatalog();
  testBoutiqueCatalogAndClothingFitWiring();
  testCharacterCreationUxAndCompactNameplates();
  await testServerPersistenceNewUserAndLiveWs();
  console.log('\n✅ ALL STEP 84.1 VERIFICATION TESTS PASSED!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ STEP 84.1 VERIFICATION FAILED:', err);
  process.exit(1);
});
