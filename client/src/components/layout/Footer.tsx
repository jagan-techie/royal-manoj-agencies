import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Clock, MessageCircle, User, ExternalLink, Users, Globe } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../../i18n/translations';
import { buildWhatsAppUrl, buildGoogleMapsUrl } from '../../lib/format';
import { BrandLogo } from '../ui/BrandLogo';

export function Footer() {
  const { settings } = useSiteConfig();
  const { lang, setLang, t } = useLanguage();
  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Hello Royal Manoj Agencies, I would like information about commercial vehicle spare parts.'
  );
  const communityHref =
    settings.whatsappCommunityUrl?.trim() ||
    buildWhatsAppUrl(
      settings.whatsappNumber,
      `Hello ${settings.ownerName || 'B. Manoj Kumar'}, please add me to the ${settings.businessName || 'Royal Manoj Agencies'} WhatsApp Community group.`
    );
  const mapsUrl = buildGoogleMapsUrl(settings);
  const fullAddress = [settings.address, settings.city, settings.state, settings.postalCode, settings.country]
    .filter(Boolean)
    .join(', ');
  const locationDisplay = settings.locationLabel || settings.businessName || 'Royal Manoj Agencies';

  const socialPlatforms = [
    {
      key: 'twitter',
      label: 'Twitter / X',
      href: settings.socialLinks?.twitter?.trim() || 'https://x.com',
      hoverClass: 'hover:border-sky-400/50 hover:text-sky-400',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      key: 'facebook',
      label: 'Facebook',
      href: settings.socialLinks?.facebook?.trim() || 'https://www.facebook.com',
      hoverClass: 'hover:border-blue-500/50 hover:text-blue-400',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
        </svg>
      ),
    },
    {
      key: 'telegram',
      label: 'Telegram',
      href: settings.socialLinks?.telegram?.trim() || 'https://t.me',
      hoverClass: 'hover:border-cyan-400/50 hover:text-cyan-400',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M21.944 4.19a1.15 1.15 0 0 0-1.217-.182L2.99 11.17a1.02 1.02 0 0 0 .06 1.916l4.618 1.525 1.79 5.568a.92.92 0 0 0 1.52.38l2.58-2.42 4.716 3.47a1.15 1.15 0 0 0 1.805-.69l3.01-15.42a1.15 1.15 0 0 0-.145-.909zm-4.18 3.63-7.61 6.72-.308 3.24-1.27-3.95 9.188-6.01z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      label: 'Instagram',
      href: settings.socialLinks?.instagram?.trim() || 'https://www.instagram.com/mr_explosive_mk/',
      hoverClass: 'hover:border-pink-400/50 hover:text-pink-400',
      icon: (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zm0 10.162a3.999 3.999 0 1 1 0-7.998 3.999 3.999 0 0 1 0 7.998zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
        </svg>
      ),
    },
  ];

  return (
    <footer className="border-t border-[#F49B5A]/20 bg-[#040812] text-[#96A5BD]">
      <div className="mx-auto max-w-[1360px] px-4 pb-24 pt-12 sm:px-6 lg:px-10 lg:py-14">
        <div className="grid grid-cols-1 gap-9 lg:grid-cols-[1.35fr_0.9fr_1fr_1.35fr_auto] lg:gap-10">
          {/* Brand */}
          <div>
            <div className="mb-4">
              <BrandLogo size="lg" showTagline />
            </div>
            <p className="text-sm leading-relaxed text-[#96A5BD]">{settings.tagline}</p>
            <p className="mt-3 text-xs text-[#6C7D99]">{settings.footerNote}</p>
          </div>

          {/* Mobile: Platform + Vehicle Lines side-by-side | Desktop: flat grid columns */}
          <div className="grid grid-cols-2 gap-6 lg:contents">
          {/* Quick Links */}
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-white">
              {t('footer.platform')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="hover:text-[#F49B5A]">{t('nav.showroom')}</Link></li>
              <li><Link to="/catalog" className="hover:text-[#F49B5A]">{t('nav.parts')}</Link></li>
              <li><Link to="/wholesale" className="hover:text-[#F49B5A]">{t('nav.wholesale')}</Link></li>
              <li><Link to="/track" className="hover:text-[#F49B5A]">{t('footer.trackOrder')}</Link></li>
              <li><Link to="/#customer-stories" className="hover:text-[#F49B5A]">{t('footer.stories')}</Link></li>
              <li><Link to="/about" className="hover:text-[#F49B5A]">{t('nav.about')}</Link></li>
              <li><Link to="/contact" className="hover:text-[#F49B5A]">{t('footer.contactFeedback')}</Link></li>
            </ul>
          </div>

          {/* Vehicles */}
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-white">
              {t('footer.vehicles')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/catalog?vehicle=bolero" className="hover:text-[#F49B5A]">{t('home.vcat.bolero.title')}</Link></li>
              <li><Link to="/catalog?vehicle=eicher" className="hover:text-[#F49B5A]">{t('home.vcat.eicher.title')}</Link></li>
              <li><Link to="/catalog?vehicle=heavy-lorry" className="hover:text-[#F49B5A]">{t('home.vcat.lorry.title')}</Link></li>
              <li><Link to="/catalog?vehicle=commercial" className="hover:text-[#F49B5A]">{t('home.vcat.commercial.title')}</Link></li>
            </ul>
          </div>
          </div>

          {/* Mobile: Shop Contact + Follow Us side-by-side | Desktop: flat grid columns */}
          <div className="grid grid-cols-[1fr_auto] items-start gap-5 lg:contents">
          {/* Contact & Shop Location */}
          <div className="min-w-0">
            <h4 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-white">
              {t('footer.contact')}
            </h4>
            <ul className="space-y-3 text-sm">
              {settings.ownerName && (
                <li className="flex items-start gap-2.5">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C]" />
                  <span className="text-[#F7F5EF]">
                    {t('footer.proprietor')}: <strong className="font-semibold">{settings.ownerName}</strong>
                  </span>
                </li>
              )}
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C]" />
                {settings.phone ? (
                  <div className="flex flex-col gap-0.5 tabular-nums">
                    <a href={`tel:${settings.phone.replace(/\s+/g, '')}`} className="hover:text-white">
                      {settings.phone}
                    </a>
                    {settings.secondaryPhone && (
                      <a
                        href={`tel:${settings.secondaryPhone.replace(/\s+/g, '')}`}
                        className="hover:text-white"
                      >
                        {settings.secondaryPhone}
                      </a>
                    )}
                  </div>
                ) : (
                  <span className="text-[#6C7D99]">Phone not configured yet</span>
                )}
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C]" />
                {settings.email ? (
                  <a href={`mailto:${settings.email}`} className="hover:text-white break-all">
                    {settings.email}
                  </a>
                ) : (
                  <span className="text-[#6C7D99]">Email not configured yet</span>
                )}
              </li>
              <li className="flex items-start gap-2.5">
                {mapsUrl ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open shop location in Google Maps"
                    className="group flex items-start gap-2.5 text-[#CCD5E3] transition-colors hover:text-white"
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C] transition-transform group-hover:scale-110" />
                    <span className="flex flex-col">
                      <span className="inline-flex items-center gap-1 font-medium text-white group-hover:text-[#F8B17C]">
                        {locationDisplay}
                        <ExternalLink className="h-3 w-3 opacity-70" />
                      </span>
                      {fullAddress && <span className="text-xs text-[#96A5BD]">{fullAddress}</span>}
                    </span>
                  </a>
                ) : (
                  <>
                    <Link to="/contact#location" title="Shop location" className="mt-0.5 shrink-0 text-[#F8B17C] hover:text-white">
                      <MapPin className="h-4 w-4" />
                    </Link>
                    <span className="flex flex-col">
                      <span className="font-medium text-[#CCD5E3]">{locationDisplay}</span>
                      <span className="text-xs text-[#6C7D99]">
                        {fullAddress || 'Add shop coordinates in Admin Settings'}
                      </span>
                    </span>
                  </>
                )}
              </li>
              {settings.workingHours && (
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#F8B17C]" />
                  <span>{settings.workingHours}</span>
                </li>
              )}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/20"
                >
                  <MessageCircle className="h-4 w-4" />
                  {t('footer.chatWhatsapp')}
                </a>
              )}
              {communityHref && (
                <a
                  href={communityHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#F49B5A]/30 bg-[#F49B5A]/10 px-3.5 py-2 text-xs font-semibold text-[#FCD0AD] transition-colors hover:bg-[#F49B5A]/20"
                >
                  <Users className="h-4 w-4" />
                  {t('footer.joinCommunity')}
                </a>
              )}
            </div>
          </div>

          {/* Follow Us — Vertical Icon Rail */}
          <div className="flex flex-col items-center">
            <h4 className="mb-4 whitespace-nowrap text-xs font-semibold uppercase tracking-[0.14em] text-white">
              {t('footer.followUs')}
            </h4>
            <div className="flex flex-col gap-2.5">
              {socialPlatforms.map((s) => (
                <a
                  key={s.key}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow us on ${s.label}`}
                  title={s.label}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CCD5E3] touch-manipulation transition-all hover:scale-105 ${s.hoverClass}`}
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>
          </div>
        </div>

        {/* Bottom bar with quick Language switcher */}
        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-[#6C7D99] md:flex-row">
          <span>© {new Date().getFullYear()} {settings.businessName}. {t('footer.bottomRight')}</span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Globe className="h-3.5 w-3.5 text-[#F8B17C]" />
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code, false)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold touch-manipulation transition-colors ${
                  lang === opt.code
                    ? 'border-[#F49B5A] bg-[#F49B5A] text-[#060B16]'
                    : 'border-white/10 text-[#96A5BD] hover:border-[#F49B5A]/45 hover:text-white'
                }`}
              >
                {opt.nativeLabel}
              </button>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
