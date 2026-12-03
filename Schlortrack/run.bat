@echo off
title ScholarTrack - Centralized Scholarship Verification System
cls
echo =========================================================================
echo               SCHOLARTRACK - VERIFICATION SYSTEM
echo =========================================================================
echo.
echo Starting ScholarTrack HTTP Server...
echo.
where agy-node >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  agy-node server.js
) else (
  node server.js
)
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo An error occurred while starting the server.
  pause
)
