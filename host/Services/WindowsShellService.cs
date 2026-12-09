using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

namespace StrataHost.Services;

public record OpenWindowInfo(
    long Hwnd,
    string Title,
    string ProcessName,
    bool IsMinimized,
    bool IsActive,
    string? IconUrl
);

public record SystemTelemetry(
    int CpuPercent,
    int MemoryPercent,
    double MemoryUsedGb,
    double MemoryTotalGb,
    int? BatteryPercent,
    bool? IsCharging,
    string MachineName,
    string UserName
);

public sealed class WindowsShellService
{
    private const int SW_HIDE = 0;
    private const int SW_SHOWNORMAL = 1;
    private const int SW_SHOWMINIMIZED = 2;
    private const int SW_SHOW = 5;
    private const int SW_RESTORE = 9;
    private const int DWMWA_CLOAKED = 14;
    private const int GWL_EXSTYLE = -20;
    private const long WS_EX_TOOLWINDOW = 0x00000080L;

    public const int WM_HOTKEY = 0x0312;
    public const int WM_WINDOWPOSCHANGING = 0x0046;
    public static readonly IntPtr HWND_BOTTOM = new(1);
    public const uint MOD_ALT = 0x0001;
    public const uint MOD_CONTROL = 0x0002;
    public const uint VK_SPACE = 0x20;

    private const byte VK_VOLUME_MUTE = 0xAD;
    private const byte VK_VOLUME_DOWN = 0xAE;
    private const byte VK_VOLUME_UP = 0xAF;
    private const byte VK_MEDIA_NEXT_TRACK = 0xB0;
    private const byte VK_MEDIA_PREV_TRACK = 0xB1;
    private const byte VK_MEDIA_PLAY_PAUSE = 0xB3;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const string RUN_KEY_PATH = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string RUN_VALUE_NAME = "ChamGUI";

    private static bool _windowsHidden;
    private ulong _prevIdleTime;
    private ulong _prevKernelTime;
    private ulong _prevUserTime;
    private bool _hasCpuSample;

    public bool IsReplaceModeActive => _windowsHidden;

    public void SetReplaceMode(bool replaceWindows)
    {
        if (replaceWindows)
        {
            HideWindowsShellChrome();
            _windowsHidden = true;
        }
        else
        {
            RestoreWindowsDesktop();
        }
    }

    public static void RestoreWindowsDesktop()
    {
        try
        {
            SetTaskbarVisibility(true);
            SetDesktopIconsVisibility(true);
            _windowsHidden = false;
        }
        catch
        {
            // Best-effort fail-safe on process teardown.
        }
    }

    private static void HideWindowsShellChrome()
    {
        SetTaskbarVisibility(false);
        SetDesktopIconsVisibility(false);
    }

    private static void SetTaskbarVisibility(bool visible)
    {
        int cmd = visible ? SW_SHOW : SW_HIDE;

        IntPtr primaryTaskbar = FindWindow("Shell_TrayWnd", null);
        if (primaryTaskbar != IntPtr.Zero)
        {
            ShowWindow(primaryTaskbar, cmd);
        }

        // Handle secondary monitors if present.
        IntPtr secondary = IntPtr.Zero;
        while ((secondary = FindWindowEx(IntPtr.Zero, secondary, "Shell_SecondaryTrayWnd", null)) != IntPtr.Zero)
        {
            ShowWindow(secondary, cmd);
        }
    }

    private static void SetDesktopIconsVisibility(bool visible)
    {
        IntPtr defView = FindDesktopShellDefView();
        if (defView != IntPtr.Zero)
        {
            ShowWindow(defView, visible ? SW_SHOW : SW_HIDE);
        }
    }

    private static IntPtr FindDesktopShellDefView()
    {
        IntPtr progman = FindWindow("Progman", null);
        if (progman != IntPtr.Zero)
        {
            IntPtr defView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
            if (defView != IntPtr.Zero)
            {
                return defView;
            }
        }

        IntPtr worker = IntPtr.Zero;
        while ((worker = FindWindowEx(IntPtr.Zero, worker, "WorkerW", null)) != IntPtr.Zero)
        {
            IntPtr defView = FindWindowEx(worker, IntPtr.Zero, "SHELLDLL_DefView", null);
            if (defView != IntPtr.Zero)
            {
                return defView;
            }
        }

        return IntPtr.Zero;
    }

