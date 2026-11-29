import type { Product, Category, Sale, Location, Promotion, AuthorizedUser, CalculatorSettings } from '../types/pos';
import { loadAllProductImages, saveProductImages, type ProductImages } from './imageStore';
import {
  getFirebaseFirestore,
  getSavedFirebaseConfig,
  isFirestoreMemoryCacheMode,
  enableFirestoreMemoryCacheMode,
} from './firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  increment,
  getDocs,
  runTransaction,
  updateDoc,
  type Firestore,
  type Transaction,
  type Unsubscribe,
} from 'firebase/firestore';

const DEVICE_ID_KEY = 'pos_bazar_device_id';
const DEVICE_NAME_KEY = 'pos_bazar_device_name';

const LOCAL_PRODUCTS_KEY = 'pos_local_products';
const LOCAL_CATEGORIES_KEY = 'pos_local_categories';
const LOCAL_SALES_KEY = 'pos_local_sales';
const LOCAL_LOCATIONS_KEY = 'pos_local_locations';
const LOCAL_PROMOTIONS_KEY = 'pos_local_promotions';
const LOCAL_AUTHORIZED_USERS_KEY = 'pos_authorized_users';
const CALCULATOR_SETTINGS_KEY = 'pos_calculator_settings';
const ACTIVE_LOCATION_KEY = 'pos_active_location_id';
const CATALOG_VERSION_KEY = 'pos_catalog_version';
const CURRENT_VERSION = 'v6_multicategory';

const SYNC_OUTBOX_KEY = 'pos_sync_outbox';
const TOMBSTONES_KEY = 'pos_tombstones';

// ----------------- Sync Outbox & Tombstone Types -----------------
export type SyncEventType =
  | 'SALE_CREATED'
  | 'SALE_CANCELLED'
  | 'LOCATION_SAVED'
  | 'LOCATION_DELETED'
  | 'PRODUCT_SAVED'
  | 'PRODUCT_DELETED'
  | 'CATEGORY_SAVED'
  | 'CATEGORY_DELETED'
  | 'PROMOTION_SAVED'
  | 'PROMOTION_DELETED'
  | 'USER_SAVED'
  | 'USER_DELETED';

export interface SyncEvent {
  id: string;
  type: SyncEventType;
  entityId: string;
  payload?: any;
  timestamp: number;
  retryCount: number;
}

export type TombstoneRecord = Record<string, Record<string, number>>; // { [entityType]: { [entityId]: deletedAt } }

export function getSyncOutbox(): SyncEvent[] {
  return getLocalData<SyncEvent[]>(SYNC_OUTBOX_KEY, []);
}

export function saveSyncOutbox(events: SyncEvent[]): void {
  setLocalData(SYNC_OUTBOX_KEY, events);
}

export function getTombstonesRecord(): TombstoneRecord {
  return getLocalData<TombstoneRecord>(TOMBSTONES_KEY, {});
}

export function saveTombstonesRecord(t: TombstoneRecord): void {
  setLocalData(TOMBSTONES_KEY, t);
}

export function addTombstone(entityType: string, entityId: string): void {
  const record = getTombstonesRecord();
  if (!record[entityType]) record[entityType] = {};
  record[entityType][entityId] = Date.now();
  saveTombstonesRecord(record);
}

export function removeTombstone(entityType: string, entityId: string): void {
  const record = getTombstonesRecord();
  if (record[entityType] && record[entityType][entityId]) {
    delete record[entityType][entityId];
    saveTombstonesRecord(record);
  }
}

export function isTombstoned(entityType: string, entityId: string): boolean {
  const record = getTombstonesRecord();
  const deletedAt = record[entityType]?.[entityId];
  if (!deletedAt) return false;
  // Expire tombstones after 60 days to keep storage clean
  if (Date.now() - deletedAt > 60 * 24 * 60 * 60 * 1000) {
    removeTombstone(entityType, entityId);
    return false;
  }
  return true;
}

export function queueSyncEvent(type: SyncEventType, entityId: string, payload?: any): SyncEvent {
  const events = getSyncOutbox();
  const newEvent: SyncEvent = {
    id: 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7),
    type,
    entityId,
    payload,
    timestamp: Date.now(),
    retryCount: 0,
  };
  events.push(newEvent);
  saveSyncOutbox(events);
  return newEvent;
}

// localStorage can be full (iPhone ~5 MB): small settings writes must never crash the app.
function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.error(`Error saving ${key} to localStorage:`, e);
  }
}

// ----------------- Device Management -----------------
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
    safeSetItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getDeviceName(): string {
  return localStorage.getItem(DEVICE_NAME_KEY) || 'Celular Principal';
}

export function setDeviceName(name: string): void {
  safeSetItem(DEVICE_NAME_KEY, name.trim());
}

// ----------------- Active Location Helpers -----------------
export function getActiveLocationId(): string {
  const saved = localStorage.getItem(ACTIVE_LOCATION_KEY);
  return saved || 'loc_tianguis';
}

export function setActiveLocationId(id: string): void {
  safeSetItem(ACTIVE_LOCATION_KEY, id);
}

// ----------------- 3D Calculator Settings -----------------
export const DEFAULT_CALCULATOR_SETTINGS: CalculatorSettings = {
  electricityKwhCost: 4.0, // $4.00 / kWh
  printerKw: 0.12, // 0.12 kW -> $0.48 / hora
  wearPerHour: 1.6, // $1.60 / hora
  defaultMultiplier: 5.0, // 5x
  defaultFilamentCostKg: 300, // $300 / kg -> $0.30 / g
  glueCost: 10, // $10.00 MXN por pegamento
  keyringCost: 5, // $5.00 MXN por argolla
  magnetCost: 6, // $6.00 MXN por imán
  assemblyPerMinuteCost: 1.5, // $1.50 MXN por min de ensamble
};

export function getCalculatorSettings(): CalculatorSettings {
  const saved = getLocalData<Partial<CalculatorSettings>>(CALCULATOR_SETTINGS_KEY, {});
  return { ...DEFAULT_CALCULATOR_SETTINGS, ...saved };
}

export function saveCalculatorSettings(settings: CalculatorSettings): void {
  setLocalData(CALCULATOR_SETTINGS_KEY, settings);
}

// ----------------- Initial Catalog Data -----------------
export const SAMPLE_LOCATIONS: Location[] = [
  { id: 'loc_tianguis', name: 'Tianguis Matutino', createdAt: Date.now() },
  { id: 'loc_bazar_noche', name: 'Bazar Nocturno', createdAt: Date.now() },
  { id: 'loc_feria', name: 'Feria de Fin de Semana', createdAt: Date.now() },
];

export const SAMPLE_CATEGORIES: Category[] = [
  { id: 'cat_llaveros', name: 'Llaveros', color: '#06b6d4', icon: 'Key' },
  { id: 'cat_aretes', name: 'Aretes', color: '#ec4899', icon: 'Gem' },
  { id: 'cat_de60', name: 'De $60', color: '#f59e0b', icon: 'Tag' },
  { id: 'cat_de120', name: 'De $120', color: '#8b5cf6', icon: 'Sparkles' },
];

export const SAMPLE_PROMOTIONS: Promotion[] = [
  {
    id: 'promo_llaveros_3x100',
    name: '3 Llaveros / Aretes x $100',
    targetCategoryIds: ['cat_llaveros', 'cat_aretes'],
    targetCategoryId: 'cat_llaveros',
    quantityRequired: 3,
    bundlePrice: 100,
    active: true,
    createdAt: Date.now(),
  },
  {
    id: 'promo_de60_2x100',
    name: '2 x $100',
    targetCategoryIds: ['cat_de60'],
    targetCategoryId: 'cat_de60',
    quantityRequired: 2,
    bundlePrice: 100,
    active: true,
    createdAt: Date.now(),
  },
];

