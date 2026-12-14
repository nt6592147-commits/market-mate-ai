import React, { useState } from 'react';
import {
  Bell,
  Camera,
  ChevronDown,
  ClipboardList,
  HardDriveDownload,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  ShoppingCart,
  Sparkles,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthModal } from '../../components/AuthModal';
import { BrandLogo } from '../../components/BrandLogo';
import { ProductPhotoScannerModal } from '../../components/ProductPhotoScannerModal';
import { useApp } from '../../context/AppContext';
import { formatRelativeTime } from '../../utils/format';
import { CALABAR_ZONES } from '../../utils/geoAndRetail';

export const CustomerLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    nav,
    navigate,
    cart,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    selectedLocation,
    setSelectedLocation,
    customerProfile,
    announcements,
    effectiveOffline,
    simulatedOffline,
    setSimulatedOffline,
    offlineCacheMeta,
    currentUser,
    logoutAccount,
    recordSearchQuery,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [photoScannerOpen, setPhotoScannerOpen] = useState(false);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const customerNotifs = notifications.filter((n) => n.role === 'customer' || n.role === 'all');
  const unreadCount = customerNotifs.filter((n) => !n.read).length;

  const primaryLinks = [
    { id: 'home', label: 'Home' },
    { id: 'explore', label: 'Discover' },
    { id: 'sellers', label: 'Businesses' },
    { id: 'markets', label: 'Areas & Map' },
    { id: 'compare', label: 'Compare' },
    { id: 'assistant', label: 'AI Assistant' },
  ];

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim()) recordSearchQuery(quickQuery.trim());
    navigate({ page: 'explore', searchQuery: quickQuery.trim(), categoryFilter: '', marketFilter: '' });
    setQuickSearchOpen(false);
  };

  const activeAnnouncement = announcements.find(
    (a) => a.active && (a.audience === 'All Users' || a.audience === 'Customers')
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#141917] overflow-x-clip">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E4E4DD]">
        <div className="max-w-[1360px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand & Calabar Area Selector */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 shrink-0">
            <BrandLogo onClick={() => navigate({ page: 'home' })} />
            <div className="relative hidden xl:block">
              <button
                type="button"
                onClick={() => {
                  setLocationOpen((v) => !v);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                aria-label="Select Calabar area"
                className="inline-flex items-center gap-1.5 text-xs text-[#48544E] hover:text-[#0F3D2E] py-1.5 px-2.5 rounded-md border border-[#E4E4DD] bg-[#FAF9F6] hover:bg-[#F2F1EC] transition-colors whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#0F3D2E]" />
                <span className="max-w-[140px] truncate font-medium">{selectedLocation}</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {locationOpen && (
                <div className="absolute left-0 mt-1.5 w-60 bg-white border border-[#E4E4DD] rounded-lg shadow-lg py-1.5 z-50">
                  <div className="px-3 py-1.5 text-[11px] font-medium text-[#6C7872] border-b border-[#E4E4DD]">
                    Calabar Areas (Distance Reference)
                  </div>
                  {CALABAR_ZONES.map((zone) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => {
                        setSelectedLocation(zone);
                        setLocationOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-xs hover:bg-[#F2F8F5] transition-colors ${
                        selectedLocation === zone ? 'font-semibold text-[#0F3D2E] bg-[#F2F8F5]' : 'text-[#141917]'
                      }`}
                    >
                      {zone}, Calabar
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Zone 2: Primary Nav Links */}
          <nav
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#48544E]"
            aria-label="Primary customer navigation"
          >
            {primaryLinks.map((link) => {
              const isActive =
                nav.page === link.id ||
                (link.id === 'explore' && nav.page === 'product-detail') ||
                (link.id === 'markets' && nav.page === 'market-detail') ||
                (link.id === 'sellers' && nav.page === 'seller-detail');
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() =>
                    navigate({
                      page: link.id,
                      param: undefined,
                      ...(link.id === 'explore' ? { searchQuery: '', categoryFilter: '', marketFilter: '' } : {}),
                    })
                  }
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#0F3D2E] font-semibold border-[#0F3D2E]'
                      : 'border-transparent hover:text-[#0F3D2E]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Utility & Discovery Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickSearchOpen((v) => !v)}
              aria-label="Search products"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center text-[#48544E] hover:text-[#0F3D2E] hover:bg-[#F2F1EC] transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setPhotoScannerOpen(true)}
              aria-label="Search by product photo"
              title="Visual Product Recognition"
              className="hidden sm:flex w-9 h-9 rounded-md items-center justify-center text-[#48544E] hover:text-[#0F3D2E] hover:bg-[#F2F1EC] transition-colors"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ page: 'planner' })}
              aria-label="Shopping list and budget planner"
              title="Shopping Planner"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                nav.page === 'planner'
                  ? 'bg-[#E6F2EC] text-[#0F3D2E]'
                  : 'text-[#48544E] hover:text-[#0F3D2E] hover:bg-[#F2F1EC]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              <span className="hidden md:inline">Planner</span>
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                  setLocationOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative w-9 h-9 rounded-md flex items-center justify-center text-[#48544E] hover:text-[#0F3D2E] hover:bg-[#F2F1EC] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#0F3D2E] text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-[min(22rem,calc(100vw-1.5rem))] sm:w-96 bg-white border border-[#E4E4DD] rounded-lg shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E4E4DD] flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#141917]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead('customer')}
                      className="text-xs font-medium text-[#0F3D2E] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#E4E4DD]">
                    {customerNotifs.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          if (n.actionRoute) navigate({ page: n.actionRoute });
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-[#F8F7F4] transition-colors ${
                          !n.read ? 'bg-[#F2F8F5]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-[#141917]">{n.title}</span>
                          <span className="text-[11px] text-[#6C7872] whitespace-nowrap shrink-0">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#48544E] mt-0.5 line-clamp-2">{n.message}</p>
                      </button>
                    ))}
                  </div>
                  <div className="px-4 py-2.5 border-t border-[#E4E4DD] bg-[#F8F7F4]">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate({ page: 'account', param: 'notifications' });
                      }}
                      className="text-xs font-medium text-[#0F3D2E] hover:underline"
                    >
                      Open full notification centre
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Cart */}
            <button
              type="button"
              onClick={() => navigate({ page: 'cart' })}
              aria-label={`Shopping cart (${cartCount} items)`}
              className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-md bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="font-semibold tabular-nums bg-white/15 px-1.5 py-0.5 rounded text-[11px]">
                {cartCount}
              </span>
            </button>

            {/* Sign In / Profile */}
            {!currentUser ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-md border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-xs font-semibold text-[#141917] transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 text-[#0F3D2E]" />
                <span>Sign In</span>
              </button>
            ) : null}

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                  setLocationOpen(false);
                }}
                aria-label="Customer account menu"
                className="w-9 h-9 rounded-md border border-[#E4E4DD] bg-[#F8F7F4] hover:border-[#0F3D2E] text-xs font-semibold text-[#0F3D2E] flex items-center justify-center transition-colors"
              >
                {customerProfile.avatarInitials}
              </button>
              {profileOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white border border-[#E4E4DD] rounded-lg shadow-xl py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-[#E4E4DD]">
                    <p className="text-xs font-semibold text-[#141917] truncate">
                      {currentUser ? currentUser.fullName : customerProfile.name}
                    </p>
                    <p className="text-[11px] text-[#6C7872] truncate">
                      {currentUser ? currentUser.email : customerProfile.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate({ page: 'account', param: 'profile' });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#141917] hover:bg-[#F2F8F5] flex items-center gap-2"
                  >
                    <User className="w-3.5 h-3.5 text-[#6C7872]" />
                    My Account & Favourites
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate({ page: 'planner' });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#141917] hover:bg-[#F2F8F5] flex items-center gap-2"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-[#6C7872]" />
                    Shopping Lists & Budget
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate({ page: 'orders' });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#141917] hover:bg-[#F2F8F5] flex items-center gap-2"
                  >
                    <Package className="w-3.5 h-3.5 text-[#6C7872]" />
                    Order & Pickup Requests
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate({ page: 'price-reports' });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#141917] hover:bg-[#F2F8F5] flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#6C7872]" />
                    Report Inaccurate Price
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate({ page: 'account', param: 'settings' });
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-[#141917] hover:bg-[#F2F8F5] flex items-center gap-2 border-t border-[#E4E4DD]"
                  >
                    <HardDriveDownload className="w-3.5 h-3.5 text-[#0F3D2E]" />
                    Offline Cache (IndexedDB)
                  </button>
                  {currentUser ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        logoutAccount();
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-red-700 hover:bg-red-50 flex items-center gap-2 border-t border-[#E4E4DD]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setAuthModalOpen(true);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#F2F8F5] flex items-center gap-2 border-t border-[#E4E4DD]"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Register / List Your Business
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden w-9 h-9 rounded-md border border-[#E4E4DD] flex items-center justify-center text-[#141917]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Expandable Quick Search Row */}
        {quickSearchOpen && (
          <div className="border-t border-[#E4E4DD] bg-[#F8F7F4] px-4 sm:px-6 py-3">
            <form onSubmit={handleQuickSearch} className="max-w-2xl mx-auto flex gap-2">
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="Search rice, fresh fish, tomatoes, palm oil, beans in Calabar..."
                aria-label="Search Calabar products"
                autoFocus
                className="flex-1 bg-white border border-[#E4E4DD] rounded-md px-3.5 py-2 text-sm text-[#141917] placeholder:text-[#6C7872]"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#0F3D2E] text-white text-sm font-medium rounded-md hover:bg-[#16523E] whitespace-nowrap"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E4E4DD] bg-white px-4 py-4 space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#48544E] pb-2 border-b border-[#E4E4DD]">
              <MapPin className="w-3.5 h-3.5 text-[#0F3D2E]" />
              <span>{selectedLocation}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                ...primaryLinks,
                { id: 'planner', label: 'Budget Planner' },
                { id: 'orders', label: 'My Orders' },
                { id: 'price-reports', label: 'Price Reports' },
                { id: 'account', label: 'Account' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate({ page: item.id });
                    setMobileMenuOpen(false);
                  }}
                  className={`text-left px-3 py-2.5 rounded-md text-sm font-medium ${
                    nav.page === item.id
                      ? 'bg-[#E6F2EC] text-[#0F3D2E]'
                      : 'text-[#141917] hover:bg-[#F8F7F4]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {effectiveOffline && (
        <div
          role="status"
          className="bg-[#FAF3E1] border-b border-[#E8D5A7] text-[#5C3A08] text-xs px-4 sm:px-6 py-2.5"
        >
          <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <WifiOff className="w-4 h-4 shrink-0 text-[#9A5B06]" />
              <span>
                <strong className="font-semibold">Offline Mode:</strong> Browsing cached Calabar market prices (
                {offlineCacheMeta?.offerCount ?? 0} offers) and shopping lists (
                {offlineCacheMeta?.shoppingListCount ?? 0}) from device storage
                {offlineCacheMeta?.lastSyncedAt
                  ? ` · Saved ${formatRelativeTime(offlineCacheMeta.lastSyncedAt)}`
                  : ''}
                .
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate({ page: 'compare' })}
                className="font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap"
              >
                Cached Prices
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'planner' })}
                className="font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap"
              >
                Shopping Lists
              </button>
              {simulatedOffline && (
                <button
                  type="button"
                  onClick={() => setSimulatedOffline(false)}
                  className="px-2.5 py-1 rounded bg-[#0F3D2E] text-white text-[11px] font-semibold hover:bg-[#16523E] whitespace-nowrap"
                >
                  Go Back Online
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {activeAnnouncement && nav.page === 'home' && (
        <div className="bg-[#EEF4F0] border-b border-[#DCE7E0] text-[#0F3D2E] text-xs px-4 sm:px-6 py-2">
          <div className="max-w-[1360px] mx-auto flex items-center justify-between gap-4">
            <p className="truncate">
              <span className="font-semibold">{activeAnnouncement.title}:</span>{' '}
              {activeAnnouncement.message}
            </p>
            <button
              type="button"
              onClick={() => navigate({ page: 'price-reports' })}
              className="font-semibold underline whitespace-nowrap shrink-0"
            >
              Report a price
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-[#E4E4DD] mt-16">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <BrandLogo onClick={() => navigate({ page: 'home' })} />
            <p className="text-xs text-[#48544E] leading-relaxed">
              MARKETMATE AI — Find it. Compare it. Get it. AI-powered local retail product discovery and price intelligence connecting Calabar shoppers with nearby physical stores.
            </p>
            <p className="text-[11px] text-[#6C7872]">
              Calabar Pilot Dataset · Prices & availability are reported by local businesses with last-updated timestamps.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#141917] mb-3">Shop & Discover</h3>
            <ul className="space-y-2 text-xs text-[#48544E]">
              <li>
                <button type="button" onClick={() => navigate({ page: 'explore' })} className="hover:text-[#0F3D2E]">
                  Explore Products
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'compare' })} className="hover:text-[#0F3D2E]">
                  Price Comparison Engine
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'assistant' })} className="hover:text-[#0F3D2E]">
                  MarketMate AI Assistant
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'planner' })} className="hover:text-[#0F3D2E]">
                  Shopping List & Budget Planner
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#141917] mb-3">Calabar Markets</h3>
            <ul className="space-y-2 text-xs text-[#48544E]">
              <li>
                <button type="button" onClick={() => navigate({ page: 'market-detail', param: 'mkt-marian' })} className="hover:text-[#0F3D2E]">
                  Marian Market
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'market-detail', param: 'mkt-watt' })} className="hover:text-[#0F3D2E]">
                  Watt Market
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'market-detail', param: 'mkt-ikot-ansa' })} className="hover:text-[#0F3D2E]">
                  Ikot Ansa Market
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'market-detail', param: 'mkt-8miles' })} className="hover:text-[#0F3D2E]">
                  8 Miles Market
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#141917] mb-3">Community & Account</h3>
            <ul className="space-y-2 text-xs text-[#48544E]">
              <li>
                <button type="button" onClick={() => navigate({ page: 'price-reports' })} className="hover:text-[#0F3D2E]">
                  Submit a Community Price Report
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'orders' })} className="hover:text-[#0F3D2E]">
                  Track Demo Orders
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'sellers' })} className="hover:text-[#0F3D2E]">
                  Calabar Demo Sellers Directory
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ page: 'account' })} className="hover:text-[#0F3D2E]">
                  Customer Profile & Preferences
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E4E4DD] px-4 sm:px-6 py-4 text-xs text-[#6C7872]">
          <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© 2026 MARKETMATE AI · Calabar, Cross River State, Nigeria</span>
            <span>Currency: Nigerian Naira (₦) · Demo Mode Active</span>
          </div>
        </div>
      </footer>
      <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <ProductPhotoScannerModal
        open={photoScannerOpen}
        onClose={() => setPhotoScannerOpen(false)}
        mode="customer"
      />
    </div>
  );
};
