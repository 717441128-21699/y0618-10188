const API_BASE = '/api';

async function request(url, options = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: '请求失败' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export const api = {
  getLanguages: () => request('/languages'),
  addLanguage: (data) => request('/languages', { method: 'POST', body: JSON.stringify(data) }),
  updateLanguage: (code, data) => request(`/languages/${code}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLanguage: (code) => request(`/languages/${code}`, { method: 'DELETE' }),
  getLanguageProgress: (code) => request(`/languages/${code}/progress`),
  getLanguageMissing: (code) => request(`/languages/${code}/missing`),
  getLanguageImportHistory: (code) => request(`/languages/${code}/import-history`),

  getKeys: () => request('/translations/keys'),
  addKey: (data) => request('/translations/keys', { method: 'POST', body: JSON.stringify(data) }),

  getTranslations: (lang) => request(`/translations/${lang}`),
  getDraftTranslations: (lang) => request(`/translations/${lang}/draft`),

  getWorkbench: (lang, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/translations/${lang}/workbench${query ? `?${query}` : ''}`);
  },

  getWorkbenchEntries: async (lang, params = {}) => {
    const result = await api.getWorkbench(lang, params);
    return result.entries || [];
  },

  updateEntry: (lang, data) => request(`/translations/${lang}/entry`, { method: 'PUT', body: JSON.stringify(data) }),
  batchUpdate: (lang, entries, completedMap) => request(`/translations/${lang}/batch`, {
    method: 'PUT',
    body: JSON.stringify({ entries, completedMap }),
  }),

  saveDraftTranslations: (lang, translationsMap, completedMap) => {
    const entries = Object.entries(translationsMap).map(([key, value]) => ({ key, value }));
    return api.batchUpdate(lang, entries, completedMap);
  },

  getPublishDiff: (lang) => request(`/translations/${lang}/diff-publish`),
  getDraftPublishedDiff: async (lang) => {
    const result = await api.getPublishDiff(lang);
    return {
      ...result,
      changedKeys: [...result.added, ...result.modified].map(item => ({
        ...item,
        type: result.added.find(a => a.key === item.key) ? 'added' : 'modified',
      })),
      totalCount: result.summary.willPublishCount,
      addedCount: result.summary.addedCount,
      modifiedCount: result.summary.modifiedCount,
    };
  },

  publishTranslations: (lang, keys) => request(`/translations/${lang}/publish`, {
    method: 'POST',
    body: JSON.stringify(keys ? { keys } : {}),
  }),
  rollbackTranslations: (lang, keys) => request(`/translations/${lang}/rollback`, {
    method: 'POST',
    body: JSON.stringify(keys ? { keys } : {}),
  }),

  exportTranslations: (lang, version = 'published') => {
    window.open(`${API_BASE}/translations/${lang}/export?version=${version}`, '_blank');
  },

  previewImport: (lang, data) => request(`/translations/${lang}/import-preview`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  importTranslations: (lang, data) => request(`/translations/${lang}/import`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  getImportHistory: (lang, limit = 20) => {
    const query = lang ? `?lang=${lang}&limit=${limit}` : `?limit=${limit}`;
    return request(`/translations/import-history${query}`);
  },
};
