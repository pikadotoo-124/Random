/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  BUILDABLE_ZONE_BOUNDS,
  CRAFTING_RECIPES,
  FARM_PLOTS,
  ITEMS,
  LOWER_FOREST_POND_CONFIG,
  MAP_CONFIG,
  MERCHANT_CATALOG,
  MUSHROOM_CATALOG,
  SCENIC_FISHING_PIERS,
  TOWN_PROTECTED_BOUNDS,
} from '../../src/game/constants';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import {
  WorldAtmosphereSystem,
  getBuildingLightAnchors,
} from '../../src/game/systems/WorldAtmosphereSystem';
import {
  DEFAULT_DAY_DURATION_MS,
  WINTER_SEASON_ENABLED,
  computeWorldClockSnapshot,
  getUtcEpochDay,
  isAlternateDayRainSchedule,
} from '../../src/game/systems/WorldClockShared';
import { FarmPlotOwnersMap, InventorySlot } from '../../src/game/types';
import {
  BOAR_POPULATION_CAP,
  CROCODILE_RESPAWN_MS,
  LEOPARD_POPULATION_CAP,
  LOWER_FOREST_POND_CROC_CAP,
  MIRROR_LAKE_CROC_CAP,
  WildlifeAuthority,
} from '../wildlife/wildlifeAuthority';
import {
  applyRainyDayWatering,
  getServerWorldClockSnapshot,
  waterFarmPlotManual,
} from './worldClockAndWeather';

function testWorldClockAndAlternateDayRain(): void {
  assert.equal(DEFAULT_DAY_DURATION_MS, 2_880_000, 'Day duration must be 48 real minutes');
  assert.equal(WINTER_SEASON_ENABLED, false, 'Winter season must remain disabled');

  const clearEpochDay = 20_100; // even -> clear summer
  const rainyEpochDay = 20_101; // odd -> alternate-day rain
  assert.equal(isAlternateDayRainSchedule(clearEpochDay * 86_400_000), false);
  assert.equal(isAlternateDayRainSchedule(rainyEpochDay * 86_400_000), true);

  // Midnight UTC on an even epoch day -> 00:00..24:00 maps 48-minute cycles deterministically
  const baseEvenMs = clearEpochDay * 86_400_000;
  const noonEvenOffset = Math.round((13.5 / 24) * DEFAULT_DAY_DURATION_MS);
  const evenSnap = getServerWorldClockSnapshot(baseEvenMs + noonEvenOffset);
  assert.equal(evenSnap.utcEpochDay, clearEpochDay);
  assert.equal(evenSnap.season, 'summer');
  assert.equal(evenSnap.isRainyDay, false);
  assert.equal(evenSnap.weather, 'clear');
  assert.equal(evenSnap.rainIntensity, 0);

  // Verify two independent clients synced to the same server clock agree identically
  const atmoA = new WorldAtmosphereSystem(true);
  const atmoB = new WorldAtmosphereSystem(true);
  const rainyBaseMs = rainyEpochDay * 86_400_000;
  const afternoonRainMs = rainyBaseMs + Math.round((14.0 / 24) * DEFAULT_DAY_DURATION_MS);
  const serverRainSnap = computeWorldClockSnapshot(afternoonRainMs);

  assert.equal(serverRainSnap.utcEpochDay, rainyEpochDay);
  assert.equal(serverRainSnap.season, 'rainy');
  assert.equal(serverRainSnap.isRainyDay, true);
  assert.equal(serverRainSnap.weather, 'rain');
  assert.ok(serverRainSnap.rainIntensity > 0.85, 'Peak rain window intensity should be high');

  // Early morning on a rainy day (04:00) is before rain window (10:00..18:00)
  const earlyRainDayMs = rainyBaseMs + Math.round((4.0 / 24) * DEFAULT_DAY_DURATION_MS);
  const earlySnap = computeWorldClockSnapshot(earlyRainDayMs);
  assert.equal(earlySnap.isRainyDay, true);
  assert.equal(earlySnap.weather, 'clear', 'Rain occurs during partial-day window only');
  assert.equal(earlySnap.isNight, true);

  atmoA.syncServerClock(serverRainSnap);
  atmoB.syncServerClock(serverRainSnap);
  const evalA = atmoA.evaluate(afternoonRainMs);
  const evalB = atmoB.evaluate(afternoonRainMs);
  assert.equal(evalA.formattedTimeMy, evalB.formattedTimeMy);
  assert.equal(evalA.season, evalB.season);
  assert.equal(evalA.weather, evalB.weather);
  assert.equal(evalA.phase, evalB.phase);

  // Readable night check (never pitch black)
  const midnightEval = atmoA.evaluate(rainyBaseMs);
  assert.equal(midnightEval.isNight, true);
  assert.ok(midnightEval.tintAlpha <= 0.34, `Night tintAlpha must stay readable (<= 0.34), got ${midnightEval.tintAlpha}`);
  assert.ok(midnightEval.sunlightFactor >= 0.2);

  console.log('✓ 48-minute synced clock, alternate-day UTC rain, no-winter rule & readable night verified');
}

