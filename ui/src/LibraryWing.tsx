import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns3,
  FolderOpen,
  Play,
  RefreshCw,
  Rocket,
  Search,
  X,
} from 'lucide-react';
import { playBrassClick, playPageFlip } from './utils/soundFx';

interface LocalProject {
  name: string;
  path: string;
  category: 'project' | 'study';
  status: 'active' | 'dormant';
  summary: string;
  modifiedMs: number;
  launcher: string | null;
}

interface WingItem {
  id: string;
  name: string;
  path: string;
  summary: string;
  meta?: string;
  modifiedMs?: number;
  iconUrl: string | null;
  isAntigravityProject?: boolean;
  launcher?: string | null;
}

interface WingVolume {
  id: string;
  volNum: string;
  title: string;
  color: string;
  items: WingItem[];
}

const API_BASE = 'http://127.0.0.1:4179';
const fav = (d: string) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=128`;

const GOOGLE_APPS: WingItem[] = [
  { id: 'g-gmail', name: 'Gmail', path: 'https://mail.google.com', summary: 'Inbox & threads', iconUrl: fav('mail.google.com') },
  { id: 'g-drive', name: 'Google Drive', path: 'https://drive.google.com', summary: 'Cloud files & sync', iconUrl: fav('drive.google.com') },
  { id: 'g-docs', name: 'Google Docs', path: 'https://docs.google.com', summary: 'Documents', iconUrl: fav('docs.google.com') },
  { id: 'g-sheets', name: 'Google Sheets', path: 'https://sheets.google.com', summary: 'Spreadsheets', iconUrl: fav('sheets.google.com') },
  { id: 'g-slides', name: 'Google Slides', path: 'https://slides.google.com', summary: 'Decks', iconUrl: fav('slides.google.com') },
  { id: 'g-cal', name: 'Google Calendar', path: 'https://calendar.google.com', summary: 'Schedule', iconUrl: fav('calendar.google.com') },
  { id: 'g-meet', name: 'Google Meet', path: 'https://meet.google.com', summary: 'Video calls', iconUrl: fav('meet.google.com') },
  { id: 'g-photos', name: 'Google Photos', path: 'https://photos.google.com', summary: 'Photo library', iconUrl: fav('photos.google.com') },
  { id: 'g-keep', name: 'Google Keep', path: 'https://keep.google.com', summary: 'Notes & lists', iconUrl: fav('keep.google.com') },
  { id: 'g-maps', name: 'Google Maps', path: 'https://maps.google.com', summary: 'Navigation', iconUrl: fav('maps.google.com') },
  { id: 'g-home', name: 'Google Home', path: 'https://home.google.com', summary: 'Nest Doorbell & smart home', iconUrl: fav('home.google.com') },
  { id: 'g-gemini', name: 'Gemini', path: 'https://gemini.google.com', summary: 'Google AI', iconUrl: fav('gemini.google.com') },
  { id: 'g-aistudio', name: 'AI Studio', path: 'https://aistudio.google.com', summary: 'Gemini developer console', iconUrl: fav('aistudio.google.com') },
  { id: 'g-notebook', name: 'NotebookLM', path: 'https://notebooklm.google.com', summary: 'Research notebook', iconUrl: fav('notebooklm.google.com') },
];

const AI_TOOLS: WingItem[] = [
  { id: 'ai-gemini', name: 'Gemini AI', path: 'https://gemini.google.com', summary: 'Multimodal AI', iconUrl: fav('gemini.google.com') },
  { id: 'ai-studio', name: 'Google AI Studio', path: 'https://aistudio.google.com', summary: 'Prompt & model lab', iconUrl: fav('aistudio.google.com') },
  { id: 'ai-notebook', name: 'NotebookLM', path: 'https://notebooklm.google.com', summary: 'Source-grounded notes', iconUrl: fav('notebooklm.google.com') },
  { id: 'ai-perp', name: 'Perplexity AI', path: 'https://www.perplexity.ai', summary: 'Live citation search', iconUrl: fav('perplexity.ai') },
  { id: 'ai-gh', name: 'GitHub', path: 'https://github.com', summary: 'Repos & PRs', iconUrl: fav('github.com') },
  { id: 'ai-vc', name: 'Vercel', path: 'https://vercel.com/dashboard', summary: 'Deployments', iconUrl: fav('vercel.com') },
];

function formatAge(ms: number): string {
  const diffHr = Math.floor((Date.now() - ms) / 3600000);
  if (diffHr < 1) return 'Now';
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

export default function LibraryWing() {
  const [projects, setProjects] = useState<LocalProject[]>([]);
  const [openBooks, setOpenBooks] = useState<string[]>(['ag-active', 'study']);
  const [spreadByBook, setSpreadByBook] = useState<Record<string, number>>({});
  const [turningByBook, setTurningByBook] = useState<Record<string, 'next' | 'prev' | null>>({});
  const [sortMode, setSortMode] = useState<'recent' | 'az'>('recent');
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => setToast(msg);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/projects`);
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; projects?: LocalProject[] };
      if (data.ok && Array.isArray(data.projects)) setProjects(data.projects);
    } catch {
      // offline
    }
  }, []);

  useEffect(() => {
    document.title = 'Strata Extended Library — 49" Wing';
    void fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  const volumes = useMemo<WingVolume[]>(() => {
    const toItem = (p: LocalProject): WingItem => ({
      id: p.path,
      name: p.name,
      path: p.path,
      summary: p.summary,
      meta: formatAge(p.modifiedMs),
      modifiedMs: p.modifiedMs,
      iconUrl: null,
      isAntigravityProject: true,
      launcher: p.launcher,
    });
    return [
      { id: 'ag-active', volNum: '01', title: 'AG Active', color: '#1F5B43', items: projects.filter((p) => p.category === 'project' && p.status === 'active').map(toItem) },
      { id: 'ag-dormant', volNum: '02', title: 'AG Dormant', color: '#2B4C59', items: projects.filter((p) => p.category === 'project' && p.status === 'dormant').map(toItem) },
      { id: 'study', volNum: '03', title: 'Study & Certs', color: '#7A323E', items: projects.filter((p) => p.category === 'study').map(toItem) },
      { id: 'google', volNum: '04', title: 'All Google', color: '#1A56B0', items: GOOGLE_APPS },
      { id: 'ai', volNum: '05', title: 'AI & Dev', color: '#1B5254', items: AI_TOOLS },
    ];
  }, [projects]);

  const toggleBook = (id: string) => {
    playPageFlip();
    setOpenBooks((prev) => {
      if (prev.includes(id)) return prev.length > 1 ? prev.filter((b) => b !== id) : prev;
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const turnPage = (volId: string, dir: 'next' | 'prev', total: number) => {
    const cur = spreadByBook[volId] ?? 0;
    const next = dir === 'next' ? Math.min(total - 1, cur + 1) : Math.max(0, cur - 1);
    if (next === cur) return;
    playPageFlip();
    setTurningByBook((p) => ({ ...p, [volId]: dir }));
    setSpreadByBook((p) => ({ ...p, [volId]: next }));
    window.setTimeout(() => {
      setTurningByBook((p) => (p[volId] === dir ? { ...p, [volId]: null } : p));
    }, 360);
  };

  const openItem = async (item: WingItem, run = false) => {
    playBrassClick();
    if (item.isAntigravityProject) {
      try {
        const res = await fetch(`${API_BASE}/api/open`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: run && item.launcher ? item.launcher : item.path,
            action: run && item.launcher ? 'run' : 'antigravity',
          }),
        });
        const data = (await res.json()) as { message?: string };
        showToast(data.message ?? `Opened ${item.name}`);
        return;
      } catch {
        // fallback
      }
    }
    window.open(item.path, '_blank', 'noopener,noreferrer');
  };

  const tile49Studio = async () => {
    playBrassClick();
    try {
      const res = await fetch(`${API_BASE}/api/snap?preset=library-ag-web`, { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; snapped?: number; message?: string };
      showToast(data.ok ? `Tiled 49" studio (Wing + Antigravity + Browser).` : data.message ?? 'Tile failed');
    } catch {
      showToast('Snap bridge offline.');
    }
  };

  const q = query.trim().toLowerCase();

  return (
    <div className="wing-root">
      <header className="wing-header">
        <div className="wing-brand">
          <BookOpen size={14} />
          <span>49" EXTENDED LIBRARY</span>
        </div>
        <div className="wing-actions">
          <button type="button" className="pc-hbtn accent" onClick={() => void tile49Studio()} title="Arrange 49-inch: 1060px Library Wing + 2560px Antigravity + 1500px Browser">
            <Columns3 size={13} />
            <span>Tile 49" Studio</span>
          </button>
          <button
            type="button"
            className="pc-hbtn"
            onClick={() => {
              playBrassClick();
              setSortMode((m) => (m === 'recent' ? 'az' : 'recent'));
              setSpreadByBook({});
            }}
          >
            {sortMode === 'recent' ? 'Recent' : 'A–Z'}
          </button>
          <button type="button" className="pc-hbtn" onClick={() => void fetchProjects()} aria-label="Refresh">
            <RefreshCw size={12} />
          </button>
        </div>
      </header>

      <div className="wing-shelf-strip">
        <div className="wing-search">
          <Search size={13} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter extended library..."
          />
        </div>
        <div className="wing-vol-pills">
          {volumes.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`wing-vol-btn ${openBooks.includes(v.id) ? 'active' : ''}`}
              style={{ '--v-color': v.color } as React.CSSProperties}
              onClick={() => toggleBook(v.id)}
            >
              <span>VOL {v.volNum}</span>
              <strong>{v.title}</strong>
            </button>
          ))}
        </div>
      </div>

      <main className="wing-books-stack">
        {openBooks.map((id) => {
          const vol = volumes.find((v) => v.id === id);
          if (!vol) return null;
          const filtered = vol.items.filter(
            (i) => !q || i.name.toLowerCase().includes(q) || i.summary.toLowerCase().includes(q)
          );
          const sorted = [...filtered].sort((a, b) =>
            sortMode === 'az'
              ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
              : (b.modifiedMs ?? 0) - (a.modifiedMs ?? 0)
          );
          const perPage = 4;
          const totalSpreads = Math.max(1, Math.ceil(sorted.length / (perPage * 2)));
          const cur = Math.min(spreadByBook[vol.id] ?? 0, totalSpreads - 1);
          const slice = sorted.slice(cur * perPage * 2, (cur + 1) * perPage * 2);
          const left = slice.slice(0, perPage);
          const right = slice.slice(perPage, perPage * 2);

          const renderCard = (item: WingItem) => (
            <div key={item.id} className="pc-folio-card dense">
              <button type="button" className="pc-folio-card-main" onClick={() => void openItem(item, false)}>
                <span className="pc-folio-icon">
                  {item.iconUrl ? <img src={item.iconUrl} alt="" /> : <Rocket size={15} />}
                </span>
                <span className="pc-folio-text">
                  <span className="pc-folio-top-line">
                    <span className="pc-folio-name">{item.name}</span>
                    {item.meta && <span className="pc-folio-age">{item.meta}</span>}
                  </span>
                  <span className="pc-folio-sub">{item.summary}</span>
                </span>
              </button>
              <div className="pc-folio-card-btns">
                {item.launcher && (
                  <button type="button" className="pc-folio-act run" onClick={() => void openItem(item, true)} title="Run">
                    <Play size={11} />
                  </button>
                )}
                {item.isAntigravityProject && (
                  <button
                    type="button"
                    className="pc-folio-act"
                    onClick={() =>
                      void fetch(`${API_BASE}/api/open`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ path: item.path, action: 'explorer' }),
                      })
                    }
                    title="Open Folder"
                  >
                    <FolderOpen size={11} />
                  </button>
                )}
              </div>
            </div>
          );

          return (
            <article
              key={vol.id}
              className="pc-book-shell mode-multi"
              style={{ '--cover-color': vol.color } as React.CSSProperties}
            >
              <span className="pc-book-ribbon" aria-hidden="true" />
              {turningByBook[vol.id] && (
                <span className={`turning-leaf ${turningByBook[vol.id]}`} aria-hidden="true" />
              )}
              <div className="pc-book-spread">
                <div className="pc-book-page left">
                  <div className="pc-page-head">
                    <div className="pc-page-heading">
                      <span className="pc-page-vol">VOL {vol.volNum}</span>
                      <h2 className="pc-page-title">{vol.title}</h2>
                    </div>
                    <span className="pc-page-meta">{sorted.length}</span>
                  </div>
                  <div className="pc-page-list">{left.map(renderCard)}</div>
                  <div className="pc-page-foot">
                    <button type="button" className="pc-page-nav" disabled={cur <= 0} onClick={() => turnPage(vol.id, 'prev', totalSpreads)}>
                      <ChevronLeft size={12} /> Prev
                    </button>
                    <span className="pc-page-num">p. {cur * 2 + 1}</span>
                  </div>
                </div>
                <div className="pc-book-gutter" aria-hidden="true" />
                <div className="pc-book-page right">
                  <div className="pc-page-head">
                    <span className="pc-page-meta">
                      {cur + 1}/{totalSpreads}
                    </span>
                    {openBooks.length > 1 && (
                      <button type="button" className="pc-page-icon-btn" onClick={() => toggleBook(vol.id)} title="Close book">
                        <X size={11} />
                      </button>
                    )}
                  </div>
                  <div className="pc-page-list">{right.map(renderCard)}</div>
                  <div className="pc-page-foot">
                    <span className="pc-page-num">p. {cur * 2 + 2}</span>
                    <button type="button" className="pc-page-nav" disabled={cur >= totalSpreads - 1} onClick={() => turnPage(vol.id, 'next', totalSpreads)}>
                      Next <ChevronRight size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </main>

      {toast && <div className="pc-toast">{toast}</div>}
    </div>
  );
}
