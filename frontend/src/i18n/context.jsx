import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { loadLanguagePack, clearCache, clearLangCache, detectBrowserLanguage, bumpCacheVersion } from './loader.js';

const I18nContext = createContext(null);

const STORAGE_KEY = 'user-preferred-language';

export function I18nProvider({ children, availableLanguages = [] }) {
  const [currentLang, setCurrentLang] = useState(null);
  const [langPack, setLangPack] = useState(null);
  const [loading, setLoading] = useState(true);

  const fallbackSet = useMemo(() => {
    if (!langPack || !langPack.fallbackKeys) return new Set();
    return new Set(langPack.fallbackKeys);
  }, [langPack]);

  const baseLangPack = useMemo(() => {
    if (!langPack || !langPack.baseTranslations) return {};
    return langPack.baseTranslations;
  }, [langPack]);

  const t = useCallback((key) => {
    if (!langPack || !langPack.translations) {
      const baseValue = baseLangPack[key];
      return baseValue !== undefined && baseValue !== null && String(baseValue).trim() !== ''
        ? baseValue
        : '';
    }
    const value = langPack.translations[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value;
    }
    const baseValue = baseLangPack[key];
    return baseValue !== undefined && baseValue !== null && String(baseValue).trim() !== ''
      ? baseValue
      : '';
  }, [langPack, baseLangPack]);

  const isFallback = useCallback((key) => {
    return fallbackSet.has(key);
  }, [fallbackSet]);

  const changeLanguage = useCallback(async (lang) => {
    setLoading(true);
    try {
      clearLangCache(lang);
      const pack = await loadLanguagePack(lang);
      setLangPack(pack);
      setCurrentLang(lang);
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (error) {
      console.error('切换语言失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTranslations = useCallback(async () => {
    if (!currentLang) return;
    setLoading(true);
    try {
      bumpCacheVersion();
      const pack = await loadLanguagePack(currentLang);
      setLangPack(pack);
    } catch (error) {
      console.error('刷新语言包失败:', error);
    } finally {
      setLoading(false);
    }
  }, [currentLang]);

  const init = useCallback(async () => {
    setLoading(true);
    try {
      const savedLang = localStorage.getItem(STORAGE_KEY);
      const detectedLang = detectBrowserLanguage(availableLanguages);
      const lang = savedLang || detectedLang;

      const pack = await loadLanguagePack(lang);
      setLangPack(pack);
      setCurrentLang(lang);
    } catch (error) {
      console.error('初始化语言包失败:', error);
    } finally {
      setLoading(false);
    }
  }, [availableLanguages]);

  useEffect(() => {
    if (availableLanguages.length > 0) {
      init();
    }
  }, [availableLanguages, init]);

  const value = {
    t,
    currentLang,
    loading,
    changeLanguage,
    isFallback,
    langPack,
    refreshTranslations,
  };

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}
