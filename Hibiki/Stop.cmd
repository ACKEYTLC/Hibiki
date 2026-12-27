@echo off
setlocal
cd /d "%~dp0"
node.exe serve.mjs --stop
