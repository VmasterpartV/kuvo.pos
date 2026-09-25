import React, { createContext, useContext, useState, useEffect, useMemo, type ReactNode } from 'react';
import type {
  Product,
  Category,
  CartItem,
  Sale,
  SaleItem,
  Location,
  PaymentMethod,
  DiscountType,
  SyncStatus,
  StoredUserSession,
  Promotion,
  AppliedPromotion,
  AuthorizedUser,
  UserRole,
} from '../types/pos';
import {
  dataManager,
  getDeviceId,
  getActiveLocationId,
  setActiveLocationId as persistActiveLocationId,
} from '../services/storage';
import {
  getSavedFirebaseConfig,
  getPersistedUserSession,
  subscribeAuthState,
  signInWithGoogle,
  signInWithGoogleRedirect,
  logoutFirebase,
  testFirestoreConnection,
} from '../services/firebase';
import type { User } from 'firebase/auth';

interface POSContextType {
  products: Product[];
  categories: Category[];
  locations: Location[];
  promotions: Promotion[];
  sales: Sale[];
  authorizedUsers: AuthorizedUser[];
  onlineUsersCount: number;
  currentUserRole: UserRole | null;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isUserAuthorized: boolean;
  cart: CartItem[];
  cartDiscount: { type: DiscountType; value: number } | null;
  deviceId: string;
  currentUser: User | null;
  persistedUser: StoredUserSession | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  sellerName: string;
  sellerEmail: string;
  sellerPhoto?: string;
  activeLocationId: string;
  activeLocation: Location | undefined;
  syncStatus: SyncStatus;
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  cloudError: string | null;
  usersLoadedFromCloud: boolean;
  retryCloudConnection: () => Promise<void>;

  // Auth
  loginWithGoogle: (useRedirect?: boolean) => Promise<void>;
  logout: () => Promise<void>;

  // Cart operations
  addToCart: (product: Product, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, qty: number) => void;
  setItemDiscount: (productId: string, type?: DiscountType, value?: number) => void;
  setOrderDiscount: (type?: DiscountType, value?: number) => void;
  clearCart: () => void;

  // Cart totals & Promotions
  cartCount: number;
  cartSubtotal: number;
  cartDiscountAmount: number;
  cartTotal: number;
  appliedPromotions: AppliedPromotion[];

  // Checkout & Sales
  completeSale: (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    notes?: string,
    customAgreedTotal?: number
  ) => Promise<Sale>;
  cancelSale: (saleId: string, reason?: string) => Promise<boolean>;

  // Products & Categories
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  // Promotions
  savePromotion: (promotion: Promotion) => Promise<void>;
  deletePromotion: (id: string) => Promise<void>;

  // Locations
  setActiveLocation: (id: string) => void;
  saveLocation: (location: Location) => Promise<void>;
  deleteLocation: (id: string) => Promise<void>;

  // User Management
  addAuthorizedUser: (email: string, role: UserRole, displayName?: string) => Promise<void>;
  removeAuthorizedUser: (email: string) => Promise<boolean>;
  updateUserRole: (email: string, role: UserRole) => Promise<void>;

  seedData: () => Promise<void>;
}

const POSContext = createContext<POSContextType | undefined>(undefined);

