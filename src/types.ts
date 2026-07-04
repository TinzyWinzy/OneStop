// Types for OneStop PWA Platform

export type UserRole = 'CUSTOMER' | 'MERCHANT' | 'DRIVER' | 'ADMIN';
export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED';

export interface UserProfile {
  id: string; // matches Firebase Auth UID
  phone: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerProfile {
  userId: string;
  defaultAddress?: any;
  savedAddresses?: any;
  preferences?: any;
}

export interface MerchantProfile {
  userId: string;
  businessName: string;
  businessType: 'RESTAURANT' | 'PHARMACY' | 'GROCERY' | 'LAUNDRY' | 'TOUR' | 'TAXI' | 'SOUVENIR' | 'EXPERIENCE';
  description: string;
  logoUrl: string;
  coverImageUrl: string;
  licenseNumber?: string;
  taxId?: string;
  addressStreet: string;
  addressCity: string;
  addressLat: number;
  addressLng: number;
  deliveryRadiusKm: number;
  commissionRate: number;
  isFeatured: boolean;
  featuredUntil?: string | null;
  boostEnabled: boolean;
  boostExpiresAt?: string | null;
  averageRating: number;
  totalRatings: number;
  totalOrders: number;
  businessHours: BusinessHours;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  approvedBy?: string | null;
  approvedAt?: string | null;
  isOpen: boolean; // toggleAvailability
}

export interface BusinessHours {
  monday: { open: string; close: string; closed: boolean };
  tuesday: { open: string; close: string; closed: boolean };
  wednesday: { open: string; close: string; closed: boolean };
  thursday: { open: string; close: string; closed: boolean };
  friday: { open: string; close: string; closed: boolean };
  saturday: { open: string; close: string; closed: boolean };
  sunday: { open: string; close: string; closed: boolean };
}

export interface MerchantProfileInput {
  businessName: string;
  businessType: MerchantProfile['businessType'];
  description: string;
  logoUrl: string;
  coverImageUrl: string;
  licenseNumber: string;
  taxId: string;
  addressStreet: string;
  addressCity: string;
  addressLat: number;
  addressLng: number;
  deliveryRadiusKm: number;
  businessHours?: BusinessHours;
}

export interface MerchantFilterInput {
  businessType?: MerchantProfile['businessType'] | null;
  isOpen?: boolean | null;
  latitude?: number | null;
  longitude?: number | null;
  radiusKm?: number | null;
  searchQuery?: string | null;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  entityType: 'MerchantProfile' | 'Boost' | 'Order' | 'User' | 'CommissionSetting' | 'Promotion' | 'DriverProfile';
  entityId: string;
  oldValue: any;
  newValue: any;
  createdAt: string;
}

export interface AdminNotification {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
  data?: any;
}

export interface VariantOption {
  name: string;
  priceModifier: number;
  isDefault: boolean;
}

export interface MenuItemVariant {
  name: string; // E.g., "Size", "Spiciness"
  options: VariantOption[];
}

export interface MenuCategory {
  id: string;
  merchantId: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface MenuItem {
  id: string;
  merchantId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  preparationTimeMinutes: number;
  dietaryTags: string[];
  variants?: MenuItemVariant[];
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface MenuItemInput {
  merchantId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isAvailable?: boolean;
  isPopular?: boolean;
  preparationTimeMinutes: number;
  dietaryTags: string[];
  variants?: MenuItemVariant[];
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
}

export interface OrderStatusHistory {
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
  timestamp: string;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  merchantId: string;
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
  type: 'DELIVERY' | 'PICKUP';
  items: { name: string; price: number; quantity: number; selectedVariants?: Record<string, string> }[];
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  tax: number;
  discount: number;
  tip: number;
  total: number;
  paymentMethod: 'ECOCASH' | 'INNBUCKS' | 'CARD' | 'CASH_ON_DELIVERY';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED';
  deliveryAddress: { street: string; city: string };
  deliveryInstructions?: string;
  promoCode?: string;
  acceptedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  refundedAt?: string;
  driverId?: string;
  driverEarnings?: number;
  paymentInstructions?: string;
  statusHistory: OrderStatusHistory[];
  createdAt: string;
}

export interface DriverProfile {
  userId: string;
  isAvailable: boolean;
  rating: number;
  totalRatings: number;
  ratingSum: number;
  lastDeliveryTime: string;
  totalEarnings: number;
  lat: number;
  lng: number;
  status?: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  licenseNumber?: string;
  vehicleType?: 'BICYCLE' | 'MOTORCYCLE' | 'CAR';
  nationalId?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface CommissionSetting {
  id: string; // 'default' or merchant type / ID
  rate: number;
  updatedBy: string;
  updatedAt: string;
}

export interface Promotion {
  id: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  usageLimit: number;
  usageCount: number;
  validFrom: string;
  validUntil: string;
  applicableMerchantIds: string[] | 'ALL';
  createdAt: string;
}

export interface DriverEarning {
  id: string;
  driverId: string;
  orderId: string;
  orderNumber: string;
  deliveryFee: number;
  earningAmount: number;
  status: 'PENDING' | 'PAID';
  createdAt: string;
}

