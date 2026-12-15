/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BUILDABLE_ZONE_BOUNDS } from '../../src/game/constants';
import { HOMESTEAD_PARCELS } from '../../src/game/data/HomesteadParcels';
import {
  NATURE_PARK_BENCHES,
  NATURE_PARK_BOUNDS,
  NATURE_PARK_FOUNTAIN_CENTER,
  NATURE_PARK_KOI_SEEDS,
  NATURE_PARK_PLAYGROUND,
  NATURE_PARK_POND_SPEC,
  NATURE_PARK_PROPS,
  NATURE_PARK_REST_PLATFORMS,
  NATURE_PARK_STEPPING_STONES,
  NATURE_PARK_WATER_LILIES,
  NATURE_PARK_WOOD_WALKWAYS,
  isTileInNaturePark,
  isTileInNatureParkPondArea,
} from '../../src/game/data/NatureParkConfig';
import { createAuthoritativeServerMap } from '../../src/game/systems/LandOwnershipSystem';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { getTileTransitionOverlays } from '../../src/game/systems/TerrainAutotile';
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

function testNaturalTreesAndNoSpikyConifers(): void {
  // 1. Spiky Christmas-tree conifer completely removed from South Nature Park placement
  const spikyCount = NATURE_PARK_PROPS.filter((p) => p.tex === 'obj_park_tall_cedar').length;
  assert.equal(spikyCount, 0, 'Spiky conifer obj_park_tall_cedar must not appear in South Nature Park');

  // 2. Diverse rounded broadleaf, blossom, weeping, and golden-rain canopies present
  const requiredCanopies = [
    'obj_park_broadleaf_elm',
    'obj_park_blossom_canopy',
    'obj_park_ancient_oak',
    'obj_park_giant_willow',
    'obj_park_garden_tree_small',
    'obj_park_golden_rain_tree',
  ];
  for (const tex of requiredCanopies) {
    assert.ok(
      NATURE_PARK_PROPS.some((p) => p.tex === tex),
      `Expected natural park canopy texture "${tex}" in NATURE_PARK_PROPS`
    );
  }

  // 3. Dedicated multi-color sculpted landscape flowerbeds & bushes (not Build-Menu decor keys)
  const flowerBeds = NATURE_PARK_PROPS.filter((p) => p.tex.startsWith('obj_park_flowerbed_'));
  const floweringBushes = NATURE_PARK_PROPS.filter((p) => p.tex.startsWith('obj_park_flowering_bush_'));
  assert.ok(flowerBeds.length >= 12, 'Expected curated asymmetric park flower beds');
  assert.ok(floweringBushes.length >= 6, 'Expected curated flowering garden bushes');
  for (const prop of NATURE_PARK_PROPS) {
    assert.equal(
      prop.tex.startsWith('decor_'),
      false,
      `Park landscape prop ${prop.tex} should use dedicated botanical art, not Build Menu decor`
    );
  }

  // 4. Execute PixelArtGenerator Step 79 texture generators & verify all generated sprite keys & dimensions
  const mock = createMockTextureManager();
  try {
    const gen = PixelArtGenerator as unknown as {
      createTerrainTransitionOverlays: (t: unknown) => void;
      createPhase2EnvironmentSprites: (t: unknown) => void;
      createStep7CompositionTextures: (t: unknown) => void;
      createStep71WaterfrontAndBridgeSprites: (t: unknown) => void;
    };
    gen.createTerrainTransitionOverlays(mock.tm);
    gen.createPhase2EnvironmentSprites(mock.tm);
    gen.createStep7CompositionTextures(mock.tm);
    gen.createStep71WaterfrontAndBridgeSprites(mock.tm);

    for (const expectedKey of [
      'obj_park_broadleaf_elm',
      'obj_park_blossom_canopy',
      'obj_park_tall_cedar',
      'obj_park_garden_tree_small',
      'obj_park_golden_rain_tree',
      'obj_park_flowerbed_pastel',
      'obj_park_flowerbed_vivid',
      'obj_park_flowerbed_meadow',
      'obj_park_flowering_bush_pink',
      'obj_park_flowering_bush_lilac',
      'obj_park_flowering_bush_sun',
      'obj_park_fountain',
      'obj_swim_koi_r',
      'obj_swim_koi_l',
      'fx_park_fountain_apron',
      'fx_park_fountain_ripple_0',
      'fx_park_fountain_ripple_1',
      'fx_park_stepping_stones',
      'fx_park_stepping_stones_alt',
      'fx_park_wood_walkway',
      'fx_park_tuft_0',
      'fx_park_tuft_1',
      'fx_pond_timber_nw',
      'fx_pond_timber_ne',
      'fx_pond_timber_se',
      'fx_pond_timber_sw',
      'fx_pond_timber_in_n',
      'fx_pond_timber_out_n',
    ]) {
      assert.ok(mock.map.has(expectedKey), `PixelArtGenerator did not emit Step 79 texture: ${expectedKey}`);
    }
  } finally {
    mock.restore();
  }

  console.log('✓ Test 1: Natural broadleaf/blossom trees & dedicated multi-color garden beds verified');
}

