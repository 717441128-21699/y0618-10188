import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '../../data');

const PATHS = {
  languages: path.join(DATA_DIR, 'languages.json'),
  keys: path.join(DATA_DIR, 'keys.json'),
  translations: (lang) => path.join(DATA_DIR, `translations/${lang}.json`),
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
    writeJSON(PATHS.keys, [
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
    ]);
  }

  const languages = readJSON(PATHS.languages, []);
  const keys = readJSON(PATHS.keys, []);

  const zhTrans = {};
  keys.forEach(k => {
    const map = {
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
    zhTrans[k.key] = map[k.key] || '';
  });
  if (!fs.existsSync(PATHS.translations('zh'))) {
    writeJSON(PATHS.translations('zh'), zhTrans);
  }

  if (!fs.existsSync(PATHS.translations('en'))) {
    const enTrans = {};
    keys.forEach(k => {
      const map = {
        'common.confirm': 'Confirm',
        'common.cancel': 'Cancel',
        'common.save': 'Save',
        'common.delete': 'Delete',
        'common.search': 'Search...',
        'page.home.title': 'Multilingual CMS',
        'page.home.welcome': 'Welcome to Multilingual CMS',
      };
      enTrans[k.key] = map[k.key] || '';
    });
    writeJSON(PATHS.translations('en'), enTrans);
  }

  if (!fs.existsSync(PATHS.translations('ja'))) {
    const jaTrans = {};
    keys.forEach(k => {
      const map = {
        'common.confirm': '確認',
        'common.cancel': 'キャンセル',
      };
      jaTrans[k.key] = map[k.key] || '';
    });
    writeJSON(PATHS.translations('ja'), jaTrans);
  }
}

export const store = {
  init: initData,

  getLanguages: () => readJSON(PATHS.languages, []),
  saveLanguages: (data) => writeJSON(PATHS.languages, data),

  getKeys: () => readJSON(PATHS.keys, []),
  saveKeys: (data) => writeJSON(PATHS.keys, data),

  getTranslations: (lang) => readJSON(PATHS.translations(lang), {}),
  saveTranslations: (lang, data) => writeJSON(PATHS.translations(lang), data),

  getDefaultLanguage: () => {
    const langs = readJSON(PATHS.languages, []);
    return langs.find(l => l.isDefault) || langs[0] || { code: 'zh', name: '中文' };
  },

  getTranslationPath: (lang) => PATHS.translations(lang),
};
