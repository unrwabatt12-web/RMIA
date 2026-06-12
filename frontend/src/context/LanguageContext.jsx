// src/context/LanguageContext.jsx
import React, { createContext, useState, useContext, useEffect, useCallback, useMemo } from 'react';
import { detectLanguage, getTranslations, AVAILABLE_LANGUAGES } from '../services/translationService';

const LanguageContext = createContext();

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState(() => detectLanguage());
  const [translations, setTranslations] = useState(() => getTranslations(language));

  useEffect(() => {
    localStorage.setItem('tbai_lang', language);
    setTranslations(getTranslations(language));

    // Update document direction for RTL languages if needed
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = useCallback((langCode) => {
    if (AVAILABLE_LANGUAGES.some(l => l.code === langCode)) {
      setLanguage(langCode);
    }
  }, []);

  // FIX: wrap t in useCallback so it only gets a new reference when the
  // language actually changes (i.e. when translations changes), not on
  // every provider render. This prevents consumers like authFetch from
  // re-creating on every render and triggering infinite fetch loops.
  const t = useCallback((key) => translations[key] || key, [translations]);

  // FIX: memoize the context value so the Provider doesn't push a new object
  // reference to every consumer on every render.
  const value = useMemo(() => ({
    language,
    setLanguage: changeLanguage,
    translations,
    t,
    availableLanguages: AVAILABLE_LANGUAGES,
  }), [language, changeLanguage, translations, t]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};