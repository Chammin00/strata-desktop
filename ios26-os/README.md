# iOS 26 OS — Standalone Liquid Glass Mobile OS

A standalone **iOS 26 ("Liquid Glass")** mobile OS shell and virtual Darwin/XNU environment built for **Android (installable standalone Home Launcher APK)** and **Mobile/Desktop Web**.

## Architecture & White Papers
See [IOS26_ARCHITECTURE_AND_WHITEPAPERS.md](./docs/IOS26_ARCHITECTURE_AND_WHITEPAPERS.md) for the complete architectural mapping from:
- **Apple iOS 26 Liquid Glass HIG** (`apple.com` / `developer.apple.com`)
- **Apple Platform Security Guide** (`support.apple.com/guide/security`)
- **Apple Intelligence Foundation Language Models & Private Cloud Compute** (`machinelearning.apple.com` / `security.apple.com`)
- **Darwin / XNU / `launchd`** (`github.com/apple-oss-distributions`)

## Quick Start
- **Build Web Bundle + Standalone Android APK (`iOS26-OS.apk`)**:
  ```powershell
  Set-Location "g:\My Drive\Antigravity\Projects\New desktop GUI\ios26-os"
  .\Build-iOS26-APK.ps1
  ```
- **Run Web Preview**:
  ```powershell
  Set-Location "$env:LOCALAPPDATA\iOS26OSBuild\web"
  npm run preview
  ```
- **Android Launcher Mode**: Install `iOS26-OS.apk` on your phone, open **Settings → Standalone Mobile Runtime → Set as Default OS Launcher**.
