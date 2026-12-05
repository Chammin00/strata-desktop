$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PSScriptRoot }
Set-Location -Path $ScriptDir

$ExePath = Join-Path $env:LOCALAPPDATA 'StrataDesktop\app\Strata.exe'
if (-not (Test-Path $ExePath)) {
    & (Join-Path $ScriptDir 'Build-Strata.ps1')
}

Start-Process -FilePath $ExePath
