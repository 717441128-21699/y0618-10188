import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, NavLink } from 'react-router-dom';
import { I18nProvider, useI18n } from './i18n/context.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { LanguageManagement } from './pages/LanguageManagement.jsx';
import { TranslationWorkbench } from './pages/TranslationWorkbench.jsx';
import { Demo } from './pages/Demo.jsx';
import { api } from './api/index.js';

function AppContent() {
  const [languages, setLanguages] = useState([]);
  const { currentLang, changeLanguage } = useI18n();

  useEffect(() => {
    const loadLanguages = async () => {
      try {
        const data = await api.getLanguages();
        setLanguages(data);
      } catch (error) {
          console.error('加载语言列表失败:', error);
        }
    };
    loadLanguages();
  }, []);

  return (
    <div className="app-container">
      <header className="header">
        <div className="header-content">
          <h1>🌐 多语言内容管理系统</h1>
          <nav className="nav">
            <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>
              演示
            </NavLink>
            <NavLink to="/languages" className={({ isActive }) => isActive ? 'active' : ''}>
              语言管理
            </NavLink>
            <NavLink to="/workbench" className={({ isActive }) => isActive ? 'active' : ''}>
              翻译工作台
            </NavLink>
            <div className="lang-selector">
              <span>语言:</span>
              <select
                value={currentLang || ''}
                onChange={e => changeLanguage(e.target.value)}
              >
                {languages.map(lang => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name}
                  </option>
                ))}
              </select>
            </div>
          </nav>
        </div>
      </header>
      <main className="main-content">
        <Routes>
        <Route path="/" element={<Demo />} />
        <Route path="/languages" element={<LanguageManagement />} />
        <Route path="/workbench" element={<TranslationWorkbench />} />
      </Routes>
      </main>
    </div>
  );
}

function App() {
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadLanguages = async () => {
      try {
        const data = await api.getLanguages();
        setLanguages(data);
      } catch (error) {
          console.error('加载语言列表失败:', error);
        } finally {
          setLoading(false);
        }
      };
    loadLanguages();
  }, []);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <HashRouter>
      <I18nProvider availableLanguages={languages}>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </I18nProvider>
    </HashRouter>
  );
}

export default App;
