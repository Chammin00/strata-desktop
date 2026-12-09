using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using StrataHost.Services;
using Forms = System.Windows.Forms;

namespace StrataHost;

public partial class MainWindow : Window
{
    private const int HOTKEY_ID = 9001;
    private const string APP_HOST = "cham.app";
    private const string ASSETS_HOST = "cham.assets";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly WindowsShellService _shellService = new();
    private readonly IconCacheService _iconCache;
    private readonly WindowsSyncService _syncService;
    private readonly LanBridgeServer _lanBridge;
    private readonly DispatcherTimer _pollTimer;
    private readonly string _assetsDir;
    private readonly string _displayPrefPath;
    private readonly bool _devMode;

    private Forms.NotifyIcon? _trayIcon;
    private TogglePillWindow? _togglePill;
    private HwndSource? _hwndSource;
    private IntPtr _ownHwnd;
    private bool _isStrataVisible = true;
    private bool _replaceMode;
    private bool _isShuttingDown;
    private bool _hasWallpaper;
    private string _selectedDisplayId = "";

    public MainWindow()
    {
        InitializeComponent();

        _devMode = Environment.GetCommandLineArgs().Any(a => a.Equals("--dev", StringComparison.OrdinalIgnoreCase));
        string localRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ChamGUI");
        _assetsDir = Path.Combine(localRoot, "assets");
        _displayPrefPath = Path.Combine(localRoot, "display.txt");
        _iconCache = new IconCacheService(_assetsDir, ASSETS_HOST);
        _syncService = new WindowsSyncService(_iconCache);
        _lanBridge = new LanBridgeServer(
            _shellService,
            syncedNotes => Dispatcher.Invoke(() => SendToUi("notesSync", new { notes = syncedNotes })),
            () => _shellService.GetOpenWindows(_ownHwnd, _iconCache)
                .Take(12)
                .Select(w => new { hwnd = w.Hwnd, title = w.Title, processName = w.ProcessName })
                .ToArray());
        _lanBridge.Start();

        _selectedDisplayId = ResolveInitialDisplayId();
        PositionForCurrentMode();

        _pollTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(1800) };
        _pollTimer.Tick += (_, _) => PushLiveUpdates();

        _syncService.DesktopChanged += () => Dispatcher.Invoke(PushDesktopItems);

        Loaded += MainWindow_Loaded;
        Closing += MainWindow_Closing;
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        _ownHwnd = new WindowInteropHelper(this).Handle;
        _hwndSource = HwndSource.FromHwnd(_ownHwnd);
        _hwndSource?.AddHook(WndProc);

        WindowsShellService.RegisterHotKey(
            _ownHwnd,
            HOTKEY_ID,
            WindowsShellService.MOD_CONTROL | WindowsShellService.MOD_ALT,
            WindowsShellService.VK_SPACE);

        SetupTrayIcon();
        _togglePill = new TogglePillWindow(ToggleStrataVisibility);

