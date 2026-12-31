import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AppLang, TRANSLATIONS, TranslationKey } from '../i18n/translations';

const STORAGE_KEY = 'rma_language';

interface LanguageContextValue {
  lang: AppLang;
  setLang: (next: AppLang, closePicker?: boolean) => void;
  hasSelectedLanguage: boolean;
  pickerOpen: boolean;
  openLanguagePicker: () => void;
  closeLanguagePicker: () => void;
  t: (key: TranslationKey, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStoredLang(): AppLang | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'en' || raw === 'te' || raw === 'hi') return raw;
  } catch {
    // ignore storage restriction
  }
  return null;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const initialStored = readStoredLang();
  const [lang, setLangState] = useState<AppLang>(initialStored || 'en');
  const [hasSelectedLanguage, setHasSelectedLanguage] = useState<boolean>(Boolean(initialStored));
  const [pickerOpen, setPickerOpen] = useState<boolean>(!initialStored);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: AppLang, closePicker = false) => {
    setLangState(next);
    setHasSelectedLanguage(true);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage restriction
    }
    if (closePicker) {
      setPickerOpen(false);
    }
  }, []);

  const openLanguagePicker = useCallback(() => setPickerOpen(true), []);
  const closeLanguagePicker = useCallback(() => {
    // If closing before explicitly picking, persist English default so user is not nagged again
    if (!readStoredLang()) {
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // ignore
      }
      setHasSelectedLanguage(true);
    }
    setPickerOpen(false);
  }, [lang]);

  const t = useCallback(
    (key: TranslationKey, fallback?: string) => {
      return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || fallback || key;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        hasSelectedLanguage,
        pickerOpen,
        openLanguagePicker,
        closeLanguagePicker,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
