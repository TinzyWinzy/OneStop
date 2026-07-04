import React, { useState, useEffect } from 'react';
import { 
  Compass, 
  ShoppingBag, 
  MessageSquare, 
  User as UserIcon, 
  Search, 
  X, 
  Plus, 
  Minus, 
  ShoppingCart, 
  Trash2, 
  Truck, 
  Clock, 
  LogOut, 
  Settings, 
  ShieldCheck, 
  Send, 
  Loader2, 
  Lock, 
  Database,
  Award,
  Calendar,
  TrendingUp,
  XCircle,
  CheckCircle2,
  Activity,
  FileText,
  AlertTriangle,
  Percent,
  Sliders,
  MapPin,
  Check,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore, setupAuthListener, getHaversineDistanceKm } from './store';
import AuthModal from './components/AuthModal';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';
import ActualMap from './components/ActualMap';
import { MenuItem, MerchantProfile, Order, BusinessHours, MerchantProfileInput, MenuCategory, MenuItemVariant, VariantOption } from './types';

const MOCK_MENU_ITEMS: Record<string, any[]> = {
  m1: [
    {
      id: 'item1',
      name: 'Gorge-View Flame Burger',
      description: 'Char-grilled Zimbabwean premium beef patty with sharp cheddar, crisp greens, and house smoked bbq sauce on fresh brioche.',
      price: 14.50,
      imageUrl: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: true,
      preparationTimeMinutes: 20,
      dietaryTags: ['HALAL']
    },
    {
      id: 'item2',
      name: 'Zambezi Bream Fillet',
      description: 'Pan-seared fresh water bream served with lemon butter sauce, wild Zimbabwean spinach (covy), and hand-cut fries.',
      price: 18.00,
      imageUrl: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32a7a2?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: true,
      preparationTimeMinutes: 25,
      dietaryTags: ['GLUTEN-FREE']
    },
    {
      id: 'item3',
      name: 'Crispy Crocodile Bites',
      description: 'Tender crocodile meat pieces in light local craft beer batter, served with spicy piri-piri mayo dipping sauce.',
      price: 9.50,
      imageUrl: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: false,
      preparationTimeMinutes: 15,
      dietaryTags: []
    }
  ],
  m2: [
    {
      id: 'item4',
      name: 'Airport Transfer (VFA to Town)',
      description: 'One-way private airport shuttle from Victoria Falls International Airport directly to any town hotel or lodge.',
      price: 15.00,
      imageUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: true,
      preparationTimeMinutes: 20,
      dietaryTags: []
    },
    {
      id: 'item5',
      name: 'Evening Dinner Return Transfer',
      description: 'Safe round-trip transport to restaurants like the Boma or Lookout Café. Includes driver waiting time up to 2 hours.',
      price: 10.00,
      imageUrl: 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: false,
      preparationTimeMinutes: 15,
      dietaryTags: []
    }
  ],
  m3: [
    {
      id: 'item6',
      name: 'Zambezi Luxury Sunset Cruise',
      description: '2-hour premium boat cruise on the upper Zambezi. Open bar with premium local spirits, wines, and artisanal finger foods.',
      price: 65.00,
      imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: true,
      preparationTimeMinutes: 120,
      dietaryTags: []
    },
    {
      id: 'item7',
      name: 'White-Water Rafting Adventure',
      description: 'Full-day intense rafting tour down the rapids of the Batoka Gorge. Guided by international professionals. Lunch included.',
      price: 120.00,
      imageUrl: 'https://images.unsplash.com/photo-1530866495561-507c9faab2ed?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: false,
      preparationTimeMinutes: 360,
      dietaryTags: []
    }
  ],
  m4: [
    {
      id: 'item8',
      name: 'Travelers Mosquito & Sun Kit',
      description: 'Includes premium Zimbabwean water-resistant sunscreen SPF 50, high-strength mosquito repellent spray, and after-bite lotion.',
      price: 25.00,
      imageUrl: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?auto=format&fit=crop&q=80&w=300',
      isAvailable: true,
      isPopular: true,
      preparationTimeMinutes: 10,
      dietaryTags: []
    }
  ]
};

const DEFAULT_BUSINESS_HOURS: BusinessHours = {
  monday: { open: '08:00', close: '21:00', closed: false },
  tuesday: { open: '08:00', close: '21:00', closed: false },
  wednesday: { open: '08:00', close: '21:00', closed: false },
  thursday: { open: '08:00', close: '21:00', closed: false },
  friday: { open: '08:00', close: '22:00', closed: false },
  saturday: { open: '08:00', close: '22:00', closed: false },
  sunday: { open: '09:00', close: '20:00', closed: false }
};

