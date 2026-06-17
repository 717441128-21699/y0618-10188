import express from 'express';
import fs from 'fs';
import { store } from '../data/store.js';
import { getAllLanguagesWithProgress, calculateProgress } from '../utils/progress.js';

const router = express.Router();

router.get('/', (req, res) => {
  try {
    const languages = getAllLanguagesWithProgress();
    res.json(languages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { code, name, isDefault = false } = req.body;

    if (!code || !name) {
      return res.status(400).json({ error: '语言代码和名称不能为空' });
    }

    const languages = store.getLanguages();

    if (languages.find(l => l.code === code)) {
      return res.status(400).json({ error: '语言代码已存在' });
    }

    if (isDefault) {
      languages.forEach(l => l.isDefault = false);
    }

    const newLang = { code, name, isDefault };
    languages.push(newLang);
    store.saveLanguages(languages);

    const keys = store.getKeys();
    const emptyTrans = {};
    const completedInit = {};
    keys.forEach(k => {
      emptyTrans[k.key] = '';
      completedInit[k.key] = false;
    });
    store.saveDraftTranslations(code, emptyTrans);
    store.savePublishedTranslations(code, { ...emptyTrans });
    store.saveCompletedStatus(code, completedInit);

    res.json({
      ...newLang,
      progress: calculateProgress(code),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/:code', (req, res) => {
  try {
    const { code } = req.params;
    const { name, isDefault } = req.body;

    const languages = store.getLanguages();
    const langIndex = languages.findIndex(l => l.code === code);

    if (langIndex === -1) {
      return res.status(404).json({ error: '语言不存在' });
    }

    if (isDefault) {
      languages.forEach(l => l.isDefault = false);
    }

    if (name !== undefined) languages[langIndex].name = name;
    if (isDefault !== undefined) languages[langIndex].isDefault = isDefault;

    store.saveLanguages(languages);

    res.json({
      ...languages[langIndex],
      progress: calculateProgress(code),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:code', (req, res) => {
  try {
    const { code } = req.params;

    const languages = store.getLanguages();
    const lang = languages.find(l => l.code === code);

    if (!lang) {
      return res.status(404).json({ error: '语言不存在' });
    }

    if (lang.isDefault) {
      return res.status(400).json({ error: '不能删除默认语言' });
    }

    const filtered = languages.filter(l => l.code !== code);
    store.saveLanguages(filtered);

    try {
      fs.unlinkSync(store.getDraftPath(code));
    } catch (e) {}
    try {
      fs.unlinkSync(store.getPublishedPath(code));
    } catch (e) {}

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:code/progress', (req, res) => {
  try {
    const { code } = req.params;
    const progress = calculateProgress(code);
    res.json(progress);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:code/missing', (req, res) => {
  try {
    const { code } = req.params;
    const missing = store.getMissingTranslations(code);
    res.json({
      total: missing.length,
      entries: missing,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/:code/import-history', (req, res) => {
  try {
    const { code } = req.params;
    const { limit = 20 } = req.query;
    let history = store.getImportHistory();
    history = history.filter(h => h.language === code);
    res.json(history.slice(0, parseInt(limit)));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
