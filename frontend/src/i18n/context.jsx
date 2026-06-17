import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { loadLanguagePack, clearCache, detectBrowserLanguage } from './loader.js';

const I18nContext = createContext(null);

const STORAGE_KEY = 'user-preferred-language';

export function I18nProvider({ children, availableLanguages = [] }) {
  const [currentLang, setCurrentLang] = useState(null);
  const [langPack, setLangPack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fallbackMap, setFallbackMap] = useState({});

  const getFallbackValue = useCallback((key) => {
    if (!langPack || !langPack.baseTranslations) return key;
    const baseValue = langPack.baseTranslations[key];
    return baseValue !== undefined ? baseValue : key;
  }, [langPack]);

  const t = useCallback((key, options = {}) => {
    if (!langPack || !langPack.translations) return key;

    const value = langPack.translations[key];

    if (value === undefined || value === null || value.trim() === '') {
      const fallbackValue = getFallbackValue(key);

      if (options.showFallbackIndicator !== false && fallbackValue !== key) {
        setFallbackMap(prev => ({ ...prev, [key]: true }));
      }

      return fallbackValue;
    }

    setFallbackMap(prev => {
      if (prev[key]) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return prev;
    });

    return value;
  }, [langPack, getFallbackValue]);

  const isFallback = useCallback((key) => {
    return !!fallbackMap[key];
  }, [fallbackMap]);

  const changeLanguage = useCallback(async (lang) => {
    setLoading(true);
    try {
      const pack = await loadLanguagePack(lang);
      setLangPack(pack);
      setCurrentLang(lang);
      localStorage.setItem(STORAGE_KEY, lang);
      clearCache();
    } catch (error) {
      console.error('切换语言失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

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
