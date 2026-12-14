import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MessageSquare,
  Navigation,
  Phone,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Star,
  Wine,
} from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { QuoteRequestModal } from '../../components/QuoteRequestModal';
import { SafeImage } from '../../components/SafeImage';
import { SimpleAreaChart } from '../../components/Charts';
import { useApp } from '../../context/AppContext';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';
import { buildProductComparison } from '../../utils/priceComparison';
import {
  buildGoogleMapsDirectionsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  calculateDistanceKm,
  getCoordinatesForArea,
} from '../../utils/geoAndRetail';

export const ProductDetailPage: React.FC = () => {
  const {
    nav,
    navigate,
    products,
    offers,
    sellers,
    markets,
    categories,
    reviews,
    selectedLocation,
    currentUser,
    savedProductIds,
    toggleSavedProduct,
    addToCart,
    submitReview,
    submitFlagReport,
    submitCustomerEnquiry,
    recordProductView,
  } = useApp();

  const product = products.find((p) => p.id === nav.param) ?? products[0];
  const category = categories.find((c) => c.id === product.categoryId);

  const comparison = useMemo(
    () => buildProductComparison(product, offers, sellers, markets),
    [product, offers, sellers, markets]
  );

  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    comparison.allOffers[0]?.id ?? ''
  );
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    recordProductView(product.id);
    if (comparison.allOffers[0]) {
      setSelectedOfferId(comparison.allOffers[0].id);
    }
  }, [product.id]);

  // Review, Enquiry & Flag forms
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryMessage, setEnquiryMessage] = useState('');

  const activeOffer =
    comparison.allOffers.find((o) => o.id === selectedOfferId) ?? comparison.allOffers[0];

  const userCoords = useMemo(() => getCoordinatesForArea(selectedLocation), [selectedLocation]);
  const activeDistanceKm = useMemo(() => {
    if (!activeOffer?.sellerCoordinates) return null;
    return calculateDistanceKm(userCoords, activeOffer.sellerCoordinates);
  }, [userCoords, activeOffer]);

  const isSaved = savedProductIds.includes(product.id);
  const productReviews = reviews.filter(
    (r) => r.productId === product.id || r.targetId === product.id
  );

  const similarProducts = useMemo(() => {
    return products
      .filter(
        (p) =>
          p.categoryId === product.categoryId &&
          p.id !== product.id &&
          !p.id.includes('dup-check')
      )
      .slice(0, 4)
      .map((p) => ({
        product: p,
        offer: offers.find((o) => o.productId === p.id && o.active),
      }))
      .filter((x): x is { product: (typeof products)[number]; offer: (typeof offers)[number] } => Boolean(x.offer));
  }, [products, product, offers]);

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewComment.trim().length < 8) {
      setReviewError('Please enter at least 8 characters of feedback.');
      return;
    }
    setReviewError('');
    submitReview({
      targetType: 'product',
      targetId: product.id,
      productId: product.id,
      sellerId: activeOffer?.sellerId,
      rating: reviewRating,
      comment: reviewComment.trim(),
    });
    setReviewComment('');
  };

  const handleFlagSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagReason.trim()) return;
    submitFlagReport({
      targetType: 'listing',
      targetId: activeOffer?.id ?? product.id,
      targetName: `${product.name} (${activeOffer?.specLabel ?? activeOffer?.unit ?? product.defaultUnit}) — ${activeOffer?.marketName ?? 'Calabar'}`,
      reason: flagReason.trim(),
    });
    setFlagReason('');
    setFlagOpen(false);
  };

  const handleEnquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOffer || !enquiryMessage.trim()) return;
    submitCustomerEnquiry({
      sellerId: activeOffer.sellerId,
      productId: product.id,
      productName: product.name,
      channel: 'In-app Enquiry',
      message: enquiryMessage.trim(),
    });
    setEnquiryMessage('');
    setEnquiryOpen(false);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <button
        type="button"
        onClick={() => navigate({ page: 'explore' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48544E] hover:text-[#0F3D2E] mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Discover Products
      </button>

      {/* Main PDP Grid: Gallery Left + Store Discovery & Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="aspect-[4/3] bg-[#F2F1EC] rounded-xl overflow-hidden border border-[#E4E4DD] relative">
            <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
            {activeOffer?.sponsored && (
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#141917]/85 text-[#F6E2B3] text-[11px] font-semibold">
                Sponsored Placement
              </span>
            )}
          </div>

          {/* Regulatory Compliance Notice for Pharmacy / Alcohol */}
          {product.regulatoryType === 'otc_pharmacy' && (
            <div className="bg-[#EEF4FF] border border-[#C7DAFF] rounded-lg p-4 flex items-start gap-2.5 text-xs text-[#1E3A8A]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Verified Pharmacy — Over-the-Counter (OTC) Listing Only</p>
                <p className="mt-0.5 leading-relaxed">
                  MARKETMATE AI lists approved over-the-counter pharmacy products from verified Calabar pharmacies only. We do not provide medical diagnoses or sell prescription-only medication. Speak with the in-store pharmacist before use.
                </p>
              </div>
            </div>
          )}

          {product.regulatoryType === 'licensed_alcohol' && (
            <div className="bg-[#FDF2F2] border border-[#F5C6CB] rounded-lg p-4 flex items-start gap-2.5 text-xs text-[#7F1D1D]">
              <Wine className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">18+ Age Restriction — Licensed Retail Businesses Only</p>
                <p className="mt-0.5 leading-relaxed">
                  Alcoholic beverages are restricted to licensed Calabar retailers and must be purchased in person by adults aged 18 years and older. Valid identification may be requested in-store.
                </p>
              </div>
            </div>
          )}

          {/* Simulated Historical Price Trend */}
          <div className="bg-white border border-[#E4E4DD] rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#141917]">
                  Price Trend ({product.defaultUnit})
                </h2>
                <p className="text-[11px] text-[#6C7872]">
                  Historical reference pricing across Calabar retail stores.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'compare', param: product.id })}
                className="text-xs font-semibold text-[#0F3D2E] hover:underline whitespace-nowrap"
              >
                Full comparison
              </button>
            </div>
            <SimpleAreaChart
              data={product.priceHistory.map((pt) => ({ label: pt.date, value: pt.price }))}
              ariaLabel={`Price history chart for ${product.name}`}
            />
          </div>
        </div>

        {/* Right Contiguous Store Discovery & Action Module */}
        <div className="lg:col-span-6 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6C7872] flex-wrap">
              <span>{category?.name}</span>
              {product.brand && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#141917]">{product.brand}</span>
                </>
              )}
              {product.size && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.size}</span>
                </>
              )}
              {product.packaging && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{product.packaging}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141917] mt-1.5">
              {product.name}
            </h1>
            <p className="text-sm text-[#48544E] mt-2 leading-relaxed">{product.description}</p>
          </div>

          {activeOffer && (
            <div className="py-4 border-y border-[#E4E4DD] space-y-3.5">
              <div className="flex items-baseline justify-between gap-4 flex-wrap">
                <div>
                  <span className="font-mono text-3xl font-bold text-[#141917] tabular-nums">
                    {formatNaira(activeOffer.price)}
                  </span>
                  <span className="text-sm text-[#48544E] ml-1.5">per {activeOffer.specLabel}</span>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    activeOffer.availability === 'In stock'
                      ? 'text-[#15803D]'
                      : activeOffer.availability === 'Limited stock'
                        ? 'text-[#B45309]'
                        : 'text-[#B91C1C]'
                  }`}
                >
                  Reported: {activeOffer.availability} ({activeOffer.stockQuantity} units)
                </span>
              </div>

              {/* Selected Physical Store Information */}
              <div className="rounded-lg bg-[#FAF9F6] border border-[#E5E3DC] p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'seller-detail', param: activeOffer.sellerId })}
                        className="text-sm font-bold text-[#0F3D2E] hover:underline text-left"
                      >
                        {activeOffer.sellerName}
                      </button>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-white border border-[#E4E4DD] text-[#48544E] font-medium">
                        {activeOffer.businessType}
                      </span>
                    </div>
                    <p className="text-xs text-[#48544E] mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0F3D2E] shrink-0" />
                      <span>{activeOffer.sellerAddress}</span>
                    </p>
                  </div>
                  {activeDistanceKm !== null && (
                    <span className="text-xs font-mono font-semibold text-[#0F3D2E] bg-[#E6F2EC] px-2 py-1 rounded whitespace-nowrap">
                      {activeDistanceKm.toFixed(1)} km from {selectedLocation}
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-[#6C7872] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="inline-flex items-center gap-0.5 font-medium text-[#141917]">
                    <Star className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                    {activeOffer.sellerRating.toFixed(1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#0F3D2E] font-medium">
                    <ShieldCheck className="w-3 h-3" />
                    {activeOffer.sellerVerification}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Updated {formatRelativeTime(activeOffer.lastUpdated)} ({activeOffer.freshness})
                  </span>
                </div>

                {/* Primary Physical Retail Actions: Directions, WhatsApp, Call, Enquiry */}
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  <a
                    href={buildGoogleMapsDirectionsUrl(activeOffer.sellerCoordinates, activeOffer.sellerName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Get Store Directions
                  </a>
                  <a
                    href={buildWhatsAppUrl(
                      activeOffer.sellerWhatsapp,
                      `Hello ${activeOffer.sellerName}, I found ${product.name} (${formatNaira(activeOffer.price)} per ${activeOffer.specLabel}) on MARKETMATE AI. Is it currently available in-store?`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E8F5EC] hover:bg-[#D5ECDC] text-[#0F5132] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Store
                  </a>
                  <a
                    href={buildTelUrl(activeOffer.sellerPhone)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#DCDAD2] hover:border-[#0F3D2E] bg-white text-[#141917] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                  <button
                    type="button"
                    onClick={() => setEnquiryOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#DCDAD2] hover:border-[#0F3D2E] bg-white text-[#141917] text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Enquire
                  </button>
                </div>
              </div>

              {/* Inline Store Enquiry Form */}
              {enquiryOpen && (
                <form
                  onSubmit={handleEnquirySubmit}
                  className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-lg p-4 space-y-3"
                >
                  <p className="text-xs font-semibold text-[#141917]">
                    Send In-Store Availability Enquiry to {activeOffer.sellerName}
                    {currentUser ? ` (as ${currentUser.fullName})` : ''}
                  </p>
                  <textarea
                    rows={2}
                    required
                    value={enquiryMessage}
                    onChange={(e) => setEnquiryMessage(e.target.value)}
                    placeholder={`Ask ${activeOffer.sellerName} about stock, expiry date, or store pickup...`}
                    className="w-full bg-white border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEnquiryOpen(false)}
                      className="px-3 py-1.5 text-xs text-[#48544E]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-[#0F3D2E] text-white text-xs font-semibold rounded-md"
                    >
                      Send Enquiry
                    </button>
                  </div>
                </form>
              )}

              {/* Optional Shopping List / Order Request Actions */}
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center border border-[#E4E4DD] rounded-md">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-sm font-semibold text-[#141917] hover:bg-[#F8F7F4]"
                  >
                    −
                  </button>
                  <span className="px-3 py-2 text-sm font-mono font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="px-3 py-2 text-sm font-semibold text-[#141917] hover:bg-[#F8F7F4]"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={activeOffer.availability === 'Out of stock'}
                  onClick={() => addToCart(activeOffer.id, quantity)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 border border-[#0F3D2E] bg-[#F2F8F5] hover:bg-[#E6F2EC] disabled:opacity-40 text-[#0F3D2E] text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Add to Basket · {formatNaira(activeOffer.price * quantity)}
                </button>

                <button
                  type="button"
                  onClick={() => toggleSavedProduct(product.id)}
                  aria-label={isSaved ? 'Remove from saved' : 'Save product'}
                  className={`p-2 rounded-md border border-[#E4E4DD] transition-colors ${
                    isSaved ? 'text-[#B91C1C] bg-red-50/50' : 'text-[#48544E] hover:text-[#141917]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={activeOffer.availability === 'Out of stock'}
                  onClick={() => {
                    addToCart(activeOffer.id, quantity);
                    navigate({ page: 'checkout' });
                  }}
                  className="px-3.5 py-2 border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E] text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                >
                  Reserve / Order Request
                </button>
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E] text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Request Bulk Quote
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'compare', param: product.id })}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E] text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Compare All Stores
                </button>
              </div>
            </div>
          )}

          {/* Available Business Offers Grouped Strictly by Equivalent Spec & Size */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#141917]">
                Calabar Businesses Carrying This Product ({comparison.allOffers.length})
              </h2>
              {comparison.hasMixedUnits && (
                <span className="text-[11px] text-[#B45309] font-medium">
                  Multiple sizes / units
                </span>
              )}
            </div>

            {comparison.hasMixedUnits && (
              <div className="bg-[#FAF6EE] border border-[#EBDDC2] rounded-md p-3 text-xs text-[#78490E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Stores list different sizes or measurement units ({comparison.unitGroups.map((g) => g.specLabel).join(', ')}). Prices are only compared across identical specifications below.
                </span>
              </div>
            )}

            {comparison.unitGroups.map((group) => (
              <div key={group.specKey} className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6C7872]">
                  <span className="font-semibold text-[#141917]">Spec: {group.specLabel}</span>
                  {group.maxSavings > 0 && (
                    <span className="text-[#15803D] font-medium tabular-nums">
                      Save up to {formatNaira(group.maxSavings)} across {group.comparableCount} stores
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#E4E4DD] border border-[#E4E4DD] rounded-lg overflow-hidden">
                  {group.offers.map((offer) => {
                    const selected = activeOffer?.id === offer.id;
                    const isLowest = group.comparableCount > 1 && group.lowestOffer.id === offer.id;
                    const distKm = calculateDistanceKm(userCoords, offer.sellerCoordinates);
                    return (
                      <div
                        key={offer.id}
                        className={`p-3.5 transition-colors ${
                          selected ? 'bg-[#F2F8F5]' : 'bg-white hover:bg-[#F8F7F4]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedOfferId(offer.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-[#141917]">
                                {offer.sellerName}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F2F1EC] text-[#48544E]">
                                {offer.businessType}
                              </span>
                              {offer.sponsored && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#FDF6E7] text-[#9A6300] font-semibold">
                                  Sponsored
                                </span>
                              )}
                              {isLowest && (
                                <span className="text-[11px] font-semibold text-[#15803D] whitespace-nowrap">
                                  Lowest for {group.specLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6C7872] mt-1 flex items-center gap-1.5 flex-wrap">
                              <span>{offer.sellerZone}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[#0F3D2E] font-medium">
                                {distKm.toFixed(1)} km
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{offer.availability}</span>
                              <span aria-hidden="true">·</span>
                              <span>Updated {formatRelativeTime(offer.lastUpdated)}</span>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <div className="font-mono text-sm font-bold text-[#141917] tabular-nums">
                                {formatNaira(offer.price)}
                              </div>
                              <div className="text-[11px] text-[#6C7872]">per {offer.unit}</div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-[#0F3D2E]" />}
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-[#EAE9E2] flex flex-wrap items-center gap-2">
                          <a
                            href={buildGoogleMapsDirectionsUrl(offer.sellerCoordinates, offer.sellerName)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D2E] hover:underline"
                          >
                            <Navigation className="w-3 h-3" /> Directions
                          </a>
                          <span className="text-[#D4D3CC]">·</span>
                          <a
                            href={buildWhatsAppUrl(
                              offer.sellerWhatsapp,
                              `Hello ${offer.sellerName}, is ${product.name} (${formatNaira(offer.price)}) available?`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132] hover:underline"
                          >
                            <MessageCircle className="w-3 h-3" /> WhatsApp
                          </a>
                          <span className="text-[#D4D3CC]">·</span>
                          <a
                            href={buildTelUrl(offer.sellerPhone)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#48544E] hover:text-[#141917]"
                          >
                            <Phone className="w-3 h-3" /> {offer.sellerPhone}
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#E4E4DD] flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => navigate({ page: 'price-reports', param: product.id })}
              className="text-[#0F3D2E] font-medium hover:underline"
            >
              Observed a different in-store price? Submit price report
            </button>
            <button
              type="button"
              onClick={() => setFlagOpen((v) => !v)}
              className="inline-flex items-center gap-1 text-[#6C7872] hover:text-[#B91C1C]"
            >
              <Flag className="w-3.5 h-3.5" />
              Report listing
            </button>
          </div>

          {flagOpen && (
            <form onSubmit={handleFlagSubmit} className="bg-[#F8F7F4] border border-[#E4E4DD] rounded-md p-3.5 space-y-2.5">
              <label htmlFor="flag-listing-reason" className="block text-xs font-semibold text-[#141917]">
                Report inaccurate listing or outdated price
              </label>
              <textarea
                id="flag-listing-reason"
                rows={2}
                required
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                placeholder="Describe what seems inaccurate (e.g., outdated price, wrong size/spec)..."
                className="w-full bg-white border border-[#E4E4DD] rounded-md p-2.5 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFlagOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#48544E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#B91C1C] text-white text-xs font-medium rounded-md"
                >
                  Submit Report
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Product Reviews Section */}
      <section className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#141917]">
            Shopper Reviews ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <div className="bg-white border border-[#E4E4DD] rounded-lg p-6 text-sm text-[#6C7872]">
              No reviews yet for this product. Share your in-store shopping experience on the right.
            </div>
          ) : (
            <div className="space-y-3">
              {productReviews.map((rev) => (
                <div key={rev.id} className="bg-white border border-[#E4E4DD] rounded-lg p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#141917]">{rev.customerName}</span>
                    <span className="text-xs text-[#6C7872]">{formatShortDate(rev.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-[#D97706]">
                    {Array.from({ length: rev.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-[#48544E] leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E4E4DD] rounded-lg p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#141917]">Write a Shopper Review</h3>
            <div>
              <label className="block text-xs font-medium text-[#48544E] mb-1.5">Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    aria-label={`Rate ${star} out of 5`}
                    className={`p-1 ${star <= reviewRating ? 'text-[#D97706]' : 'text-[#D4D4CC]'}`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="product-review-text" className="block text-xs font-medium text-[#48544E] mb-1.5">
                Your feedback
              </label>
              <textarea
                id="product-review-text"
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share product quality, price accuracy, or in-store pickup experience..."
                className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md p-3 text-sm"
              />
              {reviewError && <p className="text-xs text-[#B91C1C] mt-1">{reviewError}</p>}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
            >
              Post Review
            </button>
          </form>
        </div>
      </section>

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-xl font-bold text-[#141917] mb-5">Similar Products in Calabar</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {similarProducts.map(({ product: p, offer: o }) => (
              <ProductCard key={p.id} product={p} offer={o} />
            ))}
          </div>
        </section>
      )}
      {activeOffer && (
        <QuoteRequestModal
          open={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          sellerId={activeOffer.sellerId}
          sellerName={activeOffer.sellerName}
          marketName={activeOffer.marketName}
          defaultProductId={product.id}
          defaultProductName={product.name}
          defaultUnit={activeOffer.unit}
          defaultUnitPrice={activeOffer.price}
        />
      )}
    </div>
  );
};
