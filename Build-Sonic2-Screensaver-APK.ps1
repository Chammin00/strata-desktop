$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$AppSrcRoot = Join-Path $ScriptDir 'sonic2-screensaver-apk'
$LocalBuildDir = Join-Path $env:LOCALAPPDATA 'Sonic2SaverBuild\android'
$AndroidAppMain = Join-Path $LocalBuildDir 'app\src\main'
$AndroidUiAssets = Join-Path $AndroidAppMain 'assets\ui'

Write-Host '[1/4] Staging Sonic 2 Motion Screensaver project on local NTFS cache...'
New-Item -ItemType Directory -Force -Path $LocalBuildDir, $AndroidAppMain, $AndroidUiAssets | Out-Null

& robocopy (Join-Path $AppSrcRoot 'android') $LocalBuildDir /MIR /XD .gradle build app\build /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Android sync failed ($LASTEXITCODE)" }

$WrapperSrc = Join-Path $ScriptDir 'mobile'
foreach ($item in @('gradle', 'gradlew', 'gradlew.bat')) {
    $srcPath = Join-Path $WrapperSrc $item
    $dstPath = Join-Path $LocalBuildDir $item
    if (Test-Path $srcPath) {
        Copy-Item -Recurse -Force $srcPath $dstPath
    }
}

Write-Host '[2/4] Bundling 11-zone 60FPS Sonic 2 Canvas engine...'
& robocopy (Join-Path $AppSrcRoot 'web') $AndroidUiAssets /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying web assets failed ($LASTEXITCODE)" }

Write-Host '[3/4] Compiling Sonic2-Zones-Screensaver.apk via Gradle...'
Set-Location -Path $LocalBuildDir
& .\gradlew.bat assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleDebug failed.' }

$BuiltApk = Join-Path $LocalBuildDir 'app\build\outputs\apk\debug\app-debug.apk'
$OutApk = Join-Path $ScriptDir 'Sonic2-Zones-Screensaver.apk'
Copy-Item -Force $BuiltApk $OutApk
Write-Host "[4/4] Standalone APK ready: $OutApk"

$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($null -ne $adbCmd) {
    $devices = @(& adb devices | Select-String '\tdevice$')
    if ($devices.Count -gt 0) {
        Write-Host 'Android device detected via ADB. Installing Sonic2-Zones-Screensaver.apk...'
        & adb install -r $OutApk
    } else {
        Write-Host 'No ADB device connected. Transfer Sonic2-Zones-Screensaver.apk to your Z Fold 6 to install.'
    }
}
