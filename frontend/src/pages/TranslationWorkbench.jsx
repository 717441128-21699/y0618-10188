import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../api/index.js';
import { useToast } from '../components/Toast.jsx';
import { Modal } from '../components/Modal.jsx';

function TranslationEntry({ entry, onChange, onSave, isSaving }) {
  const [value, setValue] = useState(entry.targetValue);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setValue(entry.targetValue);
  }, [entry.targetValue]);

  const handleChange = (e) => {
    const newValue = e.target.value;
    setValue(newValue);
    onChange(entry.key, newValue);
  };

  const handleSave = async () => {
    if (value === entry.targetValue) {
      setIsEditing(false);
      return;
    }
    await onSave(entry.key, value);
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    }
    if (e.key === 'Escape') {
      setValue(entry.targetValue);
      onChange(entry.key, entry.targetValue);
      setIsEditing(false);
    }
  };

  const markComplete = () => {
    if (!value.trim()) {
      setValue(entry.baseValue);
      onChange(entry.key, entry.baseValue);
    }
  };

  return (
    <div className={`workbench-entry ${entry.isCompleted ? 'completed' : 'pending'}`}>
      <div className="entry-header">
        <div>
          <span className="entry-key">{entry.key}</span>
          <div style={{ marginTop: '0.5rem' }}>
            <span className="entry-category">{entry.category}</span>
            <span className="entry-description" style={{ marginLeft: '1rem' }}>
              {entry.description}
            </span>
          </div>
        </div>
        <span className={`badge ${entry.isCompleted ? 'badge-success' : 'badge-warning'}`}>
          {entry.isCompleted ? '已完成' : '待翻译'}
        </span>
      </div>

      <div className="entry-translation">
        <div className="translation-field">
          <label>原文 ({entry.baseLanguage})</label>
          <div className="base-value">{entry.baseValue || '-'}</div>
        </div>
        <div className="translation-field">
          <label>译文 ({entry.targetLanguage})</label>
          <textarea
            value={value}
            onChange={handleChange}
            onFocus={() => setIsEditing(true)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            placeholder="请输入翻译内容..."
            rows={2}
            style={{ resize: 'vertical' }}
          />
        </div>
      </div>

      <div className="entry-actions">
        {!entry.isCompleted && (
          <button
            className="btn btn-sm btn-success"
            onClick={markComplete}
          >
            填充原文
          </button>
        )}
        {isEditing && (
          <>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => {
                setValue(entry.targetValue);
                onChange(entry.key, entry.targetValue);
                setIsEditing(false);
              }}
            >
              取消
            </button>
            <button
              className="btn btn-sm btn-primary"
              onClick={handleSave}
              disabled={isSaving}
            >
              保存
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function AddKeyModal({ isOpen, onClose, onAdd }) {
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setKey('');
      setDescription('');
      setCategory('');
    }
  }, [isOpen]);

  const handleSubmit = () => {
    if (!key) {
      alert('请输入翻译键');
      return;
    }
    onAdd({ key, description, category });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="添加翻译键"
      actions={
        <>
          <button className="btn btn-secondary" onClick={onClose}>取消</button>
          <button className="btn btn-primary" onClick={handleSubmit}>添加</button>
        </>
      }
    >
      <div className="form-group">
        <label>翻译键 (如: page.home.title)</label>
        <input
          type="text"
          value={key}
          onChange={e => setKey(e.target.value)}
          placeholder="page.home.title"
        />
      </div>
      <div className="form-group" style={{ marginTop: '1rem' }}>
        <label>描述说明</label>
        <input
          type="text"
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="首页标题"
        />
      </div>
      <div className="form-group" style={{ marginTop: '1rem' }}>
        <label>分类</label>
        <input
          type="text"
          value={category}
          onChange={e => setCategory(e.target.value)}
          placeholder="页面"
        />
      </div>
    </Modal>
  );
}

