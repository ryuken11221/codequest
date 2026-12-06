# Builds CodeQuest for Windows.
#   powershell -ExecutionPolicy Bypass -File native\windows\build.ps1
#
# Needs the .NET 8 SDK and cannot be run on macOS (this project was authored on
# a Mac and has never been compiled). The WebView2 runtime is part of Windows
# 10/11, so the published app does not bundle a browser.

param(
  [string]$Runtime = "win-x64",
  [switch]$SelfContained
)

$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot

try {
  if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
    throw "The .NET 8 SDK is required: https://dotnet.microsoft.com/download"
  }

  $repo = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
  $out = Join-Path $repo "dist-native\windows"

  $args = @(
    "publish", "CodeQuest.csproj",
    "-c", "Release",
    "-r", $Runtime,
    "-p:DebugType=None",
    "-p:DebugSymbols=false",
    "-o", $out
  )
  if ($SelfContained) {
    $args += @("--self-contained", "true")
    $args += @("-p:PublishSingleFile=true")
  } else {
    $args += @("--self-contained", "false")
  }

  & dotnet @args
  if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE" }

  Write-Host ""
  Write-Host "Built $out\CodeQuest.exe"
  if ($SelfContained) {
    Write-Host "Self-contained: no .NET install needed on the target machine."
  } else {
    Write-Host "Framework-dependent: install the .NET 8 Desktop Runtime on the target machine."
  }
  Write-Host "The course files are in $out\web — keep that folder next to the exe."
}
finally {
  Pop-Location
}
