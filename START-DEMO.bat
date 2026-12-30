@echo off
cd /d "%~dp0"
echo Starting NUVOX Smart Billing (INBA TEXTILS Demo)...
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Please install Node.js 18+ from https://nodejs.org
  pause
  exit /b 1
)
if not exist "server\node_modules" (
  echo Installing server dependencies...
  call npm install --prefix server
)
if not exist "client\dist\index.html" (
  echo Building client...
  if not exist "client\node_modules" call npm install --prefix client
  call npm run build --prefix client
)
echo.
echo Opening http://localhost:5000
start "" "http://localhost:5000"
node server\index.js
pause
