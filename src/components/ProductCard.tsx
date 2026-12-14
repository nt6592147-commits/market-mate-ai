import React from 'react';
import { Heart, Plus, Scale } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Product, ProductOffer } from '../types';
import { formatNaira, formatRelativeTime } from '../utils/format';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  offer: ProductOffer;
  viewMode?: 'grid' | 'list';
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  offer,
  viewMode = 'grid',
}) => {
  const {
    categories,
    sellers,
    markets,
    offers,
    savedProductIds,
    toggleSavedProduct,
    addToCart,
    navigate,
  } = useApp();

  const category = categories.find((c) => c.id === product.categoryId);
  const seller = sellers.find((s) => s.id === offer.sellerId);
  const market = markets.find((m) => m.id === offer.marketId);
  const sellerCount = offers.filter((o) => o.productId === product.id && o.active).length;
  const isSaved = savedProductIds.includes(product.id);

  if (viewMode === 'list') {
    return (
      <article className="bg-white border border-[#E4E4DD] rounded-lg p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center hover:border-[#0F3D2E]/40 transition-colors">
        <button
          type="button"
          onClick={() => navigate({ page: 'product-detail', param: product.id })}
          className="w-full sm:w-32 h-24 rounded-md overflow-hidden shrink-0 bg-[#F2F1EC] text-left"
        >
          <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
        </button>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[#6C7872] flex-wrap">
            <span>{category?.name}</span>
            <span aria-hidden="true">·</span>
            <span>{market?.name}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#0F3D2E] font-medium">{offer.freshness}</span>
            <span aria-hidden="true">·</span>
            <span>Updated {formatRelativeTime(offer.lastUpdated)}</span>
          </div>

          <button
            type="button"
            onClick={() => navigate({ page: 'product-detail', param: product.id })}
            className="text-left block group"
          >
            <h3 className="text-base font-semibold text-[#141917] group-hover:text-[#0F3D2E] transition-colors">
              {product.name}
            </h3>
          </button>

          <p className="text-xs text-[#48544E] line-clamp-1">
            {seller?.businessName} · {offer.availability} ({sellerCount} {sellerCount === 1 ? 'offer' : 'offers'})
          </p>
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E4E4DD]">
          <div className="text-left sm:text-right">
            <div className="font-mono text-base font-semibold text-[#141917] tabular-nums">
              {formatNaira(offer.price)}
              <span className="text-xs font-sans font-normal text-[#6C7872]"> / {offer.unit}</span>
            </div>
            {offer.previousPrice && offer.previousPrice > offer.price && (
              <div className="font-mono text-[11px] text-[#6C7872] line-through tabular-nums">
                {formatNaira(offer.previousPrice)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate({ page: 'compare', param: product.id })}
              className="px-3 py-1.5 text-xs font-medium text-[#0F3D2E] border border-[#E4E4DD] rounded-md hover:bg-[#F2F8F5] transition-colors whitespace-nowrap"
            >
              Compare
            </button>
            <button
              type="button"
              disabled={offer.availability === 'Out of stock'}
              onClick={() => addToCart(offer.id, 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="bg-white border border-[#E4E4DD] rounded-lg overflow-hidden flex flex-col hover:border-[#0F3D2E]/40 hover:-translate-y-0.5 transition-all duration-150">
      <div className="relative aspect-[4/3] bg-[#F2F1EC] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate({ page: 'product-detail', param: product.id })}
          className="w-full h-full block"
          aria-label={`View ${product.name}`}
        >
          <SafeImage src={product.image} alt={product.name} className="w-full h-full object-cover" />
        </button>
        <button
          type="button"
          onClick={() => toggleSavedProduct(product.id)}
          aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-md flex items-center justify-center bg-white/95 border border-[#E4E4DD] transition-colors ${
            isSaved ? 'text-[#B91C1C]' : 'text-[#48544E] hover:text-[#141917]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-[11px] text-[#6C7872] truncate">
          <span className="truncate">{category?.name}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{market?.name}</span>
        </div>

        <button
          type="button"
          onClick={() => navigate({ page: 'product-detail', param: product.id })}
          className="text-left mt-1 group"
        >
          <h3 className="text-[15px] font-semibold text-[#141917] leading-snug line-clamp-2 group-hover:text-[#0F3D2E] transition-colors">
            {product.name}
          </h3>
        </button>

        <p className="text-xs text-[#6C7872] mt-1 truncate">
          {seller?.businessName}
        </p>

        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#48544E]">
          <span
            className={
              offer.availability === 'In stock'
                ? 'text-[#15803D] font-medium'
                : offer.availability === 'Limited stock'
                  ? 'text-[#B45309] font-medium'
                  : 'text-[#B91C1C] font-medium'
            }
          >
            {offer.availability}
          </span>
          <span aria-hidden="true">·</span>
          <span>{offer.freshness}</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTime(offer.lastUpdated)}</span>
        </div>

        <div className="mt-auto pt-3.5 border-t border-[#E4E4DD] flex items-end justify-between gap-2">
          <div>
            <div className="font-mono text-base font-semibold text-[#141917] tabular-nums leading-tight">
              {formatNaira(offer.price)}
            </div>
            <div className="text-xs text-[#6C7872]">
              per {offer.unit}
              {sellerCount > 1 ? ` · ${sellerCount} sellers` : ''}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {sellerCount > 1 && (
              <button
                type="button"
                onClick={() => navigate({ page: 'compare', param: product.id })}
                title={`Compare ${sellerCount} offers`}
                aria-label={`Compare prices for ${product.name}`}
                className="w-8 h-8 rounded-md border border-[#E4E4DD] flex items-center justify-center text-[#0F3D2E] hover:bg-[#F2F8F5] transition-colors"
              >
                <Scale className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              disabled={offer.availability === 'Out of stock'}
              onClick={() => addToCart(offer.id, 1)}
              aria-label={`Add ${product.name} to cart`}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#0F3D2E] hover:bg-[#16523E] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
