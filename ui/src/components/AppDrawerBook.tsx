import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowDownAZ,
  ArrowUpZA,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Folder,
  Gamepad2,
  GraduationCap,
  Layers,
  Lock,
  Pin,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import type { StartMenuApp } from '../types';

export type BookTransitionFx = 'fold3d' | 'cube3d' | 'depth' | 'slide';

const BOOK_FX_CYCLE: { id: BookTransitionFx; label: string }[] = [
  { id: 'fold3d', label: '3D Fold' },
  { id: 'cube3d', label: '3D Cube' },
  { id: 'depth', label: 'Depth' },
  { id: 'slide', label: 'Slide' },
];

export type AppBookMode =
  | 'az'
  | 'za'
  | 'most-used'
  | 'grouped'
  | 'recent'
  | 'favorites'
  | 'games-media'
  | 'work-study'
  | 'samsung-tools';

interface AppCategoryGroup {
  id: string;
  label: string;
  apps: StartMenuApp[];
}

interface AppDrawerBookProps {
  apps: StartMenuApp[];
  query: string;
  onQueryChange: (val: string) => void;
  editingFavorites: boolean;
  onToggleEditFavorites: () => void;
  favoritePaths: string[];
  appUsage: Record<string, number>;
  appRecent: Record<string, number>;
  isCover: boolean;
  hiddenVaultAppCount: number;
  renderAppIcon: (app: StartMenuApp) => ReactNode;
  onWebSearch: (q: string) => void;
  onOpenVault: (spreadIdx: 10 | 11 | 12) => void;
  onClose: () => void;
}

const BOOK_TABS: { id: AppBookMode; label: string }[] = [
  { id: 'az', label: 'A–Z' },
  { id: 'za', label: 'Z–A' },
  { id: 'most-used', label: 'Most Used' },
  { id: 'grouped', label: 'Grouped' },
  { id: 'recent', label: 'Recent' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'games-media', label: 'Games & Media' },
  { id: 'work-study', label: 'Work & Study' },
  { id: 'samsung-tools', label: 'Samsung & Tools' },
];

function classifyAppGroup(app: StartMenuApp): string {
  const hay = `${app.name} ${app.path} ${app.category}`.toLowerCase();
  if (/game|xbox|twitch|chess|moonlight|sunshine|steam|retro|ppsspp|dolphin|aether|duckstation|yuzu|sudachi|play|ps remote|nvidia|geforce|emulator|minecraft|roblox|cod|pubg|fortnite/.test(hay)) {
    return 'Games & Emulators';
  }
  if (/music|youtube|spotify|netflix|hulu|disney|crunchyroll|directv|prime video|max|plex|vlc|podcast|audible|soundcloud|tv/.test(hay)) {
    return 'Media & Music';
  }
  if (/antigravity|github|termux|vscode|code|claude|gemini|chatgpt|openai|perplexity|copilot|terminal|ssh|dev|studio|canva|figma|docker/.test(hay)) {
    return 'Dev, AI & Creator';
  }
  if (/rhcsa|security|study|anki|quizlet|duolingo|notes|docs|sheets|slides|drive|calendar|gmail|outlook|mail|slack|teams|zoom|meet|notion|obsidian|pdf|office|word|excel|keep/.test(hay)) {
    return 'Work & Study';
  }
  if (/maps|waze|uber|lyft|flight|delta|united|american|southwest|airbnb|hotel|marriott|hilton|expedia|trip|travel|car|auto|gas|park/.test(hay)) {
    return 'Travel & Auto';
  }
  if (/samsung|galaxy|gallery|camera|clock|calculator|weather|my files|device care|smartthings|wearable|health|phone|dialer|messages|contacts|settings|remote/.test(hay)) {
    return 'Samsung & Utilities';
  }
  if (/google|chrome|firefox|brave|edge|browser|photos|lens|translate|home|assistant|play store|vending/.test(hay)) {
    return 'Google & Web';
  }
  return 'More Apps';
}

function chunkList<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) {
    out.push(list.slice(i, i + size));
  }
  return out;
}

