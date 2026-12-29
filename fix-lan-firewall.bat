@echo off
rem Hawa Engine - allow LAN play through Windows Firewall
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
set "APP=%~dp0..\..\HawaEngine.exe"
if not exist "%APP%" set "APP=%LOCALAPPDATA%\Programs\HawaEngine\HawaEngine.exe"
if not exist "%APP%" set "APP=%LOCALAPPDATA%\Programs\hawa-engine\HawaEngine.exe"
if not exist "%APP%" set /p APP=Drag HawaEngine.exe here then press Enter: 
set APP=%APP:"=%
for %%I in ("%APP%") do set "APP=%%~fI"
rem old "Block" rules win over "Allow", so remove every inbound rule for the app first
netsh advfirewall firewall delete rule name=all dir=in program="%APP%" >nul 2>&1
netsh advfirewall firewall add rule name="Hawa Engine App" dir=in action=allow program="%APP%" profile=any
netsh advfirewall firewall add rule name="Hawa Engine TCP Range" dir=in action=allow protocol=TCP localport=8765-8844 profile=any
netsh advfirewall firewall add rule name="Hawa Engine UDP Beacon" dir=in action=allow protocol=UDP localport=41234 profile=any
echo.
echo Done. Close Hawa Engine and open it again.
pause