    public List<OpenWindowInfo> GetOpenWindows(IntPtr ownHwnd, IconCacheService? iconCache = null)
    {
        var results = new List<OpenWindowInfo>();
        IntPtr foreground = GetForegroundWindow();
        int ownPid = Environment.ProcessId;

        EnumWindows((hwnd, _) =>
        {
            if (hwnd == ownHwnd || !IsWindowVisible(hwnd))
            {
                return true;
            }

            int titleLen = GetWindowTextLength(hwnd);
            if (titleLen == 0)
            {
                return true;
            }

            long exStyle = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64();
            if ((exStyle & WS_EX_TOOLWINDOW) != 0)
            {
                return true;
            }

            if (DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, out int cloaked, sizeof(int)) == 0 && cloaked != 0)
            {
                return true;
            }

            GetWindowThreadProcessId(hwnd, out uint pid);
            if (pid == ownPid)
            {
                return true;
            }

            var sb = new StringBuilder(titleLen + 1);
            GetWindowText(hwnd, sb, sb.Capacity);
            string title = sb.ToString().Trim();
            if (string.IsNullOrEmpty(title) || title == "Program Manager")
            {
                return true;
            }

            string procName = "App";
            string? iconUrl = null;
            try
            {
                using var proc = Process.GetProcessById((int)pid);
                procName = proc.ProcessName;
                string? exePath = proc.MainModule?.FileName;
                if (!string.IsNullOrWhiteSpace(exePath) && iconCache is not null)
                {
                    iconUrl = iconCache.GetIconUrl(exePath);
                }
            }
            catch
            {
                // Process may have exited or require elevation.
            }

            results.Add(new OpenWindowInfo(
                Hwnd: hwnd.ToInt64(),
                Title: title,
                ProcessName: procName,
                IsMinimized: IsIconic(hwnd),
                IsActive: hwnd == foreground,
                IconUrl: iconUrl
            ));

            return true;
        }, IntPtr.Zero);

