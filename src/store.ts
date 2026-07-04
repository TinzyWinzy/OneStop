import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signInAnonymously,
  signOut,
  User as FirebaseUser,
  getIdTokenResult
} from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { 
  UserProfile, 
  UserRole, 
  UserStatus, 
  Order, 
  OrderStatusHistory,
  CartItem, 
  MerchantProfile, 
  MenuItem,
  BusinessHours,
  MerchantProfileInput,
  MerchantFilterInput,
  AuditLog,
  AdminNotification,
  MenuCategory,
  MenuItemInput,
  MenuItemVariant,
  VariantOption,
  DriverProfile,
  DriverEarning,
  CommissionSetting,
  Promotion
} from './types';

// Variant System helpers
export function validateMenuItemVariants(variants?: MenuItemVariant[]): boolean {
  if (!variants || variants.length === 0) return true;
  for (const variant of variants) {
    if (!variant.name || !variant.options || variant.options.length === 0) {
      throw new Error(`Variant "${variant.name || 'Unnamed'}" must have at least one option.`);
    }
    const defaultOptions = variant.options.filter(o => o.isDefault);
    if (defaultOptions.length !== 1) {
      throw new Error(`Variant "${variant.name}" must have exactly one default option.`);
    }
    for (const option of variant.options) {
      if (typeof option.name !== 'string' || typeof option.priceModifier !== 'number') {
        throw new Error(`Invalid options format for variant "${variant.name}".`);
      }
    }
  }
  return true;
}

export function calculateMenuItemPrice(item: MenuItem, selectedOptions?: Record<string, string>): number {
  let finalPrice = item.price;
  if (!item.variants || item.variants.length === 0) return finalPrice;
  
  for (const variant of item.variants) {
    const selectedOptionName = selectedOptions?.[variant.name];
    if (selectedOptionName) {
      const option = variant.options.find(o => o.name === selectedOptionName);
      if (option) {
        finalPrice += option.priceModifier;
      }
    } else {
      // Add default option's price modifier if nothing is selected
      const defaultOption = variant.options.find(o => o.isDefault);
      if (defaultOption) {
        finalPrice += defaultOption.priceModifier;
      }
    }
  }
  return finalPrice;
}

// Zimbabwean phone helper: Auto-convert 07... numbers to +263...
export function normalizeZimbabwePhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '+263' + cleaned.substring(1);
  }
  return cleaned;
}

// Error handling conforming to the FirestoreErrorInfo requirements in the Firebase Skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error details: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Haversine Distance Calculation (Victoria Falls coordinates helper)
export function getHaversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// JSON Structure validation for BusinessHours
export function validateBusinessHours(hours: any): boolean {
  if (!hours || typeof hours !== 'object') return false;
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  for (const day of days) {
    const d = hours[day];
    if (!d || typeof d !== 'object') return false;
    if (typeof d.closed !== 'boolean') return false;
    if (typeof d.open !== 'string' || !/^\d{2}:\d{2}$/.test(d.open)) return false;
    if (typeof d.close !== 'string' || !/^\d{2}:\d{2}$/.test(d.close)) return false;
  }
  return true;
}

const DEFAULT_BUSINESS_HOURS: BusinessHours = {
  monday: { open: '08:00', close: '21:00', closed: false },
  tuesday: { open: '08:00', close: '21:00', closed: false },
  wednesday: { open: '08:00', close: '21:00', closed: false },
  thursday: { open: '08:00', close: '21:00', closed: false },
  friday: { open: '08:00', close: '22:00', closed: false },
  saturday: { open: '08:00', close: '22:00', closed: false },
  sunday: { open: '09:00', close: '20:00', closed: false },
};

const SEED_MERCHANTS: MerchantProfile[] = [
  {
    userId: 'm1',
    businessName: 'The Lookout Café',
    businessType: 'RESTAURANT',
    description: 'Perched on the rim of the Batoka Gorge, offering spectacular views of the Victoria Falls Bridge and the roaring Zambezi River below.',
    logoUrl: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=150',
    coverImageUrl: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=800',
    addressStreet: 'Batoka Gorge Rim Road',
    addressCity: 'Victoria Falls',
    addressLat: -17.9244,
    addressLng: 25.8423,
    deliveryRadiusKm: 8.0,
    commissionRate: 0.12,
    isFeatured: true,
    averageRating: 4.8,
    totalRatings: 142,
    totalOrders: 250,
    status: 'APPROVED',
    isOpen: true,
    boostEnabled: false,
    businessHours: { ...DEFAULT_BUSINESS_HOURS }
  },
  {
    userId: 'm2',
    businessName: 'Shumba Shuttle & Taxi',
    businessType: 'TAXI',
    description: 'Safe, reliable town transfers, dinner return shuttles, and airport pickups with air-conditioned luxury.',
    logoUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&q=80&w=150',
    coverImageUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&q=80&w=800',
    addressStreet: 'Livingstone Way, Civic Centre',
    addressCity: 'Victoria Falls',
    addressLat: -17.9288,
    addressLng: 25.8398,
    deliveryRadiusKm: 25.0,
    commissionRate: 0.10,
    isFeatured: true,
    averageRating: 4.9,
    totalRatings: 96,
    totalOrders: 180,
    status: 'APPROVED',
    isOpen: true,
    boostEnabled: false,
    businessHours: { ...DEFAULT_BUSINESS_HOURS }
  },
  {
    userId: 'm3',
    businessName: 'Zambezi Explorer Cruises',
    businessType: 'EXPERIENCE',
    description: 'Unforgettable boat cruises on the upper Zambezi River. Spot hippos, elephants, and enjoy premium local Zimbabwean hospitality.',
    logoUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=150',
    coverImageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=800',
    addressStreet: 'River Landing Road',
    addressCity: 'Victoria Falls',
    addressLat: -17.9150,
    addressLng: 25.8200,
    deliveryRadiusKm: 15.0,
    commissionRate: 0.15,
    isFeatured: false,
    averageRating: 4.7,
    totalRatings: 210,
    totalOrders: 310,
    status: 'APPROVED',
    isOpen: true,
    boostEnabled: false,
    businessHours: { ...DEFAULT_BUSINESS_HOURS }
  },
  {
    userId: 'm4',
    businessName: 'Vic Falls Central Pharmacy',
    businessType: 'PHARMACY',
    description: 'Providing travel kits, malaria prophylactics, quality sunscreen, and general wellness products in town.',
    logoUrl: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&q=80&w=150',
    coverImageUrl: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&q=80&w=800',
    addressStreet: 'Park Way Plaza',
    addressCity: 'Victoria Falls',
    addressLat: -17.9301,
    addressLng: 25.8415,
    deliveryRadiusKm: 5.0,
    commissionRate: 0.08,
    isFeatured: false,
    averageRating: 4.6,
    totalRatings: 54,
    totalOrders: 120,
    status: 'APPROVED',
    isOpen: true,
    boostEnabled: false,
    businessHours: { ...DEFAULT_BUSINESS_HOURS }
  }
];

