import React, { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { useApp } from '../../context/AppContext';
import { AvailabilityStatus } from '../../types';
import { formatNaira } from '../../utils/format';

export const ExploreProductsPage: React.FC = () => {
  const { products, offers, categories, markets, sellers, nav } = useApp();

  const [query, setQuery] = useState(nav.searchQuery ?? '');
  const [categoryId, setCategoryId] = useState(nav.categoryFilter ?? '');
  const [marketId, setMarketId] = useState(nav.marketFilter ?? '');
  const [sellerId, setSellerId] = useState('');
  const [availability, setAvailability] = useState<AvailabilityStatus | ''>('');
  const [maxPrice, setMaxPrice] = useState<number>(80000);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc' | 'updated'>('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    if (nav.searchQuery !== undefined) setQuery(nav.searchQuery);
    if (nav.categoryFilter !== undefined) setCategoryId(nav.categoryFilter);
    if (nav.marketFilter !== undefined) setMarketId(nav.marketFilter);
  }, [nav.searchQuery, nav.categoryFilter, nav.marketFilter]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    // Build filtered offer list, then pick best matching offer per product (or all if seller/market filtered)
    const matchingOffers = offers.filter((offer) => {
      if (!offer.active) return false;
      const product = products.find((p) => p.id === offer.productId);
      if (!product) return false;
      if (categoryId && product.categoryId !== categoryId) return false;
      if (marketId && offer.marketId !== marketId) return false;
      if (sellerId && offer.sellerId !== sellerId) return false;
      if (availability && offer.availability !== availability) return false;
      if (offer.price > maxPrice) return false;

      if (q) {
        const seller = sellers.find((s) => s.id === offer.sellerId);
        const market = markets.find((m) => m.id === offer.marketId);
        const cat = categories.find((c) => c.id === product.categoryId);
        const haystack = [
          product.name,
          product.description,
          product.tags.join(' '),
          seller?.businessName ?? '',
          market?.name ?? '',
          cat?.name ?? '',
          offer.unit,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    // Deduplicate to cheapest matching offer per product unless searching/filtering by seller specifically
    const chosenMap = new Map<string, (typeof matchingOffers)[number]>();
    for (const off of matchingOffers) {
      const key = sellerId || marketId ? off.id : off.productId;
      const prev = chosenMap.get(key);
      if (!prev || off.price < prev.price) {
        chosenMap.set(key, off);
      }
    }

    const items = Array.from(chosenMap.values()).map((offer) => ({
      offer,
      product: products.find((p) => p.id === offer.productId)!,
    }));

    items.sort((a, b) => {
      if (sortBy === 'price-asc') return a.offer.price - b.offer.price;
      if (sortBy === 'price-desc') return b.offer.price - a.offer.price;
      if (sortBy === 'updated') {
        return new Date(b.offer.lastUpdated).getTime() - new Date(a.offer.lastUpdated).getTime();
      }
      return b.offer.views - a.offer.views;
    });

    return items;
  }, [offers, products, sellers, markets, categories, query, categoryId, marketId, sellerId, availability, maxPrice, sortBy]);

  const hasFilters = Boolean(query || categoryId || marketId || sellerId || availability || maxPrice < 80000);

  const resetFilters = () => {
    setQuery('');
    setCategoryId('');
    setMarketId('');
    setSellerId('');
    setAvailability('');
    setMaxPrice(80000);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E4DD]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">Explore Products</h1>
          <p className="text-sm text-[#48544E] mt-1">
            Search and filter active Calabar market listings by category, market, demo seller, unit, and price.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5">
            <label htmlFor="explore-sort" className="text-xs text-[#6C7872]">
              Sort:
            </label>
            <select
              id="explore-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="bg-white border border-[#E4E4DD] rounded-md px-3 py-1.5 text-xs font-medium text-[#141917]"
            >
              <option value="popular">Most Popular</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="updated">Recently Updated</option>
            </select>
          </div>

          <div className="inline-flex p-0.5 bg-[#EAEAE3] rounded-md" role="group" aria-label="View mode">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-white text-[#141917]' : 'text-[#6C7872]'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-white text-[#141917]' : 'text-[#6C7872]'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 space-y-5">
          <div className="bg-white border border-[#E4E4DD] rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#141917]">
                <SlidersHorizontal className="w-4 h-4 text-[#0F3D2E]" />
                Filters
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-[#0F3D2E] hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>

            <div>
              <label htmlFor="filter-search" className="block text-xs font-medium text-[#48544E] mb-1.5">
                Search keyword
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#6C7872] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="filter-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rice, catfish, palm oil..."
                  className="w-full pl-8 pr-3 py-2 bg-[#F8F7F4] border border-[#E4E4DD] rounded-md text-xs text-[#141917]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="filter-category" className="block text-xs font-medium text-[#48544E] mb-1.5">
                Category
              </label>
              <select
                id="filter-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs text-[#141917]"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-market" className="block text-xs font-medium text-[#48544E] mb-1.5">
                Calabar Market
              </label>
              <select
                id="filter-market"
                value={marketId}
                onChange={(e) => setMarketId(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs text-[#141917]"
              >
                <option value="">All Calabar Markets</option>
                {markets.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-seller" className="block text-xs font-medium text-[#48544E] mb-1.5">
                Demo Seller
              </label>
              <select
                id="filter-seller"
                value={sellerId}
                onChange={(e) => setSellerId(e.target.value)}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs text-[#141917]"
              >
                <option value="">All Demo Sellers</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.businessName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-availability" className="block text-xs font-medium text-[#48544E] mb-1.5">
                Availability
              </label>
              <select
                id="filter-availability"
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AvailabilityStatus | '')}
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md px-3 py-2 text-xs text-[#141917]"
              >
                <option value="">Any Availability</option>
                <option value="In stock">In stock</option>
                <option value="Limited stock">Limited stock</option>
                <option value="Out of stock">Out of stock</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="filter-max-price" className="font-medium text-[#48544E]">
                  Max price
                </label>
                <span className="font-mono font-semibold text-[#141917] tabular-nums">
                  {formatNaira(maxPrice)}
                </span>
              </div>
              <input
                id="filter-max-price"
                type="range"
                min={1000}
                max={80000}
                step={500}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#0F3D2E]"
              />
              <div className="flex justify-between text-[11px] text-[#6C7872] font-mono">
                <span>₦1,000</span>
                <span>₦80,000</span>
              </div>
            </div>
          </div>

          <div className="bg-[#EEF4F0] border border-[#DCE7E0] rounded-lg p-4 text-xs text-[#0F3D2E] leading-relaxed">
            <p className="font-semibold mb-1">Unit Transparency Notice</p>
            <p>
              Calabar sellers list items in kilograms, mudu, paint buckets, baskets, heaps, or bunches. Open any product to compare equivalent units side-by-side.
            </p>
          </div>
        </aside>

        {/* Results Grid / List */}
        <div className="lg:col-span-9">
          <div className="flex items-center justify-between mb-4 text-xs text-[#6C7872]">
            <span>
              Showing <strong className="text-[#141917] tabular-nums">{results.length}</strong> demo{' '}
              {results.length === 1 ? 'listing' : 'listings'}
              {query ? ` for “${query}”` : ''}
            </span>
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="inline-flex items-center gap-1 text-[#0F3D2E] font-medium hover:underline"
              >
                <X className="w-3 h-3" /> Clear search
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <div className="bg-white border border-[#E4E4DD] rounded-lg p-12 text-center">
              <p className="font-display text-lg font-bold text-[#141917]">No matching listings found</p>
              <p className="text-sm text-[#48544E] mt-1 max-w-md mx-auto">
                Try broadening your keyword, increasing the price limit, or selecting all Calabar markets.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md hover:bg-[#16523E]"
              >
                Reset all filters
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {results.map(({ product, offer }) => (
                <ProductCard key={offer.id} product={product} offer={offer} viewMode="grid" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {results.map(({ product, offer }) => (
                <ProductCard key={offer.id} product={product} offer={offer} viewMode="list" />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
