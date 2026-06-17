import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/index.js';
import { useToast } from '../components/Toast.jsx';
import { Modal } from '../components/Modal.jsx';

function ProgressBar({ percentage }) {
  let className = 'progress-fill';
  if (percentage < 30) className += ' low';
  else if (percentage < 70) className += ' medium';

  return (
    <div className="progress-bar">
      <div className={className} style={{ width: `${percentage}%` }} />
    </div>
  );
}

function AddLanguageModal({ isOpen, onClose, onAdd }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCode('');
      setName('');
      setIsDefault(false);
    }
  }, [isOpen]);

  const handleSubmit = () => {
    if (!code || !name) {
      alert('请填写完整信息');
      return;
    }
    onAdd({ code, name, isDefault });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="添加新语言"
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>取消</button>
          <button className="btn btn-primary" onClick={handleSubmit}>添加</button>
        </>
      }
    >
      <div className="form-group">
        <label>语言代码 (如: zh, en, ja)</label>
        <input
          type="text"
          value={code}
          onChange={e => setCode(e.target.value)}
          placeholder="zh"
        />
      </div>
      <div className="form-group" style={{ marginTop: '1rem' }}>
        <label>语言名称 (如: 中文, English)</label>
        <input
          type="text"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="中文"
        />
      </div>
      <div className="form-group" style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <input
          type="checkbox"
          id="isDefault"
          checked={isDefault}
          onChange={e => setIsDefault(e.target.checked)}
        />
        <label htmlFor="isDefault" style={{ margin: 0 }}>设为默认语言</label>
      </div>
    </Modal>
  );
}

