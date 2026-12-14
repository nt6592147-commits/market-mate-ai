import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CATEGORIES,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CUSTOMER_PROFILE,
  INITIAL_FLAGGED_REPORTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRICE_REPORTS,
  INITIAL_QUOTE_REQUESTS,
  INITIAL_REVIEWS,
  INITIAL_SHOPPING_LISTS,
  MARKETS,
  PRODUCTS,
  PRODUCT_OFFERS,
  SELLERS,
} from '../data/seedData';
import {
  INITIAL_ENQUIRIES,
  INITIAL_SEARCH_TRENDS,
} from '../data/retailCatalogData';
import {
  AppNotification,
  AvailabilityStatus,
  BusinessType,
  CalabarZone,
  CartItem,
  Category,
  CustomerAddress,
  CustomerEnquiry,
  CustomerProfile,
  FlaggedReport,
  Market,
  MeasurementUnit,
  Order,
  OrderStatus,
  PaymentReceipt,
  PlatformAnnouncement,
  PortalRole,
  PriceFreshness,
  PriceReport,
  PriceReportStatus,
  Product,
  ProductOffer,
  QuoteRequest,
  QuoteRequestStatus,
  RegisteredUserAccount,
  RegulatoryType,
  Review,
  SearchTrendRecord,
  Seller,
  SellerAlert,
  SellerVerificationStatus,
  ShoppingList,
  SubscriptionTier,
  ToastMessage,
} from '../types';
import { createOrderStatusAlert, createQuoteRequestAlert } from '../utils/voiceAndAlerts';
import {
  clearOfflineCacheInIDB,
  loadOfflineCacheFromIDB,
  mergeCachedMarketData,
  OfflineCacheMeta,
  saveOfflineCacheToIDB,
} from '../utils/offlineCache';
import {
  CALABAR_ZONE_COORDS,
  CsvImportRow,
  validateRegulatoryCompliance,
} from '../utils/geoAndRetail';
import { ASSETS } from '../data/assets';

const STORAGE_KEY = 'marketmate_ai_calabar_retail_v2';

async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

interface PersistedState {
  markets: Market[];
  categories: Category[];
  sellers: Seller[];
  products: Product[];
  offers: ProductOffer[];
  cart: CartItem[];
  orders: Order[];
  shoppingLists: ShoppingList[];
  priceReports: PriceReport[];
  reviews: Review[];
  notifications: AppNotification[];
  customerProfile: CustomerProfile;
  savedProductIds: string[];
  savedSellerIds: string[];
  flaggedReports: FlaggedReport[];
  announcements: PlatformAnnouncement[];
  activeSellerId: string;
  quoteRequests: QuoteRequest[];
  sellerAlerts: SellerAlert[];
  sellerAutoAlertsEnabled: boolean;
  registeredUsers: RegisteredUserAccount[];
  currentUserId: string | null;
  recentlyViewedProductIds: string[];
  recentSearches: string[];
  searchTrends: SearchTrendRecord[];
  customerEnquiries: CustomerEnquiry[];
}

function getInitialPersistedState(): PersistedState {
  return {
    markets: MARKETS,
    categories: CATEGORIES,
    sellers: SELLERS,
    products: PRODUCTS,
    offers: PRODUCT_OFFERS,
    cart: [],
    orders: INITIAL_ORDERS,
    shoppingLists: INITIAL_SHOPPING_LISTS,
    priceReports: INITIAL_PRICE_REPORTS,
    reviews: INITIAL_REVIEWS,
    notifications: INITIAL_NOTIFICATIONS,
    customerProfile: INITIAL_CUSTOMER_PROFILE,
    savedProductIds: ['prod-nivea-lotion-400ml', 'prod-indomie-chicken', 'prod-rice-local'],
    savedSellerIds: ['sel-marian-supermarket', 'sel-glow-cosmetics', 'sel-marina-cellars'],
    flaggedReports: INITIAL_FLAGGED_REPORTS,
    announcements: INITIAL_ANNOUNCEMENTS,
    activeSellerId: 'sel-marian-supermarket',
    quoteRequests: INITIAL_QUOTE_REQUESTS,
    sellerAlerts: [],
    sellerAutoAlertsEnabled: true,
    registeredUsers: [],
    currentUserId: null,
    recentlyViewedProductIds: [
      'prod-nivea-lotion-400ml',
      'prod-indomie-chicken',
      'prod-morning-fresh-500ml',
      'prod-carlo-rossi-red',
    ],
    recentSearches: [
      'Nivea body lotion 400ml',
      'Indomie noodles carton',
      'Carlo Rossi red wine',
      'Morning Fresh 500ml',
    ],
    searchTrends: INITIAL_SEARCH_TRENDS,
    customerEnquiries: INITIAL_ENQUIRIES,
  };
}

function loadState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getInitialPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const defaults = getInitialPersistedState();
    return {
      ...defaults,
      ...parsed,
    };
  } catch {
    return getInitialPersistedState();
  }
}

export interface NavigationState {
  role: PortalRole;
  page: string;
  param?: string;
  searchQuery?: string;
  categoryFilter?: string;
  marketFilter?: string;
}

interface AppContextValue extends PersistedState {
  nav: NavigationState;
  toasts: ToastMessage[];
  selectedLocation: string;
  setSelectedLocation: (area: string) => void;
  navigate: (next: Partial<NavigationState> & { page: string }) => void;
  switchRole: (role: PortalRole) => void;
  setActiveSellerId: (sellerId: string) => void;
  addToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  resetDemoData: () => void;

