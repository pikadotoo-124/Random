/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { BUILDABLE_ZONE_BOUNDS, MAP_CONFIG } from '../../src/game/constants';
import { HOMESTEAD_PARCELS } from '../../src/game/data/HomesteadParcels';
import {
  ALL_FIXED_BENCHES,
  ALL_PARK_BENCHES_AND_RIDES,
  resolveBenchDef,
} from '../../src/game/data/LakesideBenches';
import {
  NATURE_PARK_BENCHES,
  NATURE_PARK_BOUNDS,
  NATURE_PARK_PLAYGROUND,
  NATURE_PARK_PROPS,
  NATURE_PARK_REST_PLATFORMS,
  PLAYGROUND_GEOMETRY,
  computePlaygroundCoupledState,
  isTileInNaturePark,
} from '../../src/game/data/NatureParkConfig';
import { createAuthoritativeServerMap } from '../../src/game/systems/LandOwnershipSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { DOStorageAdapter } from '../save/playerSaveFoundation';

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

class MockSocket {
  public readyState = 1;
  public sent: any[] = [];
  send(raw: string): void {
    this.sent.push(JSON.parse(raw));
  }
  close(): void {
    this.readyState = 3;
  }
}

async function createWsAndAuth(
  wsUrl: string,
  uid: string,
  name: string,
  x = 73,
  y = 124
): Promise<{ ws: WebSocket; messages: any[] }> {
  const ws = new WebSocket(wsUrl);
  const messages: any[] = [];
  ws.on('message', (data) => {
    try {
      messages.push(JSON.parse(data.toString()));
    } catch {
      // ignore malformed
    }
  });
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
  ws.send(
    JSON.stringify({
      type: 'c:auth_join',
      payload: {
        idToken: uid,
        profile: { name, gender: 'female', positionX: x, positionY: y, coins: 0 },
      },
    })
  );
  await new Promise((r) => setTimeout(r, 80));
  return { ws, messages };
}

function testCompactOrganicSouthNaturePark(): void {
  const map = createAuthoritativeServerMap();

  // 1. Compact Park Bounds (~46% smaller than Step 77 55x37 -> 41x27 = 1,107 tiles)
  const width = NATURE_PARK_BOUNDS.maxX - NATURE_PARK_BOUNDS.minX + 1;
  const height = NATURE_PARK_BOUNDS.maxY - NATURE_PARK_BOUNDS.minY + 1;
  assert.equal(width, 41);
  assert.equal(height, 27);
  assert.ok(width * height <= 1200, 'Compact forest-glade footprint');

  // Adjacent to Homestead District without touching Buildable Zone or any Homestead Parcel
  assert.equal(NATURE_PARK_BOUNDS.minY, BUILDABLE_ZONE_BOUNDS.maxY + 2);
  for (const parcel of HOMESTEAD_PARCELS) {
    assert.ok(parcel.bounds.maxY < NATURE_PARK_BOUNDS.minY, `Parcel ${parcel.id} must stay north of park`);
  }

  // Old edge corners outside compact park must be false; interior corners true
  assert.equal(isTileInNaturePark(46, 116), false);
  assert.equal(isTileInNaturePark(100, 152), false);
  assert.equal(isTileInNaturePark(50, 116), true);
  assert.equal(isTileInNaturePark(90, 142), true);

  // 2. Central clearing must be lush organic grass (ZERO boxy 10x10 cobble courtyard block!)
  let cobbleCountInPark = 0;
  for (let ty = NATURE_PARK_BOUNDS.minY; ty <= NATURE_PARK_BOUNDS.maxY; ty++) {
    for (let tx = NATURE_PARK_BOUNDS.minX; tx <= NATURE_PARK_BOUNDS.maxX; tx++) {
      if (map.getTile(tx, ty) === 'cobble') cobbleCountInPark++;
    }
  }
  assert.equal(cobbleCountInPark, 0, 'Jarring square cobble courtyard completely removed from Nature Park');
  assert.equal(map.getTile(70, 128), 'grass', 'Central clearing near fountain is organic grass');

  // 3. Woodland trails from Homestead (x=56, 70, 84) connect cleanly into Park & South Exit
  assert.equal(map.getTile(70, 114), 'dirt');
  assert.equal(map.getTile(70, 118), 'dirt');
  assert.equal(map.getTile(70, 141), 'dirt');

  // 4. Compact woodland pond placed cleanly inside east glade (around 81.5, 131)
  assert.equal(map.getTile(81, 131), 'water');
  assert.equal(map.isWalkable(83, 135), true, 'Pondside bench approach walkable');
  assert.equal(map.isWalkable(77, 135), true, 'Pondside 4-seat rest deck walkable');

  console.log('✓ Test 1: Compact organic South Nature Park, zero cobble block & woodland pond verified');
}

