/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import WebSocket from 'ws';
import { createServer } from '../../server';
import workerDefault from '../cloudflare/worker';
import workerStagingDefault, { GameRoomStagingDO } from '../cloudflare/worker.staging';
import { GameRoomDO } from '../cloudflare/GameRoomDO';
import { CloudSaveService } from '../../src/firebase/cloudSaveService';
import {
  DOStorageAdapter,
  fetchLegacyFirestorePlayerSaveReadOnly,
  getPlayerSaveStorageKey,
} from './playerSaveFoundation';
import {
  PRODUCTION_FIREBASE_DATABASE_ID,
  PRODUCTION_FIREBASE_PROJECT_ID,
  assertIsolatedFirestoreOperation,
  checkStagingAccess,
  resolveAppEnvironment,
  resolveClientFirebaseConfig,
  resolveIsolatedServerFirebaseTarget,
} from './stagingIsolation';
import { fetchVerifiedFirestorePlayerEconomy } from '../farm/firestoreGoldSync';
import { commitPlayerAndWorldStateToFirestore } from '../firebase/firestoreServerSave';
import { resolveServiceAccountCredentials } from '../firebase/serviceAccountAuth';
import { verifyFirebaseIdToken } from '../auth/tokenVerifier';
import prodAppletConfig from '../../firebase-applet-config.json';
import {
  EXPECTED_STAGING_WS_URL,
  REQUIRED_STAGING_VITE_VARS,
  assertStagingBuildSafe,
  validateStagingBuildEnv,
  validateStagingWranglerAndScripts,
} from './stagingBuildGuard';
import { isVerifiedOwnerClaims } from '../admin/adminService';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(
      `ASSERTION FAILED: ${message} (expected=${String(expected)}, actual=${String(actual)})`
    );
  }
}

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

function makeMockTokenVerifier(
  tokens: Record<string, { uid: string; email?: string; email_verified?: boolean; name?: string }>
) {
  return async (token: string) => {
    const clean = token.trim();
    const claims = tokens[clean];
    if (!claims) {
      return { valid: false, error: 'Invalid test token' };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      valid: true,
      claims: {
        uid: claims.uid,
        email: claims.email,
        email_verified: claims.email_verified,
        name: claims.name,
        iss: 'https://securetoken.google.com/intrepid-cyclist-mbvhw',
        aud: 'intrepid-cyclist-mbvhw',
        sub: claims.uid,
        auth_time: nowSec - 60,
        iat: nowSec - 60,
        exp: nowSec + 3600,
      },
    };
  };
}

function createMockWebSocketPair() {
  const sentMessages: any[] = [];
  let closed: { code?: number; reason?: string } | null = null;
  const listeners = new Map<string, Array<(ev: any) => any>>();

  const socket = {
    accept: () => {},
    send: (raw: string) => {
      try {
        sentMessages.push(JSON.parse(raw));
      } catch {
        sentMessages.push(raw);
      }
    },
    close: (code?: number, reason?: string) => {
      closed = { code, reason };
    },
    addEventListener: (event: string, fn: (ev: any) => any) => {
      const arr = listeners.get(event) || [];
      arr.push(fn);
      listeners.set(event, arr);
    },
    dispatchMessage: async (msgObj: unknown) => {
      const fns = listeners.get('message') || [];
      for (const fn of fns) {
        await fn({ data: JSON.stringify(msgObj) });
      }
    },
  };

  return { socket, sentMessages, getClosed: () => closed };
}

const STAGING_TEST_FIREBASE_PROJECT_ID = 'random-city-staging-free-01';
const STAGING_TEST_FIREBASE_DATABASE_ID = '(default)';

function createStagingHarness(params?: {
  appEnv?: string;
  firebaseProjectId?: string;
  firebaseDatabaseId?: string;
  allowedUids?: string;
  allowedEmails?: string;
  cutoverMode?: 'do_primary' | 'legacy_firestore';
  firestoreFetchHandler?: (url: string, method: string, init?: RequestInit) => Promise<Response> | Response;
}) {
  const storage = new MemoryDOStorage();
  const state = createMockDurableObjectState(storage);
  const firestoreCalls: Array<{ url: string; method: string; body?: string }> = [];

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method || 'GET').toUpperCase();
    const body = typeof init?.body === 'string' ? init.body : undefined;
    firestoreCalls.push({ url, method, body });

    if (
      url.includes(PRODUCTION_FIREBASE_PROJECT_ID) ||
      url.includes(PRODUCTION_FIREBASE_DATABASE_ID)
    ) {
      throw new Error(`ISOLATION VIOLATION: Staging attempted to call Production Firebase URL (${method} ${url})`);
    }

    if (params?.firestoreFetchHandler) {
      return params.firestoreFetchHandler(url, method, init);
    }

    if (method !== 'GET') {
      throw new Error(`ISOLATION VIOLATION: Unexpected non-GET Firestore call (${method} ${url})`);
    }
    // Simulate brand-new test user (404 in Staging Firestore)
    return new Response(JSON.stringify({ error: { message: 'Not found' } }), { status: 404 });
  };

  const verifier = makeMockTokenVerifier({
    tok_owner: {
      uid: 'uid_owner_prod',
      email: 'pikadotoo124@gmail.com',
      email_verified: true,
      name: 'Owner',
    },
    tok_friend: {
      uid: 'uid_friend_prod',
      email: 'friend.prod@gmail.com',
      email_verified: true,
      name: 'ProdFriend',
    },
    tok_test_email: {
      uid: 'uid_test_1',
      email: 'randomcity.staging.test@gmail.com',
      email_verified: true,
      name: 'StagingTester',
    },
    tok_test_unverified: {
      uid: 'uid_spoof_unverified',
      email: 'randomcity.staging.test@gmail.com',
      email_verified: false,
      name: 'UnverifiedSpoofer',
    },
    tok_test_uid: {
      uid: 'uid_test_allowlisted_only',
      email: 'uidonly.tester@gmail.com',
      email_verified: true,
      name: 'UidTester',
    },
  });

  const env: any = {
    APP_ENV: params?.appEnv ?? 'staging',
    DO_SAVE_CUTOVER_MODE: params?.cutoverMode ?? 'do_primary',
    FIREBASE_PROJECT_ID: params?.firebaseProjectId ?? STAGING_TEST_FIREBASE_PROJECT_ID,
    FIREBASE_DATABASE_ID: params?.firebaseDatabaseId ?? STAGING_TEST_FIREBASE_DATABASE_ID,
    STAGING_ALLOWED_TEST_UIDS: params?.allowedUids ?? '',
    STAGING_ALLOWED_TEST_EMAILS: params?.allowedEmails ?? '',
  };

  const room = new GameRoomStagingDO(state as any, env, {
    fetchImpl,
    tokenVerifier: verifier,
  });

  env.GAME_ROOM_STAGING = {
    idFromName: (name: string) => ({ name }),
    get: () => ({
      fetch: async (req: Request) => {
        await state.waitForReady();
        return room.fetch(req);
      },
    }),
  };

  const stagingFetch = async (pathOrUrl: string, init?: RequestInit) => {
    await state.waitForReady();
    const fullUrl = pathOrUrl.startsWith('http')
      ? pathOrUrl
      : `https://random-city-multiplayer-staging.test.workers.dev${pathOrUrl}`;
    return workerStagingDefault.fetch(new Request(fullUrl, init), env);
  };

  return { storage, state, env, room, firestoreCalls, stagingFetch };
}

