import dgram from 'node:dgram';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HW_CONFIG_FILE = path.join(__dirname, 'hardware-config.json');

const DEFAULT_HW_CONFIG = {
  xboxIp: '',
  xboxLiveId: '',
  phoneAdbTarget: '',
  go2rtcUrl: 'http://127.0.0.1:1984',
};

export async function loadHardwareConfig() {
  try {
    if (!fs.existsSync(HW_CONFIG_FILE)) {
      await fsp.writeFile(HW_CONFIG_FILE, JSON.stringify(DEFAULT_HW_CONFIG, null, 2), 'utf8');
      return { ...DEFAULT_HW_CONFIG };
    }
    const raw = await fsp.readFile(HW_CONFIG_FILE, 'utf8');
    return { ...DEFAULT_HW_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_HW_CONFIG };
  }
}

export async function saveHardwareConfig(patch) {
  const cur = await loadHardwareConfig();
  const next = { ...cur, ...patch };
  await fsp.writeFile(HW_CONFIG_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

// Official Xbox SmartGlass UDP 5050 Power-On Packet
export async function wakeXboxConsole(ipOverride, liveIdOverride) {
  const cfg = await loadHardwareConfig();
  const ip = String(ipOverride || cfg.xboxIp || '').trim();
  const liveId = String(liveIdOverride || cfg.xboxLiveId || '').trim().toUpperCase();

  if (!ip || !liveId) {
    return {
      ok: false,
      message: 'Enter your Xbox IP & Live Device ID (Xbox Settings → System → Console info) in Hardware Setup.',
    };
  }

  const liveIdBuf = Buffer.from(liveId, 'utf8');
  const payload = Buffer.concat([
    Buffer.from([0x00, liveIdBuf.length]),
    liveIdBuf,
    Buffer.from([0x00]),
  ]);
  const header = Buffer.from([
    0xdd, 0x02, 0x00,
    (payload.length >> 8) & 0xff,
    payload.length & 0xff,
    0x00, 0x00, 0x00,
  ]);
  const packet = Buffer.concat([header, payload]);

  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    let sent = 0;
    const sendOnce = () => {
      sock.send(packet, 0, packet.length, 5050, ip, (err) => {
        if (err) {
          sock.close();
          return resolve({ ok: false, message: `Xbox wake failed: ${err.message}` });
        }
        sent += 1;
        if (sent < 3) {
          setTimeout(sendOnce, 180);
        } else {
          sock.close();
          resolve({ ok: true, message: `Sent Xbox wake packet to ${ip} (${liveId}).` });
        }
      });
    };
    sendOnce();
  });
}

function runAdb(args, timeout = 5000) {
  return new Promise((resolve) => {
    execFile('adb', args, { timeout }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: (stdout || stderr || '').trim() });
    });
  });
}

export async function getPhoneAdbStatus() {
  const res = await runAdb(['devices', '-l']);
  if (!res.ok) return { connected: false, devices: [] };

  const lines = res.out.split(/\r?\n/).slice(1).map((l) => l.trim()).filter(Boolean);
  const ready = lines.filter((l) => /\sdevice(\s|$)/.test(l));
  if (ready.length === 0) return { connected: false, devices: [] };

  const firstSerial = ready[0].split(/\s+/)[0];
  const modelMatch = ready[0].match(/model:([^\s]+)/);
  const model = modelMatch ? modelMatch[1].replace(/_/g, ' ') : firstSerial;

  let battery = null;
  let charging = false;
  const bat = await runAdb(['-s', firstSerial, 'shell', 'dumpsys', 'battery']);
  if (bat.ok) {
    const lvl = bat.out.match(/level:\s*(\d+)/i);
    if (lvl) battery = Number.parseInt(lvl[1], 10);
    charging = /AC powered:\s*true|USB powered:\s*true|Wireless powered:\s*true/i.test(bat.out);
  }

  return {
    connected: true,
    serial: firstSerial,
    model,
    battery,
    charging,
  };
}

export async function runPhoneAdbAction(action, value) {
  if (action === 'connect') {
    const target = String(value || '').trim();
    if (!target) return { ok: false, message: 'Enter phone IP:port (from Wireless Debugging).' };
    const r = await runAdb(['connect', target], 6000);
    await saveHardwareConfig({ phoneAdbTarget: target });
    return { ok: r.ok && !/failed|refused|unable/i.test(r.out), message: r.out || 'Connected' };
  }

  const status = await getPhoneAdbStatus();
  if (!status.connected || !status.serial) {
    return { ok: false, message: 'No Z Fold 6 connected via USB or Wireless ADB.' };
  }

  if (action === 'wake') {
    const r = await runAdb(['-s', status.serial, 'shell', 'input', 'keyevent', '224']);
    return { ok: r.ok, message: r.ok ? `Woke ${status.model}` : r.out };
  }
  if (action === 'camera') {
    const r = await runAdb(['-s', status.serial, 'shell', 'am', 'start', '-a', 'android.media.action.STILL_IMAGE_CAMERA']);
    return { ok: r.ok, message: r.ok ? `Opened Camera on ${status.model}` : r.out };
  }
  if (action === 'open-url') {
    const url = String(value || '').trim();
    if (!/^https?:\/\//i.test(url)) return { ok: false, message: 'Valid http(s) URL required.' };
    const r = await runAdb(['-s', status.serial, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', url]);
    return { ok: r.ok, message: r.ok ? `Sent link to ${status.model}` : r.out };
  }
  return { ok: false, message: `Unknown phone action: ${action}` };
}

export async function getGo2RtcStatus() {
  const cfg = await loadHardwareConfig();
  const base = String(cfg.go2rtcUrl || 'http://127.0.0.1:1984').replace(/\/+$/, '');
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 900);
    const r = await fetch(`${base}/api/streams`, { signal: ac.signal });
    clearTimeout(t);
    if (!r.ok) return { online: false, baseUrl: base, streams: [] };
    const data = await r.json();
    const names = Object.keys(data || {});
    const streams = names.map((name) => ({
      name,
      embedUrl: `${base}/stream.html?src=${encodeURIComponent(name)}`,
    }));
    return { online: true, baseUrl: base, streams };
  } catch {
    return { online: false, baseUrl: base, streams: [] };
  }
}
