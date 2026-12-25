@echo off
setlocal EnableExtensions
title Generador de Instalador Windows - ChatarraApp

rem Ir siempre a la carpeta del proyecto (incluso si se ejecuta como Administrador)
cd /d "%~dp0"

set "LOG_FILE=%~dp0build-windows.log"
echo Inicio: %DATE% %TIME% > "%LOG_FILE%"

echo ================================================================
echo   GENERADOR DE INSTALADOR DE CHATARRAAPP PARA WINDOWS
echo   Compatible con Windows 7, 8, 8.1, 10 y 11 - 32 y 64 bits
echo ================================================================
echo.

rem Validar archivos necesarios
if not exist "package.json" goto :ERR_NO_PROJECT
if not exist "electron\main.cjs" goto :ERR_NO_ELECTRON_MAIN
if not exist "scripts\prepare-electron-build.mjs" goto :ERR_NO_PREPARE
if not exist "public\pwa-512x512.png" goto :ERR_NO_ICON

rem Validar Node.js y npm
where node >nul 2>nul
if errorlevel 1 goto :ERR_NO_NODE

where npm >nul 2>nul
if errorlevel 1 goto :ERR_NO_NODE

echo Versiones detectadas:
call node -v
call node -v >> "%LOG_FILE%" 2>&1
call npm -v
call npm -v >> "%LOG_FILE%" 2>&1
echo Carpeta: %CD%
echo Carpeta: %CD% >> "%LOG_FILE%" 2>&1
echo.

call node scripts\prepare-electron-build.mjs universal --check-node
if errorlevel 1 goto :WARN_OLD_NODE
goto :MENU

:WARN_OLD_NODE
echo [AVISO] Tu version de Node.js es anterior a 20.19 / 22.12.
echo Vite 8 requiere Node.js 22 LTS o 20.19+ para compilar el proyecto.
echo Recomendado: genera el .exe en Windows 10/11 con Node.js 22 LTS.
echo El instalador Universal generado SI funciona en Windows 7, 8, 8.1, 10 y 11.
echo.

:MENU
echo Elige que version de instalador deseas generar:
echo   1 = Universal: Windows 7, 8, 8.1, 10 y 11 - 32 y 64 bits [Recomendado]
echo   2 = Moderna:   Solo Windows 10 y 11 - 64 bits
echo.
set "OPCION="
set /p "OPCION=Escribe 1 o 2 y presiona Enter [1]: "
if not defined OPCION set "OPCION=1"
if "%OPCION%"=="" set "OPCION=1"
set "OPCION=%OPCION: =%"

if "%OPCION%"=="1" set "MODE=universal"
if "%OPCION%"=="2" set "MODE=modern"
if "%OPCION%"=="1" goto :START_BUILD
if "%OPCION%"=="2" goto :START_BUILD

echo.
echo [AVISO] Opcion no valida: "%OPCION%". Escribe solamente 1 o 2.
echo.
goto :MENU

:START_BUILD
echo.
echo [1/5] Instalando dependencias web de la app...
echo === PASO 1: npm install === >> "%LOG_FILE%"
call npm install --legacy-peer-deps >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_NPM_INSTALL
echo OK.

echo.
echo [2/5] Compilando ChatarraApp para produccion (dist)...
echo === PASO 2: npm run build === >> "%LOG_FILE%"
call npm run build >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_BUILD
if not exist "dist\index.html" goto :ERR_NO_DIST
echo OK.

echo.
echo [3/5] Preparando carpeta aislada _electron_build...
echo === PASO 3: prepare-electron-build.mjs === >> "%LOG_FILE%"
call node scripts\prepare-electron-build.mjs %MODE% >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_PREPARE
echo OK.

echo.
echo [4/5] Verificando / instalando Electron y electron-builder...
echo (La primera vez puede tardar de 2 a 6 minutos segun tu internet)
call node scripts\prepare-electron-build.mjs %MODE% --check-installed >> "%LOG_FILE%" 2>&1
if not errorlevel 1 goto :ELECTRON_CACHE_OK

pushd "_electron_build"
if errorlevel 1 goto :ERR_PREPARE

echo === PASO 4: npm install electron (%MODE%) === >> "%LOG_FILE%"
if exist "node_modules" rmdir /s /q "node_modules" >> "%LOG_FILE%" 2>&1
if "%MODE%"=="modern" goto :INSTALL_MODERN
goto :INSTALL_UNIVERSAL

:INSTALL_UNIVERSAL
call npm install --no-save --legacy-peer-deps electron@22.3.27 electron-builder@24.13.3 >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_ELECTRON_INSTALL
goto :AFTER_ELECTRON_INSTALL

:INSTALL_MODERN
call npm install --no-save --legacy-peer-deps electron electron-builder >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_ELECTRON_INSTALL
goto :AFTER_ELECTRON_INSTALL

