/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  BUILDABLE_ZONE_BOUNDS,
  FARM_PLOTS,
  MAP_CONFIG,
  MERCHANT_LOCATION,
  TOWN_PROTECTED_BOUNDS,
  ZONE_SIGNPOSTS,
} from '../../src/game/constants';
import { NATURE_PARK_BOUNDS } from '../../src/game/data/NatureParkConfig';
import {
  getRanchMainRoadCenterY,
  isTileInNorthernRanchZone,
  isTileInRanchAreaFootprint,
  NORTHERN_RANCH_BOUNDS,
  RANCH_RESERVED_AREAS,
} from '../../src/game/data/NorthernRanchConfig';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';

function runBfsReachability(
  map: MapSystem,
  startX: number,
  startY: number
): Set<string> {
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startX, startY]];
  visited.add(`${startX}_${startY}`);
  let head = 0;

  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx}_${ny}`;
      if (visited.has(key)) continue;
      if (!map.isTileInBounds(nx, ny)) continue;
      if (!map.isWalkable(nx, ny)) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

function testExpandedBoundsAndPreservedCoordinates(): void {
  assert.equal(MAP_CONFIG.MIN_X, -64);
  assert.equal(MAP_CONFIG.MAX_X, 119);
  assert.equal(MAP_CONFIG.MIN_Y, -68);
  assert.equal(MAP_CONFIG.MAX_Y, 184);
  assert.equal(MAP_CONFIG.WIDTH, 184);
  assert.equal(MAP_CONFIG.HEIGHT, 253);
  assert.equal(MAP_CONFIG.ORIGIN_X, 256 * 32);
  assert.equal(MAP_CONFIG.ORIGIN_Y, 100);
  assert.equal(CURRENT_SAVE_VERSION, 2);

  // Existing town, build zone, farm, and park coordinates stay 100% unshifted
  assert.equal(MERCHANT_LOCATION.tileX, 24);
  assert.equal(MERCHANT_LOCATION.tileY, 28);
  assert.deepEqual(TOWN_PROTECTED_BOUNDS, { minX: 10, minY: 20, maxX: 39, maxY: 40 });
  assert.deepEqual(
    {
      minX: BUILDABLE_ZONE_BOUNDS.minX,
      minY: BUILDABLE_ZONE_BOUNDS.minY,
      maxX: BUILDABLE_ZONE_BOUNDS.maxX,
      maxY: BUILDABLE_ZONE_BOUNDS.maxY,
    },
    { minX: 40, minY: 40, maxX: 114, maxY: 114 }
  );
  assert.equal(FARM_PLOTS[0].bounds.minX, 45);
  assert.equal(FARM_PLOTS[0].bounds.minY, 76);
  assert.equal(NATURE_PARK_BOUNDS.minX, 50);
  assert.equal(NATURE_PARK_BOUNDS.minY, 116);
  assert.equal(NATURE_PARK_BOUNDS.maxX, 90);
  assert.equal(NATURE_PARK_BOUNDS.maxY, 142);

  console.log('✓ Test 1: Expanded map bounds (-64..119 x -68..184 => 184x253) & unshifted legacy coordinates verified');
}

function testZeroWaterInNorthernExpansionAndCreekPreserved(): void {
  const map = new MapSystem();
  let northernWaterCount = 0;
  for (let ty = map.minY; ty <= -1; ty++) {
    for (let tx = map.minX; tx <= map.maxX; tx++) {
      if (map.getTile(tx, ty) === 'water') {
        northernWaterCount++;
      }
    }
  }
  assert.equal(northernWaterCount, 0, 'Must have ZERO water tiles at ty < 0 (Northern Ranch Zone & Highlands)');

  // Silverbrook Creek & existing Homestead bridges must remain intact
  let creekWaterTiles = 0;
  let homesteadBridges = 0;
  for (let ty = 40; ty <= 114; ty++) {
    for (let tx = 40; tx <= 114; tx++) {
      const tile = map.getTile(tx, ty);
      if (tile === 'water') creekWaterTiles++;
      if (tile === 'bridge') homesteadBridges++;
    }
  }
  assert.ok(creekWaterTiles > 200, `Silverbrook Creek water tiles expected >200, got ${creekWaterTiles}`);
  assert.ok(homesteadBridges >= 20, `Homestead bridges expected >=20, got ${homesteadBridges}`);

  // Ranch Zone must stay outside Buildable Zone (no buildings/ownership enabled yet)
  const ranchCenterCheck = map.isTileInBuildableZone(62, -40);
  assert.equal(ranchCenterCheck.allowed, false, 'Northern Ranch Zone must not be player-buildable in Step 85');

  // Verify zone lookup identifies northern_ranch and northern_highlands cleanly
  assert.equal(map.getZoneAt(62, -20).id, 'northern_ranch');
  assert.equal(map.getZoneAt(62, -52).id, 'northern_highlands');
  assert.equal(map.getZoneAt(30, 30).id, 'main_city');

  console.log('✓ Test 2: Zero water at ty < 0, Silverbrook Creek & bridges intact, zone lookups verified');
}

function testRoadWidthsAndFullConnectivity(): void {
  const map = new MapSystem();
  const resources = new ResourceSystem();
  resources.generateResources(map);

  // Verify Grand Ranch Main Road is >= 3 tiles wide along central plateau
  for (const sampleX of [26, 40, 54, 68, 82, 96]) {
    const cy = getRanchMainRoadCenterY(sampleX);
    let mainWidth = 0;
    for (let dy = -2; dy <= 2; dy++) {
      if (map.getRoadTier(sampleX, cy + dy) === 'main' && map.isWalkable(sampleX, cy + dy)) {
        mainWidth++;
      }
    }
    assert.ok(mainWidth >= 3, `Expected Ranch Main Road width >=3 at x=${sampleX}, got ${mainWidth}`);
  }

  // BFS connectivity from Town Center (30, 30) across map WITH resources spawned
  const reachable = runBfsReachability(map, 30, 30);

  // All 3 forest entrance routes into Northern Ranch Zone must be reachable
  assert.ok(reachable.has('36_-10'), 'Town Center Forest Route entry must be reachable');
  assert.ok(reachable.has('62_-10'), 'Build Zone Central Forest Route entry must be reachable');
  assert.ok(reachable.has('88_-10'), 'Build Zone East Forest Route entry must be reachable');

  // All 7 reserved ranch sites must be reachable via their entrance anchor
  for (const area of RANCH_RESERVED_AREAS) {
    const [ex, ey] = area.entryTile;
    let foundNearEntry = false;
    for (let dy = -2; dy <= 2 && !foundNearEntry; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (reachable.has(`${ex + dx}_${ey + dy}`)) {
          foundNearEntry = true;
          break;
        }
      }
    }
    assert.ok(foundNearEntry, `Reserved area ${area.id} entry (${ex}, ${ey}) must be reachable from Town Center`);
  }

  // Signposts placed on dry walkable tiles off water/cliff
  for (const sign of ZONE_SIGNPOSTS.filter((s) => s.zoneId === 'northern_ranch')) {
    assert.equal(map.isTileInBounds(sign.tileX, sign.tileY), true);
    assert.notEqual(map.getTile(sign.tileX, sign.tileY), 'water');
    assert.notEqual(map.getTile(sign.tileX, sign.tileY), 'cliff');
    assert.ok(map.isWalkable(sign.tileX, sign.tileY), `Signpost ${sign.id} tile must be walkable`);
  }

  // Reserved areas must have zero blocking resources spawned inside them & high open ratio
  for (const area of RANCH_RESERVED_AREAS) {
    let total = 0;
    let walkable = 0;
    for (let ty = area.minY; ty <= area.maxY; ty++) {
      for (let tx = area.minX; tx <= area.maxX; tx++) {
        if (!isTileInRanchAreaFootprint(area, tx, ty)) continue;
        total++;
        if (map.isWalkable(tx, ty)) walkable++;
      }
    }
    const ratio = total > 0 ? walkable / total : 0;
    assert.ok(ratio >= 0.95, `Reserved site ${area.id} must be >=95% open walkable, got ${(ratio * 100).toFixed(1)}%`);

    const blockingInside = resources.nodes.filter(
      (n) => (n.type === 'tree' || n.type === 'rock') && isTileInRanchAreaFootprint(area, n.tileX, n.tileY)
    );
    assert.equal(
      blockingInside.length,
      0,
      `Reserved site ${area.id} must contain 0 blocking trees/rocks, got ${blockingInside.length}`
    );
  }

  // Surrounding Forest Transition & Outer Highlands must feel lush & natural
  const northernTrees = resources.nodes.filter((n) => n.type === 'tree' && n.tileY < 0);
  const northernRocks = resources.nodes.filter((n) => n.type === 'rock' && n.tileY < 0);
  const northernAnimals = resources.nodes.filter((n) => n.type === 'animal' && n.tileY < 0);
  assert.ok(northernTrees.length >= 200, `Expected lush northern trees >=200, got ${northernTrees.length}`);
  assert.ok(northernRocks.length >= 30, `Expected outer highland rock outcrops >=30, got ${northernRocks.length}`);
  assert.ok(northernAnimals.length >= 4, `Expected northern wildlife >=4, got ${northernAnimals.length}`);

  // Confirm Northern Ranch Zone bounds actually cover all 7 reserved areas
  for (const area of RANCH_RESERVED_AREAS) {
    assert.ok(isTileInNorthernRanchZone(area.minX, area.minY), `${area.id} min corner inside NORTHERN_RANCH_BOUNDS`);
    assert.ok(isTileInNorthernRanchZone(area.maxX, area.maxY), `${area.id} max corner inside NORTHERN_RANCH_BOUNDS`);
  }

  console.log(
    `✓ Test 3: Road widths, 3-route BFS reachability, 7 open reserved sites, lush forest (${northernTrees.length} trees, ${northernRocks.length} rocks, ${northernAnimals.length} wildlife) verified`
  );
}

function testSaveV2PreservesNegativeRanchCoordinates(): void {
  const migrated = SaveSystem.migrateGameState({
    version: CURRENT_SAVE_VERSION,
    currentZone: NORTHERN_RANCH_BOUNDS.name,
    position: {
      tileX: 59,
      tileY: -22,
      facingDirection: 'down',
    },
    player: {
      name: 'RanchExplorer',
      gender: 'male',
      coins: 500,
      energy: 100,
      maxEnergy: 100,
    } as any,
    inventory: { slots: [{ item: 'wood', quantity: 12 }], coins: 500 },
  });

  assert.equal(migrated.version, 2);
  assert.equal(migrated.player.coins, 500);
  assert.equal(migrated.position.tileX, 59);
  assert.equal(migrated.position.tileY, -22, 'Negative tileY in Northern Ranch Zone must be preserved cleanly');

  console.log('✓ Test 4: Save V2 migration preserves negative tileY in Northern Ranch Zone without clamping or loss');
}

function testOuterRimSealsBorders(): void {
  const map = new MapSystem();
  // North outer rim (ty = -68) must be cliff across the map
  let northCliffCount = 0;
  for (let tx = map.minX; tx <= map.maxX; tx++) {
    if (map.getTile(tx, map.minY) === 'cliff') northCliffCount++;
  }
  assert.equal(northCliffCount, map.width, 'Entire northern edge (ty=-68) must be sealed by cliff');

  // West outer rim (tx = -64) at ty < 0 must be cliff
  let westNorthCliffCount = 0;
  for (let ty = map.minY; ty <= -1; ty++) {
    if (map.getTile(map.minX, ty) === 'cliff') westNorthCliffCount++;
  }
  assert.equal(westNorthCliffCount, Math.abs(map.minY), 'Entire western northern-expansion edge must be sealed by cliff');

  // Northeast outer rim (tx = 119) at ty <= 0 must be cliff
  let eastNorthCliffCount = 0;
  for (let ty = map.minY; ty <= 0; ty++) {
    if (map.getTile(map.maxX, ty) === 'cliff') eastNorthCliffCount++;
  }
  assert.equal(eastNorthCliffCount, Math.abs(map.minY) + 1, 'Entire NE northern-expansion edge must be sealed by cliff');

  console.log('✓ Test 5: Outer mountain rims seal north, west, and northeast borders cleanly');
}

testExpandedBoundsAndPreservedCoordinates();
testZeroWaterInNorthernExpansionAndCreekPreserved();
testRoadWidthsAndFullConnectivity();
testSaveV2PreservesNegativeRanchCoordinates();
testOuterRimSealsBorders();
console.log(`ALL 5 STEP 85 TESTS PASSED (NORTHERN_RANCH_BOUNDS ${NORTHERN_RANCH_BOUNDS.minX}..${NORTHERN_RANCH_BOUNDS.maxX} x ${NORTHERN_RANCH_BOUNDS.minY}..${NORTHERN_RANCH_BOUNDS.maxY})`);
