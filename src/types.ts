export type PortalRole = 'customer' | 'seller' | 'admin';

export type MeasurementUnit =
  | 'kg'
  | 'mudu'
  | 'paint bucket'
  | 'basket'
  | 'heap'
  | 'bunch'
  | 'piece'
  | '5kg bag'
  | '50kg bag'
  | 'litre'
  | 'bottle'
  | 'crate'
  | 'pack'
  | 'tuber';

export type PriceFreshness =
  | 'Vendor confirmed'
  | 'Recently updated'
  | 'Community reported'
  | 'Demo data';

export type AvailabilityStatus = 'In stock' | 'Limited stock' | 'Out of stock';

export type SellerVerificationStatus =
  | 'Demo Verified'
  | 'Pending Review'
  | 'Unverified Demo'
  | 'Rejected';

export type OrderStatus =
  | 'Order submitted'
  | 'Seller reviewing'
  | 'Accepted'
  | 'Preparing'
  | 'Ready for pickup'
  | 'Out for delivery'
  | 'Completed'
  | 'Cancelled';

export type PriceReportStatus =
  | 'Pending verification'
  | 'Community reported'
  | 'Seller confirmed'
  | 'Admin verified';

export interface Market {
  id: string;
  name: string;
  slug: string;
  area: string;
  locationDescription: string;
  peakHours: string;
  image: string;
  accentColor: string;
  popularCategories: string[];
  active: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  accentBg: string;
  iconKey: string;
}

export interface Seller {
  id: string;
  businessName: string;
  ownerName: string;
  marketId: string;
  stallNumber: string;
  description: string;
  categories: string[];
  rating: number;
  reviewCount: number;
  verificationStatus: SellerVerificationStatus;
  phone: string;
  email: string;
  businessHours: string;
  joinedDate: string;
  avatarInitials: string;
  avatarColor: string;
  isDemo: true;
  responseTime: string;
}

export interface PriceHistoryPoint {
  date: string;
  price: number;
}

export interface ProductOffer {
  id: string;
  productId: string;
  sellerId: string;
  marketId: string;
  price: number;
  previousPrice?: number;
  unit: MeasurementUnit;
  availability: AvailabilityStatus;
  stockQuantity: number;
  lastUpdated: string; // ISO string
  freshness: PriceFreshness;
  active: boolean;
  isDemo: true;
  views: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  image: string;
  tags: string[];
  featured?: boolean;
  trending?: boolean;
  defaultUnit: MeasurementUnit;
  priceHistory: PriceHistoryPoint[]; // Clearly labelled as simulated
  isDemo: true;
}

export interface CartItem {
  offerId: string;
  productId: string;
  sellerId: string;
  marketId: string;
  productName: string;
  sellerName: string;
  marketName: string;
  unit: MeasurementUnit;
  unitPrice: number;
  quantity: number;
  image: string;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  timestamp: string;
  note: string;
  simulated: boolean;
}

export type PaymentChannel = 'card' | 'transfer' | 'ussd' | 'pod';

export type PaymentStatus = 'Payment Confirmed' | 'Pay on Delivery Reserved';

export interface PaymentReceipt {
  reference: string;
  authorizationCode: string;
  channel: PaymentChannel;
  channelLabel: string;
  status: PaymentStatus;
  amount: number;
  paidAt: string;
  gateway: string;
  maskedDetail: string;
}

export type OrderPaymentMethod =
  | 'Debit / Credit Card'
  | 'Instant Bank Transfer'
  | 'Bank USSD'
  | 'Pay on Delivery'
  | 'Simulated Transfer (Demo)'
  | 'Simulated Pay on Delivery (Demo)';

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  deliveryMethod: 'Home delivery' | 'Market pickup';
  deliveryAddress: string;
  calabarArea: string;
  deliveryInstructions: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  promoCode?: string;
  total: number;
  status: OrderStatus;
  paymentMethod: OrderPaymentMethod;
  paymentReceipt?: PaymentReceipt;
  createdAt: string;
  updatedAt: string;
  timeline: OrderTimelineEntry[];
  sellerIds: string[];
  isDemo: true;
}

export interface ShoppingListItem {
  id: string;
  productId: string;
  offerId: string;
  quantity: number;
  checked?: boolean;
}

