const API_BASE = '/api/translations';

const cache = new Map();

export function detectBrowserLanguage(availableLanguages = []) {
  const lang = navigator.language || navigator.userLanguage || 'zh';
  const shortLang = lang.split('-')[0];

  const available = availableLanguages.map(l => l.code);

  if (available.includes(lang)) return lang;
  if (available.includes(shortLang)) return shortLang;
  return available[0] || 'zh';
}

async function loadBaseLanguage() {
  const response = await fetch(`${API_BASE}/base`);
  if (!response.ok) throw new Error('加载基础语言包失败');
  return response.json();
}

async function loadDiffLanguage(lang) {
  const response = await fetch(`${API_BASE}/${lang}/diff`);
  if (!response.ok) throw new Error('加载差异语言包失败');
  return response.json();
}

export async function loadLanguagePack(lang) {
  if (cache.has(lang)) {
    return cache.get(lang);
  }

  const [baseData, diffData] = await Promise.all([
    loadBaseLanguage(),
    loadDiffLanguage(lang),
  ]);

  const baseTranslations = baseData.translations || {};
  const diffTranslations = diffData.translations || {};

  const merged = {};
  Object.keys(baseTranslations).forEach(key => {
    const baseValue = baseTranslations[key] || '';
    const diffValue = diffTranslations[key];

    if (diffValue !== undefined && diffValue !== null && diffValue.trim() !== '') {
      merged[key] = diffValue;
    } else {
      merged[key] = baseValue;
    }
  });

  const fallbackKeys = new Set();
  Object.keys(baseTranslations).forEach(key => {
    const diffValue = diffTranslations[key];
    if (diffValue === undefined || diffValue === null || diffValue.trim() === '') {
      fallbackKeys.add(key);
    }
  });

  const result = {
    lang,
    baseLanguage: baseData.baseLanguage,
    baseTranslations,
    diffTranslations,
    translations: merged,
    fallbackKeys: Array.from(fallbackKeys),
  };

  cache.set(lang, result);
  return result;
}

export function clearCache() {
  cache.clear();
}

export function clearLangCache(lang) {
  cache.delete(lang);
}

export const i18nLoader = {
  loadLanguagePack,
  clearCache,
  clearLangCache,
  detectBrowserLanguage,
};
