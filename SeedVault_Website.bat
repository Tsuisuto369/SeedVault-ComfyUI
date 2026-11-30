@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SeedVault
if not exist venv\Scripts\python.exe (
  echo  Run Setup.bat first. / Lance d'abord Setup.bat.
  pause
  exit /b 1
)
venv\Scripts\python.exe run.py
pause
