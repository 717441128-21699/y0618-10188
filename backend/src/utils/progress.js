import { store } from '../data/store.js';

export function calculateProgress(langCode) {
  const keys = store.getKeys();
  const translations = store.getPublishedTranslations(langCode);

  let completed = 0;
  keys.forEach(k => {
    if (translations[k.key] && translations[k.key].trim() !== '') {
      completed++;
    }
  });

  const total = keys.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  const draftTranslations = store.getDraftTranslations(langCode);
  let draftCompleted = 0;
  keys.forEach(k => {
    if (draftTranslations[k.key] && draftTranslations[k.key].trim() !== '') {
      draftCompleted++;
    }
  });
  const draftPercentage = total > 0 ? Math.round((draftCompleted / total) * 100) : 0;

  const diff = store.getDraftPublishedDiff(langCode);

  return {
    total,
    completed,
    percentage,
    draftCompleted,
    draftPercentage,
    pendingDraft: total - draftCompleted,
    pendingPublish: diff.added.length + diff.modified.length,
  };
}

export function getAllLanguagesWithProgress() {
  const languages = store.getLanguages();
  return languages.map(lang => ({
    ...lang,
    progress: calculateProgress(lang.code),
  }));
}
