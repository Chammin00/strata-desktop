import crypto from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dispatchTvCommand, loadTvDevices, saveTvDevices, scanLanForTvs } from './tv-controller.mjs';
import {
  getGo2RtcStatus,
  getPhoneAdbStatus,
  loadHardwareConfig,
  runPhoneAdbAction,
  saveHardwareConfig,
  wakeXboxConsole,
} from './hardware-bridge.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 4179;
const UI_DIR = path.join(
  process.env.LOCALAPPDATA || '',
  'StrataDesktop',
  'app',
  'ui'
);
const PROJECTS_ROOT = path.resolve(__dirname, '..');
const STATE_FILE = path.join(__dirname, 'workspace-state.json');
const SNAP_SCRIPT = path.join(__dirname, 'Snap-Ultrawide.ps1');
const ANTIGRAVITY_EXE = path.join(
  process.env.LOCALAPPDATA || '',
  'Programs',
  'antigravity',
  'Antigravity.exe'
);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

const VALID_PRESETS = new Set(['three-col', 'two-thirds', 'center-focus', 'half-split', 'library-ag-web']);
const STUDY_REGEX = /(rhcsa|rhel|comptia|cert|training|aws|azure|exam|study|command helper|openshift|security)/i;
const ACTIVE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

const TV_CHANNELS = [
  { num: '01', name: 'YouTube Music', url: 'https://music.youtube.com' },
  { num: '02', name: 'YouTube', url: 'https://www.youtube.com' },
  { num: '03', name: 'Twitch', url: 'https://www.twitch.tv' },
  { num: '04', name: 'Netflix', url: 'https://www.netflix.com' },
  { num: '05', name: 'Prime Video', url: 'https://www.amazon.com/gp/video/storefront' },
  { num: '06', name: 'Crunchyroll', url: 'https://www.crunchyroll.com' },
  { num: '07', name: 'Spotify', url: 'https://open.spotify.com' },
];

let tvState = {
  channelIdx: 0,
  powerOn: true,
  updatedAt: Date.now(),
  updatedBy: 'pc',
};

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

const BRIDGE_TOKEN_FILE = path.join(
  process.env.LOCALAPPDATA || __dirname,
  'StrataDesktop',
  'bridge-token.txt'
);

function loadOrCreateBridgeToken() {
  try {
    if (fs.existsSync(BRIDGE_TOKEN_FILE)) {
      const existing = fs.readFileSync(BRIDGE_TOKEN_FILE, 'utf8').trim();
      if (existing.length >= 16) return existing;
    }
    fs.mkdirSync(path.dirname(BRIDGE_TOKEN_FILE), { recursive: true });
    const fresh = crypto.randomBytes(16).toString('hex');
    fs.writeFileSync(BRIDGE_TOKEN_FILE, `${fresh}\n`, { encoding: 'utf8', mode: 0o600 });
    return fresh;
  } catch {
    return crypto.randomBytes(16).toString('hex');
  }
}

const BRIDGE_TOKEN = loadOrCreateBridgeToken();

function isLoopbackRemote(req) {
  const addr = req.socket?.remoteAddress || '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function isBridgeAuthorized(req) {
  if (isLoopbackRemote(req)) return true;
  const authHeader = String(req.headers['authorization'] || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const provided = String(req.headers['x-cham-token'] || bearer || '').trim();
  if (!provided || provided.length !== BRIDGE_TOKEN.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(BRIDGE_TOKEN, 'utf8'));
  } catch {
    return false;
  }
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Cham-Token',
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1024 * 1024) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function spawnDetached(command, args, options = {}) {
  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: false,
    ...options,
  });
  child.unref();
}