export function AppDrawerBook({
  apps,
  query,
  onQueryChange,
  editingFavorites,
  onToggleEditFavorites,
  favoritePaths,
  appUsage,
  appRecent,
  isCover,
  hiddenVaultAppCount,
  renderAppIcon,
  onWebSearch,
  onOpenVault,
  onClose,
}: AppDrawerBookProps) {
  const [mode, setMode] = useState<AppBookMode>(() => {
    try {
      const saved = localStorage.getItem('cham.fold.appBookMode') as AppBookMode | null;
      if (saved && BOOK_TABS.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'az';
  });
  const [pageIdx, setPageIdx] = useState(0);
  const [scrollProg, setScrollProg] = useState(0);
  const [transitionFx, setTransitionFx] = useState<BookTransitionFx>(() => {
    try {
      const saved = localStorage.getItem('cham.fold.bookFx') as BookTransitionFx | null;
      if (saved && BOOK_FX_CYCLE.some((f) => f.id === saved)) return saved;
    } catch {
      // ignore
    }
    return 'fold3d';
  });
  const pagerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const cycleTransitionFx = () => {
    setTransitionFx((prev) => {
      const idx = BOOK_FX_CYCLE.findIndex((f) => f.id === prev);
      const next = BOOK_FX_CYCLE[(idx + 1) % BOOK_FX_CYCLE.length].id;
      try {
        localStorage.setItem('cham.fold.bookFx', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const favSet = useMemo(() => new Set(favoritePaths), [favoritePaths]);

  const selectMode = (next: AppBookMode) => {
    setMode(next);
    setPageIdx(0);
    setScrollProg(0);
    if (pagerRef.current) {
      pagerRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
    try {
      localStorage.setItem('cham.fold.appBookMode', next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setPageIdx(0);
    setScrollProg(0);
    if (pagerRef.current) {
      pagerRef.current.scrollLeft = 0;
    }
  }, [query, isCover]);

  const usageScore = (app: StartMenuApp) =>
    appUsage[app.path] ?? appUsage[app.name.toLowerCase()] ?? 0;

  const recentScore = (app: StartMenuApp) =>
    appRecent[app.path] ?? appRecent[app.name.toLowerCase()] ?? 0;

  const preparedApps = useMemo(() => {
    const base = [...apps];
    switch (mode) {
      case 'az':
        return base.sort((a, b) => a.name.localeCompare(b.name));
      case 'za':
        return base.sort((a, b) => b.name.localeCompare(a.name));
      case 'most-used':
        return base.sort((a, b) => {
          const diff = usageScore(b) - usageScore(a);
          if (diff !== 0) return diff;
          const favDiff = (favSet.has(b.path) ? 1 : 0) - (favSet.has(a.path) ? 1 : 0);
          return favDiff !== 0 ? favDiff : a.name.localeCompare(b.name);
        });
      case 'recent':
        return base.sort((a, b) => {
          const diff = recentScore(b) - recentScore(a);
          if (diff !== 0) return diff;
          return usageScore(b) - usageScore(a) || a.name.localeCompare(b.name);
        });
      case 'favorites': {
        const onlyFavs = base.filter((a) => favSet.has(a.path));
        return (onlyFavs.length > 0 ? onlyFavs : base.slice(0, 12)).sort((a, b) =>
          a.name.localeCompare(b.name)
        );
      }
      case 'games-media':
        return base
          .filter((a) => {
            const g = classifyAppGroup(a);
            return g === 'Games & Emulators' || g === 'Media & Music';
          })
          .sort((a, b) => a.name.localeCompare(b.name));
      case 'work-study':
        return base
          .filter((a) => {
            const g = classifyAppGroup(a);
            return g === 'Work & Study' || g === 'Dev, AI & Creator' || g === 'Google & Web';
          })
          .sort((a, b) => a.name.localeCompare(b.name));
      case 'samsung-tools':
        return base
          .filter((a) => {
            const g = classifyAppGroup(a);
            return g === 'Samsung & Utilities' || g === 'Travel & Auto';
          })
          .sort((a, b) => a.name.localeCompare(b.name));
      case 'grouped':
        return base.sort((a, b) => a.name.localeCompare(b.name));
    }
  }, [apps, mode, favSet, appUsage, appRecent]);

  const groupedCategories = useMemo<AppCategoryGroup[]>(() => {
    const order = [
      'Games & Emulators',
      'Media & Music',
      'Dev, AI & Creator',
      'Work & Study',
      'Google & Web',
      'Samsung & Utilities',
      'Travel & Auto',
      'More Apps',
    ];
    const buckets = new Map<string, StartMenuApp[]>();
    for (const app of preparedApps) {
      const cat = classifyAppGroup(app);
      const list = buckets.get(cat) || [];
      list.push(app);
      buckets.set(cat, list);
    }
    const result: AppCategoryGroup[] = [];
    for (const label of order) {
      const list = buckets.get(label);
      if (list && list.length > 0) {
        result.push({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label, apps: list });
      }
    }
    return result;
  }, [preparedApps]);

  // Paginate into horizontal book spreads:
  // Unfolded: 2 facing book pages per spread (12 apps Left + 12 apps Right = 24 per spread; or 4 category cards per spread)
  // Cover: 1 crisp book page per swipe (12 apps per page; or 2 category cards per page)
  const appSpreads = useMemo(() => {
    const perPage = 12;
    const pages = chunkList(preparedApps, perPage);
    if (isCover) {
      return pages.map((left) => ({ left, right: [] as StartMenuApp[] }));
    }
    const spreads: { left: StartMenuApp[]; right: StartMenuApp[] }[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      spreads.push({ left: pages[i], right: pages[i + 1] || [] });
    }
    return spreads;
  }, [preparedApps, isCover]);

  const groupSpreads = useMemo(() => {
    const perPage = 2;
    const pages = chunkList(groupedCategories, perPage);
    if (isCover) {
      return pages.map((left) => ({ left, right: [] as AppCategoryGroup[] }));
    }
    const spreads: { left: AppCategoryGroup[]; right: AppCategoryGroup[] }[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      spreads.push({ left: pages[i], right: pages[i + 1] || [] });
    }
    return spreads;
  }, [groupedCategories, isCover]);

  const totalSpreads = mode === 'grouped' ? groupSpreads.length : appSpreads.length;
  const safePageIdx = Math.min(pageIdx, Math.max(0, totalSpreads - 1));

  const jumpToSpread = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(totalSpreads - 1, nextIdx));
    setPageIdx(clamped);
    const el = pagerRef.current;
    if (el && el.clientWidth > 0) {
      el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
    }
  };

  const handleScroll = () => {
    const el = pagerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const rawProg = el.scrollLeft / el.clientWidth;
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (pagerRef.current && pagerRef.current.clientWidth > 0) {
          setScrollProg(pagerRef.current.scrollLeft / pagerRef.current.clientWidth);
        }
      });
    }
    const idx = Math.max(0, Math.min(totalSpreads - 1, Math.round(rawProg)));
    if (idx !== pageIdx) setPageIdx(idx);
  };

  const getSpreadStyle = (sIdx: number): CSSProperties | undefined => {
    if (transitionFx === 'slide') return undefined;
    const delta = Math.max(-1.25, Math.min(1.25, sIdx - scrollProg));
    const abs = Math.abs(delta);
    if (abs < 0.004) return undefined;
    if (transitionFx === 'fold3d') {
      return {
        transform: `perspective(1400px) rotateY(${(-delta * 30).toFixed(2)}deg) scale(${(1 - abs * 0.07).toFixed(3)})`,
        transformOrigin: delta > 0 ? 'left center' : 'right center',
        opacity: Math.max(0.45, 1 - abs * 0.42),
      };
    }
    if (transitionFx === 'cube3d') {
      return {
        transform: `perspective(1200px) rotateY(${(delta * 46).toFixed(2)}deg) translateZ(${(-abs * 32).toFixed(1)}px)`,
        transformOrigin: delta > 0 ? 'left center' : 'right center',
        opacity: Math.max(0.35, 1 - abs * 0.52),
      };
    }
    return {
      transform: `scale(${(1 - abs * 0.13).toFixed(3)}) translateY(${(abs * 14).toFixed(1)}px)`,
      opacity: Math.max(0.32, 1 - abs * 0.62),
    };
  };

  const renderTabIcon = (id: AppBookMode) => {
    switch (id) {
      case 'az': return <ArrowDownAZ size={11} />;
      case 'za': return <ArrowUpZA size={11} />;
      case 'most-used': return <Flame size={11} />;
      case 'grouped': return <Folder size={11} />;
      case 'recent': return <Clock size={11} />;
      case 'favorites': return <Pin size={11} />;
      case 'games-media': return <Gamepad2 size={11} />;
      case 'work-study': return <GraduationCap size={11} />;
      case 'samsung-tools': return <Smartphone size={11} />;
    }
  };

  const pageRangeBadge = (list: StartMenuApp[], fallback: string) => {
    if (list.length === 0) return fallback;
    if (mode === 'az' || mode === 'za') {
      const a = list[0].name.charAt(0).toUpperCase();
      const b = list[list.length - 1].name.charAt(0).toUpperCase();
      return a === b ? a : `${a} – ${b}`;
    }
    return fallback;
  };

  return (
    <div
      className="oneui-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="All Apps Book Drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="oneui-book-drawer">
        {/* Top Search & Edit Header */}
        <div className="oneui-google-bar">
          <Search size={17} color="var(--oneui-text-secondary)" />
          <label htmlFor="oneui-finder" className="oneui-sr-only">
            Search apps
          </label>
          <input
            id="oneui-finder"
            className="oneui-google-input"
            type="search"
            placeholder={editingFavorites ? 'Tap apps to pin to My Favorites...' : 'Search apps across book...'}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
          <button
            type="button"
            className={`oneui-preview-chip${editingFavorites ? ' is-on-chip' : ''}`}
            onClick={onToggleEditFavorites}
          >
            {editingFavorites ? 'Done' : 'Edit Favs'}
          </button>
          <button
            type="button"
            className="oneui-icon-hit"
            onClick={onClose}
            aria-label="Close App Drawer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Category & Sort Mode Switcher */}
        <div className="oneui-book-tabs" role="tablist" aria-label="App drawer sort and category views">
          {BOOK_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              className={`oneui-book-tab${mode === tab.id ? ' is-active' : ''}`}
              onClick={() => selectMode(tab.id)}
            >
              {renderTabIcon(tab.id)}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Horizontal Book-Style Left-to-Right Swipe Stage */}
        {preparedApps.length === 0 ? (
          <div className="oneui-book-empty">
            <span style={{ fontSize: 13, color: 'var(--oneui-text-secondary)' }}>
              {query.trim()
                ? `No installed apps match "${query.trim()}"`
                : 'No apps in this category yet'}
            </span>
            {query.trim() && (
              <button
                type="button"
                className="oneui-preview-chip"
                onClick={() => onWebSearch(query.trim())}
              >
                <Search size={11} /> Search Google
              </button>
            )}
          </div>
        ) : (
          <div
            ref={pagerRef}
            className="oneui-book-pager"
            onScroll={handleScroll}
            aria-label="Swipe left or right to flip app book pages"
          >
            {mode === 'grouped'
              ? groupSpreads.map((spread, sIdx) => (
                  <div key={`grp-${sIdx}`} className="oneui-book-slide">
                    <div
                      className={`oneui-book-spread${isCover ? ' is-single' : ''}`}
                      style={getSpreadStyle(sIdx)}
                    >
                      <div className="oneui-book-page">
                        <div className="oneui-book-page-head">
                          <span className="oneui-book-page-eyebrow">
                            <BookOpen size={11} /> {isCover ? `PAGE ${sIdx + 1}` : `PAGE ${sIdx * 2 + 1} · CATEGORIES`}
                          </span>
                          <span className="oneui-book-page-count oneui-tabular">
                            {spread.left.reduce((sum, g) => sum + g.apps.length, 0)} apps
                          </span>
                        </div>
                        <div className="oneui-book-groups">
                          {spread.left.map((group) => (
                            <div key={group.id} className="oneui-book-group-card">
                              <div className="oneui-book-group-head">
                                <span>{group.label}</span>
                                <span className="oneui-tabular">{group.apps.length}</span>
                              </div>
                              <div className="oneui-book-group-grid">
                                {group.apps.slice(0, 8).map((app) => renderAppIcon(app))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {!isCover && <div className="oneui-book-spine" aria-hidden="true" />}

                      {!isCover && (
                        <div className="oneui-book-page">
                          <div className="oneui-book-page-head">
                            <span className="oneui-book-page-eyebrow">
                              <BookOpen size={11} /> PAGE {sIdx * 2 + 2} · CATEGORIES
                            </span>
                            <span className="oneui-book-page-count oneui-tabular">
                              {spread.right.reduce((sum, g) => sum + g.apps.length, 0)} apps
                            </span>
                          </div>
                          {spread.right.length > 0 ? (
                            <div className="oneui-book-groups">
                              {spread.right.map((group) => (
                                <div key={group.id} className="oneui-book-group-card">
                                  <div className="oneui-book-group-head">
                                    <span>{group.label}</span>
                                    <span className="oneui-tabular">{group.apps.length}</span>
                                  </div>
                                  <div className="oneui-book-group-grid">
                                    {group.apps.slice(0, 8).map((app) => renderAppIcon(app))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="oneui-book-blank-note">End of App Library Book</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              : appSpreads.map((spread, sIdx) => (
                  <div key={`app-${mode}-${sIdx}`} className="oneui-book-slide">
                    <div
                      className={`oneui-book-spread${isCover ? ' is-single' : ''}`}
                      style={getSpreadStyle(sIdx)}
                    >
                      <div className="oneui-book-page">
                        <div className="oneui-book-page-head">
                          <span className="oneui-book-page-eyebrow">
                            <BookOpen size={11} />{' '}
                            {isCover ? `PAGE ${sIdx + 1}` : `PAGE ${sIdx * 2 + 1}`} ·{' '}
                            {pageRangeBadge(spread.left, BOOK_TABS.find((t) => t.id === mode)?.label || 'Apps')}
                          </span>
                          <span className="oneui-book-page-count oneui-tabular">
                            {spread.left.length} apps
                          </span>
                        </div>
                        <div className="oneui-book-grid">
                          {spread.left.map((app) => renderAppIcon(app))}
                        </div>
                      </div>

                      {!isCover && <div className="oneui-book-spine" aria-hidden="true" />}

                      {!isCover && (
                        <div className="oneui-book-page">
                          <div className="oneui-book-page-head">
                            <span className="oneui-book-page-eyebrow">
                              <BookOpen size={11} /> PAGE {sIdx * 2 + 2} ·{' '}
                              {pageRangeBadge(spread.right, 'Library')}
                            </span>
                            <span className="oneui-book-page-count oneui-tabular">
                              {spread.right.length} apps
                            </span>
                          </div>
                          {spread.right.length > 0 ? (
                            <div className="oneui-book-grid">
                              {spread.right.map((app) => renderAppIcon(app))}
                            </div>
                          ) : (
                            <div className="oneui-book-blank-note">Swipe left for previous apps</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
          </div>
        )}

        {/* Book Page Turn Controls + Vault Protection Strip */}
        <div className="oneui-book-footer">
          <div className="oneui-book-turn-row">
            <button
              type="button"
              className="oneui-book-turn-btn"
              disabled={safePageIdx <= 0}
              onClick={() => jumpToSpread(safePageIdx - 1)}
              aria-label="Previous app book page"
            >
              <ChevronLeft size={14} /> Prev
            </button>

            <div className="oneui-book-dots" aria-label="App book page indicator">
              {Array.from({ length: Math.max(1, totalSpreads) }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={`oneui-book-dot${i === safePageIdx ? ' is-active' : ''}`}
                  onClick={() => jumpToSpread(i)}
                  aria-label={`App book spread ${i + 1}`}
                />
              ))}
              <span className="oneui-book-page-num oneui-tabular">
                {totalSpreads > 0 ? `${safePageIdx + 1} / ${totalSpreads}` : '0 / 0'}
              </span>
              <button
                type="button"
                className="oneui-preview-chip"
                onClick={cycleTransitionFx}
                aria-label="Switch app book page transition effect"
                title="Tap to cycle page-turn transition: 3D Fold, 3D Cube, Depth, Slide"
              >
                <Layers size={10} />
                {BOOK_FX_CYCLE.find((f) => f.id === transitionFx)?.label}
              </button>
            </div>

            <button
              type="button"
              className="oneui-book-turn-btn"
              disabled={safePageIdx >= totalSpreads - 1}
              onClick={() => jumpToSpread(safePageIdx + 1)}
              aria-label="Next app book page"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>

          <div className="oneui-drawer-vault-note" aria-label="Protected apps hidden in Vaults">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--oneui-text-secondary)' }}>
              <Lock size={11} color="#d4b475" />
              {hiddenVaultAppCount > 0
                ? `${hiddenVaultAppCount} Vault apps shielded`
                : 'Finance, Social & Shopping shielded in Vaults'}
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="oneui-preview-chip"
                style={{ borderColor: 'rgba(212,180,117,0.45)', color: '#e8d5a8' }}
                onClick={() => onOpenVault(10)}
              >
                Finance
              </button>
              <button
                type="button"
                className="oneui-preview-chip"
                onClick={() => onOpenVault(11)}
              >
                Social
              </button>
              <button
                type="button"
                className="oneui-preview-chip"
                style={{ borderColor: 'rgba(212,180,117,0.45)', color: '#e8d5a8' }}
                onClick={() => onOpenVault(12)}
              >
                Shop
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
