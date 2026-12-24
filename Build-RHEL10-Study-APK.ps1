$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$ProjectsRoot = Split-Path -Parent $ScriptDir
$QuestsSource = Join-Path $ProjectsRoot 'rhcsa-rhel10-3d-studio\data\rhel10_quests.js'
$AppSrcRoot = Join-Path $ScriptDir 'rhel10-study-apk'
$LocalBuildDir = Join-Path $env:LOCALAPPDATA 'RHEL10StudyBuild\android'
$AndroidAppMain = Join-Path $LocalBuildDir 'app\src\main'
$AndroidUiAssets = Join-Path $AndroidAppMain 'assets\ui'

Write-Host '[1/4] Staging RHEL 10 Study Android project on local NTFS cache...'
New-Item -ItemType Directory -Force -Path $LocalBuildDir, $AndroidAppMain, $AndroidUiAssets | Out-Null

& robocopy (Join-Path $AppSrcRoot 'android') $LocalBuildDir /MIR /XD .gradle build app\build /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Android sync failed ($LASTEXITCODE)" }

# Copy Gradle wrapper from workspace mobile/
$WrapperSrc = Join-Path $ScriptDir 'mobile'
foreach ($item in @('gradle', 'gradlew', 'gradlew.bat')) {
    $srcPath = Join-Path $WrapperSrc $item
    $dstPath = Join-Path $LocalBuildDir $item
    if (Test-Path $srcPath) {
        Copy-Item -Recurse -Force $srcPath $dstPath
    }
}

Write-Host '[2/4] Bundling offline RHEL 10 web app & 30-quest curriculum...'
& robocopy (Join-Path $AppSrcRoot 'web') $AndroidUiAssets /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying web assets failed ($LASTEXITCODE)" }

if (Test-Path $QuestsSource) {
    Copy-Item -Force $QuestsSource (Join-Path $AndroidUiAssets 'rhel10_quests.js')
} else {
    throw "Missing RHEL 10 quests source: $QuestsSource"
}

Write-Host '[3/4] Compiling RHEL10-EX200-Study.apk via Gradle...'
Set-Location -Path $LocalBuildDir
& .\gradlew.bat assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleDebug failed.' }

$BuiltApk = Join-Path $LocalBuildDir 'app\build\outputs\apk\debug\app-debug.apk'
$OutApk = Join-Path $ScriptDir 'RHEL10-EX200-Study.apk'
Copy-Item -Force $BuiltApk $OutApk
Write-Host "[4/4] Standalone APK ready: $OutApk"

$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($null -ne $adbCmd) {
    $devices = @(& adb devices | Select-String '\tdevice$')
    if ($devices.Count -gt 0) {
        Write-Host 'Android device detected via ADB. Installing RHEL10-EX200-Study.apk...'
        & adb install -r $OutApk
    } else {
        Write-Host 'No ADB device connected. Transfer RHEL10-EX200-Study.apk to your Z Fold 6 to install.'
    }
}
