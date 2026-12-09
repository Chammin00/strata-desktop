import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BookMarked,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Layers,
  LayoutGrid,
  ListChecks,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { playPageFlip } from '../utils/soundFx';
import { hapticPageFlip, hapticTick } from '../utils/haptics';

export type SortMode = 'manual' | 'az' | 'most-used' | 'category';
export type DeckLayoutMode = 'book' | 'fan' | 'flat' | 'wallet';

export interface CardEntry {
  id: string;
  name: string;
  path: string;
  kind: 'app' | 'folder' | 'shortcut' | 'file' | 'web';
  category?: string;
  iconUrl?: string | null;
}

interface BinderDeckProps {
  binderTitle: string;
  binderColor: string;
  binderCode: string;
  items: CardEntry[];
  usageCounts: Record<string, number>;
  layoutMode: DeckLayoutMode;
  isTouchDevice?: boolean;
  showAlphaBar?: boolean;
  bookIndexTabs?: Array<{ id: string; shortLabel: string; color: string; active: boolean }>;
  onSelectIndexTab?: (id: string) => void;
  onPullBookmark?: () => void;
  onAutoSortAll?: () => void;
  onCloseBook?: () => void;
  onManageBook?: () => void;
  onToggleLayout: () => void;
  onAddClick: () => void;
  onOpenItem: (item: CardEntry) => void;
  onHoldHalfItem?: (item: CardEntry) => void;
  onContextItem: (e: React.MouseEvent, item: CardEntry) => void;
  onReorderDrop?: (draggedId: string, targetId: string) => void;
  renderIcon: (kind: CardEntry['kind'], iconUrl?: string | null) => React.ReactNode;
}

