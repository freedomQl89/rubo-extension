import { useEffect, useState } from 'react';
import { UserTemplateCategory, customTemplatesStorage } from '../utils/storage';
import type { TemplateCategory } from '../utils/reply-templates';
import { remoteTemplatesStorage } from '../utils/remote-content';

function uid() {
  return crypto.randomUUID();
}

export default function TemplateManager() {
  const [builtinTemplates, setBuiltinTemplates] = useState<TemplateCategory[]>([]);
  const [categories, setCategories] = useState<UserTemplateCategory[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('📝');
  const [addingTplFor, setAddingTplFor] = useState<string | null>(null);
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplText, setNewTplText] = useState('');
  const [editingTpl, setEditingTpl] = useState<{ catId: string; tplId: string } | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editText, setEditText] = useState('');

  useEffect(() => {
    remoteTemplatesStorage.getValue().then((v) => setBuiltinTemplates(v ?? []));
    const unwatchBuiltin = remoteTemplatesStorage.watch((v) => setBuiltinTemplates(v ?? []));
    customTemplatesStorage.getValue().then((v) => setCategories(v ?? []));
    const unwatchCustom = customTemplatesStorage.watch((v) => setCategories(v ?? []));
    return () => { unwatchBuiltin(); unwatchCustom(); };
  }, []);

  async function save(updated: UserTemplateCategory[]) {
    await customTemplatesStorage.setValue(updated);
  }

  function addCategory() {
    if (!newCatLabel.trim()) return;
    const cat: UserTemplateCategory = {
      id: uid(),
      label: newCatLabel.trim(),
      icon: newCatIcon || '📝',
      templates: [],
    };
    const updated = [...categories, cat];
    save(updated);
    setNewCatLabel('');
    setNewCatIcon('📝');
    setAddingCat(false);
    setExpandedId(cat.id);
  }

  function deleteCategory(catId: string) {
    save(categories.filter((c) => c.id !== catId));
    if (expandedId === catId) setExpandedId(null);
  }

  function addTemplate(catId: string) {
    if (!newTplTitle.trim() || !newTplText.trim()) return;
    const updated = categories.map((c) =>
      c.id === catId
        ? { ...c, templates: [...c.templates, { id: uid(), title: newTplTitle.trim(), text: newTplText.trim() }] }
        : c,
    );
    save(updated);
    setNewTplTitle('');
    setNewTplText('');
    setAddingTplFor(null);
  }

  function deleteTemplate(catId: string, tplId: string) {
    const updated = categories.map((c) =>
      c.id === catId ? { ...c, templates: c.templates.filter((t) => t.id !== tplId) } : c,
    );
    save(updated);
  }

  function startEdit(catId: string, tplId: string) {
    const cat = categories.find((c) => c.id === catId);
    const tpl = cat?.templates.find((t) => t.id === tplId);
    if (!tpl) return;
    setEditingTpl({ catId, tplId });
    setEditTitle(tpl.title);
    setEditText(tpl.text);
  }

  function saveEdit() {
    if (!editingTpl || !editTitle.trim() || !editText.trim()) return;
    const updated = categories.map((c) =>
      c.id === editingTpl.catId
        ? {
            ...c,
            templates: c.templates.map((t) =>
              t.id === editingTpl.tplId ? { ...t, title: editTitle.trim(), text: editText.trim() } : t,
            ),
          }
        : c,
    );
    save(updated);
    setEditingTpl(null);
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 12px',
    fontSize: 13,
    border: '1px solid var(--border)',
    borderRadius: 8,
    background: 'var(--bg)',
    color: 'var(--text)',
    fontFamily: 'inherit',
    outline: 'none',
  };

  const textareaStyle: React.CSSProperties = {
    ...inputStyle,
    minHeight: 60,
    resize: 'vertical' as const,
    lineHeight: 1.5,
  };

  const smallBtnStyle: React.CSSProperties = {
    padding: '4px 10px',
    fontSize: 11,
    fontWeight: 600,
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontFamily: 'inherit',
  };

  return (
    <div>
      {/* Built-in hint */}
      <p style={{ fontSize: 11, color: 'var(--faint)', marginBottom: 12, lineHeight: 1.5 }}>
        内置 {builtinTemplates.length} 个分类（不可修改）。你可以添加自定义分类和模板，会同步到推特的「模板」按钮。
      </p>

      {/* Built-in categories (read-only summary) */}
      {builtinTemplates.map((cat) => (
        <div
          key={cat.label}
          style={{
            padding: '8px 12px',
            marginBottom: 4,
            borderRadius: 8,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            {cat.icon} {cat.label}
          </span>
          <span style={{ fontSize: 11, color: 'var(--faint)' }}>
            {cat.templates.length} 条 · 内置
          </span>
        </div>
      ))}

      {/* Divider */}
      {categories.length > 0 && (
        <div style={{ height: 1, background: 'var(--border)', margin: '12px 0' }} />
      )}

      {/* Custom categories */}
      {categories.map((cat) => {
        const isExpanded = expandedId === cat.id;
        return (
          <div
            key={cat.id}
            style={{
              marginBottom: 6,
              borderRadius: 10,
              border: '1px solid var(--border)',
              overflow: 'hidden',
            }}
          >
            {/* Category header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                background: isExpanded ? 'var(--hover)' : 'var(--surface)',
                cursor: 'pointer',
              }}
              onClick={() => setExpandedId(isExpanded ? null : cat.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 14 }}>{cat.icon}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                  {cat.label}
                </span>
                <span style={{ fontSize: 11, color: 'var(--faint)' }}>
                  {cat.templates.length} 条
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  onClick={(e) => { e.stopPropagation(); deleteCategory(cat.id); }}
                  title="删除分类"
                  style={{
                    width: 24, height: 24, border: 'none', borderRadius: 6,
                    background: 'transparent', color: 'var(--faint)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--danger-bg)';
                    e.currentTarget.style.color = 'var(--danger)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--faint)';
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                    <path d="M2.5 4H11.5M5 4V3C5 2.44772 5.44772 2 6 2H8C8.55228 2 9 2.44772 9 3V4M3.5 4L4 11.5C4 12.0523 4.44772 12.5 5 12.5H9C9.55228 12.5 10 12.0523 10 11.5L10.5 4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
                  </svg>
                </button>
                <svg
                  width="12" height="12" viewBox="0 0 12 12" fill="none"
                  style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s', color: 'var(--faint)' }}
                >
                  <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>

            {/* Expanded: templates list */}
            {isExpanded && (
              <div style={{ borderTop: '1px solid var(--border)' }}>
                {cat.templates.map((tpl) => {
                  const isEditing = editingTpl?.catId === cat.id && editingTpl?.tplId === tpl.id;

                  if (isEditing) {
                    return (
                      <div key={tpl.id} style={{ padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)' }}>
                        <input
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="标题"
                          style={{ ...inputStyle, marginBottom: 6 }}
                        />
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          placeholder="回复内容"
                          style={textareaStyle}
                        />
                        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                          <button
                            onClick={saveEdit}
                            style={{ ...smallBtnStyle, background: 'var(--accent)', color: 'var(--accent-fg)' }}
                          >
                            保存
                          </button>
                          <button
                            onClick={() => setEditingTpl(null)}
                            style={{ ...smallBtnStyle, background: 'var(--surface)', color: 'var(--muted)', border: '1px solid var(--border)' }}
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={tpl.id}
                      style={{
                        padding: '8px 12px',
                        borderBottom: '1px solid var(--border-subtle)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', display: 'block', marginBottom: 2 }}>
                          {tpl.title}
                        </span>
                        <span
                          style={{
                            fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5,
                            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                          }}
                        >
                          {tpl.text}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexShrink: 0, marginTop: 2 }}>
                        <button
                          onClick={() => startEdit(cat.id, tpl.id)}
                          title="编辑"
                          style={{
                            width: 22, height: 22, border: 'none', borderRadius: 5,
                            background: 'transparent', color: 'var(--faint)', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--hover)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--faint)'; }}
                        >
                          <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                            <path d="M9.5 2.5L11.5 4.5L5.5 10.5H3.5V8.5L9.5 2.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          onClick={() => deleteTemplate(cat.id, tpl.id)}
                          title="删除"
                          style={{
                            width: 22, height: 22, border: 'none', borderRadius: 5,
                            background: 'transparent', color: 'var(--faint)', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--danger-bg)'; e.currentTarget.style.color = 'var(--danger)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--faint)'; }}
                        >
                          <svg width="11" height="11" viewBox="0 0 14 14" fill="none">
                            <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Add template form */}
                {addingTplFor === cat.id ? (
                  <div style={{ padding: '10px 12px' }}>
                    <input
                      value={newTplTitle}
                      onChange={(e) => setNewTplTitle(e.target.value)}
                      placeholder="模板标题（如：经典反问）"
                      style={{ ...inputStyle, marginBottom: 6 }}
                      autoFocus
                    />
                    <textarea
                      value={newTplText}
                      onChange={(e) => setNewTplText(e.target.value)}
                      placeholder="回复内容…"
                      style={textareaStyle}
                    />
                    <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                      <button
                        onClick={() => addTemplate(cat.id)}
                        disabled={!newTplTitle.trim() || !newTplText.trim()}
                        style={{
                          ...smallBtnStyle,
                          background: newTplTitle.trim() && newTplText.trim() ? 'var(--accent)' : 'var(--surface-raised)',
                          color: newTplTitle.trim() && newTplText.trim() ? 'var(--accent-fg)' : 'var(--faint)',
                        }}
                      >
                        添加
                      </button>
                      <button
                        onClick={() => { setAddingTplFor(null); setNewTplTitle(''); setNewTplText(''); }}
                        style={{ ...smallBtnStyle, background: 'var(--surface)', color: 'var(--muted)', border: '1px solid var(--border)' }}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => { setAddingTplFor(cat.id); setNewTplTitle(''); setNewTplText(''); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      width: '100%', padding: '10px 12px',
                      border: 'none', background: 'transparent',
                      color: 'var(--accent)', fontSize: 12, fontWeight: 500,
                      cursor: 'pointer', fontFamily: 'inherit',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      <path d="M6 2V10M2 6H10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                    添加模板
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Add category */}
      {addingCat ? (
        <div
          style={{
            padding: '12px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            marginTop: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input
              value={newCatIcon}
              onChange={(e) => setNewCatIcon(e.target.value)}
              placeholder="📝"
              style={{ ...inputStyle, width: 50, textAlign: 'center', flexShrink: 0 }}
            />
            <input
              value={newCatLabel}
              onChange={(e) => setNewCatLabel(e.target.value)}
              placeholder="分类名称（如：我的常用）"
              style={inputStyle}
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') addCategory(); }}
            />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={addCategory}
              disabled={!newCatLabel.trim()}
              style={{
                ...smallBtnStyle,
                background: newCatLabel.trim() ? 'var(--accent)' : 'var(--surface-raised)',
                color: newCatLabel.trim() ? 'var(--accent-fg)' : 'var(--faint)',
              }}
            >
              创建分类
            </button>
            <button
              onClick={() => { setAddingCat(false); setNewCatLabel(''); setNewCatIcon('📝'); }}
              style={{ ...smallBtnStyle, background: 'var(--surface)', color: 'var(--muted)', border: '1px solid var(--border)' }}
            >
              取消
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAddingCat(true)}
          className="transition-all duration-100"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            padding: '11px 14px',
            marginTop: 8,
            border: '1.5px dashed var(--border)',
            borderRadius: 10,
            background: 'var(--surface)',
            color: 'var(--accent)',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--accent)';
            e.currentTarget.style.background = 'var(--accent-muted)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.background = 'var(--surface)';
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M7 2V12M2 7H12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          添加自定义分类
        </button>
      )}
    </div>
  );
}
