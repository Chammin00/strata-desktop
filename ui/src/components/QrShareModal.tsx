import { useState } from 'react';
import { ClipboardCopy, QrCode, Share2, Wifi, X } from 'lucide-react';

interface QrShareModalProps {
  pcBridgeUrl: string;
  onCopy: (text: string) => void;
  onShare: (text: string) => void;
  onClose: () => void;
}

export function QrShareModal({
  pcBridgeUrl,
  onCopy,
  onShare,
  onClose,
}: QrShareModalProps) {
  const [mode, setMode] = useState<'preset' | 'wifi'>('preset');
  const [qrText, setQrText] = useState('https://www.youtube.com/@chaseham00');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');

  const payload =
    mode === 'wifi' && wifiSsid.trim()
      ? `WIFI:T:WPA;S:${wifiSsid.trim()};P:${wifiPass};;`
      : qrText.trim() || 'https://www.youtube.com/@chaseham00';

  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=10&data=${encodeURIComponent(payload)}`;

  return (
    <div className="auto-modal" onClick={(e) => e.stopPropagation()}>
      <div className="auto-head">
        <span className="auto-brand">
          <QrCode size={14} strokeWidth={2.4} />
          <span>1-TAP QR CODE SHARE</span>
        </span>
        <button type="button" className="weather-mini-btn" onClick={onClose} aria-label="Close QR Generator">
          <X size={13} strokeWidth={2.2} />
        </button>
      </div>

      {/* Presets */}
      <div className="ai-power-prompts">
        <button
          type="button"
          className={`desk-3d-chip ${mode === 'preset' && qrText.includes('@chaseham00') ? 'accent' : ''}`}
          onClick={() => {
            setMode('preset');
            setQrText('https://www.youtube.com/@chaseham00');
          }}
        >
          @chaseham00 YT
        </button>
        <button
          type="button"
          className={`desk-3d-chip ${mode === 'preset' && qrText.includes('Chammin00') ? 'accent' : ''}`}
          onClick={() => {
            setMode('preset');
            setQrText('https://github.com/Chammin00');
          }}
        >
          GitHub
        </button>
        <button
          type="button"
          className={`desk-3d-chip ${mode === 'preset' && qrText === pcBridgeUrl ? 'accent' : ''}`}
          onClick={() => {
            setMode('preset');
            setQrText(pcBridgeUrl);
          }}
        >
          PC Link IP
        </button>
        <button
          type="button"
          className={`desk-3d-chip ${mode === 'wifi' ? 'accent' : ''}`}
          onClick={() => setMode('wifi')}
        >
          <Wifi size={10} strokeWidth={2.2} /> Guest Wi-Fi
        </button>
      </div>

      {mode === 'wifi' ? (
        <div className="qr-wifi-inputs">
          <input
            type="text"
            className="auto-url-input"
            value={wifiSsid}
            onChange={(e) => setWifiSsid(e.target.value)}
            placeholder="Wi-Fi Network Name (SSID)"
          />
          <input
            type="text"
            className="auto-url-input"
            value={wifiPass}
            onChange={(e) => setWifiPass(e.target.value)}
            placeholder="Wi-Fi Password"
          />
        </div>
      ) : (
        <input
          type="text"
          className="auto-url-input"
          value={qrText}
          onChange={(e) => setQrText(e.target.value)}
          placeholder="Paste any URL, phone number, or text..."
        />
      )}

      <div className="qr-preview-box">
        <img src={qrImgUrl} alt="Generated QR Code" className="qr-preview-img" />
        <span className="qr-caption">{mode === 'wifi' ? `Wi-Fi: ${wifiSsid || 'Enter SSID'}` : payload}</span>
      </div>

      <div className="auto-btn-row">
        <button type="button" className="metal-btn" onClick={() => onCopy(payload)}>
          <ClipboardCopy size={12} strokeWidth={2.2} />
          <span>Copy</span>
        </button>
        <button type="button" className="metal-btn primary" onClick={() => onShare(payload)}>
          <Share2 size={12} strokeWidth={2.2} />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
