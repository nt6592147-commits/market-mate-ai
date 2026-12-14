import React, { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  FileText,
  Flag,
  Heart,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { ProductCard } from '../../components/ProductCard';
import { QuoteRequestModal } from '../../components/QuoteRequestModal';
import { useApp } from '../../context/AppContext';
import { formatShortDate } from '../../utils/format';

export const SellerDirectoryPage: React.FC = () => {
  const { sellers, markets, categories, offers, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [marketFilter, setMarketFilter] = useState('');

  const filtered = sellers.filter((s) => {
    if (marketFilter && s.marketId !== marketFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        s.businessName.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4E4DD]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141917]">Calabar Demo Sellers</h1>
          <p className="text-sm text-[#48544E] mt-1">
            Browse fictional demonstration sellers across Marian, Watt, Ikot Ansa, and 8 Miles markets. Demo verification badges simulate merchant trust workflows and do not represent live business registrations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6C7872] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search demo sellers..."
              aria-label="Search demo sellers"
              className="pl-8 pr-3 py-2 bg-white border border-[#E4E4DD] rounded-md text-xs w-52"
            />
          </div>
          <select
            value={marketFilter}
            onChange={(e) => setMarketFilter(e.target.value)}
            aria-label="Filter sellers by market"
            className="bg-white border border-[#E4E4DD] rounded-md px-3 py-2 text-xs"
          >
            <option value="">All Calabar Markets</option>
            {markets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((seller) => {
          const market = markets.find((m) => m.id === seller.marketId);
          const sellerOffers = offers.filter((o) => o.sellerId === seller.id && o.active);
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
                    <h2 className="text-base font-semibold text-[#141917] leading-snug">
                      {seller.businessName}
                    </h2>
                    <div className="text-xs text-[#6C7872] mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{market?.name}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5 text-[#141917] font-medium">
                        <Star className="w-3 h-3 fill-[#D97706] text-[#D97706]" />
                        {seller.rating.toFixed(1)} ({seller.reviewCount})
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#48544E] leading-relaxed line-clamp-3">
                  {seller.description}
                </p>

                <div className="text-xs text-[#6C7872] space-y-1">
                  <div>
                    Categories:{' '}
                    <span className="text-[#141917]">{catNames.join(' · ')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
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
                    <span>Replies {seller.responseTime}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3.5 border-t border-[#E4E4DD] flex items-center justify-between">
                <span className="text-xs text-[#6C7872] tabular-nums">
                  {sellerOffers.length} products listed
                </span>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'seller-detail', param: seller.id })}
                  className="px-3.5 py-1.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md transition-colors"
                >
                  View Store Catalogue
                </button>
              </div>
            </article>
          );
        })}
      </div>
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
    savedSellerIds,
    toggleSavedSeller,
    submitReview,
    submitFlagReport,
  } = useApp();

  const seller = sellers.find((s) => s.id === nav.param) ?? sellers[0];
  const market = markets.find((m) => m.id === seller.marketId);
  const sellerOffers = offers
    .filter((o) => o.sellerId === seller.id && o.active)
    .map((offer) => ({ offer, product: products.find((p) => p.id === offer.productId) }))
    .filter((x): x is { offer: (typeof offers)[number]; product: (typeof products)[number] } => Boolean(x.product));

  const sellerReviews = reviews.filter((r) => r.sellerId === seller.id || r.targetId === seller.id);
  const isFav = savedSellerIds.includes(seller.id);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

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

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-10">
      <button
        type="button"
        onClick={() => navigate({ page: 'sellers' })}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#48544E] hover:text-[#0F3D2E]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Seller Directory
      </button>

      {/* Seller Header Card */}
      <div className="bg-white border border-[#E4E4DD] rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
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
            </div>
            <p className="text-sm text-[#48544E] max-w-2xl">{seller.description}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6C7872] pt-1">
              <span className="inline-flex items-center gap-1 text-[#141917] font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#0F3D2E]" />
                {seller.stallNumber} ({market?.name})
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
                {seller.verificationStatus} (Simulated Demo Badge)
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setQuoteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Request Quote
          </button>
          <button
            type="button"
            onClick={() => toggleSavedSeller(seller.id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md border text-xs font-semibold transition-colors ${
              isFav
                ? 'border-[#B91C1C] text-[#B91C1C] bg-red-50/40'
                : 'border-[#E4E4DD] text-[#141917] hover:border-[#0F3D2E]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
            {isFav ? 'Saved Seller' : 'Save Seller'}
          </button>
          <button
            type="button"
            onClick={() => setFlagOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E4E4DD] text-xs text-[#6C7872] hover:text-[#B91C1C]"
          >
            <Flag className="w-3.5 h-3.5" />
            Report Seller
          </button>
        </div>
      </div>

      {flagOpen && (
        <form onSubmit={handleFlag} className="bg-white border border-[#E4E4DD] rounded-lg p-5 max-w-xl space-y-3">
          <h2 className="text-sm font-semibold text-[#141917]">Report Seller Issue (Demo)</h2>
          <textarea
            rows={2}
            required
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            placeholder="Describe inaccurate pricing or conduct concern..."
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

      {/* Full Seller Catalogue */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#141917]">
          Product Catalogue ({sellerOffers.length} active offers)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {sellerOffers.map(({ product, offer }) => (
            <ProductCard key={offer.id} product={product} offer={offer} />
          ))}
        </div>
      </section>

      {/* Seller Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#141917]">
            Seller Reviews ({sellerReviews.length}) · Demo Data
          </h2>
          {sellerReviews.map((rev) => (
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
          ))}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReview} className="bg-white border border-[#E4E4DD] rounded-lg p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#141917]">Rate this Demo Seller</h3>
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
              placeholder="How was communication, stall pickup, or price accuracy?"
              className="w-full bg-[#F8F7F4] border border-[#E4E4DD] rounded-md p-3 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#0F3D2E] hover:bg-[#16523E] text-white text-xs font-semibold rounded-md"
            >
              Submit Seller Review
            </button>
          </form>
        </div>
      </section>
      <QuoteRequestModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        sellerId={seller.id}
        sellerName={seller.businessName}
        marketName={market?.name ?? 'Calabar Market'}
        defaultProductId={sellerOffers[0]?.product.id}
        defaultProductName={sellerOffers[0]?.product.name ?? ''}
        defaultUnit={sellerOffers[0]?.offer.unit ?? 'mudu'}
        defaultUnitPrice={sellerOffers[0]?.offer.price}
      />
    </div>
  );
};