export const SAMPLE_PRODUCTS: Product[] = [
  // Llaveros
  {
    id: 'prod_spiderman',
    name: 'Llavero Spiderman',
    sku: 'LLAV-SPID',
    price: 40,
    cost: 15,
    stock: 20,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_llaveros',
    color: '#ef4444',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_batman',
    name: 'Llavero Batman',
    sku: 'LLAV-BAT',
    price: 40,
    cost: 15,
    stock: 15,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_llaveros',
    color: '#06b6d4',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_stitch',
    name: 'Llavero Stitch',
    sku: 'LLAV-STIT',
    price: 40,
    cost: 15,
    stock: 12,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_llaveros',
    color: '#3b82f6',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_deadpool',
    name: 'Llavero Deadpool',
    sku: 'LLAV-DP',
    price: 40,
    cost: 15,
    stock: 18,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_llaveros',
    color: '#b91c1c',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  // Aretes
  {
    id: 'prod_aretes_perla',
    name: 'Aretes Perla',
    sku: 'ART-PERL',
    price: 40,
    cost: 12,
    stock: 10,
    trackStock: true,
    minStockAlert: 2,
    categoryId: 'cat_aretes',
    color: '#ec4899',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_aretes_flor',
    name: 'Aretes Flor Margarita',
    sku: 'ART-FLOR',
    price: 40,
    cost: 14,
    stock: 14,
    trackStock: true,
    minStockAlert: 2,
    categoryId: 'cat_aretes',
    color: '#f43f5e',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_aretes_corazon',
    name: 'Aretes Corazón Rosa',
    sku: 'ART-COR',
    price: 40,
    cost: 14,
    stock: 8,
    trackStock: true,
    minStockAlert: 2,
    categoryId: 'cat_aretes',
    color: '#fb7185',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  // De $60
  {
    id: 'prod_pulsera_ojoturco',
    name: 'Pulsera Ojo Turco',
    sku: 'PUL-OJO',
    price: 60,
    cost: 20,
    stock: 15,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_de60',
    color: '#0284c7',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_collar_cuarzo',
    name: 'Collar Cuarzo Rosa',
    sku: 'COL-CRZ',
    price: 60,
    cost: 22,
    stock: 10,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_de60',
    color: '#f472b6',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_anillo_ajustable',
    name: 'Anillo Ajustable Acero',
    sku: 'ANI-AJU',
    price: 60,
    cost: 18,
    stock: 12,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_de60',
    color: '#fbbf24',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  // De $120
  {
    id: 'prod_set_joyeria',
    name: 'Set Joyería Acero Inoxidable',
    sku: 'SET-JOY',
    price: 120,
    cost: 45,
    stock: 6,
    trackStock: true,
    minStockAlert: 2,
    categoryId: 'cat_de120',
    color: '#a855f7',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_reloj_vintage',
    name: 'Reloj Vintage Correa Cuero',
    sku: 'REL-VINT',
    price: 120,
    cost: 50,
    stock: 5,
    trackStock: true,
    minStockAlert: 2,
    categoryId: 'cat_de120',
    color: '#8b5cf6',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

// ----------------- Local Storage Helpers -----------------
export function getLocalData<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.error(`Error reading ${key} from localStorage:`, e);
    return fallback;
  }
}

// ---- Product photos live in IndexedDB, not localStorage ----
// localStorage keeps products with a placeholder instead of the photo data; the photos are kept
// in memory and in IndexedDB (imageStore.ts) and put back before products reach the UI.
const IMG_PLACEHOLDER = '@idb';
const productImageCache = new Map<string, ProductImages>();

function hasRealImages(p: Product): boolean {
  return (
    (typeof p.imageUrl === 'string' && p.imageUrl !== '' && p.imageUrl !== IMG_PLACEHOLDER) ||
    (Array.isArray(p.images) && p.images.length > 0 && p.images[0] !== IMG_PLACEHOLDER)
  );
}

function hasPlaceholder(p: Product): boolean {
  return p.imageUrl === IMG_PLACEHOLDER || (Array.isArray(p.images) && p.images[0] === IMG_PLACEHOLDER);
}

/** Moves photos out of the products into the image cache; returns the products with placeholders. */
function stripProductImages(products: Product[]): Product[] {
  const changes: [string, ProductImages | null][] = [];
  const stripped = products.map((p) => {
    if (!p || !p.id) return p;
    if (hasPlaceholder(p)) return p; // photos already in the cache, unchanged
    if (hasRealImages(p)) {
      const imgs: ProductImages = {};
      if (p.imageUrl) imgs.imageUrl = p.imageUrl;
      if (p.images && p.images.length > 0) imgs.images = p.images;
      const prev = productImageCache.get(p.id);
      if (!prev || prev.imageUrl !== imgs.imageUrl || JSON.stringify(prev.images) !== JSON.stringify(imgs.images)) {
        productImageCache.set(p.id, imgs);
        changes.push([p.id, imgs]);
      }
      return {
        ...p,
        imageUrl: imgs.imageUrl ? IMG_PLACEHOLDER : undefined,
        images: imgs.images ? [IMG_PLACEHOLDER] : undefined,
      };
    }
    // Product without photos: drop any cached ones.
    if (productImageCache.has(p.id)) {
      productImageCache.delete(p.id);
      changes.push([p.id, null]);
    }
    return p;
  });
  if (changes.length > 0) void saveProductImages(changes);
  return stripped;
}

/** Puts the photos back into products that carry placeholders. */
export function restoreProductImages(p: Product): Product {
  if (!p || !hasPlaceholder(p)) return p;
  const imgs = productImageCache.get(p.id);
  return {
    ...p,
    imageUrl: p.imageUrl === IMG_PLACEHOLDER ? imgs?.imageUrl : p.imageUrl,
    images: Array.isArray(p.images) && p.images[0] === IMG_PLACEHOLDER ? imgs?.images : p.images,
  };
}

export function setLocalData<T>(key: string, data: T): void {
  if (key === LOCAL_PRODUCTS_KEY && Array.isArray(data)) {
    data = stripProductImages(data as unknown as Product[]) as unknown as T;
  }
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error(`Error saving ${key} to localStorage:`, e);
  }
}

/**
 * Sanitizes objects before writing to Firebase Firestore.
 * Firestore strictly throws an uncaught error if ANY property has the value `undefined`.
 * Recursively cleans objects, nested objects, and arrays.
 */
export function cleanFirestoreData<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => cleanFirestoreData(item)) as unknown as T;
  }
  if (typeof input === 'object' && !(input instanceof Date)) {
    const result: Record<string, any> = {};
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) {
        result[key] = cleanFirestoreData(value);
      }
    }
    return result as T;
  }
  return input;
}

type StockItem = { productId: string; quantity: number };

/**
 * Reads the product docs referenced by a sale inside a transaction and returns the ids that exist.
 * Stock must only be adjusted on existing products: a merge-write on a deleted product would
 * recreate it as a nameless stock-only doc, which breaks the product list and public catalog.
 */
async function readExistingProductIds(tx: Transaction, db: Firestore, items: StockItem[]): Promise<Set<string>> {
  const ids = [...new Set(items.map((i) => i.productId).filter(Boolean))];
  const snaps = await Promise.all(ids.map((id) => tx.get(doc(db, 'products', id))));
  return new Set(snaps.filter((s) => s.exists()).map((s) => s.id));
}

function applyStockDeltas(tx: Transaction, db: Firestore, items: StockItem[], existing: Set<string>, sign: 1 | -1): void {
  const totals = new Map<string, number>();
  for (const item of items) {
    if (!existing.has(item.productId)) continue;
    totals.set(item.productId, (totals.get(item.productId) || 0) + (item.quantity || 0));
  }
  for (const [productId, qty] of totals) {
    tx.update(doc(db, 'products', productId), {
      stock: increment(sign * qty),
      updatedAt: Date.now(),
    });
  }
}