function testCircularPondBridgeKoiAndFountainPlaza(): void {
  const map = createAuthoritativeServerMap();

  // 1. Fountain landmark sits cleanly at center (69, 128) on walkable grassy clearing (no square cobble slab)
  const fountain = NATURE_PARK_PROPS.find((p) => p.tex === 'obj_park_fountain');
  assert.ok(fountain, 'Central fountain landmark exists');
  assert.equal(fountain.tx, NATURE_PARK_FOUNTAIN_CENTER.tx);
  assert.equal(fountain.ty, NATURE_PARK_FOUNTAIN_CENTER.ty);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const tx = NATURE_PARK_FOUNTAIN_CENTER.tx + dx;
      const ty = NATURE_PARK_FOUNTAIN_CENTER.ty + dy;
      assert.equal(map.getTile(tx, ty), 'grass', `Fountain ring tile (${tx},${ty}) should be grass`);
      if (dx !== 0 || dy !== 0) {
        assert.equal(map.isWalkable(tx, ty), true, `Fountain promenade ring (${tx},${ty}) must be walkable`);
      }
    }
  }

  // 2. Circular Pond geometry: round shape (top/bottom rows narrower than center row) & timber edge overlays
  const waterCountsByRow = new Map<number, number>();
  for (let ty = 126; ty <= 134; ty++) {
    let rowWaterAndBridge = 0;
    for (let tx = 77; tx <= 85; tx++) {
      const t = map.getTile(tx, ty);
      if (t === 'water' || t === 'bridge') {
        rowWaterAndBridge++;
        assert.equal(
          isTileInNatureParkPondArea(tx, ty),
          true,
          `Pond water/bridge (${tx},${ty}) matches circular pond spec`
        );
      }
    }
    if (rowWaterAndBridge > 0) {
      waterCountsByRow.set(ty, rowWaterAndBridge);
    }
  }
  assert.ok((waterCountsByRow.get(127) ?? 0) < (waterCountsByRow.get(130) ?? 0), 'Pond narrows smoothly at north cap');
  assert.ok((waterCountsByRow.get(133) ?? 0) < (waterCountsByRow.get(130) ?? 0), 'Pond narrows smoothly at south cap');
  assert.equal(map.getTile(80, 128), 'water', 'North circular pond basin is water');
  assert.equal(map.getTile(82, 132), 'water', 'South circular pond basin is water');

  // Verify timber retaining edge overlays emit around circular pond water tiles
  const northEdgeOverlays = getTileTransitionOverlays(map, 81, 127);
  assert.ok(
    northEdgeOverlays.some((o) => o.key.startsWith('fx_pond_timber_')),
    'Circular pond emits timber retaining border overlays along bank water tiles'
  );

  // 3. Walkable Wooden Bridge across center of Circular Pond (tx: 78..84, ty: 130) connected cleanly to approaches
  assert.equal(map.isWalkable(77, 130), true, 'West pond bridge approach (77,130) walkable');
  assert.equal(map.isWalkable(85, 130), true, 'East pond bridge approach (85,130) walkable');
  for (let bx = NATURE_PARK_POND_SPEC.bridgeMinX; bx <= NATURE_PARK_POND_SPEC.bridgeMaxX; bx++) {
    const by = NATURE_PARK_POND_SPEC.bridgeRowY;
    assert.equal(map.getTile(bx, by), 'bridge', `Bridge tile (${bx},${by}) is bridge`);
    assert.equal(map.isWalkable(bx, by), true, `Bridge tile (${bx},${by}) is walkable`);
    assert.equal(map.getBridgeStyle(bx, by), 'rustic', `Park pond bridge (${bx},${by}) uses rustic wooden planks`);
  }

  // 4. Pond Koi & Lilies sit strictly inside non-bridge water tiles of circular pond
  assert.equal(NATURE_PARK_KOI_SEEDS.length, 4);
  for (const [kx, ky] of NATURE_PARK_KOI_SEEDS) {
    assert.equal(map.getTile(kx, ky), 'water', `Pond koi seed (${kx},${ky}) is inside pond water`);
  }
  for (const lily of NATURE_PARK_WATER_LILIES) {
    assert.equal(map.getTile(lily.tx, lily.ty), 'water', `Pond lily (${lily.tx},${lily.ty}) is on pond water`);
  }

  console.log('✓ Test 2: Circular pond, timber edge, walkable wooden bridge, koi & fountain plaza verified');
}

