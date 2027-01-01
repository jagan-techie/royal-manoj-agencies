import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  X,
  RotateCcw,
  BookmarkCheck,
  FileText,
  ExternalLink,
  Download,
  MessageCircle,
  ArrowDown,
  Send,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { assetUrl, buildWhatsAppUrl } from '../lib/format';
import { Product, VehicleCatalogConfig } from '../types';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useMyVehicle } from '../context/VehicleContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { ProductCard } from '../components/product/ProductCard';
import { ProductCardSkeleton, EmptyState, ErrorState, Modal } from '../components/ui/Primitives';
import { isStaticHosting, filterStaticProducts, STATIC_PRODUCTS } from '../data/staticFallback';

const DEFAULT_VEHICLE_CATALOGS: VehicleCatalogConfig[] = [
  {
    key: 'bolero',
    title: 'Mahindra Bolero (All Types)',
    subtitle: 'Bolero, Pik-Up, MaxiTruck, Camper & goods vehicle spare parts.',
    badge: '01 · Bolero',
    imageUrl: '/images/vehicles/bolero-hero.jpg',
    pdfUrl: '',
    pdfName: '',
  },
  {
    key: 'eicher',
    title: 'Eicher Commercial Vehicles',
    subtitle: 'Engine, clutch, air-brake, filter & cabin spares for Eicher trucks.',
    badge: '02 · Eicher',
    imageUrl: '/images/vehicles/eicher-hero.jpg',
    pdfUrl: '',
    pdfName: '',
  },
  {
    key: 'heavy-lorry',
    title: 'Heavy Lorries & Trucks',
    subtitle: 'Heavy-duty multi-axle bogie, drivetrain, suspension & brake spares.',
    badge: '03 · Lorries',
    imageUrl: '/images/vehicles/lorry-hero.jpg',
    pdfUrl: '',
    pdfName: '',
  },
];

