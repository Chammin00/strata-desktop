import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Folder,
  Gamepad2,
  Globe,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  MessageSquare,
  Mic,
  Monitor,
  Palette,
  PenTool,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Pin,
  PinOff,
  Plus,
  Power,
  RefreshCw,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  StickyNote,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { isNativeHost, sendHostMessage, subscribeHostMessages } from './bridge';
import { hapticPageFlip, hapticSwitch, hapticTick, setHapticsEnabled } from './utils/haptics';
import {
  DEFAULT_FEATURE_FLAGS,
  OptionsServicesModal,
  type FeatureFlags,
} from './components/OptionsServicesModal';
import { AiCameraModal } from './components/AiCameraModal';
import { AiDeskModal } from './components/AiDeskModal';
import { AiKioskModal, type MeshDeviceNode } from './components/AiKioskModal';
import { AnalogConsole } from './components/AnalogConsole';
import { AudioCaptionModal } from './components/AudioCaptionModal';
import {
  AutomationsModal,
  type AppLaunchSize,
  type CustomMacroDef,
} from './components/AutomationsModal';
import { BinderDeck, type CardEntry, type DeckLayoutMode } from './components/BinderDeck';
import { BookEditorModal } from './components/BookEditorModal';
import { BookReaderTutorModal } from './components/BookReaderTutorModal';
import { CameraWidget, type CameraFeed } from './components/CameraWidget';
import { CreatorDeskModal, type IncomingVideoClip } from './components/CreatorDeskModal';
import { CustomizerModal } from './components/CustomizerModal';
import { Desk3DStage, type DeskHubId } from './components/Desk3DStage';
import {
  DeskCompanion,
  type ChamBotIncoming,
  type ChamBotIncomingImage,
} from './components/DeskCompanion';
import { DeskDiceWheelModal } from './components/DeskDiceWheelModal';
import { DeskNotepad } from './components/DeskNotepad';
import { DeskRadio } from './components/DeskRadio';
import { DeskUtilities } from './components/DeskUtilities';
import { DeskXbox, loadXboxWakeConfig } from './components/DeskXbox';
import { DrivingDeckModal } from './components/DrivingDeckModal';
import { binderIconName, ExquisiteIcon } from './components/ExquisiteIcons';
import { FlagshipBar } from './components/FlagshipBar';
import { FlexStreamDeck } from './components/FlexStreamDeck';
import { HyperControlCenter } from './components/HyperControlCenter';
import { InterpreterModal } from './components/InterpreterModal';
import { MiniDeskTv } from './components/MiniDeskTv';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import {
  ParkingExpenseModal,
  type ExpenseEntry,
  type ParkingPinData,
} from './components/ParkingExpenseModal';
import { PcBridgeModal } from './components/PcBridgeModal';
import { QrShareModal } from './components/QrShareModal';
import { SecretVaultModal } from './components/SecretVaultModal';
import { SigilPadModal, type SigilId } from './components/SigilPadModal';
import { MobilePagerShell } from './components/MobilePagerShell';
import { SketchPadModal } from './components/SketchPadModal';
import { SmartSidebar } from './components/SmartSidebar';
import { SmartWidgetStack, type PredictedAppItem } from './components/SmartWidgetStack';
import { PersonalWidgetDeck } from './components/PersonalWidgetDeck';
import { StudioDesk } from './components/StudioDesk';
import { StudyQuizModal } from './components/StudyQuizModal';
import { VoiceAiModal } from './components/VoiceAiModal';
import { WeatherWidget } from './components/WeatherWidget';
import { extractMaterialYouAccent } from './utils/materialYou';
import { playBrassClick } from './utils/soundFx';
import type {
  AutomationsConfig,
  BackdropPreset,
  DesktopItem,
  FeaturedItem,
  NotificationSnapshot,
  OpenWindow,
  PageTheme,
  QuickFolder,
  RecentCommsState,
  ShellState,
  StartMenuApp,
  SystemTelemetry,
  ThemeConfig,
} from './types';

interface WorkspaceDef {
  id: string;
  name: string;
  code: string;
  spineColor: string;
  items: CardEntry[];
  pageTheme?: PageTheme;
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
  item: CardEntry;
  source: 'cham' | 'windows-desktop';
}

const WORKSPACES_KEY = 'cham.workspaces.v1';
const LEGACY_WORKSPACES_KEY = 'strata.workspaces.v3';
const USAGE_STORAGE_KEY = 'cham.usageCounts.v1';
const LEGACY_USAGE_KEY = 'strata.usageCounts.v1';
const NOTES_STORAGE_KEY = 'cham.scratchpad.v1';
const LEGACY_NOTES_KEY = 'strata.scratchpad.v1';
const BACKDROP_STORAGE_KEY = 'cham.backdrop.v3';
const THEME_STORAGE_KEY = 'cham.theme.v2';
const SEEDED_FEATURED_KEY = 'cham.seededFeatured.v8';

const DEFAULT_THEME: ThemeConfig = {
  brandTitle: 'CHAM GUI',
  accent: 'brass',
  cardStock: 'cream',
  deskMat: 'charcoal',
  clock24h: false,
  compactDock: true,
};

const SURFACE_OPTIONS: Array<{ id: BackdropPreset; label: string }> = [
  { id: 'walnut', label: 'Walnut' },
  { id: 'mahogany', label: 'Mahogany' },
  { id: 'marble', label: 'Black Marble' },
  { id: 'gunmetal', label: 'Gunmetal' },
  { id: 'cutting-mat', label: 'Cutting Mat' },
  { id: 'carbon', label: 'Carbon' },
  { id: 'windows', label: 'Win11' },
];

const PAGE_THEMES_STORAGE_KEY = 'cham.pageThemes.v2';
const SCREEN_MODE_STORAGE_KEY = 'cham.screenMode.v1';
const SECONDARY_BINDER_STORAGE_KEY = 'cham.secondaryBinder.v1';
const DESK_ROOM_STORAGE_KEY = 'cham.deskRoomMode.v2';

const DEFAULT_PAGE_THEMES: Record<string, PageTheme> = {
  emulators: {
    backdrop: 'walnut',
    accent: 'cobalt',
    cardStock: 'cream',
    deskMat: 'charcoal',
  },
  studio: {
    backdrop: 'walnut',
    accent: 'crimson',
    cardStock: 'cream',
    deskMat: 'charcoal',
  },
  ai: {
    backdrop: 'cutting-mat',
    accent: 'emerald',
    cardStock: 'cream',
    deskMat: 'slate',
  },
  creator: {
    backdrop: 'walnut',
    accent: 'brass',
    cardStock: 'cream',
    deskMat: 'espresso',
  },
  certs: {
    backdrop: 'mahogany',
    accent: 'titanium',
    cardStock: 'cream',
    deskMat: 'charcoal',
  },
  'samsung-pro': {
    backdrop: 'marble',
    accent: 'cobalt',
    cardStock: 'cream',
    deskMat: 'slate',
  },
  google: {
    backdrop: 'walnut',
    accent: 'cobalt',
    cardStock: 'cream',
    deskMat: 'charcoal',
  },
  'cham-manual': {
    backdrop: 'mahogany',
    accent: 'brass',
    cardStock: 'cream',
    deskMat: 'espresso',
  },
  windows: {
    backdrop: 'walnut',
    accent: 'brass',
    cardStock: 'cream',
    deskMat: 'charcoal',
  },
};

const ANTIGRAVITY_FAV_CARD: CardEntry = {
  id: 'fav-antigravity',
  name: '★ Antigravity',
  path: 'action://antigravity',
  kind: 'app',
  category: '★ Fav App',
  iconUrl: 'https://www.google.com/s2/favicons?domain=deepmind.google&sz=128',
};