export interface ShoppingList {
  id: string;
  name: string;
  budget: number;
  items: ShoppingListItem[];
  updatedAt: string;
  isPopularTemplate?: boolean;
  description?: string;
}

export interface PriceReport {
  id: string;
  productName: string;
  productId?: string;
  price: number;
  unit: MeasurementUnit;
  marketId: string;
  sellerId?: string;
  sellerName?: string;
  observedDate: string;
  submittedBy: string;
  submittedAt: string;
  status: PriceReportStatus;
  reportType: 'New price observation' | 'Outdated price flag';
  notes?: string;
  photoAttached?: boolean;
  isDemo: true;
}

export interface Review {
  id: string;
  targetType: 'product' | 'seller';
  targetId: string;
  productId?: string;
  sellerId?: string;
  customerName: string;
  rating: number;
  comment: string;
  createdAt: string;
  verifiedDemoPurchase: boolean;
  isDemo: true;
}

export interface AppNotification {
  id: string;
  role: PortalRole | 'all';
  title: string;
  message: string;
  category: 'order' | 'price' | 'seller' | 'system' | 'report';
  createdAt: string;
  read: boolean;
  actionRoute?: string;
}

export interface CustomerAddress {
  id: string;
  label: string;
  area: string;
  street: string;
  landmark: string;
  isDefault: boolean;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredMarketId: string;
  defaultArea: string;
  avatarInitials: string;
  addresses: CustomerAddress[];
  notificationsEnabled: boolean;
  priceDropAlerts: boolean;
}

export interface FlaggedReport {
  id: string;
  targetType: 'seller' | 'listing';
  targetId: string;
  targetName: string;
  reason: string;
  reportedBy: string;
  createdAt: string;
  status: 'Open' | 'Resolved';
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  audience: 'All Users' | 'Customers' | 'Sellers';
  createdAt: string;
  active: boolean;
}

export interface AssistantProductCard {
  offerId: string;
  productId: string;
  productName: string;
  sellerName: string;
  marketName: string;
  price: number;
  unit: MeasurementUnit;
  freshness: PriceFreshness;
  availability: AvailabilityStatus;
  image: string;
}

export interface AssistantSuggestedItem {
  offerId: string;
  productId: string;
  productName: string;
  sellerName: string;
  marketName: string;
  unit: MeasurementUnit;
  unitPrice: number;
  quantity: number;
}

export interface AssistantComparisonRow {
  offerId: string;
  productName: string;
  sellerName: string;
  marketName: string;
  price: number;
  unit: MeasurementUnit;
  lastUpdated: string;
  freshness: PriceFreshness;
  availability: AvailabilityStatus;
}

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  products?: AssistantProductCard[];
  shoppingList?: {
    title: string;
    budget: number;
    items: AssistantSuggestedItem[];
    totalCost: number;
    remainingBudget: number;
    savingsNote?: string;
  };
  comparisons?: {
    productQuery: string;
    rows: AssistantComparisonRow[];
    unitNote: string;
  };
  followUpSuggestions?: string[];
  source?: 'gemini' | 'local';
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export type QuoteRequestStatus = 'Pending' | 'Quoted' | 'Declined';

export interface QuoteRequest {
  id: string;
  quoteNumber: string;
  sellerId: string;
  sellerName: string;
  marketId: string;
  marketName: string;
  productId?: string;
  productName: string;
  quantity: number;
  unit: MeasurementUnit;
  targetBudget?: number;
  customerName: string;
  customerPhone: string;
  customerArea: string;
  notes: string;
  status: QuoteRequestStatus;
  quotedPrice?: number;
  sellerReply?: string;
  createdAt: string;
  updatedAt: string;
  isDemo: true;
}

export type SellerAlertType = 'order_status' | 'quote_request';

export interface SellerAlert {
  id: string;
  sellerId: string;
  type: SellerAlertType;
  title: string;
  message: string;
  createdAt: string;
  acknowledged: boolean;
  customerName: string;
  orderId?: string;
  orderNumber?: string;
  previousStatus?: OrderStatus;
  newStatus?: OrderStatus;
  quoteId?: string;
  quoteNumber?: string;
  productName?: string;
  quantity?: number;
  unit?: MeasurementUnit;
  amount?: number;
}

