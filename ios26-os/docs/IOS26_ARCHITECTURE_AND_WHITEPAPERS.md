# iOS 26 Standalone Mobile OS — Architecture & White Paper Dossier

This document synthesizes the official Apple design guidelines, security white papers, AI foundation model technical reports, and open-source Darwin/XNU kernel documentation used to architect **iOS 26 OS** (`ios26-os/`).

---

## 1. Source Corpus (Apple.com, GitHub & Research Papers)

| Domain | Primary Source | Key Architectural Concepts Mapped into iOS 26 OS |
| :--- | :--- | :--- |
| **Visual Design System** | Apple Human Interface Guidelines — *Liquid Glass* (iOS 26) | Optical refraction/blur material layer, specular rim highlights, interactive control morphing, wallpaper color lensing, anti-"glass-on-glass" hierarchy, Default / Dark / Clear / Tinted icon modes, adaptive Lock Screen clock depth |
| **Core Kernel & Init** | `github.com/apple-oss-distributions` (`xnu`, `launchd`, `Libc`, `dyld`) | Hybrid **XNU** kernel (Mach microkernel IPC/tasks/threads + BSD POSIX/VFS/MAC + IOKit driver registry), `launchd` PID 1 daemon supervisor, `SpringBoard` window/scene compositor |
| **Platform Security** | *Apple Platform Security Guide* (`support.apple.com/guide/security`) | Hardware Root of Trust → Boot ROM → iBoot → XNU Secure Boot chain; Secure Enclave AES-256-GCM File Data Protection classes (`NSFileProtectionComplete`, `CompleteUnlessOpen`, `CompleteUntilFirstUserAuthentication`); App Sandbox (Seatbelt MAC profiles) & entitlement enforcement |
| **Apple Intelligence** | *Apple Intelligence Foundation Language Models Tech Report* (`machinelearning.apple.com`) | ~3B-parameter on-device Foundation Model (AFM) with KV-cache sharing & 2-bit quantization-aware training (QAT); server-side **Parallel-Track Mixture-of-Experts (PT-MoE)** model; Swift Foundation Models framework & App Intents |
| **Cloud Privacy** | *Private Cloud Compute (PCC) Security Guide* (`security.apple.com`) | Custom Apple silicon stateless compute nodes running hardened iOS subset, end-to-end cryptographic attestation, zero persistent storage/logging, verifiable transparency log |

---

## 2. Layered OS Architecture

```text
+-------------------------------------------------------------------+
|  User Experience Layer (Liquid Glass UI / SpringBoard Compositor) |
|  Lock Screen | Home Screen | Dynamic Island | Control Center      |
|  Spotlight   | App Switcher | Apple Intelligence Overlay          |
+-------------------------------------------------------------------+
|  System Applications (Sandboxed Bundles: com.apple.*)             |
|  Phone | Messages | Safari | Photos/Camera | Weather | Notes      |
|  Clock | Calculator | Music | Files | Settings | Darwin Terminal  |
+-------------------------------------------------------------------+
|  Virtual Darwin / XNU Kernel & System Daemons (src/os/)           |
|  - Mach Task/Thread Scheduler & PID Table (launchd PID 1)         |
|  - APFS Virtual File System (Data Protection Classes + POSIX API) |
|  - Seatbelt Sandbox & Entitlement Gatekeeper (securityd)          |
|  - Apple Intelligence Router (On-Device AFM 3B <-> PCC PT-MoE)    |
+-------------------------------------------------------------------+
|  Hardware Abstraction / Android Launcher Bridge (iOS26Bridge)     |
|  Battery | Haptics | Flashlight | Camera | Installed Apps | Calls |
+-------------------------------------------------------------------+
```

---

## 3. Liquid Glass Design System Specification

1. **Functional Translucent Layering**: Controls, docks, navigation pills, and sliders float above content as refractive glass rather than opaque chrome.
2. **Specular & Rim Optics**: Top-edge specular highlight (`rgba(255,255,255,0.42)`), subtle inner glow, multi-stop frosted backdrop (`blur(28px) saturate(190%)`), and dynamic shadow depth.
3. **Interactive Morphology**: Sliders (Brightness, Volume), Dynamic Island pills, and Control Center tiles smoothly expand and morph with spring physics (`cubic-bezier(0.22, 1, 0.36, 1)`).
4. **Icon Modes**: Supports **Default**, **Dark**, **Clear Glass** (monochrome refractive translucent icons letting wallpaper bleed through), and **Tinted Glass**.
5. **Hierarchy Discipline**: Avoids opaque "glass-on-glass" clutter by reserving heavy refraction for floating chrome (Dock, Status/Island, Control Center, floating Safari bar) while keeping app reading surfaces crisp and legible.

---

## 4. Security & Privacy Model Implementation

- **Secure Boot & Attestation Telemetry**: Exposed in Settings → General → About and Darwin Terminal (`secenclave`, `dmesg`).
- **APFS Data Protection Classes**: Every node in the Virtual File System (`src/os/vfs.ts`) carries a POSIX mode, owner (`mobile`/`root`), and Data Protection class (`NSFileProtectionComplete` for sensitive user data, `NSFileProtectionNone` for public system metadata).
- **App Sandbox (`Seatbelt`)**: Each built-in bundle (`com.apple.mobilephone`, `com.apple.mobilesafari`, etc.) registers explicit entitlements (`com.apple.security.network.client`, `com.apple.security.device.camera`, `com.apple.private.intelligence.afm`) inspectable in the Kernel Inspector.
- **Apple Intelligence Routing**: Local queries (device control, note summarization, math, system inspection) execute on the simulated **On-Device AFM (~3B, Neural Engine)**; heavy reasoning/external queries display **Private Cloud Compute (PCC — Stateless Attested)** routing telemetry.

---

## 5. Standalone Android APK & Web Distribution

- **Web / PWA Runtime**: Built with React 19 + TypeScript + Vite (`ios26-os/web/`), runnable in any mobile or desktop browser at 60fps.
- **Standalone Android Launcher APK**: Packaged in `ios26-os/android/` (`applicationId = "com.ios26.os"`) with `android.intent.category.HOME` + `LAUNCHER` intent filters so it can serve as a complete standalone mobile OS shell on Android hardware (including Galaxy Z Fold 6 and standard phones).