  // Cart & Checkout
  addToCart: (offerId: string, quantity?: number, silent?: boolean) => void;
  updateCartQuantity: (offerId: string, quantity: number) => void;
  removeFromCart: (offerId: string) => void;
  replaceCartOfferSeller: (oldOfferId: string, newOfferId: string) => void;
  clearCart: () => void;
  placeOrder: (payload: {
    customerName: string;
    customerPhone: string;
    deliveryMethod: 'Home delivery' | 'Market pickup';
    deliveryAddress: string;
    calabarArea: string;
    deliveryInstructions: string;
    deliveryFee: number;
    discount: number;
    promoCode?: string;
    paymentMethod: Order['paymentMethod'];
    paymentReceipt?: PaymentReceipt;
  }) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus, note?: string) => void;

  // Saved / Favourites
  toggleSavedProduct: (productId: string) => void;
  toggleSavedSeller: (sellerId: string) => void;

  // Shopping lists
  createShoppingList: (name: string, budget: number) => ShoppingList;
  updateShoppingList: (list: ShoppingList) => void;
  deleteShoppingList: (listId: string) => void;
  addShoppingListToCart: (listId: string) => void;

  // Seller CRUD
  addSellerProduct: (payload: {
    name: string;
    brand?: string;
    size?: string;
    packaging?: string;
    categoryId: string;
    description: string;
    price: number;
    unit: MeasurementUnit;
    stockQuantity: number;
    availability: AvailabilityStatus;
    marketId: string;
    image: string;
    regulatoryType?: RegulatoryType;
    requiresPrescription?: boolean;
    sponsored?: boolean;
  }) => boolean;
  bulkImportSellerProducts: (rows: CsvImportRow[], marketId: string) => number;
  bulkUpdateSellerOffers: (
    updates: Array<{
      offerId: string;
      price?: number;
      stockQuantity?: number;
      availability?: AvailabilityStatus;
      sponsored?: boolean;
    }>
  ) => void;
  updateSellerOffer: (
    offerId: string,
    updates: Partial<
      Pick<ProductOffer, 'price' | 'unit' | 'stockQuantity' | 'availability' | 'active' | 'marketId' | 'sponsored'>
    >
  ) => void;
  deleteSellerOffer: (offerId: string) => void;
  updateSellerProfile: (sellerId: string, updates: Partial<Seller>) => void;
  updateSellerSubscription: (sellerId: string, tier: SubscriptionTier) => void;
  updateSellerCompliance: (
    sellerId: string,
    updates: { pharmacyVerified?: boolean; alcoholLicensed?: boolean; featuredBusiness?: boolean }
  ) => void;
  mergeDuplicateProduct: (duplicateProductId: string, canonicalProductId: string) => void;

  // Discovery, Auth & Enquiries
  currentUser: RegisteredUserAccount | null;
  registerCustomerAccount: (payload: {
    fullName: string;
    email: string;
    phone: string;
    calabarZone: CalabarZone;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  registerBusinessAccount: (payload: {
    businessName: string;
    ownerName: string;
    businessType: BusinessType;
    zone: CalabarZone;
    address: string;
    phone: string;
    email: string;
    businessHours: string;
    primaryCategoryId: string;
    subscriptionTier: SubscriptionTier;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  loginAccount: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAccount: () => void;
  recordProductView: (productId: string) => void;
  recordSearchQuery: (query: string, matchedCount?: number) => void;
  submitCustomerEnquiry: (payload: {
    sellerId: string;
    productId?: string;
    productName: string;
    message: string;
    channel?: CustomerEnquiry['channel'];
  }) => void;
  replyCustomerEnquiry: (enquiryId: string, reply: string) => void;

  // Admin CRUD
  updateSellerVerification: (sellerId: string, status: SellerVerificationStatus) => void;
  addCategory: (name: string, description: string) => void;
  toggleMarketActive: (marketId: string) => void;
  addMarket: (name: string, area: string, locationDescription: string) => void;
  updatePriceReportStatus: (reportId: string, status: PriceReportStatus) => void;
  addAnnouncement: (title: string, message: string, audience: PlatformAnnouncement['audience']) => void;
  toggleAnnouncement: (id: string) => void;
  resolveFlaggedReport: (id: string) => void;

  // Community & Trust
  submitPriceReport: (payload: {
    productName: string;
    productId?: string;
    price: number;
    unit: MeasurementUnit;
    marketId: string;
    sellerId?: string;
    observedDate: string;
    reportType: PriceReport['reportType'];
    notes?: string;
    photoAttached?: boolean;
  }) => void;
  submitReview: (payload: {
    targetType: 'product' | 'seller';
    targetId: string;
    productId?: string;
    sellerId?: string;
    rating: number;
    comment: string;
  }) => void;
  submitFlagReport: (payload: {
    targetType: 'seller' | 'listing';
    targetId: string;
    targetName: string;
    reason: string;
  }) => void;

  // Profile & Notifications
  updateCustomerProfile: (updates: Partial<CustomerProfile>) => void;
  addCustomerAddress: (address: Omit<CustomerAddress, 'id'>) => void;
  removeCustomerAddress: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: PortalRole) => void;

  // Quotes & Automated Seller Alerts
  submitQuoteRequest: (payload: {
    sellerId: string;
    productId?: string;
    productName: string;
    quantity: number;
    unit: MeasurementUnit;
    targetBudget?: number;
    notes: string;
    customerName?: string;
    customerPhone?: string;
    customerArea?: string;
  }) => QuoteRequest | null;
  respondToQuoteRequest: (
    quoteId: string,
    status: QuoteRequestStatus,
    quotedPrice?: number,
    sellerReply?: string
  ) => void;
  acknowledgeSellerAlert: (alertId: string) => void;
  acknowledgeAllSellerAlerts: (sellerId: string) => void;
  setSellerAutoAlertsEnabled: (enabled: boolean) => void;

  // Offline Data Caching (IndexedDB)
  isOnline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (offline: boolean) => void;
  effectiveOffline: boolean;
  offlineCacheMeta: OfflineCacheMeta | null;
  isCachingOffline: boolean;
  syncOfflineCacheNow: (silent?: boolean) => Promise<void>;
  clearOfflineCache: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hadLocalStorageAtBoot] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [nav, setNav] = useState<NavigationState>({ role: 'customer', page: 'home' });
  const [selectedLocation, setSelectedLocation] = useState<string>('Marian');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);
  const [offlineCacheMeta, setOfflineCacheMeta] = useState<OfflineCacheMeta | null>(null);
  const [isCachingOffline, setIsCachingOffline] = useState<boolean>(false);
  const [idbHydrated, setIdbHydrated] = useState<boolean>(false);

  const effectiveOffline = !isOnline || simulatedOffline;

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Hydrate cached Calabar market prices & shopping lists from IndexedDB on boot
  useEffect(() => {
    let active = true;
    loadOfflineCacheFromIDB()
      .then((cached) => {
        if (!active) return;
        if (cached) {
          setOfflineCacheMeta(cached.meta);
          if (!hadLocalStorageAtBoot || !navigator.onLine) {
            setState((prev) => mergeCachedMarketData(prev, cached));
          }
        }
      })
      .catch(() => {
        // Ignore IndexedDB unavailability in restricted environments
      })
      .finally(() => {
        if (active) setIdbHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [hadLocalStorageAtBoot]);

  // Keep IndexedDB offline cache automatically synchronized when prices or shopping lists update
  useEffect(() => {
    if (!idbHydrated) return;
    const timer = window.setTimeout(() => {
      saveOfflineCacheToIDB({
        markets: state.markets,
        categories: state.categories,
        sellers: state.sellers,
        products: state.products,
        offers: state.offers,
        shoppingLists: state.shoppingLists,
      })
        .then((meta) => setOfflineCacheMeta(meta))
        .catch(() => {
          // Ignore background cache errors
        });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    idbHydrated,
    state.markets,
    state.categories,
    state.sellers,
    state.products,
    state.offers,
    state.shoppingLists,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors in sandboxed iframes
    }
  }, [state]);

  const addToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: Partial<NavigationState> & { page: string }) => {
    setNav((prev) => ({
      ...prev,
      ...next,
      role: next.role ?? prev.role,
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const switchRole = useCallback(
    (role: PortalRole) => {
      const defaultPage =
        role === 'customer' ? 'home' : role === 'seller' ? 'seller-overview' : 'admin-overview';
      setNav({ role, page: defaultPage });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const activeBiz = state.sellers.find((s) => s.id === state.activeSellerId);
      const label =
        role === 'customer'
          ? 'Customer Portal'
          : role === 'seller'
            ? `Business Owner Portal (${activeBiz?.businessName ?? 'Calabar Business'})`
            : 'Administration Portal';
      addToast(`Switched to ${label}`, 'Active workspace ready.', 'info');
    },
    [addToast, state.sellers, state.activeSellerId]
  );

  const setActiveSellerId = useCallback((sellerId: string) => {
    setState((prev) => ({ ...prev, activeSellerId: sellerId }));
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = getInitialPersistedState();
    setState(fresh);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setNav({ role: 'customer', page: 'home' });
    addToast('Demo data restored', 'All products, orders, prices, and reports reset to sample defaults.', 'info');
  }, [addToast]);

  const addToCart = useCallback(
    (offerId: string, quantity = 1, silent = false) => {
      setState((prev) => {
        const offer = prev.offers.find((o) => o.id === offerId);
        if (!offer) return prev;
        const product = prev.products.find((p) => p.id === offer.productId);
        const seller = prev.sellers.find((s) => s.id === offer.sellerId);
        const market = prev.markets.find((m) => m.id === offer.marketId);
        if (!product || !seller || !market) return prev;

        const existing = prev.cart.find((c) => c.offerId === offerId);
        const nextCart = existing
          ? prev.cart.map((c) => (c.offerId === offerId ? { ...c, quantity: c.quantity + quantity } : c))
          : [
              ...prev.cart,
              {
                offerId: offer.id,
                productId: product.id,
                sellerId: seller.id,
                marketId: market.id,
                productName: product.name,
                sellerName: seller.businessName,
                marketName: market.name,
                unit: offer.unit,
                unitPrice: offer.price,
                quantity,
                image: product.image,
              },
            ];
        return { ...prev, cart: nextCart };
      });
      if (!silent) {
        addToast('Added to cart', 'Review quantities or compare seller offers anytime.', 'success');
      }
    },
    [addToast]
  );

  const updateCartQuantity = useCallback((offerId: string, quantity: number) => {
    setState((prev) => ({
      ...prev,
      cart:
        quantity <= 0
          ? prev.cart.filter((c) => c.offerId !== offerId)
          : prev.cart.map((c) => (c.offerId === offerId ? { ...c, quantity } : c)),
    }));
  }, []);

  const removeFromCart = useCallback(
    (offerId: string) => {
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((c) => c.offerId !== offerId),
      }));
      addToast('Removed from cart', undefined, 'info');
    },
    [addToast]
  );

  const replaceCartOfferSeller = useCallback(
    (oldOfferId: string, newOfferId: string) => {
      setState((prev) => {
        const newOffer = prev.offers.find((o) => o.id === newOfferId);
        if (!newOffer) return prev;
        const seller = prev.sellers.find((s) => s.id === newOffer.sellerId);
        const market = prev.markets.find((m) => m.id === newOffer.marketId);
        if (!seller || !market) return prev;
        return {
          ...prev,
          cart: prev.cart.map((item) =>
            item.offerId === oldOfferId
              ? {
                  ...item,
                  offerId: newOffer.id,
                  sellerId: seller.id,
                  marketId: market.id,
                  sellerName: seller.businessName,
                  marketName: market.name,
                  unit: newOffer.unit,
                  unitPrice: newOffer.price,
                }
              : item
          ),
        };
      });
      addToast('Seller offer updated in cart', undefined, 'info');
    },
    [addToast]
  );

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const placeOrder = useCallback(
    (payload: {
      customerName: string;
      customerPhone: string;
      deliveryMethod: 'Home delivery' | 'Market pickup';
      deliveryAddress: string;
      calabarArea: string;
      deliveryInstructions: string;
      deliveryFee: number;
      discount: number;
      promoCode?: string;
      paymentMethod: Order['paymentMethod'];
      paymentReceipt?: PaymentReceipt;
    }): Order => {
      const now = new Date().toISOString();
      const orderNum = `MM-2026-${Math.floor(1050 + Math.random() * 8900)}`;
      const items = [...state.cart];
      const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const total = Math.max(0, subtotal + payload.deliveryFee - payload.discount);
      const sellerIds = Array.from(new Set(items.map((i) => i.sellerId)));
      const receipt = payload.paymentReceipt;

      const timelineNote = receipt
        ? receipt.status === 'Payment Confirmed'
          ? `Payment confirmed via ${receipt.maskedDetail} (Ref: ${receipt.reference}). Order routed to selected Calabar market seller(s).`
          : `Order reserved for ${receipt.channelLabel} (Ref: ${receipt.reference}) and routed to selected Calabar market seller(s).`
        : 'Order submitted and routed to selected Calabar market seller(s).';

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderNumber: orderNum,
        customerId: state.customerProfile.id,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        deliveryMethod: payload.deliveryMethod,
        deliveryAddress: payload.deliveryAddress,
        calabarArea: payload.calabarArea,
        deliveryInstructions: payload.deliveryInstructions,
        items,
        subtotal,
        deliveryFee: payload.deliveryFee,
        discount: payload.discount,
        promoCode: payload.promoCode,
        total,
        status: 'Order submitted',
        paymentMethod: payload.paymentMethod,
        paymentReceipt: receipt,
        createdAt: now,
        updatedAt: now,
        sellerIds,
        isDemo: true,
        timeline: [
          {
            status: 'Order submitted',
            timestamp: now,
            note: timelineNote,
            simulated: true,
          },
        ],
      };

      const sellerNotif: AppNotification = {
        id: `notif-${Date.now()}-s`,
        role: 'seller',
        title: `New incoming order ${orderNum}`,
        message: `${payload.customerName} placed a ${payload.deliveryMethod.toLowerCase()} order (${receipt ? receipt.status : payload.paymentMethod}) for ${items.length} item(s).`,
        category: 'order',
        createdAt: now,
        read: false,
        actionRoute: 'seller-orders',
      };

      const custNotif: AppNotification = {
        id: `notif-${Date.now()}-c`,
        role: 'customer',
        title:
          receipt?.status === 'Payment Confirmed'
            ? `Payment confirmed · Order ${orderNum}`
            : `Order ${orderNum} confirmed`,
        message: receipt
          ? `${receipt.status} (${receipt.reference}). Sent to your selected Calabar seller(s).`
          : 'Your shopping request has been sent to the seller for confirmation.',
        category: 'order',
        createdAt: now,
        read: false,
        actionRoute: 'orders',
      };

      setState((prev) => {
        const orderAlerts: SellerAlert[] = (sellerIds.length > 0 ? sellerIds : [prev.activeSellerId]).map((sid) =>
          createOrderStatusAlert({
            order: newOrder,
            sellerId: sid,
            previousStatus: 'Order submitted',
            newStatus: 'Order submitted',
            note: `${payload.customerName} placed a ${payload.deliveryMethod.toLowerCase()} order (${items.length} item${items.length === 1 ? '' : 's'} · ${receipt ? receipt.status : payload.paymentMethod}).`,
            timestamp: now,
          })
        );
        return {
          ...prev,
          orders: [newOrder, ...prev.orders],
          cart: [],
          notifications: [custNotif, sellerNotif, ...prev.notifications],
          sellerAlerts: [...orderAlerts, ...prev.sellerAlerts].slice(0, 40),
        };
      });

      addToast(
        receipt?.status === 'Payment Confirmed' ? `Payment Confirmed · ${orderNum}` : `Order ${orderNum} confirmed`,
        receipt ? `Ref: ${receipt.reference} · ${receipt.maskedDetail}` : 'Order routed to Calabar seller(s).',
        'success'
      );
      return newOrder;
    },
    [state.cart, state.customerProfile.id, addToast]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, note?: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        if (!target) return prev;
        const previousStatus = target.status;
        const statusNote =
          note ??
          (status === 'Accepted'
            ? 'Seller verified item availability and accepted the shopping request.'
            : status === 'Preparing'
              ? 'Seller is measuring and packaging your market items.'
              : status === 'Ready for pickup'
                ? 'Items are packed and ready for stall pickup.'
                : status === 'Out for delivery'
                  ? 'Simulated local rider dispatched for delivery.'
                  : status === 'Completed'
                    ? 'Order fulfilled and marked completed.'
                    : status === 'Cancelled'
                      ? 'Order cancelled.'
                      : 'Status updated by seller.');

        const updatedOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  { status, timestamp: now, note: statusNote, simulated: true },
                ],
              }
            : o
        );

        const updatedOrder = updatedOrders.find((o) => o.id === orderId) ?? target;

        const notif: AppNotification = {
          id: `notif-${Date.now()}-ord`,
          role: 'customer',
          title: `Order ${target.orderNumber}: ${status}`,
          message: statusNote,
          category: 'order',
          createdAt: now,
          read: false,
          actionRoute: 'orders',
        };

        const sellerNotif: AppNotification = {
          id: `notif-${Date.now()}-sord`,
          role: 'seller',
          title: `Order ${target.orderNumber} status → ${status}`,
          message: `${target.customerName}: ${statusNote}`,
          category: 'order',
          createdAt: now,
          read: false,
          actionRoute: 'seller-orders',
        };

        const targetSellerIds = Array.from(
          new Set([
            ...target.sellerIds,
            ...(prev.activeSellerId === 'sel-ekanem' && target.status === 'Order submitted'
              ? ['sel-ekanem']
              : []),
          ])
        );

        const statusAlerts: SellerAlert[] = targetSellerIds.map((sid) =>
          createOrderStatusAlert({
            order: updatedOrder,
            sellerId: sid,
            previousStatus,
            newStatus: status,
            note: statusNote,
            timestamp: now,
          })
        );

        return {
          ...prev,
          orders: updatedOrders,
          notifications: [notif, sellerNotif, ...prev.notifications],
          sellerAlerts: [...statusAlerts, ...prev.sellerAlerts].slice(0, 40),
        };
      });
      addToast(`Order status updated to "${status}"`, undefined, 'success');
    },
    [addToast]
  );

  const toggleSavedProduct = useCallback(
    (productId: string) => {
      setState((prev) => {
        const exists = prev.savedProductIds.includes(productId);
        return {
          ...prev,
          savedProductIds: exists
            ? prev.savedProductIds.filter((id) => id !== productId)
            : [...prev.savedProductIds, productId],
        };
      });
      addToast('Updated saved products', undefined, 'info');
    },
    [addToast]
  );

  const toggleSavedSeller = useCallback(
    (sellerId: string) => {
      setState((prev) => {
        const exists = prev.savedSellerIds.includes(sellerId);
        return {
          ...prev,
          savedSellerIds: exists
            ? prev.savedSellerIds.filter((id) => id !== sellerId)
            : [...prev.savedSellerIds, sellerId],
        };
      });
      addToast('Updated favourite sellers', undefined, 'info');
    },
    [addToast]
  );

  const createShoppingList = useCallback(
    (name: string, budget: number): ShoppingList => {
      const list: ShoppingList = {
        id: `list-${Date.now()}`,
        name: name.trim(),
        budget,
        items: [],
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        shoppingLists: [list, ...prev.shoppingLists],
      }));
      addToast('Shopping list created', `"${list.name}" saved with ₦${budget.toLocaleString('en-NG')} budget.`, 'success');
      return list;
    },
    [addToast]
  );

  const updateShoppingList = useCallback((list: ShoppingList) => {
    setState((prev) => ({
      ...prev,
      shoppingLists: prev.shoppingLists.map((l) =>
        l.id === list.id ? { ...list, updatedAt: new Date().toISOString() } : l
      ),
    }));
  }, []);

  const deleteShoppingList = useCallback(
    (listId: string) => {
      setState((prev) => ({
        ...prev,
        shoppingLists: prev.shoppingLists.filter((l) => l.id !== listId),
      }));
      addToast('Shopping list deleted', undefined, 'info');
    },
    [addToast]
  );

  const addShoppingListToCart = useCallback(
    (listId: string) => {
      const list = state.shoppingLists.find((l) => l.id === listId);
      if (!list || list.items.length === 0) return;
      setState((prev) => {
        let nextCart = [...prev.cart];
        for (const item of list.items) {
          const offer = prev.offers.find((o) => o.id === item.offerId);
          if (!offer) continue;
          const product = prev.products.find((p) => p.id === offer.productId);
          const seller = prev.sellers.find((s) => s.id === offer.sellerId);
          const market = prev.markets.find((m) => m.id === offer.marketId);
          if (!product || !seller || !market) continue;
          const existing = nextCart.find((c) => c.offerId === offer.id);
          if (existing) {
            nextCart = nextCart.map((c) =>
              c.offerId === offer.id ? { ...c, quantity: c.quantity + item.quantity } : c
            );
          } else {
            nextCart.push({
              offerId: offer.id,
              productId: product.id,
              sellerId: seller.id,
              marketId: market.id,
              productName: product.name,
              sellerName: seller.businessName,
              marketName: market.name,
              unit: offer.unit,
              unitPrice: offer.price,
              quantity: item.quantity,
              image: product.image,
            });
          }
        }
        return { ...prev, cart: nextCart };
      });
      addToast('Shopping list added to cart', `Added ${list.items.length} items from "${list.name}".`, 'success');
    },
    [state.shoppingLists, addToast]
  );

  const addSellerProduct = useCallback(
    (payload: {
      name: string;
      brand?: string;
      size?: string;
      packaging?: string;
      categoryId: string;
      description: string;
      price: number;
      unit: MeasurementUnit;
      stockQuantity: number;
      availability: AvailabilityStatus;
      marketId: string;
      image: string;
      regulatoryType?: RegulatoryType;
      requiresPrescription?: boolean;
      sponsored?: boolean;
    }): boolean => {
      const seller = state.sellers.find((s) => s.id === state.activeSellerId);
      const inferredRegType: RegulatoryType =
        payload.regulatoryType ??
        (payload.categoryId === 'cat-pharmacy'
          ? 'otc_pharmacy'
          : payload.categoryId === 'cat-wine-beverages' && /wine|vodka|gin|whisky|beer|rum|spirit/i.test(payload.name)
            ? 'licensed_alcohol'
            : 'standard');

      const compliance = validateRegulatoryCompliance(
        { regulatoryType: inferredRegType, requiresPrescription: payload.requiresPrescription },
        seller
      );
      if (!compliance.allowed) {
        addToast('Compliance check blocked listing', compliance.blockReason, 'warning');
        return false;
      }

      const now = new Date().toISOString();
      const prodId = `prod-${Date.now()}`;
      const offerId = `off-${Date.now()}`;
      const newProduct: Product = {
        id: prodId,
        name: payload.name.trim(),
        brand: payload.brand?.trim() || undefined,
        size: payload.size?.trim() || undefined,
        packaging: payload.packaging?.trim() || undefined,
        slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        categoryId: payload.categoryId,
        description: payload.description.trim(),
        image: payload.image,
        tags: [
          ...payload.name.toLowerCase().split(/\s+/),
          ...(payload.brand ? [payload.brand.toLowerCase()] : []),
          ...(payload.size ? [payload.size.toLowerCase()] : []),
        ],
        defaultUnit: payload.unit,
        regulatoryType: inferredRegType,
        requiresPrescription: false,
        priceHistory: [
          { date: 'Last month', price: Math.round(payload.price * 1.03) },
          { date: 'Last week', price: payload.price },
          { date: 'Today', price: payload.price },
        ],
        isDemo: true,
      };
      const newOffer: ProductOffer = {
        id: offerId,
        productId: prodId,
        sellerId: state.activeSellerId,
        marketId: payload.marketId,
        price: payload.price,
        unit: payload.unit,
        sizeLabel: payload.size?.trim() || undefined,
        packagingLabel: payload.packaging?.trim() || undefined,
        availability: payload.availability,
        stockQuantity: payload.stockQuantity,
        lastUpdated: now,
        freshness: 'Vendor confirmed',
        active: true,
        isDemo: true,
        views: 1,
        sponsored: Boolean(payload.sponsored),
      };
      setState((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
        offers: [newOffer, ...prev.offers],
      }));
      addToast(
        'Product published',
        `"${payload.name}" is now live across Customer Discovery & Price Comparison.`,
        'success'
      );
      return true;
    },
    [state.activeSellerId, state.sellers, addToast]
  );

  const bulkImportSellerProducts = useCallback(
    (rows: CsvImportRow[], marketId: string): number => {
      if (rows.length === 0) return 0;
      const seller = state.sellers.find((s) => s.id === state.activeSellerId);
      const now = new Date().toISOString();
      const newProducts: Product[] = [];
      const newOffers: ProductOffer[] = [];
      let skippedCompliance = 0;

      rows.forEach((row, idx) => {
        const regType: RegulatoryType =
          row.categoryId === 'cat-pharmacy'
            ? 'otc_pharmacy'
            : row.categoryId === 'cat-wine-beverages' && /wine|gin|vodka|whisky|beer|rum/i.test(row.name)
              ? 'licensed_alcohol'
              : 'standard';
        const check = validateRegulatoryCompliance({ regulatoryType: regType }, seller);
        if (!check.allowed) {
          skippedCompliance += 1;
          return;
        }
        const stamp = `${Date.now()}-${idx}`;
        const prodId = `prod-csv-${stamp}`;
        newProducts.push({
          id: prodId,
          name: row.name,
          brand: row.brand || undefined,
          size: row.size || undefined,
          packaging: row.packaging || undefined,
          slug: `${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
          categoryId: row.categoryId,
          description: row.description,
          image:
            row.categoryId === 'cat-skincare' || row.categoryId === 'cat-cosmetics'
              ? ASSETS.skincareLotion
              : row.categoryId === 'cat-wine-beverages'
                ? ASSETS.wineBeverages
                : row.categoryId === 'cat-cleaning' || row.categoryId === 'cat-pharmacy'
                  ? ASSETS.cleaningPharmacy
                  : ASSETS.supermarketNoodles,
          tags: [row.name.toLowerCase(), row.brand.toLowerCase(), row.size.toLowerCase()].filter(Boolean),
          defaultUnit: row.unit,
          regulatoryType: regType,
          priceHistory: [{ date: 'Today', price: row.price }],
          isDemo: true,
        });
        newOffers.push({
          id: `off-csv-${stamp}`,
          productId: prodId,
          sellerId: state.activeSellerId,
          marketId,
          price: row.price,
          unit: row.unit,
          sizeLabel: row.size || undefined,
          packagingLabel: row.packaging || undefined,
          availability: row.availability,
          stockQuantity: row.stockQuantity,
          lastUpdated: now,
          freshness: 'Vendor confirmed',
          active: true,
          isDemo: true,
          views: 1,
        });
      });

      if (newProducts.length > 0) {
        setState((prev) => ({
          ...prev,
          products: [...newProducts, ...prev.products],
          offers: [...newOffers, ...prev.offers],
        }));
      }

      addToast(
        `Imported ${newProducts.length} product${newProducts.length === 1 ? '' : 's'}`,
        skippedCompliance > 0
          ? `${skippedCompliance} row(s) skipped due to Pharmacy/Alcohol licensing compliance.`
          : 'All imported products are now live in Calabar retail discovery.',
        newProducts.length > 0 ? 'success' : 'warning'
      );
      return newProducts.length;
    },
    [state.activeSellerId, state.sellers, addToast]
  );

  const bulkUpdateSellerOffers = useCallback(
    (
      updates: Array<{
        offerId: string;
        price?: number;
        stockQuantity?: number;
        availability?: AvailabilityStatus;
        sponsored?: boolean;
      }>
    ) => {
      if (updates.length === 0) return;
      const now = new Date().toISOString();
      const map = new Map(updates.map((u) => [u.offerId, u]));
      setState((prev) => ({
        ...prev,
        offers: prev.offers.map((offer) => {
          const patch = map.get(offer.id);
          if (!patch) return offer;
          return {
            ...offer,
            previousPrice:
              patch.price !== undefined && patch.price !== offer.price ? offer.price : offer.previousPrice,
            price: patch.price !== undefined ? patch.price : offer.price,
            stockQuantity: patch.stockQuantity !== undefined ? patch.stockQuantity : offer.stockQuantity,
            availability: patch.availability !== undefined ? patch.availability : offer.availability,
            sponsored: patch.sponsored !== undefined ? patch.sponsored : offer.sponsored,
            lastUpdated: now,
            freshness: 'Vendor confirmed',
          };
        }),
      }));
      addToast('Bulk catalogue update saved', `Updated ${updates.length} store listings.`, 'success');
    },
    [addToast]
  );

  const updateSellerOffer = useCallback(
    (
      offerId: string,
      updates: Partial<
        Pick<ProductOffer, 'price' | 'unit' | 'stockQuantity' | 'availability' | 'active' | 'marketId' | 'sponsored'>
      >
    ) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.offers.find((o) => o.id === offerId);
        if (!target) return prev;
        const product = prev.products.find((p) => p.id === target.productId);
        const seller = prev.sellers.find((s) => s.id === target.sellerId);
        const priceChanged = updates.price !== undefined && updates.price !== target.price;

        const nextOffers = prev.offers.map((o) =>
          o.id === offerId
            ? {
                ...o,
                ...updates,
                previousPrice: priceChanged ? o.price : o.previousPrice,
                lastUpdated: now,
                freshness: 'Vendor confirmed' as PriceFreshness,
              }
            : o
        );

        const notifications = priceChanged
          ? [
              {
                id: `notif-${Date.now()}-price`,
                role: 'customer' as const,
                title: `Price updated: ${product?.name ?? 'Product'}`,
                message: `${seller?.businessName ?? 'Demo seller'} updated price to ₦${updates.price?.toLocaleString('en-NG')} per ${updates.unit ?? target.unit}.`,
                category: 'price' as const,
                createdAt: now,
                read: false,
                actionRoute: 'compare',
              },
              ...prev.notifications,
            ]
          : prev.notifications;

        return { ...prev, offers: nextOffers, notifications };
      });
      addToast('Listing updated', 'Changes saved and synced to the marketplace.', 'success');
    },
    [addToast]
  );

  const deleteSellerOffer = useCallback(
    (offerId: string) => {
      setState((prev) => ({
        ...prev,
        offers: prev.offers.filter((o) => o.id !== offerId),
      }));
      addToast('Listing removed', undefined, 'info');
    },
    [addToast]
  );

  const updateSellerProfile = useCallback(
    (sellerId: string, updates: Partial<Seller>) => {
      setState((prev) => ({
        ...prev,
        sellers: prev.sellers.map((s) => (s.id === sellerId ? { ...s, ...updates } : s)),
      }));
      addToast('Store profile updated', undefined, 'success');
    },
    [addToast]
  );

  const updateSellerVerification = useCallback(
    (sellerId: string, status: SellerVerificationStatus) => {
      setState((prev) => {
        const seller = prev.sellers.find((s) => s.id === sellerId);
        const notif: AppNotification = {
          id: `notif-${Date.now()}-ver`,
          role: 'seller',
          title: `Demo verification status: ${status}`,
          message: `Administrator updated verification for ${seller?.businessName ?? 'demo seller'} to ${status}.`,
          category: 'seller',
          createdAt: new Date().toISOString(),
          read: false,
        };
        return {
          ...prev,
          sellers: prev.sellers.map((s) => (s.id === sellerId ? { ...s, verificationStatus: status } : s)),
          notifications: [notif, ...prev.notifications],
        };
      });
      addToast(`Seller marked as ${status}`, undefined, 'success');
    },
    [addToast]
  );

  const addCategory = useCallback(
    (name: string, description: string) => {
      const cat: Category = {
        id: `cat-${Date.now()}`,
        name: name.trim(),
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description: description.trim(),
        image: CATEGORIES[0].image,
        accentBg: '#EEF4F0',
        iconKey: 'shopping-bag',
      };
      setState((prev) => ({ ...prev, categories: [...prev.categories, cat] }));
      addToast('Category added', `"${cat.name}" is now available.`, 'success');
    },
    [addToast]
  );

  const toggleMarketActive = useCallback(
    (marketId: string) => {
      setState((prev) => ({
        ...prev,
        markets: prev.markets.map((m) => (m.id === marketId ? { ...m, active: !m.active } : m)),
      }));
      addToast('Market status updated', undefined, 'info');
    },
    [addToast]
  );

  const addMarket = useCallback(
    (name: string, area: string, locationDescription: string) => {
      const mkt: Market = {
        id: `mkt-${Date.now()}`,
        name: name.trim(),
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        area: area.trim(),
        locationDescription: locationDescription.trim(),
        peakHours: '7:00 AM – 6:00 PM',
        image: MARKETS[0].image,
        accentColor: '#0F3D2E',
        popularCategories: ['cat-grains', 'cat-vegetables'],
        active: true,
      };
      setState((prev) => ({ ...prev, markets: [...prev.markets, mkt] }));
      addToast('Market added', `${mkt.name} added to Calabar directory.`, 'success');
    },
    [addToast]
  );

  const updatePriceReportStatus = useCallback(
    (reportId: string, status: PriceReportStatus) => {
      setState((prev) => ({
        ...prev,
        priceReports: prev.priceReports.map((r) => (r.id === reportId ? { ...r, status } : r)),
      }));
      addToast(`Price report marked "${status}"`, undefined, 'success');
    },
    [addToast]
  );

  const addAnnouncement = useCallback(
    (title: string, message: string, audience: PlatformAnnouncement['audience']) => {
      const ann: PlatformAnnouncement = {
        id: `ann-${Date.now()}`,
        title: title.trim(),
        message: message.trim(),
        audience,
        createdAt: new Date().toISOString(),
        active: true,
      };
      setState((prev) => ({
        ...prev,
        announcements: [ann, ...prev.announcements],
      }));
      addToast('Announcement published', `Sent to ${audience}.`, 'success');
    },
    [addToast]
  );

  const toggleAnnouncement = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    }));
  }, []);

  const resolveFlaggedReport = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        flaggedReports: prev.flaggedReports.map((f) => (f.id === id ? { ...f, status: 'Resolved' } : f)),
      }));
      addToast('Flag marked resolved', undefined, 'success');
    },
    [addToast]
  );

  const submitPriceReport = useCallback(
    (payload: {
      productName: string;
      productId?: string;
      price: number;
      unit: MeasurementUnit;
      marketId: string;
      sellerId?: string;
      observedDate: string;
      reportType: PriceReport['reportType'];
      notes?: string;
      photoAttached?: boolean;
    }) => {
      const now = new Date().toISOString();
      const seller = payload.sellerId ? state.sellers.find((s) => s.id === payload.sellerId) : undefined;
      const report: PriceReport = {
        id: `pr-${Date.now()}`,
        productName: payload.productName.trim(),
        productId: payload.productId,
        price: payload.price,
        unit: payload.unit,
        marketId: payload.marketId,
        sellerId: payload.sellerId,
        sellerName: seller?.businessName,
        observedDate: payload.observedDate,
        submittedBy: state.customerProfile.name,
        submittedAt: now,
        status: 'Pending verification',
        reportType: payload.reportType,
        notes: payload.notes?.trim(),
        photoAttached: payload.photoAttached,
        isDemo: true,
      };
      const notif: AppNotification = {
        id: `notif-${Date.now()}-pr`,
        role: 'customer',
        title: 'Price report submitted for review',
        message: `Your observation for ${report.productName} (₦${report.price.toLocaleString('en-NG')} / ${report.unit}) is pending verification.`,
        category: 'report',
        createdAt: now,
        read: false,
        actionRoute: 'price-reports',
      };
      setState((prev) => ({
        ...prev,
        priceReports: [report, ...prev.priceReports],
        notifications: [notif, ...prev.notifications],
      }));
      addToast('Price report submitted', 'Thank you for keeping Calabar market prices transparent.', 'success');
    },
    [state.sellers, state.customerProfile.name, addToast]
  );

  const submitReview = useCallback(
    (payload: {
      targetType: 'product' | 'seller';
      targetId: string;
      productId?: string;
      sellerId?: string;
      rating: number;
      comment: string;
    }) => {
      const review: Review = {
        id: `rev-${Date.now()}`,
        ...payload,
        customerName: state.customerProfile.name,
        createdAt: new Date().toISOString(),
        verifiedDemoPurchase: true,
        isDemo: true,
      };
      setState((prev) => ({
        ...prev,
        reviews: [review, ...prev.reviews],
      }));
      addToast('Review submitted', 'Visible in product and seller feedback immediately.', 'success');
    },
    [state.customerProfile.name, addToast]
  );

  const submitFlagReport = useCallback(
    (payload: {
      targetType: 'seller' | 'listing';
      targetId: string;
      targetName: string;
      reason: string;
    }) => {
      const flag: FlaggedReport = {
        id: `flag-${Date.now()}`,
        ...payload,
        reportedBy: state.customerProfile.name,
        createdAt: new Date().toISOString(),
        status: 'Open',
      };
      setState((prev) => ({
        ...prev,
        flaggedReports: [flag, ...prev.flaggedReports],
      }));
      addToast('Report sent to Admin team', 'Logged for review in the Administration Portal.', 'info');
    },
    [state.customerProfile.name, addToast]
  );

  const updateCustomerProfile = useCallback(
    (updates: Partial<CustomerProfile>) => {
      setState((prev) => ({
        ...prev,
        customerProfile: { ...prev.customerProfile, ...updates },
      }));
      addToast('Profile saved', undefined, 'success');
    },
    [addToast]
  );

  const addCustomerAddress = useCallback(
    (address: Omit<CustomerAddress, 'id'>) => {
      const next: CustomerAddress = { ...address, id: `addr-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        customerProfile: {
          ...prev.customerProfile,
          addresses: address.isDefault
            ? [next, ...prev.customerProfile.addresses.map((a) => ({ ...a, isDefault: false }))]
            : [...prev.customerProfile.addresses, next],
        },
      }));
      addToast('Address saved', undefined, 'success');
    },
    [addToast]
  );

  const removeCustomerAddress = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customerProfile: {
        ...prev.customerProfile,
        addresses: prev.customerProfile.addresses.filter((a) => a.id !== id),
      },
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback((role: PortalRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.role === role || n.role === 'all' ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const submitQuoteRequest = useCallback(
    (payload: {
      sellerId: string;
      productId?: string;
      productName: string;
      quantity: number;
      unit: MeasurementUnit;
      targetBudget?: number;
      notes: string;
      customerName?: string;
      customerPhone?: string;
      customerArea?: string;
    }): QuoteRequest | null => {
      const seller = state.sellers.find((s) => s.id === payload.sellerId);
      if (!seller) return null;
      const market = state.markets.find((m) => m.id === seller.marketId);
      const now = new Date().toISOString();
      const quoteNumber = `QT-2026-${Math.floor(410 + Math.random() * 580)}`;

      const quote: QuoteRequest = {
        id: `qt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        quoteNumber,
        sellerId: seller.id,
        sellerName: seller.businessName,
        marketId: seller.marketId,
        marketName: market?.name ?? 'Calabar Market',
        productId: payload.productId,
        productName: payload.productName.trim(),
        quantity: payload.quantity,
        unit: payload.unit,
        targetBudget: payload.targetBudget,
        customerName: payload.customerName?.trim() || state.customerProfile.name,
        customerPhone: payload.customerPhone?.trim() || state.customerProfile.phone,
        customerArea: payload.customerArea?.trim() || state.customerProfile.defaultArea,
        notes: payload.notes.trim(),
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
        isDemo: true,
      };

      const alert = createQuoteRequestAlert(quote);
      const sellerNotif: AppNotification = {
        id: `notif-${Date.now()}-qt`,
        role: 'seller',
        title: `New quote request ${quoteNumber}`,
        message: `${quote.customerName} requested ${quote.quantity}× ${quote.productName} (${quote.unit}).`,
        category: 'seller',
        createdAt: now,
        read: false,
        actionRoute: 'seller-quotes',
      };

      setState((prev) => ({
        ...prev,
        quoteRequests: [quote, ...prev.quoteRequests],
        sellerAlerts: [alert, ...prev.sellerAlerts].slice(0, 40),
        notifications: [sellerNotif, ...prev.notifications],
      }));

      addToast(
        `Quote request ${quoteNumber} sent`,
        `${seller.businessName} has been alerted instantly in the Seller Portal.`,
        'success'
      );
      return quote;
    },
    [state.sellers, state.markets, state.customerProfile, addToast]
  );

  const respondToQuoteRequest = useCallback(
    (quoteId: string, status: QuoteRequestStatus, quotedPrice?: number, sellerReply?: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.quoteRequests.find((q) => q.id === quoteId);
        if (!target) return prev;
        const custNotif: AppNotification = {
          id: `notif-${Date.now()}-qreply`,
          role: 'customer',
          title:
            status === 'Quoted'
              ? `Quote ${target.quoteNumber} ready from ${target.sellerName}`
              : `Quote ${target.quoteNumber} declined`,
          message:
            status === 'Quoted' && quotedPrice
              ? `Offered ₦${quotedPrice.toLocaleString('en-NG')} for ${target.quantity}× ${target.productName}. ${sellerReply ?? ''}`.trim()
              : sellerReply || 'Seller could not fulfil this custom quote at the moment.',
          category: 'seller',
          createdAt: now,
          read: false,
          actionRoute: 'account',
        };

        return {
          ...prev,
          quoteRequests: prev.quoteRequests.map((q) =>
            q.id === quoteId
              ? {
                  ...q,
                  status,
                  quotedPrice: quotedPrice ?? q.quotedPrice,
                  sellerReply: sellerReply?.trim() || q.sellerReply,
                  updatedAt: now,
                }
              : q
          ),
          sellerAlerts: prev.sellerAlerts.map((a) =>
            a.quoteId === quoteId ? { ...a, acknowledged: true } : a
          ),
          notifications: [custNotif, ...prev.notifications],
        };
      });
      addToast(
        status === 'Quoted' ? 'Demo quote sent to customer' : 'Quote request declined',
        undefined,
        status === 'Quoted' ? 'success' : 'info'
      );
    },
    [addToast]
  );

  const acknowledgeSellerAlert = useCallback((alertId: string) => {
    setState((prev) => ({
      ...prev,
      sellerAlerts: prev.sellerAlerts.map((a) =>
        a.id === alertId ? { ...a, acknowledged: true } : a
      ),
    }));
  }, []);

  const acknowledgeAllSellerAlerts = useCallback((sellerId: string) => {
    setState((prev) => ({
      ...prev,
      sellerAlerts: prev.sellerAlerts.map((a) =>
        a.sellerId === sellerId || (sellerId === 'sel-ekanem' && a.sellerId === 'all')
          ? { ...a, acknowledged: true }
          : a
      ),
    }));
  }, []);

  const setSellerAutoAlertsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      sellerAutoAlertsEnabled: enabled,
    }));
  }, []);

  const syncOfflineCacheNow = useCallback(
    async (silent = false) => {
      setIsCachingOffline(true);
      try {
        const meta = await saveOfflineCacheToIDB({
          markets: state.markets,
          categories: state.categories,
          sellers: state.sellers,
          products: state.products,
          offers: state.offers,
          shoppingLists: state.shoppingLists,
        });
        setOfflineCacheMeta(meta);
        if (!silent) {
          addToast(
            'Calabar data cached for offline use',
            `${meta.offerCount} market prices & ${meta.shoppingListCount} shopping lists saved to IndexedDB.`,
            'success'
          );
        }
      } catch {
        if (!silent) {
          addToast(
            'Offline cache unavailable',
            'Your browser prevented writing to IndexedDB storage.',
            'warning'
          );
        }
      } finally {
        setIsCachingOffline(false);
      }
    },
    [
      state.markets,
      state.categories,
      state.sellers,
      state.products,
      state.offers,
      state.shoppingLists,
      addToast,
    ]
  );

  const clearOfflineCache = useCallback(async () => {
    try {
      await clearOfflineCacheInIDB();
      setOfflineCacheMeta(null);
      addToast(
        'Offline IndexedDB cache cleared',
        'You can re-cache Calabar market prices and shopping lists at any time.',
        'info'
      );
    } catch {
      addToast('Could not clear offline cache', undefined, 'warning');
    }
  }, [addToast]);

  const updateSellerSubscription = useCallback(
    (sellerId: string, tier: SubscriptionTier) => {
      setState((prev) => ({
        ...prev,
        sellers: prev.sellers.map((s) => (s.id === sellerId ? { ...s, subscriptionTier: tier } : s)),
      }));
      addToast('Subscription plan updated', `Business plan set to ${tier}.`, 'success');
    },
    [addToast]
  );

  const updateSellerCompliance = useCallback(
    (
      sellerId: string,
      updates: { pharmacyVerified?: boolean; alcoholLicensed?: boolean; featuredBusiness?: boolean }
    ) => {
      setState((prev) => ({
        ...prev,
        sellers: prev.sellers.map((s) => (s.id === sellerId ? { ...s, ...updates } : s)),
      }));
      addToast('Business compliance updated', undefined, 'success');
    },
    [addToast]
  );

  const mergeDuplicateProduct = useCallback(
    (duplicateProductId: string, canonicalProductId: string) => {
      if (duplicateProductId === canonicalProductId) return;
      setState((prev) => ({
        ...prev,
        offers: prev.offers.map((o) =>
          o.productId === duplicateProductId ? { ...o, productId: canonicalProductId } : o
        ),
        products: prev.products.filter((p) => p.id !== duplicateProductId),
      }));
      addToast(
        'Duplicate listing merged',
        'All seller offers were consolidated under the canonical product record.',
        'success'
      );
    },
    [addToast]
  );

  const registerCustomerAccount = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      phone: string;
      calabarZone: CalabarZone;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      if (state.registeredUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const salt = Math.random().toString(36).slice(2, 10);
      const passwordHash = await hashPasswordWithSalt(payload.password, salt);
      const account: RegisteredUserAccount = {
        id: `usr-${Date.now()}`,
        role: 'customer',
        fullName: payload.fullName.trim(),
        email: normalizedEmail,
        phone: payload.phone.trim(),
        passwordHash,
        salt,
        calabarZone: payload.calabarZone,
        createdAt: new Date().toISOString(),
      };
      const initials = payload.fullName
        .trim()
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

      setState((prev) => ({
        ...prev,
        registeredUsers: [account, ...prev.registeredUsers],
        currentUserId: account.id,
        customerProfile: {
          ...prev.customerProfile,
          name: account.fullName,
          email: account.email,
          phone: account.phone,
          defaultArea: account.calabarZone,
          avatarInitials: initials || 'CU',
        },
      }));
      setSelectedLocation(payload.calabarZone);
      addToast('Welcome to MARKETMATE AI', `Signed in as ${account.fullName}.`, 'success');
      return { ok: true };
    },
    [state.registeredUsers, addToast]
  );

  const registerBusinessAccount = useCallback(
    async (payload: {
      businessName: string;
      ownerName: string;
      businessType: BusinessType;
      zone: CalabarZone;
      address: string;
      phone: string;
      email: string;
      businessHours: string;
      primaryCategoryId: string;
      subscriptionTier: SubscriptionTier;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      if (state.registeredUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { ok: false, error: 'An account with this business email already exists.' };
      }
      const salt = Math.random().toString(36).slice(2, 10);
      const passwordHash = await hashPasswordWithSalt(payload.password, salt);
      const sellerId = `sel-${Date.now()}`;
      const marketMatch =
        state.markets.find((m) => m.zone === payload.zone) ?? state.markets[0];
      const baseCoords = CALABAR_ZONE_COORDS[payload.zone] ?? { lat: 4.9757, lng: 8.3417 };
      const initials = payload.businessName
        .trim()
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

      const newSeller: Seller = {
        id: sellerId,
        businessName: payload.businessName.trim(),
        ownerName: payload.ownerName.trim(),
        marketId: marketMatch.id,
        stallNumber: payload.address.trim(),
        address: payload.address.trim(),
        description: `${payload.businessType} located in ${payload.zone}, Calabar.`,
        categories: [payload.primaryCategoryId],
        rating: 5.0,
        reviewCount: 0,
        verificationStatus: 'Pending Review',
        phone: payload.phone.trim(),
        whatsapp: payload.phone.trim(),
        email: normalizedEmail,
        businessHours: payload.businessHours.trim(),
        joinedDate: new Date().toISOString().slice(0, 10),
        avatarInitials: initials || 'BZ',
        avatarColor: '#0F3D2E',
        isDemo: true,
        responseTime: 'Usually replies in 15 mins',
        businessType: payload.businessType,
        zone: payload.zone,
        coordinates: baseCoords,
        subscriptionTier: payload.subscriptionTier,
        pharmacyVerified: false,
        alcoholLicensed: false,
      };

      const account: RegisteredUserAccount = {
        id: `usr-${Date.now() + 1}`,
        role: 'seller',
        fullName: payload.ownerName.trim(),
        email: normalizedEmail,
        phone: payload.phone.trim(),
        passwordHash,
        salt,
        calabarZone: payload.zone,
        sellerId,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        sellers: [newSeller, ...prev.sellers],
        registeredUsers: [account, ...prev.registeredUsers],
        currentUserId: account.id,
        activeSellerId: sellerId,
      }));
      setNav({ role: 'seller', page: 'seller-dashboard' });
      addToast(
        'Business registered',
        `${newSeller.businessName} created and queued for Admin verification.`,
        'success'
      );
      return { ok: true };
    },
    [state.registeredUsers, state.markets, addToast]
  );

  const loginAccount = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const normalized = email.trim().toLowerCase();
      const user = state.registeredUsers.find((u) => u.email.toLowerCase() === normalized);
      if (!user) {
        return { ok: false, error: 'No registered account found for that email. Register above first.' };
      }
      const computed = await hashPasswordWithSalt(password, user.salt);
      if (computed !== user.passwordHash) {
        return { ok: false, error: 'Incorrect password.' };
      }
      setState((prev) => ({
        ...prev,
        currentUserId: user.id,
        activeSellerId: user.sellerId || prev.activeSellerId,
      }));
      if (user.role === 'seller') {
        setNav({ role: 'seller', page: 'seller-dashboard' });
      }
      addToast('Signed in', `Welcome back, ${user.fullName}.`, 'success');
      return { ok: true };
    },
    [state.registeredUsers, addToast]
  );

  const logoutAccount = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    addToast('Signed out', 'Continuing in demo browsing mode.', 'info');
  }, [addToast]);

  const recordProductView = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      recentlyViewedProductIds: [
        productId,
        ...prev.recentlyViewedProductIds.filter((id) => id !== productId),
      ].slice(0, 8),
      offers: prev.offers.map((o) =>
        o.productId === productId ? { ...o, views: o.views + 1 } : o
      ),
    }));
  }, []);

  const recordSearchQuery = useCallback((query: string, matchedCount = 1) => {
    const cleaned = query.trim();
    if (cleaned.length < 2) return;
    const now = new Date().toISOString();
    setState((prev) => {
      const lower = cleaned.toLowerCase();
      const existingTrend = prev.searchTrends.find((t) => t.query.toLowerCase() === lower);
      const nextTrends = existingTrend
        ? prev.searchTrends.map((t) =>
            t.query.toLowerCase() === lower
              ? { ...t, count: t.count + 1, lastSearchedAt: now, matchedProductsCount: matchedCount }
              : t
          )
        : [{ query: cleaned, count: 1, lastSearchedAt: now, matchedProductsCount: matchedCount }, ...prev.searchTrends];
      return {
        ...prev,
        recentSearches: [
          cleaned,
          ...prev.recentSearches.filter((q) => q.toLowerCase() !== lower),
        ].slice(0, 8),
        searchTrends: nextTrends.sort((a, b) => b.count - a.count).slice(0, 20),
      };
    });
  }, []);

  const submitCustomerEnquiry = useCallback(
    (payload: {
      sellerId: string;
      productId?: string;
      productName: string;
      message: string;
      channel?: CustomerEnquiry['channel'];
    }) => {
      const seller = state.sellers.find((s) => s.id === payload.sellerId);
      if (!seller) return;
      const enquiry: CustomerEnquiry = {
        id: `enq-${Date.now()}`,
        sellerId: seller.id,
        sellerName: seller.businessName,
        productId: payload.productId,
        productName: payload.productName,
        customerName: state.customerProfile.name,
        customerPhone: state.customerProfile.phone,
        message: payload.message.trim(),
        channel: payload.channel || 'In-app Enquiry',
        status: 'New',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        customerEnquiries: [enquiry, ...prev.customerEnquiries],
      }));
      addToast('Enquiry sent', `${seller.businessName} received your message.`, 'success');
    },
    [state.sellers, state.customerProfile, addToast]
  );

  const replyCustomerEnquiry = useCallback(
    (enquiryId: string, reply: string) => {
      setState((prev) => ({
        ...prev,
        customerEnquiries: prev.customerEnquiries.map((e) =>
          e.id === enquiryId ? { ...e, status: 'Replied', sellerReply: reply.trim() } : e
        ),
      }));
      addToast('Reply sent to customer', undefined, 'success');
    },
    [addToast]
  );

  const currentUser = state.registeredUsers.find((u) => u.id === state.currentUserId) ?? null;

  return (
    <AppContext.Provider
      value={{
        ...state,
        nav,
        toasts,
        selectedLocation,
        setSelectedLocation,
        navigate,
        switchRole,
        setActiveSellerId,
        addToast,
        dismissToast,
        resetDemoData,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        replaceCartOfferSeller,
        clearCart,
        placeOrder,
        updateOrderStatus,
        toggleSavedProduct,
        toggleSavedSeller,
        createShoppingList,
        updateShoppingList,
        deleteShoppingList,
        addShoppingListToCart,
        addSellerProduct,
        bulkImportSellerProducts,
        bulkUpdateSellerOffers,
        updateSellerOffer,
        deleteSellerOffer,
        updateSellerProfile,
        updateSellerSubscription,
        updateSellerCompliance,
        mergeDuplicateProduct,
        currentUser,
        registerCustomerAccount,
        registerBusinessAccount,
        loginAccount,
        logoutAccount,
        recordProductView,
        recordSearchQuery,
        submitCustomerEnquiry,
        replyCustomerEnquiry,
        updateSellerVerification,
        addCategory,
        toggleMarketActive,
        addMarket,
        updatePriceReportStatus,
        addAnnouncement,
        toggleAnnouncement,
        resolveFlaggedReport,
        submitPriceReport,
        submitReview,
        submitFlagReport,
        updateCustomerProfile,
        addCustomerAddress,
        removeCustomerAddress,
        markNotificationRead,
        markAllNotificationsRead,
        submitQuoteRequest,
        respondToQuoteRequest,
        acknowledgeSellerAlert,
        acknowledgeAllSellerAlerts,
        setSellerAutoAlertsEnabled,
        isOnline,
        simulatedOffline,
        setSimulatedOffline,
        effectiveOffline,
        offlineCacheMeta,
        isCachingOffline,
        syncOfflineCacheNow,
        clearOfflineCache,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
