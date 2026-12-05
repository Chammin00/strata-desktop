import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  Battery,
  BatteryCharging,
  Check,
  Cpu,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  Globe,
  HardDrive,
  Link2,
  Lock,
  MemoryStick,
  Monitor,
  PanelRight,
  Pin,
  PinOff,
  Play,
  Plus,
  Power,
  RefreshCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { isNativeHost, sendHostMessage, subscribeHostMessages } from './bridge';
import type {
  BackdropPreset,
  DesktopItem,
  FeaturedItem,
  OpenWindow,
  QuickFolder,
  ShellState,
  StartMenuApp,
  SystemTelemetry,
} from './types';

interface StrataItem {
  id: string;
  name: string;
  path: string;
  kind: 'app' | 'folder' | 'shortcut' | 'file' | 'web';
  category?: string;
  iconUrl?: string | null;
}

interface WorkspaceDef {
  id: string;
  name: string;
  items: StrataItem[];
}

interface PaletteItem {
  id: string;
  label: string;
  tag: string;
  kind: 'app' | 'file' | 'command';
  iconUrl?: string | null;
  onSelect: () => void;
}

interface ContextMenuState {
  x: number;
  y: number;
  item: StrataItem;
  source: 'strata' | 'windows-desktop';
}

const WORKSPACES_KEY = 'strata.workspaces.v2';
const LEGACY_PINNED_KEY = 'strata.pinnedItems.v1';
const USAGE_STORAGE_KEY = 'strata.usageCounts.v1';
const NOTES_STORAGE_KEY = 'strata.scratchpad.v1';
const THEME_STORAGE_KEY = 'strata.theme.v1';
const SEEDED_FEATURED_KEY = 'strata.seededFeatured.v2';

