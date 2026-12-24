/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  BUILDABLE_ZONE_BOUNDS,
  MAP_CONFIG,
  TOWN_PROTECTED_BOUNDS,
} from '../../src/game/constants';
import {
  FOREST_TRANSITION_BOUNDS,
  isTileInRanchAreaFootprint,
  NORTHERN_RANCH_BOUNDS,
  OUTER_MOUNTAIN_BOUNDS,
  RANCH_RESERVED_AREAS,
} from '../../src/game/data/NorthernRanchConfig';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';

function bfsFrom(map: MapSystem, startX: number, startY: number): Set<string> {
  const visited = new Set<string>([`${startX}_${startY}`]);
  const q: Array<[number, number]> = [[startX, startY]];
  let head = 0;
  while (head < q.length) {
    const [cx, cy] = q[head++];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      const k = `${nx}_${ny}`;
      if (visited.has(k) || !map.isTileInBounds(nx, ny) || !map.isWalkable(nx, ny)) continue;
      visited.add(k);
      q.push([nx, ny]);
    }
  }
  return visited;
}

function testCorrectedSpatialOrder(): void {
  // South -> North order MUST be:
  // Build Zone (ty >= 40) -> Forest Entrance (ty 5..39) -> Ranch Grassland (ty -32..4)
  // -> Forest Transition (-46..-33) -> Outer Mountains (-68..-47)
  assert.ok(BUILDABLE_ZONE_BOUNDS.minY > NORTHERN_RANCH_BOUNDS.maxY, 'Build Zone must lie south of Ranch Zone');
  assert.ok(NORTHERN_RANCH_BOUNDS.minY > FOREST_TRANSITION_BOUNDS.maxY, 'Ranch Zone must lie south of Outer Forest Transition');
  assert.ok(FOREST_TRANSITION_BOUNDS.minY > OUTER_MOUNTAIN_BOUNDS.maxY, 'Outer Forest Transition must lie south of Outer Mountains');
  assert.equal(OUTER_MOUNTAIN_BOUNDS.minY, MAP_CONFIG.MIN_Y, 'Outer Mountains must anchor against the far northern map border');

  // Verify the gap between Build Zone (40) & Ranch Zone (4) is a genuine forest zone (no cliff wall!)
  const map = new MapSystem();
  let interiorWallCliffs = 0;
  for (let ty = NORTHERN_RANCH_BOUNDS.maxY + 1; ty <= 12; ty++) {
    for (let tx = NORTHERN_RANCH_BOUNDS.minX; tx <= NORTHERN_RANCH_BOUNDS.maxX; tx++) {
      if (map.getTile(tx, ty) === 'cliff') interiorWallCliffs++;
    }
  }
  assert.equal(
    interiorWallCliffs,
    0,
    `Must have ZERO blocking cliff wall tiles between Forest Entrance and Ranch Zone (found ${interiorWallCliffs})`
  );

  // Verify zero cliffs & zero water INSIDE Ranch Zone itself
  let ranchCliffs = 0;
  let ranchWater = 0;
  for (let ty = NORTHERN_RANCH_BOUNDS.minY; ty <= NORTHERN_RANCH_BOUNDS.maxY; ty++) {
    for (let tx = NORTHERN_RANCH_BOUNDS.minX; tx <= NORTHERN_RANCH_BOUNDS.maxX; tx++) {
      const tile = map.getTile(tx, ty);
      if (tile === 'cliff') ranchCliffs++;
      if (tile === 'water') ranchWater++;
    }
  }
  assert.equal(ranchCliffs, 0, `Ranch Zone must have 0 cliff tiles (found ${ranchCliffs})`);
  assert.equal(ranchWater, 0, `Ranch Zone must have 0 water tiles (found ${ranchWater})`);

  // Verify substantial mountain/cliff tiles sit at the OUTER northern border (-68..-47)
  let outerMountainCliffs = 0;
  for (let ty = OUTER_MOUNTAIN_BOUNDS.minY; ty <= OUTER_MOUNTAIN_BOUNDS.maxY; ty++) {
    for (let tx = map.minX; tx <= map.maxX; tx++) {
      if (map.getTile(tx, ty) === 'cliff') outerMountainCliffs++;
    }
  }
  assert.ok(
    outerMountainCliffs >= 1100 && outerMountainCliffs <= 1700,
    `Expected slender continuous outer northern mountain ridge (1100..1700 cliff tiles), got ${outerMountainCliffs}`
  );

  console.log(
    `✓ Test 1: Spatial order verified (Build Zone -> Forest -> Ranch [${NORTHERN_RANCH_BOUNDS.minX}..${NORTHERN_RANCH_BOUNDS.maxX}, ${NORTHERN_RANCH_BOUNDS.minY}..${NORTHERN_RANCH_BOUNDS.maxY}] -> Transition Forest -> Outer Mountains [${outerMountainCliffs} cliff tiles])`
  );
}