function LanguageDetailModal({ language, isOpen, onClose, onJumpToWorkbench }) {
  const [missingList, setMissingList] = useState([]);
  const [importHistory, setImportHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('missing');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen && language) {
      setLoading(true);
      Promise.all([
        api.getLanguageMissing(language.code),
        api.getLanguageImportHistory(language.code),
      ]).then(([missing, history]) => {
        setMissingList(missing.entries || []);
        setImportHistory(history || []);
      }).finally(() => setLoading(false));
    }
  }, [isOpen, language]);

  if (!language) return null;

  const jumpToPending = () => {
    onJumpToWorkbench(language.code, 'pending');
    onClose();
  };

  const jumpToDraft = () => {
    onJumpToWorkbench(language.code, 'draft');
    onClose();
  };

  const formatTime = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return d.toLocaleString('zh-CN');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${language.name} (${language.code}) - 详情`}
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>关闭</button>
          <button className="btn btn-primary" onClick={jumpToPending}>跳转到待翻译</button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
        <button
          className={`btn ${activeTab === 'missing' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('missing')}
        >
          缺失清单 ({missingList.length})
        </button>
        <button
          className={`btn ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('history')}
        >
          导入记录 ({importHistory.length})
        </button>
      </div>

      <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
        <button className="btn btn-sm btn-secondary" onClick={jumpToPending}>
          快速跳转：待翻译 ({language.progress?.pendingDraft || 0})
        </button>
        <button className="btn btn-sm btn-secondary" onClick={jumpToDraft}>
          快速跳转：草稿未发布 ({language.progress?.pendingPublish || 0})
        </button>
      </div>

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : activeTab === 'missing' ? (
        missingList.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🎉</div>
            <p>太棒了！所有翻译都已完成</p>
          </div>
        ) : (
          <div style={{ maxHeight: '400px', overflow: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>翻译键</th>
                  <th>描述</th>
                  <th>草稿状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {missingList.map(item => (
                  <tr key={item.key}>
                    <td>
                      <span style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{item.key}</span>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: '#718096' }}>{item.description}</td>
                    <td>
                      {item.hasDraft ? (
                        <span className="badge badge-warning">有草稿</span>
                      ) : (
                        <span className="badge badge-danger">未翻译</span>
                      )}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-primary"
                        onClick={() => onJumpToWorkbench(language.code, 'pending', item.key)}
                      >
                        去翻译
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        importHistory.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <p>暂无导入记录</p>
          </div>
        ) : (
          <div style={{ maxHeight: '400px', overflow: 'auto' }}>
            {importHistory.map(record => (
              <div
                key={record.id}
                style={{
                  padding: '1rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  marginBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span style={{ fontWeight: 500 }}>{formatTime(record.timestamp)}</span>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <span className="badge badge-success">成功 {record.successfulCount}</span>
                    <span className="badge badge-danger">失败 {record.failedCount}</span>
                    <span className="badge badge-warning">跳过 {record.skippedCount}</span>
                  </div>
                </div>
                <div style={{ fontSize: '0.85rem', color: '#718096' }}>
                  总计 {record.totalCount} 条
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </Modal>
  );
}

function ImportPreviewModal({ isOpen, onClose, onConfirm, previewData, lang }) {
  if (!previewData) return null;

  const { summary, added = [], overwritten = [], cleared = [], skipped = [], invalid = [] } = previewData;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`导入预览 - ${lang?.name}`}
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>取消</button>
          <button
            className="btn btn-primary"
            onClick={onConfirm}
            disabled={summary.willProcess === 0}
          >
            确认导入 ({summary.willProcess || 0} 条)
          </button>
        </>
      }
    >
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginBottom: '1.5rem' }}>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-value" style={{ fontSize: '1.5rem' }}>{summary.total}</div>
          <div className="stat-label">总数</div>
        </div>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-value" style={{ fontSize: '1.5rem', color: '#68d391' }}>{summary.addedCount}</div>
          <div className="stat-label">新增</div>
        </div>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-value" style={{ fontSize: '1.5rem', color: '#f6ad55' }}>{summary.overwrittenCount}</div>
          <div className="stat-label">覆盖</div>
        </div>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-value" style={{ fontSize: '1.5rem', color: '#fc8181' }}>{summary.clearedCount}</div>
          <div className="stat-label">清空</div>
        </div>
        <div className="stat-card" style={{ padding: '1rem' }}>
          <div className="stat-value" style={{ fontSize: '1.5rem', color: '#a0aec0' }}>{summary.skippedCount + summary.invalidCount}</div>
          <div className="stat-label">跳过/无效</div>
        </div>
      </div>

      <div style={{ maxHeight: '300px', overflow: 'auto' }}>
        {added.length > 0 && (
          <div style={{ marginBottom: '1rem' }}>
            <h4 style={{ color: '#48bb78', marginBottom: '0.5rem' }}>✨ 新增条目 ({added.length})</h4>
            <div style={{ background: '#f0fff4', padding: '0.75rem', borderRadius: '6px' }}>
              {added.slice(0, 5).map(item => (
                <div key={item.key} style={{ fontSize: '0.85rem', padding: '0.25rem 0' }}>
                  <span style={{ fontFamily: 'monospace', color: '#38a169' }}>{item.key}</span>
                  <span style={{ color: '#718096', marginLeft: '0.5rem' }}>→ "{item.newValue}"</span>
                </div>
              ))}
              {added.length > 5 && (
                <div style={{ color: '#718096', fontSize: '0.8rem' }}>... 还有 {added.length - 5} 条</div>
              )}
            </div>
          </div>
        )}

        {overwritten.length > 0 && (
          <div style={{ marginBottom: '1rem' }}>
            <h4 style={{ color: '#ed8936', marginBottom: '0.5rem' }}>✏️ 覆盖条目 ({overwritten.length})</h4>
            <div style={{ background: '#fffaf0', padding: '0.75rem', borderRadius: '6px' }}>
              {overwritten.slice(0, 5).map(item => (
                <div key={item.key} style={{ fontSize: '0.85rem', padding: '0.25rem 0' }}>
                  <span style={{ fontFamily: 'monospace', color: '#dd6b20' }}>{item.key}</span>
                  <div style={{ marginLeft: '1rem', color: '#718096' }}>
                    "{item.currentValue}" → <span style={{ color: '#dd6b20' }}>"{item.newValue}"</span>
                  </div>
                </div>
              ))}
              {overwritten.length > 5 && (
                <div style={{ color: '#718096', fontSize: '0.8rem' }}>... 还有 {overwritten.length - 5} 条</div>
              )}
            </div>
          </div>
        )}

        {cleared.length > 0 && (
          <div style={{ marginBottom: '1rem' }}>
            <h4 style={{ color: '#e53e3e', marginBottom: '0.5rem' }}>🗑️ 清空条目 ({cleared.length})</h4>
            <div style={{ background: '#fff5f5', padding: '0.75rem', borderRadius: '6px' }}>
              {cleared.slice(0, 5).map(item => (
                <div key={item.key} style={{ fontSize: '0.85rem', padding: '0.25rem 0' }}>
                  <span style={{ fontFamily: 'monospace', color: '#e53e3e' }}>{item.key}</span>
                  <div style={{ marginLeft: '1rem', color: '#718096' }}>
                    "{item.currentValue}" → <span style={{ color: '#e53e3e' }}>"" (清空)</span>
                  </div>
                </div>
              ))}
              {cleared.length > 5 && (
                <div style={{ color: '#718096', fontSize: '0.8rem' }}>... 还有 {cleared.length - 5} 条</div>
              )}
            </div>
          </div>
        )}

        {(skipped.length > 0 || invalid.length > 0) && (
          <div>
            <h4 style={{ color: '#a0aec0', marginBottom: '0.5rem' }}>⏭️ 跳过/无效 ({skipped.length + invalid.length})</h4>
            <div style={{ background: '#f7fafc', padding: '0.75rem', borderRadius: '6px' }}>
              {[...skipped, ...invalid].slice(0, 5).map(item => (
                <div key={item.key} style={{ fontSize: '0.85rem', padding: '0.25rem 0', color: '#a0aec0' }}>
                  <span style={{ fontFamily: 'monospace' }}>{item.key}</span>
                  <span style={{ marginLeft: '0.5rem' }}>- {item.reason}</span>
                </div>
              ))}
              {skipped.length + invalid.length > 5 && (
                <div style={{ color: '#a0aec0', fontSize: '0.8rem' }}>... 还有 {skipped.length + invalid.length - 5} 条</div>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function ImportModal({ isOpen, onClose, onPreview, lang }) {
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setJsonText('');
      setError('');
    }
  }, [isOpen]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setJsonText(event.target.result);
        setError('');
      };
      reader.readAsText(file);
    }
  };

  const handlePreview = () => {
    try {
      const data = JSON.parse(jsonText);
      if (typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('必须是JSON对象');
      }
      setError('');
      onPreview(data);
    } catch (e) {
      setError('JSON格式错误：' + e.message);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`导入 ${lang?.name} 翻译`}
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>取消</button>
          <button className="btn btn-primary" onClick={handlePreview} disabled={!jsonText}>
            预览导入
          </button>
        </>
      }
    >
      <div className="form-group">
        <label>选择JSON文件</label>
        <input type="file" accept=".json" onChange={handleFileChange} />
      </div>
      <div className="form-group" style={{ marginTop: '1rem' }}>
        <label>或粘贴JSON内容</label>
        <textarea
          value={jsonText}
          onChange={e => { setJsonText(e.target.value); setError(''); }}
          rows={8}
          placeholder='{"key1": "value1", "key2": "value2"}'
        />
      </div>
      {error && (
        <div style={{ color: '#e53e3e', fontSize: '0.9rem', marginTop: '0.5rem' }}>{error}</div>
      )}
    </Modal>
  );
}

export function LanguageManagement() {
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedLang, setSelectedLang] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importData, setImportData] = useState(null);
  const { showToast } = useToast();
  const navigate = useNavigate();

  const loadLanguages = async () => {
    try {
      setLoading(true);
      const data = await api.getLanguages();
      setLanguages(data);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLanguages();
  }, []);

  const handleAddLanguage = async (data) => {
    try {
      await api.addLanguage(data);
      showToast('语言添加成功', 'success');
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleDeleteLanguage = async (code) => {
    if (!confirm('确定要删除此语言吗？删除后所有翻译数据将丢失。')) return;
    try {
      await api.deleteLanguage(code);
      showToast('语言删除成功', 'success');
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleSetDefault = async (code) => {
    try {
      await api.updateLanguage(code, { isDefault: true });
      showToast('已设为默认语言', 'success');
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleExport = (code, version = 'published') => {
    api.exportTranslations(code, version);
    showToast('导出成功', 'success');
  };

  const openImportModal = (lang) => {
    setSelectedLang(lang);
    setShowImportModal(true);
  };

  const handlePreview = async (data) => {
    try {
      setImportData(data);
      const preview = await api.previewImport(selectedLang.code, data);
      setPreviewData(preview);
      setShowImportModal(false);
      setShowPreviewModal(true);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleConfirmImport = async () => {
    try {
      const result = await api.importTranslations(selectedLang.code, importData);
      setShowPreviewModal(false);
      setImportData(null);
      setPreviewData(null);
      const s = result.summary;
      let msg = `导入完成：共 ${s.total} 条 | 成功 ${s.successful}（新增 ${s.added || 0}、覆盖 ${s.overwritten || 0}、清空 ${s.cleared || 0}）| 失败 ${s.failed} | 跳过 ${s.skipped}`;
      showToast(msg, s.successful > 0 ? 'success' : 'warning');
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleJumpToWorkbench = (langCode, status, searchKey) => {
    const params = new URLSearchParams({ lang: langCode, status });
    if (searchKey) params.set('search', searchKey);
    navigate(`/workbench?${params.toString()}`);
  };

  const openDetailModal = (lang) => {
    setSelectedLang(lang);
    setShowDetailModal(true);
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner" />
      </div>
    );
  }

  const totalTranslations = languages[0]?.progress?.total || 0;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 className="page-title">语言管理</h2>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
          + 添加语言
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{languages.length}</div>
          <div className="stat-label">支持语言数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{totalTranslations}</div>
          <div className="stat-label">翻译条目总数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">
            {languages.length > 0
              ? Math.round(languages.reduce((sum, l) => sum + l.progress.percentage, 0) / languages.length)
              : 0}%
          </div>
          <div className="stat-label">平均完成度（已发布）</div>
        </div>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>语言代码</th>
              <th>语言名称</th>
              <th>默认语言</th>
              <th>已发布进度</th>
              <th>草稿进度</th>
              <th>待处理</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {languages.map(lang => (
              <tr key={lang.code}>
                <td>
                  <button
                    onClick={() => openDetailModal(lang)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontFamily: 'monospace',
                      fontWeight: 600,
                      color: '#667eea',
                      padding: 0,
                      textDecoration: 'underline',
                    }}
                  >
                    {lang.code}
                  </button>
                </td>
                <td>{lang.name}</td>
                <td>
                  {lang.isDefault ? (
                    <span className="badge badge-success">默认</span>
                  ) : (
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleSetDefault(lang.code)}
                    >
                      设为默认
                    </button>
                  )}
                </td>
                <td style={{ minWidth: '180px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ flex: 1 }}>
                      <ProgressBar percentage={lang.progress.percentage} />
                    </div>
                    <span style={{ fontWeight: 600, minWidth: '50px', textAlign: 'right' }}>
                      {lang.progress.percentage}%
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#718096', marginTop: '0.25rem' }}>
                    {lang.progress.completed}/{lang.progress.total} 已发布
                  </div>
                </td>
                <td style={{ minWidth: '120px' }}>
                  <div style={{ fontWeight: 600 }}>
                    {lang.progress.draftPercentage}%
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#718096' }}>
                    {lang.progress.draftCompleted}/{lang.progress.total}
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    {lang.progress.pendingDraft > 0 && (
                      <span className="badge badge-danger">待翻译 {lang.progress.pendingDraft}</span>
                    )}
                    {lang.progress.pendingPublish > 0 && (
                      <span className="badge badge-warning">待发布 {lang.progress.pendingPublish}</span>
                    )}
                    {lang.progress.pendingDraft === 0 && lang.progress.pendingPublish === 0 && (
                      <span className="badge badge-success">全部完成</span>
                    )}
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleJumpToWorkbench(lang.code, 'all')}
                    >
                      工作台
                    </button>
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                      <button className="btn btn-sm btn-primary">
                        导出 ▾
                      </button>
                      <div style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        background: 'white',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        zIndex: 10,
                        display: 'none',
                      }}>
                        <button
                          className="btn btn-sm"
                          style={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: 0, borderBottom: '1px solid #e2e8f0' }}
                          onClick={() => handleExport(lang.code, 'published')}
                        >
                          导出已发布
                        </button>
                        <button
                          className="btn btn-sm"
                          style={{ display: 'block', width: '100%', textAlign: 'left', borderRadius: 0 }}
                          onClick={() => handleExport(lang.code, 'draft')}
                        >
                          导出草稿
                        </button>
                      </div>
                    </div>
                    <button
                      className="btn btn-sm btn-success"
                      onClick={() => openImportModal(lang)}
                    >
                      导入
                    </button>
                    {!lang.isDefault && (
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDeleteLanguage(lang.code)}
                      >
                        删除
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {languages.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">🌐</div>
            <p>暂无语言配置，点击上方按钮添加新语言</p>
          </div>
        )}
      </div>

      <AddLanguageModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={handleAddLanguage}
      />

      <ImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onPreview={handlePreview}
        lang={selectedLang}
      />

      <ImportPreviewModal
        isOpen={showPreviewModal}
        onClose={() => { setShowPreviewModal(false); setPreviewData(null); setImportData(null); }}
        onConfirm={handleConfirmImport}
        previewData={previewData}
        lang={selectedLang}
      />

      <LanguageDetailModal
        language={selectedLang}
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        onJumpToWorkbench={handleJumpToWorkbench}
      />
    </div>
  );
}
