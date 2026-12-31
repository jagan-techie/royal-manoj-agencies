import { AnimatePresence, motion } from 'framer-motion';
import { Globe, Check, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../../i18n/translations';
import { BrandLogo } from './BrandLogo';

export function LanguagePickerModal() {
  const { lang, setLang, pickerOpen, closeLanguagePicker, hasSelectedLanguage, t } = useLanguage();

  return (
    <AnimatePresence>
      {pickerOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeLanguagePicker}
            className="absolute inset-0 bg-[#040812]/82 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lang-picker-title"
            className="glass-panel relative z-10 w-full max-w-md rounded-t-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-7"
          >
            {hasSelectedLanguage && (
              <button
                type="button"
                onClick={closeLanguagePicker}
                aria-label="Close language selector"
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-[#96A5BD] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            )}

            <div className="mb-5 flex flex-col items-center text-center">
              <BrandLogo size="sm" showTagline={false} centered />
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#F49B5A]/30 bg-[#F49B5A]/12 px-3 py-1 text-[11px] font-medium text-[#FCD0AD]">
                <Globe className="h-3.5 w-3.5" />
                English · తెలుగు · हिन्दी
              </div>
              <h2
                id="lang-picker-title"
                className="mt-3 font-display text-2xl font-bold text-[#F7F5EF]"
              >
                {t('lang.chooseTitle')}
              </h2>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#96A5BD]">
                {t('lang.chooseSubtitle')}
              </p>
            </div>

            <div className="space-y-2.5">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code, true)}
                    className={`flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all touch-manipulation active:scale-[0.99] ${
                      active
                        ? 'border-[#F49B5A] bg-[#F49B5A]/15 shadow-[0_0_0_1px_rgba(244,155,90,0.28)]'
                        : 'border-white/10 bg-[#060B16]/55 hover:border-[#F49B5A]/45 hover:bg-[#13223D]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                          active
                            ? 'bg-[#F49B5A] text-[#060B16]'
                            : 'border border-white/10 bg-white/[0.05] text-[#FCD0AD]'
                        }`}
                      >
                        {opt.shortLabel}
                      </span>
                      <div>
                        <div className="text-base font-bold leading-snug text-[#F7F5EF]">
                          {opt.nativeLabel}
                        </div>
                        <div className="text-xs text-[#96A5BD]">{opt.subtitle}</div>
                      </div>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                        active
                          ? 'border-[#F49B5A] bg-[#F49B5A] text-[#060B16]'
                          : 'border-white/20 text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
