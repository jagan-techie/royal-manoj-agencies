import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingCart,
  MessageCircle,
  Copy,
  Check,
  Wrench,
  Layers,
  Star,
  ZoomIn,
  ShieldCheck,
  Share2,
  FileText,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import {
  assetUrl,
  formatMoney,
  getEffectiveTier,
  buildWhatsAppUrl,
  buildProductWhatsAppMessage,
  recordRecentlyViewed,
  getRecentlyViewed,
} from '../lib/format';
import { Product, ReviewRecord } from '../types';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useToast } from '../context/ToastContext';
import { StockBadge, Skeleton, ErrorState, Modal } from '../components/ui/Primitives';
import { ProductCard } from '../components/product/ProductCard';
import { isStaticHosting, STATIC_PRODUCTS } from '../data/staticFallback';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, isApprovedWholesale } = useAuth();
  const { addItem } = useCart();
  const { settings } = useSiteConfig();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [recent, setRecent] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeImg, setActiveImg] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);

  // Review form state
  const [revName, setRevName] = useState(user?.name || '');
  const [revCompany, setRevCompany] = useState(user?.businessDetails?.companyName || '');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');
    setActiveImg(0);
    const applyStatic = () => {
      const found = STATIC_PRODUCTS.find((p) => p.slug === slug || p._id === slug);
      if (found) {
        setProduct(found);
        setRelated(STATIC_PRODUCTS.filter((p) => p._id !== found._id).slice(0, 4));
        setQty(found.minOrderQty || 1);
        recordRecentlyViewed(found);
        setRecent((getRecentlyViewed() as Product[]).filter((p) => p._id !== found._id).slice(0, 4));
        setReviews([]);
        setError('');
      } else {
        setError('Product not found.');
      }
      setLoading(false);
    };
    if (isStaticHosting()) {
      applyStatic();
      return;
    }
    apiRequest<{ success: boolean; product: Product; related: Product[] }>(`/products/${slug}`)
      .then((res) => {
        setProduct(res.product);
        setRelated(res.related || []);
        setQty(res.product.minOrderQty || 1);
        recordRecentlyViewed(res.product);
        setRecent(
          (getRecentlyViewed() as Product[]).filter((p) => p._id !== res.product._id).slice(0, 4)
        );
        return apiRequest<{ success: boolean; reviews: ReviewRecord[] }>('/reviews', {
          params: { productId: res.product._id },
        });
      })
      .then((r) => setReviews(r.reviews || []))
      .catch(() => applyStatic())
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1360px] px-4 pb-20 pt-28 sm:px-6 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <div className="space-y-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-12 w-3/4" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-14 w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-20 pt-32">
        <ErrorState title="Part Unavailable" description={error || 'Could not find this product.'} />
        <div className="mt-6 text-center">
          <Link to="/catalog" className="btn-primary">
            Back to Catalog
          </Link>
        </div>
      </div>
    );
  }

  const tier = getEffectiveTier(product, qty, user);
  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    buildProductWhatsAppMessage({
      name: product.name,
      partNumber: product.partNumber,
      quantity: qty,
    })
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(product.partNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAddToCart = () => {
    addItem(product, qty);
    showToast(`Added ${qty} × ${product.name} to cart`, 'success');
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaticHosting()) {
      const msg = `Product Review (${revRating}/5★) — ${product.name} (${product.partNumber})\nName: ${revName}${revCompany ? ` (${revCompany})` : ''}\n${revComment}`;
      const url = buildWhatsAppUrl(settings.whatsappNumber, msg);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      showToast('Thank you! Opening WhatsApp to share your review with our team.', 'success');
      setRevComment('');
      return;
    }
    setRevSubmitting(true);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: {
          productId: product._id,
          authorName: revName,
          companyName: revCompany,
          rating: revRating,
          comment: revComment,
          type: 'product',
        } as unknown as BodyInit,
      });
      showToast('Review submitted for moderation. Thank you!', 'success');
      setRevComment('');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setRevSubmitting(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    const shareData = {
      title: `${product.name} (${product.partNumber}) — Royal Manoj Agencies`,
      text: product.shortDescription || `Commercial spare part ${product.partNumber}`,
      url: shareUrl,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Product link copied to clipboard!', 'success');
      }
    } catch {
      // user cancelled share sheet
    }
  };

  const warrantySpec = product.specifications?.find((s) =>
    s.label.toLowerCase().includes('warranty')
  );

  const images = product.images || [];
  const currentImg = images[activeImg]?.url ? assetUrl(images[activeImg].url) : '';

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#96A5BD]">
          <Link to="/catalog" className="inline-flex items-center gap-1 hover:text-[#F49B5A]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Catalog
          </Link>
          <span>/</span>
          <Link
            to={`/catalog?category=${product.category?.slug || ''}`}
            className="hover:text-[#F49B5A]"
          >
            {product.category?.name || 'Parts'}
          </Link>
          <span>/</span>
          <span className="text-white">{product.partNumber}</span>
        </div>

        {/* Main Detail Split */}
        <div className="grid gap-10 lg:grid-cols-2">
          {/* Gallery */}
          <div className="space-y-4">
            <div className="card-surface relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-[#0A1224]">
              {currentImg ? (
                <>
                  <img
                    src={currentImg}
                    alt={product.name}
                    className="h-full w-full cursor-zoom-in object-cover"
                    onClick={() => setZoomOpen(true)}
                  />
                  <button
                    onClick={() => setZoomOpen(true)}
                    className="absolute bottom-3 right-3 rounded-lg border border-white/15 bg-black/70 p-2 text-white backdrop-blur-md hover:border-[#F49B5A]"
                    aria-label="Zoom image"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <div className="carbon-backdrop flex h-full w-full flex-col items-center justify-center gap-2 text-[#555D6B]">
                  <Wrench className="h-16 w-16" />
                  <span className="font-mono text-xs uppercase tracking-widest">
                    {product.partNumber}
                  </span>
                  <span className="text-[11px] text-[#6C7D99]">
                    Product photo can be uploaded in Admin Dashboard
                  </span>
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`h-20 w-24 shrink-0 overflow-hidden rounded-xl border ${
                      activeImg === i ? 'border-[#F49B5A]' : 'border-white/10 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={assetUrl(img.url)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info Panel */}
          <div className="space-y-6">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2.5">
                <StockBadge status={product.stockStatus} stockQty={product.stockQty} />
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#CCD5E3]">
                  {product.brand}
                </span>
                {product.reviewCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs text-amber-400">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {product.averageRating} ({product.reviewCount})
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl font-bold leading-[1.18] tracking-[0.01em] text-white sm:text-4xl">
                {product.name}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-3 font-mono text-xs text-[#96A5BD]">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/[0.04] px-2.5 py-1 text-white hover:border-[#F49B5A]"
                >
                  <span>PART: {product.partNumber}</span>
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                {product.oemReference && (
                  <span className="rounded border border-white/10 bg-white/[0.03] px-2.5 py-1">
                    OEM: {product.oemReference}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#CCD5E3]">{product.description}</p>

            {/* Pricing & Tier Card */}
            <div className="glass-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-[#F49B5A]">
                    {tier.label}
                  </div>
                  <div className="mt-0.5 font-mono text-3xl font-bold text-white tabular-nums">
                    {tier.isQuote ? 'Price on Request' : formatMoney(tier.unitPrice, product.currency)}
                  </div>
                  {isApprovedWholesale && product.wholesalePrice != null && (
                    <div className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Approved Wholesale Rate Applied
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end">
                  <span className="text-[10px] uppercase tracking-wider text-[#6C7D99]">
                    Quantity (MOQ: {product.minOrderQty || 1})
                  </span>
                  <div className="mt-1.5 flex items-center rounded-lg border border-white/15 bg-[#0B1426]">
                    <button
                      onClick={() => setQty((q) => Math.max(product.minOrderQty || 1, q - 1))}
                      className="px-3 py-1.5 text-white hover:bg-white/10"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={product.minOrderQty || 1}
                      value={qty}
                      onChange={(e) =>
                        setQty(Math.max(product.minOrderQty || 1, Number(e.target.value) || 1))
                      }
                      className="w-16 bg-transparent text-center font-mono text-sm font-semibold text-white focus:outline-none"
                    />
                    <button
                      onClick={() => setQty((q) => q + 1)}
                      className="px-3 py-1.5 text-white hover:bg-white/10"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {!tier.isQuote && tier.unitPrice != null && (
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-[#96A5BD]">
                  <span>Estimated Line Total ({qty} units)</span>
                  <span className="font-mono text-sm font-bold text-white tabular-nums">
                    {formatMoney(tier.unitPrice * qty, product.currency)}
                  </span>
                </div>
              )}

              {/* Quantity Tiers Table */}
              {product.pricingTiers?.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {product.pricingTiers.map((t, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-white/10 bg-[#0A1224] p-2.5 text-center"
                    >
                      <div className="font-mono text-[10px] text-[#96A5BD]">
                        {t.minQty}
                        {t.maxQty ? `–${t.maxQty}` : '+'} units
                      </div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-white">
                        {t.isCustomQuote || t.unitPrice == null
                          ? 'Quote'
                          : formatMoney(t.unitPrice, product.currency)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Actions */}
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button onClick={handleAddToCart} className="btn-primary py-3">
                  <ShoppingCart className="h-4 w-4" />
                  Add to Cart
                </button>
                <Link
                  to={`/contact?part=${encodeURIComponent(product.name)}&partNo=${encodeURIComponent(product.partNumber)}&qty=${qty}`}
                  className="btn-secondary py-3"
                >
                  <FileText className="h-4 w-4" />
                  Request Quotation
                </Link>
              </div>
              <div className="mt-3 flex gap-2">
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 py-2.5 text-xs font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/20"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Enquire on WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleShare}
                  className="btn-secondary px-4 py-2.5 text-xs"
                  aria-label="Share product"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
              {warrantySpec && (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-[#CCD5E3]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                  <span>
                    <strong>{warrantySpec.label}:</strong> {warrantySpec.value}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Specifications & Compatibility */}
        <div className="mt-14 grid gap-8 lg:grid-cols-2">
          <div className="card-surface rounded-2xl p-6">
            <h2 className="mb-4 font-display text-2xl font-bold uppercase tracking-wide text-white">
              Technical Specifications
            </h2>
            {product.specifications?.length > 0 ? (
              <dl className="divide-y divide-white/[0.07] text-sm">
                {product.specifications.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-[#96A5BD]">{s.label}</dt>
                    <dd className="text-right font-medium text-white">{s.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-[#6C7D99]">
                No additional specifications recorded yet. Contact us to confirm exact dimensions and OEM fitment.
              </p>
            )}
          </div>

          <div className="card-surface rounded-2xl p-6">
            <h2 className="mb-4 font-display text-2xl font-bold uppercase tracking-wide text-white">
              Compatible Vehicle Models
            </h2>
            {product.compatibility && product.compatibility.length > 0 ? (
              <div className="space-y-3">
                {product.compatibility.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0B1426] p-3.5"
                  >
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#F49B5A]" />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {c.vehicleModel?.name || 'Commercial Vehicle'}
                      </div>
                      {c.variants?.length > 0 && (
                        <div className="mt-0.5 text-xs text-[#96A5BD]">
                          Variants: {c.variants.join(', ')}
                        </div>
                      )}
                      {c.engineSpec && (
                        <div className="text-xs text-[#6C7D99]">Engine: {c.engineSpec}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#6C7D99]">
                Universal or unlisted fitment — please confirm with your chassis/engine number.
              </p>
            )}
          </div>
        </div>

        {/* Reviews */}
        <section className="mt-14 grid gap-8 lg:grid-cols-2">
          <div className="card-surface rounded-2xl p-6">
            <h2 className="mb-4 font-display text-2xl font-bold uppercase text-white">
              Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#6C7D99]">
                No approved reviews yet for this component. Be the first workshop or buyer to share feedback.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.map((r) => (
                  <div key={r._id} className="border-b border-white/[0.07] pb-4 last:border-b-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-white">{r.authorName}</span>
                      <span className="flex gap-0.5 text-[#F49B5A]">
                        {Array.from({ length: r.rating }).map((_, i) => (
                          <Star key={i} className="h-3.5 w-3.5 fill-current" />
                        ))}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#96A5BD]">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={submitReview} className="card-surface space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-2xl font-bold uppercase text-white">Write a Review</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Your Name"
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                className="input-field"
              />
              <input
                placeholder="Workshop / Company (Optional)"
                value={revCompany}
                onChange={(e) => setRevCompany(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Rating</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRevRating(n)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      revRating >= n
                        ? 'border-[#F49B5A] bg-[#F49B5A]/15 text-[#F8B17C]'
                        : 'border-white/10 text-[#6C7D99]'
                    }`}
                  >
                    {n} ★
                  </button>
                ))}
              </div>
            </div>
            <textarea
              required
              rows={3}
              placeholder="Share fitment quality, durability, or supply experience..."
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              className="input-field"
            />
            <button disabled={revSubmitting} type="submit" className="btn-primary">
              {revSubmitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-16">
            <h2 className="mb-6 font-display text-3xl font-bold uppercase text-white">
              Related Compatible Parts
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Viewed */}
        {recent.length > 0 && (
          <section className="mt-16">
            <h2 className="mb-6 font-display text-3xl font-bold uppercase text-white">
              Recently Viewed
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recent.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Zoom Modal */}
      <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title={product.name} maxWidth="max-w-4xl">
        {currentImg && (
          <img src={currentImg} alt={product.name} className="max-h-[75vh] w-full rounded-xl object-contain" />
        )}
      </Modal>
    </div>
  );
}
