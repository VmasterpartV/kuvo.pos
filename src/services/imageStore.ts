/**
 * Device-local store for product photos, kept in IndexedDB instead of localStorage.
 *
 * Product photos are base64 data URLs (~100 KB each) and filled the ~5 MB localStorage limit on
 * iPhone, which broke syncing. The photos stay in Firestore as before; this only changes where
 * the device keeps its offline copy. Every operation is best effort: if IndexedDB is unavailable
 * the app still works, it just has no offline copy of the photos.
 */

export interface ProductImages {
  imageUrl?: string;
  images?: string[];
}

const DB_NAME = 'kuvo-product-images';
const STORE = 'images';
const OPEN_TIMEOUT_MS = 4000;

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    let settled = false;
    const done = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      resolve(db);
    };
    // Never let a hung IndexedDB block the app.
    setTimeout(() => done(null), OPEN_TIMEOUT_MS);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => done(req.result);
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
    } catch {
      done(null);
    }
  });
  return dbPromise;
}

export async function loadAllProductImages(): Promise<Map<string, ProductImages>> {
  const result = new Map<string, ProductImages>();
  const db = await openDb();
  if (!db) return result;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          result.set(String(cursor.key), cursor.value as ProductImages);
          cursor.continue();
        } else {
          resolve(result);
        }
      };
      req.onerror = () => resolve(result);
    } catch {
      resolve(result);
    }
  });
}

/** Writes (or deletes, when a product has no photos) the given products' photos. */
export async function saveProductImages(entries: [string, ProductImages | null][]): Promise<void> {
  if (entries.length === 0) return;
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      for (const [id, imgs] of entries) {
        if (imgs) store.put(imgs, id);
        else store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
