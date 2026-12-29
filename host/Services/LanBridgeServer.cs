using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;

namespace StrataHost.Services;

/// <summary>
/// Lightweight local-Wi-Fi HTTP bridge so Cham GUI on Galaxy Z Fold 6 can
/// share clipboard, sync Desk Notepad, and remote-control Windows 11 on port 8787.
/// </summary>
public sealed class LanBridgeServer : IDisposable
{
    private static readonly HttpClient OllamaHttp = new() { Timeout = TimeSpan.FromSeconds(45) };
    private readonly WindowsShellService _shell;
    private readonly Action<string>? _onNotesUpdated;
    private readonly Func<object>? _getOpenWindows;
    private HttpListener? _listener;
    private CancellationTokenSource? _cts;
    private string _syncedNotes = string.Empty;

    // 3-Device Live Mesh Sync (PC <-> Z Fold 6 <-> Z Fold 3)
    private sealed class MeshDeviceInfo
    {
        public string DeviceId { get; set; } = "";
        public string DeviceName { get; set; } = "";
        public string Role { get; set; } = "fold";
        public int? Battery { get; set; }
        public string Posture { get; set; } = "";
        public string Mode { get; set; } = "desk";
        public DateTime LastSeenUtc { get; set; } = DateTime.UtcNow;
    }

    private sealed class MeshBeamItem
    {
        public string Id { get; set; } = Guid.NewGuid().ToString("N");
        public string From { get; set; } = "";
        public string To { get; set; } = "all";
        public string Kind { get; set; } = "toast";
        public string Payload { get; set; } = "";
        public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
    }

