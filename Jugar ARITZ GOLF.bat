@echo off
rem Lanzador del dia de clase de ARITZ GOLF (prompt 24): doble clic y a jugar.
rem Cerrar esta ventana para el servidor.
chcp 65001 >nul
title ARITZ GOLF - servidor (cierra esta ventana para pararlo)
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto sin_node

node scripts\launcher.js
echo.
echo   El servidor se ha parado. Puedes cerrar esta ventana.
pause
exit /b

:sin_node
echo.
echo   No se encuentra Node.js en este ordenador.
echo   Instalalo en casa, CON internet, desde https://nodejs.org - la version LTS -
echo   y despues ejecuta "npm install" en la carpeta del juego.
echo.
pause
