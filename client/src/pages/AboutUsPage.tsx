import { useEffect, useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  ArrowDown,
  Building2,
  Store,
  Truck,
  Container,
  Cpu,
  Cog,
  Disc,
  Layers,
  Zap,
  Wrench,
  PackageCheck,
  Package,
  SearchCheck,
  Headphones,
  ShieldCheck,
  Target,
  Compass,
  Users,
  Images,
  X,
  ChevronLeft,
  ChevronRight,
  PhoneCall,
  Mail,
  MapPin,
  Clock,
  MessageCircle,
  ExternalLink,
  Calendar,
  Briefcase,
  CheckCircle2,
  Camera,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { assetUrl, buildGoogleMapsUrl, buildWhatsAppUrl } from '../lib/format';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Modal, Skeleton } from '../components/ui/Primitives';
import { isStaticHosting, STATIC_ABOUT } from '../data/staticFallback';
import type {
  AboutPayload,
  TeamMember,
  BusinessGalleryItem,
} from '../components/about/aboutTypes';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Building2,
  Store,
  Truck,
  Container,
  Cpu,
  Cog,
  Disc,
  Layers,
  Zap,
  Wrench,
  PackageCheck,
  Package,
  SearchCheck,
  Headphones,
  ShieldCheck,
  Target,
  Compass,
  Users,
  Briefcase,
};

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

