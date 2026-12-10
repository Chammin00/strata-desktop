import fs from 'node:fs';
import fsp from 'node:fs/promises';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEVICES_FILE = path.join(__dirname, 'tv-devices.json');

const DEFAULT_DEVICES = [
  { id: 'lg-1', name: 'LG TV 1', brand: 'lg', ip: '192.168.1.207', mac: 'B0-37-95-0F-B0-10', clientKey: '' },
  { id: 'lg-2', name: 'LG TV 2', brand: 'lg', ip: '192.168.1.83', mac: '60-AB-14-7F-47-D8', clientKey: '' },
  { id: 'lg-3', name: 'LG TV 3', brand: 'lg', ip: '192.168.1.70', mac: 'A4-36-C7-76-C9-3C', clientKey: '' },
  { id: 'sony-1', name: 'Sony Bravia', brand: 'sony', ip: '', mac: '', psk: '0000' },
  { id: 'fire-1', name: 'Fire TV 1', brand: 'firetv', ip: '', mac: '' },
  { id: 'fire-2', name: 'Fire TV 2', brand: 'firetv', ip: '', mac: '' },
];

export async function loadTvDevices() {
  try {
    if (!fs.existsSync(DEVICES_FILE)) {
      await fsp.writeFile(DEVICES_FILE, JSON.stringify(DEFAULT_DEVICES, null, 2), 'utf8');
      return [...DEFAULT_DEVICES];
    }
    const raw = await fsp.readFile(DEVICES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_DEVICES];
  } catch {
    return [...DEFAULT_DEVICES];
  }
}

export async function saveTvDevices(devices) {
  await fsp.writeFile(DEVICES_FILE, JSON.stringify(devices, null, 2), 'utf8');
}

function sendWol(macAddress) {
  return new Promise((resolve) => {
    const clean = String(macAddress || '').replace(/[^0-9a-fA-F]/g, '');
    if (clean.length !== 12) return resolve(false);
    const macBytes = Buffer.from(clean, 'hex');
    const packet = Buffer.alloc(6 + 16 * 6, 0xff);
    for (let i = 0; i < 16; i++) {
      macBytes.copy(packet, 6 + i * 6);
    }
    const sock = dgram.createSocket('udp4');
    sock.bind(() => {
      sock.setBroadcast(true);
      sock.send(packet, 0, packet.length, 9, '255.255.255.255', () => {
        sock.close();
        resolve(true);
      });
    });
  });
}

// Minimal RFC6455 WebSocket helper for LG webOS SSAP (port 3000 / 3001)
function encodeWsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const mask = crypto.randomBytes(4);
  let header;
  if (payload.length < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = 0x80 | payload.length;
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    throw new Error('Payload too large');
  }
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) {
    masked[i] = payload[i] ^ mask[i % 4];
  }
  return Buffer.concat([header, mask, masked]);
}

