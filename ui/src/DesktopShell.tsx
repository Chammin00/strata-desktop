import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Cpu,
  Folder,
  FolderOpen,
  Gamepad2,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Palette,
  Play,
  Plus,
  Power,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  StickyNote,
  Terminal,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { sendHostMessage, subscribeHostMessages } from './bridge';
import { BillsFolderWidget } from './components/BillsFolderWidget';
import { CameraWidget, type CameraFeed } from './components/CameraWidget';
import { CommandVaultModal } from './components/CommandVaultModal';
import { GamingMonitorWidget } from './components/GamingMonitorWidget';
import { HardwareBridgeModal } from './components/HardwareBridgeModal';
import { LocalhostRackWidget } from './components/LocalhostRackWidget';
import { MiniTvWidget } from './components/MiniTvWidget';
import { OllamaIntercomModal } from './components/OllamaIntercomModal';
import { Retro2DMotionStage } from './components/Retro2DMotionStage';
import { StudyCardWidget } from './components/StudyCardWidget';
import { getApiBase, isAndroidApp } from './utils/apiBase';
import { playBrassClick, playPageFlip, setSoundFxEnabled } from './utils/soundFx';
import type {
  DesktopItem,
  FeaturedItem,
  OpenWindow,
  ShellState,
  StartMenuApp,
  SystemTelemetry,
} from './types';

type SurfaceId = 'executive-study' | 'walnut' | 'gunmetal' | 'cutting-mat' | 'marble' | 'mahogany' | 'carbon' | 'windows';

interface PinnedItem {
  id: string;
  volumeId: string;
  name: string;
  path: string;
  summary: string;
}

interface LocalProject {
  name: string;
  path: string;
  category: 'project' | 'study';
  status: 'active' | 'dormant';
  summary: string;
  modifiedMs: number;
  hasGit: boolean;
  hasPackageJson: boolean;
  launcher: string | null;
  launcherLabel: string | null;
}

interface BookEntry {
  id: string;
  name: string;
  path: string;
  summary: string;
  meta?: string;
  modifiedMs?: number;
  iconUrl: string | null;
  isPinned?: boolean;
  isFolder?: boolean;
  isAntigravityProject?: boolean;
  launcher?: string | null;
}

interface VolumeDef {
  id: string;
  volNum: string;
  title: string;
  shortTitle: string;
  color: string;
  shelfRow: number;
  items: BookEntry[];
}

const MAX_OPEN_BOOKS = 3;

const SURFACES: { id: SurfaceId; label: string; texture: string | null }[] = [
  { id: 'executive-study', label: 'Executive Study', texture: './desk-textures/executive-study.jpg' },
  { id: 'walnut', label: 'Walnut', texture: './desk-textures/walnut-desk.jpg' },
  { id: 'gunmetal', label: 'Gunmetal', texture: './desk-textures/gunmetal-desk.jpg' },
  { id: 'cutting-mat', label: 'Cutting Mat', texture: './desk-textures/cutting-mat-desk.jpg' },
  { id: 'marble', label: 'Marble', texture: './desk-textures/marble-desk.jpg' },
  { id: 'mahogany', label: 'Mahogany', texture: './desk-textures/mahogany-desk.jpg' },
  { id: 'carbon', label: 'Carbon', texture: null },
  { id: 'windows', label: 'Wallpaper', texture: null },
];

function fav(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}

