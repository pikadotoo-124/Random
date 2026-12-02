/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PROJECT_OWNER_EMAIL } from '../admin/adminService';

export type AppEnvironment = 'production' | 'staging';

export interface StagingAccessResult {
  allowed: boolean;
  isStaging: boolean;
  statusCode: number;
  code?:
    | 'STAGING_OWNER_BLOCKED'
    | 'STAGING_TEST_ACCOUNT_REQUIRED'
    | 'STAGING_ACCOUNT_NOT_ALLOWED';
  error?: string;
}

/**
 * Resolves runtime environment (`staging` vs `production`).
 * Defaults strictly to `production` when unset so live production behavior is never altered.
 */
export function resolveAppEnvironment(
  env?: Record<string, unknown> | null
): AppEnvironment {
  const raw =
    typeof env?.APP_ENV === 'string'
      ? env.APP_ENV
      : typeof process !== 'undefined' && typeof process.env?.APP_ENV === 'string'
      ? process.env.APP_ENV
      : '';
  return raw.trim().toLowerCase() === 'staging' ? 'staging' : 'production';
}

export function parseAllowlistCsv(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[\s,;]+/)) {
    const cleaned = part.trim();
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

/**
 * Enforces strict Test Account Isolation when `APP_ENV === 'staging'`.
 * - In `production`: always allows verified Firebase users (zero impact on Owner/friends).
 * - In `staging`:
 *   1. Hard-blocks Production Owner (`pikadotoo124@gmail.com`) at all times.
 *   2. Fail-closed if neither `STAGING_ALLOWED_TEST_UIDS` nor `STAGING_ALLOWED_TEST_EMAILS` is configured.
 *   3. Permits ONLY UIDs in `STAGING_ALLOWED_TEST_UIDS` or verified emails (`email_verified === true`)
 *      in `STAGING_ALLOWED_TEST_EMAILS`.
 */
export function checkStagingAccess(params: {
  env?: Record<string, unknown> | null;
  uid: string | null | undefined;
  email?: string | null;
  emailVerified?: boolean;
}): StagingAccessResult {
  const appEnv = resolveAppEnvironment(params.env);
  if (appEnv !== 'staging') {
    return {
      allowed: true,
      isStaging: false,
      statusCode: 200,
    };
  }

  const uid = typeof params.uid === 'string' ? params.uid.trim() : '';
  const normalizedEmail =
    typeof params.email === 'string' ? params.email.toLowerCase().trim() : '';

  if (normalizedEmail === PROJECT_OWNER_EMAIL) {
    return {
      allowed: false,
      isStaging: true,
      statusCode: 403,
      code: 'STAGING_OWNER_BLOCKED',
      error:
        'Staging environment blocks the Production Owner account to protect live player data. Sign in with an isolated Test Gmail account.',
    };
  }

  const rawAllowedUids =
    typeof params.env?.STAGING_ALLOWED_TEST_UIDS === 'string'
      ? params.env.STAGING_ALLOWED_TEST_UIDS
      : typeof process !== 'undefined' && typeof process.env?.STAGING_ALLOWED_TEST_UIDS === 'string'
      ? process.env.STAGING_ALLOWED_TEST_UIDS
      : '';

  const rawAllowedEmails =
    typeof params.env?.STAGING_ALLOWED_TEST_EMAILS === 'string'
      ? params.env.STAGING_ALLOWED_TEST_EMAILS
      : typeof process !== 'undefined' && typeof process.env?.STAGING_ALLOWED_TEST_EMAILS === 'string'
      ? process.env.STAGING_ALLOWED_TEST_EMAILS
      : '';

  const allowedUids = new Set(parseAllowlistCsv(rawAllowedUids));
  const allowedEmails = new Set(
    parseAllowlistCsv(rawAllowedEmails).map((e) => e.toLowerCase())
  );

  // Never allow Owner email even if someone accidentally put it into STAGING_ALLOWED_TEST_EMAILS
  allowedEmails.delete(PROJECT_OWNER_EMAIL);

  if (allowedUids.size === 0 && allowedEmails.size === 0) {
    return {
      allowed: false,
      isStaging: true,
      statusCode: 403,
      code: 'STAGING_TEST_ACCOUNT_REQUIRED',
      error:
        'Staging test account allowlist is empty. Configure STAGING_ALLOWED_TEST_UIDS or STAGING_ALLOWED_TEST_EMAILS before testing.',
    };
  }

  if (uid && allowedUids.has(uid)) {
    return {
      allowed: true,
      isStaging: true,
      statusCode: 200,
    };
  }

  if (params.emailVerified === true && normalizedEmail && allowedEmails.has(normalizedEmail)) {
    return {
      allowed: true,
      isStaging: true,
      statusCode: 200,
    };
  }

  return {
    allowed: false,
    isStaging: true,
    statusCode: 403,
    code: 'STAGING_ACCOUNT_NOT_ALLOWED',
    error:
      'Access denied in Staging: only approved Test Accounts are permitted so live player data stays isolated.',
  };
}

export const PRODUCTION_FIREBASE_PROJECT_ID = 'intrepid-cyclist-mbvhw';
export const PRODUCTION_FIREBASE_DATABASE_ID =
  'ai-studio-randomcity-5937d77e-b2d8-41e1-a0e0-e3c9da9af426';
export const PRODUCTION_FIREBASE_AUTH_DOMAIN = 'intrepid-cyclist-mbvhw.firebaseapp.com';

export type FirebaseIsolationErrorCode =
  | 'STAGING_FIREBASE_NOT_CONFIGURED'
  | 'STAGING_CLIENT_FIREBASE_NOT_CONFIGURED'
  | 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN'
  | 'STAGING_PROD_FIREBASE_DATABASE_FORBIDDEN'
  | 'STAGING_PROD_AUTH_DOMAIN_FORBIDDEN'
  | 'STAGING_PROD_CLIENT_CONFIG_FORBIDDEN';

export function isUnconfiguredFirebasePlaceholder(value: unknown): boolean {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const upper = trimmed.toUpperCase();
  return (
    upper.startsWith('REPLACE_WITH_') ||
    upper.startsWith('YOUR_') ||
    upper.startsWith('MY_') ||
    upper.includes('PLACEHOLDER') ||
    upper === 'UNCONFIGURED' ||
    upper === 'CHANGEME'
  );
}

export type ServerFirebaseTargetResult =
  | {
      ok: true;
      isStaging: boolean;
      projectId: string;
      databaseId: string;
    }
  | {
      ok: false;
      isStaging: true;
      statusCode: 503;
      code: FirebaseIsolationErrorCode;
      error: string;
    };

/**
 * Resolves the authoritative Firebase Project ID and Firestore Database ID for backend code.
 * - In `production`: preserves existing Production config/fallbacks untouched.
 * - In `staging`: NEVER falls back to Production IDs or `firebase-applet-config.json`.
 *   Fails closed if unconfigured, placeholder, or pointing to Production Project/Database.
 *   Defaults `FIREBASE_DATABASE_ID` to `(default)` (Firebase Spark Free Plan default DB).
 */
export function resolveIsolatedServerFirebaseTarget(
  env?: Record<string, unknown> | null,
  prodFallback?: { projectId?: string; databaseId?: string }
): ServerFirebaseTargetResult {
  const appEnv = resolveAppEnvironment(env);
  const readKey = (key: string): string => {
    const direct = env?.[key];
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    if (typeof process !== 'undefined' && typeof process.env?.[key] === 'string') {
      const pVal = process.env[key]!.trim();
      if (pVal) return pVal;
    }
    return '';
  };

  if (appEnv !== 'staging') {
    const projectId =
      readKey('FIREBASE_PROJECT_ID') ||
      prodFallback?.projectId?.trim() ||
      PRODUCTION_FIREBASE_PROJECT_ID;
    const databaseId =
      readKey('FIREBASE_DATABASE_ID') ||
      prodFallback?.databaseId?.trim() ||
      '(default)';
    return {
      ok: true,
      isStaging: false,
      projectId,
      databaseId,
    };
  }

  const projectId = readKey('FIREBASE_PROJECT_ID');
  const rawDatabaseId = readKey('FIREBASE_DATABASE_ID');
  const databaseId = rawDatabaseId || '(default)';

  if (isUnconfiguredFirebasePlaceholder(projectId)) {
    return {
      ok: false,
      isStaging: true,
      statusCode: 503,
      code: 'STAGING_FIREBASE_NOT_CONFIGURED',
      error:
        'Staging FIREBASE_PROJECT_ID is not configured. Create a separate Spark Free Firebase project and set FIREBASE_PROJECT_ID for staging.',
    };
  }

  if (projectId === PRODUCTION_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      isStaging: true,
      statusCode: 503,
      code: 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
      error:
        'Staging cannot use Production Firebase Project ID (intrepid-cyclist-mbvhw). Configure a separate Staging Firebase project.',
    };
  }

  if (databaseId === PRODUCTION_FIREBASE_DATABASE_ID || isUnconfiguredFirebasePlaceholder(databaseId)) {
    return {
      ok: false,
      isStaging: true,
      statusCode: 503,
      code:
        databaseId === PRODUCTION_FIREBASE_DATABASE_ID
          ? 'STAGING_PROD_FIREBASE_DATABASE_FORBIDDEN'
          : 'STAGING_FIREBASE_NOT_CONFIGURED',
      error:
        databaseId === PRODUCTION_FIREBASE_DATABASE_ID
          ? 'Staging cannot use Production Firestore Database ID. Use "(default)" in your separate Staging Firebase project.'
          : 'Staging FIREBASE_DATABASE_ID placeholder is invalid.',
    };
  }

  return {
    ok: true,
    isStaging: true,
    projectId,
    databaseId,
  };
}

