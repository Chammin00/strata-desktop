using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;

namespace SonicChemicalPlantWallpaper;

internal static class Program
{
    private const string MutexName = "Global\\SonicChemicalPlantLiveWallpaper_SingleInstance";

    [STAThread]
    private static void Main()
    {
        using var mutex = new Mutex(true, MutexName, out bool createdNew);
        if (!createdNew)
        {
            return;
        }

        ApplicationConfiguration.Initialize();
        using var frames = GifFrameCache.Load();
        Application.Run(new WallpaperAppContext(frames));
    }
}

internal static class DesktopHost
{
    private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr FindWindow(string lpClassName, string? lpWindowName);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string? lpszWindow);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint msg, UIntPtr wParam, IntPtr lParam,
        uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);

    [DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern bool SetWindowPos(
        IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint uFlags);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

    private const uint SWP_NOACTIVATE = 0x0010;
    private const uint SWP_SHOWWINDOW = 0x0040;
    private const int GWL_STYLE = -16;
    private const int GWL_EXSTYLE = -20;
    private const int WS_CHILD = 0x40000000;
    private const int WS_POPUP = unchecked((int)0x80000000);
    private const int WS_EX_NOACTIVATE = 0x08000000;
    private const int WS_EX_TOOLWINDOW = 0x00000080;
    private const int WS_EX_TRANSPARENT = 0x00000020;

    public static void AttachBehindDesktopIcons(Form form, Rectangle screenBounds)
    {
        IntPtr progman = FindWindow("Progman", null);
        if (progman == IntPtr.Zero) return;

        // Ask Progman to ensure the wallpaper layer is initialized
        SendMessageTimeout(progman, 0x052C, new UIntPtr(0xD), new IntPtr(0x1), 0, 1000, out _);

        // Check Windows 11 24H2/25H2/26H2 raised desktop layout first:
        // Progman directly owns SHELLDLL_DefView and a child WorkerW.
        IntPtr defViewInProgman = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);

        IntPtr parentHwnd = progman;
        IntPtr insertAfter = IntPtr.Zero;

        if (defViewInProgman != IntPtr.Zero)
        {
            parentHwnd = progman;
            insertAfter = defViewInProgman; // Place strictly behind SHELLDLL_DefView (desktop icons)
        }
        else
        {
            // Classic Windows 10 / Windows 11 <=23H2 WorkerW layout
            IntPtr workerW = IntPtr.Zero;
            EnumWindows((topHandle, _) =>
            {
                IntPtr shellView = FindWindowEx(topHandle, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (shellView != IntPtr.Zero)
                {
                    workerW = FindWindowEx(IntPtr.Zero, topHandle, "WorkerW", null);
                }
                return true;
            }, IntPtr.Zero);

            if (workerW != IntPtr.Zero)
            {
                parentHwnd = workerW;
            }
        }

        // Convert to child style with click-through & no-activate so icons stay 100% interactive
        int style = GetWindowLong(form.Handle, GWL_STYLE);
        style = (style & ~WS_POPUP) | WS_CHILD;
        SetWindowLong(form.Handle, GWL_STYLE, style);

        int exStyle = GetWindowLong(form.Handle, GWL_EXSTYLE);
        exStyle |= WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT;
        SetWindowLong(form.Handle, GWL_EXSTYLE, exStyle);

        SetParent(form.Handle, parentHwnd);

        // Position relative to VirtualScreen origin inside Progman/WorkerW
        var virt = SystemInformation.VirtualScreen;
        int relX = screenBounds.X - virt.X;
        int relY = screenBounds.Y - virt.Y;

        SetWindowPos(
            form.Handle,
            insertAfter,
            relX,
            relY,
            screenBounds.Width,
            screenBounds.Height,
            SWP_NOACTIVATE | SWP_SHOWWINDOW);
    }
}

internal sealed class WallpaperAppContext : ApplicationContext
{
    private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string RunValueName = "SonicChemicalPlantLiveWallpaper";

