/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import productionAppletConfig from '../../firebase-applet-config.json';
import {
  ClientFirebaseConfigShape,
  PRODUCTION_FIREBASE_DATABASE_ID,
  PRODUCTION_FIREBASE_PROJECT_ID,
  isUnconfiguredFirebasePlaceholder,
  resolveClientFirebaseConfig,
} from './stagingIsolation';

export const REQUIRED_STAGING_VITE_VARS = [
  'VITE_APP_ENV',
  'VITE_DO_SAVE_CUTOVER_ENABLED',
  'VITE_WS_URL',
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_DATABASE_ID',
] as const;

export const EXPECTED_STAGING_APP_ENV = 'staging';
export const EXPECTED_STAGING_FIREBASE_PROJECT_ID = 'random-city-staging';
export const EXPECTED_STAGING_FIREBASE_AUTH_DOMAIN = 'random-city-staging.firebaseapp.com';
export const EXPECTED_STAGING_FIREBASE_DATABASE_ID = '(default)';
export const EXPECTED_STAGING_WS_URL =
  'wss://random-city-multiplayer-staging.pikadotoo124.workers.dev/ws';
export const EXPECTED_STAGING_WORKER_HOST =
  'random-city-multiplayer-staging.pikadotoo124.workers.dev';
export const EXPECTED_STAGING_WORKER_NAME = 'random-city-multiplayer-staging';

export type StagingEnvValidationResult =
  | {
      ok: true;
      env: Record<string, string>;
      summary: {
        appEnv: string;
        firebaseProjectId: string;
        firebaseDatabaseId: string;
        wsUrl: string;
      };
    }
  | {
      ok: false;
      code: string;
      missingVars: string[];
      error: string;
    };

export type StagingBuildGuardResult =
  | {
      ok: true;
      env: Record<string, string>;
      summary: {
        appEnv: string;
        firebaseProjectId: string;
        firebaseDatabaseId: string;
        wsUrl: string;
        workerName: string;
      };
    }
  | {
      ok: false;
      code: string;
      missingVars: string[];
      error: string;
    };

/**
 * Loads Staging Vite build environment variables using Vite `--mode staging` precedence
 * (`.env.staging` -> `.env.staging.local` -> `process.env`), while NEVER reading `.env` or `.env.production`.
 */
export function loadStagingViteEnvFromDisk(
  envDir: string,
  processEnv: Record<string, string | undefined> = process.env
): Record<string, string> {
  const merged: Record<string, string> = {};

  for (const filename of ['.env.staging', '.env.staging.local']) {
    const filePath = path.join(envDir, filename);
    if (fs.existsSync(filePath)) {
      const parsed = dotenv.parse(fs.readFileSync(filePath, 'utf8'));
      for (const [key, value] of Object.entries(parsed)) {
        merged[key] = value;
      }
    }
  }

  for (const [key, value] of Object.entries(processEnv)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }

  return merged;
}

