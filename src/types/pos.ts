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
  /** Public catalog "Relevancia" position (1 = first). Derived from sales; holds no sales figures. */
  catalogRank?: number;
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

export interface CalculatorSettings {
  electricityKwhCost: number; // Cost per kWh (default: $4.00)
  printerKw: number; // Printer consumption in kW (default: 0.12 kW)
  wearPerHour: number; // Machine wear/depreciation per hour (default: $1.60)
  defaultMultiplier: number; // Default markup multiplier (default: 5.0)
  defaultFilamentCostKg: number; // Default standard filament per kg (default: 300)
  glueCost: number; // Cost for glue / adhesive usage (default: $10.00)
  keyringCost: number; // Cost for keyring hardware (default: $5.00)
  magnetCost: number; // Cost for neodymium magnet (default: $6.00)
  assemblyPerMinuteCost: number; // Labor cost per minute of assembly/cleanup (default: $1.50)
}
