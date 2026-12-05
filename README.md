# Strata Desktop

Strata is a reversible desktop shell layer for Windows 11 built with **.NET 10 (WPF + WebView2)** and **React + TypeScript**.

## Quick Start

Double-click **[Start-Strata.bat](./Start-Strata.bat)** (or run `.\Start-Strata.ps1` in PowerShell).

## Core Controls

- **Switch between Strata and Windows 11**:
  - Click **Switch to Windows 11** in the top-left bar,
  - Press **`Ctrl + Alt + Space`** from anywhere,
  - Click the floating **Strata** pill in the top-right corner when in Windows 11, or
  - Double-click the **Strata** icon in the Windows system tray.
- **Sync Overlay vs. Replace Mode**:
  - **Sync Overlay (default)**: Runs over your Windows 11 workspace while keeping the native Windows 11 taskbar visible.
  - **Replace Mode**: Hides the native Windows 11 taskbar and desktop icons so Strata acts as your full desktop shell.
  - **Fail-Safe Restore**: Exiting Strata (or any unexpected crash) automatically restores the native Windows 11 taskbar and desktop icons.
- **App Launcher & Command Palette**: Press **`Ctrl + K`** or click **Apps** in the bottom dock to search installed Windows Start Menu apps, Desktop files, and Windows system actions.

## Rebuilding After Edits

Run `.\Build-Strata.ps1` to rebuild both the React UI and the `.NET 10` host into `%LOCALAPPDATA%\StrataDesktop\app\Strata.exe`.
