@echo off
chcp 65001 >nul
cd /d "%~dp0"
title SeedVault shortcut / Raccourci SeedVault
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0create_shortcut.ps1"
echo.
echo  This shortcut keeps working if you rename or move the folder: no need to redo it after an update.
echo  Ce raccourci marche meme si tu renommes ou deplaces le dossier : pas besoin de le refaire apres une mise a jour.
echo.
echo  To pin it: right-click the desktop shortcut, "Show more options", then "Pin to taskbar".
echo  Pour l'epingler : clic droit sur le raccourci du Bureau, "Afficher plus d'options", puis "Epingler a la barre des taches".
pause