function testFarmPlotRainAndManualWatering(): void {
  const firstPlot = FARM_PLOTS[0];
  const secondPlot = FARM_PLOTS[1];
  assert.ok(firstPlot && secondPlot, 'Expected at least 2 farm plots');

  const owners: FarmPlotOwnersMap = {
    [firstPlot.id]: {
      plotId: firstPlot.id,
      ownerId: 'uid_farmer_1',
      ownerName: 'FarmerOne',
      purchasedAt: 1_700_000_000_000,
      pricePaid: firstPlot.purchasePrice,
    },
  };
  const ownersSnapshot = JSON.stringify(owners);

  const rainyMs = 20_101 * 86_400_000 + Math.round((13.5 / 24) * DEFAULT_DAY_DURATION_MS);
  const rainyClock = getServerWorldClockSnapshot(rainyMs);
  assert.equal(rainyClock.weather, 'rain');

  const firstRainPass = applyRainyDayWatering({
    owners,
    waterState: {},
    clock: rainyClock,
    nowMs: rainyMs,
  });
  assert.equal(firstRainPass.changed, true);
  assert.equal(firstRainPass.nextState[firstPlot.id]?.source, 'rain');
  assert.equal(firstRainPass.nextState[firstPlot.id]?.wateredDayKey, rainyClock.rainDayKey);
  assert.equal(firstRainPass.nextState[secondPlot.id], undefined, 'Unowned plot should not be watered');

  // Idempotent on same rainDayKey
  const repeatRainPass = applyRainyDayWatering({
    owners,
    waterState: firstRainPass.nextState,
    clock: rainyClock,
    nowMs: rainyMs + 5_000,
  });
  assert.equal(repeatRainPass.changed, false, 'Repeated rainy day watering must be idempotent');

  // Clear day manual watering by owner succeeds; non-owner blocked; duplicate blocked
  const clearMs = 20_102 * 86_400_000 + Math.round((12.0 / 24) * DEFAULT_DAY_DURATION_MS);
  const clearClock = getServerWorldClockSnapshot(clearMs);
  assert.equal(clearClock.isRainyDay, false);

  const nonOwnerAttempt = waterFarmPlotManual({
    uid: 'uid_intruder',
    plotId: firstPlot.id,
    owners,
    waterState: firstRainPass.nextState,
    clock: clearClock,
    nowMs: clearMs,
  });
  assert.equal(nonOwnerAttempt.ok, false);
  assert.equal(nonOwnerAttempt.code, 'FORBIDDEN');

  const ownerAttempt = waterFarmPlotManual({
    uid: 'uid_farmer_1',
    plotId: firstPlot.id,
    owners,
    waterState: firstRainPass.nextState,
    clock: clearClock,
    nowMs: clearMs,
  });
  assert.equal(ownerAttempt.ok, true);
  assert.equal(ownerAttempt.changed, true);
  assert.equal(ownerAttempt.record?.source, 'manual');
  assert.equal(ownerAttempt.record?.wateredDayKey, clearClock.rainDayKey);

  const dupAttempt = waterFarmPlotManual({
    uid: 'uid_farmer_1',
    plotId: firstPlot.id,
    owners,
    waterState: ownerAttempt.nextState,
    clock: clearClock,
    nowMs: clearMs + 1000,
  });
  assert.equal(dupAttempt.ok, false);
  assert.equal(dupAttempt.code, 'ALREADY_WATERED_TODAY');

  assert.equal(JSON.stringify(owners), ownersSnapshot, 'Farm plot ownership must never mutate during watering');
  console.log('✓ Idempotent rain watering & owner-only manual watering verified (ownership preserved)');
}

