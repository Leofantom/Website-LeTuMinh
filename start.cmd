@echo off
cd /d "%~dp0"
"tools\node_modules\node-win-x64\bin\node.exe" scripts\dev-site.mjs
