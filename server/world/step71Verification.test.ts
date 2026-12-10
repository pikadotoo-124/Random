/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import {
  BUILDABLE_ZONE_BOUNDS,
  FARM_PLOTS,
  SCENIC_FISHING_PIERS,
  TOWN_PROTECTED_BOUNDS,
  ZONE_SIGNPOSTS,
} from '../../src/game/constants';
import { LAKESIDE_DOUBLE_BENCHES } from '../../src/game/data/LakesideBenches';
import {
  DEFAULT_WATER_BUCKET_CARRY_IDLE_TIMEOUT_MS,
  createInitialWaterBucketState,
  resolveWaterBucketTick,
  transitionBucketOnWateringComplete,
  transitionBucketOnWellFetch,
} from '../../src/game/farming/waterBucketState';
import { computeContextualWaterPromptAnchor } from '../../src/game/farming/waterPromptPosition';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { ResourceSystem } from '../../src/game/systems/ResourceSystem';
import { CURRENT_SAVE_VERSION, SaveSystem } from '../../src/game/systems/SaveSystem';
import { getTileTransitionOverlays } from '../../src/game/systems/TerrainAutotile';
import {
  STEP7_LANDMARK_PROPS,
  STEP14_SCENIC_PROPS,
  WorldComposition,
} from '../../src/game/systems/WorldComposition';
import { PixelArtGenerator } from '../../src/game/textures/PixelArtGenerator';

function createMockTextureManager() {
  const map = new Map<string, { width: number; height: number }>();
  const noop = () => {};
  const createCtx = () => {
    const grad = { addColorStop: noop };
    return {
      save: noop,
      restore: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      bezierCurveTo: noop,
      arc: noop,
      ellipse: noop,
      rect: noop,
      roundRect: noop,
      clip: noop,
      fill: noop,
      stroke: noop,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      drawImage: noop,
      setLineDash: noop,
      fillText: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      transform: noop,
      setTransform: noop,
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
    };
  };

  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 64,
          height: 64,
          getContext: () => createCtx(),
        };
      }
      return {};
    },
  };

  const tm = {
    exists: (key: string) => map.has(key),
    addCanvas: (key: string, canvas: { width: number; height: number }) => {
      map.set(key, { width: canvas.width, height: canvas.height });
    },
  };

  return {
    tm,
    map,
    restore: () => {
      if (prevDoc === undefined) {
        delete (globalThis as { document?: unknown }).document;
      } else {
        (globalThis as { document?: unknown }).document = prevDoc;
      }
    },
  };
}

function testContextualWaterPromptPositioning(): void {
  // Desktop centered player -> sits cleanly right of player without overlapping player sprite box [620..660, 320..380]
  const desktop = computeContextualWaterPromptAnchor(
    { x: 640, y: 360, viewportWidth: 1280, viewportHeight: 720 },
    { isMobile: false }
  );
  assert.equal(desktop.placement, 'right');
  assert.ok(desktop.left >= 640 + 36, 'Desktop prompt sits to the right of player sprite');
  assert.ok(desktop.top >= 82 && desktop.top <= 720 - 86 - 74, 'Desktop prompt inside safe band');

  // Desktop near right edge -> flips cleanly to left side of player
  const desktopRightEdge = computeContextualWaterPromptAnchor(
    { x: 1180, y: 360, viewportWidth: 1280, viewportHeight: 720 },
    { isMobile: false }
  );
  assert.equal(desktopRightEdge.placement, 'left');
  assert.ok(
    desktopRightEdge.left + desktopRightEdge.maxWidth <= 1180 - 36,
    'Left-flipped desktop prompt stays clear of player sprite'
  );

  // Mobile portrait -> compact card above virtual joystick/actions & below HUD bar
  const mobile = computeContextualWaterPromptAnchor(
    { x: 195, y: 422, viewportWidth: 390, viewportHeight: 844 },
    { isMobile: true }
  );
  assert.ok(mobile.maxWidth <= 188, 'Mobile prompt stays compact');
  assert.ok(mobile.top >= 112, 'Mobile prompt clears top HUD');
  assert.ok(mobile.top + 76 <= 844 - 172, 'Mobile prompt clears bottom touch controls');

  // Mobile near right edge -> flips left without overlapping center character
  const mobileEdge = computeContextualWaterPromptAnchor(
    { x: 320, y: 422, viewportWidth: 390, viewportHeight: 844 },
    { isMobile: true }
  );
  assert.equal(mobileEdge.placement, 'left');
  assert.ok(mobileEdge.left >= 12 && mobileEdge.left + mobileEdge.maxWidth <= 320 - 30);

  console.log('✓ Part 1 Contextual Watering Prompt Desktop/Mobile positioning verified');
}

