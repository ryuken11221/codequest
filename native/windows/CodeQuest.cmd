@echo off
rem CodeQuest — zero-install launcher.
rem
rem Opens the bundled course in an Edge app window: no .NET, no build step, no
rem extra software. Edge is preinstalled on Windows 10 and 11. For a normal
rem native window, build the WinForms shell with build.ps1 instead.
setlocal

set "APP=%~dp0..\..\index.html"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if not exist "%EDGE%" (
  echo Microsoft Edge was not found on this machine.
  echo Build the native shell with: powershell -ExecutionPolicy Bypass -File "%~dp0build.ps1"
  echo Or open index.html in any browser.
  pause
  exit /b 1
)

start "" "%EDGE%" --app="file:///%APP:\=/%" --window-size=1180,820
