import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  FileText,
  Flag,
  Heart,
  Scale,
  ShoppingCart,
  Star,
} from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { QuoteRequestModal } from '../../components/QuoteRequestModal';
import { SafeImage } from '../../components/SafeImage';
import { SimpleAreaChart } from '../../components/Charts';
import { useApp } from '../../context/AppContext';
import { formatNaira, formatRelativeTime, formatShortDate } from '../../utils/format';
import { buildProductComparison } from '../../utils/priceComparison';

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
    savedProductIds,
    toggleSavedProduct,
    addToCart,
    submitReview,
    submitFlagReport,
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

  // Review & Flag forms
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  const activeOffer =
    comparison.allOffers.find((o) => o.id === selectedOfferId) ?? comparison.allOffers[0];

  const isSaved = savedProductIds.includes(product.id);
  const productReviews = reviews.filter(
    (r) => r.productId === product.id || r.targetId === product.id
  );

  const similarProducts = useMemo(() => {
    return products
      .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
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
      targetName: `${product.name} (${activeOffer?.unit ?? product.defaultUnit}) — ${activeOffer?.marketName ?? 'Calabar'}`,
      reason: flagReason.trim(),
    });
    setFlagReason('');
    setFlagOpen(false);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8">
      <button
        type="button"
        onClick={() => navigate({ page: 'explore' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48544E] hover:text-[#0F3D2E] mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Explore Products
      </button>

      {/* Main PDP Grid: Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-6">
          <div className="aspect-[4/3] bg-[#F2F1EC] rounded-xl overflow-hidden border border-[#E4E4DD]">
            <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
          </div>

          {/* Simulated Historical Price Trend */}
          <div className="bg-white border border-[#E4E4DD] rounded-lg p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#141917]">
                  Simulated Price Trend ({product.defaultUnit})
                </h2>
                <p className="text-[11px] text-[#6C7872]">
                  Simulated historical demo data across Calabar markets for reference only.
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
              ariaLabel={`Simulated price history chart for ${product.name}`}
            />
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-6 bg-white border border-[#E4E4DD] rounded-xl p-6 space-y-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6C7872]">
              <span>{category?.name}</span>
              <span aria-hidden="true">·</span>
              <span>Calabar, Nigeria</span>
              <span aria-hidden="true">·</span>
              <span>Demo Data</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141917] mt-1.5">
              {product.name}
            </h1>
            <p className="text-sm text-[#48544E] mt-2 leading-relaxed">{product.description}</p>
          </div>

          {activeOffer && (
            <div className="py-4 border-y border-[#E4E4DD] space-y-3">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <span className="font-mono text-3xl font-bold text-[#141917] tabular-nums">
                    {formatNaira(activeOffer.price)}
                  </span>
                  <span className="text-sm text-[#48544E] ml-1.5">per {activeOffer.unit}</span>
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
                  {activeOffer.availability} ({activeOffer.stockQuantity} available)
                </span>
              </div>

              <div className="text-xs text-[#48544E] flex flex-wrap items-center gap-x-2 gap-y-1">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'seller-detail', param: activeOffer.sellerId })}
                  className="font-semibold text-[#0F3D2E] hover:underline"
                >
                  {activeOffer.sellerName}
                </button>
                <span aria-hidden="true">·</span>
                <span>{activeOffer.marketName}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-medium text-[#141917]">
                  <Star className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                  {activeOffer.sellerRating.toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeOffer.freshness} ({formatRelativeTime(activeOffer.lastUpdated)})</span>
              </div>

              {/* Quantity & Purchase Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center border border-[#E4E4DD] rounded-md">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-sm font-semibold text-[#141917] hover:bg-[#F8F7F4]"
                  >
                    −
                  </button>
                  <span className="px-3.5 py-2 text-sm font-mono font-semibold tabular-nums">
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
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Add to Cart · {formatNaira(activeOffer.price * quantity)}
                </button>

                <button
                  type="button"
                  onClick={() => toggleSavedProduct(product.id)}
                  aria-label={isSaved ? 'Remove from saved' : 'Save product'}
                  className={`p-2.5 rounded-md border border-[#E4E4DD] transition-colors ${
                    isSaved ? 'text-[#B91C1C] bg-red-50/50' : 'text-[#48544E] hover:text-[#141917]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={activeOffer.availability === 'Out of stock'}
                  onClick={() => {
                    addToCart(activeOffer.id, quantity);
                    navigate({ page: 'checkout' });
                  }}
                  className="flex-1 px-4 py-2 border border-[#0F3D2E] text-[#0F3D2E] hover:bg-[#F2F8F5] text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  Request Order Now
                </button>
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#0F3D2E]/30 bg-[#F2F8F5] hover:bg-[#E6F2EC] text-[#0F3D2E] text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Request Custom Quote
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'compare', param: product.id })}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#E4E4DD] text-[#141917] hover:bg-[#F8F7F4] text-xs font-medium rounded-md transition-colors whitespace-nowrap"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Compare All Offers
                </button>
              </div>
            </div>
          )}

          {/* Available Seller Offers Grouped by Equivalent Measurement Units */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#141917]">
                Available Demo Seller Offers ({comparison.allOffers.length})
              </h2>
              {comparison.hasMixedUnits && (
                <span className="text-[11px] text-[#B45309] font-medium">
                  Multiple units listed
                </span>
              )}
            </div>

            {comparison.hasMixedUnits && (
              <div className="bg-[#FAF6EE] border border-[#EBDDC2] rounded-md p-3 text-xs text-[#78490E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Sellers list this product in different measurement units ({comparison.unitGroups.map((g) => g.unit).join(', ')}). Only compare prices within the same unit group below.
                </span>
              </div>
            )}

            {comparison.unitGroups.map((group) => (
              <div key={group.unit} className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6C7872]">
                  <span className="font-semibold text-[#141917]">Unit: {group.unit}</span>
                  {group.maxSavings > 0 && (
                    <span className="text-[#15803D] font-medium tabular-nums">
                      Up to {formatNaira(group.maxSavings)} difference across {group.comparableCount} offers
                    </span>
                  )}
                </div>

                <div className="divide-y divide-[#E4E4DD] border border-[#E4E4DD] rounded-lg overflow-hidden">
                  {group.offers.map((offer) => {
                    const selected = activeOffer?.id === offer.id;
                    const isLowest = group.comparableCount > 1 && group.lowestOffer.id === offer.id;
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => setSelectedOfferId(offer.id)}
                        className={`w-full text-left p-3.5 flex items-center justify-between gap-3 transition-colors ${
                          selected ? 'bg-[#F2F8F5]' : 'bg-white hover:bg-[#F8F7F4]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#141917] truncate">
                              {offer.sellerName}
                            </span>
                            {isLowest && (
                              <span className="text-[11px] font-semibold text-[#15803D] whitespace-nowrap">
                                Lowest for {group.unit}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6C7872] mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{offer.marketName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{offer.availability}</span>
                            <span aria-hidden="true">·</span>
                            <span>{offer.freshness}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeTime(offer.lastUpdated)}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            <div className="font-mono text-sm font-bold text-[#141917] tabular-nums">
                              {formatNaira(offer.price)}
                            </div>
                            <div className="text-[11px] text-[#6C7872]">per {offer.unit}</div>
                          </div>
                          {selected && <Check className="w-4 h-4 text-[#0F3D2E]" />}
                        </div>
                      </button>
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
              Observed a different price? Submit a price report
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
                placeholder="Describe what seems inaccurate (e.g., outdated price, unclear unit)..."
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
            Customer Reviews ({productReviews.length}) · Demo Data
          </h2>
          {productReviews.length === 0 ? (
            <div className="bg-white border border-[#E4E4DD] rounded-lg p-6 text-sm text-[#6C7872]">
              No reviews yet for this product. Share your demo feedback on the right.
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
                    <span className="text-[#6C7872] ml-1.5">Demo Review</span>
                  </div>
                  <p className="text-sm text-[#48544E] leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReviewSubmit} className="bg-white border border-[#E4E4DD] rounded-lg p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#141917]">Write a Review</h3>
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
                placeholder="Share quality, measurement accuracy, or pickup experience..."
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
          <h2 className="font-display text-xl font-bold text-[#141917] mb-5">Similar Products</h2>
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
