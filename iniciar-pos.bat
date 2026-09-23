@echo off
title KUVO
color 0B
echo ========================================================
echo                         KUVO
echo ========================================================
echo.
echo Iniciando servidor local...
echo.

set "PATH=%LOCALAPPDATA%\Author Software\nvm\installs\v24.21.0;%LOCALAPPDATA%\Author Software\nvm;%PATH%"

call npm.cmd run dev -- --host

pause