const SEED_CATEGORIES: MenuCategory[] = [
  // Lookout Café (m1)
  { id: 'c_m1_1', merchantId: 'm1', name: 'Starters', description: 'Begin your Batoka Gorge dining journey', sortOrder: 1, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m1_2', merchantId: 'm1', name: 'Mains', description: 'Hearty mains featuring local wild ingredients', sortOrder: 2, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m1_3', merchantId: 'm1', name: 'Desserts', description: 'Sweet endings with African twists', sortOrder: 3, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m1_4', merchantId: 'm1', name: 'Drinks', description: 'Artisanal beers, local gins, and fresh beverages', sortOrder: 4, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m1_5', merchantId: 'm1', name: 'Sides', description: 'Perfect companions to your feast', sortOrder: 5, isActive: true, createdAt: new Date().toISOString() },

  // Shumba Shuttle & Taxi (m2)
  { id: 'c_m2_1', merchantId: 'm2', name: 'Airport Transfers', description: 'Private, secure airport shuttle services', sortOrder: 1, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m2_2', merchantId: 'm2', name: 'Local Trips', description: 'Safe round trips inside town and local resorts', sortOrder: 2, isActive: true, createdAt: new Date().toISOString() },

  // Zambezi Explorer Cruises (m3)
  { id: 'c_m3_1', merchantId: 'm3', name: 'Water Activities', description: 'Exhilarating or relaxed upper Zambezi activities', sortOrder: 1, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m3_2', merchantId: 'm3', name: 'Land Tours', description: 'Guided walking safaris and scenic gorge tours', sortOrder: 2, isActive: true, createdAt: new Date().toISOString() },

  // Vic Falls Central Pharmacy (m4)
  { id: 'c_m4_1', merchantId: 'm4', name: 'First Aid', description: 'Emergency travel safety kit items', sortOrder: 1, isActive: true, createdAt: new Date().toISOString() },
  { id: 'c_m4_2', merchantId: 'm4', name: 'Pain Relief', description: 'General travel wellness and analgesics', sortOrder: 2, isActive: true, createdAt: new Date().toISOString() }
];

const SEED_MENU_ITEMS: MenuItem[] = [
  {
    id: 'item1',
    merchantId: 'm1',
    categoryId: 'c_m1_2',
    name: 'Gorge-View Flame Burger',
    description: 'Char-grilled Zimbabwean premium beef patty with sharp cheddar, crisp greens, and house smoked bbq sauce on fresh brioche.',
    price: 14.50,
    imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: true,
    preparationTimeMinutes: 20,
    dietaryTags: ['HALAL'],
    variants: [
      {
        name: 'Size',
        options: [
          { name: 'Regular', priceModifier: 0.0, isDefault: true },
          { name: 'Double Patty', priceModifier: 4.50, isDefault: false }
        ]
      },
      {
        name: 'Add-ons',
        options: [
          { name: 'No Extra Cheese', priceModifier: 0.0, isDefault: true },
          { name: 'Extra Cheddar Cheese', priceModifier: 1.50, isDefault: false },
          { name: 'Smoked Bacon', priceModifier: 2.50, isDefault: false }
        ]
      }
    ],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item2',
    merchantId: 'm1',
    categoryId: 'c_m1_2',
    name: 'Zambezi Bream Fillet',
    description: 'Pan-seared fresh water bream served with lemon butter sauce, wild Zimbabwean spinach (covy), and hand-cut fries.',
    price: 18.00,
    imageUrl: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32a7a2?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: true,
    preparationTimeMinutes: 25,
    dietaryTags: ['GLUTEN-FREE'],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item3',
    merchantId: 'm1',
    categoryId: 'c_m1_1',
    name: 'Crispy Crocodile Bites',
    description: 'Tender crocodile meat pieces in light local craft beer batter, served with spicy piri-piri mayo dipping sauce.',
    price: 9.50,
    imageUrl: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: false,
    preparationTimeMinutes: 15,
    dietaryTags: [],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item4',
    merchantId: 'm2',
    categoryId: 'c_m2_1',
    name: 'Airport Transfer (VFA to Town)',
    description: 'One-way private airport shuttle from Victoria Falls International Airport directly to any town hotel or lodge.',
    price: 15.00,
    imageUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: true,
    preparationTimeMinutes: 20,
    dietaryTags: [],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item5',
    merchantId: 'm2',
    categoryId: 'c_m2_2',
    name: 'Evening Dinner Return Transfer',
    description: 'Safe round-trip transport to restaurants like the Boma or Lookout Café. Includes driver waiting time up to 2 hours.',
    price: 10.00,
    imageUrl: 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: false,
    preparationTimeMinutes: 15,
    dietaryTags: [],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item6',
    merchantId: 'm3',
    categoryId: 'c_m3_1',
    name: 'Zambezi Luxury Sunset Cruise',
    description: '2-hour premium boat cruise on the upper Zambezi. Open bar with premium local spirits, wines, and artisanal finger foods.',
    price: 65.00,
    imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: true,
    preparationTimeMinutes: 120,
    dietaryTags: [],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item7',
    merchantId: 'm3',
    categoryId: 'c_m3_1',
    name: 'White-Water Rafting Adventure',
    description: 'Full-day intense rafting tour down the rapids of the Batoka Gorge. Guided by international professionals. Lunch included.',
    price: 120.00,
    imageUrl: 'https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: false,
    preparationTimeMinutes: 360,
    dietaryTags: [],
    isActive: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'item8',
    merchantId: 'm4',
    categoryId: 'c_m4_1',
    name: 'Travelers Mosquito & Sun Kit',
    description: 'Includes premium Zimbabwean water-resistant sunscreen SPF 50, high-strength mosquito repellent spray, and after-bite lotion.',
    price: 25.00,
    imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&q=80&w=300',
    isAvailable: true,
    isPopular: true,
    preparationTimeMinutes: 10,
    dietaryTags: [],
    isActive: true,
    createdAt: new Date().toISOString()
  }
];

// Persisted Zustand state definition
interface OneStopStore {
  // Authentication states
  currentUser: UserProfile | null;
  onboardingUser: { uid: string; phone?: string; email?: string } | null;
  loading: boolean;
  authError: string | null;

  // Active user role viewing standpoint
  activeRole: UserRole;

  // Marketplace states
  cart: CartItem[];
  cartMerchantId: string | null;
  activeOrder: Order | null;
  orders: Order[];

  // Dynamic Merchant & Platform Management (SQL Connect)
  merchants: MerchantProfile[];
  categories: MenuCategory[];
  menuItems: MenuItem[];
  auditLogs: AuditLog[];
  adminNotifications: AdminNotification[];
  lastCheckBoostExpiryTime: string | null;
  commissionSettings: CommissionSetting[];
  promotions: Promotion[];

  // Driver system states
  driverProfile: DriverProfile | null;
  driverProfiles: DriverProfile[];
  driverEarnings: DriverEarning[];
  driverOnDuty: boolean;
  declinedOrderIds: string[];

  // Real-time telemetry tracking
  driverLocation: { latitude: number; longitude: number } | null;
  trackingTelemetry: {
    status: string;
    latitude: number;
    longitude: number;
    updatedAt: string;
  } | null;

  // Actions
  setCurrentUser: (user: UserProfile | null) => void;
  setOnboardingUser: (user: { uid: string; phone?: string; email?: string } | null) => void;
  setLoading: (loading: boolean) => void;
  setAuthError: (error: string | null) => void;
  setActiveRole: (role: UserRole) => void;

  // Cart actions
  addToCart: (item: MenuItem, merchantId: string) => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  clearCart: () => void;
  syncCartToFirestore: () => Promise<void>;
  loadCartFromFirestore: (userId: string) => Promise<void>;
  validateCart: () => { valid: boolean; reason?: string; subtotal?: number; merchant?: MerchantProfile };

  // Auth operations
  loginAnonymously: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  // SQL Connect Mutations
  createMerchantProfile: (input: MerchantProfileInput) => Promise<MerchantProfile>;
  updateMerchantProfile: (id: string, input: Partial<MerchantProfile>) => Promise<MerchantProfile>;
  updateBusinessHours: (id: string, hours: BusinessHours) => Promise<void>;
  toggleAvailability: (id: string, isOpen: boolean) => Promise<void>;
  activateBoost: (id: string, durationDays: number) => Promise<void>;
  deactivateBoost: (id: string) => Promise<void>;

  // Cloud Functions Simulation triggers
  onMerchantCreated: (merchant: MerchantProfile) => Promise<void>;
  approveMerchant: (merchantId: string, commissionRate: number) => Promise<void>;
  rejectMerchant: (merchantId: string, reason: string) => Promise<void>;
  checkBoostExpiry: () => Promise<void>;
  getFeaturedMerchants: (userLat?: number, userLng?: number) => Promise<MerchantProfile[]>;

  // SQL Connect Query Connectors
  listMerchants: (filter: MerchantFilterInput, sortBy?: 'distance' | 'rating' | 'deliveryTime') => Promise<{ items: MerchantProfile[], nextCursor: string | null }>;
  getMerchantPublicProfile: (id: string) => Promise<Partial<MerchantProfile> | null>;
  listMerchantOrders: (id: string, status?: string, dateRange?: { start: string, end: string }) => Promise<Order[]>;

  // SQL Connect (simulated persistence layer for User profiles)
  createSqlConnectUser: (profile: Omit<UserProfile, 'createdAt'>) => Promise<UserProfile>;
  fetchSqlConnectUser: (uid: string) => Promise<UserProfile | null>;
  updateUserRoleClaims: (uid: string, role: UserRole) => Promise<void>;

  // Real-time driver location updates
  updateDriverLocationInFirestore: (driverId: string, lat: number, lng: number) => Promise<void>;
  listenToDriverLocation: (driverId: string) => () => void;

  // Dedicated driver operations
  toggleDuty: () => Promise<void>;
  updateLocation: (lat: number, lng: number) => Promise<void>;
  assignDriver: (orderId: string) => Promise<void>;
  listAvailableOrders: () => Promise<Order[]>;
  acceptOrder: (orderId: string) => Promise<void>;
  declineOrder: (orderId: string) => Promise<void>;
  updateDeliveryStatus: (orderId: string, status: Order['status']) => Promise<void>;
  calculateEarning: (orderId: string) => Promise<void>;
  listMyEarnings: (period?: 'day' | 'week' | 'month' | 'lifetime', status?: 'PENDING' | 'PAID') => Promise<DriverEarning[]>;
  getEarningsSummary: () => Promise<{ today: number; week: number; month: number; lifetime: number }>;
  rateDriver: (driverId: string, rating: number) => Promise<void>;

  // Order tracking updates
  createOrderTrackingInFirestore: (orderId: string, customerId: string, merchantId: string, driverId: string) => Promise<void>;
  updateOrderTrackingTelemetry: (orderId: string, status: string, lat: number, lng: number) => Promise<void>;
  listenToOrderTracking: (orderId: string) => () => void;

  // Order actions
  submitOrder: (paymentMethod: Order['paymentMethod'], address: string, promoCode?: string, tip?: number) => Promise<void>;
  cancelOrder: (orderId: string) => Promise<void>;

  // Complete Order Engine Callables (simulated as callable Cloud Functions)
  createOrderCallable: (input: {
    merchantId: string;
    items: { menuItemId: string; quantity: number; selectedVariants?: Record<string, string> }[];
    deliveryAddress: { street: string; city: string };
    deliveryInstructions?: string;
    paymentMethod: Order['paymentMethod'];
    promoCode?: string;
    tip?: number;
  }) => Promise<Order>;

  updateOrderStatusCallable: (input: {
    orderId: string;
    status: Order['status'];
    notes?: string;
  }) => Promise<Order>;

  initPaymentCallable: (orderId: string) => Promise<{ instructions: string; clientSecret?: string }>;
  confirmPaymentCallable: (orderId: string) => Promise<Order>;
  refundPaymentCallable: (orderId: string) => Promise<Order>;

  // Customer Queries
  listMyOrders: () => Promise<Order[]>;
  getOrder: (id: string) => Promise<Order | null>;
  cancelOrderCallable: (id: string) => Promise<void>;

  // Merchant Queries
  listMerchantOrdersCallable: (id: string, status?: string, dateRange?: { start: string, end: string }) => Promise<Order[]>;
  getOrderDetail: (id: string) => Promise<Order | null>;

  // Menu Mutations
  createMenuCategory: (merchantId: string, name: string, description: string, sortOrder: number) => Promise<MenuCategory>;
  updateMenuCategory: (id: string, input: Partial<MenuCategory>) => Promise<MenuCategory>;
  deleteMenuCategory: (id: string) => Promise<void>;
  reorderMenuCategories: (merchantId: string, categoryIds: string[]) => Promise<void>;

  createMenuItem: (input: MenuItemInput) => Promise<MenuItem>;
  updateMenuItem: (id: string, input: Partial<MenuItem>) => Promise<MenuItem>;
  toggleItemAvailability: (id: string) => Promise<void>;
  deleteMenuItem: (id: string) => Promise<void>;

  seedDefaultCategories: (merchantId: string) => Promise<void>;

  // Menu Queries
  listMenuItemsByMerchant: (merchantId: string, categoryId?: string) => Promise<MenuItem[]>;
  getMenuItem: (id: string) => Promise<MenuItem | null>;
  searchItems: (query: string, merchantType?: string, lat?: number, lng?: number, radius?: number) => Promise<MenuItem[]>;

  // Admin and driver KYC actions
  getDashboardStats: () => Promise<{
    totalUsers: number;
    totalMerchants: number;
    totalDrivers: number;
    totalOrdersToday: number;
    revenueToday: number;
    revenueThisMonth: number;
    pendingMerchantsCount: number;
    pendingDriversCount: number;
    activeOrdersByStatus: Record<string, number>;
  }>;
  getPendingMerchants: () => Promise<MerchantProfile[]>;
  getPendingDrivers: () => Promise<DriverProfile[]>;
  approveDriver: (driverId: string) => Promise<void>;
  rejectDriver: (driverId: string, reason: string) => Promise<void>;
  getOrders: (filters?: {
    status?: Order['status'];
    dateRange?: { start: string; end: string };
    merchantId?: string;
    customerId?: string;
    sortBy?: 'createdAt' | 'total';
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }) => Promise<{ items: Order[]; total: number }>;
  updateCommissionSettings: (rate: number) => Promise<void>;
  createPromotion: (promo: Omit<Promotion, 'usageCount' | 'createdAt'>) => Promise<Promotion>;
  getReports: (filters: {
    period: 'day' | 'week' | 'month';
    startDate?: string;
    endDate?: string;
  }) => Promise<{
    revenueData: { period: string; amount: number; orderCount: number }[];
    merchantPerformance: { merchantId: string; name: string; revenue: number; orderCount: number }[];
    driverPerformance: { driverId: string; name: string; earnings: number; orderCount: number }[];
    csvString: string;
  }>;
  forceCancelOrder: (orderId: string, reason: string) => Promise<void>;
  forceRefund: (orderId: string, reason: string) => Promise<void>;

  listAuditLogs: (filters?: {
    action?: string;
    entityType?: string;
    page?: number;
    limit?: number;
  }) => Promise<{ items: AuditLog[]; total: number }>;
  listNotifications: (userId?: string) => Promise<AdminNotification[]>;

  registerDriverProfile: (input: {
    licenseNumber: string;
    vehicleType: 'BICYCLE' | 'MOTORCYCLE' | 'CAR';
    nationalId: string;
  }) => Promise<DriverProfile>;
}

const SEED_DRIVER_PROFILES: DriverProfile[] = [
  {
    userId: 'driver_blessing',
    isAvailable: true,
    rating: 4.8,
    totalRatings: 10,
    ratingSum: 48,
    lastDeliveryTime: new Date(Date.now() - 3600000 * 5).toISOString(),
    totalEarnings: 45.00,
    lat: -17.9250,
    lng: 25.8430
  },
  {
    userId: 'driver_chipo',
    isAvailable: true,
    rating: 4.9,
    totalRatings: 12,
    ratingSum: 58.8,
    lastDeliveryTime: new Date(Date.now() - 3600000 * 2).toISOString(),
    totalEarnings: 68.50,
    lat: -17.9220,
    lng: 25.8410
  },
  {
    userId: 'driver_farai',
    isAvailable: false,
    rating: 4.5,
    totalRatings: 6,
    ratingSum: 27,
    lastDeliveryTime: new Date(Date.now() - 3600000 * 12).toISOString(),
    totalEarnings: 15.00,
    lat: -17.9290,
    lng: 25.8450
  }
];

export const useStore = create<OneStopStore>()(
  persist(
    (set, get) => ({
      currentUser: null,
      onboardingUser: null,
      loading: false,
      authError: null,
      activeRole: 'CUSTOMER',
      cart: [],
      cartMerchantId: null,
      activeOrder: null,
      orders: [],
      driverLocation: null,
      trackingTelemetry: null,

      // Initialize driver state
      driverProfile: null,
      driverProfiles: SEED_DRIVER_PROFILES,
      driverEarnings: [],
      driverOnDuty: false,
      declinedOrderIds: [],

      // Initialize state with seed data
      merchants: SEED_MERCHANTS,
      categories: SEED_CATEGORIES,
      menuItems: SEED_MENU_ITEMS,
      auditLogs: [],
      adminNotifications: [],
      lastCheckBoostExpiryTime: null,
      commissionSettings: [
        {
          id: 'default',
          rate: 0.12,
          updatedBy: 'system',
          updatedAt: new Date().toISOString()
        }
      ],
      promotions: [
        {
          id: 'promo_welcome10',
          code: 'WELCOME10',
          type: 'PERCENTAGE',
          value: 10,
          minOrder: 0,
          maxDiscount: 100,
          usageLimit: 1000,
          usageCount: 0,
          validFrom: new Date(Date.now() - 3600000 * 24).toISOString(),
          validUntil: new Date(Date.now() + 3600000 * 24 * 30).toISOString(),
          applicableMerchantIds: 'ALL',
          createdAt: new Date().toISOString()
        },
        {
          id: 'promo_baobab20',
          code: 'BAOBAB20',
          type: 'PERCENTAGE',
          value: 20,
          minOrder: 15,
          maxDiscount: 50,
          usageLimit: 500,
          usageCount: 0,
          validFrom: new Date(Date.now() - 3600000 * 24).toISOString(),
          validUntil: new Date(Date.now() + 3600000 * 24 * 30).toISOString(),
          applicableMerchantIds: 'ALL',
          createdAt: new Date().toISOString()
        }
      ],

      setCurrentUser: (user) => set({ currentUser: user, activeRole: user ? user.role : 'CUSTOMER' }),
      setOnboardingUser: (user) => set({ onboardingUser: user }),
      setLoading: (loading) => set({ loading }),
      setAuthError: (error) => set({ authError: error }),
      setActiveRole: (role) => set({ activeRole: role }),

      addToCart: (item, merchantId) => {
        const { cart, cartMerchantId, merchants } = get();

        // Business hours validation blocks orders when closed
        const targetMerchant = merchants.find(m => m.userId === merchantId);
        if (targetMerchant && !targetMerchant.isOpen) {
          throw new Error(`Order Blocked: "${targetMerchant.businessName}" is currently closed or unavailable.`);
        }

        if (cartMerchantId && cartMerchantId !== merchantId) {
          // If different merchant, overwrite cart
          set({
            cart: [{ menuItem: item, quantity: 1 }],
            cartMerchantId: merchantId
          });
        } else {
          const existing = cart.find(c => c.menuItem.id === item.id);
          if (existing) {
            set({
              cart: cart.map(c => c.menuItem.id === item.id ? { ...c, quantity: c.quantity + 1 } : c),
              cartMerchantId: merchantId
            });
          } else {
            set({
              cart: [...cart, { menuItem: item, quantity: 1 }],
              cartMerchantId: merchantId
            });
          }
        }
        // Sync asynchronously
        get().syncCartToFirestore().catch(console.error);
      },

      updateCartQuantity: (itemId, delta) => {
        const { cart } = get();
        const updated = cart.map(c => {
          if (c.menuItem.id === itemId) {
            return { ...c, quantity: Math.max(0, c.quantity + delta) };
          }
          return c;
        }).filter(c => c.quantity > 0);

        set({
          cart: updated,
          cartMerchantId: updated.length === 0 ? null : get().cartMerchantId
        });
        // Sync asynchronously
        get().syncCartToFirestore().catch(console.error);
      },

      clearCart: () => {
        set({ cart: [], cartMerchantId: null });
        get().syncCartToFirestore().catch(console.error);
      },

      syncCartToFirestore: async () => {
        const { currentUser, cart, cartMerchantId } = get();
        if (!currentUser) return;
        const path = `carts/${currentUser.id}`;
        try {
          await setDoc(doc(db, 'carts', currentUser.id), {
            cart,
            cartMerchantId,
            updatedAt: new Date().toISOString()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      },

      loadCartFromFirestore: async (userId: string) => {
        const path = `carts/${userId}`;
        try {
          const docSnap = await getDoc(doc(db, 'carts', userId));
          if (docSnap.exists()) {
            const data = docSnap.data();
            set({
              cart: data.cart || [],
              cartMerchantId: data.cartMerchantId || null
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, path);
        }
      },

      validateCart: () => {
        const { cart, cartMerchantId, merchants } = get();
        if (cart.length === 0) return { valid: false, reason: 'Your cart is empty' };

        const targetMerchant = merchants.find(m => m.userId === cartMerchantId);
        if (!targetMerchant) {
          return { valid: false, reason: 'Merchant not found.' };
        }

        if (!targetMerchant.isOpen) {
          return { valid: false, reason: `Merchant "${targetMerchant.businessName}" is closed or unavailable.` };
        }

        // Check if all items exist and are available
        for (const item of cart) {
          if (!item.menuItem.isAvailable || !item.menuItem.isActive) {
            return { valid: false, reason: `Item "${item.menuItem.name}" is no longer available.` };
          }
        }

        const subtotal = cart.reduce((sum, c) => sum + (c.menuItem.price * c.quantity), 0);
        const minOrder = 5.00;
        if (subtotal < minOrder) {
          return {
            valid: false,
            reason: `Minimum order of $${minOrder.toFixed(2)} not met. Your subtotal is $${subtotal.toFixed(2)}.`
          };
        }

        return { valid: true, subtotal, merchant: targetMerchant };
      },

      loginAnonymously: async () => {
        set({ loading: true, authError: null });
        try {
          const credential = await signInAnonymously(auth);
          // Create anonymous User Profile
          const profile: UserProfile = {
            id: credential.user.uid,
            phone: 'Guest',
            email: 'guest@onestop.co.zw',
            displayName: 'Guest Explorer',
            avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${credential.user.uid}`,
            role: 'CUSTOMER',
            status: 'ACTIVE',
            isVerified: false,
            createdAt: new Date().toISOString()
          };
          set({ currentUser: profile, onboardingUser: null });
        } catch (error: any) {
          set({ authError: error.message });
        } finally {
          set({ loading: false });
        }
      },

      loginWithGoogle: async () => {
        set({ loading: true, authError: null });
        try {
          const provider = new GoogleAuthProvider();
          const credential = await signInWithPopup(auth, provider);
          const fUser = credential.user;

          // Check if this user exists in SQL Connect
          const existingProfile = await get().fetchSqlConnectUser(fUser.uid);
          if (existingProfile) {
            set({ currentUser: existingProfile, onboardingUser: null });
          } else {
            // New user, trigger onboarding state
            set({
              onboardingUser: {
                uid: fUser.uid,
                email: fUser.email || '',
                phone: fUser.phoneNumber || ''
              }
            });
          }
        } catch (error: any) {
          set({ authError: error.message });
        } finally {
          set({ loading: false });
        }
      },

      logout: async () => {
        set({ loading: true });
        try {
          await signOut(auth);
          set({ currentUser: null, onboardingUser: null, activeOrder: null, trackingTelemetry: null });
        } catch (error: any) {
          console.error('Logout error:', error);
        } finally {
          set({ loading: false });
        }
      },

      // SQL Connect Mutations
      createMerchantProfile: async (input) => {
        const newId = `m_${Date.now()}`;
        const defaultCS = get().commissionSettings?.find(cs => cs.id === 'default');
        const defaultRate = defaultCS ? defaultCS.rate : 0.10;

        const newMerchant: MerchantProfile = {
          userId: newId,
          businessName: input.businessName,
          businessType: input.businessType,
          description: input.description,
          logoUrl: input.logoUrl || 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=150',
          coverImageUrl: input.coverImageUrl || 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&q=80&w=800',
          licenseNumber: input.licenseNumber,
          taxId: input.taxId,
          addressStreet: input.addressStreet,
          addressCity: input.addressCity,
          addressLat: input.addressLat || -17.9244,
          addressLng: input.addressLng || 25.8423,
          deliveryRadiusKm: input.deliveryRadiusKm || 5.0,
          commissionRate: defaultRate, // Pending profile defaults
          isFeatured: false,
          boostEnabled: false,
          averageRating: 0.0,
          totalRatings: 0,
          totalOrders: 0,
          businessHours: input.businessHours || { ...DEFAULT_BUSINESS_HOURS },
          status: 'PENDING_APPROVAL',
          isOpen: true
        };

        const updated = [...get().merchants, newMerchant];
        set({ merchants: updated });

        // Trigger onMerchantCreated Cloud Function
        await get().onMerchantCreated(newMerchant);

        return newMerchant;
      },

      updateMerchantProfile: async (id, input) => {
        const updated = get().merchants.map(m => {
          if (m.userId === id) {
            const updatedProfile = { ...m, ...input };
            // Log modification
            const logEntry: AuditLog = {
              id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
              userId: get().currentUser?.id || id,
              action: 'UPDATE_MERCHANT_PROFILE',
              entityType: 'MerchantProfile',
              entityId: id,
              oldValue: m,
              newValue: updatedProfile,
              createdAt: new Date().toISOString()
            };
            set({ auditLogs: [logEntry, ...get().auditLogs] });
            return updatedProfile;
          }
          return m;
        });
        set({ merchants: updated });
        const res = updated.find(m => m.userId === id);
        if (!res) throw new Error("Merchant not found");
        return res;
      },

      updateBusinessHours: async (id, hours) => {
        // Validate JSON structure
        if (!validateBusinessHours(hours)) {
          throw new Error("Validation Failed: Business hours JSON structure is invalid. Every day must contain closed, open, and close attributes.");
        }

        const updated = get().merchants.map(m => {
          if (m.userId === id) {
            const logEntry: AuditLog = {
              id: `log_${Date.now()}`,
              userId: get().currentUser?.id || id,
              action: 'UPDATE_BUSINESS_HOURS',
              entityType: 'MerchantProfile',
              entityId: id,
              oldValue: m.businessHours,
              newValue: hours,
              createdAt: new Date().toISOString()
            };
            set({ auditLogs: [logEntry, ...get().auditLogs] });
            return { ...m, businessHours: hours };
          }
          return m;
        });
        set({ merchants: updated });
      },

      toggleAvailability: async (id, isOpen) => {
        const updated = get().merchants.map(m => {
          if (m.userId === id) {
            const logEntry: AuditLog = {
              id: `log_${Date.now()}`,
              userId: get().currentUser?.id || id,
              action: 'TOGGLE_AVAILABILITY',
              entityType: 'MerchantProfile',
              entityId: id,
              oldValue: { isOpen: m.isOpen },
              newValue: { isOpen },
              createdAt: new Date().toISOString()
            };
            set({ auditLogs: [logEntry, ...get().auditLogs] });
            return { ...m, isOpen };
          }
          return m;
        });
        set({ merchants: updated });
      },

      activateBoost: async (id, durationDays) => {
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + durationDays);

        const updated = get().merchants.map(m => {
          if (m.userId === id) {
            const logEntry: AuditLog = {
              id: `log_${Date.now()}`,
              userId: get().currentUser?.id || id,
              action: 'ACTIVATE_BOOST',
              entityType: 'Boost',
              entityId: id,
              oldValue: { boostEnabled: m.boostEnabled, boostExpiresAt: m.boostExpiresAt },
              newValue: { boostEnabled: true, boostExpiresAt: expiryDate.toISOString() },
              createdAt: new Date().toISOString()
            };
            set({ auditLogs: [logEntry, ...get().auditLogs] });
            return {
              ...m,
              boostEnabled: true,
              boostExpiresAt: expiryDate.toISOString()
            };
          }
          return m;
        });
        set({ merchants: updated });
      },

      deactivateBoost: async (id) => {
        const updated = get().merchants.map(m => {
          if (m.userId === id) {
            const logEntry: AuditLog = {
              id: `log_${Date.now()}`,
              userId: get().currentUser?.id || id,
              action: 'DEACTIVATE_BOOST',
              entityType: 'Boost',
              entityId: id,
              oldValue: { boostEnabled: m.boostEnabled, boostExpiresAt: m.boostExpiresAt },
              newValue: { boostEnabled: false, boostExpiresAt: null },
              createdAt: new Date().toISOString()
            };
            set({ auditLogs: [logEntry, ...get().auditLogs] });
            return {
              ...m,
              boostEnabled: false,
              boostExpiresAt: null
            };
          }
          return m;
        });
        set({ merchants: updated });
      },

      // Cloud Functions Simulators
      onMerchantCreated: async (merchant) => {
        // Send notification to admin queue
        const adminNotif: AdminNotification = {
          id: `notif_${Date.now()}`,
          title: '🚨 New Merchant Registration',
          body: `Merchant "${merchant.businessName}" (${merchant.businessType}) is pending admin approval. Address: ${merchant.addressStreet}.`,
          createdAt: new Date().toISOString(),
          isRead: false,
          data: { merchantId: merchant.userId }
        };

        // Create audit log entry
        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: merchant.userId,
          action: 'ON_MERCHANT_CREATED_TRIGGER',
          entityType: 'MerchantProfile',
          entityId: merchant.userId,
          oldValue: null,
          newValue: merchant,
          createdAt: new Date().toISOString()
        };

        set({
          adminNotifications: [adminNotif, ...get().adminNotifications],
          auditLogs: [logEntry, ...get().auditLogs]
        });
      },

      approveMerchant: async (merchantId, commissionRate) => {
        // Update status to APPROVED
        const updated = get().merchants.map(m => {
          if (m.userId === merchantId) {
            return {
              ...m,
              status: 'APPROVED' as const,
              commissionRate,
              approvedBy: get().currentUser?.displayName || 'Admin Console',
              approvedAt: new Date().toISOString()
            };
          }
          return m;
        });

        // Set custom claims: { role: "MERCHANT", merchantId }
        await get().updateUserRoleClaims(merchantId, 'MERCHANT');

        // Send FCM notification (represented in simulated state logs)
        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: get().currentUser?.id || 'admin',
          action: 'APPROVE_MERCHANT_CALLABLE',
          entityType: 'MerchantProfile',
          entityId: merchantId,
          oldValue: 'PENDING_APPROVAL',
          newValue: { status: 'APPROVED', commissionRate },
          createdAt: new Date().toISOString()
        };

        set({
          merchants: updated,
          auditLogs: [logEntry, ...get().auditLogs]
        });
      },

      rejectMerchant: async (merchantId, reason) => {
        const updated = get().merchants.map(m => {
          if (m.userId === merchantId) {
            return {
              ...m,
              status: 'REJECTED' as const
            };
          }
          return m;
        });

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: get().currentUser?.id || 'admin',
          action: 'REJECT_MERCHANT_CALLABLE',
          entityType: 'MerchantProfile',
          entityId: merchantId,
          oldValue: 'PENDING_APPROVAL',
          newValue: { status: 'REJECTED', reason },
          createdAt: new Date().toISOString()
        };

        set({
          merchants: updated,
          auditLogs: [logEntry, ...get().auditLogs]
        });
      },

      checkBoostExpiry: async () => {
        const now = new Date();
        const updatedLogs: AuditLog[] = [];
        const updatedNotifications: AdminNotification[] = [];

        const updated = get().merchants.map(m => {
          if (m.boostEnabled && m.boostExpiresAt) {
            const expiry = new Date(m.boostExpiresAt);
            const diffMs = expiry.getTime() - now.getTime();
            const diffHours = diffMs / (1000 * 60 * 60);

            if (diffMs <= 0) {
              // Deactivate expired boosts
              updatedLogs.push({
                id: `log_expiry_${Date.now()}_${m.userId}`,
                userId: 'scheduled-job',
                action: 'DEACTIVATE_EXPIRED_BOOST_CRON',
                entityType: 'Boost',
                entityId: m.userId,
                oldValue: { boostEnabled: true, boostExpiresAt: m.boostExpiresAt },
                newValue: { boostEnabled: false, boostExpiresAt: null },
                createdAt: now.toISOString()
              });

              return {
                ...m,
                boostEnabled: false,
                boostExpiresAt: null
              };
            } else if (diffHours > 0 && diffHours <= 24) {
              // Send renewal reminder 24h before expiry
              updatedNotifications.push({
                id: `reminder_${Date.now()}_${m.userId}`,
                title: '⚡ Boost Expiring Soon',
                body: `Your platform boost for "${m.businessName}" will expire in less than 24 hours (on ${m.boostExpiresAt}). Activate dynamic boost today to stay on top!`,
                createdAt: now.toISOString(),
                isRead: false,
                data: { merchantId: m.userId }
              });
            }
          }
          return m;
        });

        set({
          merchants: updated,
          auditLogs: [...updatedLogs, ...get().auditLogs],
          adminNotifications: [...updatedNotifications, ...get().adminNotifications],
          lastCheckBoostExpiryTime: now.toISOString()
        });
      },

      getFeaturedMerchants: async (userLat = -17.9244, userLng = 25.8423) => {
        const now = new Date();
        const eligible = get().merchants.filter(m => {
          if (m.status !== 'APPROVED') return false;
          const boostActive = m.boostEnabled && m.boostExpiresAt && new Date(m.boostExpiresAt) > now;
          const featuredActive = m.isFeatured && (!m.featuredUntil || new Date(m.featuredUntil) > now);
          return boostActive || featuredActive;
        });

        // Sort: boost first, then rating, then totalOrders
        return eligible.sort((a, b) => {
          const aBoost = a.boostEnabled ? 1 : 0;
          const bBoost = b.boostEnabled ? 1 : 0;
          if (aBoost !== bBoost) return bBoost - aBoost;
          if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
          return b.totalOrders - a.totalOrders;
        });
      },

      // SQL Connect Query Connectors
      listMerchants: async (filter, sortBy = 'rating') => {
        const now = new Date();
        const userLat = filter.latitude ?? -17.9244;
        const userLng = filter.longitude ?? 25.8423;

        let items = get().merchants.filter(m => {
          // Only show approved merchants to customers
          if (m.status !== 'APPROVED') return false;

          // Filter by businessType
          if (filter.businessType && m.businessType !== filter.businessType) return false;

          // Filter by isOpen
          if (filter.isOpen !== undefined && filter.isOpen !== null) {
            if (m.isOpen !== filter.isOpen) return false;
          }

          // Filter by radius (Haversine distance)
          if (filter.radiusKm) {
            const dist = getHaversineDistanceKm(userLat, userLng, m.addressLat, m.addressLng);
            if (dist > filter.radiusKm) return false;
          }

          // Filter by search query
          if (filter.searchQuery) {
            const q = filter.searchQuery.toLowerCase();
            const matches = m.businessName.toLowerCase().includes(q) ||
                            m.description.toLowerCase().includes(q) ||
                            m.businessType.toLowerCase().includes(q) ||
                            m.addressStreet.toLowerCase().includes(q);
            if (!matches) return false;
          }

          return true;
        });

        // Apply sorts: distance, rating, deliveryTime
        items = [...items].sort((a, b) => {
          if (sortBy === 'distance') {
            const distA = getHaversineDistanceKm(userLat, userLng, a.addressLat, a.addressLng);
            const distB = getHaversineDistanceKm(userLat, userLng, b.addressLat, b.addressLng);
            return distA - distB;
          } else if (sortBy === 'rating') {
            return b.averageRating - a.averageRating;
          } else if (sortBy === 'deliveryTime') {
            // Proxied by (radius * 2) + 10 mins
            const timeA = (a.deliveryRadiusKm * 2) + 10;
            const timeB = (b.deliveryRadiusKm * 2) + 10;
            return timeA - timeB;
          }
          return 0;
        });

        // Simple mock cursor pagination (first 10 items)
        return {
          items: items.slice(0, 10),
          nextCursor: items.length > 10 ? `cursor_${Date.now()}` : null
        };
      },

      getMerchantPublicProfile: async (id) => {
        const merchant = get().merchants.find(m => m.userId === id);
        if (!merchant) return null;

        // Exclude: licenseNumber, taxId, commissionRate, approvedBy
        const { licenseNumber, taxId, commissionRate, approvedBy, approvedAt, ...publicProfile } = merchant;
        return publicProfile;
      },

      listMerchantOrders: async (id, status, dateRange) => {
        return get().orders.filter(o => {
          // Identify matching orders. 
          // Note: In simplified demo orders store items but not a direct merchantId on order base,
          // so we fallback or assume order was matched through activeMerchantId configuration.
          if (status && o.status !== status) return false;
          if (dateRange) {
            const orderTime = new Date(o.createdAt).getTime();
            const start = new Date(dateRange.start).getTime();
            const end = new Date(dateRange.end).getTime();
            if (orderTime < start || orderTime > end) return false;
          }
          return true;
        });
      },

      // SQL Connect simulation layer mapping exactly to relational database.
      // Persists user profile schemas to local storage and simulates the server-side SDK write.
      createSqlConnectUser: async (profile) => {
        const fullProfile: UserProfile = {
          ...profile,
          createdAt: new Date().toISOString()
        };

        // Persist local store
        const usersList = JSON.parse(localStorage.getItem('onestop_sql_users') || '{}');
        usersList[profile.id] = fullProfile;
        localStorage.setItem('onestop_sql_users', JSON.stringify(usersList));

        return fullProfile;
      },

      fetchSqlConnectUser: async (uid) => {
        const usersList = JSON.parse(localStorage.getItem('onestop_sql_users') || '{}');
        return usersList[uid] || null;
      },

      // Custom claim simulation & propagation via ID token refresh simulation
      updateUserRoleClaims: async (uid, role) => {
        console.log(`Cloud Function simulated claim update: setCustomClaims(${uid}, { role: "${role}" })`);
        // Propagate changes into SQL database as well
        const usersList = JSON.parse(localStorage.getItem('onestop_sql_users') || '{}');
        if (usersList[uid]) {
          usersList[uid].role = role;
          localStorage.setItem('onestop_sql_users', JSON.stringify(usersList));
        }
      },

      // Real-time telemetry: Write driver position to Firestore
      updateDriverLocationInFirestore: async (driverId, lat, lng) => {
        const path = `drivers/${driverId}/location/current`;
        try {
          await setDoc(doc(db, 'drivers', driverId, 'location', 'current'), {
            latitude: lat,
            longitude: lng,
            updatedAt: new Date().toISOString()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      },

      listenToDriverLocation: (driverId) => {
        const path = `drivers/${driverId}/location/current`;
        return onSnapshot(
          doc(db, 'drivers', driverId, 'location', 'current'),
          (snapshot) => {
            if (snapshot.exists()) {
              const data = snapshot.data();
              set({ driverLocation: { latitude: data.latitude, longitude: data.longitude } });
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, path);
          }
        );
      },

      toggleDuty: async () => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'DRIVER') return;
        
        // CHECK IF DRIVER IS APPROVED
        const profile = get().driverProfiles?.find(p => p.userId === currentUser.id);
        if (profile && profile.status && profile.status !== 'APPROVED') {
          throw new Error(`Cannot go online. Your profile status is currently "${profile.status}".`);
        }
        if (!profile) {
          throw new Error("Please register and submit your KYC documents first.");
        }
        
        const newOnDuty = !get().driverOnDuty;
        
        // Update state
        set({ driverOnDuty: newOnDuty });
        
        // Find and update current driver's profile in list
        const updatedProfiles = get().driverProfiles.map(p => {
          if (p.userId === currentUser.id) {
            const up = { ...p, isAvailable: newOnDuty };
            set({ driverProfile: up });
            return up;
          }
          return p;
        });
        
        set({ driverProfiles: updatedProfiles });
        // Write profile to firestore
        await setDoc(doc(db, 'drivers', currentUser.id), { ...profile, isAvailable: newOnDuty });
      },

      updateLocation: async (lat, lng) => {
        const currentUser = get().currentUser;
        if (!currentUser) return;
        
        const isAvailable = get().driverOnDuty;
        const updatedAt = new Date().toISOString();
        
        // Write to Firestore /drivers/{uid}/location/current
        const path = `drivers/${currentUser.id}/location/current`;
        try {
          await setDoc(doc(db, 'drivers', currentUser.id, 'location', 'current'), {
            latitude: lat,
            longitude: lng,
            updatedAt,
            isAvailable
          });
        } catch (error) {
          console.error('[Telemetry] Error updating location in Firestore:', error);
        }

        // Also update local profile position
        const updatedProfiles = get().driverProfiles.map(p => {
          if (p.userId === currentUser.id) {
            const up = { ...p, lat, lng };
            if (get().driverProfile?.userId === currentUser.id) {
              set({ driverProfile: up });
            }
            return up;
          }
          return p;
        });
        set({ driverProfiles: updatedProfiles });
      },

      assignDriver: async (orderId) => {
        const order = get().orders.find(o => o.id === orderId);
        if (!order) return;
        
        // Find the merchant to get coordinates
        const merchant = get().merchants.find(m => m.userId === order.merchantId);
        const merchantLat = merchant ? merchant.addressLat : -17.9244;
        const merchantLng = merchant ? merchant.addressLng : 25.8423;
        const radius = merchant ? merchant.deliveryRadiusKm : 10;
        
        // 1. Get available drivers
        const availableDrivers = get().driverProfiles.filter(p => p.isAvailable);
        if (availableDrivers.length === 0) {
          console.warn(`No available drivers to assign for order ${orderId}`);
          return;
        }
        
        // 2 & 3. Calculate distance and score
        const scoredDrivers = availableDrivers.map(driver => {
          const dist = getHaversineDistanceKm(driver.lat, driver.lng, merchantLat, merchantLng);
          
          // distance score (60% weight): closer is better, max radius
          const distScore = 100 * (1 - Math.min(dist / Math.max(radius, 1), 1));
          
          // rating score (25% weight): higher rating is better, range 1-5
          const ratingScore = (driver.rating / 5) * 100;
          
          // last delivery time score (15% weight): longer idle time is better
          const idleMs = Date.now() - new Date(driver.lastDeliveryTime).getTime();
          const idleHours = idleMs / 3600000;
          const timeScore = 100 * (1 - Math.exp(-idleHours / 4)); // approaches 100 as idleHours grows
          
          const score = distScore * 0.60 + ratingScore * 0.25 + timeScore * 0.15;
          
          return {
            driverId: driver.userId,
            distance: dist,
            score,
            profile: driver
          };
        });
        
        // Sort descending by score
        scoredDrivers.sort((a, b) => b.score - a.score);
        
        // Take top 3
        const top3 = scoredDrivers.slice(0, 3);
        console.log(`[Driver Dispatch] Scored drivers for Order ${order.orderNumber}:`, top3);
        
        // 4. Simulate sending FCM to top 3 drivers with order summary
        top3.forEach((cand, idx) => {
          console.log(`[FCM Notification] Sent to Driver ${cand.driverId} (Rank ${idx + 1}, Score ${cand.score.toFixed(1)}): ` +
            `New order #${order.orderNumber} from ${merchant?.businessName || 'Merchant'} worth $${order.total.toFixed(2)}.`);
          
          // Add notification to simulated list if the driver is the current logged-in user
          const currentUser = get().currentUser;
          if (currentUser && currentUser.id === cand.driverId) {
            const systemNotif: AdminNotification = {
              id: `notif_${Date.now()}_${idx}`,
              title: 'New Order Offer!',
              body: `Order #${order.orderNumber} from ${merchant?.businessName || 'Merchant'} ($${order.total.toFixed(2)}) is available.`,
              createdAt: new Date().toISOString(),
              isRead: false,
              data: { orderId }
            };
            set({ adminNotifications: [systemNotif, ...get().adminNotifications] });
          }
        });
      },

      listAvailableOrders: async () => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'DRIVER') return [];
        
        const driverProfile = get().driverProfiles.find(p => p.userId === currentUser.id);
        const driverLat = driverProfile ? driverProfile.lat : -17.9244;
        const driverLng = driverProfile ? driverProfile.lng : 25.8423;
        
        // Available orders are those READY_FOR_PICKUP and not yet assigned to any driver,
        // and which have NOT been declined by this driver.
        const pool = get().orders.filter(o => 
          o.status === 'READY_FOR_PICKUP' && 
          !o.driverId && 
          !get().declinedOrderIds.includes(o.id)
        );
        
        // Sort by distance and earnings
        return pool.sort((a, b) => {
          const merchantA = get().merchants.find(m => m.userId === a.merchantId);
          const merchantB = get().merchants.find(m => m.userId === b.merchantId);
          
          const distA = merchantA ? getHaversineDistanceKm(driverLat, driverLng, merchantA.addressLat, merchantA.addressLng) : 999;
          const distB = merchantB ? getHaversineDistanceKm(driverLat, driverLng, merchantB.addressLat, merchantB.addressLng) : 999;
          
          const scoreA = (a.deliveryFee + a.tip) / Math.max(distA, 0.5);
          const scoreB = (b.deliveryFee + b.tip) / Math.max(distB, 0.5);
          
          return scoreB - scoreA;
        });
      },

      acceptOrder: async (orderId) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'DRIVER') {
          throw new Error('Unauthorized: Must be an authenticated driver.');
        }
        
        // Firestore transaction simulation to prevent race conditions
        const ordersList = [...get().orders];
        const orderIdx = ordersList.findIndex(o => o.id === orderId);
        if (orderIdx === -1) {
          throw new Error('Order not found.');
        }
        
        if (ordersList[orderIdx].driverId) {
          throw new Error('Race condition! This order has already been accepted by another driver.');
        }
        
        // Update order assignment and status to PICKED_UP
        ordersList[orderIdx].driverId = currentUser.id;
        ordersList[orderIdx].status = 'PICKED_UP';
        ordersList[orderIdx].statusHistory.push({
          status: 'PICKED_UP',
          timestamp: new Date().toISOString(),
          notes: `Driver ${currentUser.displayName || 'assigned'} accepted the delivery.`
        });
        
        // Set orders list
        set({ orders: ordersList });
        
        // Sync order to Firestore under `/orders/{orderId}`
        await setDoc(doc(db, 'orders', orderId), ordersList[orderIdx]);
        
        // Setup Firestore location tracing
        await get().createOrderTrackingInFirestore(orderId, ordersList[orderIdx].customerId, ordersList[orderIdx].merchantId, currentUser.id);
        
        console.log(`[FCM Notification] Sent to Customer: Your order is PICKED_UP by driver ${currentUser.displayName}.`);
        console.log(`[FCM Notification] Sent to Merchant: Driver ${currentUser.displayName} is picking up order #${ordersList[orderIdx].orderNumber}.`);
      },

      declineOrder: async (orderId) => {
        set({ declinedOrderIds: [...get().declinedOrderIds, orderId] });
      },

      updateDeliveryStatus: async (orderId, status) => {
        const currentUser = get().currentUser;
        if (!currentUser) return;
        
        const ordersList = [...get().orders];
        const orderIdx = ordersList.findIndex(o => o.id === orderId);
        if (orderIdx === -1) return;
        
        ordersList[orderIdx].status = status;
        ordersList[orderIdx].statusHistory.push({
          status,
          timestamp: new Date().toISOString(),
          notes: `Status updated by driver to ${status}.`
        });
        
        if (status === 'PICKED_UP') {
          ordersList[orderIdx].pickedUpAt = new Date().toISOString();
        } else if (status === 'DELIVERED') {
          ordersList[orderIdx].deliveredAt = new Date().toISOString();
        }
        
        set({ orders: ordersList });
        await setDoc(doc(db, 'orders', orderId), ordersList[orderIdx]);
        
        // Live tracing
        if (status === 'IN_TRANSIT') {
          // Starts location stream: Update order tracking telemetry
          await get().updateOrderTrackingTelemetry(orderId, 'IN_TRANSIT', -17.9244, 25.8423);
        } else if (status === 'DELIVERED') {
          // Stop stream, trigger earnings calculation
          await get().updateOrderTrackingTelemetry(orderId, 'DELIVERED', -17.9244, 25.8423);
          await get().calculateEarning(orderId);
          
          // Update driver's last delivery time
          const updatedProfiles = get().driverProfiles.map(p => {
            if (p.userId === currentUser.id) {
              const up = { ...p, lastDeliveryTime: new Date().toISOString() };
              set({ driverProfile: up });
              return up;
            }
            return p;
          });
          set({ driverProfiles: updatedProfiles });
        }
      },

      calculateEarning: async (orderId) => {
        const order = get().orders.find(o => o.id === orderId);
        if (!order || !order.driverId) return;
        
        const deliveryFee = order.deliveryFee;
        const earningAmount = parseFloat((deliveryFee * 0.75 + order.tip).toFixed(2));
        
        const newEarning: DriverEarning = {
          id: `earn_${Date.now()}_${orderId}`,
          driverId: order.driverId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          deliveryFee,
          earningAmount,
          status: 'PENDING',
          createdAt: new Date().toISOString()
        };
        
        const updatedEarnings = [...get().driverEarnings, newEarning];
        set({ driverEarnings: updatedEarnings });
        
        // Also update driver's profile total earnings
        const updatedProfiles = get().driverProfiles.map(p => {
          if (p.userId === order.driverId) {
            const updatedProfile = { 
              ...p, 
              totalEarnings: parseFloat((p.totalEarnings + earningAmount).toFixed(2)) 
            };
            if (get().driverProfile?.userId === order.driverId) {
              set({ driverProfile: updatedProfile });
            }
            return updatedProfile;
          }
          return p;
        });
        set({ driverProfiles: updatedProfiles });
        
        console.log(`[Earnings Engine] Calculated earning for Driver ${order.driverId}: $${earningAmount} (75% fee + tip)`);
      },

      listMyEarnings: async (period, status) => {
        const currentUser = get().currentUser;
        if (!currentUser) return [];
        
        let list = get().driverEarnings.filter(e => e.driverId === currentUser.id);
        
        if (status) {
          list = list.filter(e => e.status === status);
        }
        
        if (period && period !== 'lifetime') {
          const now = Date.now();
          list = list.filter(e => {
            const created = new Date(e.createdAt).getTime();
            const elapsedMs = now - created;
            if (period === 'day') return elapsedMs <= 86400000;
            if (period === 'week') return elapsedMs <= 86400000 * 7;
            if (period === 'month') return elapsedMs <= 86400000 * 30;
            return true;
          });
        }
        
        return list;
      },

      getEarningsSummary: async () => {
        const currentUser = get().currentUser;
        if (!currentUser) return { today: 0, week: 0, month: 0, lifetime: 0 };
        
        const list = get().driverEarnings.filter(e => e.driverId === currentUser.id);
        const now = Date.now();
        
        let today = 0;
        let week = 0;
        let month = 0;
        let lifetime = 0;
        
        list.forEach(e => {
          const created = new Date(e.createdAt).getTime();
          const elapsed = now - created;
          
          lifetime += e.earningAmount;
          if (elapsed <= 86400000) today += e.earningAmount;
          if (elapsed <= 86400000 * 7) week += e.earningAmount;
          if (elapsed <= 86400000 * 30) month += e.earningAmount;
        });
        
        return {
          today: parseFloat(today.toFixed(2)),
          week: parseFloat(week.toFixed(2)),
          month: parseFloat(month.toFixed(2)),
          lifetime: parseFloat(lifetime.toFixed(2))
        };
      },

      rateDriver: async (driverId, rating) => {
        const updatedProfiles = get().driverProfiles.map(p => {
          if (p.userId === driverId) {
            const ratingSum = p.ratingSum + rating;
            const totalRatings = p.totalRatings + 1;
            const avg = parseFloat((ratingSum / totalRatings).toFixed(1));
            const updated = {
              ...p,
              ratingSum,
              totalRatings,
              rating: avg
            };
            if (get().driverProfile?.userId === driverId) {
              set({ driverProfile: updated });
            }
            return updated;
          }
          return p;
        });
        
        set({ driverProfiles: updatedProfiles });
        const driverRef = doc(db, 'drivers', driverId);
        try {
          const driverSnap = await getDoc(driverRef);
          if (driverSnap.exists()) {
            await updateDoc(driverRef, {
              ratingSum: (driverSnap.data().ratingSum || 0) + rating,
              totalRatings: (driverSnap.data().totalRatings || 0) + 1,
              rating: parseFloat((((driverSnap.data().ratingSum || 0) + rating) / ((driverSnap.data().totalRatings || 0) + 1)).toFixed(1))
            });
          } else {
            await setDoc(driverRef, {
              userId: driverId,
              rating,
              totalRatings: 1,
              ratingSum: rating
            }, { merge: true });
          }
        } catch (error) {
          console.error('[Rating Engine] Error writing rate driver to Firestore:', error);
        }
      },

      createOrderTrackingInFirestore: async (orderId, customerId, merchantId, driverId) => {
        const path = `orders/${orderId}/tracking/live`;
        try {
          await setDoc(doc(db, 'orders', orderId, 'tracking', 'live'), {
            customerId,
            merchantId,
            driverId,
            status: 'PENDING',
            latitude: -17.9244,
            longitude: 25.8423,
            updatedAt: new Date().toISOString()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      },

      updateOrderTrackingTelemetry: async (orderId, status, lat, lng) => {
        const path = `orders/${orderId}/tracking/live`;
        try {
          await updateDoc(doc(db, 'orders', orderId, 'tracking', 'live'), {
            status,
            latitude: lat,
            longitude: lng,
            updatedAt: new Date().toISOString()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      },

      listenToOrderTracking: (orderId) => {
        const path = `orders/${orderId}/tracking/live`;
        return onSnapshot(
          doc(db, 'orders', orderId, 'tracking', 'live'),
          (snapshot) => {
            if (snapshot.exists()) {
              const data = snapshot.data();
              set({
                trackingTelemetry: {
                  status: data.status,
                  latitude: data.latitude,
                  longitude: data.longitude,
                  updatedAt: data.updatedAt
                }
              });
            }
          },
          (error) => {
            handleFirestoreError(error, OperationType.GET, path);
          }
        );
      },

      submitOrder: async (paymentMethod, address, promoCode, tip) => {
        const { cart, cartMerchantId } = get();
        if (cart.length === 0 || !cartMerchantId) return;

        // Map items from the cart to input format
        const itemsInput = cart.map(item => {
          // Extract base itemId if customized (e.g., item1_Size-Regular -> item1)
          const baseId = item.menuItem.id.split('_')[0];
          
          // Reconstruct selectedVariants from the customized name
          const selectedVariants: Record<string, string> = {};
          if (item.menuItem.variants) {
            for (const v of item.menuItem.variants) {
              const matchedOpt = v.options.find(o => item.menuItem.name.includes(o.name));
              if (matchedOpt) {
                selectedVariants[v.name] = matchedOpt.name;
              }
            }
          }

          return {
            menuItemId: baseId,
            quantity: item.quantity,
            selectedVariants: Object.keys(selectedVariants).length > 0 ? selectedVariants : undefined
          };
        });

        await get().createOrderCallable({
          merchantId: cartMerchantId,
          items: itemsInput,
          deliveryAddress: { street: address, city: 'Victoria Falls' },
          paymentMethod,
          promoCode,
          tip
        });
      },

      cancelOrder: async (orderId) => {
        await get().cancelOrderCallable(orderId);
      },

      createOrderCallable: async (input) => {
        const { merchantId, items, deliveryAddress, deliveryInstructions, paymentMethod, promoCode, tip = 0 } = input;
        const { merchants, menuItems, currentUser } = get();

        if (!currentUser) {
          throw new Error("Authentication required to place an order.");
        }

        // 1. Validate merchant is open (check businessHours + isOpen flag)
        const merchant = merchants.find(m => m.userId === merchantId);
        if (!merchant) {
          throw new Error("Merchant not found.");
        }
        if (!merchant.isOpen) {
          throw new Error(`Order Blocked: "${merchant.businessName}" is currently closed or unavailable.`);
        }

        // 2. Validate all items exist and are available
        // 3. Calculate variants pricing
        let subtotal = 0;
        const orderItems: any[] = [];

        for (const itemInput of items) {
          const baseItem = menuItems.find(i => i.id === itemInput.menuItemId);
          if (!baseItem) {
            throw new Error(`Item not found for ID: ${itemInput.menuItemId}`);
          }
          if (!baseItem.isAvailable || !baseItem.isActive) {
            throw new Error(`Item "${baseItem.name}" is no longer available.`);
          }

          const price = calculateMenuItemPrice(baseItem, itemInput.selectedVariants);
          const nameWithVariants = itemInput.selectedVariants && Object.keys(itemInput.selectedVariants).length > 0
            ? `${baseItem.name} (${Object.values(itemInput.selectedVariants).join(', ')})`
            : baseItem.name;

          subtotal += price * itemInput.quantity;
          orderItems.push({
            name: nameWithVariants,
            price,
            quantity: itemInput.quantity,
            selectedVariants: itemInput.selectedVariants
          });
        }

        // 4. Apply promo code if valid
        let discount = 0;
        if (promoCode) {
          const code = promoCode.toUpperCase();
          const dynamicPromos = get().promotions || [];
          const promo = dynamicPromos.find(p => p.code.toUpperCase() === code);
          if (promo) {
            const now = new Date().toISOString();
            const isValidDate = now >= promo.validFrom && now <= promo.validUntil;
            const isWithinLimit = promo.usageCount < promo.usageLimit;
            const meetsMinOrder = subtotal >= promo.minOrder;
            const isApplicableMerchant = promo.applicableMerchantIds === 'ALL' || promo.applicableMerchantIds.includes(merchantId);

            if (!isValidDate) {
              throw new Error("Promo code has expired or is not yet active.");
            }
            if (!isWithinLimit) {
              throw new Error("Promo code usage limit reached.");
            }
            if (!meetsMinOrder) {
              throw new Error(`Minimum order of $${promo.minOrder.toFixed(2)} is required for this promo.`);
            }
            if (!isApplicableMerchant) {
              throw new Error("This promo code is not applicable to this merchant.");
            }

            if (promo.type === 'PERCENTAGE') {
              let calculated = subtotal * (promo.value / 100);
              if (promo.maxDiscount) {
                calculated = Math.min(calculated, promo.maxDiscount);
              }
              discount = parseFloat(calculated.toFixed(2));
            } else if (promo.type === 'FIXED') {
              discount = Math.min(promo.value, subtotal);
            }
            
            // Increment usageCount in state
            promo.usageCount += 1;
            set({ promotions: [...dynamicPromos] });
          } else {
            if (code === 'WELCOME10') {
              discount = parseFloat((subtotal * 0.10).toFixed(2));
            } else if (code === 'FREE5') {
              discount = Math.min(5.00, subtotal);
            } else if (code === 'BAOBAB20') {
              discount = parseFloat((subtotal * 0.20).toFixed(2));
            } else {
              throw new Error("Invalid promo code.");
            }
          }
        }

        // 5. Calculate delivery fee (haversine distance * rate + base)
        const distance = getHaversineDistanceKm(-17.9244, 25.8423, merchant.addressLat, merchant.addressLng);
        const rate = 0.50; // $0.50 per km
        const base = 2.00; // $2.00 base fee
        const deliveryFee = parseFloat((distance * rate + base).toFixed(2));

        // 6. Calculate: subtotal + deliveryFee + serviceFee + tax - discount + tip = total
        const serviceFee = 1.00;
        const tax = parseFloat(((subtotal - discount) * 0.15).toFixed(2));
        const total = parseFloat((subtotal + deliveryFee + serviceFee + tax - discount + tip).toFixed(2));

        // 7. Generate order number: BBF-{timestamp}-{random4}
        const timestamp = Date.now();
        const random4 = Math.floor(1000 + Math.random() * 9000);
        const orderNumber = `BBF-${timestamp}-${random4}`;
        const orderId = `ord_${timestamp}`;

        // 9. Create OrderStatusHistory: PENDING
        const statusHistory: OrderStatusHistory[] = [
          {
            status: 'PENDING',
            timestamp: new Date().toISOString(),
            notes: 'Order submitted and pending merchant review.'
          }
        ];

        // 8. Create Order record
        const newOrder: Order = {
          id: orderId,
          orderNumber,
          customerId: currentUser.id,
          merchantId,
          status: 'PENDING',
          type: 'DELIVERY',
          items: orderItems,
          subtotal,
          deliveryFee,
          serviceFee,
          tax,
          discount,
          tip,
          total,
          paymentMethod,
          paymentStatus: paymentMethod === 'CASH_ON_DELIVERY' ? 'PENDING' : 'PENDING',
          deliveryAddress,
          deliveryInstructions,
          promoCode,
          statusHistory,
          createdAt: new Date().toISOString()
        };

        // Write to Firestore under orders/{orderId}
        const path = `orders/${orderId}`;
        try {
          await setDoc(doc(db, 'orders', orderId), newOrder);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }

        // 10. Emit real-time update via SQL Connect subscription / Firestore tracking
        await get().createOrderTrackingInFirestore(orderId, currentUser.id, merchantId, 'BlessingDriverId');

        // 11. Send FCM to merchant
        console.log(`[FCM Notification] Sent to merchant ${merchantId}: New Order ${orderNumber} placed!`);

        // 12. Return order with payment instructions
        const paymentResult = await get().initPaymentCallable(orderId);
        newOrder.paymentInstructions = paymentResult.instructions;

        // Add to local state
        set({
          activeOrder: newOrder,
          orders: [newOrder, ...get().orders],
          cart: [],
          cartMerchantId: null
        });

        // Sync clear cart to firestore
        await get().syncCartToFirestore();

        return newOrder;
      },

      updateOrderStatusCallable: async (input) => {
        const { orderId, status, notes } = input;
        const { orders } = get();

        const docRef = doc(db, 'orders', orderId);
        let order: Order | null = null;
        try {
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            order = docSnap.data() as Order;
          }
        } catch (error) {
          console.error("Error fetching order from Firestore:", error);
        }

        if (!order) {
          order = orders.find(o => o.id === orderId) || null;
        }

        if (!order) {
          throw new Error(`Order ${orderId} not found.`);
        }

        const currentStatus = order.status;

        // Validate transitions
        let isValidTransition = false;
        
        if (status === 'CANCELLED') {
          isValidTransition = true;
        } else if (currentStatus === 'PENDING' && status === 'ACCEPTED') {
          isValidTransition = true;
        } else if (currentStatus === 'ACCEPTED' && status === 'PREPARING') {
          isValidTransition = true;
        } else if (currentStatus === 'PREPARING' && status === 'READY_FOR_PICKUP') {
          isValidTransition = true;
        } else if (currentStatus === 'READY_FOR_PICKUP' && status === 'PICKED_UP') {
          isValidTransition = true;
        } else if (currentStatus === 'PICKED_UP' && status === 'IN_TRANSIT') {
          isValidTransition = true;
        } else if (currentStatus === 'IN_TRANSIT' && status === 'DELIVERED') {
          isValidTransition = true;
        } else if (currentStatus === 'DELIVERED' && status === 'REFUNDED') {
          isValidTransition = true;
        }

        if (!isValidTransition) {
          throw new Error(`Invalid status transition from ${currentStatus} to ${status}.`);
        }

        const updatedHistory: OrderStatusHistory[] = [
          ...(order.statusHistory || []),
          {
            status,
            timestamp: new Date().toISOString(),
            notes: notes || `Order status updated to ${status}.`
          }
        ];

        const updatedFields: Partial<Order> = {
          status,
          statusHistory: updatedHistory,
        };

        // Side effects
        if (status === 'ACCEPTED') {
          updatedFields.acceptedAt = new Date().toISOString();
          console.log(`[Notification] Alert sent to customer: Order accepted!`);
        } else if (status === 'READY_FOR_PICKUP') {
          console.log(`[Dispatch] Order ${orderId} is READY_FOR_PICKUP. Launching driver dispatch...`);
          await get().assignDriver(orderId);
        } else if (status === 'PICKED_UP') {
          updatedFields.pickedUpAt = new Date().toISOString();
          console.log(`[Tracking] Start location tracking for order ${orderId}`);
        } else if (status === 'DELIVERED') {
          updatedFields.deliveredAt = new Date().toISOString();
          // Trigger detailed earnings calculation
          await get().calculateEarning(orderId);
          // Calculate driver earnings (base $3.00 + 70% of delivery fee) for the legacy field
          const earnings = parseFloat((order.deliveryFee * 0.75 + (order.tip || 0)).toFixed(2));
          updatedFields.driverEarnings = earnings;
          console.log(`[Earnings] Driver earned $${earnings} for delivery.`);
        } else if (status === 'CANCELLED') {
          updatedFields.cancelledAt = new Date().toISOString();
          if (order.paymentStatus === 'PAID') {
            updatedFields.paymentStatus = 'PENDING';
            updatedFields.refundedAt = new Date().toISOString();
            console.log(`[Refund] Processing refund of $${order.total} to customer.`);
          }
        } else if (status === 'REFUNDED') {
          updatedFields.refundedAt = new Date().toISOString();
          updatedFields.paymentStatus = 'PENDING';
          console.log(`[Admin Refund] Admin processed refund for order ${orderId}.`);
        }

        const updatedOrder: Order = {
          ...order,
          ...updatedFields
        };

        try {
          await setDoc(docRef, updatedOrder);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
        }

        await get().updateOrderTrackingTelemetry(orderId, status, -17.9244, 25.8423);

        const updatedOrders = get().orders.map(o => o.id === orderId ? updatedOrder : o);
        set({
          orders: updatedOrders,
          activeOrder: get().activeOrder?.id === orderId ? updatedOrder : get().activeOrder
        });

        return updatedOrder;
      },

      initPaymentCallable: async (orderId) => {
        const { orders } = get();
        const order = orders.find(o => o.id === orderId);
        if (!order) throw new Error("Order not found.");

        let instructions = "";
        let clientSecret = undefined;

        switch (order.paymentMethod) {
          case 'ECOCASH':
            instructions = "Dial *151# and enter merchant code to complete payment.";
            break;
          case 'INNBUCKS':
            instructions = "Open Innbucks app, scan QR, and enter pin to pay.";
            break;
          case 'CARD':
            instructions = "Pay securely using Card.";
            clientSecret = "pi_stripe_mock_secret_" + Date.now();
            break;
          case 'CASH_ON_DELIVERY':
            instructions = "Pay with cash on delivery.";
            break;
        }

        return { instructions, clientSecret };
      },

      confirmPaymentCallable: async (orderId) => {
        const docRef = doc(db, 'orders', orderId);
        let order: Order | null = null;
        try {
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            order = docSnap.data() as Order;
          }
        } catch (err) {
          console.error(err);
        }

        if (!order) {
          order = get().orders.find(o => o.id === orderId) || null;
        }

        if (!order) throw new Error("Order not found.");

        const updatedHistory = [
          ...(order.statusHistory || []),
          {
            status: 'ACCEPTED' as const,
            timestamp: new Date().toISOString(),
            notes: 'Payment confirmed. Order auto-accepted.'
          }
        ];

        const updatedOrder: Order = {
          ...order,
          paymentStatus: 'PAID',
          status: 'ACCEPTED',
          acceptedAt: new Date().toISOString(),
          statusHistory: updatedHistory
        };

        try {
          await setDoc(docRef, updatedOrder);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
        }

        await get().updateOrderTrackingTelemetry(orderId, 'ACCEPTED', -17.9244, 25.8423);

        const updatedOrders = get().orders.map(o => o.id === orderId ? updatedOrder : o);
        set({
          orders: updatedOrders,
          activeOrder: get().activeOrder?.id === orderId ? updatedOrder : get().activeOrder
        });

        return updatedOrder;
      },

      refundPaymentCallable: async (orderId) => {
        const { currentUser } = get();
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error("Unauthorized. Only administrators can issue refunds.");
        }
        return get().updateOrderStatusCallable({ orderId, status: 'REFUNDED', notes: 'Payment refunded by administrator.' });
      },

      listMyOrders: async () => {
        const { currentUser, orders } = get();
        if (!currentUser) return [];
        return orders.filter(o => o.customerId === currentUser.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },

      getOrder: async (id) => {
        const docRef = doc(db, 'orders', id);
        try {
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            return docSnap.data() as Order;
          }
        } catch (err) {
          console.error(err);
        }
        return get().orders.find(o => o.id === id) || null;
      },

      cancelOrderCallable: async (id) => {
        const order = await get().getOrder(id);
        if (!order) throw new Error("Order not found.");

        const nonCancellableStates = ['PREPARING', 'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'];
        if (nonCancellableStates.includes(order.status)) {
          throw new Error(`Cannot cancel order in ${order.status} state.`);
        }

        await get().updateOrderStatusCallable({ orderId: id, status: 'CANCELLED', notes: 'Cancelled by customer.' });
      },

      listMerchantOrdersCallable: async (merchantId, status, dateRange) => {
        const { orders } = get();
        let filtered = orders.filter(o => o.merchantId === merchantId);

        if (status) {
          filtered = filtered.filter(o => o.status === status);
        }

        if (dateRange) {
          filtered = filtered.filter(o => {
            const date = o.createdAt.substring(0, 10);
            return date >= dateRange.start && date <= dateRange.end;
          });
        }

        return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },

      getOrderDetail: async (id) => {
        return get().getOrder(id);
      },

      // Menu Mutations
      createMenuCategory: async (merchantId, name, description, sortOrder) => {
        const newCategory: MenuCategory = {
          id: `cat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          merchantId,
          name,
          description,
          sortOrder,
          isActive: true,
          createdAt: new Date().toISOString()
        };
        set({ categories: [...get().categories, newCategory] });
        return newCategory;
      },

      updateMenuCategory: async (id, input) => {
        const updated = get().categories.map(c => {
          if (c.id === id) {
            return { ...c, ...input, updatedAt: new Date().toISOString() };
          }
          return c;
        });
        set({ categories: updated });
        const found = updated.find(c => c.id === id);
        if (!found) throw new Error("Category not found");
        return found;
      },

      deleteMenuCategory: async (id) => {
        const updated = get().categories.map(c => {
          if (c.id === id) {
            return { ...c, isActive: false, updatedAt: new Date().toISOString() };
          }
          return c;
        });
        set({ categories: updated });
      },

      reorderMenuCategories: async (merchantId, categoryIds) => {
        const updated = get().categories.map(c => {
          if (c.merchantId === merchantId) {
            const index = categoryIds.indexOf(c.id);
            if (index !== -1) {
              return { ...c, sortOrder: index + 1, updatedAt: new Date().toISOString() };
            }
          }
          return c;
        });
        set({ categories: updated });
      },

      createMenuItem: async (input) => {
        if (input.variants) {
          validateMenuItemVariants(input.variants);
        }

        const newItem: MenuItem = {
          id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          merchantId: input.merchantId,
          categoryId: input.categoryId,
          name: input.name,
          description: input.description,
          price: input.price,
          imageUrl: input.imageUrl,
          isAvailable: input.isAvailable !== undefined ? input.isAvailable : true,
          isPopular: input.isPopular !== undefined ? input.isPopular : false,
          preparationTimeMinutes: input.preparationTimeMinutes,
          dietaryTags: input.dietaryTags,
          variants: input.variants,
          isActive: true,
          createdAt: new Date().toISOString()
        };
        set({ menuItems: [...get().menuItems, newItem] });
        return newItem;
      },

      updateMenuItem: async (id, input) => {
        if (input.variants) {
          validateMenuItemVariants(input.variants);
        }

        const updated = get().menuItems.map(item => {
          if (item.id === id) {
            return { ...item, ...input, updatedAt: new Date().toISOString() };
          }
          return item;
        });
        set({ menuItems: updated });
        const found = updated.find(item => item.id === id);
        if (!found) throw new Error("Menu item not found");
        return found;
      },

      toggleItemAvailability: async (id) => {
        const updated = get().menuItems.map(item => {
          if (item.id === id) {
            return { ...item, isAvailable: !item.isAvailable, updatedAt: new Date().toISOString() };
          }
          return item;
        });
        set({ menuItems: updated });
      },

      deleteMenuItem: async (id) => {
        const updated = get().menuItems.map(item => {
          if (item.id === id) {
            return { ...item, isActive: false, updatedAt: new Date().toISOString() };
          }
          return item;
        });
        set({ menuItems: updated });
      },

      seedDefaultCategories: async (merchantId) => {
        const merchants = get().merchants;
        const merchant = merchants.find(m => m.userId === merchantId);
        if (!merchant) throw new Error("Merchant not found");

        let names: string[] = [];
        if (merchant.businessType === 'RESTAURANT') {
          names = ["Starters", "Mains", "Desserts", "Drinks", "Sides"];
        } else if (merchant.businessType === 'PHARMACY') {
          names = ["Pain Relief", "Vitamins", "Prescription", "First Aid"];
        } else if (merchant.businessType === 'GROCERY') {
          names = ["Fresh Produce", "Dairy", "Pantry", "Beverages", "Frozen"];
        } else {
          names = ["General", "Premium", "Promo"];
        }

        const existingCount = get().categories.filter(c => c.merchantId === merchantId && c.isActive).length;
        if (existingCount > 0) {
          return;
        }

        const newCats: MenuCategory[] = names.map((name, idx) => ({
          id: `cat_${merchantId}_${idx}_${Date.now()}`,
          merchantId,
          name,
          description: `Default ${name} section`,
          sortOrder: idx + 1,
          isActive: true,
          createdAt: new Date().toISOString()
        }));

        set({ categories: [...get().categories, ...newCats] });
      },

      // Menu Queries
      listMenuItemsByMerchant: async (merchantId, categoryId) => {
        const isMerchantViewingOwn = get().currentUser?.id === merchantId || get().activeRole === 'MERCHANT';
        return get().menuItems.filter(item => {
          if (item.merchantId !== merchantId) return false;
          if (!item.isActive) return false;
          if (categoryId && item.categoryId !== categoryId) return false;
          if (!isMerchantViewingOwn && !item.isAvailable) return false;
          return true;
        });
      },

      getMenuItem: async (id) => {
        const item = get().menuItems.find(item => item.id === id);
        return item && item.isActive ? item : null;
      },

      searchItems: async (query, merchantType, lat, lng, radius) => {
        const userLat = lat ?? -17.9244;
        const userLng = lng ?? 25.8423;
        const q = query.toLowerCase().trim();

        let filtered = get().menuItems.filter(item => {
          if (!item.isActive || !item.isAvailable) return false;

          const merchant = get().merchants.find(m => m.userId === item.merchantId);
          if (!merchant || merchant.status !== 'APPROVED') return false;

          // Closed merchants are excluded from search by default
          if (!merchant.isOpen) return false;

          if (merchantType && merchant.businessType !== merchantType) return false;

          if (radius) {
            const dist = getHaversineDistanceKm(userLat, userLng, merchant.addressLat, merchant.addressLng);
            if (dist > radius) return false;
          }

          if (q) {
            const matches = item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
            if (!matches) return false;
          }

          return true;
        });

        filtered = [...filtered].sort((a, b) => {
          if (q) {
            const aNameMatch = a.name.toLowerCase().includes(q) ? 1 : 0;
            const bNameMatch = b.name.toLowerCase().includes(q) ? 1 : 0;
            if (aNameMatch !== bNameMatch) {
              return bNameMatch - aNameMatch;
            }
          }

          const merchantA = get().merchants.find(m => m.userId === a.merchantId)!;
          const merchantB = get().merchants.find(m => m.userId === b.merchantId)!;
          const distA = getHaversineDistanceKm(userLat, userLng, merchantA.addressLat, merchantA.addressLng);
          const distB = getHaversineDistanceKm(userLat, userLng, merchantB.addressLat, merchantB.addressLng);
          return distA - distB;
        });

        return filtered;
      },

      getDashboardStats: async () => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized. Role-based access enforced.');
        }

        const merchantsList = get().merchants || [];
        const driversList = get().driverProfiles || [];
        const ordersList = get().orders || [];

        const totalUsers = new Set([
          ...ordersList.map(o => o.customerId),
          ...driversList.map(d => d.userId),
          ...merchantsList.map(m => m.userId),
          currentUser.id
        ]).size;

        const totalMerchants = merchantsList.filter(m => m.status === 'APPROVED').length;
        const totalDrivers = driversList.filter(d => d.status === 'APPROVED' || !d.status).length; // Default to approved if no status

        const todayStr = new Date().toISOString().split('T')[0];
        const ordersToday = ordersList.filter(o => o.createdAt.startsWith(todayStr));
        const totalOrdersToday = ordersToday.length;

        const revenueToday = ordersToday
          .filter(o => o.paymentStatus === 'PAID' && o.status !== 'CANCELLED')
          .reduce((sum, o) => sum + o.total, 0);

        const currentMonthStr = new Date().toISOString().substring(0, 7); // YYYY-MM
        const revenueThisMonth = ordersList
          .filter(o => o.createdAt.startsWith(currentMonthStr) && o.paymentStatus === 'PAID' && o.status !== 'CANCELLED')
          .reduce((sum, o) => sum + o.total, 0);

        const pendingMerchantsCount = merchantsList.filter(m => m.status === 'PENDING_APPROVAL').length;
        const pendingDriversCount = driversList.filter(d => d.status === 'PENDING_APPROVAL').length;

        const activeOrdersByStatus: Record<string, number> = {};
        ordersList.forEach(o => {
          if (o.status !== 'DELIVERED' && o.status !== 'CANCELLED') {
            activeOrdersByStatus[o.status] = (activeOrdersByStatus[o.status] || 0) + 1;
          }
        });

        return {
          totalUsers,
          totalMerchants,
          totalDrivers,
          totalOrdersToday,
          revenueToday: parseFloat(revenueToday.toFixed(2)),
          revenueThisMonth: parseFloat(revenueThisMonth.toFixed(2)),
          pendingMerchantsCount,
          pendingDriversCount,
          activeOrdersByStatus
        };
      },

      getPendingMerchants: async () => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }
        return get().merchants.filter(m => m.status === 'PENDING_APPROVAL');
      },

      getPendingDrivers: async () => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }
        return get().driverProfiles.filter(d => d.status === 'PENDING_APPROVAL');
      },

      approveDriver: async (driverId) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const updated = get().driverProfiles.map(d => {
          if (d.userId === driverId) {
            return {
              ...d,
              status: 'APPROVED' as const,
              approvedBy: currentUser.displayName || 'Admin Console',
              approvedAt: new Date().toISOString()
            };
          }
          return d;
        });

        // Set custom claims
        await get().updateUserRoleClaims(driverId, 'DRIVER');

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'APPROVE_DRIVER_CALLABLE',
          entityType: 'DriverProfile',
          entityId: driverId,
          oldValue: 'PENDING_APPROVAL',
          newValue: { status: 'APPROVED' },
          createdAt: new Date().toISOString()
        };

        set({
          driverProfiles: updated,
          auditLogs: [logEntry, ...get().auditLogs]
        });
      },

      rejectDriver: async (driverId, reason) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const updated = get().driverProfiles.map(d => {
          if (d.userId === driverId) {
            return {
              ...d,
              status: 'REJECTED' as const
            };
          }
          return d;
        });

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'REJECT_DRIVER_CALLABLE',
          entityType: 'DriverProfile',
          entityId: driverId,
          oldValue: 'PENDING_APPROVAL',
          newValue: { status: 'REJECTED', reason },
          createdAt: new Date().toISOString()
        };

        set({
          driverProfiles: updated,
          auditLogs: [logEntry, ...get().auditLogs]
        });
      },

      getOrders: async (filters) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        let filtered = [...get().orders];

        if (filters?.status) {
          filtered = filtered.filter(o => o.status === filters.status);
        }
        if (filters?.merchantId) {
          filtered = filtered.filter(o => o.merchantId === filters.merchantId);
        }
        if (filters?.customerId) {
          filtered = filtered.filter(o => o.customerId === filters.customerId);
        }
        if (filters?.dateRange) {
          const { start, end } = filters.dateRange;
          filtered = filtered.filter(o => o.createdAt >= start && o.createdAt <= end);
        }

        const sortBy = filters?.sortBy || 'createdAt';
        const sortOrder = filters?.sortOrder || 'desc';

        filtered.sort((a, b) => {
          let valA: any = a[sortBy];
          let valB: any = b[sortBy];
          if (typeof valA === 'string') {
            return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
          }
          return sortOrder === 'asc' ? valA - valB : valB - valA;
        });

        const page = filters?.page || 1;
        const limit = filters?.limit || 20;
        const startIdx = (page - 1) * limit;
        const paginated = filtered.slice(startIdx, startIdx + limit);

        return {
          items: paginated,
          total: filtered.length
        };
      },

      updateCommissionSettings: async (rate) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const newSetting: CommissionSetting = {
          id: 'default',
          rate,
          updatedBy: currentUser.displayName || 'Admin',
          updatedAt: new Date().toISOString()
        };

        const oldSetting = get().commissionSettings?.find(cs => cs.id === 'default');

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'UPDATE_COMMISSION_SETTINGS',
          entityType: 'CommissionSetting',
          entityId: 'default',
          oldValue: oldSetting ? { rate: oldSetting.rate } : null,
          newValue: { rate },
          createdAt: new Date().toISOString()
        };

        set({
          commissionSettings: [newSetting],
          auditLogs: [logEntry, ...get().auditLogs]
        });
      },

      createPromotion: async (promoInput) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const newPromo: Promotion = {
          ...promoInput,
          usageCount: 0,
          createdAt: new Date().toISOString()
        };

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'CREATE_PROMOTION',
          entityType: 'Promotion',
          entityId: newPromo.id,
          oldValue: null,
          newValue: newPromo,
          createdAt: new Date().toISOString()
        };

        set({
          promotions: [newPromo, ...get().promotions],
          auditLogs: [logEntry, ...get().auditLogs]
        });

        return newPromo;
      },

      getReports: async (filters) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const ordersList = get().orders || [];
        const period = filters.period;

        // Filter by date if provided
        let filteredOrders = ordersList.filter(o => o.paymentStatus === 'PAID' && o.status !== 'CANCELLED');
        if (filters.startDate) {
          filteredOrders = filteredOrders.filter(o => o.createdAt >= filters.startDate!);
        }
        if (filters.endDate) {
          filteredOrders = filteredOrders.filter(o => o.createdAt <= filters.endDate!);
        }

        // Group revenue by period
        const revenueMap: Record<string, { amount: number; orderCount: number }> = {};
        filteredOrders.forEach(o => {
          let key = '';
          if (period === 'day') {
            key = o.createdAt.split('T')[0];
          } else if (period === 'week') {
            const d = new Date(o.createdAt);
            const startOfWeek = new Date(d.setDate(d.getDate() - d.getDay())).toISOString().split('T')[0];
            key = `Week of ${startOfWeek}`;
          } else {
            key = o.createdAt.substring(0, 7); // YYYY-MM
          }

          if (!revenueMap[key]) {
            revenueMap[key] = { amount: 0, orderCount: 0 };
          }
          revenueMap[key].amount += o.total;
          revenueMap[key].orderCount += 1;
        });

        const revenueData = Object.entries(revenueMap).map(([periodStr, stats]) => ({
          period: periodStr,
          amount: parseFloat(stats.amount.toFixed(2)),
          orderCount: stats.orderCount
        })).sort((a, b) => a.period.localeCompare(b.period));

        // Merchant performance
        const merchantMap: Record<string, { name: string; revenue: number; orderCount: number }> = {};
        filteredOrders.forEach(o => {
          const m = get().merchants.find(x => x.userId === o.merchantId);
          const name = m ? m.businessName : 'Unknown Outlet';
          if (!merchantMap[o.merchantId]) {
            merchantMap[o.merchantId] = { name, revenue: 0, orderCount: 0 };
          }
          merchantMap[o.merchantId].revenue += o.total;
          merchantMap[o.merchantId].orderCount += 1;
        });

        const merchantPerformance = Object.entries(merchantMap).map(([mId, stats]) => ({
          merchantId: mId,
          name: stats.name,
          revenue: parseFloat(stats.revenue.toFixed(2)),
          orderCount: stats.orderCount
        })).sort((a, b) => b.revenue - a.revenue);

        // Driver performance
        const driverMap: Record<string, { name: string; earnings: number; orderCount: number }> = {};
        filteredOrders.forEach(o => {
          if (o.driverId) {
            const d = get().driverProfiles.find(x => x.userId === o.driverId);
            const name = d?.userId || 'Unknown Driver';
            if (!driverMap[o.driverId]) {
              driverMap[o.driverId] = { name, earnings: 0, orderCount: 0 };
            }
            const driverEarning = o.driverEarnings || 5.00;
            driverMap[o.driverId].earnings += driverEarning;
            driverMap[o.driverId].orderCount += 1;
          }
        });

        const driverPerformance = Object.entries(driverMap).map(([dId, stats]) => ({
          driverId: dId,
          name: stats.name,
          earnings: parseFloat(stats.earnings.toFixed(2)),
          orderCount: stats.orderCount
        })).sort((a, b) => b.earnings - a.earnings);

        // Generate CSV string
        let csv = 'REPORT_TYPE,PERIOD,METRIC_NAME,REVENUE_OR_EARNINGS,ORDER_COUNT\n';
        revenueData.forEach(r => {
          csv += `RevenueByPeriod,${r.period},Total Revenue,$${r.amount.toFixed(2)},${r.orderCount}\n`;
        });
        merchantPerformance.forEach(m => {
          csv += `MerchantPerformance,N/A,${m.name.replace(/,/g, '')},$${m.revenue.toFixed(2)},${m.orderCount}\n`;
        });
        driverPerformance.forEach(d => {
          csv += `DriverPerformance,N/A,${d.name.replace(/,/g, '')},$${d.earnings.toFixed(2)},${d.orderCount}\n`;
        });

        return {
          revenueData,
          merchantPerformance,
          driverPerformance,
          csvString: csv
        };
      },

      forceCancelOrder: async (orderId, reason) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const ordersList = get().orders;
        const idx = ordersList.findIndex(o => o.id === orderId);
        if (idx === -1) {
          throw new Error('Order not found.');
        }

        const oldOrder = ordersList[idx];
        const updatedOrder: Order = {
          ...oldOrder,
          status: 'CANCELLED',
          cancelledAt: new Date().toISOString(),
          statusHistory: [
            ...oldOrder.statusHistory,
            {
              status: 'CANCELLED',
              timestamp: new Date().toISOString(),
              notes: `ADMIN FORCE CANCEL: ${reason}`
            }
          ]
        };

        const updatedOrders = [...ordersList];
        updatedOrders[idx] = updatedOrder;

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'FORCE_CANCEL_ORDER',
          entityType: 'Order',
          entityId: orderId,
          oldValue: { status: oldOrder.status },
          newValue: { status: 'CANCELLED', reason },
          createdAt: new Date().toISOString()
        };

        set({
          orders: updatedOrders,
          auditLogs: [logEntry, ...get().auditLogs]
        });

        await setDoc(doc(db, 'orders', orderId), updatedOrder);
      },

      forceRefund: async (orderId, reason) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        const ordersList = get().orders;
        const idx = ordersList.findIndex(o => o.id === orderId);
        if (idx === -1) {
          throw new Error('Order not found.');
        }

        const oldOrder = ordersList[idx];
        const updatedOrder: Order = {
          ...oldOrder,
          status: 'REFUNDED' as any,
          paymentStatus: 'FAILED',
          refundedAt: new Date().toISOString(),
          statusHistory: [
            ...oldOrder.statusHistory,
            {
              status: 'REFUNDED' as any,
              timestamp: new Date().toISOString(),
              notes: `ADMIN FORCE REFUND: ${reason}`
            }
          ]
        };

        const updatedOrders = [...ordersList];
        updatedOrders[idx] = updatedOrder;

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'FORCE_REFUND_ORDER',
          entityType: 'Order',
          entityId: orderId,
          oldValue: { paymentStatus: oldOrder.paymentStatus },
          newValue: { paymentStatus: 'REFUNDED', reason },
          createdAt: new Date().toISOString()
        };

        set({
          orders: updatedOrders,
          auditLogs: [logEntry, ...get().auditLogs]
        });

        await setDoc(doc(db, 'orders', orderId), updatedOrder);
      },

      listAuditLogs: async (filters) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          throw new Error('Unauthorized.');
        }

        let logs = [...get().auditLogs];
        if (filters?.action) {
          logs = logs.filter(l => l.action === filters.action);
        }
        if (filters?.entityType) {
          logs = logs.filter(l => l.entityType === filters.entityType);
        }

        const page = filters?.page || 1;
        const limit = filters?.limit || 20;
        const startIdx = (page - 1) * limit;

        return {
          items: logs.slice(startIdx, startIdx + limit),
          total: logs.length
        };
      },

      listNotifications: async (userId) => {
        const currentUser = get().currentUser;
        if (!currentUser || currentUser.role !== 'ADMIN') {
          return [];
        }
        return get().adminNotifications;
      },

      registerDriverProfile: async (input) => {
        const currentUser = get().currentUser;
        if (!currentUser) {
          throw new Error('You must be logged in to onboard.');
        }

        const newProfile: DriverProfile = {
          userId: currentUser.id,
          isAvailable: false,
          rating: 5.0,
          totalRatings: 0,
          ratingSum: 0,
          lastDeliveryTime: new Date(0).toISOString(),
          totalEarnings: 0,
          lat: -17.9244,
          lng: 25.8423,
          status: 'PENDING_APPROVAL',
          licenseNumber: input.licenseNumber,
          vehicleType: input.vehicleType,
          nationalId: input.nationalId,
        };

        const updatedProfiles = [
          ...get().driverProfiles.filter(p => p.userId !== currentUser.id),
          newProfile
        ];

        set({
          driverProfile: newProfile,
          driverProfiles: updatedProfiles
        });

        await setDoc(doc(db, 'drivers', currentUser.id), newProfile);

        const logEntry: AuditLog = {
          id: `log_${Date.now()}`,
          userId: currentUser.id,
          action: 'REGISTER_DRIVER_KYC',
          entityType: 'DriverProfile',
          entityId: currentUser.id,
          oldValue: null,
          newValue: { licenseNumber: input.licenseNumber, vehicleType: input.vehicleType, nationalId: input.nationalId },
          createdAt: new Date().toISOString()
        };

        set({ auditLogs: [logEntry, ...get().auditLogs] });

        return newProfile;
      }
    }),
    {
      name: 'onestop-pwa-session',
      partialize: (state) => ({
        currentUser: state.currentUser,
        cart: state.cart,
        cartMerchantId: state.cartMerchantId,
        activeOrder: state.activeOrder,
        orders: state.orders,
        merchants: state.merchants,
        categories: state.categories,
        menuItems: state.menuItems,
        auditLogs: state.auditLogs,
        adminNotifications: state.adminNotifications,
        lastCheckBoostExpiryTime: state.lastCheckBoostExpiryTime,
        commissionSettings: state.commissionSettings,
        promotions: state.promotions,
        driverProfiles: state.driverProfiles
      })
    }
  )
);

// Setup dynamic onAuthStateChanged sync
export function setupAuthListener() {
  onAuthStateChanged(auth, async (fUser) => {
    if (fUser) {
      const storeProfile = await useStore.getState().fetchSqlConnectUser(fUser.uid);
      if (storeProfile) {
        useStore.getState().setCurrentUser(storeProfile);
        useStore.getState().setOnboardingUser(null);
        // On login: sync from Firestore /carts/{userId}
        await useStore.getState().loadCartFromFirestore(fUser.uid);
      } else {
        // Active onboarding required
        useStore.getState().setOnboardingUser({
          uid: fUser.uid,
          email: fUser.email || '',
          phone: fUser.phoneNumber || ''
        });
      }
    } else {
      useStore.getState().setCurrentUser(null);
      useStore.getState().setOnboardingUser(null);
    }
  });
}
