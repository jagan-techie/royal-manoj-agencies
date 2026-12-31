import { useState, useEffect } from 'react';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useLanguage } from '../../context/LanguageContext';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showTagline?: boolean;
  centered?: boolean;
}

/**
 * Reusable Royal Manoj Agencies brand lockup.
 * Automatically displays `settings.logoUrl` (uploaded via Admin Dashboard) or
 * `/images/logo.png` once placed in client/public/images/, falling back cleanly
 * to a brushed-steel geometric emblem crest until the logo file is added.
 */
export function BrandLogo({ size = 'md', showTagline = true, centered = false }: BrandLogoProps) {
  const { settings } = useSiteConfig();
  const { t } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);

  const logoSrc = settings.logoUrl?.trim() || '';

  useEffect(() => {
    setImgFailed(false);
  }, [logoSrc]);

  const sizes = {
    sm: { box: 'h-9 w-9', title: 'text-[15px]', tag: 'text-[9px]', gap: 'gap-2' },
    md: { box: 'h-8 w-8 min-[375px]:h-9 min-[375px]:w-9 sm:h-11 sm:w-11', title: 'text-[13px] min-[375px]:text-[15px] sm:text-[20px]', tag: 'text-[9.5px] sm:text-[10px]', gap: 'gap-2 sm:gap-3' },
    lg: { box: 'h-12 w-12', title: 'text-[22px]', tag: 'text-[10.5px]', gap: 'gap-3.5' },
    hero: { box: 'h-11 w-11', title: 'text-[20px] sm:text-[22px]', tag: 'text-[10px]', gap: 'gap-3' },
  }[size];

  const isRMA = (settings.businessName || '').toUpperCase().includes('ROYAL MANOJ');

  return (
    <div
      className={`inline-flex items-center ${sizes.gap} ${centered ? 'flex-col text-center' : ''}`}
    >
      {/* Logo Emblem Frame */}
      <div
        className={`preserve-dark relative ${sizes.box} shrink-0 overflow-hidden rounded-xl border border-[#F49B5A]/55 bg-gradient-to-br from-[#1C2F54] via-[#0E182D] to-[#060B16] p-0.5 shadow-[0_8px_24px_-6px_rgba(244,155,90,0.42)]`}
      >
        {logoSrc && !imgFailed ? (
          <img
            src={logoSrc}
            alt={settings.businessName || 'Royal Manoj Agencies'}
            onError={() => setImgFailed(true)}
            className="h-full w-full rounded-[10px] object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-[10px] border border-[#FCD0AD]/15 bg-gradient-to-br from-[#7C3F19]/40 via-[#0E1930] to-[#060B16]">
            {/* Midnight Navy & Light Orange crest monogram */}
            <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
              <path
                d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z"
                stroke="url(#rma_grad)"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <text
                x="18"
                y="22.5"
                textAnchor="middle"
                fill="#F7F5EF"
                fontSize="11.5"
                fontWeight="800"
                fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                letterSpacing="-0.5"
              >
                RM
              </text>
              <defs>
                <linearGradient id="rma_grad" x1="5" y1="3" x2="31" y2="33" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FCD0AD" />
                  <stop offset="0.55" stopColor="#F49B5A" />
                  <stop offset="1" stopColor="#D4783A" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        )}
      </div>

      {/* Stylish Clean Wordmark */}
      <div className={`flex min-w-0 flex-col leading-tight ${centered ? 'items-center' : ''}`}>
        <div className={`font-display ${sizes.title} whitespace-nowrap font-bold leading-[1.2] tracking-[0.005em]`}>
          {isRMA ? (
            <span className="inline-flex items-baseline gap-x-1 sm:gap-x-1.5">
              <span className="text-[#F7F5EF]">Royal Manoj</span>
              <span className="text-gradient-gold inline-block pb-[0.12em] pr-[0.04em] font-semibold leading-[1.2]">
                Agencies
              </span>
            </span>
          ) : (
            <span className="text-[#F7F5EF]">{settings.businessName || 'Royal Manoj Agencies'}</span>
          )}
        </div>
        {showTagline && (
          <span
            className={`mt-0.5 hidden ${sizes.tag} font-medium leading-normal tracking-[0.03em] text-[#96A5BD] sm:block`}
          >
            {t('brand.tagline')}
          </span>
        )}
      </div>
    </div>
  );
}
