/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createServer } from '../../server';
import { MAP_CONFIG } from '../../src/game/constants';
import { getLandParcelById } from '../../src/game/data/HomesteadParcels';
import {
  NORTHERN_RANCH_BOUNDS,
  RANCH_EXPANSION_WEST_BOUNDS,
  RANCH_RESERVED_AREAS,
} from '../../src/game/data/NorthernRanchConfig';
import {
  getRanchPlotById,
  getRanchPlotOrganicBoundaryPoints,
  isTileInRanchPlotFootprint,
  RANCH_PLOTS,
} from '../../src/game/data/RanchPlots';
import { CURRENT_SAVE_VERSION } from '../../src/game/systems/SaveSystem';
import { MapSystem } from '../../src/game/systems/MapSystem';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { FarmPlotServerLedger } from '../farm/farmPlotService';
import { LandParcelService } from '../land/landParcelService';
import { RanchLandService } from '../ranch/ranchLandService';

class MockSocket {
  public readyState = 1;
  public sent: any[] = [];
  public send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  public close() {
    this.readyState = 3;
  }
}

class MockStorage {
  public map = new Map<string, any>();
  async get<T = any>(k: string): Promise<T | undefined> {
    const v = this.map.get(k);
    return v === undefined ? undefined : (JSON.parse(JSON.stringify(v)) as T);
  }
  async put<T = any>(k: string, v: T): Promise<void> {
    this.map.set(k, JSON.parse(JSON.stringify(v)));
  }
  async delete(k: string): Promise<void> {
    this.map.delete(k);
  }
  async list(): Promise<Map<string, any>> {
    return new Map(this.map);
  }
}

function createMockDOState(storage: MockStorage) {
  let pending: Promise<any>[] = [];
  return {
    id: { toString: () => 'step86-test-room' },
    storage,
    blockConcurrencyWhile: async <T>(fn: () => Promise<T>): Promise<T> => {
      const p = fn();
      pending.push(p);
      return await p;
    },
    waitUntil: (p: Promise<any>) => {
      pending.push(p);
    },
    waitForReady: async () => {
      await Promise.all(pending);
      pending = [];
    },
  };
}

