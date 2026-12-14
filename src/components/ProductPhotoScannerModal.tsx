import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { VisionExtractedProduct, VisionProductMatchResponse } from '../types';
import { buildCatalogSnapshot } from '../utils/geminiGrounding';
import { formatNaira } from '../utils/format';
import { buildGoogleMapsDirectionsUrl, buildTelUrl, buildWhatsAppUrl } from '../utils/geoAndRetail';

interface ProductPhotoScannerModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'customer' | 'seller';
  onSellerExtracted?: (extracted: VisionExtractedProduct, previewDataUrl: string) => void;
}

export const ProductPhotoScannerModal: React.FC<ProductPhotoScannerModalProps> = ({
  open,
  onClose,
  mode,
  onSellerExtracted,
}) => {
  const { products, offers, sellers, markets, navigate, addToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [customerMatch, setCustomerMatch] = useState<VisionProductMatchResponse | null>(null);
  const [sellerExtracted, setSellerExtracted] = useState<VisionExtractedProduct | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCustomerMatch(null);
    setSellerExtracted(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPEG, PNG, or WebP product image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be under 4MB.');
      return;
    }

    setMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!previewUrl) return;
    setLoading(true);
    setError('');

    try {
      if (mode === 'seller') {
        const res = await fetch('/api/vision/extract-product', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: previewUrl,
            mimeType,
          }),
        });
        const data = (await res.json()) as {
          extracted?: VisionExtractedProduct;
          error?: string;
        };
        if (!res.ok || !data.extracted) {
          throw new Error(data.error || 'Could not analyze product photo right now.');
        }
        setSellerExtracted(data.extracted);
        addToast('Product details extracted', 'Review the extracted fields and enter your exact Naira price.', 'success');
      } else {
        const catalog = buildCatalogSnapshot(products, offers, sellers, markets);
        const res = await fetch('/api/vision/identify-product', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: previewUrl,
            mimeType,
            catalog,
          }),
        });
        const data = (await res.json()) as VisionProductMatchResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Could not identify product photo right now.');
        }
        setCustomerMatch(data);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gemini Vision could not process this image right now. Try searching by product name or ensure GEMINI_API_KEY is configured.'
      );
    } finally {
      setLoading(false);
    }
  };

  const catalogSnapshot = buildCatalogSnapshot(products, offers, sellers, markets);
  const matchedOffers = customerMatch
    ? customerMatch.matchedOfferIds
        .map((id) => catalogSnapshot.find((c) => c.offerId === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
        .sort((a, b) => a.price - b.price)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'seller' ? 'AI Photo-to-Catalogue Scanner' : 'AI Product Photo Search'}
    >
      <div className="bg-white rounded-2xl border border-[#E5E3DC] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-[#ECEAE2] px-5 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#E8F3ED] text-[#0F3D2E] flex items-center justify-center">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#141917]">
                {mode === 'seller'
                  ? 'AI Catalogue Photo Extractor'
                  : 'Visual Product Recognition'}
              </h2>
              <p className="text-xs text-[#55615B]">
                {mode === 'seller'
                  ? 'Upload a product photo to pre-fill brand, name, category & size via Gemini Vision'
                  : 'Snap or upload a product photo to find matching Calabar businesses & prices'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#55615B] hover:bg-[#F2F1EC]"
            aria-label="Close photo scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {!previewUrl ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-[#D3D0C7] hover:border-[#0F3D2E] rounded-xl p-8 flex flex-col items-center justify-center text-center bg-[#FAF9F6] transition-colors"
            >
              <Upload className="w-8 h-8 text-[#0F3D2E] mb-2" />
              <span className="text-sm font-semibold text-[#141917]">
                Choose or capture a product photo
              </span>
              <span className="text-xs text-[#66736C] mt-1">
                JPEG, PNG, or WebP · Max 4MB · Powered by server-side Gemini Vision
              </span>
            </button>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden border border-[#E5E3DC] bg-[#F5F4F0] max-h-56 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Uploaded product preview"
                  className="max-h-56 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl('');
                    setCustomerMatch(null);
                    setSellerExtracted(null);
                    setError('');
                  }}
                  className="absolute top-2.5 right-2.5 bg-white/95 text-[#141917] px-2.5 py-1 rounded-md text-xs font-semibold shadow-xs border border-[#E5E3DC]"
                >
                  Change Photo
                </button>
              </div>

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#0F3D2E] text-white text-sm font-semibold hover:bg-[#16533F] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing with Gemini Vision...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {mode === 'seller'
                      ? 'Extract Product Metadata'
                      : 'Identify & Match Calabar Stores'}
                  </>
                )}
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          {/* Seller Extraction Result */}
          {mode === 'seller' && sellerExtracted && (
            <div className="rounded-xl border border-[#C6E4D2] bg-[#F2F9F4] p-4 space-y-3">
              <div className="flex items-center gap-2 text-[#0F3D2E] font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Extracted Product Details (Ready to Confirm)
              </div>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-[#66736C]">Brand</dt>
                  <dd className="font-semibold text-[#141917]">{sellerExtracted.brand || 'Unbranded'}</dd>
                </div>
                <div>
                  <dt className="text-[#66736C]">Product Name</dt>
                  <dd className="font-semibold text-[#141917]">{sellerExtracted.productName}</dd>
                </div>
                <div>
                  <dt className="text-[#66736C]">Size / Packaging</dt>
                  <dd className="font-semibold text-[#141917]">
                    {[sellerExtracted.size, sellerExtracted.packaging].filter(Boolean).join(' · ') || 'Standard'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#66736C]">Suggested Unit</dt>
                  <dd className="font-semibold text-[#141917]">{sellerExtracted.unit}</dd>
                </div>
              </dl>
              <p className="text-xs text-[#33403A]">{sellerExtracted.description}</p>
              <p className="text-[11px] text-[#0F5132] bg-white/80 rounded-md px-2.5 py-1.5 border border-[#D4E9DC]">
                {sellerExtracted.confidenceNote}
              </p>
              {onSellerExtracted && (
                <button
                  type="button"
                  onClick={() => {
                    onSellerExtracted(sellerExtracted, previewUrl);
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#0F3D2E] text-white text-xs font-semibold hover:bg-[#16533F]"
                >
                  Apply to Product Form & Set Price
                </button>
              )}
            </div>
          )}

          {/* Customer Recognition & Store Match Result */}
          {mode === 'customer' && customerMatch && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F3D2E]">
                  Recognized Product
                </p>
                <h3 className="font-display text-base font-bold text-[#141917] mt-0.5">
                  {customerMatch.detectedBrand ? `${customerMatch.detectedBrand} — ` : ''}
                  {customerMatch.detectedName}
                </h3>
                <p className="text-xs text-[#55615B] mt-1">{customerMatch.summary}</p>
              </div>

              {matchedOffers.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#141917]">
                    Verified Calabar Businesses Carrying This Item ({matchedOffers.length})
                  </p>
                  {matchedOffers.map((offer) => (
                    <div
                      key={offer.offerId}
                      className="rounded-xl border border-[#E5E3DC] p-3.5 bg-white flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              navigate({ role: 'customer', page: 'product-detail', param: offer.productId });
                              onClose();
                            }}
                            className="text-sm font-bold text-[#141917] hover:text-[#0F3D2E] text-left"
                          >
                            {offer.productName}
                          </button>
                          <p className="text-xs text-[#55615B] flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-[#0F3D2E]" />
                            {offer.sellerName} · {offer.zone || offer.marketName}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-bold text-[#0F3D2E]">
                            {formatNaira(offer.price)}
                          </div>
                          <div className="text-[11px] text-[#66736C]">per {offer.unit}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {offer.coordinates && (
                          <a
                            href={buildGoogleMapsDirectionsUrl(offer.coordinates, offer.sellerName)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0F3D2E] text-white text-[11px] font-semibold"
                          >
                            <Navigation className="w-3 h-3" /> Directions
                          </a>
                        )}
                        {offer.whatsapp && (
                          <a
                            href={buildWhatsAppUrl(
                              offer.whatsapp,
                              `Hello ${offer.sellerName}, I saw ${offer.productName} (${formatNaira(offer.price)}) on MARKETMATE AI. Is it available in-store?`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#E8F5EC] text-[#0F5132] text-[11px] font-semibold"
                          >
                            <MessageCircle className="w-3 h-3" /> WhatsApp
                          </a>
                        )}
                        {offer.phone && (
                          <a
                            href={buildTelUrl(offer.phone)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#DCDAD2] text-[#141917] text-[11px] font-semibold"
                          >
                            <Phone className="w-3 h-3" /> Call
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  No verified Calabar store listings currently match this exact photo. Try searching the catalogue by category or product name.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