        PositionForCurrentMode();
        RefreshWallpaperAsset();
        await InitializeWebViewAsync();
        _pollTimer.Start();
    }

    private async Task InitializeWebViewAsync()
    {
        string userDataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ChamGUI",
            "WebView2");

        var env = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
        await WebView.EnsureCoreWebView2Async(env);

        var core = WebView.CoreWebView2;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreDevToolsEnabled = _devMode;

        Directory.CreateDirectory(_assetsDir);
        core.SetVirtualHostNameToFolderMapping(
            ASSETS_HOST,
            _assetsDir,
            CoreWebView2HostResourceAccessKind.Allow);

        core.WebMessageReceived += Core_WebMessageReceived;

        if (_devMode)
        {
            core.Navigate("http://localhost:5173");
            return;
        }

        string? distPath = ResolveUiDistPath();
        if (distPath is not null)
        {
            core.SetVirtualHostNameToFolderMapping(
                APP_HOST,
                distPath,
                CoreWebView2HostResourceAccessKind.Allow);
            core.Navigate($"https://{APP_HOST}/index.html");
        }
        else
        {
            core.NavigateToString("""
                <html><body style="background:#141518;color:#F2F3F5;font-family:Segoe UI,sans-serif;padding:48px;">
                <h2>Cham GUI build not found</h2>
                <p>Run <code>Start-ChamGUI.ps1</code> or build the <code>ui</code> folder with <code>npm run build</code>.</p>
                </body></html>
                """);
        }
    }

    private static string? ResolveUiDistPath()
    {
        string baseDir = AppContext.BaseDirectory;
        var candidates = new[]
        {
            Path.Combine(baseDir, "ui"),
            Path.GetFullPath(Path.Combine(baseDir, "..", "..", "..", "..", "ui", "dist")),
            Path.GetFullPath(Path.Combine(Environment.CurrentDirectory, "ui", "dist"))
        };

        return candidates.FirstOrDefault(path => File.Exists(Path.Combine(path, "index.html")));
    }

    private void Core_WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            if (!doc.RootElement.TryGetProperty("type", out var typeProp)) return;
            string type = typeProp.GetString() ?? "";

            switch (type)
            {
                case "ready":
                    PushFullSnapshot();
                    break;

                case "toggleWindows":
                    HideStrataToWindows();
                    break;

                case "setMode":
                    if (doc.RootElement.TryGetProperty("replaceWindows", out var replaceProp))
                    {
                        SetReplaceMode(replaceProp.GetBoolean());
                    }
                    break;

                case "openPath":
                    if (doc.RootElement.TryGetProperty("path", out var openPath))
                    {
                        _syncService.OpenPath(openPath.GetString() ?? "");
                    }
                    break;

                case "revealInExplorer":
                    if (doc.RootElement.TryGetProperty("path", out var revealPath))
                    {
                        _syncService.RevealInExplorer(revealPath.GetString() ?? "");
                    }
                    break;

                case "createFolder":
                    string name = doc.RootElement.TryGetProperty("name", out var folderName)
                        ? folderName.GetString() ?? "New Folder"
                        : "New Folder";
                    _syncService.CreateDesktopFolder(name);
                    PushDesktopItems();
                    break;

                case "deletePath":
                    if (doc.RootElement.TryGetProperty("path", out var delPath))
                    {
                        _syncService.DeleteToRecycleBin(delPath.GetString() ?? "");
                        PushDesktopItems();
                    }
                    break;

                case "focusWindow":
                    if (doc.RootElement.TryGetProperty("hwnd", out var focusHwnd))
                    {
                        if (_isStrataVisible && !_replaceMode)
                        {
                            // Keep Strata behind or hide overlay if needed so user sees the focused app cleanly.
                        }
                        _shellService.FocusWindow(focusHwnd.GetInt64());
                        PushOpenWindows();
                    }
                    break;

                case "minimizeWindow":
                    if (doc.RootElement.TryGetProperty("hwnd", out var minHwnd))
                    {
                        _shellService.MinimizeWindow(minHwnd.GetInt64());
                        PushOpenWindows();
                    }
                    break;

                case "closeWindow":
                    if (doc.RootElement.TryGetProperty("hwnd", out var closeHwnd))
                    {
                        _shellService.CloseWindow(closeHwnd.GetInt64());
                        PushOpenWindows();
                    }
                    break;

                case "systemAction":
                    if (doc.RootElement.TryGetProperty("action", out var actionProp))
                    {
                        _shellService.ExecuteSystemAction(actionProp.GetString() ?? "");
                    }
                    break;

                case "setAutoStart":
                    if (doc.RootElement.TryGetProperty("enabled", out var autoProp))
                    {
                        _shellService.SetAutoStart(autoProp.GetBoolean());
                        PushShellState();
                    }
                    break;

                case "setDisplay":
                    if (doc.RootElement.TryGetProperty("displayId", out var dispProp))
                    {
                        SetSelectedDisplay(dispProp.GetString() ?? "");
                    }
                    break;

                case "refreshAll":
                    RefreshWallpaperAsset();
                    PushFullSnapshot();
                    break;

                case "exitApp":
                    ExitAndRestoreWindows();
                    break;
            }
        }
        catch (Exception ex)
        {
            SendToUi("error", new { message = ex.Message });
        }
    }

    private void SetReplaceMode(bool enabled)
    {
        _replaceMode = enabled;
        if (_isStrataVisible)
        {
            _shellService.SetReplaceMode(enabled);
        }
        PositionForCurrentMode();
        PushShellState();
    }

    private string ResolveInitialDisplayId()
    {
        try
        {
            if (File.Exists(_displayPrefPath))
            {
                string saved = File.ReadAllText(_displayPrefPath).Trim();
                if (saved == "span" || Forms.Screen.AllScreens.Any(s => s.DeviceName == saved))
                {
                    return saved;
                }
            }
        }
        catch
        {
            // Ignore preference read errors.
        }

        // Default to the smallest connected display (keeping the main ultrawide free for foreground apps).
        var smallest = Forms.Screen.AllScreens
            .OrderBy(s => s.Bounds.Width)
            .FirstOrDefault();
        return smallest?.DeviceName ?? Forms.Screen.PrimaryScreen?.DeviceName ?? "";
    }

    private void SetSelectedDisplay(string displayId)
    {
        _selectedDisplayId = displayId;
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(_displayPrefPath)!);
            File.WriteAllText(_displayPrefPath, displayId);
        }
        catch
        {
            // Best-effort save.
        }

        PositionForCurrentMode();
        PushShellState();
    }

    private System.Drawing.Rectangle GetTargetDisplayRect()
    {
        var screens = Forms.Screen.AllScreens;
        if (_selectedDisplayId == "span" && screens.Length > 0)
        {
            int left = screens.Min(s => s.Bounds.Left);
            int top = screens.Min(s => s.Bounds.Top);
            int right = screens.Max(s => s.Bounds.Right);
            int bottom = screens.Max(s => s.Bounds.Bottom);
            return new System.Drawing.Rectangle(left, top, right - left, bottom - top);
        }

        var target = screens.FirstOrDefault(s => s.DeviceName == _selectedDisplayId)
            ?? Forms.Screen.PrimaryScreen
            ?? screens.First();

        return _replaceMode ? target.Bounds : target.WorkingArea;
    }

    private void PositionForCurrentMode()
    {
        var rect = GetTargetDisplayRect();

        if (_ownHwnd != IntPtr.Zero)
        {
            WindowsShellService.SetWindowPos(
                _ownHwnd,
                WindowsShellService.HWND_BOTTOM,
                rect.Left,
                rect.Top,
                rect.Width,
                rect.Height,
                WindowsShellService.SWP_NOACTIVATE);
            return;
        }

        Left = rect.Left;
        Top = rect.Top;
        Width = rect.Width;
        Height = rect.Height;
    }

    private void ToggleStrataVisibility()
    {
        if (_isStrataVisible)
        {
            HideStrataToWindows();
        }
        else
        {
            ShowStrataOverWindows();
        }
    }

    private void HideStrataToWindows()
    {
        _isStrataVisible = false;
        _shellService.SetReplaceMode(false);
        Hide();
        _togglePill?.Show();
        PushShellState();
    }

    private void ShowStrataOverWindows()
    {
        _isStrataVisible = true;
        _togglePill?.Hide();
        if (_replaceMode)
        {
            _shellService.SetReplaceMode(true);
        }
        PositionForCurrentMode();
        Show();
        Activate();
        PushFullSnapshot();
    }

    private void RefreshWallpaperAsset()
    {
        string target = Path.Combine(_assetsDir, "wallpaper.jpg");
        _hasWallpaper = _shellService.CopyWindowsWallpaperTo(target) is not null;
    }

    private void PushFullSnapshot()
    {
        PushShellState();
        PushFeaturedItems();
        PushDesktopItems();
        PushStartMenuApps();
        PushQuickFolders();
        PushLiveUpdates();
    }

    private void PushFeaturedItems()
    {
        const string root = @"G:\My Drive\Antigravity\Projects";
        string? romStudioIcon = EnsureCustomAssetIcon("rom-studio-icon.png");

        var catalog = new (string WorkspaceId, string WorkspaceName, string Name, string PathOrRel, string Kind, string Category, string? CustomIcon)[]
        {
            // Emulators
            ("emulators", "Emulators", "3D ROM Studio", @"game studio\Launch_3D_ROM_Studio.bat", "app", "ROM Studio", romStudioIcon),
            ("emulators", "Emulators", "RPCS3 (PS3)", @"C:\Users\chase\OneDrive\Desktop\RPCS3.lnk", "app", "PS3 Emulator", null),
            ("emulators", "Emulators", "Mesen (NES/SNES)", @"C:\Users\chase\OneDrive\Desktop\Mesen.lnk", "app", "Retro Emulator", null),
            ("emulators", "Emulators", "Mupen64 (N64)", @"C:\Users\chase\OneDrive\Desktop\mupen64 - Shortcut.lnk", "app", "N64 Emulator", null),
            ("emulators", "Emulators", "Redream (Dreamcast)", @"C:\Users\chase\OneDrive\Desktop\redream.exe", "app", "Dreamcast", null),
            ("emulators", "Emulators", "DGen (Genesis)", @"C:\Users\chase\OneDrive\Desktop\dgen - Shortcut.lnk", "app", "Genesis", null),

            // 3D & Gaming
            ("studio", "3D & Gaming", "Xbox", @"C:\Users\chase\OneDrive\Desktop\Xbox.lnk", "app", "Gaming", null),
            ("studio", "3D & Gaming", "Steam", @"C:\Program Files (x86)\Steam\steam.exe", "app", "Gaming", null),
            ("studio", "3D & Gaming", "Chess.com", "https://www.chess.com", "web", "Chess", "https://www.google.com/s2/favicons?domain=chess.com&sz=128"),
            ("studio", "3D & Gaming", "My Chess App", @"chess\index.html", "app", "Custom Game", null),
            ("studio", "3D & Gaming", "Engine Forge", @"game studio\Launch_Engine_Forge.bat", "app", "Game Studio", null),
            ("studio", "3D & Gaming", "Xbox Game GUI", @"game mods\LAUNCH_XBOX_GUI.bat", "app", "Game Mods", null),
            ("studio", "3D & Gaming", "3D Art Gallery", @"Launch_3D_Art_Gallery_Studio.url", "web", "3D Studio", null),
            ("studio", "3D & Gaming", "Gameplay Recorder", @"Record my Gameplay\run_recorder.bat", "app", "Capture", null),
            ("studio", "3D & Gaming", "TurboType Rally", @"game studio\Launch_TurboTypeRally_Godot.bat", "app", "Godot Game", null),

            // AI & Agents
            ("ai", "AI & Agents", "Antigravity", @"C:\Users\chase\OneDrive\Desktop\Antigravity.lnk", "app", "AI Agent IDE", null),
            ("ai", "AI & Agents", "Gemini", "https://gemini.google.com", "web", "Google AI", "https://www.google.com/s2/favicons?domain=gemini.google.com&sz=128"),
            ("ai", "AI & Agents", "Google AI Studio", "https://aistudio.google.com", "web", "AI Studio", "https://www.google.com/s2/favicons?domain=aistudio.google.com&sz=128"),
            ("ai", "AI & Agents", "Ollama Studio", @"ollama\Launch_Ollama_Studio.bat", "app", "Local AI", null),
            ("ai", "AI & Agents", "AI Defense", @"ai defense\Start-AiDefensePlatform.ps1", "app", "Security AI", null),
            ("ai", "AI & Agents", "Personal Assistant", @"personal assistant\start.bat", "app", "Assistant", null),
            ("ai", "AI & Agents", "Automate My Day", @"automate my day\automate.bat", "app", "Automation", null),
            ("ai", "AI & Agents", "Projects Index Hub", @"Launch_Projects_Index_Hub.url", "web", "Hub", null),
            ("ai", "AI & Agents", "Is This AI", @"is this AI\run.bat", "app", "Detector", null),

            // Media & Life
            ("creator", "Media & Life", "Chase Hamilton YouTube", "https://www.youtube.com/@chaseham00", "web", "YouTube", "https://www.google.com/s2/favicons?domain=youtube.com&sz=128"),
            ("creator", "Media & Life", "YouTube Studio", "https://studio.youtube.com", "web", "Creator", "https://www.google.com/s2/favicons?domain=studio.youtube.com&sz=128"),
            ("creator", "Media & Life", "YT Music", "https://music.youtube.com", "web", "Music", "https://www.google.com/s2/favicons?domain=music.youtube.com&sz=128"),
            ("creator", "Media & Life", "Twitch", "https://www.twitch.tv", "web", "Streaming", "https://www.google.com/s2/favicons?domain=twitch.tv&sz=128"),
            ("creator", "Media & Life", "Gallery", "ms-photos:", "app", "Photos", null),
            ("creator", "Media & Life", "Health", "https://fit.google.com", "web", "Health", "https://www.google.com/s2/favicons?domain=fit.google.com&sz=128"),
            ("creator", "Media & Life", "YouTube", "https://www.youtube.com", "web", "Video", "https://www.google.com/s2/favicons?domain=youtube.com&sz=128"),
            ("creator", "Media & Life", "Crunchyroll", "https://www.crunchyroll.com", "web", "Anime", "https://www.google.com/s2/favicons?domain=crunchyroll.com&sz=128"),
            ("creator", "Media & Life", "Gmail", "https://mail.google.com", "web", "Mail", "https://www.google.com/s2/favicons?domain=mail.google.com&sz=128"),
            ("creator", "Media & Life", "Highlight Studio", @"youtube channels\Start-HighlightStudio.ps1", "app", "YouTube", null),
            ("creator", "Media & Life", "Upload Wizard", @"youtube channels\Start-ChannelAndUploadWizard.ps1", "app", "YouTube", null),
            ("creator", "Media & Life", "Social Command", @"My Social Media\Start-SocialCommandCenter.ps1", "app", "Social", null),
            ("creator", "Media & Life", "Flow Music", @"Google Flow-music\scripts\Start-FlowMusicDashboard.ps1", "app", "Music", null),

            // Certs & Labs
            ("certs", "Certs & Labs", "My GitHub (Chammin00)", "https://github.com/Chammin00", "web", "GitHub", "https://www.google.com/s2/favicons?domain=github.com&sz=128"),
            ("certs", "Certs & Labs", "3D Cert Studio", @"training and certs\Launch_3D_Cert_Studio.bat", "app", "Certifications", null),
            ("certs", "Certs & Labs", "AWS Study App", @"aws\start-study-app.bat", "app", "Cloud Cert", null),
            ("certs", "Certs & Labs", "Scripting GUI", @"Scripting\Start-GUI.ps1", "app", "PowerShell/Bash", null),
            ("certs", "Certs & Labs", "3D Learning Hall", @"Launch_3D_Grade_School_Learning_Hall.url", "web", "Learning", null),
            ("certs", "Certs & Labs", "Sandbox Lab", @"sandbox\Start-Sandbox.bat", "app", "Lab", null),
        };

        var items = new List<object>();
        foreach (var entry in catalog)
        {
            bool isUri = entry.PathOrRel.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
                || entry.PathOrRel.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
                || entry.PathOrRel.StartsWith("ms-", StringComparison.OrdinalIgnoreCase);

            string fullPath = isUri
                ? entry.PathOrRel
                : Path.IsPathRooted(entry.PathOrRel)
                    ? entry.PathOrRel
                    : Path.Combine(root, entry.PathOrRel);

            if (!isUri && !File.Exists(fullPath)) continue;

            items.Add(new
            {
                id = fullPath,
                workspaceId = entry.WorkspaceId,
                workspaceName = entry.WorkspaceName,
                name = entry.Name,
                path = fullPath,
                kind = entry.Kind,
                category = entry.Category,
                iconUrl = entry.CustomIcon ?? (isUri ? null : _iconCache.GetIconUrl(fullPath))
            });
        }

        SendToUi("featuredItems", items);
    }

    private string? EnsureCustomAssetIcon(string fileName)
    {
        try
        {
            string source = Path.Combine(AppContext.BaseDirectory, "Assets", fileName);
            if (!File.Exists(source)) return null;

            string iconsDir = Path.Combine(_assetsDir, "icons");
            Directory.CreateDirectory(iconsDir);
            string dest = Path.Combine(iconsDir, fileName);
            File.Copy(source, dest, overwrite: true);
            return $"https://{ASSETS_HOST}/icons/{fileName}";
        }
        catch
        {
            return null;
        }
    }

    private void PushShellState()
    {
        string? wallpaperUrl = _hasWallpaper
            ? $"https://{ASSETS_HOST}/wallpaper.jpg?v={DateTimeOffset.UtcNow.ToUnixTimeSeconds()}"
            : null;

        var deskTextures = new Dictionary<string, string?>
        {
            ["walnut"] = EnsureCustomAssetIcon("walnut-desk.jpg"),
            ["gunmetal"] = EnsureCustomAssetIcon("gunmetal-desk.jpg"),
            ["cutting-mat"] = EnsureCustomAssetIcon("cutting-mat-desk.jpg"),
            ["marble"] = EnsureCustomAssetIcon("marble-desk.jpg"),
            ["mahogany"] = EnsureCustomAssetIcon("mahogany-desk.jpg"),
        };

        var displays = Forms.Screen.AllScreens
            .Select((s, idx) =>
            {
                bool isUltrawide = s.Bounds.Width >= 3400;
                string label = isUltrawide
                    ? $"Ultrawide ({s.Bounds.Width}x{s.Bounds.Height})"
                    : s.Primary
                        ? $"Primary ({s.Bounds.Width}x{s.Bounds.Height})"
                        : $"Display {idx + 1} ({s.Bounds.Width}x{s.Bounds.Height})";

                return new
                {
                    id = s.DeviceName,
                    label,
                    width = s.Bounds.Width,
                    height = s.Bounds.Height,
                    isPrimary = s.Primary,
                    isUltrawide
                };
            })
            .ToList<object>();

        if (Forms.Screen.AllScreens.Length > 1)
        {
            displays.Add(new
            {
                id = "span",
                label = "Span All Displays",
                width = 0,
                height = 0,
                isPrimary = false,
                isUltrawide = true
            });
        }

        SendToUi("shellState", new
        {
            replaceMode = _replaceMode,
            isVisible = _isStrataVisible,
            hotkey = "Ctrl + Alt + Space",
            wallpaperUrl,
            deskTextureUrl = deskTextures["walnut"],
            deskTextures,
            displays,
            selectedDisplayId = _selectedDisplayId,
            autoStartEnabled = _shellService.IsAutoStartEnabled()
        });
    }

    private void PushDesktopItems()
    {
        SendToUi("desktopItems", _syncService.GetDesktopItems());
    }

    private void PushStartMenuApps()
    {
        SendToUi("startMenuApps", _syncService.GetStartMenuApps());
    }

    private void PushQuickFolders()
    {
        SendToUi("quickFolders", _syncService.GetQuickFolders());
    }

    private void PushOpenWindows()
    {
        SendToUi("openWindows", _shellService.GetOpenWindows(_ownHwnd, _iconCache));
    }

    private void PushLiveUpdates()
    {
        if (!_isStrataVisible || WebView.CoreWebView2 is null) return;
        PushOpenWindows();
        SendToUi("telemetry", _shellService.GetSystemTelemetry());
    }

    private void SendToUi(string type, object payload)
    {
        if (WebView.CoreWebView2 is null) return;
        string json = JsonSerializer.Serialize(new { type, payload }, JsonOptions);
        WebView.CoreWebView2.PostWebMessageAsJson(json);
    }

    private void SetupTrayIcon()
    {
        _trayIcon = new Forms.NotifyIcon
        {
            Text = "Cham GUI (Ctrl+Alt+Space to toggle)",
            Icon = SystemIcons.Application,
            Visible = true
        };

        var menu = new Forms.ContextMenuStrip();
        menu.Items.Add("Toggle Cham GUI / Windows 11 (Ctrl+Alt+Space)", null, (_, _) => Dispatcher.Invoke(ToggleStrataVisibility));
        menu.Items.Add(new Forms.ToolStripSeparator());
        menu.Items.Add("Sync Overlay Mode (Keep Win11 Taskbar)", null, (_, _) => Dispatcher.Invoke(() =>
        {
            if (!_isStrataVisible) ShowStrataOverWindows();
            SetReplaceMode(false);
        }));
        menu.Items.Add("Replace Mode (Hide Win11 Taskbar)", null, (_, _) => Dispatcher.Invoke(() =>
        {
            if (!_isStrataVisible) ShowStrataOverWindows();
            SetReplaceMode(true);
        }));
        menu.Items.Add(new Forms.ToolStripSeparator());
        menu.Items.Add("Restore Windows 11 & Exit", null, (_, _) => Dispatcher.Invoke(ExitAndRestoreWindows));

        _trayIcon.ContextMenuStrip = menu;
        _trayIcon.DoubleClick += (_, _) => Dispatcher.Invoke(ToggleStrataVisibility);
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg == WindowsShellService.WM_WINDOWPOSCHANGING && lParam != IntPtr.Zero)
        {
            var wp = Marshal.PtrToStructure<WindowsShellService.WINDOWPOS>(lParam);
            wp.hwndInsertAfter = WindowsShellService.HWND_BOTTOM;
            wp.flags &= ~WindowsShellService.SWP_NOZORDER;
            Marshal.StructureToPtr(wp, lParam, false);
            return IntPtr.Zero;
        }

        if (msg == WindowsShellService.WM_HOTKEY && wParam.ToInt32() == HOTKEY_ID)
        {
            ToggleStrataVisibility();
            handled = true;
        }
        return IntPtr.Zero;
    }

    private void ExitAndRestoreWindows()
    {
        _isShuttingDown = true;
        WindowsShellService.RestoreWindowsDesktop();
        _togglePill?.Close();
        Close();
        System.Windows.Application.Current.Shutdown();
    }

    private void MainWindow_Closing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        if (!_isShuttingDown)
        {
            WindowsShellService.RestoreWindowsDesktop();
        }

        _pollTimer.Stop();
        _lanBridge.Dispose();
        _syncService.Dispose();
        if (_ownHwnd != IntPtr.Zero)
        {
            WindowsShellService.UnregisterHotKey(_ownHwnd, HOTKEY_ID);
        }
        _hwndSource?.RemoveHook(WndProc);

        if (_trayIcon is not null)
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
            _trayIcon = null;
        }

        _togglePill?.Close();
    }
}