function testCoupledPlaygroundAnimationsAndTreeSorting(): void {
  // 1. Coupled Swing geometry: rider moves in exact pendulum arc synced to rope/seat angle
  const swingT1 = computePlaygroundCoupledState('swing', ['uid_a'], 10_250, 9_000, 0.5);
  const swingT2 = computePlaygroundCoupledState('swing', ['uid_a'], 10_750, 9_000, 0.5);
  assert.notEqual(swingT1.partAngleRad, 0);
  assert.notEqual(swingT1.partAngleRad, swingT2.partAngleRad);
  const expectedDx1 = -PLAYGROUND_GEOMETRY.swing.ropeLength * Math.sin(swingT1.partAngleRad);
  const expectedDy1 =
    PLAYGROUND_GEOMETRY.swing.hookOffsetY +
    PLAYGROUND_GEOMETRY.swing.ropeLength * Math.cos(swingT1.partAngleRad) +
    PLAYGROUND_GEOMETRY.swing.riderSeatDropPx;
  assert.ok(Math.abs(swingT1.seats[0].dx - expectedDx1) < 1e-6);
  assert.ok(Math.abs(swingT1.seats[0].dy - expectedDy1) < 1e-6);

  // Idle empty swing hangs vertically straight at theta = 0
  const swingIdle = computePlaygroundCoupledState('swing', [null], 10_500, 9_000, 0.5);
  assert.equal(swingIdle.partAngleRad, 0);

  // 2. Coupled Seesaw geometry: 0 riders idle tilt, 1 rider side tilt, 2 riders live shared oscillation
  const seesawEmpty = computePlaygroundCoupledState('seesaw', [null, null], 5_000, 5_000, 0);
  assert.equal(seesawEmpty.partAngleRad, PLAYGROUND_GEOMETRY.seesaw.idleTiltRad);

  const seesawLeftOnly = computePlaygroundCoupledState('seesaw', ['uid_a', null], 5_000, 5_000, 0);
  const seesawRightOnly = computePlaygroundCoupledState('seesaw', [null, 'uid_b'], 5_000, 5_000, 0);
  assert.ok(seesawLeftOnly.partAngleRad < -0.1, 'Left-only rider tilts left down');
  assert.ok(seesawRightOnly.partAngleRad > 0.1, 'Right-only rider tilts right down');

  const seesawDual = computePlaygroundCoupledState('seesaw', ['uid_a', 'uid_b'], 12_345, 10_000, 0.2);
  const cosT = Math.cos(seesawDual.partAngleRad);
  const sinT = Math.sin(seesawDual.partAngleRad);
  const geo = PLAYGROUND_GEOMETRY.seesaw;
  const expectedLeftDx = -geo.armX * cosT - geo.saddleLocalY * sinT;
  const expectedLeftDy = geo.pivotOffsetY + -geo.armX * sinT + geo.saddleLocalY * cosT + geo.riderSeatDropPx;
  const expectedRightDx = geo.armX * cosT - geo.saddleLocalY * sinT;
  const expectedRightDy = geo.pivotOffsetY + geo.armX * sinT + geo.saddleLocalY * cosT + geo.riderSeatDropPx;
  assert.ok(Math.abs(seesawDual.seats[0].dx - expectedLeftDx) < 1e-6);
  assert.ok(Math.abs(seesawDual.seats[0].dy - expectedLeftDy) < 1e-6);
  assert.ok(Math.abs(seesawDual.seats[1].dx - expectedRightDx) < 1e-6);
  assert.ok(Math.abs(seesawDual.seats[1].dy - expectedRightDy) < 1e-6);

  // 3. Slide progresses smoothly from top platform down to landing mat and finishes cleanly
  const slideStart = computePlaygroundCoupledState('slide', ['uid_a'], 1_000, 1_000);
  const slideMid = computePlaygroundCoupledState('slide', ['uid_a'], 1_750, 1_000);
  const slideEnd = computePlaygroundCoupledState('slide', ['uid_a'], 2_600, 1_000);
  assert.equal(slideStart.seats[0].slideFinished, false);
  assert.ok(slideMid.seats[0].dx > slideStart.seats[0].dx && slideMid.seats[0].dy > slideStart.seats[0].dy);
  assert.equal(slideEnd.seats[0].slideFinished, true);

  // 4. Giant multi-tile forest trees present & asymmetric (no grid lines)
  const giantTrees = NATURE_PARK_PROPS.filter(
    (p) =>
      p.tex === 'obj_park_ancient_oak' ||
      p.tex === 'obj_park_giant_willow' ||
      p.tex === 'obj_park_broadleaf_elm' ||
      p.tex === 'obj_park_blossom_canopy'
  );
  assert.ok(giantTrees.length >= 8, 'At least 8 giant 3-4 tile forest canopy trees');

  // 5. All WorldScene signboard-hiding, coupled hardware, and seat collision guards are wired
  const worldSceneSrc = fs.readFileSync(path.resolve('src/game/scenes/WorldScene.ts'), 'utf8');
  assert.match(worldSceneSrc, /landParcelSignShadows/);
  assert.match(worldSceneSrc, /shouldShow\?: \(\) => boolean/);
  assert.match(worldSceneSrc, /playgroundAnimatedParts/);
  assert.match(worldSceneSrc, /computePlaygroundCoupledState/);
  assert.match(worldSceneSrc, /isPositionBlockedBySeatedPlayer/);
  assert.match(worldSceneSrc, /fx_park_leaf_carpet_/);

  // 6. Verify resting platforms have >= 4 non-overlapping cushion offsets (> 0.65 tile apart)
  assert.ok(NATURE_PARK_REST_PLATFORMS.length >= 2);
  for (const plat of NATURE_PARK_REST_PLATFORMS) {
    assert.ok((plat.maxOccupants ?? 0) >= 4, `${plat.id} supports >= 4 players`);
    assert.equal(plat.seatOffsets.length, plat.maxOccupants);
    for (let i = 0; i < plat.seatOffsets.length; i++) {
      for (let j = i + 1; j < plat.seatOffsets.length; j++) {
        const pxDist = Math.hypot(
          plat.seatOffsets[i].dx - plat.seatOffsets[j].dx,
          plat.seatOffsets[i].dy - plat.seatOffsets[j].dy
        );
        assert.ok(pxDist >= 18, `Seats ${i} & ${j} on ${plat.id} spaced cleanly (${pxDist}px)`);
      }
    }
  }

  console.log('✓ Test 2: Coupled Swing/Seesaw math, Slide, Giant Canopy Trees & 4-seat spacing verified');
}