async function extractProjectSummary(fullPath, childNames) {
  // 1. Fast latest git commit message from .git/logs/HEAD
  if (childNames.includes('.git')) {
    try {
      const headLog = await fsp.readFile(path.join(fullPath, '.git', 'logs', 'HEAD'), 'utf8');
      const lines = headLog.trim().split(/\r?\n/).filter(Boolean);
      const lastLine = lines[lines.length - 1] || '';
      const tabIdx = lastLine.indexOf('\t');
      if (tabIdx !== -1) {
        const msg = lastLine
          .slice(tabIdx + 1)
          .replace(/^(commit(\s*\(initial\))?|merge|checkout|reset|pull):\s*/i, '')
          .trim();
        if (msg && msg.length > 3) {
          return msg.length > 110 ? `${msg.slice(0, 107)}...` : msg;
        }
      }
    } catch {
      // ignore missing reflog
    }
  }

  // 2. package.json description
  if (childNames.includes('package.json')) {
    try {
      const pkg = JSON.parse(await fsp.readFile(path.join(fullPath, 'package.json'), 'utf8'));
      if (typeof pkg.description === 'string' && pkg.description.trim().length > 3) {
        const d = pkg.description.trim();
        return d.length > 110 ? `${d.slice(0, 107)}...` : d;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // 3. First meaningful line in README.md / AGENTS.md / DESIGN.md
  const docName = childNames.find((n) => /^(readme|design|agents|notes)\.md$/i.test(n));
  if (docName) {
    try {
      const raw = await fsp.readFile(path.join(fullPath, docName), 'utf8');
      const lines = raw.split(/\r?\n/);
      for (const line of lines) {
        const cleaned = line
          .replace(/^#+\s*/, '')
          .replace(/^\*\*|\*\*$/g, '')
          .replace(/[`*_]/g, '')
          .trim();
        if (
          cleaned.length >= 12 &&
          !cleaned.startsWith('---') &&
          !cleaned.startsWith('![') &&
          !cleaned.startsWith('http')
        ) {
          return cleaned.length > 110 ? `${cleaned.slice(0, 107)}...` : cleaned;
        }
      }
    } catch {
      // ignore read errors
    }
  }

  // 4. Helpful structural fallback
  const hints = [];
  if (childNames.includes('package.json')) hints.push('Node/Web app');
  if (childNames.some((n) => /\.csproj$/i.test(n))) hints.push('.NET project');
  if (childNames.some((n) => /\.py$/i.test(n))) hints.push('Python scripts');
  if (childNames.some((n) => /\.ps1$/i.test(n))) hints.push('PowerShell automation');
  if (childNames.some((n) => /\.html$/i.test(n))) hints.push('HTML app');
  if (hints.length > 0) return `${hints.join(' · ')} (${childNames.length} entries)`;
  return `${childNames.length} workspace item${childNames.length === 1 ? '' : 's'}`;
}

const BILL_FOLDER_REGEX = /(^|\/)(bills|bill pay|home loan|utilities|payments?)(\/|$)/i;
const BILL_ITEM_REGEX = /(municipal online|guardian mortgage|discover|best buy.*credit|amazon.*credit|ntta|geico|progressive|statefarm|allstate|usaa|txu|oncor|atmos|frontier|spectrum|verizon|at&t|t-mobile|water bill|electric|mortgage|utility|chase\.com|capitalone|americanexpress|citibank|wellsfargo)/i;
const BILL_EXCLUDE_REGEX = /(antigravity projects|corporate challenge|webex|proofpoint|quaratined|saba:|training|grayson|at&t|att\.com|freedom\s*mortgage|city of anna|geico|msn\.com|msn money)/i;

async function scanBills() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const bmFiles = [
    path.join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Bookmarks'),
    path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Bookmarks'),
  ];

  const bills = [];
  const seenUrls = new Set();

  function walk(node, folderPath) {
    if (!node) return;
    if (node.type === 'url' && typeof node.url === 'string' && /^https?:\/\//i.test(node.url)) {
      const name = String(node.name || '').trim() || node.url;
      const combined = `${folderPath} ${name} ${node.url}`;
      const inBillFolder = BILL_FOLDER_REGEX.test(folderPath);
      const matchesBill = inBillFolder || BILL_ITEM_REGEX.test(combined);
      if (matchesBill && !BILL_EXCLUDE_REGEX.test(combined)) {
        const normUrl = node.url.trim();
        if (!seenUrls.has(normUrl.toLowerCase())) {
          seenUrls.add(normUrl.toLowerCase());
          let host = '';
          try {
            host = new URL(normUrl).hostname;
          } catch {
            host = '';
          }
          bills.push({
            id: `bill-${bills.length + 1}`,
            name,
            url: normUrl,
            folder: folderPath.split('/').filter(Boolean).pop() || 'Bills',
            iconUrl: host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128` : null,
          });
        }
      }
      return;
    }
    if (Array.isArray(node.children)) {
      const nextPath = node.name ? `${folderPath}/${node.name}` : folderPath;
      for (const child of node.children) {
        walk(child, nextPath);
      }
    }
  }

  for (const file of bmFiles) {
    try {
      if (!fs.existsSync(file)) continue;
      const parsed = JSON.parse(await fsp.readFile(file, 'utf8'));
      if (parsed?.roots) {
        walk(parsed.roots.bookmark_bar, 'Bar');
        walk(parsed.roots.other, 'Other');
        walk(parsed.roots.synced, 'Synced');
      }
    } catch {
      // ignore unreadable bookmarks file
    }
  }

  bills.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  return bills;
}

async function scanGames() {
  const installed = [];
  const seenIds = new Set();

  // 1. Discover all Steam library folders via libraryfolders.vdf + drive fallback
  const steamDirs = new Set([
    'C:\\Program Files (x86)\\Steam\\steamapps',
  ]);
  try {
    const vdf = await fsp.readFile('C:\\Program Files (x86)\\Steam\\steamapps\\libraryfolders.vdf', 'utf8');
    const pathMatches = vdf.matchAll(/"path"\s+"([^"]+)"/gi);
    for (const m of pathMatches) {
      const libRoot = m[1].replace(/\\\\/g, '\\');
      steamDirs.add(path.join(libRoot, 'steamapps'));
    }
  } catch {
    // ignore if Steam not installed in default path
  }

  // Also check all drive letters C:-Z: for SteamLibrary & XboxGames
  const xboxDirs = [];
  for (let code = 67; code <= 90; code++) {
    const drive = `${String.fromCharCode(code)}:\\`;
    if (fs.existsSync(drive)) {
      const sl = path.join(drive, 'SteamLibrary', 'steamapps');
      if (fs.existsSync(sl)) steamDirs.add(sl);
      const xb = path.join(drive, 'XboxGames');
      if (fs.existsSync(xb)) xboxDirs.push(xb);
    }
  }

  for (const dir of steamDirs) {
    try {
      const files = await fsp.readdir(dir);
      const acfs = files.filter((f) => /^appmanifest_\d+\.acf$/i.test(f));
      for (const file of acfs) {
        try {
          const raw = await fsp.readFile(path.join(dir, file), 'utf8');
          const idMatch = raw.match(/"appid"\s+"(\d+)"/i);
          const nameMatch = raw.match(/"name"\s+"([^"]+)"/i);
          if (!idMatch || !nameMatch) continue;
          const appId = idMatch[1];
          const name = nameMatch[1];
          if (/steamworks common redistributables|proton/i.test(name)) continue;
          const id = `steam-${appId}`;
          if (seenIds.has(id)) continue;
          seenIds.add(id);
          installed.push({
            id,
            name,
            platform: 'steam',
            launchUrl: `steam://rungameid/${appId}`,
            iconUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/capsule_231x87.jpg`,
          });
        } catch {
          // ignore unreadable manifest
        }
      }
    } catch {
      // dir not present
    }
  }

  for (const dir of xboxDirs) {
    try {
      const entries = await fsp.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const id = `xbox-${entry.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        installed.push({
          id,
          name: entry.name,
          platform: 'xbox',
          launchUrl: 'xbox:',
          folderPath: path.join(dir, entry.name),
          iconUrl: 'https://www.google.com/s2/favicons?domain=xbox.com&sz=128',
        });
      }
    } catch {
      // dir not present
    }
  }

  installed.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const romStudioPath = path.join(PROJECTS_ROOT, 'game studio', 'Launch_3D_ROM_Studio.bat');
  return {
    installed,
    romStudioPath: fs.existsSync(romStudioPath) ? romStudioPath : null,
  };
}

async function scanProjects() {
  const entries = await fsp.readdir(PROJECTS_ROOT, { withFileTypes: true });
  const dirs = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.'));
  const nowMs = Date.now();

  const items = await Promise.all(
    dirs.map(async (dir) => {
      const fullPath = path.join(PROJECTS_ROOT, dir.name);
      try {
        const [stat, childNames] = await Promise.all([
          fsp.stat(fullPath),
          fsp.readdir(fullPath).catch(() => []),
        ]);
        const launcherName =
          childNames.find((n) => /^Start-.*\.bat$/i.test(n)) ||
          childNames.find((n) => /^Start-.*\.ps1$/i.test(n)) ||
          childNames.find((n) => /^index\.html$/i.test(n)) ||
          null;
        const summary = await extractProjectSummary(fullPath, childNames);
        const isActive = nowMs - stat.mtimeMs <= ACTIVE_WINDOW_MS;

        return {
          name: dir.name,
          path: fullPath,
          category: STUDY_REGEX.test(dir.name) ? 'study' : 'project',
          status: isActive ? 'active' : 'dormant',
          summary,
          modifiedMs: stat.mtimeMs,
          hasGit: childNames.includes('.git'),
          hasPackageJson: childNames.includes('package.json'),
          launcher: launcherName ? path.join(fullPath, launcherName) : null,
          launcherLabel: launcherName,
        };
      } catch {
        return null;
      }
    })
  );

  return items
    .filter(Boolean)
    .sort((a, b) => b.modifiedMs - a.modifiedMs);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      uiDir: UI_DIR,
      projectsRoot: PROJECTS_ROOT,
      antigravityInstalled: fs.existsSync(ANTIGRAVITY_EXE),
      tokenRequired: true,
    });
  }

  if (pathname.startsWith('/api/') && !isBridgeAuthorized(req)) {
    return sendJson(res, 401, {
      ok: false,
      error: 'Unauthorized: missing or invalid Cham PC Bridge token.',
    });
  }

  if (pathname === '/api/projects' && req.method === 'GET') {
    try {
      const projects = await scanProjects();
      return sendJson(res, 200, { ok: true, root: PROJECTS_ROOT, projects });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/games' && req.method === 'GET') {
    try {
      const result = await scanGames();
      return sendJson(res, 200, { ok: true, ...result });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/tvs' && req.method === 'GET') {
    const devices = await loadTvDevices();
    return sendJson(res, 200, { ok: true, devices, lanIp: getLanIp() });
  }

  if (pathname === '/api/tvs' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!Array.isArray(body.devices)) {
        return sendJson(res, 400, { ok: false, message: 'devices array required.' });
      }
      await saveTvDevices(body.devices);
      return sendJson(res, 200, { ok: true, devices: body.devices });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/tvs/scan' && req.method === 'POST') {
    const discovered = await scanLanForTvs();
    return sendJson(res, 200, { ok: true, discovered });
  }

  if (pathname === '/api/tvs/command' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const result = await dispatchTvCommand(String(body.deviceId || ''), String(body.command || ''), String(body.appKey || ''));
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/hardware/status' && req.method === 'GET') {
    const [config, phone, go2rtc] = await Promise.all([
      loadHardwareConfig(),
      getPhoneAdbStatus(),
      getGo2RtcStatus(),
    ]);
    return sendJson(res, 200, { ok: true, config, phone, go2rtc });
  }

  if (pathname === '/api/hardware/config' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const saved = await saveHardwareConfig(body || {});
      return sendJson(res, 200, { ok: true, config: saved });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/hardware/xbox-wake' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const resWake = await wakeXboxConsole(body.ip, body.liveId);
      return sendJson(res, 200, resWake);
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/hardware/phone-action' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const resPhone = await runPhoneAdbAction(String(body.action || ''), body.value);
      return sendJson(res, 200, resPhone);
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/tv/state' && req.method === 'GET') {
    const lanIp = getLanIp();
    return sendJson(res, 200, {
      ok: true,
      ...tvState,
      lanIp,
      remoteUrl: `http://${lanIp}:${PORT}/?mode=remote`,
    });
  }

  if (pathname === '/api/tv/state' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (typeof body.channelIdx === 'number' && Number.isFinite(body.channelIdx)) {
        tvState.channelIdx = ((Math.trunc(body.channelIdx) % TV_CHANNELS.length) + TV_CHANNELS.length) % TV_CHANNELS.length;
      }
      if (typeof body.powerOn === 'boolean') {
        tvState.powerOn = body.powerOn;
      }
      tvState.updatedAt = Date.now();
      tvState.updatedBy = body.updatedBy === 'mobile' ? 'mobile' : 'pc';

      if (body.launchOnPc === true) {
        const ch = TV_CHANNELS[tvState.channelIdx] || TV_CHANNELS[0];
        spawnDetached('cmd.exe', ['/c', 'start', '', ch.url]);
      }

      const lanIp = getLanIp();
      return sendJson(res, 200, {
        ok: true,
        ...tvState,
        lanIp,
        remoteUrl: `http://${lanIp}:${PORT}/?mode=remote`,
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/bills' && req.method === 'GET') {
    try {
      const bills = await scanBills();
      return sendJson(res, 200, { ok: true, bills });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/ports' && req.method === 'GET') {
    const targets = [
      { port: 8086, name: '3D ROM Studio', url: 'http://localhost:8086/rom_studio_3d.html' },
      { port: 8888, name: 'Xbox Daemon', url: 'http://localhost:8888' },
      { port: 11434, name: 'Ollama', url: 'http://localhost:11434' },
      { port: 5173, name: 'Vite Dev', url: 'http://localhost:5173' },
      { port: 3000, name: 'Web App', url: 'http://localhost:3000' },
    ];
    const checkPort = (port) =>
      new Promise((resolve) => {
        const sock = new net.Socket();
        let done = false;
        const finish = (online) => {
          if (done) return;
          done = true;
          sock.destroy();
          resolve(online);
        };
        sock.setTimeout(180);
        sock.once('connect', () => finish(true));
        sock.once('timeout', () => finish(false));
        sock.once('error', () => finish(false));
        sock.connect(port, '127.0.0.1');
      });

    const statuses = await Promise.all(
      targets.map(async (t) => ({ ...t, online: await checkPort(t.port) }))
    );
    return sendJson(res, 200, { ok: true, ports: statuses });
  }

  if (pathname === '/api/drives' && req.method === 'GET') {
    const driveTargets = [
      { letter: 'C', label: 'OS & Xbox' },
      { letter: 'F', label: 'SteamLibrary' },
      { letter: 'G', label: 'Google Drive' },
    ];
    const results = [];
    for (const d of driveTargets) {
      const root = `${d.letter}:\\`;
      try {
        if (!fs.existsSync(root)) continue;
        const st = await fsp.statfs(root);
        const totalGb = (st.blocks * st.bsize) / (1024 ** 3);
        const freeGb = (st.bavail * st.bsize) / (1024 ** 3);
        const usedPct = totalGb > 0 ? Math.round(((totalGb - freeGb) / totalGb) * 100) : 0;
        results.push({
          letter: d.letter,
          root,
          label: d.label,
          totalGb: Math.round(totalGb),
          freeGb: Math.round(freeGb),
          usedPct,
        });
      } catch {
        // drive unavailable
      }
    }
    return sendJson(res, 200, { ok: true, drives: results });
  }

  if (pathname === '/api/open-drive' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const letter = String(body.letter || '').toUpperCase();
      if (!/^[A-Z]$/.test(letter)) {
        return sendJson(res, 400, { ok: false, message: 'Invalid drive letter.' });
      }
      spawnDetached('explorer.exe', [`${letter}:\\`]);
      return sendJson(res, 200, { ok: true, message: `Opened ${letter}:\\ in Explorer` });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/ollama/models' && req.method === 'GET') {
    try {
      const r = await fetch('http://127.0.0.1:11434/api/tags');
      if (!r.ok) return sendJson(res, 502, { ok: false, models: [] });
      const data = await r.json();
      const models = Array.isArray(data.models) ? data.models.map((m) => m.name) : [];
      return sendJson(res, 200, { ok: true, models });
    } catch {
      return sendJson(res, 200, { ok: false, models: [] });
    }
  }

  if (pathname === '/api/ollama/chat' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const model = String(body.model || '');
      const prompt = String(body.prompt || '').trim();
      if (!model || !prompt) {
        return sendJson(res, 400, { ok: false, message: 'Model and prompt are required.' });
      }
      const r = await fetch('http://127.0.0.1:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt, stream: false }),
      });
      if (!r.ok) {
        return sendJson(res, 502, { ok: false, message: `Ollama HTTP ${r.status}` });
      }
      const data = await r.json();
      return sendJson(res, 200, { ok: true, response: data.response || '' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/launch-rom-studio' && req.method === 'POST') {
    const romUrl = 'http://localhost:8086/rom_studio_3d.html';
    const scriptPath = path.join(PROJECTS_ROOT, 'game studio', 'Start-3DROMStudio.ps1');
    const isUp = async () => {
      try {
        const ac = new AbortController();
        const t = setTimeout(() => ac.abort(), 900);
        const r = await fetch(romUrl, { signal: ac.signal });
        clearTimeout(t);
        return r.ok;
      } catch {
        return false;
      }
    };

    try {
      if (await isUp()) {
        return sendJson(res, 200, { ok: true, url: romUrl, started: false, message: '3D ROM Studio online — opening localhost:8086' });
      }
      if (!fs.existsSync(scriptPath)) {
        return sendJson(res, 404, { ok: false, message: 'Start-3DROMStudio.ps1 not found.' });
      }
      spawnDetached(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
        { cwd: path.dirname(scriptPath), windowsHide: true }
      );
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 250));
        if (await isUp()) {
          return sendJson(res, 200, { ok: true, url: romUrl, started: true, message: '3D ROM Studio localhost:8086 ready — opening!' });
        }
      }
      return sendJson(res, 200, { ok: true, url: romUrl, started: true, message: 'Opening 3D ROM Studio (localhost:8086)...' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/kill-localhost' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const rawPorts = Array.isArray(body.ports) && body.ports.length > 0 ? body.ports : [8086, 8888];
      const safePorts = rawPorts
        .map((p) => Number.parseInt(String(p), 10))
        .filter((p) => Number.isInteger(p) && p >= 1024 && p <= 65535 && p !== PORT);

      if (safePorts.length === 0) {
        return sendJson(res, 400, { ok: false, message: 'No valid ports specified.' });
      }

      const psCmd = `
        $ports = @(${safePorts.join(',')});
        $pids = @();
        foreach ($pt in $ports) {
          $conns = Get-NetTCPConnection -LocalPort $pt -State Listen -ErrorAction SilentlyContinue;
          foreach ($c in $conns) {
            if ($c.OwningProcess -gt 4 -and $pids -notcontains $c.OwningProcess) {
              $pids += $c.OwningProcess;
            }
          }
        }
        foreach ($id in $pids) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
        Write-Output ($pids -join ',')
      `;

      execFile(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd],
        { timeout: 8000 },
        (err, stdout) => {
          if (err) {
            return sendJson(res, 500, { ok: false, message: err.message });
          }
          const killed = (stdout || '').trim().split(',').filter(Boolean);
          const msg =
            killed.length > 0
              ? `Stopped localhost (${safePorts.join(', ')}) — killed ${killed.length} process(es).`
              : `No localhost server running on ${safePorts.join(', ')}.`;
          return sendJson(res, 200, { ok: true, killed, ports: safePorts, message: msg });
        }
      );
      return;
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/open' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const targetPath = path.resolve(String(body.path || ''));
      const action = String(body.action || 'antigravity');

      if (!targetPath.toLowerCase().startsWith(PROJECTS_ROOT.toLowerCase())) {
        return sendJson(res, 403, { ok: false, message: 'Path outside Antigravity Projects root.' });
      }
      if (!fs.existsSync(targetPath)) {
        return sendJson(res, 404, { ok: false, message: 'Target path not found.' });
      }

      if (action === 'antigravity') {
        if (!fs.existsSync(ANTIGRAVITY_EXE)) {
          return sendJson(res, 404, { ok: false, message: 'Antigravity.exe not found.' });
        }
        spawnDetached(ANTIGRAVITY_EXE, [targetPath]);
        return sendJson(res, 200, { ok: true, message: `Opened ${path.basename(targetPath)} in Antigravity` });
      }

      if (action === 'explorer') {
        spawnDetached('explorer.exe', [targetPath]);
        return sendJson(res, 200, { ok: true, message: `Opened ${path.basename(targetPath)} in Explorer` });
      }

      if (action === 'terminal') {
        spawnDetached('cmd.exe', ['/c', 'start', 'powershell.exe', '-NoExit', '-Command', `Set-Location -LiteralPath '${targetPath.replace(/'/g, "''")}'`]);
        return sendJson(res, 200, { ok: true, message: `Opened PowerShell in ${path.basename(targetPath)}` });
      }

      if (action === 'run') {
        const ext = path.extname(targetPath).toLowerCase();
        if (ext === '.ps1') {
          spawnDetached('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', targetPath], {
            cwd: path.dirname(targetPath),
          });
        } else {
          spawnDetached('cmd.exe', ['/c', 'start', '', targetPath], {
            cwd: path.dirname(targetPath),
          });
        }
        return sendJson(res, 200, { ok: true, message: `Launched ${path.basename(targetPath)}` });
      }

      return sendJson(res, 400, { ok: false, message: 'Unknown action.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/state' && req.method === 'GET') {
    try {
      if (!fs.existsSync(STATE_FILE)) {
        return sendJson(res, 200, { ok: true, state: null });
      }
      const raw = await fsp.readFile(STATE_FILE, 'utf8');
      return sendJson(res, 200, { ok: true, state: JSON.parse(raw) });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/state' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      await fsp.writeFile(STATE_FILE, JSON.stringify(body, null, 2), 'utf8');
      return sendJson(res, 200, { ok: true, savedAt: Date.now() });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: err.message });
    }
  }

  if (pathname === '/api/snap' && req.method === 'POST') {
    const preset = urlObj.searchParams.get('preset') || 'three-col';
    if (!VALID_PRESETS.has(preset)) {
      return sendJson(res, 400, { ok: false, message: 'Invalid preset.' });
    }
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SNAP_SCRIPT, '-Preset', preset],
      { timeout: 10000 },
      (err, stdout, stderr) => {
        if (err) {
          return sendJson(res, 500, {
            ok: false,
            message: stderr?.trim() || err.message,
          });
        }
        const snapped = Number.parseInt((stdout || '').trim().split(/\r?\n/).pop() || '0', 10);
        return sendJson(res, 200, { ok: true, preset, snapped: Number.isNaN(snapped) ? 0 : snapped });
      }
    );
    return;
  }

  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const fullPath = path.resolve(UI_DIR, relPath);
  if (!fullPath.startsWith(path.resolve(UI_DIR))) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      const fallback = path.join(UI_DIR, 'index.html');
      fs.readFile(fallback, (fbErr, data) => {
        if (fbErr) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(data);
      });
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    fs.readFile(fullPath, (readErr, data) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Read error');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    });
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  console.log(`Strata Helper & TV Sync listening on http://127.0.0.1:${PORT} (Mobile Remote: http://${lanIp}:${PORT}/?mode=remote)`);
});