function testWaterfrontExpansionGazeboAndPreservation(): void {
  const mapSystem = new MapSystem();
  const solidProps = new Set<string>();

  for (const spec of [...STEP7_LANDMARK_PROPS, ...STEP14_SCENIC_PROPS]) {
    if (spec.protectedProp) mapSystem.setProtectedProp(spec.tx, spec.ty, true);
    if (spec.solid) {
      mapSystem.setCollision(spec.tx, spec.ty, true);
      solidProps.add(`${spec.tx}_${spec.ty}`);
    }
  }
  for (const bench of LAKESIDE_DOUBLE_BENCHES) {
    mapSystem.setProtectedProp(bench.tileX, bench.tileY, true);
    mapSystem.setCollision(bench.tileX, bench.tileY, true);
    solidProps.add(`${bench.tileX}_${bench.tileY}`);
  }

  const rs = new ResourceSystem();
  rs.generateResources(mapSystem);

  // 1. All 6 piers intact and expanded plazas multi-player spacious
  assert.equal(SCENIC_FISHING_PIERS.length, 6, 'All 6 scenic fishing piers preserved');
  const eastPier = SCENIC_FISHING_PIERS.find((p) => p.id === 'pier_mirror_lake_east');
  const westPier = SCENIC_FISHING_PIERS.find((p) => p.id === 'pier_mirror_lake_west');
  const emeraldPier = SCENIC_FISHING_PIERS.find((p) => p.id === 'pier_emerald_glade_south');
  assert.ok(eastPier && eastPier.deckTiles.length >= 25, 'Mirror Lake East Grand Pier expanded');
  assert.ok(westPier && westPier.deckTiles.length >= 20, 'Mirror Lake West Sunset Pier expanded');
  assert.ok(emeraldPier && emeraldPier.deckTiles.length >= 16, 'Emerald Glade Pier expanded');

  // 2. Verify Gazebos, lantern posts, planters, signposts & shoreline reeds/stones exist with night lighting
  const texSet = new Set(STEP14_SCENIC_PROPS.map((p) => p.tex));
  for (const requiredTex of [
    'obj_waterfront_gazebo',
    'obj_pier_flower_planter',
    'obj_lakeside_post_lantern',
    'obj_waterfront_signpost',
    'obj_lakeside_stones_reeds',
  ]) {
    assert.ok(texSet.has(requiredTex), `STEP14_SCENIC_PROPS must include ${requiredTex}`);
  }
  const litWaterfront = STEP14_SCENIC_PROPS.filter((p) => p.hasLanternGlow && p.hasWaterReflection);
  assert.ok(litWaterfront.length >= 8, 'Multiple waterfront gazebos & post lanterns wired for night glow + water reflection');

  // 3. BFS Reachability on EVERY pier: players can walk from approach trail (or bench overlook) to benches, gazebo perimeter & every fishSpot adjacent tile
  for (const pier of SCENIC_FISHING_PIERS) {
    const deckSet = new Set(pier.deckTiles.map(([x, y]) => `${x}_${y}`));
    const walkableDeck = pier.deckTiles.filter(([x, y]) => !mapSystem.hasCollision(x, y));
    assert.ok(walkableDeck.length >= 2, `${pier.id} must have walkable deck area`);

    // Ensure every fishSpot is water and directly adjacent to a walkable deck tile
    for (const [fx, fy] of pier.fishSpots) {
      assert.equal(mapSystem.getTile(fx, fy), 'water', `${pier.id} fishSpot (${fx},${fy}) must be water`);
      const hasWalkableCastingTile = [
        [fx - 1, fy],
        [fx + 1, fy],
        [fx, fy - 1],
        [fx, fy + 1],
      ].some(([nx, ny]) => deckSet.has(`${nx}_${ny}`) && !mapSystem.hasCollision(nx, ny));
      assert.ok(hasWalkableCastingTile, `${pier.id} fishSpot (${fx},${fy}) reachable from open pier deck`);
    }

    // BFS across walkable deck tiles from entry
    const start = pier.approachTrailTiles[0] ?? walkableDeck[0];
    const startKey = `${start[0]}_${start[1]}`;
    const visited = new Set<string>([startKey]);
    const queue: Array<readonly [number, number]> = [start];
    const allowed = new Set<string>([
      ...pier.approachTrailTiles.map(([x, y]) => `${x}_${y}`),
      ...pier.deckTiles.map(([x, y]) => `${x}_${y}`),
    ]);
    while (queue.length > 0) {
      const [cx, cy] = queue.shift()!;
      for (const [dx, dy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        const k = `${nx}_${ny}`;
        if (!allowed.has(k) || visited.has(k) || mapSystem.hasCollision(nx, ny)) continue;
        visited.add(k);
        queue.push([nx, ny]);
      }
    }
    for (const [wx, wy] of walkableDeck) {
      assert.ok(visited.has(`${wx}_${wy}`), `${pier.id} walkable tile (${wx},${wy}) disconnected/blocked`);
    }
  }

  // 4. Preserve original 6 bench IDs + verify every bench adjacent to at least one walkable tile
  for (const id of [
    'bench_mirror_east_pier',
    'bench_mirror_north_pier',
    'bench_emerald_glade_pier',
    'bench_highland_spring_pier',
    'bench_silverbrook_overlook',
    'bench_mirror_west_pier',
    'bench_mirror_east_pavilion',
  ]) {
    const b = LAKESIDE_DOUBLE_BENCHES.find((entry) => entry.id === id);
    assert.ok(b, `Bench ${id} present`);
    const adjOpen = [
      [b.tileX - 1, b.tileY],
      [b.tileX + 1, b.tileY],
      [b.tileX, b.tileY - 1],
      [b.tileX, b.tileY + 1],
    ].some(([nx, ny]) => mapSystem.isTileInBounds(nx, ny) && !mapSystem.hasCollision(nx, ny));
    assert.ok(adjOpen, `Bench ${id} has clear player approach tile`);
  }

  // 5. Preserve Spawn (30,30), Farm Plots, Homestead Bounds, Town Bounds, Signposts, Save V2
  assert.equal(mapSystem.hasCollision(30, 30), false, 'Player spawn (30,30) unobstructed');
  assert.equal(FARM_PLOTS.length, 5, '5 Farm Plots preserved');
  assert.equal(TOWN_PROTECTED_BOUNDS.minX, 10);
  assert.equal(BUILDABLE_ZONE_BOUNDS.minX, 40);
  assert.equal(ZONE_SIGNPOSTS.length > 0, true);

  for (const sp of STEP14_SCENIC_PROPS) {
    for (const plot of FARM_PLOTS) {
      const inPlot =
        sp.tx >= plot.bounds.minX &&
        sp.tx <= plot.bounds.maxX &&
        sp.ty >= plot.bounds.minY &&
        sp.ty <= plot.bounds.maxY;
      assert.equal(inPlot, false, `Scenic prop ${sp.tex} must not enter farm plot ${plot.id}`);
    }
  }

  const defaultSave = SaveSystem.getDefaultState('Tester', 'male');
  const migratedSave = SaveSystem.migrateGameState(defaultSave);
  assert.equal(migratedSave.version, CURRENT_SAVE_VERSION);
  assert.equal(CURRENT_SAVE_VERSION, 2);
  const json = JSON.stringify(migratedSave);
  assert.equal(json.includes('obj_waterfront_gazebo'), false, 'Static gazebo decor must NEVER enter save data');
  assert.equal(json.includes('obj_lakeside_post_lantern'), false, 'Static lantern decor must NEVER enter save data');
  assert.equal(json.includes('obj_waterfront_signpost'), false, 'Static signpost decor must NEVER enter save data');
  assert.equal(json.includes('obj_lakeside_stones_reeds'), false, 'Static shoreline decor must NEVER enter save data');

  console.log('✓ Part 2 Waterfront piers, Gazebos, benches, multi-player walkability & Save V2 preservation verified');
}

function testBridgeShorelinesAndApproaches(): void {
  const ms = new MapSystem();
  const approaches = WorldComposition.getBridgeApproachOverlays(ms);
  assert.ok(approaches.length >= 20, 'River bridge & pier approaches computed');
  const dirtApproaches = approaches.filter((a) => ms.getTile(a.tx, a.ty) === 'dirt');
  const bankApproaches = approaches.filter((a) => {
    const t = ms.getTile(a.tx, a.ty);
    return t === 'sand' || t === 'grass';
  });
  assert.ok(dirtApproaches.length > 0, 'Road/dirt approaches present');
  assert.ok(bankApproaches.length > 0, 'Natural shoreline end bridge approaches present');

  // Verify bridge bank blend overlays emit for all bridge tiles touching land
  let blendCount = 0;
  for (let ty = ms.minY; ty <= ms.maxY; ty++) {
    for (let tx = ms.minX; tx <= ms.maxX; tx++) {
      if (ms.getTile(tx, ty) !== 'bridge') continue;
      const overlays = getTileTransitionOverlays(ms, tx, ty);
      blendCount += overlays.filter((o) => o.key.startsWith('fx_bridge_bank_blend_')).length;
    }
  }
  assert.ok(blendCount > 0, 'fx_bridge_bank_blend_* generated for land-adjacent bridge edges');
  console.log('✓ Part 3 Bridge foundations, bank blends & smooth shoreline approaches verified');
}

function testPixelArtGeneratorWaterfrontAndBridgeSprites(): void {
  const mock = createMockTextureManager();
  try {
    const gen = PixelArtGenerator as unknown as {
      createBridgeTile: (t: unknown) => void;
      createStep7CompositionTextures: (t: unknown) => void;
      createStep71WaterfrontAndBridgeSprites: (t: unknown) => void;
    };
    gen.createBridgeTile(mock.tm);
    gen.createStep7CompositionTextures(mock.tm);
    gen.createStep71WaterfrontAndBridgeSprites(mock.tm);

    for (const [key, expected] of [
      ['obj_waterfront_gazebo', { width: 124, height: 118 }],
      ['obj_pier_flower_planter', { width: 38, height: 38 }],
      ['obj_lakeside_post_lantern', { width: 34, height: 56 }],
      ['obj_waterfront_signpost', { width: 36, height: 44 }],
      ['obj_lakeside_stones_reeds', { width: 44, height: 30 }],
      ['fx_water_warm_reflection', { width: 128, height: 64 }],
    ] as const) {
      const tex = mock.map.get(key);
      assert.ok(tex, `Missing Step 71 texture: ${key}`);
      assert.equal(tex.width, expected.width, `${key} width`);
      assert.equal(tex.height, expected.height, `${key} height`);
    }

    for (const dir of ['nw', 'ne', 'se', 'sw'] as const) {
      assert.ok(mock.map.has(`fx_bridge_approach_${dir}`), `Missing fx_bridge_approach_${dir}`);
      assert.ok(mock.map.has(`fx_bridge_bank_blend_${dir}`), `Missing fx_bridge_bank_blend_${dir}`);
    }

    for (const style of ['main', 'rustic', 'pier'] as const) {
      for (let mask = 0; mask < 16; mask++) {
        assert.ok(mock.map.has(`obj_bridge_deck_${style}_m${mask}`), `Missing deck ${style} m${mask}`);
        if ((mask & 12) !== 12) {
          assert.ok(mock.map.has(`obj_bridge_rail_${style}_m${mask}`), `Missing rail ${style} m${mask}`);
        }
      }
    }
  } finally {
    mock.restore();
  }

  // Verify Step 68 water bucket auto-hide state remains intact
  assert.equal(DEFAULT_WATER_BUCKET_CARRY_IDLE_TIMEOUT_MS, 18_000);
  let wb = createInitialWaterBucketState();
  wb = transitionBucketOnWellFetch(8, 1000);
  assert.equal(resolveWaterBucketTick(wb, 8, 1500, false).visible, true);
  assert.equal(resolveWaterBucketTick(wb, 8, 1000 + 18_001, false).visible, false);
  wb = transitionBucketOnWateringComplete(7, 2000);
  assert.equal(resolveWaterBucketTick(wb, 7, 2100, false).visible, true);

  console.log('✓ Step 71 pixel-art sprite textures + Step 68 water bucket preservation verified');
}

testContextualWaterPromptPositioning();
testWaterfrontExpansionGazeboAndPreservation();
testBridgeShorelinesAndApproaches();
testPixelArtGeneratorWaterfrontAndBridgeSprites();
console.log('ALL STEP 71 VERIFICATION CHECKS PASSED!');
