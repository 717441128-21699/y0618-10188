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

  getKeys: () => request('/translations/keys'),
  addKey: (data) => request('/translations/keys', { method: 'POST', body: JSON.stringify(data) }),

  getTranslations: (lang) => request(`/translations/${lang}`),
  getWorkbench: (lang, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/translations/${lang}/workbench${query ? `?${query}` : ''}`);
  },
  updateEntry: (lang, data) => request(`/translations/${lang}/entry`, { method: 'PUT', body: JSON.stringify(data) }),
  batchUpdate: (lang, entries) => request(`/translations/${lang}/batch`, { method: 'PUT', body: JSON.stringify({ entries }) }),
  exportTranslations: (lang) => {
    window.open(`${API_BASE}/translations/${lang}/export`, '_blank');
  },
  importTranslations: (lang, data) => request(`/translations/${lang}/import`, { method: 'POST', body: JSON.stringify(data) }),
};