function testCleanLayoutSpacingZeroCollisionsAndDataSafety(): void {
  const map = createAuthoritativeServerMap();
  const seenCoords = new Set<string>();

  // 1. No duplicate props & no solid prop blocking roads, bridges, pond water, or seating/rides
  for (const prop of NATURE_PARK_PROPS) {
    assert.equal(
      isTileInNaturePark(prop.tx, prop.ty),
      true,
      `Prop ${prop.tex} at (${prop.tx},${prop.ty}) must stay inside NATURE_PARK_BOUNDS`
    );
    const key = `${prop.tx}_${prop.ty}`;
    assert.equal(seenCoords.has(key), false, `Duplicate prop coordinate at (${prop.tx},${prop.ty})`);
    seenCoords.add(key);

    const tile = map.getTile(prop.tx, prop.ty);
    assert.equal(tile, 'grass', `Park prop ${prop.tex} at (${prop.tx},${prop.ty}) must sit on grass, not ${tile}`);
    assert.equal(
      map.getRoadTier(prop.tx, prop.ty),
      'none',
      `Park prop ${prop.tex} at (${prop.tx},${prop.ty}) must not block walkway road tiles`
    );
  }

  // 2. Benches, Rest Platforms, Stepping Stones, Wood Walkways & Playground stay clear of pond/props & inside bounds
  for (const bench of NATURE_PARK_BENCHES) {
    assert.equal(isTileInNaturePark(bench.tileX, bench.tileY), true);
    assert.equal(seenCoords.has(`${bench.tileX}_${bench.tileY}`), false, `Bench ${bench.id} overlaps prop`);
    assert.equal(map.getTile(bench.tileX, bench.tileY), 'grass');
  }
  for (const plat of NATURE_PARK_REST_PLATFORMS) {
    assert.equal(isTileInNaturePark(plat.tileX, plat.tileY), true);
    assert.equal(seenCoords.has(`${plat.tileX}_${plat.tileY}`), false, `Platform ${plat.id} overlaps prop`);
    assert.equal(map.getTile(plat.tileX, plat.tileY), 'grass');
  }
  for (const ride of NATURE_PARK_PLAYGROUND) {
    assert.equal(isTileInNaturePark(ride.tx, ride.ty), true);
    assert.equal(seenCoords.has(`${ride.tx}_${ride.ty}`), false, `Playground ${ride.id} overlaps prop`);
    for (const [ax, ay] of ride.approachTiles) {
      assert.equal(seenCoords.has(`${ax}_${ay}`), false, `Playground ${ride.id} approach (${ax},${ay}) blocked`);
      assert.equal(map.getTile(ax, ay), 'grass');
    }
  }
  for (const [sx, sy] of [...NATURE_PARK_STEPPING_STONES, ...NATURE_PARK_WOOD_WALKWAYS]) {
    assert.equal(isTileInNaturePark(sx, sy), true);
    assert.equal(map.getTile(sx, sy), 'grass', `Stepping/boardwalk (${sx},${sy}) must be grass base`);
    assert.equal(map.getRoadTier(sx, sy), 'none');
    assert.equal(seenCoords.has(`${sx}_${sy}`), false, `Walkway decal (${sx},${sy}) hidden under solid prop`);
  }

  // 3. WorldScene Step 79 wiring checks
  const worldSceneSrc = fs.readFileSync(path.resolve('src/game/scenes/WorldScene.ts'), 'utf8');
  assert.match(worldSceneSrc, /!inTown && !inHomesteadLots && !isTileInNaturePark\(tx, ty\)/);
  assert.match(worldSceneSrc, /fx_park_fountain_apron/);
  assert.match(worldSceneSrc, /fx_park_fountain_ripple_0/);
  assert.match(worldSceneSrc, /fx_park_wood_walkway/);
  assert.match(worldSceneSrc, /NATURE_PARK_KOI_SEEDS/);
  assert.match(worldSceneSrc, /fish\.sprite\.setDepth\(-19995\.5\)/);
  assert.match(worldSceneSrc, /isTileInNaturePark\(checkX, checkY\) && nextTile === 'bridge'/);

  // 4. WorldComposition excludes random shoreline reeds/rocks inside South Nature Park
  const compSrc = fs.readFileSync(path.resolve('src/game/systems/WorldComposition.ts'), 'utf8');
  assert.match(compSrc, /!isTileInNaturePark\(tx, ty\)/);

  // 5. Save V2 & Homestead Parcels completely untouched
  assert.equal(CURRENT_SAVE_VERSION, 2);
  assert.ok(HOMESTEAD_PARCELS.length >= 6);
  for (const parcel of HOMESTEAD_PARCELS) {
    assert.ok(parcel.bounds.maxY <= BUILDABLE_ZONE_BOUNDS.maxY);
  }

  console.log('✓ Test 3: Spacing, zero overlap, WorldScene underwater koi/fountain wiring & Save V2 safety verified');
}

function main(): void {
  testNaturalTreesAndNoSpikyConifers();
  testCircularPondBridgeKoiAndFountainPlaza();
  testCleanLayoutSpacingZeroCollisionsAndDataSafety();
  console.log('\nALL STEP 79 VERIFICATION TESTS PASSED (100% PASS)');
  process.exit(0);
}

main();
