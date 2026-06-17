import React, { useMemo } from 'react';
import { useI18n } from '../i18n/context.jsx';

function TranslatedText({ i18nKey, showKey = true }) {
  const { t, isFallback, currentLang } = useI18n();
  const text = t(i18nKey);
  const fallback = isFallback(i18nKey);

  return (
    <div className="demo-item">
      <div className="demo-label">
        {showKey && <span style={{ fontFamily: 'monospace' }}>{i18nKey}</span>}
        {fallback && (
          <span className="badge badge-warning" style={{ marginLeft: '0.5rem' }}>
            fallback
          </span>
        )}
      </div>
      <div className={`demo-value ${fallback ? 'fallback-text' : ''}`}>
        {text}
      </div>
    </div>
  );
}

export function Demo() {
  const { t, isFallback, currentLang, langPack, loading, changeLanguage } = useI18n();

  const demoKeys = useMemo(() => [
    'page.home.title',
    'page.home.welcome',
    'page.home.description',
    'page.about.title',
    'page.about.content',
    'common.confirm',
    'common.cancel',
    'common.save',
    'common.delete',
    'common.search',
    'user.login',
    'user.logout',
    'user.profile',
    'message.success',
    'message.error',
    'message.loading',
  ], []);

  const stats = useMemo(() => {
    if (!langPack) return null;

    let translated = 0;
    let fallback = 0;

    demoKeys.forEach(key => {
      if (isFallback(key)) {
        fallback++;
      } else {
        translated++;
      }
    });

    return { translated, fallback, total: demoKeys.length };
  }, [langPack, demoKeys, isFallback]);

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div>
      <h2 className="page-title">多语言演示</h2>

      <div className="card">
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ fontWeight: 500, marginRight: '0.5rem' }}>切换语言：</label>
          <select
            value={currentLang}
            onChange={e => changeLanguage(e.target.value)}
            style={{ display: 'inline-block', width: '200px' }}
          >
            <option value="zh">中文 (zh)</option>
            <option value="en">English (en)</option>
            <option value="ja">日本語 (ja)</option>
          </select>
        </div>

        <div className="stats-grid" style={{ marginTop: '1.5rem' }}>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#667eea' }}>{currentLang}</div>
            <div className="stat-label">当前语言</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#68d391' }}>{stats?.translated || 0}</div>
            <div className="stat-label">已翻译</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#fc8181' }}>{stats?.fallback || 0}</div>
            <div className="stat-label">使用 fallback</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              {stats ? Math.round((stats.translated / stats.total) * 100) : 0}%
            </div>
            <div className="stat-label">翻译覆盖率</div>
          </div>
        </div>
      </div>

      <div className="demo-section">
        <h3 style={{ marginBottom: '1.5rem', color: '#4a5568' }}>
          {t('page.home.title')}
        </h3>

        <div className="demo-content">
          {demoKeys.map(key => (
            <TranslatedText key={key} i18nKey={key} />
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '1rem', color: '#4a5568' }}>语言包加载机制说明</h3>
        <div style={{ lineHeight: 2, color: '#718096' }}>
          <p><strong style={{ color: '#1a202c' }}>1. 基础包 + 差异包合并：</strong>前端请求时，会同时加载默认语言的完整语言包（基础包）和目标语言的差异包（只包含与默认语言不同的翻译），然后在客户端合并。</p>
          <p><strong style={{ color: '#1a202c' }}>2. Fallback 机制：</strong>当目标语言的某个翻译字段为空或缺失时，系统会自动回退到默认语言（中文）的对应值。回退的文本会用灰色斜体显示，并带有 fallback 标记。</p>
          <p><strong style={{ color: '#1a202c' }}>3. 语言检测：</strong>首次访问时，系统会自动检测浏览器语言设置，并匹配可用的语言。用户手动切换的语言偏好会保存在 localStorage 中。</p>
          <p><strong style={{ color: '#1a202c' }}>4. 缓存策略：</strong>已加载的语言包会被缓存，切换语言时无需重复请求。</p>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '1rem', color: '#4a5568' }}>当前语言包详情</h3>
        <div style={{ background: '#f7fafc', padding: '1rem', borderRadius: '8px', fontFamily: 'monospace', fontSize: '0.85rem', overflow: 'auto' }}>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
            {JSON.stringify({
              currentLang,
              baseLanguage: langPack?.baseLanguage,
              baseTranslations: langPack?.baseTranslations,
              diffTranslations: langPack?.diffTranslations,
              mergedTranslations: langPack?.translations,
            }, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}