export function CatalogPage() {
  const { categories, vehicles, settings } = useSiteConfig();
  const { myVehicle, clearMyVehicle } = useMyVehicle();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const partsGridRef = useRef<HTMLDivElement>(null);

  const [activeCatalogModal, setActiveCatalogModal] = useState<VehicleCatalogConfig | null>(null);
  const [orderForm, setOrderForm] = useState({
    customerName: '',
    phone: '',
    partRef: '',
    quantity: '1',
    notes: '',
  });
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const vehicleCatalogs: VehicleCatalogConfig[] =
    settings.vehicleCatalogs && settings.vehicleCatalogs.length > 0
      ? settings.vehicleCatalogs
      : DEFAULT_VEHICLE_CATALOGS;

  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const vehicle = searchParams.get('vehicle') || '';
  const variant = searchParams.get('variant') || '';
  const brand = searchParams.get('brand') || '';
  const stockStatus = searchParams.get('stockStatus') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Number(searchParams.get('page') || 1);

  const [searchInput, setSearchInput] = useState(q);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  // Live debounced search suggestions (name, part no., OEM ref, brand)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      if (isStaticHosting()) {
        setSuggestions(filterStaticProducts({ q: trimmed }).slice(0, 5));
        return;
      }
      apiRequest<{ success: boolean; products: Product[] }>('/products', {
        params: { q: trimmed, limit: 5 },
      })
        .then((res) => setSuggestions(res.products || []))
        .catch(() => setSuggestions(filterStaticProducts({ q: trimmed }).slice(0, 5)));
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (isStaticHosting()) {
      setBrands(Array.from(new Set(STATIC_PRODUCTS.map((p) => p.brand))).sort());
      return;
    }
    apiRequest<{ success: boolean; brands: string[] }>('/products/brands')
      .then((res) => setBrands(res.brands || []))
      .catch(() => setBrands(Array.from(new Set(STATIC_PRODUCTS.map((p) => p.brand))).sort()));
  }, []);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const fetchProducts = useCallback(async () => {
    const applyStatic = () => {
      const list = filterStaticProducts({ q, category, vehicle, brand, sort });
      setProducts(list);
      setTotal(list.length);
      setTotalPages(1);
      setError('');
    };
    setLoading(true);
    setError('');
    if (isStaticHosting()) {
      applyStatic();
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{
        success: boolean;
        products: Product[];
        total: number;
        totalPages: number;
      }>('/products', {
        params: {
          q,
          category,
          vehicle,
          variant,
          brand,
          stockStatus,
          minPrice,
          maxPrice,
          sort,
          page,
          limit: 12,
        },
      });
      setProducts(res.products || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch {
      applyStatic();
    } finally {
      setLoading(false);
    }
  }, [q, category, vehicle, variant, brand, stockStatus, minPrice, maxPrice, sort, page]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('q', searchInput.trim());
  };

  const activeFilterCount = [category, vehicle, variant, brand, stockStatus, minPrice, maxPrice, q].filter(Boolean).length;

  const filterSidebar = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
          Filters
        </h3>
        {activeFilterCount > 0 && (
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#F49B5A] hover:text-[#F8B17C]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <div>
        <label className="label-field">Vehicle Model</label>
        <select
          value={vehicle}
          onChange={(e) => updateParam('vehicle', e.target.value)}
          className="input-field"
        >
          <option value="">All Commercial Vehicles</option>
          <option value="bolero">All Bolero Models</option>
          <option value="eicher">All Eicher Models</option>
          <option value="heavy-lorry">All Heavy Lorries</option>
          {vehicles.map((v) => (
            <option key={v._id} value={v.slug}>
              {v.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label-field">Category</label>
        <select
          value={category}
          onChange={(e) => updateParam('category', e.target.value)}
          className="input-field"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c.slug}>
              {c.name} ({c.productCount || 0})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label-field">Brand</label>
        <select
          value={brand}
          onChange={(e) => updateParam('brand', e.target.value)}
          className="input-field"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label-field">Stock Availability</label>
        <select
          value={stockStatus}
          onChange={(e) => updateParam('stockStatus', e.target.value)}
          className="input-field"
        >
          <option value="">All Statuses</option>
          <option value="in_stock">In Stock</option>
          <option value="low_stock">Low Stock</option>
          <option value="on_request">Check Availability</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>
      </div>

      <div>
        <label className="label-field">Price Range</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => updateParam('minPrice', e.target.value)}
            className="input-field"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => updateParam('maxPrice', e.target.value)}
            className="input-field"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060B16] pb-20 pt-24">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[#F49B5A]">
              {t('catalog.eyebrow')}
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold leading-[1.18] tracking-[0.01em] text-white sm:text-4xl">
              {t('catalog.title')}
            </h1>
            <p className="mt-1 text-sm text-[#96A5BD]">
              {t('catalog.pdfSubtitle')}
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="relative flex w-full gap-2 md:max-w-md">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C7D99]" />
              <input
                type="text"
                value={searchInput}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder={t('catalog.searchPlaceholder')}
                className="input-field pl-9"
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-white/15 bg-[#0E172B] shadow-2xl">
                  {suggestions.map((s) => (
                    <Link
                      key={s._id}
                      to={`/products/${s.slug}`}
                      className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-3.5 py-2.5 text-xs transition-colors last:border-b-0 hover:bg-white/[0.05]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">{s.name}</div>
                        <div className="font-mono text-[10px] text-[#F8B17C]">{s.partNumber}</div>
                      </div>
                      <span className="shrink-0 text-[10px] text-[#96A5BD]">{s.brand}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <button type="submit" className="btn-primary px-5">
              {t('nav.search')}
            </button>
          </form>
        </div>

        {/* 3-SECTION VEHICLE SPARES & PDF CATALOG SHOWCASE */}
        <section className="mb-12" aria-label="Vehicle Spare Parts Catalogs">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-start gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F49B5A]">
                <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{t('catalog.pdfSectionEyebrow')}</span>
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold leading-[1.2] tracking-[0.01em] text-white sm:text-3xl">
                {t('catalog.pdfSectionTitle')}
              </h2>
            </div>
            {vehicle && (
              <button
                type="button"
                onClick={() => updateParam('vehicle', '')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8B17C] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t('catalog.pdfShowAll')}
              </button>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {vehicleCatalogs.map((cat) => {
              const isSelected = vehicle === cat.key;
              const resolvedPdf = cat.pdfUrl ? assetUrl(cat.pdfUrl) : '';
              const localizedTitle =
                cat.key === 'bolero'
                  ? t('catalog.pdfBoleroTitle')
                  : cat.key === 'eicher'
                    ? t('catalog.pdfEicherTitle')
                    : t('catalog.pdfLorryTitle');
              const localizedDesc =
                cat.key === 'bolero'
                  ? t('catalog.pdfBoleroDesc')
                  : cat.key === 'eicher'
                    ? t('catalog.pdfEicherDesc')
                    : t('catalog.pdfLorryDesc');
              const waCatalogUrl = buildWhatsAppUrl(
                settings.whatsappNumber,
                cat.pdfUrl
                  ? `Hello ${settings.businessName}, I would like to order spare parts from the ${cat.title} PDF catalog.`
                  : `Hello ${settings.businessName}, please share the latest ${cat.title} spare parts PDF catalog so I can order.`
              );

              return (
                <article
                  key={cat.key}
                  className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#0E172B] transition-all duration-300 ${
                    isSelected
                      ? 'border-[#F49B5A] shadow-[0_14px_38px_-14px_rgba(244,155,90,0.4)]'
                      : 'border-white/[0.1] hover:border-[#F49B5A]/50'
                  }`}
                >
                  {/* Studio Vehicle Image */}
                  <div className="preserve-dark relative aspect-[16/10] w-full overflow-hidden bg-[#050609]">
                    <img
                      src={assetUrl(cat.imageUrl)}
                      alt={cat.title}
                      loading="lazy"
                      className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060B16]/90 via-[#060B16]/25 to-transparent" />
                    <span className="absolute left-3.5 top-3.5 rounded-full border border-[#F49B5A]/45 bg-[#060B16]/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FCD0AD] backdrop-blur-sm">
                      {cat.badge}
                    </span>
                    {resolvedPdf ? (
                      <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-950/85 px-2.5 py-1 text-[10px] font-semibold text-emerald-300 backdrop-blur-sm">
                        <FileText className="h-3 w-3" />
                        {t('catalog.pdfReady')}
                      </span>
                    ) : (
                      <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#060B16]/80 px-2.5 py-1 text-[10px] font-medium text-[#CCD5E3] backdrop-blur-sm">
                        {t('catalog.pdfSoon')}
                      </span>
                    )}
                    <div className="absolute inset-x-4 bottom-3.5">
                      <h3 className="font-display text-xl font-bold leading-tight text-white">
                        {localizedTitle}
                      </h3>
                    </div>
                  </div>

                  {/* Card Body & Actions */}
                  <div className="flex flex-1 flex-col p-5">
                    <p className="flex-1 text-xs leading-relaxed text-[#96A5BD]">
                      {localizedDesc}
                    </p>

                    <div className="mt-5 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setOrderForm({
                            customerName: '',
                            phone: '',
                            partRef: '',
                            quantity: '1',
                            notes: '',
                          });
                          setActiveCatalogModal(cat);
                        }}
                        className="btn-primary w-full justify-center py-2.5 text-xs"
                      >
                        <FileText className="h-4 w-4" />
                        {resolvedPdf ? t('catalog.pdfOpenOrder') : t('catalog.pdfDirectOrder')}
                      </button>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateParam('vehicle', cat.key);
                            partsGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className={`btn-secondary justify-center py-2 text-[11px] ${
                            isSelected ? 'border-[#F49B5A] text-[#FCD0AD]' : ''
                          }`}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                          {t('catalog.pdfViewParts')}
                        </button>

                        {waCatalogUrl && (
                          <a
                            href={waCatalogUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-600/15 px-3 py-2 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-600 hover:text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            {t('catalog.pdfWhatsapp')}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Divider Heading for Individual Searchable Parts */}
        <div ref={partsGridRef} className="mb-5 scroll-mt-24 border-t border-white/10 pt-8">
          <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
            {t('catalog.pdfBrowseHeading')}
          </h2>
          <p className="mt-0.5 text-xs text-[#96A5BD]">
            {total} spare part{total === 1 ? '' : 's'} matching your filters.
          </p>
        </div>

        {/* Controls Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setFiltersOpen((v) => !v)}
              className="btn-secondary py-2 text-xs lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {t('catalog.filters')} {activeFilterCount > 0 && `(${activeFilterCount})`}
            </button>

            {myVehicle && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#F49B5A]/40 bg-[#F49B5A]/10 px-3 py-1.5 text-xs text-white">
                <BookmarkCheck className="h-3.5 w-3.5 text-[#F8B17C]" />
                <button
                  type="button"
                  onClick={() =>
                    updateParam(
                      'vehicle',
                      vehicle === (myVehicle.slug || myVehicle.category || '')
                        ? ''
                        : myVehicle.slug || myVehicle.category || ''
                    )
                  }
                  className="font-medium hover:underline"
                >
                  {vehicle === (myVehicle.slug || myVehicle.category)
                    ? `Showing parts for ${myVehicle.name}`
                    : `Filter for My Vehicle: ${myVehicle.name}`}
                </button>
                <button
                  type="button"
                  onClick={clearMyVehicle}
                  className="text-[#96A5BD] hover:text-white"
                  aria-label="Clear My Vehicle"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            {q && (
              <button
                onClick={() => updateParam('q', '')}
                className="inline-flex items-center gap-1 rounded-full border border-[#F49B5A]/40 bg-[#F49B5A]/10 px-3 py-1 text-xs text-[#F8B17C]"
              >
                Query: “{q}” <X className="h-3 w-3" />
              </button>
            )}
            {vehicle && (
              <button
                onClick={() => updateParam('vehicle', '')}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-xs text-white"
              >
                Vehicle: {vehicle} <X className="h-3 w-3" />
              </button>
            )}
            {category && (
              <button
                onClick={() => updateParam('category', '')}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-xs text-white"
              >
                Category: {category} <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="input-field py-2 text-xs"
              aria-label="Sort products"
            >
              <option value="newest">{t('catalog.sortNewest')}</option>
              <option value="popular">{t('catalog.sortPopular')}</option>
              <option value="price_asc">{t('catalog.sortPriceAsc')}</option>
              <option value="price_desc">{t('catalog.sortPriceDesc')}</option>
              <option value="name_asc">{t('catalog.sortNameAsc')}</option>
            </select>

            <div className="flex rounded-lg border border-white/10 bg-[#0B1426] p-0.5">
              <button
                onClick={() => setView('grid')}
                className={`rounded p-2 ${view === 'grid' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'}`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setView('list')}
                className={`rounded p-2 ${view === 'list' ? 'bg-[#F49B5A] font-semibold text-[#060B16]' : 'text-[#96A5BD]'}`}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
          {/* Desktop Sidebar */}
          <aside className="card-surface hidden h-fit rounded-2xl p-5 lg:block">
            {filterSidebar}
          </aside>

          {/* Mobile Collapsible Filters */}
          {filtersOpen && (
            <div className="card-surface rounded-2xl p-5 lg:hidden">{filterSidebar}</div>
          )}

          {/* Product Results */}
          <div>
            {error ? (
              <ErrorState description={error} onRetry={fetchProducts} />
            ) : loading ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : products.length === 0 ? (
              <EmptyState
                title={t('catalog.emptyTitle')}
                description={t('catalog.emptyDesc')}
                action={
                  <button onClick={resetFilters} className="btn-primary">
                    {t('catalog.resetAll')}
                  </button>
                }
              />
            ) : (
              <>
                <div
                  className={
                    view === 'grid'
                      ? 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3'
                      : 'flex flex-col gap-4'
                  }
                >
                  {products.map((p) => (
                    <ProductCard key={p._id} product={p} view={view} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-2">
                    <button
                      disabled={page <= 1}
                      onClick={() => updateParam('page', String(page - 1))}
                      className="btn-secondary py-2 text-xs"
                    >
                      {t('catalog.prev')}
                    </button>
                    <span className="px-3 font-mono text-xs text-[#96A5BD]">
                      {page} / {totalPages}
                    </span>
                    <button
                      disabled={page >= totalPages}
                      onClick={() => updateParam('page', String(page + 1))}
                      className="btn-secondary py-2 text-xs"
                    >
                      {t('catalog.next')}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* PDF CATALOG VIEWER & DIRECT ORDER MODAL */}
      <Modal
        open={Boolean(activeCatalogModal)}
        onClose={() => setActiveCatalogModal(null)}
        title={activeCatalogModal ? `${activeCatalogModal.title} — PDF Catalog` : 'PDF Catalog'}
        maxWidth="max-w-6xl"
      >
        {activeCatalogModal && (() => {
          const pdfHref = activeCatalogModal.pdfUrl ? assetUrl(activeCatalogModal.pdfUrl) : '';
          const waOrderMessage = [
            `Hello ${settings.businessName},`,
            `I want to order from the *${activeCatalogModal.title}* catalog:`,
            orderForm.partRef ? `• Part / Page No.: ${orderForm.partRef}` : null,
            orderForm.quantity ? `• Quantity: ${orderForm.quantity}` : null,
            orderForm.customerName ? `• Name: ${orderForm.customerName}` : null,
            orderForm.phone ? `• Phone: ${orderForm.phone}` : null,
            orderForm.notes ? `• Notes: ${orderForm.notes}` : null,
          ]
            .filter(Boolean)
            .join('\n');
          const waOrderUrl = buildWhatsAppUrl(settings.whatsappNumber, waOrderMessage);

          return (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Left: PDF Viewer */}
              <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0A1224] lg:col-span-8">
                {pdfHref ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 text-xs">
                      <span className="truncate font-medium text-[#CCD5E3]">
                        {activeCatalogModal.pdfName || `${activeCatalogModal.title}.pdf`}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={pdfHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-[#F49B5A]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          {t('catalog.pdfOpenTab')}
                        </a>
                        <a
                          href={pdfHref}
                          download={activeCatalogModal.pdfName || true}
                          className="inline-flex items-center gap-1 rounded-md border border-[#F49B5A]/40 bg-[#F49B5A]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FCD0AD] hover:bg-[#F49B5A]/25"
                        >
                          <Download className="h-3 w-3" />
                          {t('catalog.pdfDownload')}
                        </a>
                      </div>
                    </div>
                    <iframe
                      src={pdfHref}
                      title={`${activeCatalogModal.title} PDF Catalog`}
                      className="h-[58vh] min-h-[400px] w-full bg-white"
                    />
                  </>
                ) : (
                  <div className="flex min-h-[340px] flex-col items-center justify-center p-8 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F49B5A]/35 bg-[#F49B5A]/10 text-[#F8B17C]">
                      <FileText className="h-8 w-8" />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-bold text-white">
                      {t('catalog.pdfComingSoonTitle')}
                    </h3>
                    <p className="mt-2 max-w-md text-xs leading-relaxed text-[#96A5BD]">
                      {t('catalog.pdfComingSoonDesc')}
                    </p>
                    {waOrderUrl && (
                      <a
                        href={waOrderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {t('catalog.pdfRequestWa')}
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Order from Catalog Form */}
              <form
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0E172B] p-5 lg:col-span-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!orderForm.customerName.trim() || !orderForm.phone.trim() || !orderForm.partRef.trim()) {
                    showToast('Please enter your name, phone, and part name/number.', 'error');
                    return;
                  }
                  if (isStaticHosting()) {
                    if (waOrderUrl) {
                      window.open(waOrderUrl, '_blank', 'noopener,noreferrer');
                    }
                    showToast('Opening your catalog order on WhatsApp for instant confirmation!', 'success');
                    setOrderForm({ customerName: '', phone: '', partRef: '', quantity: '1', notes: '' });
                    return;
                  }
                  setSubmittingOrder(true);
                  try {
                    await apiRequest('/enquiries', {
                      method: 'POST',
                      body: {
                        enquiryType: 'product',
                        customerType: Number(orderForm.quantity) >= 6 ? 'wholesale' : 'retail',
                        customerName: orderForm.customerName.trim(),
                        phone: orderForm.phone.trim(),
                        email: settings.email || 'catalog-order@royalmanoj.local',
                        productName: `${activeCatalogModal.title} — ${orderForm.partRef.trim()}`,
                        partNumber: orderForm.partRef.trim(),
                        quantity: Math.max(1, Number(orderForm.quantity) || 1),
                        message: orderForm.notes.trim() || `Order request placed from ${activeCatalogModal.title} PDF catalog.`,
                        source: 'catalog',
                      } as unknown as BodyInit,
                    });
                    showToast('Order enquiry submitted! Our shop desk will contact you shortly.', 'success');
                    setOrderForm({ customerName: '', phone: '', partRef: '', quantity: '1', notes: '' });
                  } catch (err) {
                    showToast((err as Error).message || 'Could not submit order enquiry.', 'error');
                  } finally {
                    setSubmittingOrder(false);
                  }
                }}
              >
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#F49B5A]">
                      {t('catalog.pdfOrderTag')}
                    </span>
                    <h4 className="mt-0.5 font-display text-lg font-bold text-white">
                      {t('catalog.pdfOrderTitle')}
                    </h4>
                    <p className="mt-0.5 text-[11px] text-[#96A5BD]">
                      {t('catalog.pdfOrderSub')}
                    </p>
                  </div>

                  <div>
                    <label className="label-field">{t('catalog.pdfPartLabel')}</label>
                    <input
                      value={orderForm.partRef}
                      onChange={(e) => setOrderForm({ ...orderForm, partRef: e.target.value })}
                      placeholder="e.g. Clutch Plate / Page 12"
                      className="input-field py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="label-field">{t('catalog.pdfQtyLabel')}</label>
                      <input
                        type="number"
                        min={1}
                        value={orderForm.quantity}
                        onChange={(e) => setOrderForm({ ...orderForm, quantity: e.target.value })}
                        className="input-field py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">{t('catalog.pdfPhoneLabel')}</label>
                      <input
                        value={orderForm.phone}
                        onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })}
                        placeholder="9392xxxxxx"
                        className="input-field py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-field">{t('catalog.pdfNameLabel')}</label>
                    <input
                      value={orderForm.customerName}
                      onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })}
                      placeholder="Full name / Workshop"
                      className="input-field py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="label-field">{t('catalog.pdfNotesLabel')}</label>
                    <textarea
                      rows={2}
                      value={orderForm.notes}
                      onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                      placeholder="Optional variant or delivery note"
                      className="input-field py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="btn-primary w-full justify-center py-2.5 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submittingOrder ? t('catalog.pdfSubmitting') : t('catalog.pdfSubmitOrder')}
                  </button>
                  {waOrderUrl && (
                    <a
                      href={waOrderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-4 w-4" />
                      {t('catalog.pdfOrderWa')}
                    </a>
                  )}
                </div>
              </form>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
