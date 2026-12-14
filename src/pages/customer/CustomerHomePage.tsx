import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  Sparkles,
  Star,
  Store,
  TrendingDown,
} from 'lucide-react';
import { CalabarStoreMap } from '../../components/CalabarStoreMap';
import { ProductCard } from '../../components/ProductCard';
import { ProductPhotoScannerModal } from '../../components/ProductPhotoScannerModal';
import { SafeImage } from '../../components/SafeImage';
import { useApp } from '../../context/AppContext';
import { ASSETS } from '../../data/assets';
import { formatNaira, formatRelativeTime } from '../../utils/format';
import {
  buildGoogleMapsDirectionsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  CALABAR_ZONES,
  calculateDistanceKm,
  getCoordinatesForArea,
  getSellerCoordinates,
} from '../../utils/geoAndRetail';

const FLAGSHIP_SCENARIO_PROMPT =
  'I need Nivea body lotion, Indomie noodles, a household cleaning product and a bottle of wine. Show me businesses in Calabar where I can find them and compare their prices.';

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
    setSelectedLocation,
    recentSearches,
    recentlyViewedProductIds,
    recordSearchQuery,
  } = useApp();

  const [searchInput, setSearchInput] = useState('');
  const [showcaseTab, setShowcaseTab] = useState<'featured' | 'trending' | 'updated' | 'offers'>('featured');
  const [photoScannerOpen, setPhotoScannerOpen] = useState(false);

  const exampleSearches = [
    'Nivea body lotion',
    'Indomie noodles',
    'Morning Fresh',
    'Carlo Rossi wine',
    'Local rice',
    'Oraimo power bank',
  ];

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (q) {
      recordSearchQuery(q);
      // If natural language multi-item or question, route smoothly to AI Assistant
      if (q.includes(',') || q.split(/\s+/).length >= 6 || /(compare|budget|₦|where can i|i need)/i.test(q)) {
        navigate({ page: 'assistant', param: q });
        return;
      }
    }
    navigate({
      page: 'explore',
      searchQuery: q,
      categoryFilter: '',
      marketFilter: '',
    });
  };

  // Pick lowest active offer per product (respecting sponsored highlight cleanly)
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
      .filter((p) => !p.id.includes('dup-check'))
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
    return [...withOffers]
      .filter((x) => x.offer.previousPrice && x.offer.previousPrice > x.offer.price)
      .sort(
        (a, b) =>
          (b.offer.previousPrice! - b.offer.price) - (a.offer.previousPrice! - a.offer.price)
      )
      .slice(0, 8);
  }, [products, bestOfferByProduct, showcaseTab]);

  const recentlyViewedEntries = useMemo(() => {
    return recentlyViewedProductIds
      .map((pid) => {
        const product = products.find((p) => p.id === pid);
        const offer = bestOfferByProduct.get(pid);
        return product && offer ? { product, offer } : null;
      })
      .filter((x): x is { product: (typeof products)[number]; offer: (typeof offers)[number] } => Boolean(x))
      .slice(0, 4);
  }, [recentlyViewedProductIds, products, bestOfferByProduct]);

  const userCoords = useMemo(() => getCoordinatesForArea(selectedLocation), [selectedLocation]);

  const nearbyBusinesses = useMemo(() => {
    return sellers
      .filter((s) => s.verificationStatus === 'Demo Verified')
      .map((seller) => {
        const coords = getSellerCoordinates(seller, markets);
        const distanceKm = calculateDistanceKm(userCoords, coords);
        return { seller, coords, distanceKm };
      })
      .sort((a, b) => {
        const featDiff = Number(Boolean(b.seller.featuredBusiness)) - Number(Boolean(a.seller.featuredBusiness));
        if (featDiff !== 0) return featDiff;
        return a.distanceKm - b.distanceKm;
      })
      .slice(0, 6);
  }, [sellers, markets, userCoords]);

  const popularLists = shoppingLists.filter((l) => l.isPopularTemplate).slice(0, 3);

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
      {/* Hero Section: Editorial Local Retail Discovery */}
      <section className="bg-white border-b border-[#E4E4DD]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#0F3D2E] mb-3">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>Calabar, Cross River State</span>
                <span aria-hidden="true" className="text-[#6C7872]">·</span>
                <span className="text-[#6C7872]">12 Retail Categories · {sellers.length} Local Businesses</span>
              </div>

              <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#4D7C0F] mb-2">
                Find it. Compare it. Get it.
              </p>

              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#141917] leading-[1.06] text-balance max-w-2xl">
                Find products in Calabar stores before you step out.
              </h1>

              <p className="mt-4 text-base text-[#48544E] leading-relaxed max-w-xl">
                Compare verified prices across supermarkets, minimarts, pharmacies, cosmetics stores, wine shops, and local markets—then call, WhatsApp, or navigate straight to the physical store.
              </p>

              {/* Prominent AI-Powered Search Input with Photo Scan */}
              <form onSubmit={handleHeroSearch} className="mt-6 max-w-2xl">
                <label htmlFor="hero-market-search" className="sr-only">
                  Search any product, brand, or ask a multi-item shopping question
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6C7872] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="hero-market-search"
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search Nivea lotion, Indomie, Harpic, Carlo Rossi wine, or ask AI..."
                      className="w-full pl-10 pr-11 py-3 bg-[#F8F7F4] border border-[#DCDAD2] rounded-lg text-sm text-[#141917] placeholder:text-[#6C7872] focus:bg-white focus:border-[#0F3D2E] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoScannerOpen(true)}
                      title="Search by uploading a product photo"
                      aria-label="Scan product photo"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#48544E] hover:text-[#0F3D2E] hover:bg-[#E6F2EC] transition-colors"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Find Products
                  </button>
                </div>

                {/* Area Quick Selector */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-[#6C7872] mr-1">Your area:</span>
                  {CALABAR_ZONES.map((zone) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => setSelectedLocation(zone)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        selectedLocation === zone
                          ? 'bg-[#0F3D2E] text-white'
                          : 'bg-[#F3F2EC] text-[#33403A] hover:bg-[#E6F2EC] hover:text-[#0F3D2E]'
                      }`}
                    >
                      {zone}
                    </button>
                  ))}
                </div>

                {/* Example Searches */}
                <div className="mt-2.5 flex items-center flex-wrap gap-x-3 gap-y-1 text-xs">
                  <span className="text-[#6C7872]">Try:</span>
                  {exampleSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        recordSearchQuery(term);
                        navigate({ page: 'explore', searchQuery: term, categoryFilter: '', marketFilter: '' });
                      }}
                      className="text-[#0F3D2E] font-medium hover:underline"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </form>

              {/* Primary Companion Actions */}
              <div className="mt-6 pt-5 border-t border-[#E4E4DD] flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'assistant', param: FLAGSHIP_SCENARIO_PROMPT })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E6F2EC] hover:bg-[#D5E9DE] text-[#0F3D2E] text-xs sm:text-sm font-semibold rounded-lg transition-colors"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  Try Multi-Store AI Demo (Nivea + Indomie + Cleaning + Wine)
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoScannerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#DCDAD2] hover:border-[#0F3D2E] text-[#141917] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
                >
                  <Camera className="w-4 h-4 text-[#0F3D2E]" />
                  Scan Product Photo
                </button>
              </div>
            </div>

            {/* Right Editorial Mosaic */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="relative rounded-xl overflow-hidden border border-[#E4E4DD] bg-[#F2F1EC] flex-1 min-h-[240px]">
                <SafeImage
                  src={ASSETS.supermarketNoodles}
                  alt="Calabar supermarket shelves stocked with groceries and everyday retail essentials"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#08231A]/95 via-[#08231A]/70 to-transparent pt-12 px-5 pb-4 text-white">
                  <p className="text-[11px] font-mono text-[#BEF264] font-semibold uppercase tracking-wide">
                    Live Calabar Store Index
                  </p>
                  <p className="text-sm font-medium mt-0.5">
                    Nivea 400ml from <span className="font-mono font-semibold">₦6,200</span> · Indomie 70g from{' '}
                    <span className="font-mono font-semibold">₦330</span> · Carlo Rossi Wine from{' '}
                    <span className="font-mono font-semibold">₦12,500</span>
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E4E4DD]">
                  <SafeImage src={ASSETS.skincareLotion} alt="Skincare and beauty products in Calabar" className="w-full h-full object-cover" />
                  <span className="absolute bottom-1.5 left-1.5 bg-[#08231A]/85 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                    Skincare
                  </span>
                </div>
                <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E4E4DD]">
                  <SafeImage src={ASSETS.cleaningPharmacy} alt="Cleaning supplies and OTC pharmacy wellness items" className="w-full h-full object-cover" />
                  <span className="absolute bottom-1.5 left-1.5 bg-[#08231A]/85 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                    Pharmacy & Clean
                  </span>
                </div>
                <div className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E4E4DD]">
                  <SafeImage src={ASSETS.wineBeverages} alt="Licensed wine and beverage store shelves" className="w-full h-full object-cover" />
                  <span className="absolute bottom-1.5 left-1.5 bg-[#08231A]/85 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                    Wine & Drinks
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="mt-9 pt-7 border-t border-[#E4E4DD] grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums">{CALABAR_ZONES.length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Calabar Zones Mapped</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums">{categories.length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Retail Product Categories</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#141917] tabular-nums">{offers.filter((o) => o.active).length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Verified Store Listings</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-bold text-[#0F3D2E] tabular-nums">{sellers.length}</p>
              <p className="text-xs text-[#6C7872] mt-0.5">Supermarkets, Pharmacies & Stalls</p>
            </div>
          </div>
        </div>
      </section>

      {/* All 12 Retail Categories Grid */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-12">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141917]">Browse 12 Retail Categories</h2>
            <p className="text-sm text-[#48544E] mt-1">
              From groceries and supermarket staples to skincare, OTC pharmacy care, cleaning supplies, wine, electronics, and fashion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'explore', searchQuery: '', categoryFilter: '', marketFilter: '' })}
            className="text-sm font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap shrink-0"
          >
            All products
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
          {categories.map((cat) => {
            const count = products.filter((p) => p.categoryId === cat.id && !p.id.includes('dup-check')).length;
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
                  <p className="text-xs sm:text-sm font-semibold text-[#141917] group-hover:text-[#0F3D2E] line-clamp-1">
                    {cat.name}
                  </p>
                  <p className="text-[11px] text-[#6C7872] mt-0.5 tabular-nums">
                    {count} {count === 1 ? 'listing' : 'listings'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Popular Products Showcase */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141917]">Popular Products in Calabar</h2>
            <p className="text-sm text-[#48544E] mt-1">
              Lowest active offer per product with distances from <strong className="text-[#0F3D2E]">{selectedLocation}</strong> and clear Sponsored labels.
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
              { id: 'offers', label: 'Price Drops' },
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

      {/* Interactive Calabar Store Map + Nearby Physical Businesses */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141917]">
              Nearby Businesses Around {selectedLocation}
            </h2>
            <p className="text-sm text-[#48544E] mt-1">
              Click any pin on the Calabar map to inspect opening hours, call or WhatsApp the store, or launch Google Maps directions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'sellers' })}
            className="text-sm font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            Browse all {sellers.length} businesses
          </button>
        </div>

        <CalabarStoreMap
          sellers={sellers}
          markets={markets}
          userArea={selectedLocation}
          compact
          onSelectSeller={(sellerId) => navigate({ page: 'seller-detail', param: sellerId })}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {nearbyBusinesses.map(({ seller, coords, distanceKm }) => {
            const listingCount = offers.filter((o) => o.sellerId === seller.id && o.active).length;
            return (
              <div
                key={seller.id}
                className="bg-white border border-[#E4E4DD] rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#0F3D2E]/50 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: seller.avatarColor }}
                  >
                    {seller.avatarInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0F3D2E] bg-[#E8F3ED] px-2 py-0.5 rounded">
                        {seller.businessType || 'Retail Store'}
                      </span>
                      <span className="font-mono text-[11px] text-[#0F3D2E] font-semibold">
                        {distanceKm} km
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                      className="text-sm font-bold text-[#141917] hover:text-[#0F3D2E] text-left block mt-1 truncate w-full"
                    >
                      {seller.businessName}
                    </button>
                    <p className="text-xs text-[#6C7872] truncate mt-0.5">
                      {seller.address || seller.stallNumber}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-[#48544E] mt-1">
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[#141917]">
                        <Star className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                        {seller.rating.toFixed(1)}
                      </span>
                      <span>·</span>
                      <span>{listingCount} listed items</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#ECEAE2]">
                  <a
                    href={buildGoogleMapsDirectionsUrl(coords, seller.businessName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-md bg-[#0F3D2E] text-white text-[11px] font-semibold hover:bg-[#16533F]"
                  >
                    <Navigation className="w-3 h-3" /> Directions
                  </a>
                  <a
                    href={buildWhatsAppUrl(
                      seller.whatsapp || seller.phone,
                      `Hello ${seller.businessName}, I found your business on MARKETMATE AI.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-md bg-[#E8F5EC] text-[#0F5132] text-[11px] font-semibold hover:bg-[#D7EEDF]"
                  >
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </a>
                  <a
                    href={buildTelUrl(seller.phone)}
                    className="inline-flex items-center justify-center gap-1 py-1.5 rounded-md border border-[#DCDAD2] text-[#141917] text-[11px] font-semibold hover:border-[#0F3D2E]"
                  >
                    <Phone className="w-3 h-3" /> Call
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* AI Shopping Assistant Spotlight (With Flagship Scenario!) */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14">
        <div className="bg-[#0F3D2E] text-white rounded-xl p-7 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs font-mono tracking-wide text-[#A3E635]">
              MARKETMATE AI SHOPPING INTELLIGENCE
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-balance">
              Ask for multiple products across Calabar stores in one sentence.
            </h2>
            <p className="text-sm text-white/80 leading-relaxed max-w-xl">
              Search naturally by voice, text, or product photo. MARKETMATE AI compares identical sizes and brands strictly from verified Calabar business listings—never fabricating prices or stores.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate({ page: 'assistant', param: FLAGSHIP_SCENARIO_PROMPT })}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-[#0F3D2E] hover:bg-[#E6F2EC] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                Run Flagship 4-Item Demo
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'assistant' })}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-white/25 text-white hover:bg-white/10 text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
              >
                Open AI Assistant
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white/8 border border-white/15 rounded-lg p-5 space-y-2.5">
            <p className="text-xs text-white/75 font-medium">Try an intelligent local retail prompt:</p>
            {[
              FLAGSHIP_SCENARIO_PROMPT,
              'Compare Nivea 400ml lotion prices across Marian and Calabar Municipal',
              'I have ₦25,000. Help me buy foodstuff for my family.',
              'Where can I get affordable fresh fish in Calabar?',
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

      {/* Recently Viewed Products & Recent Searches */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14 space-y-8">
        {recentSearches.length > 0 && (
          <div className="bg-white border border-[#E4E4DD] rounded-xl p-5 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141917] mr-1">
              <Clock className="w-3.5 h-3.5 text-[#0F3D2E]" />
              Recent Searches:
            </span>
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() =>
                  navigate({ page: 'explore', searchQuery: term, categoryFilter: '', marketFilter: '' })
                }
                className="px-3 py-1 rounded-md bg-[#F5F4EE] hover:bg-[#E6F2EC] text-xs font-medium text-[#33403A] hover:text-[#0F3D2E] transition-colors"
              >
                {term}
              </button>
            ))}
          </div>
        )}

        {recentlyViewedEntries.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#141917]">Recently Viewed Products</h2>
                <p className="text-xs text-[#6C7872] mt-0.5">
                  Jump back into items you checked across Calabar stores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'compare' })}
                className="text-xs font-semibold text-[#0F3D2E] hover:underline"
              >
                Open Price Comparator
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recentlyViewedEntries.map(({ product, offer }) => (
                <ProductCard key={product.id} product={product} offer={offer} />
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Price Comparison Highlights & Shopping Lists */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border border-[#E4E4DD] rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-[#0F3D2E]" />
              <h2 className="font-display text-lg font-bold text-[#141917]">
                Latest Verified Store Price Updates
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'price-reports' })}
              className="text-xs font-semibold text-[#0F3D2E] hover:underline self-start sm:self-auto"
            >
              Report an inaccurate price
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E4DD] text-[#6C7872]">
                  <th className="py-2.5 pr-3 font-medium">Product</th>
                  <th className="py-2.5 pr-3 font-medium">Business</th>
                  <th className="py-2.5 pr-3 font-medium">Unit / Spec</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Price</th>
                  <th className="py-2.5 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DD]">
                {[...offers]
                  .filter((o) => o.active)
                  .sort((a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime())
                  .slice(0, 6)
                  .map((off) => {
                    const p = products.find((x) => x.id === off.productId);
                    const s = sellers.find((x) => x.id === off.sellerId);
                    if (!p) return null;
                    return (
                      <tr key={off.id} className="hover:bg-[#F8F7F4]">
                        <td className="py-2.5 pr-3 font-medium text-[#141917]">
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'product-detail', param: p.id })}
                            className="hover:text-[#0F3D2E] hover:underline text-left"
                          >
                            {p.name}
                          </button>
                        </td>
                        <td className="py-2.5 pr-3 text-[#48544E]">{s?.businessName}</td>
                        <td className="py-2.5 pr-3 text-[#48544E]">{off.unit}</td>
                        <td className="py-2.5 pr-3 text-right font-mono font-semibold text-[#141917] tabular-nums">
                          {formatNaira(off.price)}
                        </td>
                        <td className="py-2.5 text-right text-[#0F3D2E] whitespace-nowrap">
                          {formatRelativeTime(off.lastUpdated)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#141917]">Saved Budget Lists</h2>
              <p className="text-xs text-[#6C7872] mt-0.5">
                Plan your Calabar shopping trip around your budget.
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
                        Edit List
                      </button>
                      <button
                        type="button"
                        onClick={() => addShoppingListToCart(list.id)}
                        className="font-semibold text-[#0F3D2E] hover:underline inline-flex items-center gap-1"
                      >
                        <Store className="w-3 h-3" />
                        Save Basket
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ProductPhotoScannerModal
        open={photoScannerOpen}
        onClose={() => setPhotoScannerOpen(false)}
        mode="customer"
      />
    </div>
  );
};