function runCatalogAndMapIntegrityChecks() {
  const map = new MapSystem();

  assert.equal(CURRENT_SAVE_VERSION, 2, 'CURRENT_SAVE_VERSION must stay 2');
  assert.equal(MAP_CONFIG.MIN_Y, -68, 'Step 85.1 MIN_Y must remain untouched');
  assert.equal(MAP_CONFIG.HEIGHT, 253, 'Step 85.1 HEIGHT must remain untouched');
  assert.ok(RANCH_PLOTS.length >= 22, 'Must expose all 7 original Ranch plots plus Step 93 multi-player expansion plots');
  const originalReservedIds = new Set(RANCH_RESERVED_AREAS.map((a) => a.id));
  for (const id of originalReservedIds) {
    assert.ok(RANCH_PLOTS.some((p) => p.id === id), `Original Step 85.1 plot preserved: ${id}`);
  }

  const seenIds = new Set<string>();
  const ownerMapCheck = new Map<string, string>();

  for (const plot of RANCH_PLOTS) {
    assert.ok(!seenIds.has(plot.id), `Duplicate plotId: ${plot.id}`);
    seenIds.add(plot.id);
    assert.ok(plot.purchasePrice > 0, `${plot.id} must have positive Gold price`);
    assert.ok(plot.tileCount > 0, `${plot.id} must have positive organic tileCount`);
    const zoneBounds = originalReservedIds.has(plot.id)
      ? NORTHERN_RANCH_BOUNDS
      : RANCH_EXPANSION_WEST_BOUNDS;
    assert.ok(plot.bounds.minX >= zoneBounds.minX, `${plot.id} minX inside Ranch bounds`);
    assert.ok(plot.bounds.maxX <= zoneBounds.maxX, `${plot.id} maxX inside Ranch bounds`);
    assert.ok(plot.bounds.minY >= zoneBounds.minY, `${plot.id} minY inside Ranch bounds`);
    assert.ok(plot.bounds.maxY <= zoneBounds.maxY, `${plot.id} maxY inside Ranch bounds`);

    // Signboard tile must be walkable dry grass/dirt, never water/cliff/bridge
    const signTile = map.getTile(plot.signTile.x, plot.signTile.y);
    assert.ok(
      signTile === 'grass' || signTile === 'dirt',
      `${plot.id} signTile (${plot.signTile.x},${plot.signTile.y}) must be walkable (got ${signTile})`
    );
    assert.ok(
      map.isWalkable(plot.signTile.x, plot.signTile.y),
      `${plot.id} signTile must be walkable`
    );

    // Entry tile must be walkable
    assert.ok(
      map.isWalkable(plot.entryTile.x, plot.entryTile.y),
      `${plot.id} entryTile (${plot.entryTile.x},${plot.entryTile.y}) must be walkable`
    );

    // Organic boundary must produce smooth points
    const pts = getRanchPlotOrganicBoundaryPoints(plot, 36);
    assert.equal(pts.length, 36, `${plot.id} should generate 36 organic outline points`);

    // Every tile inside the organic plot footprint must have zero overlap with other plots, roads, water, cliffs
    for (let ty = plot.bounds.minY; ty <= plot.bounds.maxY; ty++) {
      for (let tx = plot.bounds.minX; tx <= plot.bounds.maxX; tx++) {
        if (!isTileInRanchPlotFootprint(plot, tx, ty, 0)) continue;
        const key = `${tx},${ty}`;
        assert.ok(
          !ownerMapCheck.has(key),
          `Plot overlap between ${ownerMapCheck.get(key)} and ${plot.id} at ${key}`
        );
        ownerMapCheck.set(key, plot.id);

        const tile = map.getTile(tx, ty);
        assert.notEqual(tile, 'water', `${plot.id} tile ${key} must not overlap water`);
        assert.notEqual(tile, 'cliff', `${plot.id} tile ${key} must not overlap cliff`);
        assert.notEqual(tile, 'bridge', `${plot.id} tile ${key} must not overlap bridge`);
        const roadTier = map.getRoadTier(tx, ty);
        assert.notEqual(
          roadTier,
          'main',
          `${plot.id} tile ${key} must not overlap any main road`
        );
        if (roadTier === 'trail') {
          const isEntrySpur =
            ty === plot.entryTile.y && Math.abs(tx - plot.entryTile.x) <= 1;
          assert.ok(
            isEntrySpur,
            `${plot.id} tile ${key} must not overlap through forest trails (only entryTile spur allowed)`
          );
        }
      }
    }
  }

  console.log(
    `[PASS 1/4] Catalog & Step 85.1 map integrity: ${RANCH_PLOTS.length} organic Ranch plots, zero overlaps with roads/water/cliffs/each other, all signTiles walkable.`
  );
}

