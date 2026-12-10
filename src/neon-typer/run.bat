@echo off
rem NEON//TYPER launcher for Windows (double-click to play)
rem First launch downloads Maven and JavaFX automatically, so it takes a while.
cd /d "%~dp0"
echo Starting NEON//TYPER ...
call "%~dp0mvnw.cmd" -q javafx:run
if errorlevel 1 (
    echo.
    echo Failed to start. Please make sure Java 17 or later is installed.
    pause
)