export function BinderDeck({
  binderTitle,
  binderColor,
  binderCode,
  items,
  usageCounts,
  layoutMode,
  isTouchDevice = false,
  showAlphaBar = false,
  bookIndexTabs,
  onSelectIndexTab,
  onPullBookmark,
  onAutoSortAll,
  onCloseBook,
  onManageBook,
  onToggleLayout,
  onAddClick,
  onOpenItem,
  onHoldHalfItem,
  onContextItem,
  onReorderDrop,
  renderIcon,
}: BinderDeckProps) {
  const holdTimerRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHoldTimer = (item: CardEntry) => {
    clearHoldTimer();
    didHoldRef.current = false;
    if (!onHoldHalfItem) return;
    holdTimerRef.current = window.setTimeout(() => {
      didHoldRef.current = true;
      holdTimerRef.current = null;
      try {
        navigator.vibrate?.(25);
      } catch {
        // ignore
      }
      onHoldHalfItem(item);
    }, 420);
  };
  const [activeIndex, setActiveIndex] = useState(0);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [walletTouchStart, setWalletTouchStart] = useState<{ x: number; y: number } | null>(null);
  const [flapAnim, setFlapAnim] = useState<'down' | 'up' | null>(null);
  const [bookSpread, setBookSpread] = useState(0);
  const [pageTurnAnim, setPageTurnAnim] = useState<'next' | 'prev' | null>(null);
  const [bookTouchStart, setBookTouchStart] = useState<{ x: number; y: number } | null>(null);
  const [narrowSplit, setNarrowSplit] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 560 : false
  );
  const [sortMode, setSortMode] = useState<SortMode>(showAlphaBar ? 'az' : 'manual');
  const [alphaFilter, setAlphaFilter] = useState<string>('ALL');

  useEffect(() => {
    const onResize = () => setNarrowSplit(window.innerWidth <= 560);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setAlphaFilter('ALL');
    setBookSpread(0);
  }, [binderTitle]);

  useEffect(() => {
    if (!pageTurnAnim) return;
    const t = window.setTimeout(() => setPageTurnAnim(null), 380);
    return () => window.clearTimeout(t);
  }, [pageTurnAnim]);

  const sortedItems = useMemo(() => {
    let base = [...items];
    if (showAlphaBar && alphaFilter !== 'ALL') {
      base = base.filter((item) => {
        const ch = item.name.trim().charAt(0).toUpperCase();
        if (alphaFilter === '#') return !/[A-Z]/.test(ch);
        return ch === alphaFilter;
      });
    }
    if (sortMode === 'az') {
      base.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    } else if (sortMode === 'most-used') {
      base.sort(
        (a, b) =>
          (usageCounts[b.id] ?? 0) - (usageCounts[a.id] ?? 0) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      );
    } else if (sortMode === 'category') {
      base.sort(
        (a, b) =>
          (a.category ?? '').localeCompare(b.category ?? '') ||
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      );
    }
    return base;
  }, [alphaFilter, items, showAlphaBar, sortMode, usageCounts]);

  const availableLetters = useMemo(() => {
    if (!showAlphaBar) return [];
    const set = new Set<string>();
    for (const item of items) {
      const ch = item.name.trim().charAt(0).toUpperCase();
      set.add(/[A-Z]/.test(ch) ? ch : '#');
    }
    return ['ALL', ...Array.from(set).sort()];
  }, [items, showAlphaBar]);

  const cycleSortMode = () => {
    const order: SortMode[] = ['az', 'most-used', 'category', 'manual'];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
  };

  const sortLabel =
    sortMode === 'az'
      ? 'A–Z'
      : sortMode === 'most-used'
        ? 'Most Used'
        : sortMode === 'category'
          ? 'Category'
          : 'Custom';

  useEffect(() => {
    setActiveIndex((prev) => (items.length === 0 ? 0 : Math.min(prev, items.length - 1)));
  }, [items.length, binderTitle]);

  const stepCard = (delta: number) => {
    if (items.length === 0) return;
    setFlapAnim(delta > 0 ? 'down' : 'up');
    setActiveIndex((prev) => (prev + delta + items.length) % items.length);
  };

  useEffect(() => {
    if (!flapAnim) return;
    const t = window.setTimeout(() => setFlapAnim(null), 260);
    return () => window.clearTimeout(t);
  }, [flapAnim]);

  if (items.length === 0) {
    return (
      <div className="binder-empty-mat">
        <div className="binder-cover-card" style={{ borderTopColor: binderColor }}>
          <span className="binder-code-stamp">{binderCode}</span>
          <h1 className="binder-cover-title">{binderTitle}</h1>
          <p className="binder-cover-desc">
            {isTouchDevice
              ? 'This binder is empty. Tap below to add your favorite apps, emulators, or web links.'
              : 'This studio binder is empty. Add your favorite Windows apps, projects, or web links as physical studio cards.'}
          </p>
          <button type="button" className="brass-button" onClick={onAddClick}>
            <Plus size={14} strokeWidth={2} />
            <span>Add studio card</span>
          </button>
        </div>
      </div>
    );
  }

  if (layoutMode === 'book') {
    const perPage = narrowSplit ? 6 : 6;
    const perSpread = narrowSplit ? perPage : perPage * 2;
    const totalSpreads = Math.max(1, Math.ceil(sortedItems.length / perSpread));
    const safeSpread = Math.min(bookSpread, totalSpreads - 1);
    const startIdx = safeSpread * perSpread;
    const leftItems = sortedItems.slice(startIdx, startIdx + perPage);
    const rightItems = narrowSplit ? [] : sortedItems.slice(startIdx + perPage, startIdx + perSpread);
    const leftPageNum = narrowSplit ? safeSpread + 1 : safeSpread * 2 + 1;
    const rightPageNum = safeSpread * 2 + 2;

    const turnSpread = (delta: number) => {
      if (totalSpreads <= 1) return;
      playPageFlip();
      const next = (safeSpread + delta + totalSpreads) % totalSpreads;
      setPageTurnAnim(delta > 0 ? 'next' : 'prev');
      setBookSpread(next);
    };

    const renderBookCard = (item: CardEntry) => {
      const count = usageCounts[item.id] ?? 0;
      return (
        <button
          key={item.id}
          type="button"
          className="book-app-tile"
          onPointerDown={(e) => {
            if (e.button === 0 || e.pointerType === 'touch' || e.pointerType === 'pen') {
              startHoldTimer(item);
            }
          }}
          onPointerUp={clearHoldTimer}
          onPointerLeave={clearHoldTimer}
          onPointerCancel={clearHoldTimer}
          onClick={() => {
            if (didHoldRef.current) {
              didHoldRef.current = false;
              return;
            }
            onOpenItem(item);
          }}
          onContextMenu={(e) => {
            clearHoldTimer();
            onContextItem(e, item);
          }}
          title={`${item.name} · Tap to open · Hold for 1/2 Screen`}
        >
          <span className="book-tile-icon">{renderIcon(item.kind, item.iconUrl)}</span>
          <span className="book-tile-name">{item.name}</span>
          {count > 0 && <span className="book-tile-count tabular">{count}×</span>}
        </button>
      );
    };

    return (
      <div
        className="open-book-stage"
        onTouchStart={(e) => {
          if (e.touches.length === 1) {
            setBookTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
          }
        }}
        onTouchEnd={(e) => {
          if (!bookTouchStart || e.changedTouches.length === 0) return;
          const dx = e.changedTouches[0].clientX - bookTouchStart.x;
          const dy = e.changedTouches[0].clientY - bookTouchStart.y;
          setBookTouchStart(null);
          if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            if (totalSpreads > 1) {
              e.stopPropagation();
              turnSpread(dx < 0 ? 1 : -1);
            }
          }
        }}
      >
        <div
          className={`hardcover-book-frame ${pageTurnAnim ? `turning-${pageTurnAnim}` : ''}`}
          style={{ '--book-cover': binderColor } as React.CSSProperties}
        >
          {/* Stacked Paper Edges Left & Right */}
          <div className="book-edge-stack left" aria-hidden="true" />
          <div className="book-edge-stack right" aria-hidden="true" />

          {/* #1 Signature Cham Riveted Brass Corner Guards */}
          <span className="cham-corner tl" aria-hidden="true" />
          <span className="cham-corner tr" aria-hidden="true" />
          <span className="cham-corner bl" aria-hidden="true" />
          <span className="cham-corner br" aria-hidden="true" />

          {/* #3 Physical Pullable Silk & Brass Bookmark Ribbon */}
          {onPullBookmark && (
            <button
              type="button"
              className="book-bookmark-ribbon"
              onClick={() => {
                hapticTick();
                playPageFlip();
                onPullBookmark();
              }}
              title="Pull Brass Bookmark — Jump to ★ Favorites / Video Approval"
              aria-label="Pull Brass Bookmark"
            >
              <span className="ribbon-emblem">★</span>
            </button>
          )}

          {/* #2 Physical Right-Edge Leather Index Tabs */}
          {bookIndexTabs && bookIndexTabs.length > 0 && onSelectIndexTab && (
            <div className="book-edge-index-tabs" role="tablist" aria-label="Book Index Tabs">
              {bookIndexTabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={t.active}
                  className={`book-edge-tab ${t.active ? 'active' : ''}`}
                  style={{ '--tab-color': t.color } as React.CSSProperties}
                  onClick={() => {
                    hapticPageFlip();
                    onSelectIndexTab(t.id);
                  }}
                  title={t.shortLabel}
                >
                  {t.shortLabel}
                </button>
              ))}
            </div>
          )}

          {/* LEFT PAGE */}
          <div className="book-page left-page">
            <span className="cham-watermark" aria-hidden="true">CHAM</span>
            <div className="book-page-head">
              <div className="book-chapter-title">
                <span className="book-chapter-code tabular">{binderCode}</span>
                <h1 className="book-chapter-name">{binderTitle}</h1>
              </div>
              <div className="book-page-tools">
                <button
                  type="button"
                  className="book-tool-chip"
                  onClick={cycleSortMode}
                  title="Sort order"
                >
                  <ArrowUpDown size={11} strokeWidth={2} />
                  <span>{sortLabel}</span>
                </button>
                {narrowSplit && onCloseBook && (
                  <button
                    type="button"
                    className="book-tool-chip"
                    onClick={onCloseBook}
                    title="Close book back to bookshelf"
                  >
                    <BookMarked size={11} strokeWidth={2} />
                    <span>Shelve</span>
                  </button>
                )}
              </div>
            </div>

            {showAlphaBar && availableLetters.length > 2 && (
              <div className="alpha-jump-bar book-alpha" role="tablist">
                {availableLetters.map((letter) => (
                  <button
                    key={letter}
                    type="button"
                    role="tab"
                    aria-selected={alphaFilter === letter}
                    className={`alpha-chip ${alphaFilter === letter ? 'active' : ''}`}
                    onClick={() => {
                      setAlphaFilter(letter);
                      setBookSpread(0);
                    }}
                  >
                    {letter}
                  </button>
                ))}
              </div>
            )}

            <div className="book-page-grid">{leftItems.map(renderBookCard)}</div>

            <div className="book-page-foot">
              <button
                type="button"
                className="book-turn-btn"
                onClick={() => turnSpread(-1)}
                disabled={totalSpreads <= 1}
                aria-label="Turn to previous page"
              >
                <ChevronLeft size={13} strokeWidth={2.2} />
                <span>Prev</span>
              </button>
              <span className="book-page-num tabular">p. {leftPageNum}</span>
              {narrowSplit && (
                <button
                  type="button"
                  className="book-turn-btn"
                  onClick={() => turnSpread(1)}
                  disabled={totalSpreads <= 1}
                  aria-label="Turn to next page"
                >
                  <span>Next</span>
                  <ChevronRight size={13} strokeWidth={2.2} />
                </button>
              )}
            </div>
            {totalSpreads > 1 && (
              <button
                type="button"
                className="book-corner-curl left"
                onClick={() => turnSpread(-1)}
                aria-label="Turn back page"
                title="Turn back page"
              />
            )}
          </div>

          {/* CENTER SPINE CREASE (Aligns with Z Fold 6 Fold!) */}
          <div className="book-spine-gutter" aria-hidden="true">
            <span className="book-ribbon-mark" />
          </div>

          {/* RIGHT PAGE */}
          <div className="book-page right-page">
            <div className="book-page-head">
              <span className="book-page-sub tabular">
                {sortedItems.length} items · Spread {safeSpread + 1}/{totalSpreads}
              </span>
              <div className="book-page-tools">
                {onAutoSortAll && (
                  <button
                    type="button"
                    className="book-tool-chip"
                    onClick={onAutoSortAll}
                    title="Auto-sort all apps"
                  >
                    <Sparkles size={11} strokeWidth={2} />
                    <span>Sort</span>
                  </button>
                )}
                {onManageBook && (
                  <button
                    type="button"
                    className="book-tool-chip"
                    onClick={onManageBook}
                    title="Sort, add, remove, or move items in this book"
                  >
                    <ListChecks size={11} strokeWidth={2} />
                    <span>Edit</span>
                  </button>
                )}
                <button
                  type="button"
                  className="book-tool-chip"
                  onClick={onToggleLayout}
                  title="Switch layout (Book / Fan / Flat / Wallet)"
                >
                  <LayoutGrid size={11} strokeWidth={2} />
                  <span>View</span>
                </button>
                {onCloseBook && (
                  <button
                    type="button"
                    className="book-tool-chip"
                    onClick={onCloseBook}
                    title="Close book and return to bookshelf"
                  >
                    <BookMarked size={11} strokeWidth={2} />
                    <span>Close</span>
                  </button>
                )}
                <button
                  type="button"
                  className="book-tool-chip accent"
                  onClick={onAddClick}
                  title="Add app or link to this book"
                >
                  <Plus size={11} strokeWidth={2.2} />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="book-page-grid">
              {rightItems.length > 0 ? (
                rightItems.map(renderBookCard)
              ) : (
                <div className="book-blank-note">
                  <span>Tap + Add to file more apps onto page {rightPageNum}</span>
                </div>
              )}
            </div>

            <div className="book-page-foot right">
              <span className="book-page-num tabular">p. {rightPageNum}</span>
              <button
                type="button"
                className="book-turn-btn"
                onClick={() => turnSpread(1)}
                disabled={totalSpreads <= 1}
                aria-label="Turn to next page"
              >
                <span>Next</span>
                <ChevronRight size={13} strokeWidth={2.2} />
              </button>
            </div>
            {totalSpreads > 1 && (
              <button
                type="button"
                className="book-corner-curl right"
                onClick={() => turnSpread(1)}
                aria-label="Turn next page"
                title="Turn next page"
              />
            )}
          </div>

          {/* Animated 3D Turning Page Leaf */}
          {pageTurnAnim && (
            <div className={`turning-leaf ${pageTurnAnim}`} aria-hidden="true" />
          )}
        </div>
      </div>
    );
  }

  if (layoutMode === 'flat') {
    return (
      <div className="flat-mat-wrap">
        <div className="mat-header-strip">
          <div className="mat-header-left">
            <span className="binder-swatch" style={{ backgroundColor: binderColor }} />
            <h1 className="mat-title">{binderTitle}</h1>
            <span className="mat-count tabular">{items.length} cards</span>
          </div>
          <div className="mat-header-actions">
            <button
              type="button"
              className="desk-chip-btn"
              onClick={cycleSortMode}
              title="Change sort order (A-Z, Most Used, Category, Custom)"
            >
              <ArrowUpDown size={12} strokeWidth={2} />
              <span>{sortLabel}</span>
            </button>
            {onAutoSortAll && (
              <button
                type="button"
                className="desk-chip-btn"
                onClick={onAutoSortAll}
                title="Auto-sort all installed apps into binders"
              >
                <Sparkles size={12} strokeWidth={2} />
                <span>Auto-Sort</span>
              </button>
            )}
            <button type="button" className="desk-chip-btn" onClick={onToggleLayout}>
              <Wallet size={13} strokeWidth={1.75} />
              <span>Wallet</span>
            </button>
            <button type="button" className="desk-chip-btn accent" onClick={onAddClick}>
              <Plus size={13} strokeWidth={2} />
              <span>Add card</span>
            </button>
          </div>
        </div>

        {showAlphaBar && availableLetters.length > 2 && (
          <div className="alpha-jump-bar" role="tablist" aria-label="Filter apps by letter">
            {availableLetters.map((letter) => (
              <button
                key={letter}
                type="button"
                role="tab"
                aria-selected={alphaFilter === letter}
                className={`alpha-chip ${alphaFilter === letter ? 'active' : ''}`}
                onClick={() => setAlphaFilter(letter)}
              >
                {letter}
              </button>
            ))}
          </div>
        )}

        <div className="paper-flat-grid" role="list">
          {sortedItems.map((item) => {
            const count = usageCounts[item.id] ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                role="listitem"
                draggable={Boolean(onReorderDrop)}
                onDragStart={() => setDraggedId(item.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedId && onReorderDrop) {
                    onReorderDrop(draggedId, item.id);
                  }
                  setDraggedId(null);
                }}
                onDragEnd={() => setDraggedId(null)}
                className={`paper-card-flat ${draggedId === item.id ? 'dragging' : ''}`}
                onClick={isTouchDevice ? () => onOpenItem(item) : undefined}
                onDoubleClick={!isTouchDevice ? () => onOpenItem(item) : undefined}
                onContextMenu={(e) => onContextItem(e, item)}
              >
                <div className="paper-card-top">
                  <span className="paper-icon-well">{renderIcon(item.kind, item.iconUrl)}</span>
                  {count > 0 && <span className="paper-count-pill tabular">{count}×</span>}
                </div>
                <span className="paper-card-title">{item.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (layoutMode === 'wallet') {
    const visibleWalletCount = Math.min(items.length, 5);
    return (
      <div
        className="wallet-stage"
        onWheel={(e) => {
          if (Math.abs(e.deltaY) > 10) {
            stepCard(e.deltaY > 0 ? 1 : -1);
          }
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 1) {
            setWalletTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
          }
        }}
        onTouchEnd={(e) => {
          if (!walletTouchStart || e.changedTouches.length === 0) return;
          const dx = e.changedTouches[0].clientX - walletTouchStart.x;
          const dy = e.changedTouches[0].clientY - walletTouchStart.y;
          setWalletTouchStart(null);
          if (Math.abs(dy) > 34 && Math.abs(dy) > Math.abs(dx) * 1.15) {
            e.stopPropagation();
            stepCard(dy > 0 ? 1 : -1);
          }
        }}
      >
        <div className="mat-header-strip">
          <div className="mat-header-left">
            <span className="binder-swatch" style={{ backgroundColor: binderColor }} />
            <h1 className="mat-title">{binderTitle}</h1>
            <span className="mat-count tabular">
              {activeIndex + 1} / {items.length}
            </span>
          </div>
          <div className="mat-header-actions">
            <button
              type="button"
              className="desk-chip-btn"
              onClick={() => stepCard(-1)}
              aria-label="Flap previous card up"
              title="Previous card"
            >
              <ChevronUp size={13} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="desk-chip-btn"
              onClick={() => stepCard(1)}
              aria-label="Flap next card down"
              title="Next card"
            >
              <ChevronDown size={13} strokeWidth={2} />
            </button>
            <button type="button" className="desk-chip-btn" onClick={onToggleLayout}>
              <Layers size={13} strokeWidth={1.75} />
              <span>Fan</span>
            </button>
            <button type="button" className="desk-chip-btn accent" onClick={onAddClick}>
              <Plus size={13} strokeWidth={2} />
              <span>Add</span>
            </button>
          </div>
        </div>

        <div className="wallet-leather-body" style={{ '--wallet-accent': binderColor } as React.CSSProperties}>
          <div className="wallet-brass-clasp" aria-hidden="true" />

          <div className="wallet-pocket-stack" role="list" aria-label={`${binderTitle} wallet cards`}>
            {Array.from({ length: visibleWalletCount })
              .map((_, i) => visibleWalletCount - 1 - i)
              .map((offset) => {
                const idx = (activeIndex + offset) % items.length;
                const item = items[idx];
                const isFront = offset === 0;
                const count = usageCounts[item.id] ?? 0;
                const translateY = (visibleWalletCount - 1 - offset) * 38;
                const scale = 1 - offset * 0.035;
                const rotateX = isFront ? 0 : -14 - offset * 3;

                return (
                  <div
                    key={`${item.id}-${idx}`}
                    role="listitem"
                    className={`wallet-flap-card ${isFront ? 'front' : 'tucked'} ${
                      isFront && flapAnim ? `flap-${flapAnim}` : ''
                    }`}
                    style={{
                      zIndex: visibleWalletCount - offset,
                      transform: `translateY(${translateY}px) scale(${scale}) rotateX(${rotateX}deg)`,
                    }}
                    onClick={() => {
                      if (isFront) onOpenItem(item);
                      else setActiveIndex(idx);
                    }}
                    onContextMenu={(e) => onContextItem(e, item)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (isFront) onOpenItem(item);
                        else setActiveIndex(idx);
                      }
                    }}
                  >
                    <div className="wallet-card-lip">
                      <span className="wallet-lip-left">
                        <span className="wallet-lip-index tabular">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="wallet-lip-name">{item.name}</span>
                      </span>
                      <span className="wallet-lip-tag">
                        {isFront ? 'OPEN' : item.category || item.kind}
                      </span>
                    </div>

                    {isFront && (
                      <div className="wallet-card-face">
                        <div className="paper-icon-well">{renderIcon(item.kind, item.iconUrl)}</div>
                        <div className="wallet-face-meta">
                          <h2 className="wallet-face-title">{item.name}</h2>
                          <span className="wallet-face-sub">
                            {count > 0 ? `Opened ${count}×` : isTouchDevice ? 'Tap to launch' : 'Click to launch'}
                          </span>
                        </div>
                        <span className="wallet-launch-badge">
                          <ExternalLink size={13} strokeWidth={2} />
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        <div className="fan-hint-caption">
          {isTouchDevice
            ? 'Swipe down to flap open next card · Swipe left/right to switch pages'
            : 'Scroll or click arrows to flap cards downward'}
        </div>
      </div>
    );
  }

  const activeItem = items[activeIndex] ?? items[0];
  const visibleCount = Math.min(items.length, 7);

  return (
    <div
      className="fan-stage"
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 10) {
          stepCard(e.deltaY > 0 ? 1 : -1);
        }
      }}
      onTouchStart={(e) => {
        e.stopPropagation();
        if (e.touches.length > 0) setTouchStartX(e.touches[0].clientX);
      }}
      onTouchEnd={(e) => {
        e.stopPropagation();
        if (touchStartX === null || e.changedTouches.length === 0) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 36) {
          stepCard(dx < 0 ? 1 : -1);
        }
        setTouchStartX(null);
      }}
    >
      {/* Left Physical Binder Cover */}
      <div className="binder-folio" style={{ backgroundColor: binderColor }}>
        <div className="folio-brass-plate">
          <span className="folio-code tabular">{binderCode}</span>
          <h1 className="folio-title">{binderTitle}</h1>
          <span className="folio-count tabular">
            Card {activeIndex + 1} of {items.length}
          </span>
        </div>

        <div className="folio-controls">
          <div className="folio-nav-row">
            <button
              type="button"
              className="folio-btn"
              onClick={() => stepCard(-1)}
              aria-label="Previous card"
            >
              <ChevronLeft size={15} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="folio-btn"
              onClick={() => stepCard(1)}
              aria-label="Next card"
            >
              <ChevronRight size={15} strokeWidth={2} />
            </button>
          </div>

          <button type="button" className="folio-action-btn" onClick={onToggleLayout}>
            <LayoutGrid size={13} strokeWidth={1.75} />
            <span>Lay flat on desk</span>
          </button>

          <button type="button" className="folio-action-btn" onClick={onAddClick}>
            <Plus size={13} strokeWidth={2} />
            <span>Add card to binder</span>
          </button>
        </div>
      </div>

      {/* Right Fanned Physical Paper Cards */}
      <div className="fan-deck-canvas" role="list" aria-label={`${binderTitle} cards`}>
        {Array.from({ length: visibleCount }).map((_, offset) => {
          const idx = (activeIndex + offset) % items.length;
          const item = items[idx];
          const isFront = offset === 0;
          const rotateDeg = offset * 5.2 - 3;
          const translateX = offset * 34;
          const translateY = offset * 6;
          const zIndex = visibleCount - offset;
          const count = usageCounts[item.id] ?? 0;

          return (
            <div
              key={`${item.id}-${idx}`}
              role="listitem"
              className={`fanned-paper-card ${isFront ? 'front' : ''}`}
              style={{
                zIndex,
                transform: `translate(${translateX}px, ${translateY}px) rotate(${rotateDeg}deg)`,
              }}
              onClick={() => {
                if (isFront) {
                  onOpenItem(item);
                } else {
                  setActiveIndex(idx);
                }
              }}
              onContextMenu={(e) => onContextItem(e, item)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (isFront) onOpenItem(item);
                  else setActiveIndex(idx);
                }
              }}
            >
              <div className="paper-peel-corner" aria-hidden="true" />

              <div className="paper-sheet-head">
                <span className="paper-sheet-index tabular">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="paper-sheet-stamp">{item.category || item.kind}</span>
              </div>

              <div className="paper-sheet-body">
                <div className="paper-icon-frame">{renderIcon(item.kind, item.iconUrl)}</div>
                <h2 className="paper-sheet-title">{item.name}</h2>
                <p className="paper-sheet-hint">
                  {isFront
                    ? isTouchDevice
                      ? 'Tap card to launch'
                      : 'Click card to launch in Windows 11'
                    : isTouchDevice
                      ? 'Tap to bring card to front'
                      : 'Click to bring card to front'}
                </p>
              </div>

              <div className="paper-sheet-foot">
                <span className="tabular">
                  {count > 0 ? `Launched ${count}×` : 'Ready'}
                </span>
                <span className="paper-launch-tag">
                  {isFront ? 'LAUNCH' : 'SELECT'}
                  <ExternalLink size={11} strokeWidth={2} />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Index Strip below fan */}
      {activeItem && (
        <div className="fan-hint-caption">
          {isTouchDevice
            ? 'Swipe left or right to flip deck · Long-press any card for options'
            : 'Scroll wheel or arrows to flip deck · Right-click any card for options'}
        </div>
      )}
    </div>
  );
}
