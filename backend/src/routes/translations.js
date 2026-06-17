import express from 'express';
import { store } from '../data/store.js';

const router = express.Router();

router.get('/keys', (req, res) => {
  try {
    const keys = store.getKeys();
    res.json(keys);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/keys', (req, res) => {
  try {
    const { key, description, category } = req.body;

    if (!key) {
      return res.status(400).json({ error: '翻译键不能为空' });
    }

    const keys = store.getKeys();
    if (keys.find(k => k.key === key)) {
      return res.status(400).json({ error: '翻译键已存在' });
    }

    const newKey = { key, description: description || '', category: category || '未分类' };
    keys.push(newKey);
    store.saveKeys(keys);

    const languages = store.getLanguages();
    languages.forEach(lang => {
      const draft = store.getDraftTranslations(lang.code);
      draft[key] = '';
      store.saveDraftTranslations(lang.code, draft);

      const published = store.getPublishedTranslations(lang.code);
      published[key] = '';
      store.savePublishedTranslations(lang.code, published);

      const completed = store.getCompletedStatus(lang.code);
      completed[key] = false;
      store.saveCompletedStatus(lang.code, completed);
    });

    res.json(newKey);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang', (req, res) => {
  try {
    const { lang } = req.params;
    const translations = store.getPublishedTranslations(lang);
    res.json(translations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/draft', (req, res) => {
  try {
    const { lang } = req.params;
    const translations = store.getDraftTranslations(lang);
    res.json(translations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/base', (req, res) => {
  try {
    const defaultLang = store.getDefaultLanguage();
    const baseTranslations = store.getPublishedTranslations(defaultLang.code);
    res.json({
      baseLanguage: defaultLang.code,
      translations: baseTranslations,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/diff', (req, res) => {
  try {
    const { lang } = req.params;
    const defaultLang = store.getDefaultLanguage();
    const diff = store.getDiff(lang);

    res.json({
      baseLanguage: defaultLang.code,
      targetLanguage: lang,
      translations: diff,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/missing', (req, res) => {
  try {
    const { lang } = req.params;
    const missing = store.getMissingTranslations(lang);
    res.json({
      total: missing.length,
      entries: missing,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/workbench', (req, res) => {
  try {
    const { lang } = req.params;
    const { status, category } = req.query;

    const keys = store.getKeys();
    const defaultLang = store.getDefaultLanguage();
    const baseTrans = store.getPublishedTranslations(defaultLang.code);
    const draftTrans = store.getDraftTranslations(lang);
    const publishedTrans = store.getPublishedTranslations(lang);
    const completedStatus = store.getCompletedStatus(lang);

    let entries = keys.map(k => {
      const baseValue = baseTrans[k.key] || '';
      const draftValue = draftTrans[k.key] || '';
      const publishedValue = publishedTrans[k.key] || '';
      const completed = completedStatus[k.key] === true;
      const isDraftCompleted = draftValue.trim() !== '';
      const isPublishedCompleted = publishedValue.trim() !== '';
      const hasDiff = draftValue !== publishedValue;

      let publishStatus = 'synced';
      if (!isPublishedCompleted && isDraftCompleted) publishStatus = 'draft-only';
      else if (hasDiff) publishStatus = 'modified';
      else if (!isDraftCompleted) publishStatus = 'pending';

      return {
        key: k.key,
        description: k.description,
        category: k.category,
        baseValue,
        defaultValue: baseValue,
        baseLanguage: defaultLang.code,
        draftValue,
        publishedValue,
        targetLanguage: lang,
        completed,
        isDraftCompleted,
        isPublishedCompleted,
        publishStatus,
        hasDiff,
      };
    });

    if (status === 'pending') {
      entries = entries.filter(e => !e.completed);
    } else if (status === 'draft') {
      entries = entries.filter(e => e.isDraftCompleted && !e.isPublishedCompleted);
    } else if (status === 'modified') {
      entries = entries.filter(e => e.hasDiff);
    } else if (status === 'published') {
      entries = entries.filter(e => e.isPublishedCompleted && !e.hasDiff);
    }

    if (category && category !== 'all') {
      entries = entries.filter(e => e.category === category);
    }

    const categories = [...new Set(keys.map(k => k.category))];

    res.json({
      total: entries.length,
      categories,
      entries,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:lang/entry', (req, res) => {
  try {
    const { lang } = req.params;
    const { key, value } = req.body;

    if (!key) {
      return res.status(400).json({ error: '翻译键不能为空' });
    }

    const translations = store.getDraftTranslations(lang);
    translations[key] = value;
    store.saveDraftTranslations(lang, translations);

    res.json({ success: true, key, value });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:lang/batch', (req, res) => {
  try {
    const { lang } = req.params;
    const { entries, completedMap } = req.body;

    const translations = store.getDraftTranslations(lang);
    const updated = [];
    if (entries && Array.isArray(entries)) {
      entries.forEach(e => {
        if (e.key) {
          const newValue = e.value === null || e.value === undefined ? '' : String(e.value);
          translations[e.key] = newValue;
          updated.push(e.key);
        }
      });
      store.saveDraftTranslations(lang, translations);
    }

    let savedCompleted = [];
    if (completedMap && typeof completedMap === 'object') {
      store.setCompletedBatch(lang, completedMap);
      savedCompleted = Object.keys(completedMap);
    }

    res.json({
      success: true,
      updated: updated.length,
      updatedKeys: updated,
      completedUpdated: savedCompleted.length,
      completedKeys: savedCompleted,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/diff-publish', (req, res) => {
  try {
    const { lang } = req.params;
    const diff = store.getDraftPublishedDiff(lang);
    res.json({
      added: diff.added,
      modified: diff.modified,
      unchanged: diff.unchanged,
      summary: {
        addedCount: diff.added.length,
        modifiedCount: diff.modified.length,
        unchangedCount: diff.unchanged.length,
        willPublishCount: diff.added.length + diff.modified.length,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:lang/publish', (req, res) => {
  try {
    const { lang } = req.params;
    const { keys: targetKeys } = req.body;

    const diff = store.getDraftPublishedDiff(lang);
    const draft = store.getDraftTranslations(lang);
    const published = store.getPublishedTranslations(lang);

    let toPublish = [...diff.added, ...diff.modified];
    if (targetKeys && targetKeys.length > 0) {
      toPublish = toPublish.filter(e => targetKeys.includes(e.key));
    }

    toPublish.forEach(e => {
      published[e.key] = draft[e.key] || '';
    });
    store.savePublishedTranslations(lang, published);

    res.json({
      success: true,
      publishedCount: toPublish.length,
      publishedKeys: toPublish.map(e => e.key),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:lang/rollback', (req, res) => {
  try {
    const { lang } = req.params;
    const { keys: targetKeys } = req.body;

    const diff = store.getDraftPublishedDiff(lang);
    const draft = store.getDraftTranslations(lang);
    const published = store.getPublishedTranslations(lang);

    let toRollback = [...diff.added, ...diff.modified];
    if (targetKeys && targetKeys.length > 0) {
      toRollback = toRollback.filter(e => targetKeys.includes(e.key));
    }

    toRollback.forEach(e => {
      draft[e.key] = published[e.key] || '';
    });
    store.saveDraftTranslations(lang, draft);

    res.json({
      success: true,
      rolledBackCount: toRollback.length,
      rolledBackKeys: toRollback.map(e => e.key),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/export', (req, res) => {
  try {
    const { lang } = req.params;
    const { version = 'published' } = req.query;

    const translations = version === 'draft'
      ? store.getDraftTranslations(lang)
      : store.getPublishedTranslations(lang);

    const fileName = `translations-${lang}-${version}.json`;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.json(translations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:lang/import-preview', (req, res) => {
  try {
    const { lang } = req.params;
    const data = req.body;

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return res.status(400).json({ error: '导入数据必须是JSON对象' });
    }

    const preview = store.previewImport(lang, data);
    res.json({
      summary: {
        total: Object.keys(data).length,
        addedCount: preview.added.length,
        overwrittenCount: preview.overwritten.length,
        clearedCount: preview.cleared.length,
        skippedCount: preview.skipped.length,
        invalidCount: preview.invalid.length,
        willProcess: preview.added.length + preview.overwritten.length + preview.cleared.length,
      },
      added: preview.added,
      overwritten: preview.overwritten,
      cleared: preview.cleared,
      skipped: preview.skipped,
      invalid: preview.invalid,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/:lang/import', (req, res) => {
  try {
    const { lang } = req.params;
    const data = req.body;

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return res.status(400).json({ error: '导入数据必须是JSON对象' });
    }

    const preview = store.previewImport(lang, data);
    const existing = store.getDraftTranslations(lang);

    const successful = [];
    const failed = [];
    const skipped = [];

    [...preview.added, ...preview.overwritten, ...preview.cleared].forEach(item => {
      try {
        const newValue = item.newValue === null || item.newValue === undefined ? '' : String(item.newValue);
        existing[item.key] = newValue;
        successful.push(item.key);
      } catch (e) {
        failed.push({ key: item.key, reason: e.message });
      }
    });

    preview.skipped.forEach(item => skipped.push({ key: item.key, reason: item.reason }));
    preview.invalid.forEach(item => failed.push({ key: item.key, reason: item.reason }));

    store.saveDraftTranslations(lang, existing);

    if (preview.cleared.length > 0) {
      const clearCompletedMap = {};
      preview.cleared.forEach(item => {
        clearCompletedMap[item.key] = false;
      });
      store.setCompletedBatch(lang, clearCompletedMap);
    }

    store.addImportRecord({
      language: lang,
      totalCount: Object.keys(data).length,
      successfulCount: successful.length,
      failedCount: failed.length,
      skippedCount: skipped.length,
      successfulKeys: successful,
      failedKeys: failed,
      skippedKeys: skipped,
    });

    res.json({
      success: true,
      summary: {
        total: Object.keys(data).length,
        successful: successful.length,
        failed: failed.length,
        skipped: skipped.length,
        added: preview.added.filter(a => successful.includes(a.key)).length,
        overwritten: preview.overwritten.filter(a => successful.includes(a.key)).length,
        cleared: preview.cleared.filter(a => successful.includes(a.key)).length,
      },
      successful,
      failed,
      skipped,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/import-history', (req, res) => {
  try {
    const { lang, limit = 20 } = req.query;
    let history = store.getImportHistory();
    if (lang) {
      history = history.filter(h => h.language === lang);
    }
    res.json(history.slice(0, parseInt(limit)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
