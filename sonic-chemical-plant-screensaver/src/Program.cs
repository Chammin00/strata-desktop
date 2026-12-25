using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace SonicChemicalPlantScreensaver;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();

        string mode = "/s";
        string? secondArg = null;

        if (args.Length > 0)
        {
            string first = args[0].Trim().ToLowerInvariant();
            if (first.Length >= 2)
            {
                mode = first.Substring(0, 2);
                if (first.Length > 3 && (first[2] == ':' || first[2] == ' '))
                {
                    secondArg = first.Substring(3).Trim();
                }
            }
            if (secondArg == null && args.Length > 1)
            {
                secondArg = args[1].Trim();
            }
        }

        switch (mode)
        {
            case "/c":
                ShowConfigDialog();
                break;

            case "/p":
                if (secondArg != null && long.TryParse(secondArg, out long hwndVal))
                {
                    using var frames = GifFrameCache.Load();
                    Application.Run(new ScreensaverForm(new IntPtr(hwndVal), frames));
                }
                break;

            case "/s":
            default:
                RunFullScreen();
                break;
        }
    }

    private static void RunFullScreen()
    {
        using var frames = GifFrameCache.Load();
        var forms = new List<ScreensaverForm>();
        var exitAction = new Action(() =>
        {
            foreach (var f in forms)
            {
                if (!f.IsDisposed) f.Close();
            }
            Application.Exit();
        });

        Cursor.Hide();
        try
        {
            foreach (var screen in Screen.AllScreens)
            {
                var form = new ScreensaverForm(screen.Bounds, frames, exitAction);
                forms.Add(form);
                form.Show();
            }

            if (forms.Count > 0)
            {
                Application.Run(new MultiFormContext(forms));
            }
        }
        finally
        {
            Cursor.Show();
        }
    }

    private static void ShowConfigDialog()
    {
        var result = MessageBox.Show(
            "Sonic & Tails — Chemical Plant Zone (Sonic 2)\n" +
            "16-bit Pixel-Art Loop-de-Loop Animated Screensaver\n\n" +
            "• 480×270 native 16-bit widescreen (Nearest-Neighbor crisp scaling)\n" +
            "• 144 frames @ 33 FPS seamless loop\n" +
            "• Multi-monitor support\n\n" +
            "Click OK to launch a live fullscreen preview now, or Cancel to close.",
            "Sonic & Tails Chemical Plant Screensaver",
            MessageBoxButtons.OKCancel,
            MessageBoxIcon.Information);

        if (result == DialogResult.OK)
        {
            RunFullScreen();
        }
    }
}

internal sealed class MultiFormContext : ApplicationContext
{
    private int _openCount;

    public MultiFormContext(List<ScreensaverForm> forms)
    {
        _openCount = forms.Count;
        foreach (var f in forms)
        {
            f.FormClosed += (_, _) =>
            {
                if (Interlocked.Decrement(ref _openCount) <= 0)
                {
                    ExitThread();
                }
            };
        }
    }
}

internal sealed class GifFrameCache : IDisposable
{
    public Bitmap[] Frames { get; }
    public int FrameDelayMs { get; }

    private GifFrameCache(Bitmap[] frames, int delayMs)
    {
        Frames = frames;
        FrameDelayMs = Math.Clamp(delayMs, 20, 100);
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
            int delayMs = 30;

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
                delayMs = 30;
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

internal sealed class ScreensaverForm : Form
{
    [DllImport("user32.dll")]
    private static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

    [DllImport("user32.dll")]
    private static extern int SetWindowLong(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern int GetWindowLong(IntPtr hWnd, int nIndex);

    [DllImport("user32.dll")]
    private static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left, Top, Right, Bottom;
    }

    private readonly GifFrameCache _cache;
    private readonly System.Windows.Forms.Timer _timer;
    private readonly bool _isPreview;
    private readonly Action? _onExit;
    private readonly DateTime _startUtc;
    private Point _initialMouse;
    private bool _mouseCaptured;
    private int _frameIndex;

    public ScreensaverForm(Rectangle bounds, GifFrameCache cache, Action onExit)
    {
        _cache = cache;
        _onExit = onExit;
        _isPreview = false;
        _startUtc = DateTime.UtcNow;

        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Bounds = bounds;
        TopMost = true;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(6, 6, 30);
        DoubleBuffered = true;

        _timer = new System.Windows.Forms.Timer { Interval = _cache.FrameDelayMs };
        _timer.Tick += (_, _) =>
        {
            _frameIndex = (_frameIndex + 1) % _cache.Frames.Length;
            Invalidate();
        };
        _timer.Start();
    }

    public ScreensaverForm(IntPtr previewParentHwnd, GifFrameCache cache)
    {
        _cache = cache;
        _isPreview = true;
        _startUtc = DateTime.UtcNow;

        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(6, 6, 30);
        DoubleBuffered = true;

        SetParent(Handle, previewParentHwnd);
        SetWindowLong(Handle, -16, new IntPtr(GetWindowLong(Handle, -16) | 0x40000000));
        GetClientRect(previewParentHwnd, out RECT parentRect);
        Size = new Size(parentRect.Right - parentRect.Left, parentRect.Bottom - parentRect.Top);
        Location = new Point(0, 0);

        _timer = new System.Windows.Forms.Timer { Interval = _cache.FrameDelayMs };
        _timer.Tick += (_, _) =>
        {
            _frameIndex = (_frameIndex + 1) % _cache.Frames.Length;
            Invalidate();
        };
        _timer.Start();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        var bmp = _cache.Frames[_frameIndex];
        var g = e.Graphics;
        g.InterpolationMode = InterpolationMode.NearestNeighbor;
        g.PixelOffsetMode = PixelOffsetMode.Half;
        g.CompositingQuality = CompositingQuality.HighSpeed;

        // On super-ultrawide monitors (e.g., 49" 5120x1440, aspect > 2.2),
        // render two crisp 16:9 panels side-by-side so nothing gets cropped vertically!
        float srcAspect = (float)bmp.Width / bmp.Height;
        float dstAspect = (float)ClientSize.Width / Math.Max(1, ClientSize.Height);

        if (dstAspect > 2.2f)
        {
            int halfW = ClientSize.Width / 2;
            g.DrawImage(bmp, new Rectangle(0, 0, halfW, ClientSize.Height));
            g.DrawImage(bmp, new Rectangle(halfW, 0, ClientSize.Width - halfW, ClientSize.Height));
            return;
        }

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

    protected override void OnKeyDown(KeyEventArgs e)
    {
        if (!_isPreview) _onExit?.Invoke();
        base.OnKeyDown(e);
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (!_isPreview) _onExit?.Invoke();
        base.OnMouseDown(e);
    }

    protected override void OnMouseMove(MouseEventArgs e)
    {
        if (!_isPreview)
        {
            if (!_mouseCaptured)
            {
                _initialMouse = e.Location;
                _mouseCaptured = true;
            }
            else if ((DateTime.UtcNow - _startUtc).TotalMilliseconds > 400)
            {
                int dx = Math.Abs(e.X - _initialMouse.X);
                int dy = Math.Abs(e.Y - _initialMouse.Y);
                if (dx > 12 || dy > 12)
                {
                    _onExit?.Invoke();
                }
            }
        }
        base.OnMouseMove(e);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            _timer.Stop();
            _timer.Dispose();
        }
        base.Dispose(disposing);
    }
}
