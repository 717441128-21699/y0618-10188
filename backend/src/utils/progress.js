import { store } from '../data/store.js';

export function calculateProgress(langCode) {
  const keys = store.getKeys();
  const translations = store.getTranslations(langCode);

  let completed = 0;
  keys.forEach(k => {
    if (translations[k.key] && translations[k.key].trim() !== '') {
      completed++;
    }
  });

  const total = keys.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    completed,
    percentage,
  };
}

export function getAllLanguagesWithProgress() {
  const languages = store.getLanguages();
  return languages.map(lang => ({
    ...lang,
    progress: calculateProgress(lang.code),
  }));
}