:AFTER_ELECTRON_INSTALL
if exist "node_modules\electron\dist\electron.exe" goto :ELECTRON_BIN_OK
if not exist "node_modules\electron\install.js" goto :ERR_ELECTRON_INSTALL
echo Descargando binario de Electron (npm 11 puede omitir postinstall)...
echo === PASO 4b: node node_modules\electron\install.js === >> "%LOG_FILE%"
call node node_modules\electron\install.js >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_ELECTRON_INSTALL
if not exist "node_modules\electron\dist\electron.exe" goto :ERR_ELECTRON_INSTALL

:ELECTRON_BIN_OK
popd

:ELECTRON_CACHE_OK
echo OK.

echo.
echo [5/5] Generando instalador ejecutable .exe en release\...
echo === PASO 5: write-config-only === >> "%LOG_FILE%"
call node scripts\prepare-electron-build.mjs %MODE% --write-config-only >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_PREPARE

set "CSC_IDENTITY_AUTO_DISCOVERY=false"
pushd "_electron_build"
if errorlevel 1 goto :ERR_PREPARE

set "EB_BIN=node_modules\.bin\electron-builder.cmd"
if not exist "%EB_BIN%" goto :ERR_EB_MISSING

echo === PASO 5: electron-builder === >> "%LOG_FILE%"
call "%EB_BIN%" --config electron-builder.json --win nsis --publish never >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :RETRY_NO_SIGN_EDIT
popd
goto :DONE

:RETRY_NO_SIGN_EDIT
popd
echo.
echo [AVISO] Reintentando empaquetado sin winCodeSign (comun sin modo Administrador)...
echo === PASO 5 REINTENTO (--no-sign-edit) === >> "%LOG_FILE%"
call node scripts\prepare-electron-build.mjs %MODE% --write-config-only --no-sign-edit >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_PREPARE

pushd "_electron_build"
if errorlevel 1 goto :ERR_PREPARE
call "%EB_BIN%" --config electron-builder.json --win nsis --publish never >> "%LOG_FILE%" 2>&1
if errorlevel 1 goto :ERR_PACK
popd
goto :DONE

:DONE
echo.
echo ================================================================
echo   LISTO: Instalador creado correctamente en la carpeta release\
echo ================================================================
echo.
dir /b "release\*.exe" 2>nul
echo.
echo Registro completo guardado en: build-windows.log
if exist "release" explorer "%~dp0release"
pause
exit /b 0

:ERR_NO_PROJECT
echo [ERROR] No se encontro package.json en: %CD%
echo Ejecuta este archivo dentro de la carpeta descomprimida de ChatarraApp.
pause
exit /b 1

:ERR_NO_ELECTRON_MAIN
echo [ERROR] Falta electron\main.cjs.
pause
exit /b 1

:ERR_NO_PREPARE
echo [ERROR] Falta scripts\prepare-electron-build.mjs.
pause
exit /b 1

:ERR_NO_ICON
echo [ERROR] Falta public\pwa-512x512.png.
pause
exit /b 1

:ERR_NO_NODE
echo [ERROR] Node.js o npm no estan instalados en este equipo.
echo Descarga Node.js 22 LTS desde: https://nodejs.org
echo Nota: genera el .exe en Windows 10/11 con Node.js 22 LTS.
echo El instalador Universal generado SI funciona en Windows 7, 8, 8.1, 10 y 11.
pause
exit /b 1

:ERR_NPM_INSTALL
echo [ERROR] Fallo el paso 1 - npm install.
goto :SHOW_LOG_TAIL

:ERR_BUILD
echo [ERROR] Fallo el paso 2 - npm run build.
goto :SHOW_LOG_TAIL

:ERR_NO_DIST
echo [ERROR] No se genero dist\index.html.
goto :SHOW_LOG_TAIL

:ERR_PREPARE
echo [ERROR] Fallo el paso 3 - preparacion de _electron_build.
goto :SHOW_LOG_TAIL

:ERR_ELECTRON_INSTALL
popd
echo [ERROR] Fallo el paso 4 - instalacion de Electron / electron-builder.
goto :SHOW_LOG_TAIL

:ERR_EB_MISSING
popd
echo [ERROR] No se encontro node_modules\.bin\electron-builder.cmd en _electron_build.
goto :SHOW_LOG_TAIL

:ERR_PACK
popd
echo [ERROR] Fallo el paso 5 - electron-builder al generar el .exe.
goto :SHOW_LOG_TAIL

:SHOW_LOG_TAIL
echo.
echo --- Ultimas lineas de build-windows.log ---
call node scripts\prepare-electron-build.mjs universal --tail-log
echo --------------------------------------------
echo Revisa el archivo completo: build-windows.log
pause
exit /b 1
