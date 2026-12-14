import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  FileText,
  Flag,
  Heart,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Phone,
  Search,
  ShieldCheck,
  Star,
  Wine,
} from 'lucide-react';
import { CalabarStoreMap } from '../../components/CalabarStoreMap';
import { ProductCard } from '../../components/ProductCard';
import { QuoteRequestModal } from '../../components/QuoteRequestModal';
import { useApp } from '../../context/AppContext';
import { BusinessType, CalabarZone } from '../../types';
import { formatShortDate } from '../../utils/format';
import {
  buildGoogleMapsDirectionsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  calculateDistanceKm,
  getCoordinatesForArea,
  getSellerCoordinates,
  resolveCalabarZone,
} from '../../utils/geoAndRetail';

const BUSINESS_TYPES: BusinessType[] = [
  'Supermarket',
  'Minimart',
  'Pharmacy',
  'Cosmetics Store',
  'Wine & Beverage Store',
  'Electronics Store',
  'Fashion Boutique',
  'Household & Cleaning Store',
  'Traditional Market Stall',
  'Retail Store',
];

const ZONES: CalabarZone[] = [
  'Marian',
  'Watt Market',
  '8 Miles',
  'Ikot Ansa',
  'Calabar Municipal',
  'Calabar South',
];

export const SellerDirectoryPage: React.FC = () => {
  const { sellers, markets, categories, offers, selectedLocation, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<CalabarZone | ''>('');
  const [typeFilter, setTypeFilter] = useState<BusinessType | ''>('');
  const [sortBy, setSortBy] = useState<'distance' | 'rating' | 'listings'>('distance');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');

  const userCoords = useMemo(() => getCoordinatesForArea(selectedLocation), [selectedLocation]);

  const filtered = useMemo(() => {
    const list = sellers
      .map((s) => {
        const market = markets.find((m) => m.id === s.marketId);
        const coords = getSellerCoordinates(s, markets);
        const zone = s.zone ?? resolveCalabarZone(market?.area ?? market?.name ?? 'Marian');
        const distKm = calculateDistanceKm(userCoords, coords);
        const offerCount = offers.filter((o) => o.sellerId === s.id && o.active).length;
        return { seller: s, market, coords, zone, distKm, offerCount };
      })
      .filter(({ seller, zone }) => {
        if (zoneFilter && zone !== zoneFilter) return false;
        if (typeFilter && (seller.businessType ?? 'Traditional Market Stall') !== typeFilter) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            seller.businessName.toLowerCase().includes(q) ||
            seller.description.toLowerCase().includes(q) ||
            (seller.businessType ?? '').toLowerCase().includes(q) ||
            (seller.address ?? '').toLowerCase().includes(q) ||
            zone.toLowerCase().includes(q)
          );
        }
        return true;
      });

    list.sort((a, b) => {
      if (sortBy === 'rating') return b.seller.rating - a.seller.rating;
      if (sortBy === 'listings') return b.offerCount - a.offerCount;
      return a.distKm - b.distKm;
    });
    return list;
  }, [sellers, markets, offers, userCoords, zoneFilter, typeFilter, query, sortBy]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E4E4DD]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">Calabar Businesses Directory</h1>
          <p className="text-sm text-[#48544E] mt-1 max-w-2xl">
            Discover verified physical supermarkets, pharmacies, cosmetics boutiques, wine cellars, electronics stores, and market stalls across Calabar. Contact stores directly or open directions before visiting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6C7872] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search stores or areas..."
              aria-label="Search Calabar businesses"
              className="pl-8 pr-3 py-2 bg-white border border-[#E4E4DD] rounded-md text-xs w-48"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as BusinessType | '')}
            aria-label="Filter businesses by type"
            className="bg-white border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
          >
            <option value="">All Store Types</option>
            {BUSINESS_TYPES.map((bt) => (
              <option key={bt} value={bt}>
                {bt}
              </option>
            ))}
          </select>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value as CalabarZone | '')}
            aria-label="Filter businesses by Calabar area"
            className="bg-white border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
          >
            <option value="">All Calabar Areas</option>
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort businesses"
            className="bg-white border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
          >
            <option value="distance">Nearest to {selectedLocation}</option>
            <option value="rating">Highest Rated</option>
            <option value="listings">Most Products</option>
          </select>
          <div className="inline-flex p-0.5 bg-[#EAEAE3] rounded-md" role="group" aria-label="Directory view mode">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold ${
                viewMode === 'grid' ? 'bg-white text-[#141917]' : 'text-[#6C7872]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold ${
                viewMode === 'map' ? 'bg-white text-[#141917]' : 'text-[#6C7872]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'map' ? (
        <CalabarStoreMap
          sellers={filtered.map((f) => f.seller)}
          markets={markets}
          userArea={selectedLocation}
          onSelectSeller={(id) => navigate({ page: 'seller-detail', param: id })}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(({ seller, market, coords, zone, distKm, offerCount }) => {
            const catNames = seller.categories
              .map((cid) => categories.find((c) => c.id === cid)?.name)
              .filter(Boolean);

            return (
              <article
                key={seller.id}
                className="bg-white border border-[#E4E4DD] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F3D2E] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <div
                      className="w-12 h-12 rounded-lg flex items-center justify-center text-white text-sm font-bold shrink-0"
                      style={{ backgroundColor: seller.avatarColor }}
                    >
                      {seller.avatarInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-base font-semibold text-[#141917] leading-snug">
                          {seller.businessName}
                        </h2>
                        {seller.featuredBusiness && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FDF6E7] text-[#9A6300]">
                            Featured
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#6C7872] mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-[#0F3D2E]">
                          {seller.businessType ?? 'Traditional Market Stall'}
                        </span>
                        <span>·</span>
                        <span>{zone}</span>
                        <span>·</span>
                        <span className="font-mono text-[#141917] font-semibold">
                          {distKm.toFixed(1)} km
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#48544E] leading-relaxed line-clamp-2">
                    {seller.description}
                  </p>

                  <div className="text-xs text-[#6C7872] space-y-1">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#0F3D2E] shrink-0 mt-0.5" />
                      <span className="text-[#141917] line-clamp-1">
                        {seller.address ?? `${seller.stallNumber}, ${market?.name}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D2E]" />
                      <span
                        className={
                          seller.verificationStatus === 'Demo Verified'
                            ? 'text-[#15803D] font-medium'
                            : 'text-[#B45309] font-medium'
                        }
                      >
                        {seller.verificationStatus}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5 text-[#141917] font-medium">
                        <Star className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                        {seller.rating.toFixed(1)}
                      </span>
                      {seller.pharmacyVerified && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF4FF] text-[#1E3A8A]">
                          OTC Pharmacy
                        </span>
                      )}
                      {seller.alcoholLicensed && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FDF2F2] text-[#7F1D1D]">
                          18+ Licensed
                        </span>
                      )}
                    </div>
                    {catNames.length > 0 && (
                      <div className="line-clamp-1">
                        Categories: <span className="text-[#141917]">{catNames.join(' · ')}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[#E4E4DD] space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={buildGoogleMapsDirectionsUrl(coords, seller.businessName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0F3D2E] hover:bg-[#16523E] text-white text-[11px] font-semibold"
                    >
                      <Navigation className="w-3 h-3" /> Directions
                    </a>
                    <a
                      href={buildWhatsAppUrl(
                        seller.whatsapp ?? seller.phone,
                        `Hello ${seller.businessName}, I found your Calabar store on MARKETMATE AI.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#E8F5EC] text-[#0F5132] text-[11px] font-semibold"
                    >
                      <MessageCircle className="w-3 h-3" /> WhatsApp
                    </a>
                    <a
                      href={buildTelUrl(seller.phone)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E4E4DD] text-[#141917] text-[11px] font-semibold"
                    >
                      <Phone className="w-3 h-3" /> Call
                    </a>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#6C7872] tabular-nums">
                      {offerCount} active listings
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                      className="text-xs font-semibold text-[#0F3D2E] hover:underline"
                    >
                      View Storefront →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SellerDetailPage: React.FC = () => {
  const {
    nav,
    navigate,
    sellers,
    markets,
    offers,
    products,
    reviews,
    selectedLocation,
    currentUser,
    savedSellerIds,
    toggleSavedSeller,
    submitReview,
    submitFlagReport,
    submitCustomerEnquiry,
  } = useApp();

  const seller = sellers.find((s) => s.id === nav.param) ?? sellers[0];
  const market = markets.find((m) => m.id === seller.marketId);
  const coords = getSellerCoordinates(seller, markets);
  const userCoords = getCoordinatesForArea(selectedLocation);
  const distKm = calculateDistanceKm(userCoords, coords);

  const sellerOffers = offers
    .filter((o) => o.sellerId === seller.id && o.active)
    .map((offer) => ({ offer, product: products.find((p) => p.id === offer.productId) }))
    .filter(
      (x): x is { offer: (typeof offers)[number]; product: (typeof products)[number] } =>
        Boolean(x.product && !x.product.id.includes('dup-check'))
    );

  const sellerReviews = reviews.filter((r) => r.sellerId === seller.id || r.targetId === seller.id);
  const isFav = savedSellerIds.includes(seller.id);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryMessage, setEnquiryMessage] = useState('');

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 6) return;
    submitReview({
      targetType: 'seller',
      targetId: seller.id,
      sellerId: seller.id,
      rating,
      comment: comment.trim(),
    });
    setComment('');
  };

  const handleFlag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagReason.trim()) return;
    submitFlagReport({
      targetType: 'seller',
      targetId: seller.id,
      targetName: seller.businessName,
      reason: flagReason.trim(),
    });
    setFlagReason('');
    setFlagOpen(false);
  };

  const handleEnquiry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryMessage.trim()) return;
    submitCustomerEnquiry({
      sellerId: seller.id,
      productName: sellerOffers[0]?.product.name ?? 'General In-Store Availability',
      channel: 'In-app Enquiry',
      message: enquiryMessage.trim(),
    });
    setEnquiryMessage('');
    setEnquiryOpen(false);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      <button
        type="button"
        onClick={() => navigate({ page: 'sellers' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48544E] hover:text-[#0F3D2E]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Calabar Businesses Directory
      </button>

      {/* Business Header Card */}
      <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div className="flex items-start gap-4">
          <div
            className="w-16 h-16 rounded-xl flex items-center justify-center text-white text-xl font-bold shrink-0"
            style={{ backgroundColor: seller.avatarColor }}
          >
            {seller.avatarInitials}
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-[#141917]">{seller.businessName}</h1>
              <span className="text-xs px-2.5 py-0.5 rounded bg-[#F2F1EC] text-[#141917] font-semibold">
                {seller.businessType ?? 'Traditional Market Stall'}
              </span>
              {seller.pharmacyVerified && (
                <span className="text-xs px-2.5 py-0.5 rounded bg-[#EEF4FF] text-[#1E3A8A] font-semibold">
                  Verified OTC Pharmacy
                </span>
              )}
              {seller.alcoholLicensed && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded bg-[#FDF2F2] text-[#7F1D1D] font-semibold">
                  <Wine className="w-3 h-3" /> 18+ Licensed Alcohol Retailer
                </span>
              )}
            </div>
            <p className="text-sm text-[#48544E] max-w-2xl">{seller.description}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#6C7872] pt-1">
              <span className="inline-flex items-center gap-1 text-[#141917] font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#0F3D2E]" />
                {seller.address ?? `${seller.stallNumber} (${market?.name})`}
              </span>
              <span className="font-mono font-semibold text-[#0F3D2E]">
                {distKm.toFixed(1)} km from {selectedLocation}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {seller.businessHours}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {seller.phone}
              </span>
              <span className="inline-flex items-center gap-1 text-[#0F3D2E] font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {seller.verificationStatus}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={buildGoogleMapsDirectionsUrl(coords, seller.businessName)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5" />
            Directions
          </a>
          <a
            href={buildWhatsAppUrl(
              seller.whatsapp ?? seller.phone,
              `Hello ${seller.businessName}, I found your business on MARKETMATE AI and want to check product availability.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E8F5EC] hover:bg-[#D5ECDC] text-[#0F5132] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </a>
          <a
            href={buildTelUrl(seller.phone)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E] text-xs font-semibold whitespace-nowrap"
          >
            <Phone className="w-3.5 h-3.5" />
            Call
          </a>
          <button
            type="button"
            onClick={() => setEnquiryOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E] text-xs font-semibold whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Enquire
          </button>
          <button
            type="button"
            onClick={() => setQuoteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E] text-xs font-semibold whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Quote
          </button>
          <button
            type="button"
            onClick={() => toggleSavedSeller(seller.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-semibold transition-colors ${
              isFav
                ? 'border-[#B91C1C] text-[#B91C1C] bg-red-50/40'
                : 'border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
            {isFav ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => setFlagOpen((v) => !v)}
            aria-label="Report business listing"
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-md border border-[#E4E4DD] text-xs text-[#6C7872] hover:text-[#B91C1C]"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {enquiryOpen && (
        <form onSubmit={handleEnquiry} className="bg-white border border-[#0F3D2E] rounded-xl p-5 max-w-xl space-y-3">
          <h2 className="text-sm font-bold text-[#141917]">
            Send Store Enquiry to {seller.businessName}
            {currentUser ? ` (as ${currentUser.fullName})` : ''}
          </h2>
          <textarea
            rows={2}
            required
            value={enquiryMessage}
            onChange={(e) => setEnquiryMessage(e.target.value)}
            placeholder="Ask about in-store stock, opening hours, or bulk discounts..."
            className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md p-2.5 text-xs"
          />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setEnquiryOpen(false)} className="px-3 py-1.5 text-xs text-[#48544E]">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md">
              Send Enquiry
            </button>
          </div>
        </form>
      )}

      {flagOpen && (
        <form onSubmit={handleFlag} className="bg-white border border-[#E4E4DD] rounded-lg p-5 max-w-xl space-y-3">
          <h2 className="text-sm font-semibold text-[#141917]">Report Business Issue</h2>
          <textarea
            rows={2}
            required
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="Describe inaccurate pricing, wrong address, or compliance concern..."
            className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md p-2.5 text-xs"
          />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setFlagOpen(false)} className="px-3 py-1.5 text-xs text-[#48544E]">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 bg-[#B91C1C] text-white text-xs font-semibold rounded-md">
              Submit Report
            </button>
          </div>
        </form>
      )}

      {/* Full Storefront Product Catalogue */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#141917]">
          In-Store Product Catalogue ({sellerOffers.length} active offers)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {sellerOffers.map(({ product, offer }) => (
            <ProductCard key={offer.id} product={product} offer={offer} />
          ))}
        </div>
      </section>

      {/* Store Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#141917]">
            Shopper Reviews ({sellerReviews.length})
          </h2>
          {sellerReviews.length === 0 ? (
            <div className="bg-white border border-[#E4E4DD] rounded-lg p-5 text-sm text-[#6C7872]">
              No shopper reviews yet for {seller.businessName}. Share your visit experience on the right.
            </div>
          ) : (
            sellerReviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-[#E4E4DD] rounded-lg p-4 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#141917]">{rev.customerName}</span>
                  <span className="text-[#6C7872]">{formatShortDate(rev.createdAt)}</span>
                </div>
                <div className="flex items-center gap-0.5 text-[#D97706]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-[#48544E]">{rev.comment}</p>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReview} className="bg-white border border-[#E4E4DD] rounded-lg p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#141917]">Rate this Calabar Business</h3>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(s)}
                  aria-label={`Rate ${s} stars`}
                  className={s <= rating ? 'text-[#D97706]' : 'text-[#D4D4CC]'}
                >
                  <Star className="w-5 h-5 fill-current" />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was product availability, price accuracy, or in-store service?"
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md p-3 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
            >
              Submit Review
            </button>
          </form>
        </div>
      </section>
      <QuoteRequestModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        sellerId={seller.id}
        sellerName={seller.businessName}
        marketName={market?.name ?? 'Calabar'}
        defaultProductId={sellerOffers[0]?.product.id}
        defaultProductName={sellerOffers[0]?.product.name ?? ''}
        defaultUnit={sellerOffers[0]?.offer.unit ?? 'unit'}
        defaultUnitPrice={sellerOffers[0]?.offer.price}
      />
    </div>
  );
};