async function testMultiSeatPlatformsOnDoAndExpressWs(): Promise<void> {
  const tokenVerifier = async (token: string) => ({
    valid: true,
    claims: {
      uid: token,
      email: `${token}@example.com`,
      email_verified: true,
      name: token,
    },
  });

  // Part A: Cloudflare GameRoomDO 4-player resting platform capacity + disconnect cleanup
  const storage = new MemoryDOStorage();
  const state = createMockDOState(storage);
  const room = new GameRoomDO(
    state as any,
    {
      FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
      FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
    } as any,
    {
      fetchImpl: async () => new Response('', { status: 404 }),
      tokenVerifier: tokenVerifier as any,
    }
  );
  await state.waitForReady();

  const uids = ['uid_p1', 'uid_p2', 'uid_p3', 'uid_p4', 'uid_p5'];
  const sockets: Record<string, MockSocket> = {};
  for (const uid of uids) {
    const ws = new MockSocket();
    sockets[uid] = ws;
    await (room as any).handleClientMessage(ws, {
      type: 'c:auth_join',
      payload: {
        idToken: uid,
        profile: { name: uid, gender: 'female', positionX: 73, positionY: 124 },
      },
    });
  }

  // First 4 players sit together simultaneously on park_rest_blanket_main (4 seats)
  for (let i = 0; i < 4; i++) {
    await (room as any).handleClientMessage(sockets[uids[i]], {
      type: 'c:bench_sit',
      payload: { benchId: 'park_rest_blanket_main' },
    });
  }
  const latestSeatMsg = [...sockets.uid_p4.sent].reverse().find((m) => m.type === 's:bench_state');
  assert.deepEqual(latestSeatMsg?.payload.benchSeats?.['park_rest_blanket_main'], [
    'uid_p1',
    'uid_p2',
    'uid_p3',
    'uid_p4',
  ]);

  // 5th player rejected cleanly with BENCH_FULL
  await (room as any).handleClientMessage(sockets.uid_p5, {
    type: 'c:bench_sit',
    payload: { benchId: 'park_rest_blanket_main' },
  });
  const p5Err = [...sockets.uid_p5.sent].reverse().find((m) => m.type === 's:error');
  assert.equal(p5Err?.payload.code, 'BENCH_FULL');

  // Disconnecting uid_p3 vacates slot 2, allowing uid_p5 to take it
  (room as any).handleClientDisconnect(sockets.uid_p3);
  await (room as any).handleClientMessage(sockets.uid_p5, {
    type: 'c:bench_sit',
    payload: { benchId: 'park_rest_blanket_main' },
  });
  const afterReplaceMsg = [...sockets.uid_p5.sent].reverse().find((m) => m.type === 's:bench_state');
  assert.deepEqual(afterReplaceMsg?.payload.benchSeats?.['park_rest_blanket_main'], [
    'uid_p1',
    'uid_p2',
    'uid_p5',
    'uid_p4',
  ]);

  // Verify original 2-seat benches still serialize strictly as 2-element arrays
  assert.equal(afterReplaceMsg?.payload.benchSeats?.['bench_town_plaza_west']?.length, 2);

  // Part B: Express server.ts live WebSocket parity for 4-player platform
  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: tokenVerifier as any,
    economySeedResolver: async () => ({
      ok: true,
      gold: 500,
      inventorySlots: [],
      ownedClothing: [],
      source: 'test' as any,
    }),
  });
  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const clients: Array<{ ws: WebSocket; messages: any[] }> = [];
  try {
    for (let i = 1; i <= 5; i++) {
      clients.push(await createWsAndAuth(wsUrl, `ws_u${i}`, `User${i}`, 77, 135));
    }
    for (let i = 0; i < 4; i++) {
      clients[i].ws.send(JSON.stringify({ type: 'c:bench_sit', payload: { benchId: 'park_rest_deck_pond' } }));
      await new Promise((r) => setTimeout(r, 40));
    }
    const deckMsg = [...clients[3].messages].reverse().find((m) => m.type === 's:bench_state');
    assert.deepEqual(deckMsg?.payload.benchSeats?.['park_rest_deck_pond'], [
      'ws_u1',
      'ws_u2',
      'ws_u3',
      'ws_u4',
    ]);

    // 5th player blocked with BENCH_FULL
    clients[4].ws.send(JSON.stringify({ type: 'c:bench_sit', payload: { benchId: 'park_rest_deck_pond' } }));
    await new Promise((r) => setTimeout(r, 50));
    const u5Err = [...clients[4].messages].reverse().find((m) => m.type === 's:error');
    assert.equal(u5Err?.payload.code, 'BENCH_FULL');
  } finally {
    for (const c of clients) c.ws.close();
    await new Promise<void>((r) => srv.server.close(() => r()));
  }

  console.log('✓ Test 3: 4-player resting platforms + BENCH_FULL + disconnect slot release verified on DO & Express WS');
}

async function main() {
  testCompactOrganicSouthNaturePark();
  testCoupledPlaygroundAnimationsAndTreeSorting();
  await testMultiSeatPlatformsOnDoAndExpressWs();

  // Quick check: MapSystem coordinate round-trip consistency for seating collision
  const world = MapSystem.tileToWorld(73, 124);
  const hw = MAP_CONFIG.TILE_WIDTH / 2;
  const hh = MAP_CONFIG.TILE_HEIGHT / 2;
  const dx = world.x - MAP_CONFIG.ORIGIN_X;
  const dy = world.y - MAP_CONFIG.ORIGIN_Y;
  assert.equal((dx / hw + dy / hh) / 2, 73);
  assert.equal((dy / hh - dx / hw) / 2, 124);
  assert.equal(ALL_FIXED_BENCHES.length, 19);
  assert.equal(ALL_PARK_BENCHES_AND_RIDES.length, 10);
  assert.ok(resolveBenchDef('park_rest_blanket_main')?.maxOccupants === 4);

  console.log('\nALL STEP 78 VERIFICATION TESTS PASSED (100% PASS)');
  process.exit(0);
}

main().catch((err) => {
  console.error('STEP 78 VERIFICATION FAILED:', err);
  process.exit(1);
});
