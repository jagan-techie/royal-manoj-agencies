import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  Cog,
  Disc,
  Layers,
  Compass,
  Zap,
  Filter,
  Shield,
  Thermometer,
  GitBranch,
  CircleDot,
  Wrench,
  ShieldCheck,
  Building2,
  PackageCheck,
  Clock,
  MessageCircle,
  PhoneCall,
  Mail,
  MapPin,
  UserCheck,
  ExternalLink,
} from 'lucide-react';
import { Hero3DShowcase } from '../components/three/Hero3DShowcase';
import { VehicleFinder } from '../components/product/VehicleFinder';
import { ProductCard } from '../components/product/ProductCard';
import { FeedbackStoriesSection } from '../components/community/FeedbackStoriesSection';
import { WhatsAppCommunityCard } from '../components/community/WhatsAppCommunityCard';
import { SectionHeading, ProductCardSkeleton, EmptyState } from '../components/ui/Primitives';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../lib/api';
import { buildWhatsAppUrl, buildGoogleMapsUrl, assetUrl } from '../lib/format';
import { isStaticHosting, filterStaticProducts } from '../data/staticFallback';
import { Product } from '../types';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Cpu,
  Cog,
  Disc,
  Layers,
  Compass,
  Zap,
  Filter,
  Shield,
  Thermometer,
  GitBranch,
  CircleDot,
  Wrench,
};

