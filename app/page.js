'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { getAllNotes, saveNote, deleteNoteById, createEmptyNote } from '../lib/idb';
import { useDebouncedCallback } from '../lib/useDebouncedCallback';

export default function Page() {
  const [notes, setNotes] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [query, setQuery] = useState('');
  const [editorValue, setEditorValue] = useState('');
  const [titleValue, setTitleValue] = useState('');
  const [saving, setSaving] = useState(false);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    (async () => {
      const existing = await getAllNotes();
      setNotes(existing);
      if (existing.length) {
        const first = existing[0];
        setActiveId(first.id);
        setTitleValue(first.title || '');
        setEditorValue(first.body || '');
      }
      hasLoadedRef.current = true;
    })();
  }, []);

  const activeNote = useMemo(() => notes.find(n => n.id === activeId) || null, [notes, activeId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(n => (n.title || '').toLowerCase().includes(q) || (n.body || '').toLowerCase().includes(q));
  }, [notes, query]);

  const debouncedSave = useDebouncedCallback(async (id, title, body) => {
    setSaving(true);
    const updated = await saveNote({ id, title, body, updatedAt: Date.now() });
    setNotes(prev => {
      const others = prev.filter(n => n.id !== updated.id);
      const next = [updated, ...others].sort((a,b) => (b.updatedAt||0)-(a.updatedAt||0));
      return next;
    });
    setSaving(false);
  }, 400);

  useEffect(() => {
    if (!hasLoadedRef.current) return;
    if (!activeId) return;
    debouncedSave(activeId, titleValue, editorValue);
  }, [activeId, titleValue, editorValue, debouncedSave]);

  const handleCreate = async () => {
    const newNote = await createEmptyNote();
    setNotes(prev => [newNote, ...prev]);
    setActiveId(newNote.id);
    setTitleValue('');
    setEditorValue('');
  };

  const handleDelete = async (id) => {
    await deleteNoteById(id);
    setNotes(prev => prev.filter(n => n.id !== id));
    if (activeId === id) {
      const next = (notes.find(n => n.id !== id) || null);
      setActiveId(next ? next.id : null);
      setTitleValue(next ? (next.title||'') : '');
      setEditorValue(next ? (next.body||'') : '');
    }
  };

  return (
    <div className="container">
      <aside className="sidebar">
        <div className="toolbar">
          <button className="primary" onClick={handleCreate}>New note</button>
          <input
            className="search"
            placeholder="Search notes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <ul className="list">
          {filtered.map(n => (
            <li key={n.id} className={`item ${n.id === activeId ? 'active' : ''}`}>
              <button className="itemBtn" onClick={() => {
                setActiveId(n.id);
                setTitleValue(n.title || '');
                setEditorValue(n.body || '');
              }}>
                <div className="itemTitle">{n.title || 'Untitled'}</div>
                <div className="itemPreview">{(n.body || '').slice(0, 60)}</div>
              </button>
              <button className="deleteBtn" onClick={() => handleDelete(n.id)} aria-label="Delete note">?</button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="empty">No notes found</li>
          )}
        </ul>
      </aside>
      <main className="editor">
        {activeId ? (
          <div className="editorInner">
            <input
              className="title"
              placeholder="Title"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
            />
            <textarea
              className="textarea"
              placeholder="Start typing..."
              value={editorValue}
              onChange={(e) => setEditorValue(e.target.value)}
            />
          </div>
        ) : (
          <div className="emptyState">
            <p>Select a note or create a new one.</p>
          </div>
        )}
      </main>
      <div className={`saving ${saving ? 'visible' : ''}`}>Saving?</div>
    </div>
  );
}
