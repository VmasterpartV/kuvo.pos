import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  collection,
  getDocsFromServer,
  limit,
  query,
  type Firestore,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  onAuthStateChanged,
  signInAnonymously,
  type Auth,
  type User,
} from 'firebase/auth';
import type { FirebaseConfig, StoredUserSession } from '../types/pos';
import { DEFAULT_FIREBASE_CONFIG } from '../config/firebaseConfig';
import QRCode from 'qrcode';

const CONFIG_KEY = 'pos_bazar_firebase_config';
const SESSION_KEY = 'pos_persisted_user_session';

export function getPersistedUserSession(): StoredUserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error('Error reading persisted session:', e);
    return null;
  }
}

export function savePersistedUserSession(user: { uid: string; displayName?: string | null; email?: string | null; photoURL?: string | null }): StoredUserSession {
  const session: StoredUserSession = {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Vendedor',
    email: user.email || '',
    photoURL: user.photoURL || undefined,
    lastLoginAt: Date.now(),
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {
    console.error('localStorage full:', e);
  }
  return session;
}

export function clearPersistedUserSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function getSavedFirebaseConfig(): FirebaseConfig | null {
  if (DEFAULT_FIREBASE_CONFIG.apiKey && DEFAULT_FIREBASE_CONFIG.projectId) {
    return DEFAULT_FIREBASE_CONFIG;
  }

  if (import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID) {
    return {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
    };
  }

  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    console.error('Error reading saved Firebase config:', e);
  }

  return null;
}

export function saveFirebaseConfig(config: FirebaseConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch (e) {
    console.error('localStorage full:', e);
  }
}

export function clearFirebaseConfig(): void {
  localStorage.removeItem(CONFIG_KEY);
}

let firestoreInstance: Firestore | null = null;
let firebaseAppInstance: FirebaseApp | null = null;
let firebaseAuthInstance: Auth | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (firebaseAppInstance) return firebaseAppInstance;

  const config = getSavedFirebaseConfig();
  if (!config || !config.projectId || !config.apiKey) {
    return null;
  }

  try {
    if (getApps().length > 0) {
      firebaseAppInstance = getApp();
    } else {
      firebaseAppInstance = initializeApp(config);
    }
    return firebaseAppInstance;
  } catch (e) {
    console.error('Failed to get Firebase App:', e);
    return null;
  }
}

export const FIRESTORE_MEMORY_CACHE_KEY = 'pos_firestore_memory_cache';

// The flag also lives in a cookie: the devices that need it are exactly the ones whose
// localStorage is full (iPhone ~5 MB limit), where localStorage.setItem throws.
const MEMORY_CACHE_COOKIE = `${FIRESTORE_MEMORY_CACHE_KEY}=1`;

export function isFirestoreMemoryCacheMode(): boolean {
  try {
    if (localStorage.getItem(FIRESTORE_MEMORY_CACHE_KEY) === '1') return true;
  } catch {
    /* ignore */
  }
  return document.cookie.split(';').some((c) => c.trim() === MEMORY_CACHE_COOKIE);
}

/**
 * Switches this device to Firestore's in-memory cache and drops the stuck IndexedDB cache.
 * Takes effect on the next page load. Returns whether the flag was persisted.
 */
export function enableFirestoreMemoryCacheMode(): boolean {
  document.cookie = `${MEMORY_CACHE_COOKIE}; max-age=${60 * 60 * 24 * 365 * 5}; path=/; SameSite=Lax`;
  try {
    localStorage.setItem(FIRESTORE_MEMORY_CACHE_KEY, '1');
  } catch {
    /* localStorage full: the cookie is enough */
  }
  try {
    const app = getFirebaseApp();
    const projectId = app?.options.projectId;
    if (projectId) {
      indexedDB.deleteDatabase(`firestore/[DEFAULT]/${projectId}/main`);
    }
  } catch {
    /* best effort */
  }
  return isFirestoreMemoryCacheMode();
}

export function getFirebaseFirestore(): Firestore | null {
  if (firestoreInstance) return firestoreInstance;

  const app = getFirebaseApp();
  if (!app) return null;

  try {
    // Devices where the IndexedDB cache got stuck (seen on installed iPhone apps) run with an
    // in-memory cache instead. The app keeps its own offline copy in localStorage plus a sync
    // outbox, so Firestore's persistent cache is not needed for offline selling.
    const useMemoryCache = isFirestoreMemoryCacheMode();
    firestoreInstance = initializeFirestore(app, {
      localCache: useMemoryCache
        ? memoryLocalCache()
        : persistentLocalCache({
            tabManager: persistentMultipleTabManager(),
          }),
    });
    return firestoreInstance;
  } catch (error) {
    console.error('Failed to initialize Firestore:', error);
    return null;
  }
}

