import React, { useState, useEffect } from 'react';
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

function ImportModal({ isOpen, onClose, onImport, lang }) {
  const [jsonText, setJsonText] = useState('');
  const [fileInput, setFileInput] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setJsonText('');
      setFileInput(null);
    }
  }, [isOpen]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setJsonText(event.target.result);
        setFileInput(file);
      };
      reader.readAsText(file);
    }
  };

  const handleImport = () => {
    try {
      const data = JSON.parse(jsonText);
      onImport(lang.code, data);
      onClose();
    } catch (e) {
      alert('JSON格式错误，请检查');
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
          <button className="btn btn-primary" onClick={handleImport} disabled={!jsonText}>导入</button>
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
          onChange={e => setJsonText(e.target.value)}
          rows={10}
          placeholder='{"key1": "value1", "key2": "value2"}'
        />
      </div>
    </Modal>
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

export function LanguageManagement() {
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedLang, setSelectedLang] = useState(null);
  const { showToast } = useToast();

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

  const handleExport = (code) => {
    api.exportTranslations(code);
    showToast('导出成功', 'success');
  };

  const handleImport = async (code, data) => {
    try {
      const result = await api.importTranslations(code, data);
      showToast(`成功导入 ${result.importedCount} 条翻译`, 'success');
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const openImportModal = (lang) => {
    setSelectedLang(lang);
    setShowImportModal(true);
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
          <div className="stat-label">平均完成度</div>
        </div>
      </div>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>语言代码</th>
              <th>语言名称</th>
              <th>默认语言</th>
              <th>翻译进度</th>
              <th>完成情况</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {languages.map(lang => (
              <tr key={lang.code}>
                <td>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{lang.code}</span>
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
                <td style={{ minWidth: '200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ flex: 1 }}>
                      <ProgressBar percentage={lang.progress.percentage} />
                    </div>
                    <span style={{ fontWeight: 600, minWidth: '50px', textAlign: 'right' }}>
                      {lang.progress.percentage}%
                    </span>
                  </div>
                </td>
                <td>
                  <span className={`badge ${lang.progress.percentage === 100 ? 'badge-success' : lang.progress.percentage >= 50 ? 'badge-warning' : 'badge-danger'}`}>
                    {lang.progress.completed}/{lang.progress.total}
                  </span>
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => handleExport(lang.code)}
                    >
                      导出
                    </button>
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
        onImport={handleImport}
        lang={selectedLang}
      />
    </div>
  );
}
