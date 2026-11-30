@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Installation de SeedVault
echo.
echo  === Installation de SeedVault ===
echo.
if not exist venv\Scripts\python.exe (
  echo  Creation de l'environnement Python...
  py -3 -m venv venv 2>nul
  if not exist venv\Scripts\python.exe python -m venv venv
)
if not exist venv\Scripts\python.exe (
  echo.
  echo  [ERREUR] Impossible de creer le venv. Python 3.10 ou plus est-il installe ?
  pause
  exit /b 1
)
venv\Scripts\python.exe -m pip install --upgrade pip >nul
echo  Installation de Pillow...
venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 (
  echo.
  echo  [ERREUR] Pillow ne s'est pas installe.
  pause
  exit /b 1
)
echo.
echo  Installation de la fenetre d'application...
venv\Scripts\python.exe -m pip install -r requirements-fenetre.txt
if errorlevel 1 (
  echo.
  echo  [ATTENTION] pywebview ne s'est pas installe.
  echo  SeedVault_Website.bat ^(version navigateur^) fonctionne quand meme.
  pause
  exit /b 1
)
echo.
echo  === Termine. Lance SeedVault.bat ===
pause
