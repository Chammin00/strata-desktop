import { useCallback, useEffect, useState } from 'react';
import { Camera, Copy, Cpu, Gamepad2, Power, RefreshCw, Smartphone, Video, X } from 'lucide-react';
import { getApiBase, isAndroidApp } from '../utils/apiBase';
import { playBrassClick } from '../utils/soundFx';

interface HardwareConfig {
  xboxIp: string;
  xboxLiveId: string;
  phoneAdbTarget: string;
  go2rtcUrl: string;
}

interface PhoneStatus {
  connected: boolean;
  serial?: string;
  model?: string;
  battery?: number | null;
  charging?: boolean;
}

interface Go2RtcStatus {
  online: boolean;
  baseUrl: string;
  streams: { name: string; embedUrl: string }[];
}

interface HardwareBridgeModalProps {
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function HardwareBridgeModal({ onClose, onToast }: HardwareBridgeModalProps) {
  const [serverUrl, setServerUrl] = useState(() => getApiBase());
  const [config, setConfig] = useState<HardwareConfig>({
    xboxIp: '',
    xboxLiveId: '',
    phoneAdbTarget: '',
    go2rtcUrl: 'http://127.0.0.1:1984',
  });
  const [phone, setPhone] = useState<PhoneStatus>({ connected: false });
  const [go2rtc, setGo2rtc] = useState<Go2RtcStatus>({ online: false, baseUrl: 'http://127.0.0.1:1984', streams: [] });
  const [sendUrl, setSendUrl] = useState('');

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/hardware/status`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        config?: HardwareConfig;
        phone?: PhoneStatus;
        go2rtc?: Go2RtcStatus;
      };
      if (data.ok) {
        if (data.config) setConfig(data.config);
        if (data.phone) setPhone(data.phone);
        if (data.go2rtc) setGo2rtc(data.go2rtc);
      }
    } catch {
      onToast('PC helper server offline.');
    }
  }, [onToast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveConfig = async (patch: Partial<HardwareConfig>) => {
    const next = { ...config, ...patch };
    setConfig(next);
    try {
      await fetch(`${getApiBase()}/api/hardware/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      onToast('Hardware settings saved.');
    } catch {
      onToast('Failed to save settings.');
    }
  };

  const wakeXbox = async () => {
    playBrassClick();
    await saveConfig({ xboxIp: config.xboxIp, xboxLiveId: config.xboxLiveId });
    try {
      const res = await fetch(`${getApiBase()}/api/hardware/xbox-wake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: config.xboxIp, liveId: config.xboxLiveId }),
      });
      const data = (await res.json()) as { message?: string };
      onToast(data.message ?? 'Sent Xbox wake packet');
    } catch {
      onToast('Xbox wake failed.');
    }
  };

  const phoneAction = async (action: string, value?: string) => {
    playBrassClick();
    try {
      const res = await fetch(`${getApiBase()}/api/hardware/phone-action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, value }),
      });
      const data = (await res.json()) as { message?: string };
      onToast(data.message ?? 'Sent to phone');
      void refresh();
    } catch {
      onToast('Phone ADB action failed.');
    }
  };

  return (
    <div className="pc-modal-backdrop" onClick={onClose}>
      <div
        className="pc-drawer-modal pc-hw-modal"
        role="dialog"
        aria-label="Hardware Pairing and Companion"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pc-drawer-head">
          <span className="pc-drawer-title">
            <Cpu size={14} /> HARDWARE BRIDGE (XBOX · Z FOLD 6 · GO2RTC)
          </span>
          <div className="pc-drawer-head-right">
            <button type="button" className="pc-mini-btn" onClick={() => void refresh()}>
              <RefreshCw size={11} /> Refresh
            </button>
            <button type="button" className="pc-mini-btn" onClick={onClose} aria-label="Close">
              <X size={12} />
            </button>
          </div>
        </div>

        <div className="pc-hw-sections">
          {isAndroidApp() && (
            <section className="pc-hw-sec">
              <div className="pc-hw-sec-head">
                <span>PC HELPER BRIDGE URL (WI-FI)</span>
              </div>
              <div className="pc-hw-row">
                <input
                  className="pc-input"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="http://192.168.1.67:4179"
                />
                <button
                  type="button"
                  className="pc-btn-gold"
                  onClick={() => {
                    localStorage.setItem('strata.pc.serverUrl', serverUrl.trim());
                    onToast('Saved PC Bridge URL — refreshing...');
                    void refresh();
                  }}
                >
                  Save
                </button>
              </div>
            </section>
          )}

          {/* 2. Physical Xbox Console Wake-on-LAN */}
          <section className="pc-hw-sec">
            <div className="pc-hw-sec-head">
              <span><Gamepad2 size={12} /> PHYSICAL XBOX CONSOLE (UDP 5050 WAKE)</span>
              <button type="button" className="pc-btn-gold" onClick={() => void wakeXbox()}>
                <Power size={11} /> Wake Xbox
              </button>
            </div>
            <div className="pc-hw-row two">
              <input
                className="pc-input"
                value={config.xboxIp}
                onChange={(e) => setConfig({ ...config, xboxIp: e.target.value })}
                placeholder="Xbox IP (e.g. 192.168.1.x)"
              />
              <input
                className="pc-input"
                value={config.xboxLiveId}
                onChange={(e) => setConfig({ ...config, xboxLiveId: e.target.value })}
                placeholder="Live Device ID (FD00...)"
              />
            </div>
          </section>

          {/* 3. Galaxy Z Fold 6 Wireless ADB Companion */}
          <section className="pc-hw-sec">
            <div className="pc-hw-sec-head">
              <span>
                <Smartphone size={12} /> GALAXY Z FOLD 6 ADB ·{' '}
                {phone.connected
                  ? `${phone.model}${phone.battery != null ? ` (${phone.battery}%${phone.charging ? '⚡' : ''})` : ''}`
                  : 'NOT CONNECTED'}
              </span>
            </div>
            <div className="pc-hw-row">
              <input
                className="pc-input"
                value={config.phoneAdbTarget}
                onChange={(e) => setConfig({ ...config, phoneAdbTarget: e.target.value })}
                placeholder="Wireless Debugging IP:Port (e.g. 192.168.1.x:37421)"
              />
              <button
                type="button"
                className="pc-btn-gold"
                onClick={() => void phoneAction('connect', config.phoneAdbTarget)}
              >
                Connect
              </button>
            </div>
            <div className="pc-hw-btn-row">
              <button type="button" className="pc-mini-btn" onClick={() => void phoneAction('wake')}>
                Wake Screen
              </button>
              <button type="button" className="pc-mini-btn" onClick={() => void phoneAction('camera')}>
                <Camera size={11} /> Open Camera
              </button>
              <input
                className="pc-input pc-hw-url-in"
                value={sendUrl}
                onChange={(e) => setSendUrl(e.target.value)}
                placeholder="Send https://... to phone"
              />
              <button
                type="button"
                className="pc-mini-btn"
                onClick={() => {
                  if (sendUrl.trim()) {
                    void phoneAction('open-url', sendUrl.trim());
                    setSendUrl('');
                  }
                }}
              >
                Send
              </button>
            </div>
          </section>

          {/* 4. go2rtc Local Camera Bridge */}
          <section className="pc-hw-sec">
            <div className="pc-hw-sec-head">
              <span>
                <Video size={12} /> GO2RTC CAMERA BRIDGE (:1984) · {go2rtc.online ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
            {go2rtc.streams.length === 0 ? (
              <p className="pc-hw-note">
                Run local <code>go2rtc</code> on port <code>1984</code> with your Nest Doorbell / Blink feeds, then click Refresh to copy embed URLs straight into the Cameras pane.
              </p>
            ) : (
              <div className="pc-hw-streams">
                {go2rtc.streams.map((s) => (
                  <div key={s.name} className="pc-hw-stream-row">
                    <span>{s.name}</span>
                    <code>{s.embedUrl}</code>
                    <button
                      type="button"
                      className="pc-mini-btn"
                      onClick={() => {
                        navigator.clipboard?.writeText(s.embedUrl).catch(() => {});
                        onToast(`Copied ${s.name} stream URL — paste into Cameras → Set Stream`);
                      }}
                    >
                      <Copy size={11} /> Copy
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
