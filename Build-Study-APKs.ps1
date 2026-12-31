<#
.SYNOPSIS
    Builds, hardens for mobile/Z Fold 6 IME & responsive layout, signs, verifies,
    and publishes all 8 learning APKs to Google Drive (G:\My Drive\APKs).
.DESCRIPTION
    Compiles all 8 standalone training APKs inside local NTFS (%LOCALAPPDATA%\StudyApkBuilds)
    so no Gradle intermediates touch Google Drive, injects the shared mobile/Z Fold 6
    keyboard & responsive compatibility layer into every HTML page, upgrades native Android
    WebView IME handling (Android 15 WindowInsets + showSoftInput bridge), verifies every APK
    signature with apksigner, and publishes the verified APKs directly to G:\My Drive\APKs.
#>
[CmdletBinding()]
param(
    [switch]$SkipGoogleDriveSync
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$ProjectsRoot = Split-Path -Parent $ScriptDir
$DriveApkDir = 'G:\My Drive\APKs'
$LegacyDriveApkDir = Join-Path $ProjectsRoot 'ZFold6-APKs-Download'
$TemplateAndroid = Join-Path $ScriptDir 'rhel10-study-apk\android'
$CompatSrcDir = Join-Path $ScriptDir 'rhel10-study-apk\mobile-compat'
$WrapperSrc = Join-Path $ScriptDir 'mobile'
$LocalBuildRoot = Join-Path $env:LOCALAPPDATA 'StudyApkBuilds'
$StageOutDir = Join-Path $LocalBuildRoot '_staged_apks'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$SdkRoot = if ($null -ne $env:ANDROID_HOME -and $env:ANDROID_HOME -ne '') {
    $env:ANDROID_HOME
} else {
    Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
$env:ANDROID_HOME = $SdkRoot

$ApkSigner = Get-ChildItem -Path (Join-Path $SdkRoot 'build-tools') -Recurse -Filter 'apksigner.bat' -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending |
    Select-Object -First 1 -ExpandProperty FullName

$Aapt2 = Get-ChildItem -Path (Join-Path $SdkRoot 'build-tools') -Recurse -Filter 'aapt2.exe' -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending |
    Select-Object -First 1 -ExpandProperty FullName

New-Item -ItemType Directory -Force -Path $LocalBuildRoot, $StageOutDir, $DriveApkDir, $LegacyDriveApkDir | Out-Null

function Install-MobileCompatIntoAssets {
    param(
        [Parameter(Mandatory)][string]$AssetsRoot,
        [switch]$SkipCliBar
    )

    $cssSrc = Join-Path $CompatSrcDir 'mobile-fold-compat.css'
    $jsSrc = Join-Path $CompatSrcDir 'mobile-fold-compat.js'
    $flagCssSrc = Join-Path $CompatSrcDir 'flagship-study-suite.css'
    $flagJsSrc = Join-Path $CompatSrcDir 'flagship-study-suite.js'
    $sonicJsSrc = Join-Path $CompatSrcDir 'sonic-sfx.js'
    $narratorJsSrc = Join-Path $CompatSrcDir 'saa-tts-polyfill.js'
    Copy-Item -Force -Path $cssSrc -Destination (Join-Path $AssetsRoot 'mobile-fold-compat.css')
    Copy-Item -Force -Path $jsSrc -Destination (Join-Path $AssetsRoot 'mobile-fold-compat.js')
    if (Test-Path -Path $flagCssSrc) { Copy-Item -Force -Path $flagCssSrc -Destination (Join-Path $AssetsRoot 'flagship-study-suite.css') }
    if (Test-Path -Path $flagJsSrc) { Copy-Item -Force -Path $flagJsSrc -Destination (Join-Path $AssetsRoot 'flagship-study-suite.js') }
    if (Test-Path -Path $sonicJsSrc) { Copy-Item -Force -Path $sonicJsSrc -Destination (Join-Path $AssetsRoot 'sonic-sfx.js') }
    if (Test-Path -Path $narratorJsSrc) { Copy-Item -Force -Path $narratorJsSrc -Destination (Join-Path $AssetsRoot 'saa-tts-polyfill.js') }

    $htmlFiles = @(Get-ChildItem -Path $AssetsRoot -Filter '*.html' -Recurse -File -ErrorAction SilentlyContinue)
    foreach ($hf in $htmlFiles) {
        $relPath = $hf.FullName.Substring($AssetsRoot.Length).TrimStart('\', '/')
        $depth = (@($relPath.Split([char[]]@('\', '/'))).Count) - 1
        $prefix = if ($depth -gt 0) { ('../' * $depth) } else { './' }

        $content = [System.IO.File]::ReadAllText($hf.FullName)
        $changed = $false
        $snippet = ''
        if ($content -notmatch 'mobile-fold-compat\.js') {
            $skipFlag = if ($SkipCliBar) { '<script>window.__CHAM_SKIP_CLI_BAR=true;</script>' } else { '' }
            $snippet += "`n  <!-- Mobile & Z Fold 6 Keyboard/Responsive Compat -->`n  <link rel=`"stylesheet`" href=`"${prefix}mobile-fold-compat.css`" />`n  ${skipFlag}<script src=`"${prefix}mobile-fold-compat.js`" defer></script>`n"
            $changed = $true
        }
        if ((Test-Path -Path $flagJsSrc) -and ($content -notmatch 'flagship-study-suite\.js')) {
            $snippet += "`n  <!-- Universal Flagship Study Suite (Car Mode + Rubric + Keywords, preserves terminals) -->`n  <link rel=`"stylesheet`" href=`"${prefix}flagship-study-suite.css`" />`n  <script src=`"${prefix}flagship-study-suite.js`" defer></script>`n"
            $changed = $true
        }
        if ((Test-Path -Path $narratorJsSrc) -and ($content -notmatch 'saa-tts-polyfill\.js')) {
            $snippet += "`n  <!-- Bulletproof Lossless Narrator & Android TTS Engine -->`n  <script src=`"${prefix}saa-tts-polyfill.js`"></script>`n"
            $changed = $true
        }
        if ((Test-Path -Path $sonicJsSrc) -and ($content -notmatch 'sonic-sfx\.js')) {
            $snippet += "`n  <!-- Sonic the Hedgehog 16-bit SFX Engine -->`n  <script src=`"${prefix}sonic-sfx.js`" defer></script>`n"
            $changed = $true
        }
        if (-not $changed) {
            continue
        }

        if ($content -match '(?i)</head>') {
            $content = [regex]::Replace($content, '(?i)</head>', ($snippet + '</head>'), 1)
        } elseif ($content -match '(?i)</body>') {
            $content = [regex]::Replace($content, '(?i)</body>', ($snippet + '</body>'), 1)
        } else {
            $content = $content + $snippet
        }

        [System.IO.File]::WriteAllText($hf.FullName, $content, $Utf8NoBom)
    }
}

$StudyApps = @(
    @{
        Key          = 'RHEL10Study'
        ApkName      = 'RHEL10-EX200-Study.apk'
        AppId        = 'com.cham.rhel10study'
        Label        = 'RHEL 10 Study'
        VersionCode  = 102
        VersionName  = '10.2.0'
        SrcDir       = Join-Path $ScriptDir 'rhel10-study-apk\web'
        ExtraCopy    = @{
            Src = Join-Path $ProjectsRoot 'rhcsa-rhel10-3d-studio\data\rhel10_quests.js'
            Dst = 'rhel10_quests.js'
        }
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py')
    },
    @{
        Key          = 'CertTrainingGuide'
        ApkName      = 'Cert-Training-Guide.apk'
        AppId        = 'com.cham.certguide'
        Label        = 'Cert Guide'
        VersionCode  = 102
        VersionName  = '10.2.0'
        SrcDir       = Join-Path $ProjectsRoot 'Cert Training Guide'
        BundleRhcsa  = $true
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py')
    },
    @{
        Key          = 'Cert3DStudio'
        ApkName      = 'Cert-3D-Studio.apk'
        AppId        = 'com.cham.certstudio3d'
        Label        = '3D Cert Studio'
        VersionCode  = 102
        VersionName  = '10.2.0'
        SrcDir       = Join-Path $ProjectsRoot 'training and certs'
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py')
    },
    @{
        Key          = 'CompTIASecPlus'
        ApkName      = 'CompTIA-SecPlus-Sim.apk'
        AppId        = 'com.cham.secplussim'
        Label        = 'Security+ Sim'
        VersionCode  = 102
        VersionName  = '10.2.0'
        SrcDir       = Join-Path $ProjectsRoot 'comptia exam simulator'
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py')
    },
    @{
        Key          = 'AWSCloudStudy'
        ApkName      = 'AWS-Cloud-Study.apk'
        AppId        = 'com.cham.awsstudy'
        Label        = 'AWS Study'
        VersionCode  = 103
        VersionName  = '10.3.0'
        SrcDir       = Join-Path $ProjectsRoot 'aws'
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py', '*.mp3', '*.apk', '*.md')
    },
    @{
        Key          = 'LearningStudio3D'
        ApkName      = 'Learning-Studio-3D.apk'
        AppId        = 'com.cham.learningstudio'
        Label        = 'Learning Studio 3D'
        VersionCode  = 102
        VersionName  = '1.1.0'
        SrcDir       = Join-Path $ProjectsRoot 'Learning Studio'
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py')
    },
    @{
        Key          = 'ShellDeckCLI'
        ApkName      = 'ShellDeck-Command-Helper.apk'
        AppId        = 'com.cham.shelldeck'
        Label        = 'ShellDeck CLI'
        VersionCode  = 102
        VersionName  = '1.1.0'
        SrcDir       = Join-Path $ProjectsRoot 'command helper'
        ExcludeFiles = @('*.ps1', '*.bat', '*.zip', '*.pdf', '*.py')
    }
)

$StagedApks = New-Object System.Collections.Generic.List[object]

foreach ($app in $StudyApps) {
    $srcDir = $app.SrcDir
    if (-not (Test-Path -Path $srcDir)) {
        Write-Warning "Skipping $($app.ApkName): source folder not found ($srcDir)"
        continue
    }

    Write-Host "============================================================"
    Write-Host "Building $($app.ApkName) ($($app.AppId) v$($app.VersionName)) from $srcDir"
    Write-Host "============================================================"

    $buildDir = Join-Path $LocalBuildRoot $app.Key
    $appMain = Join-Path $buildDir 'app\src\main'
    $assetsUi = Join-Path $appMain 'assets\ui'
    New-Item -ItemType Directory -Force -Path $buildDir, $appMain, $assetsUi | Out-Null

    & robocopy $TemplateAndroid $buildDir /MIR /XD .gradle build app\build /NFL /NDL /NJH /NJS /NC /NS | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Template sync failed for $($app.Key) ($LASTEXITCODE)" }

    foreach ($item in @('gradle', 'gradlew', 'gradlew.bat')) {
        $wSrc = Join-Path $WrapperSrc $item
        if (Test-Path -Path $wSrc) {
            Copy-Item -Recurse -Force -Path $wSrc -Destination (Join-Path $buildDir $item)
        }
    }

    $gradleFile = Join-Path $buildDir 'app\build.gradle.kts'
    $gradleText = [System.IO.File]::ReadAllText($gradleFile)
    $gradleText = $gradleText.Replace('com.cham.rhel10study', $app.AppId)
    $gradleText = $gradleText.Replace('versionCode = 100', "versionCode = $($app.VersionCode)")
    $gradleText = $gradleText.Replace('versionName = "10.0.0"', "versionName = `"$($app.VersionName)`"")
    [System.IO.File]::WriteAllText($gradleFile, $gradleText, $Utf8NoBom)

    $manifestFile = Join-Path $appMain 'AndroidManifest.xml'
    $manifestText = [System.IO.File]::ReadAllText($manifestFile)
    $manifestText = $manifestText.Replace('android:label="RHEL 10 Study"', "android:label=`"$($app.Label)`"")
    [System.IO.File]::WriteAllText($manifestFile, $manifestText, $Utf8NoBom)

    $oldKt = Join-Path $appMain 'java\com\cham\rhel10study\MainActivity.kt'
    $pkgRel = $app.AppId.Replace('.', '\')
    $newPkgDir = Join-Path $appMain "java\$pkgRel"
    New-Item -ItemType Directory -Force -Path $newPkgDir | Out-Null
    $ktText = [System.IO.File]::ReadAllText($oldKt)
    $ktText = $ktText.Replace('package com.cham.rhel10study', "package $($app.AppId)")
    [System.IO.File]::WriteAllText((Join-Path $newPkgDir 'MainActivity.kt'), $ktText, $Utf8NoBom)
    if ($app.AppId -ne 'com.cham.rhel10study') {
        Remove-Item -Recurse -Force -Path (Join-Path $appMain 'java\com\cham\rhel10study')
    }

    $roboArgs = @($srcDir, $assetsUi, '/MIR', '/XD', '.git', 'node_modules', 'dist', 'build', '__pycache__', 'tools', 'scripts', 'commute-audio', 'android-app', 'practice-exams', '/XF') + $app.ExcludeFiles + @('/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NC', '/NS')
    & robocopy @roboArgs | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Web asset sync failed for $($app.Key) ($LASTEXITCODE)" }

    if ($app.ContainsKey('ExtraCopy') -and $null -ne $app.ExtraCopy) {
        if (-not (Test-Path -Path $app.ExtraCopy.Src)) {
            throw "Missing required extra file: $($app.ExtraCopy.Src)"
        }
        Copy-Item -Force -Path $app.ExtraCopy.Src -Destination (Join-Path $assetsUi $app.ExtraCopy.Dst)
    }

    # Bundle RHCSA_Terminal_Practice.html offline inside Cert-Training-Guide.apk & fix local links
    if ($app.ContainsKey('BundleRhcsa') -and $app.BundleRhcsa) {
        $rhcsaDir = Join-Path $ProjectsRoot 'RHCSA Exam200'
        $rhcsaDst = Join-Path $assetsUi 'rhcsa-terminal'
        if (Test-Path -Path $rhcsaDir) {
            New-Item -ItemType Directory -Force -Path $rhcsaDst | Out-Null
            Get-ChildItem -Path $rhcsaDir -File -ErrorAction SilentlyContinue |
                Where-Object { $_.Extension -match '\.(html|css|js)$' } |
                ForEach-Object { Copy-Item -Force -Path $_.FullName -Destination (Join-Path $rhcsaDst $_.Name) }

            foreach ($fixName in @('index.html', 'app.js')) {
                $fixPath = Join-Path $assetsUi $fixName
                if (Test-Path -Path $fixPath) {
                    $txt = [System.IO.File]::ReadAllText($fixPath)
                    $txt = $txt.Replace('../RHCSA Exam200/RHCSA_Terminal_Practice.html', 'rhcsa-terminal/RHCSA_Terminal_Practice.html')
                    $txt = $txt.Replace('href="rhcsa-terminal/RHCSA_Terminal_Practice.html" target="_blank"', 'href="rhcsa-terminal/RHCSA_Terminal_Practice.html"')
                    [System.IO.File]::WriteAllText($fixPath, $txt, $Utf8NoBom)
                }
            }
        }
    }

    Install-MobileCompatIntoAssets -AssetsRoot $assetsUi

    Set-Location -Path $buildDir
    & .\gradlew.bat assembleDebug --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "Gradle build failed for $($app.ApkName)" }

    $builtApk = Join-Path $buildDir 'app\build\outputs\apk\debug\app-debug.apk'
    $stagedApk = Join-Path $StageOutDir $app.ApkName
    Copy-Item -Force -Path $builtApk -Destination $stagedApk

    if ($ApkSigner) {
        & $ApkSigner verify $stagedApk
        if ($LASTEXITCODE -ne 0) { throw "APK signature verification failed for $($app.ApkName)" }
    }

    $StagedApks.Add([PSCustomObject]@{
        ApkName    = $app.ApkName
        AppId      = $app.AppId
        Label      = $app.Label
        StagedPath = $stagedApk
        SizeMB     = [math]::Round((Get-Item -Path $stagedApk).Length / 1MB, 2)
    })
}

# Build Bash-Zero-to-Hero.apk in local NTFS cache with upgraded Android 15 IME + Z Fold 6 support
$BashAndroidSrc = Join-Path $ProjectsRoot 'Scripting\android-app'
if (Test-Path -Path $BashAndroidSrc) {
    Write-Host "============================================================"
    Write-Host "Building Bash-Zero-to-Hero.apk (com.scripting.zerotohero v1.2.0) with Z Fold 6 IME"
    Write-Host "============================================================"

    $bashBuildDir = Join-Path $LocalBuildRoot 'BashZeroToHero'
    New-Item -ItemType Directory -Force -Path $bashBuildDir | Out-Null
    & robocopy $BashAndroidSrc $bashBuildDir /MIR /XD .gradle build app\build /NFL /NDL /NJH /NJS /NC /NS | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Bash project sync failed ($LASTEXITCODE)" }

    foreach ($item in @('gradle', 'gradlew', 'gradlew.bat')) {
        $wSrc = Join-Path $WrapperSrc $item
        if (Test-Path -Path $wSrc) {
            Copy-Item -Recurse -Force -Path $wSrc -Destination (Join-Path $bashBuildDir $item)
        }
    }

    $bashGradle = Join-Path $bashBuildDir 'app\build.gradle'
    $bashText = [System.IO.File]::ReadAllText($bashGradle)
    $bashText = $bashText.Replace('versionCode 1', 'versionCode 3')
    $bashText = $bashText.Replace('versionName "1.0.0"', 'versionName "1.2.0"')
    [System.IO.File]::WriteAllText($bashGradle, $bashText, $Utf8NoBom)

    $bashManifest = Join-Path $bashBuildDir 'app\src\main\AndroidManifest.xml'
    $bashManifestXml = @'
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <queries>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:hardwareAccelerated="true"
        android:resizeableActivity="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:resizeableActivity="true"
            android:configChanges="orientation|screenSize|keyboardHidden|keyboard|smallestScreenSize|screenLayout|density|uiMode"
            android:windowSoftInputMode="adjustResize|stateHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
'@
    [System.IO.File]::WriteAllText($bashManifest, $bashManifestXml, $Utf8NoBom)

    $bashJavaPath = Join-Path $bashBuildDir 'app\src\main\java\com\scripting\zerotohero\MainActivity.java'
    $bashJava = @'
package com.scripting.zerotohero;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.util.Locale;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    private FrameLayout rootContainer;
    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String pendingText = null;
    private float pendingRate = 1.0f;
    private String pendingId = "bash_tts";
    private volatile String activeUtteranceId = null;

    private static final int SURFACE_BG = Color.parseColor("#0B0E14");

    @SuppressLint({"SetJavaScriptEnabled", "ClickableViewAccessibility"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tts = new TextToSpeech(this, this);

        Window window = getWindow();
        window.setStatusBarColor(SURFACE_BG);
        window.setNavigationBarColor(SURFACE_BG);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(0, WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
                controller.setSystemBarsAppearance(0, WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
            }
        }

        rootContainer = new FrameLayout(this);
        rootContainer.setBackgroundColor(SURFACE_BG);
        rootContainer.setLayoutParams(new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        webView = new WebView(this);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(SURFACE_BG);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.setClickable(true);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);

        webView.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_DOWN || event.getAction() == MotionEvent.ACTION_UP) {
                if (!v.hasFocus()) {
                    v.requestFocus();
                }
            }
            return false;
        });

        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        NativeBridge bridge = new NativeBridge();
        webView.addJavascriptInterface(bridge, "AndroidBridge");
        webView.addJavascriptInterface(bridge, "MobileImeBridge");
        webView.addJavascriptInterface(bridge, "NativeTTS");

        rootContainer.addView(webView);
        setContentView(rootContainer);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            rootContainer.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets sys = insets.getInsets(WindowInsets.Type.systemBars());
                Insets ime = insets.getInsets(WindowInsets.Type.ime());
                int bottomPad = Math.max(sys.bottom, ime.bottom);
                v.setPadding(sys.left, sys.top, sys.right, bottomPad);
                final int imePx = insets.isVisible(WindowInsets.Type.ime()) ? ime.bottom : 0;
                if (webView != null) {
                    webView.post(() -> {
                        if (webView != null) {
                            webView.evaluateJavascript(
                                "if(window.__onAndroidImeChange){window.__onAndroidImeChange(" + imePx + ");}",
                                null
                            );
                        }
                    });
                }
                return WindowInsets.CONSUMED;
            });
        }

        webView.requestFocus(View.FOCUS_DOWN);
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    private void forceShowKeyboard() {
        runOnUiThread(() -> {
            if (webView == null) return;
            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);
            webView.requestFocusFromTouch();
            webView.requestFocus(View.FOCUS_DOWN);
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowInsetsController c = getWindow().getInsetsController();
                if (c != null) c.show(WindowInsets.Type.ime());
            }
            webView.postDelayed(() -> {
                if (webView == null) return;
                webView.requestFocus();
                if (imm != null) {
                    imm.showSoftInput(webView, InputMethodManager.SHOW_IMPLICIT);
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    WindowInsetsController c = getWindow().getInsetsController();
                    if (c != null) c.show(WindowInsets.Type.ime());
                }
            }, 55L);
        });
    }

    private void forceHideKeyboard() {
        runOnUiThread(() -> {
            if (webView == null) return;
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.hideSoftInputFromWindow(webView.getWindowToken(), 0);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowInsetsController c = getWindow().getInsetsController();
                if (c != null) c.hide(WindowInsets.Type.ime());
            }
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){ return window.__androidBack ? window.__androidBack() : false; })()",
                result -> {
                    if (!"true".equals(result)) {
                        runOnUiThread(MainActivity.super::onBackPressed);
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            tts.setLanguage(Locale.US);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                tts.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            }
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String utteranceId) {}
                @Override public void onDone(String utteranceId) {
                    if (utteranceId != null && utteranceId.equals(activeUtteranceId)) {
                        activeUtteranceId = null;
                        notifyJsTtsEnd(utteranceId);
                    }
                }
                @Override public void onError(String utteranceId) {
                    if (utteranceId != null && utteranceId.equals(activeUtteranceId)) {
                        activeUtteranceId = null;
                        notifyJsTtsEnd(utteranceId);
                    }
                }
                @Override public void onStop(String utteranceId, boolean interrupted) {}
            });
            ttsReady = true;
            if (pendingText != null) {
                String t = pendingText; float r = pendingRate; String id = pendingId;
                pendingText = null;
                speakNative(t, r, id);
            }
        }
    }

    private void notifyJsTtsEnd(String utteranceId) {
        final String safeId = utteranceId == null ? "" : utteranceId.replace("\\", "\\\\").replace("'", "\\'");
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript("if(window.__onNativeTtsEnd){window.__onNativeTtsEnd('" + safeId + "');}", null);
            }
        });
    }

    private void speakNative(String text, float rate, String utteranceId) {
        runOnUiThread(() -> {
            if (!ttsReady || tts == null) {
                pendingText = text; pendingRate = rate; pendingId = utteranceId;
                return;
            }
            String clean = text == null ? "" : text.replaceAll("\\s+", " ").trim();
            if (clean.isEmpty()) { notifyJsTtsEnd(utteranceId); return; }
            java.util.List<String> chunks = new java.util.ArrayList<>();
            int start = 0, maxLen = 320;
            while (start < clean.length()) {
                int end = Math.min(start + maxLen, clean.length());
                if (end < clean.length()) {
                    int best = Math.max(clean.lastIndexOf(". ", end), Math.max(clean.lastIndexOf("? ", end), clean.lastIndexOf("! ", end)));
                    if (best > start + 80) end = best + 1;
                    else { int sp = clean.lastIndexOf(' ', end); if (sp > start + 80) end = sp; }
                }
                String part = clean.substring(start, end).trim();
                if (!part.isEmpty()) chunks.add(part);
                start = end;
            }
            float clamped = Math.max(0.5f, Math.min(2.0f, rate));
            tts.setSpeechRate(clamped);
            activeUtteranceId = utteranceId;
            Bundle params = new Bundle();
            params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, android.media.AudioManager.STREAM_MUSIC);
            for (int i = 0; i < chunks.size(); i++) {
                int mode = (i == 0) ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
                String uid = (i == chunks.size() - 1) ? utteranceId : (utteranceId + "_part_" + i);
                tts.speak(chunks.get(i), mode, params, uid);
            }
        });
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private final class NativeBridge {
        @JavascriptInterface
        public void speak(String text) { speakNative(text, 1.0f, "bash_tts"); }

        @JavascriptInterface
        public void speakEx(String text, float rate, String utteranceId) { speakNative(text, rate, utteranceId); }

        @JavascriptInterface
        public void stopSpeaking() { pendingText = null; activeUtteranceId = null; runOnUiThread(() -> { if (tts != null) tts.stop(); }); }

        @JavascriptInterface
        public void setKeepScreenOn(boolean keepOn) {
            runOnUiThread(() -> {
                if (keepOn) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        @JavascriptInterface
        public void showKeyboard() {
            forceShowKeyboard();
        }

        @JavascriptInterface
        public void hideKeyboard() {
            forceHideKeyboard();
        }

        @JavascriptInterface
        public void haptic(String kind) {
            if (webView == null) return;
            runOnUiThread(() -> {
                if (webView == null) return;
                int effect = HapticFeedbackConstants.KEYBOARD_TAP;
                if ("confirm".equals(kind) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    effect = HapticFeedbackConstants.CONFIRM;
                } else if ("reject".equals(kind) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    effect = HapticFeedbackConstants.REJECT;
                }
                webView.performHapticFeedback(effect);
            });
        }
    }
}
'@
    [System.IO.File]::WriteAllText($bashJavaPath, $bashJava, $Utf8NoBom)

    $bashAssetsWww = Join-Path $bashBuildDir 'app\src\main\assets\www'
    Install-MobileCompatIntoAssets -AssetsRoot $bashAssetsWww -SkipCliBar

    Set-Location -Path $bashBuildDir
    & .\gradlew.bat assembleDebug --no-daemon
    if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed for Bash-Zero-to-Hero.apk' }

    $bashCandidate1 = Join-Path $bashBuildDir 'app\build\outputs\apk\debug\app-debug.apk'
    $bashCandidate2 = Join-Path $env:TEMP 'BashZeroToHero-build\app\outputs\apk\debug\app-debug.apk'
    $bashBuiltApk = if (Test-Path -Path $bashCandidate1) { $bashCandidate1 } elseif (Test-Path -Path $bashCandidate2) { $bashCandidate2 } else { throw 'Built Bash-Zero-to-Hero APK not found.' }

    $bashStaged = Join-Path $StageOutDir 'Bash-Zero-to-Hero.apk'
    Copy-Item -Force -Path $bashBuiltApk -Destination $bashStaged
    if ($ApkSigner) {
        & $ApkSigner verify $bashStaged
        if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed for Bash-Zero-to-Hero.apk' }
    }

    $StagedApks.Add([PSCustomObject]@{
        ApkName    = 'Bash-Zero-to-Hero.apk'
        AppId      = 'com.scripting.zerotohero'
        Label      = 'Bash Zero to Hero'
        StagedPath = $bashStaged
        SizeMB     = [math]::Round((Get-Item -Path $bashStaged).Length / 1MB, 2)
    })
}

Set-Location -Path $ScriptDir

if (-not $SkipGoogleDriveSync) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    Write-Host ""
    Write-Host "Publishing $($StagedApks.Count) mobile-hardened Training APKs to $DriveApkDir (and mirroring to $LegacyDriveApkDir)..."

    $now = Get-Date
    $idx = 0
    foreach ($entry in $StagedApks) {
        $legacyDest = Join-Path $LegacyDriveApkDir $entry.ApkName
        Copy-Item -Force -Path $entry.StagedPath -Destination $legacyDest

        $destPath = Join-Path $DriveApkDir $entry.ApkName
        Copy-Item -Force -Path $entry.StagedPath -Destination $destPath
        (Get-Item -Path $destPath).LastWriteTime = $now.AddSeconds($idx)
        $idx++

        if ($ApkSigner) {
            & $ApkSigner verify $destPath
            if ($LASTEXITCODE -ne 0) { throw "Signature verify failed on $destPath" }
        }

        $zip = [System.IO.Compression.ZipFile]::OpenRead($destPath)
        try {
            $hasCompatJs = @($zip.Entries | Where-Object { $_.FullName -match 'mobile-fold-compat\.js$' }).Count -gt 0
            $hasCompatCss = @($zip.Entries | Where-Object { $_.FullName -match 'mobile-fold-compat\.css$' }).Count -gt 0
        } finally {
            $zip.Dispose()
        }
        if (-not ($hasCompatJs -and $hasCompatCss)) {
            throw "Missing mobile-fold-compat assets inside $($entry.ApkName)"
        }

        $hasInternet = $false
        $pkgLine = ''
        if ($Aapt2) {
            $perms = (& $Aapt2 dump permissions $destPath 2>$null) -join "`n"
            $hasInternet = $perms -match 'android\.permission\.INTERNET'
            $pkgLine = ((& $Aapt2 dump badging $destPath 2>$null | Select-String '^package:|^application-label:') | Select-Object -First 2) -join ' | '
        }
        if (-not $hasInternet) {
            throw "Missing INTERNET permission inside $($entry.ApkName)"
        }

        $item = Get-Item -Path $destPath
        $sha = (Get-FileHash -Path $destPath -Algorithm SHA256).Hash.Substring(0, 12)
        Write-Host ("  [VERIFIED] {0,-30} {1,6:N2} MB | {2} | SHA256:{3} | Compat:OK | Net:OK" -f $entry.ApkName, ($item.Length / 1MB), $item.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss'), $sha)
        if ($pkgLine) {
            Write-Host "             $pkgLine"
        }
    }
}

Write-Host ""
Write-Host "All $($StagedApks.Count) mobile/Z Fold 6 Training APKs compiled, verified, and published to $DriveApkDir."