export function validateStagingBuildEnv(
  envMap: Record<string, string | undefined>,
  prodConfig: ClientFirebaseConfigShape = productionAppletConfig
): StagingEnvValidationResult {
  const missingVars: string[] = [];

  for (const key of REQUIRED_STAGING_VITE_VARS) {
    const raw = envMap[key];
    if (typeof raw !== 'string' || !raw.trim() || isUnconfiguredFirebasePlaceholder(raw)) {
      missingVars.push(key);
    }
  }

  if (missingVars.length > 0) {
    return {
      ok: false,
      code: 'MISSING_STAGING_BUILD_VARS',
      missingVars,
      error:
        `[Staging Build Fail-Safe] Missing required Staging VITE_* environment variables (${missingVars.length}/10): ${missingVars.join(', ')}. ` +
        'Configure all 10 Staging Build Variables in Cloudflare Workers Builds or .env.staging before running build:staging.',
    };
  }

  const appEnv = envMap.VITE_APP_ENV!.trim();
  if (appEnv !== EXPECTED_STAGING_APP_ENV) {
    return {
      ok: false,
      code: 'INVALID_STAGING_APP_ENV',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_APP_ENV must be "${EXPECTED_STAGING_APP_ENV}", received "${appEnv}". Refusing to build Staging bundle.`,
    };
  }

  const doCutover = envMap.VITE_DO_SAVE_CUTOVER_ENABLED!.trim().toLowerCase();
  if (doCutover !== 'true') {
    return {
      ok: false,
      code: 'INVALID_STAGING_CUTOVER_FLAG',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_DO_SAVE_CUTOVER_ENABLED must be "true" for Staging DO Primary builds, received "${envMap.VITE_DO_SAVE_CUTOVER_ENABLED}".`,
    };
  }

  const firebaseProjectId = envMap.VITE_FIREBASE_PROJECT_ID!.trim();
  if (firebaseProjectId === PRODUCTION_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      code: 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
      missingVars: [],
      error: `[Staging Build Fail-Safe] Production Firebase Project ID (${PRODUCTION_FIREBASE_PROJECT_ID}) is forbidden in Staging builds!`,
    };
  }
  if (firebaseProjectId !== EXPECTED_STAGING_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      code: 'INVALID_STAGING_FIREBASE_PROJECT_ID',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_FIREBASE_PROJECT_ID must be "${EXPECTED_STAGING_FIREBASE_PROJECT_ID}", received "${firebaseProjectId}".`,
    };
  }

  const authDomain = envMap.VITE_FIREBASE_AUTH_DOMAIN!.trim();
  if (authDomain !== EXPECTED_STAGING_FIREBASE_AUTH_DOMAIN) {
    return {
      ok: false,
      code: 'INVALID_STAGING_AUTH_DOMAIN',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_FIREBASE_AUTH_DOMAIN must be "${EXPECTED_STAGING_FIREBASE_AUTH_DOMAIN}", received "${authDomain}".`,
    };
  }

  const databaseId = envMap.VITE_FIREBASE_DATABASE_ID!.trim();
  if (databaseId === PRODUCTION_FIREBASE_DATABASE_ID || databaseId !== EXPECTED_STAGING_FIREBASE_DATABASE_ID) {
    return {
      ok: false,
      code: 'INVALID_STAGING_DATABASE_ID',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_FIREBASE_DATABASE_ID must be "${EXPECTED_STAGING_FIREBASE_DATABASE_ID}", received "${databaseId}".`,
    };
  }

  const wsUrlRaw = envMap.VITE_WS_URL!.trim();
  let parsedWsUrl: URL;
  try {
    parsedWsUrl = new URL(wsUrlRaw);
  } catch {
    return {
      ok: false,
      code: 'INVALID_STAGING_WS_URL',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_WS_URL is not a valid URL: "${wsUrlRaw}". Expected "${EXPECTED_STAGING_WS_URL}".`,
    };
  }

  if (
    parsedWsUrl.protocol !== 'wss:' ||
    parsedWsUrl.hostname.toLowerCase() !== EXPECTED_STAGING_WORKER_HOST ||
    parsedWsUrl.pathname !== '/ws'
  ) {
    return {
      ok: false,
      code: 'NON_STAGING_WS_URL_FORBIDDEN',
      missingVars: [],
      error: `[Staging Build Fail-Safe] VITE_WS_URL must target Staging Worker "${EXPECTED_STAGING_WS_URL}", received "${wsUrlRaw}". Production or unknown Worker URLs are forbidden.`,
    };
  }

  // Re-verify through client isolation resolver so fallback to firebase-applet-config.json is mathematically impossible
  const clientConfigCheck = resolveClientFirebaseConfig(
    {
      ...envMap,
      MODE: 'staging',
    },
    prodConfig
  );
  if (!clientConfigCheck.ok || !clientConfigCheck.isStaging) {
    return {
      ok: false,
      code: !clientConfigCheck.ok ? clientConfigCheck.code : 'STAGING_CLIENT_ISOLATION_FAILED',
      missingVars: [],
      error: !clientConfigCheck.ok
        ? `[Staging Build Fail-Safe] ${clientConfigCheck.error}`
        : '[Staging Build Fail-Safe] Client Firebase config failed Staging isolation check.',
    };
  }

  if (clientConfigCheck.config.projectId !== EXPECTED_STAGING_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      code: 'STAGING_CLIENT_ISOLATION_FAILED',
      missingVars: [],
      error: '[Staging Build Fail-Safe] Resolved client Firebase config does not match random-city-staging.',
    };
  }

  const normalizedEnv: Record<string, string> = {};
  for (const key of REQUIRED_STAGING_VITE_VARS) {
    normalizedEnv[key] = envMap[key]!.trim();
  }

  return {
    ok: true,
    env: normalizedEnv,
    summary: {
      appEnv,
      firebaseProjectId,
      firebaseDatabaseId: databaseId,
      wsUrl: wsUrlRaw,
    },
  };
}

