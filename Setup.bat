@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SeedVault setup / Installation
echo.
echo  === SeedVault setup / Installation de SeedVault ===
echo.
if not exist venv\Scripts\python.exe (
  echo  Creating the Python environment... / Creation de l'environnement Python...
  py -3 -m venv venv 2>nul
  if not exist venv\Scripts\python.exe python -m venv venv
)
if not exist venv\Scripts\python.exe (
  echo.
  echo  [ERROR] Could not create the venv. Is Python 3.10 or newer installed?
  echo  [ERREUR] Impossible de creer le venv. Python 3.10 ou plus est-il installe ?
  pause
  exit /b 1
)
venv\Scripts\python.exe -m pip install --upgrade pip >nul
echo  Installing Pillow... / Installation de Pillow...
venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 (
  echo.
  echo  [ERROR] Pillow could not be installed.
  echo  [ERREUR] Pillow ne s'est pas installe.
  pause
  exit /b 1
)
echo.
echo  Installing the app window... / Installation de la fenetre d'application...
venv\Scripts\python.exe -m pip install -r requirements-window.txt
if errorlevel 1 (
  echo.
  echo  [WARNING] pywebview could not be installed. SeedVault_Website.bat ^(browser version^) still works.
  echo  [ATTENTION] pywebview ne s'est pas installe. SeedVault_Website.bat ^(version navigateur^) marche quand meme.
  pause
  exit /b 1
)
echo.
echo  === Done. Start SeedVault.bat / Termine. Lance SeedVault.bat ===
pause
