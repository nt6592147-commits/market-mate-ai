import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Camera,
  Check,
  Crown,
  DollarSign,
  Edit3,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Package,
  PlusCircle,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { ProductPhotoScannerModal } from '../../components/ProductPhotoScannerModal';
import { SafeImage } from '../../components/SafeImage';
import { SellerAlertModal } from '../../components/SellerAlertModal';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../data/assets';
import {
  AvailabilityStatus,
  BusinessType,
  CalabarZone,
  MeasurementUnit,
  OrderStatus,
  RegulatoryType,
  VisionExtractedProduct,
} from '../../types';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';
import {
  parseCsvProductImport,
  SUBSCRIPTION_PLANS,
} from '../../utils/geoAndRetail';
import { getPendingSellerAlerts, SIMULATED_QUOTE_TEMPLATES } from '../../utils/voiceAndAlerts';

const UNITS: MeasurementUnit[] = [
  '400ml bottle',
  '250ml bottle',
  '500ml bottle',
  '750ml bottle',
  '70g pack',
  '40-pack carton',
  'unit',
  'pack',
  'bottle',
  'carton',
  'box',
  'strip',
  'tube',
  'jar',
  'kg',
  'mudu',
  'paint bucket',
  'basket',
  'heap',
  'bunch',
  'piece',
  '5kg bag',
  '50kg bag',
  'litre',
  'crate',
  'tuber',
];

const BUSINESS_TYPES: BusinessType[] = [
  'Supermarket',
  'Minimart',
  'Pharmacy',
  'Cosmetics Store',
  'Wine & Beverage Store',
  'Electronics Store',
  'Fashion Boutique',
  'Household & Cleaning Store',
  'Traditional Market Stall',
  'Retail Store',
];

const ZONES: CalabarZone[] = [
  'Marian',
  'Watt Market',
  '8 Miles',
  'Ikot Ansa',
  'Calabar Municipal',
  'Calabar South',
];

const STUDIO_IMAGES = [
  { label: 'Skincare & Lotion', src: ASSETS.skincareLotion },
  { label: 'Supermarket & Noodles', src: ASSETS.supermarketNoodles },
  { label: 'Wine & Beverages', src: ASSETS.wineBeverages },
  { label: 'Cleaning & Pharmacy', src: ASSETS.cleaningPharmacy },
  { label: 'Rice & Grains', src: ASSETS.rice },
  { label: 'Fresh Fish & Seafood', src: ASSETS.fish },
  { label: 'Palm Oil & Spices', src: ASSETS.palmOilSpices },
  { label: 'Tomatoes & Greens', src: ASSETS.tomatoesVegetables },
  { label: 'Yams & Garri', src: ASSETS.yamsPlantains },
];

const SAMPLE_CSV = `name,brand,category,size,unit,price,stock,availability,description
Nivea Cocoa Butter Body Lotion,Nivea,Skincare & Personal Care,400ml,400ml bottle,5400,28,In stock,Deep moisture cocoa butter lotion for daily skincare
Indomie Onion Chicken Noodles,Indomie,Supermarket Essentials,70g x 40,40-pack carton,11400,15,In stock,Full retail carton of Indomie Onion Chicken flavour
Hypo Bleach 1L,Hypo,Cleaning Products,1L,bottle,1350,40,In stock,Multi-purpose household disinfectant and whitening bleach`;