async function runTests(): Promise<void> {
  let passed = 0;

  // 1. Config & Namespace Isolation Check (Production untouched vs Staging isolated)
  {
    const prodConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8')
    );
    const stagingConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'wrangler.staging.jsonc'), 'utf8')
    );

    assertEqual(prodConfig.name, 'random-city-multiplayer', 'Prod worker name must remain intact');
    assertEqual(prodConfig.main, 'server/cloudflare/worker.ts', 'Prod main worker must remain intact');
    assertEqual(prodConfig.assets?.directory, './dist', 'Prod assets dir must remain ./dist');
    assertEqual(
      prodConfig.durable_objects?.bindings?.[0]?.name,
      'GAME_ROOM',
      'Prod DO binding must remain GAME_ROOM'
    );
    assertEqual(
      prodConfig.durable_objects?.bindings?.[0]?.class_name,
      'GameRoomDO',
      'Prod DO class must remain GameRoomDO'
    );

    assert(
      stagingConfig.name !== prodConfig.name,
      'Staging worker name must be distinct from Production'
    );
    assertEqual(
      stagingConfig.name,
      'random-city-multiplayer-staging',
      'Staging worker name must be random-city-multiplayer-staging'
    );
    assertEqual(
      stagingConfig.main,
      'server/cloudflare/worker.staging.ts',
      'Staging main must use worker.staging.ts'
    );
    assertEqual(
      stagingConfig.assets?.directory,
      './dist-staging',
      'Staging assets dir must be isolated in ./dist-staging'
    );
    assertEqual(stagingConfig.vars?.APP_ENV, 'staging', 'Staging APP_ENV must be staging');
    assertEqual(
      stagingConfig.vars?.DO_SAVE_CUTOVER_MODE,
      'do_primary',
      'Staging DO_SAVE_CUTOVER_MODE must be do_primary'
    );
    assert(
      stagingConfig.vars?.FIREBASE_PROJECT_ID !== PRODUCTION_FIREBASE_PROJECT_ID,
      'wrangler.staging.jsonc must NOT contain Production FIREBASE_PROJECT_ID'
    );
    assert(
      stagingConfig.vars?.FIREBASE_DATABASE_ID !== PRODUCTION_FIREBASE_DATABASE_ID,
      'wrangler.staging.jsonc must NOT contain Production FIREBASE_DATABASE_ID'
    );
    assertEqual(
      stagingConfig.vars?.FIREBASE_DATABASE_ID,
      '(default)',
      'Staging FIREBASE_DATABASE_ID must default to Spark Free Plan "(default)"'
    );
    assertEqual(
      stagingConfig.vars?.STAGING_ALLOWED_TEST_EMAILS,
      'nyanlinnhtet124@gmail.com',
      'Staging allowlist must permit only approved Test Gmail nyanlinnhtet124@gmail.com'
    );
    assertEqual(
      stagingConfig.vars?.STAGING_ALLOWED_TEST_UIDS,
      '',
      'Staging STAGING_ALLOWED_TEST_UIDS stays empty until UID is confirmed'
    );
    assert(
      !String(stagingConfig.vars?.STAGING_ALLOWED_TEST_EMAILS || '').toLowerCase().includes('pikadotoo124@gmail.com'),
      'wrangler.staging.jsonc must NEVER include Production Owner email'
    );

    const stagingEnvExample = fs.readFileSync(
      path.resolve(process.cwd(), '.env.staging.example'),
      'utf8'
    );
    assert(
      stagingEnvExample.includes('VITE_FIREBASE_API_KEY=') &&
        stagingEnvExample.includes('VITE_FIREBASE_AUTH_DOMAIN=') &&
        stagingEnvExample.includes('VITE_FIREBASE_PROJECT_ID=') &&
        stagingEnvExample.includes('VITE_FIREBASE_APP_ID=') &&
        stagingEnvExample.includes('FIREBASE_PROJECT_ID=') &&
        stagingEnvExample.includes('FIREBASE_DATABASE_ID='),
      '.env.staging.example must include all required separate Staging Firebase env vars'
    );
    assert(
      !stagingEnvExample.includes(PRODUCTION_FIREBASE_DATABASE_ID),
      '.env.staging.example must NOT reference Production Firestore Database ID'
    );
    assertEqual(
      stagingConfig.durable_objects?.bindings?.[0]?.name,
      'GAME_ROOM_STAGING',
      'Staging DO binding must be isolated GAME_ROOM_STAGING'
    );
    assertEqual(
      stagingConfig.durable_objects?.bindings?.[0]?.class_name,
      'GameRoomStagingDO',
      'Staging DO class must be isolated GameRoomStagingDO'
    );
    assert(
      !stagingConfig.durable_objects?.bindings?.[0]?.script_name,
      'Staging DO binding must NOT point script_name back to Production worker'
    );
    assert(
      !stagingConfig.routes && !stagingConfig.route,
      'Staging config must NOT attach production custom domains or routes'
    );
    passed++;
  }

  // 2. Staging Worker /health exposes safe staging metadata & fails cleanly if binding missing
  {
    const h = createStagingHarness();
    const healthRes = await h.stagingFetch('/health');
    assertEqual(healthRes.status, 200, 'Staging /health must return 200');
    const healthJson = await healthRes.json();
    assertEqual(healthJson.service, 'random-city-multiplayer-staging', 'Health reports staging service');
    assertEqual(healthJson.environment, 'staging', 'Health reports staging environment');

    const brokenRes = await workerStagingDefault.fetch(
      new Request('https://random-city-multiplayer-staging.test.workers.dev/api/launch-status'),
      { APP_ENV: 'staging' } as any
    );
    assertEqual(brokenRes.status, 500, 'Missing GAME_ROOM_STAGING binding fails cleanly with 500');
    passed++;
  }

  // 3. Fail-Closed Staging Access when allowlist is empty
  {
    const h = createStagingHarness({ allowedUids: '', allowedEmails: '' });
    const loadRes = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    assertEqual(loadRes.status, 403, 'Empty staging allowlist must fail closed with 403');
    const body = await loadRes.json();
    assertEqual(body.code, 'STAGING_TEST_ACCOUNT_REQUIRED', 'Expected STAGING_TEST_ACCOUNT_REQUIRED code');
    assertEqual(body.fallbackAllowed, false, 'Blocked staging response must disallow Firestore fallback');
    assertEqual(h.firestoreCalls.length, 0, 'Blocked staging user must trigger 0 Firestore reads');
    passed++;
  }

  // 4. Hard Block on Production Owner (pikadotoo124@gmail.com) even if mistakenly added to allowlist
  {
    const h = createStagingHarness({
      allowedEmails: 'pikadotoo124@gmail.com, randomcity.staging.test@gmail.com',
      allowedUids: 'uid_owner_prod',
    });

    const gate = checkStagingAccess({
      env: h.env,
      uid: 'uid_owner_prod',
      email: 'pikadotoo124@gmail.com',
      emailVerified: true,
    });
    assertEqual(gate.allowed, false, 'Owner must always be blocked in staging');
    assertEqual(gate.code, 'STAGING_OWNER_BLOCKED', 'Owner block code must be STAGING_OWNER_BLOCKED');

    const loadRes = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_owner' },
    });
    assertEqual(loadRes.status, 403, 'Staging /api/player/load must block Owner with 403');
    assertEqual((await loadRes.json()).code, 'STAGING_OWNER_BLOCKED', 'Load returns STAGING_OWNER_BLOCKED');

    const initRes = await h.stagingFetch('/api/player/init', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: 'OwnerTest', gender: 'male' }),
    });
    assertEqual(initRes.status, 403, 'Staging /api/player/init must block Owner with 403');

    const saveRes = await h.stagingFetch('/api/player/save', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientTimestamp: Date.now() }),
    });
    assertEqual(saveRes.status, 403, 'Staging /api/player/save must block Owner with 403');

    const sessionRes = await h.stagingFetch('/api/session/check', {
      headers: { Authorization: 'Bearer tok_owner' },
    });
    assertEqual(sessionRes.status, 403, 'Staging /api/session/check must block Owner with 403');

    const adminRes = await h.stagingFetch('/api/admin/overview', {
      headers: { Authorization: 'Bearer tok_owner' },
    });
    assertEqual(adminRes.status, 403, 'Staging /api/admin/overview must block Owner with 403');

    const wsPair = createMockWebSocketPair();
    await (h.room as any).handleClientMessage(wsPair.socket, {
      type: 'c:auth_join',
      payload: {
        idToken: 'tok_owner',
        profile: { name: 'Owner', gender: 'male', positionX: 30, positionY: 30 },
      },
    });
    assertEqual(wsPair.getClosed()?.code, 4003, 'Staging WS c:auth_join must close Owner socket with 4003');
    assert(
      wsPair.sentMessages.some((m) => m.type === 's:error' && m.payload?.code === 'STAGING_OWNER_BLOCKED'),
      'Staging WS must send STAGING_OWNER_BLOCKED error'
    );
    assertEqual(h.firestoreCalls.length, 0, 'Owner staging attempts must perform 0 Firestore reads');
    passed++;
  }

  // 5. Block Non-Test Friend Accounts & Unverified Email Spoofing in Staging
  {
    const h = createStagingHarness({
      allowedEmails: 'randomcity.staging.test@gmail.com',
      allowedUids: 'uid_test_allowlisted_only',
    });

    const friendLoad = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_friend' },
    });
    assertEqual(friendLoad.status, 403, 'Non-test friend UID/email must be blocked with 403');
    assertEqual(
      (await friendLoad.json()).code,
      'STAGING_ACCOUNT_NOT_ALLOWED',
      'Friend receives STAGING_ACCOUNT_NOT_ALLOWED'
    );

    const unverifiedLoad = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_unverified' },
    });
    assertEqual(
      unverifiedLoad.status,
      403,
      'Unverified email claiming allowlisted staging email must be rejected with 403'
    );

    const wsPair = createMockWebSocketPair();
    await (h.room as any).handleClientMessage(wsPair.socket, {
      type: 'c:auth_join',
      payload: {
        idToken: 'tok_friend',
        profile: { name: 'ProdFriend', gender: 'female', positionX: 30, positionY: 30 },
      },
    });
    assertEqual(wsPair.getClosed()?.code, 4003, 'Staging WS must reject non-test friend with close 4003');
    assertEqual(h.firestoreCalls.length, 0, 'Non-test friends trigger 0 Firestore calls in staging');
    passed++;
  }

  // 6. Approved Test Gmail Account & Test UID succeed end-to-end in Staging DO Primary
  {
    const h = createStagingHarness({
      allowedEmails: 'randomcity.staging.test@gmail.com',
      allowedUids: 'uid_test_allowlisted_only',
    });

    // Session check allowed
    const sessRes = await h.stagingFetch('/api/session/check', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    assertEqual(sessRes.status, 200, 'Approved staging test account passes /api/session/check');

    // First load -> needsCharacterCreation (read-only Firestore check finds 404)
    const firstLoad = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    assertEqual(firstLoad.status, 200, 'Approved staging test account passes /api/player/load');
    const firstJson = await firstLoad.json();
    assertEqual(firstJson.needsCharacterCreation, true, 'Fresh test account prompts character select');

    // Init directly inside Staging DO SQLite (0 Firestore writes)
    const initRes = await h.stagingFetch('/api/player/init', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: 'uid_test_1', playerName: 'StageHero', gender: 'male' }),
    });
    assertEqual(initRes.status, 200, 'Staging /api/player/init initializes DO record cleanly');
    const initJson = await initRes.json();
    assertEqual(
      initJson.storageKey,
      getPlayerSaveStorageKey('uid_test_1'),
      'DO record stored under player_save:${uid}'
    );

    const fsCallsBeforeReload = h.firestoreCalls.length;
    const secondLoad = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    assertEqual(secondLoad.status, 200, 'Second load succeeds from Staging DO SQLite');
    const secondJson = await secondLoad.json();
    assertEqual(secondJson.source, 'do_primary', 'Second load comes from do_primary');
    assertEqual(secondJson.performedFirestoreReads, false, 'Second load performs 0 Firestore reads');
    assertEqual(
      h.firestoreCalls.length,
      fsCallsBeforeReload,
      'Zero Firestore calls happen after DO Primary record exists'
    );

    // Save with spoofed economy fields -> stripped/rejected from overwriting DO gold
    const saveRes = await h.stagingFetch('/api/player/save', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        saveId: 'staging_save_1',
        expectedRevision: secondJson.saveRevision,
        clientTimestamp: Date.now(),
        positionX: 42,
        positionY: 48,
        currentZone: 'Central Plaza (Main City)',
        coins: 999999,
        gold: 999999,
      }),
    });
    assertEqual(saveRes.status, 200, 'Staging /api/player/save persists cleanly to DO SQLite');
    const saveJson = await saveRes.json();
    assertEqual(saveJson.mode, 'do_primary', 'Save mode is do_primary');
    assertEqual(saveJson.authoritativeEconomy.gold, 25, 'Spoofed Gold 999999 cannot overwrite DO Gold 25');

    // WebSocket c:auth_join succeeds for approved test UID too
    const wsPair = createMockWebSocketPair();
    await (h.room as any).handleClientMessage(wsPair.socket, {
      type: 'c:auth_join',
      payload: {
        idToken: 'tok_test_uid',
        profile: { name: 'UidTester', gender: 'female', positionX: 30, positionY: 30 },
      },
    });
    assertEqual(wsPair.getClosed(), null, 'Approved test UID stays connected on Staging WS');
    assert(
      wsPair.sentMessages.some((m) => m.type === 's:room_state'),
      'Approved test UID receives s:room_state on Staging WS'
    );
    passed++;
  }

  // 7. Staging Legacy Rollback targets ONLY isolated Staging Firestore & NEVER Production Firestore
  {
    const h = createStagingHarness({
      allowedEmails: 'randomcity.staging.test@gmail.com',
      cutoverMode: 'legacy_firestore',
      firestoreFetchHandler: (url, method) => {
        if (method === 'GET') {
          return new Response(JSON.stringify({ error: { message: 'Not found' } }), { status: 404 });
        }
        if (method === 'POST' && url.includes('/documents:commit')) {
          return new Response(JSON.stringify({ writeResults: [{}, {}] }), { status: 200 });
        }
        return new Response('Unexpected URL', { status: 400 });
      },
    });

    const loadRes = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    assertEqual(loadRes.status, 200, 'Rollback GET /api/player/load returns 200');
    assertEqual((await loadRes.json()).fallbackToLegacy, true, 'Rollback mode signals fallbackToLegacy=true');

    const saveRes = await h.stagingFetch('/api/player/save', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientTimestamp: Date.now(),
        positionX: 35,
        positionY: 36,
        currentZone: 'Central Plaza (Main City)',
      }),
    });
    assertEqual(saveRes.status, 200, 'Isolated Staging rollback save succeeds against Staging Firestore');
    const commitCall = h.firestoreCalls.find((c) => c.method === 'POST' && c.url.includes('/documents:commit'));
    assert(Boolean(commitCall), 'Rollback executed documents:commit call');
    assert(
      commitCall!.url.includes(`/projects/${STAGING_TEST_FIREBASE_PROJECT_ID}/databases/(default)/documents:commit`),
      'Staging Rollback documents:commit targets ONLY Staging Firebase project & (default) DB'
    );
    assert(
      !commitCall!.url.includes(PRODUCTION_FIREBASE_PROJECT_ID) &&
        !commitCall!.url.includes(PRODUCTION_FIREBASE_DATABASE_ID),
      'Staging Rollback documents:commit NEVER touches Production Firebase project or DB'
    );

    // Fail-closed rollback if someone misconfigures Staging back to Production Firebase
    const badH = createStagingHarness({
      firebaseProjectId: PRODUCTION_FIREBASE_PROJECT_ID,
      allowedEmails: 'randomcity.staging.test@gmail.com',
      cutoverMode: 'legacy_firestore',
    });
    const badSave = await badH.stagingFetch('/api/player/save', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientTimestamp: Date.now() }),
    });
    assertEqual(
      badSave.status,
      503,
      'Misconfigured Staging with Production projectId fails closed with 503 during rollback'
    );
    assertEqual(
      (await badSave.json()).code,
      'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
      'Returns STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN'
    );
    assertEqual(badH.firestoreCalls.length, 0, 'Misconfigured Staging executes 0 Firestore calls');
    passed++;
  }

  // 8. Production Unchanged & Client Staging Helpers
  {
    assertEqual(resolveAppEnvironment(undefined), 'production', 'Default APP_ENV resolves to production');
    assertEqual(resolveAppEnvironment({ APP_ENV: 'staging' }), 'staging', 'APP_ENV=staging resolves cleanly');
    assertEqual(
      CloudSaveService.isStagingEnvironment({ VITE_APP_ENV: 'staging' }),
      true,
      'Client detects staging build'
    );
    assertEqual(
      CloudSaveService.isStagingEnvironment({}),
      false,
      'Default client build is not staging'
    );

    // Production GameRoomDO allows Owner & Friends identically without staging allowlist
    const storage = new MemoryDOStorage();
    const state = createMockDurableObjectState(storage);
    const prodEnv: any = {
      FIREBASE_PROJECT_ID: 'intrepid-cyclist-mbvhw',
      FIREBASE_DATABASE_ID: 'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426',
    };
    const prodRoom = new GameRoomDO(state as any, prodEnv, {
      tokenVerifier: makeMockTokenVerifier({
        tok_owner: {
          uid: 'uid_owner_prod',
          email: 'pikadotoo124@gmail.com',
          email_verified: true,
          name: 'Owner',
        },
        tok_friend: {
          uid: 'uid_friend_prod',
          email: 'friend.prod@gmail.com',
          email_verified: true,
          name: 'ProdFriend',
        },
      }),
    });
    prodEnv.GAME_ROOM = {
      idFromName: (name: string) => ({ name }),
      get: () => ({
        fetch: async (req: Request) => {
          await state.waitForReady();
          return prodRoom.fetch(req);
        },
      }),
    };

    const ownerSess = await workerDefault.fetch(
      new Request('https://random-city-multiplayer.example.workers.dev/api/session/check', {
        headers: { Authorization: 'Bearer tok_owner' },
      }),
      prodEnv
    );
    assertEqual(ownerSess.status, 200, 'Production continues allowing Owner cleanly');
    const friendSess = await workerDefault.fetch(
      new Request('https://random-city-multiplayer.example.workers.dev/api/session/check', {
        headers: { Authorization: 'Bearer tok_friend' },
      }),
      prodEnv
    );
    assertEqual(friendSess.status, 200, 'Production continues allowing Friends cleanly');
    passed++;
  }

  // 9. Full Staging Smoke Flow on Isolated GameRoomStagingDO (Gather -> Shop -> Build -> Farm Plot -> Reload)
  {
    const h = createStagingHarness({
      allowedEmails: 'randomcity.staging.test@gmail.com',
      allowedUids: 'uid_test_allowlisted_only',
    });

    // Init Test Account
    const initRes = await h.stagingFetch('/api/player/init', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: 'uid_test_1', playerName: 'SmokeTester', gender: 'male' }),
    });
    assertEqual(initRes.status, 200, 'Smoke: Staging /api/player/init returns 200');
    const initJson = await initRes.json();

    // Connect two approved staging test clients on WS
    const ws1 = createMockWebSocketPair();
    await (h.room as any).handleClientMessage(ws1.socket, {
      type: 'c:auth_join',
      payload: {
        idToken: 'tok_test_email',
        profile: { name: 'SmokeTester', gender: 'male', positionX: 30, positionY: 30 },
      },
    });
    const ws2 = createMockWebSocketPair();
    await (h.room as any).handleClientMessage(ws2.socket, {
      type: 'c:auth_join',
      payload: {
        idToken: 'tok_test_uid',
        profile: { name: 'UidTester', gender: 'female', positionX: 32, positionY: 32 },
      },
    });
    assert(ws1.sentMessages.some((m) => m.type === 's:room_state'), 'Smoke: Client 1 receives room state');
    assert(ws2.sentMessages.some((m) => m.type === 's:room_state'), 'Smoke: Client 2 receives room state');

    // Gather a real resource node (tree/rock) & verify DO inventory updates
    const nodes: Array<{ id: string; type: string }> = (h.room as any).serverResources?.nodes || [];
    const woodNode = nodes.find((n) => n.type !== 'lake_fish');
    assert(Boolean(woodNode), 'Smoke: Server map has gatherable resource node');
    await (h.room as any).handleClientMessage(ws1.socket, {
      type: 'c:gather_request',
      payload: { nodeId: woodNode!.id },
    });
    const invSync = [...ws1.sentMessages].reverse().find((m) => m.type === 's:inventory_sync');
    assertEqual(invSync?.payload?.ok, true, 'Smoke: Staging DO gather succeeded');

    // Shop Trade (buy_item fence_wood x1 for 8 Gold -> 17 Gold)
    await (h.room as any).handleClientMessage(ws1.socket, {
      type: 'c:shop_trade',
      payload: {
        txId: 'smoke_buy_fence',
        action: 'buy_item',
        itemId: 'fence_wood',
        quantity: 1,
      },
    });
    const buyTrade = [...ws1.sentMessages].reverse().find((m) => m.type === 's:shop_trade_result');
    assertEqual(buyTrade?.payload?.ok, true, 'Smoke: Staging DO shop buy succeeded');
    assertEqual(buyTrade?.payload?.balance, 17, 'Smoke: Staging DO Gold reduced from 25 to 17');

    // Seed lot_a1_e ownership for uid_test_1 before placing fence_wood at (50, 50)
    await h.storage.put('landParcelOwners', {
      lot_a1_e: {
        parcelId: 'lot_a1_e',
        ownerId: 'uid_test_1',
        ownerName: 'SmokeTester',
        purchasedAt: 1000,
        pricePaid: 450,
        grantedReason: 'purchased',
      },
    });
    (h.room as any).landParcelService?.hydrateFromStorage({
      lot_a1_e: {
        parcelId: 'lot_a1_e',
        ownerId: 'uid_test_1',
        ownerName: 'SmokeTester',
        purchasedAt: 1000,
        pricePaid: 450,
        grantedReason: 'purchased',
      },
    });

    // Place purchased fence_wood on buildable tile (50, 50)
    await (h.room as any).handleClientMessage(ws1.socket, {
      type: 'c:build_request',
      payload: {
        building: {
          id: 'smoke_fence_1',
          type: 'fence_wood',
          tileX: 50,
          tileY: 50,
          width: 1,
          height: 1,
          rotation: 0,
        },
      },
    });
    assert(
      ws2.sentMessages.some(
        (m) => m.type === 's:building_placed' && m.payload?.building?.id === 'smoke_fence_1'
      ),
      'Smoke: Shared building placed on Staging DO broadcasts to Test Client 2'
    );

    // Save position & reload via DO Primary (0 Firestore reads!)
    const fsCountBeforeSave = h.firestoreCalls.length;
    const saveRes = await h.stagingFetch('/api/player/save', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        saveId: 'smoke_save_1',
        expectedRevision: initJson.saveRevision,
        clientTimestamp: Date.now(),
        positionX: 45,
        positionY: 50,
        currentZone: 'Oak Forest',
      }),
    });
    assertEqual(saveRes.status, 200, 'Smoke: Staging DO save succeeded');

    // Stale timestamp rejected safely without corrupting saved position
    const staleRes = await h.stagingFetch('/api/player/save', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        saveId: 'smoke_save_stale',
        expectedRevision: 2,
        clientTimestamp: 1000,
        positionX: 1,
        positionY: 1,
      }),
    });
    assertEqual(staleRes.status, 409, 'Smoke: Stale timestamp rejected with 409');

    const reloadRes = await h.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    const reloadJson = await reloadRes.json();
    assertEqual(reloadJson.source, 'do_primary', 'Smoke: Reload served from Staging DO Primary');
    assertEqual(reloadJson.performedFirestoreReads, false, 'Smoke: Reload performed 0 Firestore reads');
    assertEqual(h.firestoreCalls.length, fsCountBeforeSave, 'Smoke: Zero Firestore calls after init');
    assertEqual(reloadJson.gameState.position.tileX, 45, 'Smoke: Position preserved across reload');
    assertEqual(
      reloadJson.gameState.buildings.some((b: any) => b.id === 'smoke_fence_1'),
      true,
      'Smoke: Personal placed building hydrated from shared Staging DO world'
    );
    passed++;
  }

  // 10. Express server.ts Staging Isolation Parity (APP_ENV=staging)
  {
    const prevAppEnv = process.env.APP_ENV;
    const prevAllowedEmails = process.env.STAGING_ALLOWED_TEST_EMAILS;
    const prevAllowedUids = process.env.STAGING_ALLOWED_TEST_UIDS;
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevDatabaseId = process.env.FIREBASE_DATABASE_ID;
    process.env.APP_ENV = 'staging';
    process.env.FIREBASE_PROJECT_ID = STAGING_TEST_FIREBASE_PROJECT_ID;
    process.env.FIREBASE_DATABASE_ID = STAGING_TEST_FIREBASE_DATABASE_ID;
    process.env.STAGING_ALLOWED_TEST_EMAILS = 'randomcity.staging.test@gmail.com';
    process.env.STAGING_ALLOWED_TEST_UIDS = '';

    const verifier = makeMockTokenVerifier({
      tok_owner: {
        uid: 'uid_owner_prod',
        email: 'pikadotoo124@gmail.com',
        email_verified: true,
        name: 'Owner',
      },
      tok_friend: {
        uid: 'uid_friend_prod',
        email: 'friend.prod@gmail.com',
        email_verified: true,
        name: 'ProdFriend',
      },
      tok_test: {
        uid: 'uid_test_1',
        email: 'randomcity.staging.test@gmail.com',
        email_verified: true,
        name: 'StageTester',
      },
    });

    const srv = await createServer({
      port: 0,
      skipVite: true,
      tokenVerifier: verifier,
      saveCutoverMode: 'do_primary',
      firestoreFetchImpl: (async () =>
        new Response(JSON.stringify({ error: { message: 'Not found' } }), { status: 404 })) as typeof fetch,
    });

    try {
      const addr = srv.server.address() as any;
      const base = `http://127.0.0.1:${addr.port}`;

      const ownerCheck = await fetch(`${base}/api/session/check`, {
        headers: { Authorization: 'Bearer tok_owner' },
      });
      assertEqual(ownerCheck.status, 403, 'Express staging parity blocks Owner with 403');
      assertEqual((await ownerCheck.json()).code, 'STAGING_OWNER_BLOCKED', 'Express returns STAGING_OWNER_BLOCKED');

      const friendCheck = await fetch(`${base}/api/player/load`, {
        headers: { Authorization: 'Bearer tok_friend' },
      });
      assertEqual(friendCheck.status, 403, 'Express staging parity blocks Friends with 403');

      const testInit = await fetch(`${base}/api/player/init`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok_test', 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: 'uid_test_1', playerName: 'ExpressStage', gender: 'female' }),
      });
      assertEqual(testInit.status, 200, 'Express staging parity allows allowlisted Test Account');

      // WebSocket check on Express staging
      const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws`);
      const wsResult = await new Promise<{ code?: number; msgs: any[] }>((resolve) => {
        const msgs: any[] = [];
        ws.on('open', () => {
          ws.send(
            JSON.stringify({
              type: 'c:auth_join',
              payload: {
                idToken: 'tok_owner',
                profile: { name: 'Owner', gender: 'male', positionX: 30, positionY: 30 },
              },
            })
          );
        });
        ws.on('message', (d) => {
          try {
            msgs.push(JSON.parse(d.toString()));
          } catch {}
        });
        ws.on('close', (code) => resolve({ code, msgs }));
      });
      assertEqual(wsResult.code, 4003, 'Express staging WS closes Owner socket with 4003');
      assert(
        wsResult.msgs.some((m) => m.type === 's:error' && m.payload?.code === 'STAGING_OWNER_BLOCKED'),
        'Express staging WS emits STAGING_OWNER_BLOCKED'
      );
      passed++;
    } finally {
      await srv.close();
      if (prevAppEnv === undefined) delete process.env.APP_ENV;
      else process.env.APP_ENV = prevAppEnv;
      if (prevAllowedEmails === undefined) delete process.env.STAGING_ALLOWED_TEST_EMAILS;
      else process.env.STAGING_ALLOWED_TEST_EMAILS = prevAllowedEmails;
      if (prevAllowedUids === undefined) delete process.env.STAGING_ALLOWED_TEST_UIDS;
      else process.env.STAGING_ALLOWED_TEST_UIDS = prevAllowedUids;
      if (prevProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
      else process.env.FIREBASE_PROJECT_ID = prevProjectId;
      if (prevDatabaseId === undefined) delete process.env.FIREBASE_DATABASE_ID;
      else process.env.FIREBASE_DATABASE_ID = prevDatabaseId;
    }
  }

  // 11. Client Firebase Config Isolation (VITE_APP_ENV=staging NEVER falls back to firebase-applet-config.json)
  {
    const validStage = resolveClientFirebaseConfig(
      {
        VITE_APP_ENV: 'staging',
        VITE_FIREBASE_API_KEY: 'AIzaSyStagingOnlyMockApiKey123456',
        VITE_FIREBASE_AUTH_DOMAIN: `${STAGING_TEST_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        VITE_FIREBASE_PROJECT_ID: STAGING_TEST_FIREBASE_PROJECT_ID,
        VITE_FIREBASE_APP_ID: '1:999999999999:web:abcdef1234567890',
      },
      prodAppletConfig
    );
    assertEqual(validStage.ok, true, 'Valid staging Vite env resolves cleanly');
    if (validStage.ok) {
      assertEqual(validStage.config.projectId, STAGING_TEST_FIREBASE_PROJECT_ID, 'Client uses Staging projectId');
      assertEqual(
        validStage.config.authDomain,
        `${STAGING_TEST_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        'Staging Google Login uses Staging Firebase Auth domain'
      );
      assertEqual(validStage.databaseId, '(default)', 'Staging Firestore uses Spark Free "(default)" DB');
    }

    const missingStage = resolveClientFirebaseConfig({ VITE_APP_ENV: 'staging' }, prodAppletConfig);
    assertEqual(missingStage.ok, false, 'Empty staging Vite env fails closed instead of using Prod config');
    if (!missingStage.ok) {
      assertEqual(missingStage.code, 'STAGING_CLIENT_FIREBASE_NOT_CONFIGURED', 'Missing staging config code');
    }

    const prodLeakStage = CloudSaveService.validateClientFirebaseTarget(
      {
        VITE_APP_ENV: 'staging',
        VITE_FIREBASE_API_KEY: 'AIzaSyStagingOnlyMockApiKey123456',
        VITE_FIREBASE_AUTH_DOMAIN: `${STAGING_TEST_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        VITE_FIREBASE_PROJECT_ID: PRODUCTION_FIREBASE_PROJECT_ID,
        VITE_FIREBASE_APP_ID: '1:999999999999:web:abcdef1234567890',
      },
      prodAppletConfig
    );
    assertEqual(prodLeakStage.ok, false, 'Production Project ID in Staging client config must fail closed');
    if (!prodLeakStage.ok) {
      assertEqual(
        prodLeakStage.code,
        'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
        'Client returns STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN'
      );
    }

    const prodDbLeakStage = resolveClientFirebaseConfig(
      {
        VITE_APP_ENV: 'staging',
        VITE_FIREBASE_API_KEY: 'AIzaSyStagingOnlyMockApiKey123456',
        VITE_FIREBASE_AUTH_DOMAIN: `${STAGING_TEST_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        VITE_FIREBASE_PROJECT_ID: STAGING_TEST_FIREBASE_PROJECT_ID,
        VITE_FIREBASE_APP_ID: '1:999999999999:web:abcdef1234567890',
        VITE_FIREBASE_DATABASE_ID: PRODUCTION_FIREBASE_DATABASE_ID,
      },
      prodAppletConfig
    );
    assertEqual(prodDbLeakStage.ok, false, 'Production DB ID in Staging client config must fail closed');

    const prodAuthCheck = resolveClientFirebaseConfig({}, prodAppletConfig);
    assertEqual(prodAuthCheck.ok, true, 'Default Production client build retains Prod config untouched');
    if (prodAuthCheck.ok) {
      assertEqual(prodAuthCheck.config.projectId, PRODUCTION_FIREBASE_PROJECT_ID, 'Prod keeps Prod projectId');
    }
    passed++;
  }

  // 12. Low-level Firestore REST & Service Account Production Guards in Staging
  {
    let outboundCalls = 0;
    const spyingFetch: typeof fetch = async () => {
      outboundCalls++;
      return new Response('{}', { status: 200 });
    };

    const migBlocked = await fetchLegacyFirestorePlayerSaveReadOnly({
      uid: 'uid_test_1',
      idToken: 'tok_test',
      projectId: PRODUCTION_FIREBASE_PROJECT_ID,
      appEnv: 'staging',
      fetchImpl: spyingFetch,
    });
    assertEqual(migBlocked.ok, false, 'Read-only Firestore migration blocks Prod Project in staging');
    assertEqual(migBlocked.code, 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN', 'Expected project forbidden code');

    const econBlocked = await fetchVerifiedFirestorePlayerEconomy({
      uid: 'uid_test_1',
      idToken: 'tok_test',
      projectId: STAGING_TEST_FIREBASE_PROJECT_ID,
      databaseId: PRODUCTION_FIREBASE_DATABASE_ID,
      appEnv: 'staging',
      fetchImpl: spyingFetch,
    });
    assertEqual(econBlocked.ok, false, 'Gold/Economy sync blocks Prod Database ID in staging');

    const commitBlocked = await commitPlayerAndWorldStateToFirestore({
      uid: 'uid_test_1',
      appEnv: 'staging',
      env: {
        APP_ENV: 'staging',
        FIREBASE_PROJECT_ID: PRODUCTION_FIREBASE_PROJECT_ID,
        FIREBASE_DATABASE_ID: PRODUCTION_FIREBASE_DATABASE_ID,
      },
      userIdToken: 'tok_test',
      fetchImpl: spyingFetch,
      docs: {
        playerState: {
          positionX: 30,
          positionY: 30,
          currentZone: 'Central Plaza (Main City)',
          gold: 25,
          inventory: [],
          equipment: {
            currentTool: 'axe_basic',
            facingDirection: 'down',
            ownedClothing: [],
            equippedClothing: {},
          },
          playerStats: {
            health: 100,
            stamina: 100,
            totalGathered: 0,
            totalCrafted: 0,
            totalBuilt: 0,
            totalSoldGold: 0,
          },
          lastSavedAt: new Date().toISOString(),
        },
        worldState: {
          placedBuildings: [],
          storageBoxes: [],
          playerWorldChanges: {
            discoveredZones: ['Central Plaza (Main City)'],
            tutorialCompleted: false,
            ownedFarmPlots: [],
          },
          lastSavedAt: new Date().toISOString(),
        },
      },
    });
    assertEqual(commitBlocked.ok, false, 'documents:commit blocks Prod project/DB in staging');
    assertEqual(commitBlocked.code, 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN', 'Commit returns project forbidden');

    const saBlocked = resolveServiceAccountCredentials({
      APP_ENV: 'staging',
      FIREBASE_PROJECT_ID: STAGING_TEST_FIREBASE_PROJECT_ID,
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
        project_id: PRODUCTION_FIREBASE_PROJECT_ID,
        client_email: 'sa@intrepid-cyclist-mbvhw.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSj\n-----END PRIVATE KEY-----',
      }),
    });
    assertEqual(saBlocked, null, 'Staging must reject Production Service Account JSON');
    assertEqual(outboundCalls, 0, 'All blocked staging Firestore paths execute 0 outbound HTTP requests');
    passed++;
  }

  // 13. Fail-Closed Backend Endpoints & Cross-Project Token Rejection in Staging
  {
    const misconfigured = createStagingHarness({
      firebaseProjectId: PRODUCTION_FIREBASE_PROJECT_ID,
      allowedEmails: 'randomcity.staging.test@gmail.com',
    });

    const loadRes = await misconfigured.stagingFetch('/api/player/load', {
      headers: { Authorization: 'Bearer tok_test_email' },
    });
    assertEqual(loadRes.status, 503, 'Misconfigured Staging /api/player/load fails closed (503)');
    assertEqual((await loadRes.json()).code, 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN', 'Rejects Prod project');

    const initRes = await misconfigured.stagingFetch('/api/player/init', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_test_email', 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: 'uid_test_1', playerName: 'Tester', gender: 'male' }),
    });
    assertEqual(initRes.status, 503, 'Misconfigured Staging /api/player/init fails closed (503)');

    const wsPair = createMockWebSocketPair();
    await (misconfigured.room as any).handleClientMessage(wsPair.socket, {
      type: 'c:auth_join',
      payload: {
        idToken: 'tok_test_email',
        profile: { name: 'Tester', gender: 'male', positionX: 30, positionY: 30 },
      },
    });
    assertEqual(wsPair.getClosed()?.code, 4003, 'Misconfigured Staging WS closes connection with 4003');
    assertEqual(misconfigured.firestoreCalls.length, 0, '0 Firestore calls when Staging fails closed');

    // Also verify real JWT claim issuer/audience isolation: Prod token rejected when verified against Staging projectId
    const b64 = (obj: unknown) =>
      Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const fakeProdJwt = `${b64({ alg: 'RS256', kid: 'nonexistent-kid-check' })}.${b64({
      iss: `https://securetoken.google.com/${PRODUCTION_FIREBASE_PROJECT_ID}`,
      aud: PRODUCTION_FIREBASE_PROJECT_ID,
      sub: 'uid_friend_prod',
      iat: now - 30,
      auth_time: now - 30,
      exp: now + 3600,
    })}.fakesig`;
    const prodTokenVsStaging = await verifyFirebaseIdToken(fakeProdJwt, STAGING_TEST_FIREBASE_PROJECT_ID);
    assertEqual(prodTokenVsStaging.valid, false, 'Production token fails verification against Staging Project ID');
    assert(
      String(prodTokenVsStaging.error || '').includes(STAGING_TEST_FIREBASE_PROJECT_ID),
      'Token verifier strictly enforces Staging Project ID issuer/audience'
    );

    const serverTargetCheck = resolveIsolatedServerFirebaseTarget({
      APP_ENV: 'staging',
      FIREBASE_PROJECT_ID: 'REPLACE_WITH_STAGING_FIREBASE_PROJECT_ID',
    });
    assertEqual(serverTargetCheck.ok, false, 'Placeholder Staging Project ID fails closed');

    const opCheck = assertIsolatedFirestoreOperation({
      appEnv: 'staging',
      projectId: STAGING_TEST_FIREBASE_PROJECT_ID,
      databaseId: '(default)',
    });
    assertEqual(opCheck.ok, true, 'Isolated Staging Firebase Project + (default) DB passes guard cleanly');
    passed++;
  }

  // 14. Step 38C.10 Staging First Deployment Fail-Safe Build Guard
  {
    const validStagingBuildVars: Record<string, string> = {
      VITE_APP_ENV: 'staging',
      VITE_DO_SAVE_CUTOVER_ENABLED: 'true',
      VITE_WS_URL: EXPECTED_STAGING_WS_URL,
      VITE_FIREBASE_API_KEY: 'AIzaSyStagingOnlyMockApiKey123456',
      VITE_FIREBASE_AUTH_DOMAIN: 'random-city-staging.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'random-city-staging',
      VITE_FIREBASE_APP_ID: '1:999999999999:web:abcdef1234567890',
      VITE_FIREBASE_STORAGE_BUCKET: 'random-city-staging.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '999999999999',
      VITE_FIREBASE_DATABASE_ID: '(default)',
    };

    // 14a. All 10 VITE_* missing -> fail immediately & list every missing variable
    const missingAll = validateStagingBuildEnv({}, prodAppletConfig);
    assert(missingAll.ok === false, 'Empty VITE_* env must fail staging build');
    assertEqual(missingAll.code, 'MISSING_STAGING_BUILD_VARS', 'Reports MISSING_STAGING_BUILD_VARS');
    for (const reqKey of REQUIRED_STAGING_VITE_VARS) {
      assert(
        missingAll.missingVars.includes(reqKey) && missingAll.error.includes(reqKey),
        `Missing var list must explicitly name ${reqKey}`
      );
    }

    // 14b. VITE_APP_ENV=production -> fail immediately
    const wrongAppEnv = validateStagingBuildEnv(
      { ...validStagingBuildVars, VITE_APP_ENV: 'production' },
      prodAppletConfig
    );
    assert(wrongAppEnv.ok === false, 'VITE_APP_ENV=production must fail staging build');
    assertEqual(wrongAppEnv.code, 'INVALID_STAGING_APP_ENV', 'Reports INVALID_STAGING_APP_ENV');

    // 14c. Production Firebase Project ID -> fail immediately
    const prodFbId = validateStagingBuildEnv(
      { ...validStagingBuildVars, VITE_FIREBASE_PROJECT_ID: PRODUCTION_FIREBASE_PROJECT_ID },
      prodAppletConfig
    );
    assert(prodFbId.ok === false, 'Production Firebase Project ID must fail staging build');
    assertEqual(
      prodFbId.code,
      'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
      'Reports STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN'
    );

    // 14d. Non-staging / Production Worker WS URL -> fail immediately
    const prodWsUrl = validateStagingBuildEnv(
      {
        ...validStagingBuildVars,
        VITE_WS_URL: 'wss://random-city-multiplayer.pikadotoo124.workers.dev/ws',
      },
      prodAppletConfig
    );
    assert(prodWsUrl.ok === false, 'Production Worker WS URL must fail staging build');
    assertEqual(
      prodWsUrl.code,
      'NON_STAGING_WS_URL_FORBIDDEN',
      'Reports NON_STAGING_WS_URL_FORBIDDEN'
    );

    // 14e. Vite MODE=staging without VITE_APP_ENV never falls back to firebase-applet-config.json
    const modeStagingNoEnv = resolveClientFirebaseConfig({ MODE: 'staging' }, prodAppletConfig);
    assertEqual(
      modeStagingNoEnv.ok,
      false,
      'MODE=staging without VITE_APP_ENV must never fall back to Production config'
    );

    // 14f. wrangler.staging.jsonc & cf:deploy:staging script check
    const wranglerCheck = validateStagingWranglerAndScripts(process.cwd());
    assertEqual(wranglerCheck.ok, true, 'wrangler.staging.jsonc & cf:deploy:staging check passes');

    // 14g. Valid Staging variables pass cleanly (and fail if .env.staging absent & processEnv empty)
    const validRes = validateStagingBuildEnv(validStagingBuildVars, prodAppletConfig);
    assertEqual(validRes.ok, true, 'All 10 valid Staging VITE_* vars pass build guard');

    let missingDirThrew = false;
    try {
      assertStagingBuildSafe({
        rootDir: process.cwd(),
        envDir: path.join(process.cwd(), 'nonexistent-staging-env-dir'),
        processEnv: {},
        prodConfig: prodAppletConfig,
      });
    } catch (err: any) {
      missingDirThrew = String(err?.message || '').includes('VITE_FIREBASE_PROJECT_ID');
    }
    assert(missingDirThrew, 'Missing .env.staging + empty processEnv throws with missing var names');

    // 14h. Real CLI subprocess check on stagingBuildGuard.ts
    const tsxBin = path.resolve(process.cwd(), 'node_modules/.bin/tsx');
    const guardScript = path.resolve(process.cwd(), 'server/save/stagingBuildGuard.ts');
    let cliProdEnvFailed = false;
    try {
      execFileSync(tsxBin, [guardScript], {
        cwd: process.cwd(),
        env: { ...process.env, VITE_APP_ENV: 'production' },
        stdio: 'pipe',
      });
    } catch {
      cliProdEnvFailed = true;
    }
    assert(cliProdEnvFailed, 'CLI stagingBuildGuard exits non-zero when VITE_APP_ENV=production');

    // 14i. Real CLI subprocess fails closed on Production Firebase Project ID & Production Database ID
    const prodDbEnv = validateStagingBuildEnv(
      { ...validStagingBuildVars, VITE_FIREBASE_DATABASE_ID: PRODUCTION_FIREBASE_DATABASE_ID },
      prodAppletConfig
    );
    assert(prodDbEnv.ok === false, 'Production Database ID must fail staging build guard');
    assertEqual(prodDbEnv.code, 'INVALID_STAGING_DATABASE_ID', 'Reports INVALID_STAGING_DATABASE_ID');

    let cliProdFbFailed = false;
    try {
      execFileSync(tsxBin, [guardScript], {
        cwd: process.cwd(),
        env: { ...process.env, VITE_FIREBASE_PROJECT_ID: PRODUCTION_FIREBASE_PROJECT_ID },
        stdio: 'pipe',
      });
    } catch {
      cliProdFbFailed = true;
    }
    assert(cliProdFbFailed, 'CLI stagingBuildGuard exits non-zero on Production Firebase Project ID');

    let cliProdDbFailed = false;
    try {
      execFileSync(tsxBin, [guardScript], {
        cwd: process.cwd(),
        env: { ...process.env, VITE_FIREBASE_DATABASE_ID: PRODUCTION_FIREBASE_DATABASE_ID },
        stdio: 'pipe',
      });
    } catch {
      cliProdDbFailed = true;
    }
    assert(cliProdDbFailed, 'CLI stagingBuildGuard exits non-zero on Production Database ID');

    const cliOkOutput = execFileSync(tsxBin, [guardScript], {
      cwd: process.cwd(),
      env: process.env,
      encoding: 'utf8',
    });
    assert(
      cliOkOutput.includes('[Staging Build Fail-Safe] OK'),
      'CLI stagingBuildGuard passes cleanly with valid .env.staging'
    );

    passed++;
  }

  // 15. Step 53 Official Account Separation & Production/Staging Isolation Check
  {
    const prodWranglerRaw = fs.readFileSync(path.resolve(process.cwd(), 'wrangler.jsonc'), 'utf8');
    const stagingWranglerRaw = fs.readFileSync(
      path.resolve(process.cwd(), 'wrangler.staging.jsonc'),
      'utf8'
    );
    const prodWrangler = JSON.parse(prodWranglerRaw);
    const stagingWrangler = JSON.parse(stagingWranglerRaw);

    assertEqual(prodWrangler.name, 'random-city-multiplayer', 'Production wrangler targets prod worker');
    assertEqual(
      stagingWrangler.name,
      'random-city-multiplayer-staging',
      'Staging wrangler targets staging worker'
    );
    assert(
      !prodWranglerRaw.includes('nyanlinnhtet124@gmail.com'),
      'Staging test email must NEVER appear in Production wrangler.jsonc'
    );
    assert(
      !prodWranglerRaw.includes('STAGING_ALLOWED_TEST_'),
      'Staging allowlist vars must NEVER appear in Production wrangler.jsonc'
    );
    assertEqual(
      prodWrangler.vars?.FIREBASE_PROJECT_ID,
      PRODUCTION_FIREBASE_PROJECT_ID,
      'Production wrangler stays on Production Firebase Project'
    );
    assertEqual(
      stagingWrangler.vars?.FIREBASE_PROJECT_ID,
      'random-city-staging',
      'Staging wrangler stays isolated on random-city-staging'
    );
    assert(
      stagingWrangler.vars?.FIREBASE_PROJECT_ID !== PRODUCTION_FIREBASE_PROJECT_ID,
      'Staging Firebase Project ID must differ from Production'
    );

    // Production env ignores Staging allowlist and allows normal verified Google accounts
    const prodEnv = {
      APP_ENV: 'production',
      FIREBASE_PROJECT_ID: PRODUCTION_FIREBASE_PROJECT_ID,
    };
    const officialUserAccess = checkStagingAccess({
      env: prodEnv,
      uid: 'uid_official_1',
      email: 'official.friend@gmail.com',
      emailVerified: true,
    });
    assertEqual(officialUserAccess.allowed, true, 'Normal verified user allowed in Production');
    assertEqual(officialUserAccess.isStaging, false, 'Production env is not staging');

    // Staging test account has ZERO owner/admin privileges in Production
    const nowSec = Math.floor(Date.now() / 1000);
    assertEqual(
      isVerifiedOwnerClaims({
        uid: 'uid_staging_tester',
        email: 'nyanlinnhtet124@gmail.com',
        email_verified: true,
        iss: `https://securetoken.google.com/${PRODUCTION_FIREBASE_PROJECT_ID}`,
        aud: PRODUCTION_FIREBASE_PROJECT_ID,
        sub: 'uid_staging_tester',
        auth_time: nowSec - 60,
        iat: nowSec - 60,
        exp: nowSec + 3600,
      }),
      false,
      'Staging test email has zero admin/owner privileges in Production'
    );
    assertEqual(
      isVerifiedOwnerClaims({
        uid: 'uid_owner',
        email: 'pikadotoo124@gmail.com',
        email_verified: true,
        iss: `https://securetoken.google.com/${PRODUCTION_FIREBASE_PROJECT_ID}`,
        aud: PRODUCTION_FIREBASE_PROJECT_ID,
        sub: 'uid_owner',
        auth_time: nowSec - 60,
        iat: nowSec - 60,
        exp: nowSec + 3600,
      }),
      true,
      'Official owner verified strictly by pikadotoo124@gmail.com + email_verified'
    );

    // Staging env blocks Production Owner and restricts to Staging allowlist
    const ownerInStaging = checkStagingAccess({
      env: stagingWrangler.vars,
      uid: 'uid_owner',
      email: 'pikadotoo124@gmail.com',
      emailVerified: true,
    });
    assertEqual(ownerInStaging.allowed, false, 'Production Owner blocked in Staging');
    assertEqual(ownerInStaging.code, 'STAGING_OWNER_BLOCKED', 'Returns STAGING_OWNER_BLOCKED');

    const testerInStaging = checkStagingAccess({
      env: stagingWrangler.vars,
      uid: 'uid_staging_tester',
      email: 'nyanlinnhtet124@gmail.com',
      emailVerified: true,
    });
    assertEqual(testerInStaging.allowed, true, 'Staging tester allowed in Staging');

    passed++;
  }

  console.log(`ALL STEP 38C / 38C.1 STAGING ISOLATION TESTS PASSED (${passed}/${passed})`);
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('STEP 38C TEST FAILED:', err);
    process.exit(1);
  });