async function runAtomicLedgerAndSecurityChecks() {
  const ledger = new FarmPlotServerLedger();
  const ranchService = new RanchLandService();
  const homesteadService = new LandParcelService();

  ledger.hydrateFromStorage(
    {},
    {
      uid_alice: 6000,
      uid_bob: 1000,
    },
    {},
    {}
  );

  // 1. Reject missing/empty UID
  const badUidRes = await ranchService.purchasePlotAtomic({
    plotId: 'ranch_cow_pasture',
    buyerUid: '',
    buyerName: 'Ghost',
    farmLedger: ledger,
  });
  assert.equal(badUidRes.ok, false);
  assert.equal(badUidRes.code, 'INVALID_PLAYER');

  // 2. Reject invalid plotId
  const badPlotRes = await ranchService.purchasePlotAtomic({
    plotId: 'ranch_nonexistent',
    buyerUid: 'uid_alice',
    buyerName: 'Alice',
    farmLedger: ledger,
  });
  assert.equal(badPlotRes.ok, false);
  assert.equal(badPlotRes.code, 'PLOT_NOT_FOUND');

  // 3. Reject insufficient Gold without mutation
  const bobPoorRes = await ranchService.purchasePlotAtomic({
    txId: 'bob_poor_1',
    plotId: 'ranch_cow_pasture',
    buyerUid: 'uid_bob',
    buyerName: 'Bob',
    farmLedger: ledger,
  });
  assert.equal(bobPoorRes.ok, false);
  assert.equal(bobPoorRes.code, 'INSUFFICIENT_GOLD');
  assert.equal(ledger.getPlayerGold('uid_bob'), 1000, 'Bob gold must remain unchanged');
  assert.equal(ranchService.getOwner('ranch_cow_pasture'), undefined);

  // 4. Storage failure rolls back Gold AND ownership atomically
  const failPersistRes = await ranchService.purchasePlotAtomic({
    txId: 'alice_fail_persist',
    plotId: 'ranch_pig_area',
    buyerUid: 'uid_alice',
    buyerName: 'Alice',
    farmLedger: ledger,
    persist: async () => {
      throw new Error('SIMULATED_DO_WRITE_ERROR');
    },
  });
  assert.equal(failPersistRes.ok, false);
  assert.equal(ledger.getPlayerGold('uid_alice'), 6000, 'Alice Gold must roll back on persist failure');
  assert.equal(ranchService.getOwner('ranch_pig_area'), undefined, 'Plot ownership must roll back');

  // 5. Concurrent purchase race (Alice vs Bob, same plot) -> ONLY one succeeds & Gold deducted once
  const pigPlot = getRanchPlotById('ranch_pig_area')!;
  ledger.hydrateFromStorage({}, { uid_alice: 6000, uid_bob: 5000 }, {}, {});
  const [raceA, raceB] = await Promise.all([
    ranchService.purchasePlotAtomic({
      txId: 'race_alice',
      plotId: pigPlot.id,
      buyerUid: 'uid_alice',
      buyerName: 'Alice',
      farmLedger: ledger,
      persist: async () => {
        await new Promise((r) => setTimeout(r, 25));
      },
    }),
    ranchService.purchasePlotAtomic({
      txId: 'race_bob',
      plotId: pigPlot.id,
      buyerUid: 'uid_bob',
      buyerName: 'Bob',
      farmLedger: ledger,
    }),
  ]);
  assert.equal(Number(raceA.ok) + Number(raceB.ok), 1, 'Exactly one concurrent buyer may succeed');
  const winnerUid = raceA.ok ? 'uid_alice' : 'uid_bob';
  const loserUid = raceA.ok ? 'uid_bob' : 'uid_alice';
  assert.equal(ranchService.getOwner(pigPlot.id)?.ownerId, winnerUid);
  assert.equal(
    ledger.getPlayerGold(winnerUid),
    (winnerUid === 'uid_alice' ? 6000 : 5000) - pigPlot.purchasePrice
  );
  assert.equal(ledger.getPlayerGold(loserUid), loserUid === 'uid_alice' ? 6000 : 5000);

  // 6. Duplicate txId / double-click idempotency -> returns deduplicated result, Gold deducted ONLY once
  const winnerTx = raceA.ok ? 'race_alice' : 'race_bob';
  const goldBeforeRetry = ledger.getPlayerGold(winnerUid);
  const retryRes = await ranchService.purchasePlotAtomic({
    txId: winnerTx,
    plotId: pigPlot.id,
    buyerUid: winnerUid,
    buyerName: winnerUid === 'uid_alice' ? 'Alice' : 'Bob',
    farmLedger: ledger,
  });
  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.deduplicated, true);
  assert.equal(ledger.getPlayerGold(winnerUid), goldBeforeRetry, 'Retry must NOT double-deduct Gold');

  // 7. Re-buy attempt with NEW txId by another player -> PLOT_ALREADY_OWNED
  const hijackRes = await ranchService.purchasePlotAtomic({
    txId: 'hijack_attempt',
    plotId: pigPlot.id,
    buyerUid: loserUid,
    buyerName: 'Hijacker',
    farmLedger: ledger,
  });
  assert.equal(hijackRes.ok, false);
  assert.equal(hijackRes.code, 'PLOT_ALREADY_OWNED');
  assert.equal(ranchService.getOwner(pigPlot.id)?.ownerId, winnerUid, 'Owner must never be overwritten');

  // 8. Multiple Ranch plots allowed for the same player + zero conflict with Homestead parcels
  const chickenPlot = getRanchPlotById('ranch_chicken_area')!;
  const secondPlotRes = await ranchService.purchasePlotAtomic({
    txId: 'second_plot',
    plotId: chickenPlot.id,
    buyerUid: winnerUid,
    buyerName: 'Winner',
    farmLedger: ledger,
  });
  assert.equal(secondPlotRes.ok, true, 'Player should be allowed to own multiple Ranch plots');
  assert.equal(ranchService.getOwner(chickenPlot.id)?.ownerId, winnerUid);

  const homesteadParcel = getLandParcelById('lot_a2_w')!;
  const hsRes = await homesteadService.purchaseParcelAtomic({
    txId: 'hs_buy_1',
    parcelId: homesteadParcel.id,
    buyerUid: winnerUid,
    buyerName: 'Winner',
    farmLedger: ledger,
  });
  assert.equal(hsRes.ok, true, 'Homestead land purchase must work independently');
  assert.equal(ranchService.getOwner(pigPlot.id)?.ownerId, winnerUid);
  assert.equal(homesteadService.serializeParcels()[homesteadParcel.id]?.ownerId, winnerUid);

  console.log(
    '[PASS 2/4] Atomic ledger & security: UID/plot validation, insufficient Gold reject, rollback on write error, concurrent race protection, txId idempotency, multi-plot ownership, and Homestead isolation verified.'
  );
}

