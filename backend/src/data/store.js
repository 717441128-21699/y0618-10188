import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '../../data');

const PATHS = {
  languages: path.join(DATA_DIR, 'languages.json'),
  keys: path.join(DATA_DIR, 'keys.json'),
  draftTranslations: (lang) => path.join(DATA_DIR, `translations/${lang}.draft.json`),
  publishedTranslations: (lang) => path.join(DATA_DIR, `translations/${lang}.json`),
  completedStatus: (lang) => path.join(DATA_DIR, `translations/${lang}.completed.json`),
  importHistory: path.join(DATA_DIR, 'import-history.json'),
};

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function readJSON(filePath, defaultValue) {
  if (!fs.existsSync(filePath)) {
    return defaultValue;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    return defaultValue;
  }
}

function writeJSON(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

const DEFAULT_ZH = {
  'common.confirm': '确认',
  'common.cancel': '取消',
  'common.save': '保存',
  'common.delete': '删除',
  'common.search': '请输入关键词搜索...',
  'page.home.title': '多语言内容管理系统',
  'page.home.welcome': '欢迎使用多语言CMS',
  'page.home.description': '这是一个支持多种语言的内容管理平台，您可以轻松管理不同语言的翻译内容。',
  'page.about.title': '关于我们',
  'page.about.content': '我们致力于提供高效的多语言内容管理解决方案。',
  'user.login': '登录',
  'user.logout': '登出',
  'user.profile': '个人中心',
  'message.success': '操作成功',
  'message.error': '操作失败，请重试',
  'message.loading': '加载中...',
};

const DEFAULT_EN = {
  'common.confirm': 'Confirm',
  'common.cancel': 'Cancel',
  'common.save': 'Save',
  'common.delete': 'Delete',
  'common.search': 'Search...',
  'page.home.title': 'Multilingual CMS',
  'page.home.welcome': 'Welcome to Multilingual CMS',
};

const DEFAULT_JA = {
  'common.confirm': '確認',
  'common.cancel': 'キャンセル',
};

const DEFAULT_KEYS = [
  { key: 'common.confirm', description: '确认按钮', category: '通用' },
  { key: 'common.cancel', description: '取消按钮', category: '通用' },
  { key: 'common.save', description: '保存按钮', category: '通用' },
  { key: 'common.delete', description: '删除按钮', category: '通用' },
  { key: 'common.search', description: '搜索输入框提示', category: '通用' },
  { key: 'page.home.title', description: '首页标题', category: '页面' },
  { key: 'page.home.welcome', description: '首页欢迎语', category: '页面' },
  { key: 'page.home.description', description: '首页描述', category: '页面' },
  { key: 'page.about.title', description: '关于页面标题', category: '页面' },
  { key: 'page.about.content', description: '关于页面内容', category: '页面' },
  { key: 'user.login', description: '登录按钮', category: '用户' },
  { key: 'user.logout', description: '登出按钮', category: '用户' },
  { key: 'user.profile', description: '个人中心', category: '用户' },
  { key: 'message.success', description: '操作成功提示', category: '消息' },
  { key: 'message.error', description: '操作失败提示', category: '消息' },
  { key: 'message.loading', description: '加载中提示', category: '消息' },
];

function buildTranslationsFromMap(keys, map) {
  const result = {};
  keys.forEach(k => {
    result[k.key] = map[k.key] || '';
  });
  return result;
}

function syncKeysToTranslations(translations, keys) {
  const result = { ...translations };
  keys.forEach(k => {
    if (!(k.key in result)) {
      result[k.key] = '';
    }
  });
  return result;
}

function initData() {
  ensureDir(DATA_DIR);
  ensureDir(path.join(DATA_DIR, 'translations'));

  if (!fs.existsSync(PATHS.languages)) {
    writeJSON(PATHS.languages, [
      { code: 'zh', name: '中文', isDefault: true },
      { code: 'en', name: 'English', isDefault: false },
      { code: 'ja', name: '日本語', isDefault: false },
    ]);
  }

  if (!fs.existsSync(PATHS.keys)) {
    writeJSON(PATHS.keys, DEFAULT_KEYS);
  }

  if (!fs.existsSync(PATHS.importHistory)) {
    writeJSON(PATHS.importHistory, []);
  }

  const keys = readJSON(PATHS.keys, DEFAULT_KEYS);
  const languages = readJSON(PATHS.languages, []);

  const initLang = (code, defaultMap) => {
    const defaultTrans = buildTranslationsFromMap(keys, defaultMap);

    if (!fs.existsSync(PATHS.publishedTranslations(code))) {
      writeJSON(PATHS.publishedTranslations(code), defaultTrans);
    } else {
      const existing = readJSON(PATHS.publishedTranslations(code), {});
      const synced = syncKeysToTranslations(existing, keys);
      writeJSON(PATHS.publishedTranslations(code), synced);
    }

    if (!fs.existsSync(PATHS.draftTranslations(code))) {
      const published = readJSON(PATHS.publishedTranslations(code), defaultTrans);
      writeJSON(PATHS.draftTranslations(code), { ...published });
    } else {
      const existing = readJSON(PATHS.draftTranslations(code), {});
      const synced = syncKeysToTranslations(existing, keys);
      writeJSON(PATHS.draftTranslations(code), synced);
    }

    if (!fs.existsSync(PATHS.completedStatus(code))) {
      const completed = {};
      Object.keys(defaultTrans).forEach(key => {
        completed[key] = (defaultTrans[key] && defaultTrans[key].trim() !== '') || false;
      });
      writeJSON(PATHS.completedStatus(code), completed);
    } else {
      const existing = readJSON(PATHS.completedStatus(code), {});
      const synced = {};
      keys.forEach(k => {
        synced[k.key] = existing[k.key] === true ? true : false;
      });
      writeJSON(PATHS.completedStatus(code), synced);
    }
  };

  languages.forEach(lang => {
    if (lang.code === 'zh') initLang('zh', DEFAULT_ZH);
    else if (lang.code === 'en') initLang('en', DEFAULT_EN);
    else if (lang.code === 'ja') initLang('ja', DEFAULT_JA);
    else initLang(lang.code, {});
  });
}

export const store = {
  init: initData,

  getLanguages: () => readJSON(PATHS.languages, []),
  saveLanguages: (data) => writeJSON(PATHS.languages, data),

  getKeys: () => readJSON(PATHS.keys, []),
  saveKeys: (data) => writeJSON(PATHS.keys, data),

  getDraftTranslations: (lang) => {
    const data = readJSON(PATHS.draftTranslations(lang), {});
    const keys = readJSON(PATHS.keys, []);
    return syncKeysToTranslations(data, keys);
  },
  saveDraftTranslations: (lang, data) => writeJSON(PATHS.draftTranslations(lang), data),

  getPublishedTranslations: (lang) => {
    const data = readJSON(PATHS.publishedTranslations(lang), {});
    const keys = readJSON(PATHS.keys, []);
    return syncKeysToTranslations(data, keys);
  },
  savePublishedTranslations: (lang, data) => writeJSON(PATHS.publishedTranslations(lang), data),

  getCompletedStatus: (lang) => {
    const data = readJSON(PATHS.completedStatus(lang), {});
    const keys = readJSON(PATHS.keys, []);
    const result = {};
    keys.forEach(k => {
      result[k.key] = data[k.key] === true ? true : false;
    });
    return result;
  },
  saveCompletedStatus: (lang, data) => {
    const keys = readJSON(PATHS.keys, []);
    const result = {};
    keys.forEach(k => {
      result[k.key] = data[k.key] === true ? true : false;
    });
    writeJSON(PATHS.completedStatus(lang), result);
  },
  setCompletedForKey: (lang, key, completed) => {
    const status = store.getCompletedStatus(lang);
    status[key] = completed === true ? true : false;
    store.saveCompletedStatus(lang, status);
    return status;
  },
  setCompletedBatch: (lang, completedMap) => {
    const status = store.getCompletedStatus(lang);
    Object.keys(completedMap).forEach(key => {
      status[key] = completedMap[key] === true ? true : false;
    });
    store.saveCompletedStatus(lang, status);
    return status;
  },

  publishTranslations: (lang) => {
    const draft = store.getDraftTranslations(lang);
    writeJSON(PATHS.publishedTranslations(lang), { ...draft });
    return { ...draft };
  },

  rollbackTranslations: (lang) => {
    const published = store.getPublishedTranslations(lang);
    writeJSON(PATHS.draftTranslations(lang), { ...published });
    return { ...published };
  },

  getDiff: (lang) => {
    const defaultLang = store.getDefaultLanguage();
    const base = store.getPublishedTranslations(defaultLang.code);
    const target = store.getPublishedTranslations(lang);

    const diff = {};
    Object.keys(target).forEach(key => {
      const targetValue = target[key];
      if (targetValue && targetValue.trim() !== '' && targetValue !== base[key]) {
        diff[key] = targetValue;
      }
    });
    return diff;
  },

  getDraftPublishedDiff: (lang) => {
    const draft = store.getDraftTranslations(lang);
    const published = store.getPublishedTranslations(lang);
    const keys = store.getKeys();

    const added = [];
    const modified = [];
    const unchanged = [];

    keys.forEach(k => {
      const key = k.key;
      const d = draft[key] || '';
      const p = published[key] || '';
      const entry = {
        key,
        description: k.description,
        category: k.category,
        draftValue: d,
        publishedValue: p,
      };

      if (!p && d) {
        added.push(entry);
      } else if (d !== p) {
        modified.push(entry);
      } else {
        unchanged.push(entry);
      }
    });

    return { added, modified, unchanged };
  },

  getMissingTranslations: (lang) => {
    const keys = store.getKeys();
    const draft = store.getDraftTranslations(lang);
    const published = store.getPublishedTranslations(lang);

    const missing = [];
    keys.forEach(k => {
      const key = k.key;
      const d = draft[key] || '';
      const p = published[key] || '';
      if (!p.trim()) {
        missing.push({
          key,
          description: k.description,
          category: k.category,
          draftValue: d,
          hasDraft: !!d.trim(),
        });
      }
    });

    return missing;
  },

  getDefaultLanguage: () => {
    const langs = readJSON(PATHS.languages, []);
    return langs.find(l => l.isDefault) || langs[0] || { code: 'zh', name: '中文' };
  },

  getDraftPath: (lang) => PATHS.draftTranslations(lang),
  getPublishedPath: (lang) => PATHS.publishedTranslations(lang),

  getImportHistory: () => readJSON(PATHS.importHistory, []),
  addImportRecord: (record) => {
    const history = readJSON(PATHS.importHistory, []);
    history.unshift({
      id: Date.now(),
      timestamp: new Date().toISOString(),
      ...record,
    });
    writeJSON(PATHS.importHistory, history.slice(0, 50));
  },

  previewImport: (lang, importData) => {
    const keys = store.getKeys();
    const current = store.getDraftTranslations(lang);
    const validKeys = new Set(keys.map(k => k.key));

    const added = [];
    const overwritten = [];
    const cleared = [];
    const skipped = [];
    const invalid = [];

    Object.keys(importData).forEach(key => {
      const value = importData[key];

      if (!validKeys.has(key)) {
        invalid.push({ key, value, reason: '翻译键不存在' });
        return;
      }

      const currentValue = current[key] || '';
      const newValue = value === null || value === undefined ? '' : String(value);

      if (newValue.trim() === '') {
        if (currentValue.trim() !== '') {
          cleared.push({ key, currentValue, newValue: '', reason: '导入空值，将清空当前译文' });
        } else {
          skipped.push({ key, currentValue, newValue: '', reason: '导入值为空且当前已为空' });
        }
        return;
      }

      if (currentValue.trim() === '') {
        added.push({ key, currentValue, newValue });
      } else if (currentValue !== newValue) {
        overwritten.push({ key, currentValue, newValue });
      } else {
        skipped.push({ key, currentValue, newValue, reason: '值未变化' });
      }
    });

    return { added, overwritten, cleared, skipped, invalid };
  },
};
