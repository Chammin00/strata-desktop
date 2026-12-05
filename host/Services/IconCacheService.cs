using System.Collections.Concurrent;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

namespace StrataHost.Services;

public sealed class IconCacheService
{
    private const uint SHGFI_ICON = 0x000000100;
    private const uint SHGFI_LARGEICON = 0x000000000;
    private const uint SHGFI_USEFILEATTRIBUTES = 0x000000010;
    private const uint FILE_ATTRIBUTE_DIRECTORY = 0x00000010;
    private const uint FILE_ATTRIBUTE_NORMAL = 0x00000080;

    private readonly string _iconsDir;
    private readonly string _assetsHost;
    private readonly ConcurrentDictionary<string, string?> _memoryCache = new(StringComparer.OrdinalIgnoreCase);

    public IconCacheService(string assetsDir, string assetsHost)
    {
        _iconsDir = Path.Combine(assetsDir, "icons");
        _assetsHost = assetsHost;
        Directory.CreateDirectory(_iconsDir);
    }

    public string? GetIconUrl(string filePath)
    {
        if (string.IsNullOrWhiteSpace(filePath)) return null;

        return _memoryCache.GetOrAdd(filePath, path =>
        {
            try
            {
                string hash = ComputeShortHash(path);
                string pngPath = Path.Combine(_iconsDir, $"{hash}.png");

                if (!File.Exists(pngPath))
                {
                    if (!ExtractIconToPng(path, pngPath))
                    {
                        return null;
                    }
                }

                return $"https://{_assetsHost}/icons/{hash}.png";
            }
            catch
            {
                return null;
            }
        });
    }

    private static bool ExtractIconToPng(string path, string pngPath)
    {
        bool exists = File.Exists(path) || Directory.Exists(path);
        uint flags = SHGFI_ICON | SHGFI_LARGEICON;
        uint attrs = 0;

        if (!exists)
        {
            flags |= SHGFI_USEFILEATTRIBUTES;
            attrs = string.IsNullOrEmpty(Path.GetExtension(path))
                ? FILE_ATTRIBUTE_DIRECTORY
                : FILE_ATTRIBUTE_NORMAL;
        }

        var shfi = new SHFILEINFO();
        IntPtr result = SHGetFileInfo(path, attrs, ref shfi, (uint)Marshal.SizeOf<SHFILEINFO>(), flags);
        if (result == IntPtr.Zero || shfi.hIcon == IntPtr.Zero)
        {
            return false;
        }

        try
        {
            using var icon = Icon.FromHandle(shfi.hIcon);
            using var bitmap = icon.ToBitmap();
            bitmap.Save(pngPath, ImageFormat.Png);
            return true;
        }
        finally
        {
            DestroyIcon(shfi.hIcon);
        }
    }

    private static string ComputeShortHash(string input)
    {
        byte[] bytes = SHA256.HashData(Encoding.UTF8.GetBytes(input.ToLowerInvariant()));
        return Convert.ToHexString(bytes, 0, 8).ToLowerInvariant();
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct SHFILEINFO
    {
        public IntPtr hIcon;
        public int iIcon;
        public uint dwAttributes;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string szDisplayName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)]
        public string szTypeName;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SHGetFileInfo(
        string pszPath,
        uint dwFileAttributes,
        ref SHFILEINFO psfi,
        uint cbFileInfo,
        uint uFlags);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool DestroyIcon(IntPtr hIcon);
}