export interface ClientFirebaseConfigShape {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

export type ClientFirebaseConfigResult =
  | {
      ok: true;
      isStaging: boolean;
      config: ClientFirebaseConfigShape;
      databaseId: string;
    }
  | {
      ok: false;
      isStaging: true;
      code: FirebaseIsolationErrorCode;
      error: string;
    };

/**
 * Resolves the client-side Firebase Web App configuration.
 * - In Production (`VITE_APP_ENV !== 'staging'`): returns `productionAppletConfig` unchanged.
 * - In Staging (`VITE_APP_ENV === 'staging'`): reads ONLY `VITE_FIREBASE_*` env vars and NEVER
 *   falls back to `firebase-applet-config.json`. Fails closed if missing or pointing to Production.
 */
export function resolveClientFirebaseConfig(
  viteEnv: Record<string, unknown> | undefined | null,
  productionAppletConfig: ClientFirebaseConfigShape
): ClientFirebaseConfigResult {
  const rawAppEnv = typeof viteEnv?.VITE_APP_ENV === 'string' ? viteEnv.VITE_APP_ENV.trim().toLowerCase() : '';
  const rawMode = typeof viteEnv?.MODE === 'string' ? viteEnv.MODE.trim().toLowerCase() : '';
  const isStaging = rawAppEnv === 'staging' || rawMode === 'staging';

  if (!isStaging) {
    return {
      ok: true,
      isStaging: false,
      config: productionAppletConfig,
      databaseId: productionAppletConfig.firestoreDatabaseId || '(default)',
    };
  }

  if (rawAppEnv !== 'staging') {
    return {
      ok: false,
      isStaging: true,
      code: 'STAGING_CLIENT_FIREBASE_NOT_CONFIGURED',
      error:
        'Staging build requires VITE_APP_ENV="staging". Refusing to fall back to Production firebase-applet-config.json.',
    };
  }

  const readVite = (key: string): string => {
    const val = viteEnv?.[key];
    return typeof val === 'string' ? val.trim() : '';
  };

  const apiKey = readVite('VITE_FIREBASE_API_KEY');
  const authDomain = readVite('VITE_FIREBASE_AUTH_DOMAIN');
  const projectId = readVite('VITE_FIREBASE_PROJECT_ID');
  const appId = readVite('VITE_FIREBASE_APP_ID');
  const databaseId = readVite('VITE_FIREBASE_DATABASE_ID') || '(default)';
  const storageBucket = readVite('VITE_FIREBASE_STORAGE_BUCKET') || (projectId ? `${projectId}.firebasestorage.app` : '');
  const messagingSenderId = readVite('VITE_FIREBASE_MESSAGING_SENDER_ID');

  if (
    isUnconfiguredFirebasePlaceholder(apiKey) ||
    isUnconfiguredFirebasePlaceholder(authDomain) ||
    isUnconfiguredFirebasePlaceholder(projectId) ||
    isUnconfiguredFirebasePlaceholder(appId)
  ) {
    return {
      ok: false,
      isStaging: true,
      code: 'STAGING_CLIENT_FIREBASE_NOT_CONFIGURED',
      error:
        'Staging Firebase Web config is missing. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID for your separate Staging Firebase project.',
    };
  }

  if (projectId === PRODUCTION_FIREBASE_PROJECT_ID) {
    return {
      ok: false,
      isStaging: true,
      code: 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
      error:
        'Staging client config cannot use Production VITE_FIREBASE_PROJECT_ID (intrepid-cyclist-mbvhw).',
    };
  }

  if (
    authDomain.toLowerCase() === PRODUCTION_FIREBASE_AUTH_DOMAIN ||
    authDomain.toLowerCase().startsWith(`${PRODUCTION_FIREBASE_PROJECT_ID}.`)
  ) {
    return {
      ok: false,
      isStaging: true,
      code: 'STAGING_PROD_AUTH_DOMAIN_FORBIDDEN',
      error:
        'Staging client config cannot use Production VITE_FIREBASE_AUTH_DOMAIN (intrepid-cyclist-mbvhw.firebaseapp.com).',
    };
  }

  if (databaseId === PRODUCTION_FIREBASE_DATABASE_ID || isUnconfiguredFirebasePlaceholder(databaseId)) {
    return {
      ok: false,
      isStaging: true,
      code:
        databaseId === PRODUCTION_FIREBASE_DATABASE_ID
          ? 'STAGING_PROD_FIREBASE_DATABASE_FORBIDDEN'
          : 'STAGING_CLIENT_FIREBASE_NOT_CONFIGURED',
      error:
        databaseId === PRODUCTION_FIREBASE_DATABASE_ID
          ? 'Staging client config cannot target Production Firestore Database ID.'
          : 'Staging VITE_FIREBASE_DATABASE_ID placeholder is invalid.',
    };
  }

  if (apiKey === productionAppletConfig.apiKey || appId === productionAppletConfig.appId) {
    return {
      ok: false,
      isStaging: true,
      code: 'STAGING_PROD_CLIENT_CONFIG_FORBIDDEN',
      error:
        'Staging client config cannot reuse Production Firebase apiKey or appId.',
    };
  }

  return {
    ok: true,
    isStaging: true,
    databaseId,
    config: {
      apiKey,
      authDomain,
      projectId,
      appId,
      firestoreDatabaseId: databaseId,
      ...(storageBucket ? { storageBucket } : {}),
      ...(messagingSenderId ? { messagingSenderId } : {}),
    },
  };
}

/**
 * Low-level Firestore REST/SDK isolation guard invoked immediately before any Firestore Read or Write.
 * Ensures Staging can never read or write Production Firebase even via direct helper calls.
 */
export function assertIsolatedFirestoreOperation(params: {
  env?: Record<string, unknown> | null;
  appEnv?: string;
  projectId?: string | null;
  databaseId?: string | null;
  serviceAccountProjectId?: string | null;
}): { ok: true } | { ok: false; statusCode: 403 | 503; code: FirebaseIsolationErrorCode; error: string } {
  const effectiveEnv =
    params.appEnv !== undefined
      ? { ...(params.env || {}), APP_ENV: params.appEnv }
      : params.env;
  if (resolveAppEnvironment(effectiveEnv) !== 'staging') {
    return { ok: true };
  }

  const projectId = typeof params.projectId === 'string' ? params.projectId.trim() : '';
  const databaseId = typeof params.databaseId === 'string' ? params.databaseId.trim() : '(default)';
  const saProjectId =
    typeof params.serviceAccountProjectId === 'string' ? params.serviceAccountProjectId.trim() : '';

  if (isUnconfiguredFirebasePlaceholder(projectId)) {
    return {
      ok: false,
      statusCode: 503,
      code: 'STAGING_FIREBASE_NOT_CONFIGURED',
      error: 'Staging Firestore operation blocked: separate Staging Firebase Project ID is missing.',
    };
  }

  if (
    projectId === PRODUCTION_FIREBASE_PROJECT_ID ||
    saProjectId === PRODUCTION_FIREBASE_PROJECT_ID
  ) {
    return {
      ok: false,
      statusCode: 403,
      code: 'STAGING_PROD_FIREBASE_PROJECT_FORBIDDEN',
      error: 'Staging Firestore operation blocked: targeting Production Firebase Project ID is forbidden.',
    };
  }

  if (databaseId === PRODUCTION_FIREBASE_DATABASE_ID || isUnconfiguredFirebasePlaceholder(databaseId)) {
    return {
      ok: false,
      statusCode: 403,
      code:
        databaseId === PRODUCTION_FIREBASE_DATABASE_ID
          ? 'STAGING_PROD_FIREBASE_DATABASE_FORBIDDEN'
          : 'STAGING_FIREBASE_NOT_CONFIGURED',
      error:
        databaseId === PRODUCTION_FIREBASE_DATABASE_ID
          ? 'Staging Firestore operation blocked: targeting Production Firestore Database ID is forbidden.'
          : 'Staging Firestore operation blocked: invalid database placeholder.',
    };
  }

  return { ok: true };
}