// Ensure catalog migrations are handled without polluting clean devices with sample data
export function ensureInitialCatalog(): void {
  const version = localStorage.getItem(CATALOG_VERSION_KEY);
  if (version !== CURRENT_VERSION) {
    const existingProds = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    if (existingProds.length > 0) {
      // Migrate existing products: update any llaveros at $50 to $40
      const updated = existingProds.map((p) => {
        const isLlavero = p.categoryId === 'cat_llaveros' || (p.name || '').toLowerCase().includes('llavero');
        if (isLlavero && p.price === 50) {
          return { ...p, price: 40, updatedAt: Date.now() };
        }
        return p;
      });
      setLocalData(LOCAL_PRODUCTS_KEY, updated);
    }
    safeSetItem(CATALOG_VERSION_KEY, CURRENT_VERSION);
  }
}

// ----------------- Data Store Layer with Event Journal -----------------
export class DataManager {
  private unsubscribers: Unsubscribe[] = [];
  private productListeners: ((products: Product[]) => void)[] = [];
  private categoryListeners: ((categories: Category[]) => void)[] = [];
  private saleListeners: ((sales: Sale[]) => void)[] = [];
  private locationListeners: ((locations: Location[]) => void)[] = [];
  private promotionListeners: ((promotions: Promotion[]) => void)[] = [];
  private authorizedUserListeners: ((users: AuthorizedUser[]) => void)[] = [];
  private firestoreErrorListeners: ((error: string | null) => void)[] = [];
  private lastFirestoreError: string | null = null;
  private syncListeners: ((isSyncing: boolean) => void)[] = [];
  private isSyncing = false;
  private activeSyncOps = 0;
  private syncPulseTimer: any = null;

  private isProcessingOutbox = false;

  // ---- Firestore startup watchdog ----
  // On some installed iPhone apps Firestore's IndexedDB cache hangs: no listener ever fires
  // (not even from cache) and writes never finish, so the sync icon spins forever. If that
  // happens while online, switch this device to the in-memory cache and reload once.
  private watchdogStarted = false;
  private watchdogState = 'sin iniciar';

  private startFirestoreWatchdog(): void {
    if (this.watchdogStarted || isFirestoreMemoryCacheMode()) return;
    this.watchdogStarted = true;
    this.watchdogState = 'esperando respuesta';
    const check = () => {
      // Only listener activity counts as "Firestore is alive": a snapshot or a listener error.
      // Write timeouts (e.g. presence) are a symptom of the hang, not proof of life.
      if (Object.keys(this.snapshotStats).length > 0 || this.lastFirestoreError) {
        this.watchdogState = 'Firestore respondió';
        return;
      }
      if (!navigator.onLine || document.visibilityState !== 'visible') {
        setTimeout(check, 10000);
        return;
      }
      this.watchdogState = 'sin respuesta: cambiando a memoria';
      console.warn('Firestore did not respond; switching to in-memory cache and reloading.');
      try {
        // Reload only if the flag stuck, otherwise we would reload in a loop.
        if (enableFirestoreMemoryCacheMode()) {
          window.location.reload();
        } else {
          this.recordError('No se pudo activar el modo memoria (no se guardó la marca)');
        }
      } catch (e: any) {
        this.recordError(`Vigilante: ${e?.message || e}`);
      }
    };
    setTimeout(check, 20000);
  }

  // ---- Public catalog "Relevancia" ranking ----
  // Only sales and products confirmed in the cloud are used, so every staff device computes
  // the same ranking and they never overwrite each other back and forth.
  private cloudSalesForRanking: Sale[] | null = null;
  private cloudProducts: Map<string, { name: string; rank?: number }> | null = null;
  private rankSyncTimer: ReturnType<typeof setTimeout> | null = null;

  private scheduleCatalogRankSync(): void {
    if (this.rankSyncTimer) clearTimeout(this.rankSyncTimer);
    this.rankSyncTimer = setTimeout(() => this.syncCatalogRanks(), 5000);
  }

  /**
   * Writes each product's position (1 = best seller) to `catalogRank`. Only the order is
   * published: products are publicly readable, so no sales quantities are ever stored there.
   * Only runs on signed-in devices (sales are only readable when authenticated).
   */
  private syncCatalogRanks(): void {
    const db = getFirebaseFirestore();
    const sales = this.cloudSalesForRanking;
    const cloudProducts = this.cloudProducts;
    if (!db || !sales || !cloudProducts || cloudProducts.size === 0 || !navigator.onLine) return;

    const sold = new Map<string, number>();
    for (const sale of sales) {
      if (sale.cancelledAt || sale.status === 'cancelled' || !Array.isArray(sale.items)) continue;
      for (const item of sale.items) {
        if (item.productId) sold.set(item.productId, (sold.get(item.productId) || 0) + (Number(item.quantity) || 1));
      }
    }

    const ordered = [...cloudProducts.entries()].map(([id, v]) => ({ id, ...v })).sort(
      (a, b) =>
        (sold.get(b.id) || 0) - (sold.get(a.id) || 0) ||
        (a.name || '').localeCompare(b.name || '') ||
        a.id.localeCompare(b.id)
    );

    const changes: { id: string; rank: number }[] = [];
    ordered.forEach((p, i) => {
      const rank = i + 1;
      if (p.rank !== rank) changes.push({ id: p.id, rank });
    });
    if (changes.length === 0) return;

    this.runCloudWrite(async () => {
      for (let i = 0; i < changes.length; i += 400) {
        const batch = writeBatch(db);
        for (const c of changes.slice(i, i + 400)) {
          batch.update(doc(db, 'products', c.id), { catalogRank: c.rank });
        }
        await batch.commit();
      }
    }, `catalogRank(${changes.length})`);
  }
  private pendingCountListeners: ((count: number) => void)[] = [];

