@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Free Trade Port Traceability System

where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo [ERROR] Node.js not found. Please install Node.js 18+ first.
    echo         https://nodejs.org
    echo.
    pause
    exit /b 1
)

node qidongXitong.cjs %*

if errorlevel 1 (
    echo.
    echo [ERROR] Startup failed. Please read the messages above.
    pause
)