function testDualForestRoutesAndReservedSites(): void {
  const map = new MapSystem();
  const resources = new ResourceSystem();
  resources.generateResources(map);

  // Check exact 7 preserved reserved site IDs
  const expectedIds = [
    'ranch_cow_pasture',
    'ranch_pig_area',
    'ranch_chicken_area',
    'ranch_house_site',
    'ranch_expansion_central',
    'ranch_workshop_site',
    'ranch_expansion_east',
  ];
  assert.deepEqual(RANCH_RESERVED_AREAS.map((a) => a.id), expectedIds);

  // Verify Town Center (30, 30) AND Build Zone north edge (62, 40 / 98, 40) reach ALL 7 sites
  const fromTown = bfsFrom(map, 30, 30);
  const fromBuildCenter = bfsFrom(map, 62, 40);
  const fromBuildEast = bfsFrom(map, 98, 40);

  for (const area of RANCH_RESERVED_AREAS) {
    const [ex, ey] = area.entryTile;
    assert.ok(fromTown.has(`${ex}_${ey}`), `Town Center must reach ${area.id} entry (${ex}, ${ey})`);
    assert.ok(fromBuildCenter.has(`${ex}_${ey}`), `Build Zone center must reach ${area.id} entry (${ex}, ${ey})`);
    assert.ok(fromBuildEast.has(`${ex}_${ey}`), `Build Zone east must reach ${area.id} entry (${ex}, ${ey})`);

    // Zero blocking trees or rocks inside each reserved site
    const blockers = resources.nodes.filter(
      (n) => (n.type === 'tree' || n.type === 'rock') && isTileInRanchAreaFootprint(area, n.tileX, n.tileY)
    );
    assert.equal(blockers.length, 0, `${area.id} must have 0 blocking trees/rocks`);
  }

  // Zero large rock outcrops inside Ranch Grassland
  const ranchRocks = resources.nodes.filter(
    (n) =>
      n.type === 'rock' &&
      n.tileX >= NORTHERN_RANCH_BOUNDS.minX &&
      n.tileX <= NORTHERN_RANCH_BOUNDS.maxX &&
      n.tileY >= NORTHERN_RANCH_BOUNDS.minY &&
      n.tileY <= NORTHERN_RANCH_BOUNDS.maxY
  );
  assert.equal(ranchRocks.length, 0, `Ranch Grassland must contain 0 rocks/boulders (found ${ranchRocks.length})`);

  // Verify forest trees exist along BOTH the Forest Entrance (5..39) AND Outer Forest Transition (-46..-33)
  const entranceForestTrees = resources.nodes.filter(
    (n) => n.type === 'tree' && n.tileX >= 16 && n.tileX <= 110 && n.tileY >= 5 && n.tileY <= 38
  ).length;
  const transitionForestTrees = resources.nodes.filter(
    (n) => n.type === 'tree' && n.tileY >= FOREST_TRANSITION_BOUNDS.minY && n.tileY <= FOREST_TRANSITION_BOUNDS.maxY
  ).length;
  assert.ok(entranceForestTrees >= 120, `Forest Entrance between Build Zone & Ranch expected >=120 trees, got ${entranceForestTrees}`);
  assert.ok(transitionForestTrees >= 100, `Outer Forest Transition between Ranch & Mountains expected >=100 trees, got ${transitionForestTrees}`);

  // Verify Silverbrook Creek & existing Homestead bridges stay intact
  let creekWater = 0;
  let bridges = 0;
  for (let ty = 40; ty <= 114; ty++) {
    for (let tx = 40; tx <= 114; tx++) {
      if (map.getTile(tx, ty) === 'water') creekWater++;
      if (map.getTile(tx, ty) === 'bridge') bridges++;
    }
  }
  assert.ok(creekWater > 200);
  assert.ok(bridges >= 20);

  // Verify Ranch Zone stays non-buildable in Step 85.1 (no ownership/barn system yet)
  assert.equal(map.isTileInBuildableZone(59, -22).allowed, false);

  console.log(
    `✓ Test 2: Dual Forest Routes verified (Town + Build Zone -> 7/7 sites), entranceForest=${entranceForestTrees} trees, transitionForest=${transitionForestTrees} trees, ranchRocks=0`
  );
}

function testSaveV2AndProtectedTownUnchanged(): void {
  assert.equal(CURRENT_SAVE_VERSION, 2);
  assert.deepEqual(TOWN_PROTECTED_BOUNDS, { minX: 10, minY: 20, maxX: 39, maxY: 40 });
  const saved = SaveSystem.migrateGameState({
    version: 2,
    currentZone: NORTHERN_RANCH_BOUNDS.name,
    position: { tileX: 60, tileY: -18, facingDirection: 'up' },
    player: { name: 'Tester', gender: 'female', coins: 1200, energy: 100, maxEnergy: 100 } as any,
    inventory: { slots: [{ item: 'stone', quantity: 5 }], coins: 1200 },
  });
  assert.equal(saved.version, 2);
  assert.equal(saved.position.tileX, 60);
  assert.equal(saved.position.tileY, -18);
  assert.equal(saved.player.coins, 1200);
  console.log('✓ Test 3: Save V2 integrity & existing Town/Build Zone coordinates preserved');
}

testCorrectedSpatialOrder();
testDualForestRoutesAndReservedSites();
testSaveV2AndProtectedTownUnchanged();
console.log('ALL 3 STEP 85.1 VERIFICATION TESTS PASSED!');
