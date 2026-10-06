export type PaymentMethod = 'cash' | 'card' | 'transfer' | 'other';

export type DiscountType = 'percentage' | 'fixed';

export interface Category {
  id: string;
  name: string;
  color?: string;
  icon?: string;
}

export interface Location {
  id: string;
  name: string;
  notes?: string;
  createdAt: number;
}

export interface Product {
  id: string;
  name: string;
  sku?: string;
  barcode?: string;
  price: number;
  cost?: number;
  stock: number;
  trackStock: boolean;
  minStockAlert?: number;
  categoryId?: string;
  color?: string;
  imageUrl?: string;
  images?: string[];
  description?: string;
  showInCatalog?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  discountType?: DiscountType;
  discountValue?: number;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku?: string;
  price: number;
  cost?: number;
  quantity: number;
  subtotal: number;
  discountAmount: number;
  total: number;
}

export interface Promotion {
  id: string;
  name: string;
  targetCategoryIds: string[];
  targetCategoryId?: string;
  quantityRequired: number;
  bundlePrice: number;
  active: boolean;
  createdAt: number;
}

export interface AppliedPromotion {
  promotionId: string;
  promotionName: string;
  timesApplied: number;
  discountAmount: number;
}

export interface Sale {
  id: string;
  folio: string;
  items: SaleItem[];
  subtotal: number;
  discountType?: DiscountType;
  discountValue?: number;
  discountAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  change: number;
  deviceId: string;
  deviceName: string;
  locationId?: string;
  locationName?: string;
  appliedPromotions?: AppliedPromotion[];
  notes?: string;
  status?: 'completed' | 'cancelled';
  cancelledAt?: number;
  cancellationReason?: string;
  deductedFromStock?: boolean;
  createdAt: number;
}

export interface DeviceInfo {
  id: string;
  name: string;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export type SyncStatus = 'online' | 'offline' | 'unconfigured';

export type UserRole = 'superadmin' | 'admin' | 'seller';

export interface AuthorizedUser {
  id: string; // sanitized email in lowercase
  email: string;
  displayName?: string;
  role: UserRole;
  addedAt: number;
  addedBy?: string;
  isPermanent?: boolean;
  status: 'active' | 'suspended';
  lastSeenAt?: number;
  lastSeenLocationName?: string;
}

export interface StoredUserSession {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role?: UserRole;
  lastLoginAt: number;
}
