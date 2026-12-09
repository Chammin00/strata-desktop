# Strata Workbench — Architecture & Build Playbook

This playbook captures the verified patterns, Win32 invariants, and design architecture behind **Strata — The Creator's Studio Workbench** so future sessions can extend or replicate this desktop GUI cleanly.

## 1. Hybrid Stack (.NET 10 WPF + WebView2 + React/TypeScript)
- **Why this stack**: Native Win32 shell control, low RAM footprint, system tray (`NotifyIcon`), global hotkeys (`RegisterHotKey`), and zero Electron bloat—paired with a hardware-accelerated React UI served from `https://strata.app/` via `SetVirtualHostNameToFolderMapping`.
- **Google Drive Build Hygiene**: Because source files live under `G:\My Drive\...`, `Build-Strata.ps1` mirrors `ui/` and `host/` into `%LOCALAPPDATA%\StrataDesktop\build\` on local NTFS SSD before running `npm run build` and `dotnet build -c Release -o %LOCALAPPDATA%\StrataDesktop\app`. Never run `npm install` or emit `.exe` outputs directly inside `G:\My Drive`.

## 2. Reversible Windows 11 Shell Safety Invariants
- **Overlay Mode (Default)**: Sizes Strata to `SystemParameters.WorkArea`, keeping the native Windows 11 taskbar visible.
- **Replace Mode**: Hides `Shell_TrayWnd`, `Shell_SecondaryTrayWnd`, and `SHELLDLL_DefView` (under `Progman` or `WorkerW`), expanding Strata to full screen.
- **Fail-Safe Teardown**: `AppDomain.UnhandledException`, `ProcessExit`, `DispatcherUnhandledException`, and `MainWindow.Closing` all invoke `WindowsShellService.RestoreWindowsDesktop()` so Windows 11 is never left without a taskbar.
- **Instant Toggle**: `Ctrl + Alt + Space` global hotkey, top-bar **Windows 11** button, System Tray menu, and a draggable always-on-top `TogglePillWindow` when hidden.

## 3. Native Sync & Icon Pipeline
- **Icon Cache (`IconCacheService.cs`)**: Extracts native shell icons via `SHGetFileInfoW(SHGFI_ICON | SHGFI_LARGEICON)` and caches PNGs in `%LOCALAPPDATA%\StrataDesktop\assets\icons\`, served over `https://strata.assets/icons/`.
- **Custom Assets**: Images placed in `host/Assets/` (e.g., `walnut-desk.jpg`, `rom-studio-icon.png`) copy to output via `StrataHost.csproj` and are served through `https://strata.assets/icons/`.
- **Script Launchers (`WindowsSyncService.cs`)**: `.ps1` files launch via `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "<path>"` with `WorkingDirectory` set to the script's folder; `.bat` files inherit their folder's `WorkingDirectory`.

## 4. Tactile Workbench UI Architecture
- **Binder Shelf + Fanned Card Deck (`BinderDeck.tsx`)**: Color-coded physical spine binders pull down onto a stitched charcoal leather mat and fan out heavy-stock cream studio cards (`#F2ECDD`) with wheel-flip navigation, corner-peel hover, and a 1-click flat grid layout with drag-and-drop reordering.
- **Analog Hardware Control Panel (`AnalogConsole.tsx`)**: Brushed gunmetal faceplate with live CPU/RAM VU needle gauges (`GetSystemTimes` + `GlobalMemoryStatusEx`), mechanical toggle switches with glowing LEDs, rotary volume dial, and Win32 media keys (`keybd_event`).
- **Desk Notepad (`DeskNotepad.tsx`)**: Auto-saving ruled cream notepad resting on the desk corner.