export function HomePage() {
  const { settings, categories, vehicles, banners } = useSiteConfig();
  const { t } = useLanguage();
  const [featured, setFeatured] = useState<Product[]>([]);
  const [bestSellers, setBestSellers] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (isStaticHosting()) {
      setFeatured(filterStaticProducts({ featured: true }).slice(0, 8));
      setBestSellers(filterStaticProducts({ bestSeller: true }).slice(0, 4));
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    Promise.all([
      apiRequest<{ success: boolean; products: Product[] }>('/products', {
        params: { featured: true, limit: 8 },
      }),
      apiRequest<{ success: boolean; products: Product[] }>('/products', {
        params: { bestSeller: true, limit: 4 },
      }),
    ])
      .then(([featRes, bestRes]) => {
        if (!active) return;
        setFeatured(featRes.products || []);
        setBestSellers(bestRes.products || []);
      })
      .catch(() => {
        if (!active) return;
        setFeatured(filterStaticProducts({ featured: true }).slice(0, 8));
        setBestSellers(filterStaticProducts({ bestSeller: true }).slice(0, 4));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Hello B. Manoj Kumar / Royal Manoj Agencies, I would like to check spare part availability and pricing.'
  );
  const mapsUrl = buildGoogleMapsUrl(settings);

  const vehicleShowcaseCards = [
    {
      title: t('home.vcat.bolero.title'),
      subtitle: 'Bolero Pik-Up · MaxiTruck · Camper · Goods Vehicles',
      slug: 'bolero',
      tag: 'LCV Series',
      image: assetUrl('/images/vehicles/bolero-hero.jpg'),
      desc: t('home.vcat.bolero.desc'),
    },
    {
      title: t('home.vcat.eicher.title'),
      subtitle: 'Pro 2049 · Pro 2059XP · Pro 3015 · 10.59 / 11.10',
      slug: 'eicher',
      tag: 'MDV Freight',
      image: assetUrl('/images/vehicles/eicher-hero.jpg'),
      desc: t('home.vcat.eicher.desc'),
    },
    {
      title: t('home.vcat.lorry.title'),
      subtitle: '6-Wheeler · 10-Wheeler · Tipper · Multi-Axle',
      slug: 'heavy-lorry',
      tag: 'HCV Haulage',
      image: assetUrl('/images/vehicles/lorry-hero.jpg'),
      desc: t('home.vcat.lorry.desc'),
    },
    {
      title: t('home.vcat.commercial.title'),
      subtitle: 'Cross-Compatible LCV, MDV & HCV Spares',
      slug: 'commercial',
      tag: 'Universal',
      image: assetUrl('/images/vehicles/passenger-hero.jpg'),
      desc: t('home.vcat.commercial.desc'),
    },
  ];

  const benefits = [
    {
      icon: ShieldCheck,
      title: t('home.benefit1.title'),
      desc: t('home.benefit1.desc'),
    },
    {
      icon: Building2,
      title: t('home.benefit2.title'),
      desc: t('home.benefit2.desc'),
    },
    {
      icon: PackageCheck,
      title: t('home.benefit3.title'),
      desc: t('home.benefit3.desc'),
    },
    {
      icon: Clock,
      title: t('home.benefit4.title'),
      desc: t('home.benefit4.desc'),
    },
  ];

  return (
    <div className="bg-[#060B16]">
      {/* 1. Full-Screen Interactive 3D Hero */}
      <Hero3DShowcase />

      {/* 2. Vehicle Compatibility Finder */}
      <section className="relative z-30 mx-auto max-w-[1360px] px-4 pt-6 sm:px-6 md:pt-12 lg:px-10">
        <VehicleFinder />
      </section>

      {/* Active Admin Banners (only when configured) */}
      {banners.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 pt-12 sm:px-6 lg:px-10">
          <div className="grid gap-4 md:grid-cols-2">
            {banners.slice(0, 2).map((b) => (
              <div
                key={b._id}
                className="relative overflow-hidden rounded-2xl border border-[#F49B5A]/30 bg-gradient-to-br from-[#142342] via-[#0B1426] to-[#0B1426] p-6"
              >
                {b.badge && (
                  <span className="mb-2 inline-block rounded-full bg-[#F49B5A]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#F8B17C]">
                    {b.badge}
                  </span>
                )}
                <h3 className="font-display text-3xl font-bold uppercase text-white">{b.title}</h3>
                {b.subtitle && <p className="mt-1.5 text-sm text-[#96A5BD]">{b.subtitle}</p>}
                {b.ctaLink && b.ctaLabel && (
                  <Link to={b.ctaLink} className="btn-primary mt-4 py-2 text-xs">
                    {b.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Vehicle Categories */}
      <section className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-10">
        <SectionHeading
          eyebrow={t('home.vehicles.eyebrow')}
          title={t('home.vehicles.title')}
          subtitle={t('home.vehicles.subtitle')}
          action={
            <Link to="/catalog" className="btn-secondary">
              {t('home.vehicles.viewAll')} <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {vehicleShowcaseCards.map((v, i) => (
            <Link
              key={v.slug}
              to={`/catalog?vehicle=${v.slug}`}
              className="card-surface card-surface-hover group flex flex-col justify-between overflow-hidden rounded-2xl"
            >
              <div>
                <div className="preserve-dark relative aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] bg-[#060B16]">
                  <img
                    src={v.image}
                    alt={v.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1426] via-transparent to-transparent" />
                  <span className="preserve-dark absolute right-3 top-3 rounded-full border border-white/15 bg-[#060B16]/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#CCD5E3] backdrop-blur-sm">
                    0{i + 1} · {v.tag}
                  </span>
                </div>
                <div className="p-5 pb-0">
                  <h3 className="font-display text-xl font-semibold tracking-[0.005em] text-white group-hover:text-[#F8B17C]">
                    {v.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-[#F8B17C]/90">{v.subtitle}</p>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#96A5BD]">{v.desc}</p>
                </div>
              </div>
              <div className="mt-5 flex items-center gap-1.5 px-5 pb-5 text-xs font-semibold uppercase tracking-wider text-white group-hover:text-[#F8B17C]">
                {t('home.vehicles.explore')} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Component Categories */}
      <section className="border-y border-white/[0.06] bg-[#0A1224]">
        <div className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-10">
          <SectionHeading
            eyebrow={t('home.comp.eyebrow')}
            title={t('home.comp.title')}
            subtitle={t('home.comp.subtitle')}
          />

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {categories.map((cat) => {
              const Icon = ICON_MAP[cat.icon || 'Cog'] || Cog;
              return (
                <Link
                  key={cat._id}
                  to={`/catalog?category=${cat.slug}`}
                  className="card-surface card-surface-hover group flex flex-col items-start rounded-xl p-4"
                >
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CCD5E3] transition-colors group-hover:border-[#F49B5A]/40 group-hover:bg-[#F49B5A]/15 group-hover:text-[#F49B5A]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white group-hover:text-[#F49B5A]">
                    {cat.name}
                  </h3>
                  <span className="mt-1 font-mono text-[10px] text-[#6C7D99]">
                    {cat.productCount || 0} item{cat.productCount === 1 ? '' : 's'}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Featured Spare Parts */}
      <section className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-10">
        <SectionHeading
          eyebrow={t('home.featured.eyebrow')}
          title={t('home.featured.title')}
          subtitle={t('home.featured.subtitle')}
          action={
            <Link to="/catalog" className="btn-secondary">
              {t('home.featured.browseAll')} <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        ) : featured.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={t('home.featured.emptyTitle')}
            description={t('home.featured.emptyDesc')}
            action={
              <Link to="/admin" className="btn-primary">
                {t('home.featured.emptyCta')}
              </Link>
            }
          />
        )}
      </section>

      {/* 6. Best-Selling Products */}
      {bestSellers.length > 0 && (
        <section className="border-t border-white/[0.06] bg-[#0A1224]">
          <div className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-10">
            <SectionHeading
              eyebrow={t('home.popular.eyebrow')}
              title={t('home.popular.title')}
              subtitle={t('home.popular.subtitle')}
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {bestSellers.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Wholesale Benefits & Tier Explainer */}
      <section className="carbon-backdrop border-y border-white/[0.08] py-20">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="mb-2 inline-block text-[12px] font-semibold text-[#F8B17C]">
                {t('home.b2b.eyebrow')}
              </span>
              <h2 className="font-display text-3xl font-bold leading-[1.2] tracking-[0.01em] text-[#F7F5EF] sm:text-4xl">
                {t('home.b2b.title')}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#96A5BD] sm:text-base">
                {t('home.b2b.desc')}
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {[
                  { tier: 'Tier 01', range: t('home.b2b.tier1Range'), label: t('home.b2b.tier1Label'), note: t('home.b2b.tier1Note') },
                  { tier: 'Tier 02', range: t('home.b2b.tier2Range'), label: t('home.b2b.tier2Label'), note: t('home.b2b.tier2Note') },
                  { tier: 'Tier 03', range: t('home.b2b.tier3Range'), label: t('home.b2b.tier3Label'), note: t('home.b2b.tier3Note') },
                ].map((tItem) => (
                  <div key={tItem.tier} className="glass-panel rounded-xl p-4">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#F49B5A]">
                      {tItem.tier}
                    </div>
                    <div className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">{tItem.range}</div>
                    <div className="text-xs font-semibold text-[#CCD5E3]">{tItem.label}</div>
                    <div className="mt-1 text-[11px] text-[#6C7D99]">{tItem.note}</div>
                  </div>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/wholesale" className="btn-primary px-6 py-3">
                  {t('home.b2b.applyCta')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/contact" className="btn-secondary px-6 py-3">
                  {t('home.b2b.quoteCta')}
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {benefits.map((b) => (
                <div key={b.title} className="card-surface rounded-2xl p-5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#F49B5A]/15 text-[#F49B5A]">
                    <b.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                    {b.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#96A5BD]">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Customer Feedback Stories (live approved reviews + testimonials + Share Your Story modal) */}
      <FeedbackStoriesSection />

      {/* 9. Join Our WhatsApp Community */}
      <WhatsAppCommunityCard />

      {/* 10. Brands & Vehicle Compatibility Strip */}
      <section className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10">
        <div className="text-center">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#6C7D99]">
            {t('home.brands.eyebrow')}
          </span>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 sm:gap-12">
            {(vehicles.length > 0
              ? vehicles.map((v) => v.brand)
              : ['Mahindra Bolero', 'Eicher Commercial', 'Heavy Duty Lorries', 'Commercial Fleet']
            )
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .map((brand) => (
                <span
                  key={brand}
                  className="font-display text-xl font-semibold tracking-tight text-[#6C7D99] transition-colors hover:text-white sm:text-2xl"
                >
                  {brand}
                </span>
              ))}
          </div>
        </div>
      </section>

      {/* 10. About Us & Contact (Side-by-Side) */}
      <section id="about-us" className="scroll-mt-24 mx-auto max-w-[1360px] px-4 pb-20 sm:px-6 lg:px-10">
        <div className="preserve-dark relative overflow-hidden rounded-3xl border border-[#F49B5A]/35 bg-[radial-gradient(ellipse_at_85%_15%,rgba(244,155,90,0.14),transparent_52%),linear-gradient(135deg,#132342_0%,#0C162B_52%,#060B16_100%)] p-5 shadow-[0_26px_64px_-22px_rgba(2,6,18,0.85),inset_0_1px_0_rgba(252,208,173,0.18)] sm:p-9 lg:p-11">
          <div className="grid items-stretch gap-6 sm:gap-8 lg:grid-cols-12">
            {/* ABOUT US — Left Column */}
            <div className="flex min-w-0 flex-col justify-between lg:col-span-7">
              <div className="min-w-0">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F8B17C]">
                  {t('home.about.eyebrow')}
                </span>
                <h2 className="mt-2 break-words font-display text-[1.45rem] font-bold leading-[1.22] tracking-[0.01em] text-[#F7F5EF] sm:text-4xl sm:leading-[1.2]">
                  {t('home.about.title')}
                </h2>
                <p className="mt-4 max-w-2xl break-words text-[13.5px] leading-relaxed text-[#CCD5E3] sm:text-sm">
                  {t('home.about.p1')}
                </p>
                <p className="mt-3 max-w-2xl break-words text-[13.5px] leading-relaxed text-[#96A5BD] sm:text-sm">
                  {t('home.about.p2')}
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/[0.08] bg-[#060B16]/55 p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8B17C]">
                      {t('home.about.vehiclesLabel')}
                    </div>
                    <div className="mt-1 text-xs font-medium leading-snug text-[#E5EBF5]">
                      {t('home.about.vehiclesValue')}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#060B16]/55 p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8B17C]">
                      {t('home.about.serveLabel')}
                    </div>
                    <div className="mt-1 text-xs font-medium leading-snug text-[#E5EBF5]">
                      {t('home.about.serveValue')}
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#060B16]/55 p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F8B17C]">
                      {t('home.about.buyersLabel')}
                    </div>
                    <div className="mt-1 text-xs font-medium leading-snug text-[#E5EBF5]">
                      {t('home.about.buyersValue')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2.5 sm:gap-3">
                <Link to="/about" className="btn-primary min-h-[44px] flex-1 justify-center px-5 py-2.5 sm:flex-none">
                  {t('nav.about')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/catalog" className="btn-secondary min-h-[44px] flex-1 justify-center px-5 py-2.5 sm:flex-none">
                  {t('home.about.catalogBtn')}
                </Link>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-500 sm:w-auto"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {t('home.desk.whatsappBtn')}
                  </a>
                )}
              </div>
            </div>

            {/* CONTACT US — Right Column */}
            <div className="flex min-w-0 w-full flex-col justify-between rounded-2xl border border-[#F49B5A]/30 bg-[#060B16]/82 p-4 shadow-[inset_0_1px_0_rgba(252,208,173,0.1)] backdrop-blur-md sm:p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2 pb-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F8B17C]">
                    {t('nav.contact')}
                  </span>
                  <span className="text-[11px] text-[#96A5BD]">{t('home.desk.cardLabel')}</span>
                </div>
                <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F49B5A]/40 bg-[#F49B5A]/15 text-[#F8B17C]">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-lg font-bold text-[#F7F5EF]">
                      {settings.ownerName || 'B. Manoj Kumar'}
                    </div>
                    <div className="text-xs text-[#F8B17C]">
                      {t('home.desk.proprietor')} · {settings.businessName || 'Royal Manoj Agencies'}
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 text-sm">
                  {settings.phone && (
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                      className="flex min-h-[44px] min-w-0 items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[#F7F5EF] transition-colors hover:border-[#F49B5A]/40 hover:bg-[#F49B5A]/[0.07]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <PhoneCall className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                        <span className="truncate font-medium tabular-nums">{settings.phone}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#96A5BD]">{t('home.desk.call')}</span>
                    </a>
                  )}
                  {settings.secondaryPhone && (
                    <a
                      href={`tel:${settings.secondaryPhone.replace(/\s+/g, '')}`}
                      className="flex min-h-[44px] min-w-0 items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[#F7F5EF] transition-colors hover:border-[#F49B5A]/40 hover:bg-[#F49B5A]/[0.07]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <PhoneCall className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                        <span className="truncate font-medium tabular-nums">{settings.secondaryPhone}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#96A5BD]">{t('home.desk.call')}</span>
                    </a>
                  )}
                  {settings.email && (
                    <a
                      href={`mailto:${settings.email}`}
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[#F7F5EF] transition-colors hover:border-[#F49B5A]/40 hover:bg-[#F49B5A]/[0.07]"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <Mail className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                        <span className="truncate text-[13px]">{settings.email}</span>
                      </span>
                      <span className="shrink-0 text-[11px] text-[#96A5BD]">{t('home.desk.email')}</span>
                    </a>
                  )}
                  {mapsUrl ? (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[#F7F5EF] transition-colors hover:border-[#F49B5A]/40 hover:bg-[#F49B5A]/[0.07]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <MapPin className="h-4 w-4 text-[#F8B17C]" />
                        <span className="text-[13px]">{t('home.desk.visit')}</span>
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-[#96A5BD]" />
                    </a>
                  ) : (
                    <Link
                      to="/contact#location"
                      className="flex min-h-[44px] items-center justify-between rounded-lg border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[#F7F5EF] transition-colors hover:border-[#F49B5A]/40 hover:bg-[#F49B5A]/[0.07]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <MapPin className="h-4 w-4 text-[#F8B17C]" />
                        <span className="text-[13px]">{t('home.desk.visit')}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#96A5BD]" />
                    </Link>
                  )}
                </div>
              </div>

              <Link
                to="/contact"
                className="btn-secondary mt-5 min-h-[42px] w-full justify-center text-[13px]"
              >
                {t('home.desk.enquiryBtn')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
