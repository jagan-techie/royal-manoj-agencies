import { Link } from 'react-router-dom';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useLanguage } from '../../context/LanguageContext';
import { buildWhatsAppUrl } from '../../lib/format';

/** Official WhatsApp speech-bubble + handset glyph */
function WhatsAppLogo({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.15c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.85-.86 2.06 0 1.22.88 2.39 1.01 2.56.12.17 1.74 2.66 4.22 3.73.59.25 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.17-.48-.29z" />
    </svg>
  );
}

export function StickyWhatsApp() {
  const { settings } = useSiteConfig();
  const { t } = useLanguage();
  const waUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    'Hello, I would like to enquire about commercial vehicle spare parts.'
  );

  if (waUrl) {
    return (
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('sticky.whatsapp')}
        className="fixed right-4 z-40 flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-[#25D366]/50 bg-[#25D366] px-3 text-sm font-semibold text-white shadow-2xl shadow-emerald-950/60 touch-manipulation transition-transform hover:scale-105 hover:bg-[#1FB858] sm:right-5 sm:px-3.5"
        style={{ bottom: 'max(6.25rem, calc(env(safe-area-inset-bottom) + 5.15rem))' }}
      >
        <WhatsAppLogo className="h-5 w-5 shrink-0" />
        <span className="hidden sm:inline">{t('sticky.whatsapp')}</span>
      </a>
    );
  }

  return (
    <Link
      to="/contact"
      aria-label={t('sticky.enquiry')}
      className="fixed right-4 z-40 flex h-11 items-center gap-2 rounded-full border border-[#F49B5A]/40 bg-[#14223E]/95 px-3.5 text-xs font-semibold uppercase tracking-wider text-white shadow-2xl touch-manipulation transition-transform hover:scale-105 hover:border-[#F49B5A] sm:right-5"
      style={{ bottom: 'max(6.25rem, calc(env(safe-area-inset-bottom) + 5.15rem))' }}
    >
      <WhatsAppLogo className="h-4 w-4 shrink-0 text-[#25D366]" />
      <span className="hidden sm:inline">{t('sticky.enquiry')}</span>
    </Link>
  );
}