    private readonly GifFrameCache _cache;
    private readonly List<WallpaperForm> _forms = new();
    private readonly System.Windows.Forms.Timer _timer;
    private readonly NotifyIcon _trayIcon;
    private readonly ToolStripMenuItem _pauseItem;
    private readonly ToolStripMenuItem _startupItem;
    private int _frameIndex;
    private bool _paused;

    public WallpaperAppContext(GifFrameCache cache)
    {
        _cache = cache;

        foreach (var screen in Screen.AllScreens)
        {
            var form = new WallpaperForm(screen.Bounds, _cache);
            form.Show();
            DesktopHost.AttachBehindDesktopIcons(form, screen.Bounds);
            _forms.Add(form);
        }

        _timer = new System.Windows.Forms.Timer { Interval = _cache.FrameDelayMs };
        _timer.Tick += (_, _) =>
        {
            if (_paused) return;
            _frameIndex = (_frameIndex + 1) % _cache.Frames.Length;
            foreach (var f in _forms)
            {
                if (!f.IsDisposed) f.SetFrame(_frameIndex);
            }
        };
        _timer.Start();

        _pauseItem = new ToolStripMenuItem("Pause Animation", null, (_, _) => TogglePause());
        _startupItem = new ToolStripMenuItem("Run at Windows Startup", null, (_, _) => ToggleStartup())
        {
            Checked = IsStartupEnabled()
        };

        var menu = new ContextMenuStrip();
        menu.Items.Add(new ToolStripMenuItem("Sonic 2 — Chemical Plant Live Wallpaper") { Enabled = false });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(_pauseItem);
        menu.Items.Add(_startupItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Exit Live Wallpaper", null, (_, _) => ExitApp());

        _trayIcon = new NotifyIcon
        {
            Icon = CreateSonicRingIcon(),
            Text = "Sonic & Tails — Chemical Plant Live Wallpaper",
            ContextMenuStrip = menu,
            Visible = true
        };
        _trayIcon.DoubleClick += (_, _) => TogglePause();

        SystemEvents.DisplaySettingsChanged += OnDisplaySettingsChanged;
    }

    private void OnDisplaySettingsChanged(object? sender, EventArgs e)
    {
        var screens = Screen.AllScreens;
        for (int i = 0; i < Math.Min(_forms.Count, screens.Length); i++)
        {
            DesktopHost.AttachBehindDesktopIcons(_forms[i], screens[i].Bounds);
        }
    }

    private void TogglePause()
    {
        _paused = !_paused;
        _pauseItem.Text = _paused ? "Resume Animation" : "Pause Animation";
    }

    private static bool IsStartupEnabled()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, false);
        return key?.GetValue(RunValueName) != null;
    }

    private void ToggleStartup()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, true);
        if (key == null) return;
        if (IsStartupEnabled())
        {
            key.DeleteValue(RunValueName, false);
            _startupItem.Checked = false;
        }
        else
        {
            string exePath = Environment.ProcessPath ?? Path.Combine(AppContext.BaseDirectory, "SonicChemicalPlantWallpaper.exe");
            key.SetValue(RunValueName, $"\"{exePath}\"");
            _startupItem.Checked = true;
        }
    }

    private static Icon CreateSonicRingIcon()
    {
        using var bmp = new Bitmap(16, 16);
        using (var g = Graphics.FromImage(bmp))
        {
            g.Clear(Color.FromArgb(14, 24, 82));
            using var pen = new Pen(Color.FromArgb(248, 208, 32), 2.5f);
            g.DrawEllipse(pen, 2, 2, 11, 11);
        }
        return Icon.FromHandle(bmp.GetHicon());
    }

    private void ExitApp()
    {
        SystemEvents.DisplaySettingsChanged -= OnDisplaySettingsChanged;
        _timer.Stop();
        _timer.Dispose();
        _trayIcon.Visible = false;
        _trayIcon.Dispose();
        foreach (var f in _forms)
        {
            if (!f.IsDisposed) f.Close();
        }
        ExitThread();
    }
}