async function runGameRoomDOIntegrationCheck() {
  const storage = new MockStorage();
  await storage.put('playerGoldBalances', {
    uid_alice: 8000,
    uid_bob: 1000,
  });
  await storage.put('playerInventories', {
    uid_alice: [{ item: 'axe_basic', quantity: 1 }],
    uid_bob: [{ item: 'axe_basic', quantity: 1 }],
  });
  await storage.put('playerOwnedClothing', { uid_alice: [], uid_bob: [] });
  await storage.put('landParcelOwners', {
    lot_a1_w: {
      parcelId: 'lot_a1_w',
      ownerId: 'uid_alice',
      ownerName: 'Alice',
      purchasedAt: 1700000000000,
      pricePaid: 400,
      grantedReason: 'purchased',
    },
  });

  const env: any = {
    FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
    FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
  };

  const tokenVerifier = async (token: string) => ({
    valid: true,
    claims: {
      uid: token,
      email: `${token}@example.com`,
      email_verified: true,
      name: token === 'uid_alice' ? 'Alice' : 'Bob',
    },
  });

  const makeRoom = () => {
    const state = createMockDOState(storage);
    const room = new GameRoomDO(state as any, env, {
      fetchImpl: async () => new Response('', { status: 404 }),
      tokenVerifier: tokenVerifier as any,
    });
    return { state, room };
  };

  const r1 = makeRoom();
  await r1.state.waitForReady();

  const wsAlice = new MockSocket();
  const wsBob = new MockSocket();
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:auth_join',
    payload: { idToken: 'uid_alice', profile: { name: 'Alice', gender: 'female', positionX: 59, positionY: -12 } },
  });
  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:auth_join',
    payload: { idToken: 'uid_bob', profile: { name: 'Bob', gender: 'male', positionX: 59, positionY: -12 } },
  });

  const initState = wsAlice.sent.find((m) => m.type === 's:room_state')?.payload;
  assert.ok(initState?.ranchPlots !== undefined, 's:room_state must include ranchPlots');
  assert.equal(initState?.landParcels?.['lot_a1_w']?.ownerId, 'uid_alice', 'Existing Homestead parcel intact');

  // Alice buys Cow Pasture with forged ownerId & price payload ignored by server
  const cowPlot = getRanchPlotById('ranch_cow_pasture')!;
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:buy_ranch_plot',
    payload: {
      plotId: cowPlot.id,
      txId: 'do_ranch_buy_1',
      ownerId: 'uid_forged',
      price: 1,
    },
  });
  const aliceBuy = [...wsAlice.sent].reverse().find((m) => m.type === 's:ranch_plot_purchase_result');
  assert.equal(aliceBuy?.payload.ok, true);
  assert.equal(aliceBuy?.payload.owner?.ownerId, 'uid_alice', 'Server must ignore client ownerId');
  assert.equal(aliceBuy?.payload.owner?.purchasePrice, cowPlot.purchasePrice, 'Server must use catalog price');
  assert.equal(aliceBuy?.payload.remainingGold, 8000 - cowPlot.purchasePrice);

  // Bob receives live multiplayer s:ranch_plots_updated broadcast
  const bobBroadcast = [...wsBob.sent].reverse().find((m) => m.type === 's:ranch_plots_updated');
  assert.equal(bobBroadcast?.payload?.ranchPlots?.[cowPlot.id]?.ownerId, 'uid_alice');
  assert.equal(bobBroadcast?.payload?.ranchPlots?.[cowPlot.id]?.ownerName, 'Alice');

  // Bob cannot buy owned plot
  await (r1.room as any).handleClientMessage(wsBob, {
    type: 'c:buy_ranch_plot',
    payload: { plotId: cowPlot.id, txId: 'do_ranch_bob_try' },
  });
  const bobTry = [...wsBob.sent].reverse().find((m) => m.type === 's:ranch_plot_purchase_result');
  assert.equal(bobTry?.payload.ok, false);
  assert.equal(bobTry?.payload.code, 'PLOT_ALREADY_OWNED');

  // Alice buys a second plot (East Expansion)
  const eastPlot = getRanchPlotById('ranch_expansion_east')!;
  await (r1.room as any).handleClientMessage(wsAlice, {
    type: 'c:buy_ranch_plot',
    payload: { plotId: eastPlot.id, txId: 'do_ranch_buy_2' },
  });
  const aliceBuy2 = [...wsAlice.sent].reverse().find((m) => m.type === 's:ranch_plot_purchase_result');
  assert.equal(aliceBuy2?.payload.ok, true);
  assert.equal(aliceBuy2?.payload.remainingGold, 8000 - cowPlot.purchasePrice - eastPlot.purchasePrice);

  // Reboot GameRoomDO from storage -> both Ranch plots + Homestead parcel survive intact!
  const r2 = makeRoom();
  await r2.state.waitForReady();
  const wsAliceReboot = new MockSocket();
  await (r2.room as any).handleClientMessage(wsAliceReboot, {
    type: 'c:auth_join',
    payload: { idToken: 'uid_alice', profile: { name: 'Alice', gender: 'female', positionX: 59, positionY: -12 } },
  });
  const rebootState = wsAliceReboot.sent.find((m) => m.type === 's:room_state')?.payload;
  assert.equal(rebootState.ranchPlots?.[cowPlot.id]?.ownerId, 'uid_alice');
  assert.equal(rebootState.ranchPlots?.[eastPlot.id]?.ownerId, 'uid_alice');
  assert.equal(rebootState.landParcels?.['lot_a1_w']?.ownerId, 'uid_alice');

  console.log(
    '[PASS 3/4] GameRoomDO integration: server-authoritative UID/price, live peer broadcast, double-buy reject, multi-plot buy, Homestead isolation, and reboot persistence verified.'
  );
}

