import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FolderTree,
  GitMerge,
  LayoutDashboard,
  MapPin,
  Megaphone,
  Menu,
  Package,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Star,
  Store,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { CalabarStoreMap } from '../../components/CalabarStoreMap';
import { HorizontalBarChart, SimpleAreaChart, VerticalBarChart } from '../../components/Charts';
import { useApp } from '../../context/AppContext';
import { SubscriptionTier } from '../../types';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';
import {
  detectDuplicateProducts,
  resolveCalabarZone,
  SUBSCRIPTION_PLANS,
} from '../../utils/geoAndRetail';

export const AdminPortal: React.FC = () => {
  const {
    nav,
    navigate,
    markets,
    categories,
    sellers,
    products,
    offers,
    orders,
    priceReports,
    reviews,
    notifications,
    flaggedReports,
    announcements,
    registeredUsers,
    customerEnquiries,
    updateSellerVerification,
    updateSellerSubscription,
    updateSellerCompliance,
    updateSellerOffer,
    mergeDuplicateProduct,
    deleteSellerOffer,
    addCategory,
    toggleMarketActive,
    addMarket,
    updatePriceReportStatus,
    addAnnouncement,
    toggleAnnouncement,
    resolveFlaggedReport,
    markAllNotificationsRead,
    resetDemoData,
  } = useApp();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Forms state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [mktName, setMktName] = useState('');
  const [mktArea, setMktArea] = useState('');
  const [mktDesc, setMktDesc] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annAudience, setAnnAudience] = useState<'All Users' | 'Customers' | 'Sellers'>('All Users');
  const [orderFilter, setOrderFilter] = useState('');

  const pendingSellers = sellers.filter((s) => s.verificationStatus === 'Pending Review');
  const pendingReports = priceReports.filter((r) => r.status === 'Pending verification');
  const activeMarketsCount = markets.filter((m) => m.active).length;

  const duplicateGroups = useMemo(() => detectDuplicateProducts(products), [products]);

  const uniqueCustomers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; area: string; orders: number; spend: number }>();
    for (const o of orders) {
      const prev = map.get(o.customerName);
      if (prev) {
        prev.orders += 1;
        prev.spend += o.total;
      } else {
        map.set(o.customerName, {
          name: o.customerName,
          phone: o.customerPhone,
          area: o.calabarArea,
          orders: 1,
          spend: o.total,
        });
      }
    }
    for (const u of registeredUsers) {
      if (u.role === 'customer' && !map.has(u.fullName)) {
        map.set(u.fullName, {
          name: u.fullName,
          phone: u.phone,
          area: u.calabarZone,
          orders: 0,
          spend: 0,
        });
      }
    }
    return Array.from(map.values());
  }, [orders, registeredUsers]);

  const adminNotifs = notifications.filter((n) => n.role === 'admin' || n.role === 'all');

  const navItems = [
    { id: 'admin-overview', label: 'Overview & Geo Map', icon: LayoutDashboard },
    { id: 'admin-sellers', label: 'Businesses & Plans', icon: Store },
    { id: 'admin-verification', label: 'Verification & Compliance', icon: ShieldAlert, badge: pendingSellers.length },
    { id: 'admin-products', label: 'Products & Duplicates', icon: Package, badge: duplicateGroups.length },
    { id: 'admin-categories', label: 'Categories', icon: FolderTree },
    { id: 'admin-markets', label: 'Calabar Areas', icon: MapPin },
    { id: 'admin-customers', label: 'Shoppers', icon: Users },
    { id: 'admin-orders', label: 'Order Requests', icon: ShoppingBag },
    { id: 'admin-price-reports', label: 'Price Reports', icon: ClipboardCheck, badge: pendingReports.length },
    { id: 'admin-reviews', label: 'Reviews', icon: Star },
    { id: 'admin-notifications', label: 'Announcements', icon: Bell },
    { id: 'admin-settings', label: 'Platform Settings', icon: Settings },
  ];

  const activePage = nav.page.startsWith('admin-') ? nav.page : 'admin-overview';

  // Chart datasets
  const ordersOverTime = [
    { label: 'Jul', value: 18 },
    { label: 'Aug', value: 29 },
    { label: 'Sep', value: 42 },
    { label: 'Oct', value: 58 },
    { label: 'Nov', value: 74 },
    { label: 'Dec', value: 86 + orders.length },
  ];

  const sellerGrowth = [
    { label: 'Jul', value: 5 },
    { label: 'Aug', value: 9 },
    { label: 'Sep', value: 12 },
    { label: 'Oct', value: 15 },
    { label: 'Nov', value: 18 },
    { label: 'Dec', value: sellers.length, highlight: true },
  ];

  const popularCategoriesData = useMemo(() => {
    return categories
      .map((c) => ({
        label: c.name,
        value: products.filter((p) => p.categoryId === c.id && !p.id.includes('dup-check')).length,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [categories, products]);

  const geoDistributionData = useMemo(() => {
    const zones = [
      'Marian',
      'Watt Market',
      '8 Miles',
      'Ikot Ansa',
      'Calabar Municipal',
      'Calabar South',
    ] as const;
    return zones.map((zone) => {
      const zoneSellers = sellers.filter((s) => {
        const mkt = markets.find((m) => m.id === s.marketId);
        return (s.zone ?? resolveCalabarZone(mkt?.area ?? mkt?.name ?? 'Marian')) === zone;
      });
      const zoneOfferCount = offers.filter(
        (o) => o.active && zoneSellers.some((s) => s.id === o.sellerId)
      ).length;
      return {
        label: zone,
        sublabel: `${zoneOfferCount} active offers`,
        value: zoneSellers.length,
        highlight: zone === 'Marian',
      };
    });
  }, [sellers, markets, offers]);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E4E4DD]">
        <BrandLogo onClick={() => navigate({ page: 'admin-overview' })} />
        <p className="text-[11px] font-medium text-[#6C7872] mt-1">Administration & Moderation</p>
      </div>
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" aria-label="Admin dashboard navigation">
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
                <span className="font-mono text-[11px] bg-[#B45309] text-white px-1.5 py-0.5 rounded">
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
              aria-label="Close admin menu"
              className="absolute top-3.5 right-3.5 p-1.5"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent()}
          </div>
          <button
            type="button"
            aria-label="Dismiss sidebar"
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
              aria-label="Open admin menu"
              className="lg:hidden p-1.5 rounded border border-[#E4E4DD]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#6C7872] truncate">
              Administration /{' '}
              <span className="font-semibold text-[#141917]">
                {navItems.find((i) => i.id === activePage)?.label ?? 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {duplicateGroups.length > 0 && (
              <button
                type="button"
                onClick={() => navigate({ page: 'admin-products' })}
                className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 bg-[#FAF6EE] border border-[#EBDDC2] text-[#78490E] text-xs font-semibold rounded-md whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                {duplicateGroups.length} Duplicate Candidate{duplicateGroups.length === 1 ? '' : 's'}
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate({ page: 'admin-verification' })}
              className="px-3.5 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md whitespace-nowrap"
            >
              Pending Approvals ({pendingSellers.length})
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1260px] w-full space-y-6">
          {/* OVERVIEW & GEO DISTRIBUTION */}
          {activePage === 'admin-overview' && (
            <>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Calabar Retail Intelligence & Platform Governance
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Real-time overview of physical retail businesses, regulatory compliance, duplicate detection, and area coverage across Calabar.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Calabar Businesses', value: sellers.length },
                  { label: 'Active Product Offers', value: offers.filter((o) => o.active).length },
                  { label: 'Retail Categories', value: categories.length },
                  { label: 'Active Calabar Hubs', value: activeMarketsCount },
                  { label: 'Pending Approvals', value: pendingSellers.length },
                  { label: 'Duplicate Candidates', value: duplicateGroups.length },
                  { label: 'Store Enquiries', value: customerEnquiries.length },
                  { label: 'Sponsored Listings', value: offers.filter((o) => o.sponsored && o.active).length },
                ].map((k) => (
                  <div key={k.label} className="bg-white border border-[#E4E4DD] rounded-xl p-4">
                    <p className="text-xs text-[#6C7872]">{k.label}</p>
                    <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums mt-1">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Interactive Calabar Geographical Distribution Map */}
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-[#141917]">
                  Geographical Business Distribution Across Calabar
                </h2>
                <CalabarStoreMap
                  sellers={sellers}
                  markets={markets}
                  userArea="Marian"
                />
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Businesses by Calabar Area</h2>
                    <p className="text-[11px] text-[#6C7872]">
                      Physical store footprint across all 6 Calabar launch zones
                    </p>
                  </div>
                  <HorizontalBarChart data={geoDistributionData} valueFormatter={(v) => `${v} stores`} />
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Tracked Products by Category</h2>
                    <p className="text-[11px] text-[#6C7872]">Top multi-category retail verticals</p>
                  </div>
                  <HorizontalBarChart data={popularCategoriesData} valueFormatter={(v) => `${v} items`} />
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Business Onboarding Growth</h2>
                    <p className="text-[11px] text-[#6C7872]">Cumulative retail businesses in Calabar</p>
                  </div>
                  <VerticalBarChart data={sellerGrowth} />
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Shopper Activity & Orders</h2>
                    <p className="text-[11px] text-[#6C7872]">Monthly shopping & reservation activity</p>
                  </div>
                  <SimpleAreaChart
                    data={ordersOverTime}
                    valueFormatter={(v) => `${v} req`}
                    ariaLabel="Platform activity chart"
                  />
                </div>
              </div>
            </>
          )}

          {/* BUSINESSES, SUBSCRIPTIONS & COMPLIANCE */}
          {activePage === 'admin-sellers' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Calabar Businesses, Subscriptions & Compliance ({sellers.length})
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Manage subscription tiers, featured store placement, OTC pharmacy verification, and 18+ alcohol retail licenses.
                </p>
              </div>
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Business & Type</th>
                      <th className="px-4 py-3 font-medium">Area</th>
                      <th className="px-4 py-3 font-medium">Plan</th>
                      <th className="px-4 py-3 font-medium">Compliance & Featured</th>
                      <th className="px-4 py-3 font-medium text-right">Listings</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {sellers.map((s) => {
                      const mkt = markets.find((m) => m.id === s.marketId);
                      const count = offers.filter((o) => o.sellerId === s.id && o.active).length;
                      return (
                        <tr key={s.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#141917]">{s.businessName}</p>
                            <p className="text-[11px] text-[#6C7872]">
                              {s.businessType ?? 'Traditional Market Stall'} · {s.ownerName}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[#48544E]">{s.zone ?? mkt?.name}</td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Subscription tier for ${s.businessName}`}
                              value={s.subscriptionTier ?? 'FREE'}
                              onChange={(e) =>
                                updateSellerSubscription(s.id, e.target.value as SubscriptionTier)
                              }
                              className="bg-[#F8F7F4] border border-[#E4E4DD] rounded px-2 py-1 text-[11px] font-semibold"
                            >
                              {Object.values(SUBSCRIPTION_PLANS).map((p) => (
                                <option key={p.tier} value={p.tier}>
                                  {p.tier}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSellerCompliance(s.id, { featuredBusiness: !s.featuredBusiness })
                                }
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  s.featuredBusiness
                                    ? 'bg-[#FDF6E7] text-[#9A6300] border border-[#F2DFB4]'
                                    : 'bg-[#F8F7F4] text-[#6C7872] border border-[#E4E4DD]'
                                }`}
                              >
                                {s.featuredBusiness ? 'Featured ★' : 'Featured'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSellerCompliance(s.id, { pharmacyVerified: !s.pharmacyVerified })
                                }
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  s.pharmacyVerified
                                    ? 'bg-[#EEF4FF] text-[#1E3A8A] border border-[#C7DAFF]'
                                    : 'bg-[#F8F7F4] text-[#6C7872] border border-[#E4E4DD]'
                                }`}
                              >
                                OTC Pharmacy
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateSellerCompliance(s.id, { alcoholLicensed: !s.alcoholLicensed })
                                }
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  s.alcoholLicensed
                                    ? 'bg-[#FDF2F2] text-[#7F1D1D] border border-[#F5C6CB]'
                                    : 'bg-[#F8F7F4] text-[#6C7872] border border-[#E4E4DD]'
                                }`}
                              >
                                Alcohol 18+
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{count}</td>
                          <td className="px-4 py-3">
                            <span
                              className={
                                s.verificationStatus === 'Demo Verified'
                                  ? 'text-[#15803D] font-semibold'
                                  : s.verificationStatus === 'Rejected'
                                    ? 'text-[#B91C1C] font-semibold'
                                    : 'text-[#B45309] font-semibold'
                              }
                            >
                              {s.verificationStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BUSINESS VERIFICATION QUEUE */}
          {activePage === 'admin-verification' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Business Verification & Regulatory Approvals
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Verify Calabar retail businesses and approve Pharmacy OTC or 18+ Licensed Alcohol permissions.
                </p>
              </div>

              <div className="space-y-3">
                {[...sellers]
                  .sort((a, b) => {
                    const rank: Record<typeof a.verificationStatus, number> = {
                      'Pending Review': 0,
                      'Unverified Demo': 1,
                      'Demo Verified': 2,
                      Rejected: 3,
                    };
                    return rank[a.verificationStatus] - rank[b.verificationStatus];
                  })
                  .map((s) => {
                    const mkt = markets.find((m) => m.id === s.marketId);
                    return (
                      <div
                        key={s.id}
                        className="bg-white border border-[#E4E4DD] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm font-bold text-[#141917]">{s.businessName}</h2>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-[#F2F1EC] text-[#48544E]">
                              {s.businessType ?? 'Traditional Market Stall'}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                s.verificationStatus === 'Demo Verified'
                                  ? 'text-[#15803D]'
                                  : s.verificationStatus === 'Rejected'
                                    ? 'text-[#B91C1C]'
                                    : 'text-[#B45309]'
                              }`}
                            >
                              · {s.verificationStatus}
                            </span>
                          </div>
                          <p className="text-xs text-[#48544E]">
                            {s.ownerName} · {s.address ?? s.stallNumber} ({s.zone ?? mkt?.name}) · Joined {s.joinedDate}
                          </p>
                          <p className="text-xs text-[#6C7872]">{s.description}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <button
                            type="button"
                            disabled={s.verificationStatus === 'Demo Verified'}
                            onClick={() => updateSellerVerification(s.id, 'Demo Verified')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 text-white text-xs font-semibold rounded-md"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={s.verificationStatus === 'Rejected'}
                            onClick={() => updateSellerVerification(s.id, 'Rejected')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#B91C1C]/40 text-[#B91C1C] hover:bg-red-50 disabled:opacity-40 text-xs font-semibold rounded-md"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* PRODUCTS MODERATION & DUPLICATE DETECTION */}
          {activePage === 'admin-products' && (
            <div className="space-y-6">
              {/* Duplicate Product Detection */}
              <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GitMerge className="w-4 h-4 text-[#0F3D2E]" />
                    <h2 className="text-sm font-bold text-[#141917]">
                      Duplicate Product Detection ({duplicateGroups.length} detected)
                    </h2>
                  </div>
                  <span className="text-[11px] text-[#6C7872]">
                    Merging moves all store offers into the canonical product record for clean price comparison.
                  </span>
                </div>

                {duplicateGroups.length === 0 ? (
                  <p className="text-xs text-[#15803D] bg-[#F2F8F5] border border-[#DCE7E0] rounded-lg p-3">
                    No duplicate product records detected across the Calabar catalogue.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {duplicateGroups.map((grp) => {
                      const canonical = grp.products[0];
                      const duplicates = grp.products.slice(1);
                      return (
                        <div
                          key={grp.id}
                          className="border border-[#EBDDC2] bg-[#FAF6EE] rounded-lg p-4 space-y-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F3D2E]">
                                Canonical Product
                              </span>
                              <p className="font-bold text-[#141917]">
                                {canonical.name} ({canonical.size ?? canonical.defaultUnit})
                              </p>
                            </div>
                            <span className="text-[11px] text-[#78490E] font-semibold">
                              {duplicates.length} potential duplicate{duplicates.length === 1 ? '' : 's'} · {grp.reason}
                            </span>
                          </div>
                          <div className="divide-y divide-[#EBDDC2] border-t border-[#EBDDC2] pt-2">
                            {duplicates.map((dup) => (
                              <div
                                key={dup.id}
                                className="py-2 flex flex-wrap items-center justify-between gap-3"
                              >
                                <div>
                                  <p className="font-semibold text-[#141917]">{dup.name}</p>
                                  <p className="text-[11px] text-[#6C7872]">
                                    ID: {dup.id} · Brand: {dup.brand ?? 'Unspecified'} · Size: {dup.size ?? dup.defaultUnit}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => mergeDuplicateProduct(dup.id, canonical.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                                >
                                  <GitMerge className="w-3.5 h-3.5" />
                                  Merge into Canonical
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {flaggedReports.length > 0 && (
                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-bold text-[#141917]">
                    Flagged Listings & Seller Reports ({flaggedReports.length})
                  </h2>
                  <div className="divide-y divide-[#E4E4DD]">
                    {flaggedReports.map((f) => (
                      <div key={f.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-[#141917]">{f.targetName}</p>
                          <p className="text-[#48544E]">{f.reason}</p>
                          <p className="text-[11px] text-[#6C7872]">
                            Reported by {f.reportedBy} · {f.status}
                          </p>
                        </div>
                        {f.status === 'Open' && (
                          <button
                            type="button"
                            onClick={() => resolveFlaggedReport(f.id)}
                            className="px-3 py-1.5 bg-[#0F3D2E] text-white rounded text-xs font-semibold shrink-0"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Active Retail Listings & Reported Availability ({offers.length})
                </h1>
                <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                        <th className="px-4 py-3 font-medium">Product</th>
                        <th className="px-4 py-3 font-medium">Business</th>
                        <th className="px-4 py-3 font-medium">Reported Availability</th>
                        <th className="px-4 py-3 font-medium">Sponsored</th>
                        <th className="px-4 py-3 font-medium text-right">Price / Unit</th>
                        <th className="px-4 py-3 font-medium text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4DD]">
                      {offers.slice(0, 40).map((off) => {
                        const prod = products.find((p) => p.id === off.productId);
                        const sel = sellers.find((s) => s.id === off.sellerId);
                        return (
                          <tr key={off.id}>
                            <td className="px-4 py-3 font-semibold text-[#141917]">{prod?.name}</td>
                            <td className="px-4 py-3 text-[#48544E]">{sel?.businessName}</td>
                            <td className="px-4 py-3">
                              <span className="font-medium text-[#0F3D2E]">{off.availability}</span>
                              <span className="text-[11px] text-[#6C7872] block">
                                Updated {formatRelativeTime(off.lastUpdated)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => updateSellerOffer(off.id, { sponsored: !off.sponsored })}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  off.sponsored
                                    ? 'bg-[#FDF6E7] text-[#9A6300]'
                                    : 'bg-[#F8F7F4] text-[#6C7872]'
                                }`}
                              >
                                {off.sponsored ? 'Sponsored' : 'Standard'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums">
                              {formatNaira(off.price)} / {off.unit}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => deleteSellerOffer(off.id)}
                                className="inline-flex items-center gap-1 text-xs text-[#B91C1C] hover:underline"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SHOPPERS */}
          {activePage === 'admin-customers' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">
                Registered & Active Shoppers ({uniqueCustomers.length})
              </h1>
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium">Calabar Area</th>
                      <th className="px-4 py-3 font-medium text-right">Orders</th>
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

          {/* CATEGORIES */}
          {activePage === 'admin-categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-[#E4E4DD] rounded-xl divide-y divide-[#E4E4DD]">
                <div className="p-4">
                  <h1 className="font-display text-xl font-bold text-[#141917]">
                    Retail Categories ({categories.length})
                  </h1>
                </div>
                {categories.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#141917]">{c.name}</p>
                      <p className="text-xs text-[#6C7872]">{c.description}</p>
                    </div>
                    <span className="font-mono text-xs text-[#48544E] tabular-nums shrink-0">
                      {products.filter((p) => p.categoryId === c.id && !p.id.includes('dup-check')).length} items
                    </span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!catName.trim()) return;
                  addCategory(catName, catDesc || 'Custom Calabar retail category.');
                  setCatName('');
                  setCatDesc('');
                }}
                className="lg:col-span-5 bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#141917]">Add Category</h2>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category name (e.g., Pet Supplies)"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                >
                  Create Category
                </button>
              </form>
            </div>
          )}

          {/* CALABAR AREAS & HUBS */}
          {activePage === 'admin-markets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Calabar Commercial Hubs ({markets.length})
                </h1>
                {markets.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white border border-[#E4E4DD] rounded-xl p-5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <h2 className="text-sm font-bold text-[#141917]">{m.name}</h2>
                      <p className="text-xs text-[#6C7872]">{m.area}</p>
                      <p className="text-xs text-[#48544E] mt-1">{m.locationDescription}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleMarketActive(m.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                        m.active ? 'bg-[#E6F2EC] text-[#0F3D2E]' : 'bg-[#F2F1EC] text-[#6C7872]'
                      }`}
                    >
                      {m.active ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!mktName.trim() || !mktArea.trim()) return;
                  addMarket(mktName, mktArea, mktDesc || 'Calabar commercial retail hub.');
                  setMktName('');
                  setMktArea('');
                  setMktDesc('');
                }}
                className="lg:col-span-5 bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#141917]">Add Commercial Hub</h2>
                <input
                  type="text"
                  required
                  value={mktName}
                  onChange={(e) => setMktName(e.target.value)}
                  placeholder="Hub name (e.g., State Housing Retail Strip)"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={mktArea}
                  onChange={(e) => setMktArea(e.target.value)}
                  placeholder="Area in Calabar"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  value={mktDesc}
                  onChange={(e) => setMktDesc(e.target.value)}
                  placeholder="Description..."
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                >
                  Add Hub
                </button>
              </form>
            </div>
          )}

          {/* ORDERS */}
          {activePage === 'admin-orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Platform Order Requests ({orders.length})
                </h1>
                <select
                  aria-label="Filter orders by status"
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                  className="bg-white border border-[#E4E4DD] rounded-md px-3 py-1.5 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="Order submitted">Order submitted</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Preparing">Preparing</option>
                  <option value="Ready for pickup">Ready for pickup</option>
                  <option value="Out for delivery">Out for delivery</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Order #</th>
                      <th className="px-4 py-3 font-medium">Shopper</th>
                      <th className="px-4 py-3 font-medium">Method & Area</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {orders
                      .filter((o) => (!orderFilter ? true : o.status === orderFilter))
                      .map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-3 font-mono font-bold text-[#141917]">{o.orderNumber}</td>
                          <td className="px-4 py-3 text-[#48544E]">{o.customerName}</td>
                          <td className="px-4 py-3 text-[#48544E]">
                            {o.deliveryMethod} · {o.calabarArea}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#0F3D2E]">{o.status}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                            {formatNaira(o.total)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PRICE REPORTS */}
          {activePage === 'admin-price-reports' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">
                Observed In-Store Price Reports ({priceReports.length})
              </h1>
              <div className="bg-white border border-[#E4E4DD] rounded-xl divide-y divide-[#E4E4DD]">
                {priceReports.map((rep) => {
                  const mkt = markets.find((m) => m.id === rep.marketId);
                  return (
                    <div
                      key={rep.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#141917]">
                          {rep.productName} —{' '}
                          <span className="font-mono text-[#0F3D2E]">{formatNaira(rep.price)}</span> / {rep.unit}
                        </p>
                        <p className="text-xs text-[#6C7872]">
                          {mkt?.name} · {rep.reportType} · Submitted by {rep.submittedBy} ({rep.observedDate})
                        </p>
                        <p className="text-xs font-semibold text-[#141917]">Current Status: {rep.status}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updatePriceReportStatus(rep.id, 'Admin verified')}
                          className="px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
                        >
                          Admin Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => updatePriceReportStatus(rep.id, 'Seller confirmed')}
                          className="px-3 py-1.5 border border-[#E4E4DD] hover:border-[#0F3D2E] text-xs font-medium rounded-md"
                        >
                          Business Confirm
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {activePage === 'admin-reviews' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">
                Shopper Reviews ({reviews.length})
              </h1>
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="bg-white border border-[#E4E4DD] rounded-xl p-4 space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#141917]">
                        {r.customerName} ({r.targetType})
                      </span>
                      <span className="text-[#6C7872]">{formatShortDate(r.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#48544E]">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NOTIFICATIONS & ANNOUNCEMENTS */}
          {activePage === 'admin-notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!annTitle.trim() || !annMessage.trim()) return;
                  addAnnouncement(annTitle, annMessage, annAudience);
                  setAnnTitle('');
                  setAnnMessage('');
                }}
                className="lg:col-span-5 bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#0F3D2E]" />
                  <h2 className="font-display text-lg font-bold text-[#141917]">Publish Announcement</h2>
                </div>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Message shown to shoppers or business owners..."
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as typeof annAudience)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                >
                  <option value="All Users">All Users</option>
                  <option value="Customers">Customers</option>
                  <option value="Sellers">Businesses</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                >
                  Publish Announcement
                </button>
              </form>

              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white border border-[#E4E4DD] rounded-xl divide-y divide-[#E4E4DD]">
                  <div className="p-4 font-display text-base font-bold text-[#141917]">
                    Active Announcements ({announcements.length})
                  </div>
                  {announcements.map((a) => (
                    <div key={a.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#141917]">{a.title}</p>
                        <p className="text-[#48544E] mt-0.5">{a.message}</p>
                        <p className="text-[11px] text-[#6C7872] mt-1">Audience: {a.audience}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleAnnouncement(a.id)}
                        className="text-xs font-semibold text-[#0F3D2E] whitespace-nowrap"
                      >
                        {a.active ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl divide-y divide-[#E4E4DD]">
                  <div className="p-4 flex items-center justify-between">
                    <span className="font-display text-base font-bold text-[#141917]">Admin Alerts</span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead('admin')}
                      className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  {adminNotifs.map((n) => (
                    <div key={n.id} className={`p-4 text-xs ${!n.read ? 'bg-[#F2F8F5]' : ''}`}>
                      <p className="font-semibold text-[#141917]">{n.title}</p>
                      <p className="text-[#48544E] mt-0.5">{n.message}</p>
                      <p className="text-[11px] text-[#6C7872] mt-1">{formatRelativeTime(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PLATFORM SETTINGS */}
          {activePage === 'admin-settings' && (
            <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5 max-w-2xl">
              <h1 className="font-display text-2xl font-bold text-[#141917]">Platform Governance Settings</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Launch City & Zones</p>
                  <p className="font-semibold text-[#141917] mt-0.5">
                    Calabar (Marian, Watt, 8 Miles, Ikot Ansa, Municipal, South)
                  </p>
                </div>
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Default Currency</p>
                  <p className="font-semibold text-[#141917] mt-0.5">Nigerian Naira (₦ / NGN)</p>
                </div>
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Spec-Safe Comparison Engine</p>
                  <p className="font-semibold text-[#141917] mt-0.5">Enforced (Identical unit, size & packaging only)</p>
                </div>
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Regulatory Safeguards</p>
                  <p className="font-semibold text-[#141917] mt-0.5">
                    Rx-drugs blocked · OTC Pharmacy verified · 18+ Alcohol licensed
                  </p>
                </div>
              </div>
              <div className="pt-4 border-t border-[#E4E4DD] flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#141917]">Restore Original Calabar Dataset</p>
                  <p className="text-xs text-[#6C7872]">
                    Clears localStorage changes and restores all sample Calabar retail stores, products, and enquiries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo Data
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
