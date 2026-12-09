import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpZA,
  BookOpen,
  Check,
  Flame,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { CardEntry } from './BinderDeck';

interface BookInfo {
  id: string;
  name: string;
  code: string;
  items: CardEntry[];
}

interface BookEditorModalProps {
  activeBook: BookInfo;
  allBooks: BookInfo[];
  availableCatalog: CardEntry[];
  usageCounts: Record<string, number>;
  onUpdateBookItems: (bookId: string, nextItems: CardEntry[]) => void;
  onMoveItemToBook: (item: CardEntry, fromBookId: string, toBookId: string) => void;
  onSelectBook: (bookId: string) => void;
  onClose: () => void;
}

export function BookEditorModal({
  activeBook,
  allBooks,
  availableCatalog,
  usageCounts,
  onUpdateBookItems,
  onMoveItemToBook,
  onSelectBook,
  onClose,
}: BookEditorModalProps) {
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'in-book' | 'add-items'>('in-book');

  const existingPaths = useMemo(
    () => new Set(activeBook.items.map((i) => i.path.toLowerCase())),
    [activeBook.items]
  );

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? availableCatalog.filter(
          (i) => i.name.toLowerCase().includes(q) || (i.category ?? '').toLowerCase().includes(q)
        )
      : availableCatalog;
    return list.slice(0, 60);
  }, [availableCatalog, query]);

  const sortBook = (mode: 'az' | 'za' | 'used') => {
    const copy = [...activeBook.items];
    if (mode === 'az') {
      copy.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    } else if (mode === 'za') {
      copy.sort((a, b) => b.name.localeCompare(a.name, undefined, { sensitivity: 'base' }));
    } else {
      copy.sort((a, b) => (usageCounts[b.id] ?? 0) - (usageCounts[a.id] ?? 0));
    }
    onUpdateBookItems(activeBook.id, copy);
  };

  const moveIndex = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= activeBook.items.length) return;
    const copy = [...activeBook.items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onUpdateBookItems(activeBook.id, copy);
  };

  const removeItem = (path: string) => {
    onUpdateBookItems(
      activeBook.id,
      activeBook.items.filter((i) => i.path.toLowerCase() !== path.toLowerCase())
    );
  };

  const toggleCatalogItem = (item: CardEntry) => {
    if (existingPaths.has(item.path.toLowerCase())) {
      removeItem(item.path);
    } else {
      onUpdateBookItems(activeBook.id, [...activeBook.items, item]);
    }
  };

  return (
    <div className="auto-modal book-editor-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <BookOpen size={14} strokeWidth={2.4} />
          <span>BOOK SORT &amp; ITEM MANAGER</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close Book Editor">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      {/* Book Selector Strip */}
      <div className="book-editor-tabs">
        {allBooks.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`desk-3d-chip ${b.id === activeBook.id ? 'accent' : ''}`}
            onClick={() => onSelectBook(b.id)}
          >
            {b.name} ({b.items.length})
          </button>
        ))}
      </div>

      {/* Mode Switch + Quick Sort */}
      <div className="book-editor-bar">
        <div className="auto-btn-row">
          <button
            type="button"
            className={`metal-btn ${view === 'in-book' ? 'primary' : ''}`}
            onClick={() => setView('in-book')}
          >
            In Book ({activeBook.items.length})
          </button>
          <button
            type="button"
            className={`metal-btn ${view === 'add-items' ? 'primary' : ''}`}
            onClick={() => setView('add-items')}
          >
            <Plus size={11} strokeWidth={2.2} />
            <span>Add / Toggle Apps</span>
          </button>
        </div>

        {view === 'in-book' && (
          <div className="auto-btn-row">
            <button type="button" className="comms-open-btn" onClick={() => sortBook('az')} title="Sort A to Z">
              <ArrowDownAZ size={11} strokeWidth={2.2} /> A–Z
            </button>
            <button type="button" className="comms-open-btn" onClick={() => sortBook('za')} title="Sort Z to A">
              <ArrowUpZA size={11} strokeWidth={2.2} /> Z–A
            </button>
            <button type="button" className="comms-open-btn" onClick={() => sortBook('used')} title="Sort by Most Used">
              <Flame size={11} strokeWidth={2.2} /> Top
            </button>
          </div>
        )}
      </div>

      {view === 'in-book' ? (
        <div className="book-editor-list">
          {activeBook.items.length === 0 ? (
            <p className="stack-empty-text">This book is empty. Tap &ldquo;Add / Toggle Apps&rdquo; above to add items.</p>
          ) : (
            activeBook.items.map((item, idx) => (
              <div key={`${item.id}-${idx}`} className="book-editor-row">
                <div className="book-editor-order">
                  <button
                    type="button"
                    className="notif-icon-btn"
                    onClick={() => moveIndex(idx, -1)}
                    disabled={idx === 0}
                    title="Move up"
                  >
                    <ArrowUp size={11} strokeWidth={2.2} />
                  </button>
                  <button
                    type="button"
                    className="notif-icon-btn"
                    onClick={() => moveIndex(idx, 1)}
                    disabled={idx === activeBook.items.length - 1}
                    title="Move down"
                  >
                    <ArrowDown size={11} strokeWidth={2.2} />
                  </button>
                </div>
                <div className="book-editor-info">
                  <span className="book-editor-name">{item.name}</span>
                  <span className="book-editor-cat">{item.category ?? item.kind}</span>
                </div>
                <select
                  className="book-move-select"
                  value={activeBook.id}
                  onChange={(e) => {
                    if (e.target.value !== activeBook.id) {
                      onMoveItemToBook(item, activeBook.id, e.target.value);
                    }
                  }}
                  aria-label={`Move ${item.name} to another book`}
                  title="Move to another book"
                >
                  {allBooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id === activeBook.id ? 'Move...' : `→ ${b.name}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="notif-icon-btn danger"
                  onClick={() => removeItem(item.path)}
                  title={`Remove ${item.name} from ${activeBook.name}`}
                >
                  <Trash2 size={12} strokeWidth={2.2} />
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="book-editor-add-wrap">
          <div className="auto-url-row">
            <Search size={13} strokeWidth={2} />
            <input
              type="text"
              className="auto-url-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search apps & links to add to ${activeBook.name}...`}
            />
          </div>
          <div className="book-editor-list">
            {filteredCatalog.map((item) => {
              const inBook = existingPaths.has(item.path.toLowerCase());
              return (
                <button
                  key={item.path}
                  type="button"
                  className={`book-catalog-row ${inBook ? 'added' : ''}`}
                  onClick={() => toggleCatalogItem(item)}
                >
                  <div className="book-editor-info">
                    <span className="book-editor-name">{item.name}</span>
                    <span className="book-editor-cat">{item.category ?? item.kind}</span>
                  </div>
                  <span className={`book-catalog-pill ${inBook ? 'added' : ''}`}>
                    {inBook ? (
                      <>
                        <Check size={11} strokeWidth={2.4} /> In Book
                      </>
                    ) : (
                      <>
                        <Plus size={11} strokeWidth={2.4} /> Add
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
