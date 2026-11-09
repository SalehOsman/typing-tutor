@echo off
if exist "%~dp0target\release\typing-tutor.exe" (
    start "" "%~dp0target\release\typing-tutor.exe" %*
) else if exist "%~dp0typing-tutor.exe" (
    start "" "%~dp0typing-tutor.exe" %*
) else (
    echo Typing Tutor executable not found. Building release binary...
    cargo build --release
    start "" "%~dp0target\release\typing-tutor.exe" %*
)