internal sealed class WallpaperForm : Form
{
    private readonly GifFrameCache _cache;
    private int _frameIndex;

    public WallpaperForm(Rectangle bounds, GifFrameCache cache)
    {
        _cache = cache;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Bounds = bounds;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(6, 6, 30);
        DoubleBuffered = true;
    }

    protected override bool ShowWithoutActivation => true;

    public void SetFrame(int index)
    {
        _frameIndex = index;
        Invalidate();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        var bmp = _cache.Frames[_frameIndex];
        var g = e.Graphics;
        g.InterpolationMode = InterpolationMode.NearestNeighbor;
        g.PixelOffsetMode = PixelOffsetMode.Half;
        g.CompositingQuality = CompositingQuality.HighSpeed;

        float srcAspect = (float)bmp.Width / bmp.Height;
        float dstAspect = (float)ClientSize.Width / Math.Max(1, ClientSize.Height);

        Rectangle dest;
        if (Math.Abs(dstAspect - srcAspect) < 0.02f)
        {
            dest = new Rectangle(0, 0, ClientSize.Width, ClientSize.Height);
        }
        else if (dstAspect > srcAspect)
        {
            int drawW = ClientSize.Width;
            int drawH = (int)Math.Round(drawW / srcAspect);
            dest = new Rectangle(0, (ClientSize.Height - drawH) / 2, drawW, drawH);
        }
        else
        {
            int drawH = ClientSize.Height;
            int drawW = (int)Math.Round(drawH * srcAspect);
            dest = new Rectangle((ClientSize.Width - drawW) / 2, 0, drawW, drawH);
        }

        g.DrawImage(bmp, dest);
    }
}

internal sealed class GifFrameCache : IDisposable
{
    public Bitmap[] Frames { get; }
    public int FrameDelayMs { get; }

    private GifFrameCache(Bitmap[] frames, int delayMs)
    {
        Frames = frames;
        FrameDelayMs = Math.Clamp(delayMs, 30, 100);
    }

    public static GifFrameCache Load()
    {
        Stream? stream = null;
        string sidecar = Path.Combine(AppContext.BaseDirectory, "sonic_tails_chemical_plant.gif");
        if (File.Exists(sidecar))
        {
            stream = File.OpenRead(sidecar);
        }
        else
        {
            stream = Assembly.GetExecutingAssembly()
                .GetManifestResourceStream("sonic_tails_chemical_plant.gif");
        }

        if (stream == null)
        {
            throw new FileNotFoundException("Could not locate sonic_tails_chemical_plant.gif");
        }

        using (stream)
        using (var img = Image.FromStream(stream))
        {
            var dim = new FrameDimension(img.FrameDimensionsList[0]);
            int count = img.GetFrameCount(dim);
            int delayMs = 50;

            try
            {
                const int PropertyTagFrameDelay = 0x5100;
                if (img.PropertyIdList.Contains(PropertyTagFrameDelay))
                {
                    var prop = img.GetPropertyItem(PropertyTagFrameDelay);
                    if (prop?.Value != null && prop.Value.Length >= 4)
                    {
                        int cs = BitConverter.ToInt32(prop.Value, 0);
                        if (cs > 0) delayMs = cs * 10;
                    }
                }
            }
            catch
            {
                delayMs = 50;
            }

            var bitmaps = new Bitmap[count];
            for (int i = 0; i < count; i++)
            {
                img.SelectActiveFrame(dim, i);
                var bmp = new Bitmap(img.Width, img.Height, PixelFormat.Format16bppRgb565);
                using (var g = Graphics.FromImage(bmp))
                {
                    g.DrawImageUnscaled(img, 0, 0);
                }
                bitmaps[i] = bmp;
            }

            return new GifFrameCache(bitmaps, delayMs);
        }
    }

    public void Dispose()
    {
        foreach (var b in Frames)
        {
            b.Dispose();
        }
    }
}
