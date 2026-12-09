import { useRef, useState } from 'react';
import { Download, Image, Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  AccentPreset,
  BackdropPreset,
  CardStockPreset,
  DeskMatPreset,
  PageTheme,
  ThemeConfig,
} from '../types';

export interface EditableBinder {
  id: string;
  name: string;
  code: string;
  spineColor: string;
}

interface CustomizerModalProps {
  theme: ThemeConfig;
  activePageName: string;
  activePageTheme: PageTheme;
  activeBackdrop: BackdropPreset;
  availableSurfaces: Array<{ id: BackdropPreset; label: string }>;
  binders: EditableBinder[];
  onChangeTheme: (next: ThemeConfig) => void;
  onChangePageTheme: (patch: PageTheme) => void;
  onAddBinder: (name: string, color: string) => void;
  onUpdateBinder: (id: string, patch: Partial<EditableBinder>) => void;
  onDeleteBinder: (id: string) => void;
  onExportProfile: () => void;
  onImportProfile: (rawJson: string) => void;
  onClose: () => void;
}

const ACCENT_OPTIONS: Array<{ id: AccentPreset; label: string; swatch: string }> = [
  { id: 'brass', label: 'Brass Gold', swatch: '#C9A45C' },
  { id: 'cobalt', label: 'Cobalt Blue', swatch: '#4B9CFF' },
  { id: 'emerald', label: 'Emerald', swatch: '#38D185' },
  { id: 'crimson', label: 'Crimson', swatch: '#E25B69' },
  { id: 'titanium', label: 'Titanium', swatch: '#C4CCD9' },
];

const CARD_OPTIONS: Array<{ id: CardStockPreset; label: string }> = [
  { id: 'cream', label: 'Cream Paper' },
  { id: 'obsidian', label: 'Obsidian Dark' },
  { id: 'blueprint', label: 'Slate Blueprint' },
];

const MAT_OPTIONS: Array<{ id: DeskMatPreset; label: string }> = [
  { id: 'glass', label: 'Frosted Glass' },
  { id: 'charcoal', label: 'Charcoal Leather' },
  { id: 'espresso', label: 'Espresso Leather' },
  { id: 'slate', label: 'Matte Slate' },
];

const SPINE_SWATCHES = ['#2A4E85', '#235D45', '#8A5622', '#7A323E', '#5A3A7E', '#1E6B7B', '#4B5563'];

