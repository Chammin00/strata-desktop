import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  Car,
  Compass,
  FolderPlus,
  Gamepad2,
  Grid2x2,
  Laptop,
  Lock,
  MessageSquare,
  Mic,
  MoreHorizontal,
  MousePointer2,
  PenTool,
  Phone,
  Plus,
  Radio,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Tv,
  VolumeX,
  X,
} from 'lucide-react';
import type { SystemTelemetry } from '../types';
import type { CardEntry } from './BinderDeck';

export interface MobileWorkspaceSummary {
  id: string;
  name: string;
  code: string;
  spineColor: string;
  items: CardEntry[];
}
import { hapticSwitch, hapticTick } from '../utils/haptics';
import './mobile-pager.css';

export interface CustomMobilePage {
  id: string;
  title: string;
  items: Array<{ id: string; name: string; path: string; category?: string }>;
}

interface MobilePagerShellProps {
  timeString: string;
  dateString: string;
  telemetry: SystemTelemetry | null;
  workspaces: MobileWorkspaceSummary[];
  allApps: CardEntry[];
  unreadAlerts: number;
  notesPreview: string;
  onOpenBinder: (workspaceId: string) => void;
  onOpenAllApps: () => void;
  onOpenSearch: () => void;
  onLaunchEntry: (entry: CardEntry) => void;
  onSystemAction: (action: string, extra?: string) => void;
  onPcAction: (action: string) => void;
  onOpenModal: (modal: string) => void;
  onSwitchClassicDesk: () => void;
}

const PAGES_STORAGE_KEY = 'cham.mobilePages.v1';

const BUILTIN_PAGES = [
  { id: 'home', title: 'Home' },
  { id: 'remote', title: 'Remote & PC' },
  { id: 'books', title: 'Bookshelf' },
  { id: 'widgets', title: 'Widgets' },
] as const;

const QUICK_PIN_OPTIONS: Array<{ id: string; name: string; path: string; category: string }> = [
  { id: 'pin-bt-mouse', name: 'BT Mouse & Keys', path: 'action://bt-mouse', category: 'Remote' },
  { id: 'pin-bt-wheel', name: 'Steering Wheel', path: 'action://bt-wheel', category: 'Gaming' },
  { id: 'pin-lg-remote', name: 'LG TV Remote', path: 'action://magic-remote', category: 'TV' },
  { id: 'pin-pc-link', name: 'PC Link Bridge', path: 'action://open-pc-link', category: 'PC' },
  { id: 'pin-sigils', name: 'S-Pen Sigils', path: 'action://open-sigils', category: 'Draw' },
  { id: 'pin-xbox', name: 'Xbox Hub', path: 'action://open-xbox', category: 'Gaming' },
  { id: 'pin-cams', name: 'Security Cams', path: 'action://open-cams', category: 'Home' },
  { id: 'pin-tv', name: 'Mini Desk TV', path: 'action://open-tv', category: 'Media' },
  { id: 'pin-radio', name: 'Hi-Fi Radio', path: 'action://open-radio', category: 'Audio' },
  { id: 'pin-creator', name: 'Creator Studio', path: 'action://open-studio', category: 'YouTube' },
  { id: 'pin-voice', name: 'Voice AI', path: 'action://open-voice-ai', category: 'AI' },
  { id: 'pin-drive', name: 'Driving Deck', path: 'action://open-drive', category: 'Car' },
];

