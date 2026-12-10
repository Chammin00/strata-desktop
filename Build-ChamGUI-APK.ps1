$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

Write-Host '[1/4] Building shared Cham GUI React UI...'
$LocalRoot = Join-Path $env:LOCALAPPDATA 'StrataDesktop'
$UiBuildDir = Join-Path $LocalRoot 'build\ui'
New-Item -ItemType Directory -Force -Path $UiBuildDir | Out-Null

& robocopy (Join-Path $ScriptDir 'ui') $UiBuildDir /MIR /XD node_modules dist /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "UI sync failed ($LASTEXITCODE)" }

Set-Location -Path $UiBuildDir
if ((-not (Test-Path (Join-Path $UiBuildDir 'node_modules\lucide-react'))) -or (-not (Test-Path (Join-Path $UiBuildDir 'node_modules\three')))) {
    & npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}
& npm run build
if ($LASTEXITCODE -ne 0) { throw 'UI build failed.' }

Write-Host '[2/4] Packaging Cham GUI and tabletop surfaces into local NTFS Android build cache...'
$MobileSrcDir = Join-Path $ScriptDir 'mobile'
$MobileBuildDir = Join-Path $LocalRoot 'build\mobile'
$MobileAppMain = Join-Path $MobileBuildDir 'app\src\main'
$AndroidUiAssets = Join-Path $MobileAppMain 'assets\ui'
$AndroidSurfaceAssets = Join-Path $MobileAppMain 'assets\surfaces'
New-Item -ItemType Directory -Force -Path $MobileBuildDir, $MobileAppMain, $AndroidUiAssets, $AndroidSurfaceAssets | Out-Null

foreach ($item in @('gradle', 'gradlew', 'gradlew.bat', 'settings.gradle.kts', 'build.gradle.kts', 'gradle.properties')) {
    $srcPath = Join-Path $MobileSrcDir $item
    if (Test-Path $srcPath) {
        Copy-Item -Recurse -Force $srcPath (Join-Path $MobileBuildDir $item)
    }
}
Copy-Item -Force (Join-Path $MobileSrcDir 'app\build.gradle.kts') (Join-Path $MobileBuildDir 'app\build.gradle.kts')
Copy-Item -Force (Join-Path $MobileSrcDir 'app\src\main\AndroidManifest.xml') (Join-Path $MobileAppMain 'AndroidManifest.xml')
Copy-Item -Recurse -Force (Join-Path $MobileSrcDir 'app\src\main\java') $MobileAppMain
Copy-Item -Recurse -Force (Join-Path $MobileSrcDir 'app\src\main\res') $MobileAppMain

& robocopy (Join-Path $UiBuildDir 'dist') $AndroidUiAssets /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying Android UI assets failed ($LASTEXITCODE)" }

Copy-Item -Force (Join-Path $ScriptDir 'host\Assets\*-desk.jpg') $AndroidSurfaceAssets

$AndroidRemoteAssets = Join-Path $MobileAppMain 'assets\remote'
& robocopy (Join-Path $MobileSrcDir 'app\src\main\assets\remote') $AndroidRemoteAssets /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NC /NS | Out-Null
if ($LASTEXITCODE -ge 8) { throw "Copying Cham Remote assets failed ($LASTEXITCODE)" }

Write-Host '[3/4] Compiling Cham GUI Android APK via Gradle...'
Set-Location -Path $MobileBuildDir
& .\gradlew.bat assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) { throw 'Gradle assembleDebug failed.' }

$BuiltApk = Join-Path $MobileBuildDir 'app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $BuiltApk)) {
    $BuiltApk = Join-Path $env:LOCALAPPDATA 'StrataFoldGradleBuild\app\outputs\apk\debug\app-debug.apk'
}

$OutApk = Join-Path $ScriptDir 'ChamGUI-ZFold6.apk'
Copy-Item -Force $BuiltApk $OutApk
Write-Host "[4/4] APK ready: $OutApk"

$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
if ($adbCmd) {
    $devices = & adb devices | Select-String '\tdevice$'
    if ($devices) {
        Write-Host 'Z Fold 6 / Android device detected via ADB. Installing...'
        & adb install -r $OutApk
    } else {
        Write-Host 'No ADB device currently connected. Copy ChamGUI-ZFold6.apk to your Z Fold 6 to install.'
    }
}