const ACCENT_PRESETS = [
  { id: 'cobalt', label: 'Steel Cobalt', value: '#4C8DFF', hover: '#669EFF' },
  { id: 'emerald', label: 'Emerald', value: '#34C782', hover: '#4CD694' },
  { id: 'amber', label: 'Warm Amber', value: '#E5A93C', hover: '#F0BC59' },
  { id: 'rose', label: 'Slate Rose', value: '#D96B78', hover: '#E5828E' },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadInitialWorkspaces(): WorkspaceDef[] {
  const saved = loadJson<WorkspaceDef[] | null>(WORKSPACES_KEY, null);
  if (saved && saved.length > 0) return saved;

  const legacyPinned = loadJson<StrataItem[]>(LEGACY_PINNED_KEY, []);
  return [
    { id: 'main', name: 'Main', items: legacyPinned },
    { id: 'studio', name: '3D & Studio', items: [] },
    { id: 'focus', name: 'Daily', items: [] },
  ];
}

export default function App() {
  const native = isNativeHost();

  const [shellState, setShellState] = useState<ShellState>({
    replaceMode: false,
    isVisible: true,
    hotkey: 'Ctrl + Alt + Space',
    wallpaperUrl: null,
    autoStartEnabled: false,
  });
  const [desktopItems, setDesktopItems] = useState<DesktopItem[]>([]);
  const [startMenuApps, setStartMenuApps] = useState<StartMenuApp[]>([]);
  const [quickFolders, setQuickFolders] = useState<QuickFolder[]>([]);
  const [featuredItems, setFeaturedItems] = useState<FeaturedItem[]>([]);
  const [openWindows, setOpenWindows] = useState<OpenWindow[]>([]);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [failedIcons, setFailedIcons] = useState<Record<string, boolean>>({});

  const [workspaces, setWorkspaces] = useState<WorkspaceDef[]>(loadInitialWorkspaces);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('main');
  const [usageCounts, setUsageCounts] = useState<Record<string, number>>(() =>
    loadJson<Record<string, number>>(USAGE_STORAGE_KEY, {})
  );
  const [notes, setNotes] = useState<string>(() =>
    loadJson<string>(NOTES_STORAGE_KEY, '')
  );
  const [theme, setTheme] = useState<{ accent: string; accentHover: string; scrimOpacity: number }>(
    () =>
      loadJson(THEME_STORAGE_KEY, {
        accent: '#4C8DFF',
        accentHover: '#669EFF',
        scrimOpacity: 0.58,
      })
  );

  const [now, setNow] = useState(() => new Date());
  const [activeTab, setActiveTab] = useState<'strata' | 'windows'>('strata');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [showRail, setShowRail] = useState(false);
  const [backdrop, setBackdrop] = useState<BackdropPreset>('windows');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [addSource, setAddSource] = useState<'apps' | 'desktop' | 'folders' | 'web'>('apps');
  const [webName, setWebName] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('New Folder');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const paletteInputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string) => setToast(message);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', theme.accent);
    document.documentElement.style.setProperty('--accent-hover', theme.accentHover);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSPACES_KEY, JSON.stringify(workspaces));
    } catch {
      // Ignore storage errors.
    }
  }, [workspaces]);

  useEffect(() => {
    try {
      window.localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(usageCounts));
    } catch {
      // Ignore storage errors.
    }
  }, [usageCounts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage errors.
    }
  }, [notes]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeHostMessages((msg) => {
      switch (msg.type) {
        case 'shellState':
          setShellState(msg.payload as ShellState);
          break;
        case 'featuredItems': {
          const incoming = msg.payload as FeaturedItem[];
          setFeaturedItems(incoming);
          if (incoming.length > 0 && !window.localStorage.getItem(SEEDED_FEATURED_KEY)) {
            window.localStorage.setItem(SEEDED_FEATURED_KEY, '1');
            setWorkspaces((prev) =>
              prev.map((ws) => {
                if (ws.id !== 'main' && ws.id !== 'studio') return ws;
                const existing = new Set(ws.items.map((i) => i.id));
                const toAdd: StrataItem[] = incoming
                  .filter((item) => !existing.has(item.id))
                  .map((item) => ({
                    id: item.id,
                    name: item.name,
                    path: item.path,
                    kind: item.kind,
                    category: item.category,
                    iconUrl: item.iconUrl,
                  }));
                return { ...ws, items: [...toAdd, ...ws.items] };
              })
            );
          }
          break;
        }
        case 'desktopItems':
          setDesktopItems(msg.payload as DesktopItem[]);
          break;
        case 'startMenuApps':
          setStartMenuApps(msg.payload as StartMenuApp[]);
          break;
        case 'quickFolders':
          setQuickFolders(msg.payload as QuickFolder[]);
          break;
        case 'openWindows':
          setOpenWindows(msg.payload as OpenWindow[]);
          break;
        case 'telemetry':
          setTelemetry(msg.payload as SystemTelemetry);
          break;
        case 'error': {
          const err = msg.payload as { message?: string };
          showToast(err.message ?? 'Windows host returned an error');
          break;
        }
      }
    });

    sendHostMessage('ready');
    return unsubscribe;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        setPaletteQuery('');
        setPaletteIndex(0);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
        setSettingsOpen(false);
        setAddModalOpen(false);
        setNewFolderOpen(false);
        setContextMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) {
      window.setTimeout(() => paletteInputRef.current?.focus(), 20);
    }
  }, [paletteOpen]);

  useEffect(() => {
    if (addModalOpen && addSource !== 'web') {
      window.setTimeout(() => addInputRef.current?.focus(), 20);
    }
  }, [addModalOpen, addSource]);

  useEffect(() => {
    if (newFolderOpen) {
      window.setTimeout(() => {
        folderInputRef.current?.focus();
        folderInputRef.current?.select();
      }, 20);
    }
  }, [newFolderOpen]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [activeWorkspaceId, workspaces]
  );

  const pinnedItems = activeWorkspace?.items ?? [];
  const pinnedIds = useMemo(() => new Set(pinnedItems.map((i) => i.id)), [pinnedItems]);

  const liveIconById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of featuredItems) {
      if (item.iconUrl) map.set(item.path, item.iconUrl);
    }
    for (const item of desktopItems) {
      if (item.iconUrl) map.set(item.path, item.iconUrl);
    }
    for (const app of startMenuApps) {
      if (app.iconUrl) map.set(app.path, app.iconUrl);
    }
    for (const folder of quickFolders) {
      if (folder.iconUrl) map.set(folder.path, folder.iconUrl);
    }
    return map;
  }, [desktopItems, featuredItems, quickFolders, startMenuApps]);

  const updateActiveWorkspaceItems = (updater: (items: StrataItem[]) => StrataItem[]) => {
    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === activeWorkspace.id ? { ...ws, items: updater(ws.items) } : ws
      )
    );
  };

  const recordAndOpen = (item: StrataItem) => {
    setUsageCounts((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
    sendHostMessage('openPath', { path: item.path });
    showToast(`Opened ${item.name}`);
  };

  const togglePinItem = (item: StrataItem) => {
    updateActiveWorkspaceItems((prev) => {
      const exists = prev.some((p) => p.id === item.id);
      if (exists) {
        showToast(`Removed "${item.name}" from ${activeWorkspace.name}`);
        return prev.filter((p) => p.id !== item.id);
      }
      showToast(`Added "${item.name}" to ${activeWorkspace.name}`);
      return [...prev, item];
    });
  };

  const handleReorderDrop = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    updateActiveWorkspaceItems((prev) => {
      const fromIndex = prev.findIndex((i) => i.id === draggedId);
      const toIndex = prev.findIndex((i) => i.id === targetId);
      if (fromIndex < 0 || toIndex < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setDraggedId(null);
  };

  const handleAddWebLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = webUrl.trim();
    if (!trimmedUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;
    const label =
      webName.trim() ||
      normalizedUrl.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];

    const item: StrataItem = {
      id: `web:${normalizedUrl}`,
      name: label,
      path: normalizedUrl,
      kind: 'web',
      category: 'Web Link',
    };

    updateActiveWorkspaceItems((prev) =>
      prev.some((p) => p.id === item.id) ? prev : [...prev, item]
    );
    setWebName('');
    setWebUrl('');
    showToast(`Pinned "${label}" to ${activeWorkspace.name}`);
  };

  const addCandidates = useMemo<StrataItem[]>(() => {
    let list: StrataItem[] = [];
    if (addSource === 'apps') {
      list = [
        ...featuredItems.map((item) => ({
          id: item.path,
          name: item.name,
          path: item.path,
          kind: item.kind,
          category: item.category,
          iconUrl: item.iconUrl,
        })),
        ...startMenuApps.map((app) => ({
          id: app.path,
          name: app.name,
          path: app.path,
          kind: 'app' as const,
          category: app.category || 'Application',
          iconUrl: app.iconUrl,
        })),
      ];
    } else if (addSource === 'desktop') {
      list = desktopItems.map((d) => ({
        id: d.path,
        name: d.name,
        path: d.path,
        kind: d.kind,
        category: d.kind === 'folder' ? 'Desktop Folder' : 'Windows Desktop',
        iconUrl: d.iconUrl,
      }));
    } else if (addSource === 'folders') {
      list = quickFolders.map((f) => ({
        id: f.path,
        name: f.name,
        path: f.path,
        kind: 'folder',
        category: 'Quick Folder',
        iconUrl: f.iconUrl,
      }));
    }

    const q = addQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
    );
  }, [addQuery, addSource, desktopItems, featuredItems, quickFolders, startMenuApps]);

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const commands: PaletteItem[] = [
      {
        id: 'cmd-add-item',
        label: 'Add app, file, or web link to Strata',
        tag: 'Strata',
        kind: 'command',
        onSelect: () => {
          setAddModalOpen(true);
          setAddQuery('');
        },
      },
      {
        id: 'cmd-toggle-win11',
        label: 'Switch to Windows 11',
        tag: shellState.hotkey,
        kind: 'command',
        onSelect: () => sendHostMessage('toggleWindows'),
      },
      {
        id: 'cmd-toggle-mode',
        label: shellState.replaceMode
          ? 'Switch to Sync Overlay mode (show Windows 11 taskbar)'
          : 'Switch to Replace mode (hide Windows 11 taskbar)',
        tag: 'Shell Mode',
        kind: 'command',
        onSelect: () => sendHostMessage('setMode', { replaceWindows: !shellState.replaceMode }),
      },
      {
        id: 'cmd-taskmgr',
        label: 'Open Task Manager',
        tag: 'System',
        kind: 'command',
        onSelect: () => sendHostMessage('systemAction', { action: 'taskmgr' }),
      },
      {
        id: 'cmd-settings',
        label: 'Open Windows 11 Settings',
        tag: 'System',
        kind: 'command',
        onSelect: () => sendHostMessage('systemAction', { action: 'settings' }),
      },
      {
        id: 'cmd-lock',
        label: 'Lock Windows workstation',
        tag: 'System',
        kind: 'command',
        onSelect: () => sendHostMessage('systemAction', { action: 'lock' }),
      },
    ];

    const appEntries: PaletteItem[] = [
      ...featuredItems.map((item) => ({
        id: `feat-${item.id}`,
        label: item.name,
        tag: item.category,
        kind: 'app' as const,
        iconUrl: item.iconUrl,
        onSelect: () =>
          recordAndOpen({
            id: item.path,
            name: item.name,
            path: item.path,
            kind: item.kind,
            iconUrl: item.iconUrl,
          }),
      })),
      ...startMenuApps.map((app) => ({
        id: `app-${app.id}`,
        label: app.name,
        tag: app.category || 'App',
        kind: 'app' as const,
        iconUrl: app.iconUrl,
        onSelect: () =>
          recordAndOpen({
            id: app.path,
            name: app.name,
            path: app.path,
            kind: 'app',
            category: app.category,
            iconUrl: app.iconUrl,
          }),
      })),
    ];

    const desktopEntries: PaletteItem[] = desktopItems.map((item) => ({
      id: `desk-${item.id}`,
      label: item.name,
      tag: item.kind === 'folder' ? 'Desktop Folder' : 'Desktop',
      kind: 'file',
      iconUrl: item.iconUrl,
      onSelect: () =>
        recordAndOpen({
          id: item.path,
          name: item.name,
          path: item.path,
          kind: item.kind,
          iconUrl: item.iconUrl,
        }),
    }));

    const combined = [...commands, ...appEntries, ...desktopEntries];
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return combined.slice(0, 40);

    return combined
      .filter(
        (entry) =>
          entry.label.toLowerCase().includes(q) || entry.tag.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [desktopItems, featuredItems, paletteQuery, shellState.hotkey, shellState.replaceMode, startMenuApps]);

  const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateString = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    sendHostMessage('createFolder', { name: trimmed });
    setNewFolderOpen(false);
    showToast(`Created folder "${trimmed}" on Windows Desktop`);
  };

  const useWindowsWallpaper = backdrop === 'windows' && Boolean(shellState.wallpaperUrl);

  const renderTileIcon = (
    kind: StrataItem['kind'],
    iconUrl?: string | null,
    size: 'lg' | 'sm' = 'lg'
  ) => {
    const px = size === 'lg' ? 32 : 18;
    if (iconUrl && !failedIcons[iconUrl]) {
      return (
        <img
          src={iconUrl}
          alt=""
          width={px}
          height={px}
          className={size === 'lg' ? 'native-icon-lg' : 'native-icon-sm'}
          onError={() => setFailedIcons((prev) => ({ ...prev, [iconUrl]: true }))}
        />
      );
    }
    const iconPx = size === 'lg' ? 20 : 15;
    if (kind === 'folder') return <Folder size={iconPx} strokeWidth={1.75} />;
    if (kind === 'web') return <Globe size={iconPx} strokeWidth={1.75} />;
    if (kind === 'app') return <AppWindow size={iconPx} strokeWidth={1.75} />;
    if (kind === 'shortcut') return <ExternalLink size={iconPx} strokeWidth={1.75} />;
    return <FileText size={iconPx} strokeWidth={1.75} />;
  };

  return (
    <div
      className={`shell-root backdrop-${backdrop}`}
      onClick={() => {
        if (contextMenu) setContextMenu(null);
        if (settingsOpen) setSettingsOpen(false);
      }}
    >
      {useWindowsWallpaper && shellState.wallpaperUrl && (
        <>
          <img
            src={shellState.wallpaperUrl}
            alt=""
            aria-hidden="true"
            className="shell-wallpaper"
          />
          <div
            className="shell-scrim"
            style={{ backgroundColor: `rgba(16, 17, 21, ${theme.scrimOpacity})` }}
            aria-hidden="true"
          />
        </>
      )}

      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand-mark">
            <span
              className={`status-dot ${shellState.replaceMode ? 'replace' : ''}`}
              aria-hidden="true"
            />
            <span>Strata</span>
          </div>

          <button
            type="button"
            className="bar-button primary"
            onClick={() => sendHostMessage('toggleWindows')}
            title={`Hide Strata and switch to Windows 11 (${shellState.hotkey})`}
          >
            <Monitor size={14} strokeWidth={1.75} />
            <span>Switch to Windows 11</span>
          </button>

          <button
            type="button"
            className="bar-button"
            onClick={() =>
              sendHostMessage('setMode', { replaceWindows: !shellState.replaceMode })
            }
            title="Toggle between keeping or hiding the native Windows 11 taskbar"
          >
            <span>{shellState.replaceMode ? 'Replace Mode' : 'Sync Overlay'}</span>
          </button>
        </div>

        <div className="topbar-center">
          <button
            type="button"
            className="clock-trigger"
            onClick={() => {
              setPaletteOpen(true);
              setPaletteQuery('');
              setPaletteIndex(0);
            }}
            title="Open App Launcher and Command Palette (Ctrl+K)"
          >
            <Search size={13} strokeWidth={1.75} />
            <span className="tabular">{timeString}</span>
            <span className="clock-date">{dateString}</span>
            <span className="kbd-hint">Ctrl K</span>
          </button>
        </div>

        <div className="topbar-right">
          <div className="media-strip" role="group" aria-label="Media and volume controls">
            <button
              type="button"
              className="media-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'media-prev' })}
              aria-label="Previous track"
              title="Previous track"
            >
              <SkipBack size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="media-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'media-play-pause' })}
              aria-label="Play or pause media"
              title="Play / Pause"
            >
              <Play size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="media-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'media-next' })}
              aria-label="Next track"
              title="Next track"
            >
              <SkipForward size={13} strokeWidth={1.75} />
            </button>
            <span className="media-sep" aria-hidden="true" />
            <button
              type="button"
              className="media-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'volume-down' })}
              aria-label="Volume down"
              title="Volume down"
            >
              <Volume1 size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="media-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'volume-mute' })}
              aria-label="Mute volume"
              title="Mute / Unmute"
            >
              <VolumeX size={13} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="media-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'volume-up' })}
              aria-label="Volume up"
              title="Volume up"
            >
              <Volume2 size={13} strokeWidth={1.75} />
            </button>
          </div>

          {telemetry && (
            <div className="telemetry-strip tabular" aria-label="System performance">
              <span className="telemetry-item" title="CPU utilization">
                <Cpu size={13} strokeWidth={1.75} />
                {telemetry.cpuPercent}%
              </span>
              <span
                className="telemetry-item"
                title={`Memory: ${telemetry.memoryUsedGb} / ${telemetry.memoryTotalGb} GB`}
              >
                <MemoryStick size={13} strokeWidth={1.75} />
                {telemetry.memoryPercent}%
              </span>
              {telemetry.batteryPercent !== null && (
                <span className="telemetry-item" title="Battery status">
                  {telemetry.isCharging ? (
                    <BatteryCharging size={13} strokeWidth={1.75} />
                  ) : (
                    <Battery size={13} strokeWidth={1.75} />
                  )}
                  {telemetry.batteryPercent}%
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            className={`bar-button quiet ${showRail ? 'active-toggle' : ''}`}
            onClick={() => setShowRail((prev) => !prev)}
            aria-label="Toggle workspace panel"
            title="Toggle quick folders, scratchpad, and Windows controls"
          >
            <PanelRight size={15} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            className="bar-button"
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen((prev) => !prev);
            }}
            aria-expanded={settingsOpen}
          >
            <SlidersHorizontal size={14} strokeWidth={1.75} />
            <span>Controls</span>
          </button>
        </div>
      </header>

      {/* Main Clean Desktop Canvas */}
      <main className="workspace">
        <section className="desktop-stage" aria-label="Strata Desktop">
          <div className="stage-toolbar clean-bar">
            <div className="toolbar-left-group">
              <div className="tab-strip" role="tablist" aria-label="Workspaces and desktop views">
                {workspaces.map((ws) => {
                  const isActive = activeTab === 'strata' && activeWorkspace.id === ws.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`tab-pill ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setActiveWorkspaceId(ws.id);
                        setActiveTab('strata');
                      }}
                    >
                      <span>{ws.name}</span>
                      <span className="tab-count tabular">{ws.items.length}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'windows'}
                  className={`tab-pill ${activeTab === 'windows' ? 'active' : ''}`}
                  onClick={() => setActiveTab('windows')}
                >
                  <span>Windows Desktop</span>
                  <span className="tab-count tabular">{desktopItems.length}</span>
                </button>
              </div>
            </div>

            <div className="toolbar-controls">
              <button
                type="button"
                className="bar-button primary"
                onClick={() => {
                  setAddModalOpen(true);
                  setAddQuery('');
                }}
              >
                <Plus size={14} strokeWidth={2} />
                <span>Add item</span>
              </button>

              {activeTab === 'strata' && pinnedItems.length > 0 && (
                <button
                  type="button"
                  className="bar-button quiet"
                  onClick={() => {
                    updateActiveWorkspaceItems(() => []);
                    showToast(`Cleared ${activeWorkspace.name}`);
                  }}
                >
                  <span>Clear</span>
                </button>
              )}

              {activeTab === 'windows' && (
                <button
                  type="button"
                  className="bar-button"
                  onClick={() => {
                    setNewFolderName('New Folder');
                    setNewFolderOpen(true);
                  }}
                >
                  <FolderPlus size={14} strokeWidth={1.75} />
                  <span>New folder</span>
                </button>
              )}

              <button
                type="button"
                className="bar-button quiet"
                onClick={() => {
                  sendHostMessage('refreshAll');
                  showToast('Synced with Windows 11');
                }}
                aria-label="Refresh Windows sync"
                title="Refresh Windows sync"
              >
                <RefreshCw size={14} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="desktop-scroll" onClick={() => setSelectedId(null)}>
            {activeTab === 'strata' ? (
              pinnedItems.length === 0 ? (
                <div className="clean-empty">
                  <div className="clean-empty-box">
                    <h1 className="clean-title">{activeWorkspace.name} is clear</h1>
                    <p className="clean-subtitle">
                      Pin your most-used Windows apps, Desktop files, folders, or web links here.
                      Drag tiles anytime to reorder them.
                    </p>
                    <div className="clean-actions">
                      <button
                        type="button"
                        className="bar-button primary"
                        onClick={() => {
                          setAddSource('apps');
                          setAddModalOpen(true);
                          setAddQuery('');
                        }}
                      >
                        <Plus size={14} strokeWidth={2} />
                        <span>Add apps</span>
                      </button>
                      <button
                        type="button"
                        className="bar-button"
                        onClick={() => {
                          setAddSource('desktop');
                          setAddModalOpen(true);
                          setAddQuery('');
                        }}
                      >
                        <Pin size={14} strokeWidth={1.75} />
                        <span>Pick from Windows Desktop</span>
                      </button>
                      <button
                        type="button"
                        className="bar-button"
                        onClick={() => {
                          setAddSource('web');
                          setAddModalOpen(true);
                        }}
                      >
                        <Link2 size={14} strokeWidth={1.75} />
                        <span>Pin web link</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="desktop-grid most-used-grid" role="list">
                  {pinnedItems.map((item) => {
                    const isSelected = selectedId === item.id;
                    const count = usageCounts[item.id] ?? 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="listitem"
                        draggable
                        onDragStart={() => setDraggedId(item.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleReorderDrop(item.id)}
                        onDragEnd={() => setDraggedId(null)}
                        className={`desktop-tile ${isSelected ? 'selected' : ''} ${
                          draggedId === item.id ? 'dragging' : ''
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(item.id);
                        }}
                        onDoubleClick={() => recordAndOpen(item)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setSelectedId(item.id);
                          setContextMenu({
                            x: Math.min(e.clientX, window.innerWidth - 210),
                            y: Math.min(e.clientY, window.innerHeight - 150),
                            item,
                            source: 'strata',
                          });
                        }}
                      >
                        <span className={`tile-icon ${item.kind}`}>
                          {renderTileIcon(item.kind, liveIconById.get(item.path) ?? item.iconUrl, 'lg')}
                        </span>
                        <span className="tile-name">{item.name}</span>
                        {count > 0 && (
                          <span className="tile-usage tabular">
                            {count} {count === 1 ? 'open' : 'opens'}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className="desktop-tile add-tile"
                    onClick={() => {
                      setAddModalOpen(true);
                      setAddQuery('');
                    }}
                  >
                    <span className="tile-icon">
                      <Plus size={18} strokeWidth={1.75} />
                    </span>
                    <span className="tile-name">Add item</span>
                  </button>
                </div>
              )
            ) : (
              <div className="desktop-grid" role="list">
                {desktopItems.map((item) => {
                  const isSelected = selectedId === item.id;
                  const isPinned = pinnedIds.has(item.path);
                  const asStrata: StrataItem = {
                    id: item.path,
                    name: item.name,
                    path: item.path,
                    kind: item.kind,
                    iconUrl: item.iconUrl,
                  };
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="listitem"
                      className={`desktop-tile ${isSelected ? 'selected' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(item.id);
                      }}
                      onDoubleClick={() => recordAndOpen(asStrata)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelectedId(item.id);
                        setContextMenu({
                          x: Math.min(e.clientX, window.innerWidth - 210),
                          y: Math.min(e.clientY, window.innerHeight - 170),
                          item: asStrata,
                          source: 'windows-desktop',
                        });
                      }}
                    >
                      {isPinned && (
                        <span className="tile-pin-badge" title={`Pinned to ${activeWorkspace.name}`}>
                          <Pin size={10} strokeWidth={2} />
                        </span>
                      )}
                      <span className={`tile-icon ${item.kind}`}>
                        {renderTileIcon(item.kind, item.iconUrl, 'lg')}
                      </span>
                      <span className="tile-name">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {showRail && (
          <aside className="workspace-rail" aria-label="Windows 11 Quick Access">
            <div className="rail-panel">
              <label htmlFor="strata-scratchpad" className="rail-title">
                Quick Scratchpad
              </label>
              <textarea
                id="strata-scratchpad"
                className="scratchpad-input"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Jot down quick notes, commands, or reminders..."
              />
            </div>

            <div className="rail-panel">
              <h2 className="rail-title">Quick Folders</h2>
              <div className="rail-list">
                {quickFolders.map((folder) => (
                  <button
                    key={folder.path}
                    type="button"
                    className="rail-item"
                    onClick={() => sendHostMessage('openPath', { path: folder.path })}
                  >
                    <span className="rail-item-left">
                      {renderTileIcon('folder', folder.iconUrl, 'sm')}
                      <span>{folder.name}</span>
                    </span>
                    <ExternalLink size={12} strokeWidth={1.75} color="var(--text-muted)" />
                  </button>
                ))}
              </div>
            </div>

            <div className="rail-panel">
              <h2 className="rail-title">Windows 11 Controls</h2>
              <div className="rail-grid">
                <button
                  type="button"
                  className="rail-action"
                  onClick={() => sendHostMessage('systemAction', { action: 'settings' })}
                >
                  <Settings size={14} strokeWidth={1.75} />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  className="rail-action"
                  onClick={() => sendHostMessage('systemAction', { action: 'taskmgr' })}
                >
                  <Cpu size={14} strokeWidth={1.75} />
                  <span>Task Mgr</span>
                </button>
                <button
                  type="button"
                  className="rail-action"
                  onClick={() => sendHostMessage('systemAction', { action: 'wifi-settings' })}
                >
                  <Wifi size={14} strokeWidth={1.75} />
                  <span>Network</span>
                </button>
                <button
                  type="button"
                  className="rail-action"
                  onClick={() => sendHostMessage('systemAction', { action: 'sound-settings' })}
                >
                  <Volume2 size={14} strokeWidth={1.75} />
                  <span>Sound</span>
                </button>
                <button
                  type="button"
                  className="rail-action"
                  onClick={() => sendHostMessage('systemAction', { action: 'display-settings' })}
                >
                  <Monitor size={14} strokeWidth={1.75} />
                  <span>Display</span>
                </button>
                <button
                  type="button"
                  className="rail-action"
                  onClick={() => sendHostMessage('systemAction', { action: 'lock' })}
                >
                  <Lock size={14} strokeWidth={1.75} />
                  <span>Lock PC</span>
                </button>
              </div>
            </div>

            {!native && (
              <div className="rail-panel">
                <h2 className="rail-title">Host Status</h2>
                <div className="sync-meta">
                  <span>Browser preview mode</span>
                </div>
              </div>
            )}
          </aside>
        )}
      </main>

      {/* Bottom Dock */}
      <nav className="dock-wrap" aria-label="Pinned and running Windows apps">
        <div className="dock">
          <button
            type="button"
            className="dock-item launcher"
            onClick={() => {
              setPaletteOpen(true);
              setPaletteQuery('');
              setPaletteIndex(0);
            }}
          >
            <Search size={15} strokeWidth={2} />
            <span>Apps</span>
          </button>

          <button
            type="button"
            className="dock-item"
            onClick={() => sendHostMessage('systemAction', { action: 'explorer' })}
            title="File Explorer"
          >
            <HardDrive size={16} strokeWidth={1.75} />
            <span className="dock-item-label">Files</span>
          </button>

          <button
            type="button"
            className="dock-item"
            onClick={() => sendHostMessage('systemAction', { action: 'browser' })}
            title="Default Browser"
          >
            <Globe size={16} strokeWidth={1.75} />
            <span className="dock-item-label">Browser</span>
          </button>

          <button
            type="button"
            className="dock-item"
            onClick={() => sendHostMessage('systemAction', { action: 'terminal' })}
            title="Windows Terminal"
          >
            <Terminal size={16} strokeWidth={1.75} />
            <span className="dock-item-label">Terminal</span>
          </button>

          <button
            type="button"
            className="dock-item"
            onClick={() => sendHostMessage('systemAction', { action: 'settings' })}
            title="Windows Settings"
          >
            <Settings size={16} strokeWidth={1.75} />
            <span className="dock-item-label">Settings</span>
          </button>

          {openWindows.length > 0 && <div className="dock-divider" aria-hidden="true" />}

          {openWindows.slice(0, 8).map((win) => (
            <button
              key={win.hwnd}
              type="button"
              className={`dock-item ${win.isActive ? 'active-win' : ''}`}
              onClick={() => sendHostMessage('focusWindow', { hwnd: win.hwnd })}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  sendHostMessage('closeWindow', { hwnd: win.hwnd });
                }
              }}
              title={`${win.title} (${win.processName}) — Click to focus, middle-click to close`}
            >
              {renderTileIcon('app', win.iconUrl, 'sm')}
              <span className="dock-item-label">{win.processName}</span>
              <span
                className={`dock-active-bar ${win.isMinimized ? 'minimized' : ''}`}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </nav>

      {/* Controls Popover */}
      {settingsOpen && (
        <div
          className="settings-popover"
          role="dialog"
          aria-label="Strata Shell Controls"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popover-section">
            <span className="popover-label">Windows 11 Integration Mode</span>
            <div className="segmented">
              <button
                type="button"
                className={!shellState.replaceMode ? 'active' : ''}
                onClick={() => sendHostMessage('setMode', { replaceWindows: false })}
              >
                Sync Overlay
              </button>
              <button
                type="button"
                className={shellState.replaceMode ? 'active' : ''}
                onClick={() => sendHostMessage('setMode', { replaceWindows: true })}
              >
                Replace Win11
              </button>
            </div>
          </div>

          <div className="popover-section">
            <span className="popover-label">Desktop Backdrop</span>
            <div className="segmented three">
              <button
                type="button"
                className={backdrop === 'windows' ? 'active' : ''}
                onClick={() => setBackdrop('windows')}
              >
                Win11
              </button>
              <button
                type="button"
                className={backdrop === 'obsidian' ? 'active' : ''}
                onClick={() => setBackdrop('obsidian')}
              >
                Obsidian
              </button>
              <button
                type="button"
                className={backdrop === 'slate' ? 'active' : ''}
                onClick={() => setBackdrop('slate')}
              >
                Slate
              </button>
            </div>
          </div>

          {backdrop === 'windows' && (
            <div className="popover-section">
              <label htmlFor="scrim-range" className="popover-label">
                Wallpaper Dimness ({Math.round(theme.scrimOpacity * 100)}%)
              </label>
              <input
                id="scrim-range"
                type="range"
                min={20}
                max={85}
                value={Math.round(theme.scrimOpacity * 100)}
                onChange={(e) =>
                  setTheme((prev) => ({ ...prev, scrimOpacity: Number(e.target.value) / 100 }))
                }
              />
            </div>
          )}

          <div className="popover-section">
            <span className="popover-label">Accent Color</span>
            <div className="accent-row">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`accent-swatch ${theme.accent === preset.value ? 'active' : ''}`}
                  style={{ backgroundColor: preset.value }}
                  aria-label={preset.label}
                  title={preset.label}
                  onClick={() =>
                    setTheme((prev) => ({
                      ...prev,
                      accent: preset.value,
                      accentHover: preset.hover,
                    }))
                  }
                />
              ))}
            </div>
          </div>

          <div className="popover-toggle-row">
            <span>Start with Windows 11</span>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(shellState.autoStartEnabled)}
              className={`switch-pill ${shellState.autoStartEnabled ? 'on' : ''}`}
              onClick={() => {
                const next = !shellState.autoStartEnabled;
                sendHostMessage('setAutoStart', { enabled: next });
                showToast(
                  next ? 'Strata will start with Windows 11' : 'Disabled Windows 11 auto-start'
                );
              }}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <button
            type="button"
            className="bar-button"
            onClick={() => {
              sendHostMessage('refreshAll');
              setSettingsOpen(false);
              showToast('Synced Desktop, Start Menu, and Wallpaper');
            }}
          >
            <RefreshCw size={14} strokeWidth={1.75} />
            <span>Sync Wallpaper & Apps</span>
          </button>

          <button
            type="button"
            className="danger-button"
            onClick={() => sendHostMessage('exitApp')}
          >
            <Power size={14} strokeWidth={1.75} />
            <span>Restore Windows 11 & Exit</span>
          </button>
        </div>
      )}

      {/* Add Item Modal */}
      {addModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setAddModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Add items to ${activeWorkspace.name}`}
        >
          <div className="palette add-modal" onClick={(e) => e.stopPropagation()}>
            <div className="add-modal-top">
              <h2 style={{ margin: 0, fontSize: '15px' }}>
                Add to {activeWorkspace.name}
              </h2>
              <button
                type="button"
                className="bar-button quiet"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close picker"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            </div>

            <div className="add-modal-tabs">
              <div className="segmented four">
                <button
                  type="button"
                  className={addSource === 'apps' ? 'active' : ''}
                  onClick={() => setAddSource('apps')}
                >
                  Apps
                </button>
                <button
                  type="button"
                  className={addSource === 'desktop' ? 'active' : ''}
                  onClick={() => setAddSource('desktop')}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  className={addSource === 'folders' ? 'active' : ''}
                  onClick={() => setAddSource('folders')}
                >
                  Folders
                </button>
                <button
                  type="button"
                  className={addSource === 'web' ? 'active' : ''}
                  onClick={() => setAddSource('web')}
                >
                  Web Link
                </button>
              </div>
            </div>

            {addSource === 'web' ? (
              <form className="web-link-form" onSubmit={handleAddWebLink}>
                <div className="form-field">
                  <label htmlFor="web-link-name">Display name</label>
                  <input
                    id="web-link-name"
                    type="text"
                    value={webName}
                    onChange={(e) => setWebName(e.target.value)}
                    placeholder="e.g. YouTube, Local Studio, GitHub"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="web-link-url">Website or localhost URL</label>
                  <input
                    id="web-link-url"
                    type="text"
                    value={webUrl}
                    onChange={(e) => setWebUrl(e.target.value)}
                    placeholder="https://example.com or http://localhost:3000"
                    required
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="bar-button primary">
                    <Plus size={14} strokeWidth={2} />
                    <span>Pin web link</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="palette-header">
                  <Search size={15} strokeWidth={1.75} color="var(--text-secondary)" />
                  <label htmlFor="add-item-search" className="sr-only">
                    Filter items to add to Strata
                  </label>
                  <input
                    ref={addInputRef}
                    id="add-item-search"
                    type="text"
                    value={addQuery}
                    onChange={(e) => setAddQuery(e.target.value)}
                    placeholder="Search apps, files, or folders to pin..."
                  />
                </div>

                <div className="palette-results">
                  {addCandidates.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      No matching items found.
                    </div>
                  ) : (
                    addCandidates.slice(0, 80).map((item) => {
                      const pinned = pinnedIds.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`palette-row ${pinned ? 'pinned-row' : ''}`}
                          onClick={() => togglePinItem(item)}
                        >
                          <span className="palette-row-left">
                            {renderTileIcon(item.kind, item.iconUrl, 'sm')}
                            <span className="palette-row-title">{item.name}</span>
                          </span>
                          <span className={`pin-state ${pinned ? 'on' : ''}`}>
                            {pinned ? (
                              <>
                                <Check size={13} strokeWidth={2} />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <Plus size={13} strokeWidth={2} />
                                <span>Add</span>
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Command Palette / App Launcher */}
      {paletteOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setPaletteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="App Launcher and Command Palette"
        >
          <div className="palette" onClick={(e) => e.stopPropagation()}>
            <div className="palette-header">
              <Search size={16} strokeWidth={1.75} color="var(--text-secondary)" />
              <label htmlFor="palette-search" className="sr-only">
                Search Windows apps, Desktop files, and commands
              </label>
              <input
                ref={paletteInputRef}
                id="palette-search"
                type="text"
                value={paletteQuery}
                onChange={(e) => {
                  setPaletteQuery(e.target.value);
                  setPaletteIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setPaletteIndex((i) => Math.min(i + 1, Math.max(paletteItems.length - 1, 0)));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setPaletteIndex((i) => Math.max(i - 1, 0));
                  } else if (e.key === 'Enter' && paletteItems[paletteIndex]) {
                    e.preventDefault();
                    paletteItems[paletteIndex].onSelect();
                    setPaletteOpen(false);
                  }
                }}
                placeholder="Search installed Windows apps, Desktop files, or commands..."
              />
              <span className="kbd-hint">Esc</span>
            </div>

            <div className="palette-results">
              {paletteItems.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  No matching apps or files found.
                </div>
              ) : (
                paletteItems.map((entry, idx) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`palette-row ${idx === paletteIndex ? 'active' : ''}`}
                    onMouseEnter={() => setPaletteIndex(idx)}
                    onClick={() => {
                      entry.onSelect();
                      setPaletteOpen(false);
                    }}
                  >
                    <span className="palette-row-left">
                      {entry.kind === 'command' ? (
                        <SlidersHorizontal size={14} strokeWidth={1.75} />
                      ) : (
                        renderTileIcon(entry.kind === 'app' ? 'app' : 'file', entry.iconUrl, 'sm')
                      )}
                      <span className="palette-row-title">{entry.label}</span>
                    </span>
                    <span className="palette-row-tag">{entry.tag}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {newFolderOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setNewFolderOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create Desktop folder"
        >
          <form
            className="palette"
            style={{ width: '380px', padding: '16px', gap: '12px' }}
            onSubmit={handleCreateFolder}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ margin: 0, fontSize: '15px' }}>New Windows Desktop Folder</h2>
            <div className="form-field">
              <label htmlFor="folder-name-input">Folder name</label>
              <input
                ref={folderInputRef}
                id="folder-name-input"
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="bar-button"
                onClick={() => setNewFolderOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="bar-button primary">
                Create folder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              recordAndOpen(contextMenu.item);
              setContextMenu(null);
            }}
          >
            <ExternalLink size={14} strokeWidth={1.75} />
            <span>Open</span>
          </button>

          {contextMenu.source === 'strata' ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                togglePinItem(contextMenu.item);
                setContextMenu(null);
              }}
            >
              <PinOff size={14} strokeWidth={1.75} />
              <span>Remove from {activeWorkspace.name}</span>
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                togglePinItem(contextMenu.item);
                setContextMenu(null);
              }}
            >
              <Pin size={14} strokeWidth={1.75} />
              <span>
                {pinnedIds.has(contextMenu.item.id)
                  ? `Remove from ${activeWorkspace.name}`
                  : `Pin to ${activeWorkspace.name}`}
              </span>
            </button>
          )}

          {contextMenu.item.kind !== 'web' && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                sendHostMessage('revealInExplorer', { path: contextMenu.item.path });
                setContextMenu(null);
              }}
            >
              <Folder size={14} strokeWidth={1.75} />
              <span>Show in File Explorer</span>
            </button>
          )}

          {contextMenu.source === 'windows-desktop' && (
            <button
              type="button"
              role="menuitem"
              className="danger"
              onClick={() => {
                sendHostMessage('deletePath', { path: contextMenu.item.path });
                setContextMenu(null);
                showToast(`Moved "${contextMenu.item.name}" to Recycle Bin`);
              }}
            >
              <Trash2 size={14} strokeWidth={1.75} />
              <span>Move to Recycle Bin</span>
            </button>
          )}
        </div>
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