export function validateStagingWranglerAndScripts(rootDir: string):
  | { ok: true; workerName: string }
  | { ok: false; code: string; error: string } {
  const wranglerStagingPath = path.join(rootDir, 'wrangler.staging.jsonc');
  if (!fs.existsSync(wranglerStagingPath)) {
    return {
      ok: false,
      code: 'MISSING_WRANGLER_STAGING_CONFIG',
      error: '[Staging Build Fail-Safe] wrangler.staging.jsonc is missing; refusing to deploy without isolated Staging config.',
    };
  }

  let stagingConfig: any;
  try {
    stagingConfig = JSON.parse(fs.readFileSync(wranglerStagingPath, 'utf8'));
  } catch (err: any) {
    return {
      ok: false,
      code: 'INVALID_WRANGLER_STAGING_CONFIG',
      error: `[Staging Build Fail-Safe] Failed to parse wrangler.staging.jsonc: ${err?.message || err}`,
    };
  }

  if (stagingConfig?.name !== EXPECTED_STAGING_WORKER_NAME) {
    return {
      ok: false,
      code: 'INVALID_STAGING_WORKER_NAME',
      error: `[Staging Build Fail-Safe] wrangler.staging.jsonc "name" must be "${EXPECTED_STAGING_WORKER_NAME}", found "${stagingConfig?.name}".`,
    };
  }
  if (stagingConfig?.main !== 'server/cloudflare/worker.staging.ts') {
    return {
      ok: false,
      code: 'INVALID_STAGING_WORKER_ENTRYPOINT',
      error: `[Staging Build Fail-Safe] wrangler.staging.jsonc "main" must be "server/cloudflare/worker.staging.ts".`,
    };
  }
  if (stagingConfig?.assets?.directory !== './dist-staging') {
    return {
      ok: false,
      code: 'INVALID_STAGING_ASSETS_DIR',
      error: `[Staging Build Fail-Safe] wrangler.staging.jsonc "assets.directory" must be "./dist-staging".`,
    };
  }
  if (stagingConfig?.routes || stagingConfig?.route) {
    return {
      ok: false,
      code: 'STAGING_CUSTOM_ROUTES_FORBIDDEN',
      error: '[Staging Build Fail-Safe] wrangler.staging.jsonc must not attach custom production routes.',
    };
  }
  if (stagingConfig?.vars?.APP_ENV !== 'staging') {
    return {
      ok: false,
      code: 'INVALID_WRANGLER_STAGING_APP_ENV',
      error: '[Staging Build Fail-Safe] wrangler.staging.jsonc vars.APP_ENV must be "staging".',
    };
  }
  if (stagingConfig?.vars?.DO_SAVE_CUTOVER_MODE !== 'do_primary') {
    return {
      ok: false,
      code: 'INVALID_WRANGLER_STAGING_CUTOVER',
      error: '[Staging Build Fail-Safe] wrangler.staging.jsonc vars.DO_SAVE_CUTOVER_MODE must be "do_primary".',
    };
  }
  if (stagingConfig?.vars?.FIREBASE_PROJECT_ID !== EXPECTED_STAGING_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      code: 'INVALID_WRANGLER_STAGING_FIREBASE_PROJECT',
      error: `[Staging Build Fail-Safe] wrangler.staging.jsonc vars.FIREBASE_PROJECT_ID must be "${EXPECTED_STAGING_FIREBASE_PROJECT_ID}".`,
    };
  }
  if (stagingConfig?.vars?.FIREBASE_DATABASE_ID !== EXPECTED_STAGING_FIREBASE_DATABASE_ID) {
    return {
      ok: false,
      code: 'INVALID_WRANGLER_STAGING_DATABASE',
      error: `[Staging Build Fail-Safe] wrangler.staging.jsonc vars.FIREBASE_DATABASE_ID must be "${EXPECTED_STAGING_FIREBASE_DATABASE_ID}".`,
    };
  }
  const allowedEmailsRaw = String(stagingConfig?.vars?.STAGING_ALLOWED_TEST_EMAILS || '').toLowerCase();
  if (allowedEmailsRaw.includes('pikadotoo124@gmail.com')) {
    return {
      ok: false,
      code: 'STAGING_OWNER_EMAIL_IN_ALLOWLIST_FORBIDDEN',
      error: '[Staging Build Fail-Safe] Production Owner email cannot appear in wrangler.staging.jsonc STAGING_ALLOWED_TEST_EMAILS.',
    };
  }

  const binding = stagingConfig?.durable_objects?.bindings?.[0];
  if (binding?.name !== 'GAME_ROOM_STAGING' || binding?.class_name !== 'GameRoomStagingDO' || binding?.script_name) {
    return {
      ok: false,
      code: 'INVALID_WRANGLER_STAGING_DO_BINDING',
      error: '[Staging Build Fail-Safe] wrangler.staging.jsonc must bind GAME_ROOM_STAGING -> GameRoomStagingDO with no cross-worker script_name.',
    };
  }

  const packageJsonPath = path.join(rootDir, 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const deployStagingScript = String(pkg?.scripts?.['cf:deploy:staging'] || '');
    if (!deployStagingScript.includes('wrangler deploy --config wrangler.staging.jsonc')) {
      return {
        ok: false,
        code: 'INVALID_CF_DEPLOY_STAGING_SCRIPT',
        error:
          '[Staging Build Fail-Safe] package.json "cf:deploy:staging" must explicitly invoke "wrangler deploy --config wrangler.staging.jsonc" so Production wrangler.jsonc can never be used.',
      };
    }
  }

  return {
    ok: true,
    workerName: EXPECTED_STAGING_WORKER_NAME,
  };
}