  constructor() {
    ensureInitialCatalog();
    void this.initProductImages();

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this.processSyncOutbox();
      });

      window.addEventListener('storage', (e) => {
        if (e.key === SYNC_OUTBOX_KEY) {
          this.notifyPendingCount();
        }
      });

      // Background periodic check to process pending events whenever online
      setInterval(() => {
        if (this.getPendingSyncCount() > 0 && navigator.onLine) {
          this.processSyncOutbox();
        }
      }, 10000);
    }
  }

  public isCloudConfigured(): boolean {
    return !!getSavedFirebaseConfig();
  }

  public subscribeSync(cb: (isSyncing: boolean) => void): () => void {
    this.syncListeners.push(cb);
    cb(this.isSyncing);
    return () => {
      this.syncListeners = this.syncListeners.filter((l) => l !== cb);
    };
  }

  public subscribePendingCount(cb: (count: number) => void): () => void {
    this.pendingCountListeners.push(cb);
    cb(this.getPendingSyncCount());
    return () => {
      this.pendingCountListeners = this.pendingCountListeners.filter((l) => l !== cb);
    };
  }

  public getPendingSyncCount(): number {
    return getSyncOutbox().length;
  }

  public notifyPendingCount(): void {
    const count = this.getPendingSyncCount();
    for (const cb of this.pendingCountListeners) {
      cb(count);
    }
  }

  // ---- Sync diagnostics (shown in Settings to debug devices we cannot inspect) ----
  private opSeq = 0;
  private openOps = new Map<number, { label: string; startedAt: number }>();
  private snapshotStats: Record<string, { count: number; lastAt: number; docs: number; fromCache: boolean; pendingWrites: boolean }> = {};
  private recentErrors: { at: number; msg: string }[] = [];

  public startSyncOp(label: string = 'op'): number {
    const id = ++this.opSeq;
    this.openOps.set(id, { label, startedAt: Date.now() });
    this.activeSyncOps++;
    this.setSyncing(true);
    return id;
  }

  public endSyncOp(id?: number): void {
    if (id !== undefined) this.openOps.delete(id);
    this.activeSyncOps = Math.max(0, this.activeSyncOps - 1);
    if (this.activeSyncOps === 0) {
      this.setSyncing(false);
    }
  }

  private recordSnapshot(name: string, snapshot: { size: number; metadata: { fromCache: boolean; hasPendingWrites: boolean } }): void {
    const prev = this.snapshotStats[name];
    this.snapshotStats[name] = {
      count: (prev?.count || 0) + 1,
      lastAt: Date.now(),
      docs: snapshot.size,
      fromCache: snapshot.metadata.fromCache,
      pendingWrites: snapshot.metadata.hasPendingWrites,
    };
    this.pulseSync();
  }

  private recordError(msg: string): void {
    this.recentErrors.unshift({ at: Date.now(), msg: String(msg).slice(0, 200) });
    this.recentErrors = this.recentErrors.slice(0, 8);
  }

  public getSyncDiagnostics() {
    let localStorageChars = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        localStorageChars += k.length + (localStorage.getItem(k)?.length || 0);
      }
    } catch {
      /* ignore */
    }
    const now = Date.now();
    return {
      build: (document.querySelector('script[type="module"][src]') as HTMLScriptElement | null)?.src.split('/').pop() || '?',
      online: navigator.onLine,
      cache: isFirestoreMemoryCacheMode() ? 'memory' : 'indexeddb',
      watchdog: this.watchdogState,
      isSyncing: this.isSyncing,
      activeSyncOps: this.activeSyncOps,
      openOps: [...this.openOps.values()].map((o) => ({ label: o.label, seconds: Math.round((now - o.startedAt) / 1000) })),
      outbox: getSyncOutbox().length,
      snapshots: Object.fromEntries(
        Object.entries(this.snapshotStats).map(([k, v]) => [k, { ...v, agoSeconds: Math.round((now - v.lastAt) / 1000) }])
      ),
      lastFirestoreError: this.lastFirestoreError,
      recentErrors: this.recentErrors.map((e) => ({ agoSeconds: Math.round((now - e.at) / 1000), msg: e.msg })),
      localStorageKB: Math.round((localStorageChars * 2) / 1024),
    };
  }

  public pulseSync(): void {
    this.setSyncing(true);
    if (this.syncPulseTimer) clearTimeout(this.syncPulseTimer);
    this.syncPulseTimer = setTimeout(() => {
      if (this.activeSyncOps === 0) {
        this.setSyncing(false);
      }
    }, 1200);
  }

  public runCloudWrite(op: () => Promise<any>, label: string = 'cloud-write'): void {
    const db = getFirebaseFirestore();
    if (!db) return;
    const opId = this.startSyncOp(label);
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      this.endSyncOp(opId);
    };
    // Firestore only resolves a write once the server acknowledges it; a write that never gets
    // acknowledged must not keep the sync icon spinning forever (it still completes later).
    const timeout = setTimeout(() => {
      if (!ended) this.recordError(`${label}: sin confirmación del servidor tras 20 s`);
      end();
    }, 20000);
    op()
      .catch((e) => {
        console.error('Cloud write error:', e);
        this.recordError(`${label}: ${e?.code || ''} ${e?.message || e}`);
      })
      .finally(() => {
        clearTimeout(timeout);
        end();
      });
  }

  private setSyncing(syncing: boolean): void {
    if (this.isSyncing !== syncing) {
      this.isSyncing = syncing;
      for (const listener of this.syncListeners) {
        listener(syncing);
      }
    }
  }

  public subscribeFirestoreError(cb: (error: string | null) => void): () => void {
    this.firestoreErrorListeners.push(cb);
    cb(this.lastFirestoreError);
    return () => {
      this.firestoreErrorListeners = this.firestoreErrorListeners.filter((l) => l !== cb);
    };
  }

  private notifyFirestoreError(error: string | null) {
    if (error) this.recordError(error);
    this.lastFirestoreError = error;
    for (const listener of this.firestoreErrorListeners) {
      listener(error);
    }
  }

  // ----------------- Outbox Sync Engine -----------------
  public async processSyncOutbox(): Promise<void> {
    if (this.isProcessingOutbox) return;
    const db = getFirebaseFirestore();
    if (!db || !navigator.onLine) {
      this.notifyPendingCount();
      return;
    }

    const outbox = getSyncOutbox();
    if (outbox.length === 0) {
      this.notifyPendingCount();
      return;
    }

    this.isProcessingOutbox = true;
    const outboxOpId = this.startSyncOp(`outbox(${outbox.length})`);

    try {
      const remaining: SyncEvent[] = [];

      for (const event of outbox) {
        try {
          switch (event.type) {
            case 'SALE_CREATED': {
              const sale = event.payload.sale as Sale;
              const items = (event.payload.items || []) as { productId: string; quantity: number }[];
              await runTransaction(db, async (tx) => {
                const existing = await readExistingProductIds(tx, db, items);
                tx.set(doc(db, 'sales', sale.id), cleanFirestoreData(sale));
                applyStockDeltas(tx, db, items, existing, -1);
              });
              break;
            }

            case 'SALE_CANCELLED': {
              const { saleId, cancelledAt, cancellationReason, items } = event.payload;
              const cancelData: Record<string, any> = {
                status: 'cancelled',
                cancelledAt: cancelledAt || Date.now(),
              };
              if (cancellationReason) {
                cancelData.cancellationReason = cancellationReason;
              }
              const cancelItems = (items || []) as { productId: string; quantity: number }[];
              await runTransaction(db, async (tx) => {
                const saleRef = doc(db, 'sales', saleId);
                const saleSnap = await tx.get(saleRef);
                // If the sale is not in the cloud there is nothing to cancel or restock there.
                // A merge-set here would create a sale doc with only status/folio, which then
                // collides with real folios and makes every device renumber in a loop.
                if (!saleSnap.exists()) return;
                const existing = await readExistingProductIds(tx, db, cancelItems);
                tx.update(saleRef, cancelData);
                applyStockDeltas(tx, db, cancelItems, existing, 1);
              });
              break;
            }

            case 'LOCATION_SAVED': {
              await setDoc(doc(db, 'locations', event.entityId), cleanFirestoreData(event.payload));
              break;
            }

            case 'LOCATION_DELETED': {
              await deleteDoc(doc(db, 'locations', event.entityId));
              break;
            }

            case 'PRODUCT_SAVED': {
              const original = event.payload as Product;
              const payload = restoreProductImages(original);
              if (hasPlaceholder(original) && !productImageCache.has(original.id)) {
                // Photos not available on this device: update everything except the photos so
                // the cloud copy keeps them.
                const { imageUrl: _i, images: _imgs, ...rest } = payload;
                await setDoc(doc(db, 'products', event.entityId), cleanFirestoreData(rest), { merge: true });
              } else {
                await setDoc(doc(db, 'products', event.entityId), cleanFirestoreData(payload));
              }
              break;
            }

            case 'PRODUCT_DELETED': {
              await deleteDoc(doc(db, 'products', event.entityId));
              break;
            }

            case 'CATEGORY_SAVED': {
              await setDoc(doc(db, 'categories', event.entityId), cleanFirestoreData(event.payload));
              break;
            }

            case 'CATEGORY_DELETED': {
              await deleteDoc(doc(db, 'categories', event.entityId));
              break;
            }

            case 'PROMOTION_SAVED': {
              await setDoc(doc(db, 'promotions', event.entityId), cleanFirestoreData(event.payload));
              break;
            }

            case 'PROMOTION_DELETED': {
              await deleteDoc(doc(db, 'promotions', event.entityId));
              break;
            }

            case 'USER_SAVED': {
              await setDoc(doc(db, 'authorized_users', event.entityId), cleanFirestoreData(event.payload));
              break;
            }

            case 'USER_DELETED': {
              await deleteDoc(doc(db, 'authorized_users', event.entityId));
              break;
            }

            default:
              console.warn('Unknown sync event type:', (event as any).type);
          }
        } catch (err: any) {
          console.error(`Failed to sync event ${event.type} (${event.id}):`, err);
          event.retryCount = (event.retryCount || 0) + 1;
          const isNetworkError = !navigator.onLine || err?.code === 'unavailable' || err?.message?.includes('network');
          if (isNetworkError) {
            remaining.push(event, ...outbox.slice(outbox.indexOf(event) + 1));
            break;
          } else if (event.retryCount < 5) {
            remaining.push(event);
          } else {
            console.error(`Discarding event ${event.id} after ${event.retryCount} failed attempts`);
          }
        }
      }

      saveSyncOutbox(remaining);
      this.notifyPendingCount();
    } finally {
      this.isProcessingOutbox = false;
      this.endSyncOp(outboxOpId);
    }
  }

  // ----------------- Real-Time Subscriptions -----------------

  // Subscribe to Locations
  public subscribeLocations(onUpdate: (locations: Location[]) => void): () => void {
    this.locationListeners.push(onUpdate);

    const local = getLocalData<Location[]>(LOCAL_LOCATIONS_KEY, []);
    onUpdate(local);

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.locationListeners = this.locationListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'locations');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        this.notifyFirestoreError(null);
        this.recordSnapshot('locations', snapshot);
        const firestoreLocations: Location[] = [];
        snapshot.forEach((docSnap) => {
          firestoreLocations.push(docSnap.data() as Location);
        });

        // 1. Exclude tombstoned locations (deleted offline or online)
        const activeLocations = firestoreLocations.filter((l) => !isTombstoned('locations', l.id));

        // 2. Preserve any local locations with pending LOCATION_SAVED in outbox
        const outbox = getSyncOutbox();
        const pendingSaves = outbox.filter((e) => e.type === 'LOCATION_SAVED');
        for (const ev of pendingSaves) {
          if (!activeLocations.some((l) => l.id === ev.entityId) && ev.payload) {
            activeLocations.push(ev.payload as Location);
          }
        }

        setLocalData(LOCAL_LOCATIONS_KEY, activeLocations);
        this.notifyLocations(activeLocations);
      },
      (error) => {
        console.warn('Firestore locations error:', error);
        this.notifyFirestoreError(error.message);
      }
    );
    this.unsubscribers.push(unsub);

    return () => {
      this.locationListeners = this.locationListeners.filter((l) => l !== onUpdate);
      unsub();
    };
  }

  // Subscribe to Products
  public subscribeProducts(onUpdate: (products: Product[]) => void): () => void {
    this.productListeners.push(onUpdate);

    const local = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    if (local.length > 0) {
      if (!this.lastNotifiedProducts) this.lastNotifiedProducts = local;
      onUpdate(local.map(restoreProductImages));
    } else {
      onUpdate(SAMPLE_PRODUCTS);
    }

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.productListeners = this.productListeners.filter((l) => l !== onUpdate);
      };
    }

    this.startFirestoreWatchdog();

    const colRef = collection(db, 'products');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        this.notifyFirestoreError(null);
        this.recordSnapshot('products', snapshot);
        const firestoreProducts: Product[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Product;
          // Skip incomplete docs (e.g. stock-only docs left by sales of deleted products):
          // they have no name/price and would crash sorting and rendering.
          if (typeof data?.name !== 'string' || typeof data?.price !== 'number') return;
          firestoreProducts.push({ ...data, id: data.id || docSnap.id });
        });

        // 1. Exclude tombstoned products
        const nonDeleted = firestoreProducts.filter((p) => !isTombstoned('products', p.id));
        this.cloudProducts = new Map(firestoreProducts.map((p) => [p.id, { name: p.name, rank: p.catalogRank }]));
        this.scheduleCatalogRankSync();

        // 2. Merge with local products to protect offline stock changes
        const localCurrent = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
        const localMap = new Map(localCurrent.map((p) => [p.id, p]));

        // Calculate pending deductions from uncommitted SALE_CREATED events in outbox
        const outbox = getSyncOutbox();
        const pendingSales = outbox.filter((e) => e.type === 'SALE_CREATED');
        const pendingDeductions: Record<string, number> = {};
        for (const ps of pendingSales) {
          const items = ps.payload?.items || [];
          for (const item of items) {
            pendingDeductions[item.productId] = (pendingDeductions[item.productId] || 0) + (item.quantity || 0);
          }
        }

        const mergedProducts: Product[] = nonDeleted.map((fsProd) => {
          const localProd = localMap.get(fsProd.id);
          if (!localProd) return fsProd;

          const localUpdated = localProd.updatedAt || 0;
          const fsUpdated = fsProd.updatedAt || 0;

          // If local product has newer updatedAt than Firestore, keep local
          if (localUpdated > fsUpdated) {
            return localProd;
          }

          // If there are pending sales in outbox deducting this product, apply remaining deductions
          if (pendingDeductions[fsProd.id] && fsProd.trackStock) {
            return {
              ...fsProd,
              stock: Math.max(0, fsProd.stock - pendingDeductions[fsProd.id]),
              updatedAt: Math.max(localProd.updatedAt || 0, fsProd.updatedAt || 0),
            };
          }

          // If we are currently offline and local stock was lower, keep local
          if (!navigator.onLine && localProd.trackStock && localProd.stock < fsProd.stock) {
            return localProd;
          }

          return fsProd;
        });

        // 3. Add any pending locally created products not yet in Firestore
        const pendingProdSaves = outbox.filter((e) => e.type === 'PRODUCT_SAVED');
        for (const ev of pendingProdSaves) {
          if (!mergedProducts.some((p) => p.id === ev.entityId) && ev.payload) {
            mergedProducts.push(ev.payload as Product);
          }
        }

        mergedProducts.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setLocalData(LOCAL_PRODUCTS_KEY, mergedProducts);
        this.notifyProducts(mergedProducts);
      },
      (error) => {
        console.warn('Firestore products error (fallback local):', error);
        this.notifyFirestoreError(error.message);
        const current = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
        if (current.length === 0) {
          this.notifyProducts(SAMPLE_PRODUCTS);
        }
      }
    );
    this.unsubscribers.push(unsub);

    return () => {
      this.productListeners = this.productListeners.filter((l) => l !== onUpdate);
      unsub();
    };
  }

  // Subscribe to Categories
  public subscribeCategories(onUpdate: (categories: Category[]) => void): () => void {
    this.categoryListeners.push(onUpdate);

    const local = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []);
    if (local.length > 0) {
      onUpdate(local);
    } else {
      onUpdate(SAMPLE_CATEGORIES);
    }

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.categoryListeners = this.categoryListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'categories');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        this.notifyFirestoreError(null);
        this.recordSnapshot('categories', snapshot);
        const firestoreCategories: Category[] = [];
        snapshot.forEach((docSnap) => {
          firestoreCategories.push(docSnap.data() as Category);
        });

        const activeCategories = firestoreCategories.filter((c) => !isTombstoned('categories', c.id));

        const outbox = getSyncOutbox();
        const pendingSaves = outbox.filter((e) => e.type === 'CATEGORY_SAVED');
        for (const ev of pendingSaves) {
          if (!activeCategories.some((c) => c.id === ev.entityId) && ev.payload) {
            activeCategories.push(ev.payload as Category);
          }
        }

        setLocalData(LOCAL_CATEGORIES_KEY, activeCategories);
        this.notifyCategories(activeCategories);
      },
      (error) => {
        console.warn('Firestore categories error:', error);
        this.notifyFirestoreError(error.message);
        const current = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []);
        if (current.length === 0) {
          this.notifyCategories(SAMPLE_CATEGORIES);
        }
      }
    );
    this.unsubscribers.push(unsub);

    return () => {
      this.categoryListeners = this.categoryListeners.filter((l) => l !== onUpdate);
      unsub();
    };
  }

  // Subscribe to Sales
  public subscribeSales(onUpdate: (sales: Sale[]) => void): () => void {
    this.saleListeners.push(onUpdate);

    const local = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
    onUpdate(local);

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.saleListeners = this.saleListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'sales');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        this.notifyFirestoreError(null);
        this.recordSnapshot('sales', snapshot);
        const currentLocal = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
        const localMap = new Map(currentLocal.map((s) => [s.id, s]));

        const firestoreIds = new Set<string>();
        const mergedSales: Sale[] = [];
        const cloudSales: Sale[] = [];

        snapshot.forEach((docSnap) => {
          const raw = docSnap.data() as Sale;
          // Skip incomplete docs (e.g. only status/cancelledAt/folio, left by cancelling a sale
          // that was not in the cloud). They have no createdAt, break sorting and steal folios.
          if (typeof raw?.createdAt !== 'number') return;
          const fsSale: Sale = { ...raw, id: raw.id || docSnap.id };
          firestoreIds.add(fsSale.id);
          cloudSales.push(fsSale);
          const localSale = localMap.get(fsSale.id);

          // If locally cancelled and Firestore has not received the cancellation yet, keep local cancelled status
          if (localSale && localSale.status === 'cancelled' && fsSale.status !== 'cancelled') {
            mergedSales.push({ ...fsSale, ...localSale });
          } else {
            mergedSales.push(fsSale);
          }
        });

        // Sync local sales not yet in Firestore (made offline / pending outbox)
        const unsynced = currentLocal.filter(
          (s) => s?.id && typeof s.createdAt === 'number' && !firestoreIds.has(s.id)
        );
        for (const s of unsynced) {
          mergedSales.push(s);
        }

        // Deduplicate any duplicates by sale ID
        const seenIds = new Set<string>();
        const uniqueSales: Sale[] = [];
        for (const s of mergedSales) {
          if (!seenIds.has(s.id)) {
            seenIds.add(s.id);
            uniqueSales.push(s);
          }
        }

        // Deduplicate folios if any collision exists
        uniqueSales.sort((a, b) => a.createdAt - b.createdAt);
        const seenFolios = new Set<string>();
        let maxFolioNumber = 0;
        for (const s of uniqueSales) {
          const match = typeof s.folio === 'string' ? s.folio.match(/(\d+)(?!.*\d)/) : null;
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxFolioNumber) {
              maxFolioNumber = num;
            }
          }
        }

        const salesToUpdateInDb: Sale[] = [];
        for (const s of uniqueSales) {
          if (!s.folio || seenFolios.has(s.folio)) {
            maxFolioNumber += 1;
            s.folio = `#T-${maxFolioNumber.toString().padStart(4, '0')}`;
            // Only write folios back for sales that exist in the cloud; local-only sales get
            // their folio uploaded with the sale itself.
            if (firestoreIds.has(s.id)) {
              salesToUpdateInDb.push(s);
            }
          }
          if (s.folio) {
            seenFolios.add(s.folio);
          }
        }

        if (salesToUpdateInDb.length > 0) {
          this.runCloudWrite(async () => {
            const batch = writeBatch(db);
            for (const s of salesToUpdateInDb) {
              batch.update(doc(db, 'sales', s.id), { folio: s.folio });
            }
            const counterRef = doc(db, 'metadata', 'counters');
            batch.set(counterRef, { lastFolioNumber: maxFolioNumber, updatedAt: Date.now() }, { merge: true });
            await batch.commit();
          }, `folios(${salesToUpdateInDb.map((s) => s.folio).join(',')})`);
        }

        uniqueSales.sort((a, b) => b.createdAt - a.createdAt);
        setLocalData(LOCAL_SALES_KEY, uniqueSales);
        this.notifySales(uniqueSales);
        this.cloudSalesForRanking = cloudSales;
        this.scheduleCatalogRankSync();
      },
      (error) => {
        console.warn('Firestore sales error:', error);
        this.notifyFirestoreError(error.message);
      }
    );
    this.unsubscribers.push(unsub);

    return () => {
      this.saleListeners = this.saleListeners.filter((l) => l !== onUpdate);
      unsub();
    };
  }

  // Subscribe to Promotions
  public subscribePromotions(onUpdate: (promotions: Promotion[]) => void): () => void {
    this.promotionListeners.push(onUpdate);

    const local = getLocalData<Promotion[]>(LOCAL_PROMOTIONS_KEY, []);
    onUpdate(local);

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.promotionListeners = this.promotionListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'promotions');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        this.notifyFirestoreError(null);
        this.recordSnapshot('promotions', snapshot);
        const firestorePromotions: Promotion[] = [];
        snapshot.forEach((docSnap) => {
          firestorePromotions.push(docSnap.data() as Promotion);
        });

        const activePromotions = firestorePromotions.filter((pr) => !isTombstoned('promotions', pr.id));

        const outbox = getSyncOutbox();
        const pendingSaves = outbox.filter((e) => e.type === 'PROMOTION_SAVED');
        for (const ev of pendingSaves) {
          if (!activePromotions.some((pr) => pr.id === ev.entityId) && ev.payload) {
            activePromotions.push(ev.payload as Promotion);
          }
        }

        activePromotions.sort((a, b) => b.createdAt - a.createdAt);
        setLocalData(LOCAL_PROMOTIONS_KEY, activePromotions);
        this.notifyPromotions(activePromotions);
      },
      (error) => {
        console.warn('Firestore promotions error:', error);
        this.notifyFirestoreError(error.message);
      }
    );
    this.unsubscribers.push(unsub);

    return () => {
      this.promotionListeners = this.promotionListeners.filter((l) => l !== onUpdate);
      unsub();
    };
  }

  // Subscribe to Authorized Users
  public subscribeAuthorizedUsers(onUpdate: (users: AuthorizedUser[]) => void): () => void {
    this.authorizedUserListeners.push(onUpdate);

    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    onUpdate(local);

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.authorizedUserListeners = this.authorizedUserListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'authorized_users');
    const unsub = onSnapshot(
      colRef,
      (snapshot) => {
        this.recordSnapshot('authorized_users', snapshot);
        this.notifyFirestoreError(null);
        const users: AuthorizedUser[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Partial<AuthorizedUser>;
          // Skip incomplete docs (e.g. presence-only docs with just lastSeenAt): without
          // email/role/status they would crash the list and lock every user out.
          if (!data?.role || !data?.status) return;
          const email = (typeof data.email === 'string' && data.email ? data.email : docSnap.id).toLowerCase().trim();
          users.push({ ...(data as AuthorizedUser), email });
        });

        const activeUsers = users.filter((u) => !isTombstoned('authorized_users', u.email.toLowerCase().trim()));

        const outbox = getSyncOutbox();
        const pendingSaves = outbox.filter((e) => e.type === 'USER_SAVED');
        for (const ev of pendingSaves) {
          if (!activeUsers.some((u) => u.email.toLowerCase().trim() === ev.entityId.toLowerCase().trim()) && ev.payload) {
            activeUsers.push(ev.payload as AuthorizedUser);
          }
        }

        users.sort((a, b) => a.addedAt - b.addedAt);
        setLocalData(LOCAL_AUTHORIZED_USERS_KEY, activeUsers);
        this.notifyAuthorizedUsers(activeUsers);
      },
      (error) => {
        console.warn('Firestore authorized_users error:', error);
        this.notifyFirestoreError(error.message);
      }
    );
    this.unsubscribers.push(unsub);

    return () => {
      this.authorizedUserListeners = this.authorizedUserListeners.filter((l) => l !== onUpdate);
      unsub();
    };
  }

  // Notifiers
  private notifyLocations(locations: Location[]) {
    for (const listener of this.locationListeners) {
      listener(locations);
    }
  }

  private lastNotifiedProducts: Product[] | null = null;

  private notifyProducts(products: Product[]) {
    this.lastNotifiedProducts = products;
    const withImages = products.map(restoreProductImages);
    for (const listener of this.productListeners) {
      listener(withImages);
    }
  }

  /** Loads the photo cache from IndexedDB and migrates photos still kept in localStorage. */
  private async initProductImages(): Promise<void> {
    const stored = await loadAllProductImages();
    for (const [id, imgs] of stored) {
      if (!productImageCache.has(id)) productImageCache.set(id, imgs);
    }
    // One-time migration: products saved before this change still carry their photos in
    // localStorage. Re-saving them moves the photos to IndexedDB and frees the space.
    const local = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    if (local.some(hasRealImages)) {
      setLocalData(LOCAL_PRODUCTS_KEY, local);
    }
    if (this.lastNotifiedProducts) {
      this.notifyProducts(this.lastNotifiedProducts);
    }
  }

  private notifyCategories(categories: Category[]) {
    for (const listener of this.categoryListeners) {
      listener(categories);
    }
  }

  private notifySales(sales: Sale[]) {
    for (const listener of this.saleListeners) {
      listener(sales);
    }
  }

  private notifyPromotions(promotions: Promotion[]) {
    for (const listener of this.promotionListeners) {
      listener(promotions);
    }
  }

  private notifyAuthorizedUsers(users: AuthorizedUser[]) {
    for (const listener of this.authorizedUserListeners) {
      listener(users);
    }
  }

  // ----------------- Data Mutations -----------------

  // Save / Update Location
  public async saveLocation(location: Location): Promise<void> {
    removeTombstone('locations', location.id);
    const local = getLocalData<Location[]>(LOCAL_LOCATIONS_KEY, []);
    const idx = local.findIndex((l) => l.id === location.id);
    if (idx >= 0) {
      local[idx] = location;
    } else {
      local.push(location);
    }
    setLocalData(LOCAL_LOCATIONS_KEY, local);
    this.notifyLocations(local);

    queueSyncEvent('LOCATION_SAVED', location.id, location);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Delete Location
  public async deleteLocation(locationId: string): Promise<void> {
    addTombstone('locations', locationId);
    const local = getLocalData<Location[]>(LOCAL_LOCATIONS_KEY, []).filter((l) => l.id !== locationId);
    setLocalData(LOCAL_LOCATIONS_KEY, local);
    this.notifyLocations(local);

    queueSyncEvent('LOCATION_DELETED', locationId);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Save / Update Product
  public async saveProduct(product: Product): Promise<void> {
    removeTombstone('products', product.id);
    const prodToSave: Product = {
      ...product,
      updatedAt: product.updatedAt || Date.now(),
    };
    const local = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    const idx = local.findIndex((p) => p.id === prodToSave.id);
    if (idx >= 0) {
      local[idx] = prodToSave;
    } else {
      local.push(prodToSave);
    }
    setLocalData(LOCAL_PRODUCTS_KEY, local);
    this.notifyProducts(local);

    queueSyncEvent('PRODUCT_SAVED', prodToSave.id, prodToSave);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Delete Product
  public async deleteProduct(productId: string): Promise<void> {
    addTombstone('products', productId);
    const local = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []).filter((p) => p.id !== productId);
    setLocalData(LOCAL_PRODUCTS_KEY, local);
    this.notifyProducts(local);

    queueSyncEvent('PRODUCT_DELETED', productId);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Save Category
  public async saveCategory(category: Category): Promise<void> {
    removeTombstone('categories', category.id);
    const local = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []);
    const idx = local.findIndex((c) => c.id === category.id);
    if (idx >= 0) {
      local[idx] = category;
    } else {
      local.push(category);
    }
    setLocalData(LOCAL_CATEGORIES_KEY, local);
    this.notifyCategories(local);

    queueSyncEvent('CATEGORY_SAVED', category.id, category);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Delete Category
  public async deleteCategory(categoryId: string): Promise<void> {
    addTombstone('categories', categoryId);
    const local = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []).filter((c) => c.id !== categoryId);
    setLocalData(LOCAL_CATEGORIES_KEY, local);
    this.notifyCategories(local);

    const prods = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    let modifiedProds = false;
    for (const p of prods) {
      if (p.categoryId === categoryId) {
        p.categoryId = undefined;
        p.updatedAt = Date.now();
        modifiedProds = true;
      }
    }
    if (modifiedProds) {
      setLocalData(LOCAL_PRODUCTS_KEY, prods);
      this.notifyProducts(prods);
    }

    queueSyncEvent('CATEGORY_DELETED', categoryId);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Save Promotion
  public async savePromotion(promotion: Promotion): Promise<void> {
    removeTombstone('promotions', promotion.id);
    const local = getLocalData<Promotion[]>(LOCAL_PROMOTIONS_KEY, []);
    const idx = local.findIndex((p) => p.id === promotion.id);
    if (idx >= 0) {
      local[idx] = promotion;
    } else {
      local.push(promotion);
    }
    setLocalData(LOCAL_PROMOTIONS_KEY, local);
    this.notifyPromotions(local);

    queueSyncEvent('PROMOTION_SAVED', promotion.id, promotion);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Delete Promotion
  public async deletePromotion(promotionId: string): Promise<void> {
    addTombstone('promotions', promotionId);
    const local = getLocalData<Promotion[]>(LOCAL_PROMOTIONS_KEY, []).filter((p) => p.id !== promotionId);
    setLocalData(LOCAL_PROMOTIONS_KEY, local);
    this.notifyPromotions(local);

    queueSyncEvent('PROMOTION_DELETED', promotionId);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Allocate next unique Folio for sales (atomic in Firestore, fallback to local max)
  public async allocateNextFolio(): Promise<string> {
    const db = getFirebaseFirestore();
    const localSales = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
    let maxKnown = 0;
    for (const s of localSales) {
      if (s && typeof s.folio === 'string') {
        const match = s.folio.match(/(\d+)(?!.*\d)/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxKnown) {
            maxKnown = num;
          }
        }
      }
    }

    if (db) {
      try {
        const counterRef = doc(db, 'metadata', 'counters');
        const nextNum = await runTransaction(db, async (tx) => {
          const snap = await tx.get(counterRef);
          let current = 0;
          if (snap.exists()) {
            const data = snap.data();
            current = typeof data.lastFolioNumber === 'number' ? data.lastFolioNumber : 0;
          }
          current = Math.max(current, maxKnown);
          const next = current + 1;
          tx.set(counterRef, { lastFolioNumber: next, updatedAt: Date.now() }, { merge: true });
          return next;
        });
        return `#T-${nextNum.toString().padStart(4, '0')}`;
      } catch (e) {
        console.warn('Folio atomic transaction failed, using local max fallback:', e);
      }
    }

    const next = maxKnown + 1;
    return `#T-${next.toString().padStart(4, '0')}`;
  }

  // Record a Sale
  public async recordSale(sale: Sale): Promise<void> {
    const saleWithFlag: Sale = {
      ...sale,
      items: sale.items || [],
      deductedFromStock: true,
    };
    const localSales = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
    localSales.unshift(saleWithFlag);
    setLocalData(LOCAL_SALES_KEY, localSales);
    this.notifySales(localSales);

    const localProducts = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    const itemsPayload: { productId: string; quantity: number }[] = [];
    for (const item of saleWithFlag.items) {
      const prod = localProducts.find((p) => p.id === item.productId);
      if (prod && prod.trackStock) {
        prod.stock = Math.max(0, prod.stock - item.quantity);
        prod.updatedAt = Date.now();
        itemsPayload.push({ productId: item.productId, quantity: item.quantity });
      }
    }
    setLocalData(LOCAL_PRODUCTS_KEY, localProducts);
    this.notifyProducts(localProducts);

    queueSyncEvent('SALE_CREATED', saleWithFlag.id, { sale: saleWithFlag, items: itemsPayload });
    this.notifyPendingCount();
    try {
      this.processSyncOutbox();
    } catch (err) {
      console.warn('Failed to trigger processSyncOutbox during recordSale:', err);
    }
  }

  // Cancel a Sale (void sale & revert product inventory)
  public async cancelSale(saleId: string, reason?: string): Promise<boolean> {
    const localSales = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
    const saleIndex = localSales.findIndex((s) => s.id === saleId);
    if (saleIndex === -1) return false;

    const sale = localSales[saleIndex];
    if (sale.status === 'cancelled') return false; // Already cancelled

    // 1. Update sale status in local storage
    const updatedSale: Sale = {
      ...sale,
      status: 'cancelled',
      cancelledAt: Date.now(),
      cancellationReason: reason?.trim() || undefined,
    };
    localSales[saleIndex] = updatedSale;
    setLocalData(LOCAL_SALES_KEY, localSales);
    this.notifySales(localSales);

    // 2. Revert inventory (increment stock for tracked items)
    const localProducts = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    const itemsPayload: { productId: string; quantity: number }[] = [];
    for (const item of (sale.items || [])) {
      const prod = localProducts.find((p) => p.id === item.productId);
      if (prod && prod.trackStock) {
        prod.stock = (prod.stock || 0) + item.quantity;
        prod.updatedAt = Date.now();
        itemsPayload.push({ productId: item.productId, quantity: item.quantity });
      }
    }
    setLocalData(LOCAL_PRODUCTS_KEY, localProducts);
    this.notifyProducts(localProducts);

    // 3. Queue sync event for cancelled sale & stock restore
    queueSyncEvent('SALE_CANCELLED', sale.id, {
      saleId: sale.id,
      cancelledAt: updatedSale.cancelledAt,
      cancellationReason: updatedSale.cancellationReason,
      items: itemsPayload,
    });
    this.notifyPendingCount();
    try {
      this.processSyncOutbox();
    } catch (err) {
      console.warn('Failed to trigger processSyncOutbox during cancelSale:', err);
    }

    return true;
  }

  // Update user presence (heartbeat)
  public async updateUserPresence(email: string, locationName?: string): Promise<void> {
    const db = getFirebaseFirestore();
    const sanitizedEmail = email.toLowerCase().trim();
    if (!sanitizedEmail) return;

    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    const user = local.find((u) => u.email.toLowerCase() === sanitizedEmail);
    const now = Date.now();
    if (user) {
      user.lastSeenAt = now;
      if (locationName) {
        user.lastSeenLocationName = locationName;
      }
      setLocalData(LOCAL_AUTHORIZED_USERS_KEY, local);
      this.notifyAuthorizedUsers(local);
    }

    if (db && navigator.onLine) {
      const presenceData: Record<string, any> = {
        lastSeenAt: now,
      };
      if (locationName) {
        presenceData.lastSeenLocationName = locationName;
      }
      // updateDoc (not a merge-set) so a deleted user is never recreated as an email-less
      // presence-only doc, which would break loading the authorized users list for everyone.
      this.runCloudWrite(() =>
        updateDoc(doc(db, 'authorized_users', sanitizedEmail), presenceData).catch((e) => {
          if (e?.code !== 'not-found') throw e;
        }),
        'presence'
      );
    }
  }

  // Save or update an Authorized User
  public async saveAuthorizedUser(user: AuthorizedUser): Promise<void> {
    const sanitizedEmail = user.email.toLowerCase().trim();
    const userToSave: AuthorizedUser = {
      ...user,
      id: sanitizedEmail,
      email: sanitizedEmail,
    };

    removeTombstone('authorized_users', sanitizedEmail);
    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    const idx = local.findIndex((u) => u.email.toLowerCase() === sanitizedEmail);
    if (idx >= 0) {
      local[idx] = userToSave;
    } else {
      local.push(userToSave);
    }

    setLocalData(LOCAL_AUTHORIZED_USERS_KEY, local);
    this.notifyAuthorizedUsers(local);

    queueSyncEvent('USER_SAVED', sanitizedEmail, userToSave);
    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  // Delete an Authorized User (immune to superadmin deletion only if last remaining)
  public async deleteAuthorizedUser(email: string): Promise<boolean> {
    const sanitizedEmail = email.toLowerCase().trim();

    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    const targetUser = local.find((u) => u.email.toLowerCase() === sanitizedEmail);

    // Protection: Ensure at least one superadmin remains in the system
    const activeSuperAdmins = local.filter((u) => u.role === 'superadmin' && u.status === 'active');
    if (targetUser?.role === 'superadmin' && activeSuperAdmins.length <= 1) {
      console.warn('Cannot delete the last remaining superadmin:', sanitizedEmail);
      return false;
    }

    addTombstone('authorized_users', sanitizedEmail);
    const filtered = local.filter((u) => u.email.toLowerCase() !== sanitizedEmail);
    setLocalData(LOCAL_AUTHORIZED_USERS_KEY, filtered);
    this.notifyAuthorizedUsers(filtered);

    queueSyncEvent('USER_DELETED', sanitizedEmail);
    this.notifyPendingCount();
    this.processSyncOutbox();
    return true;
  }

  // Bootstrap initial SuperAdmin if no users exist in Firestore
  public async bootstrapInitialSuperAdmin(email: string, displayName?: string): Promise<AuthorizedUser | null> {
    const sanitizedEmail = email.toLowerCase().trim();
    if (!sanitizedEmail) return null;

    const db = getFirebaseFirestore();
    if (!db) {
      console.warn('Cannot bootstrap superadmin: Firestore not configured.');
      return null;
    }

    try {
      const snap = await getDocs(collection(db, 'authorized_users'));
      if (!snap.empty) {
        return null;
      }
    } catch (e) {
      console.warn('Error checking authorized_users in Firestore before bootstrap:', e);
      return null;
    }

    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    if (local.length === 0) {
      const superAdminUser: AuthorizedUser = {
        id: sanitizedEmail,
        email: sanitizedEmail,
        displayName: displayName || sanitizedEmail.split('@')[0],
        role: 'superadmin',
        isPermanent: true,
        addedAt: Date.now(),
        addedBy: 'Sistema (Propietario Inicial)',
        status: 'active',
      };
      await this.saveAuthorizedUser(superAdminUser);
      return superAdminUser;
    }
    return null;
  }

  // Seed sample data
  public async seedSampleData(): Promise<void> {
    setLocalData(LOCAL_LOCATIONS_KEY, SAMPLE_LOCATIONS);
    setLocalData(LOCAL_CATEGORIES_KEY, SAMPLE_CATEGORIES);
    setLocalData(LOCAL_PRODUCTS_KEY, SAMPLE_PRODUCTS);
    setLocalData(LOCAL_PROMOTIONS_KEY, SAMPLE_PROMOTIONS);
    this.notifyLocations(SAMPLE_LOCATIONS);
    this.notifyCategories(SAMPLE_CATEGORIES);
    this.notifyProducts(SAMPLE_PRODUCTS);
    this.notifyPromotions(SAMPLE_PROMOTIONS);

    for (const loc of SAMPLE_LOCATIONS) {
      queueSyncEvent('LOCATION_SAVED', loc.id, loc);
    }
    for (const cat of SAMPLE_CATEGORIES) {
      queueSyncEvent('CATEGORY_SAVED', cat.id, cat);
    }
    for (const prod of SAMPLE_PRODUCTS) {
      queueSyncEvent('PRODUCT_SAVED', prod.id, prod);
    }
    for (const promo of SAMPLE_PROMOTIONS) {
      queueSyncEvent('PROMOTION_SAVED', promo.id, promo);
    }

    this.notifyPendingCount();
    this.processSyncOutbox();
  }

  public cleanup(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers = [];
    this.productListeners = [];
    this.categoryListeners = [];
    this.saleListeners = [];
    this.locationListeners = [];
    this.promotionListeners = [];
    this.authorizedUserListeners = [];
    this.pendingCountListeners = [];
  }
}

export const dataManager = new DataManager();

// Lets support read the sync state from the browser console: __kuvoSyncDiagnostics()
(window as any).__kuvoSyncDiagnostics = () => dataManager.getSyncDiagnostics();