function testLowerForestPondAndWildlifeAuthority(): void {
  const mapSystem = new MapSystem();
  const resourceSystem = new ResourceSystem();
  resourceSystem.generateResources(mapSystem);

  // Check Lower Forest Pond water tiles and footpath connectivity
  assert.equal(
    mapSystem.getTile(LOWER_FOREST_POND_CONFIG.centerX, LOWER_FOREST_POND_CONFIG.centerY),
    'water',
    'Lower Forest Pond center must be water'
  );
  assert.equal(mapSystem.getTile(24, 98), 'dirt', 'Footpath west toward Lower Forest Pond must exist');

  const authority = new WildlifeAuthority(mapSystem, resourceSystem.nodes);
  const allWildlife = authority.getWildlifeSnapshot();

  const mirrorCrocs = allWildlife.filter((w) => w.kind === 'crocodile' && w.areaId === 'mirror_lake');
  const pondCrocs = allWildlife.filter((w) => w.kind === 'crocodile' && w.areaId === 'lower_forest_pond');
  const boars = allWildlife.filter((w) => w.kind === 'boar');
  const leopards = allWildlife.filter((w) => w.kind === 'leopard');

  assert.ok(mirrorCrocs.length >= 1 && mirrorCrocs.length <= MIRROR_LAKE_CROC_CAP, `Mirror crocs=${mirrorCrocs.length}`);
  assert.ok(pondCrocs.length >= 1 && pondCrocs.length <= LOWER_FOREST_POND_CROC_CAP, `Pond crocs=${pondCrocs.length}`);
  assert.ok(boars.length >= 1 && boars.length <= BOAR_POPULATION_CAP, `Boars=${boars.length}`);
  assert.ok(leopards.length >= 1 && leopards.length <= LEOPARD_POPULATION_CAP, `Leopards=${leopards.length}`);

  const pierTiles = new Set<string>();
  const fishTiles = new Set<string>();
  for (const p of SCENIC_FISHING_PIERS) {
    for (const [x, y] of [...p.deckTiles, ...p.approachTrailTiles]) pierTiles.add(`${x}_${y}`);
    for (const [fx, fy] of p.fishSpots) fishTiles.add(`${fx}_${fy}`);
  }
  for (const n of resourceSystem.nodes) {
    if (n.type === 'lake_fish') fishTiles.add(`${n.tileX}_${n.tileY}`);
  }

  for (const w of allWildlife) {
    const rtx = Math.round(w.tileX);
    const rty = Math.round(w.tileY);
    assert.ok(
      !(
        rtx >= TOWN_PROTECTED_BOUNDS.minX &&
        rtx <= TOWN_PROTECTED_BOUNDS.maxX &&
        rty >= TOWN_PROTECTED_BOUNDS.minY &&
        rty <= TOWN_PROTECTED_BOUNDS.maxY
      ),
      `Wildlife ${w.id} spawned inside Town Center (${rtx},${rty})`
    );
    assert.ok(
      !(
        rtx >= BUILDABLE_ZONE_BOUNDS.minX &&
        rtx <= BUILDABLE_ZONE_BOUNDS.maxX &&
        rty >= BUILDABLE_ZONE_BOUNDS.minY &&
        rty <= BUILDABLE_ZONE_BOUNDS.maxY
      ),
      `Wildlife ${w.id} spawned inside Homestead (${rtx},${rty})`
    );
    for (const plot of FARM_PLOTS) {
      assert.ok(
        !(rtx >= plot.bounds.minX && rtx <= plot.bounds.maxX && rty >= plot.bounds.minY && rty <= plot.bounds.maxY),
        `Wildlife ${w.id} spawned inside Farm Plot ${plot.id}`
      );
    }
    assert.ok(!pierTiles.has(`${rtx}_${rty}`), `Wildlife ${w.id} spawned on fishing pier`);
    assert.ok(!fishTiles.has(`${rtx}_${rty}`), `Wildlife ${w.id} spawned on fishing spot`);
    const tile = mapSystem.getTile(rtx, rty);
    assert.notEqual(tile, 'bridge', `Wildlife ${w.id} must not spawn on bridge`);
    assert.notEqual(tile, 'dirt', `Wildlife ${w.id} must not spawn on dirt road`);
    assert.notEqual(tile, 'cobble', `Wildlife ${w.id} must not spawn on cobble`);
  }

  // Crocodile vs starter tool vs Hunting Spear
  assert.equal(CROCODILE_RESPAWN_MS, 13_000, 'Crocodile respawn must be 13,000ms');
  const targetCroc = mirrorCrocs[0];
  const starterBag: InventorySlot[] = [{ item: 'axe_basic', quantity: 1 }];
  let tMs = 1_750_000_000_000;

  for (let i = 0; i < 25; i++) {
    tMs += 600;
    const hit = authority.processAttack({
      uid: 'uid_starter',
      wildlifeId: targetCroc.id,
      weaponItemId: 'axe_basic',
      playerX: targetCroc.tileX + 0.5,
      playerY: targetCroc.tileY,
      inventorySlots: starterBag,
      nowMs: tMs,
    });
    assert.equal(hit.ok, true);
    assert.equal(hit.resisted, true);
    assert.equal(hit.killed, false, 'Starter tool must NOT kill crocodile');
    assert.ok(hit.hp >= 15, 'Starter tool resisted HP floor must stay >= 15');
    assert.ok(hit.warning && hit.warning.includes('Spear'));
  }

  // Hunting Spear kills in <= 3 hits from 15+ HP (or full 100 HP on another croc)
  const freshCroc = pondCrocs[0];
  const spearBag: InventorySlot[] = [{ item: 'hunting_spear', quantity: 1 }];
  const s1 = authority.processAttack({
    uid: 'uid_hunter',
    wildlifeId: freshCroc.id,
    weaponItemId: 'hunting_spear',
    playerX: freshCroc.tileX + 0.5,
    playerY: freshCroc.tileY,
    inventorySlots: spearBag,
    nowMs: tMs + 600,
  });
  assert.equal(s1.damage, 34);
  assert.equal(s1.hp, 66);
  assert.equal(s1.killed, false);

  const s2 = authority.processAttack({
    uid: 'uid_hunter',
    wildlifeId: freshCroc.id,
    weaponItemId: 'hunting_spear',
    playerX: freshCroc.tileX + 0.5,
    playerY: freshCroc.tileY,
    inventorySlots: spearBag,
    nowMs: tMs + 1200,
  });
  assert.equal(s2.hp, 32);
  assert.equal(s2.killed, false);

  const killTime = tMs + 1800;
  const s3 = authority.processAttack({
    uid: 'uid_hunter',
    wildlifeId: freshCroc.id,
    weaponItemId: 'hunting_spear',
    playerX: freshCroc.tileX + 0.5,
    playerY: freshCroc.tileY,
    inventorySlots: spearBag,
    nowMs: killTime,
  });
  assert.equal(s3.killed, true);
  assert.equal(s3.dropItem, 'crocodile_hide');
  assert.equal(s3.dropQty, 1);
  assert.equal(s3.respawnAt, killTime + CROCODILE_RESPAWN_MS);

  // Respawn after 13s
  authority.tick(killTime + CROCODILE_RESPAWN_MS + 100, computeWorldClockSnapshot(killTime), []);
  const respawnedCroc = authority.getWildlifeSnapshot().find((w) => w.id === freshCroc.id);
  assert.equal(respawnedCroc?.alive, true);
  assert.equal(respawnedCroc?.hp, 100);

  // Boar & Leopard drops + preserved legacy items/prices
  const targetBoar = boars[0];
  let boarKillRes: any = null;
  for (let i = 0; i < 3; i++) {
    tMs += 5000;
    boarKillRes = authority.processAttack({
      uid: 'uid_hunter',
      wildlifeId: targetBoar.id,
      weaponItemId: 'hunting_spear',
      playerX: targetBoar.tileX + 0.4,
      playerY: targetBoar.tileY,
      inventorySlots: spearBag,
      nowMs: tMs,
    });
    if (boarKillRes.killed) break;
  }
  assert.equal(boarKillRes?.killed, true);
  assert.equal(boarKillRes?.dropItem, 'boar_meat');

  const targetLeopard = leopards[0];
  let leopardKillRes: any = null;
  for (let i = 0; i < 3; i++) {
    tMs += 600;
    leopardKillRes = authority.processAttack({
      uid: 'uid_hunter',
      wildlifeId: targetLeopard.id,
      weaponItemId: 'hunting_spear',
      playerX: targetLeopard.tileX + 0.4,
      playerY: targetLeopard.tileY,
      inventorySlots: spearBag,
      nowMs: tMs,
    });
    if (leopardKillRes.killed) break;
  }
  assert.equal(leopardKillRes?.killed, true);
  assert.equal(leopardKillRes?.dropItem, 'leopard_meat');

  console.log('✓ Lower Forest Pond, crocodile/boar/leopard spawn safety, Spear combat & 13s respawn verified');
}

