/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import productionAppletConfig from '../../firebase-applet-config.json';
import { resolveClientFirebaseConfig } from '../../server/save/stagingIsolation';

const resolvedClientConfig = resolveClientFirebaseConfig(
  (import.meta as any)?.env,
  productionAppletConfig
);

export const stagingFirebaseConfigError: string | null = resolvedClientConfig.ok
  ? null
  : resolvedClientConfig.error;

export const stagingFirebaseConfigCode: string | null = resolvedClientConfig.ok
  ? null
  : resolvedClientConfig.code;

export const resolvedFirebaseTarget: {
  isStaging: boolean;
  projectId: string | null;
  databaseId: string | null;
} = resolvedClientConfig.ok
  ? {
      isStaging: resolvedClientConfig.isStaging,
      projectId: resolvedClientConfig.config.projectId,
      databaseId: resolvedClientConfig.databaseId,
    }
  : {
      isStaging: true,
      projectId: null,
      databaseId: null,
    };

let app: FirebaseApp | null = null;
let dbInstance: Firestore = null as unknown as Firestore;
let authInstance: Auth = null as unknown as Auth;
let googleProviderInstance: GoogleAuthProvider = null as unknown as GoogleAuthProvider;

if (resolvedClientConfig.ok) {
  app = getApps().length > 0 ? getApp() : initializeApp(resolvedClientConfig.config);
  // CRITICAL: Keep explicit databaseId (Production named DB or Staging '(default)').
  // Use HTTP long-polling in browsers to avoid WebChannel streaming XHR [code=unavailable] failures behind proxies/iframes.
  const firestoreSettings =
    typeof window !== 'undefined'
      ? { experimentalForceLongPolling: true }
      : {};
  try {
    dbInstance = initializeFirestore(app, firestoreSettings, resolvedClientConfig.databaseId);
  } catch {
    dbInstance = getFirestore(app, resolvedClientConfig.databaseId);
  }
  authInstance = getAuth(app);
  googleProviderInstance = new GoogleAuthProvider();

  // Configure Google provider prompt
  googleProviderInstance.setCustomParameters({
    prompt: 'select_account',
  });
}

export const db: Firestore = dbInstance;
export const auth: Auth = authInstance;
export const googleProvider: GoogleAuthProvider = googleProviderInstance;

// Test connection on startup as requested by skill
export async function testConnection(): Promise<boolean> {
  if (!db || stagingFirebaseConfigError) {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error: any) {
    const code = typeof error?.code === 'string' ? error.code : '';
    const message = error instanceof Error ? error.message : String(error ?? '');
    if (
      code === 'unavailable' ||
      message.includes('the client is offline') ||
      message.includes('Failed to get document because the client is offline')
    ) {
      console.warn('Firebase client is offline or waiting for connection.');
      return false;
    }
    // A permission-denied or non-existing document response still verifies active network connection
    return true;
  }
}
