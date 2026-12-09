$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$LocalRoot = Join-Path $env:LOCALAPPDATA 'ChamGUI'
$UiBuildDir = Join-Path $LocalRoot 'build\ui'
$HostBuildDir = Join-Path $LocalRoot 'build\host'
$AppOutDir = Join-Path $LocalRoot 'app'

New-Item -ItemType Directory -Force -Path $UiBuildDir, $HostBuildDir, $AppOutDir | Out-Null

Write-Host '[1/3] Syncing Cham GUI React sources to local build cache...'
$SourceUi = Join-Path $ScriptDir 'ui'
$robocopyArgs = @(
    $SourceUi, $UiBuildDir,
    '/MIR', '/XD', 'node_modules', 'dist',
    '/NFL', '/NDL', '/NJH', '/NJS', '/NC', '/NS'
)
& robocopy @robocopyArgs | Out-Null
if ($LASTEXITCODE -ge 8) {
    throw "Robocopy failed with exit code $LASTEXITCODE"
}

Write-Host '[2/3] Installing UI packages and building production bundle...'
Set-Location -Path $UiBuildDir
if (-not (Test-Path (Join-Path $UiBuildDir 'node_modules\lucide-react'))) {
    & npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}
& npm run build
if ($LASTEXITCODE -ne 0) { throw 'UI build failed.' }

$UiOutDir = Join-Path $AppOutDir 'ui'
New-Item -ItemType Directory -Force -Path $UiOutDir | Out-Null
& robocopy (Join-Path $UiBuildDir 'dist') $UiOutDir /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) {
    throw "Copying UI dist failed with exit code $LASTEXITCODE"
}

Write-Host '[3/3] Building .NET 10 Cham GUI Desktop host...'
$SourceHost = Join-Path $ScriptDir 'host'
& robocopy $SourceHost $HostBuildDir /MIR /XD bin obj /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) {
    throw "Syncing host sources failed with exit code $LASTEXITCODE"
}

Set-Location -Path $HostBuildDir
& dotnet build -c Release -o $AppOutDir
if ($LASTEXITCODE -ne 0) { throw 'dotnet build failed.' }

Write-Host "Build complete: $(Join-Path $AppOutDir 'ChamGUI.exe')"
