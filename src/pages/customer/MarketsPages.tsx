import React, { useState } from 'react';
import { ArrowLeft, Clock, MapPin, Navigation, Star, Store } from 'lucide-react';
import { CalabarStoreMap } from '../../components/CalabarStoreMap';
import { ProductCard } from '../../components/ProductCard';
import { SafeImage } from '../../components/SafeImage';
import { useApp } from '../../context/AppContext';
import {
  buildGoogleMapsDirectionsUrl,
  CALABAR_ZONE_COORDS,
  resolveCalabarZone,
} from '../../utils/geoAndRetail';

export const MarketsExplorerPage: React.FC = () => {
  const { markets, sellers, offers, categories, selectedLocation, navigate } = useApp();

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="pb-6 border-b border-[#E4E4DD]">
        <h1 className="font-display text-3xl font-bold text-[#141917]">
          Calabar Retail Areas & Interactive Store Map
        </h1>
        <p className="text-sm text-[#48544E] mt-1 max-w-2xl">
          Explore physical businesses and markets across Marian, Watt Market, 8 Miles, Ikot Ansa, Calabar Municipal, and Calabar South. Click any map pin to inspect stores and open Google Maps directions.
        </p>
      </div>

      {/* Interactive Calabar Map */}
      <CalabarStoreMap
        sellers={sellers}
        markets={markets}
        userArea={selectedLocation}
        onSelectSeller={(id) => navigate({ page: 'seller-detail', param: id })}
      />

      {/* All 6 Commercial Hubs */}
      <div className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#141917]">
          Calabar Commercial Hubs ({markets.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {markets.map((mkt) => {
            const mktSellers = sellers.filter((s) => s.marketId === mkt.id);
            const mktOffers = offers.filter((o) => o.marketId === mkt.id && o.active);
            const popCats = mkt.popularCategories
              .map((cid) => categories.find((c) => c.id === cid)?.name)
              .filter(Boolean);
            const coords =
              mkt.coordinates ?? CALABAR_ZONE_COORDS[resolveCalabarZone(mkt.area || mkt.name)];

            return (
              <article
                key={mkt.id}
                className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden flex flex-col hover:border-[#0F3D2E] transition-colors"
              >
                <div className="aspect-[16/9] bg-[#F2F1EC] overflow-hidden relative">
                  <SafeImage src={mkt.image} alt={mkt.name} className="w-full h-full object-cover" />
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-white/90 text-[#0F3D2E] text-[11px] font-semibold">
                    {mkt.zone ?? resolveCalabarZone(mkt.area)}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#141917]">{mkt.name}</h3>
                      <span className="text-[11px] font-medium text-[#0F3D2E]">
                        {mkt.active ? 'Active Hub' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6C7872] mt-1 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0F3D2E]" />
                      {mkt.area}
                    </p>
                  </div>

                  <p className="text-xs text-[#48544E] leading-relaxed line-clamp-3">
                    {mkt.locationDescription}
                  </p>

                  <div className="text-xs text-[#6C7872] space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Hours: {mkt.peakHours}</span>
                    </div>
                    {popCats.length > 0 && (
                      <div className="line-clamp-1">
                        Key categories:{' '}
                        <span className="text-[#141917] font-medium">{popCats.join(' · ')}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-auto pt-3.5 border-t border-[#E4E4DD] flex items-center justify-between gap-2">
                    <div className="text-xs text-[#48544E] tabular-nums">
                      <strong className="text-[#141917]">{mktSellers.length}</strong> stores ·{' '}
                      <strong className="text-[#141917]">{mktOffers.length}</strong> offers
                    </div>
                    <div className="flex items-center gap-1.5">
                      <a
                        href={buildGoogleMapsDirectionsUrl(coords, mkt.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E4E4DD] hover:border-[#0F3D2E] text-[#141917] text-xs font-semibold rounded-md"
                      >
                        <Navigation className="w-3 h-3" /> Map
                      </a>
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'market-detail', param: mkt.id })}
                        className="px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                      >
                        Explore Hub
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const MarketDetailPage: React.FC = () => {
  const { nav, navigate, markets, sellers, offers, products, categories } = useApp();
  const [selectedCat, setSelectedCat] = useState('');

  const market = markets.find((m) => m.id === nav.param) ?? markets[0];
  const coords =
    market.coordinates ?? CALABAR_ZONE_COORDS[resolveCalabarZone(market.area || market.name)];
  const mktSellers = sellers.filter((s) => s.marketId === market.id);
  const mktOffers = offers
    .filter((o) => o.marketId === market.id && o.active)
    .map((offer) => ({ offer, product: products.find((p) => p.id === offer.productId) }))
    .filter(
      (x): x is { offer: (typeof offers)[number]; product: (typeof products)[number] } =>
        Boolean(x.product && !x.product.id.includes('dup-check'))
    )
    .filter((x) => (!selectedCat ? true : x.product.categoryId === selectedCat));

  const availableCategoryIds = Array.from(
    new Set(
      offers
        .filter((o) => o.marketId === market.id && o.active)
        .map((o) => products.find((p) => p.id === o.productId)?.categoryId)
        .filter(Boolean)
    )
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      <button
        type="button"
        onClick={() => navigate({ page: 'markets' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48544E] hover:text-[#0F3D2E]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Calabar Areas & Map
      </button>

      {/* Hub Hero Banner */}
      <div className="bg-white border border-[#E4E4DD] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto bg-[#F2F1EC]">
          <SafeImage src={market.image} alt={market.name} className="w-full h-full object-cover" />
        </div>
        <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-center space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-xs text-[#0F3D2E] font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>{market.area} · Calabar, Cross River State</span>
            </div>
            <a
              href={buildGoogleMapsDirectionsUrl(coords, market.name)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
            >
              <Navigation className="w-3.5 h-3.5" /> Open in Google Maps
            </a>
          </div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">{market.name}</h1>
          <p className="text-sm text-[#48544E] leading-relaxed">{market.locationDescription}</p>
          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#E4E4DD]">
            <div>
              <p className="font-mono text-xl font-bold text-[#141917] tabular-nums">{mktSellers.length}</p>
              <p className="text-xs text-[#6C7872]">Listed Businesses</p>
            </div>
            <div>
              <p className="font-mono text-xl font-bold text-[#141917] tabular-nums">{mktOffers.length}</p>
              <p className="text-xs text-[#6C7872]">Active Offers</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#141917]">{market.peakHours}</p>
              <p className="text-xs text-[#6C7872]">Typical Hours</p>
            </div>
          </div>
        </div>
      </div>

      {/* Hub Businesses */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#141917]">
          Businesses in {market.name}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {mktSellers.map((seller) => {
            const count = offers.filter((o) => o.sellerId === seller.id && o.active).length;
            return (
              <div
                key={seller.id}
                className="bg-white border border-[#E4E4DD] rounded-lg p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-md flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: seller.avatarColor }}
                  >
                    {seller.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#141917] truncate">{seller.businessName}</h3>
                    <p className="text-xs text-[#0F3D2E] font-medium">
                      {seller.businessType ?? 'Traditional Market Stall'}
                    </p>
                    <p className="text-xs text-[#6C7872] truncate">
                      {seller.address ?? seller.stallNumber}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-[#48544E] mt-1">
                      <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                      <span className="font-medium text-[#141917]">{seller.rating.toFixed(1)}</span>
                      <span>·</span>
                      <span>{seller.verificationStatus}</span>
                    </div>
                  </div>
                </div>
                <div className="pt-3 border-t border-[#E4E4DD] flex items-center justify-between text-xs">
                  <span className="text-[#6C7872] tabular-nums">{count} active products</span>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                    className="font-semibold text-[#0F3D2E] hover:underline inline-flex items-center gap-1"
                  >
                    <Store className="w-3.5 h-3.5" />
                    View Storefront
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Hub Product Listings */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-[#141917]">
            Products Available in {market.name}
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCat('')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                selectedCat === '' ? 'bg-[#0F3D2E] text-white' : 'bg-white border border-[#E4E4DD] text-[#48544E]'
              }`}
            >
              All
            </button>
            {availableCategoryIds.map((cid) => {
              const cat = categories.find((c) => c.id === cid);
              if (!cat) return null;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCat(cat.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                    selectedCat === cat.id
                      ? 'bg-[#0F3D2E] text-white'
                      : 'bg-white border border-[#E4E4DD] text-[#48544E]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {mktOffers.map(({ product, offer }) => (
            <ProductCard key={offer.id} product={product} offer={offer} />
          ))}
        </div>
      </section>
    </div>
  );
};
