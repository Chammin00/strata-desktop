[CmdletBinding()]
param(
    [ValidateSet('three-col', 'two-thirds', 'center-focus', 'half-split', 'library-ag-web')]
    [string]$Preset = 'three-col'
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

Add-Type -AssemblyName System.Windows.Forms

$widest = [System.Windows.Forms.Screen]::AllScreens |
    Sort-Object { $_.Bounds.Width } -Descending |
    Select-Object -First 1

if ($null -eq $widest) {
    Write-Output '0'
    exit 0
}

$wa = $widest.WorkingArea
$x = $wa.X
$y = $wa.Y
$w = $wa.Width
$h = $wa.Height

$zones = @()
switch ($Preset) {
    'three-col' {
        $colW = [int][Math]::Floor($w / 3)
        $zones = @(
            @{ X = $x; Y = $y; W = $colW; H = $h },
            @{ X = $x + $colW; Y = $y; W = $colW; H = $h },
            @{ X = $x + ($colW * 2); Y = $y; W = $w - ($colW * 2); H = $h }
        )
    }
    'two-thirds' {
        $mainW = [int][Math]::Floor($w * 2 / 3)
        $zones = @(
            @{ X = $x; Y = $y; W = $mainW; H = $h },
            @{ X = $x + $mainW; Y = $y; W = $w - $mainW; H = $h }
        )
    }
    'center-focus' {
        $sideW = [int][Math]::Floor($w / 4)
        $midW = $w - ($sideW * 2)
        $zones = @(
            @{ X = $x + $sideW; Y = $y; W = $midW; H = $h },
            @{ X = $x; Y = $y; W = $sideW; H = $h },
            @{ X = $x + $sideW + $midW; Y = $y; W = $sideW; H = $h }
        )
    }
    'half-split' {
        $halfW = [int][Math]::Floor($w / 2)
        $zones = @(
            @{ X = $x; Y = $y; W = $halfW; H = $h },
            @{ X = $x + $halfW; Y = $y; W = $w - $halfW; H = $h }
        )
    }
    'library-ag-web' {
        $wingW = 1060
        $agW = [int][Math]::Floor(($w - $wingW) * 0.63)
        $webW = $w - $wingW - $agW
        $zones = @(
            @{ X = $x + $wingW; Y = $y; W = $agW; H = $h },
            @{ X = $x + $wingW + $agW; Y = $y; W = $webW; H = $h },
            @{ X = $x; Y = $y; W = $wingW; H = $h }
        )
    }
}

$win32Code = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

public static class UltrawideSnapper
{
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lParam);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int maxCount);
    [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);

    public static List<IntPtr> GetSnapTargets(int maxCount)
    {
        var results = new List<IntPtr>();
        EnumWindows(delegate(IntPtr hWnd, IntPtr lParam)
        {
            if (results.Count >= maxCount) return false;
            if (!IsWindowVisible(hWnd) || IsIconic(hWnd)) return true;
            if (GetWindow(hWnd, 4) != IntPtr.Zero) return true; // skip owned windows
            long exStyle = GetWindowLongPtr(hWnd, -20).ToInt64();
            if ((exStyle & 0x00000080L) != 0) return true; // skip tool windows

            int len = GetWindowTextLength(hWnd);
            if (len <= 0) return true;
            var sb = new StringBuilder(len + 1);
            GetWindowText(hWnd, sb, sb.Capacity);
            string title = sb.ToString();
            if (string.IsNullOrWhiteSpace(title)) return true;
            if (title.IndexOf("Strata Workspace", StringComparison.OrdinalIgnoreCase) >= 0) return true;
            if (title.Equals("Program Manager", StringComparison.OrdinalIgnoreCase)) return true;

            uint pid = 0;
            GetWindowThreadProcessId(hWnd, out pid);
            try
            {
                var proc = Process.GetProcessById((int)pid);
                string pname = proc.ProcessName;
                if (pname.Equals("Strata", StringComparison.OrdinalIgnoreCase) ||
                    pname.Equals("ChamGUI", StringComparison.OrdinalIgnoreCase) ||
                    pname.Equals("TextInputHost", StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }
            catch
            {
                return true;
            }

            results.Add(hWnd);
            return true;
        }, IntPtr.Zero);
        return results;
    }
}
'@

if (-not ('UltrawideSnapper' -as [type])) {
    Add-Type -TypeDefinition $win32Code
}

$targets = [UltrawideSnapper]::GetSnapTargets(@($zones).Count)
$count = 0
for ($i = 0; $i -lt $targets.Count -and $i -lt @($zones).Count; $i++) {
    $z = $zones[$i]
    [void][UltrawideSnapper]::ShowWindow($targets[$i], 9)
    [void][UltrawideSnapper]::MoveWindow($targets[$i], $z.X, $z.Y, $z.W, $z.H, $true)
    $count++
}

Write-Output $count
