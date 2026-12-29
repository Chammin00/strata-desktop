import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type MouseEvent } from 'react';
import {
  Activity,
  AtSign,
  Bell,
  BellOff,
  Bluetooth,
  Calendar,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Cloud,
  CloudRain,
  CloudSun,
  Code2,
  Columns2,
  Rows2,
  Compass,
  Copy,
  EyeOff,
  FileText,
  Film,
  Fingerprint,
  Flashlight,
  Folder,
  Gamepad2,
  Ghost,
  Globe,
  GraduationCap,
  Grid3x3,
  Headphones,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Info,
  Keyboard,
  Landmark,
  Laptop,
  Layers,
  Link2,
  Lock,
  Mail,
  MapPin,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Mic,
  Minimize2,
  Monitor,
  Moon,
  MousePointer2,
  Music,
  Navigation,
  Pause,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  Pin,
  Plane,
  Play,
  Plus,
  Power,
  Radio,
  RefreshCw,
  Rocket,
  RotateCw,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Signal,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  Sun,
  Terminal,
  Timer,
  Trash2,
  Trophy,
  Tv,
  Video,
  Volume2,
  Wallet,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { isNativeHost, sendHostMessage, subscribeHostMessages } from './bridge';
import { AppDrawerBook } from './components/AppDrawerBook';
import { RealisticWeatherHero } from './components/RealisticWeatherHero';
import {
  CHAM_FEATURE_GUIDE,
  DeviceCareSheet,
  FeatureGuideSheet,
  SuperDeviceOrbSheet,
  SuperHubSheet,
  type SuperHubItem,
} from './components/ChamPowerSheets';
import { FlexModeStudio } from './components/FlexModeStudio';
import { Retro2DMotionStage } from './components/Retro2DMotionStage';
import { EmulatorBadgeIcon, SamsungOneUI7Icon, type OneUI7IconKind } from './components/SamsungOneUI7Icons';
import { getApiBase } from './utils/apiBase';
import { hapticSwitch, hapticTick } from './utils/haptics';
import {
  deleteChamGif,
  listChamGifs,
  saveChamGif,
} from './utils/chamGifStore';
import {
  deleteHomePhoto,
  listHomePhotos,
  saveHomePhoto,
} from './utils/homePhotoStore';
import {
  deleteMotionWallpaper,
  listMotionWallpapers,
  saveMotionWallpaper,
} from './utils/wallpaperStore';
import type {
  CalendarSnapshot,
  DeviceHealthReport,
  NotificationSnapshot,
  RecentCommsState,
  ShellState,
  StartMenuApp,
  SystemTelemetry,
} from './types';
import './fold-shell.css';

type FoldPosture = 'cover' | 'unfolded' | 'flex';
type PostureMode = 'auto' | FoldPosture;
type WallpaperId =
  | 'fold-blue'
  | 'fold-silver'
  | 'fold-black'
  | 'fold-emerald'
  | 'fold-bronze'
  | 'fold-crimson'
  | 'fold-ocean'
  | 'motion';
type IconPackId = 'oneui7' | 'monet' | 'nothing' | 'linex';
type CoverStyle = 'spreads' | 'niagara';
type AccentId = 'blue' | 'brass' | 'emerald' | 'crimson' | 'mono';
type IconShapeId = 'squircle' | 'circle' | 'rounded';
type IconSizeId = 'compact' | 'standard' | 'large';
type FocusModeId = 'normal' | 'study' | 'gaming' | 'night';
type WallpaperTarget = 'both' | 'cover' | 'unfolded';

interface CustomSplitPair {
  id: string;
  label: string;
  sub: string;
  pair: string;
  isCustom?: boolean;
}

interface MotionWallpaperItem {
  id: string;
  name: string;
  url: string;
}

interface ChamGifItem {
  id: string;
  name: string;
  url: string;
  fileName?: string;
  sizeKb?: number;
  addedAt: number;
  source: 'native' | 'local';
  blob?: Blob;
}

interface HomePhotoItem {
  id: string;
  name: string;
  url: string;
  fileName?: string;
  dateLabel?: string;
  kind?: 'google-album' | 'device' | 'local';
  addedAt: number;
  source: 'native' | 'local';
}

interface KeyboardStatus {
  activeLabel: string;
  activeId?: string;
  hasGboard: boolean;
  gboardEnabled: boolean;
  hasUnexpected: boolean;
  unexpectedEnabled: boolean;
  hasHackers: boolean;
  accessibilityEnabled: boolean;
  canAutoSwitch: boolean;
  autoTerminalEnabled: boolean;
}

interface PcWolConfig {
  macs: string;
  broadcast: string;
  relayUrl: string;
}

interface PcOnlineStatus {
  online: boolean | null;
  host?: string;
  latencyMs?: number;
  relayActive: boolean;
}

const WOL_CONFIG_KEY = 'cham.fold.wol.v1';
const DEFAULT_WOL_CONFIG: PcWolConfig = {
  macs: '14:4F:D7:C7:E3:CD,C4:3D:1A:3E:14:35',
  broadcast: '192.168.1.255',
  relayUrl: '',
};

const DAILY_WALLPAPERS: WallpaperId[] = [
  'fold-blue',
  'fold-emerald',
  'fold-silver',
  'fold-bronze',
  'fold-ocean',
  'fold-crimson',
  'fold-black',
];

interface AppVisual {
  bg: string;
  accent: string;
  kind: OneUI7IconKind;
}

interface ProjectEntry {
  id: string;
  name: string;
  category: string;
  summary: string;
  url: string;
}

interface HomeFolder {
  id: string;
  name: string;
  apps: StartMenuApp[];
}

interface LiveWeather {
  tempF: number;
  feelsLikeF?: number;
  highF: number;
  lowF: number;
  humidity?: number;
  windMph?: number;
  isDay?: boolean;
  condition: string;
  code: number;
  hourly: Array<{ label: string; tempF: number; code: number }>;
}

interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

const WALLPAPER_KEY = 'cham.oneui.wallpaper.v1';
const COVER_WALLPAPER_KEY = 'cham.oneui.coverWallpaper.v1';
const DAILY_ROTATE_KEY = 'cham.oneui.dailyRotate.v1';
const ICON_PACK_KEY = 'cham.oneui.iconPack.v1';
const HIDE_LABELS_KEY = 'cham.oneui.hideLabels.v1';
const COVER_STYLE_KEY = 'cham.oneui.coverStyle.v2';
const ACCENT_KEY = 'cham.oneui.accent.v1';
const GLASS_ALPHA_KEY = 'cham.oneui.glassAlpha.v1';
const ICON_SHAPE_KEY = 'cham.oneui.iconShape.v1';
const ICON_SIZE_KEY = 'cham.oneui.iconSize.v1';
const FOCUS_MODE_KEY = 'cham.oneui.focusMode.v1';
const CUSTOM_PAIRS_KEY = 'cham.oneui.customPairs.v1';
const FAVORITES_KEY = 'cham.oneui.favorites.v1';
const AUTOMATIONS_KEY = 'cham.oneui.automations.v1';
const CHECKLIST_KEY = 'cham.oneui.checklist.v1';
const DRIVE_ROUTES_KEY = 'cham.oneui.driveRoutes.v1';
const PARKING_PIN_KEY = 'cham.oneui.parkingPin.v1';

interface DriveRoutes {
  home: string;
  work: string;
}

interface ParkingPin {
  lat?: number;
  lng?: number;
  note: string;
  savedAt: string;
}

const QUICK_REPLIES = ['On my way', 'Call you in 5', 'Sounds good'] as const;

const SPORTS_SCORE_APPS: Array<{ id: string; name: string; sub: string; pkg: string; url: string; color: string }> = [
  { id: 'sp-espn', name: 'ESPN', sub: 'Live Scores & Breaking', pkg: 'com.espn.score_center', url: 'https://www.espn.com', color: '#cc0000' },
  { id: 'sp-nba', name: 'NBA', sub: 'Box Scores & League Pass', pkg: 'com.nbimobile.gametime.nba2011', url: 'https://www.nba.com/games', color: '#1d428a' },
  { id: 'sp-nfl', name: 'NFL', sub: 'GameDay & RedZone', pkg: 'com.gotv.nflgamecenter.us.lite', url: 'https://www.nfl.com/scores', color: '#013369' },
  { id: 'sp-mlb', name: 'MLB', sub: 'Live At-Bat & Gameday', pkg: 'com.bamnetworks.mobile.android.gameday.atbat', url: 'https://www.mlb.com/scores', color: '#002d72' },
  { id: 'sp-br', name: 'Bleacher Report', sub: 'Alerts & Highlights', pkg: 'com.bleacherreport.android.teamstream', url: 'https://bleacherreport.com', color: '#18181b' },
  { id: 'sp-yahoo', name: 'Yahoo Sports', sub: 'Fantasy & Live Odds', pkg: 'com.yahoo.mobile.client.android.sportacular', url: 'https://sports.yahoo.com', color: '#5f01d1' },
];

const SPORTS_STREAM_APPS: Array<{ id: string; name: string; sub: string; pkg: string; url: string; color: string }> = [
  { id: 'sp-yttv', name: 'YouTube TV', sub: 'Live Sports & Multiview', pkg: 'com.google.android.apps.youtube.unplugged', url: 'https://tv.youtube.com', color: '#dc2626' },
  { id: 'sp-tennis', name: 'Tennis / ATP', sub: 'Live Matches & Draws', pkg: 'com.atp.android', url: 'https://www.atptour.com/en/scores/current', color: '#15803d' },
  { id: 'sp-score', name: 'theScore', sub: 'Fast Scoreboard', pkg: 'com.fivemobile.thescore', url: 'https://www.thescore.com', color: '#0284c7' },
  { id: 'sp-ytsp', name: 'YT Sports', sub: 'Live Highlights & Clips', pkg: 'com.google.android.youtube', url: 'https://www.youtube.com/sports', color: '#b91c1c' },
];

const CREATOR_APPS: Array<{ id: string; name: string; sub: string; action?: string; path?: string }> = [
  { id: 'cr-vstudio', name: 'Visual Studio (Mobile)', sub: 'Soundbytes, timeline & mix via Tailscale', path: 'https://champc.tailf1fbcd.ts.net:8765' },
  { id: 'cr-ytstudio', name: 'YouTube Studio', sub: '@chaseham00 analytics & uploads', action: 'yt-studio' },
  { id: 'cr-ytchan', name: 'Chase Hamilton', sub: 'Public @chaseham00 channel', action: 'my-youtube' },
  { id: 'cr-flow', name: 'Google Flow', sub: 'AI cinema & video generation', path: 'https://labs.google/fx/tools/flow' },
  { id: 'cr-canva', name: 'Canva', sub: 'Thumbnails & channel graphics', path: 'https://www.canva.com' },
  { id: 'cr-twitch', name: 'Twitch Studio', sub: 'Stream manager & live chat', action: 'media-twitch' },
];

const CREATOR_PAIRS: CustomSplitPair[] = [
  { id: 'cp-vs-yt', label: 'Visual Studio + YT Studio', sub: 'Edit soundbytes & publish side-by-side', pair: 'https://champc.tailf1fbcd.ts.net:8765|https://studio.youtube.com' },
  { id: 'cp-yt-notes', label: 'YT Studio + Notes', sub: 'Script & analytics side-by-side', pair: 'https://studio.youtube.com|com.samsung.android.app.notes' },
  { id: 'cp-canva-gal', label: 'Canva + Gallery', sub: 'Thumbnails & media assets', pair: 'https://www.canva.com|com.sec.android.gallery3d' },
];

const SOCIAL_VAULT_APPS: StartMenuApp[] = [
  { id: 'soc-ig', name: 'Instagram', path: 'android-app://com.instagram.android', category: 'Social', iconUrl: null },
  { id: 'soc-fb', name: 'Facebook', path: 'android-app://com.facebook.katana', category: 'Social', iconUrl: null },
  { id: 'soc-tt', name: 'TikTok', path: 'android-app://com.zhiliaoapp.musically', category: 'Social', iconUrl: null },
  { id: 'soc-x', name: 'X / Twitter', path: 'android-app://com.twitter.android', category: 'Social', iconUrl: null },
  { id: 'soc-rd', name: 'Reddit', path: 'android-app://com.reddit.frontpage', category: 'Social', iconUrl: null },
  { id: 'soc-sc', name: 'Snapchat', path: 'android-app://com.snapchat.android', category: 'Social', iconUrl: null },
  { id: 'soc-dc', name: 'Discord', path: 'android-app://com.discord', category: 'Social', iconUrl: null },
  { id: 'soc-th', name: 'Threads', path: 'android-app://com.instagram.barcelona', category: 'Social', iconUrl: null },
];

const DEV_AI_TOOLS: Array<{ id: string; name: string; sub: string; action?: string; path?: string }> = [
  { id: 'dev-ag', name: 'Antigravity', sub: 'Autonomous agent workspace', action: 'antigravity' },
  { id: 'dev-gh', name: 'GitHub (Chammin00)', sub: 'Repositories, PRs & Actions', action: 'my-github' },
  { id: 'dev-gem', name: 'Gemini AI', sub: 'Multimodal assistant', action: 'gemini' },
  { id: 'dev-ais', name: 'Google AI Studio', sub: 'Prompt & API workbench', path: 'https://aistudio.google.com' },
  { id: 'dev-nb', name: 'NotebookLM', sub: 'Source-grounded research', path: 'https://notebooklm.google.com' },
  { id: 'dev-px', name: 'Perplexity AI', sub: 'Live cited research', path: 'https://www.perplexity.ai' },
];

const TRAVEL_APPS: Array<{ id: string; name: string; gate: string; sub: string; action?: string; path?: string }> = [
  { id: 'tr-maps', name: 'Google Maps', gate: 'A1', sub: 'Navigation, live traffic & places', action: 'google-maps' },
  { id: 'tr-waze', name: 'Waze', gate: 'A2', sub: 'Road alerts & fastest routes', path: 'android-app://com.waze' },
  { id: 'tr-uber', name: 'Uber', gate: 'B1', sub: 'Rides & airport pickup', path: 'android-app://com.ubercab' },
  { id: 'tr-flights', name: 'Google Flights', gate: 'B2', sub: 'Flight tracking & fares', path: 'https://www.google.com/travel/flights' },
  { id: 'tr-airbnb', name: 'Airbnb', gate: 'C1', sub: 'Stays & check-in passes', path: 'android-app://com.airbnb.android' },
  { id: 'tr-translate', name: 'Google Translate', gate: 'C2', sub: 'Camera & live conversation', action: 'google-translate' },
];

interface MotionAutoState {
  shakeAction: 'camera' | 'burst10' | 'screenshot' | 'flashlight' | 'off';
  autoPopDoorbell: boolean;
  pocketSmartEnabled: boolean;
  autoDropScreenshots: boolean;
  batteryCapAlert: boolean;
  pcBridgeUrl: string;
}

const DEFAULT_AUTOMATIONS: MotionAutoState = {
  shakeAction: 'camera',
  autoPopDoorbell: true,
  pocketSmartEnabled: true,
  autoDropScreenshots: true,
  batteryCapAlert: true,
  pcBridgeUrl: 'http://192.168.1.67:4179',
};
const ALPHA_KEYS = ['★', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'] as const;

const UTILITY_APPS: StartMenuApp[] = [
  { id: 'u-settings', name: 'Settings', path: 'android-app://com.android.settings', category: 'Utilities', iconUrl: null },
  { id: 'u-tvremotes', name: 'TV Remotes', path: 'android-app://com.cham.tvremotes', category: 'Utilities', iconUrl: null },
  { id: 'u-calc', name: 'Calculator', path: 'android-app://com.sec.android.app.popupcalculator', category: 'Utilities', iconUrl: null },
  { id: 'u-clock', name: 'Clock', path: 'android-app://com.sec.android.app.clockpackage', category: 'Utilities', iconUrl: null },
  { id: 'u-files', name: 'My Files', path: 'android-app://com.sec.android.app.myfiles', category: 'Utilities', iconUrl: null },
  { id: 'u-rec', name: 'Voice Recorder', path: 'android-app://com.sec.android.app.voicenote', category: 'Utilities', iconUrl: null },
  { id: 'u-care', name: 'Device Care', path: 'android-app://com.samsung.android.lool', category: 'Utilities', iconUrl: null },
];

const STOCK_APPS: StartMenuApp[] = [
  { id: 's-phone', name: 'Phone', path: 'android-app://com.samsung.android.dialer', category: 'Samsung', iconUrl: null },
  { id: 's-messages', name: 'Messages', path: 'android-app://com.google.android.apps.messaging', category: 'Google', iconUrl: null },
  { id: 's-chrome', name: 'Chrome', path: 'android-app://com.android.chrome', category: 'Google', iconUrl: null },
  { id: 's-gallery', name: 'Gallery', path: 'android-app://com.sec.android.gallery3d', category: 'Samsung', iconUrl: null },
  { id: 's-camera', name: 'Camera', path: 'android-app://com.sec.android.app.camera', category: 'Samsung', iconUrl: null },
  { id: 's-play', name: 'Play Store', path: 'android-app://com.android.vending', category: 'Google', iconUrl: null },
  { id: 's-notes', name: 'Notes', path: 'android-app://com.samsung.android.app.notes', category: 'Samsung', iconUrl: null },
  { id: 's-calendar', name: 'Calendar', path: 'android-app://com.samsung.android.calendar', category: 'Samsung', iconUrl: null },
  { id: 's-files', name: 'My Files', path: 'android-app://com.sec.android.app.myfiles', category: 'Samsung', iconUrl: null },
  { id: 's-settings', name: 'Settings', path: 'android-app://com.android.settings', category: 'System', iconUrl: null },
  { id: 's-youtube', name: 'YouTube', path: 'android-app://com.google.android.youtube', category: 'Google', iconUrl: null },
  { id: 's-gmail', name: 'Gmail', path: 'android-app://com.google.android.gm', category: 'Google', iconUrl: null },
  { id: 's-maps', name: 'Maps', path: 'android-app://com.google.android.apps.maps', category: 'Google', iconUrl: null },
  { id: 's-ytm', name: 'YT Music', path: 'android-app://com.google.android.apps.youtube.music', category: 'Google', iconUrl: null },
  { id: 's-drive', name: 'Drive', path: 'android-app://com.google.android.apps.docs', category: 'Google', iconUrl: null },
  { id: 's-photos', name: 'Photos', path: 'android-app://com.google.android.apps.photos', category: 'Google', iconUrl: null },
];

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: 'c1', text: 'Review Fold 6 home layout', done: true },
  { id: 'c2', text: 'Pin favorite apps to Taskbar', done: false },
  { id: 'c3', text: 'Pick custom icon pack in Quick Panel', done: false },
];

const FREQUENT_PERSONAL_APPS: StartMenuApp[] = [
  { id: 'fav-twitch', name: 'Twitch', path: 'android-app://tv.twitch.android.app', category: 'Frequent', iconUrl: null },
  { id: 'fav-chess', name: 'Chess.com', path: 'android-app://com.chess', category: 'Frequent', iconUrl: null },
  { id: 'fav-drive', name: 'Google Drive', path: 'android-app://com.google.android.apps.docs', category: 'Frequent', iconUrl: null },
  { id: 'fav-antigravity', name: 'Antigravity', path: 'https://antigravity.google', category: 'Frequent', iconUrl: null },
  { id: 'fav-xbox', name: 'Xbox App', path: 'android-app://com.microsoft.xboxone.smartglass', category: 'Frequent', iconUrl: null },
];

const FINANCE_BANKING_APPS: Array<{ id: string; name: string; sub: string; pkg: string; url: string; color: string }> = [
  { id: 'fin-chase', name: 'Chase Bank', sub: 'Checking & Credit', pkg: 'com.chase.sig.android', url: 'https://secure.chase.com', color: '#117aca' },
  { id: 'fin-cashapp', name: 'Cash App', sub: 'Instant Transfer', pkg: 'com.squareup.cash', url: 'https://cash.app', color: '#00d632' },
  { id: 'fin-venmo', name: 'Venmo', sub: 'Peer Payments', pkg: 'com.venmo', url: 'https://venmo.com', color: '#008cff' },
  { id: 'fin-paypal', name: 'PayPal', sub: 'Online Wallet', pkg: 'com.paypal.android.p2pmobile', url: 'https://www.paypal.com', color: '#003087' },
  { id: 'fin-capone', name: 'Capital One', sub: 'Cards & Savings', pkg: 'com.konylabs.capitalone', url: 'https://www.capitalone.com', color: '#d03027' },
  { id: 'fin-samwallet', name: 'Samsung Wallet', sub: 'Tap to Pay & IDs', pkg: 'com.samsung.android.spay', url: 'android-app://com.samsung.android.spay', color: '#1428a0' },
  { id: 'fin-gwallet', name: 'Google Wallet', sub: 'Cards & Passes', pkg: 'com.google.android.apps.walletnfcrel', url: 'https://wallet.google', color: '#1a73e8' },
  { id: 'fin-zelle', name: 'Zelle', sub: 'Bank Transfers', pkg: 'com.zellepay.zelle', url: 'https://www.zellepay.com', color: '#6d1ed4' },
];

const FINANCE_INVEST_APPS: Array<{ id: string; name: string; sub: string; pkg: string; url: string; color: string }> = [
  { id: 'fin-rh', name: 'Robinhood', sub: 'Stocks & Options', pkg: 'com.robinhood.android', url: 'https://robinhood.com', color: '#00c805' },
  { id: 'fin-fid', name: 'Fidelity', sub: 'Retirement & IRA', pkg: 'com.fidelity.android', url: 'https://www.fidelity.com', color: '#4d8b31' },
  { id: 'fin-cb', name: 'Coinbase', sub: 'Crypto Portfolio', pkg: 'com.coinbase.android', url: 'https://www.coinbase.com', color: '#0052ff' },
  { id: 'fin-ck', name: 'Credit Karma', sub: 'Scores & Reports', pkg: 'com.creditkarma.mobile', url: 'https://www.creditkarma.com', color: '#00b67a' },
  { id: 'fin-sheets', name: 'Google Sheets', sub: 'Budgets & Ledgers', pkg: 'com.google.android.apps.docs.editors.sheets', url: 'https://sheets.google.com', color: '#0f9d58' },
  { id: 'fin-homeval', name: 'Track Home Value', sub: 'Property Equity App', pkg: 'com.android.chrome', url: 'https://github.com/Chammin00', color: '#b08d4f' },
];

const MUSIC_INSTANT_STATIONS: Array<{ id: string; label: string; query: string }> = [
  { id: 'st-supermix', label: 'My Supermix', query: 'My Supermix' },
  { id: 'st-hiphop', label: 'Hip-Hop', query: 'Hip Hop hits playlist' },
  { id: 'st-lofi', label: 'Chill Lo-Fi', query: 'Lofi hip hop chill beats' },
  { id: 'st-workout', label: 'Workout', query: 'High energy workout hip hop mix' },
  { id: 'st-rnb', label: '90s R&B', query: '90s R&B classics mix' },
  { id: 'st-gaming', label: 'Gaming OST', query: 'Sonic and Donkey Kong Country soundtrack' },
];

const PROTECTED_FINANCE_PKGS = new Set<string>([
  ...FINANCE_BANKING_APPS.map((f) => f.pkg.toLowerCase()),
  ...FINANCE_INVEST_APPS.map((f) => f.pkg.toLowerCase()).filter((p) => p !== 'com.android.chrome' && p !== 'com.google.android.apps.docs.editors.sheets'),
  'com.wf.wellsfargomobile',
  'com.infonow.bofa',
  'com.citi.citimobile',
  'com.americanexpress.android.acctsvcs.us',
  'com.schwab.mobile',
  'com.vanguard',
  'com.chime.banking',
  'com.sofi.mobile',
  'com.ally.mobilebanking',
  'com.usaa.mobile.android.usaa',
  'com.discover.mobile',
  'com.intuit.creditkarma',
  'com.mint',
  'org.webull.app',
  'com.etrade.mobilepro.activity',
  'com.navyfederal.android',
  'com.pnc.ecommerce.mobile',
  'com.truist.mobile',
  'com.usbank.mobilebanking',
]);

const PROTECTED_SOCIAL_PKGS = new Set<string>([
  ...SOCIAL_VAULT_APPS.map((s) => s.path.replace(/^android-app:\/\//, '').toLowerCase()),
  'com.facebook.orca',
  'com.ss.android.ugc.trill',
  'com.whatsapp',
  'org.telegram.messenger',
  'com.pinterest',
  'com.linkedin.android',
  'com.tumblr',
  'xyz.blueskyweb.app',
  'org.joinmastodon.android',
]);

const FINANCE_NAME_RE = /\b(chase|cash\s*app|venmo|paypal|capital\s*one|samsung\s*wallet|samsung\s*pay|google\s*wallet|zelle|robinhood|fidelity|coinbase|credit\s*karma|wells\s*fargo|bank\s*of\s*america|citibank|amex|american\s*express|schwab|vanguard|chime|sofi|ally\s*bank|usaa|discover|webull|e\*?trade|navy\s*federal|pnc|truist|us\s*bank|banking|wallet)\b/i;
const SOCIAL_NAME_RE = /\b(instagram|facebook|messenger|tiktok|twitter|reddit|snapchat|discord|threads|whatsapp|telegram|pinterest|linkedin|tumblr|bluesky)\b|^x$/i;

function isProtectedFinanceApp(app: StartMenuApp): boolean {
  const pkg = app.path.replace(/^android-app:\/\//, '').toLowerCase();
  if (PROTECTED_FINANCE_PKGS.has(pkg)) return true;
  if (pkg === 'com.android.chrome' || pkg === 'com.google.android.apps.docs.editors.sheets') return false;
  return FINANCE_NAME_RE.test(app.name.trim());
}

function isProtectedSocialApp(app: StartMenuApp): boolean {
  const pkg = app.path.replace(/^android-app:\/\//, '').toLowerCase();
  if (PROTECTED_SOCIAL_PKGS.has(pkg)) return true;
  return SOCIAL_NAME_RE.test(app.name.trim());
}

const SHOPPING_MAJOR_APPS: Array<{ id: string; name: string; sub: string; pkg: string; url: string; color: string }> = [
  { id: 'sh-amazon', name: 'Amazon', sub: 'Prime Orders & Deals', pkg: 'com.amazon.mShop.android.shopping', url: 'https://www.amazon.com', color: '#ff9900' },
  { id: 'sh-walmart', name: 'Walmart', sub: 'Pickup & Delivery', pkg: 'com.walmart.android', url: 'https://www.walmart.com', color: '#0071ce' },
  { id: 'sh-target', name: 'Target', sub: 'Drive Up & Circle', pkg: 'com.target.ui', url: 'https://www.target.com', color: '#cc0000' },
  { id: 'sh-bestbuy', name: 'Best Buy', sub: 'Electronics & Tech', pkg: 'com.bestbuy.android', url: 'https://www.bestbuy.com', color: '#0046be' },
  { id: 'sh-ebay', name: 'eBay', sub: 'Auctions & Collectibles', pkg: 'com.ebay.mobile', url: 'https://www.ebay.com', color: '#e53238' },
  { id: 'sh-costco', name: 'Costco', sub: 'Warehouse & Membership', pkg: 'com.costco.app.android', url: 'https://www.costco.com', color: '#e31837' },
  { id: 'sh-sams', name: "Sam's Club", sub: 'Scan & Go Checkout', pkg: 'com.rfi.sams.android', url: 'https://www.samsclub.com', color: '#0067a0' },
  { id: 'sh-shop', name: 'Shop', sub: 'Package Tracking & Stores', pkg: 'com.shopify.arrive', url: 'https://shop.app', color: '#5a31f4' },
];

const SHOPPING_DEALS_APPS: Array<{ id: string; name: string; sub: string; pkg: string; url: string; color: string }> = [
  { id: 'sh-nike', name: 'Nike', sub: 'Sneakers & Drops', pkg: 'com.nike.omega|com.nike.snkrs', url: 'https://www.nike.com', color: '#111111' },
  { id: 'sh-stockx', name: 'StockX', sub: 'Verified Sneakers & Streetwear', pkg: 'com.stockx.stockx', url: 'https://stockx.com', color: '#006340' },
  { id: 'sh-etsy', name: 'Etsy', sub: 'Handmade & Custom Goods', pkg: 'com.etsy.android', url: 'https://www.etsy.com', color: '#f1641e' },
  { id: 'sh-temu', name: 'Temu', sub: 'Factory Direct Deals', pkg: 'com.einnovation.temu', url: 'https://www.temu.com', color: '#fb7701' },
  { id: 'sh-homedepot', name: 'Home Depot', sub: 'Tools & Home Projects', pkg: 'com.thehomedepot', url: 'https://www.homedepot.com', color: '#f96302' },
  { id: 'sh-newegg', name: 'Newegg', sub: 'PC Parts & GPUs', pkg: 'com.newegg.app', url: 'https://www.newegg.com', color: '#f58220' },
  { id: 'sh-doordash', name: 'DoorDash', sub: 'Food & Store Delivery', pkg: 'com.dd.doordash', url: 'https://www.doordash.com', color: '#ff3008' },
  { id: 'sh-instacart', name: 'Instacart', sub: 'Same-Day Groceries', pkg: 'com.instacart.client', url: 'https://www.instacart.com', color: '#43b02a' },
];

const PROTECTED_SHOPPING_PKGS = new Set<string>([
  ...SHOPPING_MAJOR_APPS.flatMap((s) => s.pkg.toLowerCase().split('|')),
  ...SHOPPING_DEALS_APPS.flatMap((s) => s.pkg.toLowerCase().split('|')),
  'com.zzkko',
  'com.alibaba.aliexpresshd',
  'com.goat.app',
  'com.mercariapp.mercari',
  'com.poshmark.app',
  'com.offerup',
  'com.lowes.android',
  'com.chewy.android',
  'com.wayfair.wayfair',
  'com.sephora',
  'com.ulta',
  'com.macys.android',
  'com.nordstrom.app',
  'com.kohls.mcommerce.opal',
  'com.ubercab.eats',
  'com.grubhub.android',
  'com.kroger.mobile',
  'com.heb.myheb',
  'com.usablenet.mobile.walgreen',
  'com.cvs.launchers.cvs',
  'com.samsung.ecomm',
  'com.gamestop.powerup',
  'com.microcenter.mobile',
  'com.adidas.app',
  'com.footlocker.approved',
  'com.finishline.mobile',
]);

const SHOPPING_NAME_RE = /\b(amazon\s*shopping|walmart|target|best\s*buy|ebay|costco|sam'?s\s*club|temu|shein|aliexpress|etsy|stockx|goat|mercari|poshmark|offerup|home\s*depot|lowe'?s|newegg|doordash|uber\s*eats|grubhub|instacart|chewy|wayfair|sephora|ulta|macy'?s|nordstrom|kohl'?s|gamestop|micro\s*center|shop\s*samsung|nike|snkrs|adidas|foot\s*locker)\b|^amazon$|^shop$/i;

function isProtectedShoppingApp(app: StartMenuApp): boolean {
  const pkg = app.path.replace(/^android-app:\/\//, '').toLowerCase();
  if (pkg === 'com.amazon.avod.thirdpartyclient') return false;
  if (PROTECTED_SHOPPING_PKGS.has(pkg)) return true;
  return SHOPPING_NAME_RE.test(app.name.trim());
}

const STUDY_TRAINING_APKS: StartMenuApp[] = [
  { id: 'apk-rhel10', name: 'RHEL 10 Study', path: 'android-app://com.cham.rhel10study', category: 'EX200 30-Quest Lab', iconUrl: null },
  { id: 'apk-certguide', name: 'Cert Guide', path: 'android-app://com.cham.certguide', category: 'Daily Study & RHCSA Term', iconUrl: null },
  { id: 'apk-cert3d', name: '3D Cert Studio', path: 'android-app://com.cham.certstudio3d', category: 'RHCSA / AWS / Sec+ 3D', iconUrl: null },
  { id: 'apk-secplus', name: 'Security+ Sim', path: 'android-app://com.cham.secplussim', category: 'SY0-701 Mock & PBQ Labs', iconUrl: null },
  { id: 'apk-aws', name: 'AWS Study', path: 'android-app://com.cham.awsstudy', category: 'SAA-C03 / CLF-C02 Hub', iconUrl: null },
  { id: 'apk-bash', name: 'Bash Zero to Hero', path: 'android-app://com.scripting.zerotohero', category: 'Interactive Bash Drills', iconUrl: null },
  { id: 'apk-learning3d', name: 'Learning Studio 3D', path: 'android-app://com.cham.learningstudio', category: '7 Certification Wings 3D', iconUrl: null },
  { id: 'apk-shelldeck', name: 'ShellDeck CLI', path: 'android-app://com.cham.shelldeck', category: 'Linux & PowerShell Companion', iconUrl: null },
];

const MY_CUSTOM_APKS: StartMenuApp[] = [
  { id: 'apk-tvremotes', name: 'TV Remotes', path: 'android-app://com.cham.tvremotes', category: 'Smart Remote', iconUrl: null },
  ...STUDY_TRAINING_APKS,
  { id: 'apk-github', name: 'GitHub', path: 'https://github.com/Chammin00', category: 'Repos', iconUrl: null },
];

const FOLD_TRI_PRESETS: CustomSplitPair[] = [
  {
    id: 'tri-study',
    label: 'RHEL 10 + Notes + Calc',
    sub: 'Left Lab · Top-R Notes · Bot-R Calc',
    pair: 'com.cham.rhel10study|com.samsung.android.app.notes|com.sec.android.app.popupcalculator',
  },
  {
    id: 'tri-media',
    label: 'YouTube + Messages + Chrome',
    sub: 'Left Video · Top-R Chat · Bot-R Web',
    pair: 'com.google.android.youtube|com.google.android.apps.messaging|com.android.chrome',
  },
  {
    id: 'tri-dev',
    label: 'GitHub + Gemini + Notes',
    sub: 'Left Code · Top-R AI · Bot-R Notes',
    pair: 'https://github.com/Chammin00|https://gemini.google.com|com.samsung.android.app.notes',
  },
];

const MY_PROJECTS: ProjectEntry[] = [
  { id: 'proj-flow', name: 'Google Flow - Movies', category: 'AI Cinema', summary: 'Cinematic video & Flow generation pipelines', url: 'https://github.com/Chammin00' },
  { id: 'proj-gui', name: 'New Desktop GUI', category: 'Shell & APKs', summary: 'Strata Windows shell + Z Fold 6 One UI launcher', url: 'https://github.com/Chammin00' },
  { id: 'proj-ally', name: 'ROG Ally', category: 'Gaming', summary: 'Handheld gaming launcher & configs', url: 'https://github.com/Chammin00' },
  { id: 'proj-planet', name: 'My Planetarium', category: '3D Web', summary: 'Interactive 3D astronomy & Crunchyroll hub', url: 'https://github.com/Chammin00' },
  { id: 'proj-gamelib', name: 'Game Library', category: 'Gaming', summary: '3D ROM Studio & Xbox game library GUI', url: 'https://github.com/Chammin00/game-library' },
  { id: 'proj-comptia', name: 'CompTIA Exam Simulator', category: 'Certs', summary: 'Interactive Security+ & certification practice', url: 'https://github.com/Chammin00' },
  { id: 'proj-certs', name: 'Cert Training Guide', category: 'Certs', summary: 'RHCSA RHEL 10, AWS & OpenShift labs', url: 'https://github.com/Chammin00' },
  { id: 'proj-portfolio', name: 'GitHub Portfolio', category: 'Web', summary: 'Executive engineering portfolio & showcases', url: 'https://github.com/Chammin00' },
  { id: 'proj-choogle', name: 'Choogle', category: 'AI Search', summary: 'Custom search & knowledge hub', url: 'https://github.com/Chammin00' },
  { id: 'proj-cmd', name: 'Command Helper', category: 'CLI', summary: 'RHEL Bash & PowerShell command reference', url: 'https://github.com/Chammin00' },
  { id: 'proj-homeval', name: 'Track Home Value', category: 'Finance', summary: 'Property value & equity tracker', url: 'https://github.com/Chammin00' },
  { id: 'proj-yt', name: 'YouTube Channels', category: 'Creator', summary: '@chaseham00 Shorts, soundbytes & production', url: 'https://studio.youtube.com' },
];

interface EmulatorEntry {
  id: string;
  name: string;
  system: string;
  pkgs: string;
  fallbackUrl: string;
  accent: string;
  bg: string;
}

const EMULATORS: EmulatorEntry[] = [
  {
    id: 'emu-retroarch',
    name: 'RetroArch',
    system: 'Multi-Core',
    pkgs: 'com.retroarch.aarch64|com.retroarch',
    fallbackUrl: 'https://play.google.com/store/apps/details?id=com.retroarch.aarch64',
    accent: '#94a3b8',
    bg: 'linear-gradient(145deg, #334155, #0f172a)',
  },
  {
    id: 'emu-dolphin',
    name: 'Dolphin',
    system: 'GC / Wii',
    pkgs: 'org.dolphinemu.dolphinemu|org.dolphinemu.mmjr',
    fallbackUrl: 'https://play.google.com/store/apps/details?id=org.dolphinemu.dolphinemu',
    accent: '#38bdf8',
    bg: 'linear-gradient(145deg, #0284c7, #0c4a6e)',
  },
  {
    id: 'emu-nethersx2',
    name: 'NetherSX2',
    system: 'PS2',
    pkgs: 'xyz.aethersx2.android',
    fallbackUrl: 'https://github.com/Trixarian/NetherSX2-patch/releases',
    accent: '#60a5fa',
    bg: 'linear-gradient(145deg, #1d4ed8, #172554)',
  },
  {
    id: 'emu-ppsspp',
    name: 'PPSSPP',
    system: 'PSP',
    pkgs: 'org.ppsspp.ppssppgold|org.ppsspp.ppsspp',
    fallbackUrl: 'https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp',
    accent: '#fbbf24',
    bg: 'linear-gradient(145deg, #0ea5e9, #1e3a8a)',
  },
  {
    id: 'emu-duckstation',
    name: 'DuckStation',
    system: 'PS1',
    pkgs: 'com.github.stenzek.duckstation',
    fallbackUrl: 'https://play.google.com/store/apps/details?id=com.github.stenzek.duckstation',
    accent: '#facc15',
    bg: 'linear-gradient(145deg, #ca8a04, #713f12)',
  },
  {
    id: 'emu-melonds',
    name: 'melonDS',
    system: 'Nintendo DS',
    pkgs: 'me.magnum.melonds|com.dsemu.drastic',
    fallbackUrl: 'https://play.google.com/store/apps/details?id=me.magnum.melonds',
    accent: '#4ade80',
    bg: 'linear-gradient(145deg, #16a34a, #14532d)',
  },
  {
    id: 'emu-azahar',
    name: 'Azahar 3DS',
    system: '3DS',
    pkgs: 'io.github.azahar_emu.azahar|io.github.lime3ds.android|org.citra.citra_emu',
    fallbackUrl: 'https://github.com/azahar-emu/azahar/releases',
    accent: '#fb923c',
    bg: 'linear-gradient(145deg, #ea580c, #7c2d12)',
  },
  {
    id: 'emu-m64',
    name: 'M64Plus FZ',
    system: 'N64',
    pkgs: 'org.mupen64plusae.v3.fzurita.pro|org.mupen64plusae.v3.fzurita',
    fallbackUrl: 'https://play.google.com/store/apps/details?id=org.mupen64plusae.v3.fzurita',
    accent: '#f87171',
    bg: 'linear-gradient(145deg, #dc2626, #7f1d1d)',
  },
  {
    id: 'emu-flycast',
    name: 'Flycast',
    system: 'Dreamcast',
    pkgs: 'com.flycast.emulator',
    fallbackUrl: 'https://github.com/flyinghead/flycast/releases',
    accent: '#fb923c',
    bg: 'linear-gradient(145deg, #f97316, #9a3412)',
  },
  {
    id: 'emu-winlator',
    name: 'Winlator',
    system: 'PC / x86',
    pkgs: 'com.winlator',
    fallbackUrl: 'https://github.com/brunodev85/winlator/releases',
    accent: '#cbd5e1',
    bg: 'linear-gradient(145deg, #475569, #1e293b)',
  },
];

const FOLD_SPLIT_PAIRS = [
  {
    id: 'pair-yt-keep',
    label: 'YouTube + Notes',
    sub: 'Watch & capture notes side-by-side',
    pair: 'com.google.android.youtube|com.google.android.keep',
  },
  {
    id: 'pair-chrome-gemini',
    label: 'Chrome + Gemini',
    sub: 'Web browsing with live AI',
    pair: 'com.android.chrome|https://gemini.google.com',
  },
  {
    id: 'pair-gmail-cal',
    label: 'Gmail + Calendar',
    sub: 'Inbox triage & schedule',
    pair: 'com.google.android.gm|com.google.android.calendar',
  },
  {
    id: 'pair-maps-ytm',
    label: 'Maps + YT Music',
    sub: 'Navigation & music controls',
    pair: 'com.google.android.apps.maps|com.google.android.apps.youtube.music',
  },
];

function visualForApp(name: string): AppVisual {
  const n = name.toLowerCase();
  if (n.includes('instagram')) return { bg: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 52%, #8134af 100%)', accent: '#f472b6', kind: 'instagram' };
  if (n.includes('facebook')) return { bg: 'linear-gradient(145deg, #1877f2, #0d4ea6)', accent: '#60a5fa', kind: 'facebook' };
  if (n.includes('tiktok')) return { bg: 'linear-gradient(145deg, #161823, #07080d)', accent: '#25f4ee', kind: 'tiktok' };
  if (n.includes('twitter') || n.startsWith('x /')) return { bg: 'linear-gradient(145deg, #14171c, #060709)', accent: '#e2e8f0', kind: 'twitter' };
  if (n.includes('reddit')) return { bg: 'linear-gradient(145deg, #ff5714, #c93200)', accent: '#fb923c', kind: 'reddit' };
  if (n.includes('snapchat')) return { bg: 'linear-gradient(145deg, #fffc00, #e6d800)', accent: '#facc15', kind: 'snapchat' };
  if (n.includes('discord')) return { bg: 'linear-gradient(145deg, #5865f2, #3c46b5)', accent: '#818cf8', kind: 'discord' };
  if (n.includes('threads')) return { bg: 'linear-gradient(145deg, #181a20, #090a0e)', accent: '#f8fafc', kind: 'threads' };
  if (n.includes('ios 26') || n.includes('ios26')) return { bg: 'linear-gradient(145deg, #38bdf8, #1d4ed8)', accent: '#60a5fa', kind: 'ios26' };
  if (n.includes('rhel') || n.includes('ex200')) return { bg: 'linear-gradient(145deg, #ee1818, #7f0909)', accent: '#f87171', kind: 'rhel10' };
  if (n.includes('3d cert') || n.includes('3d studio')) return { bg: 'linear-gradient(145deg, #26211a, #0f0d0b)', accent: '#d4b475', kind: 'cert3d' };
  if (n.includes('security+')) return { bg: 'linear-gradient(145deg, #14b87a, #065f46)', accent: '#34d399', kind: 'secplus' };
  if (n.includes('cert')) return { bg: 'linear-gradient(145deg, #2b5ef5, #172554)', accent: '#60a5fa', kind: 'certguide' };
  if (n.includes('aws')) return { bg: 'linear-gradient(145deg, #273649, #111924)', accent: '#ff9900', kind: 'aws' };
  if (n.includes('sonic')) return { bg: 'linear-gradient(145deg, #2563eb, #1e3a8a)', accent: '#38bdf8', kind: 'sonic2' };
  if (n.includes('strata') || n.includes('fold')) return { bg: 'linear-gradient(145deg, #c9a45c, #6b4f1d)', accent: '#fbbf24', kind: 'strata' };
  if (n.includes('github') || n.includes('code')) return { bg: 'linear-gradient(145deg, #334155, #0f172a)', accent: '#cbd5e1', kind: 'code' };
  if (n.includes('phone') || n.includes('dial')) return { bg: 'linear-gradient(145deg, #2ee06b, #17a549)', accent: '#34d399', kind: 'phone' };
  if (n.includes('message') || n.includes('sms')) return { bg: 'linear-gradient(145deg, #4393ff, #1d64d8)', accent: '#60a5fa', kind: 'messages' };
  if (n.includes('chrome') || n.includes('internet') || n.includes('browser')) return { bg: 'linear-gradient(145deg, #f8fafc, #dbe5f4)', accent: '#60a5fa', kind: 'chrome' };
  if (n.includes('gallery') || n.includes('photo')) return { bg: 'linear-gradient(145deg, #ff5468, #d92b4b)', accent: '#fb7185', kind: 'gallery' };
  if (n.includes('camera')) return { bg: 'linear-gradient(145deg, #f04444, #b91c1c)', accent: '#f87171', kind: 'camera' };
  if (n.includes('setting')) return { bg: 'linear-gradient(145deg, #6b7c93, #334155)', accent: '#94a3b8', kind: 'settings' };
  if (n.includes('youtube music') || n.includes('yt music') || n.includes('spotify')) return { bg: 'linear-gradient(145deg, #e11d48, #9f1239)', accent: '#f43f5e', kind: 'music' };
  if (n.includes('youtube')) return { bg: 'linear-gradient(145deg, #ff2a2a, #c40000)', accent: '#f87171', kind: 'youtube' };
  if (n.includes('gmail') || n.includes('mail')) return { bg: 'linear-gradient(145deg, #f8fafc, #e2e8f0)', accent: '#f87171', kind: 'gmail' };
  if (n.includes('map')) return { bg: 'linear-gradient(145deg, #22c55e, #15803d)', accent: '#4ade80', kind: 'maps' };
  if (n.includes('calendar')) return { bg: 'linear-gradient(145deg, #f8fafc, #e2e8f0)', accent: '#60a5fa', kind: 'calendar' };
  if (n.includes('note') || n.includes('keep')) return { bg: 'linear-gradient(145deg, #fb923c, #ea580c)', accent: '#fb923c', kind: 'notes' };
  if (n.includes('twitch')) return { bg: 'linear-gradient(145deg, #772ce8, #5219ad)', accent: '#a78bfa', kind: 'twitch' };
  if (n.includes('chess')) return { bg: 'linear-gradient(145deg, #81b64c, #4c7a24)', accent: '#81b64c', kind: 'chess' };
  if (n.includes('drive')) return { bg: 'linear-gradient(145deg, #ffffff, #e2e8f0)', accent: '#2684fc', kind: 'drive' };
  if (n.includes('antigravity')) return { bg: 'linear-gradient(145deg, #1b2236, #090c14)', accent: '#d4b475', kind: 'antigravity' };
  if (n.includes('xbox')) return { bg: 'linear-gradient(145deg, #16a34a, #0b5c1c)', accent: '#4ade80', kind: 'xbox' };
  if (n.includes('tv remote') || n.includes('remote')) return { bg: 'linear-gradient(145deg, #2c313d, #12141a)', accent: '#d4b475', kind: 'tvremotes' };
  if (n.includes('calc')) return { bg: 'linear-gradient(145deg, #f8fafc, #e2e8f0)', accent: '#27b864', kind: 'calculator' };
  if (n.includes('clock') || n.includes('alarm')) return { bg: 'linear-gradient(145deg, #3b82f6, #1d4ed8)', accent: '#60a5fa', kind: 'clock' };
  if (n.includes('record') || n.includes('voice')) return { bg: 'linear-gradient(145deg, #ff4757, #c81e32)', accent: '#fb7185', kind: 'recorder' };
  if (n.includes('device care') || n.includes('care')) return { bg: 'linear-gradient(145deg, #14b8a6, #0f766e)', accent: '#2dd4bf', kind: 'devicecare' };
  if (n.includes('file') || n.includes('drive')) return { bg: 'linear-gradient(145deg, #f59e0b, #d97706)', accent: '#fbbf24', kind: 'files' };
  if (n.includes('play') || n.includes('store')) return { bg: 'linear-gradient(145deg, #f8fafc, #dbeafe)', accent: '#4ade80', kind: 'play' };
  return { bg: 'linear-gradient(145deg, #3b4b6b, #232d42)', accent: '#93c5fd', kind: 'generic' };
}

function renderGlyph(visual: AppVisual, size: number, pack: IconPackId) {
  if (pack === 'oneui7') {
    return <SamsungOneUI7Icon kind={visual.kind} />;
  }
  let color = '#ffffff';
  if (pack === 'monet') {
    color = 'var(--oneui-monet-fg)';
  } else if (pack === 'nothing') {
    color = '#f8fafc';
  } else if (pack === 'linex') {
    color = visual.accent;
  }
  const stroke = pack === 'nothing' || pack === 'linex' ? 1.65 : 2;
  switch (visual.kind) {
    case 'phone': return <Phone size={size} color={color} strokeWidth={stroke} />;
    case 'messages': return <MessageSquare size={size} color={color} strokeWidth={stroke} />;
    case 'chrome': return <Globe size={size} color={color} strokeWidth={stroke} />;
    case 'gallery': return <ImageIcon size={size} color={color} strokeWidth={stroke} />;
    case 'camera': return <Camera size={size} color={color} strokeWidth={stroke} />;
    case 'settings': return <Settings size={size} color={color} strokeWidth={stroke} />;
    case 'youtube': return <Play size={size} color={color} strokeWidth={stroke} />;
    case 'music': return <Music size={size} color={color} strokeWidth={stroke} />;
    case 'gmail': return <Mail size={size} color={color} strokeWidth={stroke} />;
    case 'maps': return <MapPin size={size} color={color} strokeWidth={stroke} />;
    case 'calendar': return <Calendar size={size} color={color} strokeWidth={stroke} />;
    case 'notes': return <FileText size={size} color={color} strokeWidth={stroke} />;
    case 'files': return <Folder size={size} color={color} strokeWidth={stroke} />;
    case 'calculator': return <Grid3x3 size={size} color={color} strokeWidth={stroke} />;
    case 'clock': return <Timer size={size} color={color} strokeWidth={stroke} />;
    case 'recorder': return <Mic size={size} color={color} strokeWidth={stroke} />;
    case 'devicecare': return <ShieldCheck size={size} color={color} strokeWidth={stroke} />;
    case 'tvremotes': return <Tv size={size} color={color} strokeWidth={stroke} />;
    case 'twitch': return <Video size={size} color={color} strokeWidth={stroke} />;
    case 'chess': return <Gamepad2 size={size} color={color} strokeWidth={stroke} />;
    case 'drive': return <Cloud size={size} color={color} strokeWidth={stroke} />;
    case 'antigravity': return <Rocket size={size} color={color} strokeWidth={stroke} />;
    case 'xbox': return <Gamepad2 size={size} color={color} strokeWidth={stroke} />;
    case 'play': return <Play size={size} color={color} strokeWidth={stroke} />;
    case 'ios26': return <Smartphone size={size} color={color} strokeWidth={stroke} />;
    case 'rhel10':
    case 'certguide':
    case 'cert3d':
    case 'secplus':
    case 'aws': return <GraduationCap size={size} color={color} strokeWidth={stroke} />;
    case 'sonic2': return <Gamepad2 size={size} color={color} strokeWidth={stroke} />;
    case 'strata': return <Rocket size={size} color={color} strokeWidth={stroke} />;
    case 'code': return <Code2 size={size} color={color} strokeWidth={stroke} />;
    case 'instagram': return <Camera size={size} color={color} strokeWidth={stroke} />;
    case 'facebook': return <Globe size={size} color={color} strokeWidth={stroke} />;
    case 'tiktok': return <Music size={size} color={color} strokeWidth={stroke} />;
    case 'twitter': return <X size={size} color={color} strokeWidth={2.4} />;
    case 'reddit': return <MessageCircle size={size} color={color} strokeWidth={stroke} />;
    case 'snapchat': return <Ghost size={size} color={color} strokeWidth={stroke} />;
    case 'discord': return <Headphones size={size} color={color} strokeWidth={stroke} />;
    case 'threads': return <AtSign size={size} color={color} strokeWidth={stroke} />;
    default: return <Compass size={size} color={color} strokeWidth={stroke} />;
  }
}

function weatherLabel(code: number): string {
  if (code === 0) return 'Clear';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Showers';
  return 'Storms';
}

function renderWeatherIcon(code: number, size: number) {
  if (code === 0) return <Sun size={size} color="#fcd34d" strokeWidth={1.8} />;
  if (code <= 3) return <CloudSun size={size} color="#fcd34d" strokeWidth={1.8} />;
  if (code >= 51) return <CloudRain size={size} color="#93c5fd" strokeWidth={1.8} />;
  return <Cloud size={size} color="#cbd5e1" strokeWidth={1.8} />;
}

function loadString(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function loadChecklist(): ChecklistItem[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY);
    if (!raw) return DEFAULT_CHECKLIST;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_CHECKLIST;
  } catch {
    return DEFAULT_CHECKLIST;
  }
}

function formatTime(now: Date): string {
  return now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
}

function formatDate(now: Date): string {
  return now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function buildWeekDays(now: Date) {
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay());
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  return labels.map((label, idx) => {
    const d = new Date(start);
    d.setDate(start.getDate() + idx);
    return {
      key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`,
      label,
      num: d.getDate(),
      isToday: d.toDateString() === now.toDateString(),
    };
  });
}

export default function FoldShell() {
  const [now, setNow] = useState(() => new Date());
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 400
  );
  const [shellState, setShellState] = useState<ShellState | null>(null);
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [installedApps, setInstalledApps] = useState<StartMenuApp[]>(() =>
    isNativeHost() ? [] : STOCK_APPS
  );
  const [notifications, setNotifications] = useState<NotificationSnapshot>({
    connected: false,
    items: [],
    badges: {},
    nowPlaying: null,
  });
  const [calendarData, setCalendarData] = useState<CalendarSnapshot>({
    hasPermission: false,
    events: [],
  });
  const [comms, setComms] = useState<RecentCommsState>({
    calls: [],
    messages: [],
    hasCallPermission: false,
    hasSmsPermission: false,
  });
  const [clipboardText, setClipboardText] = useState('');
  const [contextApp, setContextApp] = useState<StartMenuApp | null>(() => {
    try {
      const qPeek = new URLSearchParams(window.location.search).get('peek')?.toLowerCase();
      if (qPeek === 'phone') return STOCK_APPS[0];
      if (qPeek === 'messages') return STOCK_APPS[1];
      if (qPeek === 'gmail') return STOCK_APPS[11];
    } catch {
      // ignore
    }
    return null;
  });
  const longPressFiredRef = useRef(false);
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [financeUnlocked, setFinanceUnlocked] = useState(false);
  const [shoppingUnlocked, setShoppingUnlocked] = useState(false);
  const [automations, setAutomations] = useState<MotionAutoState>(() => {
    try {
      const raw = localStorage.getItem(AUTOMATIONS_KEY);
      if (!raw) return DEFAULT_AUTOMATIONS;
      return { ...DEFAULT_AUTOMATIONS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_AUTOMATIONS;
    }
  });
  const longPressTimer = useRef<number | null>(null);
  const swipeGestureStart = useRef<{
    x: number;
    y: number;
    scroller: HTMLElement | null;
    startScrollTop: number;
    maxScrollTop: number;
  } | null>(null);
  const programmaticJumpUntilRef = useRef<number>(0);
  const touchStartY = useRef<number | null>(null);
  const [localBrightness, setLocalBrightness] = useState<number | null>(null);
  const [localVolume, setLocalVolume] = useState<number | null>(null);
  const [localKeepAwake, setLocalKeepAwake] = useState<boolean | null>(null);
  const [quickReplyDraft, setQuickReplyDraft] = useState('');
  const [musicQuery, setMusicQuery] = useState('');
  const [failedIcons, setFailedIcons] = useState<Record<string, true>>({});
  const [weather, setWeather] = useState<LiveWeather>({
    tempF: 68,
    feelsLikeF: 67,
    highF: 73,
    lowF: 58,
    humidity: 48,
    windMph: 7,
    isDay: true,
    condition: 'Partly cloudy',
    code: 2,
    hourly: [
      { label: '1 PM', tempF: 70, code: 1 },
      { label: '3 PM', tempF: 73, code: 2 },
      { label: '5 PM', tempF: 69, code: 2 },
      { label: '7 PM', tempF: 64, code: 0 },
    ],
  });
  const [postureMode, setPostureMode] = useState<PostureMode>('auto');
  const [wallpaper, setWallpaper] = useState<WallpaperId>(() => {
    const saved = loadString(WALLPAPER_KEY, 'fold-blue');
    if (
      saved === 'fold-silver' ||
      saved === 'fold-black' ||
      saved === 'fold-emerald' ||
      saved === 'fold-bronze' ||
      saved === 'fold-crimson' ||
      saved === 'fold-ocean' ||
      saved === 'motion'
    ) {
      return saved;
    }
    return 'fold-blue';
  });
  const [coverWallpaper, setCoverWallpaper] = useState<WallpaperId | 'same'>(() => {
    const saved = loadString(COVER_WALLPAPER_KEY, 'same');
    if (
      saved === 'fold-blue' ||
      saved === 'fold-silver' ||
      saved === 'fold-black' ||
      saved === 'fold-emerald' ||
      saved === 'fold-bronze' ||
      saved === 'fold-crimson' ||
      saved === 'fold-ocean' ||
      saved === 'motion'
    ) {
      return saved;
    }
    return 'same';
  });
  const [wallpaperTarget, setWallpaperTarget] = useState<WallpaperTarget>('both');
  const [dailyRotate, setDailyRotate] = useState(() => loadString(DAILY_ROTATE_KEY, '1') === '1');
  const [dayOffset, setDayOffset] = useState(0);
  const [motionWallpapers, setMotionWallpapers] = useState<MotionWallpaperItem[]>([]);
  const [selectedMotionId, setSelectedMotionId] = useState<string | null>(null);
  const [coverMotionId, setCoverMotionId] = useState<string | null>(null);
  const [iconPack, setIconPack] = useState<IconPackId>(() => {
    const saved = loadString(ICON_PACK_KEY, 'oneui7');
    return saved === 'monet' || saved === 'nothing' || saved === 'linex' ? saved : 'oneui7';
  });
  const [accent, setAccent] = useState<AccentId>(() => {
    const saved = loadString(ACCENT_KEY, 'blue');
    return saved === 'brass' || saved === 'emerald' || saved === 'crimson' || saved === 'mono' ? saved : 'blue';
  });
  const [glassOpacity, setGlassOpacity] = useState<number>(() => {
    const n = Number(loadString(GLASS_ALPHA_KEY, '62'));
    return Number.isFinite(n) && n >= 20 && n <= 92 ? n : 62;
  });
  const [iconShape, setIconShape] = useState<IconShapeId>(() => {
    const saved = loadString(ICON_SHAPE_KEY, 'squircle');
    return saved === 'circle' || saved === 'rounded' ? saved : 'squircle';
  });
  const [iconSize, setIconSize] = useState<IconSizeId>(() => {
    const saved = loadString(ICON_SIZE_KEY, 'standard');
    return saved === 'compact' || saved === 'large' ? saved : 'standard';
  });
  const [focusMode, setFocusMode] = useState<FocusModeId>(() => {
    const saved = loadString(FOCUS_MODE_KEY, 'normal');
    return saved === 'study' || saved === 'gaming' || saved === 'night' ? saved : 'normal';
  });
  const [customPairs, setCustomPairs] = useState<CustomSplitPair[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_PAIRS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [pairBuilderOpen, setPairBuilderOpen] = useState(false);
  const [pairMode, setPairMode] = useState<'dual' | 'tri'>('dual');
  const [pairAppA, setPairAppA] = useState('');
  const [pairAppB, setPairAppB] = useState('');
  const [pairAppC, setPairAppC] = useState('');
  const [splitTab, setSplitTab] = useState<'dual' | 'tri'>('dual');
  const [splitLayout, setSplitLayout] = useState<'side' | 'stack'>(() =>
    loadString('cham.fold.splitLayout', 'side') === 'stack' ? 'stack' : 'side'
  );
  const [customFavPaths, setCustomFavPaths] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [editingFavorites, setEditingFavorites] = useState(false);
  const [hideLabels, setHideLabels] = useState(() => loadString(HIDE_LABELS_KEY, '0') === '1');
  const [coverStyle, setCoverStyle] = useState<CoverStyle>(() =>
    loadString(COVER_STYLE_KEY, 'spreads') === 'niagara' ? 'niagara' : 'spreads'
  );
  const [activeLetter, setActiveLetter] = useState<string>('★');
  const [scrubBubble, setScrubBubble] = useState<string | null>(null);
  const scrubTimer = useRef<number | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(loadChecklist);
  const [projects, setProjects] = useState<ProjectEntry[]>(MY_PROJECTS);
  const [newTask, setNewTask] = useState('');
  const [stackIndex, setStackIndex] = useState(() => {
    try {
      const s = Number(new URLSearchParams(window.location.search).get('stack'));
      return Number.isInteger(s) && s >= 0 && s <= 5 ? s : 0;
    } catch {
      return 0;
    }
  });
  const [coverPage, setCoverPage] = useState(0);
  const [unfoldedPage, setUnfoldedPage] = useState(() => {
    try {
      const p = Number(new URLSearchParams(window.location.search).get('page'));
      return Number.isInteger(p) && p >= 0 && p <= 12 ? p : 0;
    } catch {
      return 0;
    }
  });
  const unfoldedPageRef = useRef(0);
  useEffect(() => {
    unfoldedPageRef.current = unfoldedPage;
  }, [unfoldedPage]);
  const coverPagerRef = useRef<HTMLDivElement | null>(null);
  const unfoldedPagerRef = useRef<HTMLDivElement | null>(null);
  const [quickPanelOpen, setQuickPanelOpen] = useState(false);
  const [islandExpanded, setIslandExpanded] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('island') === '1';
    } catch {
      return false;
    }
  });
  const [timerSec, setTimerSec] = useState(0);
  const [autoGameMode, setAutoGameMode] = useState(true);
  const [retroMotionMode, setRetroMotionMode] = useState<'all' | 'gaming' | 'off'>(() => {
    try {
      const saved = localStorage.getItem('cham.fold.retroMotion');
      return saved === 'gaming' || saved === 'off' ? saved : 'all';
    } catch {
      return 'all';
    }
  });
  const [selectedEmuId, setSelectedEmuId] = useState<string>(EMULATORS[0].id);
  const [emuFilter, setEmuFilter] = useState<'all' | 'sony' | 'nintendo' | 'retro'>('all');
  const [streamProfile, setStreamProfile] = useState<'120hz' | '1080p' | 'hdr'>('120hz');
  const [emuModalOpen, setEmuModalOpen] = useState(false);
  const [previewAlert, setPreviewAlert] = useState<{
    id: string;
    app: string;
    title: string;
    body: string;
    time: string;
  } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [edgeOpen, setEdgeOpen] = useState(false);
  const [openFolder, setOpenFolder] = useState<HomeFolder | null>(null);
  const [deviceCareOpen, setDeviceCareOpen] = useState(false);
  const [superHubOpen, setSuperHubOpen] = useState(false);
  const [superDeviceOpen, setSuperDeviceOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [stealthMode, setStealthMode] = useState(false);
  const [aiGateMode, setAiGateMode] = useState<'every-tap' | '5min' | 'off'>(() => {
    const saved = loadString('cham.fold.aiGateMode', 'every-tap');
    return saved === '5min' || saved === 'off' ? saved : 'every-tap';
  });
  const aiGateModeRef = useRef(aiGateMode);
  aiGateModeRef.current = aiGateMode;
  const aiGateSessionUntilRef = useRef(0);
  const pendingBiometricGateRef = useRef<{ requestId: string; label: string; onApproved: () => void } | null>(null);
  const [previewBiometricGate, setPreviewBiometricGate] = useState<{ label: string; onApproved: () => void } | null>(null);
  const [bridgeTokenDraft, setBridgeTokenDraft] = useState('');
  const [bridgeTokenPaired, setBridgeTokenPaired] = useState(() => loadString('cham.fold.bridgeTokenPaired', '0') === '1');
  const [dailyTipsEnabled, setDailyTipsEnabled] = useState(() => loadString('cham.fold.dailyTips', '1') !== '0');
  const [dailyTipOffset, setDailyTipOffset] = useState(0);
  const [nativeDeviceHealth, setNativeDeviceHealth] = useState<DeviceHealthReport | null>(null);
  const [previewRepaired, setPreviewRepaired] = useState(false);
  const [healthScanning, setHealthScanning] = useState(false);
  const [healthRepairing, setHealthRepairing] = useState(false);
  const [superHubItems, setSuperHubItems] = useState<SuperHubItem[]>(() => {
    try {
      const raw = localStorage.getItem('cham.fold.superhub');
      if (raw) {
        const parsed = JSON.parse(raw) as SuperHubItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [appUsage, setAppUsage] = useState<Record<string, number>>(() => {
    const seed: Record<string, number> = {
      'android-app://tv.twitch.android.app': 14,
      'android-app://com.chess': 12,
      'android-app://com.google.android.apps.docs': 11,
      'android-app://com.microsoft.xboxone.smartglass': 10,
      'android-app://com.google.android.apps.youtube.music': 13,
      'android-app://com.android.chrome': 9,
      'android-app://com.samsung.android.messaging': 8,
      'android-app://com.samsung.android.dialer': 7,
      twitch: 14,
      'chess.com': 12,
      'google drive': 11,
      antigravity: 15,
      xbox: 10,
      'youtube music': 13,
    };
    try {
      const raw = localStorage.getItem('cham.fold.appUsage');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === 'object') return { ...seed, ...parsed };
      }
    } catch {
      // ignore
    }
    return seed;
  });
  const [appRecent, setAppRecent] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('cham.fold.appRecent');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const [gifFolderOpen, setGifFolderOpen] = useState(false);
  const [gifSearch, setGifSearch] = useState('');
  const [nativeChamGifs, setNativeChamGifs] = useState<ChamGifItem[]>([]);
  const [localChamGifs, setLocalChamGifs] = useState<ChamGifItem[]>([]);
  const gifFileInputRef = useRef<HTMLInputElement | null>(null);
  const [nativeHomePhotos, setNativeHomePhotos] = useState<HomePhotoItem[]>([]);
  const [localHomePhotos, setLocalHomePhotos] = useState<HomePhotoItem[]>([]);
  const [photoSlideIndex, setPhotoSlideIndex] = useState(0);
  const [photoSlidePaused, setPhotoSlidePaused] = useState(false);
  const [photoFitMode, setPhotoFitMode] = useState<'auto' | 'cover' | 'contain'>(() => {
    const saved = loadString('cham.fold.photoScaleV2', 'auto');
    return saved === 'cover' || saved === 'contain' ? saved : 'auto';
  });
  const [homePhotosHidden, setHomePhotosHidden] = useState(() => loadString('cham.fold.hidePhotos', '0') === '1');
  const [googleAlbumUrl, setGoogleAlbumUrl] = useState(() => loadString('cham.fold.googlePhotosAlbum', ''));
  const [albumDraftUrl, setAlbumDraftUrl] = useState(() => loadString('cham.fold.googlePhotosAlbum', ''));
  const [albumInputOpen, setAlbumInputOpen] = useState(false);
  const [photoRotations, setPhotoRotations] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('cham.fold.photoRotations');
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  });
  const photoFileInputRef = useRef<HTMLInputElement | null>(null);
  const [keyboardStatus, setKeyboardStatus] = useState<KeyboardStatus>({
    activeLabel: 'Gboard',
    hasGboard: false,
    gboardEnabled: false,
    hasUnexpected: false,
    unexpectedEnabled: false,
    hasHackers: false,
    accessibilityEnabled: false,
    canAutoSwitch: false,
    autoTerminalEnabled: true,
  });
  const [wolConfig, setWolConfig] = useState<PcWolConfig>(() => {
    try {
      const raw = localStorage.getItem(WOL_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PcWolConfig>;
        return {
          macs: parsed.macs?.trim() || DEFAULT_WOL_CONFIG.macs,
          broadcast: parsed.broadcast?.trim() || DEFAULT_WOL_CONFIG.broadcast,
          relayUrl: parsed.relayUrl?.trim() || '',
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_WOL_CONFIG;
  });
  const [wolConfigOpen, setWolConfigOpen] = useState(false);
  const [pcStatus, setPcStatus] = useState<PcOnlineStatus>({
    online: null,
    relayActive: false,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerQuery, setDrawerQuery] = useState('');
  const [localPlaying, setLocalPlaying] = useState(false);
  const [localStation, setLocalStation] = useState<{ title: string; artist: string } | null>(null);
  const [connectedCar, setConnectedCar] = useState<string | null>(null);
  const [liveOtp, setLiveOtp] = useState<{ code: string; source: string } | null>(() => {
    try {
      const qOtp = new URLSearchParams(window.location.search).get('otp');
      if (qOtp && /^\d{4,8}$/.test(qOtp)) return { code: qOtp, source: 'Chase Bank' };
    } catch {
      // ignore
    }
    return null;
  });
  const otpTimerRef = useRef<number | null>(null);
  const [driveRoutes, setDriveRoutes] = useState<DriveRoutes>(() => {
    try {
      const raw = localStorage.getItem(DRIVE_ROUTES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DriveRoutes>;
        return { home: parsed.home || '', work: parsed.work || '' };
      }
    } catch {
      // ignore
    }
    return { home: '', work: '' };
  });
  const [editingDriveRoutes, setEditingDriveRoutes] = useState(false);
  const [parkingPin, setParkingPin] = useState<ParkingPin | null>(() => {
    try {
      const raw = localStorage.getItem(PARKING_PIN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ParkingPin>;
        if (parsed.note && parsed.savedAt) return parsed as ParkingPin;
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [parkingNoteInput, setParkingNoteInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15000);
    const onResize = () => {
      programmaticJumpUntilRef.current = Date.now() + 360;
      setViewportWidth(window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Fetch live Weawow-style forecast via Open-Meteo (no key required)
  useEffect(() => {
    let active = true;
    const fetchWeather = async (lat: number, lon: number) => {
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,is_day,weather_code&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&wind_speed_unit=mph&forecast_days=1&timezone=auto`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.current) return;
        const curTemp = Math.round(data.current.temperature_2m);
        const feelsLikeF = Math.round(data.current.apparent_temperature ?? curTemp);
        const humidity = Math.round(data.current.relative_humidity_2m ?? 48);
        const windMph = Math.round(data.current.wind_speed_10m ?? 6);
        const isDay = data.current.is_day !== 0;
        const curCode = Number(data.current.weather_code ?? 2);
        const highF = Math.round(data.daily?.temperature_2m_max?.[0] ?? curTemp + 4);
        const lowF = Math.round(data.daily?.temperature_2m_min?.[0] ?? curTemp - 6);
        const curHour = new Date().getHours();
        const hourly: Array<{ label: string; tempF: number; code: number }> = [];
        for (let offset = 1; offset <= 4; offset++) {
          const h = Math.min(23, curHour + offset * 2);
          const temp = Math.round(data.hourly?.temperature_2m?.[h] ?? curTemp);
          const code = Number(data.hourly?.weather_code?.[h] ?? curCode);
          const hr12 = h % 12 === 0 ? 12 : h % 12;
          hourly.push({ label: `${hr12} ${h >= 12 ? 'PM' : 'AM'}`, tempF: temp, code });
        }
        setWeather({
          tempF: curTemp,
          feelsLikeF,
          highF,
          lowF,
          humidity,
          windMph,
          isDay,
          condition: weatherLabel(curCode),
          code: curCode,
          hourly,
        });
      } catch {
        // Keep graceful offline fallback
      }
    };
    fetchWeather(32.78, -96.8);
    return () => {
      active = false;
    };
  }, []);

  // Sync live Antigravity projects from PC Bridge only when running directly on PC Bridge (:4179)
  useEffect(() => {
    if (typeof window === 'undefined' || window.location.port !== '4179') return;
    let active = true;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 1800);
    fetch(`${getApiBase()}/api/projects`, { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data) || data.length === 0) return;
        const mapped: ProjectEntry[] = data.slice(0, 16).map((p: { name?: string; category?: string; summary?: string; path?: string }, i: number) => ({
          id: `live-proj-${i}`,
          name: p.name || 'Project',
          category: p.category === 'study' ? 'Certs' : 'Project',
          summary: p.summary || 'Antigravity workspace project',
          url: p.path || 'https://github.com/Chammin00',
        }));
        setProjects(mapped);
      })
      .catch(() => {
        // Keep scanned local Antigravity projects list
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const createdUrls: string[] = [];
    listMotionWallpapers().then((stored) => {
      if (!active) return;
      const mapped = stored.map((item) => {
        const url = URL.createObjectURL(item.blob);
        createdUrls.push(url);
        return { id: item.id, name: item.name, url };
      });
      setMotionWallpapers(mapped);
    });
    listChamGifs().then((stored) => {
      if (!active) return;
      const mapped: ChamGifItem[] = stored.map((item) => {
        const url = URL.createObjectURL(item.blob);
        createdUrls.push(url);
        return {
          id: item.id,
          name: item.name,
          url,
          sizeKb: Math.max(1, Math.round(item.blob.size / 1024)),
          addedAt: item.addedAt,
          source: 'local',
          blob: item.blob,
        };
      });
      setLocalChamGifs(mapped);
    });
    listHomePhotos().then((stored) => {
      if (!active) return;
      const mapped: HomePhotoItem[] = stored.map((item) => {
        const url = URL.createObjectURL(item.blob);
        createdUrls.push(url);
        return {
          id: item.id,
          name: item.name,
          url,
          dateLabel: new Date(item.addedAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
          addedAt: item.addedAt,
          source: 'local',
        };
      });
      setLocalHomePhotos(mapped);
    });
    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(WALLPAPER_KEY, wallpaper);
      localStorage.setItem(COVER_WALLPAPER_KEY, coverWallpaper);
      localStorage.setItem(DAILY_ROTATE_KEY, dailyRotate ? '1' : '0');
      localStorage.setItem(ICON_PACK_KEY, iconPack);
      localStorage.setItem(HIDE_LABELS_KEY, hideLabels ? '1' : '0');
      localStorage.setItem(COVER_STYLE_KEY, coverStyle);
      localStorage.setItem(ACCENT_KEY, accent);
      localStorage.setItem(GLASS_ALPHA_KEY, String(glassOpacity));
      localStorage.setItem(ICON_SHAPE_KEY, iconShape);
      localStorage.setItem(ICON_SIZE_KEY, iconSize);
      localStorage.setItem(FOCUS_MODE_KEY, focusMode);
      localStorage.setItem(CUSTOM_PAIRS_KEY, JSON.stringify(customPairs));
      localStorage.setItem('cham.fold.splitLayout', splitLayout);
      localStorage.setItem('cham.fold.hidePhotos', homePhotosHidden ? '1' : '0');
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(customFavPaths));
      localStorage.setItem(AUTOMATIONS_KEY, JSON.stringify(automations));
      localStorage.setItem('strata.pc.serverUrl', automations.pcBridgeUrl);
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklist));
    } catch {
      // ignore
    }
    if (isNativeHost()) {
      sendHostMessage('setAutomations', { ...automations });
    }
  }, [
    wallpaper,
    coverWallpaper,
    dailyRotate,
    iconPack,
    hideLabels,
    coverStyle,
    accent,
    glassOpacity,
    iconShape,
    iconSize,
    focusMode,
    customPairs,
    splitLayout,
    homePhotosHidden,
    customFavPaths,
    automations,
    checklist,
  ]);

  useEffect(() => {
    const unsub = subscribeHostMessages((msg) => {
      switch (msg.type) {
        case 'shellState':
          if (msg.payload && typeof msg.payload === 'object') setShellState(msg.payload as ShellState);
          break;
        case 'telemetry':
          if (msg.payload && typeof msg.payload === 'object') setTelemetry(msg.payload as SystemTelemetry);
          break;
        case 'startMenuApps':
          if (Array.isArray(msg.payload)) setInstalledApps(msg.payload as StartMenuApp[]);
          break;
        case 'notifications':
          if (msg.payload && typeof msg.payload === 'object') {
            setNotifications(msg.payload as NotificationSnapshot);
          }
          break;
        case 'calendarEvents':
          if (msg.payload && typeof msg.payload === 'object') {
            setCalendarData(msg.payload as CalendarSnapshot);
          }
          break;
        case 'vaultUnlocked': {
          const payload = msg.payload as { vault?: string } | null;
          if (payload?.vault === 'finance' || (!payload?.vault && unfoldedPageRef.current === 10)) {
            setFinanceUnlocked(true);
            showToast('Finance Vault unlocked via Fingerprint');
          } else if (payload?.vault === 'shopping' || (!payload?.vault && unfoldedPageRef.current === 12)) {
            setShoppingUnlocked(true);
            showToast('Shopping Vault unlocked via Fingerprint');
          } else {
            setVaultUnlocked(true);
            showToast('Social Vault unlocked via Fingerprint');
          }
          break;
        }
        case 'biometricGateResult': {
          const payload = msg.payload as { requestId?: string; approved?: boolean } | null;
          const pending = pendingBiometricGateRef.current;
          if (pending && payload?.requestId === pending.requestId) {
            pendingBiometricGateRef.current = null;
            if (payload.approved) {
              aiGateSessionUntilRef.current = Date.now() + 5 * 60 * 1000;
              pending.onApproved();
            } else {
              showToast(`${pending.label} locked — fingerprint required`);
            }
          }
          break;
        }
        case 'btEvent': {
          const payload = msg.payload as { name?: string; kind?: string } | null;
          if (payload?.kind === 'car') {
            const label = payload.name || 'Car Bluetooth';
            setConnectedCar(label);
            showToast(`${label} connected — Car Mode active`);
            scrollPagerTo(unfoldedPagerRef, 6, setUnfoldedPage);
          }
          break;
        }
        case 'recentComms':
          if (msg.payload && typeof msg.payload === 'object') {
            setComms(msg.payload as RecentCommsState);
          }
          break;
        case 'clipboard': {
          const text = (msg.payload as { text?: string } | null)?.text;
          if (typeof text === 'string') setClipboardText(text);
          break;
        }
        case 'keyboardStatus': {
          if (msg.payload && typeof msg.payload === 'object') {
            setKeyboardStatus((prev) => ({ ...prev, ...(msg.payload as Partial<KeyboardStatus>) }));
          }
          break;
        }
        case 'pcStatus': {
          if (msg.payload && typeof msg.payload === 'object') {
            setPcStatus((prev) => ({ ...prev, ...(msg.payload as Partial<PcOnlineStatus>) }));
          }
          break;
        }
        case 'chamGifs': {
          if (Array.isArray(msg.payload)) {
            const list: ChamGifItem[] = [];
            for (const raw of msg.payload) {
              if (!raw || typeof raw !== 'object') continue;
              const rec = raw as Record<string, unknown>;
              const url = typeof rec.url === 'string' ? rec.url : '';
              const fileName = typeof rec.fileName === 'string' ? rec.fileName : '';
              if (!url) continue;
              list.push({
                id: typeof rec.id === 'string' ? rec.id : `native-gif-${fileName}`,
                name: typeof rec.name === 'string' && rec.name ? rec.name : fileName.replace(/\.gif$/i, ''),
                url,
                fileName,
                sizeKb: typeof rec.sizeKb === 'number' ? rec.sizeKb : undefined,
                addedAt: typeof rec.addedAt === 'number' ? rec.addedAt : Date.now(),
                source: 'native',
              });
            }
            setNativeChamGifs(list);
          }
          break;
        }
        case 'homePhotos': {
          if (Array.isArray(msg.payload)) {
            const list: HomePhotoItem[] = [];
            for (const raw of msg.payload) {
              if (!raw || typeof raw !== 'object') continue;
              const rec = raw as Record<string, unknown>;
              const url = typeof rec.url === 'string' ? rec.url : '';
              const fileName = typeof rec.fileName === 'string' ? rec.fileName : '';
              if (!url) continue;
              list.push({
                id: typeof rec.id === 'string' ? rec.id : `native-photo-${fileName}`,
                name: typeof rec.name === 'string' && rec.name ? rec.name : fileName.replace(/\.[a-z0-9]+$/i, ''),
                url,
                fileName,
                dateLabel: typeof rec.dateLabel === 'string' ? rec.dateLabel : undefined,
                kind: rec.kind === 'google-album' ? 'google-album' : 'device',
                addedAt: typeof rec.addedAt === 'number' ? rec.addedAt : Date.now(),
                source: 'native',
              });
            }
            setNativeHomePhotos(list);
          }
          break;
        }
        case 'deviceHealth': {
          if (msg.payload && typeof msg.payload === 'object') {
            setNativeDeviceHealth(msg.payload as DeviceHealthReport);
            setHealthScanning(false);
            setHealthRepairing(false);
          }
          break;
        }
        case 'voiceMemo': {
          const text = (msg.payload as { text?: string } | null)?.text?.trim();
          if (text) {
            setChecklist((prev) => [{ id: `voice-${Date.now()}`, text, done: false }, ...prev]);
            setStackIndex(4);
            showToast('Voice note added to Checklist');
          }
          break;
        }
        case 'openChamQuickPanel':
          setIslandExpanded(false);
          setQuickPanelOpen(true);
          break;
        case 'goHome':
          setContextApp(null);
          setPairBuilderOpen(false);
          setEmuModalOpen(false);
          setIslandExpanded(false);
          setOpenFolder(null);
          setGifFolderOpen(false);
          setQuickPanelOpen(false);
          setEdgeOpen(false);
          setDrawerOpen(false);
          setEditingFavorites(false);
          setSearchQuery('');
          setCoverPage(0);
          scrollPagerTo(unfoldedPagerRef, 0, setUnfoldedPage, backStateRef.current.unfoldedPage);
          break;
        case 'otpCode': {
          const payload = msg.payload as { code?: string; source?: string } | null;
          const code = payload?.code?.trim();
          if (code) {
            const source = payload?.source?.trim() || '2FA Code';
            setLiveOtp({ code, source });
            try {
              navigator.clipboard?.writeText(code);
            } catch {
              // already copied natively
            }
            showToast(`Copied ${source} OTP: ${code}`);
            if (otpTimerRef.current) window.clearTimeout(otpTimerRef.current);
            otpTimerRef.current = window.setTimeout(() => setLiveOtp(null), 30000);
          }
          break;
        }
        case 'automationEvent':
        case 'error': {
          const message = (msg.payload as { message?: string } | null)?.message;
          if (message) showToast(message);
          break;
        }
        case 'androidBack':
          dismissTopOverlay();
          break;
      }
    });

    if (isNativeHost()) sendHostMessage('ready');
    return () => {
      unsub();
      if (otpTimerRef.current) window.clearTimeout(otpTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const effectivePosture: FoldPosture = useMemo(() => {
    if (postureMode !== 'auto') return postureMode;
    if (shellState?.posture === 'flex') return 'flex';
    return viewportWidth < 560 ? 'cover' : 'unfolded';
  }, [postureMode, shellState?.posture, viewportWidth]);

  useEffect(() => {
    const el = unfoldedPagerRef.current;
    if (el && el.clientWidth > 0) {
      programmaticJumpUntilRef.current = Date.now() + 360;
      const targetLeft = unfoldedPageRef.current * el.clientWidth;
      const prevSnap = el.style.scrollSnapType;
      const prevBehavior = el.style.scrollBehavior;
      el.style.scrollSnapType = 'none';
      el.style.scrollBehavior = 'auto';
      el.scrollLeft = targetLeft;
      requestAnimationFrame(() => {
        el.scrollLeft = targetLeft;
        el.style.scrollSnapType = prevSnap;
        el.style.scrollBehavior = prevBehavior;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectivePosture, viewportWidth, coverStyle]);

  const hingeRatio = shellState?.hingeRatio ?? 0.48;
  const appsList = installedApps.length > 0 ? installedApps : STOCK_APPS;

  // Universal real Android app icon index (matches exact package IDs + normalized names + aliases)
  const installedIconIndex = useMemo(() => {
    const byPkg = new Map<string, StartMenuApp>();
    const byName = new Map<string, StartMenuApp>();
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
    for (const app of installedApps) {
      const pkg = app.path.replace(/^android-app:\/\//, '').toLowerCase();
      if (pkg) byPkg.set(pkg, app);
      const key = norm(app.name);
      if (key && !byName.has(key)) byName.set(key, app);
    }
    return { byPkg, byName, norm };
  }, [installedApps]);

  const ACTION_TO_PKGS: Record<string, string[]> = {
    'yt-studio': ['com.google.android.apps.youtube.creator'],
    'my-youtube': ['com.google.android.youtube'],
    'media-twitch': ['tv.twitch.android.app'],
    gemini: ['com.google.android.apps.bard'],
    'my-github': ['com.github.android'],
    'google-maps': ['com.google.android.apps.maps'],
    'google-translate': ['com.google.android.apps.translate'],
    'xbox-app': ['com.microsoft.xboxone.smartglass'],
    'xbox-cloud': ['com.gamepass', 'com.microsoft.xboxone.smartglass'],
    'magic-remote': ['com.cham.tvremotes'],
    'music-ytmusic': ['com.google.android.apps.youtube.music'],
    'music-spotify': ['com.spotify.music'],
    settings: ['com.android.settings'],
  };

  const NAME_ICON_ALIASES: Record<string, string[]> = {
    googledrive: ['drive', 'googledrive'],
    xboxapp: ['xbox', 'xboxapp'],
    ytmusic: ['youtubemusic', 'ytmusic'],
    youtubemusic: ['ytmusic', 'youtubemusic'],
    chesscom: ['chess', 'chesscom'],
    xtwitter: ['x', 'twitter'],
    chasebank: ['chase', 'chasemobile'],
    tvremotes: ['tvremotes', 'tvremote'],
    googlemaps: ['maps', 'googlemaps'],
    googletranslate: ['translate', 'googletranslate'],
    googlesheets: ['sheets', 'googlesheets'],
    youtubestudio: ['ytstudio', 'studio', 'youtubestudio'],
    chasehamilton: ['youtube'],
    twitchstudio: ['twitch'],
    ytsports: ['youtube'],
    geminiai: ['gemini'],
    githubchammin00: ['github'],
  };

  const resolveInstalledMatch = (target: {
    path?: string;
    pkg?: string;
    name?: string;
    action?: string;
  }): StartMenuApp | null => {
    const pkgCandidates: string[] = [];
    if (target.pkg) {
      for (const p of target.pkg.split('|')) {
        const clean = p.trim().toLowerCase();
        if (clean) pkgCandidates.push(clean);
      }
    }
    if (target.path && target.path.startsWith('android-app://')) {
      pkgCandidates.push(target.path.replace(/^android-app:\/\//, '').toLowerCase());
    }
    if (target.action && ACTION_TO_PKGS[target.action]) {
      pkgCandidates.push(...ACTION_TO_PKGS[target.action]);
    }
    for (const pkg of pkgCandidates) {
      const hit = installedIconIndex.byPkg.get(pkg);
      if (hit) return hit;
    }
    if (target.name) {
      const n = installedIconIndex.norm(target.name);
      const direct = installedIconIndex.byName.get(n);
      if (direct) return direct;
      const aliases = NAME_ICON_ALIASES[n];
      if (aliases) {
        for (const alias of aliases) {
          const hit = installedIconIndex.byName.get(alias);
          if (hit) return hit;
        }
      }
    }
    return null;
  };

  const resolveRealIcon = (target: {
    path?: string;
    pkg?: string;
    name?: string;
    action?: string;
    iconUrl?: string | null;
    url?: string;
  }): string | null => {
    const pickValid = (u?: string | null) => (u && !failedIcons[u] ? u : null);
    const direct = pickValid(target.iconUrl);
    if (direct) return direct;
    const match = resolveInstalledMatch(target);
    const nativeHit = pickValid(match?.iconUrl);
    if (nativeHit) return nativeHit;

    // For web-hosted apps (Antigravity, Canva, GitHub, AI Studio, etc.) show crisp official favicon
    const webUrl = target.url || (target.path && target.path.startsWith('https://') ? target.path : '');
    if (webUrl && webUrl.startsWith('https://')) {
      try {
        const host = new URL(webUrl).hostname;
        if (host && !host.endsWith('.ts.net') && !host.includes('play.google.com') && host !== 'localhost') {
          const fav = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
          return pickValid(fav);
        }
      } catch {
        // ignore invalid URL
      }
    }
    return null;
  };

  const enrichWithInstalled = (app: StartMenuApp): StartMenuApp => {
    const match = resolveInstalledMatch({ path: app.path, name: app.name });
    if (!match) {
      const fallbackIcon = resolveRealIcon(app);
      return fallbackIcon ? { ...app, iconUrl: fallbackIcon } : app;
    }
    return {
      ...app,
      path: match.path || app.path,
      iconUrl: match.iconUrl ?? app.iconUrl,
    };
  };

  const markIconFailed = (url: string) => {
    setFailedIcons((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  // Hide Finance, Social Media & Shopping apps everywhere outside their Fingerprint-locked Vaults
  const protectedFinanceInstalled = useMemo(
    () => appsList.filter((a) => isProtectedFinanceApp(a)),
    [appsList]
  );
  const protectedSocialInstalled = useMemo(
    () => appsList.filter((a) => isProtectedSocialApp(a)),
    [appsList]
  );
  const protectedShoppingInstalled = useMemo(
    () => appsList.filter((a) => isProtectedShoppingApp(a)),
    [appsList]
  );
  const hiddenVaultAppCount =
    protectedFinanceInstalled.length +
    protectedSocialInstalled.length +
    protectedShoppingInstalled.length;
  const publicAppsList = useMemo(
    () =>
      appsList.filter(
        (a) => !isProtectedFinanceApp(a) && !isProtectedSocialApp(a) && !isProtectedShoppingApp(a)
      ),
    [appsList]
  );

  const extraInstalledFinanceApps = useMemo(() => {
    const knownPkgs = new Set(
      [...FINANCE_BANKING_APPS, ...FINANCE_INVEST_APPS].map((f) => f.pkg.toLowerCase())
    );
    return protectedFinanceInstalled.filter(
      (a) => !knownPkgs.has(a.path.replace(/^android-app:\/\//, '').toLowerCase())
    );
  }, [protectedFinanceInstalled]);

  const extraInstalledShoppingApps = useMemo(() => {
    const knownPkgs = new Set(
      [...SHOPPING_MAJOR_APPS, ...SHOPPING_DEALS_APPS].flatMap((s) => s.pkg.toLowerCase().split('|'))
    );
    return protectedShoppingInstalled.filter(
      (a) => !knownPkgs.has(a.path.replace(/^android-app:\/\//, '').toLowerCase())
    );
  }, [protectedShoppingInstalled]);

  const unlockedSocialApps = useMemo(() => {
    const map = new Map<string, StartMenuApp>();
    for (const a of SOCIAL_VAULT_APPS) map.set(a.path.toLowerCase(), a);
    for (const a of protectedSocialInstalled) {
      const key = a.path.toLowerCase();
      if (!map.has(key)) map.set(key, a);
    }
    return Array.from(map.values());
  }, [protectedSocialInstalled]);

  const findApp = (keyword: string, fallbackIdx: number): StartMenuApp => {
    const pool = publicAppsList.length > 0 ? publicAppsList : STOCK_APPS;
    const match = pool.find((a) => a.name.toLowerCase().includes(keyword));
    return match ?? pool[fallbackIdx % pool.length];
  };

  const dockApps = useMemo(
    () => [
      findApp('phone', 0),
      findApp('message', 1),
      findApp('chrome', 2),
      findApp('gallery', 3),
      findApp('camera', 4),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publicAppsList]
  );

  const googleFolder: HomeFolder = useMemo(() => {
    const google = publicAppsList.filter((a) =>
      /gmail|maps|youtube|drive|photo|chrome|play|meet|keep|calendar/i.test(a.name)
    );
    return {
      id: 'folder-google',
      name: 'Google',
      apps: (google.length >= 4 ? google : STOCK_APPS.filter((a) => a.category === 'Google')).slice(0, 9),
    };
  }, [publicAppsList]);

  const samsungFolder: HomeFolder = useMemo(() => {
    const samsung = publicAppsList.filter((a) =>
      /samsung|gallery|my files|notes|calendar|clock|calculator|health|wearable|smartthings/i.test(a.name)
    );
    return {
      id: 'folder-samsung',
      name: 'Samsung',
      apps: (samsung.length >= 4 ? samsung : STOCK_APPS.filter((a) => a.category === 'Samsung')).slice(0, 9),
    };
  }, [publicAppsList]);

  const utilitiesFolder: HomeFolder = useMemo(
    () => ({
      id: 'folder-utilities',
      name: 'Utilities',
      apps: UTILITY_APPS,
    }),
    []
  );

  const drawerApps = useMemo(() => {
    const q = drawerQuery.trim().toLowerCase();
    const sorted = [...publicAppsList].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted;
    return sorted.filter((a) => a.name.toLowerCase().includes(q));
  }, [publicAppsList, drawerQuery]);

  const weekDays = useMemo(() => buildWeekDays(now), [now]);

  useEffect(() => {
    if (timerSec <= 0) return;
    const id = window.setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          showToast('Timer complete');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerSec]);

  const launchEmulator = (emu: EmulatorEntry) => {
    hapticTick();
    setEmuModalOpen(false);
    if (!isNativeHost()) {
      showToast(`1-Click ${emu.name} (${emu.system})${autoGameMode ? ' + Game Mode' : ''}`);
      return;
    }
    sendHostMessage('systemAction', {
      action: 'launch-emulator',
      extra: `${emu.pkgs}::${emu.fallbackUrl}`,
      value: autoGameMode ? 1 : 0,
    });
  };

  const backStateRef = useRef({
    contextApp,
    pairBuilderOpen,
    emuModalOpen,
    deviceCareOpen,
    superHubOpen,
    superDeviceOpen,
    guideOpen,
    islandExpanded,
    openFolder,
    gifFolderOpen,
    quickPanelOpen,
    edgeOpen,
    drawerOpen,
    searchQuery,
    coverPage,
    unfoldedPage,
  });
  backStateRef.current = {
    contextApp,
    pairBuilderOpen,
    emuModalOpen,
    deviceCareOpen,
    superHubOpen,
    superDeviceOpen,
    guideOpen,
    islandExpanded,
    openFolder,
    gifFolderOpen,
    quickPanelOpen,
    edgeOpen,
    drawerOpen,
    searchQuery,
    coverPage,
    unfoldedPage,
  };

  const dismissTopOverlay = () => {
    const st = backStateRef.current;
    if (st.contextApp) {
      setContextApp(null);
      setQuickReplyDraft('');
    } else if (st.deviceCareOpen) setDeviceCareOpen(false);
    else if (st.superHubOpen) setSuperHubOpen(false);
    else if (st.superDeviceOpen) setSuperDeviceOpen(false);
    else if (st.guideOpen) setGuideOpen(false);
    else if (st.pairBuilderOpen) setPairBuilderOpen(false);
    else if (st.emuModalOpen) setEmuModalOpen(false);
    else if (st.islandExpanded) setIslandExpanded(false);
    else if (st.gifFolderOpen) setGifFolderOpen(false);
    else if (st.openFolder) setOpenFolder(null);
    else if (st.quickPanelOpen) setQuickPanelOpen(false);
    else if (st.edgeOpen) setEdgeOpen(false);
    else if (st.drawerOpen) {
      setDrawerOpen(false);
      setEditingFavorites(false);
      setDrawerQuery('');
    } else if (st.searchQuery.trim().length > 0) setSearchQuery('');
    else if (st.coverPage === 1) setCoverPage(0);
    else if (st.unfoldedPage !== 0) scrollPagerTo(unfoldedPagerRef, 0, setUnfoldedPage, st.unfoldedPage);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissTopOverlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (telemetry?.brightnessPercent !== undefined) setLocalBrightness(telemetry.brightnessPercent);
    if (telemetry?.volumePercent !== undefined) setLocalVolume(telemetry.volumePercent);
  }, [telemetry?.brightnessPercent, telemetry?.volumePercent]);
  const formatTimer = (sec: number): string => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const friendlyActionToast = (action: string, extra?: string, value?: number): string => {
    if (action === 'set-volume') return `Volume ${value ?? volume}%`;
    if (action === 'set-brightness') return `Brightness ${value ?? brightness}%`;
    if (action === 'sms-number') return extra ? `Opening Messages (${extra.split('|')[0]})` : 'Opening Messages';
    if (action === 'dial-number') return extra ? `Dialing ${extra}` : 'Opening Phone Dialer';
    if (action === 'bt-settings' || action === 'bluetooth-settings') return 'Opening Bluetooth Settings';
    if (action === 'wifi-settings') return 'Opening Wi-Fi Settings';
    if (action === 'settings') return 'Opening Android Settings';
    if (action === 'music-ytmusic') return 'Opening YouTube Music';
    if (action === 'media-play-resume') return 'Resuming YouTube Music';
    if (action === 'media-play-query') return extra ? `Playing "${extra}"` : 'Playing YouTube Music';
    if (action === 'close-split-home') return 'Closed Split · Returned Home';
    if (action === 'media-play-pause') return isMediaPlaying ? 'Paused Playback' : 'Playing Music';
    if (action === 'media-next') return 'Next Track';
    if (action === 'media-prev') return 'Previous Track';
    if (action === 'toggle-torch') return 'Toggled Flashlight';
    if (action === 'cycle-ringer') return 'Cycled Sound Mode';
    if (action === 'toggle-awake') return 'Toggled Keep Screen On';
    if (action === 'roomba-cleanup') return 'Cleaned Background RAM';
    if (action === 'screen-record') return 'Starting Screen Recorder';
    if (action === 'samsung-quick-settings') return 'Samsung Quick Settings';
    if (action === 'samsung-notifications') return 'System Notification Shade';
    if (action === 'app-pair') {
      const isStack = extra?.startsWith('stack::');
      const targets = (extra?.includes('::') ? extra.split('::', 2)[1] : extra || '').split('|').filter(Boolean);
      const kind = targets.length >= 3 ? '3-Way Tri-Screen' : 'Equal 50/50 Dual Split';
      return `Opening ${kind} (${isStack ? 'Top / Bottom' : 'Side by Side'})`;
    }
    if (action === 'open-accessibility-details') return 'Opening Cham Accessibility Toggle';
    if (action === 'pick-home-photos') return 'Opening Google Photos Picker';
    if (action === 'scan-home-photos') return 'Syncing Z Fold 6 Gallery Favorites';
    if (action === 'sync-google-photos-album') return 'Syncing Google Photos Album';
    if (action === 'clear-google-photos-album') return 'Unlinked Google Photos Album';
    if (action === 'rotate-home-photo') return 'Rotated Photo 90°';
    if (action === 'run-health-check') return 'Device Care 7-Point Scan Complete';
    if (action === 'run-auto-repair') return 'Auto-Repair Completed';
    if (action === 'open-privacy-sensors') return 'Opening Mic & Camera Kill Switches';
    if (action === 'open-storage-cleaner') return 'Opening Storage Cleaner';
    if (action === 'open-system-update') return 'Checking System Updates';
    if (action === 'copy-text') return 'Copied to Clipboard';
    if (action === 'superhub-send-pc') return 'Beamed SuperHub Batch to Windows PC';
    if (action === 'silence-ringer') return 'Stealth Mode: Ringer Silenced';
    if (action === 'set-pc-bridge-token') return extra ? 'PC Bridge Token Paired Securely' : 'PC Bridge Token Cleared';
    if (action === 'maps-navigate') return extra ? `Navigating to ${extra}` : 'Opening Google Maps';
    return action
      .split('-')
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
      .join(' ');
  };

  const getProtectedAiDriveLabel = (input: {
    action?: string;
    path?: string;
    name?: string;
    id?: string;
  }): string | null => {
    const act = (input.action || '').toLowerCase();
    const p = (input.path || '').toLowerCase();
    const n = (input.name || '').trim().toLowerCase();
    const id = (input.id || '').toLowerCase();
    if (
      act === 'antigravity' ||
      act === 'antigravity-quick-request' ||
      act === 'voice-antigravity' ||
      act === 'superhub-send-pc' ||
      id === 'fav-antigravity' ||
      n.includes('antigravity') ||
      p.includes('antigravity')
    ) {
      return 'Antigravity';
    }
    if (
      act === 'google-drive' ||
      p.includes('com.google.android.apps.docs') ||
      p.includes('drive.google.com') ||
      n === 'drive' ||
      n === 'google drive'
    ) {
      return 'Google Drive';
    }
    if (
      act === 'google-gemini' ||
      act === 'gemini' ||
      act === 'gemini-quick-prompt' ||
      act === 'voice-gemini' ||
      p.includes('com.google.android.apps.bard') ||
      p.includes('gemini.google.com') ||
      n === 'gemini' ||
      n === 'google gemini'
    ) {
      return 'Gemini';
    }
    return null;
  };

  const requestBiometricGate = (label: string, onApproved: () => void) => {
    const mode = aiGateModeRef.current;
    if (mode === 'off') {
      onApproved();
      return;
    }
    if (mode === '5min' && Date.now() < aiGateSessionUntilRef.current) {
      onApproved();
      return;
    }
    hapticSwitch();
    if (!isNativeHost()) {
      setPreviewBiometricGate({ label, onApproved });
      return;
    }
    const requestId = `gate-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    pendingBiometricGateRef.current = { requestId, label, onApproved };
    sendHostMessage('systemAction', { action: 'biometric-gate', extra: `${requestId}|${label}` });
  };

  const triggerSystem = (action: string, extra?: string, value?: number, bypassGate = false) => {
    if (!bypassGate) {
      const protectedLabel = getProtectedAiDriveLabel({ action, path: extra });
      if (protectedLabel) {
        requestBiometricGate(protectedLabel, () => triggerSystem(action, extra, value, true));
        return;
      }
    }
    hapticTick();
    if (action === 'samsung-home') {
      sendHostMessage('toggleWindows');
      return;
    }
    if (!isNativeHost()) {
      showToast(friendlyActionToast(action, extra, value));
      return;
    }
    const payload: Record<string, unknown> = { action };
    if (extra !== undefined) payload.extra = extra;
    if (value !== undefined) payload.value = value;
    sendHostMessage('systemAction', payload);
  };

  // Auto-relock Finance, Social & Shopping Vaults whenever you swipe away
  useEffect(() => {
    if (unfoldedPage !== 11 && vaultUnlocked) {
      setVaultUnlocked(false);
    }
    if (unfoldedPage !== 10 && financeUnlocked) {
      setFinanceUnlocked(false);
    }
    if (unfoldedPage !== 12 && shoppingUnlocked) {
      setShoppingUnlocked(false);
    }
  }, [unfoldedPage, vaultUnlocked, financeUnlocked, shoppingUnlocked]);

  const scanFingerprintForVault = (vault: 'finance' | 'social' | 'shopping') => {
    hapticSwitch();
    if (!isNativeHost()) {
      if (vault === 'finance') {
        setFinanceUnlocked(true);
        showToast('Finance Vault unlocked via Fingerprint');
      } else if (vault === 'shopping') {
        setShoppingUnlocked(true);
        showToast('Shopping Vault unlocked via Fingerprint');
      } else {
        setVaultUnlocked(true);
        showToast('Social Vault unlocked via Fingerprint');
      }
      return;
    }
    triggerSystem('biometric-unlock', vault);
  };

  // Sync true Android MediaController playback state so Play/Pause never inverts
  const prevHadNowPlayingRef = useRef(false);
  useEffect(() => {
    if (notifications.nowPlaying) {
      prevHadNowPlayingRef.current = true;
      setLocalStation(null);
      if (typeof notifications.nowPlaying.isPlaying === 'boolean') {
        setLocalPlaying(notifications.nowPlaying.isPlaying);
      }
    } else if (prevHadNowPlayingRef.current) {
      prevHadNowPlayingRef.current = false;
      setLocalPlaying(false);
      setLocalStation(null);
    }
  }, [notifications.nowPlaying]);

  const isMediaPlaying = notifications.nowPlaying
    ? typeof notifications.nowPlaying.isPlaying === 'boolean'
      ? notifications.nowPlaying.isPlaying
      : localPlaying
    : localPlaying;

  const goToHomeSpread = () => {
    hapticTick();
    setContextApp(null);
    setPairBuilderOpen(false);
    setEmuModalOpen(false);
    setIslandExpanded(false);
    setOpenFolder(null);
    setQuickPanelOpen(false);
    setEdgeOpen(false);
    setDrawerOpen(false);
    setEditingFavorites(false);
    setSearchQuery('');
    setCoverPage(0);
    scrollPagerTo(unfoldedPagerRef, 0, setUnfoldedPage, unfoldedPage);
  };

  const toggleYouTubeMusicPlay = () => {
    hapticTick();
    if (notifications.nowPlaying || localPlaying) {
      const next = !isMediaPlaying;
      setLocalPlaying(next);
      triggerSystem('media-play-pause');
    } else {
      setLocalPlaying(true);
      triggerSystem('media-play-resume');
    }
  };

  const playMusicStation = (query: string, label?: string) => {
    const clean = query.trim();
    if (!clean) return;
    hapticSwitch();
    setLocalPlaying(true);
    setLocalStation({
      title: label || clean,
      artist: 'YouTube Music · Instant Mix',
    });
    triggerSystem('media-play-query', clean);
    setMusicQuery('');
  };

  const sunshineHostUrl = useMemo(() => {
    try {
      const host = new URL(automations.pcBridgeUrl).hostname || '192.168.1.67';
      return `https://${host}:47990`;
    } catch {
      return 'https://192.168.1.67:47990';
    }
  }, [automations.pcBridgeUrl]);

  const applyFocusMode = (mode: FocusModeId) => {
    hapticSwitch();
    setFocusMode(mode);
    setIslandExpanded(false);
    if (mode === 'gaming') {
      triggerSystem('game-mode');
      scrollPagerTo(unfoldedPagerRef, 2, setUnfoldedPage);
      showToast('Gaming Mode active');
    } else if (mode === 'study') {
      scrollPagerTo(unfoldedPagerRef, 3, setUnfoldedPage);
      showToast('Study Mode active');
    } else if (mode === 'night') {
      triggerSystem('set-brightness', undefined, 25);
      showToast('Night OLED Mode active');
    } else {
      triggerSystem('restore-normal');
      showToast('Normal Mode restored');
    }
  };

  const triggerPrivacyLock = () => {
    hapticSwitch();
    aiGateSessionUntilRef.current = 0;
    setFinanceUnlocked(false);
    setVaultUnlocked(false);
    setShoppingUnlocked(false);
    setPreviewAlert(null);
    setLiveOtp(null);
    setContextApp(null);
    setIslandExpanded(false);
    setQuickPanelOpen(false);
    setOpenFolder(null);
    scrollPagerTo(unfoldedPagerRef, 0, setUnfoldedPage);
    showToast('Privacy Lock: Finance, Social & Shopping Vaults sealed');
  };

  const runRoutine = (id: 'drive' | 'gaming' | 'creator') => {
    hapticSwitch();
    setIslandExpanded(false);
    setQuickPanelOpen(false);
    if (id === 'drive') {
      scrollPagerTo(unfoldedPagerRef, 6, setUnfoldedPage);
      triggerSystem('keep-awake-on');
      triggerSystem('app-pair', 'com.google.android.apps.maps|com.google.android.apps.youtube.music');
      showToast('Drive Routine: Car HUD + Maps & YT Music');
    } else if (id === 'gaming') {
      setFocusMode('gaming');
      triggerSystem('game-mode');
      scrollPagerTo(unfoldedPagerRef, 2, setUnfoldedPage);
      triggerSystem('launch-emulator', 'com.limelight::https://play.google.com/store/apps/details?id=com.limelight', 1);
      showToast('Gaming Routine: 120Hz Moonlight + Game Mode');
    } else {
      scrollPagerTo(unfoldedPagerRef, 7, setUnfoldedPage);
      triggerSystem('set-brightness', undefined, 85);
      triggerSystem('app-pair', 'https://studio.youtube.com|com.samsung.android.app.notes');
      showToast('Creator Routine: YouTube Studio + Notes');
    }
  };

  const saveSuperHub = (next: SuperHubItem[]) => {
    setSuperHubItems(next);
    try {
      localStorage.setItem('cham.fold.superhub', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleStealthShield = (force?: boolean) => {
    hapticSwitch();
    setStealthMode((prev) => {
      const next = typeof force === 'boolean' ? force : !prev;
      if (next) {
        aiGateSessionUntilRef.current = 0;
        setFinanceUnlocked(false);
        setVaultUnlocked(false);
        setShoppingUnlocked(false);
        setPreviewAlert(null);
        setLiveOtp(null);
        showToast('Stealth Shield ON · Previews blurred & vaults sealed');
      } else {
        showToast('Stealth Shield OFF · Previews visible');
      }
      return next;
    });
  };

  const toggleDailyTips = () => {
    hapticTick();
    setDailyTipsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cham.fold.dailyTips', next ? '1' : '0');
      } catch {
        // ignore
      }
      showToast(next ? 'Daily Feature Tips enabled in Quick Panel' : 'Daily Feature Tips hidden');
      return next;
    });
  };

  const effectiveDeviceHealth = useMemo<DeviceHealthReport>(() => {
    if (nativeDeviceHealth) return nativeDeviceHealth;
    const bat = telemetry?.batteryPercent ?? 86;
    const mem = telemetry?.memoryPercent ?? 46;
    const stor = telemetry?.storagePercent ?? 52;
    const temp = telemetry?.batteryTempF ?? 88;
    const hasA11y = previewRepaired || keyboardStatus.accessibilityEnabled;
    const hasNotif = previewRepaired || notifications.connected;
    const cacheMb = previewRepaired ? 2.4 : 28.6;
    const score = previewRepaired ? 98 : 86;
    return {
      score,
      grade: score >= 90 ? 'Optimal' : score >= 75 ? 'Good' : 'Attention',
      scannedAt: Date.now(),
      batteryTempF: temp,
      cacheMb,
      lastRepairSummary: previewRepaired
        ? 'Repaired: cleared WebView cache, cleaned 14 stale thumbnails (26.2 MB) & refreshed snapshots (86 -> 98)'
        : undefined,
      items: [
        {
          id: 'battery',
          title: 'Battery & Thermal',
          status: bat <= 20 || (temp !== null && temp >= 101) ? 'warn' : 'ok',
          value: `${bat}% · ${temp}°F`,
          detail: 'Health: Good · 4.18V',
          fixAction: 'samsung-battery-protect',
          fixLabel: 'Battery Protect',
        },
        {
          id: 'ram',
          title: 'RAM & Memory Pressure',
          status: mem >= 80 ? 'warn' : 'ok',
          value: `${mem}% · ${(12 - (12 * mem) / 100).toFixed(1)} GB free`,
          detail: `${((12 * mem) / 100).toFixed(1)} / 12.0 GB used`,
          fixAction: 'roomba-cleanup',
          fixLabel: 'Optimize RAM',
          autoFixable: true,
        },
        {
          id: 'storage',
          title: 'Storage & Launcher Cache',
          status: previewRepaired ? 'ok' : 'warn',
          value: `${stor}% · ${cacheMb} MB cache`,
          detail: previewRepaired ? 'Cache trimmed and healthy' : 'Stale icon thumbnails ready for Auto-Repair',
          fixAction: 'open-storage-cleaner',
          fixLabel: 'Clean Storage',
          autoFixable: true,
        },
        {
          id: 'power-drain',
          title: 'Power-Drain Guard',
          status: telemetry?.torchEnabled ? 'warn' : 'ok',
          value: telemetry?.torchEnabled ? '1 active' : 'Clean',
          detail: telemetry?.torchEnabled ? 'Flashlight active' : 'No forgotten flashlight or wake-lock drains',
          fixAction: 'run-auto-repair',
          fixLabel: 'Auto-Fix',
          autoFixable: true,
        },
        {
          id: 'services',
          title: 'Fold Services & Controls',
          status: hasA11y && hasNotif ? 'ok' : 'warn',
          value: hasA11y && hasNotif ? 'All Active' : '1/2 Active',
          detail: hasA11y && hasNotif ? 'Auto-Dock Split & Live Peeks connected' : 'Enable Auto-Dock Accessibility for 3-Way Split',
          fixAction: 'open-accessibility-details',
          fixLabel: 'Enable Auto-Dock',
        },
        {
          id: 'network',
          title: 'Network & PC Link',
          status: 'ok',
          value: 'Wi-Fi · Online',
          detail: 'Validated link for Google Photos & PC Bridge',
          fixAction: 'wifi-settings',
          fixLabel: 'Wi-Fi Settings',
        },
        {
          id: 'integrity',
          title: 'Assets & Security Patch',
          status: 'ok',
          value: 'Verified',
          detail: 'Icons & Home Photos verified · One UI 7',
          fixAction: 'open-system-update',
          fixLabel: 'Updates',
        },
      ],
    };
  }, [nativeDeviceHealth, telemetry, keyboardStatus.accessibilityEnabled, notifications.connected, previewRepaired]);

  const handleRunHealthCheck = () => {
    hapticTick();
    setHealthScanning(true);
    if (isNativeHost()) {
      triggerSystem('run-health-check');
    } else {
      window.setTimeout(() => {
        setHealthScanning(false);
        showToast('Device Care 7-point scan complete');
      }, 320);
    }
  };

  const handleRunAutoRepair = () => {
    hapticSwitch();
    setHealthRepairing(true);
    if (isNativeHost()) {
      triggerSystem('run-auto-repair');
    } else {
      window.setTimeout(() => {
        setPreviewRepaired(true);
        setHealthRepairing(false);
        showToast('Repaired: cleared 26.2 MB cache & refreshed snapshots (86 -> 98)');
      }, 420);
    }
  };

  const handlePowerAction = (actionId: string) => {
    hapticTick();
    setGuideOpen(false);
    if (actionId === 'open-device-care') {
      setQuickPanelOpen(false);
      setSuperDeviceOpen(false);
      setDeviceCareOpen(true);
      handleRunHealthCheck();
      return;
    }
    if (actionId === 'open-superhub') {
      setQuickPanelOpen(false);
      setSuperDeviceOpen(false);
      setSuperHubOpen(true);
      return;
    }
    if (actionId === 'open-super-device') {
      setQuickPanelOpen(false);
      setSuperDeviceOpen(true);
      return;
    }
    if (actionId === 'toggle-stealth') {
      toggleStealthShield();
      return;
    }
    if (actionId === 'run-auto-repair') {
      handleRunAutoRepair();
      return;
    }
    if (actionId === 'wake-pc') {
      triggerWakePc();
      return;
    }
    if (actionId === 'launch-moonlight') {
      triggerSystem('launch-emulator', 'com.limelight::https://play.google.com/store/apps/details?id=com.limelight', 1);
      return;
    }
    if (actionId === 'run-drive') {
      setSuperDeviceOpen(false);
      runRoutine('drive');
      return;
    }
    if (actionId === 'jump-home') {
      setQuickPanelOpen(false);
      scrollPagerTo(unfoldedPagerRef, 0, setUnfoldedPage, unfoldedPage);
      return;
    }
    if (actionId === 'jump-games') {
      setQuickPanelOpen(false);
      scrollPagerTo(unfoldedPagerRef, 2, setUnfoldedPage, unfoldedPage);
      return;
    }
    if (actionId === 'jump-finance') {
      setQuickPanelOpen(false);
      scrollPagerTo(unfoldedPagerRef, 10, setUnfoldedPage, unfoldedPage);
      return;
    }
    if (actionId === 'open-quick-panel') {
      setQuickPanelOpen(true);
      return;
    }
    if (actionId === 'preview-flex') {
      setQuickPanelOpen(false);
      if (isNativeHost()) {
        showToast('Half-fold your Z Fold 6 horizontally into L-shape to launch Flex StandBy');
      } else {
        setPostureMode('flex');
        showToast('Flex Mode preview active — tap posture chip to return');
      }
      return;
    }
    triggerSystem(actionId);
  };

  const activeDailyTip =
    CHAM_FEATURE_GUIDE[
      (Math.floor(Date.now() / 86400000) + dailyTipOffset) % CHAM_FEATURE_GUIDE.length
    ];

  const handleEmptyDoubleClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('button, a, input, select, textarea, iframe, label, [role="button"], [role="dialog"]')) {
      return;
    }
    hapticSwitch();
    if (!isNativeHost()) {
      showToast('Double-tap Lock Screen');
      return;
    }
    triggerSystem('lock-screen');
  };

  const updateDriveRoutes = (next: DriveRoutes) => {
    setDriveRoutes(next);
    try {
      localStorage.setItem(DRIVE_ROUTES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const navigatePreset = (kind: 'home' | 'work') => {
    hapticTick();
    const dest = driveRoutes[kind].trim();
    if (!dest) {
      setEditingDriveRoutes(true);
      showToast(`Set your ${kind === 'home' ? 'Home' : 'Work'} address once`);
      return;
    }
    triggerSystem('maps-navigate', dest);
    showToast(`Navigating to ${kind === 'home' ? 'Home' : 'Work'}`);
  };

  const saveParkingPin = () => {
    hapticSwitch();
    const note = parkingNoteInput.trim() || 'Parked Spot';
    const savedAt = formatTime(new Date());
    const persistPin = (pin: ParkingPin) => {
      setParkingPin(pin);
      try {
        localStorage.setItem(PARKING_PIN_KEY, JSON.stringify(pin));
      } catch {
        // ignore
      }
    };
    persistPin({ note, savedAt });
    setParkingNoteInput('');
    showToast(`Parking Pin saved (${note})`);
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          persistPin({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            note,
            savedAt,
          });
        },
        () => {
          // Keep saved spot note & timestamp without GPS
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  };

  const clearParkingPin = () => {
    hapticTick();
    setParkingPin(null);
    try {
      localStorage.removeItem(PARKING_PIN_KEY);
    } catch {
      // ignore
    }
    showToast('Parking Pin cleared');
  };

  const navigateToParkedCar = () => {
    if (!parkingPin) return;
    hapticTick();
    if (typeof parkingPin.lat === 'number' && typeof parkingPin.lng === 'number') {
      triggerSystem('maps-navigate', `${parkingPin.lat},${parkingPin.lng}`);
      showToast(`Routing to parked car (${parkingPin.note})`);
    } else {
      triggerSystem('google-maps');
      showToast(`Parked at ${parkingPin.note} (${parkingPin.savedAt})`);
    }
  };

  const copyLiveOtp = () => {
    if (!liveOtp) return;
    hapticSwitch();
    try {
      navigator.clipboard?.writeText(liveOtp.code);
    } catch {
      // ignore
    }
    showToast(`Copied ${liveOtp.source} OTP: ${liveOtp.code}`);
    setLiveOtp(null);
    if (otpTimerRef.current) window.clearTimeout(otpTimerRef.current);
  };

  const applyWallpaperChoice = (id: WallpaperId) => {
    hapticTick();
    setDailyRotate(false);
    if (wallpaperTarget === 'cover') {
      setCoverWallpaper(id);
    } else if (wallpaperTarget === 'unfolded') {
      setWallpaper(id);
    } else {
      setWallpaper(id);
      setCoverWallpaper('same');
    }
  };

  const saveCustomPair = () => {
    const pool = [...publicAppsList, ...MY_CUSTOM_APKS, ...UTILITY_APPS];
    const a = pool.find((x) => x.path === pairAppA);
    const b = pool.find((x) => x.path === pairAppB);
    const c = pairMode === 'tri' ? pool.find((x) => x.path === pairAppC) : null;
    if (!a || !b || a.path === b.path) {
      showToast('Pick two different apps for the split');
      return;
    }
    if (pairMode === 'tri' && (!c || c.path === a.path || c.path === b.path)) {
      showToast('Pick three different apps for Tri-Screen');
      return;
    }
    const clean = (p: string) => p.replace(/^android-app:\/\//, '');
    const entry: CustomSplitPair = {
      id: `cp-${Date.now()}`,
      label: c ? `${a.name} + ${b.name} + ${c.name}` : `${a.name} + ${b.name}`,
      sub: c ? 'Custom Tri-Screen (3-App Split)' : 'Custom Dual-Screen (2-App Split)',
      pair: c ? `${clean(a.path)}|${clean(b.path)}|${clean(c.path)}` : `${clean(a.path)}|${clean(b.path)}`,
      isCustom: true,
    };
    setCustomPairs((prev) => [entry, ...prev]);
    setPairBuilderOpen(false);
    setPairAppA('');
    setPairAppB('');
    setPairAppC('');
    showToast(`Saved ${pairMode === 'tri' ? 'Tri-Screen' : 'Dual Pair'}: ${entry.label}`);
  };

  const toggleFavoritePath = (path: string) => {
    hapticSwitch();
    setCustomFavPaths((prev) => {
      const base = prev.length > 0 ? prev : niagaraFavorites.map((a) => a.path);
      return base.includes(path) ? base.filter((p) => p !== path) : [...base, path];
    });
  };

  const launchApp = (app: StartMenuApp, bypassGate = false) => {
    if (editingFavorites && drawerOpen) {
      toggleFavoritePath(app.path);
      return;
    }
    if (!bypassGate) {
      const protectedLabel = getProtectedAiDriveLabel({ id: app.id, name: app.name, path: app.path });
      if (protectedLabel) {
        requestBiometricGate(protectedLabel, () => launchApp(app, true));
        return;
      }
    }
    hapticTick();
    setAppUsage((prev) => {
      const key = app.path || app.name.toLowerCase();
      const next = { ...prev, [key]: (prev[key] || 0) + 1 };
      try {
        localStorage.setItem('cham.fold.appUsage', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setAppRecent((prev) => {
      const key = app.path || app.name.toLowerCase();
      const next = { ...prev, [key]: Date.now() };
      try {
        localStorage.setItem('cham.fold.appRecent', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    setOpenFolder(null);
    setEdgeOpen(false);
    setDrawerOpen(false);
    if (app.path === 'android-app://com.cham.tvremotes') {
      triggerSystem('magic-remote', undefined, undefined, true);
      return;
    }
    if (app.path === 'android-app://tv.twitch.android.app') {
      triggerSystem('launch-emulator', 'tv.twitch.android.app::https://www.twitch.tv', 0, true);
      return;
    }
    if (app.path === 'android-app://com.chess') {
      triggerSystem('launch-emulator', 'com.chess::https://www.chess.com', 0, true);
      return;
    }
    if (app.path === 'android-app://com.google.android.apps.docs') {
      triggerSystem('launch-emulator', 'com.google.android.apps.docs::https://drive.google.com', 0, true);
      return;
    }
    if (app.id === 'fav-antigravity') {
      triggerSystem('antigravity', undefined, undefined, true);
      return;
    }
    if (app.path === 'android-app://com.microsoft.xboxone.smartglass') {
      triggerSystem('xbox-app', undefined, undefined, true);
      return;
    }
    if (!isNativeHost()) {
      showToast(`Opening ${app.name}`);
      return;
    }
    sendHostMessage('openPath', { path: app.path, launchSize: 'full' });
  };

  const cyclePosture = () => {
    hapticSwitch();
    setPostureMode((prev) => {
      if (prev === 'auto') return 'cover';
      if (prev === 'cover') return 'unfolded';
      if (prev === 'unfolded') return 'flex';
      return 'auto';
    });
  };

  const handleWallpaperUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    try {
      const added: MotionWallpaperItem[] = [];
      for (const file of files) {
        const saved = await saveMotionWallpaper(file);
        added.push({ id: saved.id, name: saved.name, url: URL.createObjectURL(saved.blob) });
      }
      setMotionWallpapers((prev) => [...prev, ...added]);
      if (wallpaperTarget === 'cover') {
        setCoverMotionId(added[0].id);
        setCoverWallpaper('motion');
      } else if (wallpaperTarget === 'unfolded') {
        setSelectedMotionId(added[0].id);
        setWallpaper('motion');
      } else {
        setSelectedMotionId(added[0].id);
        setCoverMotionId(null);
        setWallpaper('motion');
        setCoverWallpaper('same');
      }
      showToast(
        added.length > 1
          ? `Added ${added.length} motion wallpapers to daily rotation`
          : `Motion wallpaper active: ${added[0].name}`
      );
    } catch {
      showToast('Could not save motion wallpaper');
    }
    e.target.value = '';
  };

  const handleDeleteMotion = async (id: string) => {
    hapticTick();
    await deleteMotionWallpaper(id);
    setMotionWallpapers((prev) => {
      const target = prev.find((w) => w.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((w) => w.id !== id);
    });
    if (selectedMotionId === id) setSelectedMotionId(null);
  };

  const allChamGifs = useMemo(() => {
    const merged = [...nativeChamGifs, ...localChamGifs];
    merged.sort((a, b) => b.addedAt - a.addedAt);
    return merged;
  }, [nativeChamGifs, localChamGifs]);

  const allHomePhotos = useMemo(() => {
    const merged = [...nativeHomePhotos, ...localHomePhotos];
    merged.sort((a, b) => b.addedAt - a.addedAt);
    return merged;
  }, [nativeHomePhotos, localHomePhotos]);

  useEffect(() => {
    if (photoSlideIndex >= allHomePhotos.length && allHomePhotos.length > 0) {
      setPhotoSlideIndex(0);
    }
  }, [allHomePhotos.length, photoSlideIndex]);

  useEffect(() => {
    if (
      homePhotosHidden ||
      photoSlidePaused ||
      allHomePhotos.length < 2 ||
      (unfoldedPage !== 0 && effectivePosture !== 'flex')
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setPhotoSlideIndex((prev) => (prev + 1) % allHomePhotos.length);
    }, 24000);
    return () => window.clearInterval(id);
  }, [homePhotosHidden, photoSlidePaused, allHomePhotos.length, unfoldedPage, effectivePosture]);

  const handleHomePhotoFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    try {
      const added: HomePhotoItem[] = [];
      for (const file of files.slice(0, 24)) {
        const saved = await saveHomePhoto(file);
        added.push({
          id: saved.id,
          name: saved.name,
          url: URL.createObjectURL(saved.blob),
          dateLabel: new Date(saved.addedAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
          addedAt: saved.addedAt,
          source: 'local',
        });
      }
      setLocalHomePhotos((prev) => [...added, ...prev]);
      setPhotoSlideIndex(0);
      setHomePhotosHidden(false);
      showToast(`Added ${added.length} photo(s) to Home Frame`);
    } catch {
      showToast('Could not save photo');
    }
    e.target.value = '';
  };

  const handleAddHomePhotos = () => {
    hapticTick();
    if (isNativeHost()) {
      triggerSystem('pick-home-photos');
    } else {
      photoFileInputRef.current?.click();
    }
  };

  const handleSyncGoogleAlbum = () => {
    hapticSwitch();
    const raw = albumDraftUrl.trim();
    if (!raw) {
      showToast('Paste a Google Photos shared album link first');
      return;
    }
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(normalized);
      const host = parsed.hostname.toLowerCase();
      if (host !== 'photos.app.goo.gl' && host !== 'photos.google.com') {
        showToast('Use a Google Photos link (photos.app.goo.gl or photos.google.com)');
        return;
      }
    } catch {
      showToast('Enter a valid Google Photos album URL');
      return;
    }
    setGoogleAlbumUrl(normalized);
    setAlbumDraftUrl(normalized);
    try {
      localStorage.setItem('cham.fold.googlePhotosAlbum', normalized);
    } catch {
      // ignore
    }
    setAlbumInputOpen(false);
    setHomePhotosHidden(false);
    if (isNativeHost()) {
      triggerSystem('sync-google-photos-album', normalized);
    } else {
      showToast('Google Photos album saved — syncs live on your Z Fold 6');
    }
  };

  const handleUnlinkGoogleAlbum = () => {
    hapticTick();
    setGoogleAlbumUrl('');
    setAlbumDraftUrl('');
    setAlbumInputOpen(false);
    try {
      localStorage.removeItem('cham.fold.googlePhotosAlbum');
    } catch {
      // ignore
    }
    if (isNativeHost()) {
      triggerSystem('clear-google-photos-album');
    } else {
      showToast('Unlinked Google Photos album');
    }
  };

  const handleRotateHomePhoto = (photo: HomePhotoItem) => {
    hapticTick();
    if (photo.source === 'native' && photo.kind !== 'google-album' && photo.fileName && isNativeHost()) {
      triggerSystem('rotate-home-photo', photo.fileName);
      showToast('Rotated photo 90° upright');
      return;
    }
    setPhotoRotations((prev) => {
      const nextDeg = ((prev[photo.id] || 0) + 90) % 360;
      const updated = { ...prev, [photo.id]: nextDeg };
      try {
        localStorage.setItem('cham.fold.photoRotations', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    showToast('Rotated photo 90°');
  };

  const handleDeleteHomePhoto = async (photo: HomePhotoItem) => {
    hapticTick();
    if (photo.source === 'native' && photo.fileName) {
      triggerSystem('delete-home-photo', photo.fileName);
      setNativeHomePhotos((prev) => prev.filter((p) => p.id !== photo.id));
    } else {
      await deleteHomePhoto(photo.id);
      setLocalHomePhotos((prev) => {
        const target = prev.find((p) => p.id === photo.id);
        if (target) URL.revokeObjectURL(target.url);
        return prev.filter((p) => p.id !== photo.id);
      });
    }
    setPhotoSlideIndex(0);
    showToast(`Removed ${photo.name}`);
  };

  const stepHomePhoto = (delta: number) => {
    if (allHomePhotos.length < 2) return;
    hapticTick();
    setPhotoSlideIndex((prev) => (prev + delta + allHomePhotos.length) % allHomePhotos.length);
  };

  const filteredChamGifs = useMemo(() => {
    const q = gifSearch.trim().toLowerCase();
    if (!q) return allChamGifs;
    return allChamGifs.filter((g) => g.name.toLowerCase().includes(q));
  }, [allChamGifs, gifSearch]);

  const handleChamGifFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;
    try {
      const added: ChamGifItem[] = [];
      for (const file of files) {
        const saved = await saveChamGif(file);
        added.push({
          id: saved.id,
          name: saved.name,
          url: URL.createObjectURL(saved.blob),
          sizeKb: Math.max(1, Math.round(saved.blob.size / 1024)),
          addedAt: saved.addedAt,
          source: 'local',
          blob: saved.blob,
        });
      }
      setLocalChamGifs((prev) => [...added, ...prev]);
      showToast(`Added ${added.length} GIF(s) to Cham GIFs folder`);
    } catch {
      showToast('Could not save GIF');
    }
    e.target.value = '';
  };

  const handleAddChamGifs = () => {
    hapticTick();
    if (isNativeHost()) {
      triggerSystem('pick-cham-gifs');
    } else {
      gifFileInputRef.current?.click();
    }
  };

  const handleShareChamGif = async (gif: ChamGifItem) => {
    hapticTick();
    if (isNativeHost() && gif.fileName) {
      triggerSystem('share-cham-gif', gif.fileName);
      return;
    }
    try {
      if (navigator.share && gif.blob) {
        const file = new File([gif.blob], `${gif.name}.gif`, { type: 'image/gif' });
        await navigator.share({ title: gif.name, files: [file] });
        return;
      }
    } catch {
      // fall back to toast
    }
    showToast(`Ready to share "${gif.name}" on your Z Fold 6`);
  };

  const handleUseChamGifAsWallpaper = async (gif: ChamGifItem) => {
    hapticSwitch();
    try {
      let blob = gif.blob;
      if (!blob) {
        const res = await fetch(gif.url);
        blob = await res.blob();
      }
      const file = new File([blob], `${gif.name}.gif`, { type: 'image/gif' });
      const saved = await saveMotionWallpaper(file);
      const item: MotionWallpaperItem = {
        id: saved.id,
        name: saved.name,
        url: URL.createObjectURL(saved.blob),
      };
      setMotionWallpapers((prev) => [...prev, item]);
      setSelectedMotionId(item.id);
      setCoverMotionId(null);
      setWallpaper('motion');
      setCoverWallpaper('same');
      setDailyRotate(false);
      showToast(`Live wallpaper set: ${gif.name}`);
    } catch {
      showToast('Could not set GIF as wallpaper');
    }
  };

  const handleDeleteChamGif = async (gif: ChamGifItem) => {
    hapticTick();
    if (gif.source === 'native' && gif.fileName) {
      triggerSystem('delete-cham-gif', gif.fileName);
      setNativeChamGifs((prev) => prev.filter((item) => item.id !== gif.id));
    } else {
      await deleteChamGif(gif.id);
      setLocalChamGifs((prev) => {
        const target = prev.find((item) => item.id === gif.id);
        if (target) URL.revokeObjectURL(target.url);
        return prev.filter((item) => item.id !== gif.id);
      });
    }
    showToast(`Removed ${gif.name}`);
  };

  const copyAdbKeyboardCmd = () => {
    const cmd = 'adb shell pm grant com.cham.gui android.permission.WRITE_SECURE_SETTINGS';
    hapticTick();
    try {
      navigator.clipboard?.writeText(cmd);
    } catch {
      // ignore
    }
    showToast('Copied 1-line ADB Auto-Keyboard command');
  };

  const updateWolConfig = (patch: Partial<PcWolConfig>) => {
    setWolConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(WOL_CONFIG_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const triggerWakePc = () => {
    hapticSwitch();
    const payload = `${wolConfig.macs.trim() || DEFAULT_WOL_CONFIG.macs}|${wolConfig.broadcast.trim() || DEFAULT_WOL_CONFIG.broadcast}|${wolConfig.relayUrl.trim()}`;
    if (isNativeHost()) {
      triggerSystem('wake-pc-wol', payload);
    } else {
      showToast(`Wake-on-LAN queued for champc (${wolConfig.macs.split(',')[0]})`);
    }
  };

  const triggerPingPc = () => {
    hapticTick();
    if (isNativeHost()) {
      triggerSystem('ping-pc');
      showToast('Checking champc status...');
    } else {
      setPcStatus((prev) => ({ ...prev, online: true, host: '192.168.1.194', latencyMs: 4 }));
      showToast('champc reachable (preview)');
    }
  };

  const badgeFor = (app: StartMenuApp): number => {
    const pkg = app.path.replace(/^android-app:\/\//, '');
    return notifications.badges[pkg] ?? 0;
  };

  const batteryPct = telemetry?.batteryPercent ?? 84;
  const isCharging = Boolean(telemetry?.isCharging);
  const memPct = telemetry?.memoryPercent ?? 46;
  const storagePct = telemetry?.storagePercent ?? 52;
  const brightness = localBrightness ?? telemetry?.brightnessPercent ?? 72;
  const volume = localVolume ?? telemetry?.volumePercent ?? 60;
  const ringerMode = telemetry?.ringerMode ?? 'normal';
  const torchOn = Boolean(telemetry?.torchEnabled);
  const awakeOn = Boolean(telemetry?.keepAwake);

  const dayIndex = Math.floor(now.getTime() / 86400000) + dayOffset;

  const activeMotionWallpaper = useMemo(() => {
    if (focusMode === 'night') return null;
    if (motionWallpapers.length === 0) return null;
    if (effectivePosture === 'cover' && coverWallpaper === 'motion') {
      return motionWallpapers.find((m) => m.id === coverMotionId) ?? motionWallpapers[0];
    }
    if (effectivePosture === 'cover' && coverWallpaper !== 'same') {
      return null;
    }
    if (dailyRotate) {
      const idx = (dayIndex + (effectivePosture === 'cover' ? 1 : 0)) % motionWallpapers.length;
      return motionWallpapers[(idx + motionWallpapers.length) % motionWallpapers.length];
    }
    if (wallpaper === 'motion') {
      return motionWallpapers.find((m) => m.id === selectedMotionId) ?? motionWallpapers[0];
    }
    return null;
  }, [focusMode, motionWallpapers, effectivePosture, coverWallpaper, coverMotionId, dailyRotate, dayIndex, wallpaper, selectedMotionId]);

  const effectiveWallpaper: WallpaperId = useMemo(() => {
    if (focusMode === 'night') return 'fold-black';
    if (activeMotionWallpaper) return 'motion';
    if (effectivePosture === 'cover' && coverWallpaper !== 'same' && coverWallpaper !== 'motion') {
      return coverWallpaper;
    }
    if (dailyRotate) {
      const shift = effectivePosture === 'cover' ? 1 : 0;
      const idx = (dayIndex + shift) % DAILY_WALLPAPERS.length;
      return DAILY_WALLPAPERS[(idx + DAILY_WALLPAPERS.length) % DAILY_WALLPAPERS.length];
    }
    return wallpaper === 'motion' ? 'fold-blue' : wallpaper;
  }, [focusMode, activeMotionWallpaper, effectivePosture, coverWallpaper, dailyRotate, dayIndex, wallpaper]);

  const peekChannelFor = (app: StartMenuApp): 'phone' | 'messages' | 'gmail' | null => {
    const n = `${app.name} ${app.path}`.toLowerCase();
    if (n.includes('gmail') || n.includes('com.google.android.gm')) return 'gmail';
    if (n.includes('message') || n.includes('messaging') || n.includes('sms')) return 'messages';
    if (n.includes('phone') || n.includes('dialer')) return 'phone';
    return null;
  };

  interface QuickPeekEntry {
    id: string;
    title: string;
    body: string;
    time: string;
    notifKey?: string;
    replyTarget?: string;
    actionLabel?: string;
    onAction?: () => void;
  }

  const getPeekAlertsFor = (app: StartMenuApp): { channel: 'phone' | 'messages' | 'gmail' | null; items: QuickPeekEntry[]; needsAccess: boolean } => {
    const channel = peekChannelFor(app);
    if (!channel) return { channel: null, items: [], needsAccess: false };

    const items: QuickPeekEntry[] = [];
    const formatAgo = (ts: number) => {
      if (!ts) return 'now';
      const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
      if (mins < 1) return 'now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.round(mins / 60);
      return hrs < 24 ? `${hrs}h ago` : `${Math.round(hrs / 24)}d ago`;
    };

    const matchingNotifs = notifications.items.filter((n) => {
      const p = `${n.packageName} ${n.appName}`.toLowerCase();
      if (channel === 'gmail') return p.includes('gm') || p.includes('gmail') || p.includes('mail');
      if (channel === 'messages') return p.includes('messaging') || p.includes('sms') || p.includes('mms') || p.includes('messages');
      return p.includes('dialer') || p.includes('telecom') || p.includes('phone') || p.includes('incallui');
    });

    for (const n of matchingNotifs.slice(0, 2)) {
      items.push({
        id: `np-${n.key}`,
        title: n.title || n.appName,
        body: n.text || 'New notification',
        time: formatAgo(n.postTime),
        notifKey: n.key,
      });
    }

    if (channel === 'phone' && items.length < 2) {
      for (const c of comms.calls) {
        if (items.length >= 2) break;
        items.push({
          id: `cp-${c.id}`,
          title: c.name || c.number,
          body: `${c.direction === 'missed' ? 'Missed call' : c.direction === 'incoming' ? 'Incoming call' : 'Outgoing call'}`,
          time: c.time,
          replyTarget: c.number,
          actionLabel: 'Call',
          onAction: () => {
            setContextApp(null);
            triggerSystem('dial-number', c.number);
          },
        });
      }
    }

    if (channel === 'messages' && items.length < 2) {
      for (const m of comms.messages) {
        if (items.length >= 2) break;
        items.push({
          id: `mp-${m.id}`,
          title: m.sender || m.address,
          body: m.preview,
          time: m.time,
          replyTarget: m.address,
          actionLabel: 'Reply',
          onAction: () => {
            setContextApp(null);
            triggerSystem('sms-number', m.address);
          },
        });
      }
    }

    const needsAccess =
      isNativeHost() &&
      items.length === 0 &&
      ((channel === 'gmail' && !notifications.connected) ||
        (channel === 'phone' && !comms.hasCallPermission && !notifications.connected) ||
        (channel === 'messages' && !comms.hasSmsPermission && !notifications.connected));

    if (!isNativeHost() && items.length === 0) {
      if (channel === 'phone') {
        items.push(
          { id: 'demo-p1', title: 'Mom', body: 'Missed call · Mobile', time: '8m ago', replyTarget: '5550101', actionLabel: 'Call', onAction: () => { setContextApp(null); triggerSystem('dial-number', '5550101'); } },
          { id: 'demo-p2', title: 'Marcus', body: 'Incoming call (2m 14s)', time: '1h ago', replyTarget: '5550102', actionLabel: 'Call', onAction: () => { setContextApp(null); triggerSystem('dial-number', '5550102'); } }
        );
      } else if (channel === 'messages') {
        items.push(
          { id: 'demo-m1', title: 'Mom', body: 'Are we still on for dinner around 7?', time: '4m ago', replyTarget: '5550101', actionLabel: 'Reply', onAction: () => { setContextApp(null); triggerSystem('sms-number', '5550101'); } },
          { id: 'demo-m2', title: 'Alex (Xbox)', body: 'Jumping on Tekken 8 ranked in 10 mins!', time: '22m ago', replyTarget: '5550102', actionLabel: 'Reply', onAction: () => { setContextApp(null); triggerSystem('sms-number', '5550102'); } }
        );
      } else if (channel === 'gmail') {
        items.push(
          { id: 'demo-g1', title: 'YouTube Studio (@chaseham00)', body: 'Your latest Short hit 1,420 views in the first hour.', time: '14m ago' },
          { id: 'demo-g2', title: 'GitHub · Chammin00', body: 'Build workflow completed cleanly on main.', time: '51m ago' }
        );
      }
    }

    return { channel, items: items.slice(0, 2), needsAccess };
  };

  const startLongPress = (app: StartMenuApp) => {
    longPressFiredRef.current = false;
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressTimer.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      hapticSwitch();
      setContextApp(app);
    }, 420);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const renderAppIcon = (app: StartMenuApp, variant: 'grid' | 'dock' | 'taskbar' = 'grid') => {
    const visual = visualForApp(app.name);
    const badge = badgeFor(app);
    const peekChannel = peekChannelFor(app);
    const peekCount = peekChannel ? Math.max(badge, getPeekAlertsFor(app).items.length) : badge;
    const iconSize = variant === 'taskbar' ? 19 : 25;
    const isPinnedFav =
      editingFavorites && drawerOpen && niagaraFavorites.some((f) => f.path === app.path);
    const resolvedIcon = resolveRealIcon(app);
    const useNativeImg = Boolean(resolvedIcon) && iconPack === 'oneui7';
    const squircleStyle: CSSProperties = {
      ...(useNativeImg ? { background: 'transparent' } : { background: visual.bg }),
      ['--linex-color' as string]: visual.accent,
    };

    const handleIconClick = () => {
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      launchApp(app);
    };

    if (variant === 'taskbar') {
      return (
        <div key={app.id} className="oneui-icon-slot is-taskbar">
          <button
            type="button"
            className="oneui-taskbar-icon-btn"
            onClick={handleIconClick}
            onPointerDown={() => startLongPress(app)}
            onPointerUp={cancelLongPress}
            onPointerLeave={cancelLongPress}
            onContextMenu={(e) => {
              e.preventDefault();
              cancelLongPress();
              setContextApp(app);
            }}
            aria-label={peekChannel ? `${app.name} (hold to peek last 2 alerts)` : app.name}
          >
            <span className={`oneui-squircle is-taskbar ${useNativeImg ? 'has-real-icon' : ''}`} style={squircleStyle}>
              {useNativeImg && resolvedIcon ? (
                <img
                  src={resolvedIcon}
                  alt=""
                  width={40}
                  height={40}
                  loading="lazy"
                  className="oneui-real-icon-img"
                  onError={() => markIconFailed(resolvedIcon)}
                />
              ) : (
                renderGlyph(visual, iconSize, iconPack)
              )}
            </span>
          </button>
          {peekChannel && (
            <button
              type="button"
              className="oneui-peek-badge is-taskbar"
              onClick={(e) => {
                e.stopPropagation();
                hapticTick();
                setContextApp(app);
              }}
              aria-label={`Peek last 2 ${app.name} notifications`}
              title={`Peek last 2 ${app.name} alerts`}
            >
              {peekCount > 0 ? (peekCount > 9 ? '9+' : peekCount) : '2'}
            </button>
          )}
        </div>
      );
    }

    return (
      <div key={app.id} className="oneui-icon-slot">
        <button
          type="button"
          className="oneui-app-btn"
          onClick={handleIconClick}
          onPointerDown={() => startLongPress(app)}
          onPointerUp={cancelLongPress}
          onPointerLeave={cancelLongPress}
          onContextMenu={(e) => {
            e.preventDefault();
            cancelLongPress();
            setContextApp(app);
          }}
          aria-label={peekChannel ? `${app.name} (hold to peek last 2 alerts)` : app.name}
        >
          <span className={`oneui-squircle ${variant === 'dock' ? 'is-dock' : ''} ${useNativeImg ? 'has-real-icon' : ''}`} style={squircleStyle}>
            {useNativeImg && resolvedIcon ? (
              <img
                src={resolvedIcon}
                alt=""
                width={56}
                height={56}
                loading="lazy"
                className="oneui-real-icon-img"
                onError={() => markIconFailed(resolvedIcon)}
              />
            ) : (
              renderGlyph(visual, iconSize, iconPack)
            )}
          </span>
          {isPinnedFav && (
            <span className="oneui-fav-pin-badge" aria-label="Pinned to Favorites">
              ★
            </span>
          )}
          {!isPinnedFav && !peekChannel && badge > 0 && <span className="oneui-badge">{badge > 99 ? '99+' : badge}</span>}
          {variant === 'grid' && !hideLabels && <span className="oneui-app-name">{app.name}</span>}
        </button>
        {peekChannel && (
          <button
            type="button"
            className="oneui-peek-badge"
            onClick={(e) => {
              e.stopPropagation();
              hapticTick();
              setContextApp(app);
            }}
            aria-label={`Peek last 2 ${app.name} notifications`}
            title={`Peek last 2 ${app.name} alerts`}
          >
            {peekCount > 0 ? (peekCount > 9 ? '9+' : peekCount) : '2'}
          </button>
        )}
      </div>
    );
  };

  const renderFolderIcon = (folder: HomeFolder) => (
    <button
      key={folder.id}
      type="button"
      className="oneui-app-btn"
      onClick={() => {
        hapticTick();
        setOpenFolder(folder);
      }}
      aria-label={`${folder.name} folder`}
    >
      <span className="oneui-folder-squircle">
        {folder.apps.slice(0, 9).map((a) => (
          <span
            key={a.id}
            className="oneui-folder-mini-dot"
            style={{
              background:
                iconPack === 'nothing'
                  ? 'rgba(255,255,255,0.72)'
                  : iconPack === 'monet'
                    ? 'var(--oneui-monet-fg)'
                    : visualForApp(a.name).bg,
            }}
          />
        ))}
      </span>
      {!hideLabels && <span className="oneui-app-name">{folder.name}</span>}
    </button>
  );

  // Community-curated One UI 7 + OriginOS Atomic Smart Widget Stack
  const renderSmartWidgetStack = () => {
    const step = (delta: number) => {
      hapticTick();
      setStackIndex((prev) => (prev + delta + 6) % 6);
    };

    return (
      <section
        className="oneui-widget-stack"
        aria-label="One UI Smart Widget Stack"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
          touchStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null || touchStartY.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
          const dx = endX - touchStartX.current;
          const dy = endY - touchStartY.current;
          touchStartX.current = null;
          touchStartY.current = null;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            e.stopPropagation();
            step(dx < 0 ? 1 : -1);
          }
        }}
      >
        {stackIndex === 0 ? (
          <RealisticWeatherHero
            timeLabel={formatTime(now)}
            dateLabel={formatDate(now)}
            hour24={now.getHours()}
            weather={weather}
            isCover={effectivePosture === 'cover'}
            onPrevWidget={() => step(-1)}
            onNextWidget={() => step(1)}
            onOpenWeather={() => executeWebSearch('weather')}
          />
        ) : (
        <div className="oneui-widget-card">
          <div className="oneui-widget-head">
            <span className="oneui-widget-eyebrow">
              {stackIndex === 1
                  ? 'Origin Atomic Controls'
                  : stackIndex === 2
                    ? 'Device Care & Battery'
                    : stackIndex === 3
                      ? 'YouTube Music'
                      : stackIndex === 4
                        ? 'Samsung Notes Checklist'
                        : 'Calls, SMS & Clipboard'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {stackIndex === 2 && (
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => handlePowerAction('open-device-care')}
                  title="Run 7-point Device Care Health Check and Auto-Repair"
                >
                  <ShieldCheck size={10} /> {effectiveDeviceHealth.score} · Repair
                </button>
              )}
              <button
                type="button"
                className="oneui-icon-hit"
                style={{ minWidth: 28, minHeight: 28 }}
                onClick={() => step(-1)}
                aria-label="Previous widget"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="oneui-icon-hit"
                style={{ minWidth: 28, minHeight: 28 }}
                onClick={() => step(1)}
                aria-label="Next widget"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {stackIndex === 1 && (
            <div className="oneui-atomic-row">
              <button
                type="button"
                className={`oneui-atomic-pill ${torchOn ? 'is-on' : ''}`}
                onClick={() => triggerSystem('toggle-torch')}
              >
                <Flashlight size={16} />
                <span>Torch</span>
              </button>
              <button
                type="button"
                className={`oneui-atomic-pill ${ringerMode !== 'normal' ? 'is-on' : ''}`}
                onClick={() => triggerSystem('cycle-ringer')}
              >
                {ringerMode === 'silent' ? <BellOff size={16} /> : <Bell size={16} />}
                <span>{ringerMode === 'normal' ? 'Sound' : ringerMode === 'vibrate' ? 'Vibe' : 'Mute'}</span>
              </button>
              <button
                type="button"
                className={`oneui-atomic-pill ${awakeOn ? 'is-on' : ''}`}
                onClick={() => triggerSystem('toggle-awake')}
              >
                <Sun size={16} />
                <span>Awake</span>
              </button>
              <button
                type="button"
                className={`oneui-atomic-pill ${timerSec > 0 ? 'is-on' : ''}`}
                onClick={() => {
                  hapticSwitch();
                  setTimerSec((s) => (s > 0 ? 0 : 300));
                }}
              >
                <Timer size={16} />
                <span>{timerSec > 0 ? formatTimer(timerSec) : '5m'}</span>
              </button>
            </div>
          )}

          {stackIndex === 2 && (
            <div className="oneui-rings-row">
              <button
                type="button"
                className="oneui-ring-item"
                onClick={() => triggerSystem('battery-settings')}
              >
                <span
                  className="oneui-ring"
                  style={
                    {
                      '--pct': batteryPct,
                      '--ring-color': batteryPct <= 20 ? 'var(--oneui-red)' : 'var(--oneui-green)',
                    } as CSSProperties
                  }
                >
                  <span className="oneui-ring-inner">{batteryPct}%</span>
                </span>
                <span className="oneui-ring-label">{isCharging ? 'Charging' : 'Battery'}</span>
              </button>

              <button
                type="button"
                className="oneui-ring-item"
                onClick={() => handlePowerAction('open-device-care')}
              >
                <span
                  className="oneui-ring"
                  style={{ '--pct': memPct, '--ring-color': 'var(--oneui-blue-active)' } as CSSProperties}
                >
                  <span className="oneui-ring-inner">{memPct}%</span>
                </span>
                <span className="oneui-ring-label">Memory</span>
              </button>

              <button
                type="button"
                className="oneui-ring-item"
                onClick={() => handlePowerAction('open-device-care')}
              >
                <span
                  className="oneui-ring"
                  style={{ '--pct': storagePct, '--ring-color': 'var(--oneui-amber)' } as CSSProperties}
                >
                  <span className="oneui-ring-inner">{storagePct}%</span>
                </span>
                <span className="oneui-ring-label">Storage</span>
              </button>
            </div>
          )}

          {stackIndex === 3 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <button
                type="button"
                onClick={() => triggerSystem('music-ytmusic')}
                style={{
                  minWidth: 0,
                  flex: 1,
                  border: 0,
                  background: 'transparent',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                }}
                aria-label="Open YouTube Music"
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: 'linear-gradient(145deg, #ff1e3c, #b91c1c)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Music size={17} color="#ffffff" />
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {notifications.nowPlaying?.title || localStation?.title || 'YouTube Music'}
                  </span>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--oneui-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {notifications.nowPlaying?.artist ||
                      (isMediaPlaying ? localStation?.artist || 'YouTube Music · Playing' : 'Tap Play to open YouTube Music')}
                  </span>
                </span>
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('media-prev')} aria-label="Previous">
                  <SkipBack size={18} />
                </button>
                <button
                  type="button"
                  className="oneui-icon-hit"
                  style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                  onClick={toggleYouTubeMusicPlay}
                  aria-label={isMediaPlaying ? 'Pause music' : 'Play YouTube Music'}
                >
                  {isMediaPlaying ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('media-next')} aria-label="Next">
                  <SkipForward size={18} />
                </button>
              </div>
            </div>
          )}

          {stackIndex === 4 && (
            <div className="oneui-check-list">
              {checklist.slice(0, 2).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`oneui-check-row ${item.done ? 'is-done' : ''}`}
                  onClick={() => {
                    hapticTick();
                    setChecklist((prev) =>
                      prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c))
                    );
                  }}
                >
                  <span className="oneui-check-box">{item.done && <Check size={12} color="#ffffff" />}</span>
                  <span>{item.text}</span>
                </button>
              ))}
              <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                <label htmlFor="oneui-new-task" className="oneui-sr-only">
                  Add checklist item
                </label>
                <input
                  id="oneui-new-task"
                  type="text"
                  placeholder="Add reminder..."
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newTask.trim()) {
                      setChecklist((prev) => [
                        { id: `c-${Date.now()}`, text: newTask.trim(), done: false },
                        ...prev,
                      ]);
                      setNewTask('');
                    }
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 30,
                    borderRadius: 10,
                    border: '1px solid var(--oneui-border)',
                    backgroundColor: 'rgba(0,0,0,0.22)',
                    padding: '0 10px',
                    fontSize: 13,
                  }}
                />
                <button
                  type="button"
                  className="oneui-icon-hit"
                  style={{ minWidth: 30, minHeight: 30 }}
                  aria-label="Voice dictate reminder"
                  onClick={() => triggerSystem('voice-memo')}
                >
                  <Mic size={14} color="var(--oneui-blue-active)" />
                </button>
                <button
                  type="button"
                  className="oneui-icon-hit"
                  style={{ minWidth: 30, minHeight: 30 }}
                  aria-label="Add reminder"
                  onClick={() => {
                    if (!newTask.trim()) return;
                    setChecklist((prev) => [
                      { id: `c-${Date.now()}`, text: newTask.trim(), done: false },
                      ...prev,
                    ]);
                    setNewTask('');
                  }}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}

          {stackIndex === 5 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {comms.calls.length === 0 && comms.messages.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--oneui-text-secondary)' }}>
                    {comms.hasCallPermission || comms.hasSmsPermission
                      ? 'No recent calls or SMS'
                      : 'Connect Calls & SMS for 1-tap reply'}
                  </span>
                  {!comms.hasCallPermission && (
                    <button
                      type="button"
                      className="oneui-preview-chip"
                      onClick={() => triggerSystem('request-comms-perms')}
                    >
                      Grant
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {comms.calls.slice(0, 1).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="oneui-cal-event"
                      onClick={() => triggerSystem('dial-number', c.number)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        {c.direction === 'missed' ? (
                          <PhoneMissed size={13} color="var(--oneui-red)" />
                        ) : (
                          <PhoneIncoming size={13} color="var(--oneui-green)" />
                        )}
                        <span style={{ fontSize: 12, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {c.name}
                        </span>
                      </span>
                      <span style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)' }}>{c.time}</span>
                    </button>
                  ))}
                  {comms.messages.slice(0, 1).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="oneui-cal-event"
                      onClick={() => triggerSystem('sms-number', m.address)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <MessageSquare size={13} color="var(--oneui-blue-active)" />
                        <span style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.sender}: {m.preview}
                        </span>
                      </span>
                    </button>
                  ))}
                </>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--oneui-text-secondary)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <Clipboard size={12} />
                  <span>{clipboardText || 'Clipboard ready'}</span>
                </span>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => triggerSystem('clipboard-sync')}
                >
                  <Copy size={11} /> Sync
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        <div className="oneui-stack-dots" role="tablist" aria-label="Smart Widget pages">
          {['Weather', 'Atomic', 'Device Care', 'Media', 'Checklist', 'Comms'].map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={stackIndex === idx}
              aria-label={label}
              className={`oneui-stack-dot ${stackIndex === idx ? 'is-active' : ''}`}
              onClick={() => {
                hapticTick();
                setStackIndex(idx);
              }}
            />
          ))}
        </div>
      </section>
    );
  };

  const executeWebSearch = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    hapticTick();
    if (isNativeHost()) {
      triggerSystem('google-search', q);
    } else {
      window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
      showToast(`Google Search: ${q}`);
    }
    setSearchQuery('');
  };

  const liveSearchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const seen = new Set<string>();
    const results: Array<{ id: string; name: string; sub: string; app?: StartMenuApp; onPick: () => void }> = [];

    // Shield protected Finance & Social apps from leaking into search results
    const matchesFinance =
      FINANCE_NAME_RE.test(q) ||
      FINANCE_BANKING_APPS.some((f) => f.name.toLowerCase().includes(q)) ||
      FINANCE_INVEST_APPS.some((f) => f.name.toLowerCase().includes(q)) ||
      protectedFinanceInstalled.some((a) => a.name.toLowerCase().includes(q));
    if (matchesFinance) {
      results.push({
        id: 'sr-vault-finance',
        name: 'Finance Vault (Fingerprint Locked)',
        sub: 'Protected banking & investing apps — tap to scan fingerprint',
        onPick: () => {
          setSearchQuery('');
          scrollPagerTo(unfoldedPagerRef, 10, setUnfoldedPage, unfoldedPage);
        },
      });
    }

    const matchesSocial =
      SOCIAL_NAME_RE.test(q) ||
      SOCIAL_VAULT_APPS.some((s) => s.name.toLowerCase().includes(q)) ||
      protectedSocialInstalled.some((a) => a.name.toLowerCase().includes(q));
    if (matchesSocial) {
      results.push({
        id: 'sr-vault-social',
        name: 'Social Media Vault (Fingerprint Locked)',
        sub: 'Protected social apps — tap to scan fingerprint',
        onPick: () => {
          setSearchQuery('');
          scrollPagerTo(unfoldedPagerRef, 11, setUnfoldedPage, unfoldedPage);
        },
      });
    }

    const matchesShopping =
      SHOPPING_NAME_RE.test(q) ||
      SHOPPING_MAJOR_APPS.some((s) => s.name.toLowerCase().includes(q)) ||
      SHOPPING_DEALS_APPS.some((s) => s.name.toLowerCase().includes(q)) ||
      protectedShoppingInstalled.some((a) => a.name.toLowerCase().includes(q));
    if (matchesShopping) {
      results.push({
        id: 'sr-vault-shopping',
        name: 'Shopping Vault (Fingerprint Locked)',
        sub: 'Protected shopping apps — tap to scan fingerprint',
        onPick: () => {
          setSearchQuery('');
          scrollPagerTo(unfoldedPagerRef, 12, setUnfoldedPage, unfoldedPage);
        },
      });
    }

    for (const app of [...FREQUENT_PERSONAL_APPS, ...MY_CUSTOM_APKS, ...UTILITY_APPS, ...publicAppsList]) {
      const key = app.path.toLowerCase();
      if (seen.has(key)) continue;
      if (app.name.toLowerCase().includes(q) || (app.category || '').toLowerCase().includes(q)) {
        seen.add(key);
        results.push({
          id: `sr-app-${app.id}`,
          name: app.name,
          sub: app.category || 'App',
          app,
          onPick: () => {
            setSearchQuery('');
            if (app.id === 'apk-tvremotes' || app.id === 'u-tvremotes') {
              triggerSystem('magic-remote');
            } else {
              launchApp(app);
            }
          },
        });
      }
      if (results.length >= 6) break;
    }

    if (results.length < 6) {
      for (const emu of EMULATORS) {
        if (emu.name.toLowerCase().includes(q) || emu.system.toLowerCase().includes(q)) {
          results.push({
            id: `sr-emu-${emu.id}`,
            name: emu.name,
            sub: `${emu.system} Emulator`,
            onPick: () => {
              setSearchQuery('');
              launchEmulator(emu);
            },
          });
        }
        if (results.length >= 6) break;
      }
    }

    if (results.length < 6) {
      for (const proj of MY_PROJECTS) {
        if (proj.name.toLowerCase().includes(q) || proj.category.toLowerCase().includes(q)) {
          results.push({
            id: `sr-proj-${proj.id}`,
            name: proj.name,
            sub: `${proj.category} Project`,
            onPick: () => {
              setSearchQuery('');
              launchApp({ id: proj.id, name: proj.name, path: proj.url, category: proj.category, iconUrl: null });
            },
          });
        }
        if (results.length >= 6) break;
      }
    }
    return results;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, publicAppsList, protectedFinanceInstalled, protectedSocialInstalled, unfoldedPage]);

  const renderGoogleBar = () => (
    <div className="oneui-search-wrap">
      <form
        className="oneui-google-bar"
        onSubmit={(e) => {
          e.preventDefault();
          executeWebSearch(searchQuery);
        }}
      >
        <button
          type="submit"
          className="oneui-g-logo-btn"
          aria-label="Search Google"
          title="Search Google"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
        </button>
        <label htmlFor="oneui-google-search" className="oneui-sr-only">
          Search Google or apps
        </label>
        <input
          id="oneui-google-search"
          className="oneui-google-input"
          type="search"
          enterKeyHint="search"
          placeholder="Search Google or apps..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery.trim().length > 0 ? (
          <button
            type="button"
            className="oneui-icon-hit"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        ) : (
          <button
            type="button"
            className="oneui-icon-hit"
            onClick={() => triggerSystem('voice-assistant')}
            aria-label="Google voice search"
          >
            <Mic size={17} color="#4285F4" />
          </button>
        )}
        <button
          type="button"
          className="oneui-icon-hit"
          onClick={() => (searchQuery.trim() ? executeWebSearch(searchQuery) : triggerSystem('camera-lens'))}
          aria-label={searchQuery.trim() ? 'Search Google' : 'Google Lens'}
        >
          {searchQuery.trim() ? <Search size={17} color="#4285F4" /> : <Camera size={17} color="#34A853" />}
        </button>
      </form>

      {searchQuery.trim().length > 0 && (
        <div className="oneui-search-results" role="listbox" aria-label="Search results">
          {liveSearchMatches.map((hit) => {
            const visual = visualForApp(hit.name);
            const hitIcon = hit.app ? resolveRealIcon(hit.app) : null;
            return (
              <button
                key={hit.id}
                type="button"
                className="oneui-search-row"
                onClick={hit.onPick}
              >
                <span className={`oneui-squircle is-taskbar ${hitIcon ? 'has-real-icon' : ''}`} style={{ width: 28, height: 28, borderRadius: 8, ...(hitIcon ? { background: 'transparent' } : { background: visual.bg }) }}>
                  {hitIcon && iconPack === 'oneui7' ? (
                    <img src={hitIcon} alt="" width={28} height={28} className="oneui-real-icon-img" onError={() => markIconFailed(hitIcon)} />
                  ) : (
                    renderGlyph(visual, 14, iconPack)
                  )}
                </span>
                <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {hit.name}
                  </span>
                  <span style={{ display: 'block', fontSize: 10.5, opacity: 0.68 }}>{hit.sub}</span>
                </span>
                <ChevronRight size={14} opacity={0.5} />
              </button>
            );
          })}
          <button
            type="button"
            className="oneui-search-row is-web"
            onClick={() => executeWebSearch(searchQuery)}
          >
            <Search size={14} />
            <span style={{ flex: 1, textAlign: 'left', fontSize: 12, fontWeight: 600 }}>
              Search Google for &ldquo;{searchQuery.trim()}&rdquo;
            </span>
          </button>
        </div>
      )}
    </div>
  );

  const niagaraFavorites = useMemo(() => {
    if (customFavPaths.length > 0) {
      const map = new Map<string, StartMenuApp>();
      for (const a of [...FREQUENT_PERSONAL_APPS, ...MY_CUSTOM_APKS, ...UTILITY_APPS]) {
        map.set(a.path, enrichWithInstalled(a));
      }
      for (const a of publicAppsList) {
        map.set(a.path, a);
      }
      const resolved = customFavPaths
        .map((p) => map.get(p))
        .filter((a): a is StartMenuApp => Boolean(a));
      if (resolved.length > 0) return resolved;
    }
    return [
      ...FREQUENT_PERSONAL_APPS.map(enrichWithInstalled),
      enrichWithInstalled(MY_CUSTOM_APKS[0]), // TV Remotes
      findApp('youtube', 10),
      findApp('chrome', 2),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicAppsList, customFavPaths, installedIconIndex, failedIcons]);

  const allSplitPairs: CustomSplitPair[] = useMemo(
    () => [...customPairs, ...FOLD_SPLIT_PAIRS],
    [customPairs]
  );

  const niagaraVisibleApps = useMemo(() => {
    if (activeLetter === '★') return niagaraFavorites;
    return [...publicAppsList]
      .filter((a) => a.name.trim().toUpperCase().startsWith(activeLetter))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeLetter, publicAppsList, niagaraFavorites]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>(['★']);
    for (const app of publicAppsList) {
      const ch = app.name.trim().charAt(0).toUpperCase();
      if (ch >= 'A' && ch <= 'Z') set.add(ch);
    }
    return ALPHA_KEYS.filter((k) => set.has(k));
  }, [publicAppsList]);

  const selectLetter = (letter: string) => {
    hapticTick();
    setActiveLetter(letter);
    setScrubBubble(letter);
    if (scrubTimer.current) window.clearTimeout(scrubTimer.current);
    scrubTimer.current = window.setTimeout(() => setScrubBubble(null), 700);
  };

  const scrollPagerTo = (
    ref: { current: HTMLDivElement | null },
    page: number,
    setter: (p: number) => void,
    fromPage?: number
  ) => {
    hapticTick();
    setter(page);
    const el = ref.current;
    if (el && el.clientWidth > 0) {
      const targetLeft = page * el.clientWidth;
      const currentIdx = fromPage ?? Math.round(el.scrollLeft / el.clientWidth);
      const isLongJump = Math.abs(page - currentIdx) > 1;
      programmaticJumpUntilRef.current = Date.now() + (isLongJump ? 260 : 480);
      if (isLongJump) {
        const prevSnap = el.style.scrollSnapType;
        const prevBehav = el.style.scrollBehavior;
        el.style.scrollSnapType = 'none';
        el.style.scrollBehavior = 'auto';
        el.scrollLeft = targetLeft;
        requestAnimationFrame(() => {
          el.scrollLeft = targetLeft;
          el.style.scrollSnapType = prevSnap;
          el.style.scrollBehavior = prevBehav;
        });
      } else {
        el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }
    }
  };

  const syncPagerPage = (
    el: HTMLDivElement,
    current: number,
    maxPage: number,
    setter: (p: number) => void
  ) => {
    if (el.clientWidth <= 0) return;
    if (Date.now() < programmaticJumpUntilRef.current) return;
    const idx = Math.max(0, Math.min(maxPage, Math.round(el.scrollLeft / el.clientWidth)));
    if (idx !== current) setter(idx);
  };

  const usesUnifiedSpreads =
    effectivePosture === 'unfolded' || (effectivePosture === 'cover' && coverStyle === 'spreads');
  const activeSpriteScene =
    usesUnifiedSpreads && unfoldedPage === 3
      ? 'mariokart'
      : usesUnifiedSpreads && unfoldedPage === 5
        ? 'sports'
        : usesUnifiedSpreads && unfoldedPage === 6
          ? 'fight-mario'
          : usesUnifiedSpreads && unfoldedPage === 8
            ? 'clash'
            : usesUnifiedSpreads && unfoldedPage === 9
              ? 'travel'
              : usesUnifiedSpreads && unfoldedPage === 10
                ? 'finance'
                : usesUnifiedSpreads && unfoldedPage === 11
                  ? 'fight-axem'
                  : usesUnifiedSpreads && unfoldedPage === 12
                    ? 'fight-clash'
                    : usesUnifiedSpreads && (unfoldedPage === 1 || unfoldedPage === 2)
                      ? 'none'
                      : 'classic';

  return (
    <div
      className="oneui-root"
      data-posture={effectivePosture}
      data-wallpaper={effectiveWallpaper}
      data-icon-pack={iconPack}
      data-accent={accent}
      data-icon-shape={iconShape}
      data-icon-size={iconSize}
      data-focus-mode={focusMode}
      data-stealth={stealthMode ? '1' : '0'}
      style={{ '--oneui-widget-alpha': (glassOpacity / 100).toFixed(2) } as CSSProperties}
    >
      {activeMotionWallpaper && (
        <>
          <img
            className="oneui-motion-bg"
            src={activeMotionWallpaper.url}
            alt=""
            aria-hidden="true"
          />
          <div className="oneui-motion-scrim" aria-hidden="true" />
        </>
      )}
      {retroMotionMode === 'all' && (
        <Retro2DMotionStage
          variant="overlay"
          scene={activeSpriteScene}
          audioActive={isMediaPlaying}
        />
      )}
      {/* 1. CLEAN CHAM CONTROL BAR (Zero duplicate Time/Battery — Samsung system status bar owns clock & battery) */}
      <header className="oneui-statusbar">
        <button
          type="button"
          className={`oneui-home-pill ${unfoldedPage === 0 ? 'is-home' : ''}`}
          onClick={goToHomeSpread}
          aria-label="Back to Home"
          title="Return to Spread 1 Home"
        >
          <Home size={13} strokeWidth={2.3} />
          <span>Home</span>
        </button>

        {/* OriginOS / HyperOS Live Super Island Pill + 2FA OTP Auto-Copy */}
        <button
          type="button"
          className={`oneui-island-pill ${liveOtp ? 'is-otp' : ''}`}
          onClick={() => {
            if (liveOtp) {
              copyLiveOtp();
              return;
            }
            hapticTick();
            setQuickPanelOpen(false);
            setIslandExpanded((v) => !v);
          }}
          aria-expanded={liveOtp ? undefined : islandExpanded}
          aria-label={liveOtp ? `Copy 2FA OTP ${liveOtp.code}` : 'Origin Super Island'}
        >
          <span
            className={`oneui-island-dot ${
              liveOtp ? 'is-green' : timerSec > 0 ? 'is-amber' : isMediaPlaying ? 'is-green' : ''
            }`}
          />
          <span className="oneui-island-text">
            {liveOtp
              ? `OTP ${liveOtp.code} · Copy`
              : timerSec > 0
                ? `Timer ${formatTimer(timerSec)}`
                : focusMode !== 'normal'
                  ? `${focusMode.toUpperCase()} MODE`
                  : notifications.nowPlaying
                    ? notifications.nowPlaying.title
                    : notifications.items.length > 0
                      ? `${notifications.items.length} alert${notifications.items.length > 1 ? 's' : ''}`
                      : `${weather.tempF}° ${weather.condition}`}
          </span>
        </button>

        <div className="oneui-status-right">
          {!isNativeHost() && (
            <button
              type="button"
              className="oneui-preview-chip"
              onClick={cyclePosture}
              aria-label="Cycle Z Fold 6 posture"
              title="Cycle Z Fold 6 posture preview"
            >
              <Smartphone size={11} />
              {postureMode === 'auto' ? effectivePosture : postureMode}
            </button>
          )}

          <button
            type="button"
            className={`oneui-status-btn${stealthMode ? ' is-stealth-on' : ''}`}
            onClick={() => toggleStealthShield()}
            aria-label={stealthMode ? 'Disable Stealth Privacy Shield' : 'Enable Stealth Privacy Shield'}
            title="Anti-Peep Stealth Shield (blurs previews & seals vaults)"
          >
            {stealthMode ? <EyeOff size={14} strokeWidth={2.2} /> : <Shield size={14} strokeWidth={2.2} />}
          </button>

          <button
            type="button"
            className="oneui-status-btn"
            onClick={() => {
              hapticTick();
              setQuickPanelOpen(false);
              setIslandExpanded(false);
              setGuideOpen(true);
            }}
            aria-label="Open Cham Feature Guide"
            title="Cham Guide · Feature Reminders & Shortcuts"
          >
            <HelpCircle size={14} strokeWidth={2.2} />
          </button>

          <button
            type="button"
            className="oneui-status-btn"
            onClick={() => {
              hapticTick();
              triggerSystem('settings');
            }}
            aria-label="Open Android Settings"
            title="Android Settings"
          >
            <Settings size={14} strokeWidth={2.2} />
          </button>

          <button
            type="button"
            className="oneui-preview-chip"
            onClick={() => {
              hapticTick();
              setIslandExpanded(false);
              setDrawerOpen(false);
              setContextApp(null);
              setQuickPanelOpen(true);
            }}
            aria-label="Open Quick Panel"
            title="Quick Panel & Controls"
          >
            <Bell size={11} />
            <span>Panel</span>
          </button>
        </div>
      </header>

      {stealthMode && (
        <div className="oneui-stealth-banner" role="status">
          <span className="oneui-stealth-banner-label">
            <EyeOff size={13} color="#fbbf24" />
            <span>Stealth Shield Active · Previews Blurred &amp; Vaults Locked</span>
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <button
              type="button"
              className="oneui-preview-chip"
              onClick={() => triggerSystem('open-privacy-sensors')}
            >
              Mic/Cam
            </button>
            <button
              type="button"
              className="oneui-preview-chip"
              onClick={() => triggerSystem('silence-ringer')}
            >
              Silence
            </button>
            <button
              type="button"
              className="oneui-preview-chip is-on-chip"
              onClick={() => toggleStealthShield(false)}
            >
              Reveal
            </button>
          </div>
        </div>
      )}

      {/* 2. MAIN POSTURE STAGE (One UI Vertical Swipe Gestures + Double-Tap Empty Space Lock) */}
      <main
        className="oneui-workspace"
        onDoubleClick={handleEmptyDoubleClick}
        onTouchStart={(e) => {
          if (drawerOpen || quickPanelOpen || contextApp || openFolder || pairBuilderOpen || emuModalOpen || islandExpanded) {
            swipeGestureStart.current = null;
            return;
          }
          const targetEl = e.target as HTMLElement | null;
          if (targetEl?.closest('input, textarea, select, [role="slider"]')) {
            swipeGestureStart.current = null;
            return;
          }
          const t = e.touches[0];
          if (!t) return;
          let scroller: HTMLElement | null = null;
          let cur: HTMLElement | null = targetEl;
          while (cur && cur !== e.currentTarget) {
            const ov = window.getComputedStyle(cur).overflowY;
            if ((ov === 'auto' || ov === 'scroll' || ov === 'overlay') && cur.scrollHeight > cur.clientHeight + 4) {
              scroller = cur;
              break;
            }
            cur = cur.parentElement;
          }
          swipeGestureStart.current = {
            x: t.clientX,
            y: t.clientY,
            scroller,
            startScrollTop: scroller ? scroller.scrollTop : 0,
            maxScrollTop: scroller ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : 0,
          };
        }}
        onTouchEnd={(e) => {
          const start = swipeGestureStart.current;
          swipeGestureStart.current = null;
          if (!start) return;
          const t = e.changedTouches[0];
          if (!t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          const endScrollTop = start.scroller ? start.scroller.scrollTop : 0;

          // If the page actually scrolled vertically, NEVER hijack the gesture into App Drawer or Quick Panel
          if (start.scroller && Math.abs(endScrollTop - start.startScrollTop) > 4) {
            return;
          }

          if (Math.abs(dy) > 76 && Math.abs(dy) > Math.abs(dx) * 1.5) {
            if (dy > 0) {
              // Pull down -> Quick Panel ONLY from top zone, non-scrollable stage, or already at top (scrollTop <= 2)
              const fromTopZone = start.y <= 92;
              const atTopEdge = !start.scroller || (start.startScrollTop <= 2 && endScrollTop <= 2);
              if (!fromTopZone && !atTopEdge) return;
              hapticTick();
              setIslandExpanded(false);
              if (isNativeHost() && start.x >= window.innerWidth * 0.5) {
                triggerSystem('samsung-quick-settings', 'from-swipe');
              } else {
                setQuickPanelOpen(true);
              }
            } else {
              // Swipe up -> All Apps Drawer ONLY from bottom gesture/dock zone, non-scrollable stage, or deliberate overscroll past bottom
              const fromBottomZone = start.y >= window.innerHeight - 132;
              const notScrollable = !start.scroller;
              const overscrollAtBottom =
                Boolean(start.scroller) &&
                start.startScrollTop >= start.maxScrollTop - 2 &&
                endScrollTop >= start.maxScrollTop - 2 &&
                dy < -110;
              if (!fromBottomZone && !notScrollable && !overscrollAtBottom) return;
              hapticTick();
              setIslandExpanded(false);
              setQuickPanelOpen(false);
              setDrawerOpen(true);
            }
          }
        }}
      >
        {/* ======================== COVER SCREEN (NIAGARA HYBRID OR ONE UI GRID) ======================== */}
        {effectivePosture === 'cover' && coverStyle === 'niagara' && (
          <>
            <div
              ref={coverPagerRef}
              className="oneui-pager"
              onScroll={(e) => syncPagerPage(e.currentTarget, coverPage, 1, setCoverPage)}
            >
              {/* Cover Slide 1: Niagara One-Handed Favorites + A-Z Rail */}
              <div className="oneui-pager-slide">
                <div className="oneui-niagara-shell">
                  <div className="oneui-niagara-main">
                    <header className="oneui-niagara-hero">
                      <h1 className="oneui-niagara-clock">{formatTime(now)}</h1>
                      <div className="oneui-niagara-meta">
                        <span>{formatDate(now)}</span>
                        <span>·</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          {renderWeatherIcon(weather.code, 16)}
                          <strong className="oneui-tabular" style={{ color: 'var(--oneui-text)', fontWeight: 500 }}>
                            {weather.tempF}°
                          </strong>
                          <span>{weather.condition}</span>
                        </span>
                      </div>
                      {notifications.nowPlaying && (
                        <button
                          type="button"
                          className="oneui-niagara-row"
                          style={{ minHeight: 40, padding: '4px 0', gap: 8 }}
                          onClick={() => triggerSystem('media-play-pause')}
                        >
                          <Music size={15} color="var(--oneui-blue-active)" />
                          <span className="oneui-niagara-app-sub" style={{ color: 'var(--oneui-text)' }}>
                            {notifications.nowPlaying.title} — {notifications.nowPlaying.artist}
                          </span>
                        </button>
                      )}
                    </header>

                    <div className="oneui-niagara-list" role="list" aria-label="One-handed apps">
                      <div className="oneui-niagara-section">
                        <span>{activeLetter === '★' ? 'Favorites' : `Apps — ${activeLetter}`}</span>
                        {activeLetter !== '★' && (
                          <button
                            type="button"
                            className="oneui-preview-chip"
                            onClick={() => setActiveLetter('★')}
                          >
                            Back to ★
                          </button>
                        )}
                      </div>

                      {niagaraVisibleApps.map((app) => {
                        const visual = visualForApp(app.name);
                        const badge = badgeFor(app);
                        const useNativeImg = Boolean(app.iconUrl) && iconPack === 'oneui7';
                        const pkg = app.path.replace(/^android-app:\/\//, '');
                        const liveNote = notifications.items.find((n) => n.packageName === pkg);
                        return (
                          <button
                            key={app.id}
                            type="button"
                            role="listitem"
                            className="oneui-niagara-row"
                            onClick={() => launchApp(app)}
                          >
                            <span
                              className="oneui-squircle is-taskbar"
                              style={{
                                ...(useNativeImg ? {} : { background: visual.bg }),
                                ['--linex-color' as string]: visual.accent,
                              }}
                            >
                              {useNativeImg && app.iconUrl ? (
                                <img src={app.iconUrl} alt="" width={40} height={40} loading="lazy" />
                              ) : (
                                renderGlyph(visual, 20, iconPack)
                              )}
                            </span>
                            <span className="oneui-niagara-row-text">
                              <span className="oneui-niagara-app-name">{app.name}</span>
                              {liveNote && (
                                <span className="oneui-niagara-app-sub">
                                  {liveNote.title || liveNote.text}
                                </span>
                              )}
                            </span>
                            {badge > 0 && <span className="oneui-niagara-badge">{badge}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right-Edge A-Z Thumb Scrubber */}
                  <nav className="oneui-alpha-rail" aria-label="Alphabet index">
                    {availableLetters.map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        className={`oneui-alpha-btn ${activeLetter === letter ? 'is-active' : ''}`}
                        onClick={() => selectLetter(letter)}
                        aria-label={letter === '★' ? 'Favorites' : `Apps starting with ${letter}`}
                      >
                        {letter}
                      </button>
                    ))}
                  </nav>

                  {scrubBubble && (
                    <div className="oneui-alpha-bubble" aria-hidden="true">
                      {scrubBubble}
                    </div>
                  )}
                </div>
              </div>

              {/* Cover Slide 2: Swipeable Widgets & Remotes */}
              <div className="oneui-pager-slide">
                <div className="oneui-cover-stage" style={{ justifyContent: 'flex-start' }}>
                  {renderSmartWidgetStack()}
                  <div className="oneui-calendar-card">
                    <div className="oneui-widget-head">
                      <span className="oneui-widget-eyebrow">
                        {now.toLocaleDateString([], { month: 'long', year: 'numeric' })}
                      </span>
                      <button type="button" className="oneui-preview-chip" onClick={() => triggerSystem('calendar')}>
                        Calendar
                      </button>
                    </div>
                    <div className="oneui-week-grid">
                      {weekDays.map((d) => (
                        <div key={d.key} className={`oneui-day-cell ${d.isToday ? 'is-today' : ''}`}>
                          <span>{d.label}</span>
                          <span className="oneui-day-num">{d.num}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="oneui-grid-4">
                    {MY_CUSTOM_APKS.slice(0, 4).map((apk) => renderAppIcon(apk))}
                  </div>
                  <div className="oneui-action-grid-2">
                    <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('magic-remote')}>
                      <Tv size={20} color="var(--oneui-blue-active)" />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>LG TV Remote</span>
                    </button>
                    <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('bt-mouse')}>
                      <MousePointer2 size={20} color="var(--oneui-blue-active)" />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>BT Trackpad</span>
                    </button>
                    <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('nest-camera')}>
                      <Camera size={20} color="var(--oneui-amber)" />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>Nest Doorbell</span>
                    </button>
                    <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('camera-burst-10')}>
                      <Camera size={20} color="var(--oneui-green)" />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>10x Burst</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="oneui-page-dots" aria-label="Cover screen pages">
              <button
                type="button"
                className={`oneui-page-dot-btn ${coverPage === 0 ? 'is-active' : ''}`}
                onClick={() => scrollPagerTo(coverPagerRef, 0, setCoverPage)}
                aria-label="Cover page 1"
              >
                <Home size={12} />
              </button>
              <button
                type="button"
                className={`oneui-page-dot-btn ${coverPage === 1 ? 'is-active' : ''}`}
                onClick={() => scrollPagerTo(coverPagerRef, 1, setCoverPage)}
                aria-label="Cover page 2 widgets"
              >
                <span className="oneui-circle-dot" />
              </button>
            </div>
          </>
        )}

        {/* ======================== UNIFIED 12-SPREAD STAGE (UNFOLDED DUAL-PAGE & SINGLE-SCREEN COVER) ======================== */}
        {usesUnifiedSpreads && (
          <>
            <div
              ref={unfoldedPagerRef}
              className="oneui-pager"
              onScroll={(e) => syncPagerPage(e.currentTarget, unfoldedPage, 12, setUnfoldedPage)}
            >
              {/* SPREAD 1: HOME (#21 Field Notes Kraft & Graph — Clean & Breathable) */}
              <div className="oneui-pager-slide">
                <div className={`oneui-unfolded-stage ${focusMode === 'night' || activeMotionWallpaper ? '' : 'oneui-spread-fieldnotes'}`}>
                  <section className="oneui-page" aria-label="Spread 1 left page">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                      {renderGoogleBar()}
                      {renderSmartWidgetStack()}
                    </div>

                    {/* Editable Personal Favorites / Most Used Apps */}
                    <div className="oneui-favs-card" aria-label="My Favorite Apps">
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow">MY FAVORITES · MOST USED</span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          onClick={() => {
                            hapticTick();
                            setEditingFavorites(true);
                            setDrawerOpen(true);
                          }}
                        >
                          <Plus size={10} /> Add Apps
                        </button>
                      </div>
                      <div className="oneui-favs-grid">
                        {niagaraFavorites.slice(0, 8).map((app) => renderAppIcon(app))}
                      </div>
                    </div>

                    <div className="oneui-grid-4">
                      {renderFolderIcon(googleFolder)}
                      {renderFolderIcon(samsungFolder)}
                      {renderFolderIcon(utilitiesFolder)}
                      <div className="oneui-icon-slot">
                        <button
                          type="button"
                          className="oneui-icon-btn"
                          onClick={() => {
                            hapticTick();
                            setGifFolderOpen(true);
                          }}
                          aria-label={`Cham GIFs folder (${allChamGifs.length} GIFs)`}
                        >
                          <span className="oneui-folder-squircle oneui-gif-folder-squircle">
                            {allChamGifs.length > 0 ? (
                              <span className="oneui-gif-folder-mosaic">
                                {allChamGifs.slice(0, 4).map((g) => (
                                  <img key={g.id} src={g.url} alt="" width={24} height={24} className="oneui-gif-mosaic-img" />
                                ))}
                              </span>
                            ) : (
                              <span className="oneui-gif-folder-empty-glyph">
                                <Film size={22} color="#e6d5b8" strokeWidth={1.9} />
                                <span>GIF</span>
                              </span>
                            )}
                            {allChamGifs.length > 0 && (
                              <span className="oneui-badge" aria-hidden="true">
                                {allChamGifs.length}
                              </span>
                            )}
                          </span>
                          {!hideLabels && <span className="oneui-app-name">Cham GIFs</span>}
                        </button>
                      </div>
                    </div>
                  </section>

                  <div aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 1 right page">
                    {/* Hideable Google Photos Slideshow (Auto-EXIF Upright Cloud Album & Google Photos Picker) */}
                    <input
                      ref={photoFileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleHomePhotoFilePick}
                      className="oneui-sr-only"
                      aria-label="Pick photos for Google Photos Slideshow"
                    />
                    {(() => {
                      const gPhotosIcon = resolveRealIcon({
                        name: 'Photos',
                        pkg: 'com.google.android.apps.photos',
                        url: 'https://photos.google.com',
                      });
                      if (homePhotosHidden) {
                        return (
                          <div className="oneui-photo-hidden-strip">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 11.5, fontWeight: 600 }}>
                              {gPhotosIcon ? (
                                <img
                                  src={gPhotosIcon}
                                  alt=""
                                  width={15}
                                  height={15}
                                  className="oneui-photo-brand-icon"
                                  onError={() => markIconFailed(gPhotosIcon)}
                                />
                              ) : (
                                <ImageIcon size={13} color="var(--oneui-blue-active)" />
                              )}
                              Google Photos hidden
                            </span>
                            <button
                              type="button"
                              className="oneui-preview-chip"
                              onClick={() => {
                                hapticTick();
                                setHomePhotosHidden(false);
                              }}
                            >
                              Show
                            </button>
                          </div>
                        );
                      }
                      const activePhoto =
                        allHomePhotos.length > 0
                          ? allHomePhotos[photoSlideIndex % allHomePhotos.length]
                          : null;
                      const rotDeg = activePhoto ? photoRotations[activePhoto.id] || 0 : 0;
                      return (
                        <div className="oneui-photo-frame-card" aria-label="Google Photos Slideshow">
                          <div className="oneui-photo-frame-head">
                            <span className="oneui-photo-frame-title">
                              {gPhotosIcon ? (
                                <img
                                  src={gPhotosIcon}
                                  alt=""
                                  width={15}
                                  height={15}
                                  className="oneui-photo-brand-icon"
                                  onError={() => markIconFailed(gPhotosIcon)}
                                />
                              ) : (
                                <ImageIcon size={12} color="var(--oneui-blue-active)" />
                              )}
                              <span>Google Photos</span>
                              {allHomePhotos.length > 0 && (
                                <span className="oneui-photo-count oneui-tabular">
                                  {(photoSlideIndex % allHomePhotos.length) + 1}/{allHomePhotos.length}
                                </span>
                              )}
                            </span>
                            <div className="oneui-photo-head-actions">
                              {activePhoto && (
                                <button
                                  type="button"
                                  className="oneui-preview-chip"
                                  onClick={() => {
                                    hapticTick();
                                    setPhotoFitMode((prev) => {
                                      const next = prev === 'auto' ? 'cover' : prev === 'cover' ? 'contain' : 'auto';
                                      try {
                                        localStorage.setItem('cham.fold.photoScaleV2', next);
                                      } catch {
                                        // ignore
                                      }
                                      showToast(
                                        next === 'auto'
                                          ? 'Auto: 2-Up Full Fill on Cover · Full Frame Unfolded'
                                          : next === 'cover'
                                            ? 'Fill: Full-window edge-to-edge'
                                            : 'Fit: Single uncropped photo'
                                      );
                                      return next;
                                    });
                                  }}
                                  aria-label={`Photo scale mode: ${photoFitMode}`}
                                  title="Cycle photo scaling: Auto (zero black bars), Fill (edge-to-edge), Fit (uncropped)"
                                >
                                  {photoFitMode === 'contain' ? <Minimize2 size={10} /> : <Maximize2 size={10} />}
                                  {photoFitMode === 'auto' ? 'Auto' : photoFitMode === 'cover' ? 'Fill' : 'Fit'}
                                </button>
                              )}
                              {allHomePhotos.length > 1 && (
                                <button
                                  type="button"
                                  className="oneui-photo-mini-btn"
                                  onClick={() => {
                                    hapticTick();
                                    setPhotoSlidePaused((p) => !p);
                                  }}
                                  aria-label={photoSlidePaused ? 'Resume slideshow' : 'Pause slideshow'}
                                  title={photoSlidePaused ? 'Resume 24s rotation' : 'Pause rotation'}
                                >
                                  {photoSlidePaused ? <Play size={11} fill="currentColor" /> : <Pause size={11} />}
                                </button>
                              )}
                              {activePhoto && (
                                <button
                                  type="button"
                                  className="oneui-photo-mini-btn"
                                  onClick={() => handleRotateHomePhoto(activePhoto)}
                                  aria-label="Rotate photo 90 degrees"
                                  title="Rotate photo 90° upright"
                                >
                                  <RotateCw size={11} />
                                </button>
                              )}
                              {activePhoto && (
                                <button
                                  type="button"
                                  className="oneui-photo-mini-btn"
                                  onClick={() => handleDeleteHomePhoto(activePhoto)}
                                  aria-label="Remove current photo"
                                  title="Remove photo from slideshow"
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                              <button
                                type="button"
                                className={`oneui-preview-chip${albumInputOpen || googleAlbumUrl ? ' is-active' : ''}`}
                                onClick={() => {
                                  hapticTick();
                                  setAlbumInputOpen((v) => !v);
                                }}
                                title="Link a shared Google Photos album URL"
                              >
                                <Link2 size={10} /> Album
                              </button>
                              <button
                                type="button"
                                className="oneui-preview-chip"
                                onClick={handleAddHomePhotos}
                                title="Pick photos directly from Google Photos cloud library"
                              >
                                <Plus size={10} /> Photos
                              </button>
                              <button
                                type="button"
                                className="oneui-photo-mini-btn"
                                onClick={() => {
                                  hapticTick();
                                  setHomePhotosHidden(true);
                                }}
                                aria-label="Hide Google Photos Slideshow"
                                title="Hide Google Photos Slideshow"
                              >
                                <X size={11} />
                              </button>
                            </div>
                          </div>

                          {albumInputOpen && (
                            <div className="oneui-photo-album-bar">
                              <div className="oneui-photo-album-row">
                                <input
                                  type="url"
                                  className="oneui-photo-album-input"
                                  value={albumDraftUrl}
                                  onChange={(e) => setAlbumDraftUrl(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSyncGoogleAlbum();
                                    }
                                  }}
                                  placeholder="https://photos.app.goo.gl/..."
                                  aria-label="Google Photos shared album link"
                                />
                                <button
                                  type="button"
                                  className="oneui-photo-album-submit"
                                  onClick={handleSyncGoogleAlbum}
                                >
                                  Sync
                                </button>
                                {googleAlbumUrl && (
                                  <button
                                    type="button"
                                    className="oneui-preview-chip"
                                    onClick={handleUnlinkGoogleAlbum}
                                  >
                                    Unlink
                                  </button>
                                )}
                              </div>
                              <div className="oneui-photo-album-hint">
                                In Google Photos: open an album → Share → Create link → paste here (auto-upright).
                              </div>
                            </div>
                          )}

                          {activePhoto ? (() => {
                            const isCoverPosture = effectivePosture === 'cover';
                            const showCoverDiptych =
                              isCoverPosture && photoFitMode === 'auto' && allHomePhotos.length >= 2;
                            const nextPhoto =
                              allHomePhotos.length >= 2
                                ? allHomePhotos[(photoSlideIndex + 1) % allHomePhotos.length]
                                : null;
                            const useFullCoverFill =
                              photoFitMode === 'cover' || (isCoverPosture && photoFitMode === 'auto');
                            const nextRotDeg = nextPhoto ? photoRotations[nextPhoto.id] || 0 : 0;
                            return (
                              <>
                                {showCoverDiptych && nextPhoto ? (
                                  <div className="oneui-photo-stage is-diptych-stage">
                                    <div className="oneui-photo-diptych">
                                      <div className="oneui-photo-diptych-cell">
                                        <img
                                          key={`dip-a-${activePhoto.id}-${activePhoto.url}`}
                                          src={activePhoto.url}
                                          alt={activePhoto.name}
                                          width={200}
                                          height={160}
                                          referrerPolicy="no-referrer"
                                          className="oneui-photo-stage-img is-fill"
                                          style={rotDeg ? { transform: `rotate(${rotDeg}deg)` } : undefined}
                                          onClick={() => stepHomePhoto(1)}
                                        />
                                      </div>
                                      <div className="oneui-photo-diptych-cell">
                                        <img
                                          key={`dip-b-${nextPhoto.id}-${nextPhoto.url}`}
                                          src={nextPhoto.url}
                                          alt={nextPhoto.name}
                                          width={200}
                                          height={160}
                                          referrerPolicy="no-referrer"
                                          className="oneui-photo-stage-img is-fill"
                                          style={nextRotDeg ? { transform: `rotate(${nextRotDeg}deg)` } : undefined}
                                          onClick={() => stepHomePhoto(1)}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className={`oneui-photo-stage ${useFullCoverFill ? 'is-fill-stage' : 'is-fit-stage'}`}>
                                    {!useFullCoverFill && (
                                      <>
                                        <img
                                          key={`ambient-${activePhoto.id}-${activePhoto.url}`}
                                          src={activePhoto.url}
                                          alt=""
                                          width={400}
                                          height={300}
                                          referrerPolicy="no-referrer"
                                          className="oneui-photo-stage-ambient"
                                          aria-hidden="true"
                                        />
                                        <div className="oneui-photo-stage-matte" aria-hidden="true" />
                                      </>
                                    )}
                                    <img
                                      key={`${activePhoto.id}-${activePhoto.url}`}
                                      src={activePhoto.url}
                                      alt={activePhoto.name}
                                      width={400}
                                      height={300}
                                      referrerPolicy="no-referrer"
                                      className={`oneui-photo-stage-img ${useFullCoverFill ? 'is-fill' : 'is-fit'}`}
                                      style={
                                        rotDeg
                                          ? {
                                              transform:
                                                rotDeg % 180 === 90
                                                  ? `rotate(${rotDeg}deg) scale(0.76)`
                                                  : `rotate(${rotDeg}deg)`,
                                              objectFit: 'contain',
                                            }
                                          : undefined
                                      }
                                      onClick={() => stepHomePhoto(1)}
                                    />
                                  </div>
                                )}
                                <div className="oneui-photo-footer-bar">
                                  <div className="oneui-photo-caption-meta">
                                    <span className="oneui-photo-caption-name">
                                      {showCoverDiptych && nextPhoto
                                        ? `${activePhoto.name} · ${nextPhoto.name}`
                                        : activePhoto.name}
                                    </span>
                                    {!showCoverDiptych && activePhoto.dateLabel && (
                                      <span className="oneui-photo-caption-date">{activePhoto.dateLabel}</span>
                                    )}
                                  </div>
                                  <div className="oneui-photo-footer-right">
                                    <button
                                      type="button"
                                      className="oneui-preview-chip"
                                      onClick={() => triggerSystem('google-photos')}
                                      aria-label="Open Google Photos"
                                    >
                                      {gPhotosIcon ? (
                                        <img
                                          src={gPhotosIcon}
                                          alt=""
                                          width={12}
                                          height={12}
                                          className="oneui-photo-brand-icon"
                                          onError={() => markIconFailed(gPhotosIcon)}
                                        />
                                      ) : (
                                        <ImageIcon size={10} />
                                      )}
                                      Open
                                    </button>
                                    {allHomePhotos.length > 1 && (
                                      <div className="oneui-photo-nav">
                                        <button
                                          type="button"
                                          className="oneui-photo-nav-btn"
                                          onClick={() => stepHomePhoto(-1)}
                                          aria-label="Previous photo"
                                        >
                                          <ChevronLeft size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          className="oneui-photo-nav-btn"
                                          onClick={() => stepHomePhoto(1)}
                                          aria-label="Next photo"
                                        >
                                          <ChevronRight size={13} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </>
                            );
                          })() : (
                            <div className="oneui-photo-stage is-empty">
                              <img
                                src="./desk-textures/executive-study.jpg"
                                alt=""
                                width={400}
                                height={176}
                                className="oneui-photo-empty-bg"
                                aria-hidden="true"
                              />
                              <div className="oneui-photo-empty-scrim" aria-hidden="true" />
                              <div className="oneui-photo-empty-body">
                                <div className="oneui-photo-empty-title">Google Photos Slideshow</div>
                                <div className="oneui-photo-empty-sub">
                                  Link a Google Photos album or pick directly from Google Photos — auto-oriented upright
                                </div>
                                <div className="oneui-photo-empty-actions">
                                  <button
                                    type="button"
                                    className="oneui-photo-cta-primary"
                                    onClick={handleAddHomePhotos}
                                  >
                                    <Plus size={12} /> Google Photos
                                  </button>
                                  <button
                                    type="button"
                                    className="oneui-photo-cta-sec"
                                    onClick={() => {
                                      hapticTick();
                                      setAlbumInputOpen((v) => !v);
                                    }}
                                  >
                                    <Link2 size={11} /> Link Album
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Dual & Tri-Screen Z Fold 6 Multi-Window Config */}
                    <div className="oneui-split-card" aria-label="Dual and Tri-Screen Split Config">
                      <div className="oneui-widget-head" style={{ flexWrap: 'wrap', gap: 6 }}>
                        <span className="oneui-widget-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Columns2 size={12} /> Dual &amp; Tri-Screen
                        </span>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={`oneui-preview-chip ${splitTab === 'dual' ? 'is-on-chip' : ''}`}
                            onClick={() => {
                              hapticTick();
                              setSplitTab('dual');
                            }}
                          >
                            Dual (2)
                          </button>
                          <button
                            type="button"
                            className={`oneui-preview-chip ${splitTab === 'tri' ? 'is-on-chip' : ''}`}
                            onClick={() => {
                              hapticTick();
                              setSplitTab('tri');
                            }}
                          >
                            Tri (3)
                          </button>
                          <button
                            type="button"
                            className="oneui-preview-chip"
                            onClick={() => {
                              hapticTick();
                              setPairMode(splitTab);
                              setPairBuilderOpen(true);
                            }}
                          >
                            <Plus size={10} /> Custom
                          </button>
                          <button
                            type="button"
                            className="oneui-preview-chip"
                            style={{ borderColor: 'rgba(248,113,113,0.45)', color: '#fca5a5' }}
                            onClick={() => triggerSystem('close-split-home')}
                            title="Collapse active Dual/Tri-Screen split and return Home"
                          >
                            <X size={10} /> Close Split
                          </button>
                        </div>
                      </div>

                      <div className="oneui-split-layout-bar" role="group" aria-label="Split layout orientation">
                        <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                          <button
                            type="button"
                            className={`oneui-split-orient-btn ${splitLayout === 'side' ? 'is-active' : ''}`}
                            onClick={() => {
                              hapticTick();
                              setSplitLayout('side');
                            }}
                            aria-pressed={splitLayout === 'side'}
                          >
                            <Columns2 size={11} /> Side by Side
                          </button>
                          <button
                            type="button"
                            className={`oneui-split-orient-btn ${splitLayout === 'stack' ? 'is-active' : ''}`}
                            onClick={() => {
                              hapticTick();
                              setSplitLayout('stack');
                            }}
                            aria-pressed={splitLayout === 'stack'}
                          >
                            <Rows2 size={11} /> Top / Bottom
                          </button>
                        </div>

                        {splitLayout === 'stack' || splitTab === 'tri' ? (
                          keyboardStatus.accessibilityEnabled ? (
                            <span className="oneui-split-status is-ready">Auto-Dock Ready</span>
                          ) : (
                            <button
                              type="button"
                              className="oneui-split-status is-action"
                              onClick={() => triggerSystem('open-accessibility-details')}
                              title="Enable Cham Accessibility once so Top/Bottom and 3-Way splits auto-dock into equal panes"
                            >
                              Enable Auto-Dock
                            </button>
                          )
                        ) : (
                          <span className="oneui-split-status">Equal 50/50</span>
                        )}
                      </div>

                      <div className="oneui-split-list">
                        {(splitTab === 'dual'
                          ? allSplitPairs.filter((p) => p.pair.split('|').length <= 2).slice(0, 3)
                          : [
                              ...customPairs.filter((p) => p.pair.split('|').length >= 3),
                              ...FOLD_TRI_PRESETS,
                            ].slice(0, 3)
                        ).map((preset) => {
                          const isTriPreset = preset.pair.split('|').length >= 3;
                          const geoBadge = isTriPreset
                            ? splitLayout === 'stack'
                              ? '50/25+25'
                              : '50|25+25'
                            : splitLayout === 'stack'
                              ? '50/50 T/B'
                              : '50/50 L|R';
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              className="oneui-cal-event"
                              onClick={() => triggerSystem('app-pair', `${splitLayout}::${preset.pair}`)}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                                {splitLayout === 'stack' ? (
                                  <Rows2 size={13} color="var(--oneui-blue-active)" style={{ flexShrink: 0 }} />
                                ) : (
                                  <Columns2 size={13} color="var(--oneui-blue-active)" style={{ flexShrink: 0 }} />
                                )}
                                <span style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {preset.label}
                                </span>
                              </span>
                              <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.72, flexShrink: 0 }}>
                                {geoBadge}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                  </section>
                </div>
              </div>

              {/* SPREAD 2: MUSIC & HI-FI (#55 Braun / Dieter Rams Alabaster Hi-Fi Tuner with DK DKC1 & Diddy Boombox CRTs) */}
              <div className="oneui-pager-slide">
                <div className="oneui-unfolded-stage oneui-spread-braun">
                  <section className="oneui-page" aria-label="Spread 2 Hi-Fi audio deck" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    <div className="oneui-braun-panel">
                      <div className="oneui-widget-head">
                        <span className="oneui-braun-eyebrow">
                          <span className={`oneui-braun-dot ${isMediaPlaying ? 'is-live' : ''}`} /> HI-FI STEREO · YOUTUBE MUSIC
                        </span>
                        <span className="oneui-braun-freq">{isMediaPlaying ? 'PLAYING' : 'STANDBY'}</span>
                      </div>

                      <div className="oneui-braun-monitor-row">
                        <div className="oneui-braun-crt">
                          <img
                            src="./sprites/media/dk-dkc1-intro.gif"
                            alt="Donkey Kong DKC1 Intro Boombox"
                            className="oneui-braun-gif"
                          />
                        </div>
                        <div className="oneui-braun-now">
                          <div className="oneui-braun-track">
                            {notifications.nowPlaying?.title || localStation?.title || 'YouTube Music'}
                          </div>
                          <div className="oneui-braun-artist">
                            {notifications.nowPlaying?.artist ||
                              (isMediaPlaying
                                ? localStation?.artist || 'YouTube Music · Active Session'
                                : 'Tap Play to resume or pick a station below')}
                          </div>
                          <div className="oneui-braun-tuner" aria-hidden="true">
                            <span className="oneui-braun-needle" />
                          </div>
                          <div className="oneui-braun-transport">
                            <button type="button" className="oneui-braun-tbtn" onClick={() => triggerSystem('media-prev')} aria-label="Previous track">
                              <SkipBack size={15} />
                            </button>
                            <button
                              type="button"
                              className="oneui-braun-tbtn is-accent"
                              onClick={toggleYouTubeMusicPlay}
                              aria-label={isMediaPlaying ? 'Pause music' : 'Play music'}
                            >
                              {isMediaPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
                            </button>
                            <button type="button" className="oneui-braun-tbtn" onClick={() => triggerSystem('media-next')} aria-label="Next track">
                              <SkipForward size={15} />
                            </button>
                          </div>
                        </div>
                      </div>

                      <form
                        className="oneui-braun-search"
                        onSubmit={(e) => {
                          e.preventDefault();
                          playMusicStation(musicQuery);
                        }}
                      >
                        <input
                          type="search"
                          value={musicQuery}
                          onChange={(e) => setMusicQuery(e.target.value)}
                          placeholder="Play any song, artist, or mood..."
                          aria-label="Instant play on YouTube Music"
                          enterKeyHint="search"
                        />
                        <button type="submit" className="oneui-braun-chip is-play-go">
                          <Play size={11} fill="currentColor" /> Play
                        </button>
                      </form>

                      <div className="oneui-braun-stations" aria-label="One-tap instant music stations">
                        {MUSIC_INSTANT_STATIONS.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            className={`oneui-braun-chip ${isMediaPlaying && localStation?.title === st.label ? 'is-active' : ''}`}
                            onClick={() => playMusicStation(st.query, st.label)}
                          >
                            <Music size={10} /> {st.label}
                          </button>
                        ))}
                      </div>

                      <label className="oneui-braun-vol" onTouchStart={(e) => e.stopPropagation()}>
                        <Volume2 size={14} color="#ea580c" />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={volume}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setLocalVolume(v);
                            triggerSystem('set-volume', undefined, v);
                          }}
                        />
                        <span className="oneui-tabular" style={{ fontSize: 11, fontWeight: 700 }}>{volume}%</span>
                      </label>
                    </div>

                    <span className="oneui-braun-eyebrow">MUSIC &amp; AUDIO DECK</span>
                    <div className="oneui-braun-app-grid">
                      {[
                        { id: 'm-ytm', name: 'YT Music', sub: 'Playlists & Mixes', pkg: 'com.google.android.apps.youtube.music', url: 'https://music.youtube.com', color: '#ff1e3c' },
                        { id: 'm-yt', name: 'YouTube', sub: '@chaseham00 & Audio', pkg: 'com.google.android.youtube', url: 'https://www.youtube.com/@chaseham00', color: '#dc2626' },
                        { id: 'm-spotify', name: 'Spotify', sub: 'Music & Podcasts', pkg: 'com.spotify.music', url: 'https://open.spotify.com', color: '#1db954' },
                        { id: 'm-sc', name: 'SoundCloud', sub: 'Beats & Remixes', pkg: 'com.soundcloud.android', url: 'https://soundcloud.com', color: '#ff5500' },
                      ].map((m) => {
                        const realIcon = resolveRealIcon({ pkg: m.pkg, name: m.name, url: m.url });
                        return (
                          <button
                            key={m.id}
                            type="button"
                            className="oneui-braun-tile"
                            onClick={() => triggerSystem('launch-emulator', `${m.pkg}::${m.url}`, 0)}
                          >
                            <span className="oneui-braun-swatch" style={{ background: realIcon ? 'transparent' : m.color }}>
                              {realIcon ? (
                                <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                              ) : (
                                <Music size={15} color="#ffffff" />
                              )}
                            </span>
                            <span style={{ minWidth: 0, textAlign: 'left' }}>
                              <span className="oneui-braun-tile-name">{m.name}</span>
                              <span className="oneui-braun-tile-sub">{m.sub}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 2 streaming cinema and cast controls" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    <div className="oneui-braun-panel">
                      <div className="oneui-widget-head">
                        <span className="oneui-braun-eyebrow">
                          <span className="oneui-braun-dot" /> OUTPUT, CAST &amp; REMOTES
                        </span>
                        <span className="oneui-braun-freq">HI-FI</span>
                      </div>
                      <div className="oneui-braun-monitor-row">
                        <div className="oneui-braun-crt">
                          <img
                            src="./sprites/media/diddy-boombox.gif"
                            alt="Diddy Kong Boombox Stage Clear"
                            className="oneui-braun-gif"
                          />
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                          <button type="button" className="oneui-braun-chip" onClick={() => triggerSystem('bt-settings')}>
                            <Headphones size={11} /> BT Audio
                          </button>
                          <button type="button" className="oneui-braun-chip" onClick={() => triggerSystem('samsung-smart-view')}>
                            <Tv size={11} /> Smart View
                          </button>
                          <button type="button" className="oneui-braun-chip" onClick={() => triggerSystem('magic-remote')}>
                            <Monitor size={11} /> TV Remotes
                          </button>
                          <button
                            type="button"
                            className="oneui-braun-chip"
                            onClick={() => scrollPagerTo(unfoldedPagerRef, 6, setUnfoldedPage)}
                          >
                            <Car size={11} /> Car Audio
                          </button>
                        </div>
                      </div>
                    </div>

                    <span className="oneui-braun-eyebrow">VIDEO, ANIME &amp; STREAMING</span>
                    <div className="oneui-braun-app-grid">
                      {[
                        { id: 'v-yt', name: 'YouTube', sub: '4K HDR Video', pkg: 'com.google.android.youtube', url: 'https://www.youtube.com', color: '#dc2626' },
                        { id: 'v-cr', name: 'Crunchyroll', sub: 'Anime Simulcast', pkg: 'com.crunchyroll.crunchyroid', url: 'https://www.crunchyroll.com', color: '#f47521' },
                        { id: 'v-nf', name: 'Netflix', sub: 'Movies & Series', pkg: 'com.netflix.mediaclient', url: 'https://www.netflix.com', color: '#e50914' },
                        { id: 'v-plex', name: 'Plex', sub: 'Home Media Server', pkg: 'com.plexapp.android', url: 'https://app.plex.tv', color: '#e5a00d' },
                        { id: 'v-prime', name: 'Prime Video', sub: '4K Cinema', pkg: 'com.amazon.avod.thirdpartyclient', url: 'https://www.primevideo.com', color: '#00a8e1' },
                        { id: 'v-disney', name: 'Disney+', sub: 'Originals & Pixar', pkg: 'com.disney.disneyplus', url: 'https://www.disneyplus.com', color: '#113ccf' },
                        { id: 'v-twitch', name: 'Twitch', sub: 'Live Streams', pkg: 'tv.twitch.android.app', url: 'https://www.twitch.tv', color: '#6441a5' },
                        { id: 'v-gal', name: 'Gallery', sub: 'Photos & Clips', pkg: 'com.sec.android.gallery3d', url: 'android-app://com.sec.android.gallery3d', color: '#e11d48' },
                      ].map((v) => {
                        const realIcon = resolveRealIcon({ pkg: v.pkg, name: v.name, url: v.url });
                        return (
                          <button
                            key={v.id}
                            type="button"
                            className="oneui-braun-tile"
                            onClick={() => triggerSystem('launch-emulator', `${v.pkg}::${v.url}`, 0)}
                          >
                            <span className="oneui-braun-swatch" style={{ background: realIcon ? 'transparent' : v.color }}>
                              {realIcon ? (
                                <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                              ) : (
                                <Film size={15} color="#ffffff" />
                              )}
                            </span>
                            <span style={{ minWidth: 0, textAlign: 'left' }}>
                              <span className="oneui-braun-tile-name">{v.name}</span>
                              <span className="oneui-braun-tile-sub">{v.sub}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </div>

              {/* SPREAD 3: GAMES & STREAMING (OLED Console Lounge & Streaming Stage) */}
              <div className="oneui-pager-slide">
                <div
                  className="oneui-unfolded-stage oneui-spread-gatefold"
                  style={
                    {
                      position: 'relative',
                      overflow: 'hidden',
                      ['--console-glow' as string]: (EMULATORS.find((e) => e.id === selectedEmuId) || EMULATORS[0]).accent,
                    } as CSSProperties
                  }
                >
                  <img
                    src="./sprites/gaming/sonic-tails-run-bg.webp"
                    alt=""
                    width={512}
                    height={288}
                    className="oneui-game-sonic-bg"
                    aria-hidden="true"
                  />
                  <div className="oneui-game-sonic-scrim" aria-hidden="true" />
                  <section className="oneui-page" aria-label="Spread 3 console showcase" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    {(() => {
                      const featured = EMULATORS.find((e) => e.id === selectedEmuId) || EMULATORS[0];
                      const featIcon = resolveRealIcon({ pkg: featured.pkgs, name: featured.name });
                      const featInstalled = Boolean(resolveInstalledMatch({ pkg: featured.pkgs, name: featured.name }));
                      const filteredEmus = EMULATORS.filter((e) => {
                        if (emuFilter === 'all') return true;
                        const sys = `${e.name} ${e.system}`.toLowerCase();
                        if (emuFilter === 'sony') return sys.includes('ps') || sys.includes('vita') || sys.includes('sony');
                        if (emuFilter === 'nintendo') return sys.includes('wii') || sys.includes('gc') || sys.includes('switch') || sys.includes('ds') || sys.includes('n64') || sys.includes('gba') || sys.includes('snes') || sys.includes('citra') || sys.includes('dolphin');
                        return (
                          sys.includes('multi') ||
                          sys.includes('arcade') ||
                          sys.includes('dreamcast') ||
                          sys.includes('sega') ||
                          sys.includes('retro') ||
                          sys.includes('pc') ||
                          sys.includes('x86') ||
                          sys.includes('winlator')
                        );
                      });
                      return (
                        <>
                          {/* Dynamic Console Spotlight Stage */}
                          <div className="oneui-game-stage" style={{ ['--hero-accent' as string]: featured.accent }}>
                            <div className="oneui-game-stage-top">
                              <span className="oneui-game-system-chip">
                                <span className="oneui-game-system-dot" />
                                {featured.system}
                              </span>
                              <button
                                type="button"
                                className={`oneui-game-mode-pill ${autoGameMode ? 'is-on' : ''}`}
                                onClick={() => {
                                  hapticSwitch();
                                  setAutoGameMode((v) => !v);
                                }}
                                aria-pressed={autoGameMode}
                              >
                                <Activity size={11} />
                                {autoGameMode ? 'Game Mode 120Hz' : 'Game Mode Off'}
                              </button>
                            </div>

                            <div className="oneui-game-stage-main">
                              <div className="oneui-game-medallion" style={{ background: featIcon ? 'rgba(9, 13, 24, 0.72)' : featured.bg }}>
                                {featIcon ? (
                                  <img
                                    src={featIcon}
                                    alt=""
                                    width={56}
                                    height={56}
                                    className="oneui-real-icon-img"
                                    onError={() => markIconFailed(featIcon)}
                                  />
                                ) : (
                                  <EmulatorBadgeIcon id={featured.id} accent={featured.accent} bg={featured.bg} />
                                )}
                              </div>
                              <div className="oneui-game-stage-copy">
                                <h2 className="oneui-game-stage-title">{featured.name}</h2>
                                <p className="oneui-game-stage-sub">
                                  {featInstalled ? 'Installed on Fold 6 · Instant launch' : `${featured.system} console · 1-tap open or install`}
                                </p>
                              </div>
                            </div>

                            <div className="oneui-game-stage-actions">
                              <button
                                type="button"
                                className="oneui-game-launch-btn"
                                style={{ flex: 1, justifyContent: 'center' }}
                                onClick={() => launchEmulator(featured)}
                              >
                                <Play size={14} fill="currentColor" />
                                Launch {featured.name}
                              </button>
                              <button
                                type="button"
                                className="oneui-stream-sec-btn"
                                onClick={() => {
                                  const primaryPkg = featured.pkgs.split('|')[0];
                                  triggerSystem('app-pair', `${splitLayout}::${primaryPkg}|com.google.android.youtube`);
                                }}
                                title="Open console side-by-side with YouTube guides"
                              >
                                <Columns2 size={13} />
                                Split
                              </button>
                            </div>
                          </div>

                          {/* Console Family Filter Rail */}
                          <div className="oneui-game-filter-row" role="tablist" aria-label="Console family">
                            {(
                              [
                                ['all', `All (${EMULATORS.length})`],
                                ['sony', 'Sony'],
                                ['nintendo', 'Nintendo'],
                                ['retro', 'Retro & PC'],
                              ] as const
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={emuFilter === key}
                                className={`oneui-game-filter-pill ${emuFilter === key ? 'is-active' : ''}`}
                                onClick={() => {
                                  hapticTick();
                                  setEmuFilter(key);
                                }}
                              >
                                {key === 'all' && <Grid3x3 size={11} />}
                                {key === 'sony' && <Gamepad2 size={11} />}
                                {key === 'nintendo' && <Gamepad2 size={11} />}
                                {key === 'retro' && <Rocket size={11} />}
                                <span>{label}</span>
                              </button>
                            ))}
                          </div>

                          {/* Tactile Physical Cartridge Cover Shelf */}
                          <div className="oneui-cartridge-grid">
                            {filteredEmus.map((emu) => {
                              const isSelected = emu.id === featured.id;
                              const emuIcon = resolveRealIcon({ pkg: emu.pkgs, name: emu.name });
                              const isInstalled = Boolean(resolveInstalledMatch({ pkg: emu.pkgs, name: emu.name }));
                              return (
                                <button
                                  key={emu.id}
                                  type="button"
                                  className={`oneui-cartridge-card ${isSelected ? 'is-selected' : ''}`}
                                  style={{ ['--cart-accent' as string]: emu.accent }}
                                  onClick={() => {
                                    setSelectedEmuId(emu.id);
                                    launchEmulator(emu);
                                  }}
                                >
                                  <span className="oneui-cartridge-spine" aria-hidden="true" />
                                  <span className="oneui-cartridge-icon">
                                    {emuIcon ? (
                                      <img
                                        src={emuIcon}
                                        alt=""
                                        width={38}
                                        height={38}
                                        className="oneui-real-icon-img"
                                        onError={() => markIconFailed(emuIcon)}
                                      />
                                    ) : (
                                      <EmulatorBadgeIcon id={emu.id} accent={emu.accent} bg={emu.bg} />
                                    )}
                                  </span>
                                  <span className="oneui-cartridge-meta">
                                    <span className="oneui-cartridge-name">{emu.name}</span>
                                    <span className="oneui-cartridge-sys">
                                      {isInstalled && <span className="oneui-cartridge-dot" aria-hidden="true" />}
                                      {emu.system}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()}
                  </section>

                  <div aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 3 PC streaming and cloud deck" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    {/* Cinematic PC & Rig Streaming Hero */}
                    <div className="oneui-rig-stage">
                      <img
                        src="./desk-objects/xbox-3d.jpg"
                        alt=""
                        width={420}
                        height={220}
                        className="oneui-rig-bg"
                        aria-hidden="true"
                      />
                      <div className="oneui-rig-scrim" aria-hidden="true" />

                      <div className="oneui-rig-content">
                        <div className="oneui-game-stage-top">
                          <span className="oneui-stream-live-pill">
                            <span className="oneui-rig-pulse" aria-hidden="true" />
                            {pcStatus.online === true ? 'champc Online' : 'LAN Streaming'}
                          </span>
                          <button
                            type="button"
                            className="oneui-rig-wake-pill"
                            onClick={triggerWakePc}
                            aria-label="Wake gaming PC"
                          >
                            <Power size={11} />
                            Wake PC
                          </button>
                        </div>

                        <div className="oneui-rig-headline">
                          <h2 className="oneui-rig-title">Moonlight &amp; Sunshine</h2>
                          <p className="oneui-rig-sub">Desktop &amp; ROG Ally · {sunshineHostUrl}</p>
                        </div>

                        <div className="oneui-rig-profiles" role="group" aria-label="Stream quality profile">
                          {(
                            [
                              ['120hz', '120Hz Low-Lat'],
                              ['1080p', '1080p'],
                              ['hdr', '4K HDR'],
                            ] as const
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              className={`oneui-rig-profile-btn ${streamProfile === key ? 'is-active' : ''}`}
                              onClick={() => {
                                hapticTick();
                                setStreamProfile(key);
                              }}
                              aria-pressed={streamProfile === key}
                            >
                              {key === '120hz' && <Monitor size={11} />}
                              {key === '1080p' && <Tv size={11} />}
                              {key === 'hdr' && <Sun size={11} />}
                              <span>{label}</span>
                            </button>
                          ))}
                        </div>

                        <div className="oneui-game-stage-actions">
                          <button
                            type="button"
                            className="oneui-game-launch-btn"
                            style={{ flex: 1, justifyContent: 'center' }}
                            onClick={() =>
                              triggerSystem(
                                'launch-emulator',
                                'com.limelight.noir|com.limelight::https://play.google.com/store/apps/details?id=com.limelight',
                                autoGameMode ? 1 : 0
                              )
                            }
                          >
                            <Monitor size={14} />
                            Stream Now
                          </button>
                          <button
                            type="button"
                            className="oneui-stream-sec-btn"
                            onClick={() =>
                              launchApp({
                                id: 'sunshine-host',
                                name: 'Sunshine Host',
                                path: sunshineHostUrl,
                                category: 'Streaming',
                                iconUrl: null,
                              })
                            }
                          >
                            <Sun size={13} color="#e8d5b0" />
                            Sunshine
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Signature Cloud & Sim Platform Cards */}
                    <div className="oneui-game-section-head">
                      <span className="oneui-game-section-title">Cloud &amp; Console Platforms</span>
                    </div>
                    <div className="oneui-game-platform-grid">
                      {[
                        {
                          id: 'plat-xbox',
                          title: 'Xbox Cloud',
                          sub: 'Game Pass & Remote',
                          tone: 'emerald',
                          pkg: 'com.gamepass|com.microsoft.xboxone.smartglass',
                          url: 'https://www.xbox.com/play',
                          onClick: () => triggerSystem('xbox-cloud'),
                          icon: <Activity size={17} color="#4ade80" />,
                        },
                        {
                          id: 'plat-steam',
                          title: 'Steam Link',
                          sub: 'Big Picture PC',
                          tone: 'cobalt',
                          pkg: 'com.valvesoftware.steamlink',
                          url: 'https://store.steampowered.com',
                          onClick: () =>
                            triggerSystem(
                              'launch-emulator',
                              'com.valvesoftware.steamlink::https://play.google.com/store/apps/details?id=com.valvesoftware.steamlink',
                              autoGameMode ? 1 : 0
                            ),
                          icon: <Gamepad2 size={17} color="#60a5fa" />,
                        },
                        {
                          id: 'plat-rom',
                          title: '3D ROM Studio',
                          sub: '3D Cartridge Shelf',
                          tone: 'champagne',
                          pkg: '',
                          url: '',
                          onClick: () => triggerSystem('rom-studio'),
                          icon: <Rocket size={17} color="#e8d5b0" />,
                        },
                        {
                          id: 'plat-wheel',
                          title: 'BT Gyro Wheel',
                          sub: 'Tilt Steering Sim',
                          tone: 'amber',
                          pkg: '',
                          url: '',
                          onClick: () => triggerSystem('bt-wheel'),
                          icon: <Navigation size={17} color="#fbbf24" />,
                        },
                      ].map((plat) => {
                        const realIcon = plat.pkg ? resolveRealIcon({ pkg: plat.pkg, name: plat.title, url: plat.url }) : null;
                        return (
                          <button
                            key={plat.id}
                            type="button"
                            className={`oneui-game-deck-tile is-${plat.tone}`}
                            onClick={plat.onClick}
                          >
                            <span className="oneui-game-deck-icon">
                              {realIcon ? (
                                <img
                                  src={realIcon}
                                  alt=""
                                  width={32}
                                  height={32}
                                  className="oneui-real-icon-img"
                                  onError={() => markIconFailed(realIcon)}
                                />
                              ) : (
                                plat.icon
                              )}
                            </span>
                            <span className="oneui-game-deck-copy">
                              <span className="oneui-game-deck-title">{plat.title}</span>
                              <span className="oneui-game-deck-sub">{plat.sub}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Auto-Detected Installed Games Quick Shelf */}
                    {(() => {
                      const detectedGames = publicAppsList
                        .filter(
                          (a) =>
                            a.category === '3D & Gaming' ||
                            /xbox|chess|twitch|steam|roblox|minecraft|cod|call of duty|genshin|fortnite|geforce|moonlight|play games|diablo|asphalt|pubg|brawl|clash/i.test(
                              `${a.name} ${a.path}`
                            )
                        )
                        .slice(0, 4);
                      const shelfApps =
                        detectedGames.length > 0
                          ? detectedGames
                          : [
                              enrichWithInstalled(FREQUENT_PERSONAL_APPS[4]), // Xbox App
                              enrichWithInstalled(FREQUENT_PERSONAL_APPS[1]), // Chess.com
                              enrichWithInstalled(FREQUENT_PERSONAL_APPS[0]), // Twitch
                              findApp('play', 5), // Play Store
                            ];
                      return (
                        <div className="oneui-game-shelf-card" aria-label="Installed games quick shelf">
                          <div className="oneui-game-section-head">
                            <span className="oneui-game-section-title">Quick Launch Games</span>
                            <span className="oneui-game-section-count">{shelfApps.length} ready</span>
                          </div>
                          <div className="oneui-game-shelf-row">
                            {shelfApps.map((app) => renderAppIcon(app))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Hardware Quick Controls Strip */}
                    <div className="oneui-game-hw-strip">
                      <button type="button" className="oneui-game-hw-pill" onClick={() => triggerSystem('xbox-app')}>
                        <Monitor size={13} color="#4ade80" />
                        Xbox App
                      </button>
                      <button type="button" className="oneui-game-hw-pill" onClick={() => triggerSystem('bt-settings')}>
                        <Bluetooth size={13} color="#60a5fa" />
                        Controller
                      </button>
                      <button
                        type="button"
                        className={`oneui-game-hw-pill ${focusMode === 'gaming' ? 'is-active' : ''}`}
                        onClick={() => applyFocusMode(focusMode === 'gaming' ? 'normal' : 'gaming')}
                      >
                        <BellOff size={13} color="#e8d5b0" />
                        {focusMode === 'gaming' ? 'DND On' : 'Game DND'}
                      </button>
                    </div>
                  </section>
                </div>
              </div>

              {/* SPREAD 4: STUDY (#11 Muji Open Grid Notebook + #06 E-Ink Daylight) */}
              <div className="oneui-pager-slide">
                <div className="oneui-unfolded-stage oneui-spread-muji">
                  <section className="oneui-page" aria-label="Spread 4 Study APKs" style={{ justifyContent: 'flex-start' }}>
                    <div className="oneui-widget-head">
                      <span className="oneui-widget-eyebrow">MUJI STUDY NOTEBOOK · {STUDY_TRAINING_APKS.length} APKS</span>
                      <button type="button" className="oneui-preview-chip" onClick={() => triggerSystem('voice-memo')}>
                        <Mic size={11} /> Dictate
                      </button>
                    </div>
                    <div className="oneui-action-list">
                      {STUDY_TRAINING_APKS.map((apk) => {
                        const visual = visualForApp(apk.name);
                        const realIcon = resolveRealIcon(apk);
                        return (
                          <button
                            key={apk.id}
                            type="button"
                            className="oneui-action-row"
                            onClick={() => launchApp(apk)}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                              <span
                                className={`oneui-squircle is-taskbar ${realIcon ? 'has-real-icon' : ''}`}
                                style={{
                                  background: realIcon ? 'transparent' : visual.bg,
                                  ['--linex-color' as string]: visual.accent,
                                }}
                              >
                                {realIcon ? (
                                  <img src={realIcon} alt="" width={40} height={40} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                ) : (
                                  renderGlyph(visual, 19, iconPack)
                                )}
                              </span>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 14, fontWeight: 600 }}>{apk.name}</div>
                                <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>{apk.category}</div>
                              </div>
                            </div>
                            <ChevronRight size={16} color="var(--oneui-text-muted)" style={{ flexShrink: 0 }} />
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div className="oneui-muji-spine" aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 4 Study Checklist" style={{ justifyContent: 'flex-start' }}>
                    <span className="oneui-widget-eyebrow">E-INK FOCUS CHECKLIST &amp; LABS</span>
                    <div className="oneui-widget-card" style={{ minHeight: 'auto', padding: 14 }}>
                      <div className="oneui-check-list">
                        {checklist.slice(0, 5).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`oneui-check-row ${item.done ? 'is-done' : ''}`}
                            onClick={() => {
                              hapticTick();
                              setChecklist((prev) =>
                                prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c))
                              );
                            }}
                          >
                            <span className="oneui-check-box">{item.done && <Check size={12} color="#ffffff" />}</span>
                            <span>{item.text}</span>
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <label htmlFor="oneui-study-task" className="oneui-sr-only">
                          Add study task
                        </label>
                        <input
                          id="oneui-study-task"
                          type="text"
                          placeholder="Add study goal..."
                          value={newTask}
                          onChange={(e) => setNewTask(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newTask.trim()) {
                              setChecklist((prev) => [{ id: `st-${Date.now()}`, text: newTask.trim(), done: false }, ...prev]);
                              setNewTask('');
                            }
                          }}
                          style={{
                            flex: 1,
                            minWidth: 0,
                            height: 34,
                            borderRadius: 8,
                            border: '1px solid rgba(32,30,26,0.25)',
                            backgroundColor: 'rgba(255,255,255,0.7)',
                            color: '#201e1a',
                            padding: '0 10px',
                            fontSize: 13,
                          }}
                        />
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          onClick={() => {
                            if (!newTask.trim()) return;
                            setChecklist((prev) => [{ id: `st-${Date.now()}`, text: newTask.trim(), done: false }, ...prev]);
                            setNewTask('');
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <span className="oneui-widget-eyebrow" style={{ marginTop: 4 }}>SPLIT-STUDY PAIRS</span>
                    <div className="oneui-action-list">
                      <button
                        type="button"
                        className="oneui-action-row"
                        onClick={() => triggerSystem('app-pair', 'com.cham.rhel10study|com.samsung.android.app.notes')}
                      >
                        <span style={{ fontSize: 13, fontWeight: 600 }}>RHEL 10 Study + Notes</span>
                        <Columns2 size={15} />
                      </button>
                      <button
                        type="button"
                        className="oneui-action-row"
                        onClick={() => triggerSystem('app-pair', 'com.cham.secplussim|https://gemini.google.com')}
                      >
                        <span style={{ fontSize: 13, fontWeight: 600 }}>Security+ Sim + Gemini Tutor</span>
                        <Columns2 size={15} />
                      </button>
                    </div>
                  </section>
                </div>
              </div>

              {/* SPREAD 5: DEV & AI (#22 Cyanotype Technical Blueprint + #13 Architectural Vellum) */}
              <div className="oneui-pager-slide">
                <div className="oneui-unfolded-stage oneui-spread-cyanotype">
                  <section className="oneui-page" aria-label="Spread 5 AI and Dev Tools" style={{ justifyContent: 'flex-start' }}>
                    <div className="oneui-widget-head">
                      <span className="oneui-widget-eyebrow">+ FIG 1.0 · AI &amp; DEV WORKBENCH</span>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <button type="button" className="oneui-preview-chip" onClick={triggerWakePc}>
                          <Power size={10} /> Wake PC
                        </button>
                        <button type="button" className="oneui-preview-chip" onClick={() => triggerSystem('antigravity')}>
                          Antigravity
                        </button>
                      </div>
                    </div>

                    <div className="oneui-action-list">
                      {DEV_AI_TOOLS.map((tool) => {
                        const realIcon = resolveRealIcon({ name: tool.name, action: tool.action, path: tool.path });
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            className="oneui-action-row"
                            onClick={() => {
                              if (tool.action) triggerSystem(tool.action);
                              else if (tool.path) launchApp({ id: tool.id, name: tool.name, path: tool.path, category: 'Dev', iconUrl: null });
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                              {realIcon ? (
                                <span className="oneui-app-mini-icon">
                                  <img src={realIcon} alt="" width={32} height={32} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                </span>
                              ) : (
                                <Code2 size={18} color="#93c5fd" style={{ flexShrink: 0 }} />
                              )}
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 14, fontWeight: 600 }}>{tool.name}</div>
                                <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>{tool.sub}</div>
                              </div>
                            </div>
                            <ChevronRight size={15} color="#93c5fd" style={{ flexShrink: 0, opacity: 0.7 }} />
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 5 Antigravity projects" style={{ justifyContent: 'flex-start' }}>
                    <div className="oneui-widget-head">
                      <span className="oneui-widget-eyebrow">+ FIG 2.0 · ANTIGRAVITY ({projects.length})</span>
                      <button type="button" className="oneui-preview-chip" onClick={() => triggerSystem('my-github')}>
                        GitHub
                      </button>
                    </div>

                    <div className="oneui-action-list">
                      {projects.map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          className="oneui-action-row"
                          onClick={() =>
                            launchApp({
                              id: proj.id,
                              name: proj.name,
                              path: proj.url,
                              category: proj.category,
                              iconUrl: null,
                            })
                          }
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            {proj.category === 'AI Cinema' ? (
                              <Film size={17} color="#93c5fd" style={{ flexShrink: 0 }} />
                            ) : proj.category === 'Certs' ? (
                              <GraduationCap size={17} color="#fca5a5" style={{ flexShrink: 0 }} />
                            ) : proj.category === 'Gaming' ? (
                              <Gamepad2 size={17} color="#86efac" style={{ flexShrink: 0 }} />
                            ) : (
                              <Terminal size={17} color="#fcd34d" style={{ flexShrink: 0 }} />
                            )}
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {proj.name}
                              </div>
                              <div style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {proj.category} · {proj.summary}
                              </div>
                            </div>
                          </div>
                          <ChevronRight size={15} color="var(--oneui-text-muted)" style={{ flexShrink: 0 }} />
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              </div>

              {/* SPREAD 6: SPORTS & MATCHDAY COURT (Baby Mario & Yoshi Playing Tennis) */}
              <div className="oneui-pager-slide">
                <div className="oneui-unfolded-stage oneui-spread-sports">
                  <section className="oneui-page" aria-label="Spread 6 Sports Scores and Leagues" style={{ justifyContent: 'flex-start', gap: 10, paddingBottom: 112 }}>
                    <div className="oneui-widget-head">
                      <span className="oneui-sports-eyebrow">
                        <Trophy size={13} /> MATCHDAY · SCORES &amp; LEAGUES
                      </span>
                      <span className="oneui-sports-badge">LIVE COURT</span>
                    </div>
                    <div className="oneui-sports-grid">
                      {SPORTS_SCORE_APPS.map((s) => {
                        const realIcon = resolveRealIcon({ pkg: s.pkg, name: s.name, url: s.url });
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className="oneui-sports-tile"
                            onClick={() => triggerSystem('launch-emulator', `${s.pkg}::${s.url}`, 0)}
                          >
                            <span className="oneui-sports-swatch" style={{ background: realIcon ? 'transparent' : s.color }}>
                              {realIcon ? (
                                <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                              ) : (
                                <Trophy size={15} color="#ffffff" />
                              )}
                            </span>
                            <span style={{ minWidth: 0, textAlign: 'left' }}>
                              <span className="oneui-sports-name">{s.name}</span>
                              <span className="oneui-sports-sub">{s.sub}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 6 Sports Streams and Multiview" style={{ justifyContent: 'flex-start', gap: 10, paddingBottom: 112 }}>
                    <div className="oneui-widget-head">
                      <span className="oneui-sports-eyebrow">STREAMS, TENNIS &amp; MULTIVIEW</span>
                      <button
                        type="button"
                        className="oneui-preview-chip"
                        style={{ borderColor: 'rgba(212,180,117,0.45)', color: '#eef9f2' }}
                        onClick={() => triggerSystem('app-pair', 'com.google.android.apps.youtube.unplugged|com.espn.score_center')}
                      >
                        <Columns2 size={10} /> TV + ESPN Split
                      </button>
                    </div>
                    <div className="oneui-sports-grid">
                      {SPORTS_STREAM_APPS.map((s) => {
                        const realIcon = resolveRealIcon({ pkg: s.pkg, name: s.name, url: s.url });
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className="oneui-sports-tile"
                            onClick={() => triggerSystem('launch-emulator', `${s.pkg}::${s.url}`, 0)}
                          >
                            <span className="oneui-sports-swatch" style={{ background: realIcon ? 'transparent' : s.color }}>
                              {realIcon ? (
                                <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                              ) : (
                                <Tv size={15} color="#ffffff" />
                              )}
                            </span>
                            <span style={{ minWidth: 0, textAlign: 'left' }}>
                              <span className="oneui-sports-name">{s.name}</span>
                              <span className="oneui-sports-sub">{s.sub}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="oneui-action-list" style={{ background: 'rgba(10, 34, 24, 0.8)', borderColor: 'rgba(232,245,238,0.18)' }}>
                      <button
                        type="button"
                        className="oneui-action-row"
                        onClick={() => triggerSystem('app-pair', 'com.google.android.youtube|com.espn.score_center')}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#f4fbf7' }}>Game Day Split-Screen</div>
                          <div style={{ fontSize: 11, color: 'rgba(232,245,238,0.68)' }}>YouTube Sports + ESPN Live Box Scores</div>
                        </div>
                        <Columns2 size={16} color="#d4b475" />
                      </button>
                    </div>
                  </section>
                </div>
              </div>

              {/* SPREAD 7: CAR MODE (Automotive Driving-Safe Cockpit HUD) */}
              <div className="oneui-pager-slide">
                <div className="oneui-unfolded-stage oneui-spread-car">
                  <section className="oneui-page" aria-label="Spread 7 Car Mode Navigation" style={{ justifyContent: 'flex-start', gap: 11 }}>
                    <div className="oneui-car-hud-bar">
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', color: '#f59e0b' }}>
                          CAR MODE · {connectedCar ? connectedCar.toUpperCase() : 'DRIVE HUD'}
                        </div>
                        <div className="oneui-car-clock oneui-tabular">{formatTime(now)}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#ffffff' }}>{weather.tempF}°F</div>
                        <div style={{ fontSize: 11, color: 'rgba(248,250,252,0.7)' }}>{weather.condition}</div>
                      </div>
                    </div>

                    {/* 1-Tap Drive Home, Drive Work & GPS Parking Pin */}
                    <div className="oneui-car-shortcut-card" aria-label="One-tap commute and parking pin">
                      <div className="oneui-car-preset-row">
                        <button
                          type="button"
                          className="oneui-car-preset-btn"
                          onClick={() => navigatePreset('home')}
                        >
                          <Home size={15} color="#60a5fa" />
                          <span className="oneui-car-preset-text">
                            <strong>Drive Home</strong>
                            <span>{driveRoutes.home || 'Tap to set'}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="oneui-car-preset-btn"
                          onClick={() => navigatePreset('work')}
                        >
                          <MapPin size={15} color="#f59e0b" />
                          <span className="oneui-car-preset-text">
                            <strong>Drive Work</strong>
                            <span>{driveRoutes.work || 'Tap to set'}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="oneui-car-edit-btn"
                          onClick={() => {
                            hapticTick();
                            setEditingDriveRoutes((v) => !v);
                          }}
                          aria-label="Edit Home and Work addresses"
                        >
                          {editingDriveRoutes ? 'Done' : 'Edit'}
                        </button>
                      </div>

                      {editingDriveRoutes && (
                        <div className="oneui-car-route-editor">
                          <input
                            type="text"
                            className="oneui-car-input"
                            placeholder="Home address or place..."
                            value={driveRoutes.home}
                            onChange={(e) => updateDriveRoutes({ ...driveRoutes, home: e.target.value })}
                            aria-label="Home address"
                          />
                          <input
                            type="text"
                            className="oneui-car-input"
                            placeholder="Work address or place..."
                            value={driveRoutes.work}
                            onChange={(e) => updateDriveRoutes({ ...driveRoutes, work: e.target.value })}
                            aria-label="Work address"
                          />
                        </div>
                      )}

                      {parkingPin ? (
                        <div className="oneui-car-pin-row">
                          <div className="oneui-car-pin-meta">
                            <Pin size={13} color="#4ade80" style={{ flexShrink: 0 }} />
                            <span>
                              <strong>{parkingPin.note}</strong> · {parkingPin.savedAt}
                              {typeof parkingPin.lat === 'number' ? ' · GPS' : ''}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                            <button type="button" className="oneui-car-pin-btn is-go" onClick={navigateToParkedCar}>
                              <Navigation size={12} /> Find Car
                            </button>
                            <button
                              type="button"
                              className="oneui-car-pin-btn"
                              onClick={clearParkingPin}
                              aria-label="Clear parking pin"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="oneui-car-pin-row">
                          <input
                            type="text"
                            className="oneui-car-input"
                            placeholder="Spot note (e.g. Garage L3)..."
                            value={parkingNoteInput}
                            onChange={(e) => setParkingNoteInput(e.target.value)}
                            aria-label="Parking spot note"
                          />
                          <button type="button" className="oneui-car-pin-btn is-save" onClick={saveParkingPin}>
                            <Pin size={12} /> Save Pin
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="oneui-car-pad-grid">
                      <button type="button" className="oneui-car-pad is-accent" onClick={() => triggerSystem('google-maps')}>
                        <Navigation size={26} color="#93c5fd" />
                        <div>
                          <div className="oneui-car-pad-title">Google Maps</div>
                          <div className="oneui-car-pad-sub">Live traffic &amp; turn-by-turn</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="oneui-car-pad"
                        onClick={() => triggerSystem('launch-emulator', 'com.waze::https://www.waze.com/live-map', 0)}
                      >
                        <Compass size={26} color="#38bdf8" />
                        <div>
                          <div className="oneui-car-pad-title">Waze</div>
                          <div className="oneui-car-pad-sub">Police &amp; hazard alerts</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="oneui-car-pad"
                        onClick={() => triggerSystem('launch-emulator', 'com.google.android.projection.gearhead::https://www.android.com/auto/', 0)}
                      >
                        <Car size={26} color="#4ade80" />
                        <div>
                          <div className="oneui-car-pad-title">Android Auto</div>
                          <div className="oneui-car-pad-sub">Car display projection</div>
                        </div>
                      </button>
                      <button type="button" className="oneui-car-pad" onClick={() => triggerSystem('voice-assistant')}>
                        <Mic size={26} color="#f59e0b" />
                        <div>
                          <div className="oneui-car-pad-title">Voice Assist</div>
                          <div className="oneui-car-pad-sub">Hands-free call or route</div>
                        </div>
                      </button>
                    </div>

                    <div className="oneui-car-vol-row">
                      <button
                        type="button"
                        className="oneui-car-vol-btn"
                        onClick={() => triggerSystem('app-pair', 'com.google.android.apps.maps|com.google.android.apps.youtube.music')}
                      >
                        <Columns2 size={16} color="#60a5fa" /> Maps + YT Music
                      </button>
                      <button type="button" className="oneui-car-vol-btn" onClick={() => triggerSystem('dial-number')}>
                        <Phone size={16} color="#4ade80" /> Hands-Free Call
                      </button>
                    </div>
                  </section>

                  <div aria-hidden="true" />

                  <section className="oneui-page" aria-label="Spread 7 Car Mode Audio Deck" style={{ justifyContent: 'flex-start', gap: 11 }}>
                    <div className="oneui-car-audio-card">
                      <div className="oneui-widget-head">
                        <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.12em', color: '#f59e0b' }}>
                          DRIVE AUDIO · YOUTUBE MUSIC
                        </span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          style={{ borderColor: 'rgba(245,158,11,0.45)', color: '#fde68a' }}
                          onClick={() => triggerSystem('bt-settings')}
                        >
                          <Bluetooth size={10} /> Car BT
                        </button>
                      </div>
                      <div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {notifications.nowPlaying?.title || 'YouTube Music'}
                        </div>
                        <div style={{ fontSize: 12, color: 'rgba(248,250,252,0.68)', marginTop: 2 }}>
                          {notifications.nowPlaying?.artist || 'Tap Play to launch YouTube Music'}
                        </div>
                      </div>

                      <div className="oneui-car-transport">
                        <button type="button" className="oneui-car-tbtn" onClick={() => triggerSystem('media-prev')} aria-label="Previous car track">
                          <SkipBack size={24} />
                        </button>
                        <button
                          type="button"
                          className="oneui-car-tbtn is-play"
                          onClick={toggleYouTubeMusicPlay}
                          aria-label={isMediaPlaying ? 'Pause car audio' : 'Play car audio'}
                        >
                          {isMediaPlaying ? <Pause size={26} /> : <Play size={26} fill="currentColor" />}
                        </button>
                        <button type="button" className="oneui-car-tbtn" onClick={() => triggerSystem('media-next')} aria-label="Next car track">
                          <SkipForward size={24} />
                        </button>
                      </div>

                      <div className="oneui-car-vol-row">
                        <button type="button" className="oneui-car-vol-btn" onClick={() => triggerSystem('volume-down')}>
                          <Volume2 size={16} /> Vol −
                        </button>
                        <button type="button" className="oneui-car-vol-btn" onClick={() => triggerSystem('volume-up')}>
                          <Volume2 size={16} color="#f59e0b" /> Vol +
                        </button>
                      </div>
                    </div>

                    <div className="oneui-car-pad-grid">
                      <button type="button" className="oneui-car-pad" style={{ minHeight: 74 }} onClick={() => triggerSystem('music-ytmusic')}>
                        <Music size={22} color="#ff1e3c" />
                        <div className="oneui-car-pad-title">YouTube Music</div>
                      </button>
                      <button type="button" className="oneui-car-pad" style={{ minHeight: 74 }} onClick={() => triggerSystem('my-youtube')}>
                        <Video size={22} color="#ef4444" />
                        <div className="oneui-car-pad-title">YouTube</div>
                      </button>
                      <button type="button" className="oneui-car-pad" style={{ minHeight: 74 }} onClick={() => triggerSystem('music-spotify')}>
                        <Headphones size={22} color="#22c55e" />
                        <div className="oneui-car-pad-title">Spotify</div>
                      </button>
                      <button
                        type="button"
                        className="oneui-car-pad"
                        style={{ minHeight: 74 }}
                        onClick={() => triggerSystem('toggle-awake')}
                      >
                        <Sun size={22} color={awakeOn ? '#f59e0b' : '#94a3b8'} />
                        <div className="oneui-car-pad-title">{awakeOn ? 'Screen Awake' : 'Keep Screen On'}</div>
                      </button>
                    </div>
                  </section>
                </div>
              </div>

              {/* SPREAD 8: CREATOR & YOUTUBE STUDIO (#34 Cinema Director's Clapperboard) */}
              <div className="oneui-pager-slide">
                <div className="oneui-spread-clapper" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                  <div className="oneui-clapper-bar" aria-hidden="true" />
                  <div className="oneui-unfolded-stage" style={{ paddingTop: 8 }}>
                    <section className="oneui-page" aria-label="Spread 8 YouTube Studio and Creator" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow">SCENE 08 · YOUTUBE STUDIO (@chaseham00)</span>
                      </div>
                      <div className="oneui-action-list">
                        {CREATOR_APPS.map((item) => {
                          const realIcon = resolveRealIcon({ name: item.name, action: item.action, path: item.path });
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className="oneui-action-row"
                              style={{ minHeight: 46, padding: '8px 12px' }}
                              onClick={() => {
                                if (item.action) triggerSystem(item.action);
                                else if (item.path) {
                                  launchApp({ id: item.id, name: item.name, path: item.path, category: 'Creator', iconUrl: null });
                                }
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                                {realIcon ? (
                                  <span className="oneui-app-mini-icon">
                                    <img src={realIcon} alt="" width={32} height={32} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                  </span>
                                ) : (
                                  <Film size={16} color="var(--oneui-red)" style={{ flexShrink: 0 }} />
                                )}
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{item.name}</div>
                                  <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>{item.sub}</div>
                                </div>
                              </div>
                              <ChevronRight size={15} color="var(--oneui-text-muted)" style={{ flexShrink: 0 }} />
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <div aria-hidden="true" />

                    <section className="oneui-page" aria-label="Spread 8 Split Pairs and Remotes" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow">TAKE · SPLIT-SCREEN PAIRS</span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          onClick={() => setPairBuilderOpen(true)}
                        >
                          + New Pair
                        </button>
                      </div>
                      <div className="oneui-action-list">
                        {[...CREATOR_PAIRS, ...allSplitPairs].slice(0, 4).map((p) => (
                          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <button
                              type="button"
                              className="oneui-action-row"
                              style={{ minHeight: 44, padding: '7px 12px', flex: 1 }}
                              onClick={() => triggerSystem('app-pair', p.pair)}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>{p.label}</div>
                                <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>{p.sub}</div>
                              </div>
                              <Columns2 size={16} color="var(--oneui-blue-active)" style={{ flexShrink: 0 }} />
                            </button>
                            {p.isCustom && (
                              <button
                                type="button"
                                className="oneui-icon-hit"
                                onClick={() => setCustomPairs((prev) => prev.filter((x) => x.id !== p.id))}
                                aria-label={`Delete ${p.label}`}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      <span className="oneui-widget-eyebrow" style={{ marginTop: 4 }}>CAPTURE &amp; REMOTES</span>
                      <div className="oneui-action-grid-2">
                        <button type="button" className="oneui-mini-tile" style={{ minHeight: 58 }} onClick={() => triggerSystem('magic-remote')}>
                          <Tv size={17} color="var(--oneui-blue-active)" />
                          <span style={{ fontSize: 12, fontWeight: 600 }}>LG TV Remote</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" style={{ minHeight: 58 }} onClick={() => triggerSystem('bt-mouse')}>
                          <MousePointer2 size={17} color="var(--oneui-blue-active)" />
                          <span style={{ fontSize: 12, fontWeight: 600 }}>BT Trackpad</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" style={{ minHeight: 58 }} onClick={() => triggerSystem('camera-burst-10')}>
                          <Camera size={17} color="var(--oneui-green)" />
                          <span style={{ fontSize: 12, fontWeight: 600 }}>10x Burst Cam</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" style={{ minHeight: 58 }} onClick={() => triggerSystem('nest-camera')}>
                          <Camera size={17} color="var(--oneui-amber)" />
                          <span style={{ fontSize: 12, fontWeight: 600 }}>Nest Doorbell</span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              {/* SPREAD 9: DAILY BRIEF, COMMS & SMART HOME (#03 Swiss Broadsheet / Open Book) */}
              <div className="oneui-pager-slide">
                <div className="oneui-spread-broadsheet" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                  <div className="oneui-broadsheet-masthead">
                    <strong style={{ fontSize: 18 }}>{formatDate(now)} · Daily Brief</strong>
                    <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#b91c1c', fontWeight: 700 }}>
                      ISSUE 09 · {weather.tempF}°F {weather.condition.toUpperCase()}
                    </span>
                  </div>
                  <div className="oneui-unfolded-stage" style={{ paddingTop: 10 }}>
                    <section className="oneui-page" aria-label="Spread 9 Brief Comms and Alerts" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow">LIVE COMMS &amp; ALERTS ({notifications.items.length})</span>
                        <button type="button" className="oneui-preview-chip" onClick={() => triggerSystem('dial-number')}>
                          Dialer
                        </button>
                      </div>
                      <div className="oneui-action-list">
                        {notifications.items.length === 0 ? (
                          <div style={{ padding: '12px 14px', fontSize: 12.5, opacity: 0.72 }}>
                            All caught up — zero unread notifications.
                          </div>
                        ) : (
                          notifications.items.slice(0, 4).map((n) => (
                            <div key={n.key} className="oneui-action-row" style={{ cursor: 'default' }}>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>{n.title || n.appName}</div>
                                <div style={{ fontSize: 11.5, opacity: 0.7 }}>{n.text || n.appName}</div>
                              </div>
                              <button
                                type="button"
                                className="oneui-preview-chip"
                                onClick={() => triggerSystem('dismiss-notification', n.key)}
                              >
                                Dismiss
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="oneui-widget-head" style={{ marginTop: 4 }}>
                        <span className="oneui-widget-eyebrow">CLIPBOARD &amp; MEDIA</span>
                        <button type="button" className="oneui-preview-chip" onClick={() => triggerSystem('clipboard-sync')}>
                          Sync Clip
                        </button>
                      </div>
                      <div className="oneui-action-list">
                        <div className="oneui-action-row" style={{ cursor: 'default' }}>
                          <span style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {clipboardText || 'Clipboard ready for PC sync'}
                          </span>
                        </div>
                      </div>
                    </section>

                    <div aria-hidden="true" />

                    <section className="oneui-page" aria-label="Spread 9 Smart Home and Remotes" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Calendar size={12} /> GOOGLE CALENDAR · AGENDA
                        </span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          onClick={() => triggerSystem('google-calendar')}
                        >
                          Open Calendar
                        </button>
                      </div>
                      <div className="oneui-action-list oneui-brief-cal-card" aria-label="Daily Brief Google Calendar">
                        {calendarData.events.length === 0 ? (
                          <button
                            type="button"
                            className="oneui-action-row"
                            onClick={() => triggerSystem('google-calendar')}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: 13, fontWeight: 700 }}>{formatDate(now)}</div>
                              <div style={{ fontSize: 11.5, opacity: 0.72 }}>
                                No upcoming events synced — tap to open Google Calendar
                              </div>
                            </div>
                            <ChevronRight size={14} />
                          </button>
                        ) : (
                          calendarData.events.slice(0, 4).map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              className="oneui-action-row"
                              onClick={() => triggerSystem('google-calendar')}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 700 }}>{ev.title}</div>
                                <div style={{ fontSize: 11.5, opacity: 0.72 }}>
                                  {ev.dayLabel} · {ev.timeLabel}
                                  {ev.calendarName ? ` · ${ev.calendarName}` : ''}
                                </div>
                              </div>
                              <ChevronRight size={14} />
                            </button>
                          ))
                        )}
                      </div>

                      <span className="oneui-widget-eyebrow" style={{ marginTop: 4 }}>SMART HOME &amp; REMOTES</span>
                      <div className="oneui-action-grid-2">
                        <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('magic-remote')}>
                          <Tv size={18} color="#141311" />
                          <span style={{ fontSize: 12.5, fontWeight: 700 }}>LG TV Remote</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('bt-mouse')}>
                          <MousePointer2 size={18} color="#141311" />
                          <span style={{ fontSize: 12.5, fontWeight: 700 }}>BT Trackpad</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('nest-camera')}>
                          <Camera size={18} color="#b91c1c" />
                          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Nest Doorbell</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('blink-camera')}>
                          <Camera size={18} color="#141311" />
                          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Blink Camera</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('google-home')}>
                          <Home size={18} color="#141311" />
                          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Google Home</span>
                        </button>
                        <button type="button" className="oneui-mini-tile" onClick={() => triggerSystem('samsung-dex')}>
                          <Laptop size={18} color="#141311" />
                          <span style={{ fontSize: 12.5, fontWeight: 700 }}>Samsung DeX</span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              {/* SPREAD 10: TRAVEL (#46 Perforated Airline Boarding Pass) */}
              <div className="oneui-pager-slide">
                <div className="oneui-spread-boarding" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                  <div className="oneui-boarding-banner">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Plane size={14} /> CHAM AIR · BOARDING PASS
                    </span>
                    <span>FOLD-06 · {formatTime(now)}</span>
                  </div>
                  <div className="oneui-unfolded-stage" style={{ paddingTop: 10 }}>
                    <section className="oneui-page" aria-label="Spread 10 Travel Boarding Stub" style={{ justifyContent: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid rgba(20,23,31,0.16)' }}>
                        <div>
                          <div style={{ fontSize: 11, fontFamily: 'monospace', color: '#143875', fontWeight: 700 }}>DEPARTURE / WEATHER</div>
                          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em' }}>
                            {formatDate(now).toUpperCase()}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontFamily: 'monospace' }}>
                          <div style={{ fontSize: 18, fontWeight: 700 }}>{weather.tempF}°F</div>
                          <div style={{ fontSize: 11, opacity: 0.7 }}>{weather.condition}</div>
                        </div>
                      </div>

                      <div className="oneui-action-list">
                        {TRAVEL_APPS.slice(0, 4).map((t) => {
                          const realIcon = resolveRealIcon({ name: t.name, action: t.action, path: t.path });
                          return (
                            <button
                              key={t.id}
                              type="button"
                              className="oneui-action-row"
                              onClick={() => {
                                if (t.action) triggerSystem(t.action);
                                else if (t.path) launchApp({ id: t.id, name: t.name, path: t.path, category: 'Travel', iconUrl: null });
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                                {realIcon && (
                                  <span className="oneui-app-mini-icon">
                                    <img src={realIcon} alt="" width={30} height={30} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                  </span>
                                )}
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{t.name}</div>
                                  <div style={{ fontSize: 11, opacity: 0.7 }}>{t.sub}</div>
                                </div>
                              </div>
                              <span style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700, color: '#143875', flexShrink: 0 }}>
                                GATE {t.gate}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="oneui-boarding-barcode" aria-hidden="true" />
                    </section>

                    <div className="oneui-boarding-perf" aria-hidden="true" />

                    <section className="oneui-page" aria-label="Spread 10 Travel Tear Stub" style={{ justifyContent: 'flex-start' }}>
                      <span className="oneui-widget-eyebrow">TEAR-STUB · TRANSIT &amp; TRANSLATE</span>
                      <div className="oneui-action-list">
                        {TRAVEL_APPS.slice(4).map((t) => {
                          const realIcon = resolveRealIcon({ name: t.name, action: t.action, path: t.path });
                          return (
                            <button
                              key={t.id}
                              type="button"
                              className="oneui-action-row"
                              onClick={() => {
                                if (t.action) triggerSystem(t.action);
                                else if (t.path) launchApp({ id: t.id, name: t.name, path: t.path, category: 'Travel', iconUrl: null });
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                                {realIcon && (
                                  <span className="oneui-app-mini-icon">
                                    <img src={realIcon} alt="" width={30} height={30} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                  </span>
                                )}
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{t.name}</div>
                                  <div style={{ fontSize: 11, opacity: 0.7 }}>{t.sub}</div>
                                </div>
                              </div>
                              <span style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 700, color: '#143875', flexShrink: 0 }}>
                                GATE {t.gate}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <span className="oneui-widget-eyebrow" style={{ marginTop: 4 }}>ON-THE-GO ACTIONS</span>
                      <div className="oneui-action-grid-2">
                        <button
                          type="button"
                          className="oneui-mini-tile"
                          onClick={() => triggerSystem('app-pair', 'com.google.android.apps.maps|com.google.android.apps.youtube.music')}
                        >
                          <MapPin size={17} color="#143875" />
                          <span style={{ fontSize: 12, fontWeight: 700 }}>Maps + Music Split</span>
                        </button>
                        <button
                          type="button"
                          className="oneui-mini-tile"
                          onClick={() => triggerSystem('samsung-interpreter')}
                        >
                          <Globe size={17} color="#143875" />
                          <span style={{ fontSize: 12, fontWeight: 700 }}>Dual Interpreter</span>
                        </button>
                        <button
                          type="button"
                          className="oneui-mini-tile"
                          onClick={() => triggerSystem('hotspot-settings')}
                        >
                          <Wifi size={17} color="#143875" />
                          <span style={{ fontSize: 12, fontWeight: 700 }}>Mobile Hotspot</span>
                        </button>
                        <button
                          type="button"
                          className="oneui-mini-tile"
                          onClick={() => triggerSystem('nfc-settings')}
                        >
                          <Smartphone size={17} color="#143875" />
                          <span style={{ fontSize: 12, fontWeight: 700 }}>NFC / Boarding</span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              {/* SPREAD 11: PROTECTED FINANCE VAULT (#51 Swiss Bank Safe-Deposit Ledger + Fingerprint Scan) */}
              <div className="oneui-pager-slide">
                {!financeUnlocked ? (
                  <div className="oneui-cover-stage oneui-spread-finance" style={{ justifyContent: 'center', alignItems: 'center' }}>
                    <section className="oneui-vault-gate oneui-finance-gate" aria-label="Protected Finance Vault">
                      <Landmark size={30} color="#d4b475" />
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', color: '#d4b475' }}>
                          CHAM RESERVE · SAFE-DEPOSIT LEDGER
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                          Finance Vault Locked
                        </div>
                        <div style={{ fontSize: 12, color: 'rgba(232, 213, 168, 0.72)', marginTop: 3 }}>
                          Banking, Cards, Investing &amp; Wallets · Auto-relocks on swipe away
                        </div>
                      </div>

                      <button
                        type="button"
                        className="oneui-fp-sensor is-gold"
                        onClick={() => scanFingerprintForVault('finance')}
                        aria-label="Scan fingerprint to unlock Finance Vault"
                      >
                        <Fingerprint size={40} strokeWidth={1.7} />
                      </button>

                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#e8d5a8' }}>
                        Tap to Scan Fingerprint
                      </div>

                      <button
                        type="button"
                        className="oneui-preview-chip"
                        style={{ borderColor: 'rgba(212,180,117,0.45)', color: '#e8d5a8' }}
                        onClick={() => triggerSystem('samsung-secure-folder')}
                      >
                        <ShieldCheck size={11} /> Samsung Knox
                      </button>
                    </section>
                  </div>
                ) : (
                  <div className="oneui-unfolded-stage oneui-spread-finance">
                    <section className="oneui-page" aria-label="Finance Banking and Wallets" style={{ justifyContent: 'flex-start', gap: 10 }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-finance-eyebrow">
                          <Landmark size={12} /> BANKING, CARDS &amp; WALLETS
                        </span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          style={{ borderColor: '#f87171', color: '#f87171' }}
                          onClick={() => {
                            hapticSwitch();
                            setFinanceUnlocked(false);
                          }}
                        >
                          <Lock size={10} /> Lock
                        </button>
                      </div>
                      <div className="oneui-finance-grid">
                        {FINANCE_BANKING_APPS.map((f) => {
                          const realIcon = resolveRealIcon({ pkg: f.pkg, name: f.name, url: f.url });
                          return (
                            <button
                              key={f.id}
                              type="button"
                              className="oneui-finance-tile"
                              onClick={() => triggerSystem('launch-emulator', `${f.pkg}::${f.url}`, 0)}
                            >
                              <span className="oneui-finance-swatch" style={{ background: realIcon ? 'transparent' : f.color }}>
                                {realIcon ? (
                                  <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                ) : (
                                  <Wallet size={15} color="#ffffff" />
                                )}
                              </span>
                              <span style={{ minWidth: 0, textAlign: 'left' }}>
                                <span className="oneui-finance-name">{f.name}</span>
                                <span className="oneui-finance-sub">{f.sub}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <div aria-hidden="true" />

                    <section className="oneui-page" aria-label="Finance Investing and Credit" style={{ justifyContent: 'flex-start', gap: 10 }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-finance-eyebrow">INVESTING, CREDIT &amp; LEDGERS</span>
                        <span className="oneui-finance-seal">FINGERPRINT SEAL</span>
                      </div>
                      <div className="oneui-finance-grid">
                        {FINANCE_INVEST_APPS.map((f) => {
                          const realIcon = resolveRealIcon({ pkg: f.pkg, name: f.name, url: f.url });
                          return (
                            <button
                              key={f.id}
                              type="button"
                              className="oneui-finance-tile"
                              onClick={() => triggerSystem('launch-emulator', `${f.pkg}::${f.url}`, 0)}
                            >
                              <span className="oneui-finance-swatch" style={{ background: realIcon ? 'transparent' : f.color }}>
                                {realIcon ? (
                                  <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                ) : (
                                  <Landmark size={15} color="#ffffff" />
                                )}
                              </span>
                              <span style={{ minWidth: 0, textAlign: 'left' }}>
                                <span className="oneui-finance-name">{f.name}</span>
                                <span className="oneui-finance-sub">{f.sub}</span>
                              </span>
                            </button>
                          );
                        })}
                        {extraInstalledFinanceApps.map((app) => {
                          const realIcon = resolveRealIcon(app);
                          return (
                            <button
                              key={app.id}
                              type="button"
                              className="oneui-finance-tile"
                              onClick={() => launchApp(app)}
                            >
                              <span className="oneui-finance-swatch" style={{ background: realIcon ? 'transparent' : '#b08d4f' }}>
                                {realIcon ? (
                                  <img src={realIcon} alt="" width={34} height={34} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                                ) : (
                                  <Wallet size={15} color="#ffffff" />
                                )}
                              </span>
                              <span style={{ minWidth: 0, textAlign: 'left' }}>
                                <span className="oneui-finance-name">{app.name}</span>
                                <span className="oneui-finance-sub">Installed Finance</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="oneui-finance-note">
                        <ShieldCheck size={16} color="#d4b475" style={{ flexShrink: 0 }} />
                        <span>
                          Protected by Android Fingerprint Biometrics. Auto-relocks the moment you swipe away.
                        </span>
                      </div>
                    </section>
                  </div>
                )}
              </div>

              {/* SPREAD 12: Fingerprint-Protected Social Media Vault */}
              <div className="oneui-pager-slide">
                {!vaultUnlocked ? (
                  <div className="oneui-cover-stage" style={{ justifyContent: 'center', alignItems: 'center' }}>
                    <section className="oneui-vault-gate" aria-label="Protected Social Media Vault">
                      <Lock size={28} color="var(--oneui-blue-active)" />
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 700 }}>Social Media Vault</div>
                        <div style={{ fontSize: 12, color: 'var(--oneui-text-secondary)', marginTop: 3 }}>
                          Fingerprint protected · Auto-locks on swipe away
                        </div>
                      </div>

                      <button
                        type="button"
                        className="oneui-fp-sensor"
                        onClick={() => scanFingerprintForVault('social')}
                        aria-label="Scan fingerprint to unlock Social Media Vault"
                      >
                        <Fingerprint size={40} strokeWidth={1.7} />
                      </button>

                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#dbeafe' }}>
                        Tap to Scan Fingerprint
                      </div>

                      <button
                        type="button"
                        className="oneui-preview-chip"
                        onClick={() => triggerSystem('samsung-secure-folder')}
                      >
                        <ShieldCheck size={12} /> Samsung Knox
                      </button>
                    </section>
                  </div>
                ) : (
                  <div className="oneui-unfolded-stage">
                    <section className="oneui-page" aria-label="Unlocked Social Media Apps" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow">Social Vault Unlocked</span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          style={{ borderColor: 'var(--oneui-red)', color: 'var(--oneui-red)' }}
                          onClick={() => {
                            hapticSwitch();
                            setVaultUnlocked(false);
                          }}
                        >
                          <Lock size={11} /> Lock Now
                        </button>
                      </div>

                      <div className="oneui-grid-4">
                        {unlockedSocialApps.map((app) => renderAppIcon(app))}
                      </div>
                    </section>

                    <div aria-hidden="true" />

                    <section className="oneui-page" aria-label="Social Security Options" style={{ justifyContent: 'flex-start' }}>
                      <span className="oneui-widget-eyebrow">Extra Security Layers</span>
                      <div className="oneui-action-list">
                        <button
                          type="button"
                          className="oneui-action-row"
                          onClick={() => triggerSystem('samsung-secure-folder')}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Samsung Knox Secure Folder</div>
                            <div style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>
                              Hardware-encrypted sandbox for social logins & DMs
                            </div>
                          </div>
                          <ShieldCheck size={18} color="var(--oneui-green)" />
                        </button>
                        <button
                          type="button"
                          className="oneui-action-row"
                          onClick={() => triggerSystem('dnd-settings')}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 600 }}>Hide Sensitive Notifications</div>
                            <div style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>
                              Configure DND & lock-screen notification privacy
                            </div>
                          </div>
                          <BellOff size={18} color="var(--oneui-blue-active)" />
                        </button>
                      </div>
                    </section>
                  </div>
                )}
              </div>

              {/* SPREAD 13: Fingerprint-Protected Shopping Vault */}
              <div className="oneui-pager-slide">
                {!shoppingUnlocked ? (
                  <div className="oneui-cover-stage oneui-spread-shopping" style={{ justifyContent: 'center', alignItems: 'center' }}>
                    <section className="oneui-vault-gate is-shopping" aria-label="Protected Shopping Vault">
                      <ShoppingBag size={28} color="#d4b475" />
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#f8f3e6' }}>Shopping Vault</div>
                        <div style={{ fontSize: 12, color: 'rgba(248,243,230,0.68)', marginTop: 3 }}>
                          Fingerprint protected · Auto-locks on swipe away
                        </div>
                      </div>

                      <button
                        type="button"
                        className="oneui-fp-sensor is-gold"
                        onClick={() => scanFingerprintForVault('shopping')}
                        aria-label="Scan fingerprint to unlock Shopping Vault"
                      >
                        <Fingerprint size={40} strokeWidth={1.7} />
                      </button>

                      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#e8d5a8' }}>
                        Tap to Scan Fingerprint
                      </div>

                      <button
                        type="button"
                        className="oneui-preview-chip"
                        style={{ borderColor: 'rgba(212,180,117,0.45)', color: '#e8d5a8' }}
                        onClick={() => triggerSystem('samsung-secure-folder')}
                      >
                        <ShieldCheck size={11} /> Samsung Knox
                      </button>
                    </section>
                  </div>
                ) : (
                  <div className="oneui-unfolded-stage oneui-spread-shopping">
                    <section className="oneui-page" aria-label="Major Shopping Retailers" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow" style={{ color: '#d4b475', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <ShoppingBag size={12} /> SHOPPING VAULT · RETAILERS
                        </span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          style={{ borderColor: 'var(--oneui-red)', color: '#fca5a5' }}
                          onClick={() => {
                            hapticSwitch();
                            setShoppingUnlocked(false);
                          }}
                        >
                          <Lock size={11} /> Lock Now
                        </button>
                      </div>

                      <div className="oneui-finance-grid">
                        {SHOPPING_MAJOR_APPS.map((item) => {
                          const realIcon = resolveRealIcon({ name: item.name, pkg: item.pkg, url: item.url });
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className="oneui-finance-tile"
                              onClick={() =>
                                triggerSystem('launch-emulator', `${item.pkg}::${item.url}`, 0)
                              }
                            >
                              <span
                                className="oneui-finance-swatch"
                                style={realIcon ? { background: 'transparent' } : { background: item.color }}
                              >
                                {realIcon ? (
                                  <img
                                    src={realIcon}
                                    alt=""
                                    width={32}
                                    height={32}
                                    className="oneui-real-icon-img"
                                    onError={() => markIconFailed(realIcon)}
                                  />
                                ) : (
                                  <ShoppingBag size={15} color="#ffffff" />
                                )}
                              </span>
                              <span className="oneui-finance-meta">
                                <span className="oneui-finance-name">{item.name}</span>
                                <span className="oneui-finance-sub">{item.sub}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <div aria-hidden="true" />

                    <section className="oneui-page" aria-label="Tech Sneakers Delivery and Installed Shopping" style={{ justifyContent: 'flex-start' }}>
                      <div className="oneui-widget-head">
                        <span className="oneui-widget-eyebrow" style={{ color: '#d4b475' }}>
                          DEALS, SNEAKERS &amp; DELIVERY
                        </span>
                        <button
                          type="button"
                          className="oneui-preview-chip"
                          style={{ borderColor: 'rgba(212,180,117,0.45)', color: '#e8d5a8' }}
                          onClick={() => triggerSystem('samsung-secure-folder')}
                        >
                          <ShieldCheck size={10} /> Knox
                        </button>
                      </div>

                      <div className="oneui-finance-grid">
                        {SHOPPING_DEALS_APPS.map((item) => {
                          const realIcon = resolveRealIcon({ name: item.name, pkg: item.pkg, url: item.url });
                          return (
                            <button
                              key={item.id}
                              type="button"
                              className="oneui-finance-tile"
                              onClick={() =>
                                triggerSystem('launch-emulator', `${item.pkg}::${item.url}`, 0)
                              }
                            >
                              <span
                                className="oneui-finance-swatch"
                                style={realIcon ? { background: 'transparent' } : { background: item.color }}
                              >
                                {realIcon ? (
                                  <img
                                    src={realIcon}
                                    alt=""
                                    width={32}
                                    height={32}
                                    className="oneui-real-icon-img"
                                    onError={() => markIconFailed(realIcon)}
                                  />
                                ) : (
                                  <ShoppingBag size={15} color="#ffffff" />
                                )}
                              </span>
                              <span className="oneui-finance-meta">
                                <span className="oneui-finance-name">{item.name}</span>
                                <span className="oneui-finance-sub">{item.sub}</span>
                              </span>
                            </button>
                          );
                        })}
                        {extraInstalledShoppingApps.map((app) => {
                          const realIcon = resolveRealIcon(app);
                          return (
                            <button
                              key={app.id}
                              type="button"
                              className="oneui-finance-tile"
                              onClick={() => launchApp(app)}
                            >
                              <span
                                className="oneui-finance-swatch"
                                style={realIcon ? { background: 'transparent' } : { background: '#b48a3e' }}
                              >
                                {realIcon ? (
                                  <img
                                    src={realIcon}
                                    alt=""
                                    width={32}
                                    height={32}
                                    className="oneui-real-icon-img"
                                    onError={() => markIconFailed(realIcon)}
                                  />
                                ) : (
                                  <ShoppingBag size={15} color="#ffffff" />
                                )}
                              </span>
                              <span className="oneui-finance-meta">
                                <span className="oneui-finance-name">{app.name}</span>
                                <span className="oneui-finance-sub">Installed on Fold 6</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="oneui-finance-guard">
                        <Fingerprint size={15} color="#d4b475" style={{ flexShrink: 0 }} />
                        <span>
                          Protected by Android Fingerprint Biometrics. Auto-relocks the moment you swipe away.
                        </span>
                      </div>
                    </section>
                  </div>
                )}
              </div>
            </div>

            <div className="oneui-page-dots" aria-label={effectivePosture === 'cover' ? 'Cover home spreads' : 'Unfolded home spreads'}>
              <div className="oneui-spread-nav">
                {[
                  { idx: 0, label: 'Home', aria: 'Spread 1 Home' },
                  { idx: 1, label: 'Music', aria: 'Spread 2 Music Hi-Fi' },
                  { idx: 2, label: 'Games', aria: 'Spread 3 Games Lounge' },
                  { idx: 3, label: 'Study', aria: 'Spread 4 Study Notebook' },
                  { idx: 4, label: 'Dev', aria: 'Spread 5 Dev Blueprint' },
                  { idx: 5, label: 'Sports', aria: 'Spread 6 Sports Court' },
                  { idx: 6, label: 'Car', aria: 'Spread 7 Car Mode' },
                  { idx: 7, label: 'Creator', aria: 'Spread 8 Creator Clapperboard' },
                  { idx: 8, label: 'Brief', aria: 'Spread 9 Daily Broadsheet' },
                  { idx: 9, label: 'Travel', aria: 'Spread 10 Travel Boarding Pass' },
                  { idx: 10, label: 'Finance', aria: 'Spread 11 Finance Vault' },
                  { idx: 11, label: 'Vault', aria: 'Spread 12 Social Vault' },
                  { idx: 12, label: 'Shop', aria: 'Spread 13 Shopping Vault' },
                ].map((s) => (
                  <button
                    key={s.idx}
                    type="button"
                    className={`oneui-spread-pill ${unfoldedPage === s.idx ? 'is-active' : ''}`}
                    onClick={(e) => {
                      const btn = e.currentTarget;
                      const nav = btn.parentElement;
                      if (nav && nav.scrollWidth > nav.clientWidth) {
                        const targetLeft = btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2;
                        nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
                      }
                      scrollPagerTo(unfoldedPagerRef, s.idx, setUnfoldedPage, unfoldedPage);
                    }}
                    aria-label={s.aria}
                  >
                    {s.idx === 0 && <Home size={10} />}
                    {s.idx === 1 && <Music size={10} />}
                    {s.idx === 2 && <Gamepad2 size={10} />}
                    {s.idx === 3 && <GraduationCap size={10} />}
                    {s.idx === 4 && <Code2 size={10} />}
                    {s.idx === 5 && <Trophy size={10} />}
                    {s.idx === 6 && <Car size={10} />}
                    {s.idx === 7 && <Video size={10} />}
                    {s.idx === 8 && <FileText size={10} />}
                    {s.idx === 9 && <Plane size={10} />}
                    {s.idx === 10 && <Landmark size={10} />}
                    {s.idx === 11 && <Lock size={10} />}
                    {s.idx === 12 && <ShoppingBag size={10} />}
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* CLEAN SINGLE-ROW DOCK (All 5 dock apps including Camera fit cleanly on Cover without scroll) */}
            {effectivePosture === 'cover' ? (
              <nav className="oneui-cover-dock" aria-label="Cover quick dock">
                <button
                  type="button"
                  className="oneui-app-btn"
                  onClick={() => {
                    hapticTick();
                    setDrawerOpen(true);
                  }}
                  aria-label="All Apps"
                >
                  <span className="oneui-squircle is-dock" style={{ background: 'rgba(255,255,255,0.14)' }}>
                    <Grid3x3 size={20} color="#ffffff" />
                  </span>
                </button>
                {dockApps.map((app) => renderAppIcon(app, 'dock'))}
              </nav>
            ) : (
              <footer className="oneui-fold-taskbar" aria-label="Quick app dock">
                <button
                  type="button"
                  className="oneui-taskbar-icon-btn"
                  onClick={() => {
                    hapticTick();
                    setDrawerOpen(true);
                  }}
                  aria-label="All Apps"
                  title="All Apps"
                >
                  <Grid3x3 size={20} />
                </button>

                <div className="oneui-taskbar-center">
                  {dockApps.map((app) => renderAppIcon(app, 'taskbar'))}
                  <span className="oneui-taskbar-sep" aria-hidden="true" />
                  {publicAppsList.slice(10, 12).map((app) => renderAppIcon(app, 'taskbar'))}
                </div>
              </footer>
            )}
          </>
        )}

        {/* ======================== FLEX MODE STUDIO (StandBy + Huawei Flex-Stop) ======================== */}
        {effectivePosture === 'flex' && (
          <FlexModeStudio
            hingeRatio={hingeRatio}
            timeLabel={formatTime(now)}
            dateLabel={formatDate(now)}
            weatherTempF={weather.tempF}
            weatherCondition={weather.condition}
            batteryPct={batteryPct}
            isCharging={isCharging}
            healthScore={effectiveDeviceHealth.score}
            notifCount={notifications.items.length + (previewAlert ? 1 : 0)}
            nextEventTitle={calendarData.events[0]?.title}
            isMediaPlaying={isMediaPlaying}
            nowPlayingTitle={notifications.nowPlaying?.title}
            nowPlayingArtist={notifications.nowPlaying?.artist}
            activePhoto={
              allHomePhotos.length > 0
                ? allHomePhotos[photoSlideIndex % allHomePhotos.length]
                : null
            }
            photosCount={allHomePhotos.length}
            photoIndex={photoSlideIndex}
            brightness={brightness}
            volume={volume}
            keepAwake={localKeepAwake ?? Boolean(telemetry?.keepAwake)}
            stealthMode={stealthMode}
            onStepPhoto={stepHomePhoto}
            onAddPhotos={handleAddHomePhotos}
            onToggleMediaPlay={toggleYouTubeMusicPlay}
            onMediaPrev={() => triggerSystem('media-prev')}
            onMediaNext={() => triggerSystem('media-next')}
            onSetBrightness={(v) => {
              setLocalBrightness(v);
              triggerSystem('set-brightness', undefined, v);
            }}
            onSetVolume={(v) => {
              setLocalVolume(v);
              triggerSystem('set-volume', undefined, v);
            }}
            onToggleKeepAwake={() => {
              const next = !(localKeepAwake ?? Boolean(telemetry?.keepAwake));
              setLocalKeepAwake(next);
              triggerSystem('toggle-awake');
            }}
            onToggleStealth={() => toggleStealthShield()}
            onOpenPanel={() => setQuickPanelOpen(true)}
            onOpenSuperOrb={() => handlePowerAction('open-super-device')}
            onOpenDeviceCare={() => handlePowerAction('open-device-care')}
            onTriggerAction={(act, ext, val) => triggerSystem(act, ext, val)}
          />
        )}
      </main>

      {/* SUBTLE SAMSUNG EDGE PANEL HANDLE (Hidden on Niagara Cover so A-Z rail stays clean) */}
      {!(effectivePosture === 'cover' && coverStyle === 'niagara') && (
        <button
          type="button"
          className="oneui-edge-handle"
          onClick={() => {
            hapticTick();
            setEdgeOpen(true);
          }}
          aria-label="Open Samsung Edge Panel"
        >
          <span className="oneui-edge-bar" />
        </button>
      )}

      {/* APPS EDGE PANEL */}
      {edgeOpen && (
        <div
          className="oneui-overlay"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.45)', justifyContent: 'center' }}
          role="dialog"
          aria-modal="true"
          aria-label="Apps Edge Panel"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEdgeOpen(false);
          }}
        >
          <aside className="oneui-edge-strip">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              {appsList.slice(0, 8).map((app) => renderAppIcon(app, 'dock'))}
            </div>
            <button
              type="button"
              className="oneui-icon-hit"
              style={{ margin: '0 auto' }}
              onClick={() => setEdgeOpen(false)}
              aria-label="Close Edge Panel"
            >
              <X size={18} />
            </button>
          </aside>
        </div>
      )}

      {/* SAMSUNG FOLDER POPUP */}
      {openFolder && (
        <div
          className="oneui-overlay"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.56)' }}
          role="dialog"
          aria-modal="true"
          aria-label={`${openFolder.name} folder`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenFolder(null);
          }}
        >
          <div className="oneui-folder-modal">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 18, fontWeight: 500 }}>{openFolder.name}</strong>
              <button
                type="button"
                className="oneui-icon-hit"
                onClick={() => setOpenFolder(null)}
                aria-label="Close folder"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
              {openFolder.apps.map((app) => renderAppIcon(app))}
            </div>
          </div>
        </div>
      )}

      {/* CHAM PERSONAL GIFS FOLDER MODAL */}
      <input
        ref={gifFileInputRef}
        type="file"
        accept="image/gif"
        multiple
        onChange={handleChamGifFilePick}
        style={{ display: 'none' }}
      />
      {gifFolderOpen && (
        <div
          className="oneui-overlay"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.72)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Cham GIFs folder"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGifFolderOpen(false);
          }}
        >
          <div className="oneui-folder-modal oneui-gif-modal">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Film size={18} color="#d4b475" />
                <strong style={{ fontSize: 18, fontWeight: 600 }}>Cham GIFs</strong>
                <span className="oneui-preview-chip" style={{ fontSize: 10.5, padding: '2px 8px' }}>
                  {allChamGifs.length} saved
                </span>
              </div>
              <button
                type="button"
                className="oneui-icon-hit"
                onClick={() => setGifFolderOpen(false)}
                aria-label="Close Cham GIFs folder"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className="oneui-pack-btn is-active"
                style={{ flex: '1 1 130px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={handleAddChamGifs}
              >
                <Plus size={14} /> Add GIFs
              </button>
              <button
                type="button"
                className="oneui-pack-btn"
                style={{ flex: '1 1 120px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={() => {
                  hapticTick();
                  if (isNativeHost()) {
                    triggerSystem('scan-cham-gifs');
                  } else {
                    showToast('On Z Fold 6, Scan Phone pulls GIFs from Pictures/Cham GIFs & Gallery');
                  }
                }}
              >
                <RefreshCw size={13} /> Scan Phone
              </button>
              <button
                type="button"
                className="oneui-pack-btn"
                style={{ flex: '1 1 110px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={() => {
                  hapticTick();
                  if (isNativeHost()) {
                    triggerSystem('scan-all-gifs');
                  } else {
                    showToast('Imports all .gif albums from phone storage');
                  }
                }}
              >
                <Folder size={13} /> All GIFs
              </button>
            </div>

            {allChamGifs.length > 0 && (
              <div className="oneui-google-bar" style={{ minHeight: 38, padding: '4px 12px' }}>
                <Search size={15} color="var(--oneui-text-secondary)" />
                <input
                  type="search"
                  className="oneui-google-input"
                  placeholder="Filter Cham GIFs..."
                  value={gifSearch}
                  onChange={(e) => setGifSearch(e.target.value)}
                />
                {gifSearch && (
                  <button
                    type="button"
                    className="oneui-icon-hit"
                    style={{ minWidth: 26, minHeight: 26 }}
                    onClick={() => setGifSearch('')}
                    aria-label="Clear GIF filter"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            )}

            {filteredChamGifs.length === 0 ? (
              <div className="oneui-gif-empty">
                <Film size={28} color="#d4b475" strokeWidth={1.7} />
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {allChamGifs.length === 0 ? 'Your Personal Cham GIFs Vault' : 'No GIFs match that filter'}
                </div>
                <p style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)', margin: 0, lineHeight: 1.45 }}>
                  Tap <strong>Add GIFs</strong> to pick your personal GIFs from Phone Gallery or Google Drive (<strong>My Drive &gt; Cham GIFs</strong>). Added GIFs also mirror to <strong>Pictures/Cham GIFs</strong> so Gboard &amp; Messages can send them anytime.
                </p>
              </div>
            ) : (
              <div className="oneui-gif-grid">
                {filteredChamGifs.map((gif) => (
                  <div key={gif.id} className="oneui-gif-card">
                    <div className="oneui-gif-thumb-wrap">
                      <img src={gif.url} alt={gif.name} width={160} height={120} className="oneui-gif-thumb" loading="lazy" />
                    </div>
                    <div className="oneui-gif-card-meta">
                      <span className="oneui-gif-card-name" title={gif.name}>
                        {gif.name}
                      </span>
                      {gif.sizeKb ? <span className="oneui-gif-card-size">{gif.sizeKb} KB</span> : null}
                    </div>
                    <div className="oneui-gif-card-actions">
                      <button
                        type="button"
                        className="oneui-preview-chip"
                        style={{ flex: 1, justifyContent: 'center' }}
                        onClick={() => handleShareChamGif(gif)}
                        title="Share GIF to Messages, Discord, WhatsApp, or Social"
                      >
                        <Share2 size={11} /> Share
                      </button>
                      <button
                        type="button"
                        className="oneui-preview-chip"
                        onClick={() => handleUseChamGifAsWallpaper(gif)}
                        title="Set as live Motion Wallpaper"
                      >
                        <ImageIcon size={11} /> BG
                      </button>
                      <button
                        type="button"
                        className="oneui-preview-chip"
                        style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,0.35)' }}
                        onClick={() => handleDeleteChamGif(gif)}
                        aria-label={`Delete ${gif.name}`}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ONE UI 7 BOOK-SWIPE ALL APPS DRAWER (Left-to-Right Pages + Sort & Category Switcher) */}
      {drawerOpen && (
        <AppDrawerBook
          apps={drawerApps}
          query={drawerQuery}
          onQueryChange={setDrawerQuery}
          editingFavorites={editingFavorites}
          onToggleEditFavorites={() => {
            hapticSwitch();
            setEditingFavorites((v) => !v);
          }}
          favoritePaths={niagaraFavorites.map((f) => f.path)}
          appUsage={appUsage}
          appRecent={appRecent}
          isCover={effectivePosture === 'cover'}
          hiddenVaultAppCount={hiddenVaultAppCount}
          renderAppIcon={(app) => renderAppIcon(app)}
          onWebSearch={(q) => {
            setDrawerQuery('');
            setDrawerOpen(false);
            executeWebSearch(q);
          }}
          onOpenVault={(spreadIdx) => {
            setDrawerQuery('');
            setEditingFavorites(false);
            setDrawerOpen(false);
            scrollPagerTo(unfoldedPagerRef, spreadIdx, setUnfoldedPage, unfoldedPage);
          }}
          onClose={() => {
            setDrawerQuery('');
            setEditingFavorites(false);
            setDrawerOpen(false);
          }}
        />
      )}

      {/* SAMSUNG ONE UI 7 QUICK PANEL + GOOD LOCK THEME PARK ICON PACKS */}
      {/* Floating One UI 7 Heads-Up Notification Banner */}
      {previewAlert && !quickPanelOpen && (
        <div className="oneui-headsup-banner" role="status" aria-live="polite">
          <span className="oneui-notif-app-icon">
            <MessageSquare size={16} color="#ffffff" />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#f8fafc' }}>
                {previewAlert.app} · {previewAlert.title}
              </span>
              <span style={{ fontSize: 10.5, color: 'rgba(248,250,252,0.62)' }}>{previewAlert.time}</span>
            </div>
            <div style={{ fontSize: 12, color: 'rgba(248,250,252,0.82)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {previewAlert.body}
            </div>
          </div>
          <button
            type="button"
            className="oneui-icon-hit"
            style={{ minWidth: 28, minHeight: 28, color: '#f8fafc' }}
            onClick={() => setPreviewAlert(null)}
            aria-label="Dismiss heads-up alert"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {quickPanelOpen && (
        <div
          className="oneui-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Samsung Quick Panel"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickPanelOpen(false);
          }}
        >
          <div className="oneui-qp-inner">
            <div className="oneui-qp-header">
              <div>
                <div style={{ fontSize: 16, fontWeight: 600 }} className="oneui-tabular">
                  {formatTime(now)} · {formatDate(now)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--oneui-text-secondary)' }}>
                  Battery {batteryPct}%{isCharging ? ' (Charging)' : ''}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('lock-screen')} aria-label="Lock Screen" title="Lock Screen">
                  <Lock size={18} />
                </button>
                <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('settings')} aria-label="Android Settings">
                  <Settings size={19} />
                </button>
                <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('samsung-home')} aria-label="Switch to Samsung Home">
                  <Power size={19} />
                </button>
                <button type="button" className="oneui-icon-hit" onClick={() => setQuickPanelOpen(false)} aria-label="Close Quick Panel">
                  <X size={19} />
                </button>
              </div>
            </div>

            {dailyTipsEnabled && (
              <div className="oneui-daily-tip-strip" aria-label="Daily Feature Reminder">
                <div className="oneui-daily-tip-copy">
                  <span className="oneui-daily-tip-tag">
                    <Compass size={10} /> TIP
                  </span>
                  <span className="oneui-daily-tip-text">{activeDailyTip.title}</span>
                </div>
                <div className="oneui-daily-tip-actions">
                  <button
                    type="button"
                    className="oneui-preview-chip is-on-chip"
                    onClick={() => handlePowerAction(activeDailyTip.actionId)}
                  >
                    Try
                  </button>
                  <button
                    type="button"
                    className="oneui-preview-chip"
                    onClick={() => {
                      hapticTick();
                      setDailyTipOffset((n) => n + 1);
                    }}
                    aria-label="Next feature tip"
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    className="oneui-preview-chip"
                    onClick={() => {
                      hapticTick();
                      setQuickPanelOpen(false);
                      setGuideOpen(true);
                    }}
                  >
                    Guide
                  </button>
                </div>
              </div>
            )}

            {/* Huawei-Inspired Super Suite: Health Check, SuperHub, Super Device Orb & Stealth Shield */}
            <div className="oneui-qp-card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Radio size={14} color="#e6c88a" />
                  Super Suite &amp; Device Care
                </span>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => {
                    hapticTick();
                    setQuickPanelOpen(false);
                    setGuideOpen(true);
                  }}
                >
                  <HelpCircle size={10} /> All Features
                </button>
              </div>
              <div className="oneui-suite-grid">
                <button
                  type="button"
                  className="oneui-routine-btn"
                  onClick={() => handlePowerAction('open-device-care')}
                >
                  <Wrench size={16} color="#2dd4bf" />
                  <span>Care · {effectiveDeviceHealth.score}</span>
                </button>
                <button
                  type="button"
                  className="oneui-routine-btn"
                  onClick={() => handlePowerAction('open-superhub')}
                >
                  <Layers size={16} color="#e6c88a" />
                  <span>SuperHub{superHubItems.length > 0 ? ` (${superHubItems.length})` : ''}</span>
                </button>
                <button
                  type="button"
                  className="oneui-routine-btn"
                  onClick={() => handlePowerAction('open-super-device')}
                >
                  <Radio size={16} color="#60a5fa" />
                  <span>Super Orb</span>
                </button>
                <button
                  type="button"
                  className={`oneui-routine-btn${stealthMode ? ' is-lock' : ''}`}
                  onClick={() => toggleStealthShield()}
                >
                  {stealthMode ? <EyeOff size={16} color="#fbbf24" /> : <Shield size={16} color="#f87171" />}
                  <span>{stealthMode ? 'Stealth ON' : 'Stealth'}</span>
                </button>
              </div>
            </div>

            {/* AI, Drive & PC Bridge Biometric Security Card */}
            <div className="oneui-qp-card" style={{ gap: 8 }} aria-label="AI, Drive and PC Bridge Security">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Fingerprint size={14} color="#e6c88a" />
                  AI &amp; Drive Fingerprint Lock
                </span>
                <button
                  type="button"
                  className={`oneui-preview-chip${aiGateMode !== 'off' ? ' is-on-chip' : ''}`}
                  onClick={() => {
                    hapticSwitch();
                    aiGateSessionUntilRef.current = 0;
                    setAiGateMode((prev) => {
                      const next = prev === 'every-tap' ? '5min' : prev === '5min' ? 'off' : 'every-tap';
                      try {
                        localStorage.setItem('cham.fold.aiGateMode', next);
                      } catch {
                        // ignore
                      }
                      showToast(
                        next === 'every-tap'
                          ? 'Antigravity, Drive & Gemini: Fingerprint Every Tap'
                          : next === '5min'
                            ? 'Antigravity, Drive & Gemini: 5-Min Fingerprint Pass'
                            : 'AI & Drive Fingerprint Gate paused'
                      );
                      return next;
                    });
                  }}
                >
                  {aiGateMode === 'every-tap' ? 'Every Tap' : aiGateMode === '5min' ? '5-Min Pass' : 'Off'}
                </button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>
                Protects <strong>Antigravity</strong>, <strong>Google Drive</strong> &amp; <strong>Gemini</strong> · Tailscale IP prioritized before LAN.
              </div>
              <div className="cham-bridge-token-row">
                <input
                  type="password"
                  className="cham-bridge-token-input"
                  value={bridgeTokenDraft}
                  onChange={(e) => setBridgeTokenDraft(e.target.value)}
                  placeholder={bridgeTokenPaired ? 'Token paired (paste new to rotate)' : 'Paste token from bridge-token.txt'}
                  aria-label="PC Bridge auth token"
                />
                <button
                  type="button"
                  className="cham-bridge-token-btn"
                  onClick={() => {
                    const clean = bridgeTokenDraft.trim();
                    if (!clean) {
                      showToast('Paste your PC Bridge token first');
                      return;
                    }
                    setBridgeTokenDraft('');
                    setBridgeTokenPaired(true);
                    try {
                      localStorage.setItem('cham.fold.bridgeTokenPaired', '1');
                    } catch {
                      // ignore
                    }
                    triggerSystem('set-pc-bridge-token', clean, undefined, true);
                  }}
                >
                  {bridgeTokenPaired ? 'Update' : 'Pair'}
                </button>
              </div>
            </div>

            {/* Live One UI 7 Notification Shade Stack */}
            <div className="oneui-qp-card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Bell size={14} color="var(--oneui-blue-active)" />
                  Notifications ({notifications.items.length + (previewAlert ? 1 : 0)})
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {notifications.items.length > 0 && (
                    <button
                      type="button"
                      className="oneui-preview-chip"
                      onClick={() => triggerSystem('clear-notifications')}
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    className="oneui-preview-chip"
                    onClick={() => {
                      hapticTick();
                      setPreviewAlert({
                        id: `demo-${Date.now()}`,
                        app: 'Messages',
                        title: 'Chase · Galaxy Z Fold 6',
                        body: 'Moonlight 120Hz host is online and Google Fit synced 7,340 steps.',
                        time: 'now',
                      });
                    }}
                  >
                    <Bell size={10} /> Test Alert
                  </button>
                </div>
              </div>
              {previewAlert && (
                <div className="oneui-notif-item">
                  <span className="oneui-notif-app-icon">
                    <MessageSquare size={15} color="#ffffff" />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{previewAlert.title}</span>
                      <span style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)' }}>{previewAlert.time}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)', marginTop: 2 }}>
                      {previewAlert.body}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="oneui-icon-hit"
                    style={{ minWidth: 26, minHeight: 26 }}
                    onClick={() => setPreviewAlert(null)}
                    aria-label="Dismiss notification"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}
              {notifications.items.slice(0, 3).map((note) => (
                <div key={note.key} className="oneui-notif-item">
                  <span className="oneui-notif-app-icon">
                    <Bell size={14} color="#ffffff" />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600 }}>{note.title || note.packageName}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {note.text}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="oneui-icon-hit"
                    style={{ minWidth: 26, minHeight: 26 }}
                    onClick={() => triggerSystem('dismiss-notification', note.key)}
                    aria-label={`Dismiss ${note.appName}`}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
              {notifications.items.length === 0 && !previewAlert && (
                <div style={{ fontSize: 12, color: 'var(--oneui-text-secondary)' }}>
                  No active alerts. Tap <strong>Test Alert</strong> to preview a One UI 7 heads-up notification.
                </div>
              )}
            </div>

            {/* 1-Tap Z Fold 6 Routines & Panic Privacy Lock */}
            <div className="oneui-qp-card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Rocket size={14} color="var(--oneui-blue-active)" />
                  1-Tap Routines &amp; Privacy
                </span>
                <span style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)' }}>2x Tap Space = Lock</span>
              </div>
              <div className="oneui-routine-grid">
                <button type="button" className="oneui-routine-btn" onClick={() => runRoutine('drive')}>
                  <Car size={16} color="#f59e0b" />
                  <span>Drive</span>
                </button>
                <button type="button" className="oneui-routine-btn" onClick={() => runRoutine('gaming')}>
                  <Gamepad2 size={16} color="#4ade80" />
                  <span>Gaming</span>
                </button>
                <button type="button" className="oneui-routine-btn" onClick={() => runRoutine('creator')}>
                  <Video size={16} color="#60a5fa" />
                  <span>Creator</span>
                </button>
                <button type="button" className="oneui-routine-btn is-lock" onClick={triggerPrivacyLock}>
                  <ShieldCheck size={16} color="#f87171" />
                  <span>Lock Vaults</span>
                </button>
              </div>
            </div>

            {/* 1-Tap Utilities & Settings Quick Row */}
            <div className="oneui-qp-card" style={{ gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Settings size={14} color="var(--oneui-blue-active)" />
                  Utilities &amp; Settings
                </span>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => triggerSystem('roomba-cleanup')}
                >
                  RAM Clean
                </button>
              </div>
              <div className="oneui-util-row">
                {UTILITY_APPS.slice(0, 6).map((util) => {
                  const visual = visualForApp(util.name);
                  return (
                    <button
                      key={util.id}
                      type="button"
                      className="oneui-util-btn"
                      onClick={() => {
                        hapticTick();
                        if (util.id === 'u-settings') {
                          triggerSystem('settings');
                        } else if (util.id === 'u-tvremotes') {
                          triggerSystem('magic-remote');
                        } else if (util.id === 'u-care') {
                          handlePowerAction('open-device-care');
                        } else if (util.id === 'u-calc') {
                          triggerSystem(
                            'launch-emulator',
                            'com.sec.android.app.popupcalculator|com.google.android.calculator::https://play.google.com/store/apps/details?id=com.sec.android.app.popupcalculator',
                            0
                          );
                        } else if (util.id === 'u-clock') {
                          triggerSystem(
                            'launch-emulator',
                            'com.sec.android.app.clockpackage|com.google.android.deskclock::https://play.google.com/store/apps/details?id=com.sec.android.app.clockpackage',
                            0
                          );
                        } else if (util.id === 'u-files') {
                          triggerSystem(
                            'launch-emulator',
                            'com.sec.android.app.myfiles|com.google.android.apps.nbu.files::https://play.google.com/store/apps/details?id=com.sec.android.app.myfiles',
                            0
                          );
                        } else if (util.id === 'u-rec') {
                          triggerSystem(
                            'launch-emulator',
                            'com.sec.android.app.voicenote|com.google.android.apps.recorder::https://play.google.com/store/apps/details?id=com.sec.android.app.voicenote',
                            0
                          );
                        } else {
                          launchApp(util);
                        }
                      }}
                    >
                      <span className={`oneui-squircle is-taskbar ${resolveRealIcon(util) ? 'has-real-icon' : ''}`} style={{ ...(resolveRealIcon(util) ? { background: 'transparent' } : { background: visual.bg }), ['--linex-color' as string]: visual.accent }}>
                        {(() => {
                          const realIcon = resolveRealIcon(util);
                          return realIcon && iconPack === 'oneui7' ? (
                            <img src={realIcon} alt="" width={40} height={40} className="oneui-real-icon-img" onError={() => markIconFailed(realIcon)} />
                          ) : (
                            renderGlyph(visual, 18, iconPack)
                          );
                        })()}
                      </span>
                      <span className="oneui-util-label">
                        {util.name.replace('Voice ', '').replace('Device ', '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Tap Native Samsung System Shade Access */}
            <div className="oneui-qp-shade-bar">
              <button
                type="button"
                className="oneui-qp-shade-btn is-primary"
                onClick={() => triggerSystem('samsung-quick-settings')}
              >
                <ChevronDown size={15} />
                <span>Samsung Quick Settings</span>
              </button>
              <button
                type="button"
                className="oneui-qp-shade-btn"
                onClick={() => triggerSystem('samsung-notifications')}
              >
                <Bell size={14} />
                <span>System Alerts</span>
              </button>
              <button
                type="button"
                className={`oneui-qp-shade-btn ${awakeOn ? 'is-primary' : ''}`}
                onClick={() => triggerSystem('toggle-awake')}
                aria-label="Toggle keep screen on"
                title="Keep Screen On"
              >
                <Sun size={14} />
                <span>{awakeOn ? 'Awake' : 'Keep On'}</span>
              </button>
            </div>

            <div className="oneui-qp-top2">
              <button type="button" className="oneui-qp-wide-pill is-on" onClick={() => triggerSystem('wifi-settings')}>
                <Wifi size={20} />
                <span>Wi-Fi</span>
              </button>
              <button type="button" className="oneui-qp-wide-pill is-on" onClick={() => triggerSystem('bt-settings')}>
                <Bluetooth size={20} />
                <span>Bluetooth</span>
              </button>
            </div>

            <div className="oneui-qp-card">
              <div className="oneui-qp-grid">
                <button
                  type="button"
                  className={`oneui-qp-toggle ${ringerMode === 'normal' ? 'is-on' : ''}`}
                  onClick={() => triggerSystem('cycle-ringer')}
                >
                  <span className="oneui-qp-circle">
                    {ringerMode === 'silent' ? <BellOff size={20} /> : <Bell size={20} />}
                  </span>
                  <span className="oneui-qp-label">
                    {ringerMode === 'normal' ? 'Sound' : ringerMode === 'vibrate' ? 'Vibrate' : 'Mute'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`oneui-qp-toggle ${torchOn ? 'is-on' : ''}`}
                  onClick={() => triggerSystem('toggle-torch')}
                >
                  <span className="oneui-qp-circle"><Flashlight size={20} /></span>
                  <span className="oneui-qp-label">Flashlight</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('screen-record')}>
                  <span className="oneui-qp-circle"><Video size={20} /></span>
                  <span className="oneui-qp-label">Screen Rec</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('hotspot-settings')}>
                  <span className="oneui-qp-circle"><Radio size={20} /></span>
                  <span className="oneui-qp-label">Hotspot</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('mobile-data-settings')}>
                  <span className="oneui-qp-circle"><Signal size={20} /></span>
                  <span className="oneui-qp-label">Mobile Data</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('dnd-settings')}>
                  <span className="oneui-qp-circle"><Moon size={20} /></span>
                  <span className="oneui-qp-label">DND</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('nfc-settings')}>
                  <span className="oneui-qp-circle"><Wallet size={20} /></span>
                  <span className="oneui-qp-label">NFC</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('airplane-settings')}>
                  <span className="oneui-qp-circle"><Plane size={20} /></span>
                  <span className="oneui-qp-label">Airplane</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('samsung-dex')}>
                  <span className="oneui-qp-circle"><Laptop size={20} /></span>
                  <span className="oneui-qp-label">DeX</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('samsung-smart-view')}>
                  <span className="oneui-qp-circle"><Smartphone size={20} /></span>
                  <span className="oneui-qp-label">Smart View</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('samsung-link-windows')}>
                  <span className="oneui-qp-circle"><Monitor size={20} /></span>
                  <span className="oneui-qp-label">Link to Win</span>
                </button>
                <button type="button" className="oneui-qp-toggle" onClick={() => triggerSystem('game-mode')}>
                  <span className="oneui-qp-circle"><Gamepad2 size={20} /></span>
                  <span className="oneui-qp-label">Game Mode</span>
                </button>
              </div>
            </div>

            <div className="oneui-qp-card" onTouchStart={(e) => e.stopPropagation()}>
              <label className="oneui-slider-row">
                <span className="oneui-sr-only">Brightness</span>
                <Sun size={18} color="var(--oneui-blue-active)" />
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={brightness}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setLocalBrightness(v);
                    triggerSystem('set-brightness', undefined, v);
                  }}
                />
                <span className="oneui-tabular" style={{ fontSize: 12, textAlign: 'right' }}>{brightness}%</span>
              </label>

              <label className="oneui-slider-row">
                <span className="oneui-sr-only">Volume</span>
                <Volume2 size={18} color="var(--oneui-blue-active)" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setLocalVolume(v);
                    triggerSystem('set-volume', undefined, v);
                  }}
                />
                <span className="oneui-tabular" style={{ fontSize: 12, textAlign: 'right' }}>{volume}%</span>
              </label>
            </div>

            {/* Good Lock Theme Park & Home Up Personalization */}
            <div className="oneui-qp-card" style={{ gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Theme Park & Home Up</span>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => {
                    hapticSwitch();
                    setHideLabels((v) => !v);
                  }}
                >
                  {hideLabels ? 'Labels: Off' : 'Labels: On'}
                </button>
              </div>
              <div className="oneui-pack-grid">
                {(
                  [
                    ['oneui7', 'One UI 7'],
                    ['monet', 'Monet'],
                    ['nothing', 'Nothing'],
                    ['linex', 'LineX'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`oneui-pack-btn ${iconPack === id ? 'is-active' : ''}`}
                    onClick={() => {
                      hapticTick();
                      setIconPack(id);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Accent Color Swatches */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>Accent</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(
                    [
                      ['blue', '#3e8bff'],
                      ['brass', '#c9a45c'],
                      ['emerald', '#10b981'],
                      ['crimson', '#e11d48'],
                      ['mono', '#e2e8f0'],
                    ] as const
                  ).map(([id, hex]) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={`Accent ${id}`}
                      onClick={() => {
                        hapticTick();
                        setAccent(id);
                      }}
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        backgroundColor: hex,
                        border: accent === id ? '2.5px solid #ffffff' : '1px solid rgba(255,255,255,0.25)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Icon Shape & Icon Size */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>Shape</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(
                    [
                      ['squircle', 'Squircle'],
                      ['circle', 'Circle'],
                      ['rounded', 'Square'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="oneui-preview-chip"
                      style={iconShape === id ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                      onClick={() => setIconShape(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>Icon Size</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(
                    [
                      ['compact', 'Compact'],
                      ['standard', 'Standard'],
                      ['large', 'Large'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="oneui-preview-chip"
                      style={iconSize === id ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                      onClick={() => setIconSize(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Widget Glass Opacity Slider */}
              <label className="oneui-slider-row">
                <span style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)' }}>Glass</span>
                <input
                  type="range"
                  min={22}
                  max={90}
                  value={glassOpacity}
                  onChange={(e) => setGlassOpacity(Number(e.target.value))}
                />
                <span className="oneui-tabular" style={{ fontSize: 11.5, textAlign: 'right' }}>{glassOpacity}%</span>
              </label>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>Cover Layout</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`oneui-preview-chip ${coverStyle === 'spreads' ? 'is-active' : ''}`}
                    style={coverStyle === 'spreads' ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                    onClick={() => {
                      hapticSwitch();
                      setCoverStyle('spreads');
                    }}
                  >
                    All 12 Pages
                  </button>
                  <button
                    type="button"
                    className={`oneui-preview-chip ${coverStyle === 'niagara' ? 'is-active' : ''}`}
                    style={coverStyle === 'niagara' ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                    onClick={() => {
                      hapticSwitch();
                      setCoverStyle('niagara');
                    }}
                  >
                    Niagara A–Z
                  </button>
                </div>
              </div>
            </div>

            {/* Daily Auto-Rotating Background + Independent Cover/Unfolded Motion GIF Playlist */}
            <div className="oneui-qp-card" style={{ gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Daily Background & Motion GIFs</div>
                  <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>
                    {dailyRotate
                      ? motionWallpapers.length > 0
                        ? `Rotating ${motionWallpapers.length} Motion GIF(s) daily`
                        : 'Auto-rotating 7 daily Fold backdrops'
                      : `Target: ${wallpaperTarget.toUpperCase()}`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button
                    type="button"
                    className="oneui-preview-chip"
                    style={dailyRotate ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                    onClick={() => {
                      hapticSwitch();
                      setDailyRotate((v) => !v);
                    }}
                  >
                    {dailyRotate ? 'Daily: On' : 'Daily: Off'}
                  </button>
                  {dailyRotate && (
                    <button
                      type="button"
                      className="oneui-preview-chip"
                      onClick={() => {
                        hapticTick();
                        setDayOffset((d) => d + 1);
                      }}
                    >
                      Next
                    </button>
                  )}
                </div>
              </div>

              {/* Independent Cover vs Unfolded Target Selector */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>2D Retro Motion</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(
                    [
                      ['all', 'All Screens'],
                      ['gaming', 'Gaming'],
                      ['off', 'Off'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="oneui-preview-chip"
                      style={retroMotionMode === id ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                      onClick={() => {
                        hapticTick();
                        setRetroMotionMode(id);
                        try {
                          localStorage.setItem('cham.fold.retroMotion', id);
                        } catch {
                          // ignore
                        }
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>Apply To</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(
                    [
                      ['both', 'Both'],
                      ['cover', 'Cover Only'],
                      ['unfolded', 'Unfolded'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="oneui-preview-chip"
                      style={wallpaperTarget === id ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                      onClick={() => setWallpaperTarget(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {(
                  [
                    ['fold-blue', 'Blue', 'linear-gradient(145deg, #173a82, #070d1c)'],
                    ['fold-emerald', 'Emerald', 'linear-gradient(145deg, #1b5c48, #071310)'],
                    ['fold-bronze', 'Bronze', 'linear-gradient(145deg, #694d2c, #120e0a)'],
                    ['fold-black', 'OLED', 'linear-gradient(145deg, #1f242e, #050608)'],
                  ] as const
                ).map(([id, label, bg]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyWallpaperChoice(id)}
                    style={{
                      height: 36,
                      borderRadius: 12,
                      border: effectiveWallpaper === id ? '2px solid var(--oneui-blue-active)' : '1px solid var(--oneui-border)',
                      background: bg,
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label
                className="oneui-pack-btn"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Plus size={14} /> Add Motion GIF / Photo to Daily Playlist
                <input
                  type="file"
                  accept="image/gif,image/webp,image/*"
                  multiple
                  onChange={handleWallpaperUpload}
                  style={{ display: 'none' }}
                />
              </label>

              {motionWallpapers.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {motionWallpapers.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 10px',
                        borderRadius: 12,
                        backgroundColor: 'rgba(255,255,255,0.06)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDailyRotate(false);
                          setSelectedMotionId(item.id);
                          setWallpaper('motion');
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          border: 0,
                          background: 'transparent',
                          textAlign: 'left',
                          fontSize: 12,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                        }}
                      >
                        {item.name}
                      </button>
                      <button
                        type="button"
                        className="oneui-icon-hit"
                        style={{ minWidth: 28, minHeight: 28 }}
                        onClick={() => handleDeleteMotion(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="oneui-pack-btn"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                onClick={() => {
                  hapticTick();
                  setQuickPanelOpen(false);
                  setGifFolderOpen(true);
                }}
              >
                <Film size={14} color="#d4b475" /> Open Cham GIFs Folder ({allChamGifs.length})
              </button>
            </div>

            {/* Keyboard & Auto-Terminal IME Controller */}
            <div className="oneui-qp-card" style={{ gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Keyboard size={14} color="#d4b475" /> Keyboard &amp; Terminal IME
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>
                    Active: {keyboardStatus.activeLabel}
                    {keyboardStatus.canAutoSwitch && keyboardStatus.accessibilityEnabled
                      ? ' · Auto-Terminal Ready'
                      : ' · CLI Quick-Bar Built In'}
                  </div>
                </div>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  style={
                    keyboardStatus.autoTerminalEnabled
                      ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' }
                      : undefined
                  }
                  onClick={() => {
                    hapticSwitch();
                    if (isNativeHost()) {
                      triggerSystem('toggle-auto-terminal-kb');
                    } else {
                      setKeyboardStatus((prev) => ({ ...prev, autoTerminalEnabled: !prev.autoTerminalEnabled }));
                    }
                  }}
                >
                  {keyboardStatus.autoTerminalEnabled ? 'Auto-CLI: On' : 'Auto-CLI: Off'}
                </button>
              </div>

              <div className="oneui-kb-grid">
                <button
                  type="button"
                  className={`oneui-pack-btn ${keyboardStatus.gboardEnabled ? 'is-active' : ''}`}
                  onClick={() => triggerSystem('open-gboard')}
                >
                  {keyboardStatus.hasGboard ? 'Gboard (Ready)' : 'Get Google Keyboard'}
                </button>
                <button
                  type="button"
                  className={`oneui-pack-btn ${keyboardStatus.unexpectedEnabled ? 'is-active' : ''}`}
                  onClick={() => triggerSystem('open-terminal-kb')}
                >
                  {keyboardStatus.hasUnexpected ? 'Unexpected CLI (Ready)' : 'Get Terminal Keyboard'}
                </button>
                <button
                  type="button"
                  className="oneui-pack-btn"
                  onClick={() => triggerSystem('switch-keyboard')}
                >
                  Switch Keyboard Now
                </button>
                <button
                  type="button"
                  className="oneui-pack-btn"
                  onClick={() => triggerSystem('keyboard-settings')}
                >
                  Keyboard Settings
                </button>
              </div>

              {!keyboardStatus.canAutoSwitch && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 2 }}>
                  <span style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)', lineHeight: 1.35 }}>
                    Want silent auto-swap in terminals? Run 1-line ADB grant once (or use the 1-tap nav keyboard icon).
                  </span>
                  <button
                    type="button"
                    className="oneui-preview-chip"
                    style={{ flexShrink: 0 }}
                    onClick={copyAdbKeyboardCmd}
                  >
                    <Copy size={10} /> Copy ADB
                  </button>
                </div>
              )}
            </div>

            {/* Wake PC Away From Desk (LAN Wake-on-LAN + Tailscale Home Relay + Smart Plug) */}
            <div className="oneui-qp-card" style={{ gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Power size={14} color="#4ade80" /> Wake PC Away From Desk
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--oneui-text-secondary)' }}>
                    champc ·{' '}
                    {pcStatus.online === true
                      ? `Online (${pcStatus.host || 'LAN'}${pcStatus.latencyMs ? ` · ${pcStatus.latencyMs}ms` : ''})`
                      : pcStatus.online === false
                        ? 'Sleeping / Off'
                        : 'Ethernet & Wi-Fi WoL Ready'}
                  </div>
                </div>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  style={wolConfigOpen ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                  onClick={() => {
                    hapticTick();
                    setWolConfigOpen((v) => !v);
                  }}
                >
                  {wolConfigOpen ? 'Hide' : 'Setup'}
                </button>
              </div>

              <div className="oneui-wol-grid">
                <button
                  type="button"
                  className="oneui-pack-btn is-active"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={triggerWakePc}
                >
                  <Power size={13} /> Wake champc
                </button>
                <button
                  type="button"
                  className="oneui-pack-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={triggerPingPc}
                >
                  <RefreshCw size={12} /> Ping PC
                </button>
                <button
                  type="button"
                  className="oneui-pack-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => triggerSystem('google-home')}
                >
                  <Home size={12} /> Smart Plug
                </button>
              </div>

              {wolConfigOpen && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2 }}>
                  <label className="oneui-wol-field">
                    <span>PC MACs (Ethernet + Wi-Fi)</span>
                    <input
                      type="text"
                      className="oneui-wol-input"
                      value={wolConfig.macs}
                      onChange={(e) => updateWolConfig({ macs: e.target.value })}
                    />
                  </label>
                  <label className="oneui-wol-field">
                    <span>LAN Broadcast IP</span>
                    <input
                      type="text"
                      className="oneui-wol-input"
                      value={wolConfig.broadcast}
                      onChange={(e) => updateWolConfig({ broadcast: e.target.value })}
                    />
                  </label>
                  <label className="oneui-wol-field">
                    <span>Away-From-Home Relay URL (5G / Tailscale Fold 3)</span>
                    <input
                      type="url"
                      className="oneui-wol-input"
                      placeholder="http://100.120.191.102:8769/wake"
                      value={wolConfig.relayUrl}
                      onChange={(e) => updateWolConfig({ relayUrl: e.target.value })}
                    />
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 10.5, color: 'var(--oneui-text-secondary)', lineHeight: 1.35 }}>
                      Run on a spare home phone (e.g. Fold 3 on Wi-Fi + Tailscale) to relay 5G wakes:
                    </span>
                    <button
                      type="button"
                      className="oneui-preview-chip"
                      style={
                        pcStatus.relayActive
                          ? { borderColor: 'var(--oneui-green)', color: 'var(--oneui-green)', flexShrink: 0 }
                          : { flexShrink: 0 }
                      }
                      onClick={() => {
                        hapticSwitch();
                        if (isNativeHost()) {
                          triggerSystem('toggle-wol-relay', wolConfig.macs);
                        } else {
                          setPcStatus((prev) => ({ ...prev, relayActive: !prev.relayActive }));
                        }
                      }}
                    >
                      {pcStatus.relayActive ? 'Relay :8769 ON' : 'Start Relay'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Motion & Automations + PC Bridge (Wired to MainActivity.kt setAutomations) */}
            <div className="oneui-qp-card" style={{ gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Motion, Antigravity & PC Bridge</span>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => triggerSystem('antigravity')}
                >
                  <Rocket size={11} /> Antigravity
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)' }}>Shake Action</span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {(
                    [
                      ['camera', 'Cam'],
                      ['burst10', 'Burst'],
                      ['screenshot', 'Shot'],
                      ['flashlight', 'Torch'],
                      ['off', 'Off'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="oneui-preview-chip"
                      style={automations.shakeAction === id ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                      onClick={() => setAutomations((prev) => ({ ...prev, shakeAction: id }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {(
                  [
                    ['autoPopDoorbell', 'Doorbell Pop'],
                    ['pocketSmartEnabled', 'Pocket Smart'],
                    ['autoDropScreenshots', 'Auto-Drop Shots'],
                    ['batteryCapAlert', 'Battery Alert'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className="oneui-preview-chip"
                    style={automations[key] ? { borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' } : undefined}
                    onClick={() => {
                      hapticSwitch();
                      setAutomations((prev) => ({ ...prev, [key]: !prev[key] }));
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <label htmlFor="oneui-pc-bridge" className="oneui-sr-only">
                  PC Bridge URL
                </label>
                <input
                  id="oneui-pc-bridge"
                  type="url"
                  value={automations.pcBridgeUrl}
                  onChange={(e) => setAutomations((prev) => ({ ...prev, pcBridgeUrl: e.target.value }))}
                  placeholder="http://192.168.1.67:4179"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 34,
                    borderRadius: 10,
                    border: '1px solid var(--oneui-border)',
                    backgroundColor: 'rgba(0,0,0,0.25)',
                    padding: '0 10px',
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => triggerSystem('samsung-interpreter')}
                >
                  Interpreter
                </button>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  onClick={() => triggerSystem('samsung-secure-folder')}
                >
                  Knox
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ORIGIN / SUPER ISLAND EXPANDED FLOATING CARD */}
      {islandExpanded && (
        <div className="oneui-island-expanded" role="dialog" aria-label="Super Island Controls">
          <div className="oneui-widget-head">
            <span className="oneui-widget-eyebrow">Super Island</span>
            <button
              type="button"
              className="oneui-icon-hit"
              style={{ minWidth: 28, minHeight: 28 }}
              onClick={() => setIslandExpanded(false)}
              aria-label="Close Super Island"
            >
              <X size={15} />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {notifications.nowPlaying?.title || `${weather.tempF}° ${weather.condition}`}
              </div>
              <div style={{ fontSize: 12, color: 'var(--oneui-text-secondary)' }}>
                {notifications.nowPlaying?.artist || `Battery ${batteryPct}% · ${isCharging ? 'Charging' : 'Ready'}`}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('media-prev')} aria-label="Previous">
                <SkipBack size={16} />
              </button>
              <button
                type="button"
                className="oneui-icon-hit"
                style={{ backgroundColor: '#dc2626', color: '#ffffff' }}
                onClick={toggleYouTubeMusicPlay}
                aria-label={isMediaPlaying ? 'Pause music' : 'Play YouTube Music'}
              >
                {isMediaPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button type="button" className="oneui-icon-hit" onClick={() => triggerSystem('media-next')} aria-label="Next">
                <SkipForward size={16} />
              </button>
            </div>
          </div>
          <div className="oneui-atomic-row">
            <button
              type="button"
              className={`oneui-atomic-pill ${timerSec > 0 ? 'is-on' : ''}`}
              onClick={() => setTimerSec((s) => (s > 0 ? 0 : 300))}
            >
              <Timer size={15} />
              <span>{timerSec > 0 ? formatTimer(timerSec) : '5m'}</span>
            </button>
            <button
              type="button"
              className={`oneui-atomic-pill ${torchOn ? 'is-on' : ''}`}
              onClick={() => triggerSystem('toggle-torch')}
            >
              <Flashlight size={15} />
              <span>Torch</span>
            </button>
            <button
              type="button"
              className={`oneui-atomic-pill ${ringerMode !== 'normal' ? 'is-on' : ''}`}
              onClick={() => triggerSystem('cycle-ringer')}
            >
              {ringerMode === 'silent' ? <BellOff size={15} /> : <Bell size={15} />}
              <span>{ringerMode === 'normal' ? 'Sound' : ringerMode === 'vibrate' ? 'Vibe' : 'Mute'}</span>
            </button>
            <button
              type="button"
              className="oneui-atomic-pill"
              onClick={() => {
                setIslandExpanded(false);
                triggerWakePc();
              }}
            >
              <Power size={15} color="#4ade80" />
              <span>Wake PC</span>
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="oneui-widget-eyebrow">1-Tap Routines &amp; Privacy</span>
            <div className="oneui-routine-grid">
              <button type="button" className="oneui-routine-btn" onClick={() => runRoutine('drive')}>
                <Car size={15} color="#f59e0b" />
                <span>Drive</span>
              </button>
              <button type="button" className="oneui-routine-btn" onClick={() => runRoutine('gaming')}>
                <Gamepad2 size={15} color="#4ade80" />
                <span>Gaming</span>
              </button>
              <button type="button" className="oneui-routine-btn" onClick={() => runRoutine('creator')}>
                <Video size={15} color="#60a5fa" />
                <span>Creator</span>
              </button>
              <button type="button" className="oneui-routine-btn is-lock" onClick={triggerPrivacyLock}>
                <ShieldCheck size={15} color="#f87171" />
                <span>Lock Vaults</span>
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="oneui-widget-eyebrow">Focus Modes</span>
            <div className="oneui-atomic-row">
              {(
                [
                  ['normal', 'Normal'],
                  ['study', 'Study'],
                  ['gaming', 'Gaming'],
                  ['night', 'Night'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`oneui-atomic-pill ${focusMode === id ? 'is-on' : ''}`}
                  style={{ minHeight: 38 }}
                  onClick={() => applyFocusMode(id)}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM SPLIT-SCREEN PAIR BUILDER MODAL */}
      {pairBuilderOpen && (
        <div
          className="oneui-overlay"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.56)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Create Split-Screen App Pair"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPairBuilderOpen(false);
          }}
        >
          <div className="oneui-folder-modal" style={{ width: 'min(92vw, 380px)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 17, fontWeight: 600 }}>
                {pairMode === 'tri' ? 'New Tri-Screen (3 Apps)' : 'New Dual-Screen Pair'}
              </strong>
              <button
                type="button"
                className="oneui-icon-hit"
                onClick={() => setPairBuilderOpen(false)}
                aria-label="Close Pair Builder"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`oneui-pack-btn ${pairMode === 'dual' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setPairMode('dual')}
              >
                Dual (2 Apps)
              </button>
              <button
                type="button"
                className={`oneui-pack-btn ${pairMode === 'tri' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setPairMode('tri')}
              >
                Tri (3 Apps)
              </button>
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <span style={{ color: 'var(--oneui-text-secondary)' }}>Left Main App</span>
              <select
                value={pairAppA}
                onChange={(e) => setPairAppA(e.target.value)}
                style={{
                  height: 44,
                  borderRadius: 12,
                  border: '1px solid var(--oneui-border)',
                  backgroundColor: '#161a24',
                  color: 'var(--oneui-text)',
                  padding: '0 10px',
                  fontSize: 14,
                }}
              >
                <option value="">Choose first app...</option>
                {[...MY_CUSTOM_APKS, ...UTILITY_APPS, ...appsList].map((a) => (
                  <option key={`a-${a.id}`} value={a.path}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <span style={{ color: 'var(--oneui-text-secondary)' }}>
                {pairMode === 'tri' ? 'Top-Right App' : 'Right App'}
              </span>
              <select
                value={pairAppB}
                onChange={(e) => setPairAppB(e.target.value)}
                style={{
                  height: 44,
                  borderRadius: 12,
                  border: '1px solid var(--oneui-border)',
                  backgroundColor: '#161a24',
                  color: 'var(--oneui-text)',
                  padding: '0 10px',
                  fontSize: 14,
                }}
              >
                <option value="">Choose second app...</option>
                {[...MY_CUSTOM_APKS, ...UTILITY_APPS, ...appsList].map((a) => (
                  <option key={`b-${a.id}`} value={a.path}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            {pairMode === 'tri' && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                <span style={{ color: 'var(--oneui-text-secondary)' }}>Bottom-Right App</span>
                <select
                  value={pairAppC}
                  onChange={(e) => setPairAppC(e.target.value)}
                  style={{
                    height: 44,
                    borderRadius: 12,
                    border: '1px solid var(--oneui-border)',
                    backgroundColor: '#161a24',
                    color: 'var(--oneui-text)',
                    padding: '0 10px',
                    fontSize: 14,
                  }}
                >
                  <option value="">Choose third app...</option>
                  {[...MY_CUSTOM_APKS, ...UTILITY_APPS, ...appsList].map((a) => (
                    <option key={`c-${a.id}`} value={a.path}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              className="oneui-pack-btn is-active"
              style={{ minHeight: 44 }}
              onClick={saveCustomPair}
            >
              {pairMode === 'tri' ? 'Save Tri-Screen Config' : 'Save Dual Pair'}
            </button>
          </div>
        </div>
      )}

      {/* EMULATORS EXPANDED FOLDER POPUP */}
      {emuModalOpen && (
        <div
          className="oneui-overlay"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.56)' }}
          role="dialog"
          aria-modal="true"
          aria-label="1-Click Emulators"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEmuModalOpen(false);
          }}
        >
          <div className="oneui-folder-modal" style={{ width: 'min(92vw, 390px)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ fontSize: 18, fontWeight: 600 }}>1-Click Emulators</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="oneui-preview-chip"
                  style={autoGameMode ? { borderColor: 'var(--oneui-green)', color: 'var(--oneui-green)' } : undefined}
                  onClick={() => setAutoGameMode((v) => !v)}
                >
                  {autoGameMode ? 'Game Mode: On' : 'Game Mode: Off'}
                </button>
                <button
                  type="button"
                  className="oneui-icon-hit"
                  onClick={() => setEmuModalOpen(false)}
                  aria-label="Close Emulators"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
              {EMULATORS.map((emu) => (
                <button
                  key={emu.id}
                  type="button"
                  className="oneui-app-btn"
                  onClick={() => launchEmulator(emu)}
                >
                  <span
                    className="oneui-squircle"
                    style={{ background: emu.bg, ['--linex-color' as string]: emu.accent }}
                  >
                    <Gamepad2 size={24} color="#ffffff" />
                  </span>
                  <span className="oneui-app-name">{emu.name}</span>
                  <span style={{ fontSize: 9.5, color: 'var(--oneui-text-muted)' }}>{emu.system}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ONE UI LONG-PRESS APP CONTEXT MENU + PHONE / MESSAGES / GMAIL LAST-2 QUICK PEEK */}
      {contextApp && (() => {
        const peek = getPeekAlertsFor(contextApp);
        return (
        <div
          className="oneui-overlay"
          style={{ backgroundColor: 'rgba(6, 9, 16, 0.56)' }}
          role="dialog"
          aria-modal="true"
          aria-label={`App options for ${contextApp.name}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setContextApp(null);
          }}
        >
          <div className="oneui-ctx-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 4 }}>
              <strong style={{ fontSize: 16, fontWeight: 600 }}>{contextApp.name}</strong>
              <button
                type="button"
                className="oneui-icon-hit"
                onClick={() => setContextApp(null)}
                aria-label="Close App Menu"
              >
                <X size={16} />
              </button>
            </div>

            {peek.channel && (
              <div className="oneui-peek-panel" aria-label={`Last 2 ${contextApp.name} notifications`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'var(--oneui-blue-active)' }}>
                    Last 2 {contextApp.name} Alerts
                  </span>
                  <button
                    type="button"
                    className="oneui-preview-chip"
                    onClick={() => {
                      const target = contextApp;
                      setContextApp(null);
                      launchApp(target);
                    }}
                  >
                    Open App
                  </button>
                </div>

                {peek.items.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '6px 2px' }}>
                    <span style={{ fontSize: 12, color: 'var(--oneui-text-secondary)' }}>
                      No recent {contextApp.name.toLowerCase()} notifications right now.
                    </span>
                    {peek.needsAccess && (
                      <button
                        type="button"
                        className="oneui-preview-chip"
                        style={{ alignSelf: 'flex-start', borderColor: 'var(--oneui-blue-active)', color: 'var(--oneui-blue-active)' }}
                        onClick={() => {
                          setContextApp(null);
                          triggerSystem(peek.channel === 'gmail' ? 'notification-access' : 'request-comms-perms');
                        }}
                      >
                        Enable Live {contextApp.name} Peek
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {peek.items.map((item) => (
                      <div key={item.id} className="oneui-peek-row">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                            <span style={{ fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.title}
                            </span>
                            <span style={{ fontSize: 10, color: 'var(--oneui-text-muted)', flexShrink: 0 }}>
                              {item.time}
                            </span>
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--oneui-text-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.body}
                          </div>
                        </div>
                        {item.actionLabel && item.onAction ? (
                          <button type="button" className="oneui-preview-chip" onClick={item.onAction}>
                            {item.actionLabel}
                          </button>
                        ) : item.notifKey ? (
                          <button
                            type="button"
                            className="oneui-icon-hit"
                            style={{ minWidth: 26, minHeight: 26 }}
                            onClick={() => triggerSystem('dismiss-notification', item.notifKey)}
                            aria-label="Dismiss notification"
                          >
                            <X size={13} />
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}

                {peek.channel === 'messages' && (
                  <div className="oneui-peek-quick-bar" aria-label="One-tap quick replies">
                    <span className="oneui-peek-quick-label">Quick Reply</span>
                    <div className="oneui-peek-chips">
                      {QUICK_REPLIES.map((reply) => {
                        const targetAddr = peek.items.find((x) => x.replyTarget)?.replyTarget ?? '';
                        return (
                          <button
                            key={reply}
                            type="button"
                            className="oneui-peek-chip"
                            onClick={() => {
                              setContextApp(null);
                              setQuickReplyDraft('');
                              triggerSystem('sms-number', targetAddr ? `${targetAddr}|${reply}` : '');
                              showToast(`Quick Reply: "${reply}"`);
                            }}
                          >
                            {reply}
                          </button>
                        );
                      })}
                    </div>
                    <form
                      style={{ display: 'flex', gap: 6, marginTop: 4 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const text = quickReplyDraft.trim();
                        if (!text) return;
                        const targetAddr = peek.items.find((x) => x.replyTarget)?.replyTarget ?? '';
                        setContextApp(null);
                        setQuickReplyDraft('');
                        triggerSystem('sms-number', targetAddr ? `${targetAddr}|${text}` : '');
                        showToast(`Reply sent: "${text}"`);
                      }}
                    >
                      <input
                        type="text"
                        value={quickReplyDraft}
                        onChange={(e) => setQuickReplyDraft(e.target.value)}
                        placeholder="Type custom reply..."
                        aria-label="Custom quick reply message"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          height: 34,
                          borderRadius: 10,
                          border: '1px solid var(--oneui-border)',
                          backgroundColor: 'rgba(0,0,0,0.28)',
                          padding: '0 10px',
                          fontSize: 12.5,
                        }}
                      />
                      <button type="submit" className="oneui-preview-chip" style={{ height: 34 }}>
                        Send
                      </button>
                    </form>
                  </div>
                )}

                {peek.channel === 'phone' && (
                  <div className="oneui-peek-quick-bar" aria-label="Speed dial">
                    <span className="oneui-peek-quick-label">Speed Dial</span>
                    <div className="oneui-peek-chips">
                      {peek.items.slice(0, 2).map((caller) => (
                        <button
                          key={`sd-${caller.id}`}
                          type="button"
                          className="oneui-peek-chip is-call"
                          onClick={() => {
                            setContextApp(null);
                            triggerSystem('dial-number', caller.replyTarget || '');
                          }}
                        >
                          <Phone size={11} /> {caller.title}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="oneui-peek-chip"
                        onClick={() => {
                          setContextApp(null);
                          triggerSystem('dial-number');
                        }}
                      >
                        Keypad
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="oneui-ctx-item"
              onClick={() => {
                const target = contextApp;
                setContextApp(null);
                if (!isNativeHost()) showToast(`Split-screen launch: ${target.name}`);
                else sendHostMessage('openPath', { path: target.path, launchSize: 'half' });
              }}
            >
              <span>Open in Split Screen</span>
              <Columns2 size={16} color="var(--oneui-blue-active)" />
            </button>

            <button
              type="button"
              className="oneui-ctx-item"
              onClick={() => {
                const target = contextApp;
                setContextApp(null);
                triggerSystem('launch-floating', target.path);
              }}
            >
              <span>Open in Floating Popup</span>
              <Square size={15} color="var(--oneui-blue-active)" />
            </button>

            <button
              type="button"
              className="oneui-ctx-item"
              onClick={() => {
                const currentlyPinned = niagaraFavorites.some((f) => f.path === contextApp.path);
                toggleFavoritePath(contextApp.path);
                setContextApp(null);
                showToast(
                  currentlyPinned
                    ? `Removed ${contextApp.name} from Favorites`
                    : `Pinned ${contextApp.name} to Favorites`
                );
              }}
            >
              <span>
                {niagaraFavorites.some((f) => f.path === contextApp.path) ? 'Unpin Favorite' : 'Pin to My Favorites'}
              </span>
              <Pin size={15} />
            </button>

            <button
              type="button"
              className="oneui-ctx-item"
              onClick={() => {
                const target = contextApp;
                setContextApp(null);
                triggerSystem('app-info', target.path);
              }}
            >
              <span>App Info</span>
              <Info size={15} />
            </button>

            {contextApp.path.startsWith('android-app://') && (
              <button
                type="button"
                className="oneui-ctx-item is-danger"
                onClick={() => {
                  const target = contextApp;
                  setContextApp(null);
                  triggerSystem('uninstall-app', target.path);
                }}
              >
                <span>Uninstall</span>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
        );
      })()}

      {deviceCareOpen && (
        <DeviceCareSheet
          report={effectiveDeviceHealth}
          scanning={healthScanning}
          repairing={healthRepairing}
          onRunCheck={handleRunHealthCheck}
          onAutoRepair={handleRunAutoRepair}
          onFixAction={(act) => {
            if (act === 'run-auto-repair') {
              handleRunAutoRepair();
            } else {
              triggerSystem(act);
            }
          }}
          onClose={() => setDeviceCareOpen(false)}
        />
      )}

      {superHubOpen && (
        <SuperHubSheet
          items={superHubItems}
          clipboardText={clipboardText}
          onAddItem={(kind, title, content) => {
            hapticTick();
            const entry: SuperHubItem = {
              id: `hub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              kind,
              title,
              content,
              addedAt: Date.now(),
              selected: true,
            };
            saveSuperHub([entry, ...superHubItems].slice(0, 16));
            showToast(`Staged ${title} in SuperHub`);
          }}
          onToggleSelect={(id) => {
            hapticTick();
            saveSuperHub(superHubItems.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i)));
          }}
          onRemoveItem={(id) => {
            hapticTick();
            saveSuperHub(superHubItems.filter((i) => i.id !== id));
          }}
          onClearAll={() => {
            hapticTick();
            saveSuperHub([]);
            showToast('SuperHub shelf cleared');
          }}
          onCopyText={(text) => {
            hapticTick();
            navigator.clipboard?.writeText(text).catch(() => {});
            triggerSystem('copy-text', text);
          }}
          onShareText={(text) => triggerSystem('share-text', text)}
          onBeamToPc={(text) => {
            hapticSwitch();
            navigator.clipboard?.writeText(text).catch(() => {});
            triggerSystem('superhub-send-pc', text);
          }}
          onClose={() => setSuperHubOpen(false)}
        />
      )}

      {superDeviceOpen && (
        <SuperDeviceOrbSheet
          batteryPct={batteryPct}
          healthScore={effectiveDeviceHealth.score}
          superHubCount={superHubItems.length}
          onAction={handlePowerAction}
          onClose={() => setSuperDeviceOpen(false)}
        />
      )}

      {guideOpen && (
        <FeatureGuideSheet
          dailyTipsEnabled={dailyTipsEnabled}
          onToggleDailyTips={toggleDailyTips}
          onRunGuideAction={handlePowerAction}
          onClose={() => setGuideOpen(false)}
        />
      )}

      {previewBiometricGate && (
        <div
          className="oneui-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Biometric Fingerprint Gate"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewBiometricGate(null);
          }}
        >
          <div className="cham-power-sheet cham-bio-gate-sheet">
            <div className="cham-sheet-head">
              <div className="cham-sheet-title-wrap">
                <span className="cham-sheet-badge is-gold">
                  <Fingerprint size={17} />
                </span>
                <div>
                  <div className="cham-sheet-title">Verify Fingerprint</div>
                  <div className="cham-sheet-sub">
                    Unlock {previewBiometricGate.label} · {aiGateMode === '5min' ? '5-Min Pass' : 'Every Tap'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="oneui-icon-hit"
                onClick={() => setPreviewBiometricGate(null)}
                aria-label="Cancel fingerprint scan"
              >
                <X size={18} />
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'rgba(226,232,240,0.8)', lineHeight: 1.45 }}>
              Touch your Z Fold 6 side fingerprint sensor to open <strong>{previewBiometricGate.label}</strong>.
            </div>
            <div className="cham-sheet-footer-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="cham-sheet-cta-sec"
                onClick={() => {
                  const target = previewBiometricGate.label;
                  setPreviewBiometricGate(null);
                  showToast(`${target} locked — fingerprint cancelled`);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cham-sheet-cta-primary"
                onClick={() => {
                  const approved = previewBiometricGate;
                  setPreviewBiometricGate(null);
                  aiGateSessionUntilRef.current = Date.now() + 5 * 60 * 1000;
                  approved.onApproved();
                }}
              >
                <Fingerprint size={13} /> Scan Fingerprint
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="oneui-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
