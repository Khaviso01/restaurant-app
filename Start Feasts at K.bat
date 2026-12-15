@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS, then run this file again.
  pause
  exit /b 1
)
if not exist "client\dist\index.html" goto build
if not exist "admin\dist\index.html" goto build
if not exist "node_modules\pg\package.json" goto build
goto start
:build
echo Preparing the project for its first run...
call npm run setup
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
:start
start "Feasts at K server" cmd /k npm start
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000/"
start "" "http://localhost:3000/admin"
echo Keep the Feasts at K server window open while using the app.
pause
exit /b 0
:failed
echo Setup or build failed. Review the messages above and retry.
pause
exit /b 1