function testEconomyPricesRecipesAndNightMushrooms(): void {
  // Preserved legacy food prices
  assert.equal(ITEMS.meat.sellPrice, 5);
  assert.equal(ITEMS.meat.buyPrice, 10);
  assert.equal(ITEMS.fish.sellPrice, 6);
  assert.equal(ITEMS.fish.buyPrice, 12);
  assert.equal(ITEMS.cooked_meat.sellPrice, 12);
  assert.equal(ITEMS.cooked_meat.buyPrice, 20);
  assert.equal(ITEMS.grilled_fish.sellPrice, 15);
  assert.equal(ITEMS.grilled_fish.buyPrice, 25);

  // Step 60 rare resource & weapon prices
  assert.equal(ITEMS.crocodile_hide.sellPrice, 25);
  assert.equal(ITEMS.boar_meat.sellPrice, 12);
  assert.equal(ITEMS.leopard_meat.sellPrice, 18);
  assert.equal(ITEMS.night_mushroom.sellPrice, 35);
  assert.equal(ITEMS.hunting_spear.buyPrice, 400);
  assert.equal(ITEMS.hunting_spear.sellPrice, 150);

  const spearCatalogEntry = MERCHANT_CATALOG.find((e) => e.id === 'hunting_spear');
  assert.ok(spearCatalogEntry);
  assert.equal(spearCatalogEntry.price, 400);
  assert.equal(spearCatalogEntry.category, 'tools_equipment');

  const spearRecipe = CRAFTING_RECIPES.find((r) => r.id === 'craft_hunting_spear');
  assert.ok(spearRecipe);
  assert.equal(spearRecipe.requiresWorkbench, true);
  const totalIng = spearRecipe.ingredients.reduce((sum, i) => sum + i.quantity, 0);
  assert.equal(totalIng, 50, 'Hunting Spear crafting materials total should equal 50');

  assert.ok(
    !CRAFTING_RECIPES.some((r) => r.resultItem === 'night_mushroom'),
    'night_mushroom must NEVER be craftable'
  );
  const nightMushroomEntry = MUSHROOM_CATALOG.find((m) => m.id === 'night_mushroom');
  assert.ok(nightMushroomEntry && nightMushroomEntry.nightOnly);

  // Night mushroom lifecycle
  const mapSystem = new MapSystem();
  const resourceSystem = new ResourceSystem();
  resourceSystem.generateResources(mapSystem);
  const authority = new WildlifeAuthority(mapSystem, resourceSystem.nodes);

  const baseMs = getUtcEpochDay(1_750_000_000_000) * 86_400_000;
  const noonMs = baseMs + Math.round((12.5 / 24) * DEFAULT_DAY_DURATION_MS);
  const nightMs = baseMs + Math.round((22.0 / 24) * DEFAULT_DAY_DURATION_MS);

  const noonClock = computeWorldClockSnapshot(noonMs);
  const nightClock = computeWorldClockSnapshot(nightMs);
  assert.equal(noonClock.isNight, false);
  assert.equal(nightClock.isNight, true);

  authority.tick(noonMs, noonClock, []);
  const noonActiveMushrooms = authority.getNightMushroomsSnapshot().filter((m) => m.active);
  assert.equal(noonActiveMushrooms.length, 0, 'Night mushrooms must despawn during daytime');

  authority.tick(nightMs, nightClock, []);
  const nightMushrooms = authority.getNightMushroomsSnapshot();
  assert.ok(nightMushrooms.length >= 4 && nightMushrooms.every((m) => m.active), 'Night mushrooms should be active at night');

  const firstMushroom = nightMushrooms[0];
  const dayFail = authority.processMushroomHarvest({
    uid: 'uid_gatherer',
    nodeId: firstMushroom.id,
    clock: noonClock,
    playerX: firstMushroom.tileX,
    playerY: firstMushroom.tileY,
    nowMs: noonMs,
  });
  assert.equal(dayFail.ok, false);
  assert.equal(dayFail.code, 'NIGHT_ONLY');

  const nightOk = authority.processMushroomHarvest({
    uid: 'uid_gatherer',
    nodeId: firstMushroom.id,
    clock: nightClock,
    playerX: firstMushroom.tileX,
    playerY: firstMushroom.tileY,
    nowMs: nightMs,
  });
  assert.equal(nightOk.ok, true);
  assert.equal(nightOk.itemId, 'night_mushroom');
  assert.equal(nightOk.quantity, 1);

  // Dawn despawns remaining mushrooms cleanly
  const dawnMs = baseMs + Math.round((6.5 / 24) * DEFAULT_DAY_DURATION_MS);
  authority.tick(dawnMs, computeWorldClockSnapshot(dawnMs), []);
  assert.equal(authority.getNightMushroomsSnapshot().filter((m) => m.active).length, 0);

  console.log('✓ Economy prices preserved, Hunting Spear recipe/shop verified, Night Mushrooms verified');
}

