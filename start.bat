@echo off
REM Start the production server
echo Starting the app...

REM Set PATH to use local Node.js
set PATH=%CD%\nodejs;%PATH%


start "" http://localhost:3000
nodejs\node.exe nodejs\node_modules\npm\bin\npm-cli.js run start
pause