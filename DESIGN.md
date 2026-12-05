# Strata — Design Specification

## Product Purpose
Strata is a reversible desktop shell layer for Windows 11. It lets a user toggle a focused custom desktop workspace over Windows 11 with a single click or hotkey, optionally hide the native Windows 11 taskbar and desktop icons in Replace Mode, and stay live-synced with real Windows Desktop files, installed Start Menu apps, running windows, wallpaper, and system telemetry.

## Color Tokens
- `--bg-canvas`: `#141518` (deep warm-charcoal base)
- `--bg-surface`: `#1C1E23` (top bar, dock, panels)
- `--bg-surface-elevated`: `#24272F` (interactive tiles, hover surfaces, inputs)
- `--border-subtle`: `#2C303A` (1px structural hairlines)
- `--border-strong`: `#3E4452` (focused/selected boundaries)
- `--text-primary`: `#F2F3F5` (>14:1 contrast on canvas/surface)
- `--text-secondary`: `#A1A7B4` (>6:1 contrast on canvas/surface)
- `--text-muted`: `#7C8392` (tertiary metadata)
- `--accent`: `#4C8DFF` (architectural steel-cobalt focus & primary actions)
- `--accent-hover`: `#669EFF`
- `--signal-sync`: `#34C782` (Windows 11 live sync active)
- `--signal-replace`: `#E5A93C` (Windows 11 taskbar hidden / replace mode active)
- `--signal-danger`: `#E05A5A` (destructive actions)

## Typography
- Primary UI: `"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`
- Monospace / Paths: `"Cascadia Code", "Consolas", monospace`
- Numerals: `font-variant-numeric: tabular-nums` on clocks, telemetry percentages, counts, and file sizes.

## Layout & Restraint Principles
- **Single clear hierarchy**: Top 36px utility bar, spacious synced Desktop file canvas, optional collapsible workspace rail, and floating bottom dock for pinned + live Windows apps.
- **Zero visual slop**: No neon purple/pink gradients, no decorative blur orbs, no emoji crutches, no `transition: all`, no rubbery `scale(1.05)` card bounces.
- **Glass restraint**: `backdrop-filter` used only on the top bar and dock when a wallpaper backdrop is active; panels stay crisp and legible.
- **Accessibility**: Full keyboard navigation (`Tab`, arrows, `Enter`, `Escape`, `Ctrl+K`), visible `:focus-visible` rings, explicit labels on all controls, and `prefers-reduced-motion` support.