        return results;
    }

    public void FocusWindow(long hwndValue)
    {
        var hwnd = new IntPtr(hwndValue);
        if (!IsWindow(hwnd)) return;

        if (IsIconic(hwnd))
        {
            ShowWindow(hwnd, SW_RESTORE);
        }
        else
        {
            ShowWindow(hwnd, SW_SHOWNORMAL);
        }

        SetForegroundWindow(hwnd);
    }

    public void MinimizeWindow(long hwndValue)
    {
        var hwnd = new IntPtr(hwndValue);
        if (!IsWindow(hwnd)) return;
        ShowWindow(hwnd, SW_SHOWMINIMIZED);
    }

    public void CloseWindow(long hwndValue)
    {
        var hwnd = new IntPtr(hwndValue);
        if (!IsWindow(hwnd)) return;
        PostMessage(hwnd, 0x0010, IntPtr.Zero, IntPtr.Zero);
    }

    public SystemTelemetry GetSystemTelemetry()
    {
        int cpuPercent = SampleCpuPercent();

        var mem = new MEMORYSTATUSEX { dwLength = (uint)Marshal.SizeOf<MEMORYSTATUSEX>() };
        GlobalMemoryStatusEx(ref mem);
        double totalGb = Math.Round(mem.ullTotalPhys / (1024.0 * 1024.0 * 1024.0), 1);
        double usedGb = Math.Round((mem.ullTotalPhys - mem.ullAvailPhys) / (1024.0 * 1024.0 * 1024.0), 1);

        var power = SystemInformation.PowerStatus;
        int? batteryPercent = power.BatteryChargeStatus == BatteryChargeStatus.NoSystemBattery
            ? null
            : (int)Math.Round(power.BatteryLifePercent * 100);
        bool? isCharging = batteryPercent.HasValue
            ? power.PowerLineStatus == PowerLineStatus.Online
            : null;

        return new SystemTelemetry(
            CpuPercent: cpuPercent,
            MemoryPercent: (int)mem.dwMemoryLoad,
            MemoryUsedGb: usedGb,
            MemoryTotalGb: totalGb,
            BatteryPercent: batteryPercent,
            IsCharging: isCharging,
            MachineName: Environment.MachineName,
            UserName: Environment.UserName
        );
    }

    public string? CopyWindowsWallpaperTo(string destinationPath)
    {
        try
        {
            string? source = null;

            using (var key = Registry.CurrentUser.OpenSubKey(@"Control Panel\Desktop"))
            {
                var regPath = key?.GetValue("WallPaper") as string;
                if (!string.IsNullOrWhiteSpace(regPath) && File.Exists(regPath))
                {
                    source = regPath;
                }
            }

            if (source is null)
            {
                string transcoded = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                    @"Microsoft\Windows\Themes\TranscodedWallpaper");
                if (File.Exists(transcoded))
                {
                    source = transcoded;
                }
            }

            if (source is null) return null;

            Directory.CreateDirectory(Path.GetDirectoryName(destinationPath)!);
            File.Copy(source, destinationPath, overwrite: true);
            return destinationPath;
        }
        catch
        {
            return null;
        }
    }

    public void ExecuteSystemAction(string action)
    {
        switch (action)
        {
            case "lock":
                LockWorkStation();
                break;
            case "taskmgr":
                Launch("taskmgr.exe");
                break;
            case "settings":
                Launch("ms-settings:");
                break;
            case "display-settings":
                Launch("ms-settings:display");
                break;
            case "wifi-settings":
                Launch("ms-settings:network-wifi");
                break;
            case "sound-settings":
                Launch("ms-settings:sound");
                break;
            case "explorer":
                Launch("explorer.exe");
                break;
            case "terminal":
                try { Launch("wt.exe"); } catch { Launch("powershell.exe"); }
                break;
            case "notepad":
                Launch("notepad.exe");
                break;
            case "browser":
                Launch("https://www.google.com");
                break;
            case "phone":
                Launch("ms-phone:");
                break;
            case "messages":
                Launch("https://messages.google.com/web");
                break;
            case "gallery":
                Launch("ms-photos:");
                break;
            case "camera":
            case "camera-photo":
            case "camera-video":
            case "camera-selfie":
                Launch("microsoft.windows.camera:");
                break;
            case "camera-obs":
                try { Launch(@"C:\Users\chase\OneDrive\Desktop\OBS Studio.lnk"); } catch { Launch("microsoft.windows.camera:"); }
                break;
            case "roomba-cleanup":
                Launch("ms-settings:storagesense");
                break;
            case "media-crunchyroll":
                Launch("https://www.crunchyroll.com");
                break;
            case "media-directv":
                Launch("https://stream.directv.com");
                break;
            case "media-netflix":
                Launch("https://www.netflix.com");
                break;
            case "media-amazon":
                Launch("https://www.primevideo.com");
                break;
            case "media-yttv":
                Launch("https://tv.youtube.com");
                break;
            case "music-ytmusic":
                Launch("https://music.youtube.com");
                break;
            case "music-spotify":
                Launch("https://open.spotify.com");
                break;
            case "music-soundcloud":
                Launch("https://soundcloud.com");
                break;
            case "calculator":
                Launch("calc.exe");
                break;
            case "calendar":
                Launch("https://calendar.google.com");
                break;
            case "voice-recorder":
                Launch("ms-callrecording:");
                break;
            case "xbox-app":
                try { Launch(@"C:\Users\chase\OneDrive\Desktop\Xbox.lnk"); } catch { Launch("https://www.xbox.com"); }
                break;
            case "xbox-cloud":
                Launch("https://www.xbox.com/play");
                break;
            case "xbox-game-gui":
                try { Launch(@"G:\My Drive\Antigravity\Projects\game mods\LAUNCH_XBOX_GUI.bat"); } catch { Launch("https://github.com/Chammin00/game-library"); }
                break;
            case "antigravity":
                try { Launch(@"C:\Users\chase\AppData\Local\Programs\Antigravity\Antigravity.exe"); } catch { Launch("https://antigravity.google"); }
                break;
            case "contacts":
            case "google-contacts":
                Launch("https://contacts.google.com");
                break;
            case "google-gmail":
                Launch("https://mail.google.com");
                break;
            case "google-drive":
                Launch("https://drive.google.com");
                break;
            case "google-docs":
                Launch("https://docs.google.com");
                break;
            case "google-sheets":
                Launch("https://sheets.google.com");
                break;
            case "google-slides":
                Launch("https://slides.google.com");
                break;
            case "google-calendar":
                Launch("https://calendar.google.com");
                break;
            case "google-maps":
                Launch("https://maps.google.com");
                break;
            case "google-photos":
                Launch("https://photos.google.com");
                break;
            case "google-keep":
                Launch("https://keep.google.com");
                break;
            case "google-meet":
                Launch("https://meet.google.com");
                break;
            case "google-chrome":
                try { Launch("chrome.exe"); } catch { Launch("https://www.google.com"); }
                break;
            case "google-play":
                Launch("https://play.google.com");
                break;
            case "google-youtube":
                Launch("https://www.youtube.com/@chaseham00");
                break;
            case "google-messages":
                Launch("https://messages.google.com/web");
                break;
            case "google-voice":
                Launch("https://voice.google.com");
                break;
            case "google-translate":
                Launch("https://translate.google.com");
                break;
            case "google-news":
                Launch("https://news.google.com");
                break;
            case "google-notebooklm":
                Launch("https://notebooklm.google.com");
                break;
            case "google-aistudio":
                Launch("https://aistudio.google.com");
                break;
            case "google-gemini":
                Launch("https://gemini.google.com");
                break;
            case "dial-number":
                Launch("ms-phone:");
                break;
            case "sms-number":
                Launch("https://messages.google.com/web");
                break;
            case "song-search":
                Launch("https://www.google.com/search?q=hum+to+search");
                break;
            case "screen-record":
                Launch("ms-screenclip:");
                break;
            case "dnd-settings":
                Launch("ms-settings:quiethours");
                break;
            case "notification-access":
                Launch("ms-settings:notifications");
                break;
            case "app-pair":
                Launch("https://antigravity.google");
                break;
            case "media-play-pause":
                SendMediaKey(VK_MEDIA_PLAY_PAUSE);
                break;
            case "media-prev":
                SendMediaKey(VK_MEDIA_PREV_TRACK);
                break;
            case "media-next":
                SendMediaKey(VK_MEDIA_NEXT_TRACK);
                break;
            case "volume-mute":
                SendMediaKey(VK_VOLUME_MUTE);
                break;
            case "volume-down":
                SendMediaKey(VK_VOLUME_DOWN);
                break;
            case "volume-up":
                SendMediaKey(VK_VOLUME_UP);
                break;
        }
    }

    public bool IsAutoStartEnabled()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RUN_KEY_PATH, writable: false);
            return !string.IsNullOrWhiteSpace(key?.GetValue(RUN_VALUE_NAME) as string);
        }
        catch
        {
            return false;
        }
    }

    public bool SetAutoStart(bool enabled)
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(RUN_KEY_PATH, writable: true);
            if (key is null) return false;

            if (enabled)
            {
                string? exePath = Environment.ProcessPath;
                if (string.IsNullOrWhiteSpace(exePath)) return false;
                key.SetValue(RUN_VALUE_NAME, $"\"{exePath}\"");
                return true;
            }
            else
            {
                key.DeleteValue(RUN_VALUE_NAME, throwOnMissingValue: false);
                return false;
            }
        }
        catch
        {
            return IsAutoStartEnabled();
        }
    }

    private static void SendMediaKey(byte vk)
    {
        keybd_event(vk, 0, 0, UIntPtr.Zero);
        keybd_event(vk, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }

    private static void Launch(string target)
    {
        Process.Start(new ProcessStartInfo(target) { UseShellExecute = true });
    }

    private int SampleCpuPercent()
    {
        if (!GetSystemTimes(out FILETIME idleFt, out FILETIME kernelFt, out FILETIME userFt))
        {
            return 0;
        }

        ulong idle = ToUInt64(idleFt);
        ulong kernel = ToUInt64(kernelFt);
        ulong user = ToUInt64(userFt);

        if (!_hasCpuSample)
        {
            _prevIdleTime = idle;
            _prevKernelTime = kernel;
            _prevUserTime = user;
            _hasCpuSample = true;
            return 0;
        }

        ulong idleDiff = idle - _prevIdleTime;
        ulong kernelDiff = kernel - _prevKernelTime;
        ulong userDiff = user - _prevUserTime;

        _prevIdleTime = idle;
        _prevKernelTime = kernel;
        _prevUserTime = user;

        ulong total = kernelDiff + userDiff;
        if (total == 0) return 0;

        double busy = (double)(total - idleDiff) / total * 100.0;
        return Math.Clamp((int)Math.Round(busy), 0, 100);
    }

    private static ulong ToUInt64(FILETIME ft) => ((ulong)ft.dwHighDateTime << 32) | ft.dwLowDateTime;

    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [StructLayout(LayoutKind.Sequential)]
    private struct FILETIME
    {
        public uint dwLowDateTime;
        public uint dwHighDateTime;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    private struct MEMORYSTATUSEX
    {
        public uint dwLength;
        public uint dwMemoryLoad;
        public ulong ullTotalPhys;
        public ulong ullAvailPhys;
        public ulong ullTotalPageFile;
        public ulong ullAvailPageFile;
        public ulong ullTotalVirtual;
        public ulong ullAvailVirtual;
        public ulong ullAvailExtendedVirtual;
    }

    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindow(string? lpClassName, string? lpWindowName);

    [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindowEx(IntPtr parentHandle, IntPtr childAfter, string? className, string? windowTitle);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern bool IsIconic(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")]
    private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern bool LockWorkStation();

    [DllImport("dwmapi.dll")]
    private static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetSystemTimes(out FILETIME lpIdleTime, out FILETIME lpKernelTime, out FILETIME lpUserTime);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern bool GlobalMemoryStatusEx(ref MEMORYSTATUSEX lpBuffer);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SetWindowPos(
        IntPtr hWnd,
        IntPtr hWndInsertAfter,
        int x,
        int y,
        int cx,
        int cy,
        uint uFlags);

    [StructLayout(LayoutKind.Sequential)]
    public struct WINDOWPOS
    {
        public IntPtr hwnd;
        public IntPtr hwndInsertAfter;
        public int x;
        public int y;
        public int cx;
        public int cy;
        public uint flags;
    }

    public const uint SWP_NOSIZE = 0x0001;
    public const uint SWP_NOMOVE = 0x0002;
    public const uint SWP_NOZORDER = 0x0004;
    public const uint SWP_NOACTIVATE = 0x0010;
    public const uint SWP_SHOWWINDOW = 0x0040;
}