export function AboutUsPage() {
  const { settings: siteSettings } = useSiteConfig();
  const { isAdmin } = useAuth();
  const { t } = useLanguage();
  const [data, setData] = useState<AboutPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [activeGalleryCat, setActiveGalleryCat] = useState('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    if (isStaticHosting()) {
      setData(STATIC_ABOUT);
      setError('');
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    apiRequest<{ success: boolean; about: AboutPayload }>('/about')
      .then((res) => {
        if (!active) return;
        setData(res.about);
        setError('');
      })
      .catch(() => {
        if (!active) return;
        setData(STATIC_ABOUT);
        setError('');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // SEO metadata sync
  useEffect(() => {
    if (!data?.profile) return;
    const prevTitle = document.title;
    document.title = data.profile.metaTitle || `About Us | ${data.profile.businessName}`;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc && data.profile.metaDescription) {
      metaDesc.setAttribute('content', data.profile.metaDescription);
    }
    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
    };
  }, [data]);

  const filteredGallery = useMemo(() => {
    const items = data?.gallery || [];
    if (activeGalleryCat === 'All') return items;
    return items.filter((g) => g.category === activeGalleryCat);
  }, [data, activeGalleryCat]);

  const galleryFilterCategories = useMemo(() => {
    const cats = Array.from(new Set((data?.gallery || []).map((g) => g.category)));
    return ['All', ...cats];
  }, [data]);

  // Keyboard navigation for gallery lightbox
  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filteredGallery.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + filteredGallery.length) % filteredGallery.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filteredGallery.length]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060B16] px-4 pb-20 pt-28 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1360px] space-y-6">
          <Skeleton className="h-[360px] w-full rounded-3xl" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#060B16] px-4 pt-24 text-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Unable to load About Us</h1>
          <p className="mt-2 text-sm text-[#96A5BD]">{error || 'Please try again shortly.'}</p>
        </div>
      </div>
    );
  }

  const { profile, team, gallery, capabilities, milestones } = data;
  const contact = data.contact || siteSettings;
  const waUrl = buildWhatsAppUrl(
    contact.whatsappNumber,
    `Hello ${contact.ownerName || 'B. Manoj Kumar'} / ${profile.businessName}, I would like to connect regarding commercial vehicle spare parts.`
  );
  const mapsUrl = buildGoogleMapsUrl(contact);
  const fullAddress = [
    contact.address,
    contact.city,
    contact.state,
    contact.postalCode,
    contact.country,
  ]
    .filter(Boolean)
    .join(', ');

  const visibleWhyChoose = (profile.whyChooseUs || []).filter((w) => w.isVisible);
  const lightboxItem: BusinessGalleryItem | null =
    lightboxIdx !== null ? filteredGallery[lightboxIdx] || null : null;

  return (
    <div className="bg-[#060B16] text-[#F7F5EF]">
      {/* 1. CORPORATE HERO SECTION */}
      <section className="preserve-dark relative overflow-hidden border-b border-white/[0.08] bg-[#060B16] pt-28 pb-16 sm:pt-32 sm:pb-20 lg:pb-24">
        {profile.heroImageUrl ? (
          <img
            src={assetUrl(profile.heroImageUrl)}
            alt={profile.heroImageAlt || profile.businessName}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        ) : null}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_78%_28%,rgba(244,155,90,0.16),transparent_52%),linear-gradient(125deg,#060B16_15%,rgba(12,22,43,0.92)_60%,#060B16_100%)]" />

        <div className="relative z-10 mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F49B5A]/35 bg-[#F49B5A]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FCD0AD]">
                {profile.heroEyebrow || 'ABOUT OUR BUSINESS'}
              </span>
              <h1 className="mt-5 font-display text-4xl font-bold leading-[1.15] tracking-[0.01em] text-white sm:text-5xl lg:text-[3.5rem]">
                {profile.heroHeadline || 'Driven by Trust. Powered by Quality.'}
              </h1>
              <p className="mt-5 max-w-2xl text-[15px] leading-relaxed text-[#CCD5E3] sm:text-base">
                {profile.heroSubtitle}
              </p>

              {/* Verified indicators */}
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {profile.establishedYear && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white">
                    <Calendar className="h-3.5 w-3.5 text-[#F8B17C]" />
                    Est. {profile.establishedYear}
                  </span>
                )}
                {profile.showWholesaleBadge && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#F49B5A]/30 bg-[#F49B5A]/10 px-3 py-1.5 text-xs font-semibold text-[#FCD0AD]">
                    <Building2 className="h-3.5 w-3.5" />
                    Wholesale Supply
                  </span>
                )}
                {profile.showRetailBadge && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#E5EBF5]">
                    <Store className="h-3.5 w-3.5 text-[#F8B17C]" />
                    Retail Counter
                  </span>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#business-capabilities"
                  className="btn-primary min-h-[44px] px-6 py-2.5"
                >
                  {t('about.exploreBtn')}
                  <ArrowDown className="h-4 w-4" />
                </a>
                <Link to="/catalog" className="btn-secondary min-h-[44px] px-6 py-2.5">
                  {t('about.browsePartsBtn')}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>

            {/* Right Featured Business Image Frame (only shows actual uploaded photo, otherwise clean brand card) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="lg:col-span-5"
            >
              {profile.heroImageUrl ? (
                <div className="overflow-hidden rounded-3xl border border-[#F49B5A]/30 bg-[#0E172B] shadow-[0_24px_64px_-20px_rgba(0,0,0,0.85)]">
                  <img
                    src={assetUrl(profile.heroImageUrl)}
                    alt={profile.heroImageAlt || profile.businessName}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              ) : (
                <div className="glass-panel rounded-3xl border border-[#F49B5A]/25 p-7 sm:p-8">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F8B17C]">
                    {t('about.identityLabel')}
                  </div>
                  <div className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                    {profile.businessName}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#96A5BD]">
                    Proprietor: <strong className="text-white">{contact.ownerName || 'B. Manoj Kumar'}</strong>
                  </p>
                  <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-xs text-[#CCD5E3]">
                    <div className="flex items-center gap-2.5">
                      <Truck className="h-4 w-4 shrink-0 text-[#F49B5A]" />
                      Mahindra Bolero &amp; Pickup Goods Vehicles
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Truck className="h-4 w-4 shrink-0 text-[#F49B5A]" />
                      Eicher Commercial Freight Trucks
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Container className="h-4 w-4 shrink-0 text-[#F49B5A]" />
                      Heavy Multi-Axle Trucks &amp; Lorries
                    </div>
                  </div>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className="mt-6 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#F8B17C] hover:underline"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Upload authentic business photograph in Admin → About Us
                    </Link>
                  )}
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. BUSINESS CAPABILITIES */}
      {profile.sections.showCapabilities && capabilities.length > 0 && (
        <section
          id="business-capabilities"
          className="scroll-mt-24 border-y border-white/[0.06] bg-[#091122] py-16 lg:py-20"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="mb-10 max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F49B5A]">
                {t('about.capEyebrow')}
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold leading-[1.2] tracking-[0.01em] text-white sm:text-4xl">
                {t('about.capTitle')}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#96A5BD]">
                {t('about.capDesc')}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {capabilities.map((cap) => {
                const IconComp = ICON_MAP[cap.icon] || Wrench;
                return (
                  <article
                    key={cap._id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E172B]/80 transition-all hover:border-[#F49B5A]/40 hover:bg-[#111D36]"
                  >
                    {cap.imageUrl && (
                      <div className="aspect-[16/9] overflow-hidden border-b border-white/[0.06]">
                        <img
                          src={assetUrl(cap.imageUrl)}
                          alt={cap.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F49B5A]/30 bg-[#F49B5A]/10 text-[#F8B17C]">
                        <IconComp className="h-5 w-5" />
                      </div>
                      <h3 className="mt-4 font-display text-base font-bold text-white">
                        {cap.title}
                      </h3>
                      <p className="mt-2 flex-1 text-xs leading-relaxed text-[#96A5BD]">
                        {cap.description}
                      </p>
                      {cap.catalogLink && (
                        <Link
                          to={cap.catalogLink}
                          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8B17C] transition-colors hover:text-[#FCD0AD]"
                        >
                          {t('about.capExplore')} <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 5. MEET OUR TEAM */}
      {profile.sections.showTeam && (
        <section className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-4xl">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F49B5A]">
                {t('about.teamEyebrow')}
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold leading-[1.2] uppercase tracking-[0.04em] text-white sm:text-4xl">
                {t('about.teamTitle')}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#96A5BD]">
                {t('about.teamDesc')}
              </p>
            </div>
            {isAdmin && (
              <Link to="/admin" className="btn-secondary py-2 text-xs">
                Manage Team in Admin
              </Link>
            )}
          </div>

          {team.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {team.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  onClick={() => setSelectedMember(m)}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0E172B] text-left transition-all hover:border-[#F49B5A]/45"
                >
                  <div className="aspect-[3/4] w-full overflow-hidden border-b border-white/[0.08] bg-[#0A1224]">
                    {m.imageUrl ? (
                      <img
                        src={assetUrl(m.imageUrl)}
                        alt={m.imageAlt || `${m.fullName} — ${m.designation}`}
                        loading="lazy"
                        className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(244,155,90,0.14),transparent_68%)] px-4 text-center">
                        <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-[#F49B5A]/40 bg-[#F49B5A]/12 font-display text-3xl font-bold tracking-wider text-[#FCD0AD] shadow-inner transition-transform duration-300 group-hover:scale-105">
                          {getInitials(m.fullName)}
                        </div>
                        <span className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96A5BD]">
                          {t('about.photoSoon')}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-display text-lg font-bold leading-snug text-white">
                      {m.fullName}
                    </h3>
                    <div className="mt-0.5 text-xs font-semibold text-[#F8B17C]">
                      {m.designation}
                    </div>
                    {m.bio && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#96A5BD]">
                        {m.bio}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="card-surface flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Users className="h-8 w-8 text-[#F49B5A]" />
              <p className="mt-3 max-w-md text-sm text-[#CCD5E3]">
                Team member profiles and portraits are published directly from our Admin Dashboard. No placeholder staff profiles are displayed.
              </p>
            </div>
          )}
        </section>
      )}

      {/* 6. OUR INFRASTRUCTURE GALLERY */}
      {profile.sections.showGallery && (
        <section className="border-y border-white/[0.06] bg-[#091122] py-16 lg:py-20">
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F49B5A]">
                  {t('about.infraEyebrow')}
                </span>
                <h2 className="mt-2 font-display text-3xl font-bold leading-[1.2] uppercase tracking-[0.04em] text-white sm:text-4xl">
                  {t('about.infraTitle')}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#96A5BD]">
                  {t('about.infraDesc')}
                </p>
              </div>
              {isAdmin && (
                <Link to="/admin" className="btn-secondary py-2 text-xs">
                  Upload Photos in Admin
                </Link>
              )}
            </div>

            {gallery.length > 0 ? (
              <>
                {/* Category Filter Tabs */}
                {galleryFilterCategories.length > 2 && (
                  <div className="mb-6 flex flex-wrap gap-2">
                    {galleryFilterCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveGalleryCat(cat)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                          activeGalleryCat === cat
                            ? 'border-[#F49B5A] bg-[#F49B5A] text-[#060B16]'
                            : 'border-white/10 bg-[#0E172B] text-[#96A5BD] hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                {/* Editorial Masonry-inspired Grid */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredGallery.map((img, idx) => (
                    <button
                      key={img._id}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-[#0E172B] text-left transition-all hover:border-[#F49B5A]/45 ${
                        img.isFeatured && idx === 0 ? 'sm:col-span-2 lg:col-span-2' : ''
                      }`}
                    >
                      <div
                        className={`w-full overflow-hidden ${
                          img.isFeatured && idx === 0 ? 'aspect-[16/9]' : 'aspect-[4/3]'
                        }`}
                      >
                        <img
                          src={assetUrl(img.imageUrl)}
                          alt={img.imageAlt || img.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="preserve-dark absolute inset-0 bg-gradient-to-t from-[#060B16]/90 via-transparent to-transparent" />
                      <div className="preserve-dark absolute inset-x-0 bottom-0 p-4">
                        <span className="inline-block rounded-md border border-[#F49B5A]/35 bg-[#060B16]/75 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FCD0AD]">
                          {img.category}
                        </span>
                        <h3 className="mt-1.5 font-display text-base font-bold text-white">
                          {img.title}
                        </h3>
                        {img.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#CCD5E3]">
                            {img.description}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="card-surface flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
                <Images className="h-8 w-8 text-[#F49B5A]" />
                <p className="mt-3 max-w-md text-sm text-[#CCD5E3]">
                  Authentic photographs of our shop, warehouse, shelves, inventory, and daily operations can be uploaded anytime in the Admin Dashboard under <strong>About Us Management → Infrastructure Gallery</strong>.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 7. WHY CUSTOMERS CHOOSE US */}
      {profile.sections.showWhyChooseUs && visibleWhyChoose.length > 0 && (
        <section className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
          <div className="mb-10 max-w-4xl">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F49B5A]">
              {t('about.whyEyebrow')}
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold leading-[1.2] uppercase tracking-[0.04em] text-white sm:text-4xl">
              {t('about.whyTitle')}
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleWhyChoose.map((item) => {
              const IconComp = ICON_MAP[item.icon] || ShieldCheck;
              return (
                <div
                  key={item.title}
                  className="glass-panel rounded-2xl p-6 transition-colors hover:border-[#F49B5A]/35"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F49B5A]/30 bg-[#F49B5A]/10 text-[#F8B17C]">
                    <IconComp className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#96A5BD]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 8. OPTIONAL BUSINESS JOURNEY TIMELINE (Shown only when real milestones exist) */}
      {profile.sections.showTimeline && milestones.length > 0 && (
        <section className="border-t border-white/[0.06] bg-[#091122] py-16 lg:py-20">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-10">
            <div className="mb-12 text-center">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F49B5A]">
                Our Business Journey
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold leading-[1.2] tracking-[0.01em] text-white sm:text-4xl">
                Verified Milestones
              </h2>
            </div>

            <div className="relative space-y-6 border-l border-[#F49B5A]/30 pl-6 sm:pl-8">
              {milestones.map((ms) => (
                <div key={ms._id} className="relative">
                  <span className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[#091122] bg-[#F49B5A] sm:-left-[39px]" />
                  <div className="glass-panel grid gap-5 rounded-2xl p-5 sm:grid-cols-12">
                    <div className={ms.imageUrl ? 'sm:col-span-8' : 'sm:col-span-12'}>
                      <span className="font-mono text-sm font-bold text-[#F8B17C]">{ms.year}</span>
                      <h3 className="mt-1 font-display text-xl font-bold text-white">{ms.title}</h3>
                      {ms.description && (
                        <p className="mt-2 text-sm leading-relaxed text-[#96A5BD]">
                          {ms.description}
                        </p>
                      )}
                    </div>
                    {ms.imageUrl && (
                      <div className="overflow-hidden rounded-xl border border-white/10 sm:col-span-4">
                        <img
                          src={assetUrl(ms.imageUrl)}
                          alt={`${ms.year} — ${ms.title}`}
                          loading="lazy"
                          className="aspect-[16/10] h-full w-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 9. CONTACT & BUSINESS LOCATION CTA */}
      {profile.sections.showContact && (
        <section className="mx-auto max-w-[1360px] px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
          <div className="preserve-dark overflow-hidden rounded-3xl border border-[#F49B5A]/35 bg-[radial-gradient(ellipse_at_85%_15%,rgba(244,155,90,0.14),transparent_52%),linear-gradient(135deg,#132342_0%,#0C162B_52%,#060B16_100%)] p-5 sm:p-10 lg:p-12">
            <div className="grid items-center gap-6 sm:gap-8 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F8B17C]">
                  {t('about.connectEyebrow')}
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold leading-[1.22] uppercase tracking-[0.035em] text-white sm:text-4xl">
                  {t('about.connectTitle')}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#CCD5E3]">
                  Reach {contact.ownerName || 'our team'} at {profile.businessName} for commercial vehicle spare-parts enquiries, OEM verification, or wholesale quotations.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/contact" className="btn-primary min-h-[44px] px-6 py-2.5">
                    {t('about.getInTouch')} <ArrowRight className="h-4 w-4" />
                  </Link>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-4 w-4" />
                      {t('about.waEnquiry')}
                    </a>
                  )}
                </div>
              </div>

              <div className="min-w-0 w-full space-y-2.5 rounded-2xl border border-[#F49B5A]/25 bg-[#060B16]/80 p-3.5 text-sm sm:p-5 lg:col-span-5">
                {contact.phone && (
                  <div className="space-y-1.5">
                    <a
                      href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                      className="flex min-w-0 items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-white hover:border-[#F49B5A]/40"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                      <span className="truncate tabular-nums">{contact.phone}</span>
                    </a>
                    {contact.secondaryPhone && (
                      <a
                        href={`tel:${contact.secondaryPhone.replace(/\s+/g, '')}`}
                        className="flex min-w-0 items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-white hover:border-[#F49B5A]/40"
                      >
                        <PhoneCall className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                        <span className="truncate tabular-nums">{contact.secondaryPhone}</span>
                      </a>
                    )}
                  </div>
                )}
                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="flex min-w-0 items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-white hover:border-[#F49B5A]/40"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#F8B17C]" />
                    <span className="min-w-0 break-all text-[13px] sm:truncate sm:text-sm">
                      {contact.email}
                    </span>
                  </a>
                )}
                {(fullAddress || contact.locationLabel) && (
                  <div className="flex min-w-0 items-start gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-[#CCD5E3]">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C]" />
                    <span className="min-w-0 break-words">{fullAddress || contact.locationLabel}</span>
                  </div>
                )}
                {contact.workingHours && (
                  <div className="flex min-w-0 items-start gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-[#CCD5E3]">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C]" />
                    <span className="min-w-0 break-words">{contact.workingHours}</span>
                  </div>
                )}
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[#F49B5A]/30 bg-[#F49B5A]/10 px-3.5 py-2.5 text-xs font-semibold text-[#FCD0AD] hover:bg-[#F49B5A]/20"
                  >
                    <span className="min-w-0 truncate">{t('about.openMaps')}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TEAM PROFILE MODAL */}
      <Modal
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.fullName || 'Team Member'}
        maxWidth="max-w-2xl"
      >
        {selectedMember && (
          <div className="grid gap-6 sm:grid-cols-12">
            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0A1224] sm:col-span-5">
              {selectedMember.imageUrl ? (
                <img
                  src={assetUrl(selectedMember.imageUrl)}
                  alt={selectedMember.imageAlt || selectedMember.fullName}
                  className="aspect-[3/4] h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex aspect-[3/4] flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_35%,rgba(244,155,90,0.16),transparent_68%)] p-6 text-center">
                  <div className="flex h-24 w-24 items-center justify-center rounded-2xl border border-[#F49B5A]/40 bg-[#F49B5A]/12 font-display text-3xl font-bold tracking-wider text-[#FCD0AD]">
                    {getInitials(selectedMember.fullName)}
                  </div>
                  <span className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#96A5BD]">
                    Photo Coming Soon
                  </span>
                </div>
              )}
            </div>
            <div className="space-y-3 sm:col-span-7">
              <div>
                <div className="text-sm font-semibold text-[#F8B17C]">
                  {selectedMember.designation}
                </div>
                {selectedMember.department && (
                  <div className="text-xs text-[#96A5BD]">{selectedMember.department}</div>
                )}
                {selectedMember.experience && (
                  <div className="mt-1 inline-block rounded bg-white/5 px-2 py-0.5 text-[11px] text-[#CCD5E3]">
                    Experience: {selectedMember.experience}
                  </div>
                )}
              </div>
              {selectedMember.bio && (
                <p className="text-sm leading-relaxed text-[#CCD5E3]">{selectedMember.bio}</p>
              )}
              {selectedMember.responsibilities?.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#F8B17C]">
                    Key Responsibilities
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#CCD5E3]">
                    {selectedMember.responsibilities.map((r) => (
                      <li key={r} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F49B5A]" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* FULL-SCREEN GALLERY LIGHTBOX (Keyboard + Mobile Swipe) */}
      <AnimatePresence>
        {lightboxItem && lightboxIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxItem.title}
            className="preserve-dark fixed inset-0 z-[100] flex flex-col justify-between bg-[#03060E]/96 p-4 backdrop-blur-lg sm:p-6"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartX.current === null || filteredGallery.length <= 1) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
              const delta = endX - touchStartX.current;
              if (delta < -50) {
                setLightboxIdx((lightboxIdx + 1) % filteredGallery.length);
              } else if (delta > 50) {
                setLightboxIdx(
                  (lightboxIdx - 1 + filteredGallery.length) % filteredGallery.length
                );
              }
              touchStartX.current = null;
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs text-[#96A5BD]">
                {lightboxIdx + 1} / {filteredGallery.length} · {lightboxItem.category}
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close gallery viewer"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center py-4">
              {filteredGallery.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + filteredGallery.length) % filteredGallery.length
                    )
                  }
                  aria-label="Previous image"
                  className="absolute left-0 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#0E172B]/85 text-white hover:border-[#F49B5A] sm:left-4"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              <img
                src={lightboxItem.imageUrl}
                alt={lightboxItem.imageAlt || lightboxItem.title}
                className="max-h-[72vh] max-w-full rounded-xl object-contain shadow-2xl"
              />
              {filteredGallery.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIdx((lightboxIdx + 1) % filteredGallery.length)}
                  aria-label="Next image"
                  className="absolute right-0 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#0E172B]/85 text-white hover:border-[#F49B5A] sm:right-4"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="mx-auto max-w-2xl text-center">
              <h3 className="font-display text-lg font-bold text-white">{lightboxItem.title}</h3>
              {lightboxItem.description && (
                <p className="mt-1 text-xs text-[#CCD5E3]">{lightboxItem.description}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
