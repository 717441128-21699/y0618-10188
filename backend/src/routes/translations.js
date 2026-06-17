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
      const trans = store.getTranslations(lang.code);
      trans[key] = '';
      store.saveTranslations(lang.code, trans);
    });

    res.json(newKey);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang', (req, res) => {
  try {
    const { lang } = req.params;
    const translations = store.getTranslations(lang);
    res.json(translations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/base', (req, res) => {
  try {
    const defaultLang = store.getDefaultLanguage();
    const baseTranslations = store.getTranslations(defaultLang.code);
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
    const baseTranslations = store.getTranslations(defaultLang.code);
    const targetTranslations = store.getTranslations(lang);

    const diff = {};
    Object.keys(targetTranslations).forEach(key => {
      if (targetTranslations[key] !== baseTranslations[key]) {
        diff[key] = targetTranslations[key];
      }
    });

    res.json({
      baseLanguage: defaultLang.code,
      targetLanguage: lang,
      translations: diff,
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
    const baseTrans = store.getTranslations(defaultLang.code);
    const targetTrans = store.getTranslations(lang);

    let entries = keys.map(k => {
      const baseValue = baseTrans[k.key] || '';
      const targetValue = targetTrans[k.key] || '';
      const isCompleted = targetValue.trim() !== '';

      return {
        key: k.key,
        description: k.description,
        category: k.category,
        baseValue,
        baseLanguage: defaultLang.code,
        targetValue,
        targetLanguage: lang,
        isCompleted,
      };
    });

    if (status === 'pending') {
      entries = entries.filter(e => !e.isCompleted);
    } else if (status === 'completed') {
      entries = entries.filter(e => e.isCompleted);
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

    const translations = store.getTranslations(lang);
    translations[key] = value;
    store.saveTranslations(lang, translations);

    res.json({ success: true, key, value });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:lang/batch', (req, res) => {
  try {
    const { lang } = req.params;
    const { entries } = req.body;

    if (!entries || !Array.isArray(entries)) {
      return res.status(400).json({ error: 'entries 必须是数组' });
    }

    const translations = store.getTranslations(lang);
    entries.forEach(e => {
      if (e.key) {
        translations[e.key] = e.value || '';
      }
    });
    store.saveTranslations(lang, translations);

    res.json({ success: true, updated: entries.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:lang/export', (req, res) => {
  try {
    const { lang } = req.params;
    const translations = store.getTranslations(lang);
    const fileName = `translations-${lang}.json`;

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.json(translations);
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

    const existing = store.getTranslations(lang);
    const merged = { ...existing, ...data };
    store.saveTranslations(lang, merged);

    const importedCount = Object.keys(data).length;
    res.json({ success: true, importedCount });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
