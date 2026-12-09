using System.Diagnostics;
using System.IO;
using Microsoft.VisualBasic.FileIO;

namespace StrataHost.Services;

public record DesktopItemInfo(
    string Id,
    string Name,
    string Path,
    string Kind,
    string Extension,
    long SizeBytes,
    string ModifiedIso,
    bool IsPublic,
    string? IconUrl
);

public record StartMenuAppInfo(
    string Id,
    string Name,
    string Path,
    string Category,
    string? IconUrl
);

public record QuickFolderInfo(
    string Name,
    string Path,
    string? IconUrl
);

public sealed class WindowsSyncService : IDisposable
{
    private readonly string _userDesktopPath;
    private readonly string _publicDesktopPath;
    private readonly IconCacheService _iconCache;
    private FileSystemWatcher? _watcher;
    private System.Threading.Timer? _debounceTimer;

    public event Action? DesktopChanged;

    public WindowsSyncService(IconCacheService iconCache)
    {
        _iconCache = iconCache;
        _userDesktopPath = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        _publicDesktopPath = Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory);
        StartDesktopWatcher();
    }

    public List<DesktopItemInfo> GetDesktopItems()
    {
        var items = new List<DesktopItemInfo>();
        CollectDirectoryItems(_userDesktopPath, isPublic: false, items);
        if (!string.Equals(_publicDesktopPath, _userDesktopPath, StringComparison.OrdinalIgnoreCase))
        {
            CollectDirectoryItems(_publicDesktopPath, isPublic: true, items);
        }

        return items
            .OrderBy(i => i.Kind == "folder" ? 0 : i.Kind == "shortcut" ? 1 : 2)
            .ThenBy(i => i.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    public List<StartMenuAppInfo> GetStartMenuApps()
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var apps = new List<StartMenuAppInfo>();

        var roots = new[]
        {
            Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
            Environment.GetFolderPath(Environment.SpecialFolder.CommonStartMenu)
        };

        foreach (string root in roots)
        {
            string programsDir = Path.Combine(root, "Programs");
            if (!Directory.Exists(programsDir)) continue;

            IEnumerable<string> files;
            try
            {
                files = Directory.EnumerateFiles(programsDir, "*.*", System.IO.SearchOption.AllDirectories);
            }
            catch
            {
                continue;
            }

            foreach (string file in files)
            {
                string ext = Path.GetExtension(file).ToLowerInvariant();
                if (ext != ".lnk" && ext != ".url") continue;

                string name = Path.GetFileNameWithoutExtension(file);
                if (string.IsNullOrWhiteSpace(name)) continue;
                if (name.Contains("uninstall", StringComparison.OrdinalIgnoreCase) ||
                    name.Contains("readme", StringComparison.OrdinalIgnoreCase) ||
                    name.Contains("help", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                if (!seen.Add(name)) continue;

                string parentFolder = Path.GetFileName(Path.GetDirectoryName(file) ?? "");
                string category = string.Equals(parentFolder, "Programs", StringComparison.OrdinalIgnoreCase)
                    ? "Applications"
                    : parentFolder;

                apps.Add(new StartMenuAppInfo(
                    Id: file,
                    Name: name,
                    Path: file,
                    Category: category,
                    IconUrl: _iconCache.GetIconUrl(file)
                ));
            }
        }

        return apps.OrderBy(a => a.Name, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public List<QuickFolderInfo> GetQuickFolders()
    {
        var userProfile = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        var folders = new List<(string Name, string Path)>
        {
            ("Desktop", _userDesktopPath),
            ("Downloads", Path.Combine(userProfile, "Downloads")),
            ("Documents", Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)),
            ("Pictures", Environment.GetFolderPath(Environment.SpecialFolder.MyPictures)),
            ("Home", userProfile)
        };

        return folders
            .Where(f => !string.IsNullOrWhiteSpace(f.Path) && Directory.Exists(f.Path))
            .Select(f => new QuickFolderInfo(f.Name, f.Path, _iconCache.GetIconUrl(f.Path)))
            .ToList();
    }

    public void OpenPath(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return;

        string ext = Path.GetExtension(path).ToLowerInvariant();
        string? workDir = File.Exists(path) ? Path.GetDirectoryName(path) : null;

        if (ext == ".ps1")
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = $"-NoProfile -ExecutionPolicy Bypass -File \"{path}\"",
                WorkingDirectory = workDir ?? Environment.CurrentDirectory,
                UseShellExecute = true
            });
            return;
        }

        Process.Start(new ProcessStartInfo(path)
        {
            WorkingDirectory = workDir ?? Environment.CurrentDirectory,
            UseShellExecute = true
        });
    }

    public void RevealInExplorer(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return;
        Process.Start(new ProcessStartInfo("explorer.exe", $"/select,\"{path}\"") { UseShellExecute = true });
    }

    public string CreateDesktopFolder(string name)
    {
        string safeName = string.IsNullOrWhiteSpace(name) ? "New Folder" : name.Trim();
        foreach (char invalid in Path.GetInvalidFileNameChars())
        {
            safeName = safeName.Replace(invalid, '_');
        }

        string candidate = Path.Combine(_userDesktopPath, safeName);
        int suffix = 2;
        while (Directory.Exists(candidate) || File.Exists(candidate))
        {
            candidate = Path.Combine(_userDesktopPath, $"{safeName} ({suffix++})");
        }

        Directory.CreateDirectory(candidate);
        return candidate;
    }

    public void DeleteToRecycleBin(string path)
    {
        if (string.IsNullOrWhiteSpace(path)) return;
        if (Directory.Exists(path))
        {
            FileSystem.DeleteDirectory(path, UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin);
        }
        else if (File.Exists(path))
        {
            FileSystem.DeleteFile(path, UIOption.OnlyErrorDialogs, RecycleOption.SendToRecycleBin);
        }
    }

    private void CollectDirectoryItems(string dirPath, bool isPublic, List<DesktopItemInfo> target)
    {
        if (string.IsNullOrWhiteSpace(dirPath) || !Directory.Exists(dirPath)) return;

        try
        {
            foreach (string dir in Directory.EnumerateDirectories(dirPath))
            {
                var info = new DirectoryInfo(dir);
                if ((info.Attributes & FileAttributes.Hidden) != 0) continue;

                target.Add(new DesktopItemInfo(
                    Id: info.FullName,
                    Name: info.Name,
                    Path: info.FullName,
                    Kind: "folder",
                    Extension: "",
                    SizeBytes: 0,
                    ModifiedIso: info.LastWriteTimeUtc.ToString("o"),
                    IsPublic: isPublic,
                    IconUrl: _iconCache.GetIconUrl(info.FullName)
                ));
            }

            foreach (string file in Directory.EnumerateFiles(dirPath))
            {
                var info = new FileInfo(file);
                if ((info.Attributes & FileAttributes.Hidden) != 0) continue;
                if (string.Equals(info.Name, "desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;

                string ext = info.Extension.ToLowerInvariant();
                bool isShortcut = ext == ".lnk" || ext == ".url";
                string displayName = isShortcut ? Path.GetFileNameWithoutExtension(info.Name) : info.Name;

                target.Add(new DesktopItemInfo(
                    Id: info.FullName,
                    Name: displayName,
                    Path: info.FullName,
                    Kind: isShortcut ? "shortcut" : "file",
                    Extension: ext,
                    SizeBytes: info.Length,
                    ModifiedIso: info.LastWriteTimeUtc.ToString("o"),
                    IsPublic: isPublic,
                    IconUrl: _iconCache.GetIconUrl(info.FullName)
                ));
            }
        }
        catch
        {
            // Ignore unreadable directories.
        }
    }

    private void StartDesktopWatcher()
    {
        if (!Directory.Exists(_userDesktopPath)) return;

        _watcher = new FileSystemWatcher(_userDesktopPath)
        {
            IncludeSubdirectories = false,
            EnableRaisingEvents = true,
            NotifyFilter = NotifyFilters.FileName | NotifyFilters.DirectoryName | NotifyFilters.LastWrite
        };

        void ScheduleNotify(object sender, FileSystemEventArgs e)
        {
            _debounceTimer?.Dispose();
            _debounceTimer = new System.Threading.Timer(_ => DesktopChanged?.Invoke(), null, 250, Timeout.Infinite);
        }

        _watcher.Created += ScheduleNotify;
        _watcher.Deleted += ScheduleNotify;
        _watcher.Renamed += (s, e) => ScheduleNotify(s, e);
        _watcher.Changed += ScheduleNotify;
    }

    public void Dispose()
    {
        _debounceTimer?.Dispose();
        _watcher?.Dispose();
    }
}
