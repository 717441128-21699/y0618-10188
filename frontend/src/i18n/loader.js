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

  const merged = {
    ...baseData.translations,
    ...diffData.translations,
  };

  const result = {
    lang,
    baseLanguage: baseData.baseLanguage,
    baseTranslations: baseData.translations,
    diffTranslations: diffData.translations,
    translations: merged,
  };

  cache.set(lang, result);
  return result;
}

export function clearCache() {
  cache.clear();
}

export const i18nLoader = {
  loadLanguagePack,
  clearCache,
  detectBrowserLanguage,
};