export function CustomizerModal({
  theme,
  activePageName,
  activePageTheme,
  activeBackdrop,
  availableSurfaces,
  binders,
  onChangeTheme,
  onChangePageTheme,
  onAddBinder,
  onUpdateBinder,
  onDeleteBinder,
  onExportProfile,
  onImportProfile,
  onClose,
}: CustomizerModalProps) {
  const [newBinderName, setNewBinderName] = useState('');
  const [newBinderColor, setNewBinderColor] = useState(SPINE_SWATCHES[4]);
  const [scope, setScope] = useState<'page' | 'global'>('page');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  const handleWallpaperPick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 1440;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onChangePageTheme({ customWallpaper: canvas.toDataURL('image/jpeg', 0.82) });
        } else {
          onChangePageTheme({ customWallpaper: dataUrl });
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const effectiveAccent = scope === 'page' ? activePageTheme.accent ?? theme.accent : theme.accent;
  const effectiveCardStock =
    scope === 'page' ? activePageTheme.cardStock ?? theme.cardStock : theme.cardStock;
  const effectiveDeskMat =
    scope === 'page' ? activePageTheme.deskMat ?? theme.deskMat : theme.deskMat;
  const effectiveBackdrop = activePageTheme.backdrop ?? activeBackdrop;

  const setAccent = (accent: AccentPreset) => {
    if (scope === 'page') onChangePageTheme({ accent });
    else onChangeTheme({ ...theme, accent });
  };

  const setCardStock = (cardStock: CardStockPreset) => {
    if (scope === 'page') onChangePageTheme({ cardStock });
    else onChangeTheme({ ...theme, cardStock });
  };

  const setDeskMat = (deskMat: DeskMatPreset) => {
    if (scope === 'page') onChangePageTheme({ deskMat });
    else onChangeTheme({ ...theme, deskMat });
  };

  const handleCreateBinder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newBinderName.trim();
    if (!cleaned) return;
    onAddBinder(cleaned, newBinderColor);
    setNewBinderName('');
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Customize Cham GUI"
    >
      <div className="palette customizer-modal" onClick={(e) => e.stopPropagation()}>
        <div className="add-modal-top">
          <h2 style={{ margin: 0, fontSize: '15px' }}>Customize Cham GUI</h2>
          <button type="button" className="metal-btn" onClick={onClose} aria-label="Close">
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        <div className="customizer-body">
          {/* Identity & Layout */}
          <div className="customizer-section">
            <span className="popover-label">Workbench Nameplate & Clock</span>
            <div className="customizer-row">
              <input
                type="text"
                className="customizer-input"
                value={theme.brandTitle}
                onChange={(e) => onChangeTheme({ ...theme, brandTitle: e.target.value })}
                placeholder="CHAM GUI"
                maxLength={28}
              />
              <button
                type="button"
                className={`surface-chip ${theme.clock24h ? 'active' : ''}`}
                onClick={() => onChangeTheme({ ...theme, clock24h: !theme.clock24h })}
              >
                {theme.clock24h ? '24-Hour Clock' : '12-Hour Clock'}
              </button>
              <button
                type="button"
                className={`surface-chip ${theme.compactDock !== false ? 'active' : ''}`}
                onClick={() =>
                  onChangeTheme({ ...theme, compactDock: theme.compactDock === false })
                }
              >
                {theme.compactDock !== false ? 'Icon-Only Dock' : 'Labeled Dock'}
              </button>
            </div>
          </div>

          {/* Theme Scope Toggle */}
          <div className="customizer-section">
            <span className="popover-label">Theme Target</span>
            <div className="segmented two">
              <button
                type="button"
                className={scope === 'page' ? 'active' : ''}
                onClick={() => setScope('page')}
              >
                This Page ({activePageName})
              </button>
              <button
                type="button"
                className={scope === 'global' ? 'active' : ''}
                onClick={() => setScope('global')}
              >
                Global Default
              </button>
            </div>
          </div>

          {/* Page Background & Custom Wallpaper Photo */}
          <div className="customizer-section">
            <span className="popover-label">
              {scope === 'page' ? `Background for ${activePageName}` : 'Background Surface'}
            </span>
            <div className="accent-chip-row">
              {availableSurfaces.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`surface-chip ${
                    !activePageTheme.customWallpaper && effectiveBackdrop === opt.id ? 'active' : ''
                  }`}
                  onClick={() => onChangePageTheme({ backdrop: opt.id, customWallpaper: '' })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="customizer-row" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="metal-btn"
                onClick={() => wallpaperInputRef.current?.click()}
              >
                <Image size={13} strokeWidth={2} />
                <span>Pick Custom Photo ({activePageName})</span>
              </button>
              {activePageTheme.customWallpaper && (
                <button
                  type="button"
                  className="metal-btn"
                  onClick={() => onChangePageTheme({ customWallpaper: '' })}
                >
                  <X size={13} strokeWidth={2} />
                  <span>Clear Photo</span>
                </button>
              )}
              <input
                ref={wallpaperInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleWallpaperPick(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Hardware Accent */}
          <div className="customizer-section">
            <span className="popover-label">Hardware Accent</span>
            <div className="accent-chip-row">
              {ACCENT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`surface-chip accent-option ${effectiveAccent === opt.id ? 'active' : ''}`}
                  onClick={() => setAccent(opt.id)}
                >
                  <span className="accent-dot" style={{ backgroundColor: opt.swatch }} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Card Stock & Desk Mat */}
          <div className="customizer-two-col">
            <div className="customizer-section">
              <span className="popover-label">Card Stock</span>
              <div className="surface-grid">
                {CARD_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`surface-chip ${effectiveCardStock === opt.id ? 'active' : ''}`}
                    onClick={() => setCardStock(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="customizer-section">
              <span className="popover-label">Desk Mat</span>
              <div className="surface-grid">
                {MAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`surface-chip ${effectiveDeskMat === opt.id ? 'active' : ''}`}
                    onClick={() => setDeskMat(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Binder Manager */}
          <div className="customizer-section">
            <span className="popover-label">Manage Binders (Screens / Tabs)</span>
            <div className="binder-editor-list">
              {binders.map((b) => (
                <div key={b.id} className="binder-editor-row">
                  <input
                    type="color"
                    className="binder-color-picker"
                    value={b.spineColor}
                    onChange={(e) => onUpdateBinder(b.id, { spineColor: e.target.value })}
                    aria-label={`Color for ${b.name}`}
                  />
                  <input
                    type="text"
                    className="customizer-input code"
                    value={b.code}
                    onChange={(e) => onUpdateBinder(b.id, { code: e.target.value })}
                    aria-label={`Code for ${b.name}`}
                  />
                  <input
                    type="text"
                    className="customizer-input"
                    value={b.name}
                    onChange={(e) => onUpdateBinder(b.id, { name: e.target.value })}
                    aria-label={`Name for ${b.name}`}
                  />
                  {binders.length > 1 && (
                    <button
                      type="button"
                      className="metal-btn"
                      onClick={() => onDeleteBinder(b.id)}
                      title={`Delete ${b.name}`}
                      aria-label={`Delete ${b.name}`}
                    >
                      <Trash2 size={12} strokeWidth={2} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form className="binder-add-form" onSubmit={handleCreateBinder}>
              <input
                type="color"
                className="binder-color-picker"
                value={newBinderColor}
                onChange={(e) => setNewBinderColor(e.target.value)}
                aria-label="New binder color"
              />
              <input
                type="text"
                className="customizer-input"
                value={newBinderName}
                onChange={(e) => setNewBinderName(e.target.value)}
                placeholder="New binder name (e.g. Emulators, Streaming, Daily)..."
              />
              <button type="submit" className="brass-button">
                <Plus size={13} strokeWidth={2} />
                <span>Add</span>
              </button>
            </form>
          </div>

          {/* Profile Export / Import */}
          <div className="customizer-section">
            <span className="popover-label">Sync Profile (Desktop ↔ Z Fold 6)</span>
            <div className="customizer-row">
              <button type="button" className="metal-btn" onClick={onExportProfile}>
                <Download size={13} strokeWidth={2} />
                <span>Export Cham GUI Profile (.json)</span>
              </button>
              <button
                type="button"
                className="metal-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={13} strokeWidth={2} />
                <span>Import Profile (.json)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      onImportProfile(reader.result);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