export function assertStagingBuildSafe(options?: {
  rootDir?: string;
  envDir?: string;
  processEnv?: Record<string, string | undefined>;
  prodConfig?: ClientFirebaseConfigShape;
}): StagingBuildGuardResult {
  const rootDir = options?.rootDir || process.cwd();
  const envDir = options?.envDir || rootDir;
  const processEnv = options?.processEnv || process.env;

  const wranglerCheck = validateStagingWranglerAndScripts(rootDir);
  if (!wranglerCheck.ok) {
    throw new Error(wranglerCheck.error);
  }

  const mergedEnv = loadStagingViteEnvFromDisk(envDir, processEnv);
  const envCheck = validateStagingBuildEnv(mergedEnv, options?.prodConfig);
  if (!envCheck.ok) {
    throw new Error(envCheck.error);
  }

  return {
    ok: true,
    env: envCheck.env,
    summary: {
      ...envCheck.summary,
      workerName: wranglerCheck.workerName,
    },
  };
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  try {
    const res = assertStagingBuildSafe();
    if (res.ok) {
      console.log(
        `[Staging Build Fail-Safe] OK — appEnv=${res.summary.appEnv}, firebaseProject=${res.summary.firebaseProjectId}, db=${res.summary.firebaseDatabaseId}, worker=${res.summary.workerName}, ws=${res.summary.wsUrl}`
      );
    }
  } catch (err: any) {
    console.error(err?.message || String(err));
    process.exit(1);
  }
}
