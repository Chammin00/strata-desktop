# Cham GUI

**Cham GUI** is a fully customizable, tactile desktop & mobile shell built with **.NET 10 (WPF + WebView2)** for Windows 11, **Android Kotlin + WebView** for Galaxy Z Fold 6, and a shared **React + TypeScript** workbench UI.

## Quick Start

- **Windows 11 Desktop**: Double-click **[Start-ChamGUI.bat](./Start-ChamGUI.bat)** (or run `.\Start-ChamGUI.ps1`).
- **Galaxy Z Fold 6 Mobile**: Install **[ChamGUI-ZFold6.apk](./ChamGUI-ZFold6.apk)** (or run `.\Build-ChamGUI-APK.ps1` with ADB connected).

## Highlights

- **Pre-Wired Apps & Emulators**: Dedicated **Emulators** binder (RPCS3, Mesen, Mupen64, Redream, DGen, 3D ROM Studio, plus auto-detected Android emulators), **AI & Agents** (Antigravity, Gemini, Google AI Studio, Ollama Studio), and **Media & Life** (YT Music, Twitch, Gallery, Health, YouTube, Crunchyroll, Gmail).
- **Bottom Row Tabs & Inline Search**: Phone, Messages, App List, inline Search Bar, Gallery, YT Music, Gemini, Twitch, Health, plus running Windows 11 apps.
- **Add Any App to Screen**: Click **Add to Screen** (or **App List**) to add/remove any installed app, emulator, Desktop file, folder, or custom web link directly to any binder.
- **Fancy Weather Widget**: Live Open-Meteo weather card with editable city, °F/°C toggle, high/low, humidity, wind, and 4-period forecast.
- **Full Customizer**: Edit nameplate title, 12h/24h clock, 5 hardware accent themes, 3 card stock styles, 3 desk mat styles, 6 tabletop surfaces, binder manager (add/rename/recolor/delete), and JSON profile export/import for Desktop ↔ Z Fold 6 sync.

## Rebuilding

- **Desktop (`ChamGUI.exe`)**: `.\Build-ChamGUI.ps1` → `%LOCALAPPDATA%\ChamGUI\app\ChamGUI.exe`
- **Mobile (`ChamGUI-ZFold6.apk`)**: `.\Build-ChamGUI-APK.ps1` → `.\ChamGUI-ZFold6.apk`
