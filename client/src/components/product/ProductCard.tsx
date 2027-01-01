import { Link } from 'react-router-dom';
import { ShoppingCart, ArrowUpRight, Wrench, Layers, GitCompare, MessageSquare } from 'lucide-react';
import { Product } from '../../types';
import { assetUrl, getDisplayPrice } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useCompare } from '../../context/CompareContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { StockBadge } from '../ui/Primitives';

export function ProductCard({ product, view = 'grid' }: { product: Product; view?: 'grid' | 'list' }) {
  const { user } = useAuth();
  const { addItem } = useCart();
  const { toggleCompare, isInCompare } = useCompare();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const price = getDisplayPrice(product, user);
  const imgUrl = product.images?.[0]?.url ? assetUrl(product.images[0].url) : '';
  const comparing = isInCompare(product._id);

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, product.minOrderQty || 1);
    showToast(`Added ${product.name} to cart`, 'success');
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const res = toggleCompare(product);
    if (res.limitReached) showToast('Compare up to 3 spare parts at a time.', 'info');
    else showToast(res.added ? 'Added to comparison tray' : 'Removed from comparison', 'info');
  };

  if (view === 'list') {
    return (
      <div className="card-surface card-surface-hover flex flex-col gap-4 rounded-xl p-4 sm:flex-row sm:items-center">
        <Link
          to={`/products/${product.slug}`}
          className="product-thumb-frame relative flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#0A1224] sm:w-44"
        >
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-[#5B6270]">
              <Wrench className="h-7 w-7" />
              <span className="font-mono text-[10px] uppercase">{product.partNumber}</span>
            </div>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-[#F8B17C]">
              {product.partNumber}
            </span>
            {product.oemReference && (
              <span className="font-mono text-[10px] text-[#6C7D99]">
                OEM: {product.oemReference}
              </span>
            )}
            <span className="text-[11px] text-[#96A5BD]">· {product.brand}</span>
            <StockBadge status={product.stockStatus} stockQty={product.stockQty} />
          </div>
          <Link to={`/products/${product.slug}`}>
            <h3 className="font-display text-lg font-semibold tracking-[0.005em] text-white hover:text-[#F8B17C]">
              {product.name}
            </h3>
          </Link>
          {product.shortDescription && (
            <p className="mt-1 line-clamp-2 text-xs text-[#96A5BD]">{product.shortDescription}</p>
          )}
          {product.compatibility && product.compatibility.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {product.compatibility.slice(0, 3).map((c, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-[#CCD5E3]"
                >
                  <Layers className="h-2.5 w-2.5 text-[#F49B5A]" />
                  {c.vehicleModel?.name || 'Commercial'}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-white/10 pt-3 sm:flex-col sm:items-end sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <div className="text-left sm:text-right">
            <div className="text-[10px] text-[#6C7D99]">{price.label}</div>
            <div className="font-mono text-base font-bold text-white tabular-nums">{price.text}</div>
            {product.wholesalePrice != null && (
              <div className="text-[10px] text-emerald-400">{t('card.wholesaleAvail')}</div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleCompare}
              className={`rounded-lg border p-2 text-xs transition-colors ${
                comparing
                  ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-[#F8B17C]'
                  : 'border-white/10 bg-white/[0.03] text-[#96A5BD] hover:text-white'
              }`}
              title={t('card.compare')}
              aria-label={`Compare ${product.name}`}
            >
              <GitCompare className="h-3.5 w-3.5" />
            </button>
            <button onClick={handleAdd} className="btn-primary py-2 text-xs">
              <ShoppingCart className="h-3.5 w-3.5" />
              {t('card.add')}
            </button>
            <Link to={`/products/${product.slug}`} className="btn-secondary py-2 px-3 text-xs">
              {t('card.details')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card-surface card-surface-hover group flex h-full flex-col overflow-hidden rounded-xl">
      <Link
        to={`/products/${product.slug}`}
        className="product-thumb-frame relative flex aspect-[4/3] items-center justify-center overflow-hidden border-b border-white/[0.06] bg-[#0A1224]"
      >
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="carbon-backdrop flex h-full w-full flex-col items-center justify-center gap-2 text-[#5B6270]">
            <Wrench className="h-10 w-10 transition-colors group-hover:text-[#F49B5A]" />
            <span className="font-mono text-[11px] uppercase tracking-widest">
              {product.partNumber}
            </span>
          </div>
        )}
        <div className="preserve-dark absolute left-3 top-3 rounded-full bg-[#060B16]/75 backdrop-blur-sm">
          <StockBadge status={product.stockStatus} />
        </div>
        <button
          onClick={handleCompare}
          title={comparing ? 'Remove from comparison' : 'Compare this part'}
          aria-label={comparing ? `Remove ${product.name} from compare` : `Compare ${product.name}`}
          className={`preserve-dark absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-md transition-colors ${
            comparing
              ? 'border-[#F49B5A] bg-[#F49B5A] font-semibold text-[#060B16]'
              : 'border-white/15 bg-[#060B16]/75 text-[#CCD5E3] hover:border-[#F49B5A] hover:text-white'
          }`}
        >
          <GitCompare className="h-3.5 w-3.5" />
        </button>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-semibold text-[#F8B17C]">
            {product.partNumber}
          </span>
          <span className="truncate text-[11px] text-[#6C7D99]">{product.brand}</span>
        </div>

        <Link to={`/products/${product.slug}`}>
          <h3 className="font-display text-[16px] font-semibold leading-snug tracking-[0.005em] text-white transition-colors group-hover:text-[#F8B17C]">
            {product.name}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-[#96A5BD]">
          {product.shortDescription || product.category?.name || 'Commercial spare component.'}
        </p>

        {product.compatibility && product.compatibility.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 truncate text-[10px] text-[#8B92A0]">
            <Layers className="h-3 w-3 shrink-0 text-[#F49B5A]" />
            <span className="truncate">
              {product.compatibility.map((c) => c.vehicleModel?.name).filter(Boolean).join(', ')}
            </span>
          </div>
        )}

        <div className="mt-4 flex items-end justify-between gap-2 border-t border-white/[0.07] pt-3.5">
          <div>
            <div className="text-[10px] text-[#6C7D99]">{price.label}</div>
            <div className="font-mono text-[15px] font-bold text-white tabular-nums">{price.text}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              to={`/contact?part=${encodeURIComponent(product.name)}&partNo=${encodeURIComponent(product.partNumber)}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#96A5BD] transition-colors hover:border-white/25 hover:text-white"
              title={t('card.quickEnquiry')}
              aria-label={`Enquire about ${product.name}`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </Link>
            <button
              onClick={handleAdd}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F49B5A]/40 bg-[#F49B5A]/15 text-[#F8B17C] transition-colors hover:bg-[#F49B5A] hover:text-[#060B16]"
              title={t('card.addCart')}
              aria-label={`Add ${product.name} to cart`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
            </button>
            <Link
              to={`/products/${product.slug}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-[#CCD5E3] transition-colors hover:border-white/25 hover:text-white"
              title={t('card.viewDetails')}
              aria-label={`View ${product.name}`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