async function runExpressWSParityCheck() {
  const tokenVerifier = async (token: string) => ({
    valid: true,
    claims: {
      uid: token,
      email: `${token}@example.com`,
      email_verified: true,
      name: token === 'uid_alice' ? 'Alice' : 'Bob',
    },
  });

  const srv = await createServer({
    port: 0,
    skipVite: true,
    tokenVerifier: tokenVerifier as any,
    economySeedResolver: async ({ uid }) => ({
      ok: true,
      gold: uid === 'uid_alice' ? 5000 : 1000,
      inventorySlots: [{ item: 'axe_basic', quantity: 1 }],
      ownedClothing: [],
      source: 'test' as any,
    }),
  });
  const addr = srv.server.address();
  assert.ok(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const connectClient = (uid: string, name: string) =>
    new Promise<{ ws: WebSocket; msgs: any[]; roomState: any }>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const msgs: any[] = [];
      ws.on('message', (d) => {
        const parsed = JSON.parse(d.toString());
        msgs.push(parsed);
        if (parsed.type === 's:room_state') {
          resolve({ ws, msgs, roomState: parsed.payload });
        }
      });
      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            type: 'c:auth_join',
            payload: { idToken: uid, profile: { name, gender: 'male', positionX: 59, positionY: -12 } },
          })
        );
      });
      ws.on('error', reject);
    });

  const waitForMsg = (msgs: any[], pred: (m: any) => boolean, fromIdx = 0, timeoutMs = 3500) =>
    new Promise<any>((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        const hit = msgs.slice(fromIdx).find(pred);
        if (hit) {
          clearInterval(timer);
          resolve(hit);
        } else if (Date.now() - started > timeoutMs) {
          clearInterval(timer);
          reject(new Error('Timed out waiting for Express WS message'));
        }
      }, 20);
    });

  const cAlice = await connectClient('uid_alice', 'Alice');
  const cBob = await connectClient('uid_bob', 'Bob');
  try {
    const housePlot = getRanchPlotById('ranch_house_site')!;
    const idxAlice = cAlice.msgs.length;
    const idxBob = cBob.msgs.length;
    cAlice.ws.send(
      JSON.stringify({ type: 'c:buy_ranch_plot', payload: { plotId: housePlot.id, txId: 'ws_ranch_1' } })
    );
    const buyRes = await waitForMsg(cAlice.msgs, (m) => m.type === 's:ranch_plot_purchase_result', idxAlice);
    assert.equal(buyRes.payload.ok, true);
    assert.equal(buyRes.payload.remainingGold, 5000 - housePlot.purchasePrice);

    const bobUpd = await waitForMsg(cBob.msgs, (m) => m.type === 's:ranch_plots_updated', idxBob);
    assert.equal(bobUpd.payload.ranchPlots?.[housePlot.id]?.ownerId, 'uid_alice');

    // Reconnect Alice -> still owns ranch_house_site
    cAlice.ws.close();
    const cAlice2 = await connectClient('uid_alice', 'Alice');
    try {
      assert.equal(cAlice2.roomState.ranchPlots?.[housePlot.id]?.ownerId, 'uid_alice');
    } finally {
      cAlice2.ws.close();
    }
  } finally {
    cAlice.ws.close();
    cBob.ws.close();
    await new Promise<void>((resolve) => srv.server.close(() => resolve()));
  }

  console.log(
    '[PASS 4/4] Express WS parity: live c:buy_ranch_plot, peer broadcast, and reconnect persistence verified.'
  );
}

async function main() {
  runCatalogAndMapIntegrityChecks();
  await runAtomicLedgerAndSecurityChecks();
  await runGameRoomDOIntegrationCheck();
  await runExpressWSParityCheck();
  console.log('✅ Step 86 Northern Ranch Zone Land Ownership verification suite passed (4/4)!');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Step 86 verification failed:', err);
  process.exit(1);
});