function testBuildingAnchorsAndSaveVersion(): void {
  assert.equal(CURRENT_SAVE_VERSION, 2);
  assert.equal(MAP_CONFIG.WIDTH, 152);
  assert.equal(MAP_CONFIG.HEIGHT, 120);

  const buildingKinds = [
    'house_small',
    'house_medium',
    'house_large',
    'house_bakery',
    'house_general',
    'house_grocery',
    'house_blacksmith',
    'house_florist',
    'house_clothing',
    'town_house',
    'house_town_hall',
    'house_inn',
  ] as const;

  for (const kind of buildingKinds) {
    const anchors = getBuildingLightAnchors(kind);
    assert.ok(anchors.windows.length >= 2, `Building ${kind} must have >= 2 glow windows`);
    assert.ok(anchors.sconce, `Building ${kind} must have sconce anchor`);
    assert.ok(Number.isFinite(anchors.haloOffsetY) && anchors.haloScale > 0);
  }

  console.log('✓ All 12 redesigned building glow anchors & CURRENT_SAVE_VERSION=2 verified');
}

function main(): void {
  testWorldClockAndAlternateDayRain();
  testFarmPlotRainAndManualWatering();
  testLowerForestPondAndWildlifeAuthority();
  testEconomyPricesRecipesAndNightMushrooms();
  testBuildingAnchorsAndSaveVersion();
  console.log('\nALL STEP 60 VERIFICATION CHECKS PASSED!');
}

main();
