import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  MapPin,
  Search,
  Sparkles,
  Star,
  Store,
  TrendingDown,
} from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { SafeImage } from '../../components/SafeImage';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../data/assets';
import { formatNaira, formatRelativeTime } from '../../utils/format';

export const CustomerHomePage: React.FC = () => {
  const {
    products,
    offers,
    categories,
    markets,
    sellers,
    shoppingLists,
    navigate,
    addShoppingListToCart,
    selectedLocation,
  } = useApp();

  const [searchInput, setSearchInput] = useState('');
  const [showcaseTab, setShowcaseTab] = useState<'featured' | 'trending' | 'updated' | 'offers'>('featured');

  const exampleSearches = ['Rice', 'Fresh fish', 'Tomatoes', 'Palm oil', 'Beans'];

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({
      page: 'explore',
      searchQuery: searchInput.trim(),
      categoryFilter: '',
      marketFilter: '',
    });
  };

  // Pick best active offer per product for clean display
  const bestOfferByProduct = useMemo(() => {
    const map = new Map<string, (typeof offers)[number]>();
    for (const offer of offers) {
      if (!offer.active) continue;
      const existing = map.get(offer.productId);
      if (!existing || offer.price < existing.price) {
        map.set(offer.productId, offer);
      }
    }
    return map;
  }, [offers]);

  const displayedProducts = useMemo(() => {
    const withOffers = products
      .map((p) => ({ product: p, offer: bestOfferByProduct.get(p.id) }))
      .filter((x): x is { product: (typeof products)[number]; offer: (typeof offers)[number] } => Boolean(x.offer));

    if (showcaseTab === 'featured') {
      return withOffers.filter((x) => x.product.featured).slice(0, 8);
    }
    if (showcaseTab === 'trending') {
      return withOffers.filter((x) => x.product.trending).slice(0, 8);
    }
    if (showcaseTab === 'updated') {
      return [...withOffers]
        .sort((a, b) => new Date(b.offer.lastUpdated).getTime() - new Date(a.offer.lastUpdated).getTime())
        .slice(0, 8);
    }
    // Best available offers (largest price drops)
    return [...withOffers]
      .filter((x) => x.offer.previousPrice && x.offer.previousPrice > x.offer.price)
      .sort(
        (a, b) =>
          (b.offer.previousPrice! - b.offer.price) - (a.offer.previousPrice! - a.offer.price)
      )
      .slice(0, 8);
  }, [products, bestOfferByProduct, showcaseTab]);

  const popularLists = shoppingLists.filter((l) => l.isPopularTemplate).slice(0, 3);
  const verifiedDemoSellers = sellers
    .filter((s) => s.verificationStatus === 'Demo Verified')
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);

  const getListTotal = (listId: string) => {
    const list = shoppingLists.find((l) => l.id === listId);
    if (!list) return 0;
    return list.items.reduce((sum, item) => {
      const off = offers.find((o) => o.id === item.offerId);
      return sum + (off ? off.price * item.quantity : 0);
    }, 0);
  };

  return (
    <div>
      {/* Hero Section: Asymmetric Split with Calabar Market Editorial Visual */}
      <section className="bg-white border-b border-[#E4E4DD]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#0F3D2E] mb-4">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{selectedLocation}</span>
                <span aria-hidden="true" className="text-[#6C7872]">·</span>
                <span className="text-[#6C7872]">4 Local Markets · Demo Data</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#141917] leading-[1.08] text-balance max-w-xl">
                Your smarter way to shop local.
              </h1>

              <p className="mt-4 text-base text-[#48544E] leading-relaxed max-w-xl">
                Discover products, compare market prices and make better shopping decisions without wasting time moving from market to market.
              </p>

              {/* Prominent Search Input */}
              <form onSubmit={handleHeroSearch} className="mt-7 max-w-xl">
                <label htmlFor="hero-market-search" className="sr-only">
                  What are you looking for today?
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6C7872] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="hero-market-search"
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="What are you looking for today?"
                      className="w-full pl-10 pr-4 py-3 bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg text-sm text-[#141917] placeholder:text-[#6C7872] focus:bg-white focus:border-[#0F3D2E]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Search Markets
                  </button>
                </div>

                {/* Example Searches */}
                <div className="mt-3 flex items-center flex-wrap gap-x-3 gap-y-1.5 text-xs">
                  <span className="text-[#6C7872]">Popular searches:</span>
                  {exampleSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() =>
                        navigate({ page: 'explore', searchQuery: term, categoryFilter: '', marketFilter: '' })
                      }
                      className="text-[#0F3D2E] font-medium hover:underline"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </form>

              {/* Primary Companion Action */}
              <div className="mt-7 pt-6 border-t border-[#E4E4DD] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'assistant' })}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#E6F2EC] hover:bg-[#D5E9DE] text-[#0F3D2E] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  Ask MarketMate Assistant
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'compare', param: 'prod-rice-local' })}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#E4E4DD] hover:border-[#0F3D2E] text-[#141917] text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                >
                  Compare Rice Prices
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col">
              <div className="relative rounded-xl overflow-hidden border border-[#E4E4DD] bg-[#F2F1EC] flex-1 min-h-[280px] lg:min-h-[380px]">
                <SafeImage
                  src={ASSETS.heroMarket}
                  alt="Fresh produce baskets and rice sacks in a Calabar market"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#08231A]/95 via-[#08231A]/75 to-transparent pt-14 px-5 pb-5 text-white">
                  <p className="text-xs text-[#BEF264] font-semibold">
                    Calabar Live Price Index (Demo Data)
                  </p>
                  <p className="text-sm font-medium mt-0.5">
                    Local Rice from <span className="font-semibold tabular-nums">₦1,950</span>/mudu · Fresh Catfish from{' '}
                    <span className="font-semibold tabular-nums">₦3,950</span>/kg
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width Market Intelligence Summary Strip */}
          <div className="mt-10 pt-8 border-t border-[#E4E4DD] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums">{markets.length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Calabar Markets Covered</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums">{products.length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Tracked Everyday Products</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums">{offers.filter((o) => o.active).length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Active Demo Seller Offers</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#0F3D2E] tabular-nums">{sellers.length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Fictional Calabar Demo Sellers</p>
            </div>
          </div>
        </div>
      </section>

      {/* Product Categories Grid (All 12 Categories) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141917]">Shop by Category</h2>
            <p className="text-sm text-[#48544E] mt-1">
              Browse everyday Nigerian foodstuffs and household groceries across Calabar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'explore', searchQuery: '', categoryFilter: '', marketFilter: '' })}
            className="text-sm font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap shrink-0"
          >
            View all products
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  navigate({ page: 'explore', categoryFilter: cat.id, searchQuery: '', marketFilter: '' })
                }
                className="group bg-white border border-[#E4E4DD] hover:border-[#0F3D2E] rounded-lg overflow-hidden text-left transition-all"
              >
                <div className="aspect-[16/10] bg-[#F2F1EC] overflow-hidden">
                  <SafeImage
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
                <div className="p-3">
                  <p className="text-sm font-semibold text-[#141917] group-hover:text-[#0F3D2E] truncate">
                    {cat.name}
                  </p>
                  <p className="text-[11px] text-[#6C7872] mt-0.5 tabular-nums">
                    {count} {count === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Unified Product Showcase with Segmented Control (Featured / Trending / Recently Updated / Best Offers) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141917]">Market Highlights</h2>
            <p className="text-sm text-[#48544E] mt-1">
              Lowest active demo offer shown per product with explicit measurement units.
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 bg-[#EAEAE3] rounded-lg self-start md:self-auto overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Product showcase views"
          >
            {[
              { id: 'featured', label: 'Featured' },
              { id: 'trending', label: 'Trending' },
              { id: 'updated', label: 'Recently Updated' },
              { id: 'offers', label: 'Best Offers' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={showcaseTab === tab.id}
                onClick={() => setShowcaseTab(tab.id as typeof showcaseTab)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  showcaseTab === tab.id
                    ? 'bg-white text-[#141917] shadow-xs'
                    : 'text-[#48544E] hover:text-[#141917]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {displayedProducts.map(({ product, offer }) => (
            <ProductCard key={product.id} product={product} offer={offer} />
          ))}
        </div>
      </section>

      {/* Calabar Markets & Recommended Demo Sellers */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141917]">Popular Markets in Calabar</h2>
            <p className="text-sm text-[#48544E] mt-1">
              Explore active demo listings and stalls across Cross River State’s flagship markets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'markets' })}
            className="text-sm font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap"
          >
            All markets
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {markets.map((mkt) => {
            const sellerCount = sellers.filter((s) => s.marketId === mkt.id).length;
            const offerCount = offers.filter((o) => o.marketId === mkt.id && o.active).length;
            return (
              <button
                key={mkt.id}
                type="button"
                onClick={() => navigate({ page: 'market-detail', param: mkt.id })}
                className="group bg-white border border-[#E4E4DD] hover:border-[#0F3D2E] rounded-lg overflow-hidden text-left flex flex-col transition-all"
              >
                <div className="aspect-[16/10] bg-[#F2F1EC] overflow-hidden relative">
                  <SafeImage
                    src={mkt.image}
                    alt={mkt.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-display text-base font-bold text-[#141917] group-hover:text-[#0F3D2E]">
                    {mkt.name}
                  </h3>
                  <p className="text-xs text-[#6C7872] mt-0.5">{mkt.area}</p>
                  <p className="text-xs text-[#48544E] mt-2.5 line-clamp-2 leading-relaxed">
                    {mkt.locationDescription}
                  </p>
                  <div className="mt-auto pt-3 border-t border-[#E4E4DD] flex items-center justify-between text-xs text-[#48544E] tabular-nums">
                    <span>{sellerCount} demo sellers</span>
                    <span>{offerCount} offers</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* AI Shopping Assistant Spotlight */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="bg-[#0F3D2E] text-white rounded-xl p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-mono tracking-wide text-[#A3E635]">MARKETMATE ASSISTANT</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-balance">
              Plan a ₦25,000 family basket in seconds using real local prices.
            </h2>
            <p className="text-sm text-white/80 leading-relaxed max-w-xl">
              Ask MarketMate Assistant to compare rice across Marian and Watt markets, find affordable fresh fish, build a budget shopping list for a family of four, or suggest lower-cost swaps—strictly grounded in available Calabar seller records.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate({ page: 'assistant' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0F3D2E] hover:bg-[#E6F2EC] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                Launch MarketMate Assistant
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'planner' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-white/25 text-white hover:bg-white/10 text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                Open Budget Planner
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white/8 border border-white/15 rounded-lg p-5 space-y-3">
            <p className="text-xs text-white/70 font-medium">Try asking:</p>
            {[
              'I have ₦25,000. Help me buy foodstuff for my family.',
              'Where can I get affordable fresh fish in Calabar?',
              'Compare rice prices in Marian and Watt markets.',
              'Create a shopping list for a family of four with ₦40,000.',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => navigate({ page: 'assistant', param: prompt })}
                className="w-full text-left px-3.5 py-2.5 rounded-md bg-white/10 hover:bg-white/15 text-xs text-white flex items-center justify-between gap-3 transition-colors"
              >
                <span>“{prompt}”</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#A3E635]" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Recommended Demo Sellers & Popular Shopping Lists */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#141917]">Recommended Demo Sellers</h2>
              <p className="text-xs text-[#6C7872] mt-0.5">
                Fictional demonstration merchants with frequent price confirmations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'sellers' })}
              className="text-xs font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap"
            >
              All sellers
            </button>
          </div>
          <div className="divide-y divide-[#E4E4DD] bg-white border border-[#E4E4DD] rounded-lg">
            {verifiedDemoSellers.map((seller) => {
              const mkt = markets.find((m) => m.id === seller.marketId);
              const listingCount = offers.filter((o) => o.sellerId === seller.id && o.active).length;
              return (
                <div
                  key={seller.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-[#F8F7F4] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-md flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: seller.avatarColor }}
                    >
                      {seller.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                        className="text-sm font-semibold text-[#141917] hover:text-[#0F3D2E] truncate block text-left"
                      >
                        {seller.businessName}
                      </button>
                      <div className="flex items-center gap-1.5 text-xs text-[#6C7872] mt-0.5 flex-wrap">
                        <span>{mkt?.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 text-[#141917] font-medium">
                          <Star className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                          {seller.rating.toFixed(1)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{listingCount} active listings</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                    className="px-3 py-1.5 text-xs font-medium text-[#0F3D2E] border border-[#E4E4DD] rounded-md hover:bg-[#F2F8F5] whitespace-nowrap shrink-0"
                  >
                    Visit Store
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-end justify-between mb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-[#141917]">Popular Shopping Lists</h2>
              <p className="text-xs text-[#6C7872] mt-0.5">
                Ready-made Calabar market baskets you can edit or add to cart.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'planner' })}
              className="text-xs font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap"
            >
              Open Planner
            </button>
          </div>
          <div className="space-y-3">
            {popularLists.map((list) => {
              const estTotal = getListTotal(list.id);
              return (
                <div
                  key={list.id}
                  className="bg-white border border-[#E4E4DD] rounded-lg p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#141917]">{list.name}</h3>
                      <p className="text-xs text-[#6C7872] mt-0.5">{list.description}</p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#0F3D2E] tabular-nums whitespace-nowrap shrink-0">
                      {formatNaira(estTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E4E4DD] text-xs">
                    <span className="text-[#6C7872] tabular-nums">
                      {list.items.length} items · Budget {formatNaira(list.budget)}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'planner', param: list.id })}
                        className="font-medium text-[#48544E] hover:text-[#141917]"
                      >
                        Customize
                      </button>
                      <button
                        type="button"
                        onClick={() => addShoppingListToCart(list.id)}
                        className="font-semibold text-[#0F3D2E] hover:underline"
                      >
                        Add all to cart
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact Recent Price Updates Ledger */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-16">
        <div className="bg-white border border-[#E4E4DD] rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-[#0F3D2E]" />
              <h2 className="font-display text-lg font-bold text-[#141917]">
                Recently Updated Calabar Prices (Demo Data)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'price-reports' })}
              className="text-xs font-semibold text-[#0F3D2E] hover:underline self-start sm:self-auto"
            >
              Contribute a market price report
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E4DD] text-[#6C7872]">
                  <th className="py-2.5 pr-4 font-medium">Product</th>
                  <th className="py-2.5 pr-4 font-medium">Market</th>
                  <th className="py-2.5 pr-4 font-medium">Demo Seller</th>
                  <th className="py-2.5 pr-4 font-medium">Unit</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Current Price</th>
                  <th className="py-2.5 font-medium text-right">Freshness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DD]">
                {[...offers]
                  .filter((o) => o.active)
                  .sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
                  .slice(0, 5)
                  .map((off) => {
                    const p = products.find((x) => x.id === off.productId);
                    const m = markets.find((x) => x.id === off.marketId);
                    const s = sellers.find((x) => x.id === off.sellerId);
                    if (!p) return null;
                    return (
                      <tr key={off.id} className="hover:bg-[#F8F7F4]">
                        <td className="py-2.5 pr-4 font-medium text-[#141917]">
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'product-detail', param: p.id })}
                            className="hover:text-[#0F3D2E] hover:underline text-left"
                          >
                            {p.name}
                          </button>
                        </td>
                        <td className="py-2.5 pr-4 text-[#48544E]">{m?.name}</td>
                        <td className="py-2.5 pr-4 text-[#48544E]">{s?.businessName}</td>
                        <td className="py-2.5 pr-4 text-[#48544E]">{off.unit}</td>
                        <td className="py-2.5 pr-4 text-right font-mono font-semibold text-[#141917] tabular-nums">
                          {formatNaira(off.price)}
                        </td>
                        <td className="py-2.5 text-right text-[#0F3D2E]">
                          {off.freshness} · {formatRelativeTime(off.lastUpdated)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