export const POSProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUser[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDiscount, setCartDiscount] = useState<{ type: DiscountType; value: number } | null>(null);

  const [deviceId] = useState<string>(() => getDeviceId());
  const [activeLocationId, setActiveLocationIdState] = useState<string>(() => getActiveLocationId());

  // User Auth State with Offline Session Persistence
  const [persistedUser, setPersistedUser] = useState<StoredUserSession | null>(() => {
    return getPersistedUserSession();
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => {
    return !getPersistedUserSession();
  });

  const isAuthenticated = Boolean(currentUser || persistedUser);

  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    if (!getSavedFirebaseConfig()) return 'unconfigured';
    return navigator.onLine ? 'online' : 'offline';
  });

  // Derived seller info (from active Google user or persisted offline session)
  const sellerName = useMemo(() => {
    if (currentUser?.displayName) return currentUser.displayName;
    if (persistedUser?.displayName) return persistedUser.displayName;
    if (currentUser?.email) return currentUser.email.split('@')[0];
    if (persistedUser?.email) return persistedUser.email.split('@')[0];
    return 'Vendedor';
  }, [currentUser, persistedUser]);

  const sellerEmail = currentUser?.email || persistedUser?.email || '';

  // Reliable Dicebear avatar based on seller name
  const sellerPhoto = useMemo(() => {
    const seed = sellerName || 'vendedor';
    return `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(seed)}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`;
  }, [sellerName]);

  const activeEmail = useMemo(() => {
    return (currentUser?.email || persistedUser?.email || '').toLowerCase().trim();
  }, [currentUser, persistedUser]);

  const [usersLoadedFromCloud, setUsersLoadedFromCloud] = useState<boolean>(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => dataManager.getPendingSyncCount());

  // Subscribe to real-time firestore connection errors
  useEffect(() => {
    const unsub = dataManager.subscribeFirestoreError((err) => {
      setCloudError(err);
    });
    return () => unsub();
  }, []);

  // Subscribe to real-time data sync state (up/download activity)
  useEffect(() => {
    const unsub = dataManager.subscribeSync((syncing) => {
      setIsSyncing(syncing);
    });
    return () => unsub();
  }, []);

  // Subscribe to pending sync outbox count
  useEffect(() => {
    const unsub = dataManager.subscribePendingCount((count) => {
      setPendingSyncCount(count);
    });
    return () => unsub();
  }, []);

  const currentAuthorizedUser = useMemo(() => {
    if (!activeEmail) return null;
    return authorizedUsers.find((u) => u.email.toLowerCase() === activeEmail) || null;
  }, [activeEmail, authorizedUsers]);

  // A user is authorized ONLY when explicitly registered with status active in authorizedUsers.
  // We NEVER allow an unverified user to enter as an offline phantom store.
  const isUserAuthorized = useMemo(() => {
    if (!activeEmail) return false;
    return Boolean(currentAuthorizedUser && currentAuthorizedUser.status === 'active');
  }, [activeEmail, currentAuthorizedUser]);

  const currentUserRole: UserRole | null = useMemo(() => {
    if (!activeEmail) return null;
    return currentAuthorizedUser?.role || null;
  }, [activeEmail, currentAuthorizedUser]);

  const isSuperAdmin = currentUserRole === 'superadmin';
  const isAdmin = currentUserRole === 'superadmin' || currentUserRole === 'admin';

  // Bootstrap initial superadmin ONLY if:
  // 1. We have successfully loaded users from the cloud.
  // 2. There are no cloud errors.
  // 3. The cloud database is completely empty (first-time deployment).
  useEffect(() => {
    if (!activeEmail || authLoading || !usersLoadedFromCloud || cloudError) return;

    if (authorizedUsers.length === 0) {
      dataManager.bootstrapInitialSuperAdmin(
        activeEmail,
        currentUser?.displayName || persistedUser?.displayName
      );
    }
  }, [activeEmail, authorizedUsers.length, authLoading, usersLoadedFromCloud, cloudError, currentUser, persistedUser]);

  // Active location object
  const activeLocation = useMemo(() => {
    return locations.find((l) => l.id === activeLocationId) || locations[0];
  }, [locations, activeLocationId]);

  // Track Auth state
  useEffect(() => {
    const unsubAuth = subscribeAuthState((user) => {
      if (user) {
        setCurrentUser(user);
        setPersistedUser({
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Vendedor',
          email: user.email || '',
          photoURL: user.photoURL || undefined,
          lastLoginAt: Date.now(),
        });
      } else {
        setCurrentUser(null);
        // NOTE: We do NOT clear persistedUser when offline so sellers can keep selling without internet!
      }
      setAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  // Track online/offline browser state
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (getSavedFirebaseConfig()) {
        setSyncStatus('online');
      }
      dataManager.processSyncOutbox();
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (getSavedFirebaseConfig()) {
        setSyncStatus('offline');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Subscribe to real-time data
  useEffect(() => {
    const unsubProd = dataManager.subscribeProducts((p) => setProducts([...p]));
    const unsubCat = dataManager.subscribeCategories((c) => setCategories([...c]));
    const unsubLoc = dataManager.subscribeLocations((l) => setLocations([...l]));
    const unsubPromos = dataManager.subscribePromotions((pr) => setPromotions([...pr]));
    const unsubSales = dataManager.subscribeSales((s) => setSales([...s]));
    const unsubUsers = dataManager.subscribeAuthorizedUsers((u) => {
      setAuthorizedUsers([...u]);
      setUsersLoadedFromCloud(true);
    });

    return () => {
      unsubProd();
      unsubCat();
      unsubLoc();
      unsubPromos();
      unsubSales();
      unsubUsers();
    };
  }, []);

  // Auto-reconcile stock against past un-deducted sales (one-time safe calibration)
  useEffect(() => {
    if (!isAdmin || !isOnline || products.length === 0 || sales.length === 0) return;
    dataManager.reconcileStockWithSalesHistory();
  }, [isAdmin, isOnline, products.length, sales.length]);

  // Tick for calculating online status (re-evaluates every 30s)
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Calculate online users count (active within the last 2 minutes)
  const onlineUsersCount = useMemo(() => {
    const threshold = nowTick - 2 * 60 * 1000;
    return authorizedUsers.filter((u) => u.lastSeenAt && u.lastSeenAt > threshold).length;
  }, [authorizedUsers, nowTick]);

  // Presence Heartbeat (pings every 45s and on window focus if authorized and online)
  useEffect(() => {
    if (!activeEmail || !isUserAuthorized || !isOnline) return;

    const ping = () => {
      dataManager.updateUserPresence(activeEmail, activeLocation?.name);
    };

    ping();
    const interval = setInterval(ping, 45000);

    const handleFocus = () => ping();
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [activeEmail, isUserAuthorized, isOnline, activeLocation?.name]);

  const retryCloudConnection = async () => {
    setCloudError(null);
    const conn = await testFirestoreConnection();
    if (!conn.ok) {
      setCloudError(conn.message || 'Error al conectar con Firestore.');
    } else {
      await dataManager.processSyncOutbox();
    }
  };

  // Auth Operations - Strictly requires live Firebase / Firestore connection
  const loginWithGoogle = async (useRedirect: boolean = false) => {
    setCloudError(null);
    const conn = await testFirestoreConnection();
    if (!conn.ok) {
      const errMsg = conn.message || 'Error al validar con el servidor central de Firebase.';
      setCloudError(errMsg);
      const err = new Error(errMsg);
      (err as any).code = conn.isMissingDatabase ? 'firestore/missing-database' : 'firestore/connection-failed';
      throw err;
    }

    try {
      if (useRedirect) {
        await signInWithGoogleRedirect();
      } else {
        await signInWithGoogle();
      }
    } catch (e: unknown) {
      console.error('Google Sign-in error:', e);
      throw e;
    }
  };

  const logout = async () => {
    setPersistedUser(null);
    setCurrentUser(null);
    await logoutFirebase();
  };

  // Location Operations
  const setActiveLocation = (id: string) => {
    persistActiveLocationId(id);
    setActiveLocationIdState(id);
  };

  const saveLocation = async (location: Location) => {
    await dataManager.saveLocation(location);
  };

  const deleteLocation = async (id: string) => {
    await dataManager.deleteLocation(id);
    if (activeLocationId === id) {
      const remaining = locations.filter((l) => l.id !== id);
      if (remaining.length > 0) {
        setActiveLocation(remaining[0].id);
      }
    }
  };

  // Cart operations
  const addToCart = (product: Product, qty: number = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        const newQty = next[idx].quantity + qty;
        if (product.trackStock && newQty > product.stock) {
          return prev;
        }
        next[idx] = { ...next[idx], quantity: newQty };
        return next;
      } else {
        if (product.trackStock && product.stock <= 0) {
          return prev;
        }
        return [...prev, { product, quantity: qty }];
      }
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const updateCartQuantity = (productId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          if (item.product.trackStock && qty > item.product.stock) {
            return { ...item, quantity: item.product.stock };
          }
          return { ...item, quantity: qty };
        }
        return item;
      })
    );
  };

  const setItemDiscount = (productId: string, type?: DiscountType, value?: number) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          return {
            ...item,
            discountType: type,
            discountValue: value && value > 0 ? value : undefined,
          };
        }
        return item;
      })
    );
  };

  const setOrderDiscount = (type?: DiscountType, value?: number) => {
    if (!type || !value || value <= 0) {
      setCartDiscount(null);
    } else {
      setCartDiscount({ type, value });
    }
  };

  const clearCart = () => {
    setCart([]);
    setCartDiscount(null);
  };

  // Calculated totals
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const { cartSubtotal, cartDiscountAmount, cartTotal, appliedPromotions } = useMemo(() => {
    let subtotal = 0;
    let itemDiscountsTotal = 0;

    for (const item of cart) {
      const lineSubtotal = item.product.price * item.quantity;
      subtotal += lineSubtotal;

      if (item.discountType && item.discountValue) {
        if (item.discountType === 'percentage') {
          itemDiscountsTotal += (lineSubtotal * item.discountValue) / 100;
        } else {
          itemDiscountsTotal += Math.min(lineSubtotal, item.discountValue);
        }
      }
    }

    // Automatic Promotions (bundle / volume discounts)
    const appliedPromos: AppliedPromotion[] = [];
    let promoDiscountTotal = 0;

    for (const promo of promotions) {
      if (!promo.active || promo.quantityRequired <= 0) continue;

      const targetCats =
        promo.targetCategoryIds && promo.targetCategoryIds.length > 0
          ? promo.targetCategoryIds
          : promo.targetCategoryId
          ? [promo.targetCategoryId]
          : [];

      if (targetCats.length === 0) continue;

      const matchingItems = cart.filter(
        (item) => item.product.categoryId && targetCats.includes(item.product.categoryId)
      );
      const totalUnits = matchingItems.reduce((sum, item) => sum + item.quantity, 0);

      if (totalUnits >= promo.quantityRequired) {
        const bundles = Math.floor(totalUnits / promo.quantityRequired);
        // Expand individual unit prices for the matching items
        const unitPrices: number[] = [];
        for (const item of matchingItems) {
          for (let i = 0; i < item.quantity; i++) {
            unitPrices.push(item.product.price);
          }
        }
        unitPrices.sort((a, b) => b - a);

        const bundledUnitsCount = bundles * promo.quantityRequired;
        const regularCost = unitPrices.slice(0, bundledUnitsCount).reduce((a, b) => a + b, 0);
        const bundleCost = bundles * promo.bundlePrice;
        const discount = Math.max(0, regularCost - bundleCost);

        if (discount > 0) {
          promoDiscountTotal += discount;
          appliedPromos.push({
            promotionId: promo.id,
            promotionName: promo.name,
            timesApplied: bundles,
            discountAmount: discount,
          });
        }
      }
    }

    const subtotalAfterItemAndPromoDiscounts = Math.max(
      0,
      subtotal - itemDiscountsTotal - promoDiscountTotal
    );
    let orderDiscountAmt = 0;

    if (cartDiscount) {
      if (cartDiscount.type === 'percentage') {
        orderDiscountAmt = (subtotalAfterItemAndPromoDiscounts * cartDiscount.value) / 100;
      } else {
        orderDiscountAmt = Math.min(subtotalAfterItemAndPromoDiscounts, cartDiscount.value);
      }
    }

    const totalDiscount = itemDiscountsTotal + promoDiscountTotal + orderDiscountAmt;
    const finalTotal = Math.max(0, subtotal - totalDiscount);

    return {
      cartSubtotal: subtotal,
      cartDiscountAmount: totalDiscount,
      cartTotal: finalTotal,
      appliedPromotions: appliedPromos,
    };
  }, [cart, cartDiscount, promotions]);

  // Complete Sale (tagged with Google Account Seller Name!)
  const completeSale = async (
    paymentMethod: PaymentMethod,
    amountPaid: number,
    notes?: string,
    customAgreedTotal?: number
  ): Promise<Sale> => {
    const saleItems: SaleItem[] = cart.map((item) => {
      const lineSubtotal = item.product.price * item.quantity;
      let lineDiscount = 0;
      if (item.discountType && item.discountValue) {
        if (item.discountType === 'percentage') {
          lineDiscount = (lineSubtotal * item.discountValue) / 100;
        } else {
          lineDiscount = Math.min(lineSubtotal, item.discountValue);
        }
      }
      return {
        productId: item.product.id,
        productName: item.product.name,
        sku: item.product.sku,
        price: item.product.price,
        cost: item.product.cost,
        quantity: item.quantity,
        subtotal: lineSubtotal,
        discountAmount: lineDiscount,
        total: lineSubtotal - lineDiscount,
      };
    });

    const finalTotal = customAgreedTotal !== undefined ? customAgreedTotal : cartTotal;
    const finalDiscountAmount =
      customAgreedTotal !== undefined
        ? Math.max(0, cartSubtotal - customAgreedTotal)
        : cartDiscountAmount;

    const folio = await dataManager.allocateNextFolio();
    const change = paymentMethod === 'cash' ? Math.max(0, amountPaid - finalTotal) : 0;

    const newSale: Sale = {
      id: 'sale_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      folio,
      items: saleItems,
      subtotal: cartSubtotal,
      discountType: cartDiscount?.type,
      discountValue: cartDiscount?.value,
      discountAmount: finalDiscountAmount,
      total: finalTotal,
      paymentMethod,
      amountPaid: paymentMethod === 'cash' ? amountPaid : finalTotal,
      change,
      deviceId,
      deviceName: sellerName,
      locationId: activeLocation?.id,
      locationName: activeLocation?.name || 'KUVO',
      appliedPromotions: appliedPromotions.length > 0 ? appliedPromotions : undefined,
      notes,
      createdAt: Date.now(),
    };

    await dataManager.recordSale(newSale);
    setSales((prev) => [newSale, ...prev]);
    clearCart();
    return newSale;
  };

  const cancelSale = async (saleId: string, reason?: string) => {
    return await dataManager.cancelSale(saleId, reason);
  };

  // Products CRUD
  const saveProduct = async (product: Product) => {
    await dataManager.saveProduct(product);
  };

  const deleteProduct = async (id: string) => {
    await dataManager.deleteProduct(id);
  };

  // Categories CRUD
  const saveCategory = async (category: Category) => {
    await dataManager.saveCategory(category);
  };

  const deleteCategory = async (id: string) => {
    await dataManager.deleteCategory(id);
  };

  // Promotions CRUD
  const savePromotion = async (promotion: Promotion) => {
    await dataManager.savePromotion(promotion);
  };

  const deletePromotion = async (id: string) => {
    await dataManager.deletePromotion(id);
  };

  // User Management CRUD
  const addAuthorizedUser = async (email: string, role: UserRole, displayName?: string) => {
    const sanitized = email.toLowerCase().trim();
    if (!sanitized) return;
    const newUser: AuthorizedUser = {
      id: sanitized,
      email: sanitized,
      displayName: displayName?.trim() || sanitized.split('@')[0],
      role,
      addedAt: Date.now(),
      addedBy: sellerEmail || 'Admin',
      status: 'active',
      isPermanent: role === 'superadmin',
    };
    await dataManager.saveAuthorizedUser(newUser);
  };

  const removeAuthorizedUser = async (email: string) => {
    return await dataManager.deleteAuthorizedUser(email);
  };

  const updateUserRole = async (email: string, role: UserRole) => {
    const user = authorizedUsers.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
    if (user) {
      await dataManager.saveAuthorizedUser({
        ...user,
        role,
        isPermanent: role === 'superadmin',
      });
    }
  };

  const seedData = async () => {
    await dataManager.seedSampleData();
  };

  const value = {
    products,
    categories,
    locations,
    promotions,
    sales,
    authorizedUsers,
    onlineUsersCount,
    currentUserRole,
    isSuperAdmin,
    isAdmin,
    isUserAuthorized,
    cart,
    cartDiscount,
    deviceId,
    currentUser,
    persistedUser,
    isAuthenticated,
    authLoading,
    sellerName,
    sellerEmail,
    sellerPhoto,
    activeLocationId,
    activeLocation,
    syncStatus,
    isOnline,
    isSyncing,
    pendingSyncCount,
    cloudError,
    usersLoadedFromCloud,
    retryCloudConnection,

    loginWithGoogle,
    logout,

    addToCart,
    removeFromCart,
    updateCartQuantity,
    setItemDiscount,
    setOrderDiscount,
    clearCart,

    cartCount,
    cartSubtotal,
    cartDiscountAmount,
    cartTotal,
    appliedPromotions,

    completeSale,
    cancelSale,
    saveProduct,
    deleteProduct,
    saveCategory,
    deleteCategory,
    savePromotion,
    deletePromotion,
    setActiveLocation,
    saveLocation,
    deleteLocation,

    addAuthorizedUser,
    removeAuthorizedUser,
    updateUserRole,

    seedData,
  };

  return <POSContext.Provider value={value}>{children}</POSContext.Provider>;
};

export const usePOS = (): POSContextType => {
  const context = useContext(POSContext);
  if (!context) {
    throw new Error('usePOS must be used within a POSProvider');
  }
  return context;
};
