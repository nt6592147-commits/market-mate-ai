import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FolderTree,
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
import { HorizontalBarChart, SimpleAreaChart, VerticalBarChart } from '../../components/Charts';
import { useApp } from '../../context/AppContext';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';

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
    updateSellerVerification,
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
    return Array.from(map.values());
  }, [orders]);

  const adminNotifs = notifications.filter((n) => n.role === 'admin' || n.role === 'all');

  const navItems = [
    { id: 'admin-overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'admin-customers', label: 'Customers', icon: Users },
    { id: 'admin-sellers', label: 'Sellers', icon: Store },
    { id: 'admin-verification', label: 'Seller Verification', icon: ShieldAlert, badge: pendingSellers.length },
    { id: 'admin-products', label: 'Products', icon: Package },
    { id: 'admin-categories', label: 'Categories', icon: FolderTree },
    { id: 'admin-markets', label: 'Markets', icon: MapPin },
    { id: 'admin-orders', label: 'Orders', icon: ShoppingBag },
    { id: 'admin-price-reports', label: 'Price Reports', icon: ClipboardCheck, badge: pendingReports.length },
    { id: 'admin-reviews', label: 'Reviews', icon: Star },
    { id: 'admin-notifications', label: 'Notifications', icon: Bell },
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
    { label: 'Jul', value: 3 },
    { label: 'Aug', value: 6 },
    { label: 'Sep', value: 8 },
    { label: 'Oct', value: 10 },
    { label: 'Nov', value: 11 },
    { label: 'Dec', value: sellers.length, highlight: true },
  ];

  const popularCategoriesData = useMemo(() => {
    return categories
      .map((c) => ({
        label: c.name,
        value: products.filter((p) => p.categoryId === c.id).length,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [categories, products]);

  const marketActivityData = useMemo(() => {
    return markets.map((m) => ({
      label: m.name,
      sublabel: `${sellers.filter((s) => s.marketId === m.id).length} demo sellers`,
      value: offers.filter((o) => o.marketId === m.id && o.active).length,
      highlight: m.id === 'mkt-marian',
    }));
  }, [markets, sellers, offers]);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-[#E4E4DD]">
        <BrandLogo onClick={() => navigate({ page: 'admin-overview' })} />
        <p className="text-[11px] font-medium text-[#6C7872] mt-1">Administration Portal · Demo</p>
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

          <button
            type="button"
            onClick={() => navigate({ page: 'admin-verification' })}
            className="px-3.5 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md whitespace-nowrap"
          >
            Review Pending Approvals ({pendingSellers.length})
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1240px] w-full space-y-6">
          {/* OVERVIEW */}
          {activePage === 'admin-overview' && (
            <>
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Platform Operations Overview
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Calabar Marketplace Governance & Simulated Platform Activity Summary (DEMO DATA)
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Customers', value: uniqueCustomers.length },
                  { label: 'Total Demo Sellers', value: sellers.length },
                  { label: 'Tracked Products', value: products.length },
                  { label: 'Total Orders', value: orders.length },
                  { label: 'Active Markets', value: activeMarketsCount },
                  { label: 'Pending Seller Approvals', value: pendingSellers.length },
                  { label: 'Price Reports Logged', value: priceReports.length },
                  { label: 'Open Moderation Flags', value: flaggedReports.filter((f) => f.status === 'Open').length },
                ].map((k) => (
                  <div key={k.label} className="bg-white border border-[#E4E4DD] rounded-xl p-4">
                    <p className="text-xs text-[#6C7872]">{k.label}</p>
                    <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums mt-1">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Orders Over Time (Simulated Demo)</h2>
                    <p className="text-[11px] text-[#6C7872]">Monthly shopping requests across Calabar markets</p>
                  </div>
                  <SimpleAreaChart
                    data={ordersOverTime}
                    valueFormatter={(v) => `${v} ord`}
                    ariaLabel="Simulated orders over time chart"
                  />
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Demo Seller Growth</h2>
                    <p className="text-[11px] text-[#6C7872]">Cumulative onboarded demo stalls in Calabar</p>
                  </div>
                  <VerticalBarChart data={sellerGrowth} />
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Popular Product Categories</h2>
                    <p className="text-[11px] text-[#6C7872]">Tracked product listings by category</p>
                  </div>
                  <HorizontalBarChart data={popularCategoriesData} valueFormatter={(v) => `${v} products`} />
                </div>

                <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[#141917]">Market Activity Breakdown</h2>
                    <p className="text-[11px] text-[#6C7872]">Active seller offers per Calabar market</p>
                  </div>
                  <HorizontalBarChart data={marketActivityData} valueFormatter={(v) => `${v} offers`} />
                </div>
              </div>
            </>
          )}

          {/* CUSTOMERS */}
          {activePage === 'admin-customers' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">
                Customers ({uniqueCustomers.length}) · Demo Data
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
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">{formatNaira(c.spend)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SELLERS */}
          {activePage === 'admin-sellers' && (
            <div className="space-y-4">
              <h1 className="font-display text-2xl font-bold text-[#141917]">
                All Demo Sellers ({sellers.length})
              </h1>
              <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                      <th className="px-4 py-3 font-medium">Business Name</th>
                      <th className="px-4 py-3 font-medium">Market</th>
                      <th className="px-4 py-3 font-medium">Owner</th>
                      <th className="px-4 py-3 font-medium text-right">Listings</th>
                      <th className="px-4 py-3 font-medium">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DD]">
                    {sellers.map((s) => {
                      const mkt = markets.find((m) => m.id === s.marketId);
                      const count = offers.filter((o) => o.sellerId === s.id).length;
                      return (
                        <tr key={s.id}>
                          <td className="px-4 py-3 font-semibold text-[#141917]">{s.businessName}</td>
                          <td className="px-4 py-3 text-[#48544E]">{mkt?.name}</td>
                          <td className="px-4 py-3 text-[#48544E]">{s.ownerName}</td>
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

          {/* SELLER VERIFICATION */}
          {activePage === 'admin-verification' && (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Seller Verification Queue
                </h1>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Approve or reject fictional demo seller applications. Verification badges in this prototype simulate trust workflows only.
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
                          {s.ownerName} · {s.stallNumber} ({mkt?.name}) · Joined {s.joinedDate}
                        </p>
                        <p className="text-xs text-[#6C7872]">{s.description}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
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

          {/* PRODUCTS MODERATION */}
          {activePage === 'admin-products' && (
            <div className="space-y-6">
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
                          <p className="text-[11px] text-[#6C7872]">Reported by {f.reportedBy} · {f.status}</p>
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
                  Active Marketplace Listings ({offers.length})
                </h1>
                <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                        <th className="px-4 py-3 font-medium">Product</th>
                        <th className="px-4 py-3 font-medium">Demo Seller</th>
                        <th className="px-4 py-3 font-medium">Market</th>
                        <th className="px-4 py-3 font-medium text-right">Price / Unit</th>
                        <th className="px-4 py-3 font-medium text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4DD]">
                      {offers.slice(0, 30).map((off) => {
                        const prod = products.find((p) => p.id === off.productId);
                        const sel = sellers.find((s) => s.id === off.sellerId);
                        const mkt = markets.find((m) => m.id === off.marketId);
                        return (
                          <tr key={off.id}>
                            <td className="px-4 py-3 font-semibold text-[#141917]">{prod?.name}</td>
                            <td className="px-4 py-3 text-[#48544E]">{sel?.businessName}</td>
                            <td className="px-4 py-3 text-[#48544E]">{mkt?.name}</td>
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

          {/* CATEGORIES */}
          {activePage === 'admin-categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-[#E4E4DD] rounded-xl divide-y divide-[#E4E4DD]">
                <div className="p-4">
                  <h1 className="font-display text-xl font-bold text-[#141917]">
                    Product Categories ({categories.length})
                  </h1>
                </div>
                {categories.map((c) => (
                  <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#141917]">{c.name}</p>
                      <p className="text-xs text-[#6C7872]">{c.description}</p>
                    </div>
                    <span className="font-mono text-xs text-[#48544E] tabular-nums shrink-0">
                      {products.filter((p) => p.categoryId === c.id).length} items
                    </span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!catName.trim()) return;
                  addCategory(catName, catDesc || 'Custom Calabar grocery category.');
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
                  placeholder="Category name (e.g., Baby & Toddler)"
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

          {/* MARKETS */}
          {activePage === 'admin-markets' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Managed Markets ({markets.length})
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
                        m.active
                          ? 'bg-[#E6F2EC] text-[#0F3D2E]'
                          : 'bg-[#F2F1EC] text-[#6C7872]'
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
                  addMarket(mktName, mktArea, mktDesc || 'Calabar local trading market.');
                  setMktName('');
                  setMktArea('');
                  setMktDesc('');
                }}
                className="lg:col-span-5 bg-white border border-[#E4E4DD] rounded-xl p-5 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#141917]">Add Market</h2>
                <input
                  type="text"
                  required
                  value={mktName}
                  onChange={(e) => setMktName(e.target.value)}
                  placeholder="Market name (e.g., Akim Market)"
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={mktArea}
                  onChange={(e) => setMktArea(e.target.value)}
                  placeholder="Location / Area in Calabar"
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
                  Add Market
                </button>
              </form>
            </div>
          )}

          {/* ORDERS */}
          {activePage === 'admin-orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold text-[#141917]">
                  Platform Orders ({orders.length})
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
                      <th className="px-4 py-3 font-medium">Customer</th>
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
                Reported Prices Review ({priceReports.length})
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
                          Seller Confirm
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
                Customer Reviews ({reviews.length})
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
                  placeholder="Message shown to shoppers or sellers..."
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                />
                <select
                  value={annAudience}
                  onChange={(e) => setAnnAudience(e.target.value as typeof annAudience)}
                  className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-sm"
                >
                  <option value="All Users">All Users</option>
                  <option value="Customers">Customers</option>
                  <option value="Sellers">Sellers</option>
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
              <h1 className="font-display text-2xl font-bold text-[#141917]">Platform Settings</h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Primary City</p>
                  <p className="font-semibold text-[#141917] mt-0.5">Calabar, Cross River State, Nigeria</p>
                </div>
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Default Currency</p>
                  <p className="font-semibold text-[#141917] mt-0.5">Nigerian Naira (₦ / NGN)</p>
                </div>
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">Unit Equivalence Rule</p>
                  <p className="font-semibold text-[#141917] mt-0.5">Enforced (Compare matching units only)</p>
                </div>
                <div className="p-3.5 bg-[#F8F7F4] rounded-lg">
                  <p className="text-[#6C7872]">AI Grounding Mode</p>
                  <p className="font-semibold text-[#141917] mt-0.5">Local Calabar Record Retrieval (Zero Hallucination)</p>
                </div>
              </div>
              <div className="pt-4 border-t border-[#E4E4DD] flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#141917]">Restore Original Demo Dataset</p>
                  <p className="text-xs text-[#6C7872]">
                    Clears browser localStorage changes and restores all sample Calabar sellers, products, and orders.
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
