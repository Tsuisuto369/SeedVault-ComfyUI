@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Raccourci SeedVault
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0creer_raccourci.ps1"
echo.
echo  Ce raccourci marche meme si tu renommes ou deplaces le dossier :
echo  pas besoin de le refaire apres une mise a jour.
echo.
echo  Pour l'epingler : clic droit sur le raccourci du Bureau,
echo  "Afficher plus d'options", puis "Epingler a la barre des taches".
pause
