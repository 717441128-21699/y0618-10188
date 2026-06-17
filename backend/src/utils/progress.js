import { store } from '../data/store.js';

export function calculateProgress(langCode) {
  const keys = store.getKeys();
  const completedStatus = store.getCompletedStatus(langCode);

  let completed = 0;
  keys.forEach(k => {
    if (completedStatus[k.key] === true) {
      completed++;
    }
  });

  const total = keys.length;
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  const publishedTranslations = store.getPublishedTranslations(langCode);
  let publishedCount = 0;
  keys.forEach(k => {
    const v = publishedTranslations[k.key];
    if (v && v.trim() !== '') {
      publishedCount++;
    }
  });

  const draftTranslations = store.getDraftTranslations(langCode);
  let draftCompleted = 0;
  keys.forEach(k => {
    const v = draftTranslations[k.key];
    if (v && v.trim() !== '') {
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
    pendingDraft: total - completed,
    pendingPublish: diff.added.length + diff.modified.length,
    publishedCount,
  };
}

export function getAllLanguagesWithProgress() {
  const languages = store.getLanguages();
  return languages.map(lang => ({
    ...lang,
    progress: calculateProgress(lang.code),
  }));
}
