import React, { useEffect, useState } from 'react';
import {
  Bell,
  HardDriveDownload,
  Heart,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Settings,
  Store,
  Trash2,
  User,
  WifiOff,
} from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { useApp } from '../../context/AppContext';
import { CALABAR_AREAS } from '../../data/seedData';
import { formatRelativeTime } from '../../utils/format';
import { formatCacheSize } from '../../utils/offlineCache';

type AccountTab = 'profile' | 'addresses' | 'favourites' | 'notifications' | 'settings';

export const CustomerAccountPage: React.FC = () => {
  const {
    nav,
    navigate,
    customerProfile,
    updateCustomerProfile,
    addCustomerAddress,
    removeCustomerAddress,
    markets,
    products,
    offers,
    sellers,
    savedProductIds,
    savedSellerIds,
    toggleSavedSeller,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    offlineCacheMeta,
    isCachingOffline,
    syncOfflineCacheNow,
    clearOfflineCache,
    simulatedOffline,
    setSimulatedOffline,
  } = useApp();

  const [tab, setTab] = useState<AccountTab>((nav.param as AccountTab) || 'profile');

  useEffect(() => {
    if (nav.param && ['profile', 'addresses', 'favourites', 'notifications', 'settings'].includes(nav.param)) {
      setTab(nav.param as AccountTab);
    }
  }, [nav.param]);

  // Profile form state
  const [name, setName] = useState(customerProfile.name);
  const [email, setEmail] = useState(customerProfile.email);
  const [phone, setPhone] = useState(customerProfile.phone);
  const [preferredMarketId, setPreferredMarketId] = useState(customerProfile.preferredMarketId);

  // Add address state
  const [addrLabel, setAddrLabel] = useState('');
  const [addrArea, setAddrArea] = useState(CALABAR_AREAS[0]);
  const [addrStreet, setAddrStreet] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');

  const customerNotifs = notifications.filter((n) => n.role === 'customer' || n.role === 'all');
  const savedProducts = products
    .filter((p) => savedProductIds.includes(p.id))
    .map((p) => ({ product: p, offer: offers.find((o) => o.productId === p.id && o.active) }))
    .filter((x): x is { product: (typeof products)[number]; offer: (typeof offers)[number] } => Boolean(x.offer));
  const savedSellers = sellers.filter((s) => savedSellerIds.includes(s.id));

  const tabs: Array<{ id: AccountTab; label: string; icon: React.ReactNode }> = [
    { id: 'profile', label: 'Personal Profile', icon: <User className="w-4 h-4" /> },
    { id: 'addresses', label: 'Saved Addresses', icon: <MapPin className="w-4 h-4" /> },
    { id: 'favourites', label: 'Favourites', icon: <Heart className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
    { id: 'settings', label: 'Account Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCustomerProfile({ name: name.trim(), email: email.trim(), phone: phone.trim(), preferredMarketId });
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLabel.trim() || !addrStreet.trim()) return;
    addCustomerAddress({
      label: addrLabel.trim(),
      area: addrArea,
      street: addrStreet.trim(),
      landmark: addrLandmark.trim(),
      isDefault: customerProfile.addresses.length === 0,
    });
    setAddrLabel('');
    setAddrStreet('');
    setAddrLandmark('');
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <div className="pb-6 border-b border-[#E4E4DD] flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">Customer Account</h1>
          <p className="text-sm text-[#48544E] mt-1">
            Manage your Calabar profile, saved addresses, favourite sellers, and market alerts.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate({ page: 'orders' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] rounded-md text-xs font-semibold text-[#141917]"
          >
            <Package className="w-3.5 h-3.5 text-[#0F3D2E]" />
            Order History
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'planner' })}
            className="px-3.5 py-2 bg-[#0F3D2E] text-white rounded-md text-xs font-semibold hover:bg-[#16523E]"
          >
            Shopping Lists
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 bg-white border border-[#E4E4DD] rounded-xl p-3 space-y-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#E6F2EC] text-[#0F3D2E]'
                  : 'text-[#48544E] hover:bg-[#F8F7F4] hover:text-[#141917]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9">
          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4 max-w-2xl"
            >
              <h2 className="font-display text-xl font-bold text-[#141917]">Personal Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-medium text-[#48544E] mb-1">
                    Full Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-phone" className="block text-xs font-medium text-[#48544E] mb-1">
                    Phone Number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="prof-email" className="block text-xs font-medium text-[#48544E] mb-1">
                  Email Address
                </label>
                <input
                  id="prof-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-market" className="block text-xs font-medium text-[#48544E] mb-1">
                  Preferred Calabar Market
                </label>
                <select
                  id="prof-market"
                  value={preferredMarketId}
                  onChange={(e) => setPreferredMarketId(e.target.value)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                >
                  {markets.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.area})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
              >
                Save Changes
              </button>
            </form>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {customerProfile.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white border border-[#E4E4DD] rounded-xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#141917]">{addr.label}</h3>
                        {addr.isDefault && (
                          <span className="text-[11px] font-semibold text-[#0F3D2E]">Default</span>
                        )}
                      </div>
                      <p className="text-xs text-[#48544E] mt-1">{addr.street}</p>
                      <p className="text-xs text-[#6C7872] mt-0.5">
                        {addr.area} {addr.landmark ? `· ${addr.landmark}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCustomerAddress(addr.id)}
                      className="inline-flex items-center gap-1 text-xs text-[#6C7872] hover:text-[#B91C1C] self-start"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4 max-w-2xl"
              >
                <h2 className="font-display text-lg font-bold text-[#141917]">Add Calabar Address</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Label (e.g., Family Home)"
                    className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  />
                  <select
                    value={addrArea}
                    onChange={(e) => setAddrArea(e.target.value)}
                    className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                  >
                    {CALABAR_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  placeholder="Street address"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={addrLandmark}
                  onChange={(e) => setAddrLandmark(e.target.value)}
                  placeholder="Nearest landmark (optional)"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Address
                </button>
              </form>
            </div>
          )}

          {tab === 'favourites' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold text-[#141917]">
                  Saved Products ({savedProducts.length})
                </h2>
                {savedProducts.length === 0 ? (
                  <p className="text-sm text-[#6C7872]">No saved products yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {savedProducts.map(({ product, offer }) => (
                      <ProductCard key={product.id} product={product} offer={offer} />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold text-[#141917]">
                  Favourite Demo Sellers ({savedSellers.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {savedSellers.map((seller) => {
                    const mkt = markets.find((m) => m.id === seller.marketId);
                    return (
                      <div
                        key={seller.id}
                        className="bg-white border border-[#E4E4DD] rounded-xl p-4 flex items-center justify-between gap-3"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                            className="text-sm font-semibold text-[#141917] hover:text-[#0F3D2E] text-left"
                          >
                            {seller.businessName}
                          </button>
                          <p className="text-xs text-[#6C7872]">
                            {mkt?.name} · {seller.stallNumber}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0F3D2E] text-white text-xs font-medium rounded-md"
                          >
                            <Store className="w-3.5 h-3.5" />
                            Visit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSavedSeller(seller.id)}
                            className="text-xs text-[#6C7872] hover:text-[#B91C1C]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E4DD] flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#141917]">Notification Centre</h2>
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead('customer')}
                  className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                >
                  Mark all as read
                </button>
              </div>
              <div className="divide-y divide-[#E4E4DD]">
                {customerNotifs.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 flex items-start justify-between gap-4 ${!n.read ? 'bg-[#F2F8F5]' : ''}`}
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#141917]">{n.title}</p>
                      <p className="text-xs text-[#48544E]">{n.message}</p>
                      <p className="text-[11px] text-[#6C7872]">{formatRelativeTime(n.createdAt)}</p>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="text-xs font-medium text-[#0F3D2E] hover:underline whitespace-nowrap shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6 max-w-2xl">
              <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-[#141917]">Account Preferences</h2>
                <label className="flex items-center justify-between gap-4 py-2 border-b border-[#E4E4DD] cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-[#141917]">Order Status Notifications</p>
                    <p className="text-xs text-[#6C7872]">Receive alerts when demo sellers accept or prepare orders.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={customerProfile.notificationsEnabled}
                    onChange={(e) => updateCustomerProfile({ notificationsEnabled: e.target.checked })}
                    className="accent-[#0F3D2E] w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-[#141917]">Calabar Price Drop Alerts</p>
                    <p className="text-xs text-[#6C7872]">Notify when saved staples drop in Marian, Watt, or 8 Miles.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={customerProfile.priceDropAlerts}
                    onChange={(e) => updateCustomerProfile({ priceDropAlerts: e.target.checked })}
                    className="accent-[#0F3D2E] w-4 h-4"
                  />
                </label>
              </div>

              <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#141917] flex items-center gap-2">
                      <HardDriveDownload className="w-5 h-5 text-[#0F3D2E]" />
                      Offline Market Data (IndexedDB)
                    </h2>
                    <p className="text-xs text-[#48544E] mt-1 leading-relaxed">
                      Calabar market prices, seller listings, and your shopping lists are stored locally in IndexedDB so you can check prices inside Marian, Watt, Ikot Ansa, or 8 Miles Market without mobile data.
                    </p>
                  </div>
                </div>

                {offlineCacheMeta ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg p-4">
                    <div>
                      <p className="text-[11px] text-[#6C7872]">Markets</p>
                      <p className="font-mono text-base font-bold text-[#141917] tabular-nums">
                        {offlineCacheMeta.marketCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6C7872]">Cached Prices</p>
                      <p className="font-mono text-base font-bold text-[#141917] tabular-nums">
                        {offlineCacheMeta.offerCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6C7872]">Shopping Lists</p>
                      <p className="font-mono text-base font-bold text-[#141917] tabular-nums">
                        {offlineCacheMeta.shoppingListCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#6C7872]">Cache Footprint</p>
                      <p className="font-mono text-base font-bold text-[#0F3D2E] tabular-nums">
                        {formatCacheSize(offlineCacheMeta.estimatedBytes)}
                      </p>
                    </div>
                    <div className="col-span-2 sm:col-span-4 pt-2 border-t border-[#E4E4DD] text-[11px] text-[#6C7872] flex flex-wrap items-center justify-between gap-2">
                      <span>Storage engine: {offlineCacheMeta.storageEngine}</span>
                      <span>Last synced: {formatRelativeTime(offlineCacheMeta.lastSyncedAt)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#FAF6EE] border border-[#E8D5A7] rounded-lg p-4 text-xs text-[#78490E]">
                    No offline snapshot is currently saved in IndexedDB. Click Refresh Offline Cache below to store Calabar market prices and shopping lists on this device.
                  </div>
                )}

                <label className="flex items-center justify-between gap-4 py-3 border-y border-[#E4E4DD] cursor-pointer">
                  <div className="flex items-start gap-2.5">
                    <WifiOff className="w-4 h-4 text-[#9A5B06] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#141917]">Simulate Offline Mode</p>
                      <p className="text-xs text-[#6C7872]">
                        Preview browsing cached Calabar prices, shopping lists, and offline assistant without disconnecting your internet.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={simulatedOffline}
                    onChange={(e) => setSimulatedOffline(e.target.checked)}
                    className="accent-[#0F3D2E] w-4 h-4"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isCachingOffline}
                    onClick={() => syncOfflineCacheNow()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCachingOffline ? 'animate-spin' : ''}`} />
                    {isCachingOffline ? 'Syncing IndexedDB...' : 'Refresh Offline Cache'}
                  </button>
                  <button
                    type="button"
                    onClick={() => clearOfflineCache()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E4E4DD] hover:border-[#B91C1C] text-[#48544E] hover:text-[#B91C1C] text-xs font-semibold rounded-md"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear Offline Cache
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