export const SellerPortal: React.FC = () => {
  const {
    nav,
    navigate,
    sellers,
    activeSellerId,
    setActiveSellerId,
    products,
    offers,
    markets,
    categories,
    orders,
    reviews,
    notifications,
    quoteRequests,
    sellerAlerts,
    sellerAutoAlertsEnabled,
    searchTrends,
    customerEnquiries,
    addSellerProduct,
    bulkImportSellerProducts,
    bulkUpdateSellerOffers,
    updateSellerOffer,
    deleteSellerOffer,
    updateSellerProfile,
    updateSellerSubscription,
    updateOrderStatus,
    markNotificationRead,
    markAllNotificationsRead,
    submitQuoteRequest,
    respondToQuoteRequest,
    replyCustomerEnquiry,
    acknowledgeSellerAlert,
    acknowledgeAllSellerAlerts,
    setSellerAutoAlertsEnabled,
    addToast,
  } = useApp();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [quoteReplyDrafts, setQuoteReplyDrafts] = useState<Record<string, { price: string; note: string }>>({});
  const [enquiryReplyDrafts, setEnquiryReplyDrafts] = useState<Record<string, string>>({});
  const lastSeenAlertIdRef = useRef<string | null>(null);
  const simQuoteCursorRef = useRef(0);

  const seller = sellers.find((s) => s.id === activeSellerId) ?? sellers[0];
  const sellerMarket = markets.find((m) => m.id === seller.marketId);
  const currentPlan = SUBSCRIPTION_PLANS[seller.subscriptionTier ?? 'FREE'];

  const sellerOffers = useMemo(
    () =>
      offers
        .filter((o) => o.sellerId === seller.id)
        .map((offer) => ({
          offer,
          product: products.find((p) => p.id === offer.productId),
          market: markets.find((m) => m.id === offer.marketId),
        }))
        .filter(
          (
            x
          ): x is {
            offer: (typeof offers)[number];
            product: (typeof products)[number];
            market: (typeof markets)[number] | undefined;
          } => Boolean(x.product)
        ),
    [offers, products, markets, seller.id]
  );

  const sellerOrders = useMemo(() => {
    return orders.filter(
      (o) =>
        o.sellerIds.includes(seller.id) ||
        (seller.id === 'sel-marian-supermarket' && o.status === 'Order submitted')
    );
  }, [orders, seller.id]);

  const sellerNotifs = notifications.filter((n) => n.role === 'seller' || n.role === 'all');
  const unreadNotifs = sellerNotifs.filter((n) => !n.read).length;

  const sellerQuotes = useMemo(
    () => quoteRequests.filter((q) => q.sellerId === seller.id),
    [quoteRequests, seller.id]
  );
  const pendingQuotesCount = sellerQuotes.filter((q) => q.status === 'Pending').length;

  const sellerEnquiries = useMemo(
    () => customerEnquiries.filter((e) => e.sellerId === seller.id),
    [customerEnquiries, seller.id]
  );
  const newEnquiriesCount = sellerEnquiries.filter((e) => e.status === 'New').length;

  const pendingSellerAlerts = useMemo(
    () => getPendingSellerAlerts(sellerAlerts, seller.id),
    [sellerAlerts, seller.id]
  );

  useEffect(() => {
    if (pendingSellerAlerts.length === 0) return;
    const latestId = pendingSellerAlerts[0].id;
    if (sellerAutoAlertsEnabled && lastSeenAlertIdRef.current !== latestId) {
      lastSeenAlertIdRef.current = latestId;
      setAlertModalOpen(true);
    }
  }, [pendingSellerAlerts, sellerAutoAlertsEnabled]);

  const handleSimulateIncomingQuote = () => {
    const template =
      SIMULATED_QUOTE_TEMPLATES[simQuoteCursorRef.current % SIMULATED_QUOTE_TEMPLATES.length];
    simQuoteCursorRef.current += 1;
    const firstOffer = sellerOffers[0];
    submitQuoteRequest({
      sellerId: seller.id,
      productId: firstOffer?.product.id,
      productName: firstOffer?.product.name ?? template.productName,
      quantity: template.quantity,
      unit: firstOffer?.offer.unit ?? template.unit,
      targetBudget: firstOffer
        ? Math.round(firstOffer.offer.price * template.quantity * 0.92)
        : template.targetBudget,
      notes: template.notes,
      customerName: template.customerName,
      customerPhone: template.customerPhone,
      customerArea: template.customerArea,
    });
  };

  // KPIs
  const totalProducts = sellerOffers.length;
  const activeListings = sellerOffers.filter((x) => x.offer.active).length;
  const incomingOrders = sellerOrders.filter((o) =>
    ['Order submitted', 'Seller reviewing', 'Accepted', 'Preparing'].includes(o.status)
  ).length;
  const totalViews = sellerOffers.reduce((sum, x) => sum + x.offer.views, 0);

  // Add Product form state
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newSize, setNewSize] = useState('');
  const [newPackaging, setNewPackaging] = useState('');
  const [newCatId, setNewCatId] = useState(categories[0]?.id ?? 'cat-supermarket');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newUnit, setNewUnit] = useState<MeasurementUnit>('unit');
  const [newStock, setNewStock] = useState('25');
  const [newAvail, setNewAvail] = useState<AvailabilityStatus>('In stock');
  const [newMarketId, setNewMarketId] = useState(seller.marketId);
  const [newRegType, setNewRegType] = useState<RegulatoryType>('standard');
  const [newSponsored, setNewSponsored] = useState(false);
  const [newImage, setNewImage] = useState<string>(ASSETS.supermarketNoodles);
  const [formErr, setFormErr] = useState('');

  // CSV Bulk Import state
  const [csvText, setCsvText] = useState('');
  const csvPreview = useMemo(() => (csvText.trim() ? parseCsvProductImport(csvText) : null), [csvText]);

  // Inline Price Editor drafts (supports Bulk Save)
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Store Profile form
  const [storeName, setStoreName] = useState(seller.businessName);
  const [storeType, setStoreType] = useState<BusinessType>(seller.businessType ?? 'Supermarket');
  const [storeZone, setStoreZone] = useState<CalabarZone>(seller.zone ?? 'Marian');
  const [storeAddress, setStoreAddress] = useState(seller.address ?? seller.stallNumber);
  const [storeDesc, setStoreDesc] = useState(seller.description);
  const [storePhone, setStorePhone] = useState(seller.phone);
  const [storeWhatsapp, setStoreWhatsapp] = useState(seller.whatsapp ?? seller.phone);
  const [storeHours, setStoreHours] = useState(seller.businessHours);
  const [storeMarketId, setStoreMarketId] = useState(seller.marketId);

  const [autoAcceptPickup, setAutoAcceptPickup] = useState(true);
  const [dailyPriceReminder, setDailyPriceReminder] = useState(true);

  const navItems = [
    { id: 'seller-overview', label: 'Overview & Demand', icon: LayoutDashboard },
    { id: 'seller-products', label: 'My Catalogue', icon: Package },
    { id: 'seller-add-product', label: 'Add / Scan Product', icon: PlusCircle },
    { id: 'seller-bulk-import', label: 'CSV Bulk Import', icon: FileSpreadsheet },
    { id: 'seller-prices', label: 'Prices & Bulk Edit', icon: DollarSign },
    { id: 'seller-enquiries', label: 'Customer Enquiries', icon: MessageSquare, badge: newEnquiriesCount },
    { id: 'seller-quotes', label: 'Quote Requests', icon: FileText, badge: pendingQuotesCount },
    { id: 'seller-orders', label: 'Order Requests', icon: ShoppingBag, badge: incomingOrders },
    { id: 'seller-subscription', label: 'Plans & Sponsored', icon: Crown },
    { id: 'seller-customers', label: 'Shoppers', icon: Users },
    { id: 'seller-reviews', label: 'Reviews', icon: Star },
    { id: 'seller-profile', label: 'Business Profile', icon: Store },
    { id: 'seller-notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs },
    { id: 'seller-settings', label: 'Settings', icon: Settings },
  ];

  const activePage = nav.page.startsWith('seller-') ? nav.page : 'seller-overview';

  const handlePhotoExtracted = (extracted: VisionExtractedProduct, previewUrl: string | null) => {
    setNewName(extracted.productName);
    setNewBrand(extracted.brand || '');
    setNewSize(extracted.size || '');
    setNewPackaging(extracted.packaging || '');
    setNewDesc(extracted.description || '');
    if (extracted.categoryId && categories.some((c) => c.id === extracted.categoryId)) {
      setNewCatId(extracted.categoryId);
    }
    if (extracted.unit) {
      setNewUnit(extracted.unit);
    }
    if (previewUrl) {
      setNewImage(previewUrl);
    }
    addToast(
      'AI filled product fields',
      'Review the extracted details, enter your store price in Naira, and publish.',
      'success'
    );
  };

  const handleAddProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(newPrice);
    if (!newName.trim() || !numericPrice || numericPrice < 50) {
      setFormErr('Please enter a product name and a valid Naira price (minimum ₦50).');
      return;
    }
    setFormErr('');
    const ok = addSellerProduct({
      name: newName,
      brand: newBrand || undefined,
      size: newSize || undefined,
      packaging: newPackaging || undefined,
      categoryId: newCatId,
      description: newDesc || `Available in-store at ${seller.businessName}, Calabar.`,
      price: numericPrice,
      unit: newUnit,
      stockQuantity: Math.max(0, Number(newStock) || 0),
      availability: newAvail,
      marketId: newMarketId,
      image: newImage,
      regulatoryType: newRegType,
      sponsored: newSponsored,
    });
    if (!ok) {
      setFormErr(
        'Listing blocked by regulatory compliance rules. Pharmacy OTC items require a Verified Pharmacy account, alcoholic drinks require a Licensed Alcohol retailer, and prescription drugs are prohibited.'
      );
      return;
    }
    setNewName('');
    setNewBrand('');
    setNewSize('');
    setNewPackaging('');
    setNewDesc('');
    setNewPrice('');
    setNewRegType('standard');
    setNewSponsored(false);
    navigate({ page: 'seller-products' });
  };

  const handleBulkSavePrices = () => {
    const updates = Object.entries(priceDrafts)
      .map(([offerId, rawPrice]) => ({ offerId, price: Number(rawPrice) }))
      .filter((u) => Number.isFinite(u.price) && u.price >= 50);
    if (updates.length === 0) {
      addToast('No price edits pending', 'Change one or more Naira prices first.', 'info');
      return;
    }
    bulkUpdateSellerOffers(updates);
    setPriceDrafts({});
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCsvText(reader.result);
    };
    reader.readAsText(file);
  };

  const handleImportCsv = () => {
    if (!csvPreview || csvPreview.rows.length === 0) {
      addToast('Nothing to import', 'Paste valid CSV rows or load the sample template.', 'warning');
      return;
    }
    const importedCount = bulkImportSellerProducts(csvPreview.rows, seller.marketId);
    if (importedCount > 0) {
      setCsvText('');
      navigate({ page: 'seller-products' });
    }
  };

  const handleLocalImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setNewImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSellerProfile(seller.id, {
      businessName: storeName.trim(),
      businessType: storeType,
      zone: storeZone,
      address: storeAddress.trim(),
      description: storeDesc.trim(),
      phone: storePhone.trim(),
      whatsapp: storeWhatsapp.trim(),
      businessHours: storeHours.trim(),
      marketId: storeMarketId,
    });
  };

  const uniqueCustomers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; area: string; orders: number; spend: number }>();
    for (const o of sellerOrders) {
      const existing = map.get(o.customerName);
      if (existing) {
        existing.orders += 1;
        existing.spend += o.subtotal;
      } else {
        map.set(o.customerName, {
          name: o.customerName,
          phone: o.customerPhone,
          area: o.calabarArea,
          orders: 1,
          spend: o.subtotal,
        });
      }
    }
    return Array.from(map.values());
  }, [sellerOrders]);

  const sellerReviews = reviews.filter((r) => r.sellerId === seller.id || r.targetId === seller.id);
  const selectedOrder = sellerOrders.find((o) => o.id === selectedOrderId) ?? sellerOrders[0];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E4E4DD]">
        <BrandLogo onClick={() => navigate({ page: 'seller-overview' })} />
        <p className="text-[11px] font-medium text-[#6C7872] mt-1">
          Business Owner Portal · {currentPlan.tier}
        </p>
      </div>

      {/* Quick Demo Business Switcher */}
      <div className="px-4 py-3 border-b border-[#E4E4DD] bg-[#F8F7F4]">
        <label htmlFor="demo-seller-select" className="block text-[11px] font-medium text-[#6C7872] mb-1">
          Active Calabar Business
        </label>
        <select
          id="demo-seller-select"
          value={seller.id}
          onChange={(e) => {
            const next = sellers.find((s) => s.id === e.target.value);
            if (next) {
              setActiveSellerId(next.id);
              setStoreName(next.businessName);
              setStoreType(next.businessType ?? 'Traditional Market Stall');
              setStoreZone(next.zone ?? 'Marian');
              setStoreAddress(next.address ?? next.stallNumber);
              setStoreDesc(next.description);
              setStorePhone(next.phone);
              setStoreWhatsapp(next.whatsapp ?? next.phone);
              setStoreHours(next.businessHours);
              setStoreMarketId(next.marketId);
              setNewMarketId(next.marketId);
            }
          }}
          className="w-full bg-white border border-[#E4E4DD] rounded-md px-2 py-1.5 text-xs font-medium text-[#141917]"
        >
          {sellers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.businessName} ({s.businessType ?? 'Market Stall'})
            </option>
          ))}
        </select>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" aria-label="Business Owner navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                navigate({ page: item.id });
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#E6F2EC] text-[#0F3D2E]'
                  : 'text-[#48544E] hover:bg-[#F8F7F4] hover:text-[#141917]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="font-mono text-[11px] bg-[#0F3D2E] text-white px-1.5 py-0.5 rounded">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-40px)] flex bg-[#F8F7F4]">
      <aside className="hidden lg:block w-64 bg-white border-r border-[#E4E4DD] shrink-0">
        {renderSidebarContent()}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-white h-full shadow-xl border-r border-[#E4E4DD] relative">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close business menu"
              className="absolute top-3.5 right-3.5 p-1.5 text-[#48544E]"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Dismiss sidebar backdrop"
            className="flex-1 bg-black/30"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#E4E4DD] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open business menu"
              className="lg:hidden p-1.5 rounded border border-[#E4E4DD]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#6C7872] truncate">
              Business Owner Portal /{' '}
              <span className="font-semibold text-[#141917]">
                {navItems.find((i) => i.id === activePage)?.label ?? 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSimulateIncomingQuote}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] hover:border-[#0F3D2E] bg-[#F8F7F4] hover:bg-[#E6F2EC] text-[#0F3D2E] text-xs font-semibold rounded-md whitespace-nowrap transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Simulate Quote Alert
            </button>
            <button
              type="button"
              onClick={() => {
                if (pendingSellerAlerts.length > 0) {
                  setAlertModalOpen(true);
                } else {
                  addToast(
                    'All live alerts acknowledged',
                    'Change an order status or click "Simulate Quote Alert" to preview instant alerts.',
                    'info'
                  );
                }
              }}
              aria-label={`Live business alerts (${pendingSellerAlerts.length} pending)`}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors ${
                pendingSellerAlerts.length > 0
                  ? 'border-[#0F3D2E] bg-[#E6F2EC] text-[#0F3D2E]'
                  : 'border-[#E4E4DD] bg-white text-[#48544E] hover:border-[#0F3D2E]'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Alerts</span>
              <span className="tabular-nums font-bold">{pendingSellerAlerts.length}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'seller-add-product' })}
              className="px-3.5 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md whitespace-nowrap"
            >
              + Add / Scan Product
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1220px] w-full space-y-6">
          {/* OVERVIEW & SELLER INTELLIGENCE */}
          {activePage === 'seller-overview' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="font-display text-2xl font-bold text-[#141917]">
                      {seller.businessName}
                    </h1>
                    <span className="text-xs px-2.5 py-0.5 rounded bg-[#E6F2EC] text-[#0F3D2E] font-semibold">
                      {currentPlan.tier}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-white border border-[#E4E4DD] text-[#48544E]">
                      {seller.businessType ?? 'Traditional Market Stall'}
                    </span>
                  </div>
                  <p className="text-xs text-[#6C7872] mt-1">
                    {seller.address ?? seller.stallNumber} · {seller.zone ?? sellerMarket?.name} · {seller.verificationStatus}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'seller-bulk-import' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-xs font-semibold text-[#141917] rounded-md"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F3D2E]" />
                    Bulk CSV Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate({ page: 'seller-add-product' });
                      setPhotoModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    AI Photo Listing
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Active Product Listings',
                    value: `${activeListings} / ${totalProducts}`,
                    sub: `Plan limit: ${currentPlan.maxListings === 9999 ? 'Unlimited' : currentPlan.maxListings}`,
                  },
                  {
                    label: 'Local Discovery Views',
                    value: totalViews.toLocaleString('en-NG'),
                    sub: 'Calabar shoppers viewing your prices',
                  },
                  {
                    label: 'Customer Enquiries',
                    value: sellerEnquiries.length.toString(),
                    sub: `${newEnquiriesCount} awaiting store reply`,
                  },
                  {
                    label: 'Quote & Order Requests',
                    value: (incomingOrders + pendingQuotesCount).toString(),
                    sub: `${incomingOrders} orders · ${pendingQuotesCount} quotes`,
                  },
                  {
                    label: 'Store Rating',
                    value: `${seller.rating.toFixed(1)} / 5`,
                    sub: `${seller.reviewCount} Calabar shopper reviews`,
                  },
                  {
                    label: 'Sponsored Slots',
                    value: `${sellerOffers.filter((x) => x.offer.sponsored).length} / ${currentPlan.sponsoredSlots}`,
                    sub: currentPlan.sponsoredSlots > 0 ? 'Eligible for priority placement' : 'Upgrade to unlock sponsored slots',
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-[#E4E4DD] rounded-xl p-5">
                    <p className="text-xs text-[#6C7872]">{kpi.label}</p>
                    <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums mt-1">
                      {kpi.value}
                    </p>
                    <p className="text-[11px] text-[#6C7872] mt-1">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              {/* Seller Intelligence: Local Calabar Search Demand */}
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#0F3D2E]" />
                    <div>
                      <h2 className="font-display text-base font-bold text-[#141917]">
                        Seller Intelligence — What Calabar Shoppers Are Searching For
                      </h2>
                      <p className="text-[11px] text-[#6C7872]">
                        Live local search demand trends across Marian, Watt Market, 8 Miles, and Calabar Municipal.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="divide-y divide-[#E4E4DD]">
                  {searchTrends.slice(0, 6).map((trend) => {
                    const alreadyListed = sellerOffers.some((x) =>
                      x.product.name.toLowerCase().includes(trend.query.toLowerCase().split(' ')[0])
                    );
                    return (
                      <div key={trend.query} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#141917]">{trend.query}</p>
                          <p className="text-[11px] text-[#6C7872]">
                            {trend.count} local Calabar searches · {trend.matchedProductsCount} matching listings · Updated {formatRelativeTime(trend.lastSearchedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {alreadyListed ? (
                            <span className="text-[11px] font-semibold text-[#15803D] bg-[#E8F5EC] px-2.5 py-1 rounded">
                              In your catalogue
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setNewName(trend.query);
                                navigate({ page: 'seller-add-product' });
                              }}
                              className="px-2.5 py-1 rounded border border-[#0F3D2E] text-[#0F3D2E] hover:bg-[#F2F8F5] text-[11px] font-semibold"
                            >
                              + List This Item
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Incoming Orders Preview */}
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#141917]">
                    Recent Customer Order Requests
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'seller-orders' })}
                    className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                  >
                    Manage all orders
                  </button>
                </div>
                <div className="divide-y divide-[#E4E4DD]">
                  {sellerOrders.length === 0 ? (
                    <p className="p-5 text-xs text-[#6C7872]">
                      No reservation or order requests yet for {seller.businessName}. Check Customer Enquiries for direct shopper questions.
                    </p>
                  ) : (
                    sellerOrders.slice(0, 4).map((ord) => (
                      <div
                        key={ord.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-mono font-bold text-[#141917]">{ord.orderNumber}</span>
                          <span className="text-[#6C7872] ml-2">
                            {ord.customerName} · {ord.deliveryMethod}
                          </span>
                          <p className="text-[11px] text-[#48544E] mt-0.5 line-clamp-1">
                            {ord.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}
                          </p>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <span className="font-semibold tabular-nums text-[#141917]">
                            {formatNaira(ord.total)}
                          </span>
                          {ord.status === 'Order submitted' || ord.status === 'Seller reviewing' ? (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, 'Accepted')}
                              className="px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded whitespace-nowrap"
                            >
                              Accept Order
                            </button>
                          ) : (
                            <span className="text-[#0F3D2E] font-semibold whitespace-nowrap">{ord.status}</span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {/* MY CATALOGUE */}
          {activePage === 'seller-products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Store Catalogue ({sellerOffers.length})
                </h1>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'seller-bulk-import' })}
                    className="px-3.5 py-2 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-xs font-semibold rounded-md"
                  >
                    Bulk CSV Import
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'seller-add-product' })}
                    className="px-4 py-2 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                  >
                    + Add / Scan Product
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Product & Spec</th>
                      <th className="px-4 py-3 font-medium">Brand</th>
                      <th className="px-4 py-3 font-medium">Unit</th>
                      <th className="px-4 py-3 font-medium text-right">Price</th>
                      <th className="px-4 py-3 font-medium text-right">Stock</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {sellerOffers.map(({ offer, product }) => (
                      <tr key={offer.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded overflow-hidden bg-[#F2F1EC] shrink-0">
                              <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
                            </div>
                            <div>
                              <span className="font-semibold text-[#141917] block">{product.name}</span>
                              {offer.sponsored && (
                                <span className="text-[10px] font-semibold text-[#9A6300]">
                                  Sponsored Placement
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#48544E]">{product.brand ?? '—'}</td>
                        <td className="px-4 py-3 text-[#48544E]">{offer.unit}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                          {formatNaira(offer.price)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{offer.stockQuantity}</td>
                        <td className="px-4 py-3">
                          <span className={offer.active ? 'text-[#15803D] font-semibold' : 'text-[#6C7872]'}>
                            {offer.active ? offer.availability : 'Paused'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingOfferId(editingOfferId === offer.id ? null : offer.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E4E4DD] rounded hover:border-[#0F3D2E] text-[#141917]"
                            >
                              <Edit3 className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSellerOffer(offer.id)}
                              aria-label={`Delete ${product.name}`}
                              className="p-1 text-[#6C7872] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {editingOfferId &&
                (() => {
                  const match = sellerOffers.find((x) => x.offer.id === editingOfferId);
                  if (!match) return null;
                  const { offer, product } = match;
                  return (
                    <div className="bg-white border border-[#0F3D2E] rounded-xl p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-[#141917]">Quick Edit: {product.name}</h2>
                        <button type="button" onClick={() => setEditingOfferId(null)} className="text-xs text-[#6C7872]">
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <label className="block text-[#6C7872] mb-1">Price (₦)</label>
                          <input
                            type="number"
                            defaultValue={offer.price}
                            onBlur={(e) => {
                              const val = Number(e.target.value);
                              if (val >= 50) updateSellerOffer(offer.id, { price: val });
                            }}
                            className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-2 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[#6C7872] mb-1">Unit</label>
                          <select
                            value={offer.unit}
                            onChange={(e) => updateSellerOffer(offer.id, { unit: e.target.value as MeasurementUnit })}
                            className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-2"
                          >
                            {UNITS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[#6C7872] mb-1">Stock Qty</label>
                          <input
                            type="number"
                            value={offer.stockQuantity}
                            onChange={(e) =>
                              updateSellerOffer(offer.id, { stockQuantity: Math.max(0, Number(e.target.value)) })
                            }
                            className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-2 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[#6C7872] mb-1">Availability</label>
                          <select
                            value={offer.availability}
                            onChange={(e) =>
                              updateSellerOffer(offer.id, { availability: e.target.value as AvailabilityStatus })
                            }
                            className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-2"
                          >
                            <option value="In stock">In stock</option>
                            <option value="Limited stock">Limited stock</option>
                            <option value="Out of stock">Out of stock</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })()}
            </div>
          )}

          {/* ADD / AI-SCAN PRODUCT */}
          {activePage === 'seller-add-product' && (
            <form
              onSubmit={handleAddProductSubmit}
              className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5 max-w-2xl"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E4E4DD]">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#141917]">Add Product to Store Catalogue</h1>
                  <p className="text-xs text-[#6C7872] mt-0.5">
                    Snap a product photo for Gemini AI auto-fill, or enter retail specifications manually.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhotoModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F6E2B3]" />
                  AI Scan Product Photo
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sp-name" className="block text-xs font-medium text-[#48544E] mb-1">
                    Product Name *
                  </label>
                  <input
                    id="sp-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., Nivea Rich Nourishing Body Lotion"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sp-brand" className="block text-xs font-medium text-[#48544E] mb-1">
                    Brand
                  </label>
                  <input
                    id="sp-brand"
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="e.g., Nivea, Indomie, Carlo Rossi"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="sp-cat" className="block text-xs font-medium text-[#48544E] mb-1">
                    Category *
                  </label>
                  <select
                    id="sp-cat"
                    value={newCatId}
                    onChange={(e) => setNewCatId(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sp-size" className="block text-xs font-medium text-[#48544E] mb-1">
                    Size / Weight
                  </label>
                  <input
                    id="sp-size"
                    type="text"
                    value={newSize}
                    onChange={(e) => setNewSize(e.target.value)}
                    placeholder="e.g., 400ml, 750ml, 70g"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sp-pack" className="block text-xs font-medium text-[#48544E] mb-1">
                    Packaging
                  </label>
                  <input
                    id="sp-pack"
                    type="text"
                    value={newPackaging}
                    onChange={(e) => setNewPackaging(e.target.value)}
                    placeholder="e.g., Bottle, Carton, Pack"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sp-desc" className="block text-xs font-medium text-[#48544E] mb-1">
                  Product Description
                </label>
                <textarea
                  id="sp-desc"
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe authenticity, variant, pack size, or in-store pickup notes..."
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="sp-price" className="block text-xs font-medium text-[#48544E] mb-1">
                    Store Price (₦) *
                  </label>
                  <input
                    id="sp-price"
                    type="number"
                    min={50}
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="5200"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="sp-unit" className="block text-xs font-medium text-[#48544E] mb-1">
                    Unit / Spec *
                  </label>
                  <select
                    id="sp-unit"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as MeasurementUnit)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sp-stock" className="block text-xs font-medium text-[#48544E] mb-1">
                    Stock Quantity
                  </label>
                  <input
                    id="sp-stock"
                    type="number"
                    min={0}
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="sp-market" className="block text-xs font-medium text-[#48544E] mb-1">
                    Calabar Area / Hub
                  </label>
                  <select
                    id="sp-market"
                    value={newMarketId}
                    onChange={(e) => setNewMarketId(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {markets.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sp-avail" className="block text-xs font-medium text-[#48544E] mb-1">
                    Reported Availability
                  </label>
                  <select
                    id="sp-avail"
                    value={newAvail}
                    onChange={(e) => setNewAvail(e.target.value as AvailabilityStatus)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    <option value="In stock">In stock</option>
                    <option value="Limited stock">Limited stock</option>
                    <option value="Out of stock">Out of stock</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sp-reg" className="block text-xs font-medium text-[#48544E] mb-1">
                    Regulatory Type
                  </label>
                  <select
                    id="sp-reg"
                    value={newRegType}
                    onChange={(e) => setNewRegType(e.target.value as RegulatoryType)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    <option value="standard">Standard Retail</option>
                    <option value="otc_pharmacy">OTC Pharmacy (Verified Only)</option>
                    <option value="licensed_alcohol">Alcohol 18+ (Licensed Only)</option>
                  </select>
                </div>
              </div>

              {currentPlan.sponsoredSlots > 0 && (
                <label className="flex items-center gap-2.5 text-xs text-[#141917] bg-[#FDF6E7] border border-[#F2DFB4] rounded-lg px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newSponsored}
                    onChange={(e) => setNewSponsored(e.target.checked)}
                    className="accent-[#0F3D2E] w-4 h-4"
                  />
                  <span>
                    <strong>Enable Sponsored Placement</strong> (included in your {currentPlan.tier} plan)
                  </span>
                </label>
              )}

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#48544E]">Product Photograph</span>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {STUDIO_IMAGES.map((img) => (
                    <button
                      key={img.label}
                      type="button"
                      onClick={() => setNewImage(img.src)}
                      className={`rounded-md overflow-hidden border-2 aspect-[4/3] ${
                        newImage === img.src ? 'border-[#0F3D2E]' : 'border-transparent'
                      }`}
                      title={img.label}
                    >
                      <SafeImage src={img.src} alt={img.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLocalImageUpload}
                  className="text-xs text-[#6C7872] file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-[#EEF4F0] file:text-[#0F3D2E] file:font-semibold"
                />
              </div>

              {formErr && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#B91C1C] font-medium">
                  {formErr}
                </div>
              )}

              <button
                type="submit"
                className="px-6 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg"
              >
                Publish Product Listing
              </button>
            </form>
          )}

          {/* CSV / SPREADSHEET BULK IMPORT */}
          {activePage === 'seller-bulk-import' && (
            <div className="space-y-5 max-w-3xl">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#141917]">
                    CSV / Spreadsheet Bulk Product Upload
                  </h1>
                  <p className="text-xs text-[#6C7872] mt-0.5">
                    Import dozens of retail products at once for {seller.businessName}. Columns: name, brand, category, price, unit, size, packaging, stock, availability, description.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_CSV)}
                  className="px-3.5 py-2 border border-[#0F3D2E] text-[#0F3D2E] hover:bg-[#F2F8F5] text-xs font-semibold rounded-md"
                >
                  Load Sample Calabar CSV
                </button>
              </div>

              <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#EEF4F0] text-[#0F3D2E] text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Choose .CSV File
                    <input type="file" accept=".csv,text/csv" onChange={handleCsvFileUpload} className="hidden" />
                  </label>
                  <span className="text-[11px] text-[#6C7872]">
                    Or paste CSV rows directly below to preview before importing.
                  </span>
                </div>

                <textarea
                  rows={7}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="name,brand,category,price,unit,size,packaging,stock,availability,description"
                  aria-label="CSV product import data"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg p-3 font-mono text-xs"
                />

                {csvPreview && (
                  <div className="space-y-3 pt-2 border-t border-[#E4E4DD]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#141917]">
                        Preview: {csvPreview.rows.length} valid rows ready
                        {csvPreview.errors.length > 0 ? ` · ${csvPreview.errors.length} skipped` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={handleImportCsv}
                        disabled={csvPreview.rows.length === 0}
                        className="px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 text-white text-xs font-semibold rounded-md"
                      >
                        Import {csvPreview.rows.length} Products to Store
                      </button>
                    </div>
                    {csvPreview.errors.length > 0 && (
                      <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                        {csvPreview.errors.map((err, i) => (
                          <p key={i}>{err}</p>
                        ))}
                      </div>
                    )}
                    {csvPreview.rows.length > 0 && (
                      <div className="overflow-x-auto border border-[#E4E4DD] rounded-lg">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                              <th className="px-3 py-2">Product</th>
                              <th className="px-3 py-2">Brand</th>
                              <th className="px-3 py-2">Unit</th>
                              <th className="px-3 py-2 text-right">Price</th>
                              <th className="px-3 py-2 text-right">Stock</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E4E4DD]">
                            {csvPreview.rows.map((r, i) => (
                              <tr key={i}>
                                <td className="px-3 py-2 font-semibold text-[#141917]">{r.name}</td>
                                <td className="px-3 py-2 text-[#48544E]">{r.brand || '—'}</td>
                                <td className="px-3 py-2 text-[#48544E]">{r.unit}</td>
                                <td className="px-3 py-2 text-right font-mono">{formatNaira(r.price)}</td>
                                <td className="px-3 py-2 text-right font-mono">{r.stockQuantity}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MANAGE PRICES & BULK EDIT */}
          {activePage === 'seller-prices' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#141917]">
                    Price, Stock & Bulk Edit
                  </h1>
                  <p className="text-xs text-[#6C7872] mt-0.5">
                    Edit multiple Naira prices in one pass or toggle Sponsored placement and reported availability.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBulkSavePrices}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                >
                  <Check className="w-3.5 h-3.5" />
                  Bulk Save All Changed Prices ({Object.keys(priceDrafts).length})
                </button>
              </div>

              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Product & Unit</th>
                      <th className="px-4 py-3 font-medium text-right">Previous</th>
                      <th className="px-4 py-3 font-medium">Current Price (₦)</th>
                      <th className="px-4 py-3 font-medium">Availability</th>
                      <th className="px-4 py-3 font-medium">Sponsored</th>
                      <th className="px-4 py-3 font-medium">Active</th>
                      <th className="px-4 py-3 font-medium text-right">Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {sellerOffers.map(({ offer, product }) => {
                      const draftVal = priceDrafts[offer.id] ?? String(offer.price);
                      return (
                        <tr key={offer.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#141917]">{product.name}</p>
                            <p className="text-[11px] text-[#6C7872]">
                              Unit: {offer.unit} · Updated {formatRelativeTime(offer.lastUpdated)}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#6C7872] tabular-nums">
                            {offer.previousPrice ? formatNaira(offer.previousPrice) : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              min={50}
                              aria-label={`Price for ${product.name}`}
                              value={draftVal}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({ ...prev, [offer.id]: e.target.value }))
                              }
                              className="w-28 bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-1.5 font-mono font-semibold text-[#141917]"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Availability for ${product.name}`}
                              value={offer.availability}
                              onChange={(e) =>
                                updateSellerOffer(offer.id, {
                                  availability: e.target.value as AvailabilityStatus,
                                })
                              }
                              className="bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2 py-1.5 text-xs"
                            >
                              <option value="In stock">In stock</option>
                              <option value="Limited stock">Limited stock</option>
                              <option value="Out of stock">Out of stock</option>
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => updateSellerOffer(offer.id, { sponsored: !offer.sponsored })}
                              className={`text-xs font-semibold px-2 py-0.5 rounded ${
                                offer.sponsored
                                  ? 'bg-[#FDF6E7] text-[#9A6300]'
                                  : 'text-[#6C7872] hover:text-[#141917]'
                              }`}
                            >
                              {offer.sponsored ? 'Sponsored' : 'Standard'}
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => updateSellerOffer(offer.id, { active: !offer.active })}
                              className={`text-xs font-semibold ${offer.active ? 'text-[#15803D]' : 'text-[#6C7872]'}`}
                            >
                              {offer.active ? 'Active' : 'Paused'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                const parsed = Number(draftVal);
                                if (parsed >= 50) {
                                  updateSellerOffer(offer.id, { price: parsed });
                                }
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Save
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CUSTOMER ENQUIRIES */}
          {activePage === 'seller-enquiries' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Customer Store Enquiries ({sellerEnquiries.length})
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Answer in-store availability questions from Calabar shoppers planning a visit.
                </p>
              </div>
              {sellerEnquiries.length === 0 ? (
                <div className="bg-white border border-[#E4E4DD] rounded-xl p-8 text-center text-sm text-[#6C7872]">
                  No shopper enquiries for {seller.businessName} yet. Customers can message your store from any product page.
                </div>
              ) : (
                <div className="space-y-3">
                  {sellerEnquiries.map((enq) => {
                    const draft = enquiryReplyDrafts[enq.id] ?? '';
                    return (
                      <div key={enq.id} className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#141917]">{enq.customerName}</span>
                              <span className="px-2 py-0.5 rounded bg-[#F2F1EC] text-[#48544E] font-medium">
                                {enq.channel}
                              </span>
                              <span
                                className={`font-semibold ${
                                  enq.status === 'New' ? 'text-[#B45309]' : 'text-[#15803D]'
                                }`}
                              >
                                · {enq.status}
                              </span>
                            </div>
                            <p className="text-[#6C7872] mt-0.5">
                              {enq.customerPhone} · Regarding: <strong className="text-[#141917]">{enq.productName}</strong>
                            </p>
                          </div>
                          <span className="text-[#6C7872]">{formatRelativeTime(enq.createdAt)}</span>
                        </div>
                        <p className="text-sm text-[#141917] bg-[#F8F7F4] rounded-lg p-3">
                          “{enq.message}”
                        </p>
                        {enq.sellerReply ? (
                          <div className="text-xs text-[#0F3D2E] bg-[#F2F8F5] border border-[#DCE7E0] rounded-lg p-3">
                            <strong>Your Store Reply:</strong> {enq.sellerReply}
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={draft}
                              onChange={(e) =>
                                setEnquiryReplyDrafts((prev) => ({ ...prev, [enq.id]: e.target.value }))
                              }
                              placeholder="Type your confirmation (e.g. Yes, fresh stock available until 8pm)..."
                              className="flex-1 bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!draft.trim()) return;
                                replyCustomerEnquiry(enq.id, draft.trim());
                                setEnquiryReplyDrafts((prev) => ({ ...prev, [enq.id]: '' }));
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                            >
                              <Send className="w-3.5 h-3.5" />
                              Send Reply
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SUBSCRIPTION PLANS & SPONSORED LISTINGS */}
          {activePage === 'seller-subscription' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Business Subscription Plans & Sponsored Placement
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Scale your Calabar retail visibility with bulk upload tools, sponsored placements, and featured store badges.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {Object.values(SUBSCRIPTION_PLANS).map((plan) => {
                  const isCurrent = (seller.subscriptionTier ?? 'FREE') === plan.tier;
                  const highlights = [
                    `Up to ${plan.maxListings.toLocaleString('en-NG')} active listings`,
                    plan.sponsoredSlots > 0
                      ? `${plan.sponsoredSlots} sponsored placement slots`
                      : 'Organic Calabar discovery listing',
                    plan.aiCatalogueLimit,
                    plan.analyticsAccess
                      ? 'Seller Intelligence demand analytics'
                      : 'Basic storefront profile & contact links',
                  ];
                  return (
                    <div
                      key={plan.tier}
                      className={`bg-white rounded-xl p-5 border flex flex-col justify-between gap-4 ${
                        isCurrent ? 'border-[#0F3D2E] ring-1 ring-[#0F3D2E]' : 'border-[#E4E4DD]'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-base font-bold text-[#141917]">{plan.tier}</h2>
                          {isCurrent && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#E6F2EC] text-[#0F3D2E]">
                              Active Plan
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-2xl font-bold text-[#0F3D2E]">
                          {plan.monthlyPriceNgn === 0 ? '₦0' : formatNaira(plan.monthlyPriceNgn)}
                          <span className="text-xs font-sans font-normal text-[#6C7872]"> / month</span>
                        </div>
                        <p className="text-[11px] text-[#6C7872]">{plan.summary}</p>
                        <ul className="space-y-1.5 text-xs text-[#48544E]">
                          {highlights.map((h) => (
                            <li key={h} className="flex items-start gap-1.5">
                              <Check className="w-3.5 h-3.5 text-[#0F3D2E] shrink-0 mt-0.5" />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => updateSellerSubscription(seller.id, plan.tier)}
                        className={`w-full py-2 rounded-md text-xs font-semibold transition-colors ${
                          isCurrent
                            ? 'bg-[#F2F1EC] text-[#6C7872] cursor-default'
                            : 'bg-[#0F3D2E] hover:bg-[#16523E] text-white'
                        }`}
                      >
                        {isCurrent ? 'Current Active Plan' : `Switch to ${plan.tier}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ORDERS */}
          {activePage === 'seller-orders' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Incoming & Active Order Requests ({sellerOrders.length})
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Accept, prepare, or complete optional in-store pickup or delivery requests.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 space-y-2.5">
                  {sellerOrders.map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      className={`w-full text-left bg-white border rounded-xl p-4 space-y-1.5 transition-colors ${
                        selectedOrder?.id === ord.id ? 'border-[#0F3D2E] bg-[#F2F8F5]/50' : 'border-[#E4E4DD]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#141917]">{ord.orderNumber}</span>
                        <span className="font-semibold text-[#0F3D2E]">{ord.status}</span>
                      </div>
                      <p className="text-xs text-[#48544E]">{ord.customerName}</p>
                      <div className="flex justify-between text-[11px] text-[#6C7872] pt-1 border-t border-[#E4E4DD]">
                        <span>
                          {ord.deliveryMethod} · {ord.calabarArea}
                        </span>
                        <span className="font-mono font-semibold text-[#141917]">{formatNaira(ord.total)}</span>
                      </div>
                    </button>
                  ))}
                </div>

                {selectedOrder && (
                  <div className="lg:col-span-7 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5">
                    <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E4E4DD]">
                      <div>
                        <p className="font-mono text-xs text-[#6C7872]">{selectedOrder.orderNumber}</p>
                        <h2 className="font-display text-xl font-bold text-[#141917]">
                          {selectedOrder.customerName}
                        </h2>
                        <p className="text-xs text-[#48544E] mt-1">
                          {selectedOrder.customerPhone} · {selectedOrder.deliveryMethod} ({selectedOrder.calabarArea})
                        </p>
                        <p className="text-xs text-[#6C7872]">{selectedOrder.deliveryAddress}</p>
                      </div>
                      <span className="text-xs font-bold text-[#0F3D2E]">{selectedOrder.status}</span>
                    </div>

                    <div className="divide-y divide-[#E4E4DD] border border-[#E4E4DD] rounded-lg">
                      {selectedOrder.items.map((item) => (
                        <div key={item.offerId} className="px-4 py-2.5 flex justify-between text-xs">
                          <span>
                            {item.quantity}× {item.productName} ({item.unit})
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatNaira(item.unitPrice * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#141917]">Update Order Status</p>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            'Accepted',
                            'Preparing',
                            'Ready for pickup',
                            'Out for delivery',
                            'Completed',
                            'Cancelled',
                          ] as OrderStatus[]
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={selectedOrder.status === st}
                            onClick={() => updateOrderStatus(selectedOrder.id, st)}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors disabled:opacity-40 ${
                              st === 'Cancelled'
                                ? 'border border-[#B91C1C]/40 text-[#B91C1C] hover:bg-red-50'
                                : st === 'Accepted'
                                  ? 'bg-[#0F3D2E] text-white hover:bg-[#16523E]'
                                  : 'border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E]'
                            }`}
                          >
                            {st === 'Cancelled' ? 'Reject / Cancel' : st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* QUOTE REQUESTS */}
          {activePage === 'seller-quotes' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#141917]">
                    Customer Quote Requests ({sellerQuotes.length})
                  </h1>
                  <p className="text-xs text-[#6C7872] mt-0.5">
                    Respond to custom bulk or event quote requests from Calabar shoppers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSimulateIncomingQuote}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Simulate Incoming Quote Request
                </button>
              </div>

              {sellerQuotes.length === 0 ? (
                <div className="bg-white border border-[#E4E4DD] rounded-xl p-8 text-center text-sm text-[#6C7872]">
                  No quote requests for this business yet. Click “Simulate Incoming Quote Request” to preview alerts.
                </div>
              ) : (
                <div className="space-y-3">
                  {sellerQuotes.map((qt) => {
                    const draft = quoteReplyDrafts[qt.id] ?? {
                      price: String(qt.quotedPrice ?? qt.targetBudget ?? 15000),
                      note:
                        qt.sellerReply ??
                        'Available in-store today. Confirmed bulk rate ready for pickup at our Calabar store.',
                    };
                    return (
                      <div key={qt.id} className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#141917]">{qt.quoteNumber}</span>
                              <span
                                className={`font-semibold ${
                                  qt.status === 'Pending'
                                    ? 'text-[#B45309]'
                                    : qt.status === 'Quoted'
                                      ? 'text-[#15803D]'
                                      : 'text-[#B91C1C]'
                                }`}
                              >
                                · {qt.status}
                              </span>
                              <span className="text-[#6C7872]">· {formatRelativeTime(qt.createdAt)}</span>
                            </div>
                            <h2 className="text-sm font-bold text-[#141917]">
                              {qt.quantity}× {qt.productName}{' '}
                              <span className="font-normal text-[#48544E]">({qt.unit})</span>
                            </h2>
                            <p className="text-xs text-[#48544E]">
                              {qt.customerName} · {qt.customerArea} · {qt.customerPhone}
                            </p>
                            <p className="text-xs text-[#6C7872]">“{qt.notes}”</p>
                          </div>

                          <div className="text-right shrink-0">
                            {qt.targetBudget !== undefined && (
                              <p className="text-xs text-[#6C7872] tabular-nums">
                                Target: <strong className="text-[#141917]">{formatNaira(qt.targetBudget)}</strong>
                              </p>
                            )}
                            {qt.quotedPrice !== undefined && (
                              <p className="text-sm font-bold text-[#0F3D2E] tabular-nums mt-0.5">
                                Quoted: {formatNaira(qt.quotedPrice)}
                              </p>
                            )}
                          </div>
                        </div>

                        {qt.status === 'Pending' ? (
                          <div className="pt-3 border-t border-[#E4E4DD] grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                            <div className="md:col-span-3">
                              <label className="block text-[11px] text-[#6C7872] mb-1">Quote Total (₦)</label>
                              <input
                                type="number"
                                min={100}
                                value={draft.price}
                                onChange={(e) =>
                                  setQuoteReplyDrafts((prev) => ({
                                    ...prev,
                                    [qt.id]: { ...draft, price: e.target.value },
                                  }))
                                }
                                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-1.5 text-sm font-semibold tabular-nums"
                              />
                            </div>
                            <div className="md:col-span-6">
                              <label className="block text-[11px] text-[#6C7872] mb-1">Reply Note</label>
                              <input
                                type="text"
                                value={draft.note}
                                onChange={(e) =>
                                  setQuoteReplyDrafts((prev) => ({
                                    ...prev,
                                    [qt.id]: { ...draft, note: e.target.value },
                                  }))
                                }
                                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div className="md:col-span-3 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const num = Number(draft.price);
                                  if (!Number.isFinite(num) || num < 100) {
                                    addToast('Enter a valid Naira quote (minimum ₦100)', undefined, 'warning');
                                    return;
                                  }
                                  respondToQuoteRequest(qt.id, 'Quoted', num, draft.note);
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                              >
                                <Send className="w-3.5 h-3.5" />
                                Send Quote
                              </button>
                              <button
                                type="button"
                                onClick={() => respondToQuoteRequest(qt.id, 'Declined')}
                                className="px-2.5 py-2 border border-[#B91C1C]/35 text-[#B91C1C] hover:bg-red-50 text-xs font-semibold rounded-md"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ) : (
                          qt.sellerReply && (
                            <p className="text-xs text-[#0F3D2E] bg-[#F2F8F5] border border-[#DCE7E0] rounded-md px-3 py-2">
                              <strong>Your reply:</strong> {qt.sellerReply}
                            </p>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SHOPPERS */}
          {activePage === 'seller-customers' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">Shoppers ({uniqueCustomers.length})</h1>
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Shopper</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium">Calabar Area</th>
                      <th className="px-4 py-3 font-medium text-right">Requests</th>
                      <th className="px-4 py-3 font-medium text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {uniqueCustomers.map((c) => (
                      <tr key={c.name}>
                        <td className="px-4 py-3 font-semibold text-[#141917]">{c.name}</td>
                        <td className="px-4 py-3 text-[#48544E]">{c.phone}</td>
                        <td className="px-4 py-3 text-[#48544E]">{c.area}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{c.orders}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                          {formatNaira(c.spend)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {activePage === 'seller-reviews' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">
                Business & Product Reviews ({sellerReviews.length})
              </h1>
              <div className="space-y-3">
                {sellerReviews.map((r) => (
                  <div key={r.id} className="bg-white border border-[#E4E4DD] rounded-xl p-4 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#141917]">{r.customerName}</span>
                      <span className="text-[#6C7872]">{formatShortDate(r.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[#D97706]">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="text-sm text-[#48544E]">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BUSINESS PROFILE */}
          {activePage === 'seller-profile' && (
            <form onSubmit={handleSaveProfile} className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4 max-w-2xl">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h1 className="font-display text-2xl font-bold text-[#141917]">Business Profile & Location</h1>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D2E]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {seller.verificationStatus}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Business Name</label>
                  <input
                    type="text"
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Business Type</label>
                  <select
                    value={storeType}
                    onChange={(e) => setStoreType(e.target.value as BusinessType)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#48544E] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={storeDesc}
                  onChange={(e) => setStoreDesc(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Calabar Area / Zone</label>
                  <select
                    value={storeZone}
                    onChange={(e) => setStoreZone(e.target.value as CalabarZone)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Commercial Hub</label>
                  <select
                    value={storeMarketId}
                    onChange={(e) => setStoreMarketId(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {markets.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#48544E] mb-1">Physical Street Address</label>
                <input
                  type="text"
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="e.g., 42 Ndidem Usang Iso (Marian) Road, Calabar"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Telephone Number</label>
                  <input
                    type="text"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">WhatsApp Business Number</label>
                  <input
                    type="text"
                    value={storeWhatsapp}
                    onChange={(e) => setStoreWhatsapp(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#48544E] mb-1">Operating Hours</label>
                <input
                  type="text"
                  value={storeHours}
                  onChange={(e) => setStoreHours(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
              >
                Save Business Profile
              </button>
            </form>
          )}

          {/* NOTIFICATIONS */}
          {activePage === 'seller-notifications' && (
            <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between">
                <h1 className="font-display text-xl font-bold text-[#141917]">Business Notifications</h1>
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead('seller')}
                  className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="divide-y divide-[#E4E4DD]">
                {sellerNotifs.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 flex items-start justify-between gap-4 ${!n.read ? 'bg-[#F2F8F5]' : ''}`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#141917]">{n.title}</p>
                      <p className="text-xs text-[#48544E] mt-0.5">{n.message}</p>
                      <p className="text-[11px] text-[#6C7872] mt-1">{formatRelativeTime(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="text-xs font-medium text-[#0F3D2E] hover:underline shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {activePage === 'seller-settings' && (
            <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4 max-w-xl">
              <h1 className="font-display text-2xl font-bold text-[#141917]">Business Workspace Settings</h1>
              <label className="flex items-center justify-between gap-4 py-2 border-b border-[#E4E4DD] cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#141917]">Instant Alert Notification Modals</p>
                  <p className="text-xs text-[#6C7872]">
                    Automatically pop up an alert modal whenever an order changes status or a customer requests a quote.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={sellerAutoAlertsEnabled}
                  onChange={(e) => {
                    setSellerAutoAlertsEnabled(e.target.checked);
                    addToast(
                      e.target.checked ? 'Instant alert modals enabled' : 'Instant alert modals paused',
                      undefined,
                      'info'
                    );
                  }}
                  className="accent-[#0F3D2E] w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-4 py-2 border-b border-[#E4E4DD] cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#141917]">In-Store Pickup Ready Alerts</p>
                  <p className="text-xs text-[#6C7872]">Notify shoppers automatically when reserved items are ready.</p>
                </div>
                <input
                  type="checkbox"
                  checked={autoAcceptPickup}
                  onChange={(e) => {
                    setAutoAcceptPickup(e.target.checked);
                    addToast('Business setting updated', undefined, 'info');
                  }}
                  className="accent-[#0F3D2E] w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#141917]">Daily Price Freshness Reminder</p>
                  <p className="text-xs text-[#6C7872]">Morning prompt to verify current shelf prices in Calabar.</p>
                </div>
                <input
                  type="checkbox"
                  checked={dailyPriceReminder}
                  onChange={(e) => {
                    setDailyPriceReminder(e.target.checked);
                    addToast('Business setting updated', undefined, 'info');
                  }}
                  className="accent-[#0F3D2E] w-4 h-4"
                />
              </label>
            </div>
          )}
        </main>
      </div>

      {/* AI Photo-to-Catalogue Scanner Modal */}
      <ProductPhotoScannerModal
        open={photoModalOpen}
        mode="seller"
        onClose={() => setPhotoModalOpen(false)}
        onSellerExtracted={handlePhotoExtracted}
      />

      {/* Automated Instant Seller Alert Modal */}
      <SellerAlertModal
        open={alertModalOpen && pendingSellerAlerts.length > 0}
        alerts={pendingSellerAlerts}
        quoteRequests={quoteRequests}
        onAcknowledge={(id) => acknowledgeSellerAlert(id)}
        onAcknowledgeAll={() => {
          acknowledgeAllSellerAlerts(seller.id);
          setAlertModalOpen(false);
        }}
        onViewOrder={(orderId) => {
          if (orderId) setSelectedOrderId(orderId);
          setAlertModalOpen(false);
          navigate({ page: 'seller-orders' });
        }}
        onViewQuotes={() => {
          setAlertModalOpen(false);
          navigate({ page: 'seller-quotes' });
        }}
        onRespondQuote={(quoteId, price, reply) => {
          respondToQuoteRequest(quoteId, 'Quoted', price, reply);
          if (pendingSellerAlerts.length <= 1) setAlertModalOpen(false);
        }}
        onDeclineQuote={(quoteId) => {
          respondToQuoteRequest(quoteId, 'Declined');
          if (pendingSellerAlerts.length <= 1) setAlertModalOpen(false);
        }}
        onClose={() => setAlertModalOpen(false)}
      />
    </div>
  );
};