function loadCustomPages(): CustomMobilePage[] {
  try {
    const raw = window.localStorage.getItem(PAGES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function MobilePagerShell({
  timeString,
  dateString,
  telemetry,
  workspaces,
  allApps,
  unreadAlerts,
  notesPreview,
  onOpenSearch,
  onLaunchEntry,
  onSystemAction,
  onPcAction,
  onOpenModal,
  onSwitchClassicDesk,
}: MobilePagerShellProps) {
  const [customPages, setCustomPages] = useState<CustomMobilePage[]>(loadCustomPages);
  const [activeIndex, setActiveIndex] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [pageMgrOpen, setPageMgrOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pinFilter, setPinFilter] = useState('');
  const [openMobileFolder, setOpenMobileFolder] = useState<{ title: string; items: CardEntry[] } | null>(null);
  const [folderQuery, setFolderQuery] = useState('');
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(PAGES_STORAGE_KEY, JSON.stringify(customPages));
    } catch {
      // ignore storage quota
    }
  }, [customPages]);

  const allPages = [
    ...BUILTIN_PAGES.map((p) => ({ id: p.id, title: p.title, builtin: true })),
    ...customPages.map((p) => ({ id: p.id, title: p.title, builtin: false })),
  ];

  const currentTitle = allPages[activeIndex]?.title ?? 'Home';

  const scrollToPage = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(allPages.length - 1, idx));
    setActiveIndex(clamped);
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
  };

  const handleTrackScroll = () => {
    const el = trackRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIndex && idx >= 0 && idx < allPages.length) {
      setActiveIndex(idx);
    }
  };

  const handleAddPage = () => {
    const title = newPageTitle.trim();
    if (!title) return;
    hapticSwitch();
    const id = `custom-${Date.now()}`;
    const next: CustomMobilePage = { id, title, items: [] };
    setCustomPages((prev) => [...prev, next]);
    setNewPageTitle('');
    setEditingPageId(id);
    window.setTimeout(() => scrollToPage(allPages.length), 60);
  };

  const handleDeletePage = (id: string) => {
    hapticTick();
    setCustomPages((prev) => prev.filter((p) => p.id !== id));
    if (editingPageId === id) setEditingPageId(null);
    if (activeIndex >= allPages.length - 1) {
      scrollToPage(Math.max(0, allPages.length - 2));
    }
  };

  const toggleItemOnPage = (pageId: string, item: { id: string; name: string; path: string; category?: string }) => {
    hapticTick();
    setCustomPages((prev) =>
      prev.map((p) => {
        if (p.id !== pageId) return p;
        const exists = p.items.some((x) => x.path === item.path);
        return {
          ...p,
          items: exists ? p.items.filter((x) => x.path !== item.path) : [...p.items, item],
        };
      }),
    );
  };

  const editingPage = customPages.find((p) => p.id === editingPageId) ?? null;
  const filteredApps = pinFilter.trim()
    ? allApps.filter((a) => a.name.toLowerCase().includes(pinFilter.trim().toLowerCase())).slice(0, 16)
    : allApps.slice(0, 12);

  return (
    <div className="mp-shell">
      {/* Compact Top Bar */}
      <header className="mp-topbar">
        <div className="mp-top-left">
          <span className="mp-page-title">{currentTitle}</span>
          {telemetry?.batteryPercent != null && (
            <span className="mp-pill tabular">{telemetry.batteryPercent}%</span>
          )}
        </div>
        <div className="mp-top-actions">
          <button
            type="button"
            className="mp-icon-btn"
            onClick={() => {
              hapticTick();
              setPageMgrOpen(true);
            }}
            aria-label="Add or manage pages"
            title="Add / Manage Pages"
          >
            <Plus size={18} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className="mp-icon-btn"
            onClick={() => {
              hapticTick();
              setToolsOpen(true);
            }}
            aria-label="Tools drawer"
            title="More Tools"
          >
            <MoreHorizontal size={18} strokeWidth={2.2} />
          </button>
        </div>
      </header>

      {/* Horizontal Swipeable Pages */}
      <div
        className="mp-track"
        ref={trackRef}
        onScroll={handleTrackScroll}
        role="region"
        aria-label="Home screen pages"
      >
        {/* PAGE 1: HOME */}
        <section className="mp-page" aria-label="Home">
          <div className="mp-hero-clock">
            <div className="mp-time tabular">{timeString}</div>
            <button
              type="button"
              className="mp-date-btn"
              onClick={() => {
                hapticTick();
                onOpenModal('weather');
              }}
            >
              <span>{dateString}</span>
              <span className="mp-dot">·</span>
              <span>Weather</span>
            </button>
          </div>

          <button
            type="button"
            className="mp-search-bar"
            onClick={() => {
              hapticTick();
              onOpenSearch();
            }}
          >
            <Search size={16} strokeWidth={2.2} />
            <span>Search apps, emulators, commands...</span>
          </button>

          <div className="mp-section-label">Quick Launch</div>
          <div className="mp-home-grid">
            <button type="button" className="mp-app-tile" onClick={() => onSystemAction('camera-photo')}>
              <Camera size={22} strokeWidth={2} />
              <span>Camera</span>
            </button>
            <button type="button" className="mp-app-tile accent" onClick={() => onSystemAction('bt-mouse')}>
              <MousePointer2 size={22} strokeWidth={2} />
              <span>BT Mouse</span>
            </button>
            <button type="button" className="mp-app-tile" onClick={() => onSystemAction('magic-remote')}>
              <Tv size={22} strokeWidth={2} />
              <span>TV Remote</span>
            </button>
            <button type="button" className="mp-app-tile" onClick={() => onSystemAction('gemini')}>
              <Sparkles size={22} strokeWidth={2} />
              <span>Gemini</span>
            </button>
            <button type="button" className="mp-app-tile" onClick={() => onSystemAction('my-youtube')}>
              <Tv size={22} strokeWidth={2} />
              <span>YouTube</span>
            </button>
            <button type="button" className="mp-app-tile" onClick={() => onSystemAction('music-ytmusic')}>
              <Radio size={22} strokeWidth={2} />
              <span>YT Music</span>
            </button>
            <button type="button" className="mp-app-tile" onClick={() => onOpenModal('sigils')}>
              <PenTool size={22} strokeWidth={2} />
              <span>Sigils</span>
            </button>
            <button
              type="button"
              className="mp-app-tile"
              onClick={() => {
                hapticTick();
                setFolderQuery('');
                setOpenMobileFolder({ title: 'All Installed Apps', items: allApps });
              }}
            >
              <Grid2x2 size={22} strokeWidth={2} />
              <span>All Apps</span>
            </button>
          </div>
        </section>

        {/* PAGE 2: REMOTE & PC */}
        <section className="mp-page" aria-label="Remote and PC">
          <div className="mp-section-label">Control PC &amp; TV</div>
          <div className="mp-card-grid">
            <button
              type="button"
              className="mp-feature-card brass"
              onClick={() => {
                hapticSwitch();
                onSystemAction('bt-mouse');
              }}
            >
              <MousePointer2 size={24} strokeWidth={2} />
              <strong>Bluetooth Mouse &amp; Keys</strong>
              <small>Trackpad, typing, macros, clipboard</small>
            </button>
            <button
              type="button"
              className="mp-feature-card green"
              onClick={() => {
                hapticSwitch();
                onSystemAction('bt-wheel');
              }}
            >
              <Gamepad2 size={24} strokeWidth={2} />
              <strong>Steering Wheel</strong>
              <small>Tilt steer + gas, brake, shift paddles</small>
            </button>
            <button
              type="button"
              className="mp-feature-card"
              onClick={() => {
                hapticSwitch();
                onSystemAction('magic-remote');
              }}
            >
              <Tv size={24} strokeWidth={2} />
              <strong>LG TV Magic Remote</strong>
              <small>Wi-Fi pointer, apps, power on</small>
            </button>
            <button
              type="button"
              className="mp-feature-card"
              onClick={() => {
                hapticSwitch();
                onOpenModal('pc-link');
              }}
            >
              <Laptop size={24} strokeWidth={2} />
              <strong>PC LAN Link</strong>
              <small>Live screen, telemetry, file drops</small>
            </button>
          </div>

          <div className="mp-section-label">Instant PC Actions</div>
          <div className="mp-action-strip">
            <button type="button" className="mp-chip-btn" onClick={() => onPcAction('mute')}>
              <VolumeX size={16} />
              <span>Mute PC</span>
            </button>
            <button type="button" className="mp-chip-btn" onClick={() => onPcAction('lock')}>
              <Lock size={16} />
              <span>Lock PC</span>
            </button>
            <button type="button" className="mp-chip-btn" onClick={() => onOpenModal('voice-ai')}>
              <Mic size={16} />
              <span>Voice AI</span>
            </button>
            <button type="button" className="mp-chip-btn" onClick={() => onOpenModal('sigils')}>
              <PenTool size={16} />
              <span>Draw Macro</span>
            </button>
          </div>
        </section>

        {/* PAGE 3: BOOKSHELF */}
        <section className="mp-page" aria-label="Bookshelf">
          <div className="mp-section-label">Studio Binders</div>
          <div className="mp-books-grid">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                className="mp-book-card"
                style={{ '--spine': ws.spineColor } as React.CSSProperties}
                onClick={() => {
                  hapticSwitch();
                  setFolderQuery('');
                  setOpenMobileFolder({ title: ws.name, items: ws.items });
                }}
              >
                <span className="mp-book-spine" aria-hidden="true" />
                <div className="mp-book-body">
                  <span className="mp-book-code">{ws.code}</span>
                  <strong>{ws.name}</strong>
                  <small>{ws.items.length} items</small>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* PAGE 4: WIDGETS & DESK */}
        <section className="mp-page" aria-label="Widgets and Desk">
          <div className="mp-section-label">Hubs &amp; Live Feeds</div>
          <div className="mp-card-grid">
            <button type="button" className="mp-feature-card" onClick={() => onOpenModal('cams')}>
              <Camera size={22} />
              <strong>Nest &amp; Blink Cams</strong>
              <small>Live doorstep &amp; indoor feeds</small>
            </button>
            <button type="button" className="mp-feature-card" onClick={() => onOpenModal('xbox')}>
              <Gamepad2 size={22} />
              <strong>Xbox Series X</strong>
              <small>Power on &amp; gaming hub</small>
            </button>
            <button type="button" className="mp-feature-card" onClick={() => onOpenModal('studio')}>
              <Sparkles size={22} />
              <strong>Creator Studio</strong>
              <small>@chaseham00 clips &amp; scripts</small>
            </button>
            <button type="button" className="mp-feature-card" onClick={() => onOpenModal('alerts')}>
              <Bell size={22} />
              <strong>Live Alerts {unreadAlerts > 0 ? `(${unreadAlerts})` : ''}</strong>
              <small>Notifications &amp; AI digest</small>
            </button>
          </div>

          <div className="mp-note-card">
            <div className="mp-note-head">
              <span>Desk Notepad</span>
              <button type="button" className="mp-link-btn" onClick={onSwitchClassicDesk}>
                Open 3D Desk
              </button>
            </div>
            <p>{notesPreview.trim() || 'Tap Open 3D Desk to jot notes or use 3D desk objects.'}</p>
          </div>
        </section>

        {/* CUSTOM USER PAGES */}
        {customPages.map((page) => (
          <section key={page.id} className="mp-page" aria-label={page.title}>
            <div className="mp-custom-head">
              <div className="mp-section-label">{page.title}</div>
              <button
                type="button"
                className="mp-link-btn"
                onClick={() => {
                  setEditingPageId(page.id);
                  setPageMgrOpen(true);
                }}
              >
                + Edit Items
              </button>
            </div>
            {page.items.length === 0 ? (
              <div className="mp-empty-page">
                <FolderPlus size={28} strokeWidth={1.8} />
                <p>This page is empty.</p>
                <button
                  type="button"
                  className="mp-chip-btn"
                  onClick={() => {
                    setEditingPageId(page.id);
                    setPageMgrOpen(true);
                  }}
                >
                  Add Apps or Actions
                </button>
              </div>
            ) : (
              <div className="mp-home-grid">
                {page.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="mp-app-tile"
                    onClick={() =>
                      onLaunchEntry({
                        id: item.id,
                        name: item.name,
                        path: item.path,
                        kind: 'app',
                        category: item.category ?? 'Pinned',
                      })
                    }
                  >
                    <Compass size={20} strokeWidth={2} />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {/* Page Indicator Dots */}
      <div className="mp-dots" role="tablist" aria-label="Switch page">
        {allPages.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={i === activeIndex}
            aria-label={p.title}
            className={`mp-dot-btn ${i === activeIndex ? 'active' : ''}`}
            onClick={() => {
              hapticTick();
              scrollToPage(i);
            }}
          />
        ))}
      </div>

      {/* Clean 5-Icon Bottom Dock */}
      <nav className="mp-dock" aria-label="Primary dock">
        <button type="button" className="mp-dock-btn" onClick={() => onSystemAction('phone')} aria-label="Phone">
          <Phone size={20} />
          <span>Phone</span>
        </button>
        <button type="button" className="mp-dock-btn" onClick={() => onSystemAction('messages')} aria-label="Messages">
          <MessageSquare size={20} />
          <span>Texts</span>
        </button>
        <button
          type="button"
          className="mp-dock-btn"
          onClick={() => {
            hapticTick();
            setFolderQuery('');
            setOpenMobileFolder({ title: 'All Installed Apps', items: allApps });
          }}
          aria-label="All apps"
        >
          <Grid2x2 size={20} />
          <span>Apps</span>
        </button>
        <button type="button" className="mp-dock-btn accent" onClick={() => onSystemAction('bt-mouse')} aria-label="Cham Remote">
          <MousePointer2 size={20} />
          <span>Remote</span>
        </button>
        <button type="button" className="mp-dock-btn" onClick={onOpenSearch} aria-label="Search">
          <Search size={20} />
          <span>Search</span>
        </button>
      </nav>

      {/* Pure Mobile Binder / All Apps Sheet (zero PC Setup chrome) */}
      {openMobileFolder && (
        <div className="mp-sheet-backdrop" onClick={() => setOpenMobileFolder(null)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-head">
              <h3>{openMobileFolder.title}</h3>
              <button
                type="button"
                className="mp-icon-btn"
                onClick={() => setOpenMobileFolder(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <input
              type="text"
              className="mp-input"
              value={folderQuery}
              onChange={(e) => setFolderQuery(e.target.value)}
              placeholder={`Search ${openMobileFolder.title}...`}
            />
            <div className="mp-home-grid">
              {openMobileFolder.items
                .filter((item) => {
                  const p = (item.path || '').toLowerCase();
                  if (p.endsWith('.exe') || /^[a-z]:\\/.test(p)) return false;
                  const q = folderQuery.trim().toLowerCase();
                  return !q || item.name.toLowerCase().includes(q) || (item.category || '').toLowerCase().includes(q);
                })
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="mp-app-tile"
                    onClick={() => {
                      hapticTick();
                      setOpenMobileFolder(null);
                      onLaunchEntry(item);
                    }}
                  >
                    {item.iconUrl ? (
                      <img src={item.iconUrl} alt="" style={{ width: 24, height: 24, borderRadius: 6 }} />
                    ) : (
                      <Compass size={20} strokeWidth={2} />
                    )}
                    <span>{item.name}</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Tools Slide-Up Drawer */}
      {toolsOpen && (
        <div className="mp-sheet-backdrop" onClick={() => setToolsOpen(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-head">
              <h3>Tools &amp; Settings</h3>
              <button type="button" className="mp-icon-btn" onClick={() => setToolsOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="mp-tools-grid">
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onOpenModal('automations'); }}>
                <Sliders size={18} /><span>Automations &amp; Gestures</span>
              </button>
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onOpenModal('customizer'); }}>
                <Settings size={18} /><span>Theme &amp; Customizer</span>
              </button>
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onOpenModal('book-editor'); }}>
                <BookOpen size={18} /><span>Book Editor</span>
              </button>
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onOpenModal('control-center'); }}>
                <Sliders size={18} /><span>Fold Control Deck</span>
              </button>
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onOpenModal('drive'); }}>
                <Car size={18} /><span>Driving Deck</span>
              </button>
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onOpenModal('vault'); }}>
                <Lock size={18} /><span>Secret Vault</span>
              </button>
              <button type="button" className="mp-tool-btn" onClick={() => { setToolsOpen(false); onSwitchClassicDesk(); }}>
                <Compass size={18} /><span>Classic 3D Desk View</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Pages Sheet */}
      {pageMgrOpen && (
        <div className="mp-sheet-backdrop" onClick={() => setPageMgrOpen(false)}>
          <div className="mp-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mp-sheet-head">
              <h3>{editingPage ? `Edit "${editingPage.title}"` : 'Pages'}</h3>
              <button
                type="button"
                className="mp-icon-btn"
                onClick={() => {
                  setEditingPageId(null);
                  setPageMgrOpen(false);
                }}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {!editingPage ? (
              <>
                <div className="mp-add-row">
                  <input
                    type="text"
                    className="mp-input"
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="New page name (e.g. Gaming, Car)"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddPage();
                    }}
                  />
                  <button type="button" className="mp-chip-btn accent" onClick={handleAddPage}>
                    <Plus size={16} />
                    <span>Add</span>
                  </button>
                </div>

                <div className="mp-page-list">
                  {BUILTIN_PAGES.map((p, i) => (
                    <div key={p.id} className="mp-page-row">
                      <span>{p.title}</span>
                      <button
                        type="button"
                        className="mp-link-btn"
                        onClick={() => {
                          setPageMgrOpen(false);
                          scrollToPage(i);
                        }}
                      >
                        Go
                      </button>
                    </div>
                  ))}
                  {customPages.map((p, idx) => (
                    <div key={p.id} className="mp-page-row">
                      <span>{p.title} ({p.items.length})</span>
                      <div className="mp-row-btns">
                        <button type="button" className="mp-link-btn" onClick={() => setEditingPageId(p.id)}>
                          Items
                        </button>
                        <button
                          type="button"
                          className="mp-link-btn"
                          onClick={() => {
                            setPageMgrOpen(false);
                            scrollToPage(BUILTIN_PAGES.length + idx);
                          }}
                        >
                          Go
                        </button>
                        <button
                          type="button"
                          className="mp-icon-btn danger"
                          onClick={() => handleDeletePage(p.id)}
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <button type="button" className="mp-link-btn" onClick={() => setEditingPageId(null)}>
                  ← Back to all pages
                </button>
                <div className="mp-section-label">Quick Actions</div>
                <div className="mp-pin-grid">
                  {QUICK_PIN_OPTIONS.map((opt) => {
                    const active = editingPage.items.some((x) => x.path === opt.path);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`mp-pin-chip ${active ? 'active' : ''}`}
                        onClick={() => toggleItemOnPage(editingPage.id, opt)}
                      >
                        {active ? '✓ ' : '+ '}{opt.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mp-section-label">Installed Apps</div>
                <input
                  type="text"
                  className="mp-input"
                  value={pinFilter}
                  onChange={(e) => setPinFilter(e.target.value)}
                  placeholder="Filter installed apps..."
                />
                <div className="mp-pin-grid">
                  {filteredApps.map((app) => {
                    const active = editingPage.items.some((x) => x.path === app.path);
                    return (
                      <button
                        key={app.id}
                        type="button"
                        className={`mp-pin-chip ${active ? 'active' : ''}`}
                        onClick={() =>
                          toggleItemOnPage(editingPage.id, {
                            id: app.id,
                            name: app.name,
                            path: app.path,
                            category: app.category,
                          })
                        }
                      >
                        {active ? '✓ ' : '+ '}{app.name}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
