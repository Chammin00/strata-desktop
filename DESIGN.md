# Strata — The Creator's Studio Workbench (Design Specification)

## Concept & Niche
Strata is a tactile, physical-world Windows 11 desktop shell modeled after a **Creator's Studio Workbench**. Instead of flat SaaS panels, the desktop is a warm dark-walnut wooden desk with a stitched leather desk mat, a top shelf of physical workspace binders that fan out into interactive studio cards, a slide-out analog hardware Control Console with live CPU/RAM VU needle gauges and mechanical toggle switches, and a real ruled paper notepad resting on the desk corner.

## Color & Material Tokens
- `--wood-base`: `#2B1F17` (dark walnut base fallback behind overhead walnut texture)
- `--mat-leather`: `#1B1D21` (matte charcoal leather desk mat with stitched seam `#333742`)
- `--console-face`: `#202226` (brushed gunmetal anodized aluminum hardware faceplate)
- `--console-bezel`: `#353840` (chamfered metal trim)
- `--brass-gold`: `#C9A45C` (engraved brass label plates, gauge trim, warm indicator highlights)
- `--paper-cream`: `#F2ECDD` (physical studio card stock & desk notepad paper)
- `--paper-ink`: `#1E2025` (high-contrast dark ink on paper, >12:1 contrast)
- `--text-primary`: `#F2EFE9` (warm off-white on dark metal/leather, >13:1 contrast)
- `--text-secondary`: `#B3ADA3` (muted warm silver on dark metal/leather, >6.5:1 contrast)
- `--led-green`: `#38D185` (active sync / power LED)
- `--led-amber`: `#E5A93C` (replace mode / active hardware LED)
- `--led-red`: `#E05A5A` (mute / danger LED)
- Binder Spines:
  - 3D & Gaming: `#2A4E85`
  - AI & Agents: `#235D45`
  - Creator & Media: `#8A5622`
  - Certs & Labs: `#7A323E`
  - Windows Desktop: `#3A3F4A`

## Typography
- Primary UI / Engraved Labels: `"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`
- Hardware Engraving & Telemetry: `"Cascadia Code", "Consolas", monospace` with `tabular-nums`

## Craft & Accessibility Rules
- Zero generic AI neon purple/pink gradients, zero decorative blur orbs, zero emoji crutches, zero `transition: all`.
- High contrast (>= 4.5:1) on both dark metal surfaces and cream paper cards.
- Full keyboard navigation (`Tab`, `Ctrl+K`, `Escape`, arrow keys) and `@media (prefers-reduced-motion: reduce)` support.
