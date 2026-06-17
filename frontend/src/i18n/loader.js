const API_BASE = '/api/translations';

const cache = new Map();
const CACHE_VERSION_KEY = 'i18n-cache-version';

function getCacheVersion() {
  try {
    return localStorage.getItem(CACHE_VERSION_KEY) || 'v1';
  } catch {
    return 'v1';
  }
}

function makeCacheKey(lang) {
  return `${lang}__${getCacheVersion()}`;
}

export function bumpCacheVersion() {
  try {
    const current = getCacheVersion();
    const num = parseInt(current.replace('v', '')) || 1;
    localStorage.setItem(CACHE_VERSION_KEY, `v${num + 1}`);
  } catch {}
  clearCache();
}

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
  const cacheKey = makeCacheKey(lang);
  if (cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }

  const [baseData, diffData] = await Promise.all([
    loadBaseLanguage(),
    loadDiffLanguage(lang),
  ]);

  const baseTranslations = baseData.translations || {};
  const diffTranslations = diffData.translations || {};

  const merged = {};
  const fallbackKeys = new Set();

  Object.keys(baseTranslations).forEach(key => {
    const baseValue = baseTranslations[key] || '';
    const diffValue = diffTranslations[key];

    if (diffValue !== undefined && diffValue !== null && String(diffValue).trim() !== '') {
      merged[key] = diffValue;
    } else {
      merged[key] = baseValue;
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

  cache.set(cacheKey, result);
  return result;
}

export function clearCache() {
  cache.clear();
}

export function clearLangCache(lang) {
  for (const key of cache.keys()) {
    if (key.startsWith(`${lang}__`)) {
      cache.delete(key);
    }
  }
}

export const i18nLoader = {
  loadLanguagePack,
  clearCache,
  clearLangCache,
  detectBrowserLanguage,
  bumpCacheVersion,
};