export function TranslationWorkbench() {
  const [languages, setLanguages] = useState([]);
  const [selectedLang, setSelectedLang] = useState('');
  const [entries, setEntries] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKeys, setSavingKeys] = useState({});
  const [filters, setFilters] = useState({
    status: 'all',
    category: 'all',
    search: '',
  });
  const [showAddKeyModal, setShowAddKeyModal] = useState(false);
  const { showToast } = useToast();

  const loadLanguages = async () => {
    try {
      const data = await api.getLanguages();
      setLanguages(data);
      if (data.length > 0 && !selectedLang) {
        setSelectedLang(data[0].code);
      }
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const loadEntries = useCallback(async () => {
    if (!selectedLang) return;
    try {
      setLoading(true);
      const data = await api.getWorkbench(selectedLang, {
        status: filters.status === 'all' ? undefined : filters.status,
        category: filters.category,
      });
      setEntries(data.entries);
      setCategories(data.categories);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [selectedLang, filters.status, filters.category, showToast]);

  useEffect(() => {
    loadLanguages();
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const currentLangProgress = useMemo(() => {
    const lang = languages.find(l => l.code === selectedLang);
    return lang?.progress;
  }, [languages, selectedLang]);

  const handleEntryChange = (key, value) => {
    setEntries(prev => prev.map(e =>
      e.key === key ? { ...e, targetValue: value } : e
    ));
  };

  const handleSaveEntry = async (key, value) => {
    setSavingKeys(prev => ({ ...prev, [key]: true }));
    try {
      await api.updateEntry(selectedLang, { key, value });
      setEntries(prev => prev.map(e =>
        e.key === key
          ? { ...e, targetValue: value, isCompleted: value.trim() !== '' }
          : e
      ));
      showToast('保存成功', 'success');
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setSavingKeys(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleSaveAll = async () => {
    const modifiedEntries = entries.filter(e => {
      const original = entries.find(o => o.key === e.key);
      return original && e.targetValue !== original.targetValue;
    });

    if (modifiedEntries.length === 0) {
      showToast('没有需要保存的修改', 'info');
      return;
    }

    try {
      await api.batchUpdate(selectedLang, modifiedEntries.map(e => ({ key: e.key, value: e.targetValue })));
      showToast(`成功保存 ${modifiedEntries.length} 条翻译`, 'success');
      loadEntries();
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const handleAddKey = async (data) => {
    try {
      await api.addKey(data);
      showToast('翻译键添加成功', 'success');
      loadEntries();
      loadLanguages();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const filteredEntries = useMemo(() => {
    if (!filters.search) return entries;
    const search = filters.search.toLowerCase();
    return entries.filter(e =>
      e.key.toLowerCase().includes(search) ||
      e.description.toLowerCase().includes(search) ||
      e.baseValue.toLowerCase().includes(search) ||
      e.targetValue.toLowerCase().includes(search)
    );
  }, [entries, filters.search]);

  const completedCount = entries.filter(e => e.isCompleted).length;
  const pendingCount = entries.length - completedCount;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 className="page-title">翻译工作台</h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={() => setShowAddKeyModal(true)}>
            + 添加翻译键
          </button>
          <button className="btn btn-primary" onClick={handleSaveAll}>
            保存全部
          </button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{entries.length}</div>
          <div className="stat-label">总条目</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#68d391' }}>{completedCount}</div>
          <div className="stat-label">已完成</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#fc8181' }}>{pendingCount}</div>
          <div className="stat-label">待翻译</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{currentLangProgress?.percentage || 0}%</div>
          <div className="stat-label">完成进度</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="filter-item">
            <label>目标语言:</label>
            <select
              value={selectedLang}
              onChange={e => setSelectedLang(e.target.value)}
              style={{ minWidth: '120px' }}
            >
              {languages.map(lang => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.code})
                </option>
              ))}
            </select>
          </div>

          <div className="filter-item">
            <label>状态:</label>
            <select
              value={filters.status}
              onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
            >
              <option value="all">全部</option>
              <option value="pending">待翻译</option>
              <option value="completed">已完成</option>
            </select>
          </div>

          <div className="filter-item">
            <label>分类:</label>
            <select
              value={filters.category}
              onChange={e => setFilters(f => ({ ...f, category: e.target.value }))}
            >
              <option value="all">全部分类</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="filter-item" style={{ flex: 1, minWidth: '200px' }}>
            <input
              type="text"
              placeholder="搜索翻译键、描述或内容..."
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="loading">
          <div className="spinner" />
        </div>
      ) : (
        <>
          {filteredEntries.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📝</div>
              <p>暂无匹配的翻译条目</p>
            </div>
          ) : (
            filteredEntries.map(entry => (
              <TranslationEntry
                key={entry.key}
                entry={entry}
                onChange={handleEntryChange}
                onSave={handleSaveEntry}
                isSaving={savingKeys[entry.key]}
              />
            ))
          )}
        </>
      )}

      {filteredEntries.length > 0 && (
        <div style={{ marginTop: '1.5rem', textAlign: 'right' }}>
          <span style={{ color: '#718096', marginRight: '1rem' }}>
            共 {filteredEntries.length} 条翻译条目
          </span>
          <button className="btn btn-primary" onClick={handleSaveAll}>
            保存全部
          </button>
        </div>
      )}

      <AddKeyModal
        isOpen={showAddKeyModal}
        onClose={() => setShowAddKeyModal(false)}
        onAdd={handleAddKey}
      />
    </div>
  );
}
