$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

Write-Host '[1/4] Building shared React Workbench UI...'
$LocalRoot = Join-Path $env:LOCALAPPDATA 'StrataDesktop'
$UiBuildDir = Join-Path $LocalRoot 'build\ui'
New-Item -ItemType Directory -Force -Path $UiBuildDir | Out-Null

& robocopy (Join-Path $ScriptDir 'ui') $UiBuildDir /MIR /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "UI sync failed ($LASTEXITCODE)" }

Set-Location -Path $UiBuildDir
& npm run build
if ($LASTEXITCODE -ne 0) { throw 'UI build failed.' }

Write-Host '[2/4] Packaging UI and 5 tabletop surfaces into Android assets...'
$AndroidUiAssets = Join-Path $ScriptDir 'mobile\app\src\main\assets\ui'
$AndroidSurfaceAssets = Join-Path $ScriptDir 'mobile\app\src\main\assets\surfaces'
New-Item -ItemType Directory -Force -Path $AndroidUiAssets, $AndroidSurfaceAssets | Out-Null

& robocopy (Join-Path $UiBuildDir 'dist') $AndroidUiAssets /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying Android UI assets failed ($LASTEXITCODE)" }

Copy-Item -Force (Join-Path $ScriptDir 'host\Assets\*-desk.jpg') $AndroidSurfaceAssets

Write-Host '[3/4] Compiling StrataFold Android APK via Gradle...'
Set-Location -Path (Join-Path $ScriptDir 'mobile')
& .\gradlew.bat assembleDebug
if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleDebug failed.' }

$BuiltApk = Join-Path $env:LOCALAPPDATA 'StrataFoldGradleBuild\app\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $BuiltApk)) {
    $BuiltApk = Join-Path $ScriptDir 'mobile\app\build\outputs\apk\debug\app-debug.apk'
}

$OutApk = Join-Path $ScriptDir 'StrataFold-ZFold6.apk'
Copy-Item -Force $BuiltApk $OutApk
Write-Host "[4/4] APK ready: $OutApk"

$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCmd) {
    $devices = & adb devices | Select-String '\tdevice$'
    if ($devices) {
        Write-Host 'Z Fold 6 / Android device detected via ADB. Installing...'
        & adb install -r $OutApk
    } else {
        Write-Host 'No ADB device currently connected. Connect your Z Fold 6 via USB or copy StrataFold-ZFold6.apk to install.'
    }
}