    private readonly object _meshLock = new();
    private readonly System.Collections.Generic.Dictionary<string, MeshDeviceInfo> _meshDevices = new(StringComparer.OrdinalIgnoreCase);
    private readonly System.Collections.Generic.List<MeshBeamItem> _meshBeams = new();
    private string _sharedMemory = "User: Chase Hamilton (@chaseham00 on YouTube, Chammin00 on GitHub). Uses Windows 11 PC + Galaxy Z Fold 6 + Galaxy Z Fold 3 AI Companion.";
    private readonly string _meshMemoryPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "ChamGUI",
        "mesh-memory.txt");
    private readonly string _bridgeTokenPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "StrataDesktop",
        "bridge-token.txt");
    private readonly string _bridgeToken;

    public int Port { get; } = 8787;
    public string LocalIp { get; private set; } = "127.0.0.1";
    public bool IsRunning { get; private set; }

    public LanBridgeServer(
        WindowsShellService shell,
        Action<string>? onNotesUpdated = null,
        Func<object>? getOpenWindows = null)
    {
        _shell = shell;
        _onNotesUpdated = onNotesUpdated;
        _getOpenWindows = getOpenWindows;
        LocalIp = DetectLocalIpv4();
        _bridgeToken = LoadOrCreateBridgeToken(_bridgeTokenPath);
        try
        {
            if (File.Exists(_meshMemoryPath))
            {
                string saved = File.ReadAllText(_meshMemoryPath, Encoding.UTF8).Trim();
                if (!string.IsNullOrEmpty(saved)) _sharedMemory = saved;
            }
        }
        catch { }
    }

    private static string LoadOrCreateBridgeToken(string tokenPath)
    {
        try
        {
            if (File.Exists(tokenPath))
            {
                string existing = File.ReadAllText(tokenPath, Encoding.UTF8).Trim();
                if (existing.Length >= 16) return existing;
            }
            string? dir = Path.GetDirectoryName(tokenPath);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            string generated = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
            File.WriteAllText(tokenPath, generated + Environment.NewLine, Encoding.UTF8);
            return generated;
        }
        catch
        {
            return Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        }
    }

    private bool IsAuthorizedRemote(HttpListenerRequest req)
    {
        var remoteIp = req.RemoteEndPoint?.Address;
        if (remoteIp != null && IPAddress.IsLoopback(remoteIp)) return true;
        string? xToken = req.Headers["X-Cham-Token"]?.Trim();
        string? auth = req.Headers["Authorization"]?.Trim();
        string bearer = auth != null && auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
            ? auth.Substring(7).Trim()
            : "";
        string provided = !string.IsNullOrEmpty(xToken) ? xToken : bearer;
        if (string.IsNullOrEmpty(provided)) return false;
        byte[] a = Encoding.UTF8.GetBytes(provided);
        byte[] b = Encoding.UTF8.GetBytes(_bridgeToken);
        return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    }

    public void UpdateLocalNotes(string notes)
    {
        _syncedNotes = notes ?? string.Empty;
    }

    public void Start()
    {
        if (IsRunning) return;
        _cts = new CancellationTokenSource();

        // Try LAN-wide binding first, fall back to localhost if URLACL is restricted.
        string[] prefixes = { $"http://+:{Port}/", $"http://localhost:{Port}/" };
        foreach (string prefix in prefixes)
        {
            try
            {
                var l = new HttpListener();
                l.Prefixes.Add(prefix);
                l.Start();
                _listener = l;
                IsRunning = true;
                _ = Task.Run(() => ListenLoopAsync(l, _cts.Token));
                break;
            }
            catch
            {
                // Try next prefix.
            }
        }
    }

    private async Task ListenLoopAsync(HttpListener listener, CancellationToken token)
    {
        while (!token.IsCancellationRequested && listener.IsListening)
        {
            try
            {
                var ctx = await listener.GetContextAsync().ConfigureAwait(false);
                _ = Task.Run(() => HandleRequestAsync(ctx), token);
            }
            catch
            {
                if (token.IsCancellationRequested) break;
            }
        }
    }

    private async Task HandleRequestAsync(HttpListenerContext ctx)
    {
        var req = ctx.Request;
        var res = ctx.Response;
        res.Headers.Add("Access-Control-Allow-Origin", "*");
        res.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        res.Headers.Add("Access-Control-Allow-Headers", "Content-Type, X-Filename, Authorization, X-Cham-Token");

        if (req.HttpMethod == "OPTIONS")
        {
            res.StatusCode = 204;
            res.Close();
            return;
        }

        string path = (req.Url?.AbsolutePath ?? "/").TrimEnd('/').ToLowerInvariant();
        try
        {
            if (path == "/api/ping")
            {
                await WriteJsonAsync(res, new
                {
                    status = "online",
                    machineName = Environment.MachineName,
                    localIp = LocalIp,
                    port = Port,
                    tokenRequired = true
                });
                return;
            }

            if (path.StartsWith("/api/") && !IsAuthorizedRemote(req))
            {
                res.StatusCode = 401;
                await WriteJsonAsync(res, new { ok = false, error = "Unauthorized: missing or invalid Cham PC Bridge token." });
                return;
            }

            if (path == "/api/telemetry" && req.HttpMethod == "GET")
            {
                var t = _shell.GetSystemTelemetry();
                object windows = _getOpenWindows?.Invoke() ?? Array.Empty<object>();
                await WriteJsonAsync(res, new
                {
                    cpuPercent = t.CpuPercent,
                    memoryPercent = t.MemoryPercent,
                    memoryUsedGb = t.MemoryUsedGb,
                    memoryTotalGb = t.MemoryTotalGb,
                    batteryPercent = t.BatteryPercent,
                    isCharging = t.IsCharging,
                    machineName = t.MachineName,
                    openWindows = windows
                });
                return;
            }

            if (path == "/api/focus-window" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                if (doc.RootElement.TryGetProperty("hwnd", out var hProp) && hProp.TryGetInt64(out long hwnd))
                {
                    _shell.FocusWindow(hwnd);
                }
                await WriteJsonAsync(res, new { ok = true });
                return;
            }

            if (path == "/api/ollama" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string model = doc.RootElement.TryGetProperty("model", out var m) ? m.GetString() ?? "llama3.2" : "llama3.2";
                string prompt = doc.RootElement.TryGetProperty("prompt", out var p) ? p.GetString() ?? "" : "";
                var payload = JsonSerializer.Serialize(new { model, prompt, stream = false });
                using var content = new StringContent(payload, Encoding.UTF8, "application/json");
                using var resp = await OllamaHttp.PostAsync("http://127.0.0.1:11434/api/generate", content).ConfigureAwait(false);
                string raw = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
                if (!resp.IsSuccessStatusCode)
                {
                    res.StatusCode = (int)resp.StatusCode;
                    await WriteJsonAsync(res, new { error = $"Ollama returned {(int)resp.StatusCode}. Ensure Ollama is running with model '{model}'." });
                    return;
                }
                using var oDoc = JsonDocument.Parse(raw);
                string answer = oDoc.RootElement.TryGetProperty("response", out var rProp) ? rProp.GetString() ?? "" : "";
                await WriteJsonAsync(res, new { response = answer, model });
                return;
            }

            if (path == "/api/ollama-vision" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string model = doc.RootElement.TryGetProperty("model", out var m) ? m.GetString() ?? "llama3.2-vision" : "llama3.2-vision";
                string prompt = doc.RootElement.TryGetProperty("prompt", out var p) ? p.GetString() ?? "Describe what you see in detail." : "Describe what you see in detail.";
                string imageBase64 = doc.RootElement.TryGetProperty("imageBase64", out var img) ? img.GetString() ?? "" : "";
                var payload = JsonSerializer.Serialize(new
                {
                    model,
                    prompt,
                    images = string.IsNullOrEmpty(imageBase64) ? Array.Empty<string>() : new[] { imageBase64 },
                    stream = false
                });
                using var content = new StringContent(payload, Encoding.UTF8, "application/json");
                using var resp = await OllamaHttp.PostAsync("http://127.0.0.1:11434/api/generate", content).ConfigureAwait(false);
                string raw = await resp.Content.ReadAsStringAsync().ConfigureAwait(false);
                if (!resp.IsSuccessStatusCode)
                {
                    res.StatusCode = (int)resp.StatusCode;
                    await WriteJsonAsync(res, new { error = $"Ollama Vision returned {(int)resp.StatusCode}. Pull '{model}' (e.g. ollama pull llama3.2-vision)." });
                    return;
                }
                using var oDoc = JsonDocument.Parse(raw);
                string answer = oDoc.RootElement.TryGetProperty("response", out var rProp) ? rProp.GetString() ?? "" : "";
                await WriteJsonAsync(res, new { response = answer, model });
                return;
            }

            if (path == "/api/screen" && req.HttpMethod == "GET")
            {
                byte[] jpeg = CapturePrimaryScreenJpeg(960);
                res.ContentType = "image/jpeg";
                res.ContentLength64 = jpeg.Length;
                await res.OutputStream.WriteAsync(jpeg, 0, jpeg.Length).ConfigureAwait(false);
                res.Close();
                return;
            }

            if (path == "/api/backup" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                string backupDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "ChamGUI",
                    "backups");
                string driveDir = @"G:\My Drive\Antigravity\Projects\New desktop GUI\backups";
                string targetDir = Directory.Exists(@"G:\My Drive\Antigravity\Projects\New desktop GUI") ? driveDir : backupDir;
                Directory.CreateDirectory(targetDir);
                string fileName = $"cham-gui-backup-{DateTime.Now:yyyyMMdd-HHmmss}.json";
                string fullPath = Path.Combine(targetDir, fileName);
                await File.WriteAllTextAsync(fullPath, body, Encoding.UTF8).ConfigureAwait(false);
                await WriteJsonAsync(res, new { ok = true, path = fullPath, fileName });
                return;
            }

            if (path == "/api/upload" && req.HttpMethod == "POST")
            {
                string rawName = req.Headers["X-Filename"] ?? $"drop-{DateTime.Now:yyyyMMdd-HHmmss}.bin";
                string safeName = Path.GetFileName(rawName);
                if (string.IsNullOrWhiteSpace(safeName)) safeName = $"drop-{DateTime.Now:yyyyMMdd-HHmmss}.bin";
                string driveDrops = @"G:\My Drive\Antigravity\Projects\New desktop GUI\ChamDrops";
                string localDrops = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads", "ChamDrops");
                string targetDir = Directory.Exists(@"G:\My Drive\Antigravity\Projects\New desktop GUI") ? driveDrops : localDrops;
                Directory.CreateDirectory(targetDir);
                string destPath = Path.Combine(targetDir, safeName);
                using (var fs = File.Create(destPath))
                {
                    await req.InputStream.CopyToAsync(fs).ConfigureAwait(false);
                }
                await WriteJsonAsync(res, new { ok = true, fileName = safeName, path = destPath });
                return;
            }

            if (path == "/api/clips/list" && req.HttpMethod == "GET")
            {
                string userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                string driveRoot = @"G:\My Drive\Antigravity\Projects\New desktop GUI";
                string dropsDir = Directory.Exists(driveRoot)
                    ? Path.Combine(driveRoot, "ChamDrops")
                    : Path.Combine(userProfile, "Downloads", "ChamDrops");
                string reelsDir = Path.Combine(dropsDir, "Reels");

                var searchDirs = new (string Label, string Dir)[]
                {
                    ("Xbox Game Bar", Path.Combine(userProfile, "Videos", "Captures")),
                    ("Xbox OneDrive", Path.Combine(userProfile, "OneDrive", "Videos", "Xbox Game DVR")),
                    ("YT Highlight Studio", @"G:\My Drive\Antigravity\Projects\youtube channels\output"),
                    ("ChamDrops", dropsDir),
                    ("Reels 9:16", reelsDir)
                };

                string[] videoExts = { ".mp4", ".mov", ".mkv", ".webm" };
                var found = new System.Collections.Generic.List<object>();
                var seen = new System.Collections.Generic.HashSet<string>(StringComparer.OrdinalIgnoreCase);

                foreach (var (label, dir) in searchDirs)
                {
                    if (!Directory.Exists(dir)) continue;
                    foreach (var file in Directory.EnumerateFiles(dir))
                    {
                        string ext = Path.GetExtension(file).ToLowerInvariant();
                        if (!videoExts.Contains(ext)) continue;
                        if (!seen.Add(file)) continue;
                        try
                        {
                            var fi = new FileInfo(file);
                            string stem = Path.GetFileNameWithoutExtension(file);
                            bool isVertical = label == "Reels 9:16" || stem.Contains("-9x16", StringComparison.OrdinalIgnoreCase);
                            found.Add(new
                            {
                                id = Convert.ToBase64String(Encoding.UTF8.GetBytes(file)),
                                fileName = fi.Name,
                                fullPath = fi.FullName,
                                source = label,
                                sizeMb = Math.Round(fi.Length / (1024.0 * 1024.0), 1),
                                modifiedAt = fi.LastWriteTime.ToString("MMM d, h:mm tt"),
                                sortTicks = fi.LastWriteTimeUtc.Ticks,
                                isVertical
                            });
                        }
                        catch
                        {
                            // skip locked files
                        }
                    }
                }

                var ordered = found
                    .OrderByDescending(x => (long)x.GetType().GetProperty("sortTicks")!.GetValue(x)!)
                    .Take(40)
                    .ToList();
                await WriteJsonAsync(res, new { clips = ordered, reelsDir });
                return;
            }

            if (path == "/api/clips/stream" && req.HttpMethod == "GET")
            {
                string rawPath = req.QueryString["path"] ?? "";
                if (string.IsNullOrWhiteSpace(rawPath) || !File.Exists(rawPath))
                {
                    res.StatusCode = 404;
                    res.Close();
                    return;
                }

                string full = Path.GetFullPath(rawPath);
                string userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
                string[] allowedRoots =
                {
                    Path.GetFullPath(@"G:\My Drive\Antigravity\Projects\New desktop GUI\ChamDrops"),
                    Path.GetFullPath(@"G:\My Drive\Antigravity\Projects\youtube channels\output"),
                    Path.GetFullPath(Path.Combine(userProfile, "Videos", "Captures")),
                    Path.GetFullPath(Path.Combine(userProfile, "OneDrive", "Videos", "Xbox Game DVR")),
                    Path.GetFullPath(Path.Combine(userProfile, "Downloads", "ChamDrops"))
                };

                if (!allowedRoots.Any(r => full.StartsWith(r, StringComparison.OrdinalIgnoreCase)))
                {
                    res.StatusCode = 403;
                    res.Close();
                    return;
                }

                string ext = Path.GetExtension(full).ToLowerInvariant();
                res.ContentType = ext switch
                {
                    ".mov" => "video/quicktime",
                    ".webm" => "video/webm",
                    ".mkv" => "video/x-matroska",
                    _ => "video/mp4"
                };
                res.Headers.Add("Accept-Ranges", "bytes");

                var fi = new FileInfo(full);
                long totalLen = fi.Length;
                long start = 0;
                long end = totalLen - 1;
                string? rangeHeader = req.Headers["Range"];
                bool isPartial = false;

                if (!string.IsNullOrWhiteSpace(rangeHeader) && rangeHeader.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase))
                {
                    string[] parts = rangeHeader.Substring(6).Split('-');
                    if (long.TryParse(parts[0], out long parsedStart)) start = Math.Max(0, Math.Min(parsedStart, totalLen - 1));
                    if (parts.Length > 1 && long.TryParse(parts[1], out long parsedEnd)) end = Math.Max(start, Math.Min(parsedEnd, totalLen - 1));
                    isPartial = true;
                }

                long chunkLen = (end - start) + 1;
                res.StatusCode = isPartial ? 206 : 200;
                if (isPartial)
                {
                    res.Headers.Add("Content-Range", $"bytes {start}-{end}/{totalLen}");
                }
                res.ContentLength64 = chunkLen;

                using (var fs = new FileStream(full, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    fs.Seek(start, SeekOrigin.Begin);
                    byte[] buffer = new byte[64 * 1024];
                    long remaining = chunkLen;
                    while (remaining > 0)
                    {
                        int toRead = (int)Math.Min(buffer.Length, remaining);
                        int read = await fs.ReadAsync(buffer, 0, toRead).ConfigureAwait(false);
                        if (read <= 0) break;
                        await res.OutputStream.WriteAsync(buffer, 0, read).ConfigureAwait(false);
                        remaining -= read;
                    }
                }
                res.Close();
                return;
            }

            if (path == "/api/clips/convert" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string inputPath = doc.RootElement.TryGetProperty("path", out var pProp) ? pProp.GetString() ?? "" : "";
                string preset = doc.RootElement.TryGetProperty("preset", out var prProp) ? prProp.GetString() ?? "blur" : "blur";
                int startSec = doc.RootElement.TryGetProperty("startSec", out var sProp) && sProp.TryGetInt32(out int sVal) ? Math.Max(0, sVal) : 0;
                int durationSec = doc.RootElement.TryGetProperty("durationSec", out var dProp) && dProp.TryGetInt32(out int dVal) ? Math.Max(0, dVal) : 0;

                if (string.IsNullOrWhiteSpace(inputPath) || !File.Exists(inputPath))
                {
                    res.StatusCode = 400;
                    await WriteJsonAsync(res, new { error = "Clip file not found on PC." });
                    return;
                }

                string driveRoot = @"G:\My Drive\Antigravity\Projects\New desktop GUI";
                string reelsDir = Directory.Exists(driveRoot)
                    ? Path.Combine(driveRoot, "ChamDrops", "Reels")
                    : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads", "ChamDrops", "Reels");
                Directory.CreateDirectory(reelsDir);

                string stem = Path.GetFileNameWithoutExtension(inputPath);
                string outName = $"{stem}-9x16-{preset}.mp4";
                string outPath = Path.Combine(reelsDir, outName);

                string vf = preset switch
                {
                    "crop" => "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
                    "split" => "split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=16:4[b];[fg]scale=1080:-2[f];[b][f]overlay=(W-w)/2:(H-h)/2",
                    _ => "split=2[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:6[b];[fg]scale=1080:-2[f];[b][f]overlay=(W-w)/2:(H-h)/2"
                };

                var args = new StringBuilder();
                args.Append("-y ");
                if (startSec > 0) args.Append($"-ss {startSec} ");
                args.Append($"-i \"{inputPath}\" ");
                if (durationSec > 0) args.Append($"-t {durationSec} ");
                args.Append($"-vf \"{vf}\" -c:v libx264 -preset fast -crf 20 -c:a aac -b:a 160k -movflags +faststart \"{outPath}\"");

                try
                {
                    var psi = new System.Diagnostics.ProcessStartInfo
                    {
                        FileName = "ffmpeg",
                        Arguments = args.ToString(),
                        UseShellExecute = false,
                        CreateNoWindow = true,
                        RedirectStandardError = true,
                        RedirectStandardOutput = true
                    };
                    using var proc = System.Diagnostics.Process.Start(psi);
                    if (proc == null)
                    {
                        res.StatusCode = 500;
                        await WriteJsonAsync(res, new { error = "Could not start ffmpeg." });
                        return;
                    }
                    string stderr = await proc.StandardError.ReadToEndAsync().ConfigureAwait(false);
                    await proc.WaitForExitAsync().ConfigureAwait(false);
                    if (proc.ExitCode != 0)
                    {
                        res.StatusCode = 500;
                        await WriteJsonAsync(res, new { error = $"ffmpeg failed: {stderr.Substring(Math.Max(0, stderr.Length - 220))}" });
                        return;
                    }
                    await WriteJsonAsync(res, new { ok = true, fileName = outName, outputPath = outPath });
                }
                catch
                {
                    res.StatusCode = 500;
                    await WriteJsonAsync(res, new { error = "ffmpeg is not installed on PATH. Install via: winget install Gyan.FFmpeg" });
                }
                return;
            }

            if (path == "/api/clips/publish" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                bool approved = doc.RootElement.TryGetProperty("approved", out var aProp) && aProp.GetBoolean();
                if (!approved)
                {
                    res.StatusCode = 400;
                    await WriteJsonAsync(res, new { error = "Upload blocked: explicit user approval is required before uploading." });
                    return;
                }

                string clipPath = doc.RootElement.TryGetProperty("path", out var pProp) ? pProp.GetString() ?? "" : "";
                string title = doc.RootElement.TryGetProperty("title", out var tProp) ? tProp.GetString() ?? "" : "";
                string caption = doc.RootElement.TryGetProperty("caption", out var cProp) ? cProp.GetString() ?? "" : "";
                string platform = doc.RootElement.TryGetProperty("platform", out var plProp) ? plProp.GetString() ?? "instagram" : "instagram";
                bool openFolder = doc.RootElement.TryGetProperty("openFolder", out var ofProp) && ofProp.GetBoolean();

                string sidecarPath = "";
                if (!string.IsNullOrWhiteSpace(clipPath) && File.Exists(clipPath))
                {
                    sidecarPath = Path.ChangeExtension(clipPath, ".approved-post.txt");
                    string content = $"APPROVED UPLOAD ({DateTime.Now:yyyy-MM-dd HH:mm:ss})\r\nPlatform: {platform}\r\nTitle: {title}\r\n\r\nCaption:\r\n{caption}\r\n";
                    await File.WriteAllTextAsync(sidecarPath, content, Encoding.UTF8).ConfigureAwait(false);
                }

                string clipCopy = string.IsNullOrWhiteSpace(title) ? caption : $"{title}\n\n{caption}";
                if (!string.IsNullOrWhiteSpace(clipCopy))
                {
                    System.Windows.Application.Current?.Dispatcher?.Invoke(() =>
                    {
                        try { System.Windows.Clipboard.SetText(clipCopy); } catch { }
                    });
                }

                if (openFolder && !string.IsNullOrWhiteSpace(clipPath) && File.Exists(clipPath))
                {
                    try
                    {
                        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
                        {
                            FileName = "explorer.exe",
                            Arguments = $"/select,\"{clipPath}\"",
                            UseShellExecute = true
                        });
                    }
                    catch { }
                }

                await WriteJsonAsync(res, new { ok = true, approved = true, platform, sidecarPath });
                return;
            }

            if (path == "/api/clips/approve-yt-queue" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                bool approved = doc.RootElement.TryGetProperty("approved", out var aProp) && aProp.GetBoolean();
                if (!approved)
                {
                    res.StatusCode = 400;
                    await WriteJsonAsync(res, new { error = "Blocked: explicit approval is required before queuing to YouTube automation." });
                    return;
                }

                string clipPath = doc.RootElement.TryGetProperty("path", out var pProp) ? pProp.GetString() ?? "" : "";
                string title = doc.RootElement.TryGetProperty("title", out var tProp) ? tProp.GetString() ?? "Gaming Highlight" : "Gaming Highlight";
                string ytTitle = doc.RootElement.TryGetProperty("ytTitle", out var ytProp) ? ytProp.GetString() ?? title : title;
                string igCaption = doc.RootElement.TryGetProperty("igCaption", out var igProp) ? igProp.GetString() ?? "" : "";
                string fbCaption = doc.RootElement.TryGetProperty("fbCaption", out var fbProp) ? fbProp.GetString() ?? "" : "";
                string threadsPost = doc.RootElement.TryGetProperty("threadsPost", out var thProp) ? thProp.GetString() ?? "" : "";
                string watchDir = doc.RootElement.TryGetProperty("watchDir", out var wProp) ? wProp.GetString() ?? "" : "";

                if (string.IsNullOrWhiteSpace(watchDir))
                {
                    watchDir = @"G:\My Drive\Antigravity\Projects\youtube channels\output\approved_queue";
                }
                Directory.CreateDirectory(watchDir);

                string safeSlug = new string(ytTitle.Select(ch => char.IsLetterOrDigit(ch) || ch == '-' || ch == '_' ? ch : '-').ToArray());
                while (safeSlug.Contains("--")) safeSlug = safeSlug.Replace("--", "-");
                safeSlug = safeSlug.Trim('-');
                if (string.IsNullOrWhiteSpace(safeSlug)) safeSlug = $"approved-clip-{DateTime.Now:yyyyMMdd-HHmmss}";
                if (safeSlug.Length > 64) safeSlug = safeSlug.Substring(0, 64).Trim('-');

                string queuedVideoPath = "";
                if (!string.IsNullOrWhiteSpace(clipPath) && File.Exists(clipPath))
                {
                    string ext = Path.GetExtension(clipPath);
                    if (string.IsNullOrWhiteSpace(ext)) ext = ".mp4";
                    queuedVideoPath = Path.Combine(watchDir, $"{safeSlug}{ext}");
                    File.Copy(clipPath, queuedVideoPath, overwrite: true);
                }

                string metadataPath = Path.Combine(watchDir, $"{safeSlug}.metadata.json");
                var metaJson = JsonSerializer.Serialize(new
                {
                    approved = true,
                    approvedAt = DateTime.Now.ToString("o"),
                    channelHandle = "@chaseham00",
                    title,
                    ytTitle,
                    igCaption,
                    fbCaption,
                    threadsPost,
                    sourcePath = clipPath,
                    queuedVideoPath,
                    markers = Array.Empty<object>()
                }, new JsonSerializerOptions { WriteIndented = true });
                await File.WriteAllTextAsync(metadataPath, metaJson, Encoding.UTF8).ConfigureAwait(false);

                await WriteJsonAsync(res, new
                {
                    ok = true,
                    approved = true,
                    watchDir,
                    queuedVideoPath,
                    metadataPath,
                    fileName = Path.GetFileName(string.IsNullOrEmpty(queuedVideoPath) ? metadataPath : queuedVideoPath)
                });
                return;
            }

            if (path == "/api/projects/list" && req.HttpMethod == "GET")
            {
                string projectsRoot = @"G:\My Drive\Antigravity\Projects";
                if (!Directory.Exists(projectsRoot))
                {
                    await WriteJsonAsync(res, new { root = projectsRoot, count = 0, projects = Array.Empty<object>() });
                    return;
                }

                string[] runnableExts = { ".ps1", ".py", ".bat", ".cmd", ".html" };
                var list = new System.Collections.Generic.List<object>();
                foreach (var dir in Directory.EnumerateDirectories(projectsRoot))
                {
                    var di = new DirectoryInfo(dir);
                    if (di.Name.StartsWith(".")) continue;
                    try
                    {
                        var files = di.GetFiles();
                        var scripts = files
                            .Where(f => runnableExts.Contains(f.Extension.ToLowerInvariant()))
                            .OrderBy(f => f.Name)
                            .Take(12)
                            .Select(f => new
                            {
                                name = f.Name,
                                ext = f.Extension.ToLowerInvariant()
                            })
                            .ToList();
                        bool hasReadme = files.Any(f => f.Name.Equals("README.md", StringComparison.OrdinalIgnoreCase));
                        list.Add(new
                        {
                            name = di.Name,
                            fullPath = di.FullName,
                            modifiedAt = di.LastWriteTime.ToString("MMM d"),
                            sortTicks = di.LastWriteTimeUtc.Ticks,
                            hasReadme,
                            totalFiles = files.Length,
                            scripts
                        });
                    }
                    catch
                    {
                        // skip inaccessible directory
                    }
                }

                var ordered = list
                    .OrderByDescending(x => (long)x.GetType().GetProperty("sortTicks")!.GetValue(x)!)
                    .ToList();
                await WriteJsonAsync(res, new { root = projectsRoot, count = ordered.Count, projects = ordered });
                return;
            }

            if (path == "/api/projects/inspect" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string projectName = doc.RootElement.TryGetProperty("projectName", out var pn) ? pn.GetString() ?? "" : "";
                string fileName = doc.RootElement.TryGetProperty("fileName", out var fn) ? fn.GetString() ?? "" : "";

                string projectsRoot = Path.GetFullPath(@"G:\My Drive\Antigravity\Projects");
                string targetDir = Path.GetFullPath(Path.Combine(projectsRoot, projectName));
                if (!targetDir.StartsWith(projectsRoot, StringComparison.OrdinalIgnoreCase) || !Directory.Exists(targetDir))
                {
                    res.StatusCode = 404;
                    await WriteJsonAsync(res, new { error = "Project folder not found." });
                    return;
                }

                var entries = Directory.EnumerateFileSystemEntries(targetDir)
                    .Select(p => Path.GetFileName(p))
                    .Where(n => !string.IsNullOrWhiteSpace(n) && !n.StartsWith("."))
                    .OrderBy(n => n)
                    .Take(35)
                    .ToList();

                string chosenFile = "";
                string preview = "";
                if (!string.IsNullOrWhiteSpace(fileName))
                {
                    string candidate = Path.GetFullPath(Path.Combine(targetDir, fileName));
                    if (candidate.StartsWith(targetDir, StringComparison.OrdinalIgnoreCase) && File.Exists(candidate))
                    {
                        chosenFile = Path.GetFileName(candidate);
                        string raw = await File.ReadAllTextAsync(candidate).ConfigureAwait(false);
                        preview = raw.Length > 3500 ? raw.Substring(0, 3500) + "\n...[truncated]" : raw;
                    }
                }
                else
                {
                    string readme = Directory.EnumerateFiles(targetDir)
                        .FirstOrDefault(f => Path.GetFileName(f).Equals("README.md", StringComparison.OrdinalIgnoreCase)
                                          || Path.GetExtension(f).Equals(".md", StringComparison.OrdinalIgnoreCase)) ?? "";
                    if (!string.IsNullOrEmpty(readme))
                    {
                        chosenFile = Path.GetFileName(readme);
                        string raw = await File.ReadAllTextAsync(readme).ConfigureAwait(false);
                        preview = raw.Length > 3500 ? raw.Substring(0, 3500) + "\n...[truncated]" : raw;
                    }
                }

                await WriteJsonAsync(res, new { ok = true, projectName, fileName = chosenFile, preview, files = entries });
                return;
            }

            if (path == "/api/projects/run" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                bool approved = doc.RootElement.TryGetProperty("approved", out var aProp) && aProp.GetBoolean();
                if (!approved)
                {
                    res.StatusCode = 400;
                    await WriteJsonAsync(res, new { error = "Blocked: explicit user approval required before running project scripts." });
                    return;
                }

                string projectName = doc.RootElement.TryGetProperty("projectName", out var pn) ? pn.GetString() ?? "" : "";
                string scriptName = doc.RootElement.TryGetProperty("scriptName", out var sn) ? sn.GetString() ?? "" : "";
                string action = doc.RootElement.TryGetProperty("action", out var ac) ? ac.GetString() ?? "run" : "run";

                string projectsRoot = Path.GetFullPath(@"G:\My Drive\Antigravity\Projects");
                string targetDir = Path.GetFullPath(Path.Combine(projectsRoot, projectName));
                if (!targetDir.StartsWith(projectsRoot, StringComparison.OrdinalIgnoreCase) || !Directory.Exists(targetDir))
                {
                    res.StatusCode = 404;
                    await WriteJsonAsync(res, new { error = "Project folder not found." });
                    return;
                }

                if (action == "open-folder")
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo("explorer.exe", $"\"{targetDir}\"") { UseShellExecute = true });
                    await WriteJsonAsync(res, new { ok = true, output = $"Opened folder: {projectName}" });
                    return;
                }

                string targetFile = Path.GetFullPath(Path.Combine(targetDir, scriptName));
                if (!targetFile.StartsWith(targetDir, StringComparison.OrdinalIgnoreCase) || !File.Exists(targetFile))
                {
                    res.StatusCode = 404;
                    await WriteJsonAsync(res, new { error = "Script file not found inside project." });
                    return;
                }

                string ext = Path.GetExtension(targetFile).ToLowerInvariant();
                if (action == "open-html" || ext == ".html")
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(targetFile) { UseShellExecute = true });
                    await WriteJsonAsync(res, new { ok = true, output = $"Opened {scriptName} in browser." });
                    return;
                }

                bool detached = scriptName.StartsWith("Start-", StringComparison.OrdinalIgnoreCase);
                string exe = ext switch
                {
                    ".ps1" => "powershell.exe",
                    ".py" => "python",
                    _ => "cmd.exe"
                };
                string args = ext switch
                {
                    ".ps1" => $"-NoProfile -ExecutionPolicy Bypass -File \"{targetFile}\"",
                    ".py" => $"\"{targetFile}\"",
                    _ => $"/c \"{targetFile}\""
                };

                if (detached)
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo
                    {
                        FileName = exe,
                        Arguments = args,
                        WorkingDirectory = targetDir,
                        UseShellExecute = true
                    });
                    await WriteJsonAsync(res, new { ok = true, launchedDetached = true, output = $"Launched {scriptName} in its own window." });
                    return;
                }

                var psi = new System.Diagnostics.ProcessStartInfo
                {
                    FileName = exe,
                    Arguments = args,
                    WorkingDirectory = targetDir,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true
                };
                using var proc = System.Diagnostics.Process.Start(psi);
                if (proc == null)
                {
                    res.StatusCode = 500;
                    await WriteJsonAsync(res, new { error = "Failed to start script process." });
                    return;
                }
                var outTask = proc.StandardOutput.ReadToEndAsync();
                var errTask = proc.StandardError.ReadToEndAsync();
                using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(15));
                try
                {
                    await proc.WaitForExitAsync(timeoutCts.Token).ConfigureAwait(false);
                }
                catch (OperationCanceledException)
                {
                    await WriteJsonAsync(res, new { ok = true, launchedDetached = true, output = $"Running {scriptName} in background (>15s)." });
                    return;
                }
                string combined = (await outTask.ConfigureAwait(false) + "\n" + await errTask.ConfigureAwait(false)).Trim();
                if (combined.Length > 2500) combined = combined.Substring(0, 2500) + "\n...[truncated]";
                await WriteJsonAsync(res, new { ok = proc.ExitCode == 0, exitCode = proc.ExitCode, output = string.IsNullOrEmpty(combined) ? $"Finished with exit code {proc.ExitCode}." : combined });
                return;
            }

            if (path == "/api/mesh/heartbeat" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string deviceId = doc.RootElement.TryGetProperty("deviceId", out var idP) ? idP.GetString() ?? "unknown" : "unknown";
                string deviceName = doc.RootElement.TryGetProperty("deviceName", out var nmP) ? nmP.GetString() ?? deviceId : deviceId;
                string role = doc.RootElement.TryGetProperty("role", out var rP) ? rP.GetString() ?? "fold" : "fold";
                string posture = doc.RootElement.TryGetProperty("posture", out var pP) ? pP.GetString() ?? "" : "";
                string mode = doc.RootElement.TryGetProperty("mode", out var mP) ? mP.GetString() ?? "desk" : "desk";
                int? battery = doc.RootElement.TryGetProperty("battery", out var bP) && bP.ValueKind == JsonValueKind.Number ? bP.GetInt32() : null;

                object[] activeDevices;
                object[] myBeams;
                string memCopy;
                lock (_meshLock)
                {
                    var nowUtc = DateTime.UtcNow;
                    _meshDevices[deviceId] = new MeshDeviceInfo
                    {
                        DeviceId = deviceId,
                        DeviceName = deviceName,
                        Role = role,
                        Battery = battery,
                        Posture = posture,
                        Mode = mode,
                        LastSeenUtc = nowUtc
                    };
                    // Always include local PC node as online
                    _meshDevices["windows-pc"] = new MeshDeviceInfo
                    {
                        DeviceId = "windows-pc",
                        DeviceName = Environment.MachineName,
                        Role = "pc",
                        Mode = "host",
                        LastSeenUtc = nowUtc
                    };

                    activeDevices = _meshDevices.Values
                        .Where(d => (nowUtc - d.LastSeenUtc).TotalSeconds <= 90)
                        .OrderBy(d => d.DeviceName)
                        .Select(d => (object)new
                        {
                            deviceId = d.DeviceId,
                            deviceName = d.DeviceName,
                            role = d.Role,
                            battery = d.Battery,
                            posture = d.Posture,
                            mode = d.Mode
                        })
                        .ToArray();

                    // Deliver pending beams targeting this device (or 'all' from another device)
                    var matching = _meshBeams
                        .Where(b => (nowUtc - b.CreatedUtc).TotalSeconds <= 120 &&
                                    !b.From.Equals(deviceName, StringComparison.OrdinalIgnoreCase) &&
                                    (b.To.Equals(deviceId, StringComparison.OrdinalIgnoreCase) ||
                                     b.To.Equals(deviceName, StringComparison.OrdinalIgnoreCase) ||
                                     b.To.Equals(role, StringComparison.OrdinalIgnoreCase) ||
                                     b.To.Equals("all", StringComparison.OrdinalIgnoreCase)))
                        .ToList();

                    myBeams = matching.Select(b => (object)new
                    {
                        id = b.Id,
                        from = b.From,
                        to = b.To,
                        kind = b.Kind,
                        payload = b.Payload
                    }).ToArray();

                    foreach (var delivered in matching.Where(b => !b.To.Equals("all", StringComparison.OrdinalIgnoreCase)))
                    {
                        _meshBeams.Remove(delivered);
                    }
                    _meshBeams.RemoveAll(b => (nowUtc - b.CreatedUtc).TotalSeconds > 120);
                    memCopy = _sharedMemory;
                }

                await WriteJsonAsync(res, new { ok = true, devices = activeDevices, sharedMemory = memCopy, beams = myBeams });
                return;
            }

            if (path == "/api/mesh/memory" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string memory = doc.RootElement.TryGetProperty("memory", out var mP) ? mP.GetString() ?? "" : "";
                lock (_meshLock)
                {
                    _sharedMemory = memory;
                }
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(_meshMemoryPath)!);
                    await File.WriteAllTextAsync(_meshMemoryPath, memory, Encoding.UTF8).ConfigureAwait(false);
                }
                catch { }
                await WriteJsonAsync(res, new { ok = true, sharedMemory = memory });
                return;
            }

            if (path == "/api/mesh/beam" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string from = doc.RootElement.TryGetProperty("from", out var fP) ? fP.GetString() ?? "Device" : "Device";
                string to = doc.RootElement.TryGetProperty("to", out var tP) ? tP.GetString() ?? "all" : "all";
                string kind = doc.RootElement.TryGetProperty("kind", out var kP) ? kP.GetString() ?? "toast" : "toast";
                string payload = doc.RootElement.TryGetProperty("payload", out var pP) ? pP.GetString() ?? "" : "";

                if (to.Equals("pc", StringComparison.OrdinalIgnoreCase) && kind == "url" &&
                    (payload.StartsWith("http://", StringComparison.OrdinalIgnoreCase) || payload.StartsWith("https://", StringComparison.OrdinalIgnoreCase)))
                {
                    try
                    {
                        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(payload) { UseShellExecute = true });
                    }
                    catch { }
                }

                lock (_meshLock)
                {
                    _meshBeams.Add(new MeshBeamItem
                    {
                        From = from,
                        To = to,
                        Kind = kind,
                        Payload = payload,
                        CreatedUtc = DateTime.UtcNow
                    });
                }
                await WriteJsonAsync(res, new { ok = true, from, to, kind });
                return;
            }

            if (path == "/api/input" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string kind = doc.RootElement.TryGetProperty("kind", out var k) ? k.GetString() ?? "" : "";
                if (kind == "move")
                {
                    int dx = doc.RootElement.TryGetProperty("dx", out var dxp) ? dxp.GetInt32() : 0;
                    int dy = doc.RootElement.TryGetProperty("dy", out var dyp) ? dyp.GetInt32() : 0;
                    if (GetCursorPos(out var pt))
                    {
                        SetCursorPos(pt.X + dx, pt.Y + dy);
                    }
                }
                else if (kind == "click")
                {
                    mouse_event(0x0002, 0, 0, 0, UIntPtr.Zero);
                    mouse_event(0x0004, 0, 0, 0, UIntPtr.Zero);
                }
                else if (kind == "rightclick")
                {
                    mouse_event(0x0008, 0, 0, 0, UIntPtr.Zero);
                    mouse_event(0x0010, 0, 0, 0, UIntPtr.Zero);
                }
                else if (kind == "scroll")
                {
                    int delta = doc.RootElement.TryGetProperty("delta", out var dp) ? dp.GetInt32() : 120;
                    mouse_event(0x0800, 0, 0, (uint)delta, UIntPtr.Zero);
                }
                else if (kind == "type")
                {
                    string text = doc.RootElement.TryGetProperty("text", out var tp) ? tp.GetString() ?? "" : "";
                    if (!string.IsNullOrEmpty(text))
                    {
                        System.Windows.Application.Current?.Dispatcher.Invoke(() =>
                        {
                            try { System.Windows.Forms.SendKeys.SendWait(text); } catch { }
                        });
                    }
                }
                await WriteJsonAsync(res, new { ok = true });
                return;
            }

            if (path == "/api/clipboard" && req.HttpMethod == "GET")
            {
                string clip = ReadWindowsClipboard();
                await WriteJsonAsync(res, new { text = clip });
                return;
            }

            if (path == "/api/clipboard" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string text = doc.RootElement.TryGetProperty("text", out var t) ? t.GetString() ?? "" : "";
                if (!string.IsNullOrEmpty(text))
                {
                    WriteWindowsClipboard(text);
                }
                await WriteJsonAsync(res, new { ok = true });
                return;
            }

            if (path == "/api/notes" && req.HttpMethod == "GET")
            {
                await WriteJsonAsync(res, new { notes = _syncedNotes });
                return;
            }

            if (path == "/api/notes" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string notes = doc.RootElement.TryGetProperty("notes", out var n) ? n.GetString() ?? "" : "";
                _syncedNotes = notes;
                _onNotesUpdated?.Invoke(notes);
                await WriteJsonAsync(res, new { ok = true });
                return;
            }

            if (path == "/api/action" && req.HttpMethod == "POST")
            {
                string body = await ReadBodyAsync(req);
                using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
                string action = doc.RootElement.TryGetProperty("action", out var a) ? a.GetString() ?? "" : "";
                string extra = doc.RootElement.TryGetProperty("extra", out var ex) ? ex.GetString() ?? "" : "";

                if (action == "open-url" && !string.IsNullOrWhiteSpace(extra))
                {
                    System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(extra) { UseShellExecute = true });
                }
                else if (!string.IsNullOrWhiteSpace(action))
                {
                    _shell.ExecuteSystemAction(action);
                }
                await WriteJsonAsync(res, new { ok = true, action });
                return;
            }

            res.StatusCode = 404;
            await WriteJsonAsync(res, new { error = "Not found" });
        }
        catch (Exception ex)
        {
            res.StatusCode = 500;
            await WriteJsonAsync(res, new { error = ex.Message });
        }
    }

    private static string ReadWindowsClipboard()
    {
        string result = string.Empty;
        try
        {
            System.Windows.Application.Current?.Dispatcher.Invoke(() =>
            {
                if (System.Windows.Clipboard.ContainsText())
                {
                    result = System.Windows.Clipboard.GetText();
                }
            });
        }
        catch
        {
            // ignore
        }
        return result;
    }

    private static void WriteWindowsClipboard(string text)
    {
        try
        {
            System.Windows.Application.Current?.Dispatcher.Invoke(() =>
            {
                System.Windows.Clipboard.SetText(text);
            });
        }
        catch
        {
            // ignore
        }
    }

    private static async Task<string> ReadBodyAsync(HttpListenerRequest req)
    {
        using var reader = new StreamReader(req.InputStream, req.ContentEncoding ?? Encoding.UTF8);
        return await reader.ReadToEndAsync().ConfigureAwait(false);
    }

    private static async Task WriteJsonAsync(HttpListenerResponse res, object payload)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload));
        res.ContentType = "application/json; charset=utf-8";
        res.ContentLength64 = bytes.Length;
        await res.OutputStream.WriteAsync(bytes, 0, bytes.Length).ConfigureAwait(false);
        res.Close();
    }

    private static byte[] CapturePrimaryScreenJpeg(int maxWidth)
    {
        var bounds = System.Windows.Forms.Screen.PrimaryScreen?.Bounds ?? new Rectangle(0, 0, 1920, 1080);
        using var full = new Bitmap(bounds.Width, bounds.Height);
        using (var g = Graphics.FromImage(full))
        {
            g.CopyFromScreen(bounds.Left, bounds.Top, 0, 0, bounds.Size);
        }
        int targetW = Math.Min(maxWidth, bounds.Width);
        int targetH = Math.Max(1, (int)Math.Round(bounds.Height * (targetW / (double)bounds.Width)));
        using var scaled = new Bitmap(full, new System.Drawing.Size(targetW, targetH));
        using var ms = new MemoryStream();
        var jpgEncoder = ImageCodecInfo.GetImageDecoders().FirstOrDefault(c => c.FormatID == ImageFormat.Jpeg.Guid);
        if (jpgEncoder != null)
        {
            using var ep = new EncoderParameters(1);
            ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 72L);
            scaled.Save(ms, jpgEncoder, ep);
        }
        else
        {
            scaled.Save(ms, ImageFormat.Jpeg);
        }
        return ms.ToArray();
    }

    private static string DetectLocalIpv4()
    {
        try
        {
            foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (ni.OperationalStatus != OperationalStatus.Up) continue;
                if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
                var ipProps = ni.GetIPProperties();
                var addr = ipProps.UnicastAddresses
                    .FirstOrDefault(u => u.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(u.Address));
                if (addr != null) return addr.Address.ToString();
            }
        }
        catch
        {
            // ignore
        }
        return "127.0.0.1";
    }

    public void Dispose()
    {
        IsRunning = false;
        try { _cts?.Cancel(); } catch { }
        try { _listener?.Stop(); _listener?.Close(); } catch { }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT { public int X; public int Y; }

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern bool SetCursorPos(int x, int y);

    [DllImport("user32.dll")]
    private static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
}