function faviconForPath(rawPath: string): string | null {
  try {
    if (!/^https?:\/\//i.test(rawPath)) return null;
    const host = new URL(rawPath).hostname;
    if (!host || host === '127.0.0.1' || host === 'localhost') return null;
    return fav(host);
  } catch {
    return null;
  }
}

const CURATED_AI: BookEntry[] = [
  { id: 'ai-ag-uw', name: 'Antigravity Ultrawide', path: 'http://127.0.0.1:4179/?mode=workspace', summary: '5120×1440 workspace & window snap hub', iconUrl: null },
  { id: 'ai-gemini', name: 'Gemini AI', path: 'https://gemini.google.com', summary: 'Google Gemini chat & multimodal assistant', iconUrl: fav('gemini.google.com') },
  { id: 'ai-studio', name: 'Google AI Studio', path: 'https://aistudio.google.com', summary: 'Prompt workbench & Gemini API testing', iconUrl: fav('aistudio.google.com') },
  { id: 'ai-notebook', name: 'NotebookLM', path: 'https://notebooklm.google.com', summary: 'Source-grounded research & audio briefs', iconUrl: fav('notebooklm.google.com') },
  { id: 'ai-perplexity', name: 'Perplexity AI', path: 'https://www.perplexity.ai', summary: 'Live web research with citations', iconUrl: fav('perplexity.ai') },
  { id: 'ai-github', name: 'GitHub', path: 'https://github.com', summary: 'Repositories, pull requests & actions', iconUrl: fav('github.com') },
];

const CURATED_GOOGLE_APPS: BookEntry[] = [
  { id: 'g-gmail', name: 'Gmail', path: 'https://mail.google.com', summary: 'Email inbox & threads', iconUrl: fav('mail.google.com') },
  { id: 'g-drive', name: 'Google Drive', path: 'https://drive.google.com', summary: 'Cloud files & Antigravity sync', iconUrl: fav('drive.google.com') },
  { id: 'g-docs', name: 'Google Docs', path: 'https://docs.google.com', summary: 'Documents & writing', iconUrl: fav('docs.google.com') },
  { id: 'g-sheets', name: 'Google Sheets', path: 'https://sheets.google.com', summary: 'Spreadsheets & data tables', iconUrl: fav('sheets.google.com') },
  { id: 'g-slides', name: 'Google Slides', path: 'https://slides.google.com', summary: 'Decks & presentations', iconUrl: fav('slides.google.com') },
  { id: 'g-cal', name: 'Google Calendar', path: 'https://calendar.google.com', summary: 'Schedule, meetings & reminders', iconUrl: fav('calendar.google.com') },
  { id: 'g-meet', name: 'Google Meet', path: 'https://meet.google.com', summary: 'Video calls & screen share', iconUrl: fav('meet.google.com') },
  { id: 'g-photos', name: 'Google Photos', path: 'https://photos.google.com', summary: 'Photo & video library', iconUrl: fav('photos.google.com') },
  { id: 'g-keep', name: 'Google Keep', path: 'https://keep.google.com', summary: 'Quick notes & checklists', iconUrl: fav('keep.google.com') },
  { id: 'g-maps', name: 'Google Maps', path: 'https://maps.google.com', summary: 'Navigation, traffic & places', iconUrl: fav('maps.google.com') },
  { id: 'g-home', name: 'Google Home', path: 'https://home.google.com', summary: 'Nest Doorbell & smart home devices', iconUrl: fav('home.google.com') },
  { id: 'g-messages', name: 'Google Messages', path: 'https://messages.google.com/web', summary: 'Web SMS & RCS messaging', iconUrl: fav('messages.google.com') },
  { id: 'g-contacts', name: 'Google Contacts', path: 'https://contacts.google.com', summary: 'Directory & synced contacts', iconUrl: fav('contacts.google.com') },
  { id: 'g-gemini', name: 'Gemini', path: 'https://gemini.google.com', summary: 'Google AI assistant', iconUrl: fav('gemini.google.com') },
  { id: 'g-aistudio', name: 'Google AI Studio', path: 'https://aistudio.google.com', summary: 'Gemini developer console', iconUrl: fav('aistudio.google.com') },
  { id: 'g-notebook', name: 'NotebookLM', path: 'https://notebooklm.google.com', summary: 'AI research notebook', iconUrl: fav('notebooklm.google.com') },
  { id: 'g-yt', name: 'YouTube', path: 'https://www.youtube.com', summary: 'Videos & subscriptions', iconUrl: fav('youtube.com') },
  { id: 'g-ytm', name: 'YouTube Music', path: 'https://music.youtube.com', summary: 'Music streaming & playlists', iconUrl: fav('music.youtube.com') },
];

const CURATED_MEDIA: BookEntry[] = [
  { id: 'med-ytm', name: 'YouTube Music', path: 'https://music.youtube.com', summary: 'Music playlists & focus audio', iconUrl: fav('music.youtube.com') },
  { id: 'med-yt', name: 'YouTube', path: 'https://www.youtube.com', summary: 'Subscriptions & tech videos', iconUrl: fav('youtube.com') },
  { id: 'med-twitch', name: 'Twitch', path: 'https://www.twitch.tv', summary: 'Live streams & gaming channels', iconUrl: fav('twitch.tv') },
  { id: 'med-netflix', name: 'Netflix', path: 'https://www.netflix.com', summary: 'Series & movies', iconUrl: fav('netflix.com') },
  { id: 'med-prime', name: 'Prime Video', path: 'https://www.amazon.com/gp/video/storefront', summary: 'Prime movies & originals', iconUrl: fav('primevideo.com') },
  { id: 'med-cr', name: 'Crunchyroll', path: 'https://www.crunchyroll.com', summary: 'Anime watchlist & simulcasts', iconUrl: fav('crunchyroll.com') },
  { id: 'med-spotify', name: 'Spotify', path: 'https://open.spotify.com', summary: 'Podcasts & playlists', iconUrl: fav('spotify.com') },
];

const CURATED_GAMING_PLATFORMS: BookEntry[] = [
  { id: 'gm-xbox', name: 'Xbox Cloud Gaming', path: 'https://www.xbox.com/play', summary: 'Game Pass cloud streaming', iconUrl: fav('xbox.com') },
  { id: 'gm-steam', name: 'Steam Store', path: 'https://store.steampowered.com', summary: 'PC library & community', iconUrl: fav('store.steampowered.com') },
  { id: 'gm-epic', name: 'Epic Games', path: 'https://store.epicgames.com', summary: 'PC store & Unreal library', iconUrl: fav('epicgames.com') },
  { id: 'gm-discord', name: 'Discord', path: 'https://discord.com/app', summary: 'Voice chat & gaming servers', iconUrl: fav('discord.com') },
  { id: 'gm-nexus', name: 'Nexus Mods', path: 'https://www.nexusmods.com', summary: 'PC game mods & tools', iconUrl: fav('nexusmods.com') },
  { id: 'gm-igdb', name: 'HowLongToBeat', path: 'https://howlongtobeat.com', summary: 'Backlog & completion tracker', iconUrl: fav('howlongtobeat.com') },
];

const CURATED_PERSONAL_PAGES: BookEntry[] = [
  { id: 'per-ytstudio', name: 'YouTube Studio (@chaseham00)', path: 'https://studio.youtube.com', summary: 'Creator dashboard, analytics & uploads', iconUrl: fav('studio.youtube.com') },
  { id: 'per-ytchan', name: 'Chase Hamilton (@chaseham00)', path: 'https://www.youtube.com/@chaseham00', summary: 'Public YouTube channel', iconUrl: fav('youtube.com') },
  { id: 'per-gh', name: 'My GitHub (Chammin00)', path: 'https://github.com/Chammin00', summary: 'GitHub profile & pinned projects', iconUrl: fav('github.com') },
  { id: 'per-ghrepos', name: 'GitHub Repositories', path: 'https://github.com/Chammin00?tab=repositories', summary: 'All Chammin00 repositories', iconUrl: fav('github.com') },
  { id: 'per-linkedin', name: 'LinkedIn', path: 'https://www.linkedin.com', summary: 'Executive profile & network', iconUrl: fav('linkedin.com') },
  { id: 'per-vercel', name: 'Vercel Dashboard', path: 'https://vercel.com/dashboard', summary: 'Live deployments & domains', iconUrl: fav('vercel.com') },
  { id: 'per-cf', name: 'Cloudflare Dashboard', path: 'https://dash.cloudflare.com', summary: 'Workers, Pages & DNS', iconUrl: fav('cloudflare.com') },
  { id: 'per-netlify', name: 'Netlify Dashboard', path: 'https://app.netlify.com', summary: 'Sites & deploys', iconUrl: fav('netlify.com') },
  { id: 'per-twitch', name: 'Twitch Creator Dashboard', path: 'https://dashboard.twitch.tv', summary: 'Stream manager & channel tools', iconUrl: fav('twitch.tv') },
  { id: 'per-canva', name: 'Canva', path: 'https://www.canva.com', summary: 'Thumbnails & brand graphics', iconUrl: fav('canva.com') },
  { id: 'per-figma', name: 'Figma', path: 'https://www.figma.com', summary: 'UI designs & prototypes', iconUrl: fav('figma.com') },
  { id: 'per-gmail', name: 'Gmail', path: 'https://mail.google.com', summary: 'Primary Google inbox', iconUrl: fav('mail.google.com') },
  { id: 'per-yahoo', name: 'Yahoo Mail (chase5977)', path: 'https://mail.yahoo.com', summary: 'Personal Yahoo inbox', iconUrl: fav('mail.yahoo.com') },
  { id: 'per-replit', name: 'Replit', path: 'https://replit.com', summary: 'Cloud coding projects', iconUrl: fav('replit.com') },
];

function formatAge(ms: number): string {
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function dedupeEntries(items: BookEntry[]): BookEntry[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.name.toLowerCase()}|${item.path.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function DesktopShell() {
  const [shellState, setShellState] = useState<ShellState>({
    replaceMode: false,
    isVisible: true,
    hotkey: 'Ctrl + Alt + Space',
    wallpaperUrl: null,
    displays: [],
  });
  const [featuredItems, setFeaturedItems] = useState<FeaturedItem[]>([]);
  const [desktopItems, setDesktopItems] = useState<DesktopItem[]>([]);
  const [startMenuApps, setStartMenuApps] = useState<StartMenuApp[]>([]);
  const [openWindows, setOpenWindows] = useState<OpenWindow[]>([]);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [localProjects, setLocalProjects] = useState<LocalProject[]>([]);

  // Multi-book table state (1 to 3 books open simultaneously!)
  const [openBookIds, setOpenBookIds] = useState<string[]>(() =>
    loadJson<string[]>('strata.pc.openBooks.v2', ['ag-active'])
  );
  const [spreadByBook, setSpreadByBook] = useState<Record<string, number>>({});
  const [turningByBook, setTurningByBook] = useState<Record<string, 'next' | 'prev' | null>>({});
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadJson<boolean>('strata.pc.soundFx', true)
  );
  const [maximizedBookId, setMaximizedBookId] = useState<string | null>(null);
  const [bookScale, setBookScale] = useState<number>(() =>
    loadJson<number>('strata.pc.bookScale', 84)
  );
  const [booksMinimized, setBooksMinimized] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<'recent' | 'az'>(() =>
    loadJson<'recent' | 'az'>('strata.pc.sortMode', 'recent')
  );
  const [recentOpened, setRecentOpened] = useState<Record<string, number>>(() =>
    loadJson<Record<string, number>>('strata.pc.recentOpened', {})
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [surface, setSurface] = useState<SurfaceId>(() =>
    loadJson<SurfaceId>('strata.pc.surface.v2', 'executive-study')
  );
  const [pinned, setPinned] = useState<PinnedItem[]>(() =>
    loadJson<PinnedItem[]>('strata.pc.pinned.v2', [])
  );
  const [addingPinFor, setAddingPinFor] = useState<string | null>(null);
  const [pinName, setPinName] = useState('');
  const [pinPath, setPinPath] = useState('');
  const [deskNote, setDeskNote] = useState<string>(() =>
    loadJson<string>('strata.pc.note', '')
  );
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState<string | null>(null);
  const [ollamaOpen, setOllamaOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [hardwareOpen, setHardwareOpen] = useState(false);
  const [retroSpritesOn, setRetroSpritesOn] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('cham.pc.retroSprites');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  // Mobile / Z Fold 6 Single vs Dual Screen + Independent UI Scale
  const [screenLayout, setScreenLayout] = useState<'auto' | 'single' | 'dual'>(() =>
    loadJson<'auto' | 'single' | 'dual'>('strata.mobile.screenLayout.v1', 'auto')
  );
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1920
  );
  const [scaleByLayout, setScaleByLayout] = useState<{ single: number; dual: number; desktop: number }>(() =>
    loadJson('strata.mobile.scaleByLayout.v2', { single: 74, dual: 76, desktop: 100 })
  );

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('strata.mobile.screenLayout.v1', JSON.stringify(screenLayout));
  }, [screenLayout]);

  useEffect(() => {
    localStorage.setItem('strata.mobile.scaleByLayout.v2', JSON.stringify(scaleByLayout));
  }, [scaleByLayout]);

  const effectiveLayout: 'desktop' | 'single' | 'dual' =
    screenLayout === 'single'
      ? 'single'
      : screenLayout === 'dual'
        ? 'dual'
        : isAndroidApp() || viewportWidth <= 1120
          ? viewportWidth < 580
            ? 'single'
            : 'dual'
          : 'desktop';

  const activeScale = scaleByLayout[effectiveLayout];

  // Apply zoom on documentElement so 100% width fills edge-to-edge with zero dead margin
  useEffect(() => {
    document.documentElement.style.zoom = activeScale === 100 ? '' : `${activeScale / 100}`;
    return () => {
      document.documentElement.style.zoom = '';
    };
  }, [activeScale]);

  const cycleScreenLayout = () => {
    playBrassClick();
    const order: ('auto' | 'single' | 'dual')[] = ['auto', 'single', 'dual'];
    const next = order[(order.indexOf(screenLayout) + 1) % order.length];
    setScreenLayout(next);
    showToast(
      next === 'auto'
        ? `Screen: Auto (${viewportWidth < 580 ? 'Single Cover' : viewportWidth <= 1120 ? 'Dual Unfolded' : 'Desktop'})`
        : next === 'single'
          ? 'Screen: Single (Cover Screen)'
          : 'Screen: Dual (Fold Split)'
    );
  };

  const stepUiScale = (delta: number) => {
    playBrassClick();
    setScaleByLayout((prev) => {
      const nextVal = Math.max(55, Math.min(125, prev[effectiveLayout] + delta));
      return { ...prev, [effectiveLayout]: nextVal };
    });
  };

  const resetUiScale = () => {
    playBrassClick();
    const def = effectiveLayout === 'single' ? 74 : effectiveLayout === 'dual' ? 76 : 100;
    setScaleByLayout((prev) => ({ ...prev, [effectiveLayout]: def }));
    showToast(`Scale reset to ${def}% (${effectiveLayout})`);
  };

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const autoSwitchedDisplayRef = useRef(false);

  const showToast = (msg: string) => setToast(msg);

  const fetchLocalProjects = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/projects`);
      if (!res.ok) return;
      const data = (await res.json()) as { ok?: boolean; projects?: LocalProject[] };
      if (data.ok && Array.isArray(data.projects)) {
        setLocalProjects(data.projects);
      }
    } catch {
      // Local workspace server offline
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    fetchLocalProjects();
  }, [fetchLocalProjects]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey && e.key.toLowerCase() === 'k') ||
        (e.key === '/' &&
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA')
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (searchQuery) {
          setSearchQuery('');
          return;
        }
        const laptopDisplay =
          (shellState.displays ?? [])
            .filter((d) => d.id !== 'span' && d.width > 0)
            .sort((a, b) => a.width - b.width)[0] ??
          (shellState.displays ?? []).find((d) => d.isPrimary);
        const targetId = laptopDisplay?.id ?? '\\\\.\\DISPLAY1';
        localStorage.setItem('cham.preferredDisplay', targetId);
        sendHostMessage('setDisplay', { displayId: targetId });
        showToast('Reverted to Laptop Screen (Esc failsafe)');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchQuery, shellState.displays]);

  useEffect(() => {
    const unsub = subscribeHostMessages((msg) => {
      switch (msg.type) {
        case 'shellState':
          setShellState(msg.payload as ShellState);
          break;
        case 'featuredItems':
          setFeaturedItems(msg.payload as FeaturedItem[]);
          break;
        case 'desktopItems':
          setDesktopItems(msg.payload as DesktopItem[]);
          break;
        case 'startMenuApps':
          setStartMenuApps(msg.payload as StartMenuApp[]);
          break;
        case 'openWindows':
          setOpenWindows(msg.payload as OpenWindow[]);
          break;
        case 'telemetry':
          setTelemetry(msg.payload as SystemTelemetry);
          break;
      }
    });
    sendHostMessage('ready');
    return unsub;
  }, []);

  const displays = shellState.displays ?? [];
  useEffect(() => {
    if (autoSwitchedDisplayRef.current || displays.length < 2) return;
    const savedPref = localStorage.getItem('cham.preferredDisplay');
    const targetDisplay = savedPref
      ? displays.find((d) => d.id === savedPref)
      : displays
          .filter((d) => d.id !== 'span' && d.width > 0)
          .sort((a, b) => a.width - b.width)[0];
    if (targetDisplay && targetDisplay.id !== shellState.selectedDisplayId) {
      autoSwitchedDisplayRef.current = true;
      sendHostMessage('setDisplay', { displayId: targetDisplay.id });
    } else if (targetDisplay) {
      autoSwitchedDisplayRef.current = true;
    }
  }, [displays, shellState.selectedDisplayId]);

  useEffect(() => {
    localStorage.setItem('strata.pc.openBooks.v2', JSON.stringify(openBookIds));
  }, [openBookIds]);

  useEffect(() => {
    localStorage.setItem('strata.pc.bookScale', JSON.stringify(bookScale));
  }, [bookScale]);

  useEffect(() => {
    setSoundFxEnabled(soundEnabled);
    localStorage.setItem('strata.pc.soundFx', JSON.stringify(soundEnabled));
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem('strata.pc.sortMode', JSON.stringify(sortMode));
  }, [sortMode]);

  useEffect(() => {
    localStorage.setItem('strata.pc.recentOpened', JSON.stringify(recentOpened));
  }, [recentOpened]);

  useEffect(() => {
    localStorage.setItem('strata.pc.surface.v2', JSON.stringify(surface));
  }, [surface]);

  useEffect(() => {
    localStorage.setItem('strata.pc.pinned.v2', JSON.stringify(pinned));
  }, [pinned]);

  useEffect(() => {
    localStorage.setItem('strata.pc.note', JSON.stringify(deskNote));
  }, [deskNote]);

  // 11 Thoroughly Organized Volumes (3 Main Shelves + 1 Gaming Shelf)
  const volumes = useMemo<VolumeDef[]>(() => {
    const pinnedFor = (volId: string): BookEntry[] =>
      pinned
        .filter((p) => p.volumeId === volId)
        .map((p) => ({
          id: p.id,
          name: p.name,
          path: p.path,
          summary: p.summary,
          iconUrl: faviconForPath(p.path),
          isPinned: true,
        }));

    const projectToEntry = (p: LocalProject): BookEntry => ({
      id: `proj-${p.path}`,
      name: p.name,
      path: p.path,
      summary: p.summary,
      meta: formatAge(p.modifiedMs),
      modifiedMs: p.modifiedMs,
      iconUrl: null,
      isFolder: true,
      isAntigravityProject: true,
      launcher: p.launcher,
    });

    const agActiveItems = [
      ...localProjects
        .filter((p) => p.category === 'project' && p.status === 'active')
        .map(projectToEntry),
      ...pinnedFor('ag-active'),
    ];

    const agDormantItems = [
      ...localProjects
        .filter((p) => p.category === 'project' && p.status === 'dormant')
        .map(projectToEntry),
      ...pinnedFor('ag-dormant'),
    ];

    const studyItems = [
      ...localProjects.filter((p) => p.category === 'study').map(projectToEntry),
      ...featuredItems
        .filter((i) => /cert|lab|rhcsa|study|exam/i.test(`${i.workspaceId} ${i.workspaceName} ${i.name}`))
        .map((i) => ({
          id: i.id,
          name: i.name,
          path: i.path,
          summary: i.category || 'Study & Certification',
          iconUrl: i.iconUrl,
          isFolder: i.kind === 'folder',
        })),
      ...pinnedFor('study'),
    ];

    const aiItems = dedupeEntries([
      ...featuredItems
        .filter((i) => /ai|agent|antigravity|ollama|gemini|perplexity|copilot/i.test(`${i.workspaceId} ${i.name}`))
        .map((i) => ({
          id: i.id,
          name: i.name,
          path: i.path,
          summary: i.category || 'AI & Agents',
          iconUrl: i.iconUrl,
          isFolder: i.kind === 'folder',
        })),
      ...CURATED_AI,
      ...pinnedFor('ai'),
    ]);

    const emulatorRegex = /rpcs3|mesen|mupen|redream|dgen|dolphin|pcsx2|yuzu|ryujinx|retroarch|rom studio|steam|xbox|epic games|gog|playnite|emulator/i;
    const emulatorItems = dedupeEntries([
      ...featuredItems
        .filter((i) => emulatorRegex.test(`${i.workspaceId} ${i.name}`))
        .map((i) => ({
          id: i.id,
          name: i.name,
          path: i.path,
          summary: i.category || 'Emulator / Gaming',
          iconUrl: i.iconUrl,
        })),
      ...startMenuApps
        .filter((a) => emulatorRegex.test(a.name))
        .map((a) => ({
          id: a.id,
          name: a.name,
          path: a.path,
          summary: a.category || 'Gaming App',
          iconUrl: a.iconUrl,
        })),
      ...pinnedFor('emulators'),
    ]);

    const creativeRegex = /blender|unreal|unity|godot|obs|figma|canva|photoshop|premiere|davinci|gimp|audacity|kdenlive|3d|studio/i;
    const creativeItems = dedupeEntries([
      ...featuredItems
        .filter((i) => creativeRegex.test(`${i.workspaceId} ${i.name}`) && !emulatorRegex.test(i.name) && !/ollama|ai studio/i.test(i.name))
        .map((i) => ({
          id: i.id,
          name: i.name,
          path: i.path,
          summary: i.category || '3D & Creative',
          iconUrl: i.iconUrl,
        })),
      ...startMenuApps
        .filter((a) => creativeRegex.test(a.name) && !emulatorRegex.test(a.name))
        .map((a) => ({
          id: a.id,
          name: a.name,
          path: a.path,
          summary: a.category || 'Creative Tool',
          iconUrl: a.iconUrl,
        })),
      ...pinnedFor('creative'),
    ]);

    const mediaRegex = /spotify|vlc|netflix|twitch|youtube|crunchyroll|prime|music|plex|media|photos/i;
    const mediaItems = dedupeEntries([
      ...CURATED_MEDIA,
      ...startMenuApps
        .filter((a) => mediaRegex.test(a.name))
        .map((a) => ({
          id: a.id,
          name: a.name,
          path: a.path,
          summary: a.category || 'Media App',
          iconUrl: a.iconUrl,
        })),
      ...pinnedFor('media'),
    ]);

    const desktopAndApps = dedupeEntries([
      ...desktopItems.map((d) => ({
        id: d.id,
        name: d.name,
        path: d.path,
        summary: d.kind === 'folder' ? 'Desktop Folder' : d.extension || 'Desktop File',
        modifiedMs: d.modifiedIso ? Date.parse(d.modifiedIso) : 0,
        iconUrl: d.iconUrl,
        isFolder: d.kind === 'folder',
      })),
      ...startMenuApps.slice(0, 48).map((a) => ({
        id: a.id,
        name: a.name,
        path: a.path,
        summary: a.category || 'Windows App',
        iconUrl: a.iconUrl,
      })),
      ...pinnedFor('desktop'),
    ]);

    const googleItems = dedupeEntries([
      ...CURATED_GOOGLE_APPS,
      ...pinnedFor('google'),
    ]);

    const pcConsoleRegex = /steam|xbox|epic games|gog|playnite|discord|geforce|nvidia|battle\.net|ea app|ubisoft/i;
    const pcConsoleItems = dedupeEntries([
      ...startMenuApps
        .filter((a) => pcConsoleRegex.test(a.name))
        .map((a) => ({
          id: a.id,
          name: a.name,
          path: a.path,
          summary: a.category || 'Gaming Platform',
          iconUrl: a.iconUrl,
        })),
      ...CURATED_GAMING_PLATFORMS,
      ...pinnedFor('pc-gaming'),
    ]);

    const gameDevRegex = /game|xbox|rom|mod|unreal|unity|godot|blender|ninja|shadow/i;
    const gameDevItems = dedupeEntries([
      ...localProjects
        .filter((p) => gameDevRegex.test(p.name))
        .map(projectToEntry),
      ...creativeItems,
      ...pinnedFor('game-dev'),
    ]);

    const personalItems = dedupeEntries([
      ...CURATED_PERSONAL_PAGES,
      ...pinnedFor('personal'),
    ]);

    return [
      // Shelves 0-2: Main Library (9 books)
      { id: 'ag-active', volNum: '01', title: 'Antigravity Active', shortTitle: 'AG Active', color: '#1F5B43', shelfRow: 0, items: agActiveItems },
      { id: 'ag-dormant', volNum: '02', title: 'Antigravity Dormant', shortTitle: 'AG Dormant', color: '#2B4C59', shelfRow: 0, items: agDormantItems },
      { id: 'study', volNum: '03', title: 'Study & Certs', shortTitle: 'Study', color: '#7A323E', shelfRow: 0, items: studyItems },
      { id: 'ai', volNum: '04', title: 'AI & Agents', shortTitle: 'AI Suite', color: '#1B5254', shelfRow: 1, items: aiItems },
      { id: 'google', volNum: '05', title: 'All Google Apps', shortTitle: 'All Google', color: '#1A56B0', shelfRow: 1, items: googleItems },
      { id: 'media', volNum: '06', title: 'Media & Streaming', shortTitle: 'Media', color: '#8A5622', shelfRow: 1, items: mediaItems },
      { id: 'personal', volNum: '07', title: 'Personal Pages', shortTitle: 'My Pages', color: '#7C4A21', shelfRow: 2, items: personalItems },
      { id: 'creative', volNum: '08', title: '3D & Creative', shortTitle: '3D Studio', color: '#284D84', shelfRow: 2, items: creativeItems },
      { id: 'desktop', volNum: '09', title: 'Desktop & Apps', shortTitle: 'Desktop', color: '#3A3F4A', shelfRow: 2, items: desktopAndApps },
      // Shelf 3: Dedicated Gaming Shelf (3 books)
      { id: 'emulators', volNum: '10', title: 'Emulators & ROMs', shortTitle: 'Emulators', color: '#4B3778', shelfRow: 3, items: emulatorItems },
      { id: 'pc-gaming', volNum: '11', title: 'PC & Console Gaming', shortTitle: 'PC / Xbox', color: '#17593A', shelfRow: 3, items: pcConsoleItems },
      { id: 'game-dev', volNum: '12', title: 'Game Studio & Mods', shortTitle: 'Game Mods', color: '#6B2D3E', shelfRow: 3, items: gameDevItems },
    ];
  }, [desktopItems, featuredItems, localProjects, pinned, startMenuApps]);

  const q = searchQuery.trim().toLowerCase();

  const searchResults = useMemo<BookEntry[]>(() => {
    if (!q) return [];
    const all = volumes.flatMap((v) =>
      v.items.map((item) => ({
        ...item,
        summary: `${v.shortTitle} · ${item.summary}`,
      }))
    );
    return dedupeEntries(
      all.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q)
      )
    ).slice(0, 36);
  }, [q, volumes]);

  const turnBookPage = (volId: string, dir: 'next' | 'prev', totalSpreads: number) => {
    const cur = spreadByBook[volId] ?? 0;
    const nextIdx = dir === 'next' ? Math.min(totalSpreads - 1, cur + 1) : Math.max(0, cur - 1);
    if (nextIdx === cur) return;
    playPageFlip();
    setTurningByBook((prev) => ({ ...prev, [volId]: dir }));
    setSpreadByBook((prev) => ({ ...prev, [volId]: nextIdx }));
    window.setTimeout(() => {
      setTurningByBook((prev) => (prev[volId] === dir ? { ...prev, [volId]: null } : prev));
    }, 380);
  };

  // Grab / Put back book on the 3D bookcase (up to 3 open books on the table; 0 = exposed tabletop!)
  const toggleBookOnTable = (volId: string) => {
    playPageFlip();
    setSearchQuery('');
    setBooksMinimized(false);
    setMaximizedBookId(null);
    setOpenBookIds((prev) => {
      if (prev.includes(volId)) {
        return prev.filter((id) => id !== volId);
      }
      if (prev.length >= MAX_OPEN_BOOKS) {
        showToast(`Table holds up to ${MAX_OPEN_BOOKS} books — swapped oldest book back to shelf.`);
        return [...prev.slice(1), volId];
      }
      return [...prev, volId];
    });
  };

  const applyDeskMode = (mode: 'work' | 'study' | 'gaming') => {
    playPageFlip();
    setSearchQuery('');
    setBooksMinimized(false);
    setMaximizedBookId(null);
    if (mode === 'work') {
      setOpenBookIds(['ag-active', 'personal']);
      showToast('Desk Mode: Work (AG Active + My Pages)');
    } else if (mode === 'study') {
      setOpenBookIds(['study', 'ai']);
      showToast('Desk Mode: Study (Study & Certs + AI Suite)');
    } else {
      setOpenBookIds(['emulators', 'pc-gaming']);
      showToast('Desk Mode: Gaming (Emulators + PC / Xbox)');
    }
  };

  const closeBookToShelf = (volId: string) => {
    playBrassClick();
    setMaximizedBookId((cur) => (cur === volId ? null : cur));
    setOpenBookIds((prev) => prev.filter((id) => id !== volId));
  };

  const openUrlOrHost = (targetPath: string, label: string) => {
    if (window.chrome?.webview || isAndroidApp()) {
      sendHostMessage('openPath', { path: targetPath });
    } else if (/^https?:\/\//i.test(targetPath)) {
      window.open(targetPath, '_blank', 'noopener,noreferrer');
    } else {
      sendHostMessage('openPath', { path: targetPath });
    }
    showToast(`Opening ${label}`);
  };

  const launchRomStudio = async () => {
    playBrassClick();
    showToast('Starting 3D ROM Studio (localhost:8086)...');
    try {
      const res = await fetch(`${getApiBase()}/api/launch-rom-studio`, { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; url?: string; message?: string };
      showToast(data.message ?? 'Opening 3D ROM Studio');
      if (data.url) {
        openUrlOrHost(data.url, '3D ROM Studio');
      }
    } catch {
      sendHostMessage('openPath', {
        path: 'G:\\My Drive\\Antigravity\\Projects\\game studio\\Launch_3D_ROM_Studio.bat',
      });
    }
  };

  const killLocalhost = async (ports: number[] = [8086, 8888]) => {
    playBrassClick();
    try {
      const res = await fetch(`${getApiBase()}/api/kill-localhost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ports }),
      });
      const data = (await res.json()) as { message?: string };
      showToast(data.message ?? `Stopped localhost (${ports.join(', ')})`);
    } catch {
      showToast('Helper server offline.');
    }
  };

  const openEntry = async (entry: BookEntry, action: 'default' | 'run' = 'default') => {
    playBrassClick();
    setRecentOpened((prev) => ({ ...prev, [entry.path.toLowerCase()]: Date.now() }));
    if (/3d\s*rom\s*studio|launch_3d_rom_studio/i.test(`${entry.name} ${entry.path}`)) {
      await launchRomStudio();
      return;
    }
    if (entry.isAntigravityProject) {
      try {
        const res = await fetch(`${getApiBase()}/api/open`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: action === 'run' && entry.launcher ? entry.launcher : entry.path,
            action: action === 'run' && entry.launcher ? 'run' : 'antigravity',
          }),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string };
        showToast(data.message ?? `Opened ${entry.name}`);
        return;
      } catch {
        // fallback to host openPath
      }
    }
    openUrlOrHost(entry.path, entry.name);
  };

  const handleAddPin = (e: React.FormEvent, volumeId: string) => {
    e.preventDefault();
    if (!pinName.trim() || !pinPath.trim()) return;
    setPinned((prev) => [
      ...prev,
      {
        id: `pin-${Date.now()}`,
        volumeId,
        name: pinName.trim(),
        path: pinPath.trim(),
        summary: 'Pinned shortcut',
      },
    ]);
    setPinName('');
    setPinPath('');
    setAddingPinFor(null);
    showToast('Pinned to volume.');
  };

  const cycleSurface = () => {
    const idx = SURFACES.findIndex((s) => s.id === surface);
    const next = SURFACES[(idx + 1) % SURFACES.length];
    setSurface(next.id);
    showToast(`Surface: ${next.label}`);
  };

  const cycleDisplay = () => {
    if (displays.length < 2) return;
    const idx = displays.findIndex((d) => d.id === shellState.selectedDisplayId);
    const next = displays[(idx + 1) % displays.length];
    localStorage.setItem('cham.preferredDisplay', next.id);
    sendHostMessage('setDisplay', { displayId: next.id });
    showToast(`Display: ${next.label}`);
  };

  const activeSurfaceObj = SURFACES.find((s) => s.id === surface) ?? SURFACES[0];
  const bgUrl = surface === 'windows' ? shellState.wallpaperUrl : activeSurfaceObj.texture;

  const sortEntries = (items: BookEntry[]): BookEntry[] => {
    const copy = [...items];
    if (sortMode === 'az') {
      return copy.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      );
    }
    return copy.sort((a, b) => {
      const aRec = Math.max(recentOpened[a.path.toLowerCase()] ?? 0, a.modifiedMs ?? 0);
      const bRec = Math.max(recentOpened[b.path.toLowerCase()] ?? 0, b.modifiedMs ?? 0);
      if (bRec !== aRec) return bRec - aRec;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  };

  const toggleSortMode = () => {
    playBrassClick();
    setSortMode((m) => (m === 'recent' ? 'az' : 'recent'));
    setSpreadByBook({});
  };

  const displayedVolumes: VolumeDef[] = q
    ? [
        {
          id: 'search-results',
          volNum: 'SR',
          title: `Search: "${searchQuery}"`,
          shortTitle: 'Search',
          color: '#2B303A',
          shelfRow: 0,
          items: searchResults,
        },
      ]
    : maximizedBookId
      ? volumes.filter((v) => v.id === maximizedBookId)
      : openBookIds
          .map((id) => volumes.find((v) => v.id === id))
          .filter((v): v is VolumeDef => Boolean(v));

  const tableCount = displayedVolumes.length;
  const itemsPerPage = tableCount >= 2 ? 4 : 6;

  const renderEntryCard = (entry: BookEntry, compactCard: boolean) => {
    const resolvedIcon = entry.iconUrl || faviconForPath(entry.path);
    return (
      <div key={entry.id} className={`pc-folio-card ${compactCard ? 'dense' : ''}`}>
        <button
          type="button"
          className="pc-folio-card-main"
          onClick={() => void openEntry(entry, 'default')}
          title={`${entry.name} — ${entry.summary}\n${entry.path}`}
        >
          <span className="pc-folio-icon">
            {resolvedIcon ? (
              <img src={resolvedIcon} alt="" loading="lazy" />
            ) : entry.isAntigravityProject ? (
              <Rocket size={16} />
            ) : entry.isFolder ? (
              <Folder size={16} />
            ) : (
              <AppWindow size={16} />
            )}
          </span>
        <span className="pc-folio-text">
          <span className="pc-folio-top-line">
            <span className="pc-folio-name">{entry.name}</span>
            {entry.meta && <span className="pc-folio-age">{entry.meta}</span>}
          </span>
          <span className="pc-folio-sub">{entry.summary}</span>
        </span>
      </button>

      <div className="pc-folio-card-btns">
        {entry.launcher && (
          <button
            type="button"
            className="pc-folio-act run"
            onClick={() => void openEntry(entry, 'run')}
            title="Run launcher"
            aria-label={`Run ${entry.name}`}
          >
            <Play size={11} />
          </button>
        )}
        {entry.isPinned ? (
          <button
            type="button"
            className="pc-folio-act"
            onClick={() => setPinned((prev) => prev.filter((p) => p.id !== entry.id))}
            title="Unpin"
            aria-label={`Unpin ${entry.name}`}
          >
            <Trash2 size={11} />
          </button>
        ) : (
          !/^https?:\/\//i.test(entry.path) && (
            <button
              type="button"
              className="pc-folio-act"
              onClick={() => sendHostMessage('revealInExplorer', { path: entry.path })}
              title="Reveal in Explorer"
              aria-label={`Reveal ${entry.name}`}
            >
              <FolderOpen size={11} />
            </button>
          )
        )}
      </div>
    </div>
    );
  };

  const shelfRows = [0, 1, 2, 3];

  return (
    <div
      className="pc-root"
      data-layout={effectiveLayout}
      style={bgUrl ? { backgroundImage: `url(${bgUrl})` } : undefined}
    >
      <div className="pc-scrim pc-scrim-photo" />
      {retroSpritesOn && <Retro2DMotionStage variant="desktop" />}

      {/* 1. Single Slim Top Header */}
      <header className="pc-header">
        <div className="pc-header-left">
          <div className="pc-brand">
            <span className="pc-led" aria-hidden="true" />
            <span className="pc-brand-title">STRATA LIBRARY</span>
          </div>
          {telemetry && (
            <div className="pc-telemetry" aria-label="System telemetry">
              <span>CPU {telemetry.cpuPercent}%</span>
              <span className="pc-dot">·</span>
              <span>RAM {telemetry.memoryPercent}%</span>
            </div>
          )}
          <div className="pc-mode-group" role="group" aria-label="Desk Modes">
            <button type="button" className="pc-mode-pill" onClick={() => applyDeskMode('work')}>
              Work
            </button>
            <button type="button" className="pc-mode-pill" onClick={() => applyDeskMode('study')}>
              Study
            </button>
            <button type="button" className="pc-mode-pill" onClick={() => applyDeskMode('gaming')}>
              Gaming
            </button>
          </div>
        </div>

        <div className="pc-search-wrap">
          <Search size={14} className="pc-search-icon" />
          <input
            ref={searchInputRef}
            type="text"
            className="pc-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Antigravity projects, study tools, apps..."
            aria-label="Search library"
          />
          <span className="pc-kbd">Ctrl K</span>
        </div>

        <div className="pc-header-right">
          <button
            type="button"
            className="pc-hbtn"
            onClick={cycleScreenLayout}
            title="Switch layout: Auto (Fold-aware), Single Screen (Cover), or Dual Screen (Unfolded Split)"
          >
            {effectiveLayout === 'dual' ? <Columns2 size={13} /> : <Smartphone size={13} />}
            <span>
              {screenLayout === 'auto'
                ? effectiveLayout === 'desktop'
                  ? 'Auto'
                  : `Auto (${effectiveLayout === 'single' ? '1x' : '2x'})`
                : screenLayout === 'single'
                  ? 'Single'
                  : 'Dual'}
            </span>
          </button>

          <div className="pc-scale-group" role="group" aria-label="UI Scale">
            <button
              type="button"
              className="pc-scale-btn"
              onClick={() => stepUiScale(-5)}
              title="Zoom out UI (-5%)"
              aria-label="Zoom out UI"
            >
              <Minus size={11} />
            </button>
            <button
              type="button"
              className="pc-scale-val"
              onClick={resetUiScale}
              title={`Tap to reset ${effectiveLayout} scale`}
            >
              {activeScale}%
            </button>
            <button
              type="button"
              className="pc-scale-btn"
              onClick={() => stepUiScale(5)}
              title="Zoom in UI (+5%)"
              aria-label="Zoom in UI"
            >
              <Plus size={11} />
            </button>
          </div>

          <button
            type="button"
            className={`pc-hbtn ${retroSpritesOn ? 'pc-hbtn-active' : ''}`}
            onClick={() => {
              playBrassClick();
              setRetroSpritesOn((prev) => {
                const next = !prev;
                try {
                  localStorage.setItem('cham.pc.retroSprites', next ? '1' : '0');
                } catch {
                  // ignore storage quota
                }
                return next;
              });
            }}
            title="Toggle 2D Retro Sprites (Sonic & Tails, Diddy & Dixie Kong, Knuckles)"
          >
            <Gamepad2 size={13} />
            <span>{retroSpritesOn ? 'Sprites: On' : 'Sprites: Off'}</span>
          </button>

          <button
            type="button"
            className="pc-hbtn"
            onClick={() => {
              playBrassClick();
              setHardwareOpen((o) => !o);
              setOllamaOpen(false);
              setVaultOpen(false);
            }}
            title="Hardware Bridge (Xbox Wake, Z Fold 6 ADB, go2rtc Cameras)"
          >
            <Cpu size={13} />
            <span>Hardware</span>
          </button>

          <button
            type="button"
            className="pc-hbtn"
            onClick={() => {
              playBrassClick();
              setOllamaOpen((o) => !o);
              setVaultOpen(false);
              setHardwareOpen(false);
            }}
            title="Local Ollama AI Intercom (:11434)"
          >
            <Sparkles size={13} />
            <span>Ollama</span>
          </button>

          <button
            type="button"
            className="pc-hbtn accent"
            onClick={() => void launchRomStudio()}
            title="Auto-start localhost:8086 & open 3D ROM Studio"
          >
            <Gamepad2 size={13} />
            <span>3D ROM Studio</span>
          </button>

          <button
            type="button"
            className="pc-hbtn danger"
            onClick={() => void killLocalhost([8086, 8888])}
            title="Kill 3D ROM Studio localhost (:8086 & :8888)"
            aria-label="Kill 3D ROM Studio localhost"
          >
            <Power size={13} />
            <span>Kill :8086</span>
          </button>

          <button
            type="button"
            className="pc-hbtn"
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? 'Mute book sounds' : 'Enable book sounds'}
            aria-label={soundEnabled ? 'Mute book sounds' : 'Enable book sounds'}
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>

          <button type="button" className="pc-hbtn" onClick={cycleSurface}>
            <Palette size={13} />
            <span>{activeSurfaceObj.label}</span>
          </button>

          {displays.length > 1 && (
            <button
              type="button"
              className="pc-hbtn"
              onClick={cycleDisplay}
              title="Switch Strata between Small Screen, 49-inch Ultrawide, or Span Both Displays"
            >
              <Monitor size={13} />
              <span>
                {shellState.selectedDisplayId === 'span'
                  ? 'Span Both'
                  : displays.find((d) => d.id === shellState.selectedDisplayId)?.isUltrawide
                    ? '49" Screen'
                    : 'Extend Screen'}
              </span>
            </button>
          )}

          <button
            type="button"
            className="pc-hbtn"
            onClick={() => sendHostMessage('toggleWindows')}
            title={`Hide overlay (${shellState.hotkey})`}
          >
            <Layers size={13} />
            <span>Win 11</span>
          </button>

          <div className="pc-clock">
            <span className="pc-clock-time">
              {now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
            <span className="pc-clock-date">
              {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>
      </header>

      {/* 2. Viewport-Locked 3-Column Stage: 3D Bookcase + Multi-Book Table + Right Rail */}
      <main className="pc-stage pc-stage-bookcase">
        {/* Left: 3D Wooden Bookcase */}
        <nav className="pc-bookcase" aria-label="3D Studio Bookcase">
          <div className="pc-bookcase-crown">
            <span className="pc-bookcase-title">
              <BookOpen size={13} /> BOOKCASE
            </span>
            <span className="pc-bookcase-slot">
              {openBookIds.length}/{MAX_OPEN_BOOKS} ON DESK
            </span>
          </div>

          <div className="pc-bookcase-body">
            {shelfRows.map((rowIdx) => {
              const rowVols = volumes.filter((v) => v.shelfRow === rowIdx);
              return (
                <div key={rowIdx} className={`pc-wood-shelf ${rowIdx === 3 ? 'gaming-shelf' : ''}`}>
                  {rowIdx === 3 && (
                    <div className="pc-shelf-plaque">GAMING SHELF</div>
                  )}
                  <div className="pc-shelf-recess">
                    {rowVols.map((vol) => {
                      const isOnDesk = openBookIds.includes(vol.id);
                      return (
                        <button
                          key={vol.id}
                          type="button"
                          className={`pc-3d-book ${isOnDesk ? 'on-desk' : ''}`}
                          style={{ '--book-color': vol.color } as React.CSSProperties}
                          onClick={() => toggleBookOnTable(vol.id)}
                          title={`${vol.title} (${vol.items.length} items) — Click to ${isOnDesk ? 'return to shelf' : 'grab onto desk'}`}
                        >
                          <span className="pc-3d-top-pages" aria-hidden="true" />
                          <span className="pc-3d-spine-face">
                            <span className="pc-3d-gilt" aria-hidden="true" />
                            <span className="pc-3d-vol">VOL {vol.volNum}</span>
                            <span className="pc-3d-title">{vol.shortTitle}</span>
                            <span className="pc-3d-count">{vol.items.length}</span>
                            {isOnDesk && <span className="pc-3d-desk-dot" title="Open on table" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pc-wood-plank" aria-hidden="true" />
                </div>
              );
            })}
          </div>

          <div className="pc-bookcase-foot">
            <button
              type="button"
              className="pc-mini-btn"
              onClick={() => {
                void fetchLocalProjects();
                showToast('Refreshed Antigravity projects');
              }}
            >
              <RefreshCw size={11} /> Sync Projects
            </button>
          </div>
        </nav>

        {/* Center: Multi-Book Studio Tabletop (1 to 3 books open, auto-scaled!) */}
        <section
          className={`pc-table-zone books-${booksMinimized ? 0 : tableCount} ${maximizedBookId ? 'is-max' : ''}`}
          aria-label="Studio Tabletop"
        >
          {booksMinimized || tableCount === 0 ? (
            <div className="pc-cleared-table">
              {/* Back of the Table: Bills Due Folder + Daily Study Flashcard */}
              <div className="pc-cleared-top-row">
                <BillsFolderWidget onOpenUrl={(url, label) => openUrlOrHost(url, label)} />
                <StudyCardWidget
                  onCopy={(text, label) => {
                    navigator.clipboard?.writeText(text).catch(() => {});
                    showToast(`Copied ${label}.`);
                  }}
                />
              </div>

              {/* 1U Localhost Rack Strip */}
              <LocalhostRackWidget
                onOpenUrl={(url, label) => openUrlOrHost(url, label)}
                onKillPort={async (port) => {
                  await killLocalhost([port]);
                }}
              />

              <div className="pc-tabletop-tray" aria-label="Exposed Studio Tabletop Controls">
              <div className="pc-tabletop-actions">
                <button
                  type="button"
                  className="pc-hbtn accent"
                  onClick={() => void launchRomStudio()}
                >
                  <Gamepad2 size={12} /> 3D ROM Studio
                </button>
                <button
                  type="button"
                  className="pc-hbtn danger"
                  onClick={() => void killLocalhost([8086, 8888, 5173, 3000])}
                  title="Stop local dev servers (:8086, :8888, :5173, :3000)"
                >
                  <Power size={12} /> Kill Localhost
                </button>
                {displays.length > 1 && (
                  <button
                    type="button"
                    className="pc-hbtn"
                    onClick={() => {
                      playBrassClick();
                      cycleDisplay();
                    }}
                  >
                    <Monitor size={12} /> Switch / Extend Screen
                  </button>
                )}
                <button
                  type="button"
                  className="pc-hbtn"
                  onClick={() => {
                    playBrassClick();
                    sendHostMessage('systemAction', { action: 'terminal' });
                  }}
                >
                  <Terminal size={12} /> Terminal
                </button>
                <button
                  type="button"
                  className="pc-hbtn"
                  onClick={() => {
                    playBrassClick();
                    sendHostMessage('systemAction', { action: 'explorer' });
                  }}
                >
                  <FolderOpen size={12} /> Explorer
                </button>
                <button
                  type="button"
                  className="pc-hbtn"
                  onClick={() => {
                    playBrassClick();
                    sendHostMessage('systemAction', { action: 'lock' });
                  }}
                >
                  Lock PC
                </button>
              </div>

              {openBookIds.length > 0 ? (
                <div className="pc-tabletop-restore">
                  {openBookIds.map((id) => {
                    const vol = volumes.find((v) => v.id === id);
                    if (!vol) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        className="pc-closed-pill"
                        style={{ '--cover-color': vol.color } as React.CSSProperties}
                        onClick={() => {
                          playPageFlip();
                          setBooksMinimized(false);
                        }}
                      >
                        <BookOpen size={12} />
                        <span>{vol.title}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="pc-table-hint">
                  Table clear — Bills Due folder is at the back of the desk, or grab any book from the shelf.
                </span>
              )}
              </div>
            </div>
          ) : (
            displayedVolumes.map((vol) => {
              const sortedItems = sortEntries(vol.items);
              const perSpread = itemsPerPage * 2;
              const totalSpreads = Math.max(1, Math.ceil(sortedItems.length / perSpread));
              const curSpread = Math.min(spreadByBook[vol.id] ?? 0, totalSpreads - 1);
              const slice = sortedItems.slice(curSpread * perSpread, (curSpread + 1) * perSpread);
              const leftItems = slice.slice(0, itemsPerPage);
              const rightItems = slice.slice(itemsPerPage, perSpread);
              const isMax = maximizedBookId === vol.id;
              const isSingleCompact = tableCount === 1 && !isMax;

              return (
                <article
                  key={vol.id}
                  className={`pc-book-shell ${isMax ? 'mode-maximized' : isSingleCompact ? 'mode-compact' : 'mode-multi'}`}
                  style={
                    {
                      '--cover-color': vol.color,
                      '--book-scale': `${bookScale}%`,
                    } as React.CSSProperties
                  }
                >
                  <span className="pc-book-ribbon" aria-hidden="true" />
                  {turningByBook[vol.id] && (
                    <span
                      key={`${vol.id}-${curSpread}-${turningByBook[vol.id]}`}
                      className={`turning-leaf ${turningByBook[vol.id]}`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="pc-book-spread">
                    {/* Left Page */}
                    <div className="pc-book-page left">
                      <div className="pc-page-head">
                        <div className="pc-page-heading">
                          <span className="pc-page-vol">VOL {vol.volNum}</span>
                          <h2 className="pc-page-title">{vol.title}</h2>
                        </div>
                        <div className="pc-page-head-right">
                          <button
                            type="button"
                            className="pc-sort-btn"
                            onClick={toggleSortMode}
                            title={`Currently sorted by ${sortMode === 'recent' ? 'Recents' : 'A–Z'} — click to switch`}
                          >
                            {sortMode === 'recent' ? 'Recent' : 'A–Z'}
                          </button>
                          <span className="pc-page-meta">{sortedItems.length}</span>
                        </div>
                      </div>

                      <div className="pc-page-list">
                        {leftItems.length === 0 ? (
                          <div className="pc-folio-empty">No items in this volume yet.</div>
                        ) : (
                          leftItems.map((entry) => renderEntryCard(entry, tableCount >= 2))
                        )}
                      </div>

                      <div className="pc-page-foot">
                        <button
                          type="button"
                          className="pc-page-nav"
                          disabled={curSpread <= 0}
                          onClick={() => turnBookPage(vol.id, 'prev', totalSpreads)}
                        >
                          <ChevronLeft size={12} /> Prev
                        </button>
                        <span className="pc-page-num">p. {curSpread * 2 + 1}</span>
                      </div>
                    </div>

                    <div className="pc-book-gutter" aria-hidden="true" />

                    {/* Right Page */}
                    <div className="pc-book-page right">
                      <div className="pc-page-head">
                        <div className="pc-book-size-controls">
                          {isSingleCompact && (
                            <>
                              <button
                                type="button"
                                className="pc-page-icon-btn"
                                onClick={() => setBookScale((s) => Math.max(60, s - 8))}
                                title="Shrink book"
                              >
                                <Minus size={11} />
                              </button>
                              <span className="pc-size-readout">{bookScale}%</span>
                              <button
                                type="button"
                                className="pc-page-icon-btn"
                                onClick={() => setBookScale((s) => Math.min(100, s + 8))}
                                title="Enlarge book"
                              >
                                <Plus size={11} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="pc-page-icon-btn"
                            onClick={() => setMaximizedBookId(isMax ? null : vol.id)}
                            title={isMax ? 'Restore size' : 'Maximize book'}
                          >
                            {isMax ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
                          </button>
                          <button
                            type="button"
                            className="pc-page-icon-btn"
                            onClick={() => setBooksMinimized(true)}
                            title="Minimize desk books"
                          >
                            _
                          </button>
                          {vol.id !== 'search-results' && (
                            <button
                              type="button"
                              className="pc-page-icon-btn"
                              onClick={() => closeBookToShelf(vol.id)}
                              title="Put book back on bookcase"
                            >
                              <X size={11} />
                            </button>
                          )}
                        </div>

                        {vol.id !== 'search-results' && (
                          <button
                            type="button"
                            className="pc-page-pin-btn"
                            onClick={() =>
                              setAddingPinFor((cur) => (cur === vol.id ? null : vol.id))
                            }
                          >
                            <Plus size={11} /> Pin
                          </button>
                        )}
                      </div>

                      {addingPinFor === vol.id && (
                        <form
                          className="pc-folio-pin-form"
                          onSubmit={(e) => handleAddPin(e, vol.id)}
                        >
                          <input
                            className="pc-folio-input"
                            placeholder="Label"
                            value={pinName}
                            onChange={(e) => setPinName(e.target.value)}
                          />
                          <input
                            className="pc-folio-input"
                            placeholder="Path or https://..."
                            value={pinPath}
                            onChange={(e) => setPinPath(e.target.value)}
                          />
                          <button type="submit" className="pc-btn-gold">
                            Save
                          </button>
                        </form>
                      )}

                      <div className="pc-page-list">
                        {rightItems.length === 0 ? (
                          <div className="pc-folio-empty">
                            {leftItems.length > 0 ? 'End of spread.' : ''}
                          </div>
                        ) : (
                          rightItems.map((entry) => renderEntryCard(entry, tableCount >= 2))
                        )}
                      </div>

                      <div className="pc-page-foot">
                        <span className="pc-page-num">
                          p. {curSpread * 2 + 2} · {curSpread + 1}/{totalSpreads}
                        </span>
                        <button
                          type="button"
                          className="pc-page-nav"
                          disabled={curSpread >= totalSpreads - 1}
                          onClick={() => turnBookPage(vol.id, 'next', totalSpreads)}
                        >
                          Next <ChevronRight size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Right Side Rail: Cameras, Weather, Media, Desk Pad */}
        <aside className="pc-rail" aria-label="Widgets Rail">
          <div className="pc-rail-card pc-cam-wrap">
            <CameraWidget
              compact
              isAndroid={isAndroidApp()}
              onLaunchCamera={(feed: CameraFeed) => openUrlOrHost(feed.webUrl, feed.name)}
              onSmartHomeAction={() => openUrlOrHost('https://home.google.com', 'Google Home')}
            />
          </div>

          <div className="pc-rail-card pc-gmon-card">
            <GamingMonitorWidget
              onLaunchUrl={(url, label) => openUrlOrHost(url, label)}
              onRunLocalFile={(_filePath, _label) => {
                void launchRomStudio();
              }}
            />
          </div>

          <div className="pc-rail-card pc-tv-card">
            <MiniTvWidget
              onOpenChannel={(url, name) => openUrlOrHost(url, name)}
            />
          </div>

          <div className="pc-pad">
            <div className="pc-pad-head">
              <span className="pc-pad-title">
                <StickyNote size={12} /> DESK PAD
              </span>
              <button
                type="button"
                className="pc-pad-copy"
                onClick={() => {
                  navigator.clipboard?.writeText(deskNote).catch(() => {});
                  showToast('Copied note.');
                }}
              >
                <Copy size={11} /> Copy
              </button>
            </div>
            <textarea
              className="pc-pad-area"
              value={deskNote}
              onChange={(e) => setDeskNote(e.target.value)}
              placeholder="Quick scratchpad..."
            />
          </div>
        </aside>
      </main>

      {/* 3. Non-Overlapping Bottom Dock */}
      <footer className="pc-dock" aria-label="Windows Dock">
        <div className="pc-dock-tools">
          <button
            type="button"
            className="pc-dock-btn"
            onClick={() => {
              const laptop =
                displays
                  .filter((d) => d.id !== 'span' && d.width > 0)
                  .sort((a, b) => a.width - b.width)[0] ?? displays.find((d) => d.isPrimary);
              const targetId = laptop?.id ?? '\\\\.\\DISPLAY1';
              localStorage.setItem('cham.preferredDisplay', targetId);
              sendHostMessage('setDisplay', { displayId: targetId });
              showToast('Reverted to Laptop Screen');
            }}
            title="Revert Strata to Laptop Screen (Esc)"
          >
            <Monitor size={15} />
            <span>Laptop (Esc)</span>
          </button>
          <button
            type="button"
            className="pc-dock-btn"
            onClick={() => sendHostMessage('toggleWindows')}
          >
            <Layers size={15} />
            <span>Win Front</span>
          </button>
          <button
            type="button"
            className="pc-dock-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'explorer' })}
          >
            <FolderOpen size={15} />
            <span>Files</span>
          </button>
          <button
            type="button"
            className="pc-dock-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'terminal' })}
          >
            <Terminal size={15} />
            <span>Terminal</span>
          </button>
          <button
            type="button"
            className="pc-dock-btn"
            onClick={() => {
              playBrassClick();
              setVaultOpen((o) => !o);
              setOllamaOpen(false);
            }}
            title="Quick Clipboard & Command Vault"
          >
            <Copy size={15} />
            <span>Vault</span>
          </button>
          <button
            type="button"
            className="pc-dock-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'settings' })}
          >
            <Settings size={15} />
            <span>Settings</span>
          </button>
        </div>

        <span className="pc-dock-sep" aria-hidden="true" />

        <div className="pc-dock-windows">
          {openWindows.length === 0 ? (
            <span className="pc-dock-empty">No other open windows</span>
          ) : (
            openWindows.slice(0, 12).map((win) => (
              <button
                key={win.hwnd}
                type="button"
                className={`pc-win-pill ${win.isActive ? 'active' : ''}`}
                onClick={() => sendHostMessage('focusWindow', { hwnd: win.hwnd })}
                onAuxClick={(e) => {
                  if (e.button === 1) sendHostMessage('closeWindow', { hwnd: win.hwnd });
                }}
                title={`${win.title} — Click to focus, middle-click to close`}
              >
                {win.iconUrl ? (
                  <img src={win.iconUrl} alt="" className="pc-win-icon" />
                ) : (
                  <AppWindow size={14} />
                )}
                <span className="pc-win-name">{win.processName}</span>
                <span className={`pc-win-led ${win.isMinimized ? 'dim' : 'lit'}`} />
              </button>
            ))
          )}
        </div>

        <span className="pc-dock-sep" aria-hidden="true" />

        {/* Tactile Analog Audio & Media Hardware Strip */}
        <div className="pc-audio-strip" role="group" aria-label="Audio and Media Controls">
          <button
            type="button"
            className="pc-audio-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'media-prev' })}
            title="Previous Track"
            aria-label="Previous Track"
          >
            <SkipBack size={13} />
          </button>
          <button
            type="button"
            className="pc-audio-btn play"
            onClick={() => sendHostMessage('systemAction', { action: 'media-play-pause' })}
            title="Play / Pause"
            aria-label="Play or Pause"
          >
            <Play size={13} />
          </button>
          <button
            type="button"
            className="pc-audio-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'media-next' })}
            title="Next Track"
            aria-label="Next Track"
          >
            <SkipForward size={13} />
          </button>
          <span className="pc-audio-div" aria-hidden="true" />
          <button
            type="button"
            className="pc-audio-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'volume-down' })}
            title="Volume Down"
            aria-label="Volume Down"
          >
            <Volume1 size={13} />
          </button>
          <button
            type="button"
            className="pc-audio-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'volume-mute' })}
            title="Mute / Unmute"
            aria-label="Mute or Unmute"
          >
            <VolumeX size={13} />
          </button>
          <button
            type="button"
            className="pc-audio-btn"
            onClick={() => sendHostMessage('systemAction', { action: 'volume-up' })}
            title="Volume Up"
            aria-label="Volume Up"
          >
            <Volume2 size={13} />
          </button>
        </div>
      </footer>

      {hardwareOpen && (
        <HardwareBridgeModal
          onClose={() => setHardwareOpen(false)}
          onToast={showToast}
        />
      )}

      {ollamaOpen && (
        <OllamaIntercomModal
          onClose={() => setOllamaOpen(false)}
          onCopy={(text, label) => {
            navigator.clipboard?.writeText(text).catch(() => {});
            showToast(`Copied ${label}.`);
          }}
        />
      )}

      {vaultOpen && (
        <CommandVaultModal
          onClose={() => setVaultOpen(false)}
          onCopy={(text, label) => {
            navigator.clipboard?.writeText(text).catch(() => {});
            showToast(`Copied ${label}.`);
          }}
        />
      )}

      {toast && (
        <div className="pc-toast" role="status">
          <RefreshCw size={12} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
