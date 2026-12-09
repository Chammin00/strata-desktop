$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

Add-Type -AssemblyName System.Windows.Forms

$UiDir = Join-Path $env:LOCALAPPDATA 'StrataDesktop\app\ui'
if (-not (Test-Path (Join-Path $UiDir 'index.html'))) {
    & (Join-Path $ScriptDir 'Update-Strata-UI.ps1')
}

$Port = 4179
$HealthUrl = "http://127.0.0.1:$Port/api/health"
$WorkspaceUrl = "http://127.0.0.1:$Port/?mode=workspace"

$serverRunning = $false
try {
    $resp = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 2
    if ($resp.StatusCode -eq 200) { $serverRunning = $true }
}
catch {
    $serverRunning = $false
}

if (-not $serverRunning) {
    $serverScript = Join-Path $ScriptDir 'Ultrawide-Server.mjs'
    Start-Process -FilePath 'node.exe' -ArgumentList "`"$serverScript`"" -WindowStyle Hidden
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Milliseconds 150
        try {
            $resp = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 1
            if ($resp.StatusCode -eq 200) {
                $serverRunning = $true
                break
            }
        }
        catch {
            # Wait for server startup
        }
    }
}

$widest = [System.Windows.Forms.Screen]::AllScreens |
    Sort-Object { $_.Bounds.Width } -Descending |
    Select-Object -First 1

$wa = $widest.WorkingArea
$edgeCandidates = @(
    "$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$edgeExe = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edgeExe) {
    throw 'Microsoft Edge (msedge.exe) was not found.'
}

$profileDir = Join-Path $env:LOCALAPPDATA 'StrataDesktop\WorkspaceEdgeProfile'
New-Item -ItemType Directory -Force -Path $profileDir | Out-Null

$edgeArgs = @(
    "--app=$WorkspaceUrl",
    "--user-data-dir=$profileDir",
    "--window-position=$($wa.X),$($wa.Y)",
    "--window-size=$($wa.Width),$($wa.Height)"
)

Start-Process -FilePath $edgeExe -ArgumentList $edgeArgs
Write-Host "Launched Strata Ultrawide Workspace on $($widest.DeviceName) ($($wa.Width)x$($wa.Height))"
