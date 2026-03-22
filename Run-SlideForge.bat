@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo [SlideForge] Preparing environment...

if not exist ".env.local" (
  if exist ".env.example" (
    copy /Y ".env.example" ".env.local" >nul
    echo [SlideForge] Copied .env.example to .env.local
  ) else (
    echo [SlideForge] Missing .env.local and .env.example
    pause
    exit /b 1
  )
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [SlideForge] npm is not installed or not in PATH.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [SlideForge] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [SlideForge] npm install failed.
    pause
    exit /b 1
  )
)

set "PORT_PID="
for /f "tokens=5" %%p in ('netstat -ano ^| findstr LISTENING ^| findstr :3000') do (
  set "PORT_PID=%%p"
)

if defined PORT_PID (
  tasklist /FI "PID eq !PORT_PID!" | findstr /I "node.exe" >nul
  if errorlevel 1 (
    echo [SlideForge] Port 3000 is already in use by PID !PORT_PID!.
    echo [SlideForge] Close that process first, then run this file again.
    pause
    exit /b 1
  )

  echo [SlideForge] Closing existing SlideForge dev server on port 3000...
  taskkill /PID !PORT_PID! /F >nul 2>nul
  timeout /t 2 >nul
)

if exist ".next" (
  echo [SlideForge] Clearing stale Next.js cache...
  rmdir /S /Q ".next"
)

if exist "tsconfig.tsbuildinfo" (
  del /Q "tsconfig.tsbuildinfo" >nul 2>nul
)

echo [SlideForge] Starting dev server on http://localhost:3000
start "SlideForge Dev Server" cmd /k "cd /d ""%~dp0"" && npm run dev -- --hostname 127.0.0.1 --port 3000"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 6; Start-Process 'http://localhost:3000'"

exit /b 0