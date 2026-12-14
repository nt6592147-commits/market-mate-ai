import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, HardDriveDownload, Plus, Scale, Search, ShieldCheck } from 'lucide-react';
import { HorizontalBarChart, SimpleAreaChart } from '../../components/Charts';
import { useApp } from '../../context/AppContext';
import { formatNaira, formatRelativeTime } from '../../utils/format';
import { buildProductComparison } from '../../utils/priceComparison';

export const PriceComparisonPage: React.FC = () => {
  const {
    products,
    offers,
    sellers,
    markets,
    nav,
    addToCart,
    navigate,
    syncOfflineCacheNow,
    isCachingOffline,
  } = useApp();

  const [selectedProductId, setSelectedProductId] = useState<string>(
    nav.param && products.some((p) => p.id === nav.param) ? nav.param : 'prod-rice-local'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<string>('');

  useEffect(() => {
    if (nav.param && products.some((p) => p.id === nav.param)) {
      setSelectedProductId(nav.param);
      setSelectedUnit('');
    }
  }, [nav.param, products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const offerCount = offers.filter((o) => o.productId === p.id && o.active).length;
      if (offerCount === 0) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q));
    });
  }, [products, offers, searchTerm]);

  const activeProduct = products.find((p) => p.id === selectedProductId) ?? products[0];

  const comparison = useMemo(
    () => buildProductComparison(activeProduct, offers, sellers, markets),
    [activeProduct, offers, sellers, markets]
  );

  const activeGroup =
    comparison.unitGroups.find((g) => g.unit === selectedUnit) ?? comparison.primaryGroup;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E4DD]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">
            Calabar Price Comparison
          </h1>
          <p className="text-sm text-[#48544E] mt-1 max-w-2xl">
            Compare verified demo seller offers across Marian, Watt, Ikot Ansa, and 8 Miles markets. Savings are strictly calculated only between equivalent measurement units.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            disabled={isCachingOffline}
            onClick={() => syncOfflineCacheNow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E4E4DD] bg-white hover:border-[#0F3D2E] text-[#141917] text-xs font-semibold rounded-md whitespace-nowrap disabled:opacity-50"
          >
            <HardDriveDownload className="w-3.5 h-3.5 text-[#0F3D2E]" />
            {isCachingOffline ? 'Caching...' : 'Cache Prices Offline'}
          </button>
          <button
            type="button"
            onClick={() => navigate({ page: 'price-reports', param: activeProduct.id })}
            className="px-4 py-2 border border-[#0F3D2E] text-[#0F3D2E] hover:bg-[#F2F8F5] text-xs font-semibold rounded-md whitespace-nowrap"
          >
            Report an observed price
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Product Selector Sidebar */}
        <aside className="lg:col-span-4 bg-white border border-[#E4E4DD] rounded-xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6C7872] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search product to compare (e.g. Rice)..."
              aria-label="Search product to compare"
              className="w-full pl-8 pr-3 py-2 bg-[#F8F7F4] border border-[#E4E4DD] rounded-md text-xs"
            />
          </div>

          <div className="max-h-[480px] overflow-y-auto divide-y divide-[#E4E4DD]">
            {filteredProducts.map((p) => {
              const count = offers.filter((o) => o.productId === p.id && o.active).length;
              const isSelected = p.id === activeProduct.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProductId(p.id);
                    setSelectedUnit('');
                  }}
                  className={`w-full text-left py-2.5 px-2.5 rounded-md flex items-center justify-between gap-2 transition-colors ${
                    isSelected ? 'bg-[#E6F2EC] text-[#0F3D2E]' : 'hover:bg-[#F8F7F4] text-[#141917]'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{p.name}</span>
                  <span className="text-[11px] text-[#6C7872] whitespace-nowrap shrink-0 tabular-nums">
                    {count} {count === 1 ? 'offer' : 'offers'}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Comparison Workspace */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#6C7872]">Comparing Calabar Demo Offers</p>
                <h2 className="font-display text-2xl font-bold text-[#141917] mt-0.5">
                  {activeProduct.name}
                </h2>
              </div>

              {/* Unit Switcher Tabs */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {comparison.unitGroups.map((group) => (
                  <button
                    key={group.unit}
                    type="button"
                    onClick={() => setSelectedUnit(group.unit)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeGroup?.unit === group.unit
                        ? 'bg-[#0F3D2E] text-white'
                        : 'bg-[#F2F1EC] text-[#48544E] hover:text-[#141917]'
                    }`}
                  >
                    {group.unit} ({group.comparableCount})
                  </button>
                ))}
              </div>
            </div>

            {comparison.hasMixedUnits && (
              <div className="bg-[#FAF6EE] border border-[#EBDDC2] rounded-md p-3 text-xs text-[#78490E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  This product is sold in multiple units ({comparison.unitGroups.map((g) => g.unit).join(', ')}). Switch tabs above to compare strictly equivalent units.
                </span>
              </div>
            )}

            {activeGroup && (
              <>
                {/* Equivalent-Unit Summary KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="bg-[#F2F8F5] border border-[#DCE7E0] rounded-lg p-4">
                    <p className="text-xs text-[#48544E]">Lowest ({activeGroup.unit})</p>
                    <p className="font-mono text-2xl font-bold text-[#0F3D2E] tabular-nums mt-1">
                      {formatNaira(activeGroup.lowestOffer.price)}
                    </p>
                    <p className="text-[11px] text-[#48544E] mt-1 truncate">
                      {activeGroup.lowestOffer.marketName} · {activeGroup.lowestOffer.sellerName}
                    </p>
                  </div>

                  <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg p-4">
                    <p className="text-xs text-[#48544E]">Highest ({activeGroup.unit})</p>
                    <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums mt-1">
                      {formatNaira(activeGroup.highestOffer.price)}
                    </p>
                    <p className="text-[11px] text-[#6C7872] mt-1 truncate">
                      {activeGroup.highestOffer.marketName} · {activeGroup.highestOffer.sellerName}
                    </p>
                  </div>

                  <div className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg p-4">
                    <p className="text-xs text-[#48544E]">Comparable Difference</p>
                    <p className="font-mono text-2xl font-bold text-[#15803D] tabular-nums mt-1">
                      {activeGroup.comparableCount >= 2 ? formatNaira(activeGroup.maxSavings) : '—'}
                    </p>
                    <p className="text-[11px] text-[#6C7872] mt-1">
                      {activeGroup.comparableCount >= 2
                        ? `Across ${activeGroup.comparableCount} identical ${activeGroup.unit} offers`
                        : 'Only 1 offer uses this unit'}
                    </p>
                  </div>
                </div>

                {/* Comparison Table */}
                <div className="overflow-x-auto border border-[#E4E4DD] rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F8F7F4] border-b border-[#E4E4DD] text-[#6C7872]">
                        <th className="px-4 py-3 font-medium">Demo Seller</th>
                        <th className="px-4 py-3 font-medium">Market</th>
                        <th className="px-4 py-3 font-medium">Unit</th>
                        <th className="px-4 py-3 font-medium">Freshness & Status</th>
                        <th className="px-4 py-3 font-medium text-right">Price</th>
                        <th className="px-4 py-3 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4DD]">
                      {activeGroup.offers.map((offer, idx) => (
                        <tr key={offer.id} className={idx === 0 && activeGroup.comparableCount > 1 ? 'bg-[#F2F8F5]/60' : ''}>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => navigate({ page: 'seller-detail', param: offer.sellerId })}
                              className="font-semibold text-[#141917] hover:text-[#0F3D2E] hover:underline text-left block"
                            >
                              {offer.sellerName}
                            </button>
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#6C7872] mt-0.5">
                              <ShieldCheck className="w-3 h-3 text-[#0F3D2E]" />
                              {offer.sellerVerification}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[#141917] font-medium">{offer.marketName}</td>
                          <td className="px-4 py-3 text-[#48544E]">{offer.unit}</td>
                          <td className="px-4 py-3">
                            <div className="text-[#0F3D2E] font-medium">{offer.freshness}</div>
                            <div className="text-[11px] text-[#6C7872]">
                              {offer.availability} · {formatRelativeTime(offer.lastUpdated)}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="font-mono text-sm font-bold text-[#141917] tabular-nums">
                              {formatNaira(offer.price)}
                            </div>
                            {idx === 0 && activeGroup.comparableCount > 1 && (
                              <span className="text-[11px] font-semibold text-[#15803D]">Lowest offer</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => addToCart(offer.id, 1)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-medium rounded-md whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Visual Price Comparison Bar Chart */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                  <div className="border border-[#E4E4DD] rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-1.5">
                      <Scale className="w-4 h-4 text-[#0F3D2E]" />
                      <h3 className="text-sm font-semibold text-[#141917]">
                        Price Spread by Market ({activeGroup.unit})
                      </h3>
                    </div>
                    <HorizontalBarChart
                      data={activeGroup.offers.map((o, idx) => ({
                        label: o.marketName,
                        sublabel: o.sellerName.replace(' (Demo Seller)', ''),
                        value: o.price,
                        highlight: idx === 0,
                      }))}
                      valueFormatter={(v) => formatNaira(v)}
                    />
                  </div>

                  <div className="border border-[#E4E4DD] rounded-lg p-4 space-y-2">
                    <h3 className="text-sm font-semibold text-[#141917]">
                      Simulated Price History ({activeProduct.defaultUnit})
                    </h3>
                    <p className="text-[11px] text-[#6C7872]">
                      Clearly simulated trend data for demonstration purposes.
                    </p>
                    <SimpleAreaChart
                      data={activeProduct.priceHistory.map((pt) => ({ label: pt.date, value: pt.price }))}
                      height={175}
                      ariaLabel={`Simulated price history for ${activeProduct.name}`}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
