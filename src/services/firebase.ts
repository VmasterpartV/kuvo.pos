import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  onAuthStateChanged,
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
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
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
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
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

export function getFirebaseFirestore(): Firestore | null {
  if (firestoreInstance) return firestoreInstance;

  const app = getFirebaseApp();
  if (!app) return null;

  try {
    firestoreInstance = initializeFirestore(app, {
      localCache: persistentLocalCache({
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
