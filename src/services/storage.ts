import type { Product, Category, Sale, Location, Promotion, AuthorizedUser } from '../types/pos';
import { getFirebaseFirestore, getSavedFirebaseConfig } from './firebase';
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
const ACTIVE_LOCATION_KEY = 'pos_active_location_id';
const CATALOG_VERSION_KEY = 'pos_catalog_version';
const CURRENT_VERSION = 'v6_multicategory';

const DELETED_PRODUCTS_KEY = 'pos_deleted_products_set';
const DELETED_CATEGORIES_KEY = 'pos_deleted_categories_set';
const DELETED_LOCATIONS_KEY = 'pos_deleted_locations_set';
const DELETED_PROMOTIONS_KEY = 'pos_deleted_promotions_set';

// ----------------- Device Management -----------------
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getDeviceName(): string {
  return localStorage.getItem(DEVICE_NAME_KEY) || 'Celular Principal';
}

export function setDeviceName(name: string): void {
  localStorage.setItem(DEVICE_NAME_KEY, name.trim());
}

// ----------------- Active Location Helpers -----------------
export function getActiveLocationId(): string {
  const saved = localStorage.getItem(ACTIVE_LOCATION_KEY);
  return saved || 'loc_tianguis';
}

export function setActiveLocationId(id: string): void {
  localStorage.setItem(ACTIVE_LOCATION_KEY, id);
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
    id: 'prod_pokeball',
    name: 'Llavero Pokéball',
    sku: 'LLAV-POKE',
    price: 40,
    cost: 15,
    stock: 25,
    trackStock: true,
    minStockAlert: 5,
    categoryId: 'cat_llaveros',
    color: '#ef4444',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'prod_gengar',
    name: 'Llavero Gengar',
    sku: 'LLAV-GENG',
    price: 40,
    cost: 15,
    stock: 12,
    trackStock: true,
    minStockAlert: 3,
    categoryId: 'cat_llaveros',
    color: '#a855f7',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // De $60
  {
    id: 'prod_dragon_largo',
    name: 'Dragón Largo',
    sku: 'FIG-60-DRAG',
    price: 60,
    cost: 20,
    stock: 10,
    trackStock: true,
    minStockAlert: 2,
    categoryId: 'cat_de60',
    color: '#f59e0b',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // De $120
  {
    id: 'prod_trex_blanco',
    name: 'T-Rex Blanco',
    sku: 'FIG-120-TREX',
    price: 120,
    cost: 45,
    stock: 8,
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

export function setLocalData<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error(`Error saving ${key} to localStorage:`, e);
  }
}

/**
 * Sanitizes objects before writing to Firebase Firestore.
 * Firestore strictly throws an uncaught error if ANY property has the value `undefined`.
 */
export function cleanFirestoreData<T extends Record<string, any>>(obj: T): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

// Ensure catalog migrations are handled without polluting clean devices with sample data
export function ensureInitialCatalog(): void {
  const version = localStorage.getItem(CATALOG_VERSION_KEY);
  if (version !== CURRENT_VERSION) {
    const existingProds = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    if (existingProds.length > 0) {
      // Migrate existing products: update any llaveros at $50 to $40
      const updated = existingProds.map((p) => {
        const isLlavero = p.categoryId === 'cat_llaveros' || p.name.toLowerCase().includes('llavero');
        if (isLlavero && p.price === 50) {
          return { ...p, price: 40, updatedAt: Date.now() };
        }
        return p;
      });
      setLocalData(LOCAL_PRODUCTS_KEY, updated);
    }
    localStorage.setItem(CATALOG_VERSION_KEY, CURRENT_VERSION);
  }
}

// ----------------- Data Store Layer -----------------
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

  constructor() {
    ensureInitialCatalog();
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

  public startSyncOp(): void {
    this.activeSyncOps++;
    this.setSyncing(true);
  }

  public endSyncOp(): void {
    this.activeSyncOps = Math.max(0, this.activeSyncOps - 1);
    if (this.activeSyncOps === 0) {
      this.setSyncing(false);
    }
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

  public runCloudWrite(op: () => Promise<any>): void {
    const db = getFirebaseFirestore();
    if (!db) return;
    this.startSyncOp();
    op()
      .catch((e) => {
        console.error('Cloud write error:', e);
      })
      .finally(() => {
        this.endSyncOp();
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
    this.lastFirestoreError = error;
    for (const listener of this.firestoreErrorListeners) {
      listener(error);
    }
  }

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
      async (snapshot) => {
        this.notifyFirestoreError(null);
        this.pulseSync();
        const firestoreLocations: Location[] = [];
        const firestoreIds = new Set<string>();
        snapshot.forEach((docSnap) => {
          const loc = docSnap.data() as Location;
          firestoreLocations.push(loc);
          firestoreIds.add(loc.id);
        });

        const currentLocal = getLocalData<Location[]>(LOCAL_LOCATIONS_KEY, []);
        const deletedIds = new Set(getLocalData<string[]>(DELETED_LOCATIONS_KEY, []));

        // Sync local locations not yet in Firestore and not deleted
        const unsynced = currentLocal.filter((l) => !firestoreIds.has(l.id) && !deletedIds.has(l.id));
        if (unsynced.length > 0) {
          for (const l of unsynced) {
            firestoreLocations.push(l);
            firestoreIds.add(l.id);
          }
          const batch = writeBatch(db);
          for (const l of unsynced) {
            batch.set(doc(db, 'locations', l.id), cleanFirestoreData(l));
          }
          batch.commit().catch((e) => {
            console.error('Error syncing locations to Firestore:', e);
          });
        }

        setLocalData(LOCAL_LOCATIONS_KEY, firestoreLocations);
        this.notifyLocations(firestoreLocations);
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
    onUpdate(local);

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.productListeners = this.productListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'products');
    const unsub = onSnapshot(
      colRef,
      async (snapshot) => {
        this.notifyFirestoreError(null);
        this.pulseSync();
        const firestoreProducts: Product[] = [];
        const firestoreIds = new Set<string>();
        const priceUpdates: Product[] = [];

        snapshot.forEach((docSnap) => {
          const p = docSnap.data() as Product;
          const isLlavero = p.categoryId === 'cat_llaveros' || p.name.toLowerCase().includes('llavero');
          if (isLlavero && p.price === 50) {
            p.price = 40;
            p.updatedAt = Date.now();
            priceUpdates.push(p);
          }
          firestoreProducts.push(p);
          firestoreIds.add(p.id);
        });

        if (priceUpdates.length > 0) {
          const batch = writeBatch(db);
          for (const p of priceUpdates) {
            batch.update(doc(db, 'products', p.id), { price: 40, updatedAt: Date.now() });
          }
          batch.commit().catch((e) => {
            console.error('Error updating llaveros prices in Firestore:', e);
          });
        }

        const currentLocal = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
        const deletedIds = new Set(getLocalData<string[]>(DELETED_PRODUCTS_KEY, []));

        // Sync local products not yet in Firestore and not deleted
        const unsynced = currentLocal.filter((p) => !firestoreIds.has(p.id) && !deletedIds.has(p.id));
        if (unsynced.length > 0) {
          for (const p of unsynced) {
            firestoreProducts.push(p);
            firestoreIds.add(p.id);
          }
          const batch = writeBatch(db);
          for (const p of unsynced) {
            batch.set(doc(db, 'products', p.id), cleanFirestoreData(p));
          }
          batch.commit().catch((e) => {
            console.error('Error syncing products to Firestore:', e);
          });
        }

        firestoreProducts.sort((a, b) => a.name.localeCompare(b.name));
        setLocalData(LOCAL_PRODUCTS_KEY, firestoreProducts);
        this.notifyProducts(firestoreProducts);
      },
      (error) => {
        console.warn('Firestore products error (fallback local):', error);
        this.notifyFirestoreError(error.message);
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
    onUpdate(local);

    const db = getFirebaseFirestore();
    if (!db) {
      return () => {
        this.categoryListeners = this.categoryListeners.filter((l) => l !== onUpdate);
      };
    }

    const colRef = collection(db, 'categories');
    const unsub = onSnapshot(
      colRef,
      async (snapshot) => {
        this.notifyFirestoreError(null);
        this.pulseSync();
        const firestoreCategories: Category[] = [];
        const firestoreIds = new Set<string>();
        snapshot.forEach((docSnap) => {
          const cat = docSnap.data() as Category;
          firestoreCategories.push(cat);
          firestoreIds.add(cat.id);
        });

        const currentLocal = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []);
        const deletedIds = new Set(getLocalData<string[]>(DELETED_CATEGORIES_KEY, []));

        // Sync local categories not yet in Firestore and not deleted
        const unsynced = currentLocal.filter((c) => !firestoreIds.has(c.id) && !deletedIds.has(c.id));
        if (unsynced.length > 0) {
          for (const c of unsynced) {
            firestoreCategories.push(c);
            firestoreIds.add(c.id);
          }
          const batch = writeBatch(db);
          for (const c of unsynced) {
            batch.set(doc(db, 'categories', c.id), cleanFirestoreData(c));
          }
          batch.commit().catch((e) => {
            console.error('Error syncing categories to Firestore:', e);
          });
        }

        setLocalData(LOCAL_CATEGORIES_KEY, firestoreCategories);
        this.notifyCategories(firestoreCategories);
      },
      (error) => {
        console.warn('Firestore categories error:', error);
        this.notifyFirestoreError(error.message);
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
        this.pulseSync();
        const sales: Sale[] = [];
        const firestoreIds = new Set<string>();
        snapshot.forEach((docSnap) => {
          const s = docSnap.data() as Sale;
          sales.push(s);
          firestoreIds.add(s.id);
        });

        // Sync local sales not yet in Firestore (e.g. made offline or before Firestore was created)
        const currentLocal = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
        const unsynced = currentLocal.filter((s) => !firestoreIds.has(s.id));
        if (unsynced.length > 0) {
          const batch = writeBatch(db);
          for (const s of unsynced) {
            sales.push(s);
            batch.set(doc(db, 'sales', s.id), cleanFirestoreData(s));
          }
          batch.commit().catch((e) => {
            console.error('Error syncing local sales to Firestore:', e);
          });
        }

        // Deduplicate any repeated folios (e.g. concurrent sales that both received #T-0001)
        sales.sort((a, b) => a.createdAt - b.createdAt);
        const seenFolios = new Set<string>();
        let maxFolioNumber = 0;
        for (const s of sales) {
          const match = s.folio.match(/(\d+)(?!.*\d)/);
          if (match) {
            const num = parseInt(match[1], 10);
            if (!isNaN(num) && num > maxFolioNumber) {
              maxFolioNumber = num;
            }
          }
        }

        const salesToUpdateInDb: Sale[] = [];
        for (const s of sales) {
          if (seenFolios.has(s.folio)) {
            maxFolioNumber += 1;
            s.folio = `#T-${maxFolioNumber.toString().padStart(4, '0')}`;
            salesToUpdateInDb.push(s);
          }
          seenFolios.add(s.folio);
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
          });
        }

        sales.sort((a, b) => b.createdAt - a.createdAt);
        setLocalData(LOCAL_SALES_KEY, sales);
        this.notifySales(sales);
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
      async (snapshot) => {
        this.notifyFirestoreError(null);
        this.pulseSync();
        const firestorePromotions: Promotion[] = [];
        const firestoreIds = new Set<string>();
        snapshot.forEach((docSnap) => {
          firestorePromotions.push(docSnap.data() as Promotion);
          firestoreIds.add(docSnap.id);
        });

        const currentLocal = getLocalData<Promotion[]>(LOCAL_PROMOTIONS_KEY, []);
        const deletedIds = new Set(getLocalData<string[]>(DELETED_PROMOTIONS_KEY, []));

        // Sync local promotions not yet in Firestore and not deleted
        const unsynced = currentLocal.filter((p) => !firestoreIds.has(p.id) && !deletedIds.has(p.id));
        if (unsynced.length > 0) {
          for (const p of unsynced) {
            firestorePromotions.push(p);
            firestoreIds.add(p.id);
          }
          const batch = writeBatch(db);
          for (const p of unsynced) {
            batch.set(doc(db, 'promotions', p.id), cleanFirestoreData(p));
          }
          batch.commit().catch((e) => {
            console.error('Error syncing promotions to Firestore:', e);
          });
        }

        firestorePromotions.sort((a, b) => b.createdAt - a.createdAt);
        setLocalData(LOCAL_PROMOTIONS_KEY, firestorePromotions);
        this.notifyPromotions(firestorePromotions);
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
        this.pulseSync();
        const users: AuthorizedUser[] = [];
        const firestoreIds = new Set<string>();
        snapshot.forEach((docSnap) => {
          const u = docSnap.data() as AuthorizedUser;
          users.push(u);
          firestoreIds.add(u.id);
        });

        // Sync local users not yet in Firestore
        const currentLocal = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
        const unsynced = currentLocal.filter((u) => !firestoreIds.has(u.id));
        if (unsynced.length > 0) {
          const batch = writeBatch(db);
          for (const u of unsynced) {
            users.push(u);
            batch.set(doc(db, 'authorized_users', u.id), cleanFirestoreData(u));
          }
          batch.commit().catch((e) => {
            console.error('Error syncing local authorized users to Firestore:', e);
          });
        }

        this.notifyFirestoreError(null);
        users.sort((a, b) => a.addedAt - b.addedAt);
        setLocalData(LOCAL_AUTHORIZED_USERS_KEY, users);
        this.notifyAuthorizedUsers(users);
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

  private notifyProducts(products: Product[]) {
    for (const listener of this.productListeners) {
      listener(products);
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

  // Save / Update Location
  public async saveLocation(location: Location): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_LOCATIONS_KEY, []);
    if (deleted.includes(location.id)) {
      setLocalData(DELETED_LOCATIONS_KEY, deleted.filter((id) => id !== location.id));
    }

    const local = getLocalData<Location[]>(LOCAL_LOCATIONS_KEY, []);
    const idx = local.findIndex((l) => l.id === location.id);
    if (idx >= 0) {
      local[idx] = location;
    } else {
      local.push(location);
    }
    setLocalData(LOCAL_LOCATIONS_KEY, local);
    this.notifyLocations(local);

    if (db) {
      this.runCloudWrite(() => setDoc(doc(db, 'locations', location.id), cleanFirestoreData(location)));
    }
  }

  // Delete Location
  public async deleteLocation(locationId: string): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_LOCATIONS_KEY, []);
    if (!deleted.includes(locationId)) {
      deleted.push(locationId);
      setLocalData(DELETED_LOCATIONS_KEY, deleted);
    }

    const local = getLocalData<Location[]>(LOCAL_LOCATIONS_KEY, []).filter((l) => l.id !== locationId);
    setLocalData(LOCAL_LOCATIONS_KEY, local);
    this.notifyLocations(local);

    if (db) {
      this.runCloudWrite(() => deleteDoc(doc(db, 'locations', locationId)));
    }
  }

  // Save / Update Product
  public async saveProduct(product: Product): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_PRODUCTS_KEY, []);
    if (deleted.includes(product.id)) {
      setLocalData(DELETED_PRODUCTS_KEY, deleted.filter((id) => id !== product.id));
    }

    const local = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    const idx = local.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      local[idx] = product;
    } else {
      local.push(product);
    }
    setLocalData(LOCAL_PRODUCTS_KEY, local);
    this.notifyProducts(local);

    if (db) {
      this.runCloudWrite(() => setDoc(doc(db, 'products', product.id), cleanFirestoreData(product)));
    }
  }

  // Delete Product
  public async deleteProduct(productId: string): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_PRODUCTS_KEY, []);
    if (!deleted.includes(productId)) {
      deleted.push(productId);
      setLocalData(DELETED_PRODUCTS_KEY, deleted);
    }

    const local = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []).filter((p) => p.id !== productId);
    setLocalData(LOCAL_PRODUCTS_KEY, local);
    this.notifyProducts(local);

    if (db) {
      this.runCloudWrite(() => deleteDoc(doc(db, 'products', productId)));
    }
  }

  // Save Category
  public async saveCategory(category: Category): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_CATEGORIES_KEY, []);
    if (deleted.includes(category.id)) {
      setLocalData(DELETED_CATEGORIES_KEY, deleted.filter((id) => id !== category.id));
    }

    const local = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []);
    const idx = local.findIndex((c) => c.id === category.id);
    if (idx >= 0) {
      local[idx] = category;
    } else {
      local.push(category);
    }
    setLocalData(LOCAL_CATEGORIES_KEY, local);
    this.notifyCategories(local);

    if (db) {
      this.runCloudWrite(() => setDoc(doc(db, 'categories', category.id), cleanFirestoreData(category)));
    }
  }

  // Delete Category
  public async deleteCategory(categoryId: string): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_CATEGORIES_KEY, []);
    if (!deleted.includes(categoryId)) {
      deleted.push(categoryId);
      setLocalData(DELETED_CATEGORIES_KEY, deleted);
    }

    const local = getLocalData<Category[]>(LOCAL_CATEGORIES_KEY, []).filter((c) => c.id !== categoryId);
    setLocalData(LOCAL_CATEGORIES_KEY, local);
    this.notifyCategories(local);

    const prods = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    let modifiedProds = false;
    for (const p of prods) {
      if (p.categoryId === categoryId) {
        p.categoryId = undefined;
        modifiedProds = true;
      }
    }
    if (modifiedProds) {
      setLocalData(LOCAL_PRODUCTS_KEY, prods);
      this.notifyProducts(prods);
    }

    if (db) {
      this.runCloudWrite(() => deleteDoc(doc(db, 'categories', categoryId)));
    }
  }

  // Save Promotion
  public async savePromotion(promotion: Promotion): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_PROMOTIONS_KEY, []);
    if (deleted.includes(promotion.id)) {
      setLocalData(DELETED_PROMOTIONS_KEY, deleted.filter((id) => id !== promotion.id));
    }

    const local = getLocalData<Promotion[]>(LOCAL_PROMOTIONS_KEY, []);
    const idx = local.findIndex((p) => p.id === promotion.id);
    if (idx >= 0) {
      local[idx] = promotion;
    } else {
      local.unshift(promotion);
    }
    setLocalData(LOCAL_PROMOTIONS_KEY, local);
    this.notifyPromotions(local);

    if (db) {
      this.runCloudWrite(() => setDoc(doc(db, 'promotions', promotion.id), cleanFirestoreData(promotion)));
    }
  }

  // Delete Promotion
  public async deletePromotion(promotionId: string): Promise<void> {
    const db = getFirebaseFirestore();
    const deleted = getLocalData<string[]>(DELETED_PROMOTIONS_KEY, []);
    if (!deleted.includes(promotionId)) {
      deleted.push(promotionId);
      setLocalData(DELETED_PROMOTIONS_KEY, deleted);
    }

    const local = getLocalData<Promotion[]>(LOCAL_PROMOTIONS_KEY, []).filter((p) => p.id !== promotionId);
    setLocalData(LOCAL_PROMOTIONS_KEY, local);
    this.notifyPromotions(local);

    if (db) {
      this.runCloudWrite(() => deleteDoc(doc(db, 'promotions', promotionId)));
    }
  }

  // Allocate next unique Folio for sales (atomic in Firestore, fallback to local max)
  public async allocateNextFolio(): Promise<string> {
    const db = getFirebaseFirestore();
    const localSales = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
    let maxKnown = 0;
    for (const s of localSales) {
      const match = s.folio.match(/(\d+)(?!.*\d)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxKnown) {
          maxKnown = num;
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
    const db = getFirebaseFirestore();

    const localSales = getLocalData<Sale[]>(LOCAL_SALES_KEY, []);
    localSales.unshift(sale);
    setLocalData(LOCAL_SALES_KEY, localSales);
    this.notifySales(localSales);

    const localProducts = getLocalData<Product[]>(LOCAL_PRODUCTS_KEY, []);
    for (const item of sale.items) {
      const prod = localProducts.find((p) => p.id === item.productId);
      if (prod && prod.trackStock) {
        prod.stock = Math.max(0, prod.stock - item.quantity);
        prod.updatedAt = Date.now();
      }
    }
    setLocalData(LOCAL_PRODUCTS_KEY, localProducts);
    this.notifyProducts(localProducts);

    if (db) {
      this.runCloudWrite(async () => {
        const batch = writeBatch(db);
        const saleRef = doc(db, 'sales', sale.id);
        batch.set(saleRef, cleanFirestoreData(sale));

        for (const item of sale.items) {
          const prodRef = doc(db, 'products', item.productId);
          batch.update(prodRef, {
            stock: increment(-item.quantity),
            updatedAt: Date.now(),
          });
        }

        await batch.commit();
      });
    }
  }

  // Cancel a Sale (void sale & revert product inventory)
  public async cancelSale(saleId: string, reason?: string): Promise<boolean> {
    const db = getFirebaseFirestore();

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
    for (const item of sale.items) {
      const prod = localProducts.find((p) => p.id === item.productId);
      if (prod && prod.trackStock) {
        prod.stock = (prod.stock || 0) + item.quantity;
        prod.updatedAt = Date.now();
      }
    }
    setLocalData(LOCAL_PRODUCTS_KEY, localProducts);
    this.notifyProducts(localProducts);

    // 3. Sync cancellation & stock restore to Firestore
    if (db) {
      this.runCloudWrite(async () => {
        const batch = writeBatch(db);
        const saleRef = doc(db, 'sales', sale.id);
        const cancellationData: Record<string, any> = {
          status: 'cancelled',
          cancelledAt: updatedSale.cancelledAt,
        };
        if (updatedSale.cancellationReason) {
          cancellationData.cancellationReason = updatedSale.cancellationReason;
        }
        batch.update(saleRef, cancellationData);

        for (const item of sale.items) {
          const prodRef = doc(db, 'products', item.productId);
          batch.update(prodRef, {
            stock: increment(item.quantity),
            updatedAt: Date.now(),
          });
        }

        await batch.commit();
      });
    }

    return true;
  }

  // Update user presence (heartbeat)
  public async updateUserPresence(email: string, locationName?: string): Promise<void> {
    const db = getFirebaseFirestore();
    const sanitizedEmail = email.toLowerCase().trim();
    if (!sanitizedEmail) return;

    const now = Date.now();
    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    const user = local.find((u) => u.email.toLowerCase() === sanitizedEmail);
    if (user) {
      user.lastSeenAt = now;
      if (locationName) {
        user.lastSeenLocationName = locationName;
      }
      setLocalData(LOCAL_AUTHORIZED_USERS_KEY, local);
      this.notifyAuthorizedUsers(local);
    }

    if (db) {
      const presenceData: Record<string, any> = {
        lastSeenAt: now,
      };
      if (locationName) {
        presenceData.lastSeenLocationName = locationName;
      }
      this.runCloudWrite(() => setDoc(doc(db, 'authorized_users', sanitizedEmail), presenceData, { merge: true }));
    }
  }

  // Save or update an Authorized User
  public async saveAuthorizedUser(user: AuthorizedUser): Promise<void> {
    const db = getFirebaseFirestore();
    const sanitizedEmail = user.email.toLowerCase().trim();
    const userToSave: AuthorizedUser = {
      ...user,
      id: sanitizedEmail,
      email: sanitizedEmail,
    };

    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    const idx = local.findIndex((u) => u.email.toLowerCase() === sanitizedEmail);
    if (idx >= 0) {
      local[idx] = userToSave;
    } else {
      local.push(userToSave);
    }

    setLocalData(LOCAL_AUTHORIZED_USERS_KEY, local);
    this.notifyAuthorizedUsers(local);

    if (db) {
      this.runCloudWrite(() => setDoc(doc(db, 'authorized_users', userToSave.id), cleanFirestoreData(userToSave)));
    }
  }

  // Delete an Authorized User (immune to superadmin deletion only if last remaining)
  public async deleteAuthorizedUser(email: string): Promise<boolean> {
    const db = getFirebaseFirestore();
    const sanitizedEmail = email.toLowerCase().trim();

    const local = getLocalData<AuthorizedUser[]>(LOCAL_AUTHORIZED_USERS_KEY, []);
    const targetUser = local.find((u) => u.email.toLowerCase() === sanitizedEmail);

    // Protection: Ensure at least one superadmin remains in the system
    const activeSuperAdmins = local.filter((u) => u.role === 'superadmin' && u.status === 'active');
    if (targetUser?.role === 'superadmin' && activeSuperAdmins.length <= 1) {
      console.warn('Cannot delete the last remaining superadmin:', sanitizedEmail);
      return false;
    }

    const filtered = local.filter((u) => u.email.toLowerCase() !== sanitizedEmail);
    setLocalData(LOCAL_AUTHORIZED_USERS_KEY, filtered);
    this.notifyAuthorizedUsers(filtered);

    if (db) {
      this.runCloudWrite(() => deleteDoc(doc(db, 'authorized_users', sanitizedEmail)));
    }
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
    const db = getFirebaseFirestore();
    setLocalData(LOCAL_LOCATIONS_KEY, SAMPLE_LOCATIONS);
    setLocalData(LOCAL_CATEGORIES_KEY, SAMPLE_CATEGORIES);
    setLocalData(LOCAL_PRODUCTS_KEY, SAMPLE_PRODUCTS);
    setLocalData(LOCAL_PROMOTIONS_KEY, SAMPLE_PROMOTIONS);
    this.notifyLocations(SAMPLE_LOCATIONS);
    this.notifyCategories(SAMPLE_CATEGORIES);
    this.notifyProducts(SAMPLE_PRODUCTS);
    this.notifyPromotions(SAMPLE_PROMOTIONS);

    if (db) {
      this.runCloudWrite(async () => {
        const batch = writeBatch(db);
        for (const loc of SAMPLE_LOCATIONS) {
          batch.set(doc(db, 'locations', loc.id), cleanFirestoreData(loc));
        }
        for (const cat of SAMPLE_CATEGORIES) {
          batch.set(doc(db, 'categories', cat.id), cleanFirestoreData(cat));
        }
        for (const prod of SAMPLE_PRODUCTS) {
          batch.set(doc(db, 'products', prod.id), cleanFirestoreData(prod));
        }
        for (const promo of SAMPLE_PROMOTIONS) {
          batch.set(doc(db, 'promotions', promo.id), cleanFirestoreData(promo));
        }
        await batch.commit();
      });
    }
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
  }
}

export const dataManager = new DataManager();