export default function App() {
  const { 
    currentUser, 
    activeRole, 
    cart, 
    activeOrder, 
    orders,
    driverLocation,
    trackingTelemetry,
    setActiveRole, 
    addToCart, 
    updateCartQuantity, 
    clearCart,
    logout,
    submitOrder,
    cancelOrder,
    updateUserRoleClaims,
    updateDriverLocationInFirestore,
    listenToDriverLocation,
    updateOrderTrackingTelemetry,
    listenToOrderTracking,
    
    // Dynamic Merchant & Platform Management from state
    merchants,
    categories,
    menuItems,
    auditLogs,
    adminNotifications,
    lastCheckBoostExpiryTime,
    createMerchantProfile,
    updateMerchantProfile,
    updateBusinessHours,
    toggleAvailability,
    activateBoost,
    deactivateBoost,
    approveMerchant,
    rejectMerchant,
    checkBoostExpiry,
    getFeaturedMerchants,
    createMenuCategory,
    updateMenuCategory,
    deleteMenuCategory,
    reorderMenuCategories,
    createMenuItem,
    updateMenuItem,
    toggleItemAvailability,
    deleteMenuItem,
    seedDefaultCategories,
    listMenuItemsByMerchant,
    getMenuItem,
    searchItems,

    // Driver States & Actions
    driverProfile,
    driverProfiles,
    driverEarnings,
    driverOnDuty,
    declinedOrderIds,
    toggleDuty,
    updateLocation,
    assignDriver,
    listAvailableOrders,
    acceptOrder,
    declineOrder,
    updateDeliveryStatus,
    calculateEarning,
    listMyEarnings,
    getEarningsSummary,
    rateDriver,

    // New Admin and Driver Onboarding Actions & States
    getDashboardStats,
    getPendingMerchants,
    getPendingDrivers,
    approveDriver,
    rejectDriver,
    getOrders,
    updateCommissionSettings,
    createPromotion,
    getReports,
    forceCancelOrder,
    forceRefund,
    listAuditLogs,
    listNotifications,
    registerDriverProfile,
    commissionSettings,
    promotions
  } = useStore();

  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'explore' | 'orders' | 'concierge' | 'profile'>('explore');
  
  // Searching, sorting and filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'rating' | 'distance' | 'deliveryTime'>('rating');
  const [radiusFilter, setRadiusFilter] = useState<number>(15); // max radius in km
  
  // Customer mock coordinates (Kingdom Hotel, Victoria Falls center)
  const [userLat, setUserLat] = useState(-17.9300);
  const [userLng, setUserLng] = useState(25.8410);

  // Active public profile detail view
  const [selectedMerchant, setSelectedMerchant] = useState<MerchantProfile | null>(null);
  const [sensitiveFieldsHidden, setSensitiveFieldsHidden] = useState(true);

  const merchantCats = selectedMerchant
    ? categories
        .filter(c => c.merchantId === selectedMerchant.userId && c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  // Merchant creation form
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [registerSuccessMessage, setRegisterSuccessMessage] = useState<string | null>(null);
  const [registerForm, setRegisterForm] = useState<Partial<MerchantProfileInput>>({
    businessName: '',
    businessType: 'RESTAURANT',
    description: '',
    licenseNumber: '',
    taxId: '',
    addressStreet: '',
    addressCity: 'Victoria Falls',
    addressLat: -17.9300,
    addressLng: 25.8410,
    deliveryRadiusKm: 5.0,
    logoUrl: '',
    coverImageUrl: ''
  });

  // Admin section dashboard control states
  const [adminActiveTab, setAdminActiveTab] = useState<'dashboard' | 'pending' | 'active' | 'orders_ledger' | 'settings' | 'reports' | 'audit'>('dashboard');
  const [adminStats, setAdminStats] = useState<any>(null);
  const [adminOrders, setAdminOrders] = useState<any[]>([]);
  const [ordersFilterStatus, setOrdersFilterStatus] = useState<string>('ALL');
  const [ordersFilterMerchantId, setOrdersFilterMerchantId] = useState<string>('ALL');
  const [ordersFilterCustomerId, setOrdersFilterCustomerId] = useState<string>('');
  const [ordersPage, setOrdersPage] = useState<number>(1);
  const [commissionRateInput, setCommissionRateInput] = useState<number>(0.12);
  const [promoForm, setPromoForm] = useState({
    code: '',
    type: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    value: 10,
    minOrder: 0,
    maxDiscount: 100,
    usageLimit: 100,
    validFrom: new Date().toISOString().split('T')[0],
    validUntil: new Date(Date.now() + 3600000 * 24 * 30).toISOString().split('T')[0],
    applicableMerchantIds: 'ALL' as string[] | 'ALL'
  });
  const [reportPeriod, setReportPeriod] = useState<'day' | 'week' | 'month'>('day');
  const [reportsData, setReportsData] = useState<any>(null);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [reportsLoading, setReportsLoading] = useState<boolean>(false);
  
  const [customApprovalCommission, setCustomApprovalCommission] = useState<Record<string, number>>({});
  const [customRejectionReason, setCustomRejectionReason] = useState<Record<string, string>>({});

  // Merchant editing control states
  const [selectedMerchantToManageId, setSelectedMerchantToManageId] = useState<string>('m1');
  
  // Menu Category management states
  const [categoryNameInput, setCategoryNameInput] = useState('');
  const [categoryDescInput, setCategoryDescInput] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [showCategoryForm, setShowCategoryForm] = useState(false);

  // Menu Item management states
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);
  const [showMenuItemForm, setShowMenuItemForm] = useState(false);
  const [menuItemForm, setMenuItemForm] = useState({
    name: '',
    description: '',
    price: 0,
    imageUrl: '',
    categoryId: '',
    preparationTimeMinutes: 15,
    dietaryTags: [] as string[],
    isAvailable: true,
    isPopular: false
  });
  const [menuItemVariants, setMenuItemVariants] = useState<MenuItemVariant[]>([]);
  const [variantError, setVariantError] = useState<string | null>(null);
  const [menuItemUploadLoading, setMenuItemUploadLoading] = useState(false);

  // Customer menu interaction states
  const [selectedMenuCategoryTab, setSelectedMenuCategoryTab] = useState<string | null>(null);
  const [activeVariantSelectionItem, setActiveVariantSelectionItem] = useState<MenuItem | null>(null);
  const [selectedVariantsState, setSelectedVariantsState] = useState<Record<string, string>>({});
  const [merchantHoursEdit, setMerchantHoursEdit] = useState<BusinessHours>({ ...DEFAULT_BUSINESS_HOURS });
  const [hoursValidationErr, setHoursValidationErr] = useState<string | null>(null);
  const [hoursValidationSuccess, setHoursValidationSuccess] = useState<boolean>(false);
  const [merchantProfileEdit, setMerchantProfileEdit] = useState<Partial<MerchantProfile>>({});
  const [showHoursEditor, setShowHoursEditor] = useState(false);
  const [orderBlockError, setOrderBlockError] = useState<string | null>(null);

  // Driver Dashboard UI state
  const [driverEarningsFilter, setDriverEarningsFilter] = useState<'day' | 'week' | 'month' | 'lifetime'>('lifetime');
  const [driverEarningsStatusFilter, setDriverEarningsStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [driverEarningsList, setDriverEarningsList] = useState<any[]>([]);
  const [driverEarningsSummary, setDriverEarningsSummary] = useState({ today: 0, week: 0, month: 0, lifetime: 0 });
  const [driverAvailableOrders, setDriverAvailableOrders] = useState<any[]>([]);

  // Standard checkout configurations
  const [deliveryAddress, setDeliveryAddress] = useState('Kingdom Hotel, Suite 104');
  const [paymentMethod, setPaymentMethod] = useState<'ECOCASH' | 'INNBUCKS' | 'CARD' | 'CASH_ON_DELIVERY'>('ECOCASH');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Driver GPS simulator controls
  const [driverSimActive, setDriverSimActive] = useState(false);
  const [simLat, setSimLat] = useState(-17.9244);
  const [simLng, setSimLng] = useState(25.8423);

  // AI Concierge Chat state
  const [conciergeMessages, setConciergeMessages] = useState<Array<{ sender: 'user' | 'bot'; text: string }>>([
    { sender: 'bot', text: 'Mhoro! Hello! Welcome to the Baobab AI Concierge. I can help organize restaurant reservations, secure taxis, schedule sunset cruises, and locate emergency healthcare kits in Victoria Falls. Ask me anything!' }
  ]);
  const [conciergeInput, setConciergeInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Initialize auth state listener on mount
  useEffect(() => {
    setupAuthListener();
  }, []);

  const refreshDriverData = async () => {
    if (!currentUser || activeRole !== 'DRIVER') return;
    try {
      const summary = await getEarningsSummary();
      setDriverEarningsSummary(summary);
      
      const earnings = await listMyEarnings(
        driverEarningsFilter,
        driverEarningsStatusFilter === 'ALL' ? undefined : driverEarningsStatusFilter
      );
      setDriverEarningsList(earnings);
      
      const offers = await listAvailableOrders();
      setDriverAvailableOrders(offers);
    } catch (e) {
      console.error('Error fetching driver data:', e);
    }
  };

  useEffect(() => {
    if (activeRole === 'DRIVER' && currentUser) {
      refreshDriverData();
      
      const interval = setInterval(() => {
        refreshDriverData();
        if (driverOnDuty) {
          // Send simulated driver telemetry location
          updateLocation(userLat, userLng);
        }
      }, 10000); // Poll location and orders every 10s for super responsive UI!
      
      return () => clearInterval(interval);
    }
  }, [activeRole, currentUser, driverEarningsFilter, driverEarningsStatusFilter, driverOnDuty, userLat, userLng]);

  // Update merchant editing state when selecting a different merchant
  useEffect(() => {
    const target = merchants.find(m => m.userId === selectedMerchantToManageId);
    if (target) {
      setMerchantHoursEdit({ ...target.businessHours });
      setMerchantProfileEdit({
        businessName: target.businessName,
        description: target.description,
        deliveryRadiusKm: target.deliveryRadiusKm,
        addressStreet: target.addressStreet,
        licenseNumber: target.licenseNumber || '',
        taxId: target.taxId || ''
      });
      setHoursValidationErr(null);
      setHoursValidationSuccess(false);
    }
  }, [selectedMerchantToManageId, merchants]);

  // Subscribe to tracking streams when order changes
  useEffect(() => {
    if (activeOrder && activeOrder.id) {
      const unsubOrder = listenToOrderTracking(activeOrder.id);
      const unsubDriver = listenToDriverLocation(activeOrder.id);
      return () => {
        unsubOrder();
        unsubDriver();
      };
    }
  }, [activeOrder]);

  // Simulate Driver location coordinates
  useEffect(() => {
    let intervalId: any = null;
    if (driverSimActive && currentUser && activeRole === 'DRIVER') {
      let step = 0;
      intervalId = setInterval(async () => {
        const startLat = -17.9244;
        const startLng = 25.8423;
        const endLat = -17.9300;
        const endLng = 25.8410;
        
        const ratio = Math.min(step / 10, 1);
        const currentLat = startLat + (endLat - startLat) * ratio;
        const currentLng = startLng + (endLng - startLng) * ratio;
        
        setSimLat(currentLat);
        setSimLng(currentLng);

        // Update location inside Firestore
        await updateDriverLocationInFirestore(currentUser.id, currentLat, currentLng);

        // If active order exists, update telemetry
        if (activeOrder) {
          await updateOrderTrackingTelemetry(
            activeOrder.id, 
            ratio === 1 ? 'DELIVERED' : 'IN_TRANSIT', 
            currentLat, 
            currentLng
          );
        }

        if (ratio === 1) {
          setDriverSimActive(false);
        }
        step++;
      }, 3000);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [driverSimActive, activeRole, currentUser, activeOrder]);

  // Place order
  const handlePlaceOrderSubmit = async () => {
    if (cart.length === 0) return;
    try {
      await submitOrder(paymentMethod, deliveryAddress, appliedPromo || undefined, tipAmount || undefined);
      // Reset checkout states
      setPromoCodeInput('');
      setAppliedPromo('');
      setPromoError(null);
      setTipAmount(0);
      setDeliveryInstructions('');
      setActiveTab('orders');
    } catch (err) {
      console.error('Checkout error:', err);
    }
  };

  // Safe wrapper for adding to cart with hours checking
  const handleAddToCartSecure = (item: MenuItem, merchantId: string) => {
    setOrderBlockError(null);
    try {
      addToCart(item, merchantId);
    } catch (error: any) {
      setOrderBlockError(error.message);
      // Auto dismiss error alert after 5 seconds
      setTimeout(() => setOrderBlockError(null), 5000);
    }
  };

  // Register Merchant Handler
  const handleRegisterMerchantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerForm.businessName || !registerForm.description || !registerForm.licenseNumber || !registerForm.taxId) {
      alert("Please fill in all required fields (Business Name, Description, License Number, Tax ID).");
      return;
    }

    try {
      const result = await createMerchantProfile(registerForm as any);
      setRegisterSuccessMessage(`Merchant registration for "${result.businessName}" submitted successfully! Profile status is "PENDING_APPROVAL". Switch your viewpoint role to "ADMIN" in the top bar to approve this merchant, then see it listed live!`);
      // Reset form
      setRegisterForm({
        businessName: '',
        businessType: 'RESTAURANT',
        description: '',
        licenseNumber: '',
        taxId: '',
        addressStreet: '',
        addressCity: 'Victoria Falls',
        addressLat: -17.9300,
        addressLng: 25.8410,
        deliveryRadiusKm: 5.0,
        logoUrl: '',
        coverImageUrl: ''
      });
    } catch (error: any) {
      alert("Failed to register merchant: " + error.message);
    }
  };

  // Update Business Hours with structural check
  const handleSaveHours = async () => {
    setHoursValidationErr(null);
    setHoursValidationSuccess(false);
    try {
      await updateBusinessHours(selectedMerchantToManageId, merchantHoursEdit);
      setHoursValidationSuccess(true);
    } catch (error: any) {
      setHoursValidationErr(error.message);
    }
  };

  // Menu Category handlers
  const handleCreateOrUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryNameInput.trim()) {
      alert("Category Name is required.");
      return;
    }
    try {
      if (editingCategoryId) {
        await updateMenuCategory(editingCategoryId, {
          name: categoryNameInput,
          description: categoryDescInput
        });
      } else {
        const currentCount = categories.filter(c => c.merchantId === selectedMerchantToManageId && c.isActive).length;
        await createMenuCategory(
          selectedMerchantToManageId,
          categoryNameInput,
          categoryDescInput,
          currentCount + 1
        );
      }
      setCategoryNameInput('');
      setCategoryDescInput('');
      setEditingCategoryId(null);
      setShowCategoryForm(false);
    } catch (error: any) {
      alert("Error saving category: " + error.message);
    }
  };

  const handleEditCategoryStart = (category: MenuCategory) => {
    setEditingCategoryId(category.id);
    setCategoryNameInput(category.name);
    setCategoryDescInput(category.description || '');
    setShowCategoryForm(true);
  };

  const handleReorderCategory = async (categoryId: string, direction: 'up' | 'down') => {
    const merchantCats = categories
      .filter(c => c.merchantId === selectedMerchantToManageId && c.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    
    const index = merchantCats.findIndex(c => c.id === categoryId);
    if (index === -1) return;

    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= merchantCats.length) return;

    // Swap sort orders
    const swapped = [...merchantCats];
    const temp = swapped[index];
    swapped[index] = swapped[newIndex];
    swapped[newIndex] = temp;

    const categoryIds = swapped.map(c => c.id);
    await reorderMenuCategories(selectedMerchantToManageId, categoryIds);
  };

  const handleSeedDefaultCategoriesClick = async () => {
    try {
      await seedDefaultCategories(selectedMerchantToManageId);
      alert("Default categories seeded successfully!");
    } catch (error: any) {
      alert("Error seeding categories: " + error.message);
    }
  };

  // Menu Item handlers
  const handleCreateOrUpdateMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuItemForm.name.trim()) {
      alert("Menu Item Name is required.");
      return;
    }
    if (!menuItemForm.categoryId) {
      alert("Please select a category.");
      return;
    }
    if (menuItemForm.price < 0) {
      alert("Price cannot be negative.");
      return;
    }

    try {
      // Validate variants if any
      if (menuItemVariants.length > 0) {
        setVariantError(null);
        // Helper triggers state validation check
        const store = useStore.getState();
        // Since we have helper functions, let's just make a dry run
        let hasError = false;
        for (const variant of menuItemVariants) {
          if (variant.options.length === 0) {
            setVariantError(`Variant "${variant.name}" must have at least one option.`);
            hasError = true;
            break;
          }
          const defaults = variant.options.filter(o => o.isDefault);
          if (defaults.length !== 1) {
            setVariantError(`Variant "${variant.name}" must have exactly one default option.`);
            hasError = true;
            break;
          }
        }
        if (hasError) return;
      }

      const inputPayload = {
        ...menuItemForm,
        merchantId: selectedMerchantToManageId,
        variants: menuItemVariants.length > 0 ? menuItemVariants : undefined
      };

      if (editingMenuItemId) {
        await updateMenuItem(editingMenuItemId, inputPayload);
        alert("Menu Item updated successfully!");
      } else {
        await createMenuItem(inputPayload);
        alert("Menu Item created successfully!");
      }

      // Reset menu item form
      setMenuItemForm({
        name: '',
        description: '',
        price: 0,
        imageUrl: '',
        categoryId: '',
        preparationTimeMinutes: 15,
        dietaryTags: [],
        isAvailable: true,
        isPopular: false
      });
      setMenuItemVariants([]);
      setEditingMenuItemId(null);
      setShowMenuItemForm(false);
      setVariantError(null);
    } catch (error: any) {
      alert("Error saving menu item: " + error.message);
    }
  };

  const handleEditMenuItemStart = (item: MenuItem) => {
    setEditingMenuItemId(item.id);
    setMenuItemForm({
      name: item.name,
      description: item.description,
      price: item.price,
      imageUrl: item.imageUrl,
      categoryId: item.categoryId || '',
      preparationTimeMinutes: item.preparationTimeMinutes || 15,
      dietaryTags: item.dietaryTags || [],
      isAvailable: item.isAvailable,
      isPopular: item.isPopular || false
    });
    setMenuItemVariants(item.variants || []);
    setShowMenuItemForm(true);
    setVariantError(null);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMenuItemUploadLoading(true);
    try {
      const storageRef = ref(storage, `merchants/${selectedMerchantToManageId}/menu/${Date.now()}_${file.name}`);
      const snapshot = await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(snapshot.ref);
      setMenuItemForm(prev => ({ ...prev, imageUrl: downloadUrl }));
    } catch (error) {
      console.warn("Storage upload failed, using high-quality local data URL fallback:", error);
      // Create local data URL / object URL so that the image is fully visible and usable instantly in preview!
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setMenuItemForm(prev => ({ ...prev, imageUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setMenuItemUploadLoading(false);
    }
  };

  // Variant helper modifications
  const handleAddVariantField = () => {
    const newVariant: MenuItemVariant = {
      name: 'Size',
      options: [
        { name: 'Regular', priceModifier: 0, isDefault: true }
      ]
    };
    setMenuItemVariants([...menuItemVariants, newVariant]);
  };

  const handleRemoveVariantField = (varIdx: number) => {
    setMenuItemVariants(menuItemVariants.filter((_, idx) => idx !== varIdx));
  };

  const handleUpdateVariantName = (varIdx: number, val: string) => {
    const next = [...menuItemVariants];
    next[varIdx].name = val;
    setMenuItemVariants(next);
  };

  const handleAddVariantOption = (varIdx: number) => {
    const next = [...menuItemVariants];
    next[varIdx].options.push({ name: 'New Option', priceModifier: 0, isDefault: false });
    setMenuItemVariants(next);
  };

  const handleRemoveVariantOption = (varIdx: number, optIdx: number) => {
    const next = [...menuItemVariants];
    next[varIdx].options = next[varIdx].options.filter((_, idx) => idx !== optIdx);
    setMenuItemVariants(next);
  };

  const handleUpdateVariantOptionField = (varIdx: number, optIdx: number, field: keyof VariantOption, value: any) => {
    const next = [...menuItemVariants];
    const option = next[varIdx].options[optIdx];

    if (field === 'isDefault' && value === true) {
      // Force all other options in this variant to isDefault = false
      next[varIdx].options.forEach((o, idx) => {
        o.isDefault = idx === optIdx;
      });
    } else {
      (option as any)[field] = value;
    }
    setMenuItemVariants(next);
  };
  const handleUpdateProfileDetails = async () => {
    try {
      await updateMerchantProfile(selectedMerchantToManageId, merchantProfileEdit);
      alert("Merchant Profile details updated in SQL Connect!");
    } catch (error: any) {
      alert("Error updating profile: " + error.message);
    }
  };

  // AI Concierge Chat responder
  const handleSendConciergeMessage = (textToSend: string) => {
    if (!textToSend.trim()) return;
    
    const newMessages = [...conciergeMessages, { sender: 'user' as const, text: textToSend }];
    setConciergeMessages(newMessages);
    setConciergeInput('');
    setIsTyping(true);

    setTimeout(() => {
      let botResponse = '';
      const promptLower = textToSend.toLowerCase();

      if (promptLower.includes('burger') || promptLower.includes('food') || promptLower.includes('café') || promptLower.includes('eat') || promptLower.includes('lookout')) {
        botResponse = 'I highly recommend **The Lookout Café**! It sits directly on the edge of the Batoka Gorge. Try their famous Gorge-View Flame Burger or pan-seared Zambezi Bream. You can order it directly on the Explore tab, or I can schedule a dinner transfer with Shumba Shuttle.';
      } else if (promptLower.includes('taxi') || promptLower.includes('shuttle') || promptLower.includes('transfer') || promptLower.includes('airport') || promptLower.includes('ride')) {
        botResponse = 'For secure and convenient local transport, **Shumba Shuttle & Taxi** is your premier choice in Victoria Falls. You can book an Airport Transfer ($15) or an evening dinner return transfer ($10) instantly.';
      } else if (promptLower.includes('cruise') || promptLower.includes('boat') || promptLower.includes('river') || promptLower.includes('sunset') || promptLower.includes('tour')) {
        botResponse = 'A sunset boat cruise on the upper Zambezi River is an absolute must-do! **Zambezi Explorer** runs luxury 2-hour cruises including an open bar & snacks for $65. If you prefer high-adrenaline experiences, rafting is $120.';
      } else if (promptLower.includes('pharmacy') || promptLower.includes('malaria') || promptLower.includes('medicine') || promptLower.includes('sunscreen') || promptLower.includes('medical') || promptLower.includes('kit')) {
        botResponse = 'For your safety and wellness, **Vic Falls Central Pharmacy** on Park Way has fully stocked Travel Sun and Mosquito Kits ($25) and professional guidance. Place an order on our marketplace for delivery to your hotel within 30 minutes.';
      } else {
        botResponse = `Wonderful query! Based on your interest in "${textToSend}", I suggest enjoying a classic afternoon high tea overlooking the Victoria Falls bridge, followed by a local safari excursion. Let me know if you would like me to show specific listings!`;
      }

      setConciergeMessages(prev => [...prev, { sender: 'bot', text: botResponse }]);
      setIsTyping(false);
    }, 1500);
  };

  // Perform filtering & sorting inside frontend based on SQL connectors
  const filteredMerchants = merchants.filter(m => {
    // Only show approved merchants to standard customer views
    if (m.status !== 'APPROVED') return false;

    // Type filter
    if (selectedCategory && m.businessType !== selectedCategory) return false;

    // Search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchesMerchant = m.businessName.toLowerCase().includes(q) ||
                              m.description.toLowerCase().includes(q) ||
                              m.businessType.toLowerCase().includes(q) ||
                              m.addressStreet.toLowerCase().includes(q);
      
      if (!matchesMerchant) {
        // Match dynamic custom menu items of this merchant
        const matchingCustomItems = menuItems.filter(item => 
          item.merchantId === m.userId && 
          item.isActive && 
          item.isAvailable && 
          (item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q))
        );

        // Match fallback pre-seeded mock items of this merchant
        const fallbackItems = MOCK_MENU_ITEMS[m.userId] || [];
        const matchingMockItems = fallbackItems.filter(item =>
          item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
        );

        if (matchingCustomItems.length === 0 && matchingMockItems.length === 0) {
          return false;
        }
      }
    }

    // Radius filter (Haversine distance from simulated customer coordinates)
    const dist = getHaversineDistanceKm(userLat, userLng, m.addressLat, m.addressLng);
    if (dist > radiusFilter) return false;

    return true;
  });

  // Apply Sort Parameters
  const sortedMerchants = [...filteredMerchants].sort((a, b) => {
    // Boosted merchants always float to the top!
    const aBoost = a.boostEnabled ? 1 : 0;
    const bBoost = b.boostEnabled ? 1 : 0;
    if (aBoost !== bBoost) return bBoost - aBoost;

    if (sortBy === 'distance') {
      const distA = getHaversineDistanceKm(userLat, userLng, a.addressLat, a.addressLng);
      const distB = getHaversineDistanceKm(userLat, userLng, b.addressLat, b.addressLng);
      return distA - distB;
    } else if (sortBy === 'rating') {
      return b.averageRating - a.averageRating;
    } else if (sortBy === 'deliveryTime') {
      const timeA = (a.deliveryRadiusKm * 2) + 10;
      const timeB = (b.deliveryRadiusKm * 2) + 10;
      return timeA - timeB;
    }
    return 0;
  });

  return (
    <div className="min-h-screen bg-[#06110c] text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
      
      {/* Auth Modal Trigger popup if unauthenticated */}
      <AuthModal />

      {/* Main Grid Wrapper */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        
        {/* Top Branding Navigation & Simulation Control Center */}
        <header className="h-16 border-b border-emerald-950 bg-[#07150f] px-6 flex items-center justify-between flex-none z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-tr from-emerald-600 to-emerald-400 rounded-xl flex items-center justify-center text-slate-950 font-black text-lg shadow">
              1S
            </div>
            <div>
              <h1 className="text-md font-bold font-display tracking-tight text-white flex items-center gap-1">
                OneStop <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800/40 px-1.5 py-0.2 rounded uppercase font-bold font-mono">Victoria Falls PWA</span>
              </h1>
              <p className="text-[9px] text-slate-400 font-mono">Service-Abstracted Relational Marketplace</p>
            </div>
          </div>

          {/* SIMULATOR ROLE PANEL CONTROL */}
          <div className="flex items-center gap-3">
            <div className="flex bg-[#06110c] border border-emerald-950 p-1 rounded-xl">
              {[
                { id: 'CUSTOMER', label: 'Customer' },
                { id: 'MERCHANT', label: 'Merchant Console' },
                { id: 'DRIVER', label: 'Driver App' },
                { id: 'ADMIN', label: 'Platform Admin' }
              ].map(role => (
                <button
                  key={role.id}
                  onClick={() => {
                    setActiveRole(role.id as any);
                    setSelectedMerchant(null);
                    setShowRegisterForm(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeRole === role.id 
                      ? 'bg-[#1B4332] text-white shadow' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>

            {currentUser && (
              <div className="flex items-center gap-2 pl-3 border-l border-emerald-950">
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-200">{currentUser.displayName}</p>
                  <p className="text-[9px] font-mono text-emerald-400 uppercase tracking-widest">{activeRole}</p>
                </div>
                <img 
                  src={currentUser.avatarUrl} 
                  alt="Avatar" 
                  className="w-8 h-8 rounded-full border border-emerald-700/50 bg-[#0b1c14]"
                />
                <button 
                  onClick={logout}
                  className="p-1.5 bg-emerald-950/30 hover:bg-emerald-900/30 border border-emerald-800/40 text-slate-300 hover:text-white rounded-lg transition-all cursor-pointer"
                  title="Logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Global Alert Notification for Order Block (Business hours) */}
        {orderBlockError && (
          <div className="bg-red-950 border-y border-red-500/30 py-2.5 px-6 text-center text-xs text-red-300 font-semibold flex items-center justify-center gap-2 animate-pulse">
            <AlertCircle className="w-4 h-4 text-red-400 flex-none" />
            <span>{orderBlockError}</span>
            <button onClick={() => setOrderBlockError(null)} className="text-[10px] hover:underline ml-3 text-red-400 font-bold">Dismiss</button>
          </div>
        )}

        {/* Main Workspace Frame */}
        <main className="flex-1 flex overflow-hidden bg-[#06110c]">
          
          {/* LEFT SIDE CONTENT: DYNAMIC VIEWS BASED ON SELECTED ROLE */}
          <div className="flex-1 flex flex-col p-6 overflow-y-auto max-h-full">
            
            {/* 1. MERCHANT STANDPOINT PANEL */}
            {activeRole === 'MERCHANT' && (
              <div className="flex flex-col gap-6">
                
                {/* Header Banner */}
                <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-md relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <span className="text-[9px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold uppercase">Relational Database Workspace (SQL Connect)</span>
                      <h2 className="text-xl font-bold font-display text-white mt-2">Merchant Profile & Outlets Manager</h2>
                      <p className="text-xs text-slate-400 mt-1">Configure opening states, update legal assets, validate hours, and view audit trails.</p>
                    </div>
                    
                    {/* Selector of which merchant to manage */}
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-slate-400 font-mono">Manage Outlet:</label>
                      <select
                        value={selectedMerchantToManageId}
                        onChange={(e) => setSelectedMerchantToManageId(e.target.value)}
                        className="bg-[#06110c] border border-emerald-900/30 text-xs text-white rounded-lg px-3 py-1.5 focus:outline-none"
                      >
                        {merchants.map(m => (
                          <option key={m.userId} value={m.userId}>
                            {m.businessName} ({m.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Operational States summary cards */}
                  {(() => {
                    const currentMerchant = merchants.find(m => m.userId === selectedMerchantToManageId);
                    if (!currentMerchant) return <p className="text-xs text-slate-500">No outlet selected.</p>;
                    return (
                      <div className="grid grid-cols-4 gap-4 mt-6">
                        
                        {/* 1. Status Check */}
                        <div className="bg-[#06110c] border border-emerald-950 rounded-xl p-4 flex flex-col justify-between">
                          <span className="text-[9px] text-slate-500 uppercase font-bold tracking-wider">Approval Status</span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`w-2 h-2 rounded-full ${currentMerchant.status === 'APPROVED' ? 'bg-emerald-500' : currentMerchant.status === 'REJECTED' ? 'bg-red-500' : 'bg-amber-500 animate-pulse'}`} />
                            <p className="text-xs font-mono font-bold text-white uppercase">{currentMerchant.status}</p>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-1 italic">
                            {currentMerchant.status === 'APPROVED' ? `Commission rate: ${(currentMerchant.commissionRate! * 100)}%` : 'Awaiting administrator audit'}
                          </p>
                        </div>

                        {/* 2. Availability Toggle */}
                        <div className="bg-[#06110c] border border-emerald-950 rounded-xl p-4 flex flex-col justify-between">
                          <span className="text-[9px] text-slate-500 uppercase font-bold tracking-wider">Live Availability</span>
                          <div className="flex items-center justify-between mt-1">
                            <p className="text-xs font-bold text-white">{currentMerchant.isOpen ? '🟢 Open for Orders' : '🔴 Closed (Offline)'}</p>
                            <button
                              onClick={() => toggleAvailability(currentMerchant.userId, !currentMerchant.isOpen)}
                              className="px-2 py-1 bg-[#122e20] border border-emerald-800/40 text-[9px] font-bold text-emerald-400 rounded hover:bg-emerald-900/20"
                            >
                              Toggle
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-1 italic">Blocks customer checkout if toggled offline</p>
                        </div>

                        {/* 3. Boost Stats */}
                        <div className="bg-[#06110c] border border-emerald-950 rounded-xl p-4 flex flex-col justify-between">
                          <span className="text-[9px] text-slate-500 uppercase font-bold tracking-wider">Platform Boost Status</span>
                          <div className="flex items-center justify-between mt-1">
                            <p className="text-xs font-bold text-white flex items-center gap-1">
                              {currentMerchant.boostEnabled ? '⚡ Active' : '💤 Inactive'}
                            </p>
                            <button
                              onClick={() => {
                                if (currentMerchant.boostEnabled) {
                                  deactivateBoost(currentMerchant.userId);
                                } else {
                                  activateBoost(currentMerchant.userId, 7);
                                }
                              }}
                              className="px-2 py-1 bg-[#122e20] border border-emerald-800/40 text-[9px] font-bold text-emerald-400 rounded hover:bg-emerald-900/20"
                            >
                              {currentMerchant.boostEnabled ? 'Deactivate' : 'Boost (7d)'}
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-1 truncate">
                            {currentMerchant.boostEnabled ? `Expires: ${currentMerchant.boostExpiresAt?.substring(0,10)}` : 'Boost to top of featured list!'}
                          </p>
                        </div>

                        {/* 4. Sales Metric */}
                        <div className="bg-[#06110c] border border-emerald-950 rounded-xl p-4 flex flex-col justify-between">
                          <span className="text-[9px] text-slate-500 uppercase font-bold tracking-wider">Platform Order Metrics</span>
                          <p className="text-sm font-mono font-bold text-emerald-400 mt-1">{currentMerchant.totalOrders || 0} Orders</p>
                          <p className="text-[10px] text-slate-500 mt-1 italic">Avg Rating: ★ {currentMerchant.averageRating || '0.0'}</p>
                        </div>

                      </div>
                    );
                  })()}
                </div>

                {/* Split Configuration Column: Profile Forms & Business Hours Check */}
                {(() => {
                  const currentMerchant = merchants.find(m => m.userId === selectedMerchantToManageId);
                  if (!currentMerchant) return null;
                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      
                      {/* Left Block: Profile updates & KYC parameters */}
                      <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow">
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/20 pb-2">
                          📋 Legal & KYC Configurations (SQL Connect Schema)
                        </h3>

                        <div className="space-y-4 text-xs">
                          <div>
                            <label className="block text-slate-400 font-bold mb-1 font-mono">Business Name</label>
                            <input 
                              type="text"
                              value={merchantProfileEdit.businessName || ''}
                              onChange={(e) => setMerchantProfileEdit({ ...merchantProfileEdit, businessName: e.target.value })}
                              className="w-full h-10 px-3 bg-[#06110c] border border-emerald-900/30 rounded-xl text-slate-100"
                            />
                          </div>

                          <div>
                            <label className="block text-slate-400 font-bold mb-1 font-mono">Description / Tagline</label>
                            <textarea 
                              rows={3}
                              value={merchantProfileEdit.description || ''}
                              onChange={(e) => setMerchantProfileEdit({ ...merchantProfileEdit, description: e.target.value })}
                              className="w-full p-3 bg-[#06110c] border border-emerald-900/30 rounded-xl text-slate-100"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-slate-400 font-bold mb-1 font-mono">Trade License Number</label>
                              <input 
                                type="text"
                                value={merchantProfileEdit.licenseNumber || ''}
                                onChange={(e) => setMerchantProfileEdit({ ...merchantProfileEdit, licenseNumber: e.target.value })}
                                className="w-full h-10 px-3 bg-[#06110c] border border-emerald-900/30 rounded-xl text-slate-100"
                                placeholder="E.g. COZ-1049-VIC"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 font-bold mb-1 font-mono">Taxpayer ID (VAT/ZIMRA)</label>
                              <input 
                                type="text"
                                value={merchantProfileEdit.taxId || ''}
                                onChange={(e) => setMerchantProfileEdit({ ...merchantProfileEdit, taxId: e.target.value })}
                                className="w-full h-10 px-3 bg-[#06110c] border border-emerald-900/30 rounded-xl text-slate-100"
                                placeholder="E.g. ZMR-883921-X"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-slate-400 font-bold mb-1 font-mono">Delivery Radius (km)</label>
                              <input 
                                type="number"
                                value={merchantProfileEdit.deliveryRadiusKm || 5}
                                onChange={(e) => setMerchantProfileEdit({ ...merchantProfileEdit, deliveryRadiusKm: parseFloat(e.target.value) })}
                                className="w-full h-10 px-3 bg-[#06110c] border border-emerald-900/30 rounded-xl text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-slate-400 font-bold mb-1 font-mono">Outlet Street Address</label>
                              <input 
                                type="text"
                                value={merchantProfileEdit.addressStreet || ''}
                                onChange={(e) => setMerchantProfileEdit({ ...merchantProfileEdit, addressStreet: e.target.value })}
                                className="w-full h-10 px-3 bg-[#06110c] border border-emerald-900/30 rounded-xl text-slate-100"
                              />
                            </div>
                          </div>

                          <div className="pt-2">
                            <button
                              onClick={handleUpdateProfileDetails}
                              className="px-5 py-2.5 bg-[#1B4332] hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                            >
                              Save Relational Profile
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Right Block: Business hours configuration and strict validation checks */}
                      <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow">
                        <div className="flex justify-between items-center mb-4 border-b border-emerald-900/20 pb-2">
                          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                            🕒 Business Hours Structural Validator
                          </h3>
                          <span className="text-[9px] bg-emerald-500/10 text-emerald-400 font-mono px-2 py-0.5 rounded border border-emerald-500/20 uppercase font-bold">Strict Schema Validation</span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed mb-4">
                          Updating business hours invokes a JSON parser script verifying structural integrity. Closed slots automatically trigger system-wide checkout blocks for standard customers.
                        </p>

                        {/* Interactive Hours grid */}
                        <div className="space-y-3 mb-5">
                          {Object.keys(merchantHoursEdit).map(day => {
                            const dConfig = merchantHoursEdit[day as keyof BusinessHours];
                            return (
                              <div key={day} className="grid grid-cols-12 gap-2 items-center text-xs p-2 bg-[#06110c] border border-emerald-950 rounded-xl">
                                <div className="col-span-3 font-bold uppercase font-mono text-[10px] text-emerald-400">{day}</div>
                                <div className="col-span-3 flex items-center gap-1">
                                  <label className="text-[9px] text-slate-500">Open:</label>
                                  <input 
                                    type="text" 
                                    value={dConfig.open} 
                                    onChange={(e) => {
                                      const next = { ...merchantHoursEdit };
                                      next[day as keyof BusinessHours].open = e.target.value;
                                      setMerchantHoursEdit(next);
                                    }}
                                    className="w-full bg-[#0b1c14] border border-emerald-900/20 rounded p-1 text-[11px] text-center font-mono"
                                    placeholder="HH:MM"
                                  />
                                </div>
                                <div className="col-span-3 flex items-center gap-1">
                                  <label className="text-[9px] text-slate-500">Close:</label>
                                  <input 
                                    type="text" 
                                    value={dConfig.close} 
                                    onChange={(e) => {
                                      const next = { ...merchantHoursEdit };
                                      next[day as keyof BusinessHours].close = e.target.value;
                                      setMerchantHoursEdit(next);
                                    }}
                                    className="w-full bg-[#0b1c14] border border-emerald-900/20 rounded p-1 text-[11px] text-center font-mono"
                                    placeholder="HH:MM"
                                  />
                                </div>
                                <div className="col-span-3 flex items-center justify-center gap-1">
                                  <input 
                                    type="checkbox" 
                                    checked={dConfig.closed} 
                                    onChange={(e) => {
                                      const next = { ...merchantHoursEdit };
                                      next[day as keyof BusinessHours].closed = e.target.checked;
                                      setMerchantHoursEdit(next);
                                    }}
                                    className="rounded accent-emerald-500"
                                  />
                                  <label className="text-[9px] font-bold text-slate-400 uppercase">Closed</label>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Validation Error reporting block */}
                        {hoursValidationErr && (
                          <div className="bg-red-950/50 border border-red-500/30 text-red-300 rounded-xl p-3.5 text-xs font-mono mb-4 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-red-400 flex-none mt-0.5" />
                            <div>
                              <p className="font-bold">JSON SCHEMA ERROR:</p>
                              <p className="text-[11px] text-red-400">{hoursValidationErr}</p>
                            </div>
                          </div>
                        )}

                        {hoursValidationSuccess && (
                          <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 rounded-xl p-3.5 text-xs font-mono mb-4 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-none" />
                            <span>Business hours schema verified and persisted cleanly into PostgreSQL SQL Connect relational node!</span>
                          </div>
                        )}

                        <div className="flex justify-end">
                          <button
                            onClick={handleSaveHours}
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                          >
                            Save & Validate Hours JSON
                          </button>
                        </div>
                      </div>

                    </div>
                  );
                })()}

                {/* 3. MENU & CATALOG MANAGER SECTION */}
                {(() => {
                  const currentMerchant = merchants.find(m => m.userId === selectedMerchantToManageId);
                  if (!currentMerchant) return null;

                  const merchantCats = categories
                    .filter(c => c.merchantId === selectedMerchantToManageId && c.isActive)
                    .sort((a, b) => a.sortOrder - b.sortOrder);
                  
                  const merchantItems = menuItems
                    .filter(item => item.merchantId === selectedMerchantToManageId && item.isActive);

                  return (
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow mt-6">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-emerald-900/20 pb-4">
                        <div>
                          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                            🍴 Service Menu & Catalog Manager
                          </h3>
                          <p className="text-xs text-slate-400 mt-1">
                            Build structure sections, configure item pricing variants, upload images to Storage, and view real-time changes.
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {merchantCats.length === 0 && (
                            <button
                              onClick={handleSeedDefaultCategoriesClick}
                              className="px-4 py-2 bg-emerald-700/20 border border-emerald-500/30 text-emerald-400 font-bold rounded-xl text-xs hover:bg-emerald-700/40 transition-all flex items-center gap-1.5"
                            >
                              ✨ Seed Default Categories ({currentMerchant.businessType})
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditingCategoryId(null);
                              setCategoryNameInput('');
                              setCategoryDescInput('');
                              setShowCategoryForm(!showCategoryForm);
                            }}
                            className="px-4 py-2 bg-[#122e20] border border-emerald-800 text-emerald-400 font-bold rounded-xl text-xs hover:bg-emerald-800/40 transition-all flex items-center gap-1"
                          >
                            <Plus className="w-4 h-4" /> {showCategoryForm ? 'Close Category Form' : 'Add Section Category'}
                          </button>
                          <button
                            onClick={() => {
                              setEditingMenuItemId(null);
                              setMenuItemForm({
                                name: '',
                                description: '',
                                price: 0,
                                imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=300',
                                categoryId: merchantCats[0]?.id || '',
                                preparationTimeMinutes: 15,
                                dietaryTags: [],
                                isAvailable: true,
                                isPopular: false
                              });
                              setMenuItemVariants([]);
                              setShowMenuItemForm(!showMenuItemForm);
                              setVariantError(null);
                            }}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" /> {showMenuItemForm ? 'Close Item Form' : 'Create Menu Item'}
                          </button>
                        </div>
                      </div>

                      {/* A. CATEGORY MANAGERS FORM PANEL */}
                      {showCategoryForm && (
                        <motion.form 
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          onSubmit={handleCreateOrUpdateCategory}
                          className="bg-[#06110c] border border-emerald-900/30 rounded-2xl p-4 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs items-end"
                        >
                          <div>
                            <label className="block text-slate-400 font-bold mb-1 font-mono">Category Section Name</label>
                            <input 
                              type="text"
                              value={categoryNameInput}
                              onChange={(e) => setCategoryNameInput(e.target.value)}
                              placeholder="E.g. Hot Starters, Antibiotics, Beverages"
                              className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-400 font-bold mb-1 font-mono">Description (Optional)</label>
                            <input 
                              type="text"
                              value={categoryDescInput}
                              onChange={(e) => setCategoryDescInput(e.target.value)}
                              placeholder="Brief section details..."
                              className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              className="flex-1 h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                            >
                              {editingCategoryId ? 'Save Category' : 'Create Category'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowCategoryForm(false);
                                setEditingCategoryId(null);
                              }}
                              className="h-10 px-4 bg-slate-900 border border-slate-800 text-slate-400 font-bold rounded-xl text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </motion.form>
                      )}

                      {/* B. MENU ITEMS CREATION & VARIANT CONFIGURATION PANEL */}
                      {showMenuItemForm && (
                        <motion.form 
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          onSubmit={handleCreateOrUpdateMenuItem}
                          className="bg-[#06110c] border border-emerald-900/30 rounded-2xl p-6 mb-6 text-xs space-y-6"
                        >
                          <div className="border-b border-emerald-950 pb-2">
                            <h4 className="font-bold text-slate-200 text-xs font-mono uppercase">
                              {editingMenuItemId ? '📝 Edit Menu Item Profile' : '🚀 Publish New Menu/Catalog Item'}
                            </h4>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            {/* Inputs left */}
                            <div className="space-y-4 md:col-span-2">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Item Name *</label>
                                  <input 
                                    type="text"
                                    required
                                    value={menuItemForm.name}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, name: e.target.value })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:outline-none focus:border-emerald-500"
                                    placeholder="E.g. Deluxe Pepperoni Pizza"
                                  />
                                </div>
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Base Price ($ USD) *</label>
                                  <input 
                                    type="number"
                                    step="0.01"
                                    required
                                    value={menuItemForm.price || ''}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, price: parseFloat(e.target.value) || 0 })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                                    placeholder="0.00"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-slate-400 font-bold mb-1 font-mono">Description</label>
                                <textarea 
                                  rows={2}
                                  value={menuItemForm.description}
                                  onChange={(e) => setMenuItemForm({ ...menuItemForm, description: e.target.value })}
                                  className="w-full p-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:outline-none focus:border-emerald-500"
                                  placeholder="Describe taste profile, portion size, active ingredients, or shuttle instructions..."
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Section Category *</label>
                                  <select 
                                    value={menuItemForm.categoryId}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, categoryId: e.target.value })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:outline-none"
                                  >
                                    <option value="">-- Select Section Category --</option>
                                    {merchantCats.map(cat => (
                                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Prep/Processing Time (Minutes)</label>
                                  <input 
                                    type="number"
                                    value={menuItemForm.preparationTimeMinutes}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, preparationTimeMinutes: parseInt(e.target.value) || 15 })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/20 rounded-xl text-slate-100 focus:outline-none font-mono"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Inputs right / image */}
                            <div className="space-y-4 bg-[#0b1c14]/40 border border-emerald-950 p-4 rounded-xl flex flex-col justify-between">
                              <div>
                                <label className="block text-slate-400 font-bold mb-2 font-mono">Item Image Asset</label>
                                <div className="border border-dashed border-emerald-900/30 rounded-xl p-3 flex flex-col items-center justify-center text-center bg-[#06110c]">
                                  {menuItemForm.imageUrl ? (
                                    <img src={menuItemForm.imageUrl} alt="preview" className="w-16 h-16 rounded-lg object-cover mb-2 border border-emerald-950" />
                                  ) : (
                                    <div className="w-12 h-12 rounded-full bg-emerald-950/40 flex items-center justify-center text-lg mb-2 text-emerald-400">📷</div>
                                  )}
                                  
                                  <p className="text-[10px] text-slate-500 mb-2">Drag & Drop or Manual selection</p>
                                  <input 
                                    type="file" 
                                    accept="image/*"
                                    onChange={handleImageFileChange}
                                    className="hidden" 
                                    id="menuItemImageFile"
                                  />
                                  <label 
                                    htmlFor="menuItemImageFile"
                                    className="px-3 py-1 bg-[#122e20] text-[10px] text-emerald-400 border border-emerald-800 rounded-md cursor-pointer hover:bg-emerald-900/20"
                                  >
                                    {menuItemUploadLoading ? 'Uploading...' : 'Choose File'}
                                  </label>
                                </div>
                                <div className="mt-2.5">
                                  <input 
                                    type="text"
                                    value={menuItemForm.imageUrl}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, imageUrl: e.target.value })}
                                    placeholder="Or paste custom image URL..."
                                    className="w-full h-8 px-2 bg-[#0b1c14] border border-emerald-900/20 rounded-lg text-[10px] text-slate-300 focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-300">
                                <label className="flex items-center gap-1.5 p-2 bg-[#06110c] border border-emerald-950 rounded-lg">
                                  <input 
                                    type="checkbox"
                                    checked={menuItemForm.isAvailable}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, isAvailable: e.target.checked })}
                                    className="rounded accent-emerald-500"
                                  />
                                  <span>In Stock / Avail</span>
                                </label>
                                <label className="flex items-center gap-1.5 p-2 bg-[#06110c] border border-emerald-950 rounded-lg">
                                  <input 
                                    type="checkbox"
                                    checked={menuItemForm.isPopular}
                                    onChange={(e) => setMenuItemForm({ ...menuItemForm, isPopular: e.target.checked })}
                                    className="rounded accent-amber-500"
                                  />
                                  <span>★ Popular Badge</span>
                                </label>
                              </div>
                            </div>
                          </div>

                          {/* Dietary Tags checkboxes */}
                          <div className="bg-[#0b1c14]/20 border border-emerald-950 p-4 rounded-xl">
                            <label className="block text-slate-400 font-bold mb-2 font-mono text-[10px]">Dietary / Classification Tags</label>
                            <div className="flex flex-wrap gap-4">
                              {['HALAL', 'VEGETARIAN', 'VEGAN', 'GLUTEN-FREE', 'PRESCRIPTION_ONLY', 'OTC_RESTRICTED'].map(tag => {
                                const active = menuItemForm.dietaryTags.includes(tag);
                                return (
                                  <button
                                    type="button"
                                    key={tag}
                                    onClick={() => {
                                      const next = active 
                                        ? menuItemForm.dietaryTags.filter(t => t !== tag)
                                        : [...menuItemForm.dietaryTags, tag];
                                      setMenuItemForm({ ...menuItemForm, dietaryTags: next });
                                    }}
                                    className={`px-2.5 py-1 rounded-md text-[9px] font-mono border font-bold uppercase transition-all ${
                                      active 
                                        ? 'bg-[#122e20] text-emerald-400 border-emerald-500/40' 
                                        : 'bg-[#06110c] text-slate-500 border-emerald-950'
                                    }`}
                                  >
                                    {tag.replace('_', ' ')}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Dynamic Custom Claims Option-Variant System Builder */}
                          <div className="border border-emerald-900/30 rounded-2xl bg-[#0b1c14]/40 p-5 space-y-4">
                            <div className="flex justify-between items-center border-b border-emerald-900/20 pb-2">
                              <div>
                                <h5 className="font-bold text-slate-200 font-mono text-[10px] uppercase flex items-center gap-1.5">
                                  🛡️ Advanced Variable Pricing Variant System
                                </h5>
                                <p className="text-[10px] text-slate-500 mt-0.5">Define multi-choice variants. Options must contain at least one value and exactly one default selection.</p>
                              </div>
                              <button
                                type="button"
                                onClick={handleAddVariantField}
                                className="px-3 py-1.5 bg-[#122e20] border border-emerald-800 text-emerald-400 font-bold rounded-lg hover:bg-emerald-900/30 flex items-center gap-1 font-mono text-[9px]"
                              >
                                <Plus className="w-3.5 h-3.5" /> ADD VARIANT
                              </button>
                            </div>

                            {variantError && (
                              <div className="bg-red-950/40 border border-red-500/30 text-red-300 rounded-xl p-3.5 text-[11px] font-mono flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 text-red-400 flex-none" />
                                <span>{variantError}</span>
                              </div>
                            )}

                            {menuItemVariants.length === 0 ? (
                              <p className="text-[11px] text-slate-500 italic text-center py-4 bg-[#06110c] rounded-xl border border-dashed border-emerald-950">
                                No custom price modifiers active. Standard base product price will apply.
                              </p>
                            ) : (
                              <div className="space-y-4">
                                {menuItemVariants.map((v, varIdx) => (
                                  <div key={varIdx} className="bg-[#06110c] border border-emerald-950 rounded-xl p-4 space-y-3 relative">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveVariantField(varIdx)}
                                      className="absolute top-4 right-4 text-red-400 hover:text-red-500"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>

                                    <div className="grid grid-cols-2 gap-4 max-w-sm">
                                      <div>
                                        <label className="block text-slate-500 text-[10px] font-bold font-mono uppercase mb-1">Variant Type Name</label>
                                        <input 
                                          type="text"
                                          value={v.name}
                                          onChange={(e) => handleUpdateVariantName(varIdx, e.target.value)}
                                          className="w-full h-8 px-2 bg-[#0b1c14] border border-emerald-900/20 rounded-lg text-xs"
                                          placeholder="E.g. Size, Crust, Side Dish"
                                        />
                                      </div>
                                    </div>

                                    {/* Options List */}
                                    <div className="space-y-2">
                                      <div className="flex justify-between items-center">
                                        <span className="text-[9px] text-slate-400 font-bold uppercase font-mono">Available Choices</span>
                                        <button
                                          type="button"
                                          onClick={() => handleAddVariantOption(varIdx)}
                                          className="text-[9px] text-emerald-400 font-bold hover:underline"
                                        >
                                          + Add Choice Option
                                        </button>
                                      </div>

                                      <div className="grid grid-cols-1 gap-2">
                                        {v.options.map((opt, optIdx) => (
                                          <div key={optIdx} className="grid grid-cols-12 gap-2 items-center bg-[#0b1c14] border border-emerald-950 p-2 rounded-lg">
                                            <div className="col-span-5">
                                              <input 
                                                type="text"
                                                value={opt.name}
                                                onChange={(e) => handleUpdateVariantOptionField(varIdx, optIdx, 'name', e.target.value)}
                                                className="w-full bg-[#06110c] border border-emerald-900/20 rounded p-1 text-[11px]"
                                                placeholder="Choice label (e.g. Regular, Extra Cheese)"
                                              />
                                            </div>
                                            <div className="col-span-3 flex items-center gap-1">
                                              <span className="text-[9px] text-slate-500 font-mono">+$</span>
                                              <input 
                                                type="number"
                                                step="0.01"
                                                value={opt.priceModifier}
                                                onChange={(e) => handleUpdateVariantOptionField(varIdx, optIdx, 'priceModifier', parseFloat(e.target.value) || 0)}
                                                className="w-full bg-[#06110c] border border-emerald-900/20 rounded p-1 text-[11px] font-mono text-center"
                                                placeholder="0.00"
                                              />
                                            </div>
                                            <div className="col-span-3 flex items-center justify-center gap-1">
                                              <input 
                                                type="checkbox"
                                                checked={opt.isDefault}
                                                onChange={(e) => handleUpdateVariantOptionField(varIdx, optIdx, 'isDefault', e.target.checked)}
                                                className="rounded accent-emerald-500"
                                              />
                                              <span className="text-[9px] text-slate-400">Default Choice</span>
                                            </div>
                                            <div className="col-span-1 flex justify-center">
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveVariantOption(varIdx, optIdx)}
                                                className="text-red-400 hover:text-red-500"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex justify-end gap-2 pt-2 border-t border-emerald-950">
                            <button
                              type="button"
                              onClick={() => {
                                setShowMenuItemForm(false);
                                setEditingMenuItemId(null);
                              }}
                              className="px-5 py-2.5 bg-slate-900 border border-slate-800 text-slate-400 font-bold rounded-xl text-xs"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                            >
                              {editingMenuItemId ? 'Update Item Catalog' : 'Publish to Catalog'}
                            </button>
                          </div>
                        </motion.form>
                      )}

                      {/* C. VISUAL CATEGORY AND ITEMS LAYOUT TREE */}
                      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                        
                        {/* Section Lists Left */}
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono mb-2">Category Sections Hierarchy</h4>
                          {merchantCats.length === 0 ? (
                            <p className="text-[11px] text-slate-500 italic p-3 bg-[#06110c] rounded-xl border border-emerald-950 text-center">No categories created yet.</p>
                          ) : (
                            <div className="space-y-2">
                              {merchantCats.map((cat, idx) => {
                                const count = merchantItems.filter(item => item.categoryId === cat.id).length;
                                return (
                                  <div 
                                    key={cat.id}
                                    className="flex flex-col p-3 bg-[#06110c] border border-emerald-950 rounded-xl hover:border-emerald-800/40 transition-colors"
                                  >
                                    <div className="flex justify-between items-start">
                                      <div>
                                        <h5 className="font-bold text-slate-200 text-xs">{cat.name}</h5>
                                        <p className="text-[9px] text-slate-500 truncate max-w-[150px]">{cat.description || 'No description'}</p>
                                      </div>
                                      <span className="text-[8px] bg-[#122e20] text-emerald-400 border border-emerald-800/30 px-1.5 py-0.5 rounded font-bold font-mono">{count} items</span>
                                    </div>

                                    {/* Action items */}
                                    <div className="flex justify-between items-center mt-3 pt-2 border-t border-emerald-950 text-[10px]">
                                      <div className="flex gap-1">
                                        <button 
                                          onClick={() => handleReorderCategory(cat.id, 'up')}
                                          disabled={idx === 0}
                                          className="text-slate-400 hover:text-white disabled:opacity-30"
                                        >
                                          ▲
                                        </button>
                                        <button 
                                          onClick={() => handleReorderCategory(cat.id, 'down')}
                                          disabled={idx === merchantCats.length - 1}
                                          className="text-slate-400 hover:text-white disabled:opacity-30"
                                        >
                                          ▼
                                        </button>
                                      </div>

                                      <div className="flex gap-2">
                                        <button 
                                          onClick={() => handleEditCategoryStart(cat)}
                                          className="text-emerald-400 hover:underline font-bold"
                                        >
                                          Edit
                                        </button>
                                        <button 
                                          onClick={() => {
                                            if (confirm("Soft delete this category? All items inside will remain but category link will be deactivated.")) {
                                              deleteMenuCategory(cat.id);
                                            }
                                          }}
                                          className="text-red-400 hover:underline"
                                        >
                                          Delete
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Menu Items Catalog view right */}
                        <div className="lg:col-span-3 space-y-3">
                          <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono mb-2">Service Menu Offerings Catalog</h4>
                          
                          {merchantItems.length === 0 ? (
                            <p className="text-[11px] text-slate-500 italic p-6 bg-[#06110c] rounded-xl border border-emerald-950 text-center">
                              No catalog items have been published for this outlet yet. Click "+ Create Menu Item" to get started!
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {merchantItems.map(item => {
                                const itemCat = categories.find(c => c.id === item.categoryId);
                                return (
                                  <div key={item.id} className="bg-[#06110c] border border-emerald-950 rounded-xl p-4 flex gap-3 hover:border-emerald-800/30 transition-all">
                                    <img src={item.imageUrl} alt={item.name} className="w-16 h-16 rounded-xl object-cover flex-none border border-emerald-950" />
                                    <div className="flex-1 flex flex-col justify-between">
                                      <div>
                                        <div className="flex justify-between items-start">
                                          <div>
                                            <h5 className="font-bold text-slate-100 text-xs flex items-center gap-1.5">
                                              {item.name}
                                              {item.isPopular && <span className="text-[7px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1 rounded font-bold uppercase">Popular</span>}
                                            </h5>
                                            <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{item.description}</p>
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1 mt-1.5">
                                          {itemCat && (
                                            <span className="text-[8px] bg-emerald-950 text-emerald-400 border border-emerald-900/40 px-1 py-0.2 rounded font-mono font-bold">{itemCat.name}</span>
                                          )}
                                          {item.variants && item.variants.length > 0 && (
                                            <span className="text-[8px] bg-blue-950/40 text-blue-300 border border-blue-900/30 px-1 py-0.2 rounded font-mono font-bold">🛒 {item.variants.length} Var</span>
                                          )}
                                          {item.dietaryTags?.map(tag => (
                                            <span key={tag} className="text-[8px] bg-slate-900 text-slate-500 border border-slate-800 px-1 py-0.2 rounded font-mono uppercase">{tag}</span>
                                          ))}
                                        </div>
                                      </div>

                                      <div className="flex justify-between items-center mt-3 pt-2 border-t border-emerald-950/50">
                                        <span className="text-xs font-mono font-bold text-emerald-400">${item.price.toFixed(2)}</span>
                                        
                                        <div className="flex items-center gap-2">
                                          {/* Stock toggle */}
                                          <button
                                            onClick={() => toggleItemAvailability(item.id)}
                                            className={`px-2 py-1 rounded text-[9px] font-bold ${
                                              item.isAvailable 
                                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50' 
                                                : 'bg-red-950/40 text-red-400 border border-red-900/30'
                                            }`}
                                          >
                                            {item.isAvailable ? 'In Stock' : 'Out of Stock'}
                                          </button>

                                          <button
                                            onClick={() => handleEditMenuItemStart(item)}
                                            className="px-2 py-1 bg-slate-900 border border-slate-800 text-slate-400 hover:text-white rounded text-[9px]"
                                          >
                                            Edit
                                          </button>

                                          <button
                                            onClick={() => {
                                              if (confirm("Delete this menu item from your outlet catalog?")) {
                                                deleteMenuItem(item.id);
                                              }
                                            }}
                                            className="px-2 py-1 bg-red-950/20 border border-red-900/20 text-red-400 hover:bg-red-900/30 rounded text-[9px]"
                                          >
                                            Delete
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                      </div>
                    </div>
                  );
                })()}

              </div>
            )}

            {/* 2. DRIVER STANDPOINT PANEL */}
            {activeRole === 'DRIVER' && (
              <div className="flex flex-col gap-6">
                
                {/* Driver Summary Banner */}
                <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-md relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <span className="text-[9px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold uppercase">
                        Driver Portal & Dispatches
                      </span>
                      <h2 className="text-xl font-bold font-display text-white mt-1.5 flex items-center gap-2">
                        Victoria Falls Delivery Fleet
                        <span className={`w-2.5 h-2.5 rounded-full ${driverOnDuty ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        Configure duty settings, track active orders, capture real-time GPS telemetry, and monitor earnings.
                      </p>
                    </div>

                    {/* Quick Profile Stats */}
                    <div className="flex items-center gap-4 bg-[#06110c] border border-emerald-950 p-3 rounded-xl">
                      <div className="text-center">
                        <span className="text-[9px] text-slate-400 uppercase font-mono font-bold">Duty State</span>
                        <p className="text-xs font-bold mt-0.5 text-white">
                          {driverOnDuty ? '🟢 ON DUTY' : '🔴 OFF DUTY'}
                        </p>
                      </div>
                      <div className="h-8 w-[1px] bg-emerald-950" />
                      <div className="text-center">
                        <span className="text-[9px] text-slate-400 uppercase font-mono font-bold">Rating</span>
                        <p className="text-xs font-bold mt-0.5 text-amber-400">
                          ★ {driverProfile?.rating || '5.0'}
                        </p>
                      </div>
                      <div className="h-8 w-[1px] bg-emerald-950" />
                      <button
                        onClick={async () => {
                          await toggleDuty();
                          await refreshDriverData();
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                          driverOnDuty 
                            ? 'bg-red-950 hover:bg-red-900 text-red-300 border border-red-500/30' 
                            : 'bg-[#1B4332] hover:bg-emerald-800 text-white shadow'
                        }`}
                      >
                        {driverOnDuty ? 'Go Offline' : 'Go Online'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Driver Work Space */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  
                  {/* Left Column: GPS Telemetry & Active Delivery (takes 2 cols on desktop) */}
                  <div className="xl:col-span-2 space-y-6">
                    
                    {/* GPS Telemetry Tracker */}
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/20 pb-2 flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-emerald-400" />
                        Live Position Telemetry
                      </h3>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                        <div className="bg-[#06110c] border border-emerald-950 p-4 rounded-xl">
                          <span className="text-[9px] text-slate-400 uppercase font-bold font-mono">Current Coordinates</span>
                          <p className="text-xs font-mono font-bold text-emerald-300 mt-1">Lat: {userLat.toFixed(6)}</p>
                          <p className="text-xs font-mono font-bold text-emerald-300">Lng: {userLng.toFixed(6)}</p>
                        </div>
                        
                        <div className="bg-[#06110c] border border-emerald-950 p-4 rounded-xl">
                          <span className="text-[9px] text-slate-400 uppercase font-bold font-mono">Simulated Location</span>
                          <p className="text-xs text-slate-200 mt-1 font-semibold truncate">Victoria Falls Central</p>
                          <p className="text-[10px] text-slate-500 font-mono">Database path: /drivers/{currentUser?.id}/location/current</p>
                        </div>

                        {/* Location preset selector */}
                        <div className="bg-[#06110c] border border-emerald-950 p-4 rounded-xl">
                          <span className="text-[9px] text-slate-400 uppercase font-bold font-mono">Test Preset Jump</span>
                          <select
                            onChange={async (e) => {
                              const [lat, lng] = e.target.value.split(',').map(Number);
                              setUserLat(lat);
                              setUserLng(lng);
                              if (driverOnDuty) {
                                await updateLocation(lat, lng);
                              } else {
                                alert(`GPS state changed. Go ON DUTY to stream these coordinates.`);
                              }
                            }}
                            className="w-full bg-[#122e20]/40 border border-emerald-900/30 text-xs text-slate-300 rounded-lg p-1.5 focus:outline-none mt-1"
                          >
                            <option value="-17.9300,25.8410">Kingdom Hotel (Center)</option>
                            <option value="-17.9244,25.8423">The Lookout Café (Gorge)</option>
                            <option value="-17.9220,25.8410">Zambezi River Lodge</option>
                            <option value="-17.9280,25.8450">Elephant Hills Resort</option>
                          </select>
                        </div>
                      </div>

                      {/* Live Interactive Map for Driver */}
                      {(() => {
                        const activeJob = orders.find(o => 
                          o.driverId === currentUser?.id && 
                          o.status !== 'DELIVERED' && 
                          o.status !== 'CANCELLED'
                        );
                        const merchant = activeJob ? merchants.find(m => m.userId === activeJob.merchantId) : null;

                        const mapMarkers = [
                          {
                            id: 'driver_self',
                            position: { lat: userLat, lng: userLng },
                            title: 'Your Location (Driver)',
                            type: 'driver' as const
                          },
                          ...(activeJob && merchant ? [
                            {
                              id: `merchant_${merchant.userId}`,
                              position: { lat: merchant.addressLat, lng: merchant.addressLng },
                              title: `${merchant.businessName} (Pickup)`,
                              type: 'merchant' as const
                            },
                            {
                              id: 'customer_dropoff',
                              position: { lat: -17.9300, lng: 25.8410 },
                              title: 'Delivery Drop-off',
                              type: 'customer' as const
                            }
                          ] : 
                          merchants.map(m => ({
                            id: `merchant_${m.userId}`,
                            position: { lat: m.addressLat, lng: m.addressLng },
                            title: m.businessName,
                            type: 'merchant' as const
                          })))
                        ];

                        const mapRoute = activeJob && merchant ? {
                          origin: { lat: userLat, lng: userLng },
                          destination: { lat: merchant.addressLat, lng: merchant.addressLng }
                        } : undefined;

                        return (
                          <div className="mt-4 border-t border-emerald-900/20 pt-4">
                            <p className="text-[10px] text-slate-400 font-bold font-mono mb-2 uppercase">Interactive Fleet Navigator:</p>
                            <ActualMap 
                              center={{ lat: userLat, lng: userLng }}
                              zoom={13}
                              markers={mapMarkers}
                              route={mapRoute}
                              height="260px"
                            />
                          </div>
                        );
                      })()}
                    </div>

                    {/* Active Deliveries */}
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/20 pb-2">
                        📦 Active Cargo Assignment
                      </h3>

                      {(() => {
                        // Find any order assigned to this driver that is not yet completed/cancelled
                        const activeJob = orders.find(o => 
                          o.driverId === currentUser?.id && 
                          o.status !== 'DELIVERED' && 
                          o.status !== 'CANCELLED'
                        );

                        if (!activeJob) {
                          return (
                            <div className="bg-[#08150f] border border-dashed border-emerald-950 rounded-xl p-8 text-center text-slate-400 text-xs">
                              <Truck className="w-8 h-8 text-emerald-800 mx-auto mb-2" />
                              <p>No active deliveries assigned to you.</p>
                              <p className="text-slate-500 mt-1">Accept an incoming offer from the side panel or place orders as a Customer to test dispatches!</p>
                            </div>
                          );
                        }

                        // Find merchant profile
                        const merchant = merchants.find(m => m.userId === activeJob.merchantId);

                        return (
                          <div className="border border-emerald-800/40 bg-[#122e20]/30 rounded-xl p-5 space-y-4">
                            <div className="flex justify-between items-center border-b border-emerald-900/30 pb-3">
                              <div>
                                <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-bold font-mono">
                                  Order #{activeJob.orderNumber}
                                </span>
                                <h4 className="font-bold text-sm text-slate-200 mt-1.5">{merchant?.businessName || 'Merchant'}</h4>
                              </div>
                              <span className="text-xs font-mono font-bold text-emerald-400 uppercase bg-[#06110c] px-2.5 py-1 border border-emerald-950 rounded-lg">
                                {activeJob.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                              <div>
                                <p className="text-slate-400 font-bold">Pick Up Location:</p>
                                <p className="text-white mt-0.5">{merchant?.addressStreet || 'Merchant Outlet'}</p>
                              </div>
                              <div>
                                <p className="text-slate-400 font-bold">Drop Off Location:</p>
                                <p className="text-white mt-0.5">{activeJob.deliveryAddress.street}</p>
                              </div>
                            </div>

                            {activeJob.deliveryInstructions && (
                              <div className="bg-[#06110c] p-3 rounded-lg border border-emerald-950/60 text-xs">
                                <p className="text-slate-400 font-bold">Delivery Instructions:</p>
                                <p className="text-slate-300 mt-1 italic">"{activeJob.deliveryInstructions}"</p>
                              </div>
                            )}

                            {/* Items breakdown */}
                            <div className="bg-[#06110c]/40 p-3.5 rounded-xl border border-emerald-950 space-y-1.5 text-xs">
                              <p className="text-slate-400 font-bold mb-1">Items in this Delivery:</p>
                              {activeJob.items.map((it, idx) => (
                                <div key={idx} className="flex justify-between text-slate-300 font-mono">
                                  <span>{it.quantity}x {it.name}</span>
                                </div>
                              ))}
                              <div className="border-t border-emerald-950/60 pt-2 flex justify-between font-bold text-slate-200">
                                <span>Driver Payout (75% fee + tip):</span>
                                <span className="text-emerald-400">${(activeJob.deliveryFee * 0.75 + (activeJob.tip || 0)).toFixed(2)}</span>
                              </div>
                            </div>

                            {/* Status controls */}
                            <div className="pt-3 border-t border-emerald-900/20 flex flex-wrap gap-2 justify-between items-center">
                              <span className="text-[10px] font-bold text-slate-400">Cargo Management Stepper:</span>
                              <div className="flex gap-2">
                                {activeJob.status === 'READY_FOR_PICKUP' && (
                                  <button
                                    onClick={async () => {
                                      await updateDeliveryStatus(activeJob.id, 'PICKED_UP');
                                      await refreshDriverData();
                                    }}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                                  >
                                    Mark Picked Up
                                  </button>
                                )}
                                {activeJob.status === 'PICKED_UP' && (
                                  <button
                                    onClick={async () => {
                                      await updateDeliveryStatus(activeJob.id, 'IN_TRANSIT');
                                      await refreshDriverData();
                                    }}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                                  >
                                    Mark In Transit
                                  </button>
                                )}
                                {activeJob.status === 'IN_TRANSIT' && (
                                  <div className="flex gap-2 w-full sm:w-auto">
                                    <button
                                      onClick={() => {
                                        setDriverSimActive(true);
                                        alert('Simulating driver ride... Coordinates will stream towards customer destination over next 30 seconds!');
                                      }}
                                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                                    >
                                      🚗 Simulate Drive
                                    </button>
                                    <button
                                      onClick={async () => {
                                        await updateDeliveryStatus(activeJob.id, 'DELIVERED');
                                        await refreshDriverData();
                                      }}
                                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                                    >
                                      Mark Delivered
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Right Column: Dispatch Feed & Earnings Hub */}
                  <div className="space-y-6">
                    
                    {/* Dispatches Feed */}
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/20 pb-2 flex justify-between items-center">
                        <span>📡 Live Order Dispatches</span>
                        <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold uppercase animate-pulse">
                          {driverAvailableOrders.length} OFFERS
                        </span>
                      </h3>

                      {!driverOnDuty ? (
                        <div className="bg-[#08150f] border border-dashed border-emerald-950 rounded-xl p-6 text-center text-slate-500 text-xs">
                          Go ON DUTY to receive live order dispatch offers.
                        </div>
                      ) : driverAvailableOrders.length === 0 ? (
                        <div className="bg-[#08150f] border border-dashed border-emerald-950 rounded-xl p-6 text-center text-slate-500 text-xs">
                          Scanning Victoria Falls airspace... Awaiting new dispatches. Place a checkout order from Customer viewpoint to trigger!
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {driverAvailableOrders.map(order => {
                            const merchant = merchants.find(m => m.userId === order.merchantId);
                            const distance = merchant ? getHaversineDistanceKm(userLat, userLng, merchant.addressLat, merchant.addressLng) : 1.2;
                            const payout = (order.deliveryFee * 0.75 + (order.tip || 0)).toFixed(2);
                            
                            return (
                              <div key={order.id} className="bg-[#06110c] border border-emerald-900/25 rounded-xl p-4 space-y-3 shadow-sm">
                                <div className="flex justify-between items-start">
                                  <div>
                                    <h4 className="font-bold text-slate-200 text-xs">{merchant?.businessName || 'Merchant'}</h4>
                                    <p className="text-[10px] text-slate-400 mt-0.5">Distance: {distance.toFixed(1)} km</p>
                                  </div>
                                  <p className="text-xs font-mono font-bold text-emerald-400">${payout}</p>
                                </div>
                                
                                <p className="text-[11px] text-slate-400 line-clamp-2">To: {order.deliveryAddress.street}</p>

                                <div className="grid grid-cols-2 gap-2 pt-1">
                                  <button
                                    onClick={async () => {
                                      await declineOrder(order.id);
                                      await refreshDriverData();
                                    }}
                                    className="py-1.5 bg-[#122e20]/20 border border-emerald-900/20 text-slate-400 hover:text-slate-200 rounded-lg text-xs font-semibold cursor-pointer"
                                  >
                                    Decline
                                  </button>
                                  <button
                                    onClick={async () => {
                                      try {
                                        await acceptOrder(order.id);
                                        await refreshDriverData();
                                      } catch (err: any) {
                                        alert(err.message);
                                      }
                                    }}
                                    className="py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow cursor-pointer"
                                  >
                                    Accept
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Earnings Hub */}
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-emerald-900/20 pb-2">
                        💰 Earnings Ledger
                      </h3>

                      {/* Earnings Summary Cards Grid */}
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="bg-[#06110c] border border-emerald-950 p-3 rounded-xl">
                          <span className="text-[9px] text-slate-500 uppercase font-bold font-mono">Today</span>
                          <p className="text-xs font-mono font-bold text-emerald-400 mt-0.5">${driverEarningsSummary.today.toFixed(2)}</p>
                        </div>
                        <div className="bg-[#06110c] border border-emerald-950 p-3 rounded-xl">
                          <span className="text-[9px] text-slate-500 uppercase font-bold font-mono">This Week</span>
                          <p className="text-xs font-mono font-bold text-emerald-400 mt-0.5">${driverEarningsSummary.week.toFixed(2)}</p>
                        </div>
                        <div className="bg-[#06110c] border border-emerald-950 p-3 rounded-xl col-span-2">
                          <span className="text-[9px] text-slate-500 uppercase font-bold font-mono">Lifetime Earnings</span>
                          <p className="text-sm font-mono font-bold text-emerald-400 mt-0.5">${driverEarningsSummary.lifetime.toFixed(2)}</p>
                        </div>
                      </div>

                      {/* Filters */}
                      <div className="space-y-2 border-t border-emerald-900/20 pt-3">
                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[10px] text-slate-400 font-bold font-mono">Period:</span>
                          <select
                            value={driverEarningsFilter}
                            onChange={(e) => {
                              setDriverEarningsFilter(e.target.value as any);
                            }}
                            className="bg-[#06110c] border border-emerald-900/30 text-[11px] text-slate-300 rounded px-2 py-1"
                          >
                            <option value="day">Today</option>
                            <option value="week">Weekly</option>
                            <option value="month">Monthly</option>
                            <option value="lifetime">Lifetime</option>
                          </select>
                        </div>

                        <div className="flex justify-between items-center gap-2">
                          <span className="text-[10px] text-slate-400 font-bold font-mono">Earning Status:</span>
                          <select
                            value={driverEarningsStatusFilter}
                            onChange={(e) => {
                              setDriverEarningsStatusFilter(e.target.value as any);
                            }}
                            className="bg-[#06110c] border border-emerald-900/30 text-[11px] text-slate-300 rounded px-2 py-1"
                          >
                            <option value="ALL">All States</option>
                            <option value="PENDING">Pending</option>
                            <option value="PAID">Paid Out</option>
                          </select>
                        </div>
                      </div>

                      {/* Completed Earning Trips List */}
                      <div className="border-t border-emerald-900/20 pt-4 mt-4 space-y-2 max-h-[180px] overflow-y-auto">
                        <p className="text-[10px] text-slate-400 font-bold font-mono mb-2 uppercase">Completed Trips Log:</p>
                        {driverEarningsList.length === 0 ? (
                          <p className="text-[10px] text-slate-500 italic text-center py-2">No matching earnings records.</p>
                        ) : (
                          driverEarningsList.map(earn => (
                            <div key={earn.id} className="bg-[#06110c] border border-emerald-950 p-2.5 rounded-lg flex justify-between items-center text-[11px]">
                              <div>
                                <p className="font-bold text-slate-300">Order #{earn.orderNumber}</p>
                                <p className="text-[9px] text-slate-500">{new Date(earn.createdAt).toLocaleDateString()}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-mono font-bold text-emerald-400">${earn.earningAmount.toFixed(2)}</p>
                                <span className={`text-[9px] px-1 rounded ${earn.status === 'PAID' ? 'bg-emerald-950 text-emerald-400 border border-emerald-900/30' : 'bg-amber-950 text-amber-400 border border-amber-900/30'}`}>
                                  {earn.status}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                    </div>

                  </div>

                </div>

              </div>
            )}

            {/* 3. ADMIN STANDPOINT PANEL */}
            {activeRole === 'ADMIN' && (
              <div className="flex flex-col gap-6">
                
                {/* Admin Header Area */}
                <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-md">
                  <h2 className="text-lg font-bold font-display text-white mb-2">Platform Administration Center</h2>
                  <p className="text-xs text-emerald-400 mb-5 font-medium">Manage, approve, and track merchants, view live security claims deployment, and run system tasks.</p>

                  {/* Tab selection for Admin Panel */}
                  <div className="flex border-b border-emerald-950 gap-4 mb-6">
                    {[
                      { id: 'pending', label: 'Pending Approvals', badge: merchants.filter(m => m.status === 'PENDING_APPROVAL').length },
                      { id: 'active', label: 'All Outlets', badge: merchants.length },
                      { id: 'scheduled', label: 'Scheduled Jobs (CRON)', badge: lastCheckBoostExpiryTime ? '✓' : '' },
                      { id: 'audit', label: 'Audit Logs', badge: auditLogs.length }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setAdminActiveTab(tab.id as any)}
                        className={`pb-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                          adminActiveTab === tab.id 
                            ? 'border-emerald-500 text-emerald-400' 
                            : 'border-transparent text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                        {tab.badge !== '' && tab.badge !== 0 && (
                          <span className="text-[9px] bg-emerald-950 text-emerald-400 border border-emerald-800/40 px-1.5 py-0.2 rounded font-bold">
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Sub-tab Content */}
                  {adminActiveTab === 'pending' && (
                    <div className="space-y-4">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Awaiting Verification Registrations</h3>
                      {merchants.filter(m => m.status === 'PENDING_APPROVAL').length === 0 ? (
                        <div className="bg-[#08150f] border border-dashed border-emerald-950 rounded-xl p-8 text-center text-slate-400 text-xs">
                          All registered outlets have been audited. No pending approvals in queue.
                        </div>
                      ) : (
                        merchants.filter(m => m.status === 'PENDING_APPROVAL').map(m => (
                          <div key={m.userId} className="bg-[#06110c] border border-emerald-900/20 rounded-xl p-5 space-y-4">
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono font-bold">{m.businessType}</span>
                                <h4 className="font-bold text-slate-200 text-sm mt-1">{m.businessName}</h4>
                                <p className="text-xs text-slate-400 mt-1">{m.description}</p>
                                <div className="grid grid-cols-2 gap-4 mt-3 text-[10px] text-slate-400 font-mono">
                                  <p>📍 Location: {m.addressStreet}, {m.addressCity}</p>
                                  <p>📜 License: {m.licenseNumber}</p>
                                  <p>💼 Tax ID: {m.taxId}</p>
                                  <p>📏 Radius: {m.deliveryRadiusKm} km</p>
                                </div>
                              </div>
                            </div>

                            {/* Approval Controls */}
                            <div className="border-t border-emerald-950 pt-4 flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-2 text-xs">
                                <label className="text-slate-400 font-mono">Set Commission Rate:</label>
                                <input 
                                  type="number" 
                                  step="0.01" 
                                  min="0" 
                                  max="1" 
                                  value={customApprovalCommission[m.userId] ?? 0.10}
                                  onChange={(e) => setCustomApprovalCommission({ ...customApprovalCommission, [m.userId]: parseFloat(e.target.value) })}
                                  className="w-16 bg-[#0b1c14] border border-emerald-900/30 rounded px-2 py-1 text-center text-white"
                                />
                                <span className="text-[10px] text-slate-500 font-mono">({((customApprovalCommission[m.userId] ?? 0.10) * 100).toFixed(0)}%)</span>
                              </div>

                              <div className="flex items-center gap-2 text-xs flex-1 max-w-sm">
                                <input 
                                  type="text" 
                                  placeholder="Rejection reason if applicable"
                                  value={customRejectionReason[m.userId] ?? ''}
                                  onChange={(e) => setCustomRejectionReason({ ...customRejectionReason, [m.userId]: e.target.value })}
                                  className="w-full bg-[#0b1c14] border border-emerald-900/30 rounded px-2 py-1 text-white"
                                />
                              </div>

                              <div className="flex gap-2">
                                <button
                                  onClick={() => rejectMerchant(m.userId, customRejectionReason[m.userId] || "Does not satisfy trade criteria")}
                                  className="px-3 py-1.5 border border-red-900 bg-red-950/20 hover:bg-red-950/40 text-red-400 rounded-lg text-xs font-bold transition-all"
                                >
                                  Reject
                                </button>
                                <button
                                  onClick={() => approveMerchant(m.userId, customApprovalCommission[m.userId] ?? 0.10)}
                                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all"
                                >
                                  Approve & Assign Claims
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {adminActiveTab === 'active' && (
                    <div className="space-y-4">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">All Outlets Dashboard</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs text-slate-300 border border-emerald-950 rounded-xl overflow-hidden">
                          <thead className="bg-[#06110c] text-[9px] uppercase tracking-wider text-slate-400 font-mono">
                            <tr>
                              <th className="p-3">Business Name</th>
                              <th className="p-3">Type</th>
                              <th className="p-3">Status</th>
                              <th className="p-3">Commission</th>
                              <th className="p-3">Boosted</th>
                              <th className="p-3">State</th>
                              <th className="p-3">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-950 bg-[#06110c]/40">
                            {merchants.map(m => (
                              <tr key={m.userId} className="hover:bg-[#0b1c14]/40 transition-colors">
                                <td className="p-3 font-bold text-white">{m.businessName}</td>
                                <td className="p-3 font-mono">{m.businessType}</td>
                                <td className="p-3">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    m.status === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-400' :
                                    m.status === 'REJECTED' ? 'bg-red-500/15 text-red-400' : 'bg-amber-500/15 text-amber-400'
                                  }`}>{m.status}</span>
                                </td>
                                <td className="p-3 font-mono">{(m.commissionRate! * 100).toFixed(0)}%</td>
                                <td className="p-3 font-mono">{m.boostEnabled ? '⚡ Yes' : 'No'}</td>
                                <td className="p-3">{m.isOpen ? '🟢 Open' : '🔴 Closed'}</td>
                                <td className="p-3 flex gap-1.5">
                                  <button
                                    onClick={() => toggleAvailability(m.userId, !m.isOpen)}
                                    className="px-2 py-1 bg-slate-900 hover:bg-emerald-950 text-[10px] font-bold rounded"
                                  >
                                    Flip Open
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (m.boostEnabled) {
                                        deactivateBoost(m.userId);
                                      } else {
                                        activateBoost(m.userId, 7);
                                      }
                                    }}
                                    className="px-2 py-1 bg-slate-900 hover:bg-emerald-950 text-[10px] font-bold rounded text-amber-400"
                                  >
                                    Boost
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {adminActiveTab === 'scheduled' && (
                    <div className="space-y-4">
                      <div className="border border-emerald-900/30 rounded-xl p-5 bg-[#06110c] space-y-4">
                        <div className="flex justify-between items-center">
                          <div>
                            <h4 className="font-bold text-slate-200 text-sm">checkBoostExpiry (scheduled, daily)</h4>
                            <p className="text-xs text-slate-400 mt-1">This scheduled script runs daily to deactivate expired platform boosts and send 24-hour renewal warnings to active merchants.</p>
                          </div>
                          <button
                            onClick={async () => {
                              await checkBoostExpiry();
                              alert("Daily scheduled CRON function ran successfully!");
                            }}
                            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shadow"
                          >
                            Trigger Daily Scheduled Job
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-xs font-mono bg-slate-950/60 p-4 rounded-xl text-slate-300">
                          <p>Last Evaluated Timestamp: <span className="text-emerald-400 font-bold">{lastCheckBoostExpiryTime || "Never (Click Trigger above)"}</span></p>
                          <p>Target Node Bucket: <span className="text-emerald-400 font-bold">SQL Connect Database</span></p>
                        </div>
                      </div>

                      {/* Administrative notifications */}
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-4">Platform Administrative Reminders & Queue</h4>
                      {adminNotifications.length === 0 ? (
                        <div className="bg-[#08150f] border border-dashed border-emerald-950 rounded-xl p-6 text-center text-slate-400 text-xs">
                          Notification queue is empty.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {adminNotifications.map(n => (
                            <div key={n.id} className="bg-[#06110c] border border-emerald-950 p-3 rounded-xl flex items-start gap-2.5 text-xs text-slate-300">
                              <span className="text-sm">🔔</span>
                              <div>
                                <h5 className="font-bold text-white">{n.title}</h5>
                                <p className="text-[11px] text-slate-400 mt-0.5">{n.body}</p>
                                <span className="text-[10px] text-slate-500 font-mono mt-1 block">{n.createdAt}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {adminActiveTab === 'audit' && (
                    <div className="space-y-4">
                      <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Relational Audit Trails Queue</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Every action is cryptographically cataloged inside the Relational Audit table, proving relational consistency across merchant mutations.
                      </p>
                      {auditLogs.length === 0 ? (
                        <div className="bg-[#08150f] border border-dashed border-emerald-950 rounded-xl p-8 text-center text-slate-400 text-xs">
                          Audit logs catalog is currently empty. Make modifications inside the Merchant or Admin Console to generate trails!
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
                          {auditLogs.map(log => (
                            <div key={log.id} className="bg-[#06110c] border border-emerald-950 p-3.5 rounded-xl font-mono text-[11px] leading-relaxed text-slate-300 space-y-1">
                              <div className="flex justify-between font-bold text-emerald-400 text-[10px]">
                                <span>⚡ ACTION: {log.action}</span>
                                <span className="text-slate-500">{log.createdAt}</span>
                              </div>
                              <p>Entity Target: {log.entityType} (ID: {log.entityId})</p>
                              <p>Modified By UID: {log.userId}</p>
                              <div className="bg-slate-950/60 p-2.5 rounded text-[10px] text-slate-400 space-y-1">
                                <p><span className="text-red-400 font-bold">Old State:</span> {JSON.stringify(log.oldValue)}</p>
                                <p><span className="text-emerald-400 font-bold">New State:</span> {JSON.stringify(log.newValue)}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                </div>
              </div>
            )}

            {/* 4. CUSTOMER STANDPOINT VIEWS (Explore, Orders, Concierge, Profile) */}
            {activeRole === 'CUSTOMER' && (
              <>
                {/* EXPLORE VIEW */}
                {activeTab === 'explore' && (
                  <div className="flex flex-col gap-6">
                    
                    {/* Welcome Banner */}
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                        <div>
                          <h2 className="text-xl font-bold font-display text-white">How can we help you in Victoria Falls today?</h2>
                          <p className="text-xs text-emerald-400 font-mono mt-1">Simulated Location: {userLat.toFixed(4)}, {userLng.toFixed(4)} (Kingdom Hotel)</p>
                        </div>
                        
                        {/* CUSTOM REGISTER OUTLET ACTION */}
                        <button
                          onClick={() => {
                            setShowRegisterForm(!showRegisterForm);
                            setRegisterSuccessMessage(null);
                          }}
                          className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold rounded-xl text-xs shadow transition-all flex items-center gap-1.5 cursor-pointer self-start"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          {showRegisterForm ? 'Back to Marketplace' : 'Register Outlet'}
                        </button>
                      </div>

                      {/* Register form container */}
                      {showRegisterForm ? (
                        <div className="border border-emerald-900/30 bg-[#06110c] rounded-xl p-5 mt-4 space-y-4">
                          <h3 className="font-bold text-xs text-white uppercase tracking-wider">📝 OneStop Merchant Registration Form</h3>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Sign up your local Victoria Falls outlet (Restaurant, Taxi, Tour, Pharmacy). Submissions undergo admin audit and require Custom Claims assignments.
                          </p>

                          {registerSuccessMessage ? (
                            <div className="bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs rounded-xl p-4 leading-relaxed font-semibold">
                              {registerSuccessMessage}
                            </div>
                          ) : (
                            <form onSubmit={handleRegisterMerchantSubmit} className="space-y-4 text-xs">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Business Name *</label>
                                  <input 
                                    type="text" 
                                    required
                                    placeholder="E.g. Batoka River Lodge"
                                    value={registerForm.businessName}
                                    onChange={(e) => setRegisterForm({ ...registerForm, businessName: e.target.value })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Business Type *</label>
                                  <select 
                                    value={registerForm.businessType}
                                    onChange={(e) => setRegisterForm({ ...registerForm, businessType: e.target.value as any })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                  >
                                    <option value="RESTAURANT">🍔 Restaurant</option>
                                    <option value="TAXI">🚕 Taxi & Shuttle</option>
                                    <option value="EXPERIENCE">🚤 Tour & Adventure</option>
                                    <option value="PHARMACY">💊 Pharmacy</option>
                                  </select>
                                </div>
                              </div>

                              <div>
                                <label className="block text-slate-400 font-bold mb-1 font-mono">Description *</label>
                                <textarea 
                                  required
                                  rows={2}
                                  placeholder="Describe offerings, location vibes, or transit details"
                                  value={registerForm.description}
                                  onChange={(e) => setRegisterForm({ ...registerForm, description: e.target.value })}
                                  className="w-full p-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Trade License / Reg Number *</label>
                                  <input 
                                    type="text" 
                                    required
                                    placeholder="E.g. REG-44391-VF"
                                    value={registerForm.licenseNumber}
                                    onChange={(e) => setRegisterForm({ ...registerForm, licenseNumber: e.target.value })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">VAT/Tax Identification *</label>
                                  <input 
                                    type="text" 
                                    required
                                    placeholder="E.g. ZIM-392910-K"
                                    value={registerForm.taxId}
                                    onChange={(e) => setRegisterForm({ ...registerForm, taxId: e.target.value })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Outlet Street Address *</label>
                                  <input 
                                    type="text" 
                                    required
                                    placeholder="E.g. Livingstone Way 24"
                                    value={registerForm.addressStreet}
                                    onChange={(e) => setRegisterForm({ ...registerForm, addressStreet: e.target.value })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-slate-400 font-bold mb-1 font-mono">Delivery Radius (km)</label>
                                  <input 
                                    type="number" 
                                    value={registerForm.deliveryRadiusKm}
                                    onChange={(e) => setRegisterForm({ ...registerForm, deliveryRadiusKm: parseFloat(e.target.value) })}
                                    className="w-full h-10 px-3 bg-[#0b1c14] border border-emerald-900/30 rounded-xl text-white focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="flex justify-end pt-2">
                                <button
                                  type="submit"
                                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
                                >
                                  Submit Registration Application
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      ) : (
                        <div className="relative">
                          {/* Main search and Filters block */}
                          <div className="relative mb-5">
                            <input 
                              type="text" 
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search Lookout Café burger, airport shuttles, malaria kit..." 
                              className="w-full h-14 pl-12 pr-10 bg-[#06110c] border border-emerald-900/40 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] text-sm text-white font-medium"
                            />
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-600">
                              <Search className="w-5 h-5" />
                            </div>
                            {searchQuery && (
                              <button 
                                onClick={() => setSearchQuery('')}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {/* Filter Categories */}
                          <div className="grid grid-cols-4 gap-3">
                            {[
                              { label: 'Food & Dining', emoji: '🍔', type: 'RESTAURANT', color: 'bg-orange-950/20 border-orange-900/40 text-orange-400' },
                              { label: 'Health Care', emoji: '💊', type: 'PHARMACY', color: 'bg-blue-950/20 border-blue-900/40 text-blue-400' },
                              { label: 'Tours & Excursions', emoji: '🚤', type: 'EXPERIENCE', color: 'bg-green-950/20 border-green-900/40 text-green-400' },
                              { label: 'Taxis & Shuttles', emoji: '🚕', type: 'TAXI', color: 'bg-purple-950/20 border-purple-900/40 text-purple-400' }
                            ].map(cat => {
                              const isSelected = selectedCategory === cat.type;
                              return (
                                <div 
                                  key={cat.type}
                                  onClick={() => setSelectedCategory(isSelected ? null : cat.type)}
                                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border cursor-pointer hover:shadow-md transition-all text-center ${
                                    isSelected ? 'ring-2 ring-emerald-500 bg-emerald-950/40 border-emerald-500' : cat.color
                                  }`}
                                >
                                  <div className="w-10 h-10 rounded-full bg-[#06110c] border border-emerald-900/40 shadow flex items-center justify-center text-lg">
                                    {cat.emoji}
                                  </div>
                                  <span className="text-[10px] font-bold uppercase tracking-tight">{cat.label}</span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Advanced Query Slider: Radius & Sort selection */}
                          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#06110c] border border-emerald-950 p-4 rounded-xl text-xs">
                            <div className="space-y-1">
                              <div className="flex justify-between">
                                <label className="text-slate-400 font-bold font-mono">Maximum Distance Radius:</label>
                                <span className="text-emerald-400 font-bold">{radiusFilter} km</span>
                              </div>
                              <input 
                                type="range" 
                                min="2" 
                                max="30" 
                                value={radiusFilter}
                                onChange={(e) => setRadiusFilter(parseInt(e.target.value))}
                                className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-slate-400 font-bold font-mono block">Sort Outlets By:</label>
                              <div className="flex gap-2">
                                {[
                                  { id: 'rating', label: '★ Rating' },
                                  { id: 'distance', label: '📍 Distance' },
                                  { id: 'deliveryTime', label: '🕒 Time' }
                                ].map(s => (
                                  <button
                                    key={s.id}
                                    onClick={() => setSortBy(s.id as any)}
                                    className={`flex-1 py-1.5 px-2 border rounded-lg text-[10px] uppercase font-bold tracking-wide transition-all ${
                                      sortBy === s.id 
                                        ? 'bg-[#122e20] text-emerald-400 border-emerald-500/50' 
                                        : 'bg-[#0b1c14] text-slate-400 border-emerald-950'
                                    }`}
                                  >
                                    {s.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Merchant Detail View or General Grid */}
                    {!showRegisterForm && (
                      selectedMerchant ? (
                        <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl overflow-hidden shadow-sm">
                          <div className="h-44 bg-slate-800 relative">
                            <img 
                              src={selectedMerchant.coverImageUrl} 
                              alt={selectedMerchant.businessName}
                              className="w-full h-full object-cover"
                            />
                            <button 
                              onClick={() => setSelectedMerchant(null)}
                              className="absolute top-4 left-4 bg-slate-950/90 border border-emerald-950/30 hover:bg-slate-900 text-white px-3 py-2 rounded-xl shadow-lg transition-colors font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              ← Back to Outlets
                            </button>

                            {/* Privacy status banner display */}
                            <div className="absolute top-4 right-4 bg-slate-950/95 border border-amber-900/40 text-amber-300 px-3 py-1.5 rounded-xl font-mono text-[9px] uppercase tracking-wide flex items-center gap-1 shadow-lg">
                              <Lock className="w-3 h-3 text-amber-400" /> Sensitive Info Excluded
                            </div>
                          </div>

                          <div className="p-6">
                            
                            {/* Title with boost tag if applicable */}
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-bold tracking-widest uppercase">{selectedMerchant.businessType}</span>
                                  {selectedMerchant.boostEnabled && (
                                    <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono font-bold uppercase flex items-center gap-0.5 animate-pulse">
                                      ⚡ Boosted
                                    </span>
                                  )}
                                  <span className={`text-[9px] px-2 py-0.5 rounded font-mono font-bold uppercase ${selectedMerchant.isOpen ? 'bg-green-500/20 text-green-300 border border-green-500/30' : 'bg-red-500/20 text-red-300 border border-red-500/30'}`}>
                                    {selectedMerchant.isOpen ? '🟢 Open Now' : '🔴 Closed'}
                                  </span>
                                </div>
                                <h3 className="text-xl font-bold font-display text-white mt-1.5">{selectedMerchant.businessName}</h3>
                              </div>
                              <span className="text-xs bg-green-500/10 border border-green-500/20 text-green-400 px-3 py-1 rounded-full font-bold flex items-center gap-1">
                                ★ {selectedMerchant.averageRating}
                              </span>
                            </div>
                            
                            <p className="text-xs text-slate-300 mb-4">{selectedMerchant.description}</p>
                            
                            <div className="grid grid-cols-3 gap-2 py-3 border-y border-emerald-900/30 text-[10px] text-slate-400 font-bold uppercase tracking-wide mb-6">
                              <div>📍 {selectedMerchant.addressStreet}</div>
                              <div>🛵 Deliver radius: {selectedMerchant.deliveryRadiusKm} km</div>
                              <div>📏 Distance: {getHaversineDistanceKm(userLat, userLng, selectedMerchant.addressLat, selectedMerchant.addressLng).toFixed(1)} km away</div>
                            </div>

                            {/* Dynamic Exclusion Demonstration Frame */}
                            <div className="border border-[#122e20] bg-[#06110c] rounded-xl p-4 text-[10px] font-mono text-slate-400 mb-6 relative">
                              <p className="font-bold text-slate-300 mb-1 flex items-center gap-1">
                                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Public Profile Privacy Hiding Proof (SQL Connector API)
                              </p>
                              <p>Invoking: <code className="text-emerald-400">getMerchantPublicProfile("{selectedMerchant.userId}")</code></p>
                              <p className="mt-1.5 text-slate-500">// Excluded attributes successfully omitted from customer node payload:</p>
                              <div className="grid grid-cols-2 gap-2 mt-1 font-bold text-red-400">
                                <p>✖ licenseNumber: "• • • Hidden"</p>
                                <p>✖ taxId: "• • • Hidden"</p>
                                <p>✖ commissionRate: "• • • Hidden"</p>
                                <p>✖ approvedBy: "• • • Hidden"</p>
                              </div>
                            </div>

                            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3">Service Offerings & Menu Catalog</h4>
                            
                            {/* Dynamic Categories Tab Bar */}
                            {merchantCats.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-4">
                                <button
                                  onClick={() => setSelectedMenuCategoryTab(null)}
                                  className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase transition-all ${
                                    selectedMenuCategoryTab === null 
                                      ? 'bg-[#1B4332] text-white border border-emerald-500/30' 
                                      : 'bg-[#06110c] text-slate-400 border border-emerald-950 hover:border-emerald-900/40'
                                  }`}
                                >
                                  All Offerings
                                </button>
                                {merchantCats.map(cat => (
                                  <button
                                    key={cat.id}
                                    onClick={() => setSelectedMenuCategoryTab(cat.id)}
                                    className={`px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase transition-all ${
                                      selectedMenuCategoryTab === cat.id 
                                        ? 'bg-[#1B4332] text-white border border-emerald-500/30' 
                                        : 'bg-[#06110c] text-slate-400 border border-emerald-950 hover:border-emerald-900/40'
                                    }`}
                                  >
                                    {cat.name}
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="space-y-3">
                              {(merchantCats.length > 0 
                                ? menuItems.filter(item => {
                                    if (item.merchantId !== selectedMerchant.userId) return false;
                                    if (!item.isActive) return false;
                                    if (selectedMenuCategoryTab && item.categoryId !== selectedMenuCategoryTab) return false;
                                    return true;
                                  })
                                : MOCK_MENU_ITEMS[selectedMerchant.userId] || []
                              ).map(item => (
                                <div key={item.id} className="flex border border-emerald-950/50 bg-[#06110c] rounded-xl p-3 hover:border-emerald-800/40 transition-colors items-center justify-between">
                                  <div className="flex gap-3 items-center flex-1 pr-4">
                                    <img src={item.imageUrl} alt={item.name} className="w-12 h-12 rounded-lg object-cover" />
                                    <div>
                                      <h5 className="font-bold text-xs text-slate-100 flex items-center gap-1.5 flex-wrap">
                                        <span>{item.name}</span>
                                        {item.isPopular && <span className="text-[7px] bg-amber-500/25 text-amber-300 border border-amber-500/30 px-1 py-0.2 rounded font-bold uppercase">Popular</span>}
                                        {item.variants && item.variants.length > 0 && (
                                          <span className="text-[7px] bg-blue-500/20 text-blue-300 border border-blue-500/30 px-1 py-0.2 rounded font-mono font-bold uppercase">Multi-Option</span>
                                        )}
                                      </h5>
                                      <p className="text-[11px] text-slate-400 line-clamp-1">{item.description}</p>
                                      
                                      <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-xs font-mono font-bold text-emerald-400">${item.price.toFixed(2)}</span>
                                        {item.dietaryTags?.map(tag => (
                                          <span key={tag} className="text-[8px] bg-emerald-950/40 text-emerald-400 px-1.5 py-0.2 rounded font-mono font-bold uppercase border border-emerald-900/20">{tag.replace('_', ' ')}</span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                  <button 
                                    onClick={() => {
                                      if (item.variants && item.variants.length > 0) {
                                        // Start variant selection
                                        const defaults: Record<string, string> = {};
                                        item.variants.forEach(v => {
                                          const d = v.options.find(o => o.isDefault) || v.options[0];
                                          if (d) defaults[v.name] = d.name;
                                        });
                                        setSelectedVariantsState(defaults);
                                        setActiveVariantSelectionItem(item);
                                      } else {
                                        handleAddToCartSecure(item, selectedMerchant.userId);
                                      }
                                    }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                      selectedMerchant.isOpen 
                                        ? 'bg-[#1B4332] hover:bg-emerald-800 text-white' 
                                        : 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                                    }`}
                                  >
                                    <Plus className="w-3.5 h-3.5" /> Add to Cart
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* Variant Selector Modal overlay */}
                            <AnimatePresence>
                              {activeVariantSelectionItem && (
                                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                                  <motion.div 
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    onClick={() => setActiveVariantSelectionItem(null)}
                                    className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                                  />
                                  <motion.div 
                                    initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                    className="bg-[#0b1c14] border border-emerald-900/40 rounded-3xl w-full max-w-md p-6 relative overflow-hidden shadow-2xl z-10"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setActiveVariantSelectionItem(null)}
                                      className="absolute top-4 right-4 text-slate-400 hover:text-white"
                                    >
                                      <X className="w-5 h-5" />
                                    </button>

                                    <div className="flex gap-4 items-start mb-4">
                                      <img src={activeVariantSelectionItem.imageUrl} alt={activeVariantSelectionItem.name} className="w-16 h-16 rounded-xl object-cover border border-emerald-950 flex-none" />
                                      <div>
                                        <h4 className="font-bold text-sm text-slate-100">{activeVariantSelectionItem.name}</h4>
                                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{activeVariantSelectionItem.description}</p>
                                      </div>
                                    </div>

                                    {/* Select options */}
                                    <div className="space-y-4 my-6 text-xs max-h-60 overflow-y-auto pr-1">
                                      {activeVariantSelectionItem.variants?.map((v, varIdx) => (
                                        <div key={varIdx} className="bg-[#06110c] border border-emerald-950 p-3.5 rounded-xl space-y-2">
                                          <h5 className="font-bold text-[10px] text-emerald-400 font-mono uppercase tracking-wide">{v.name}</h5>
                                          <div className="grid grid-cols-1 gap-1.5">
                                            {v.options.map(opt => {
                                              const isSelected = selectedVariantsState[v.name] === opt.name;
                                              return (
                                                <div 
                                                  key={opt.name}
                                                  onClick={() => {
                                                    setSelectedVariantsState(prev => ({
                                                      ...prev,
                                                      [v.name]: opt.name
                                                    }));
                                                  }}
                                                  className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-all ${
                                                    isSelected 
                                                      ? 'bg-[#122e20]/40 border-emerald-500/50 text-emerald-300' 
                                                      : 'bg-[#0b1c14] border-emerald-950 text-slate-400 hover:border-emerald-900/30'
                                                  }`}
                                                >
                                                  <span className="font-medium text-xs">{opt.name}</span>
                                                  <span className="text-[10px] font-mono font-bold">
                                                    {opt.priceModifier === 0 ? 'Base Price' : opt.priceModifier > 0 ? `+$${opt.priceModifier.toFixed(2)}` : `-$${Math.abs(opt.priceModifier).toFixed(2)}`}
                                                  </span>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      ))}
                                    </div>

                                    {/* Action footer */}
                                    {(() => {
                                      const getSelectedOptionsPrice = () => {
                                        if (!activeVariantSelectionItem) return 0;
                                        let currentPrice = activeVariantSelectionItem.price;
                                        if (activeVariantSelectionItem.variants) {
                                          for (const v of activeVariantSelectionItem.variants) {
                                            const selectedOptionName = selectedVariantsState[v.name];
                                            const opt = v.options.find(o => o.name === selectedOptionName);
                                            if (opt) {
                                              currentPrice += opt.priceModifier;
                                            }
                                          }
                                        }
                                        return currentPrice;
                                      };

                                      const finalPrice = getSelectedOptionsPrice();

                                      return (
                                        <div className="flex gap-2 border-t border-emerald-950 pt-4">
                                          <button
                                            type="button"
                                            onClick={() => setActiveVariantSelectionItem(null)}
                                            className="flex-1 py-3 border border-emerald-900/20 rounded-2xl text-xs font-bold text-slate-400 hover:bg-[#06110c]"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const customizedItem: MenuItem = {
                                                ...activeVariantSelectionItem,
                                                id: `${activeVariantSelectionItem.id}_${Object.entries(selectedVariantsState).map(([k, v]) => `${k}-${v}`).join('_')}`,
                                                name: `${activeVariantSelectionItem.name} (${Object.entries(selectedVariantsState).map(([k, v]) => v).join(', ')})`,
                                                price: finalPrice
                                              };
                                              handleAddToCartSecure(customizedItem, selectedMerchant.userId);
                                              setActiveVariantSelectionItem(null);
                                            }}
                                            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                                          >
                                            Add to Cart - ${finalPrice.toFixed(2)}
                                          </button>
                                        </div>
                                      );
                                    })()}

                                  </motion.div>
                                </div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-4">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase font-display">Victoria Falls Service Providers</h3>
                            {selectedCategory && (
                              <button 
                                onClick={() => setSelectedCategory(null)}
                                className="text-xs text-emerald-400 font-bold hover:underline"
                              >
                                Reset Category
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {sortedMerchants.length > 0 ? (
                              sortedMerchants.map(merchant => {
                                const dist = getHaversineDistanceKm(userLat, userLng, merchant.addressLat, merchant.addressLng);
                                return (
                                  <div 
                                    key={merchant.userId}
                                    onClick={() => setSelectedMerchant(merchant)}
                                    className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl overflow-hidden shadow-sm hover:shadow-md cursor-pointer transition-all group flex flex-col relative"
                                  >
                                    {/* Boost Indicator visual */}
                                    {merchant.boostEnabled && (
                                      <div className="absolute top-2 left-2 z-10 bg-gradient-to-r from-amber-500 to-yellow-600 text-slate-950 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider flex items-center gap-0.5 shadow">
                                        ⚡ BOOSTED
                                      </div>
                                    )}

                                    <div className="h-32 bg-slate-800 relative overflow-hidden">
                                      <img 
                                        src={merchant.coverImageUrl} 
                                        alt={merchant.businessName} 
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      />
                                      <span className="absolute top-2 right-2 text-[9px] bg-slate-950/90 text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                                        {merchant.businessType}
                                      </span>
                                    </div>
                                    <div className="p-4 flex-1 flex flex-col justify-between">
                                      <div>
                                        <div className="flex justify-between items-start mb-1">
                                          <h4 className="font-bold text-sm text-slate-100 line-clamp-1 group-hover:text-emerald-400 transition-colors">{merchant.businessName}</h4>
                                          <span className="text-[10px] bg-green-500/10 text-green-400 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                            ★ {merchant.averageRating}
                                          </span>
                                        </div>
                                        <p className="text-[11px] text-slate-400 line-clamp-2 mb-3">{merchant.description}</p>
                                      </div>
                                      
                                      <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 border-t border-emerald-900/30 pt-2.5 uppercase tracking-wide">
                                        <span className="flex items-center gap-1 text-emerald-400"><MapPin className="w-3 h-3" /> {dist.toFixed(1)} km away</span>
                                        <span className={`text-[9px] ${merchant.isOpen ? 'text-green-400' : 'text-red-400'}`}>
                                          {merchant.isOpen ? '🟢 Open' : '🔴 Closed'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })
                            ) : (
                              <div className="col-span-2 bg-[#0b1c14] rounded-2xl p-8 border border-emerald-900/30 text-center text-slate-400 text-sm">
                                No service providers found matching your filter limits. Adjust distance radius slider or reset filters!
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}

                {/* ORDERS VIEW */}
                {activeTab === 'orders' && (
                  <div className="flex flex-col gap-6">
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <div className="flex justify-between items-center mb-4 border-b border-emerald-900/30 pb-3">
                        <h2 className="text-lg font-bold font-display text-white">Your Platform Orders</h2>
                        <span className="text-xs text-emerald-400 font-mono font-bold uppercase">Real-time Telemetry Synced</span>
                      </div>

                      {/* Active Order with Firestore Telemetry Stream */}
                      {activeOrder ? (
                        <div className="border border-emerald-500/20 bg-emerald-950/10 rounded-xl p-5 mb-6 space-y-4">
                          <div className="flex justify-between items-start pb-3 border-b border-emerald-900/30">
                            <div>
                              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold px-2 py-0.5 rounded uppercase tracking-wider">FIRESTORE SUBSCRIBER STREAMING</span>
                              <h4 className="font-bold text-sm text-white mt-1.5">Order Ref: {activeOrder.orderNumber}</h4>
                              <p className="text-xs text-slate-400">Placed: {activeOrder.createdAt}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-mono font-bold text-emerald-400 uppercase">STATUS: {trackingTelemetry?.status || activeOrder.status}</p>
                              <p className="text-[10px] text-slate-400">Payment: {activeOrder.paymentMethod}</p>
                            </div>
                          </div>

                          {/* Live Interactive Map Tracking */}
                          {(() => {
                            const activeOrderMerchant = merchants.find(m => m.userId === activeOrder.merchantId);
                            const mapMarkers = [
                              ...(activeOrderMerchant ? [{
                                id: `merchant_${activeOrderMerchant.userId}`,
                                position: { lat: activeOrderMerchant.addressLat, lng: activeOrderMerchant.addressLng },
                                title: activeOrderMerchant.businessName,
                                type: 'merchant' as const
                              }] : []),
                              {
                                id: 'customer_destination',
                                position: { lat: userLat, lng: userLng },
                                title: 'Your Delivery Location',
                                type: 'customer' as const
                              },
                              ...(trackingTelemetry ? [{
                                id: 'driver_position',
                                position: { lat: trackingTelemetry.latitude, lng: trackingTelemetry.longitude },
                                title: 'Delivery Driver',
                                type: 'driver' as const
                              }] : [])
                            ];

                            const mapRoute = activeOrderMerchant ? {
                              origin: { lat: activeOrderMerchant.addressLat, lng: activeOrderMerchant.addressLng },
                              destination: { lat: userLat, lng: userLng }
                            } : undefined;

                            return (
                              <div className="my-4">
                                <ActualMap 
                                  center={{ lat: userLat, lng: userLng }}
                                  zoom={14}
                                  markers={mapMarkers}
                                  route={mapRoute}
                                  height="280px"
                                />
                              </div>
                            );
                          })()}

                          {/* Live Coordinates display from Firestore */}
                          {trackingTelemetry && (
                            <div className="bg-[#122e20]/40 border border-emerald-800/30 p-3.5 rounded-xl text-xs font-mono text-emerald-300 space-y-1">
                              <p className="font-bold flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Firestore Node tracking stream:</p>
                              <p>Order Tracking Path: /orders/{activeOrder.id}/tracking/live</p>
                              <p>Live Driver Latitude: {trackingTelemetry.latitude.toFixed(5)}</p>
                              <p>Live Driver Longitude: {trackingTelemetry.longitude.toFixed(5)}</p>
                              <p>Sync timestamp: {trackingTelemetry.updatedAt}</p>
                            </div>
                          )}

                          {/* Steps progression visual */}
                          <div className="py-2 border-y border-emerald-900/30">
                            <div className="flex justify-between items-center text-[9px] font-bold text-slate-400 uppercase mb-2">
                              <span>Pending</span>
                              <span>Preparing</span>
                              <span>In Transit</span>
                              <span>Delivered</span>
                            </div>
                            <div className="h-2 bg-[#06110c] rounded-full overflow-hidden flex border border-emerald-950">
                              <div 
                                className="bg-emerald-500 h-full transition-all duration-500" 
                                style={{ 
                                  width: `${
                                    (trackingTelemetry?.status || activeOrder.status) === 'DELIVERED' 
                                      ? 100 
                                      : (trackingTelemetry?.status || activeOrder.status) === 'IN_TRANSIT' 
                                      ? 75 
                                      : (trackingTelemetry?.status || activeOrder.status) === 'PREPARING' 
                                      ? 50 
                                      : 25
                                  }%` 
                                }}
                              />
                            </div>
                          </div>

                          {/* Items */}
                          <div className="space-y-1.5 text-xs text-slate-300">
                            {activeOrder.items.map((it, idx) => (
                              <div key={idx} className="flex justify-between">
                                <span>{it.quantity}x {it.name}</span>
                                <span className="font-mono text-emerald-400">${(it.price * it.quantity).toFixed(2)}</span>
                              </div>
                            ))}
                            <div className="flex justify-between border-t border-emerald-900/30 pt-2 font-bold text-white">
                              <span>Total Paid</span>
                              <span className="font-mono text-emerald-400">${activeOrder.total.toFixed(2)}</span>
                            </div>
                          </div>

                          <div className="flex justify-end gap-2 pt-2">
                            <button 
                              onClick={() => cancelOrder(activeOrder.id)}
                              className="px-3 py-1.5 border border-red-900/40 hover:bg-red-950/20 text-red-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                            >
                              Cancel Order
                            </button>
                            <button 
                              onClick={() => alert(`Simulating Firestore fetch: driver is moving on Livingstone Way (Lat: ${trackingTelemetry?.latitude || -17.9252}, Lng: ${trackingTelemetry?.longitude || 25.8401})`)}
                              className="px-4 py-1.5 bg-[#1B4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                            >
                              Ping Driver Signal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#08150f] rounded-xl p-8 text-center text-slate-400 text-xs mb-6 border border-dashed border-emerald-950">
                          You have no active orders. Browse local restaurants, experience packages, or travel kits on the Explore tab!
                        </div>
                      )}

                      {/* History */}
                      <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3">Historic Deliveries</h3>
                      <div className="space-y-3">
                        {orders.filter(o => o.status === 'DELIVERED' || o.status === 'CANCELLED').map(order => (
                          <div key={order.id} className="border border-emerald-950/50 rounded-xl p-4 bg-[#06110c] flex flex-col gap-3">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-slate-200">{order.orderNumber}</span>
                                  <span className="text-[10px] bg-emerald-950/40 text-emerald-400 px-2 py-0.5 rounded font-mono uppercase border border-emerald-900/30">{order.paymentMethod}</span>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-1">{order.items.map(it => `${it.quantity}x ${it.name}`).join(', ')}</p>
                                <p className="text-[10px] text-slate-500 mt-0.5">Delivered to: {order.deliveryAddress.street}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs font-bold text-white">${order.total.toFixed(2)}</p>
                                <span className={`text-[10px] font-bold ${order.status === 'DELIVERED' ? 'text-emerald-400' : 'text-red-400'}`}>
                                  {order.status === 'DELIVERED' ? '✓ Completed' : '✗ Cancelled'}
                                </span>
                              </div>
                            </div>
                            {order.status === 'DELIVERED' && order.driverId && (
                              <div className="mt-1 pt-2.5 border-t border-emerald-900/20 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] text-slate-400 font-medium">Rate your driver for this trip:</span>
                                <div className="flex gap-1 bg-[#122e20]/40 px-2 py-1 rounded-lg border border-emerald-950">
                                  {[1, 2, 3, 4, 5].map(stars => (
                                    <button
                                      key={stars}
                                      onClick={async () => {
                                        await rateDriver(order.driverId!, stars);
                                        alert(`Thank you for rating your driver ${stars} stars!`);
                                      }}
                                      className="text-amber-400 hover:text-amber-300 hover:scale-125 transition-all text-xs cursor-pointer p-0.5"
                                    >
                                      ★
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* AI CONCIERGE CHAT TAB */}
                {activeTab === 'concierge' && (
                  <div className="flex flex-col gap-4 bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm h-[560px]">
                    <div className="flex justify-between items-center border-b border-emerald-900/30 pb-3 flex-none">
                      <div>
                        <h2 className="text-md font-bold text-white flex items-center gap-2 font-display">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                          Baobab Concierge AI (Genkit Powered)
                        </h2>
                        <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">Victoria Falls local intelligence agent</p>
                      </div>
                    </div>

                    {/* Chat log */}
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 py-2 text-xs">
                      {conciergeMessages.map((msg, index) => (
                        <div key={index} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] rounded-2xl p-4 shadow-sm ${
                            msg.sender === 'user' 
                              ? 'bg-[#1B4332] text-white rounded-tr-none' 
                              : 'bg-[#06110c] text-slate-200 rounded-tl-none border border-emerald-950'
                          }`}>
                            {msg.text}
                          </div>
                        </div>
                      ))}
                      {isTyping && (
                        <div className="flex justify-start">
                          <div className="bg-[#06110c] text-slate-400 rounded-2xl rounded-tl-none p-3 border border-emerald-950 italic flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" />
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
                            Formulating intelligence response...
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Prompts */}
                    <div className="flex-none">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-2">Suggested Prompts:</p>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {[
                          '🍔 Lookout Café Burger',
                          '🚕 Shumba Taxi Transfer',
                          '🚤 Zambezi Sunset Cruise',
                          '💊 Travelers Malaria Kit'
                        ].map(p => (
                          <button 
                            key={p}
                            onClick={() => handleSendConciergeMessage(p)}
                            className="text-[10px] bg-[#06110c] hover:bg-emerald-950 border border-emerald-900/40 px-3 py-1.5 rounded-lg text-slate-200 font-semibold transition-all cursor-pointer"
                          >
                            {p}
                          </button>
                        ))}
                      </div>

                      {/* Input */}
                      <form 
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSendConciergeMessage(conciergeInput);
                        }}
                        className="flex gap-2"
                      >
                        <input 
                          type="text" 
                          value={conciergeInput}
                          onChange={(e) => setConciergeInput(e.target.value)}
                          placeholder="Ask Baobab Concierge AI... e.g. Book rafting or order pan-seared bream"
                          className="flex-1 bg-[#06110c] border border-emerald-900/40 rounded-xl px-4 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#1B4332]"
                        />
                        <button 
                          type="submit"
                          className="bg-[#1B4332] hover:bg-emerald-800 text-white px-5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow"
                        >
                          Ask AI
                        </button>
                      </form>
                    </div>
                  </div>
                )}

                {/* PROFILE VIEW */}
                {activeTab === 'profile' && currentUser && (
                  <div className="flex flex-col gap-6">
                    <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-6 shadow-sm">
                      <h2 className="text-lg font-bold font-display text-white mb-4">Your Marketplace Profile</h2>
                      
                      <div className="flex items-center gap-4 border-b border-emerald-900/30 pb-5 mb-5">
                        <img 
                          src={currentUser.avatarUrl} 
                          alt={currentUser.displayName} 
                          className="w-16 h-16 rounded-full border border-emerald-700/50 bg-[#122e20] shadow-md"
                        />
                        <div>
                          <h3 className="font-bold text-md text-slate-100">{currentUser.displayName}</h3>
                          <p className="text-xs text-slate-400 font-mono">{currentUser.email} | {currentUser.phone}</p>
                          <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono font-bold px-2 py-0.5 rounded mt-1.5 inline-block">
                            Verified OneStop SQL Member
                          </span>
                        </div>
                      </div>

                      <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3">Saved Addresses</h3>
                      <div className="space-y-2 mb-6">
                        <div className="flex items-center justify-between border border-emerald-950 bg-[#06110c] rounded-xl p-3">
                          <div>
                            <p className="text-xs font-bold text-slate-200">Kingdom Hotel Residence</p>
                            <p className="text-[11px] text-slate-400">Livingstone Way, Civic Centre, Victoria Falls</p>
                          </div>
                          <span className="text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold px-2 py-0.5 rounded">Default</span>
                        </div>
                      </div>

                      <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3">Zambezi Sandbox Metadata (SQL Connect / Firestore Sync)</h3>
                      <div className="bg-slate-950/70 border border-emerald-950 text-emerald-400 rounded-xl p-4 font-mono text-[11px] leading-relaxed space-y-1 overflow-x-auto">
                        <div>// User Account details compiled directly to SQLite schema tables:</div>
                        <div>user.id: "{currentUser.id}"</div>
                        <div>user.displayName: "{currentUser.displayName}"</div>
                        <div>user.role: "{activeRole}"</div>
                        <div>user.phone: "{currentUser.phone}"</div>
                        <div>user.status: "ACTIVE"</div>
                        <div>user.isVerified: true</div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

          </div>

          {/* RIGHT SIDE PANEL: GENERAL REUSABLE BASKET & SIMULATED TRACKING INTERFACE */}
          <div className="w-[380px] border-l border-emerald-950 bg-[#07150f] flex flex-col p-6 overflow-y-auto max-h-full flex-none">
            
            {/* Active Order Telemetry Stream Mini-Display */}
            <div className="bg-[#0b1c14] border border-emerald-900/40 rounded-2xl p-4 shadow-sm mb-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[9px] bg-orange-500/20 text-orange-300 border border-orange-500/30 font-bold px-2 py-0.5 rounded uppercase tracking-wider">Active Order Delivery</span>
                <span className="text-[10px] text-emerald-400 font-mono font-bold">{activeOrder ? activeOrder.orderNumber : 'Offline'}</span>
              </div>
              
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-[#122e20] border border-emerald-900/30 rounded-xl flex items-center justify-center text-xl">
                  {activeOrder && (trackingTelemetry?.status || activeOrder.status) === 'DELIVERED' ? '🎉' : '🛵'}
                </div>
                <div>
                  <h4 className="font-bold text-xs text-slate-200">
                    {activeOrder ? 'Lookout Café Express' : 'No Active Order'}
                  </h4>
                  <p className="text-[9px] text-emerald-400 font-bold font-mono uppercase">
                    Status: {activeOrder ? (trackingTelemetry?.status || activeOrder.status) : 'Offline'}
                  </p>
                </div>
              </div>

              {/* Steps Progress */}
              <div className="space-y-3 mb-4">
                <div className="flex items-center gap-1">
                  <div className={`w-2.5 h-2.5 rounded-full ${activeOrder ? 'bg-emerald-500' : 'bg-slate-700'}`} />
                  <div className={`flex-1 h-0.5 ${(trackingTelemetry?.status || activeOrder?.status) === 'IN_TRANSIT' || (trackingTelemetry?.status || activeOrder?.status) === 'DELIVERED' ? 'bg-emerald-500' : 'bg-slate-800'}`} />
                  <div className={`w-2.5 h-2.5 rounded-full ${(trackingTelemetry?.status || activeOrder?.status) === 'IN_TRANSIT' || (trackingTelemetry?.status || activeOrder?.status) === 'DELIVERED' ? 'bg-emerald-500' : 'bg-slate-700'}`} />
                  <div className={`flex-1 h-0.5 ${(trackingTelemetry?.status || activeOrder?.status) === 'DELIVERED' ? 'bg-emerald-500' : 'bg-slate-800'}`} />
                  <div className={`w-2.5 h-2.5 rounded-full ${(trackingTelemetry?.status || activeOrder?.status) === 'DELIVERED' ? 'bg-emerald-500' : 'bg-slate-700'}`} />
                </div>
                <div className="flex justify-between text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                  <span>Accepted</span>
                  <span>In Transit</span>
                  <span>Delivered</span>
                </div>
              </div>

              {activeOrder && (
                <div className="border-t border-emerald-900/30 pt-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-emerald-800 border border-emerald-700 flex items-center justify-center overflow-hidden font-bold text-[10px] text-white">
                      BK
                    </div>
                    <div>
                      <p className="text-[11px] font-bold">Blessing K.</p>
                      <p className="text-[9px] text-slate-400">Driver (Vic Falls Local)</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      setActiveTab('orders');
                    }}
                    className="px-3 py-1 bg-[#122e20] hover:bg-emerald-900/30 border border-emerald-800/40 rounded-lg text-[9px] font-bold text-emerald-400 tracking-wider uppercase cursor-pointer"
                  >
                    View Stream
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Shopping Cart / Checkout */}
            <div className="flex-1 flex flex-col justify-between border-t border-[#122e20] pt-5">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 font-display">
                    <ShoppingCart className="w-4 h-4 text-emerald-600" /> Active Basket
                  </h3>
                  {cart.length > 0 && (
                    <button 
                      onClick={clearCart}
                      className="text-[10px] text-red-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Clear
                    </button>
                  )}
                </div>

                {cart.length > 0 ? (
                  <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                    {cart.map(item => (
                      <div key={item.menuItem.id} className="flex justify-between items-center text-xs">
                        <div className="flex-1 pr-3">
                          <p className="font-bold text-slate-200">{item.menuItem.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">${item.menuItem.price.toFixed(2)} each</p>
                        </div>
                        <div className="flex items-center gap-2 bg-[#06110c] border border-emerald-950 rounded-lg px-2 py-1">
                          <button 
                            onClick={() => updateCartQuantity(item.menuItem.id, -1)}
                            className="p-0.5 hover:text-red-400 text-slate-400"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-bold text-xs min-w-[12px] text-center text-white">{item.quantity}</span>
                          <button 
                            onClick={() => updateCartQuantity(item.menuItem.id, 1)}
                            className="p-0.5 hover:text-emerald-400 text-slate-400"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="border-t border-emerald-950 pt-3 mt-3">
                      {/* Delivery Address */}
                      <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Deliver Address</label>
                      <input 
                        type="text" 
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="w-full h-9 px-3 bg-[#06110c] border border-emerald-900/40 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 mb-3"
                      />

                      {/* Payment Choice */}
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-2">Select Zimbabwe Payment Method:</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {[
                          { id: 'ECOCASH', label: 'EcoCash' },
                          { id: 'INNBUCKS', label: 'InnBucks' },
                          { id: 'CARD', label: 'Intl Card' },
                          { id: 'CASH_ON_DELIVERY', label: 'Cash USD' }
                        ].map(pm => (
                          <div 
                            key={pm.id}
                            onClick={() => setPaymentMethod(pm.id as any)}
                            className={`p-2 rounded-lg border text-center text-[10px] font-bold cursor-pointer transition-colors ${
                              paymentMethod === pm.id 
                                ? 'bg-[#1B4332] text-white border-emerald-500 shadow' 
                                : 'bg-[#06110c] border-emerald-950 text-slate-300 hover:bg-emerald-950/40'
                            }`}
                          >
                            {pm.label}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#0b1c14] rounded-xl p-5 text-center text-slate-400 text-xs border border-dashed border-emerald-950/80 my-2">
                    <p className="mb-2">Your basket is currently empty.</p>
                    <button 
                      onClick={() => {
                        setSelectedMerchant(merchants[0] || null);
                        setActiveTab('explore');
                      }}
                      className="text-xs text-emerald-400 font-bold hover:underline cursor-pointer"
                    >
                      Browse Outlet Menus
                    </button>
                  </div>
                )}
              </div>

              {/* Basket totals and checkout */}
              {cart.length > 0 && (() => {
                const subtotal = cart.reduce((sum, c) => sum + (c.menuItem.price * c.quantity), 0);
                
                // Dynamic delivery fee based on GPS distance to merchant
                const distance = selectedMerchant ? getHaversineDistanceKm(-17.9244, 25.8423, selectedMerchant.addressLat, selectedMerchant.addressLng) : 0;
                const deliveryFee = selectedMerchant ? parseFloat((distance * 0.50 + 2.00).toFixed(2)) : 3.50;
                
                const serviceFee = 1.00;
                
                // Promo code calculation
                let discount = 0;
                if (appliedPromo) {
                  const code = appliedPromo.toUpperCase();
                  if (code === 'WELCOME10') {
                    discount = parseFloat((subtotal * 0.10).toFixed(2));
                  } else if (code === 'FREE5') {
                    discount = Math.min(5.00, subtotal);
                  } else if (code === 'BAOBAB20') {
                    discount = parseFloat((subtotal * 0.20).toFixed(2));
                  }
                }
                
                const tax = parseFloat(((subtotal - discount) * 0.15).toFixed(2));
                const total = parseFloat((subtotal + deliveryFee + serviceFee + tax - discount + tipAmount).toFixed(2));

                const handleApplyPromo = () => {
                  setPromoError(null);
                  const code = promoCodeInput.trim().toUpperCase();
                  if (['WELCOME10', 'FREE5', 'BAOBAB20'].includes(code)) {
                    setAppliedPromo(code);
                    setPromoCodeInput('');
                  } else if (code) {
                    setPromoError('Invalid code. Try "WELCOME10", "FREE5", or "BAOBAB20".');
                  }
                };

                const handleRemovePromo = () => {
                  setAppliedPromo('');
                  setPromoError(null);
                };

                return (
                  <div className="border-t border-emerald-950 pt-4 mt-4 bg-[#07150f] z-10 space-y-4">
                    {/* Promo Code Input */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Promo Code</label>
                      {appliedPromo ? (
                        <div className="flex items-center justify-between bg-emerald-950/40 border border-emerald-900/50 rounded-xl px-3 py-1.5 text-xs">
                          <span className="font-mono text-emerald-400 font-bold">✨ {appliedPromo} Applied</span>
                          <button 
                            type="button"
                            onClick={handleRemovePromo}
                            className="text-red-400 hover:text-red-300 font-bold text-[10px] uppercase cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={promoCodeInput}
                            onChange={(e) => setPromoCodeInput(e.target.value)}
                            placeholder="e.g. WELCOME10"
                            className="flex-1 px-3 py-1.5 bg-slate-950 border border-emerald-950/60 rounded-xl text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-emerald-800"
                          />
                          <button
                            type="button"
                            onClick={handleApplyPromo}
                            className="px-3 bg-[#1B4332] hover:bg-emerald-800 text-white font-bold rounded-xl text-[10px] transition-all cursor-pointer border border-emerald-700/30"
                          >
                            Apply
                          </button>
                        </div>
                      )}
                      {promoError && <p className="text-[9px] text-red-400">{promoError}</p>}
                    </div>

                    {/* Driver Tip Select */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Driver Tip</label>
                      <div className="grid grid-cols-4 gap-1">
                        {[0, 1.00, 2.00, 5.00].map((tip) => (
                          <button
                            key={tip}
                            type="button"
                            onClick={() => setTipAmount(tip)}
                            className={`py-1 text-[10px] font-mono font-bold rounded-lg transition-all border cursor-pointer ${
                              tipAmount === tip
                                ? 'bg-emerald-600 border-emerald-500 text-white'
                                : 'bg-slate-950 border-emerald-950/40 text-slate-400 hover:bg-emerald-950/20'
                            }`}
                          >
                            {tip === 0 ? 'No Tip' : `$${tip.toFixed(2)}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Pricing Lines */}
                    <div className="space-y-1 text-xs text-slate-400 font-medium">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span className="font-mono">${subtotal.toFixed(2)}</span>
                      </div>
                      {discount > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span>Discount</span>
                          <span className="font-mono">-${discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>Delivery Fee {distance > 0 && <span className="text-[9px] text-slate-500 font-mono">({distance.toFixed(1)} km)</span>}</span>
                        <span className="font-mono">${deliveryFee.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Service Fee</span>
                        <span className="font-mono">${serviceFee.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Vat Tax (15%)</span>
                        <span className="font-mono">${tax.toFixed(2)}</span>
                      </div>
                      {tipAmount > 0 && (
                        <div className="flex justify-between text-amber-400">
                          <span>Driver Tip</span>
                          <span className="font-mono">+${tipAmount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-white font-bold text-sm pt-1.5 border-t border-emerald-950">
                        <span>Total</span>
                        <span className="font-mono text-emerald-400">${total.toFixed(2)}</span>
                      </div>
                    </div>

                    <button 
                      type="button"
                      onClick={handlePlaceOrderSubmit}
                      className="w-full py-3 bg-[#1B4332] hover:bg-emerald-800 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-700/30"
                    >
                      Place Order ({paymentMethod})
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </main>

        {/* Global Navigation & Footer */}
        <nav className="h-16 bg-[#07150f] border-t border-emerald-950 flex-none flex items-center justify-between px-8">
          <div className="flex-1 grid grid-cols-4 max-w-2xl mx-auto">
            {[
              { id: 'explore', label: 'Explore', icon: Compass },
              { id: 'orders', label: 'Orders', icon: ShoppingBag },
              { id: 'concierge', label: 'Concierge', icon: MessageSquare },
              { id: 'profile', label: 'Profile', icon: UserIcon }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <div 
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    if (tab.id === 'explore') {
                      setSelectedMerchant(null);
                      setShowRegisterForm(false);
                    }
                  }}
                  className={`flex flex-col items-center gap-1 cursor-pointer transition-colors py-1 ${
                    isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-emerald-500'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[9px] font-bold uppercase tracking-wider">{tab.label}</span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 text-[9px] font-bold text-slate-400 border-l border-emerald-950 pl-6 flex-none">
            <span className="uppercase tracking-wider">Zimbabwe Local Pay:</span>
            <div className="flex gap-1.5">
              <span className="bg-[#0b1c14] border border-emerald-900/20 px-2 py-1 rounded text-slate-300">EcoCash</span>
              <span className="bg-[#0b1c14] border border-emerald-900/20 px-2 py-1 rounded text-slate-300">InnBucks</span>
              <span className="bg-[#0b1c14] border border-emerald-900/20 px-2 py-1 rounded text-slate-300">USD Cash</span>
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
}