function parseWsFrames(buf) {
  const messages = [];
  let offset = 0;
  while (offset + 2 <= buf.length) {
    const opcode = buf[offset] & 0x0f;
    let len = buf[offset + 1] & 0x7f;
    let headerLen = 2;
    if (len === 126) {
      if (offset + 4 > buf.length) break;
      len = buf.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (len === 127) {
      if (offset + 10 > buf.length) break;
      len = Number(buf.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }
    if (offset + headerLen + len > buf.length) break;
    if (opcode === 1) {
      messages.push(buf.slice(offset + headerLen, offset + headerLen + len).toString('utf8'));
    }
    offset += headerLen + len;
  }
  return { messages, rest: buf.slice(offset) };
}

const LG_MANIFEST_FALLBACK = {
  manifestVersion: 1,
  appVersion: '1.1',
  signed: {
    created: '20140509',
    appId: 'com.lge.test',
    vendorId: 'com.lge',
    localizedAppNames: { '': 'Strata Remote' },
    localizedVendorNames: { '': 'Strata' },
    permissions: [
      'TEST_SECURE', 'CONTROL_INPUT_TEXT', 'CONTROL_MOUSE_AND_KEYBOARD',
      'READ_INSTALLED_APPS', 'READ_LGE_SDX', 'READ_NOTIFICATIONS',
      'SEARCH', 'WRITE_SETTINGS', 'WRITE_NOTIFICATION_ALERT',
      'CONTROL_POWER', 'READ_CURRENT_CHANNEL', 'READ_RUNNING_APPS',
      'READ_UPDATE_INFO', 'UPDATE_FROM_REMOTE_APP', 'READ_LGE_TV_INPUT_EVENTS',
      'READ_TV_CURRENT_TIME', 'LAUNCH', 'LAUNCH_WEBAPP', 'APP_TO_APP',
      'CLOSE', 'TEST_OPEN', 'TEST_PROTECTED', 'CONTROL_AUDIO',
      'CONTROL_DISPLAY', 'CONTROL_INPUT_JOYSTICK', 'CONTROL_INPUT_MEDIA_RECORDING',
      'CONTROL_INPUT_MEDIA_PLAYBACK', 'CONTROL_INPUT_TV', 'READ_INPUT_DEVICE_LIST',
      'READ_NETWORK_STATE', 'READ_TV_CHANNEL_LIST', 'WRITE_NOTIFICATION_TOAST',
    ],
    serial: '2f930e2d2cfe083771f68e4fe7bb07',
  },
  permissions: [
    'LAUNCH', 'LAUNCH_WEBAPP', 'APP_TO_APP', 'CONTROL_AUDIO',
    'CONTROL_INPUT_MEDIA_PLAYBACK', 'CONTROL_POWER', 'CONTROL_INPUT_TV',
    'READ_INSTALLED_APPS', 'READ_RUNNING_APPS', 'WRITE_NOTIFICATION_TOAST',
  ],
  signatures: [{ signatureVersion: 1, signature: 'eyJhbGdvcml0aG0iOiJSU0EtU0hBMjU2In0=' }],
};

// The TV verifies the signed block, so use the genuine LG-signed manifest shared with Cham Remote.
const LG_MANIFEST_FILE = path.join(__dirname, 'mobile', 'app', 'src', 'main', 'assets', 'remote', 'lg-manifest.json');
const LG_MANIFEST = (() => {
  try {
    return JSON.parse(fs.readFileSync(LG_MANIFEST_FILE, 'utf8'));
  } catch {
    return LG_MANIFEST_FALLBACK;
  }
})();

function lgConnectAndSend(device, uri, payloadObj, useTls) {
  return new Promise((resolve, reject) => {
    const port = useTls ? 3001 : 3000;
    const key = crypto.randomBytes(16).toString('base64');
    const socket = useTls
      ? tls.connect({ host: device.ip, port, rejectUnauthorized: false, timeout: 4500 })
      : net.connect({ host: device.ip, port, timeout: 4500 });

    let upgraded = false;
    let recvBuf = Buffer.alloc(0);
    let settled = false;
    let newClientKey = device.clientKey || '';

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      if (err) reject(err);
      else resolve(result);
    };

    const timer = setTimeout(() => {
      finish(null, {
        ok: true,
        pairingRequired: !newClientKey,
        clientKey: newClientKey,
        message: !newClientKey
          ? 'Check your LG TV screen and click Accept to pair Strata Remote.'
          : 'Command sent to LG TV.',
      });
    }, 3800);

    socket.on('error', (err) => {
      clearTimeout(timer);
      finish(err);
    });

    socket.on(useTls ? 'secureConnect' : 'connect', () => {
      const req = [
        'GET / HTTP/1.1',
        `Host: ${device.ip}:${port}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        '',
        '',
      ].join('\r\n');
      socket.write(req);
    });

    socket.on('data', (chunk) => {
      recvBuf = Buffer.concat([recvBuf, chunk]);
      if (!upgraded) {
        const idx = recvBuf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        upgraded = true;
        recvBuf = recvBuf.slice(idx + 4);
        const regMsg = {
          type: 'register',
          id: 'reg_1',
          payload: {
            forcePairing: false,
            pairingType: 'PROMPT',
            'client-key': device.clientKey || undefined,
            manifest: LG_MANIFEST,
          },
        };
        socket.write(encodeWsTextFrame(JSON.stringify(regMsg)));
      }

      const { messages, rest } = parseWsFrames(recvBuf);
      recvBuf = rest;

      for (const raw of messages) {
        try {
          const msg = JSON.parse(raw);
          if (msg.type === 'registered') {
            if (msg.payload && msg.payload['client-key']) {
              newClientKey = msg.payload['client-key'];
            }
            if (!uri) {
              clearTimeout(timer);
              return finish(null, { ok: true, clientKey: newClientKey, message: 'LG TV paired!' });
            }
            const cmdMsg = {
              type: 'request',
              id: 'cmd_1',
              uri,
              payload: payloadObj || {},
            };
            socket.write(encodeWsTextFrame(JSON.stringify(cmdMsg)));
          } else if (msg.id === 'cmd_1') {
            clearTimeout(timer);
            return finish(null, { ok: true, clientKey: newClientKey, message: 'Sent to LG TV.' });
          } else if (msg.type === 'error') {
            clearTimeout(timer);
            return finish(null, {
              ok: false,
              clientKey: newClientKey,
              message: msg.error || 'LG TV rejected command.',
            });
          }
        } catch {
          // ignore partial JSON
        }
      }
    });
  });
}

async function sendLgCommand(device, command, appKey) {
  if (command === 'power_on') {
    const sent = await sendWol(device.mac);
    return {
      ok: sent,
      message: sent ? `Sent Wake-on-LAN to ${device.name}.` : `Set MAC address for ${device.name} to enable Power On.`,
    };
  }

  const LG_APPS = {
    youtube: 'youtube.leanback.v4',
    ytmusic: 'youtube.leanback.v4',
    netflix: 'netflix',
    prime: 'amazon',
    twitch: 'tv.twitch.tv.starshot.lg',
    spotify: 'spotify-beehive',
    crunchyroll: 'crunchyroll',
  };

  let uri = '';
  let payload = {};
  switch (command) {
    case 'pair': uri = ''; break;
    case 'power_off': uri = 'ssap://system/turnOff'; break;
    case 'vol_up': uri = 'ssap://audio/volumeUp'; break;
    case 'vol_down': uri = 'ssap://audio/volumeDown'; break;
    case 'mute': uri = 'ssap://audio/setMute'; payload = { mute: true }; break;
    case 'unmute': uri = 'ssap://audio/setMute'; payload = { mute: false }; break;
    case 'ch_up': uri = 'ssap://tv/channelUp'; break;
    case 'ch_down': uri = 'ssap://tv/channelDown'; break;
    case 'play': uri = 'ssap://media.controls/play'; break;
    case 'pause': uri = 'ssap://media.controls/pause'; break;
    case 'launch_app':
      uri = 'ssap://system.launcher/launch';
      payload = { id: LG_APPS[appKey] || appKey || 'youtube.leanback.v4' };
      break;
    default:
      return { ok: false, message: `Unsupported LG command: ${command}` };
  }

  let res;
  try {
    res = await lgConnectAndSend(device, uri, payload, true);
  } catch {
    res = await lgConnectAndSend(device, uri, payload, false);
  }

  if (res.clientKey && res.clientKey !== device.clientKey) {
    const all = await loadTvDevices();
    const updated = all.map((d) => (d.id === device.id ? { ...d, clientKey: res.clientKey } : d));
    await saveTvDevices(updated);
  }
  return res;
}

const SONY_IRCC_CODES = {
  power_off: 'AAAAAQAAAAEAAAAvAw==',
  power_on: 'AAAAAQAAAAEAAAAuAw==',
  vol_up: 'AAAAAQAAAAEAAAASAw==',
  vol_down: 'AAAAAQAAAAEAAAATAw==',
  mute: 'AAAAAQAAAAEAAAAUAw==',
  ch_up: 'AAAAAQAAAAEAAAAQAw==',
  ch_down: 'AAAAAQAAAAEAAAARAw==',
  home: 'AAAAAQAAAAEAAABgAw==',
  back: 'AAAAAgAAAJcAAAAjAw==',
  ok: 'AAAAAQAAAAEAAABlAw==',
  play: 'AAAAAgAAAJcAAAAaAw==',
  pause: 'AAAAAgAAAJcAAAAZAw==',
};

async function sendSonyCommand(device, command) {
  const psk = device.psk || '0000';
  if (command === 'power_on' && device.mac) {
    await sendWol(device.mac);
  }
  const code = SONY_IRCC_CODES[command] || SONY_IRCC_CODES.ok;
  const soap = `<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:X_SendIRCC xmlns:u="urn:schemas-sony-com:service:IRCC:1"><IRCCCode>${code}</IRCCCode></u:X_SendIRCC></s:Body></s:Envelope>`;
  const r = await fetch(`http://${device.ip}/sony/IRCC`, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/xml; charset=UTF-8',
      'X-Auth-PSK': psk,
      SOAPACTION: '"urn:schemas-sony-com:service:IRCC:1#X_SendIRCC"',
    },
    body: soap,
  });
  return {
    ok: r.ok,
    message: r.ok ? `Sent ${command} to ${device.name}.` : `Sony HTTP ${r.status} (check IP Control PSK).`,
  };
}

function runAdb(args) {
  return new Promise((resolve) => {
    execFile('adb', args, { timeout: 5000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: (stdout || stderr || '').trim() });
    });
  });
}

async function sendFireTvCommand(device, command, appKey) {
  const target = `${device.ip}:5555`;
  await runAdb(['connect', target]);

  const KEYCODES = {
    power_off: '223',
    power_on: '224',
    vol_up: '24',
    vol_down: '25',
    mute: '164',
    ch_up: '166',
    ch_down: '167',
    home: '3',
    back: '4',
    ok: '23',
    play: '85',
    pause: '85',
  };

  const FIRE_APPS = {
    youtube: 'com.amazon.firetv.youtube',
    netflix: 'com.netflix.ninja',
    prime: 'com.amazon.avod',
    twitch: 'tv.twitch.android.app',
    spotify: 'com.spotify.tv.android',
    crunchyroll: 'com.crunchyroll.crunchyroid',
  };

  if (command === 'launch_app' && FIRE_APPS[appKey]) {
    const res = await runAdb(['-s', target, 'shell', 'monkey', '-p', FIRE_APPS[appKey], '-c', 'android.intent.category.LAUNCHER', '1']);
    return { ok: res.ok, message: res.ok ? `Launched ${appKey} on ${device.name}.` : res.out || 'Fire TV ADB failed.' };
  }

  const kc = KEYCODES[command] || '23';
  const res = await runAdb(['-s', target, 'shell', 'input', 'keyevent', kc]);
  return { ok: res.ok, message: res.ok ? `Sent ${command} to ${device.name}.` : res.out || 'Enable ADB Debugging on Fire TV.' };
}

export async function dispatchTvCommand(deviceId, command, appKey) {
  const devices = await loadTvDevices();
  const device = devices.find((d) => d.id === deviceId);
  if (!device) return { ok: false, message: 'TV not found.' };
  if (!device.ip) return { ok: false, message: `Set IP address for ${device.name} first (click Setup).` };

  try {
    if (device.brand === 'lg') return await sendLgCommand(device, command, appKey);
    if (device.brand === 'sony') return await sendSonyCommand(device, command);
    if (device.brand === 'firetv') return await sendFireTvCommand(device, command, appKey);
    return { ok: false, message: `Unknown brand: ${device.brand}` };
  } catch (err) {
    return { ok: false, message: `${device.name}: ${err.message}` };
  }
}

export async function scanLanForTvs() {
  return new Promise((resolve) => {
    const ps = `
      $n = Get-NetNeighbor -AddressFamily IPv4 | Where-Object { $_.State -in @('Reachable','Stale','Delay') -and $_.IPAddress -match '^(192\\.168\\.|10\\.)' } | Sort-Object IPAddress -Unique;
      $out = @();
      foreach ($row in $n) {
        $ip = $row.IPAddress;
        $mac = $row.LinkLayerAddress;
        $open = @();
        foreach ($pt in @(3000, 3001, 5555)) {
          $c = New-Object System.Net.Sockets.TcpClient;
          $ar = $c.BeginConnect($ip, $pt, $null, $null);
          if ($ar.AsyncWaitHandle.WaitOne(160, $false) -and $c.Connected) { $open += $pt }
          $c.Close();
        }
        if ($open.Count -gt 0) {
          $brand = if ($open -contains 3000 -or $open -contains 3001) { 'lg' } else { 'firetv' };
          $out += [PSCustomObject]@{ ip=$ip; mac=$mac; brand=$brand; ports=($open -join ',') };
        }
      }
      $out | ConvertTo-Json -Compress
    `;
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { timeout: 12000 }, (err, stdout) => {
      if (err || !stdout.trim()) return resolve([]);
      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(Array.isArray(parsed) ? parsed : [parsed]);
      } catch {
        resolve([]);
      }
    });
  });
}
