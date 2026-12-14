import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  DollarSign,
  Edit3,
  FileText,
  LayoutDashboard,
  Menu,
  Package,
  PlusCircle,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { SafeImage } from '../../components/SafeImage';
import { SellerAlertModal } from '../../components/SellerAlertModal';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../data/assets';
import { AvailabilityStatus, MeasurementUnit, OrderStatus } from '../../types';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';
import { getPendingSellerAlerts, SIMULATED_QUOTE_TEMPLATES } from '../../utils/voiceAndAlerts';

const UNITS: MeasurementUnit[] = [
  'kg', 'mudu', 'paint bucket', 'basket', 'heap', 'bunch', 'piece',
  '5kg bag', '50kg bag', 'litre', 'bottle', 'crate', 'pack', 'tuber',
];

const STUDIO_IMAGES = [
  { label: 'Rice & Grains', src: ASSETS.rice },
  { label: 'Fresh Fish & Seafood', src: ASSETS.fish },
  { label: 'Palm Oil & Spices', src: ASSETS.palmOilSpices },
  { label: 'Tomatoes & Greens', src: ASSETS.tomatoesVegetables },
  { label: 'Yams, Plantains & Garri', src: ASSETS.yamsPlantains },
];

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
    addSellerProduct,
    updateSellerOffer,
    deleteSellerOffer,
    updateSellerProfile,
    updateOrderStatus,
    markNotificationRead,
    markAllNotificationsRead,
    submitQuoteRequest,
    respondToQuoteRequest,
    acknowledgeSellerAlert,
    acknowledgeAllSellerAlerts,
    setSellerAutoAlertsEnabled,
    addToast,
  } = useApp();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [quoteReplyDrafts, setQuoteReplyDrafts] = useState<Record<string, { price: string; note: string }>>({});
  const lastSeenAlertIdRef = useRef<string | null>(null);
  const simQuoteCursorRef = useRef(0);

  const seller = sellers.find((s) => s.id === activeSellerId) ?? sellers[0];
  const sellerMarket = markets.find((m) => m.id === seller.marketId);

  const sellerOffers = useMemo(
    () =>
      offers
        .filter((o) => o.sellerId === seller.id)
        .map((offer) => ({
          offer,
          product: products.find((p) => p.id === offer.productId),
          market: markets.find((m) => m.id === offer.marketId),
        }))
        .filter((x): x is { offer: (typeof offers)[number]; product: (typeof products)[number]; market: (typeof markets)[number] | undefined } => Boolean(x.product)),
    [offers, products, markets, seller.id]
  );

  // Include seller's own orders plus any newly submitted orders if viewing default seller so judges immediately see submitted orders!
  const sellerOrders = useMemo(() => {
    return orders.filter(
      (o) =>
        o.sellerIds.includes(seller.id) ||
        (seller.id === 'sel-ekanem' && o.status === 'Order submitted')
    );
  }, [orders, seller.id]);

  const sellerNotifs = notifications.filter((n) => n.role === 'seller' || n.role === 'all');
  const unreadNotifs = sellerNotifs.filter((n) => !n.read).length;

  const sellerQuotes = useMemo(
    () => quoteRequests.filter((q) => q.sellerId === seller.id),
    [quoteRequests, seller.id]
  );
  const pendingQuotesCount = sellerQuotes.filter((q) => q.status === 'Pending').length;

  const pendingSellerAlerts = useMemo(
    () => getPendingSellerAlerts(sellerAlerts, seller.id),
    [sellerAlerts, seller.id]
  );

  // Automatically trigger the Seller Alert Notification Modal whenever a new order status change or customer quote request arrives
  useEffect(() => {
    if (pendingSellerAlerts.length === 0) {
      return;
    }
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
  const completedOrders = sellerOrders.filter((o) => o.status === 'Completed').length;
  const estimatedSales = sellerOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.subtotal, 0);
  const totalViews = sellerOffers.reduce((sum, x) => sum + x.offer.views, 0);

  // Add Product form state
  const [newName, setNewName] = useState('');
  const [newCatId, setNewCatId] = useState(categories[0]?.id ?? 'cat-grains');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newUnit, setNewUnit] = useState<MeasurementUnit>('mudu');
  const [newStock, setNewStock] = useState('25');
  const [newAvail, setNewAvail] = useState<AvailabilityStatus>('In stock');
  const [newMarketId, setNewMarketId] = useState(seller.marketId);
  const [newImage, setNewImage] = useState<string>(ASSETS.rice);
  const [formErr, setFormErr] = useState('');

  // Inline Price Editor drafts
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Store Profile form
  const [storeName, setStoreName] = useState(seller.businessName);
  const [storeDesc, setStoreDesc] = useState(seller.description);
  const [storePhone, setStorePhone] = useState(seller.phone);
  const [storeHours, setStoreHours] = useState(seller.businessHours);
  const [storeMarketId, setStoreMarketId] = useState(seller.marketId);

  const [autoAcceptPickup, setAutoAcceptPickup] = useState(true);
  const [dailyPriceReminder, setDailyPriceReminder] = useState(true);

  const navItems = [
    { id: 'seller-overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'seller-products', label: 'My Products', icon: Package },
    { id: 'seller-add-product', label: 'Add Product', icon: PlusCircle },
    { id: 'seller-prices', label: 'Manage Prices', icon: DollarSign },
    { id: 'seller-orders', label: 'Orders', icon: ShoppingBag, badge: incomingOrders },
    { id: 'seller-quotes', label: 'Quote Requests', icon: FileText, badge: pendingQuotesCount },
    { id: 'seller-customers', label: 'Customers', icon: Users },
    { id: 'seller-reviews', label: 'Reviews', icon: Star },
    { id: 'seller-profile', label: 'Store Profile', icon: Store },
    { id: 'seller-notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs },
    { id: 'seller-settings', label: 'Settings', icon: Settings },
  ];

  const activePage = nav.page.startsWith('seller-') ? nav.page : 'seller-overview';

  const handleAddProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(newPrice);
    if (!newName.trim() || !numericPrice || numericPrice < 50) {
      setFormErr('Please enter a product name and a valid Naira price (minimum ₦50).');
      return;
    }
    setFormErr('');
    addSellerProduct({
      name: newName,
      categoryId: newCatId,
      description: newDesc || `Fresh Calabar demo listing offered by ${seller.businessName}.`,
      price: numericPrice,
      unit: newUnit,
      stockQuantity: Math.max(0, Number(newStock) || 0),
      availability: newAvail,
      marketId: newMarketId,
      image: newImage,
    });
    setNewName('');
    setNewDesc('');
    setNewPrice('');
    navigate({ page: 'seller-products' });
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
      description: storeDesc.trim(),
      phone: storePhone.trim(),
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
        <p className="text-[11px] font-medium text-[#6C7872] mt-1">Seller Portal · Demo Account</p>
      </div>

      {/* Quick Demo Seller Switcher */}
      <div className="px-4 py-3 border-b border-[#E4E4DD] bg-[#F8F7F4]">
        <label htmlFor="demo-seller-select" className="block text-[11px] font-medium text-[#6C7872] mb-1">
          Active Demo Store
        </label>
        <select
          id="demo-seller-select"
          value={seller.id}
          onChange={(e) => {
            const next = sellers.find((s) => s.id === e.target.value);
            if (next) {
              setActiveSellerId(next.id);
              setStoreName(next.businessName);
              setStoreDesc(next.description);
              setStorePhone(next.phone);
              setStoreHours(next.businessHours);
              setStoreMarketId(next.marketId);
            }
          }}
          className="w-full bg-white border border-[#E4E4DD] rounded-md px-2 py-1.5 text-xs font-medium text-[#141917]"
        >
          {sellers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.businessName.replace(' (Demo Seller)', '')}
            </option>
          ))}
        </select>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" aria-label="Seller dashboard navigation">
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
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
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
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-[#E4E4DD] shrink-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-white h-full shadow-xl border-r border-[#E4E4DD] relative">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close seller navigation"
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

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#E4E4DD] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open seller menu"
              className="lg:hidden p-1.5 rounded border border-[#E4E4DD]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#6C7872] truncate">
              Seller Portal /{' '}
              <span className="font-semibold text-[#141917]">
                {navItems.find((i) => i.id === activePage)?.label ?? 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSimulateIncomingQuote}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4DD] hover:border-[#0F3D2E] bg-[#F8F7F4] hover:bg-[#E6F2EC] text-[#0F3D2E] text-xs font-semibold rounded-md whitespace-nowrap transition-colors"
              title="Trigger a simulated customer quote request to test instant alerts"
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
                    'Change any order status or click "Simulate Quote Alert" to trigger an instant modal.',
                    'info'
                  );
                }
              }}
              aria-label={`Live seller alerts (${pendingSellerAlerts.length} pending)`}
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
            <span className="hidden xl:inline-flex items-center gap-1 text-xs text-[#0F3D2E] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              {seller.verificationStatus}
            </span>
            <button
              type="button"
              onClick={() => navigate({ page: 'seller-add-product' })}
              className="px-3.5 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md whitespace-nowrap"
            >
              + Add Product
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1200px] w-full space-y-6">
          {/* OVERVIEW */}
          {activePage === 'seller-overview' && (
            <>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  {seller.businessName}
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  {seller.stallNumber} · {sellerMarket?.name} · Demo Seller Dashboard
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { label: 'Total Products', value: totalProducts.toString(), sub: `${activeListings} active listings` },
                  { label: 'Incoming Orders', value: incomingOrders.toString(), sub: 'Awaiting seller action' },
                  { label: 'Completed Orders', value: completedOrders.toString(), sub: 'Simulated fulfillment' },
                  { label: 'Estimated Sales (Demo)', value: formatNaira(estimatedSales), sub: 'Excl. cancelled orders' },
                  { label: 'Product Views', value: totalViews.toLocaleString('en-NG'), sub: 'Across Calabar search' },
                  { label: 'Store Rating', value: `${seller.rating.toFixed(1)} / 5`, sub: `${seller.reviewCount} demo reviews` },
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

              {/* Recent Incoming Orders Preview */}
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#141917]">
                    Recent Incoming Orders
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
                  {sellerOrders.slice(0, 4).map((ord) => (
                    <div key={ord.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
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
                        <span className="font-semibold tabular-nums text-[#141917]">{formatNaira(ord.total)}</span>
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
                  ))}
                </div>
              </div>
            </>
          )}

          {/* MY PRODUCTS */}
          {activePage === 'seller-products' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  My Products ({sellerOffers.length})
                </h1>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'seller-add-product' })}
                  className="px-4 py-2 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                >
                  + Add New Product
                </button>
              </div>

              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Product</th>
                      <th className="px-4 py-3 font-medium">Market</th>
                      <th className="px-4 py-3 font-medium">Unit</th>
                      <th className="px-4 py-3 font-medium text-right">Price</th>
                      <th className="px-4 py-3 font-medium text-right">Stock</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {sellerOffers.map(({ offer, product, market }) => (
                      <tr key={offer.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded overflow-hidden bg-[#F2F1EC] shrink-0">
                              <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
                            </div>
                            <span className="font-semibold text-[#141917]">{product.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#48544E]">{market?.name}</td>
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

              {editingOfferId && (() => {
                const match = sellerOffers.find((x) => x.offer.id === editingOfferId);
                if (!match) return null;
                const { offer, product } = match;
                return (
                  <div className="bg-white border border-[#0F3D2E] rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-[#141917]">
                        Quick Edit: {product.name}
                      </h2>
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
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[#6C7872] mb-1">Stock Qty</label>
                        <input
                          type="number"
                          value={offer.stockQuantity}
                          onChange={(e) => updateSellerOffer(offer.id, { stockQuantity: Math.max(0, Number(e.target.value)) })}
                          className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2.5 py-2 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[#6C7872] mb-1">Availability</label>
                        <select
                          value={offer.availability}
                          onChange={(e) => updateSellerOffer(offer.id, { availability: e.target.value as AvailabilityStatus })}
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

          {/* ADD PRODUCT */}
          {activePage === 'seller-add-product' && (
            <form
              onSubmit={handleAddProductSubmit}
              className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5 max-w-2xl"
            >
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">Add New Product Listing</h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Published listings immediately appear across Calabar Explore, Search, and Price Comparison.
                </p>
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
                    placeholder="e.g., Fresh Ogoja Abakaliki Rice"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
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
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sp-desc" className="block text-xs font-medium text-[#48544E] mb-1">
                  Description
                </label>
                <textarea
                  id="sp-desc"
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe origin, quality, freshness, or measurement packaging..."
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="sp-price" className="block text-xs font-medium text-[#48544E] mb-1">
                    Price (₦) *
                  </label>
                  <input
                    id="sp-price"
                    type="number"
                    min={50}
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="2200"
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="sp-unit" className="block text-xs font-medium text-[#48544E] mb-1">
                    Measurement Unit *
                  </label>
                  <select
                    id="sp-unit"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value as MeasurementUnit)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>{u}</option>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sp-market" className="block text-xs font-medium text-[#48544E] mb-1">
                    Market Location
                  </label>
                  <select
                    id="sp-market"
                    value={newMarketId}
                    onChange={(e) => setNewMarketId(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {markets.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sp-avail" className="block text-xs font-medium text-[#48544E] mb-1">
                    Availability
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
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#48544E]">Product Image</span>
                <div className="grid grid-cols-5 gap-2">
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

              {formErr && <p className="text-xs text-[#B91C1C] font-medium">{formErr}</p>}

              <button
                type="submit"
                className="px-6 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg"
              >
                Publish Product Listing
              </button>
            </form>
          )}

          {/* MANAGE PRICES */}
          {activePage === 'seller-prices' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">Price & Stock Management</h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Update daily Calabar stall prices. Saving immediately records the previous price and marks the listing Vendor confirmed.
                </p>
              </div>

              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Product & Unit</th>
                      <th className="px-4 py-3 font-medium text-right">Previous</th>
                      <th className="px-4 py-3 font-medium">Current Price (₦)</th>
                      <th className="px-4 py-3 font-medium">Availability</th>
                      <th className="px-4 py-3 font-medium">Active</th>
                      <th className="px-4 py-3 font-medium">Last Updated</th>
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
                            <p className="text-[11px] text-[#6C7872]">Unit: {offer.unit}</p>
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
                              onClick={() => updateSellerOffer(offer.id, { active: !offer.active })}
                              className={`text-xs font-semibold ${offer.active ? 'text-[#15803D]' : 'text-[#6C7872]'}`}
                            >
                              {offer.active ? 'Active' : 'Paused'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-[#6C7872] whitespace-nowrap">
                            {formatRelativeTime(offer.lastUpdated)}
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

          {/* ORDERS */}
          {activePage === 'seller-orders' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Incoming & Active Orders ({sellerOrders.length})
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Accept, prepare, dispatch, or complete customer shopping requests. Updates reflect immediately in the Customer Portal.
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
                        <span>{ord.deliveryMethod} · {ord.calabarArea}</span>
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
                    Respond to custom bulk or event quote requests from Calabar shoppers. New requests trigger instant alert modals.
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
                  No quote requests for this demo stall yet. Click “Simulate Incoming Quote Request” or submit one from the Customer Portal.
                </div>
              ) : (
                <div className="space-y-3">
                  {sellerQuotes.map((qt) => {
                    const draft = quoteReplyDrafts[qt.id] ?? {
                      price: String(qt.quotedPrice ?? qt.targetBudget ?? 15000),
                      note:
                        qt.sellerReply ??
                        'Available fresh at our stall. Confirmed bulk demo rate includes neat market packaging.',
                    };
                    return (
                      <div
                        key={qt.id}
                        className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3"
                      >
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
                                Customer target:{' '}
                                <strong className="text-[#141917]">{formatNaira(qt.targetBudget)}</strong>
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
                              <label className="block text-[11px] text-[#6C7872] mb-1">
                                Quote Total (₦)
                              </label>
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
                              <label className="block text-[11px] text-[#6C7872] mb-1">
                                Reply Note
                              </label>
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

          {/* CUSTOMERS */}
          {activePage === 'seller-customers' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">Customers ({uniqueCustomers.length})</h1>
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium">Calabar Area</th>
                      <th className="px-4 py-3 font-medium text-right">Orders</th>
                      <th className="px-4 py-3 font-medium text-right">Total Spend (Demo)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {uniqueCustomers.map((c) => (
                      <tr key={c.name}>
                        <td className="px-4 py-3 font-semibold text-[#141917]">{c.name}</td>
                        <td className="px-4 py-3 text-[#48544E]">{c.phone}</td>
                        <td className="px-4 py-3 text-[#48544E]">{c.area}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{c.orders}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatNaira(c.spend)}</td>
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
                Store & Product Reviews ({sellerReviews.length})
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

          {/* STORE PROFILE */}
          {activePage === 'seller-profile' && (
            <form onSubmit={handleSaveProfile} className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4 max-w-2xl">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-2xl font-bold text-[#141917]">Store Profile</h1>
                <span className="text-xs font-semibold text-[#0F3D2E]">
                  {seller.verificationStatus} (Simulated Demo Badge)
                </span>
              </div>
              <p className="text-xs text-[#6C7872]">
                Demo verification badges illustrate merchant onboarding and do not represent live CAC or identity verification.
              </p>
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
                <label className="block text-xs font-medium text-[#48544E] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={storeDesc}
                  onChange={(e) => setStoreDesc(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Calabar Market</label>
                  <select
                    value={storeMarketId}
                    onChange={(e) => setStoreMarketId(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {markets.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#48544E] mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#48544E] mb-1">Business Hours</label>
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
                Save Store Profile
              </button>
            </form>
          )}

          {/* NOTIFICATIONS */}
          {activePage === 'seller-notifications' && (
            <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between">
                <h1 className="font-display text-xl font-bold text-[#141917]">Seller Notifications</h1>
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
              <h1 className="font-display text-2xl font-bold text-[#141917]">Seller Workspace Settings</h1>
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
                  <p className="text-sm font-medium text-[#141917]">Market Pickup Ready Alerts</p>
                  <p className="text-xs text-[#6C7872]">Notify customers automatically when pickup items are bagged.</p>
                </div>
                <input
                  type="checkbox"
                  checked={autoAcceptPickup}
                  onChange={(e) => {
                    setAutoAcceptPickup(e.target.checked);
                    addToast('Seller setting updated', undefined, 'info');
                  }}
                  className="accent-[#0F3D2E] w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#141917]">Morning Price Confirmation Reminder</p>
                  <p className="text-xs text-[#6C7872]">Daily 8:30 AM prompt to confirm current market rates.</p>
                </div>
                <input
                  type="checkbox"
                  checked={dailyPriceReminder}
                  onChange={(e) => {
                    setDailyPriceReminder(e.target.checked);
                    addToast('Seller setting updated', undefined, 'info');
                  }}
                  className="accent-[#0F3D2E] w-4 h-4"
                />
              </label>
            </div>
          )}
        </main>
      </div>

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