const GOOGLE_SUITE_ITEMS: CardEntry[] = [
  ANTIGRAVITY_FAV_CARD,
  { id: 'g-gemini', name: 'Gemini AI', path: 'action://google-gemini', kind: 'app', category: 'Google AI', iconUrl: 'https://www.google.com/s2/favicons?domain=gemini.google.com&sz=128' },
  { id: 'g-aistudio', name: 'Google AI Studio', path: 'action://google-aistudio', kind: 'app', category: 'Google AI', iconUrl: 'https://www.google.com/s2/favicons?domain=aistudio.google.com&sz=128' },
  { id: 'g-notebooklm', name: 'NotebookLM', path: 'action://google-notebooklm', kind: 'app', category: 'Google AI', iconUrl: 'https://www.google.com/s2/favicons?domain=notebooklm.google.com&sz=128' },
  { id: 'g-gmail', name: 'Gmail', path: 'action://google-gmail', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=mail.google.com&sz=128' },
  { id: 'g-drive', name: 'Google Drive', path: 'action://google-drive', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=drive.google.com&sz=128' },
  { id: 'g-docs', name: 'Google Docs', path: 'action://google-docs', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=docs.google.com&sz=128' },
  { id: 'g-sheets', name: 'Google Sheets', path: 'action://google-sheets', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=sheets.google.com&sz=128' },
  { id: 'g-slides', name: 'Google Slides', path: 'action://google-slides', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=slides.google.com&sz=128' },
  { id: 'g-calendar', name: 'Google Calendar', path: 'action://google-calendar', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=calendar.google.com&sz=128' },
  { id: 'g-maps', name: 'Google Maps', path: 'action://google-maps', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=maps.google.com&sz=128' },
  { id: 'g-photos', name: 'Google Photos', path: 'action://google-photos', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=photos.google.com&sz=128' },
  { id: 'g-keep', name: 'Google Keep', path: 'action://google-keep', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=keep.google.com&sz=128' },
  { id: 'g-meet', name: 'Google Meet', path: 'action://google-meet', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=meet.google.com&sz=128' },
  { id: 'g-chrome', name: 'Google Chrome', path: 'action://google-chrome', kind: 'app', category: 'Google Suite', iconUrl: 'https://www.google.com/s2/favicons?domain=chrome.google.com&sz=128' },
  { id: 'g-contacts', name: 'Google Contacts', path: 'action://google-contacts', kind: 'app', category: 'Comms', iconUrl: 'https://www.google.com/s2/favicons?domain=contacts.google.com&sz=128' },
  { id: 'g-messages', name: 'Google Messages', path: 'action://google-messages', kind: 'app', category: 'Comms', iconUrl: 'https://www.google.com/s2/favicons?domain=messages.google.com&sz=128' },
  { id: 'g-youtube', name: 'YouTube', path: 'action://google-youtube', kind: 'app', category: 'Media', iconUrl: 'https://www.google.com/s2/favicons?domain=youtube.com&sz=128' },
  { id: 'g-ytmusic', name: 'YouTube Music', path: 'action://music-ytmusic', kind: 'app', category: 'Media', iconUrl: 'https://www.google.com/s2/favicons?domain=music.youtube.com&sz=128' },
  { id: 'g-home', name: 'Google Home', path: 'action://google-home', kind: 'app', category: 'Smart Home', iconUrl: 'https://www.google.com/s2/favicons?domain=home.google.com&sz=128' },
  { id: 'g-translate', name: 'Google Translate', path: 'action://google-translate', kind: 'app', category: 'Tools', iconUrl: 'https://www.google.com/s2/favicons?domain=translate.google.com&sz=128' },
  { id: 'g-play', name: 'Google Play', path: 'action://google-play', kind: 'app', category: 'Store', iconUrl: 'https://www.google.com/s2/favicons?domain=play.google.com&sz=128' },
  { id: 'g-voice', name: 'Google Voice', path: 'action://google-voice', kind: 'app', category: 'Comms', iconUrl: 'https://www.google.com/s2/favicons?domain=voice.google.com&sz=128' },
  { id: 'g-news', name: 'Google News', path: 'action://google-news', kind: 'app', category: 'Media', iconUrl: 'https://www.google.com/s2/favicons?domain=news.google.com&sz=128' },
];

const DEFAULT_RECENT_COMMS: RecentCommsState = {
  calls: [
    { id: 'demo-c1', name: 'Mom', number: '', direction: 'incoming', time: '14m ago' },
    { id: 'demo-c2', name: 'Studio Crew', number: '', direction: 'outgoing', time: '2h ago' },
    { id: 'demo-c3', name: 'Alex (Xbox)', number: '', direction: 'missed', time: 'Yesterday' },
  ],
  messages: [
    { id: 'demo-m1', sender: 'Mom', address: '', preview: 'Are you coming over for dinner tonight?', time: '9m ago' },
    { id: 'demo-m2', sender: 'Alex (Xbox)', address: '', preview: 'Squad hopping on in 15 mins — ready?', time: '42m ago' },
    { id: 'demo-m3', sender: 'Google Security', address: '', preview: 'Z Fold 6 signed in to Cham GUI sync.', time: '3h ago' },
  ],
  hasCallPermission: false,
  hasSmsPermission: false,
};

const SAMSUNG_HYPEROS_ITEMS: CardEntry[] = [
  { id: 'act-interp', name: 'Dual-Screen Interpreter', path: 'action://samsung-interpreter', kind: 'app', category: 'Samsung AI' },
  { id: 'act-dex', name: 'Samsung DeX', path: 'action://samsung-dex', kind: 'app', category: 'Samsung Pro' },
  { id: 'act-link', name: 'Link to Windows PC', path: 'action://samsung-link-windows', kind: 'app', category: 'Samsung Pro' },
  { id: 'act-cast', name: 'Smart View Cast', path: 'action://samsung-smart-view', kind: 'app', category: 'Samsung Pro' },
  { id: 'act-labs', name: 'Fold Labs / Good Lock', path: 'action://samsung-labs', kind: 'app', category: 'Samsung Pro' },
  { id: 'act-routines', name: 'Modes & Routines', path: 'action://samsung-routines', kind: 'app', category: 'Automation' },
  { id: 'act-dolby', name: 'Dolby Atmos & EQ', path: 'action://samsung-dolby', kind: 'app', category: 'Samsung Audio' },
  { id: 'act-vault', name: 'Knox Secure Vault', path: 'action://samsung-secure-folder', kind: 'app', category: 'Security' },
  { id: 'act-batt', name: 'Battery Care (80% Cap)', path: 'action://samsung-battery-protect', kind: 'app', category: 'Samsung Pro' },
  { id: 'act-raw', name: 'Expert RAW Camera', path: 'action://camera-raw', kind: 'app', category: 'Camera Pro' },
  { id: 'act-game', name: 'Game Mode Macro', path: 'action://game-mode', kind: 'app', category: 'HyperOS Macro' },
  { id: 'act-roomba', name: 'Roomba Auto-Clean', path: 'action://roomba-cleanup', kind: 'app', category: 'Automation' },
  { id: 'act-morning', name: 'Morning Brief Macro', path: 'action://macro-morning', kind: 'app', category: 'Automation' },
  { id: 'act-focus', name: 'Study Focus Macro', path: 'action://macro-focus', kind: 'app', category: 'Automation' },
  { id: 'act-movie', name: 'Movie Night Macro', path: 'action://macro-movie', kind: 'app', category: 'Automation' },
  { id: 'act-torch', name: 'Flashlight Toggle', path: 'action://toggle-torch', kind: 'app', category: 'Hardware' },
  { id: 'act-voice', name: 'Gemini Voice AI', path: 'action://voice-assistant', kind: 'app', category: 'AI Action' },
  { id: 'act-timer5', name: '5-Min Quick Timer', path: 'action://quick-timer-5', kind: 'app', category: 'Clock' },
];

const BINDER_META: Record<string, { code: string; spineColor: string; name: string }> = {
  ai: { code: 'VOL 01', spineColor: '#235D45', name: 'AI & Agents' },
  google: { code: 'VOL 02', spineColor: '#1A73E8', name: 'Google Suite' },
  emulators: { code: 'VOL 03', spineColor: '#5A3A7E', name: 'Emulators & Xbox' },
  studio: { code: 'VOL 04', spineColor: '#2A4E85', name: '3D & Studios' },
  creator: { code: 'VOL 05', spineColor: '#8A5622', name: 'Media & Life' },
  certs: { code: 'VOL 06', spineColor: '#7A323E', name: 'Certs & Labs' },
  'samsung-pro': { code: 'VOL 07', spineColor: '#1B5E78', name: 'Samsung & Auto' },
  'cham-manual': { code: 'VOL 08', spineColor: '#9A6B22', name: 'Cham Manual' },
};

const CORE_BOOK_ORDER = ['ai', 'google', 'emulators', 'studio', 'creator', 'certs', 'samsung-pro', 'cham-manual'];

const ORGANIZED_BOOK_SEEDS: Record<string, CardEntry[]> = {
  ai: [
    ANTIGRAVITY_FAV_CARD,
    { id: 'ai-gemini', name: 'Gemini AI', path: 'action://google-gemini', kind: 'app', category: 'Google AI', iconUrl: 'https://www.google.com/s2/favicons?domain=gemini.google.com&sz=128' },
    { id: 'ai-studio', name: 'Google AI Studio', path: 'action://google-aistudio', kind: 'app', category: 'Google AI', iconUrl: 'https://www.google.com/s2/favicons?domain=aistudio.google.com&sz=128' },
    { id: 'ai-notebooklm', name: 'NotebookLM', path: 'action://google-notebooklm', kind: 'app', category: 'Research AI', iconUrl: 'https://www.google.com/s2/favicons?domain=notebooklm.google.com&sz=128' },
    { id: 'ai-ollama', name: 'Ollama Studio', path: 'https://github.com/Chammin00/ollama-studio', kind: 'web', category: 'Local AI', iconUrl: 'https://www.google.com/s2/favicons?domain=ollama.com&sz=128' },
    { id: 'ai-firewall', name: 'AI Defense Firewall', path: 'https://github.com/Chammin00/ai-defense-firewall', kind: 'web', category: 'Security AI', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
    { id: 'ai-agent365', name: 'Agent 365 Copilot', path: 'https://github.com/Chammin00/agent-365', kind: 'web', category: 'Agents', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
    { id: 'ai-perplexity', name: 'Perplexity AI', path: 'https://www.perplexity.ai', kind: 'web', category: 'Search AI', iconUrl: 'https://www.google.com/s2/favicons?domain=perplexity.ai&sz=128' },
  ],
  google: GOOGLE_SUITE_ITEMS,
  emulators: [
    { id: 'emu-xbox', name: 'Xbox App', path: 'action://xbox-app', kind: 'app', category: 'Xbox', iconUrl: 'https://www.google.com/s2/favicons?domain=xbox.com&sz=128' },
    { id: 'emu-xcloud', name: 'Xbox Cloud Gaming', path: 'action://xbox-cloud', kind: 'app', category: 'Xbox Cloud', iconUrl: 'https://www.google.com/s2/favicons?domain=xbox.com&sz=128' },
    { id: 'emu-rom3d', name: '3D ROM Studio', path: 'action://rom-studio', kind: 'app', category: 'ROM Studio' },
    { id: 'emu-xgui', name: 'Xbox Game GUI', path: 'action://xbox-game-gui', kind: 'app', category: 'Game Library' },
    { id: 'emu-gamepass', name: 'Xbox Game Pass', path: 'https://www.xbox.com/xbox-game-pass', kind: 'web', category: 'Xbox', iconUrl: 'https://www.google.com/s2/favicons?domain=xbox.com&sz=128' },
    { id: 'emu-remote', name: 'Xbox Remote Play', path: 'https://www.xbox.com/consoles/remote-play', kind: 'web', category: 'Xbox', iconUrl: 'https://www.google.com/s2/favicons?domain=xbox.com&sz=128' },
    { id: 'emu-gamemode', name: 'Game Mode Boost', path: 'action://game-mode', kind: 'app', category: 'Performance' },
  ],
  studio: [
    { id: 'st-github', name: 'My GitHub (Chammin00)', path: 'https://github.com/Chammin00', kind: 'web', category: 'Code', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
    { id: 'st-ytstudio', name: 'YouTube Studio (@chaseham00)', path: 'https://studio.youtube.com', kind: 'web', category: 'Creator', iconUrl: 'https://www.google.com/s2/favicons?domain=studio.youtube.com&sz=128' },
    { id: 'st-engineforge', name: 'Engine Forge', path: 'https://github.com/Chammin00/game-library', kind: 'web', category: '3D Studio', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
    { id: 'st-foldscape', name: 'FoldScape / FoldDeck', path: 'https://github.com/Chammin00', kind: 'web', category: 'Launcher', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
    { id: 'st-ollama', name: 'Ollama Studio', path: 'https://github.com/Chammin00/ollama-studio', kind: 'web', category: 'AI Studio', iconUrl: 'https://www.google.com/s2/favicons?domain=ollama.com&sz=128' },
    { id: 'st-camraw', name: 'Expert RAW Camera', path: 'action://camera-raw', kind: 'app', category: 'Optics' },
  ],
  creator: [
    { id: 'med-yt', name: 'YouTube', path: 'action://my-youtube', kind: 'app', category: 'YouTube', iconUrl: 'https://www.google.com/s2/favicons?domain=youtube.com&sz=128' },
    { id: 'med-cr', name: 'Crunchyroll', path: 'action://media-crunchyroll', kind: 'app', category: 'Anime', iconUrl: 'https://www.google.com/s2/favicons?domain=crunchyroll.com&sz=128' },
    { id: 'med-dtv', name: 'DIRECTV', path: 'action://media-directv', kind: 'app', category: 'Live TV', iconUrl: 'https://www.google.com/s2/favicons?domain=directv.com&sz=128' },
    { id: 'med-nf', name: 'Netflix', path: 'action://media-netflix', kind: 'app', category: 'Streaming', iconUrl: 'https://www.google.com/s2/favicons?domain=netflix.com&sz=128' },
    { id: 'med-prime', name: 'Amazon Prime', path: 'action://media-amazon', kind: 'app', category: 'Streaming', iconUrl: 'https://www.google.com/s2/favicons?domain=primevideo.com&sz=128' },
    { id: 'med-ytm', name: 'YouTube Music', path: 'action://music-ytmusic', kind: 'app', category: 'Music', iconUrl: 'https://www.google.com/s2/favicons?domain=music.youtube.com&sz=128' },
    { id: 'med-spotify', name: 'Spotify', path: 'action://music-spotify', kind: 'app', category: 'Music', iconUrl: 'https://www.google.com/s2/favicons?domain=spotify.com&sz=128' },
    { id: 'med-twitch', name: 'Twitch', path: 'action://media-twitch', kind: 'app', category: 'Live', iconUrl: 'https://www.google.com/s2/favicons?domain=twitch.tv&sz=128' },
    { id: 'med-nest', name: 'Nest Doorbell', path: 'action://nest-camera', kind: 'app', category: 'Smart Home' },
    { id: 'med-blink', name: 'Blink Camera', path: 'action://blink-camera', kind: 'app', category: 'Smart Home' },
  ],
  certs: [
    { id: 'crt-gh', name: 'GitHub Repos', path: 'https://github.com/Chammin00', kind: 'web', category: 'DevOps', iconUrl: 'https://www.google.com/s2/favicons?domain=github.com&sz=128' },
    { id: 'crt-calc', name: 'Calculator', path: 'action://calculator', kind: 'app', category: 'Utility' },
    { id: 'crt-cal', name: 'Calendar', path: 'action://calendar', kind: 'app', category: 'Schedule' },
    { id: 'crt-files', name: 'Files Explorer', path: 'action://explorer', kind: 'app', category: 'Utility' },
    { id: 'crt-rec', name: 'Voice Recorder', path: 'action://voice-recorder', kind: 'app', category: 'Utility' },
    { id: 'crt-qr', name: 'QR / Lens Scanner', path: 'action://camera-lens', kind: 'app', category: 'Utility' },
  ],
  'samsung-pro': SAMSUNG_HYPEROS_ITEMS,
  'cham-manual': [
    { id: 'man-vision', name: 'Live Label Vision AI (2/3 + 1/3)', path: 'action://open-ai-cam', kind: 'app', category: 'AI Vision' },
    { id: 'man-3ddesk', name: '3D Desk Objects (Close Book)', path: 'action://open-3d-desk', kind: 'app', category: '3D Tabletop' },
    { id: 'man-pclink', name: 'PC Link, Live Screen & File Drop', path: 'action://open-pc-link', kind: 'app', category: 'LAN Bridge' },
    { id: 'man-aidesk', name: 'Desk AI Agent (Ollama + Gemini)', path: 'action://open-ai-desk', kind: 'app', category: 'AI Agent' },
    { id: 'man-voiceai', name: 'Voice AI Brain-Dump & PC Cmd', path: 'action://open-voice-ai', kind: 'app', category: 'Voice AI' },
    { id: 'man-interp', name: '180° Dual-Screen Interpreter', path: 'action://open-interp', kind: 'app', category: 'Z Fold 6' },
    { id: 'man-sketch', name: 'S-Pen Sketch & Paper-to-App AI', path: 'action://open-sketch', kind: 'app', category: 'S-Pen AI' },
    { id: 'man-auto', name: 'Automations, Shake & 1/2 Sizes', path: 'action://open-auto', kind: 'app', category: 'Automation' },
    { id: 'man-macros', name: 'Custom Multi-Step Macro Builder', path: 'action://open-auto', kind: 'app', category: 'Macros' },
    { id: 'man-backup', name: 'Full JSON & Drive Backup/Restore', path: 'action://open-auto', kind: 'app', category: 'Backup' },
    { id: 'man-studio', name: '@chaseham00 Creator & Teleprompter', path: 'action://open-studio', kind: 'app', category: 'YouTube' },
    { id: 'man-alerts', name: 'Live Alerts & 1-Tap AI Digest', path: 'action://open-alerts', kind: 'app', category: 'Notifications' },
    { id: 'man-cc', name: 'HyperOS Control & 1-Tap App Pairs', path: 'action://open-cc', kind: 'app', category: 'Control' },
    { id: 'man-vault', name: 'PIN-Locked Secret Vault (1234)', path: 'action://open-vault', kind: 'app', category: 'Privacy' },
    { id: 'man-drive', name: 'Driving Deck (Car BT Auto-Mode)', path: 'action://open-drive', kind: 'app', category: 'Driving' },
    { id: 'man-park', name: 'GPS Parking Pin & Receipt Log', path: 'action://open-park', kind: 'app', category: 'Everyday' },
    { id: 'man-qr', name: '1-Tap QR Share (YT / Wi-Fi)', path: 'action://open-qr', kind: 'app', category: 'Sharing' },
    { id: 'man-bookedit', name: 'Book Sort & Item Manager', path: 'action://open-book-editor', kind: 'app', category: 'Bookshelf' },
    { id: 'man-xbox', name: 'Xbox Series X Desk Hub', path: 'action://open-xbox', kind: 'app', category: 'Gaming' },
    { id: 'man-tv', name: 'Mini Desk TV (Streaming Hub)', path: 'action://open-tv', kind: 'app', category: 'Media' },
    { id: 'man-radio', name: 'Hi-Fi Desk Radio (Music & EQ)', path: 'action://open-radio', kind: 'app', category: 'Audio' },
    { id: 'man-tools', name: 'Desk Utilities & Roomba Clean', path: 'action://open-tools', kind: 'app', category: 'Utilities' },
    { id: 'man-cams', name: 'Nest & Blink Security Cams', path: 'action://open-cams', kind: 'app', category: 'Smart Home' },
    { id: 'man-hold', name: 'Tip: Hold Any App = 1/2 Screen', path: 'action://open-auto', kind: 'app', category: 'Gesture' },
    { id: 'man-viz', name: 'Live Audio Visualizer & Captions', path: 'action://open-viz', kind: 'app', category: 'Audio AI' },
    { id: 'man-quiz', name: 'AI Study Flashcards & Quiz Deck', path: 'action://open-quiz', kind: 'app', category: 'Certs' },
    { id: 'man-bt-mouse', name: 'Bluetooth PC Mouse & Keyboard', path: 'action://bt-mouse', kind: 'app', category: 'PC Remote' },
    { id: 'man-bt-wheel', name: 'Bluetooth Steering Wheel & Gamepad', path: 'action://bt-wheel', kind: 'app', category: 'Gaming' },
    { id: 'man-trackpad', name: 'Wireless PC Trackpad & Keyboard', path: 'action://open-pc-link', kind: 'app', category: 'PC Remote' },
    { id: 'man-reader', name: 'Split-Screen Book Reader & Tutor', path: 'action://open-reader', kind: 'app', category: 'Study AI' },
    { id: 'man-dice', name: 'Desk Dice, Wheel & Brass Coin', path: 'action://open-dice', kind: 'app', category: 'Tabletop' },
  ],
};

const DEFAULT_CUSTOM_MACROS: CustomMacroDef[] = [
  { id: 'm-night-code', name: 'Night Coding', steps: ['dim-40', 'toggle-awake', 'antigravity'] },
  { id: 'm-stream-prep', name: 'Stream & Record', steps: ['bright-90', 'my-youtube', 'blink-camera'] },
  { id: 'm-xbox-chill', name: 'Xbox Chill', steps: ['game-mode', 'xbox-app', 'music-ytmusic'] },
];

function dedupeItems(items: CardEntry[]): CardEntry[] {
  const seen = new Set<string>();
  const out: CardEntry[] = [];
  for (const item of items) {
    const key = item.path.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function organizeWorkspacesList(current: WorkspaceDef[]): WorkspaceDef[] {
  const byId = new Map<string, WorkspaceDef>();
  for (const ws of current) {
    byId.set(ws.id, ws);
  }
  const organized: WorkspaceDef[] = CORE_BOOK_ORDER.map((id) => {
    const meta = BINDER_META[id];
    const existing = byId.get(id);
    const seed = ORGANIZED_BOOK_SEEDS[id] ?? [];
    const merged = dedupeItems([...seed, ...(existing?.items ?? [])]);
    return {
      id,
      name: meta.name,
      code: meta.code,
      spineColor: meta.spineColor,
      items: merged,
    };
  });
  // Preserve any extra user-created custom books at the end
  let volIdx = organized.length + 1;
  for (const ws of current) {
    if (!CORE_BOOK_ORDER.includes(ws.id)) {
      organized.push({
        ...ws,
        code: `VOL ${String(volIdx++).padStart(2, '0')}`,
        items: dedupeItems(ws.items),
      });
    }
  }
  return organized;
}

function loadJson<T>(key: string, fallback: T, legacyKey?: string): T {
  try {
    const raw = window.localStorage.getItem(key) ?? (legacyKey ? window.localStorage.getItem(legacyKey) : null);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadInitialWorkspaces(): WorkspaceDef[] {
  const saved = loadJson<Array<{ id: string; name: string; code?: string; spineColor?: string; items: CardEntry[] }> | null>(
    WORKSPACES_KEY,
    null,
    LEGACY_WORKSPACES_KEY
  );
  if (saved && saved.length > 0) {
    const mapped = saved.map((ws, idx) => ({
      id: ws.id,
      name: ws.name,
      code: ws.code ?? BINDER_META[ws.id]?.code ?? `VOL 0${idx + 1}`,
      spineColor: ws.spineColor ?? BINDER_META[ws.id]?.spineColor ?? '#3A4A63',
      items: (ws.items ?? [])
        .filter((i) => !i.path.toLowerCase().includes('favoritecharacternoise'))
        .map((i) =>
          i.path.includes('@ChaseHamilton')
            ? { ...i, id: i.id.replace('@ChaseHamilton', '@chaseham00'), path: i.path.replace('@ChaseHamilton', '@chaseham00') }
            : i
        ),
    }));
    return organizeWorkspacesList(mapped);
  }

  return organizeWorkspacesList([]);
}

export default function App() {
  const native = isNativeHost();

  const [shellState, setShellState] = useState<ShellState>({
    replaceMode: false,
    isVisible: true,
    hotkey: 'Ctrl + Alt + Space',
    wallpaperUrl: null,
    deskTextureUrl: null,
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
  const [activeBinderId, setActiveBinderId] = useState<string>('ai');
  const [secondaryBinderId, setSecondaryBinderId] = useState<string>(() =>
    loadJson<string>(SECONDARY_BINDER_STORAGE_KEY, 'creator')
  );
  const [screenMode, setScreenMode] = useState<'1x' | '2x' | '3x'>(() =>
    loadJson<'1x' | '2x' | '3x'>(SCREEN_MODE_STORAGE_KEY, '1x')
  );
  const [deckLayout, setDeckLayout] = useState<DeckLayoutMode>('book');
  const [bookOpen, setBookOpen] = useState<boolean>(() => {
    const isAndroidHost =
      typeof window !== 'undefined' && Boolean((window as unknown as { ChamAndroid?: unknown }).ChamAndroid);
    return !isAndroidHost;
  });
  const [clearDeskView, setClearDeskView] = useState<'3d' | 'widgets'>('3d');
  const [mobileCleanMode, setMobileCleanMode] = useState<boolean>(() =>
    loadJson<boolean>('cham.mobileCleanMode.v1', true)
  );
  const [draggedBookId, setDraggedBookId] = useState<string | null>(null);
  const [deskRoomMode, setDeskRoomMode] = useState<boolean>(() =>
    loadJson<boolean>(DESK_ROOM_STORAGE_KEY, false)
  );
  const [bookcaseOpen, setBookcaseOpen] = useState<boolean>(false);
  const [newBookOpen, setNewBookOpen] = useState<boolean>(false);
  const [newBookName, setNewBookName] = useState<string>('');
  const [newBookColor, setNewBookColor] = useState<string>('#2A6F97');
  const [consoleOpen, setConsoleOpen] = useState<boolean>(false);
  const [notepadOpen, setNotepadOpen] = useState<boolean>(true);
  const [notepadModalOpen, setNotepadModalOpen] = useState<boolean>(false);
  const [weatherOpen, setWeatherOpen] = useState<boolean>(true);
  const [weatherModalOpen, setWeatherModalOpen] = useState<boolean>(false);
  const [widgetStudioOpen, setWidgetStudioOpen] = useState<boolean>(false);
  const [weatherSummary, setWeatherSummary] = useState<string>('');
  const [cameraModalOpen, setCameraModalOpen] = useState<boolean>(false);
  const [tvModalOpen, setTvModalOpen] = useState<boolean>(false);
  const [radioModalOpen, setRadioModalOpen] = useState<boolean>(false);
  const [utilitiesModalOpen, setUtilitiesModalOpen] = useState<boolean>(false);
  const [xboxModalOpen, setXboxModalOpen] = useState<boolean>(false);
  const [notifModalOpen, setNotifModalOpen] = useState<boolean>(false);
  const [controlCenterOpen, setControlCenterOpen] = useState<boolean>(false);
  const [vaultModalOpen, setVaultModalOpen] = useState<boolean>(false);
  const [automationsOpen, setAutomationsOpen] = useState<boolean>(false);
  const [creatorDeskOpen, setCreatorDeskOpen] = useState<boolean>(false);
  const [pcBridgeOpen, setPcBridgeOpen] = useState<boolean>(false);
  const [aiDeskOpen, setAiDeskOpen] = useState<boolean>(false);
  const [aiCameraOpen, setAiCameraOpen] = useState<boolean>(false);
  const [voiceAiOpen, setVoiceAiOpen] = useState<boolean>(false);
  const [interpreterOpen, setInterpreterOpen] = useState<boolean>(false);
  const [bookEditorOpen, setBookEditorOpen] = useState<boolean>(false);
  const [audioVizOpen, setAudioVizOpen] = useState<boolean>(false);
  const [studyQuizOpen, setStudyQuizOpen] = useState<boolean>(false);
  const [readerTutorOpen, setReaderTutorOpen] = useState<boolean>(false);
  const [diceWheelOpen, setDiceWheelOpen] = useState<boolean>(false);
  const [chamBotIncoming, setChamBotIncoming] = useState<ChamBotIncoming | null>(null);
  const [chamBotImage, setChamBotImage] = useState<ChamBotIncomingImage | null>(null);
  const [highlightPill, setHighlightPill] = useState<{ text: string; x: number; y: number } | null>(null);
  const [chamEdition, setChamEdition] = useState<'heritage' | 'obsidian' | 'blueprint' | 'crimson'>(() =>
    loadJson<'heritage' | 'obsidian' | 'blueprint' | 'crimson'>('cham.edition.v1', 'heritage')
  );
  const [deskTilt, setDeskTilt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [latestVoiceText, setLatestVoiceText] = useState<string>('');
  const [qrShareOpen, setQrShareOpen] = useState<boolean>(false);
  const [drivingDeckOpen, setDrivingDeckOpen] = useState<boolean>(false);
  const [parkingModalOpen, setParkingModalOpen] = useState<boolean>(false);
  const [sketchPadOpen, setSketchPadOpen] = useState<boolean>(false);
  const [appLaunchSizes, setAppLaunchSizes] = useState<Record<string, AppLaunchSize>>(() =>
    loadJson<Record<string, AppLaunchSize>>('cham.appLaunchSizes.v1', {
      Calculator: 'third',
      Messages: 'half',
      Notes: 'third',
    })
  );
  const [pcBridgeUrl, setPcBridgeUrl] = useState<string>(() =>
    loadJson<string>('cham.pcBridgeUrl.v1', 'http://192.168.1.100:8787')
  );
  const [parkingPin, setParkingPin] = useState<ParkingPinData | null>(() =>
    loadJson<ParkingPinData | null>('cham.parkingPin.v1', null)
  );
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(() =>
    loadJson<ExpenseEntry[]>('cham.expenses.v1', [])
  );
  const [customMacros, setCustomMacros] = useState<CustomMacroDef[]>(() =>
    loadJson<CustomMacroDef[]>('cham.customMacros.v1', DEFAULT_CUSTOM_MACROS)
  );
  const [automations, setAutomations] = useState<AutomationsConfig>(() =>
    loadJson<AutomationsConfig>('cham.automations.v1', {
      shakeAction: 'camera',
      autoPopDoorbell: true,
      autoRoombaOrganizer: true,
      autoGameMode: true,
      foldPostureAutoDual: false,
      batteryCapAlert: true,
      romStudioUrl: 'http://localhost:8086/rom_studio_3d.html',
    })
  );
  const [vaultPin, setVaultPin] = useState<string>(() => loadJson<string>('cham.vaultPin.v1', '1234'));
  const [vaultNotes, setVaultNotes] = useState<string>(() => loadJson<string>('cham.vaultNotes.v1', ''));
  const [clipboardHistory, setClipboardHistory] = useState<string[]>(() =>
    loadJson<string[]>('cham.clipboard.v1', [])
  );
  const [notifications, setNotifications] = useState<NotificationSnapshot>({
    connected: false,
    items: [],
    badges: {},
    nowPlaying: null,
  });
  const [materialYouHex, setMaterialYouHex] = useState<string | null>(null);
  const [postureBookPrefs, setPostureBookPrefs] = useState<Record<string, boolean>>(() =>
    loadJson<Record<string, boolean>>('cham.postureBookPrefs.v1', { cover: true, unfolded: true })
  );
  const [recentComms, setRecentComms] = useState<RecentCommsState>(DEFAULT_RECENT_COMMS);
  const [hoveredComms, setHoveredComms] = useState<'contacts' | 'messages' | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState<boolean>(false);
  const [dockSearch, setDockSearch] = useState<string>('');
  const [googleQuery, setGoogleQuery] = useState<string>('');
  const [theme, setTheme] = useState<ThemeConfig>(() =>
    loadJson<ThemeConfig>(THEME_STORAGE_KEY, DEFAULT_THEME)
  );
  const [pageThemes, setPageThemes] = useState<Record<string, PageTheme>>(() =>
    loadJson<Record<string, PageTheme>>(PAGE_THEMES_STORAGE_KEY, DEFAULT_PAGE_THEMES)
  );
  const [pageSlideDir, setPageSlideDir] = useState<'left' | 'right' | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [backdrop, setBackdrop] = useState<BackdropPreset>(() =>
    loadJson<BackdropPreset>(BACKDROP_STORAGE_KEY, 'walnut')
  );

  const [usageCounts, setUsageCounts] = useState<Record<string, number>>(() =>
    loadJson<Record<string, number>>(USAGE_STORAGE_KEY, {}, LEGACY_USAGE_KEY)
  );
  const [notes, setNotes] = useState<string>(() =>
    loadJson<string>(NOTES_STORAGE_KEY, '', LEGACY_NOTES_KEY)
  );

  const [now, setNow] = useState(() => new Date());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [addSource, setAddSource] = useState<'apps' | 'desktop' | 'folders' | 'web'>('apps');
  const [webName, setWebName] = useState('');
  const [webUrl, setWebUrl] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [incomingVideoClip, setIncomingVideoClip] = useState<IncomingVideoClip | null>(null);
  const [aiKioskOpen, setAiKioskOpen] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [sigilPadOpen, setSigilPadOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(() => {
    try {
      const raw = window.localStorage.getItem('cham.featureFlags.v1');
      if (raw) return { ...DEFAULT_FEATURE_FLAGS, ...(JSON.parse(raw) as Partial<FeatureFlags>) };
    } catch {
      // ignore
    }
    return DEFAULT_FEATURE_FLAGS;
  });
  const featureFlagsRef = useRef<FeatureFlags>(featureFlags);
  const [dockTucked, setDockTucked] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cham.dockTucked.v1') === '1';
    } catch {
      return false;
    }
  });
  const dockHoldTimerRef = useRef<number | null>(null);
  const dockHeldRef = useRef(false);
  const [lampLevel, setLampLevel] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('cham.deskLamp.v1');
      return saved !== null ? Math.max(0, Math.min(100, Number(saved))) : 55;
    } catch {
      return 55;
    }
  });
  const [tiltFlipEnabled, setTiltFlipEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cham.tiltFlip.v1') === '1';
    } catch {
      return false;
    }
  });
  const lastTiltFlipRef = useRef<number>(0);
  const dialDragRef = useRef<{ startX: number; startVal: number; lastTick: number } | null>(null);
  const [meshDevices, setMeshDevices] = useState<MeshDeviceNode[]>([]);
  const [sharedMeshMemory, setSharedMeshMemory] = useState<string>(() => {
    try {
      return (
        window.localStorage.getItem('cham.botMemory.v1') ||
        'User: Chase Hamilton (@chaseham00 on YouTube, Chammin00 on GitHub). Uses Windows 11 PC + Galaxy Z Fold 6 + Galaxy Z Fold 3 AI Companion.'
      );
    } catch {
      return '';
    }
  });
  const [deviceProfile, setDeviceProfile] = useState<{ name: string; role: 'fold6' | 'fold3' | 'pc' }>(() => {
    try {
      const raw = window.localStorage.getItem('cham.deviceProfile.v1');
      if (raw) return JSON.parse(raw) as { name: string; role: 'fold6' | 'fold3' | 'pc' };
    } catch {
      // ignore
    }
    return { name: 'Z Fold 6', role: 'fold6' };
  });
  const seenBeamIdsRef = useRef<Set<string>>(new Set());

  const paletteInputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string) => setToast(message);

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
    try {
      window.localStorage.setItem(BACKDROP_STORAGE_KEY, JSON.stringify(backdrop));
    } catch {
      // Ignore storage errors.
    }
  }, [backdrop]);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PAGE_THEMES_STORAGE_KEY, JSON.stringify(pageThemes));
    } catch {
      // Ignore storage errors.
    }
  }, [pageThemes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SCREEN_MODE_STORAGE_KEY, JSON.stringify(screenMode));
    } catch {
      // Ignore storage errors.
    }
  }, [screenMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SECONDARY_BINDER_STORAGE_KEY, JSON.stringify(secondaryBinderId));
    } catch {
      // Ignore storage errors.
    }
  }, [secondaryBinderId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DESK_ROOM_STORAGE_KEY, JSON.stringify(deskRoomMode));
    } catch {
      // Ignore storage errors.
    }
  }, [deskRoomMode]);

  useEffect(() => {
    if (!pageSlideDir) return;
    const t = window.setTimeout(() => setPageSlideDir(null), 220);
    return () => window.clearTimeout(t);
  }, [pageSlideDir]);

  useEffect(() => {
    if (shellState.posture === 'flex') {
      setConsoleOpen(true);
    }
  }, [shellState.posture]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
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
                const matching = incoming.filter((item) => item.workspaceId === ws.id);
                if (matching.length === 0) return ws;
                const existing = new Set(ws.items.map((i) => i.id));
                const toAdd: CardEntry[] = matching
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
        case 'recentComms': {
          const incoming = msg.payload as RecentCommsState;
          setRecentComms({
            calls: incoming.calls && incoming.calls.length > 0 ? incoming.calls.slice(0, 3) : DEFAULT_RECENT_COMMS.calls,
            messages:
              incoming.messages && incoming.messages.length > 0
                ? incoming.messages.slice(0, 3)
                : DEFAULT_RECENT_COMMS.messages,
            hasCallPermission: Boolean(incoming.hasCallPermission),
            hasSmsPermission: Boolean(incoming.hasSmsPermission),
          });
          break;
        }
        case 'notifications': {
          const snap = msg.payload as NotificationSnapshot;
          setNotifications({
            connected: Boolean(snap?.connected),
            items: Array.isArray(snap?.items) ? snap.items : [],
            badges: snap?.badges ?? {},
            nowPlaying: snap?.nowPlaying ?? null,
          });
          break;
        }
        case 'clipboard': {
          const clip = (msg.payload as { text?: string })?.text?.trim();
          if (clip) {
            setClipboardHistory((prev) => [clip, ...prev.filter((c) => c !== clip)].slice(0, 8));
          }
          break;
        }
        case 'voiceMemo': {
          const spoken = (msg.payload as { text?: string })?.text?.trim();
          if (spoken) {
            setLatestVoiceText(spoken);
            setNotes((prev) => (prev.trim() ? `${prev}\n• ${spoken}` : `• ${spoken}`));
            showToast(`Voice Memo captured: "${spoken.slice(0, 42)}"`);
          }
          break;
        }
        case 'otpCode': {
          const otp = msg.payload as { code?: string; source?: string };
          if (otp?.code) {
            setClipboardHistory((prev) => [otp.code!, ...prev.filter((c) => c !== otp.code)].slice(0, 8));
            showToast(`2FA Code copied automatically: ${otp.code}`);
          }
          break;
        }
        case 'automationEvent': {
          const ev = msg.payload as { message?: string };
          if (ev?.message) showToast(ev.message);
          break;
        }
        case 'notesSync': {
          const synced = (msg.payload as { notes?: string })?.notes;
          if (typeof synced === 'string') {
            setNotes(synced);
            showToast('Desk Pad synced over LAN');
          }
          break;
        }
        case 'btEvent': {
          const bt = msg.payload as { name?: string; kind?: string };
          if (bt.kind === 'controller') {
            sendHostMessage('systemAction', { action: 'game-mode' });
            setXboxModalOpen(true);
            showToast(`BT Controller (${bt.name}) → Game Mode & Xbox Hub ON`);
          } else if (bt.kind === 'car') {
            setDrivingDeckOpen(true);
            showToast(`Car BT (${bt.name}) → Driving Deck ON`);
          } else if (bt.kind === 'earbuds') {
            setRadioModalOpen(true);
            showToast(`BT Audio (${bt.name}) → Hi-Fi Desk Radio Ready`);
          }
          break;
        }
        case 'sendToChamBot': {
          const txt = (msg.payload as { text?: string })?.text?.trim();
          if (txt) {
            setChamBotIncoming({ text: txt, nonce: Date.now() });
            showToast('Sent highlighted text to Cham Bot');
          }
          break;
        }
        case 'sendImageToChamBot': {
          const img = msg.payload as { dataUrl?: string; fileName?: string };
          if (img?.dataUrl) {
            setChamBotImage({
              dataUrl: img.dataUrl,
              fileName: img.fileName ?? `phone-shot-${Date.now()}.jpg`,
              nonce: Date.now(),
            });
            showToast('Screenshot received by Cham Bot!');
          }
          break;
        }
        case 'sendVideoToChamBot': {
          const vid = msg.payload as { fileName?: string; uri?: string; source?: string };
          if (vid?.fileName) {
            setIncomingVideoClip({
              fileName: vid.fileName,
              uri: vid.uri,
              source: vid.source,
              nonce: Date.now(),
            });
            setCreatorDeskOpen(true);
            showToast(`Clip staged for approval: ${vid.fileName}`);
          }
          break;
        }
        case 'motionEvent': {
          const ev = msg.payload as { kind?: string; dir?: string; on?: boolean; clip?: string; fileName?: string };
          const ff = featureFlagsRef.current;
          const pcBase = loadJson<string>('cham.pcBridgeUrl.v1', 'http://192.168.1.100:8787').replace(/\/+$/, '');
          if (ev?.kind === 'pocket-sleep') {
            if (pcBase) {
              fetch(`${pcBase}/api/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'media-play-pause' }),
              }).catch(() => {});
            }
            showToast('Pocket Sleep → Paused PC media');
          } else if (ev?.kind === 'pocket-wake') {
            if (pcBase) {
              fetch(`${pcBase}/api/input`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ kind: 'move', dx: 2, dy: 0 }),
              }).catch(() => {});
            }
            showToast('Pocket Wake → Woke PC screen');
          } else if (ev?.kind === 'screenshot-dropped') {
            hapticSwitch();
            showToast(`Screenshot auto-dropped → PC ChamDrops (${ev.fileName || 'image'})`);
          } else if (ev?.kind === 'zen-flip' && ff.zenFlip) {
            setHubOpen(false);
            setSettingsOpen(false);
            setSigilPadOpen(false);
            if (pcBase) {
              fetch(`${pcBase}/api/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'mute' }),
              }).catch(() => {});
              fetch(`${pcBase}/api/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'lock' }),
              }).catch(() => {});
            }
            showToast('Face-Down Flip → Phone silenced, PC muted & locked');
          } else if (ev?.kind === 'double-chop') {
            hapticSwitch();
            showToast(`Karate Chop → Flashlight ${ev.on ? 'ON' : 'OFF'}`);
          } else if (ev?.kind === 'wrist-twist' && ff.wristTwist) {
            hapticSwitch();
            setAiCameraOpen(true);
            showToast('Wrist Twist → Live AI Vision Camera');
          } else if (ev?.kind === 'table-knock' && ff.tableKnock) {
            hapticSwitch();
            setSigilPadOpen(true);
            showToast('Table Knock → Gesture Sigils Ready');
          } else if (ev?.kind === 'air-throw' && ff.airThrow) {
            hapticSwitch();
            const clip = (ev.clip || '').trim();
            if (clip && /^https?:\/\//i.test(clip)) {
              fetch(`${pcBase}/api/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'open-url', extra: clip }),
              }).catch(() => {});
              showToast('Air-Flick → Opened link on PC');
            } else if (clip) {
              fetch(`${pcBase}/api/clipboard`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: clip }),
              }).catch(() => {});
              showToast('Air-Flick → Sent clipboard to PC');
            } else {
              const target = deviceProfile.role === 'fold3' ? 'fold6' : 'fold3';
              void handleBeamToDevice(target, 'open-videos', 'Air-Throw from Fold');
            }
          } else if (ev?.kind === 'desk-spin' && ff.deskSpin) {
            hapticPageFlip();
            const order: Array<'obsidian' | 'heritage' | 'blueprint' | 'crimson'> = [
              'obsidian',
              'heritage',
              'blueprint',
              'crimson',
            ];
            setChamEdition((prev) => {
              const step = ev.dir === 'ccw' ? -1 : 1;
              const next = order[(order.indexOf(prev) + step + order.length) % order.length];
              showToast(`Desk Spin → ${next.toUpperCase()} Edition`);
              return next;
            });
          }
          break;
        }
        case 'androidBack':
          setPaletteOpen(false);
          setSettingsOpen(false);
          setAddModalOpen(false);
          setCustomizerOpen(false);
          setCameraModalOpen(false);
          setTvModalOpen(false);
          setRadioModalOpen(false);
          setUtilitiesModalOpen(false);
          setXboxModalOpen(false);
          setNotifModalOpen(false);
          setControlCenterOpen(false);
          setVaultModalOpen(false);
          setAutomationsOpen(false);
          setCreatorDeskOpen(false);
          setPcBridgeOpen(false);
          setAiDeskOpen(false);
        setAiCameraOpen(false);
        setVoiceAiOpen(false);
        setInterpreterOpen(false);
        setBookEditorOpen(false);
        setAudioVizOpen(false);
        setStudyQuizOpen(false);
        setReaderTutorOpen(false);
        setDiceWheelOpen(false);
        setQrShareOpen(false);
          setAiCameraOpen(false);
          setVoiceAiOpen(false);
          setInterpreterOpen(false);
          setBookEditorOpen(false);
          setAudioVizOpen(false);
          setStudyQuizOpen(false);
          setReaderTutorOpen(false);
          setDiceWheelOpen(false);
          setQrShareOpen(false);
          setDrivingDeckOpen(false);
          setParkingModalOpen(false);
          setSketchPadOpen(false);
          setHoveredComms(null);
          setWeatherModalOpen(false);
          setBookcaseOpen(false);
          setNotepadModalOpen(false);
          setContextMenu(null);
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
        setHubOpen(false);
        setAddModalOpen(false);
        setCustomizerOpen(false);
        setCameraModalOpen(false);
        setTvModalOpen(false);
        setRadioModalOpen(false);
        setUtilitiesModalOpen(false);
        setXboxModalOpen(false);
        setNotifModalOpen(false);
        setControlCenterOpen(false);
        setVaultModalOpen(false);
        setAutomationsOpen(false);
        setCreatorDeskOpen(false);
        setPcBridgeOpen(false);
        setAiDeskOpen(false);
        setAiCameraOpen(false);
        setVoiceAiOpen(false);
        setInterpreterOpen(false);
        setBookEditorOpen(false);
        setAudioVizOpen(false);
        setStudyQuizOpen(false);
        setReaderTutorOpen(false);
        setDiceWheelOpen(false);
        setQrShareOpen(false);
        setDrivingDeckOpen(false);
        setParkingModalOpen(false);
        setSketchPadOpen(false);
        setHoveredComms(null);
        setWeatherModalOpen(false);
        setBookcaseOpen(false);
        setNotepadModalOpen(false);
        setContextMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (paletteOpen) window.setTimeout(() => paletteInputRef.current?.focus(), 20);
  }, [paletteOpen]);

  useEffect(() => {
    if (addModalOpen && addSource !== 'web') {
      window.setTimeout(() => addInputRef.current?.focus(), 20);
    }
  }, [addModalOpen, addSource]);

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

  const isWindowsBinder = activeBinderId === 'windows';
  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeBinderId) ?? workspaces[0],
    [activeBinderId, workspaces]
  );

  const windowsDesktopCards = useMemo<CardEntry[]>(
    () =>
      desktopItems.map((d) => ({
        id: d.path,
        name: d.name,
        path: d.path,
        kind: d.kind,
        category: d.extension || (d.kind === 'folder' ? 'Folder' : 'Desktop'),
        iconUrl: d.iconUrl,
      })),
    [desktopItems]
  );

  const currentDeckItems = useMemo<CardEntry[]>(() => {
    if (isWindowsBinder) return windowsDesktopCards;
    return activeWorkspace.items.map((item) => ({
      ...item,
      iconUrl: liveIconById.get(item.path) ?? item.iconUrl,
    }));
  }, [activeWorkspace.items, isWindowsBinder, liveIconById, windowsDesktopCards]);

  const isSecondaryWindows = secondaryBinderId === 'windows';
  const secondaryWorkspace = useMemo(
    () => workspaces.find((w) => w.id === secondaryBinderId) ?? workspaces[1] ?? workspaces[0],
    [secondaryBinderId, workspaces]
  );
  const secondaryDeckItems = useMemo<CardEntry[]>(() => {
    if (isSecondaryWindows) return windowsDesktopCards;
    return secondaryWorkspace.items.map((item) => ({
      ...item,
      iconUrl: liveIconById.get(item.path) ?? item.iconUrl,
    }));
  }, [isSecondaryWindows, liveIconById, secondaryWorkspace.items, windowsDesktopCards]);

  const secondaryPageTheme = pageThemes[secondaryBinderId] ?? {};
  const secondaryAccent = secondaryPageTheme.accent ?? theme.accent;
  const secondaryCardStock = secondaryPageTheme.cardStock ?? theme.cardStock;
  const secondaryDeskMat = secondaryPageTheme.deskMat ?? theme.deskMat;

  const pinnedIds = useMemo(
    () => new Set(activeWorkspace.items.map((i) => i.id)),
    [activeWorkspace.items]
  );

  const updateActiveWorkspaceItems = (updater: (items: CardEntry[]) => CardEntry[]) => {
    setWorkspaces((prev) =>
      prev.map((ws) =>
        ws.id === activeWorkspace.id ? { ...ws, items: updater(ws.items) } : ws
      )
    );
  };

  const resolveLaunchSize = (item: CardEntry): AppLaunchSize => {
    const hay = `${item.name} ${item.path}`.toLowerCase();
    for (const [key, sz] of Object.entries(appLaunchSizes)) {
      if (sz !== 'full' && hay.includes(key.toLowerCase())) {
        return sz;
      }
    }
    return 'full';
  };

  const recordAndOpen = (item: CardEntry) => {
    setUsageCounts((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
    if (automations.autoGameMode) {
      const lower = `${item.name} ${item.path} ${item.category ?? ''}`.toLowerCase();
      if (
        activeBinderId === 'emulators' ||
        lower.includes('xbox') ||
        lower.includes('retroarch') ||
        lower.includes('dolphin') ||
        lower.includes('ppsspp') ||
        lower.includes('nethersx2') ||
        lower.includes('rom studio')
      ) {
        sendHostMessage('systemAction', { action: 'game-mode' });
      }
    }
    if (item.path.startsWith('action://')) {
      const act = item.path.slice('action://'.length);
      if (act === 'game-mode') {
        handleGameMode();
      } else if (act === 'roomba-cleanup') {
        handleAutoSortAllApps();
        sendHostMessage('systemAction', { action: 'roomba-cleanup' });
        showToast('Roomba sweeping — Apps sorted & Device Care opened');
      } else if (act === 'quick-timer-5') {
        sendHostMessage('systemAction', { action: 'quick-timer', value: 5 });
        showToast('Started 5-minute timer');
      } else if (act === 'macro-morning') {
        setWeatherModalOpen(true);
        showToast('Morning Brief — Weather & Schedule ready');
      } else if (act === 'macro-focus') {
        sendHostMessage('systemAction', { action: 'toggle-awake' });
        setActiveBinderId('certs');
        setBookOpen(true);
        showToast('Study Focus ON — Keep-Awake & Certs Book opened');
      } else if (act === 'macro-movie') {
        sendHostMessage('systemAction', { action: 'set-brightness', value: 60 });
        setActiveBinderId('creator');
        setBookOpen(true);
        showToast('Movie Night ON — 60% Brightness & Media Book opened');
      } else if (act === 'open-ai-cam') {
        setAiCameraOpen(true);
      } else if (act === 'open-3d-desk') {
        setClearDeskView('3d');
        setBookOpen(false);
      } else if (act === 'open-pc-link') {
        setPcBridgeOpen(true);
      } else if (act === 'open-ai-desk') {
        setAiDeskOpen(true);
      } else if (act === 'open-voice-ai') {
        setVoiceAiOpen(true);
      } else if (act === 'open-interp') {
        setInterpreterOpen(true);
      } else if (act === 'open-sketch') {
        setSketchPadOpen(true);
      } else if (act === 'open-auto') {
        setAutomationsOpen(true);
      } else if (act === 'open-studio') {
        setCreatorDeskOpen(true);
      } else if (act === 'open-alerts') {
        setNotifModalOpen(true);
      } else if (act === 'open-cc') {
        setControlCenterOpen(true);
      } else if (act === 'open-vault') {
        setVaultModalOpen(true);
      } else if (act === 'open-drive') {
        setDrivingDeckOpen(true);
      } else if (act === 'open-park') {
        setParkingModalOpen(true);
      } else if (act === 'open-qr') {
        setQrShareOpen(true);
      } else if (act === 'open-book-editor') {
        setBookEditorOpen(true);
      } else if (act === 'open-xbox') {
        setXboxModalOpen(true);
      } else if (act === 'open-tv') {
        setTvModalOpen(true);
      } else if (act === 'open-radio') {
        setRadioModalOpen(true);
      } else if (act === 'open-tools') {
        setUtilitiesModalOpen(true);
      } else if (act === 'open-cams') {
        setCameraModalOpen(true);
      } else if (act === 'open-viz') {
        setAudioVizOpen(true);
      } else if (act === 'open-quiz') {
        setStudyQuizOpen(true);
      } else if (act === 'open-reader') {
        setReaderTutorOpen(true);
      } else if (act === 'open-dice') {
        setDiceWheelOpen(true);
      } else if (act === 'open-sigils') {
        setSigilPadOpen(true);
      } else {
        sendHostMessage('systemAction', { action: act });
        showToast(`Running ${item.name}`);
      }
      return;
    }
    const launchSize = resolveLaunchSize(item);
    sendHostMessage('openPath', { path: item.path, launchSize });
    showToast(
      launchSize === 'full'
        ? `Launched ${item.name}`
        : `Launched ${item.name} (${launchSize === 'half' ? '1/2' : launchSize === 'third' ? '1/3' : 'Float'})`
    );
  };

  const handleHoldHalfOpen = (item: CardEntry) => {
    setUsageCounts((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }));
    if (item.path.startsWith('action://')) {
      recordAndOpen(item);
      return;
    }
    sendHostMessage('openPath', { path: item.path, launchSize: 'half' });
    showToast(`Half-Screen (1/2): ${item.name}`);
  };

  const fullBookCatalog = useMemo<CardEntry[]>(() => {
    const allSeed = Object.values(ORGANIZED_BOOK_SEEDS).flat();
    const installed: CardEntry[] = startMenuApps.map((a) => ({
      id: a.id,
      name: a.name,
      path: a.path,
      kind: 'app',
      category: a.category,
      iconUrl: a.iconUrl,
    }));
    const feats: CardEntry[] = featuredItems.map((f) => ({
      id: f.id,
      name: f.name,
      path: f.path,
      kind: f.kind,
      category: f.category,
      iconUrl: f.iconUrl,
    }));
    return dedupeItems([...allSeed, ...feats, ...installed]).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
    );
  }, [featuredItems, startMenuApps]);

  const handleReorderBookOnShelf = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setWorkspaces((prev) => {
      const fromIdx = prev.findIndex((w) => w.id === fromId);
      const toIdx = prev.findIndex((w) => w.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    showToast('Reordered books on shelf');
  };

  const togglePinItem = (item: CardEntry) => {
    updateActiveWorkspaceItems((prev) => {
      const exists = prev.some((p) => p.id === item.id);
      if (exists) {
        showToast(`Removed "${item.name}" from ${activeWorkspace.name}`);
        return prev.filter((p) => p.id !== item.id);
      }
      showToast(`Filed "${item.name}" into ${activeWorkspace.name}`);
      return [...prev, item];
    });
  };

  const handleReorderDrop = (draggedId: string, targetId: string) => {
    if (isWindowsBinder || draggedId === targetId) return;
    updateActiveWorkspaceItems((prev) => {
      const fromIndex = prev.findIndex((i) => i.id === draggedId);
      const toIndex = prev.findIndex((i) => i.id === targetId);
      if (fromIndex < 0 || toIndex < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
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

    const item: CardEntry = {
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
    showToast(`Filed "${label}" into ${activeWorkspace.name}`);
  };

  const addCandidates = useMemo<CardEntry[]>(() => {
    let list: CardEntry[] = [];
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
      list = windowsDesktopCards;
    } else if (addSource === 'folders') {
      list = quickFolders.map((f) => ({
        id: f.path,
        name: f.name,
        path: f.path,
        kind: 'folder',
        category: 'Folder',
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
  }, [addQuery, addSource, featuredItems, quickFolders, startMenuApps, windowsDesktopCards]);

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const commands: PaletteItem[] = [
      {
        id: 'cmd-toggle-home',
        label: shellState.platform === 'android' ? 'Switch to One UI Home' : 'Switch to Windows 11',
        tag: shellState.hotkey,
        kind: 'command',
        onSelect: () => sendHostMessage('toggleWindows'),
      },
      {
        id: 'cmd-toggle-console',
        label: consoleOpen ? 'Hide Control Panel' : 'Open Control Panel',
        tag: 'Hardware',
        kind: 'command',
        onSelect: () => setConsoleOpen((o) => !o),
      },
      {
        id: 'cmd-toggle-notepad',
        label: notepadOpen ? 'Hide Desk Notepad' : 'Show Desk Notepad',
        tag: 'Desk',
        kind: 'command',
        onSelect: () => setNotepadOpen((o) => !o),
      },
      ...(shellState.platform === 'android'
        ? []
        : [
            {
              id: 'cmd-toggle-mode',
              label: shellState.replaceMode
                ? 'Show native Windows 11 taskbar (Sync Overlay)'
                : 'Hide native Windows 11 taskbar (Replace Mode)',
              tag: 'Shell',
              kind: 'command' as const,
              onSelect: () => sendHostMessage('setMode', { replaceWindows: !shellState.replaceMode }),
            },
          ]),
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

    const desktopEntries: PaletteItem[] = windowsDesktopCards.map((item) => ({
      id: `desk-${item.id}`,
      label: item.name,
      tag: 'Desktop',
      kind: 'file',
      iconUrl: item.iconUrl,
      onSelect: () => recordAndOpen(item),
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
  }, [
    consoleOpen,
    featuredItems,
    notepadOpen,
    paletteQuery,
    shellState.hotkey,
    shellState.replaceMode,
    startMenuApps,
    windowsDesktopCards,
  ]);

  const timeString = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: !theme.clock24h,
  });
  const dateString = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  const handleAddBinder = (name: string, spineColor: string) => {
    const id = `binder-${Date.now()}`;
    const code = `VOL ${String(workspaces.length + 1).padStart(2, '0')}`;
    setWorkspaces((prev) => [...prev, { id, name, code, spineColor, items: [] }]);
    setActiveBinderId(id);
    showToast(`Added binder "${name}"`);
  };

  const handleUpdateBinder = (
    id: string,
    patch: Partial<{ name: string; code: string; spineColor: string }>
  ) => {
    setWorkspaces((prev) => prev.map((ws) => (ws.id === id ? { ...ws, ...patch } : ws)));
  };

  const handleDeleteBinder = (id: string) => {
    setWorkspaces((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((ws) => ws.id !== id);
      if (activeBinderId === id) {
        setActiveBinderId(next[0].id);
      }
      return next;
    });
    showToast('Binder removed');
  };

  const handleExportProfile = () => {
    const payload = {
      app: 'Cham GUI',
      version: 2,
      theme,
      pageThemes,
      backdrop,
      workspaces,
      notes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cham-gui-profile.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported cham-gui-profile.json');
  };

  const handleImportProfile = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as {
        theme?: Partial<ThemeConfig>;
        pageThemes?: Record<string, PageTheme>;
        backdrop?: BackdropPreset;
        workspaces?: WorkspaceDef[];
        notes?: string;
      };
      if (parsed.theme) setTheme({ ...DEFAULT_THEME, ...parsed.theme });
      if (parsed.pageThemes) setPageThemes(parsed.pageThemes);
      if (parsed.backdrop) setBackdrop(parsed.backdrop);
      if (Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0) {
        setWorkspaces(parsed.workspaces);
        setActiveBinderId(parsed.workspaces[0].id);
      }
      if (typeof parsed.notes === 'string') setNotes(parsed.notes);
      showToast('Imported Cham GUI profile');
    } catch {
      showToast('Invalid profile JSON');
    }
  };

  const handleAutoSortAllApps = () => {
    if (featuredItems.length === 0) {
      sendHostMessage('refreshAll');
      showToast('Refreshing apps...');
      return;
    }
    setWorkspaces((prev) =>
      prev.map((ws) => {
        const matching = featuredItems
          .filter((item) => item.workspaceId === ws.id)
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        if (matching.length === 0) return ws;
        const existing = new Map(ws.items.map((i) => [i.id, i]));
        for (const item of matching) {
          existing.set(item.id, {
            id: item.id,
            name: item.name,
            path: item.path,
            kind: item.kind,
            category: item.category,
            iconUrl: item.iconUrl,
          });
        }
        const sorted = Array.from(existing.values()).sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        );
        return { ...ws, items: sorted };
      })
    );
    showToast('Sorted all apps into binders (A–Z)');
  };

  const handleGameMode = () => {
    sendHostMessage('systemAction', { action: 'game-mode' });
    setActiveBinderId('emulators');
    showToast('Game Mode ON — Keep-Awake, Vibrate, 90% Brightness');
  };

  const handleShareNotes = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      showToast('Desk Pad is empty');
      return;
    }
    if (isAndroid) {
      sendHostMessage('systemAction', { action: 'share-text', extra: trimmed });
    } else {
      try {
        void navigator.clipboard.writeText(trimmed);
        showToast('Copied Desk Pad notes to clipboard');
      } catch {
        showToast('Could not copy notes');
      }
    }
  };

  const handleLaunchCamera = (feed: CameraFeed) => {
    if (isAndroid) {
      if (feed.action === 'nest-camera' || feed.action === 'blink-camera') {
        sendHostMessage('systemAction', {
          action: feed.action,
          extra: feed.streamUrl || '',
        });
      } else {
        sendHostMessage('systemAction', {
          action: 'mini-camera-url',
          extra: feed.streamUrl || feed.webUrl,
        });
      }
    } else {
      sendHostMessage('openPath', { path: feed.streamUrl || feed.webUrl });
    }
    showToast(`Mini View: ${feed.name}`);
  };

  const launchQuickApp = (
    matchTerms: string[],
    fallbackUrl: string,
    fallbackAction?: string,
    launchSize: 'full' | 'half' = 'full'
  ) => {
    const lowerTerms = matchTerms.map((t) => t.toLowerCase());
    const foundApp = startMenuApps.find((app) =>
      lowerTerms.some((term) => app.name.toLowerCase().includes(term))
    );
    if (foundApp) {
      sendHostMessage('openPath', { path: foundApp.path, launchSize });
      showToast(launchSize === 'half' ? `Half-Screen (1/2): ${foundApp.name}` : `Launched ${foundApp.name}`);
      return;
    }
    if (fallbackAction && launchSize === 'full') {
      sendHostMessage('systemAction', { action: fallbackAction });
      return;
    }
    sendHostMessage('openPath', { path: fallbackUrl, launchSize });
    if (launchSize === 'half') showToast('Opening Half-Screen (1/2)');
  };

  const makeDockHold = (onTap: () => void, onHold: () => void) => ({
    onPointerDown: () => {
      dockHeldRef.current = false;
      if (dockHoldTimerRef.current) window.clearTimeout(dockHoldTimerRef.current);
      dockHoldTimerRef.current = window.setTimeout(() => {
        dockHeldRef.current = true;
        hapticSwitch();
        onHold();
      }, 420);
    },
    onPointerUp: () => {
      if (dockHoldTimerRef.current) {
        window.clearTimeout(dockHoldTimerRef.current);
        dockHoldTimerRef.current = null;
      }
      if (!dockHeldRef.current) {
        hapticTick();
        onTap();
      }
    },
    onPointerCancel: () => {
      if (dockHoldTimerRef.current) {
        window.clearTimeout(dockHoldTimerRef.current);
        dockHoldTimerRef.current = null;
      }
    },
    onPointerLeave: () => {
      if (dockHoldTimerRef.current) {
        window.clearTimeout(dockHoldTimerRef.current);
        dockHoldTimerRef.current = null;
      }
    },
  });

  const renderIcon = (
    kind: CardEntry['kind'],
    iconUrl?: string | null,
    size: 'lg' | 'sm' = 'lg'
  ) => {
    const px = size === 'lg' ? 36 : 18;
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
    const iconPx = size === 'lg' ? 22 : 15;
    if (kind === 'folder') return <Folder size={iconPx} strokeWidth={1.75} />;
    if (kind === 'web') return <Globe size={iconPx} strokeWidth={1.75} />;
    if (kind === 'app') return <AppWindow size={iconPx} strokeWidth={1.75} />;
    if (kind === 'shortcut') return <ExternalLink size={iconPx} strokeWidth={1.75} />;
    return <FileText size={iconPx} strokeWidth={1.75} />;
  };

  const isAndroid =
    shellState.platform === 'android' ||
    (typeof window !== 'undefined' && Boolean((window as unknown as { ChamAndroid?: unknown }).ChamAndroid));
  const availableSurfaces = useMemo(
    () => (isAndroid ? SURFACE_OPTIONS.filter((o) => o.id !== 'windows') : SURFACE_OPTIONS),
    [isAndroid]
  );

  const allPageIds = useMemo(
    () => [...workspaces.map((w) => w.id), 'windows'],
    [workspaces]
  );

  const activePageTheme = pageThemes[activeBinderId] ?? {};
  const effectiveBackdrop = activePageTheme.backdrop ?? backdrop;
  const effectiveAccent = activePageTheme.accent ?? theme.accent;
  const effectiveCardStock = activePageTheme.cardStock ?? theme.cardStock;
  const effectiveDeskMat = activePageTheme.deskMat ?? theme.deskMat;

  useEffect(() => {
    window.localStorage.setItem('cham.vaultPin.v1', JSON.stringify(vaultPin));
  }, [vaultPin]);

  useEffect(() => {
    window.localStorage.setItem('cham.vaultNotes.v1', JSON.stringify(vaultNotes));
  }, [vaultNotes]);

  useEffect(() => {
    window.localStorage.setItem('cham.clipboard.v1', JSON.stringify(clipboardHistory));
  }, [clipboardHistory]);

  useEffect(() => {
    window.localStorage.setItem('cham.pcBridgeUrl.v1', JSON.stringify(pcBridgeUrl));
  }, [pcBridgeUrl]);

  useEffect(() => {
    window.localStorage.setItem('cham.parkingPin.v1', JSON.stringify(parkingPin));
  }, [parkingPin]);

  useEffect(() => {
    window.localStorage.setItem('cham.expenses.v1', JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    window.localStorage.setItem('cham.customMacros.v1', JSON.stringify(customMacros));
  }, [customMacros]);

  useEffect(() => {
    const checkSelection = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? '';
      if (text.length < 3 || !sel || sel.rangeCount === 0) {
        setHighlightPill(null);
        return;
      }
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        setHighlightPill(null);
        return;
      }
      setHighlightPill({
        text: text.slice(0, 1200),
        x: Math.min(window.innerWidth - 130, Math.max(130, rect.left + rect.width / 2)),
        y: Math.max(54, rect.top - 10),
      });
    };
    document.addEventListener('mouseup', checkSelection);
    document.addEventListener('touchend', checkSelection);
    return () => {
      document.removeEventListener('mouseup', checkSelection);
      document.removeEventListener('touchend', checkSelection);
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem('cham.edition.v1', JSON.stringify(chamEdition));
  }, [chamEdition]);

  // 3-Device Live Mesh Heartbeat (PC <-> Z Fold 6 <-> Z Fold 3)
  useEffect(() => {
    try {
      window.localStorage.setItem('cham.deviceProfile.v1', JSON.stringify(deviceProfile));
    } catch {
      // ignore
    }
  }, [deviceProfile]);

  useEffect(() => {
    featureFlagsRef.current = featureFlags;
    setHapticsEnabled(featureFlags.haptics);
    try {
      window.localStorage.setItem('cham.featureFlags.v1', JSON.stringify(featureFlags));
    } catch {
      // ignore
    }
  }, [featureFlags]);

  useEffect(() => {
    if (!featureFlags.meshSync) return;
    const base = isAndroid ? pcBridgeUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    const effectiveRole: 'fold6' | 'fold3' | 'pc' = isAndroid ? (deviceProfile.role === 'pc' ? 'fold6' : deviceProfile.role) : 'pc';
    const effectiveName = isAndroid ? deviceProfile.name : (telemetry?.machineName || 'Windows PC');
    const deviceId = `${effectiveRole}-${effectiveName.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

    const beat = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await fetch(`${base}/api/mesh/heartbeat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId,
            deviceName: effectiveName,
            role: effectiveRole,
            battery: telemetry?.batteryPercent ?? null,
            posture: shellState.posture ?? '',
            mode: aiKioskOpen ? 'kiosk' : 'desk',
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          devices?: MeshDeviceNode[];
          sharedMemory?: string;
          beams?: Array<{ id: string; from: string; kind: string; payload: string }>;
        };
        if (Array.isArray(data.devices)) setMeshDevices(data.devices);
        if (data.sharedMemory && data.sharedMemory.trim()) {
          setSharedMeshMemory(data.sharedMemory);
          try {
            window.localStorage.setItem('cham.botMemory.v1', data.sharedMemory);
          } catch {
            // ignore
          }
        }
        if (Array.isArray(data.beams)) {
          for (const beam of data.beams) {
            if (seenBeamIdsRef.current.has(beam.id)) continue;
            seenBeamIdsRef.current.add(beam.id);
            if (beam.kind === 'url' && beam.payload) {
              sendHostMessage('openPath', { path: beam.payload });
              showToast(`Beam from ${beam.from}: opened link`);
            } else if (beam.kind === 'note' && beam.payload) {
              setNotes((prev) => (prev.trim() ? `${prev}\n[Beam from ${beam.from}] ${beam.payload}` : `[Beam from ${beam.from}] ${beam.payload}`));
              showToast(`Beam from ${beam.from}: saved to Desk Pad`);
            } else if (beam.kind === 'open-videos') {
              setCreatorDeskOpen(true);
              showToast(`Beam from ${beam.from}: opened Video Approval Queue`);
            } else if (beam.kind === 'open-kiosk') {
              setAiKioskOpen(true);
              showToast(`Beam from ${beam.from}: AI Companion Kiosk ON`);
            } else if (beam.payload) {
              showToast(`Beam from ${beam.from}: ${beam.payload}`);
            }
          }
        }
      } catch {
        // PC bridge offline — silent retry on next interval
      }
    };

    void beat();
    const id = window.setInterval(() => void beat(), aiKioskOpen ? 5000 : 30000);
    return () => window.clearInterval(id);
  }, [aiKioskOpen, deviceProfile.name, deviceProfile.role, featureFlags.meshSync, isAndroid, pcBridgeUrl, shellState.posture, telemetry?.batteryPercent, telemetry?.machineName]);

  const handleSyncSharedMemory = async (mem: string) => {
    setSharedMeshMemory(mem);
    try {
      window.localStorage.setItem('cham.botMemory.v1', mem);
    } catch {
      // ignore
    }
    const base = isAndroid ? pcBridgeUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      await fetch(`${base}/api/mesh/memory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memory: mem }),
      });
      showToast('Synced Cham Bot Memory across PC + Z Fold 6 + Z Fold 3');
    } catch {
      showToast('Saved memory locally (PC Bridge offline)');
    }
  };

  const handleBeamToDevice = async (
    to: string,
    kind: 'url' | 'note' | 'toast' | 'open-videos' | 'open-kiosk',
    payload: string
  ) => {
    const base = isAndroid ? pcBridgeUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    const from = isAndroid ? deviceProfile.name : (telemetry?.machineName || 'Windows PC');
    try {
      const res = await fetch(`${base}/api/mesh/beam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to, kind, payload }),
      });
      if (res.ok) {
        showToast(`Beamed to ${to.toUpperCase()}!`);
      } else {
        showToast('Beam failed — check PC Bridge');
      }
    } catch {
      showToast('PC Bridge offline — cannot beam right now');
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem('cham.deskLamp.v1', String(lampLevel));
    } catch {
      // ignore
    }
  }, [lampLevel]);

  useEffect(() => {
    try {
      window.localStorage.setItem('cham.tiltFlip.v1', tiltFlipEnabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, [tiltFlipEnabled]);

  // #5 Live Gyroscope 3D Parallax + Motion Inputs (Tilt-to-Flip & Face-Down Privacy Dim)
  useEffect(() => {
    if (!featureFlags.gyroParallax && !tiltFlipEnabled && !featureFlags.tiltFlip && !featureFlags.zenFlip) {
      setDeskTilt({ x: 0, y: 0 });
      return;
    }
    const onOrient = (e: DeviceOrientationEvent) => {
      const rawGamma = e.gamma ?? 0;
      const rawBeta = e.beta ?? 45;
      if (featureFlags.gyroParallax) {
        const gx = Math.max(-12, Math.min(12, rawGamma * 0.35));
        const gy = Math.max(-10, Math.min(10, (rawBeta - 45) * 0.25));
        setDeskTilt({ x: Math.round(gx * 10) / 10, y: Math.round(gy * 10) / 10 });
      }

      // Motion Input 1: Face-Down Instant Privacy Dim
      if (featureFlags.zenFlip && Math.abs(rawBeta) > 158) {
        setHubOpen(false);
        setSettingsOpen(false);
      }

      // Motion Input 2: Tilt-to-Flip Book Pages (deliberate > 36° wrist flick)
      if ((tiltFlipEnabled || featureFlags.tiltFlip) && Math.abs(rawGamma) > 36) {
        const nowMs = Date.now();
        if (nowMs - lastTiltFlipRef.current > 950) {
          lastTiltFlipRef.current = nowMs;
          hapticPageFlip();
          stepPage(rawGamma > 0 ? 1 : -1);
        }
      }
    };
    window.addEventListener('deviceorientation', onOrient, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrient);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiltFlipEnabled, featureFlags.gyroParallax, featureFlags.tiltFlip, featureFlags.zenFlip]);

  useEffect(() => {
    window.localStorage.setItem('cham.appLaunchSizes.v1', JSON.stringify(appLaunchSizes));
  }, [appLaunchSizes]);

  const handleRunCustomMacro = (macro: CustomMacroDef) => {
    for (const step of macro.steps) {
      if (step === 'dim-40') sendHostMessage('systemAction', { action: 'set-brightness', value: 40 });
      else if (step === 'bright-90') sendHostMessage('systemAction', { action: 'set-brightness', value: 90 });
      else if (step === 'game-mode') handleGameMode();
      else if (step === 'quick-timer-5') sendHostMessage('systemAction', { action: 'quick-timer', value: 5 });
      else if (step === 'roomba-cleanup') {
        setWorkspaces((prev) => organizeWorkspacesList(prev));
        sendHostMessage('systemAction', { action: 'roomba-cleanup' });
      } else {
        sendHostMessage('systemAction', { action: step });
      }
    }
    showToast(`Ran macro "${macro.name}" (${macro.steps.length} steps)`);
  };

  const buildFullBackupPayload = () =>
    JSON.stringify(
      {
        app: 'Cham GUI',
        version: 3,
        exportedAt: new Date().toISOString(),
        workspaces,
        theme,
        pageThemes,
        automations,
        notes,
        vaultNotes,
        customMacros,
        expenses,
        parkingPin,
        pcBridgeUrl,
      },
      null,
      2
    );

  const handleFullExportBackup = () => {
    const blob = new Blob([buildFullBackupPayload()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cham-gui-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported full Cham GUI backup JSON');
  };

  const handleFullImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '{}'));
        if (Array.isArray(parsed.workspaces)) setWorkspaces(organizeWorkspacesList(parsed.workspaces));
        if (parsed.theme) setTheme(parsed.theme);
        if (parsed.pageThemes) setPageThemes(parsed.pageThemes);
        if (parsed.automations) setAutomations(parsed.automations);
        if (typeof parsed.notes === 'string') setNotes(parsed.notes);
        if (typeof parsed.vaultNotes === 'string') setVaultNotes(parsed.vaultNotes);
        if (Array.isArray(parsed.customMacros)) setCustomMacros(parsed.customMacros);
        if (Array.isArray(parsed.expenses)) setExpenses(parsed.expenses);
        if (parsed.parkingPin !== undefined) setParkingPin(parsed.parkingPin);
        if (typeof parsed.pcBridgeUrl === 'string') setPcBridgeUrl(parsed.pcBridgeUrl);
        showToast('Restored full Cham GUI backup!');
      } catch {
        showToast('Invalid backup JSON file');
      }
    };
    reader.readAsText(file);
  };

  const handleBackupToPc = async () => {
    const base = isAndroid ? pcBridgeUrl.replace(/\/+$/, '') : 'http://127.0.0.1:8787';
    try {
      const res = await fetch(`${base}/api/backup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: buildFullBackupPayload(),
      });
      const data = (await res.json()) as { fileName?: string };
      showToast(`Saved backup to Google Drive: ${data.fileName ?? 'backup.json'}`);
    } catch {
      showToast('PC Bridge offline — use Export JSON instead');
    }
  };

  useEffect(() => {
    window.localStorage.setItem('cham.automations.v1', JSON.stringify(automations));
    sendHostMessage('setAutomations', {
      shakeAction: automations.shakeAction,
      autoPopDoorbell: automations.autoPopDoorbell,
      batteryCapAlert: automations.batteryCapAlert,
      pocketSmartEnabled: automations.pocketSmart ?? true,
      autoDropScreenshots: automations.autoDropScreenshots ?? true,
      pcBridgeUrl,
    });
  }, [automations, pcBridgeUrl]);

  // Auto-Roomba Organizer: silently file newly installed apps into the right books
  const autoSortedRef = useRef(false);
  useEffect(() => {
    if (automations.autoRoombaOrganizer && featuredItems.length > 0 && !autoSortedRef.current) {
      autoSortedRef.current = true;
      setWorkspaces((prev) => {
        const next = prev.map((w) => ({ ...w, items: [...w.items] }));
        let added = 0;
        for (const item of featuredItems) {
          const target = next.find((w) => w.id === item.workspaceId);
          if (!target) continue;
          if (!target.items.some((existing) => existing.path === item.path)) {
            target.items.push({
              id: item.id,
              name: item.name,
              path: item.path,
              kind: item.kind,
              category: item.category,
              iconUrl: item.iconUrl,
            });
            added++;
          }
        }
        return added > 0 ? next : prev;
      });
    }
  }, [automations.autoRoombaOrganizer, featuredItems]);

  // Pixel Material You Dynamic Color Extraction from Custom Page Wallpaper
  useEffect(() => {
    const wp = activePageTheme.customWallpaper;
    if (!wp) {
      setMaterialYouHex(null);
      return;
    }
    let cancelled = false;
    extractMaterialYouAccent(wp).then((hex) => {
      if (!cancelled) setMaterialYouHex(hex);
    });
    return () => {
      cancelled = true;
    };
  }, [activePageTheme.customWallpaper]);

  // Samsung Z Fold 6 Independent Cover vs. Unfolded Layout Memory
  const prevPostureRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const p = shellState.posture;
    if (p && (p === 'cover' || p === 'unfolded') && prevPostureRef.current !== p) {
      prevPostureRef.current = p;
      const savedPref = postureBookPrefs[p];
      if (typeof savedPref === 'boolean') {
        setBookOpen(savedPref);
      }
      if (automations.foldPostureAutoDual) {
        setScreenMode(p === 'unfolded' ? '2x' : '1x');
      }
    }
  }, [shellState.posture, postureBookPrefs, automations.foldPostureAutoDual]);

  useEffect(() => {
    const p = shellState.posture;
    if (p === 'cover' || p === 'unfolded') {
      setPostureBookPrefs((prev) => {
        if (prev[p] === bookOpen) return prev;
        const next = { ...prev, [p]: bookOpen };
        window.localStorage.setItem('cham.postureBookPrefs.v1', JSON.stringify(next));
        return next;
      });
    }
  }, [bookOpen, shellState.posture]);

  // Pixel AI App Predictions (Time-of-Day + Usage Frequency + Fav App)
  const aiPredictions = useMemo<PredictedAppItem[]>(() => {
    const hr = new Date().getHours();
    const period = hr < 12 ? 'Morning' : hr < 18 ? 'Afternoon' : 'Evening';
    const base: PredictedAppItem[] = [
      {
        id: 'pred-antigravity',
        name: '★ Antigravity',
        tag: 'Fav #1',
        onClick: () => sendHostMessage('systemAction', { action: 'antigravity' }),
      },
    ];
    if (hr < 12) {
      base.push(
        { id: 'pred-gmail', name: 'Gmail', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'google-gmail' }) },
        { id: 'pred-cal', name: 'Calendar', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'google-calendar' }) },
        { id: 'pred-drive', name: 'Drive', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'google-drive' }) },
        { id: 'pred-gemini', name: 'Gemini', tag: 'AI', onClick: () => sendHostMessage('systemAction', { action: 'google-gemini' }) }
      );
    } else if (hr < 18) {
      base.push(
        { id: 'pred-aistudio', name: 'AI Studio', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'google-aistudio' }) },
        { id: 'pred-gh', name: 'GitHub', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'my-github' }) },
        { id: 'pred-yt', name: 'YouTube', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'my-youtube' }) },
        { id: 'pred-msg', name: 'Messages', tag: 'Comms', onClick: () => sendHostMessage('systemAction', { action: 'messages' }) }
      );
    } else {
      base.push(
        { id: 'pred-xbox', name: 'Xbox App', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'xbox-app' }) },
        { id: 'pred-cr', name: 'Crunchyroll', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'media-crunchyroll' }) },
        { id: 'pred-yt', name: 'YouTube', tag: period, onClick: () => sendHostMessage('systemAction', { action: 'my-youtube' }) },
        { id: 'pred-ytm', name: 'YT Music', tag: 'Audio', onClick: () => sendHostMessage('systemAction', { action: 'music-ytmusic' }) }
      );
    }
    return base;
  }, []);

  // Pixel Universal Search (Installed Apps + Books + Web)
  const universalMatches = useMemo(() => {
    const q = googleQuery.trim().toLowerCase();
    if (!q) return [];
    const matches: Array<{ id: string; name: string; tag: string; onClick: () => void }> = [];
    for (const app of startMenuApps) {
      if (app.name.toLowerCase().includes(q)) {
        matches.push({
          id: `u-app-${app.id}`,
          name: app.name,
          tag: 'App',
          onClick: () => {
            sendHostMessage('openPath', { path: app.path });
            setGoogleQuery('');
          },
        });
      }
      if (matches.length >= 4) break;
    }
    for (const ws of workspaces) {
      if (ws.name.toLowerCase().includes(q)) {
        matches.push({
          id: `u-book-${ws.id}`,
          name: ws.name,
          tag: 'Book',
          onClick: () => {
            setActiveBinderId(ws.id);
            setBookOpen(true);
            setGoogleQuery('');
          },
        });
      }
    }
    return matches.slice(0, 6);
  }, [googleQuery, startMenuApps, workspaces]);

  const handleCopyClip = (text: string) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      // ignore
    }
    showToast('Copied clip to clipboard');
  };
  const activePageName = isWindowsBinder
    ? isAndroid
      ? 'All Apps'
      : 'Desktop Files'
    : activeWorkspace.name;

  const updateActivePageTheme = (patch: PageTheme) => {
    setPageThemes((prev) => ({
      ...prev,
      [activeBinderId]: { ...(prev[activeBinderId] ?? {}), ...patch },
    }));
    if (patch.backdrop) {
      setBackdrop(patch.backdrop);
    }
  };

  const stepPage = (delta: number) => {
    const idx = allPageIds.indexOf(activeBinderId);
    if (idx < 0 || allPageIds.length < 2) return;
    const nextIdx = (idx + delta + allPageIds.length) % allPageIds.length;
    setPageSlideDir(delta > 0 ? 'left' : 'right');
    setActiveBinderId(allPageIds[nextIdx]);
  };

  const handleScreenTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleScreenTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      stepPage(dx < 0 ? 1 : -1);
    } else if (dy > 85 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      setPaletteOpen(true);
      setPaletteQuery('');
      setPaletteIndex(0);
    }
  };

  const cycleBackdrop = () => {
    const idx = availableSurfaces.findIndex((o) => o.id === effectiveBackdrop);
    const next = availableSurfaces[(idx + 1) % availableSurfaces.length];
    updateActivePageTheme({ backdrop: next.id });
    showToast(`${activePageName}: ${next.label}`);
  };

  const currentSurfaceLabel =
    availableSurfaces.find((o) => o.id === effectiveBackdrop)?.label ?? 'Carbon';

  const bundledDeskTextures: Record<string, string> = {
    walnut: './desk-textures/walnut-desk.jpg',
    gunmetal: './desk-textures/gunmetal-desk.jpg',
    'cutting-mat': './desk-textures/cutting-mat-desk.jpg',
    marble: './desk-textures/marble-desk.jpg',
    mahogany: './desk-textures/mahogany-desk.jpg',
  };

  const backdropImage = activePageTheme.customWallpaper
    ? activePageTheme.customWallpaper
    : effectiveBackdrop === 'carbon'
      ? null
      : effectiveBackdrop === 'windows'
        ? shellState.wallpaperUrl
        : shellState.deskTextures?.[effectiveBackdrop] ?? bundledDeskTextures[effectiveBackdrop] ?? null;

  const displays = shellState.displays ?? [];
  const autoSwitchedDisplayRef = useRef(false);

  useEffect(() => {
    if (isAndroid || autoSwitchedDisplayRef.current || displays.length < 2) return;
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
  }, [displays, isAndroid, shellState.selectedDisplayId]);

  const cycleDisplay = () => {
    if (displays.length < 2) return;
    const idx = displays.findIndex((d) => d.id === shellState.selectedDisplayId);
    const next = displays[(idx + 1) % displays.length];
    localStorage.setItem('cham.preferredDisplay', next.id);
    sendHostMessage('setDisplay', { displayId: next.id });
    showToast(`Display: ${next.label}`);
  };
  const currentDisplay = displays.find((d) => d.id === shellState.selectedDisplayId);

  const postureClass = shellState.posture ? `posture-${shellState.posture}` : '';
  const platformClass = isAndroid ? 'platform-android' : 'platform-windows';
  const effectiveScreenMode: '1x' | '2x' | '3x' =
    shellState.posture === 'cover' ? '1x' : screenMode;

  return (
    <div
      className={`workbench-root edition-${chamEdition} backdrop-${effectiveBackdrop} accent-${effectiveAccent} stock-${effectiveCardStock} mat-${effectiveDeskMat} ${platformClass} ${postureClass} ${deskRoomMode ? 'room-mode' : ''}`}
      style={
        {
          '--tilt-x': `${deskTilt.x}px`,
          '--tilt-y': `${deskTilt.y}px`,
          '--lamp-level': `${(lampLevel / 100).toFixed(2)}`,
          ...(materialYouHex ? { '--brass-gold': materialYouHex, '--brass-bright': materialYouHex } : {}),
        } as React.CSSProperties
      }
      onClick={() => {
        if (contextMenu) setContextMenu(null);
        if (settingsOpen) setSettingsOpen(false);
        if (hubOpen) setHubOpen(false);
      }}
    >
      {isAndroid && mobileCleanMode && !bookOpen && (
        <MobilePagerShell
          timeString={timeString}
          dateString={dateString}
          telemetry={telemetry}
          workspaces={workspaces}
          allApps={desktopItems.map((d) => ({
            id: `desk-${d.path}`,
            name: d.name,
            path: d.path,
            kind: d.kind === 'folder' ? 'folder' : 'app',
            category: 'Installed',
          }))}
          unreadAlerts={notifications.items.filter((n) => !n.ongoing).length}
          notesPreview={notes}
          onOpenBinder={(wsId) => {
            setActiveBinderId(wsId);
            setBookOpen(true);
          }}
          onOpenAllApps={() => {
            setActiveBinderId('windows');
            setBookOpen(true);
          }}
          onOpenSearch={() => setPaletteOpen(true)}
          onLaunchEntry={recordAndOpen}
          onSystemAction={(action, extra) => sendHostMessage('systemAction', { action, extra })}
          onPcAction={(action) => {
            const pcBase = pcBridgeUrl.replace(/\/+$/, '');
            fetch(`${pcBase}/api/action`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action }),
            }).catch(() => {});
            showToast(`Sent "${action}" to Windows PC`);
          }}
          onOpenModal={(modal) => {
            if (modal === 'weather') setWeatherModalOpen(true);
            else if (modal === 'sigils') setSigilPadOpen(true);
            else if (modal === 'pc-link') setPcBridgeOpen(true);
            else if (modal === 'voice-ai') setVoiceAiOpen(true);
            else if (modal === 'cams') setCameraModalOpen(true);
            else if (modal === 'xbox') setXboxModalOpen(true);
            else if (modal === 'studio') setCreatorDeskOpen(true);
            else if (modal === 'alerts') setNotifModalOpen(true);
            else if (modal === 'automations') setAutomationsOpen(true);
            else if (modal === 'customizer') setCustomizerOpen(true);
            else if (modal === 'book-editor') setBookEditorOpen(true);
            else if (modal === 'control-center') setControlCenterOpen(true);
            else if (modal === 'drive') setDrivingDeckOpen(true);
            else if (modal === 'vault') setVaultModalOpen(true);
          }}
          onSwitchClassicDesk={() => {
            setMobileCleanMode(false);
            window.localStorage.setItem('cham.mobileCleanMode.v1', 'false');
          }}
        />
      )}
      {isAndroid && !mobileCleanMode && (
        <button
          type="button"
          onClick={() => {
            setMobileCleanMode(true);
            setBookOpen(false);
            window.localStorage.setItem('cham.mobileCleanMode.v1', 'true');
          }}
          style={{
            position: 'fixed',
            top: 8,
            right: 8,
            zIndex: 60,
            padding: '6px 12px',
            borderRadius: 999,
            border: '1px solid #c9a45c',
            background: '#202226',
            color: '#c9a45c',
            fontSize: '0.75rem',
            fontWeight: 600,
          }}
        >
          Clean Pages
        </button>
      )}
      {!deskRoomMode && backdropImage && (
        <img
          src={backdropImage}
          alt=""
          aria-hidden="true"
          className="desk-surface-image"
        />
      )}
      {!deskRoomMode && <div className={`desk-vignette ${effectiveBackdrop}`} aria-hidden="true" />}
      {!deskRoomMode && !isAndroid ? null : (
        !deskRoomMode && (
          <div
            className={`desk-atmosphere time-${
              now.getHours() >= 6 && now.getHours() < 11
                ? 'morning'
                : now.getHours() >= 11 && now.getHours() < 17
                  ? 'day'
                  : now.getHours() >= 17 && now.getHours() < 21
                    ? 'evening'
                    : 'night'
            } ${/rain|drizzle|shower|storm/i.test(weatherSummary) ? 'is-raining' : ''}`}
            aria-hidden="true"
          />
        )
      )}
      {!deskRoomMode && isAndroid && <div className={`ambient-aura accent-${effectiveAccent}`} aria-hidden="true" />}

      {/* #5 Overhead Warm Desk Lamp Ambient Glow (Android only for low PC GPU overhead) */}
      {isAndroid && featureFlags.showDeskLamp && lampLevel > 0 && <div className="desk-lamp-overlay" aria-hidden="true" />}

      {/* Top Header: Sleek 3-Zone Obsidian & Machined Titanium Bar + Organized Workbench Hub */}
      <header className={`shelf-header ${deskRoomMode ? 'minimal-room-header' : ''}`}>
        <div className="shelf-utility-strip">
          <div className="shelf-utility-left">
            <span className="brass-badge">
              <ExquisiteIcon name="cham" size={17} />
              <span className="brand-wordmark">{theme.brandTitle.trim() || 'CHAM GUI'}</span>
            </span>

            {!isAndroid && (
              <button
                type="button"
                className="metal-btn ghost-win-btn"
                onClick={() => sendHostMessage('toggleWindows')}
                title={`Switch back to Windows 11 (${shellState.hotkey})`}
              >
                <Monitor size={13} strokeWidth={1.9} />
                <span>Win 11</span>
              </button>
            )}
          </div>

          {!deskRoomMode && (
            <button
              type="button"
              className="desk-clock-btn"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery('');
                setPaletteIndex(0);
              }}
              title={isAndroid ? 'Search all apps and emulators' : 'Search all apps, emulators, projects, and commands (Ctrl+K)'}
            >
              <Search size={13} strokeWidth={1.75} />
              <span className="tabular">{timeString}</span>
              <span className="clock-sep">·</span>
              <span>{dateString}</span>
              {!isAndroid && <span className="kbd-chip">Ctrl K</span>}
            </button>
          )}

          <div className="shelf-utility-right">
            {isAndroid && (
              <>
                <button
                  type="button"
                  className={`metal-btn icon-chip ${creatorDeskOpen ? 'lit' : ''}`}
                  onClick={() => {
                    hapticTick();
                    setCreatorDeskOpen((o) => !o);
                  }}
                  title="Video Approval Queue (Watch, Edit Title & 1-Tap ✓ Push)"
                  aria-label="Videos"
                >
                  <Film size={15} strokeWidth={2.1} />
                  <span className="chip-label">Videos</span>
                </button>

                <button
                  type="button"
                  className={`metal-btn icon-chip ${sigilPadOpen ? 'lit' : ''}`}
                  onClick={() => {
                    hapticTick();
                    setSigilPadOpen((o) => !o);
                  }}
                  title="Gesture Sigils (Draw Runes for Xbox, Screenshot, Antigravity & More)"
                  aria-label="Sigils"
                >
                  <PenTool size={15} strokeWidth={2.1} />
                  <span className="chip-label">Sigils</span>
                </button>
              </>
            )}

            <button
              type="button"
              className={`metal-btn icon-chip ${aiKioskOpen ? 'lit' : ''}`}
              onClick={() => {
                hapticTick();
                setAiKioskOpen((o) => !o);
              }}
              title="AI Companion Kiosk & 3-Device Mesh (PC · Z Fold 6 · Z Fold 3)"
              aria-label="AI Kiosk"
            >
              <Sparkles size={15} strokeWidth={2.1} />
              <span className="chip-label">AI</span>
            </button>

            <button
              type="button"
              className={`metal-btn icon-chip hub-trigger-btn ${hubOpen ? 'lit' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                hapticTick();
                setHubOpen((o) => !o);
                setSettingsOpen(false);
              }}
              aria-expanded={hubOpen}
              title="Workbench Hub (Media, Gaming, Switchboard, Cameras & Customize)"
              aria-label="Hub"
            >
              <LayoutGrid size={15} strokeWidth={2.1} />
              <span className="chip-label">Hub</span>
              {(tvModalOpen || radioModalOpen || xboxModalOpen || utilitiesModalOpen || cameraModalOpen) && (
                <span className="hub-active-dot" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Organized Obsidian & Machined Titanium Workbench Hub Drawer */}
        {hubOpen && (
          <div
            className="workbench-hub-drawer"
            role="menu"
            aria-label="Workbench Hub"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hub-section">
              <div className="hub-section-label">MEDIA &amp; GAMING</div>
              <div className="hub-grid">
                <button
                  type="button"
                  className="hub-tile accent"
                  onClick={() => {
                    sendHostMessage('systemAction', { action: 'antigravity' });
                    setHubOpen(false);
                  }}
                >
                  <Star size={14} strokeWidth={2.2} fill="currentColor" />
                  <span>Antigravity</span>
                </button>
                <button
                  type="button"
                  className={`hub-tile ${tvModalOpen ? 'lit' : ''}`}
                  onClick={() => {
                    setTvModalOpen((o) => !o);
                    setHubOpen(false);
                  }}
                >
                  <ExquisiteIcon name="media" size={16} />
                  <span>TV</span>
                </button>
                <button
                  type="button"
                  className={`hub-tile ${radioModalOpen ? 'lit' : ''}`}
                  onClick={() => {
                    setRadioModalOpen((o) => !o);
                    setHubOpen(false);
                  }}
                >
                  <ExquisiteIcon name="ytmusic" size={16} />
                  <span>Radio</span>
                </button>
                <button
                  type="button"
                  className={`hub-tile ${xboxModalOpen ? 'lit' : ''}`}
                  onClick={() => {
                    setXboxModalOpen((o) => !o);
                    setHubOpen(false);
                  }}
                >
                  <ExquisiteIcon name="emulators" size={16} />
                  <span>Xbox</span>
                </button>
              </div>
            </div>

            <div className="hub-section">
              <div className="hub-section-label">DESK &amp; CAMERAS</div>
              <div className="hub-grid">
                <button
                  type="button"
                  className={`hub-tile ${utilitiesModalOpen ? 'lit' : ''}`}
                  onClick={() => {
                    setUtilitiesModalOpen((o) => !o);
                    setHubOpen(false);
                  }}
                >
                  <ExquisiteIcon name="labs" size={16} />
                  <span>Tools</span>
                </button>
                <button
                  type="button"
                  className={`hub-tile ${widgetStudioOpen ? 'lit' : ''}`}
                  onClick={() => {
                    setWidgetStudioOpen((o) => !o);
                    setHubOpen(false);
                  }}
                >
                  <LayoutGrid size={14} strokeWidth={2} />
                  <span>My Widgets</span>
                </button>
                <button
                  type="button"
                  className={`hub-tile ${cameraModalOpen ? 'lit' : ''}`}
                  onClick={() => {
                    setCameraModalOpen((o) => !o);
                    setHubOpen(false);
                  }}
                >
                  <ExquisiteIcon name="cameras" size={16} />
                  <span>Cams</span>
                </button>
                {!deskRoomMode && (
                  <button
                    type="button"
                    className={`hub-tile ${weatherOpen || weatherModalOpen ? 'lit' : ''}`}
                    onClick={() => {
                      if (isAndroid) setWeatherModalOpen((o) => !o);
                      else setWeatherOpen((o) => !o);
                      setHubOpen(false);
                    }}
                  >
                    <ExquisiteIcon name="weather" size={16} />
                    <span className="tabular">{weatherSummary || 'Weather'}</span>
                  </button>
                )}
                {!isAndroid && (
                  <button
                    type="button"
                    className={`hub-tile ${notepadOpen ? 'lit' : ''}`}
                    onClick={() => {
                      setNotepadOpen((o) => !o);
                      setHubOpen(false);
                    }}
                  >
                    <StickyNote size={14} strokeWidth={1.9} />
                    <span>Desk Pad</span>
                  </button>
                )}
                {!deskRoomMode && (
                  <button
                    type="button"
                    className="hub-tile"
                    onClick={() => {
                      if (isWindowsBinder) setActiveBinderId(workspaces[0].id);
                      setAddSource('apps');
                      setAddQuery('');
                      setAddModalOpen(true);
                      setHubOpen(false);
                    }}
                  >
                    <Plus size={14} strokeWidth={2} />
                    <span>Add App</span>
                  </button>
                )}
              </div>
            </div>

            <div className="hub-section">
              <div className="hub-section-label">
                <SlidersHorizontal size={10} /> PHYSICAL &amp; MOTION
              </div>
              <div className="physical-switches-grid">
                <button
                  type="button"
                  className={`brass-flip-switch ${lampLevel > 0 ? 'on' : ''}`}
                  onClick={() => {
                    hapticSwitch();
                    setLampLevel((v) => (v > 0 ? 0 : 65));
                  }}
                >
                  <span className="switch-housing"><span className="switch-toggle" /></span>
                  <span className="switch-label"><Sun size={10} /> Lamp</span>
                </button>
                <button
                  type="button"
                  className={`brass-flip-switch ${tiltFlipEnabled ? 'on' : ''}`}
                  onClick={() => {
                    hapticSwitch();
                    setTiltFlipEnabled((v) => {
                      const next = !v;
                      showToast(next ? 'Tilt-to-Flip Motion ON — flick wrist to turn pages' : 'Tilt-to-Flip OFF');
                      return next;
                    });
                  }}
                >
                  <span className="switch-housing"><span className="switch-toggle" /></span>
                  <span className="switch-label"><RotateCw size={10} /> Tilt</span>
                </button>
                <button
                  type="button"
                  className={`brass-flip-switch ${telemetry?.keepAwake ? 'on' : ''}`}
                  onClick={() => {
                    hapticSwitch();
                    sendHostMessage('systemAction', { action: 'toggle-awake' });
                  }}
                >
                  <span className="switch-housing"><span className="switch-toggle" /></span>
                  <span className="switch-label"><Eye size={10} /> Awake</span>
                </button>
                <button
                  type="button"
                  className="brass-flip-switch"
                  onClick={() => {
                    hapticSwitch();
                    handleGameMode();
                    setHubOpen(false);
                  }}
                >
                  <span className="switch-housing"><span className="switch-toggle" /></span>
                  <span className="switch-label"><Gamepad2 size={10} /> Game</span>
                </button>
              </div>

              <div className="hub-grid">
                <button
                  type="button"
                  className="hub-tile accent"
                  onClick={() => {
                    hapticTick();
                    setHubOpen(false);
                    setSigilPadOpen(true);
                  }}
                >
                  <PenTool size={17} strokeWidth={2.1} />
                  <span>Sigils</span>
                </button>
                <button
                  type="button"
                  className="hub-tile"
                  onClick={() => {
                    hapticSwitch();
                    setHubOpen(false);
                    sendHostMessage('systemAction', { action: 'take-screenshot' });
                  }}
                >
                  <Camera size={17} strokeWidth={2} />
                  <span>Shot</span>
                </button>
              </div>

              {/* #4 Draggable Knurled Brass Rotary Dimmer Dial */}
              <div className="rotary-dial-row">
                <div
                  className="rotary-dial-knob"
                  role="slider"
                  aria-label="Desk Lamp Brass Rotary Dimmer"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={lampLevel}
                  tabIndex={0}
                  style={{ '--dial-deg': `${-135 + (lampLevel / 100) * 270}deg` } as React.CSSProperties}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dialDragRef.current = { startX: e.clientX, startVal: lampLevel, lastTick: Math.floor(lampLevel / 10) };
                  }}
                  onPointerMove={(e) => {
                    if (!dialDragRef.current) return;
                    const delta = (e.clientX - dialDragRef.current.startX) * 0.9;
                    const next = Math.max(0, Math.min(100, Math.round(dialDragRef.current.startVal + delta)));
                    const bucket = Math.floor(next / 10);
                    if (bucket !== dialDragRef.current.lastTick) {
                      dialDragRef.current.lastTick = bucket;
                      hapticTick();
                    }
                    setLampLevel(next);
                  }}
                  onPointerUp={() => {
                    dialDragRef.current = null;
                  }}
                >
                  <span className="rotary-dial-notch" />
                </div>
                <div className="rotary-dial-info">
                  <span className="rotary-dial-title">BRASS LAMP DIMMER</span>
                  <span className="rotary-dial-sub tabular">Drag knob left/right · {lampLevel}% warmth</span>
                </div>
              </div>
            </div>

            <div className="hub-section">
              <div className="hub-section-label">WORKSPACE &amp; CUSTOMIZE</div>
              {!deskRoomMode && (
                <div className="hub-layout-row">
                  <span className="hub-row-caption">Split Layout</span>
                  <div className="screen-mode-pills" role="group" aria-label="Screen layout mode">
                    {(isAndroid ? (['1x', '2x'] as const) : (['1x', '2x', '3x'] as const)).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`screen-mode-pill ${screenMode === mode ? 'active' : ''}`}
                        onClick={() => {
                          setScreenMode(mode);
                          showToast(
                            mode === '1x'
                              ? 'Single Screen'
                              : mode === '2x'
                                ? 'Dual Screen Split (2×)'
                                : 'Tri-Screen Command Center (3×)'
                          );
                        }}
                      >
                        {mode.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="hub-grid">
                <button
                  type="button"
                  className="hub-tile"
                  onClick={() => {
                    const order: Array<'heritage' | 'obsidian' | 'blueprint' | 'crimson'> = [
                      'obsidian',
                      'heritage',
                      'blueprint',
                      'crimson',
                    ];
                    const next = order[(order.indexOf(chamEdition) + 1) % order.length];
                    setChamEdition(next);
                    showToast(`Cham Edition: ${next.toUpperCase()}`);
                  }}
                >
                  <Palette size={14} strokeWidth={2} />
                  <span>{chamEdition.charAt(0).toUpperCase() + chamEdition.slice(1)}</span>
                </button>
                {!isAndroid && (
                  <button type="button" className="hub-tile" onClick={cycleBackdrop}>
                    <Layers size={14} strokeWidth={1.9} />
                    <span>{currentSurfaceLabel}</span>
                  </button>
                )}
                {!deskRoomMode && displays.length > 1 && (
                  <button type="button" className="hub-tile" onClick={cycleDisplay}>
                    <Monitor size={14} strokeWidth={1.9} />
                    <span>{currentDisplay?.label ?? 'Display'}</span>
                  </button>
                )}
                {!isAndroid && (
                  <button
                    type="button"
                    className="hub-tile"
                    onClick={() => {
                      setCustomizerOpen(true);
                      setHubOpen(false);
                    }}
                  >
                    <Palette size={14} strokeWidth={1.9} />
                    <span>Customize</span>
                  </button>
                )}
                <button
                  type="button"
                  className="hub-tile accent"
                  onClick={() => {
                    hapticTick();
                    setHubOpen(false);
                    setOptionsOpen(true);
                  }}
                >
                  <SlidersHorizontal size={16} strokeWidth={2.1} />
                  <span>Options</span>
                </button>
                <button
                  type="button"
                  className="hub-tile"
                  onClick={() => {
                    setHubOpen(false);
                    setSettingsOpen(true);
                  }}
                >
                  <SlidersHorizontal size={14} strokeWidth={1.9} />
                  <span>{isAndroid ? 'Setup' : 'Desk Setup'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Physical Wooden Binder Shelf (Classic Mode only — tucked into Bookcase in Desk Room Mode) */}
        {!deskRoomMode && (
          <nav className="binder-shelf" aria-label="Studio Binders">
          <div className="binder-row" role="tablist">
            {workspaces.map((ws) => {
              const active = bookOpen && activeBinderId === ws.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  draggable
                  onDragStart={() => setDraggedBookId(ws.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedBookId) handleReorderBookOnShelf(draggedBookId, ws.id);
                    setDraggedBookId(null);
                  }}
                  onDragEnd={() => setDraggedBookId(null)}
                  className={`binder-spine ${active ? 'pulled' : ''}`}
                  style={{ '--spine-color': ws.spineColor } as React.CSSProperties}
                  onClick={() => {
                    playBrassClick();
                    if (active) {
                      setBookOpen(false);
                      showToast(`Shelved "${ws.name}"`);
                    } else {
                      setActiveBinderId(ws.id);
                      setBookOpen(true);
                    }
                  }}
                >
                  <span className="spine-band top" aria-hidden="true" />
                  <ExquisiteIcon name={binderIconName(ws.id)} size={22} className="spine-jewel" />
                  <span className="spine-plate">
                    <span className="spine-code tabular">{ws.code}</span>
                    <span className="spine-name">{ws.name}</span>
                  </span>
                  <span className="spine-count tabular">{ws.items.length}</span>
                  <span className="spine-hole" aria-hidden="true" />
                </button>
              );
            })}

            <button
              type="button"
              role="tab"
              aria-selected={bookOpen && isWindowsBinder}
              className={`binder-spine ${bookOpen && isWindowsBinder ? 'pulled' : ''}`}
              style={{ '--spine-color': '#3A3F4A' } as React.CSSProperties}
              onClick={() => {
                if (bookOpen && isWindowsBinder) {
                  setBookOpen(false);
                } else {
                  setActiveBinderId('windows');
                  setBookOpen(true);
                }
              }}
            >
              <span className="spine-band top" aria-hidden="true" />
              <ExquisiteIcon name="all-apps" size={22} className="spine-jewel" />
              <span className="spine-plate">
                <span className="spine-code tabular">{isAndroid ? 'APPS' : 'WIN 11'}</span>
                <span className="spine-name">{isAndroid ? 'All Apps' : 'Desktop Files'}</span>
              </span>
              <span className="spine-count tabular">{desktopItems.length}</span>
              <span className="spine-hole" aria-hidden="true" />
            </button>

            <button
              type="button"
              className="binder-spine add-book-spine"
              style={{ '--spine-color': '#2B303B' } as React.CSSProperties}
              onClick={() => {
                setNewBookOpen(true);
                setBookcaseOpen(true);
              }}
              title="Add a new custom book to your shelf"
            >
              <span className="spine-band top" aria-hidden="true" />
              <Plus size={18} strokeWidth={2.2} />
              <span className="spine-plate">
                <span className="spine-code tabular">NEW</span>
                <span className="spine-name">Add Book</span>
              </span>
            </button>

            <button
              type="button"
              className="binder-spine add-book-spine"
              style={{ '--spine-color': '#2B1B3D' } as React.CSSProperties}
              onClick={() => setVaultModalOpen(true)}
              title="Open PIN-Locked HyperOS Secret Vault"
            >
              <span className="spine-band top" aria-hidden="true" />
              <Lock size={16} strokeWidth={2.2} />
              <span className="spine-plate">
                <span className="spine-code tabular">PIN</span>
                <span className="spine-name">Vault</span>
              </span>
            </button>
          </div>
          <div className="shelf-ledge" aria-hidden="true" />
        </nav>
        )}

        {!deskRoomMode && (
          <FlagshipBar
            dateString={dateString}
            weatherSummary={weatherSummary}
            telemetry={telemetry}
            notifications={notifications}
            onOpenNotifications={() => setNotifModalOpen(true)}
            onOpenControlCenter={() => setControlCenterOpen(true)}
            onOpenAutomations={() => setAutomationsOpen(true)}
            onOpenAiDesk={() => setAiDeskOpen(true)}
            onOpenAiCamera={() => setAiCameraOpen(true)}
            onOpenVoiceAi={() => setVoiceAiOpen(true)}
            onOpenInterpreter={() => setInterpreterOpen(true)}
            onOpenQrShare={() => setQrShareOpen(true)}
            onOpenCreatorDesk={() => setCreatorDeskOpen(true)}
            onOpenPcBridge={() => setPcBridgeOpen(true)}
            onOpenDrivingDeck={() => setDrivingDeckOpen(true)}
            onOpenParkingExpense={() => setParkingModalOpen(true)}
            onOpenSketchPad={() => setSketchPadOpen(true)}
            onOpenAudioViz={() => setAudioVizOpen(true)}
            onOpenStudyQuiz={() => setStudyQuizOpen(true)}
            onOpenReaderTutor={() => setReaderTutorOpen(true)}
            onOpenDiceWheel={() => setDiceWheelOpen(true)}
            onQuickShare={() => {
              const shareBody = notes.trim() || clipboardHistory[0] || 'Cham GUI — Chase Hamilton (@chaseham00)';
              sendHostMessage('systemAction', { action: 'share-text', extra: shareBody });
              showToast('1-Tap Share opened');
            }}
            onOpenCalendar={() => sendHostMessage('systemAction', { action: 'google-calendar' })}
            onSongSearch={() => sendHostMessage('systemAction', { action: 'song-search' })}
            onMediaPlayPause={() => sendHostMessage('systemAction', { action: 'media-play-pause' })}
          />
        )}

        {!deskRoomMode && isAndroid && (
          <div className="google-gemini-bar">
            <form
              className="google-search-pill"
              onSubmit={(e) => {
                e.preventDefault();
                sendHostMessage('systemAction', {
                  action: 'google-search',
                  extra: googleQuery.trim(),
                });
                setGoogleQuery('');
              }}
            >
              <Search size={14} strokeWidth={2} className="google-search-icon" />
              <input
                type="text"
                value={googleQuery}
                onChange={(e) => setGoogleQuery(e.target.value)}
                placeholder="Search apps, books, or Google..."
                aria-label="Universal Google and App Search"
              />
              {googleQuery.trim().length > 0 && (
                <button type="submit" className="google-go-btn">
                  Go
                </button>
              )}
              <button
                type="button"
                className="google-mic-btn"
                onClick={() => sendHostMessage('systemAction', { action: 'voice-assistant' })}
                aria-label="Voice Assistant"
                title="Gemini Voice / Assistant"
              >
                <Mic size={14} strokeWidth={2} />
              </button>
            </form>
            {universalMatches.length > 0 && (
              <div className="universal-search-dropdown" role="listbox" aria-label="Instant matches">
                {universalMatches.map((m) => (
                  <button key={m.id} type="button" className="universal-match-chip" onClick={m.onClick}>
                    <span>{m.name}</span>
                    <span className="universal-match-tag">{m.tag}</span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="gemini-pill-btn"
              onClick={() => sendHostMessage('systemAction', { action: 'gemini' })}
              title="Open Gemini"
            >
              <Sparkles size={14} strokeWidth={2} />
              <span>Gemini</span>
            </button>
          </div>
        )}
      </header>

      {/* Center: Interactive Studio Desk Room OR Classic Binder Mat */}
      {deskRoomMode ? (
        <main className="desk-surface room-surface">
          <StudioDesk
            books={workspaces.map((ws) => ({
              id: ws.id,
              name: ws.name,
              code: ws.code,
              spineColor: ws.spineColor,
              count: ws.items.length,
            }))}
            timeString={timeString}
            dateString={dateString}
            weatherSummary={weatherSummary}
            batteryPercent={telemetry?.batteryPercent ?? null}
            torchEnabled={Boolean(telemetry?.torchEnabled)}
            isAndroid={isAndroid}
            onOpenBookcase={(bookId) => {
              if (bookId) setActiveBinderId(bookId);
              setBookcaseOpen(true);
            }}
            onOpenApps={() => {
              setActiveBinderId('windows');
              setBookcaseOpen(true);
            }}
            onOpenNotepad={() => setNotepadModalOpen(true)}
            onOpenCameras={() => setCameraModalOpen(true)}
            onOpenWeather={() => setWeatherModalOpen(true)}
            onToggleConsole={() => setConsoleOpen((o) => !o)}
            onGoogleSearch={(q) => {
              if (isAndroid) {
                sendHostMessage('systemAction', { action: 'google-search', extra: q.trim() });
              } else {
                const url = q.trim()
                  ? `https://www.google.com/search?q=${encodeURIComponent(q.trim())}`
                  : 'https://www.google.com';
                sendHostMessage('openPath', { path: url });
              }
            }}
            onOpenGemini={() => {
              if (isAndroid) sendHostMessage('systemAction', { action: 'gemini' });
              else sendHostMessage('openPath', { path: 'https://gemini.google.com' });
            }}
            onVoiceAssistant={() => sendHostMessage('systemAction', { action: 'voice-assistant' })}
            onQuickUrl={(url) => sendHostMessage('openPath', { path: url })}
            onMediaAction={(action) => sendHostMessage('systemAction', { action })}
            onRoombaClean={() => {
              handleAutoSortAllApps();
              sendHostMessage('systemAction', { action: 'roomba-cleanup' });
              showToast('Roomba sweeping — Apps sorted & Device Care opened');
            }}
          />
        </main>
      ) : (
      <main
        className={`desk-surface mode-${effectiveScreenMode} ${!bookOpen ? 'table-clear' : ''}`}
        onTouchStart={handleScreenTouchStart}
        onTouchEnd={handleScreenTouchEnd}
      >
        {!bookOpen ? (
          <div className="clear-table-space">
            {clearDeskView === '3d' ? (
              <Desk3DStage
                onOpenHub={(hub: DeskHubId) => {
                  if (hub === 'antigravity') {
                    sendHostMessage('systemAction', { action: 'antigravity' });
                  } else if (hub === 'tv') {
                    setTvModalOpen(true);
                  } else if (hub === 'radio') {
                    setRadioModalOpen(true);
                  } else if (hub === 'xbox') {
                    setXboxModalOpen(true);
                  } else if (hub === 'tools') {
                    setUtilitiesModalOpen(true);
                  } else if (hub === 'camera') {
                    setCameraModalOpen(true);
                  }
                }}
                onAction={(action) => {
                  if (action === 'roomba-cleanup') {
                    handleAutoSortAllApps();
                    sendHostMessage('systemAction', { action: 'roomba-cleanup' });
                    showToast('Roomba sweeping — Apps sorted & Device Care opened');
                    return;
                  }
                  sendHostMessage('systemAction', { action });
                }}
                onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
                onGameMode={handleGameMode}
                onOpenNotepad={() => setNotepadModalOpen(true)}
                onOpenGoogleBook={() => {
                  setActiveBinderId('google');
                  setBookOpen(true);
                }}
              />
            ) : (
              <div className="clear-table-objects">
                <MiniDeskTv
                  onMediaAction={(action) => sendHostMessage('systemAction', { action })}
                  onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
                />
                <DeskRadio
                  isAndroid={isAndroid}
                  onAction={(action) => sendHostMessage('systemAction', { action })}
                  onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
                />
                <DeskUtilities
                  isAndroid={isAndroid}
                  pcUrl={pcBridgeUrl}
                  torchEnabled={Boolean(telemetry?.torchEnabled)}
                  clipboardHistory={clipboardHistory}
                  onCopyClip={handleCopyClip}
                  onAction={(action, value) => {
                    if (action === 'roomba-cleanup') {
                      handleAutoSortAllApps();
                      sendHostMessage('systemAction', { action: 'roomba-cleanup' });
                      showToast('Roomba sweeping — Apps sorted & Device Care opened');
                      return;
                    }
                    sendHostMessage('systemAction', value !== undefined ? { action, value } : { action });
                  }}
                  onOpenNotepad={() => setNotepadModalOpen(true)}
                />
                <DeskXbox
                  isAndroid={isAndroid}
                  onAction={(action) => sendHostMessage('systemAction', { action })}
                  onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
                  onGameMode={handleGameMode}
                />
              </div>
            )}
            <div className="clear-table-pill">
              <span>Tap any 3D object or attached app · Books on top shelf</span>
              <button
                type="button"
                className="metal-btn"
                onClick={() => setClearDeskView((v) => (v === '3d' ? 'widgets' : '3d'))}
                title="Switch between 3D Desk Objects and Inline Widgets"
              >
                {clearDeskView === '3d' ? 'Widgets View' : '3D Objects'}
              </button>
              <button
                type="button"
                className="metal-btn primary"
                onClick={() => setBookOpen(true)}
              >
                Open {activePageName}
              </button>
            </div>
          </div>
        ) : (
        <div
          className={`leather-mat ${deckLayout === 'book' && effectiveScreenMode === '1x' ? 'bare-desk-book' : ''} ${pageSlideDir ? `slide-${pageSlideDir}` : ''}`}
        >
          <BinderDeck
            binderTitle={
              isWindowsBinder
                ? isAndroid
                  ? 'All Android Apps'
                  : 'Windows 11 Desktop'
                : activeWorkspace.name
            }
            binderColor={isWindowsBinder ? '#3A3F4A' : activeWorkspace.spineColor}
            binderCode={
              isWindowsBinder ? (isAndroid ? 'ALL APPS' : 'WIN 11 SYNC') : activeWorkspace.code
            }
            items={currentDeckItems}
            usageCounts={usageCounts}
            layoutMode={effectiveScreenMode === '1x' ? deckLayout : 'flat'}
            isTouchDevice={isAndroid}
            showAlphaBar={isWindowsBinder && isAndroid}
            bookIndexTabs={workspaces.map((ws) => ({
              id: ws.id,
              shortLabel:
                ws.id === 'ai'
                  ? 'AI'
                  : ws.id === 'google'
                    ? 'G'
                    : ws.id === 'emulators'
                      ? 'XBX'
                      : ws.id === 'studio'
                        ? '3D'
                        : ws.id === 'creator'
                          ? 'MED'
                          : ws.id === 'certs'
                            ? 'LAB'
                            : ws.id === 'samsung-pro'
                              ? 'PRO'
                              : ws.id === 'cham-manual'
                                ? 'MAN'
                                : ws.name.slice(0, 3).toUpperCase(),
              color: ws.spineColor,
              active: !isWindowsBinder && activeBinderId === ws.id,
            }))}
            onSelectIndexTab={(id) => {
              playBrassClick();
              setActiveBinderId(id);
              setBookOpen(true);
            }}
            onPullBookmark={
              featureFlags.showBookmark
                ? () => {
                    if (activeBinderId === 'ai') {
                      setCreatorDeskOpen(true);
                      showToast('Bookmark → Video Approval Queue');
                    } else {
                      setActiveBinderId('ai');
                      setBookOpen(true);
                      showToast('Bookmark → ★ Antigravity (VOL 01)');
                    }
                  }
                : undefined
            }
            onAutoSortAll={isAndroid ? handleAutoSortAllApps : undefined}
            onCloseBook={() => {
              setBookOpen(false);
              showToast(`Shelved "${activePageName}"`);
            }}
            onManageBook={
              isWindowsBinder
                ? undefined
                : () => {
                    setBookEditorOpen(true);
                  }
            }
            onToggleLayout={() =>
              setDeckLayout((m) =>
                m === 'book' ? 'fan' : m === 'fan' ? 'flat' : m === 'flat' ? 'wallet' : 'book'
              )
            }
            onAddClick={() => {
              if (isWindowsBinder) setActiveBinderId(workspaces[0].id);
              setAddModalOpen(true);
              setAddQuery('');
            }}
            onOpenItem={recordAndOpen}
            onHoldHalfItem={handleHoldHalfOpen}
            onReorderDrop={isWindowsBinder ? undefined : handleReorderDrop}
            onContextItem={(e, item) => {
              e.preventDefault();
              e.stopPropagation();
              setContextMenu({
                x: Math.min(e.clientX, window.innerWidth - 210),
                y: Math.min(e.clientY, window.innerHeight - 170),
                item,
                source: isWindowsBinder ? 'windows-desktop' : 'cham',
              });
            }}
            renderIcon={(kind, iconUrl) => renderIcon(kind, iconUrl, 'lg')}
          />

          <div className="page-dots-bar" aria-label="Home screen pages">
            <button
              type="button"
              className="page-nav-arrow"
              onClick={() => stepPage(-1)}
              aria-label="Previous screen"
            >
              <ChevronLeft size={14} strokeWidth={2} />
            </button>
            <div className="page-dots-track">
              {allPageIds.map((pid) => {
                const ws = workspaces.find((w) => w.id === pid);
                const label = ws ? ws.name : isAndroid ? 'All Apps' : 'Desktop Files';
                const active = pid === activeBinderId;
                return (
                  <button
                    key={pid}
                    type="button"
                    className={`page-dot ${active ? 'active' : ''}`}
                    onClick={() => setActiveBinderId(pid)}
                    aria-label={label}
                    title={label}
                  />
                );
              })}
            </div>
            <button
              type="button"
              className="page-nav-arrow"
              onClick={() => stepPage(1)}
              aria-label="Next screen"
            >
              <ChevronRight size={14} strokeWidth={2} />
            </button>
          </div>
        </div>
        )}

        {bookOpen && (effectiveScreenMode === '2x' || effectiveScreenMode === '3x') && (
          <div
            className={`leather-mat secondary-pane accent-${secondaryAccent} stock-${secondaryCardStock} mat-${secondaryDeskMat}`}
          >
            <div className="secondary-pane-bar">
              <div className="secondary-pane-controls">
                <button
                  type="button"
                  className="secondary-ctrl-btn"
                  onClick={() => {
                    hapticPageFlip();
                    const idx = allPageIds.indexOf(secondaryBinderId);
                    const nextIdx = (idx - 1 + allPageIds.length) % allPageIds.length;
                    setSecondaryBinderId(allPageIds[nextIdx]);
                  }}
                  title="Previous Screen 2 Book / Apps"
                  aria-label="Previous Screen 2"
                >
                  <ChevronLeft size={15} strokeWidth={2.4} />
                </button>
                <span className="secondary-pane-tag">2</span>
                <button
                  type="button"
                  className="secondary-ctrl-btn"
                  onClick={() => {
                    hapticPageFlip();
                    const idx = allPageIds.indexOf(secondaryBinderId);
                    const nextIdx = (idx + 1) % allPageIds.length;
                    setSecondaryBinderId(allPageIds[nextIdx]);
                  }}
                  title="Cycle Next Screen 2 Book / Apps"
                  aria-label="Next Screen 2"
                >
                  <ChevronRight size={15} strokeWidth={2.4} />
                </button>
              </div>

              <div className="secondary-pane-pills">
                {allPageIds.map((pid) => {
                  const ws = workspaces.find((w) => w.id === pid);
                  const label = ws ? ws.name : isAndroid ? 'All Apps' : 'Desktop';
                  return (
                    <button
                      key={pid}
                      type="button"
                      className={`secondary-pill ${secondaryBinderId === pid ? 'active' : ''}`}
                      onClick={() => {
                        hapticTick();
                        setSecondaryBinderId(pid);
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="secondary-pane-controls">
                <button
                  type="button"
                  className="secondary-ctrl-btn"
                  onClick={() => {
                    hapticSwitch();
                    const prevPrimary = activeBinderId;
                    setActiveBinderId(secondaryBinderId);
                    setSecondaryBinderId(prevPrimary);
                    showToast('Swapped Screen 1 ⇄ Screen 2');
                  }}
                  title="Swap Screen 1 and Screen 2"
                  aria-label="Swap Screens"
                >
                  <RefreshCw size={13} strokeWidth={2.3} />
                </button>
                <button
                  type="button"
                  className="secondary-ctrl-btn close-x"
                  onClick={() => {
                    hapticSwitch();
                    setScreenMode(effectiveScreenMode === '3x' ? '2x' : '1x');
                    showToast('Closed Screen 2');
                  }}
                  title="Close Screen 2"
                  aria-label="Close Screen 2"
                >
                  <X size={15} strokeWidth={2.6} />
                </button>
              </div>
            </div>
            <BinderDeck
              binderTitle={
                isSecondaryWindows
                  ? isAndroid
                    ? 'All Android Apps'
                    : 'Windows 11 Desktop'
                  : secondaryWorkspace.name
              }
              binderColor={isSecondaryWindows ? '#3A3F4A' : secondaryWorkspace.spineColor}
              binderCode={
                isSecondaryWindows ? (isAndroid ? 'ALL APPS' : 'WIN 11') : secondaryWorkspace.code
              }
              items={secondaryDeckItems}
              usageCounts={usageCounts}
              layoutMode="flat"
              isTouchDevice={isAndroid}
              onToggleLayout={() => setScreenMode('1x')}
              onAddClick={() => {
                if (!isSecondaryWindows) setActiveBinderId(secondaryWorkspace.id);
                setAddModalOpen(true);
                setAddQuery('');
              }}
              onOpenItem={recordAndOpen}
              onContextItem={(e, item) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({
                  x: Math.min(e.clientX, window.innerWidth - 210),
                  y: Math.min(e.clientY, window.innerHeight - 170),
                  item,
                  source: isSecondaryWindows ? 'windows-desktop' : 'cham',
                });
              }}
              renderIcon={(kind, iconUrl) => renderIcon(kind, iconUrl, 'lg')}
            />
          </div>
        )}

        {(effectiveScreenMode === '3x' ||
          (effectiveScreenMode === '1x' && (weatherOpen || notepadOpen))) && (
          <div className={`desk-side-rail ${effectiveScreenMode === '3x' ? 'tri-column' : ''}`}>
            <SmartWidgetStack
              predictions={aiPredictions}
              notifications={notifications}
              clipboardHistory={clipboardHistory}
              telemetry={telemetry}
              onOpenNotifications={() => setNotifModalOpen(true)}
              onCopyClip={handleCopyClip}
              onRoombaBoost={() => {
                handleAutoSortAllApps();
                sendHostMessage('systemAction', { action: 'roomba-cleanup' });
                showToast('Roomba RAM Boost & Device Care complete');
              }}
            />
            <PersonalWidgetDeck
              mode="rail"
              onOpenPath={(path) => sendHostMessage('openPath', { path })}
              onCopyText={handleCopyClip}
              onOpenStudio={() => setWidgetStudioOpen(true)}
              onOpenStudyQuiz={() => setStudyQuizOpen(true)}
              onToast={showToast}
            />
            <MiniDeskTv
              onMediaAction={(action) => sendHostMessage('systemAction', { action })}
              onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
              compact
            />
            <CameraWidget
              onLaunchCamera={handleLaunchCamera}
              onSmartHomeAction={(action) => sendHostMessage('systemAction', { action })}
              compact
            />
            {(effectiveScreenMode === '3x' || weatherOpen) && (
              <WeatherWidget
                onClose={() => setWeatherOpen(false)}
                onSummaryChange={setWeatherSummary}
              />
            )}
            {(effectiveScreenMode === '3x' || notepadOpen) && (
              <DeskNotepad
                value={notes}
                onChange={setNotes}
                onShare={handleShareNotes}
                onClose={() => setNotepadOpen(false)}
              />
            )}
          </div>
        )}
      </main>
      )}

      {/* Bottom: Slide-Up Analog Hardware Control Console + Pure Iconic Floating Dock + Tuck Handle */}
      <div className={`desk-bottom-rig ${dockTucked ? 'dock-tucked' : ''}`}>
        <button
          type="button"
          className="dock-tuck-handle"
          onClick={() => {
            hapticTick();
            setDockTucked((t) => {
              const next = !t;
              try {
                window.localStorage.setItem('cham.dockTucked.v1', next ? '1' : '0');
              } catch {
                // ignore
              }
              return next;
            });
          }}
          title={dockTucked ? 'Show Bottom Dock' : 'Tuck Bottom Dock for Maximum Desk Space'}
          aria-label={dockTucked ? 'Show Bottom Dock' : 'Tuck Bottom Dock'}
        >
          <span className="dock-tuck-bar" />
        </button>

        {!dockTucked && (
        <>
        <AnalogConsole
          open={consoleOpen}
          onToggleOpen={() => setConsoleOpen((o) => !o)}
          shellState={shellState}
          telemetry={telemetry}
          timeString={timeString}
          dateString={dateString}
          onSwitchToWindows={() => sendHostMessage('toggleWindows')}
          onToggleReplaceMode={() =>
            sendHostMessage('setMode', { replaceWindows: !shellState.replaceMode })
          }
          onToggleAutoStart={() => {
            const next = !shellState.autoStartEnabled;
            sendHostMessage('setAutoStart', { enabled: next });
            showToast(next ? 'Auto-start enabled' : 'Auto-start disabled');
          }}
          onSystemAction={(action, value) => {
            if (action === 'game-mode') {
              handleGameMode();
              return;
            }
            if (action === 'roomba-cleanup') {
              handleAutoSortAllApps();
              sendHostMessage('systemAction', { action: 'roomba-cleanup' });
              showToast('Roomba sweeping — Apps sorted & Device Care opened');
              return;
            }
            sendHostMessage('systemAction', value !== undefined ? { action, value } : { action });
          }}
        />

        <nav
          className="dock-rail icon-only floating-iconic-dock"
          aria-label="Cham GUI iconic bottom dock"
        >
          <button
            type="button"
            className="dock-key primary"
            onClick={() => {
              if (isWindowsBinder) setActiveBinderId(workspaces[0].id);
              setAddSource('apps');
              setAddQuery('');
              setAddModalOpen(true);
            }}
            title="Open full App List & add apps to screen"
          >
            <ExquisiteIcon name="applist" size={20} />
            <span>App List</span>
          </button>

          {!isAndroid && (
            <form
              className="dock-search-bar"
              onSubmit={(e) => {
                e.preventDefault();
                setPaletteQuery(dockSearch);
                setPaletteIndex(0);
                setPaletteOpen(true);
              }}
            >
              <Search size={13} strokeWidth={2} className="dock-search-icon" />
              <input
                type="text"
                value={dockSearch}
                onChange={(e) => setDockSearch(e.target.value)}
                onFocus={() => {
                  if (dockSearch.trim().length > 0) {
                    setPaletteQuery(dockSearch);
                    setPaletteOpen(true);
                  }
                }}
                placeholder="Search apps, emulators..."
                aria-label="Search app list"
              />
            </form>
          )}

          <span className="dock-sep" aria-hidden="true" />

          <button
            type="button"
            className="dock-key fav-antigravity-key"
            onClick={() => sendHostMessage('systemAction', { action: 'antigravity' })}
            title="★ Favorite App — Antigravity"
          >
            <Star size={18} strokeWidth={2.2} fill="currentColor" />
            <span>Antigravity</span>
          </button>

          {isAndroid && (
            <>
              <div
                className={`dock-hover-wrap ${hoveredComms === 'contacts' ? 'open' : ''}`}
                onMouseEnter={() => setHoveredComms('contacts')}
                onMouseLeave={() => setHoveredComms((cur) => (cur === 'contacts' ? null : cur))}
              >
                <button
                  type="button"
                  className="dock-key"
                  onClick={() => {
                    setHoveredComms(null);
                    launchQuickApp(['contacts', 'phone', 'dialer', 'phone link'], 'https://contacts.google.com', 'contacts');
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setHoveredComms((cur) => (cur === 'contacts' ? null : 'contacts'));
                  }}
                  title="Contacts & Phone — Hover for Last 3 Calls"
                >
                  <ExquisiteIcon name="phone" size={20} />
                  <span>Contacts</span>
                </button>

                <div className="comms-hover-card" role="dialog" aria-label="Last 3 Calls">
                  <div className="comms-card-head">
                    <span className="comms-card-title">LAST 3 CALLS</span>
                    <div className="comms-card-actions">
                      {!recentComms.hasCallPermission && (
                        <button
                          type="button"
                          className="comms-sync-btn"
                          onClick={() => sendHostMessage('systemAction', { action: 'request-comms-perms' })}
                        >
                          Sync Live
                        </button>
                      )}
                      <button
                        type="button"
                        className="comms-open-btn"
                        onClick={() => sendHostMessage('systemAction', { action: 'contacts' })}
                      >
                        Contacts
                      </button>
                    </div>
                  </div>
                  <div className="comms-list">
                    {recentComms.calls.slice(0, 3).map((call) => (
                      <button
                        key={call.id}
                        type="button"
                        className="comms-row"
                        onClick={() =>
                          sendHostMessage('systemAction', {
                            action: 'dial-number',
                            extra: call.number,
                          })
                        }
                      >
                        <span className={`comms-dir-icon ${call.direction}`} aria-hidden="true">
                          {call.direction === 'missed' ? (
                            <PhoneMissed size={12} strokeWidth={2.2} />
                          ) : call.direction === 'outgoing' ? (
                            <PhoneOutgoing size={12} strokeWidth={2.2} />
                          ) : (
                            <PhoneIncoming size={12} strokeWidth={2.2} />
                          )}
                        </span>
                        <span className="comms-row-main">
                          <span className="comms-row-name">{call.name}</span>
                          <span className="comms-row-sub">
                            {call.direction === 'missed'
                              ? 'Missed call'
                              : call.direction === 'outgoing'
                                ? 'Outgoing'
                                : 'Incoming'}
                            {call.number ? ` · ${call.number}` : ''}
                          </span>
                        </span>
                        <span className="comms-row-time">{call.time}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className={`dock-hover-wrap ${hoveredComms === 'messages' ? 'open' : ''}`}
                onMouseEnter={() => setHoveredComms('messages')}
                onMouseLeave={() => setHoveredComms((cur) => (cur === 'messages' ? null : cur))}
              >
                <button
                  type="button"
                  className="dock-key"
                  onClick={() => {
                    setHoveredComms(null);
                    launchQuickApp(['messages', 'messaging', 'sms'], 'https://messages.google.com/web', 'messages');
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setHoveredComms((cur) => (cur === 'messages' ? null : 'messages'));
                  }}
                  title="Messages — Hover for Last 3 Messages"
                >
                  <ExquisiteIcon name="messages" size={20} />
                  <span>Messages</span>
                </button>

                <div className="comms-hover-card" role="dialog" aria-label="Last 3 Messages">
                  <div className="comms-card-head">
                    <span className="comms-card-title">LAST 3 MESSAGES</span>
                    <div className="comms-card-actions">
                      {!recentComms.hasSmsPermission && (
                        <button
                          type="button"
                          className="comms-sync-btn"
                          onClick={() => sendHostMessage('systemAction', { action: 'request-comms-perms' })}
                        >
                          Sync Live
                        </button>
                      )}
                      <button
                        type="button"
                        className="comms-open-btn"
                        onClick={() => sendHostMessage('systemAction', { action: 'messages' })}
                      >
                        Open All
                      </button>
                    </div>
                  </div>
                  <div className="comms-list">
                    {recentComms.messages.slice(0, 3).map((msg) => (
                      <button
                        key={msg.id}
                        type="button"
                        className="comms-row"
                        onClick={() =>
                          sendHostMessage('systemAction', {
                            action: 'sms-number',
                            extra: msg.address,
                          })
                        }
                      >
                        <span className="comms-dir-icon msg" aria-hidden="true">
                          <MessageSquare size={12} strokeWidth={2.2} />
                        </span>
                        <span className="comms-row-main">
                          <span className="comms-row-name">{msg.sender}</span>
                          <span className="comms-row-sub">{msg.preview}</span>
                        </span>
                        <span className="comms-row-time">{msg.time}</span>
                      </button>
                    ))}
                  </div>
                  <div className="comms-quick-replies">
                    {['On my way', 'Call you in 5', 'Got it!'].map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        className="comms-qr-chip"
                        onClick={() => {
                          const target = recentComms.messages[0]?.address ?? '';
                          sendHostMessage('systemAction', {
                            action: 'sms-number',
                            extra: `${target}|${reply}`,
                          });
                          setHoveredComms(null);
                        }}
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <button
            type="button"
            className="dock-key"
            {...makeDockHold(
              () => launchQuickApp(['gallery', 'photos'], 'ms-photos:', 'gallery', 'full'),
              () => launchQuickApp(['gallery', 'photos'], 'ms-photos:', 'gallery', 'half')
            )}
            title="Gallery (Hold for 1/2 Screen)"
          >
            <ExquisiteIcon name="gallery" size={22} />
            <span>Gallery</span>
          </button>

          <button
            type="button"
            className="dock-key"
            {...makeDockHold(
              () => launchQuickApp(['yt music', 'youtube music'], 'https://music.youtube.com', undefined, 'full'),
              () => launchQuickApp(['yt music', 'youtube music'], 'https://music.youtube.com', undefined, 'half')
            )}
            title="YouTube Music (Hold for 1/2 Screen)"
          >
            <ExquisiteIcon name="ytmusic" size={22} />
            <span>YT Music</span>
          </button>

          <button
            type="button"
            className="dock-key"
            {...makeDockHold(
              () => launchQuickApp(['gemini'], 'https://gemini.google.com', undefined, 'full'),
              () => launchQuickApp(['gemini'], 'https://gemini.google.com', undefined, 'half')
            )}
            title="Gemini (Hold for 1/2 Screen)"
          >
            <ExquisiteIcon name="gemini" size={22} />
            <span>Gemini</span>
          </button>

          <button
            type="button"
            className="dock-key"
            {...makeDockHold(
              () => launchQuickApp(['twitch'], 'https://www.twitch.tv', undefined, 'full'),
              () => launchQuickApp(['twitch'], 'https://www.twitch.tv', undefined, 'half')
            )}
            title="Twitch (Hold for 1/2 Screen)"
          >
            <ExquisiteIcon name="twitch" size={22} />
            <span>Twitch</span>
          </button>

          {isAndroid && (
            <button
              type="button"
              className="dock-key"
              {...makeDockHold(
                () => launchQuickApp(['samsung health', 'health', 'fit'], 'https://fit.google.com', undefined, 'full'),
                () => launchQuickApp(['samsung health', 'health', 'fit'], 'https://fit.google.com', undefined, 'half')
              )}
              title="Health (Hold for 1/2 Screen)"
            >
              <ExquisiteIcon name="health" size={22} />
              <span>Health</span>
            </button>
          )}

          {!isAndroid && (
            <>
              <span className="dock-sep" aria-hidden="true" />
              <button
                type="button"
                className="dock-key"
                onClick={() => sendHostMessage('toggleWindows')}
                title="Hide overlay to bring all open Windows apps to the front (Ctrl+Alt+Space)"
              >
                <Layers size={19} strokeWidth={2} />
                <span>Win Front</span>
              </button>

              <button
                type="button"
                className="dock-key"
                onClick={() => sendHostMessage('systemAction', { action: 'explorer' })}
                title="File Explorer"
              >
                <ExquisiteIcon name="files" size={20} />
                <span>Files</span>
              </button>

              <button
                type="button"
                className="dock-key"
                onClick={() => sendHostMessage('systemAction', { action: 'terminal' })}
                title="Windows Terminal"
              >
                <ExquisiteIcon name="terminal" size={20} />
                <span>Terminal</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="dock-key"
            onClick={() => sendHostMessage('systemAction', { action: 'settings' })}
            title={isAndroid ? 'Android Settings' : 'Windows Settings'}
          >
            <ExquisiteIcon name="settings" size={20} />
            <span>Settings</span>
          </button>

          {openWindows.length > 0 && <span className="dock-sep" aria-hidden="true" />}

          {openWindows.slice(0, isAndroid ? 5 : 10).map((win) => (
            <button
              key={win.hwnd}
              type="button"
              className={`dock-key running ${win.isActive ? 'active' : ''}`}
              onClick={() => sendHostMessage('focusWindow', { hwnd: win.hwnd })}
              onAuxClick={(e) => {
                if (e.button === 1) sendHostMessage('closeWindow', { hwnd: win.hwnd });
              }}
              title={`${win.title} (${win.processName}) — Click to focus, middle-click to close`}
            >
              {renderIcon('app', win.iconUrl, 'sm')}
              <span className="dock-key-label">{win.processName}</span>
              <span
                className={`dock-led ${win.isMinimized ? 'dim' : 'lit'}`}
                aria-hidden="true"
              />
            </button>
          ))}
        </nav>
        </>
        )}
      </div>

      {/* Desk Setup Popover */}
      {settingsOpen && (
        <div
          className="settings-popover"
          role="dialog"
          aria-label="Desk Setup"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="popover-section">
            <span className="popover-label">Background for {activePageName}</span>
            <div className="surface-grid">
              {availableSurfaces.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`surface-chip ${effectiveBackdrop === opt.id ? 'active' : ''}`}
                  onClick={() => updateActivePageTheme({ backdrop: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {displays.length > 0 && (
            <div className="popover-section">
              <span className="popover-label">Active Display</span>
              <div className="display-list">
                {displays.map((disp) => (
                  <button
                    key={disp.id}
                    type="button"
                    className={`surface-chip ${
                      shellState.selectedDisplayId === disp.id ? 'active' : ''
                    }`}
                    onClick={() => {
                      sendHostMessage('setDisplay', { displayId: disp.id });
                      showToast(`Expanded to ${disp.label}`);
                    }}
                  >
                    {disp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="popover-section">
            <span className="popover-label">Quick Folders</span>
            <div className="quick-folder-grid">
              {quickFolders.map((folder) => (
                <button
                  key={folder.path}
                  type="button"
                  className="metal-btn"
                  onClick={() => sendHostMessage('openPath', { path: folder.path })}
                >
                  <Folder size={12} strokeWidth={1.75} />
                  <span>{folder.name}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="metal-btn"
            onClick={() => {
              setDeskRoomMode((m) => !m);
              setSettingsOpen(false);
              showToast(deskRoomMode ? 'Switched to Classic Binder View' : 'Switched to Studio Desk Room');
            }}
          >
            <Layers size={13} strokeWidth={1.75} />
            <span>{deskRoomMode ? 'Classic Binder View (2×/3×)' : 'Interactive Studio Desk'}</span>
          </button>

          {isAndroid && (
            <>
              <button
                type="button"
                className="metal-btn"
                onClick={() => {
                  setSettingsOpen(false);
                  setCustomizerOpen(true);
                }}
              >
                <Palette size={13} strokeWidth={1.75} />
                <span>Customize Theme & Binders</span>
              </button>

              <button
                type="button"
                className="metal-btn"
                onClick={() => {
                  setSettingsOpen(false);
                  sendHostMessage('toggleWindows');
                }}
              >
                <Monitor size={13} strokeWidth={1.75} />
                <span>Switch to One UI Home</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="metal-btn"
            onClick={() => {
              sendHostMessage('refreshAll');
              setSettingsOpen(false);
              showToast(isAndroid ? 'Refreshed Android apps' : 'Synced with Windows 11');
            }}
          >
            <RefreshCw size={13} strokeWidth={1.75} />
            <span>{isAndroid ? 'Refresh Android Apps' : `Sync Windows 11 ${!native ? '(Preview)' : ''}`}</span>
          </button>

          <button
            type="button"
            className="danger-button"
            onClick={() => sendHostMessage('exitApp')}
          >
            <Power size={13} strokeWidth={1.75} />
            <span>{isAndroid ? 'Exit Cham GUI' : 'Restore Windows 11 & Exit'}</span>
          </button>
        </div>
      )}

      {/* Add Card Modal */}
      {addModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setAddModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Add card to ${activeWorkspace.name}`}
        >
          <div className="palette" onClick={(e) => e.stopPropagation()}>
            <div className="add-modal-top">
              <h2 style={{ margin: 0, fontSize: '15px' }}>
                App List — Add to {activeWorkspace.name}
              </h2>
              <button
                type="button"
                className="metal-btn"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close"
              >
                <X size={14} strokeWidth={2} />
              </button>
            </div>

            <div className="add-modal-tabs">
              <div className={`segmented ${isAndroid ? 'two' : 'four'}`}>
                <button
                  type="button"
                  className={addSource === 'apps' ? 'active' : ''}
                  onClick={() => setAddSource('apps')}
                >
                  Apps
                </button>
                {!isAndroid && (
                  <>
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
                  </>
                )}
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
                  <label htmlFor="web-link-name">Card title</label>
                  <input
                    id="web-link-name"
                    type="text"
                    value={webName}
                    onChange={(e) => setWebName(e.target.value)}
                    placeholder="e.g. Local Studio, YouTube, GitHub"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="web-link-url">URL</label>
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
                  <button type="submit" className="brass-button">
                    <Plus size={14} strokeWidth={2} />
                    <span>Add card</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="palette-header">
                  <Search size={15} strokeWidth={1.75} color="var(--text-secondary)" />
                  <label htmlFor="add-card-search" className="sr-only">
                    Search apps or files to file into binder
                  </label>
                  <input
                    ref={addInputRef}
                    id="add-card-search"
                    type="text"
                    value={addQuery}
                    onChange={(e) => setAddQuery(e.target.value)}
                    placeholder="Search apps, projects, or folders..."
                  />
                </div>

                <div className="palette-results">
                  {addCandidates.slice(0, 80).map((item) => {
                    const pinned = pinnedIds.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="palette-row"
                        onClick={() => togglePinItem(item)}
                      >
                        <span className="palette-row-left">
                          {renderIcon(item.kind, item.iconUrl, 'sm')}
                          <span className="palette-row-title">{item.name}</span>
                        </span>
                        <span className={`pin-state ${pinned ? 'on' : ''}`}>
                          {pinned ? (
                            <>
                              <Check size={12} strokeWidth={2} />
                              <span>On Screen</span>
                            </>
                          ) : (
                            <>
                              <Plus size={12} strokeWidth={2} />
                              <span>Add to Screen</span>
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Command Palette */}
      {paletteOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setPaletteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Workbench Index Search"
        >
          <div className="palette" onClick={(e) => e.stopPropagation()}>
            <div className="palette-header">
              <Search size={15} strokeWidth={1.75} color="var(--text-secondary)" />
              <label htmlFor="palette-search" className="sr-only">
                Search apps, studios, files, and commands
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
                placeholder={
                  isAndroid
                    ? 'Search Android apps, emulators, or commands...'
                    : 'Search studios, Windows apps, Desktop files, or commands...'
                }
              />
              <span className="kbd-chip">Esc</span>
            </div>

            <div className="palette-results">
              {paletteItems.map((entry, idx) => (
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
                      renderIcon(entry.kind === 'app' ? 'app' : 'file', entry.iconUrl, 'sm')
                    )}
                    <span className="palette-row-title">{entry.label}</span>
                  </span>
                  <span className="palette-row-tag">{entry.tag}</span>
                </button>
              ))}
            </div>
          </div>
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
            <ExternalLink size={13} strokeWidth={1.75} />
            <span>Launch</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              togglePinItem(contextMenu.item);
              setContextMenu(null);
            }}
          >
            {contextMenu.source === 'cham' ? (
              <>
                <PinOff size={13} strokeWidth={1.75} />
                <span>Remove from {activeWorkspace.name}</span>
              </>
            ) : (
              <>
                <Pin size={13} strokeWidth={1.75} />
                <span>File into {activeWorkspace.name}</span>
              </>
            )}
          </button>

          {isAndroid && contextMenu.item.path.startsWith('android-app://') && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  sendHostMessage('systemAction', {
                    action: 'app-info',
                    extra: contextMenu.item.path,
                  });
                  setContextMenu(null);
                }}
              >
                <Info size={13} strokeWidth={1.75} />
                <span>App Info</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="danger"
                onClick={() => {
                  sendHostMessage('systemAction', {
                    action: 'uninstall-app',
                    extra: contextMenu.item.path,
                  });
                  setContextMenu(null);
                }}
              >
                <Trash2 size={13} strokeWidth={1.75} />
                <span>Uninstall App</span>
              </button>
            </>
          )}

          {!isAndroid && contextMenu.item.kind !== 'web' && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                sendHostMessage('revealInExplorer', { path: contextMenu.item.path });
                setContextMenu(null);
              }}
            >
              <Folder size={13} strokeWidth={1.75} />
              <span>Show in File Explorer</span>
            </button>
          )}

          {!isAndroid && contextMenu.source === 'windows-desktop' && (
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
              <Trash2 size={13} strokeWidth={1.75} />
              <span>Move to Recycle Bin</span>
            </button>
          )}
        </div>
      )}

      {/* Bookcase Drawer Modal — Open Any Book or Add Custom Books */}
      {bookcaseOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setBookcaseOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Studio Bookcase"
        >
          <div className="bookcase-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bookcase-modal-top">
              <div className="bookcase-shelf-tabs" role="tablist">
                {workspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    role="tab"
                    aria-selected={activeBinderId === ws.id}
                    className={`bookcase-tab ${activeBinderId === ws.id ? 'active' : ''}`}
                    style={{ '--book-color': ws.spineColor } as React.CSSProperties}
                    onClick={() => setActiveBinderId(ws.id)}
                  >
                    <span className="bookcase-tab-dot" />
                    <span>{ws.name}</span>
                  </button>
                ))}
                <button
                  type="button"
                  role="tab"
                  aria-selected={isWindowsBinder}
                  className={`bookcase-tab ${isWindowsBinder ? 'active' : ''}`}
                  style={{ '--book-color': '#4B5563' } as React.CSSProperties}
                  onClick={() => setActiveBinderId('windows')}
                >
                  <span className="bookcase-tab-dot" />
                  <span>{isAndroid ? 'All Apps' : 'Desktop'}</span>
                </button>
              </div>

              <div className="bookcase-modal-actions">
                <button
                  type="button"
                  className="metal-btn primary"
                  onClick={() => setNewBookOpen((o) => !o)}
                  title="Add a custom book to your bookcase"
                >
                  <Plus size={13} strokeWidth={2} />
                  <span>New Book</span>
                </button>
                <button
                  type="button"
                  className="metal-btn"
                  onClick={() => setBookcaseOpen(false)}
                  aria-label="Close bookcase"
                >
                  <X size={14} strokeWidth={2} />
                </button>
              </div>
            </div>

            {newBookOpen && (
              <form
                className="new-book-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  const cleaned = newBookName.trim();
                  if (!cleaned) return;
                  handleAddBinder(cleaned, newBookColor);
                  setNewBookName('');
                  setNewBookOpen(false);
                }}
              >
                <input
                  type="color"
                  className="binder-color-picker"
                  value={newBookColor}
                  onChange={(e) => setNewBookColor(e.target.value)}
                  aria-label="Custom book spine color"
                />
                <input
                  type="text"
                  className="customizer-input"
                  value={newBookName}
                  onChange={(e) => setNewBookName(e.target.value)}
                  placeholder="Custom book name (e.g. Fitness, Crypto, Work, Retro)..."
                  autoFocus
                />
                <button type="submit" className="brass-button">
                  <Plus size={13} strokeWidth={2} />
                  <span>Add Book</span>
                </button>
              </form>
            )}

            <div className="bookcase-modal-body">
              <BinderDeck
                binderTitle={
                  isWindowsBinder
                    ? isAndroid
                      ? 'All Android Apps'
                      : 'Windows 11 Desktop'
                    : activeWorkspace.name
                }
                binderColor={isWindowsBinder ? '#3A3F4A' : activeWorkspace.spineColor}
                binderCode={
                  isWindowsBinder ? (isAndroid ? 'ALL APPS' : 'WIN 11') : activeWorkspace.code
                }
                items={currentDeckItems}
                usageCounts={usageCounts}
                layoutMode={deckLayout}
                isTouchDevice={isAndroid}
                showAlphaBar={isWindowsBinder && isAndroid}
                onAutoSortAll={isAndroid ? handleAutoSortAllApps : undefined}
                onToggleLayout={() =>
                  setDeckLayout((m) => (m === 'wallet' ? 'fan' : m === 'fan' ? 'flat' : 'wallet'))
                }
                onAddClick={() => {
                  if (isWindowsBinder) setActiveBinderId(workspaces[0].id);
                  setAddModalOpen(true);
                  setAddQuery('');
                }}
                onOpenItem={(item) => {
                  recordAndOpen(item);
                  setBookcaseOpen(false);
                }}
                onReorderDrop={isWindowsBinder ? undefined : handleReorderDrop}
                onContextItem={(e, item) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setContextMenu({
                    x: Math.min(e.clientX, window.innerWidth - 210),
                    y: Math.min(e.clientY, window.innerHeight - 170),
                    item,
                    source: isWindowsBinder ? 'windows-desktop' : 'cham',
                  });
                }}
                renderIcon={(kind, iconUrl) => renderIcon(kind, iconUrl, 'lg')}
              />
            </div>
          </div>
        </div>
      )}

      {notepadModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setNotepadModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Desk Notepad"
        >
          <div className="camera-modal-shell" onClick={(e) => e.stopPropagation()}>
            <DeskNotepad
              value={notes}
              onChange={setNotes}
              onShare={handleShareNotes}
              onClose={() => setNotepadModalOpen(false)}
            />
          </div>
        </div>
      )}

      {weatherModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setWeatherModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham GUI Weather Station"
        >
          <div className="camera-modal-shell" onClick={(e) => e.stopPropagation()}>
            <WeatherWidget
              onClose={() => setWeatherModalOpen(false)}
              onSummaryChange={setWeatherSummary}
            />
          </div>
        </div>
      )}

      {widgetStudioOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setWidgetStudioOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Personal Widget Studio"
        >
          <div onClick={(e) => e.stopPropagation()}>
            <PersonalWidgetDeck
              mode="studio"
              onOpenPath={(path) => sendHostMessage('openPath', { path })}
              onCopyText={handleCopyClip}
              onOpenStudyQuiz={() => {
                setWidgetStudioOpen(false);
                setStudyQuizOpen(true);
              }}
              onClose={() => setWidgetStudioOpen(false)}
              onToast={showToast}
            />
          </div>
        </div>
      )}

      {tvModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setTvModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham Mini Desk TV"
        >
          <div className="tv-modal-shell" onClick={(e) => e.stopPropagation()}>
            <MiniDeskTv
              onMediaAction={(action) => {
                sendHostMessage('systemAction', { action });
                setTvModalOpen(false);
              }}
              onOpenUrl={(url) => {
                sendHostMessage('openPath', { path: url });
                setTvModalOpen(false);
              }}
              onClose={() => setTvModalOpen(false)}
            />
          </div>
        </div>
      )}

      {radioModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setRadioModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham Desk Radio"
        >
          <div className="tv-modal-shell" onClick={(e) => e.stopPropagation()}>
            <DeskRadio
              isAndroid={isAndroid}
              onAction={(action) => {
                sendHostMessage('systemAction', { action });
                if (action.startsWith('music-') || action === 'samsung-dolby' || action === 'bt-settings') {
                  setRadioModalOpen(false);
                }
              }}
              onOpenUrl={(url) => {
                sendHostMessage('openPath', { path: url });
                setRadioModalOpen(false);
              }}
              onClose={() => setRadioModalOpen(false)}
            />
          </div>
        </div>
      )}

      {utilitiesModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setUtilitiesModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham Desk Utilities"
        >
          <div className="tv-modal-shell" onClick={(e) => e.stopPropagation()}>
            <DeskUtilities
              isAndroid={isAndroid}
              torchEnabled={Boolean(telemetry?.torchEnabled)}
              onAction={(action, value) => {
                if (action === 'roomba-cleanup') {
                  handleAutoSortAllApps();
                  sendHostMessage('systemAction', { action: 'roomba-cleanup' });
                  showToast('Roomba sweeping — Apps sorted & Device Care opened');
                  setUtilitiesModalOpen(false);
                  return;
                }
                sendHostMessage('systemAction', value !== undefined ? { action, value } : { action });
                if (action !== 'toggle-torch') {
                  setUtilitiesModalOpen(false);
                }
              }}
              onOpenNotepad={() => {
                setUtilitiesModalOpen(false);
                setNotepadModalOpen(true);
              }}
              onClose={() => setUtilitiesModalOpen(false)}
            />
          </div>
        </div>
      )}

      {readerTutorOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setReaderTutorOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Split-Screen Book Reader and AI Tutor"
        >
          <BookReaderTutorModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            onSaveToNotes={(txt) =>
              setNotes((prev) => (prev.trim() ? `${prev}\n\n[AI Tutor]\n${txt}` : `[AI Tutor]\n${txt}`))
            }
            onToast={showToast}
            onClose={() => setReaderTutorOpen(false)}
          />
        </div>
      )}

      {diceWheelOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setDiceWheelOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Desk Dice and Decision Wheel"
        >
          <DeskDiceWheelModal onClose={() => setDiceWheelOpen(false)} />
        </div>
      )}

      {audioVizOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setAudioVizOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Live Audio Visualizer and Captions"
        >
          <AudioCaptionModal
            onSaveTranscript={(txt) =>
              setNotes((prev) => (prev.trim() ? `${prev}\n\n[Captions]\n${txt}` : `[Captions]\n${txt}`))
            }
            onToast={showToast}
            onClose={() => setAudioVizOpen(false)}
          />
        </div>
      )}

      {studyQuizOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setStudyQuizOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="AI Study Flashcards"
        >
          <StudyQuizModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            onToast={showToast}
            onClose={() => setStudyQuizOpen(false)}
          />
        </div>
      )}

      {bookEditorOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setBookEditorOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Book Sort and Item Manager"
        >
          <BookEditorModal
            activeBook={activeWorkspace}
            allBooks={workspaces}
            availableCatalog={fullBookCatalog}
            usageCounts={usageCounts}
            onUpdateBookItems={(bookId, nextItems) => {
              setWorkspaces((prev) =>
                prev.map((ws) => (ws.id === bookId ? { ...ws, items: nextItems } : ws))
              );
            }}
            onMoveItemToBook={(item, fromBookId, toBookId) => {
              setWorkspaces((prev) =>
                prev.map((ws) => {
                  if (ws.id === fromBookId) {
                    return { ...ws, items: ws.items.filter((i) => i.path.toLowerCase() !== item.path.toLowerCase()) };
                  }
                  if (ws.id === toBookId) {
                    return { ...ws, items: dedupeItems([...ws.items, item]) };
                  }
                  return ws;
                })
              );
              const destName = workspaces.find((w) => w.id === toBookId)?.name ?? 'book';
              showToast(`Moved "${item.name}" → ${destName}`);
            }}
            onSelectBook={(bookId) => setActiveBinderId(bookId)}
            onClose={() => setBookEditorOpen(false)}
          />
        </div>
      )}

      {interpreterOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setInterpreterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Dual-Screen Face-to-Face Interpreter"
        >
          <InterpreterModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            onToast={showToast}
            onClose={() => setInterpreterOpen(false)}
          />
        </div>
      )}

      {voiceAiOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setVoiceAiOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Voice AI Brain-Dump and PC Command"
        >
          <VoiceAiModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            latestVoiceText={latestVoiceText}
            onTriggerNativeMic={() => sendHostMessage('systemAction', { action: 'voice-memo' })}
            onSaveToNotes={(text) =>
              setNotes((prev) => (prev.trim() ? `${prev}\n\n${text}` : text))
            }
            onToast={showToast}
            onClose={() => setVoiceAiOpen(false)}
          />
        </div>
      )}

      {aiCameraOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setAiCameraOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="AI Vision Camera"
        >
          <AiCameraModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            onSaveToNotes={(text) =>
              setNotes((prev) => (prev.trim() ? `${prev}\n\n[AI Vision]\n${text}` : `[AI Vision]\n${text}`))
            }
            onAction={(action) => sendHostMessage('systemAction', { action })}
            onToast={showToast}
            onClose={() => setAiCameraOpen(false)}
          />
        </div>
      )}

      {qrShareOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setQrShareOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="QR Code Share"
        >
          <QrShareModal
            pcBridgeUrl={pcBridgeUrl}
            onCopy={handleCopyClip}
            onShare={(text) => {
              sendHostMessage('systemAction', { action: 'share-text', extra: text });
              showToast('Share sheet opened');
            }}
            onClose={() => setQrShareOpen(false)}
          />
        </div>
      )}

      {sketchPadOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setSketchPadOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="S-Pen Sketch Pad"
        >
          <SketchPadModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            onToast={showToast}
            onClose={() => setSketchPadOpen(false)}
          />
        </div>
      )}

      {aiDeskOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setAiDeskOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Desk AI Agent"
        >
          <AiDeskModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            notes={notes}
            onSaveToNotes={(text) =>
              setNotes((prev) => (prev.trim() ? `${prev}\n\n[AI]\n${text}` : `[AI]\n${text}`))
            }
            onCopyText={handleCopyClip}
            onAction={(action) => sendHostMessage('systemAction', { action })}
            onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
            onToast={showToast}
            onClose={() => setAiDeskOpen(false)}
          />
        </div>
      )}

      {pcBridgeOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setPcBridgeOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="PC LAN Bridge"
        >
          <PcBridgeModal
            pcUrl={pcBridgeUrl}
            notes={notes}
            latestClip={clipboardHistory[0] ?? ''}
            onChangePcUrl={setPcBridgeUrl}
            onReceiveNotes={setNotes}
            onReceiveClip={(clip) =>
              setClipboardHistory((prev) => [clip, ...prev.filter((c) => c !== clip)].slice(0, 8))
            }
            onOpenBtMouse={() => sendHostMessage('systemAction', { action: 'bt-mouse' })}
            onToast={showToast}
            onClose={() => setPcBridgeOpen(false)}
          />
        </div>
      )}

      {drivingDeckOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setDrivingDeckOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Driving Deck"
        >
          <DrivingDeckModal
            onAction={(action) => sendHostMessage('systemAction', { action })}
            onOpenParking={() => {
              setDrivingDeckOpen(false);
              setParkingModalOpen(true);
            }}
            onClose={() => setDrivingDeckOpen(false)}
          />
        </div>
      )}

      {parkingModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setParkingModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Parking Pin and Receipt Logger"
        >
          <ParkingExpenseModal
            parkingPin={parkingPin}
            expenses={expenses}
            onSaveParking={setParkingPin}
            onAddExpense={(entry) => setExpenses((prev) => [entry, ...prev].slice(0, 30))}
            onDeleteExpense={(id) => setExpenses((prev) => prev.filter((e) => e.id !== id))}
            onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
            onToast={showToast}
            onClose={() => setParkingModalOpen(false)}
          />
        </div>
      )}

      {automationsOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setAutomationsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham Automations"
        >
          <AutomationsModal
            isAndroid={isAndroid}
            config={automations}
            customMacros={customMacros}
            appLaunchSizes={appLaunchSizes}
            weatherSummary={weatherSummary}
            dateString={dateString}
            notifications={notifications}
            recentComms={recentComms}
            onChangeConfig={(patch) => setAutomations((prev) => ({ ...prev, ...patch }))}
            onSetAppLaunchSize={(appKey, size) => {
              setAppLaunchSizes((prev) => ({ ...prev, [appKey]: size }));
              showToast(`${appKey} set to ${size === 'full' ? 'Full Screen' : size === 'half' ? '1/2 Screen' : size === 'third' ? '1/3 Screen' : 'Float'}`);
            }}
            onAddMacro={(m) => {
              setCustomMacros((prev) => [m, ...prev]);
              showToast(`Saved macro "${m.name}"`);
            }}
            onDeleteMacro={(id) => setCustomMacros((prev) => prev.filter((m) => m.id !== id))}
            onRunMacro={(m) => {
              handleRunCustomMacro(m);
              setAutomationsOpen(false);
            }}
            onExportBackup={handleFullExportBackup}
            onImportBackup={handleFullImportBackup}
            onBackupToPc={handleBackupToPc}
            onAction={(action, extra) => {
              if (action === 'rom-studio') {
                sendHostMessage('systemAction', {
                  action: 'rom-studio',
                  extra: extra ?? automations.romStudioUrl,
                });
                setAutomationsOpen(false);
                return;
              }
              sendHostMessage('systemAction', extra ? { action, extra } : { action });
            }}
            onVoiceMemo={() => {
              sendHostMessage('systemAction', { action: 'voice-memo' });
              setAutomationsOpen(false);
            }}
            onQuickShare={() => {
              const shareBody = notes.trim() || clipboardHistory[0] || 'Cham GUI — Chase Hamilton (@chaseham00)';
              sendHostMessage('systemAction', { action: 'share-text', extra: shareBody });
              showToast('1-Tap Share opened');
            }}
            onLeaveHome={() => {
              sendHostMessage('systemAction', { action: 'blink-camera' });
              sendHostMessage('systemAction', { action: 'roomba-cleanup' });
              showToast('Leaving Home: Blink Armed · Roomba Cleanup Started');
              setAutomationsOpen(false);
            }}
            onArriveHome={() => {
              setBookOpen(false);
              setClearDeskView('3d');
              showToast("Welcome Home: 3D Desk TV, Xbox & Cameras Ready");
              setAutomationsOpen(false);
            }}
            onAutoSortNow={() => {
              setWorkspaces((prev) => organizeWorkspacesList(prev));
              handleAutoSortAllApps();
              showToast('All 7 books organized, deduplicated & synced!');
            }}
            onClose={() => setAutomationsOpen(false)}
          />
        </div>
      )}

      {optionsOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setOptionsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Options and Services"
        >
          <OptionsServicesModal
            isAndroid={isAndroid}
            flags={featureFlags}
            onChangeFlags={(next) => {
              setFeatureFlags(next);
              setTiltFlipEnabled(next.tiltFlip);
            }}
            onOpenAccessibility={() => sendHostMessage('systemAction', { action: 'accessibility-settings' })}
            onOpenFoldDeck={() => setControlCenterOpen(true)}
            onClose={() => setOptionsOpen(false)}
          />
        </div>
      )}

      {sigilPadOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setSigilPadOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Gesture Sigils Pad"
        >
          <SigilPadModal
            onTriggerSigil={(sigil: SigilId) => {
              setSigilPadOpen(false);
              const pcBase = pcBridgeUrl.replace(/\/+$/, '');
              if (sigil === 'V') {
                if (pcBase) {
                  fetch(`${pcBase}/api/action`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'open-url', extra: 'https://www.youtube.com' }),
                  }).catch(() => {});
                }
                setCreatorDeskOpen(true);
                showToast('Sigil V → Opened YouTube on PC');
              } else if (sigil === 'A') sendHostMessage('systemAction', { action: 'antigravity' });
              else if (sigil === 'S') sendHostMessage('systemAction', { action: 'take-screenshot' });
              else if (sigil === 'O') setAiKioskOpen(true);
              else if (sigil === 'C') setAiCameraOpen(true);
              else if (sigil === 'L') {
                if (pcBase) {
                  fetch(`${pcBase}/api/action`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'lock' }),
                  }).catch(() => {});
                }
                showToast('Sigil L → Locked Windows PC');
              } else if (sigil === 'Z') handleGameMode();
              else if (sigil === 'M') {
                if (pcBase) {
                  fetch(`${pcBase}/api/action`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'mute' }),
                  }).catch(() => {});
                }
                showToast('Sigil M → Muted Windows PC');
              } else if (sigil === 'X') {
                const cfg = loadXboxWakeConfig();
                if (cfg.liveId.trim()) {
                  sendHostMessage('systemAction', {
                    action: 'xbox-power-on',
                    extra: `${cfg.liveId.trim()}|${cfg.ip.trim()}`,
                  });
                  showToast('Sigil X → Powering On Xbox Series X!');
                } else {
                  setXboxModalOpen(true);
                  showToast('Enter your Xbox Live Device ID once to enable Sigil X Power-On');
                }
              }
              else if (sigil === 'BEAM') {
                const target = deviceProfile.role === 'fold3' ? 'fold6' : 'fold3';
                void handleBeamToDevice(target, 'open-videos', 'Sigil Beam');
              }
            }}
            onClose={() => setSigilPadOpen(false)}
          />
        </div>
      )}

      {aiKioskOpen && (
        <div
          className="modal-backdrop kiosk-backdrop"
          onClick={() => setAiKioskOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham AI Companion Kiosk Mode"
        >
          <AiKioskModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            timeString={timeString}
            dateString={dateString}
            weatherSummary={weatherSummary}
            telemetry={telemetry}
            deviceName={isAndroid ? deviceProfile.name : (telemetry?.machineName || 'Windows PC')}
            deviceRole={isAndroid ? (deviceProfile.role === 'pc' ? 'fold6' : deviceProfile.role) : 'pc'}
            meshDevices={meshDevices}
            sharedMemory={sharedMeshMemory}
            onChangeDeviceProfile={(name, role) => {
              setDeviceProfile({ name, role });
              showToast(`Device role set to ${name}`);
            }}
            onSyncSharedMemory={(mem) => void handleSyncSharedMemory(mem)}
            onBeamToDevice={(to, kind, payload) => void handleBeamToDevice(to, kind, payload)}
            onOpenVideos={() => {
              setAiKioskOpen(false);
              setCreatorDeskOpen(true);
            }}
            onToggleAwake={() => sendHostMessage('systemAction', { action: 'toggle-awake' })}
            onClose={() => setAiKioskOpen(false)}
          />
        </div>
      )}

      {creatorDeskOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setCreatorDeskOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="YouTube Creator Desk"
        >
          <CreatorDeskModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            initialTab="approval"
            incomingVideo={incomingVideoClip}
            onClearIncomingVideo={() => setIncomingVideoClip(null)}
            onOpenUrl={(url) => sendHostMessage('openPath', { path: url })}
            onAction={(action) => sendHostMessage('systemAction', { action })}
            onShareApprovedVideo={(platform, caption) =>
              sendHostMessage('shareApprovedVideo', { platform, caption })
            }
            onAppendIdea={(idea) => {
              setNotes((prev) => (prev.trim() ? `${prev}\n[YT Idea] ${idea}` : `[YT Idea] ${idea}`));
              showToast('Video idea saved to Desk Pad');
            }}
            onToast={showToast}
            onClose={() => setCreatorDeskOpen(false)}
          />
        </div>
      )}

      {notifModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setNotifModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Live Notifications"
        >
          <NotificationCenterModal
            isAndroid={isAndroid}
            pcUrl={pcBridgeUrl}
            notifications={notifications}
            onDismiss={(key) => sendHostMessage('systemAction', { action: 'dismiss-notification', extra: key })}
            onClearAll={() => sendHostMessage('systemAction', { action: 'clear-notifications' })}
            onOpenPackage={(pkg) => {
              sendHostMessage('openPath', { path: `android-app://${pkg}` });
              setNotifModalOpen(false);
            }}
            onEnableAccess={() => sendHostMessage('systemAction', { action: 'notification-access' })}
            onClose={() => setNotifModalOpen(false)}
          />
        </div>
      )}

      {controlCenterOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setControlCenterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="HyperOS Control Center"
        >
          <HyperControlCenter
            isAndroid={isAndroid}
            telemetry={telemetry}
            onAction={(action, value, extra) =>
              sendHostMessage('systemAction', {
                action,
                ...(value !== undefined ? { value } : {}),
                ...(extra !== undefined ? { extra } : {}),
              })
            }
            onRoombaBoost={() => {
              handleAutoSortAllApps();
              sendHostMessage('systemAction', { action: 'roomba-cleanup' });
              showToast('Roomba RAM Boost & Device Care complete');
            }}
            onClose={() => setControlCenterOpen(false)}
          />
        </div>
      )}

      {vaultModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setVaultModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="HyperOS Secret Vault"
        >
          <SecretVaultModal
            vaultPin={vaultPin}
            vaultNotes={vaultNotes}
            onChangePin={(pin) => {
              setVaultPin(pin);
              showToast('Vault PIN updated');
            }}
            onChangeNotes={setVaultNotes}
            onAction={(action) => sendHostMessage('systemAction', { action })}
            onClose={() => setVaultModalOpen(false)}
          />
        </div>
      )}

      {xboxModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setXboxModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Cham Desk Xbox Series X"
        >
          <div className="tv-modal-shell" onClick={(e) => e.stopPropagation()}>
            <DeskXbox
              isAndroid={isAndroid}
              onAction={(action, extra) => {
                sendHostMessage('systemAction', { action, ...(extra ? { extra } : {}) });
                if (action !== 'xbox-power-on') setXboxModalOpen(false);
              }}
              onOpenUrl={(url) => {
                sendHostMessage('openPath', { path: url });
                setXboxModalOpen(false);
              }}
              onOpenReelsStudio={() => {
                setXboxModalOpen(false);
                setCreatorDeskOpen(true);
              }}
              onGameMode={() => {
                handleGameMode();
                setXboxModalOpen(false);
              }}
              onClose={() => setXboxModalOpen(false)}
            />
          </div>
        </div>
      )}

      {cameraModalOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setCameraModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Security Cameras Quick View"
        >
          <div className="camera-modal-shell" onClick={(e) => e.stopPropagation()}>
            <CameraWidget
              onLaunchCamera={(feed) => {
                handleLaunchCamera(feed);
                setCameraModalOpen(false);
              }}
              onSmartHomeAction={(action) => {
                sendHostMessage('systemAction', { action });
                setCameraModalOpen(false);
              }}
              onCameraAction={(action) => {
                sendHostMessage('systemAction', { action });
                if (action !== 'toggle-torch' && action !== 'toggle-awake') {
                  setCameraModalOpen(false);
                }
              }}
              torchEnabled={Boolean(telemetry?.torchEnabled)}
              keepAwake={Boolean(telemetry?.keepAwake)}
              isAndroid={isAndroid}
              onClose={() => setCameraModalOpen(false)}
            />
          </div>
        </div>
      )}

      {customizerOpen && (
        <CustomizerModal
          theme={theme}
          activePageName={activePageName}
          activePageTheme={activePageTheme}
          activeBackdrop={effectiveBackdrop}
          availableSurfaces={availableSurfaces}
          binders={workspaces.map((ws) => ({
            id: ws.id,
            name: ws.name,
            code: ws.code,
            spineColor: ws.spineColor,
          }))}
          onChangeTheme={setTheme}
          onChangePageTheme={updateActivePageTheme}
          onAddBinder={handleAddBinder}
          onUpdateBinder={handleUpdateBinder}
          onDeleteBinder={handleDeleteBinder}
          onExportProfile={handleExportProfile}
          onImportProfile={handleImportProfile}
          onClose={() => setCustomizerOpen(false)}
        />
      )}

      {highlightPill && (
        <div
          className="selection-chambot-pill"
          style={{ left: `${highlightPill.x}px`, top: `${highlightPill.y}px` }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <button
            type="button"
            className="sel-pill-btn primary"
            onClick={() => {
              setChamBotIncoming({ text: highlightPill.text, mode: 'transform', nonce: Date.now() });
              setHighlightPill(null);
              window.getSelection()?.removeAllRanges();
            }}
          >
            ★ Send to Cham Bot
          </button>
          <button
            type="button"
            className="sel-pill-btn"
            onClick={() => {
              setChamBotIncoming({ text: highlightPill.text, mode: 'shield', nonce: Date.now() });
              setHighlightPill(null);
              window.getSelection()?.removeAllRanges();
            }}
          >
            Scam/Bot Check
          </button>
        </div>
      )}

      {featureFlags.showChamBot && (
      <DeskCompanion
        isAndroid={isAndroid}
        pcUrl={pcBridgeUrl}
        telemetry={telemetry}
        notifications={notifications}
        weatherSummary={weatherSummary}
        timeString={timeString}
        hasParkingPin={Boolean(parkingPin)}
        clipboardHistory={clipboardHistory}
        incomingPayload={chamBotIncoming}
        incomingImage={chamBotImage}
        onCopyText={handleCopyClip}
        onSaveToNotes={(txt) =>
          setNotes((prev) => (prev.trim() ? `${prev}\n\n[Cham Bot]\n${txt}` : `[Cham Bot]\n${txt}`))
        }
        onExecuteCommand={(rawCmd) => {
          const q = rawCmd.toLowerCase();
          const timerMatch = q.match(/(\d+)\s*(?:m|min|minute)/);
          if (timerMatch) {
            const mins = Math.max(1, Math.min(240, parseInt(timerMatch[1], 10)));
            sendHostMessage('systemAction', { action: 'quick-timer', value: mins });
            return `Started ${mins}-minute timer`;
          }
          if (q.includes('game mode')) {
            handleGameMode();
            return 'Game Mode activated';
          }
          if (q.includes('xbox')) {
            setXboxModalOpen(true);
            return 'Opened Xbox Series X hub';
          }
          if (q.includes('ai cam') || q.includes('vision') || q.includes('camera')) {
            setAiCameraOpen(true);
            return 'Opened Live Label Vision AI Camera';
          }
          if (q.includes('pc link') || q.includes('pc screen')) {
            setPcBridgeOpen(true);
            return 'Opened PC Link & Monitor Peek';
          }
          if (q.includes('roomba') || q.includes('clean') || q.includes('organize')) {
            setWorkspaces((prev) => organizeWorkspacesList(prev));
            sendHostMessage('systemAction', { action: 'roomba-cleanup' });
            return 'Roomba organized all 7 books & cleaned cache';
          }
          if (q.includes('interp') || q.includes('translate')) {
            setInterpreterOpen(true);
            return 'Opened 180° Face-to-Face Interpreter';
          }
          if (q.includes('sketch') || q.includes('draw')) {
            setSketchPadOpen(true);
            return 'Opened S-Pen Sketch Pad';
          }
          if (q.includes('drive') || q.includes('car')) {
            setDrivingDeckOpen(true);
            return 'Opened Driving Deck';
          }
          if (q.includes('antigravity')) {
            sendHostMessage('systemAction', { action: 'antigravity' });
            return 'Launching ★ Antigravity';
          }
          if (q.startsWith('note ') || q.startsWith('save ')) {
            const txt = rawCmd.replace(/^(note|save)\s+/i, '').trim();
            if (txt) {
              setNotes((prev) => (prev.trim() ? `${prev}\n• ${txt}` : `• ${txt}`));
              return `Saved to Desk Pad: "${txt}"`;
            }
          }
          const matchedMacro = customMacros.find((m) => q.includes(m.name.toLowerCase()));
          if (matchedMacro) {
            handleRunCustomMacro(matchedMacro);
            return `Ran custom macro "${matchedMacro.name}"`;
          }
          return null;
        }}
        onOpenAntigravity={() => sendHostMessage('systemAction', { action: 'antigravity' })}
        onOpenParking={() => setParkingModalOpen(true)}
        onOpenNotifications={() => setNotifModalOpen(true)}
        onToast={showToast}
      />
      )}

      {shellState.posture === 'flex' && (
        <FlexStreamDeck
          pcUrl={pcBridgeUrl}
          onAction={(action) => sendHostMessage('systemAction', { action })}
          onOpenAiCamera={() => setAiCameraOpen(true)}
          onOpenPcBridge={() => setPcBridgeOpen(true)}
          onGameMode={handleGameMode}
          onToast={showToast}
        />
      )}

      {featureFlags.showEdgeRail && (
      <SmartSidebar
        onQuickLaunch={launchQuickApp}
        onOpenSigils={() => setSigilPadOpen(true)}
        onTakeScreenshot={() => sendHostMessage('systemAction', { action: 'take-screenshot' })}
        onPowerXbox={() => {
          const cfg = loadXboxWakeConfig();
          if (cfg.liveId.trim()) {
            sendHostMessage('systemAction', {
              action: 'xbox-power-on',
              extra: `${cfg.liveId.trim()}|${cfg.ip.trim()}`,
            });
            showToast('Edge Rail → Powering On Xbox Series X!');
          } else {
            setXboxModalOpen(true);
            showToast('Set Xbox Live Device ID once in Xbox Hub');
          }
        }}
        onOpenVideos={() => setCreatorDeskOpen(true)}
        onOpenAiKiosk={() => setAiKioskOpen(true)}
        onLaunchAppPair={(pair) => {
          if (pair === 'ai-yt') {
            sendHostMessage('systemAction', { action: 'antigravity' });
            launchQuickApp(['youtube'], 'https://www.youtube.com/@chaseham00', undefined, 'half');
            showToast('Split Pair: Antigravity + YouTube');
          } else {
            sendHostMessage('systemAction', { action: 'xbox-app' });
            launchQuickApp(['instagram'], 'https://www.instagram.com', undefined, 'half');
            showToast('Split Pair: Xbox + Instagram');
          }
        }}
        topApps={workspaces
          .flatMap((w) => w.items)
          .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
          .sort((a, b) => (usageCounts[b.id] ?? 0) - (usageCounts[a.id] ?? 0))
          .slice(0, 4)
          .map((item) => ({
            id: item.id,
            name: item.name,
            icon: renderIcon(item.kind, item.iconUrl ?? liveIconById.get(item.path), 'sm'),
            onClick: () => recordAndOpen(item),
          }))}
        onGameMode={handleGameMode}
        onVoiceAssistant={() => sendHostMessage('systemAction', { action: 'voice-assistant' })}
        onAddApp={() => {
          if (isWindowsBinder) setActiveBinderId(workspaces[0].id);
          setAddSource('apps');
          setAddQuery('');
          setAddModalOpen(true);
        }}
        onOpenCustomizer={() => setCustomizerOpen(true)}
      />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
