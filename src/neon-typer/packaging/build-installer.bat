@echo off
rem ==========================================================================
rem  Build the Windows installer for NEON//TYPER
rem   Requires: JDK 17+ (includes jpackage)
rem   For an .msi you also need WiX Toolset 3.x (https://wixtoolset.org/).
rem   Without WiX, a portable folder version (app-image) is created instead.
rem  Output: target\installer
rem ==========================================================================
setlocal
cd /d "%~dp0.."
set NAME=NEON-TYPER
set VERSION=1.1.0

echo [1/3] Building...
call mvnw.cmd -B -q -DskipTests package
if errorlevel 1 goto fail

echo [2/3] Collecting files...
if exist target\dist rmdir /s /q target\dist
mkdir target\dist\libs
copy /y target\neon-typer-%VERSION%.jar target\dist\ >nul
copy /y target\libs\*.jar target\dist\libs\ >nul
if exist target\installer rmdir /s /q target\installer

echo [3/3] Running jpackage...
set COMMON=--name %NAME% --app-version %VERSION% --vendor "NEON-TYPER Team" --description "Neon typing game" --input target\dist --main-jar neon-typer-%VERSION%.jar --main-class com.neontyper.Launcher --icon packaging\icon.ico --java-options -Dfile.encoding=UTF-8 --add-modules java.base,java.desktop,java.logging,java.xml,java.naming,jdk.unsupported,java.net.http,jdk.crypto.ec --jlink-options "--strip-debug --no-header-files --no-man-pages --strip-native-commands" --dest target\installer
where candle >nul 2>nul
if errorlevel 1 (
    echo WiX not found. Creating the portable folder version instead.
    jpackage --type app-image %COMMON%
) else (
    jpackage --type msi %COMMON% --win-dir-chooser --win-menu --win-shortcut --win-upgrade-uuid 5b7f0d1e-6c0a-4f86-9a3e-2f1c0a6f6e11
)
if errorlevel 1 goto fail
echo.
echo Done: target\installer
pause
exit /b 0

:fail
echo Failed. Please check the error above.
pause
exit /b 1
