@echo off
chcp 65001 >nul
title Generador de Instalador Windows - ChatarraApp

echo ================================================================
echo   GENERADOR DE INSTALADOR DE CHATARRAAPP PARA WINDOWS
echo   Compatible con Windows 7, 8, 8.1, 10 y 11 (32 y 64 bits)
echo ================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado en este equipo.
  echo Descarga e instala Node.js LTS desde: https://nodejs.org
  echo (Para Windows 7 u 8 usa Node.js 18 LTS o compila el .exe en Windows 10/11)
  pause
  exit /b 1
)

echo [1/4] Instalando dependencias base de la app...
call npm install
if errorlevel 1 (
  echo [ERROR] Fallo npm install. Revisa tu conexion a internet.
  pause
  exit /b 1
)

echo.
echo Elige que version de instalador deseas generar:
echo   1 = Universal (Windows 7, 8, 8.1, 10 y 11 - 32 y 64 bits) [Recomendado]
echo   2 = Moderna (Solo Windows 10 y 11 - 64 bits, maxima compatibilidad visual)
set /p OPCION="Escribe 1 o 2 y presiona Enter [1]: "
if "%OPCION%"=="" set OPCION=1

echo.
echo [2/4] Instalando herramientas de empaquetado Electron...
if "%OPCION%"=="2" (
  call npm install --no-save electron electron-builder
) else (
  call npm install --no-save electron@22.3.27 electron-builder@24.13.3
)
if errorlevel 1 (
  echo [ERROR] No se pudo instalar Electron / electron-builder.
  pause
  exit /b 1
)

echo.
echo [3/4] Compilando ChatarraApp para produccion (dist)...
call npm run build
if errorlevel 1 (
  echo [ERROR] Fallo la compilacion de la app (npm run build).
  pause
  exit /b 1
)

echo.
echo [4/4] Generando instalador ejecutable (.exe)...
if "%OPCION%"=="2" (
  call npx electron-builder --config electron-builder.json --win nsis --x64
) else (
  call npx electron-builder --config electron-builder.json --win nsis --x64 --ia32
)
if errorlevel 1 (
  echo [ERROR] Fallo electron-builder al generar el .exe.
  pause
  exit /b 1
)

echo.
echo ================================================================
echo   LISTO! Instalador(es) creados dentro de la carpeta: release\
echo   - ChatarraApp-Setup-...-x64.exe  (Windows 64 bits)
echo   - ChatarraApp-Setup-...-ia32.exe (Windows 32 bits, opcion 1)
echo ================================================================
explorer release
pause
