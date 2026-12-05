using System.Drawing;
using System.IO;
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
    private const string APP_HOST = "strata.app";
    private const string ASSETS_HOST = "strata.assets";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly WindowsShellService _shellService = new();
    private readonly IconCacheService _iconCache;
    private readonly WindowsSyncService _syncService;
    private readonly DispatcherTimer _pollTimer;
    private readonly string _assetsDir;
    private readonly bool _devMode;

    private Forms.NotifyIcon? _trayIcon;
    private TogglePillWindow? _togglePill;
    private HwndSource? _hwndSource;
    private IntPtr _ownHwnd;
    private bool _isStrataVisible = true;
    private bool _replaceMode;
    private bool _isShuttingDown;
    private bool _hasWallpaper;

    public MainWindow()
    {
        InitializeComponent();

        _devMode = Environment.GetCommandLineArgs().Any(a => a.Equals("--dev", StringComparison.OrdinalIgnoreCase));
        _assetsDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "StrataDesktop",
            "assets");
        _iconCache = new IconCacheService(_assetsDir, ASSETS_HOST);
        _syncService = new WindowsSyncService(_iconCache);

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

        RefreshWallpaperAsset();
        await InitializeWebViewAsync();
        _pollTimer.Start();
    }

    private async Task InitializeWebViewAsync()
    {
        string userDataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "StrataDesktop",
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
                <h2>Strata UI build not found</h2>
                <p>Run <code>Start-Strata.ps1</code> or build the <code>ui</code> folder with <code>npm run build</code>.</p>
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

    private void PositionForCurrentMode()
    {
        if (_replaceMode)
        {
            Left = 0;
            Top = 0;
            Width = SystemParameters.PrimaryScreenWidth;
            Height = SystemParameters.PrimaryScreenHeight;
        }
        else
        {
            var work = SystemParameters.WorkArea;
            Left = work.Left;
            Top = work.Top;
            Width = work.Width;
            Height = work.Height;
        }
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
        var items = new List<object>();
        string romStudioBat = @"G:\My Drive\Antigravity\Projects\game studio\Launch_3D_ROM_Studio.bat";
        if (File.Exists(romStudioBat))
        {
            string? customIconUrl = EnsureCustomAssetIcon("rom-studio-icon.png");
            items.Add(new
            {
                id = romStudioBat,
                name = "3D ROM Studio",
                path = romStudioBat,
                kind = "app",
                category = "Game Studio",
                iconUrl = customIconUrl ?? _iconCache.GetIconUrl(romStudioBat)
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

        SendToUi("shellState", new
        {
            replaceMode = _replaceMode,
            isVisible = _isStrataVisible,
            hotkey = "Ctrl + Alt + Space",
            wallpaperUrl,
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
            Text = "Strata Desktop (Ctrl+Alt+Space to toggle)",
            Icon = SystemIcons.Application,
            Visible = true
        };

        var menu = new Forms.ContextMenuStrip();
        menu.Items.Add("Toggle Strata / Windows 11 (Ctrl+Alt+Space)", null, (_, _) => Dispatcher.Invoke(ToggleStrataVisibility));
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