export function getFirebaseAuth(): Auth | null {
  if (firebaseAuthInstance) return firebaseAuthInstance;
  const app = getFirebaseApp();
  if (!app) return null;
  try {
    firebaseAuthInstance = getAuth(app);
    return firebaseAuthInstance;
  } catch (e) {
    console.error('Failed to initialize Auth:', e);
    return null;
  }
}

// Google Sign-In with popup
export async function signInWithGoogle(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth no está inicializado.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  if (result.user) {
    savePersistedUserSession(result.user);
  }
  return result.user;
}

// Google Sign-In with redirect (for mobile browsers)
export async function signInWithGoogleRedirect(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth no está inicializado.');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithRedirect(auth, provider);
}

// Sign-out
export async function logoutFirebase(): Promise<void> {
  clearPersistedUserSession();
  const auth = getFirebaseAuth();
  if (auth) {
    await signOut(auth);
  }
}

// Anonymous Sign-In for public catalog browsing (if anonymous auth is enabled)
export async function ensureAnonymousAuth(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  if (auth.currentUser) return auth.currentUser;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch (err) {
    // If anonymous auth is disabled or restricted in Firebase, fallback silently to read attempt
    console.debug('Anonymous auth skipped or failed:', err);
    return null;
  }
}

// Subscribe to Auth State Changes
export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      savePersistedUserSession(user);
    }
    callback(user);
  });
}

export function reinitializeFirebase(config: FirebaseConfig): boolean {
  try {
    saveFirebaseConfig(config);
    firestoreInstance = null;
    firebaseAppInstance = null;
    firebaseAuthInstance = null;
    return !!getFirebaseFirestore();
  } catch (error) {
    console.error('Failed to reinitialize Firebase:', error);
    return false;
  }
}

export function generatePairingUrl(config?: FirebaseConfig | null): string | null {
  const cfg = config || getSavedFirebaseConfig();
  if (!cfg || !cfg.apiKey || !cfg.projectId) return null;

  try {
    const jsonStr = JSON.stringify(cfg);
    const encoded = btoa(unescape(encodeURIComponent(jsonStr)));
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?sync=${encoded}`;
  } catch (e) {
    console.error('Error generating pairing URL:', e);
    return null;
  }
}

export async function generatePairingQRCode(config?: FirebaseConfig | null): Promise<string | null> {
  const url = generatePairingUrl(config);
  if (!url) return null;
  try {
    return await QRCode.toDataURL(url, {
      margin: 2,
      width: 280,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
  } catch (e) {
    console.error('Error generating QR code:', e);
    return null;
  }
}

/**
 * Tests live connection to Firebase Firestore.
 * Verifies that Firestore is enabled and responding in project pos-kuvo.
 */
export async function testFirestoreConnection(): Promise<{
  ok: boolean;
  message?: string;
  isMissingDatabase?: boolean;
}> {
  if (!navigator.onLine) {
    return {
      ok: false,
      message: 'Sin conexión a internet. Se requiere conexión para validar el acceso.',
    };
  }

  const db = getFirebaseFirestore();
  if (!db) {
    return {
      ok: false,
      message: 'La configuración de Firebase no está disponible.',
    };
  }

  try {
    const colRef = collection(db, 'authorized_users');
    const q = query(colRef, limit(1));
    await getDocsFromServer(q);
    return { ok: true };
  } catch (err: any) {
    const msg: string = err?.message || '';
    const code: string = err?.code || '';

    if (
      msg.includes('Cloud Firestore API has not been used') ||
      msg.includes('it is disabled') ||
      msg.includes('SERVICE_DISABLED')
    ) {
      return {
        ok: false,
        isMissingDatabase: true,
        message:
          'La base de datos de Firestore no ha sido creada o habilitada en la consola de Firebase del proyecto pos-kuvo.',
      };
    }

    // If permission-denied while unauthenticated, Firestore IS alive and enforcing rules!
    const auth = getFirebaseAuth();
    if (code === 'permission-denied' && !auth?.currentUser) {
      return { ok: true };
    }

    if (code === 'unavailable') {
      return {
        ok: false,
        message: 'No se pudo conectar a los servidores de Firebase. Verifica tu conexión.',
      };
    }

    return {
      ok: false,
      message: msg || 'Error al validar conexión con Firestore.',
    };
  }
}
