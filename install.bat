@echo off
echo === Lecturer Companion Starter (Portable) Installer===

REM Change directory to the script location
cd /d %~dp0

REM Set PATH to use local Node.js
set PATH=%CD%\nodejs;%PATH%

REM Check if node_modules exists
echo Installing dependencies...
nodejs\node.exe nodejs\node_modules\npm\bin\npm-cli.js install


REM Build the project (optimized for production)
echo Building the project...
nodejs\node.exe nodejs\node_modules\npm\bin\npm-cli.js run build

REM Start the production server
echo Starting the app...
nodejs\node.exe nodejs\node_modules\npm\bin\npm-cli.js run start

pause