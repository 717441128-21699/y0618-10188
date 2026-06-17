import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { useToast } from '../components/Toast.jsx';
import { useI18n } from '../i18n/context.jsx';
import { Modal } from '../components/Modal.jsx';

const STATUS_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待翻译' },
  { value: 'draft', label: '草稿未发布' },
  { value: 'modified', label: '草稿已修改' },
  { value: 'synced', label: '已发布同步' },
];

const PUBLISH_STATUS_CONFIG = {
  pending: { label: '待翻译', className: 'badge badge-danger', icon: '○' },
  'draft-only': { label: '草稿未发布', className: 'badge badge-warning', icon: '●' },
  modified: { label: '草稿已修改', className: 'badge badge-warning', icon: '◉' },
  synced: { label: '已发布同步', className: 'badge badge-success', icon: '✓' },
};

export function TranslationWorkbench() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [languages, setLanguages] = useState([]);
  const [defaultLang, setDefaultLang] = useState('zh');
  const [selectedLang, setSelectedLang] = useState(searchParams.get('lang') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [showRollbackConfirm, setShowRollbackConfirm] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [diffData, setDiffData] = useState(null);
  const [editingRef, setEditingRef] = useState(null);
  const highlightRef = useRef(null);
  const { refreshTranslations } = useI18n();
  const { showToast } = useToast();

  useEffect(() => {
    api.getLanguages().then(langs => {
      setLanguages(langs);
      const def = langs.find(l => l.isDefault) || langs[0];
      if (def) {
        setDefaultLang(def.code);
        if (!selectedLang) {
          setSelectedLang(def.code);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (selectedLang) {
      loadEntries();
    }
  }, [selectedLang]);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      highlightRef.current.classList.add('highlight-row');
      setTimeout(() => {
        if (highlightRef.current) {
          highlightRef.current.classList.remove('highlight-row');
        }
      }, 2000);
    }
  }, [entries]);

  const loadEntries = async () => {
    try {
      setLoading(true);
      const data = await api.getWorkbenchEntries(selectedLang);
      setEntries(data);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const categories = useMemo(() => {
    const cats = [...new Set(entries.map(e => e.category))];
    return ['all', ...cats];
  }, [entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      if (statusFilter !== 'all' && entry.publishStatus !== statusFilter) {
        if (!(statusFilter === 'pending' && entry.publishStatus === 'pending') &&
            !(statusFilter === 'draft' && (entry.publishStatus === 'draft-only' || entry.publishStatus === 'modified')) &&
            !(statusFilter === 'modified' && entry.publishStatus === 'modified')) {
          return false;
        }
      }
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return entry.key.toLowerCase().includes(q) ||
          (entry.description || '').toLowerCase().includes(q) ||
          (entry.draftValue || '').toLowerCase().includes(q) ||
          (entry.publishedValue || '').toLowerCase().includes(q) ||
          (entry.baseValue || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [entries, statusFilter, categoryFilter, searchQuery]);

  const dirtyEntries = useMemo(() => {
    return entries.filter(e => e._dirty);
  }, [entries]);

  const dirtyCompletedEntries = useMemo(() => {
    return entries.filter(e => e._completedDirty);
  }, [entries]);

  const pendingPublishCount = useMemo(() => {
    return entries.filter(e => e.publishStatus === 'draft-only' || e.publishStatus === 'modified').length;
  }, [entries]);

  const handleValueChange = (key, value) => {
    setEntries(prev => prev.map(e => {
      if (e.key === key) {
        return { ...e, draftValue: value, _dirty: true, publishStatus: e.publishStatus === 'synced' ? 'modified' : e.publishStatus };
      }
      return e;
    }));
  };

  const handleStatusChange = (key, completed) => {
    setEntries(prev => prev.map(e => {
      if (e.key === key) {
        return { ...e, completed, _completedDirty: true };
      }
      return e;
    }));
  };

  const handleSaveAll = async () => {
    const anyDirty = dirtyEntries.length > 0 || dirtyCompletedEntries.length > 0;
    if (!anyDirty) {
      showToast('没有需要保存的更改', 'info');
      return;
    }
    try {
      setSaving(true);
      const translations = {};
      dirtyEntries.forEach(e => {
        translations[e.key] = e.draftValue;
      });
      const completedMap = {};
      dirtyCompletedEntries.forEach(e => {
        completedMap[e.key] = e.completed;
      });
      await api.saveDraftTranslations(selectedLang, translations, completedMap);
      setEntries(prev => prev.map(e => ({ ...e, _dirty: false, _completedDirty: false })));
      showToast(`成功保存 ${dirtyEntries.length} 条翻译，${dirtyCompletedEntries.length} 条完成状态`, 'success');
      await loadEntries();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishAll = async () => {
    if (pendingPublishCount === 0) {
      showToast('没有待发布的草稿', 'info');
      return;
    }
    try {
      setPublishing(true);
      await api.publishTranslations(selectedLang);
      await refreshTranslations();
      showToast(`成功发布 ${pendingPublishCount} 条翻译到前台`, 'success');
      await loadEntries();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setPublishing(false);
      setShowPublishConfirm(false);
    }
  };

  const handleRollback = async () => {
    try {
      setPublishing(true);
      await api.rollbackTranslations(selectedLang);
      showToast('已将草稿回滚到上一次发布的版本', 'success');
      await loadEntries();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setPublishing(false);
      setShowRollbackConfirm(false);
    }
  };

  const handleViewDiff = async () => {
    try {
      const diff = await api.getDraftPublishedDiff(selectedLang);
      setDiffData(diff);
      setShowDiffModal(true);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleLangChange = (lang) => {
    setSelectedLang(lang);
    const params = new URLSearchParams(searchParams);
    params.set('lang', lang);
    setSearchParams(params);
  };

  const handleStatusFilterChange = (status) => {
    setStatusFilter(status);
    const params = new URLSearchParams(searchParams);
    params.set('status', status);
    setSearchParams(params);
  };

  const handleSearchChange = (q) => {
    setSearchQuery(q);
    const params = new URLSearchParams(searchParams);
    if (q) params.set('search', q);
    else params.delete('search');
    setSearchParams(params);
  };

  const currentLangObj = languages.find(l => l.code === selectedLang);
  const isDefaultLang = selectedLang === defaultLang;

  if (loading && entries.length === 0) {
    return (
      <div className="loading">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 className="page-title" style={{ marginBottom: '0.5rem' }}>翻译工作台</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.9rem', color: '#718096' }}>
              当前语言：
            </span>
            <select
              value={selectedLang}
              onChange={e => handleLangChange(e.target.value)}
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}
            >
              {languages.map(l => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.code})
                </option>
              ))}
            </select>
            {currentLangObj && (
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <span className="badge badge-success">
                  已发布 {currentLangObj.progress?.completed || 0}/{currentLangObj.progress?.total || 0}
                </span>
                <span className="badge badge-warning">
                  草稿 {currentLangObj.progress?.draftCompleted || 0}/{currentLangObj.progress?.total || 0}
                </span>
                {!isDefaultLang && pendingPublishCount > 0 && (
                  <span className="badge badge-danger">待发布 {pendingPublishCount}</span>
                )}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {!isDefaultLang && (
            <>
              <button
                className="btn btn-secondary"
                onClick={handleViewDiff}
                disabled={pendingPublishCount === 0}
              >
                查看差异
              </button>
              <button
                className="btn btn-outline"
                onClick={() => setShowRollbackConfirm(true)}
                disabled={pendingPublishCount === 0 || publishing}
              >
                回滚草稿
              </button>
              <button
                className="btn btn-success"
                onClick={() => setShowPublishConfirm(true)}
                disabled={pendingPublishCount === 0 || publishing}
              >
                {publishing ? '发布中...' : `发布草稿 (${pendingPublishCount})`}
              </button>
            </>
          )}
          <button
            className="btn btn-primary"
            onClick={handleSaveAll}
            disabled={(dirtyEntries.length === 0 && dirtyCompletedEntries.length === 0) || saving}
          >
            {saving ? '保存中...' : `保存全部 (${dirtyEntries.length + dirtyCompletedEntries.length})`}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="搜索翻译键、描述或内容..."
            value={searchQuery}
            onChange={e => handleSearchChange(e.target.value)}
            style={{ flex: '1 1 300px', padding: '0.6rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}
          />
          <select
            value={statusFilter}
            onChange={e => handleStatusFilterChange(e.target.value)}
            style={{ padding: '0.6rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}
          >
            {STATUS_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            style={{ padding: '0.6rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat === 'all' ? '全部分类' : cat}</option>
            ))}
          </select>
          <span style={{ color: '#718096', fontSize: '0.9rem' }}>
            显示 {filteredEntries.length} 条（共 {entries.length} 条）
          </span>
        </div>
      </div>

      <div className="card">
        {isDefaultLang && (
          <div style={{
            padding: '0.75rem 1rem',
            background: '#ebf8ff',
            borderRadius: '8px',
            marginBottom: '1rem',
            color: '#2b6cb0',
            fontSize: '0.9rem',
          }}>
            ℹ️ 当前编辑的是默认语言（基础语言包），保存后会立即作为其他语言的 fallback 基准。
          </div>
        )}

        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th style={{ width: '60px' }}>状态</th>
                <th style={{ width: '180px' }}>翻译键</th>
                <th style={{ width: '200px' }}>默认语言（{defaultLang}）</th>
                {!isDefaultLang && <th style={{ width: '200px' }}>已发布版本</th>}
                <th>翻译内容（草稿）</th>
                <th style={{ width: '60px' }}>完成</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map(entry => {
                const statusConfig = PUBLISH_STATUS_CONFIG[entry.publishStatus] || PUBLISH_STATUS_CONFIG.pending;
                const showDraftDiff = !isDefaultLang && entry.hasDiff && entry.publishedValue && entry.draftValue && entry.draftValue !== entry.publishedValue;
                const setRef = (el) => {
                  if (searchQuery && (entry.key === searchQuery || entry.key.toLowerCase().includes(searchQuery.toLowerCase()))) {
                    highlightRef.current = el;
                  }
                };

                return (
                  <tr
                    key={entry.key}
                    ref={setRef}
                    style={entry._dirty ? { background: '#fffbeb' } : {}}
                  >
                    <td style={{ textAlign: 'center' }}>
                      <span
                        className={statusConfig.className}
                        title={statusConfig.label}
                        style={{ cursor: 'help' }}
                      >
                        {statusConfig.icon}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600 }}>
                        {entry.key}
                      </div>
                      {entry.description && (
                        <div style={{ fontSize: '0.75rem', color: '#718096', marginTop: '0.25rem' }}>
                          {entry.description}
                        </div>
                      )}
                      <div style={{ fontSize: '0.7rem', color: '#a0aec0', marginTop: '0.25rem' }}>
                        分类: {entry.category}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.9rem', color: '#4a5568', whiteSpace: 'pre-wrap' }}>
                        {entry.baseValue || <span style={{ color: '#a0aec0' }}>（无）</span>}
                      </div>
                    </td>
                    {!isDefaultLang && (
                      <td>
                        {entry.publishedValue ? (
                          <div style={{
                            fontSize: '0.9rem',
                            color: '#48bb78',
                            background: '#f0fff4',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '4px',
                            whiteSpace: 'pre-wrap',
                          }}>
                            {entry.publishedValue}
                          </div>
                        ) : (
                          <span style={{ color: '#a0aec0', fontSize: '0.85rem' }}>（未发布）</span>
                        )}
                      </td>
                    )}
                    <td>
                      <div style={{ position: 'relative' }}>
                        <textarea
                          value={entry.draftValue || ''}
                          onChange={e => handleValueChange(entry.key, e.target.value)}
                          onFocus={() => setEditingRef(entry.key)}
                          onBlur={() => setEditingRef(null)}
                          rows={editingRef === entry.key ? 4 : 2}
                          style={{
                            width: '100%',
                            padding: '0.5rem',
                            borderRadius: '6px',
                            border: entry._dirty ? '2px solid #f6ad55' : '1px solid #e2e8f0',
                            fontSize: '0.9rem',
                            fontFamily: 'inherit',
                            resize: 'vertical',
                            transition: 'all 0.2s',
                            ...(showDraftDiff ? { background: '#fffaf0' } : {}),
                          }}
                          placeholder="请输入翻译内容..."
                        />
                        {showDraftDiff && (
                          <div style={{
                            position: 'absolute',
                            top: '-6px',
                            right: '-6px',
                            fontSize: '0.7rem',
                            background: '#f6ad55',
                            color: 'white',
                            padding: '2px 6px',
                            borderRadius: '10px',
                          }}>
                            已修改
                          </div>
                        )}
                      </div>
                      {entry._dirty && (
                        <div style={{ fontSize: '0.75rem', color: '#ed8936', marginTop: '0.25rem' }}>
                          ● 已修改，点击"保存全部"保存草稿
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={entry.completed || false}
                        onChange={e => handleStatusChange(entry.key, e.target.checked)}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredEntries.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">📝</div>
            <p>没有匹配的翻译条目</p>
            {searchQuery && (
              <button
                className="btn btn-secondary"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setCategoryFilter('all');
                }}
              >
                清除筛选
              </button>
            )}
          </div>
        )}
      </div>

      <Modal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        title="确认发布"
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setShowPublishConfirm(false)}>取消</button>
            <button className="btn btn-success" onClick={handlePublishAll} disabled={publishing}>
              {publishing ? '发布中...' : '确认发布'}
            </button>
          </>
        }
      >
        <p>确定要将所有草稿发布到前台语言包吗？</p>
        <p style={{ color: '#718096', fontSize: '0.9rem' }}>
          发布后，翻译内容将立即对所有前台用户可见。共有 <strong>{pendingPublishCount}</strong> 条草稿待发布。
        </p>
      </Modal>

      <Modal
        isOpen={showRollbackConfirm}
        onClose={() => setShowRollbackConfirm(false)}
        title="确认回滚"
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setShowRollbackConfirm(false)}>取消</button>
            <button className="btn btn-danger" onClick={handleRollback} disabled={publishing}>
              {publishing ? '回滚中...' : '确认回滚'}
            </button>
          </>
        }
      >
        <p>确定要回滚所有草稿吗？</p>
        <p style={{ color: '#718096', fontSize: '0.9rem' }}>
          回滚后，所有草稿内容将被替换为上一次发布的版本，未发布的更改将丢失。
        </p>
      </Modal>

      <Modal
        isOpen={showDiffModal}
        onClose={() => setShowDiffModal(false)}
        title={`草稿 vs 已发布 差异对比 - ${currentLangObj?.name}`}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setShowDiffModal(false)}>关闭</button>
            <button
              className="btn btn-success"
              onClick={() => {
                setShowDiffModal(false);
                setShowPublishConfirm(true);
              }}
              disabled={!diffData || diffData.changedKeys.length === 0}
            >
              发布所有差异
            </button>
          </>
        }
      >
        {diffData ? (
          <div>
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
              <div className="stat-card" style={{ padding: '1rem', flex: 1 }}>
                <div className="stat-value" style={{ fontSize: '1.25rem', color: '#f6ad55' }}>
                  {diffData.modifiedCount}
                </div>
                <div className="stat-label">已修改</div>
              </div>
              <div className="stat-card" style={{ padding: '1rem', flex: 1 }}>
                <div className="stat-value" style={{ fontSize: '1.25rem', color: '#48bb78' }}>
                  {diffData.addedCount}
                </div>
                <div className="stat-label">新增草稿</div>
              </div>
              <div className="stat-card" style={{ padding: '1rem', flex: 1 }}>
                <div className="stat-value" style={{ fontSize: '1.25rem' }}>
                  {diffData.totalCount}
                </div>
                <div className="stat-label">总差异</div>
              </div>
            </div>

            <div style={{ maxHeight: '400px', overflow: 'auto' }}>
              {diffData.changedKeys.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">✓</div>
                  <p>草稿与已发布版本完全同步</p>
                </div>
              ) : (
                diffData.changedKeys.map(item => (
                  <div
                    key={item.key}
                    style={{
                      padding: '1rem',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      marginBottom: '0.75rem',
                    }}
                  >
                    <div style={{ marginBottom: '0.5rem' }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{item.key}</span>
                      <span
                        className={`badge ${item.type === 'added' ? 'badge-success' : 'badge-warning'}`}
                        style={{ marginLeft: '0.5rem' }}
                      >
                        {item.type === 'added' ? '新增' : '已修改'}
                      </span>
                    </div>
                    {item.publishedValue && (
                      <div style={{
                        background: '#fff5f5',
                        padding: '0.5rem',
                        borderRadius: '4px',
                        marginBottom: '0.5rem',
                        fontSize: '0.85rem',
                      }}>
                        <span style={{ color: '#c53030', fontWeight: 600 }}>已发布：</span>
                        {item.publishedValue}
                      </div>
                    )}
                    <div style={{
                      background: '#f0fff4',
                      padding: '0.5rem',
                      borderRadius: '4px',
                      fontSize: '0.85rem',
                    }}>
                      <span style={{ color: '#38a169', fontWeight: 600 }}>草稿：</span>
                      {item.draftValue}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="loading"><div className="spinner" /></div>
        )}
      </Modal>
    </div>
  );
}
