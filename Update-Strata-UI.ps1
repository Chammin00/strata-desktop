$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$LocalRoot = Join-Path $env:LOCALAPPDATA 'StrataDesktop'
$UiBuildDir = Join-Path $LocalRoot 'build\ui'
$UiOutDir = Join-Path $LocalRoot 'app\ui'

New-Item -ItemType Directory -Force -Path $UiBuildDir, $UiOutDir | Out-Null

Write-Host '[1/3] Syncing React UI sources to Strata local build cache...'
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

Write-Host '[2/3] Installing UI packages (if needed) and building production bundle...'
Set-Location -Path $UiBuildDir
if (-not (Test-Path (Join-Path $UiBuildDir 'node_modules\three'))) {
    & npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}
& npm run build
if ($LASTEXITCODE -ne 0) { throw 'UI build failed.' }

Write-Host '[3/3] Deploying UI bundle to Strata (leaving Strata.exe untouched)...'
& robocopy (Join-Path $UiBuildDir 'dist') $UiOutDir /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) {
    throw "Copying UI dist failed with exit code $LASTEXITCODE"
}

Write-Host "UI update complete: $UiOutDir"
Write-Host 'Note: Strata.exe was not modified. Reload Strata (F5 / Ctrl+R inside Strata or restart Strata.exe) to see changes.'
