$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$WorkspaceRoot = Split-Path -Parent $ScriptDir
$LocalBuildRoot = Join-Path $env:LOCALAPPDATA 'iOS26OSBuild'
$WebBuildDir = Join-Path $LocalBuildRoot 'web'
$AndroidBuildDir = Join-Path $LocalBuildRoot 'android'

Write-Host '[1/4] Building iOS 26 Liquid Glass Web OS bundle on local NTFS cache...'
New-Item -ItemType Directory -Force -Path $WebBuildDir | Out-Null
& robocopy (Join-Path $ScriptDir 'web') $WebBuildDir /MIR /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Web sync failed ($LASTEXITCODE)" }

Set-Location -Path $WebBuildDir
if (-not (Test-Path (Join-Path $WebBuildDir 'node_modules\lucide-react'))) {
    & npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}
& npm run build
if ($LASTEXITCODE -ne 0) { throw 'Web OS build failed.' }

# Sync dist back into ios26-os/web/dist for local preview
$DistOut = Join-Path $ScriptDir 'web\dist'
New-Item -ItemType Directory -Force -Path $DistOut | Out-Null
& robocopy (Join-Path $WebBuildDir 'dist') $DistOut /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying web dist failed ($LASTEXITCODE)" }

Write-Host '[2/4] Staging standalone Android Launcher project (com.ios26.os)...'
$AndroidAppMain = Join-Path $AndroidBuildDir 'app\src\main'
$AndroidUiAssets = Join-Path $AndroidAppMain 'assets\ui'
New-Item -ItemType Directory -Force -Path $AndroidBuildDir, $AndroidAppMain, $AndroidUiAssets | Out-Null

& robocopy (Join-Path $ScriptDir 'android') $AndroidBuildDir /MIR /XD .gradle build app\build /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Android sync failed ($LASTEXITCODE)" }

# Copy Gradle wrapper from workspace mobile/ if not present
$WrapperSrc = Join-Path $WorkspaceRoot 'mobile'
foreach ($item in @('gradle', 'gradlew', 'gradlew.bat')) {
    $srcPath = Join-Path $WrapperSrc $item
    $dstPath = Join-Path $AndroidBuildDir $item
    if ((Test-Path $srcPath) -and (-not (Test-Path $dstPath))) {
        Copy-Item -Recurse -Force $srcPath $dstPath
    }
}

& robocopy (Join-Path $WebBuildDir 'dist') $AndroidUiAssets /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying UI assets into APK failed ($LASTEXITCODE)" }

Write-Host '[3/4] Compiling standalone iOS26-OS.apk via Gradle...'
Set-Location -Path $AndroidBuildDir
& .\gradlew.bat assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleDebug failed.' }

$BuiltApk = Join-Path $AndroidBuildDir 'app\build\outputs\apk\debug\app-debug.apk'
$OutApk = Join-Path $ScriptDir 'iOS26-OS.apk'
Copy-Item -Force $BuiltApk $OutApk
Write-Host "[4/4] Standalone APK ready: $OutApk"

$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($null -ne $adbCmd) {
    $devices = @(& adb devices | Select-String '\tdevice$')
    if ($devices.Count -gt 0) {
        Write-Host 'Android device detected via ADB. Installing iOS26-OS.apk...'
        & adb install -r $OutApk
    } else {
        Write-Host 'No ADB device connected. Transfer iOS26-OS.apk to your phone to install.'
    }
}
