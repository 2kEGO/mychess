@echo off
title Personal Chess Academy
cd /d "%~dp0"
if not exist ".tools\node\node.exe" (
  echo.
  echo   The folder .tools is missing, so the app cannot start.
  echo.
  pause
  exit /b 1
)
".tools\node\node.exe" scripts\start.ts %*
if errorlevel 1 pause
