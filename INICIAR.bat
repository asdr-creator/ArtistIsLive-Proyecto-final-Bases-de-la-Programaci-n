@echo off
REM Iniciador para Windows: sitúa la terminal en la carpeta del proyecto.
chcp 65001 >nul
cd /d "%~dp0"
title ArtistIsLive AI - Inicio local

echo ================================================
echo          ArtistIsLive AI - Inicio local
echo ================================================
echo.
REM Comprueba que Node.js esté instalado antes de continuar.
where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js no esta instalado.
  echo Instala Node.js 20.9 o superior desde https://nodejs.org/
  pause
  exit /b 1
)
REM Instala dependencias únicamente en la primera ejecución o si faltan.
if not exist "node_modules\playwright\package.json" (
  echo Primera ejecucion: instalando Playwright...
  call npm install
  if errorlevel 1 (
    echo No se pudo instalar Playwright. El panel puede servirse con Node, pero el bot necesitara Playwright.
    pause
  )
)
REM Instala Chromium para que el recolector LIVE tenga un navegador de respaldo.
if exist "node_modules\.bin\playwright.cmd" (
  echo Comprobando navegador de Playwright...
  call "node_modules\.bin\playwright.cmd" install chromium
  if errorlevel 1 echo AVISO: no se pudo instalar Chromium. El recolector intentara usar Microsoft Edge o Google Chrome si estan instalados.
)
echo.
echo Iniciando ArtistIsLive AI...
echo La terminal mostrara la direccion local disponible.
echo.
REM Mantiene activo el servidor local mientras se utiliza la aplicación.
node server.mjs
pause
