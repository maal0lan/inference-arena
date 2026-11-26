@echo off
title Inference Arena - Installer
color 0A
echo.
echo  ============================================
echo   Inference Arena - Cyberbully Detection App
echo   One-Click Installer
echo  ============================================
echo.

:: Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found! Please install Python 3.9+ from https://python.org
    pause
    exit /b 1
)
echo [OK] Python found.

:: Install pip packages
echo.
echo [1/3] Installing Python packages...
pip install flask kea-cyberbully gdown --quiet
if errorlevel 1 (
    echo [ERROR] pip install failed. Check your internet connection.
    pause
    exit /b 1
)
echo [OK] Packages installed.

:: Download model
echo.
echo [2/3] Downloading model from Google Drive...
echo       (This is ~270MB - may take a few minutes)
echo.

if exist "model\best_model.pt" (
    echo [SKIP] model\best_model.pt already exists - skipping download.
    goto :setup_done
)

mkdir model_download 2>nul
python -m gdown --folder "https://drive.google.com/drive/folders/13Vzw6JFH7RKT3vyrAsansqrux-wo3Z6Z?usp=sharing" -O model_download

if errorlevel 1 (
    echo [WARN] gdown folder download failed. Trying alternative method...
    pip install gdown --upgrade --quiet
    python -c "import gdown; gdown.download_folder('https://drive.google.com/drive/folders/13Vzw6JFH7RKT3vyrAsansqrux-wo3Z6Z?usp=sharing', output='model_download', quiet=False)"
)

:: Organise into model/ folder
echo.
echo [3/3] Organising model files...

:: Try to find the downloaded subfolder
for /d %%D in (model_download\*) do (
    if exist "%%D\best_model.pt" (
        echo     Found model in %%D
        xcopy /E /I /Y "%%D" "model\" >nul
        goto :found
    )
)
:: Files might be directly in model_download
if exist "model_download\best_model.pt" (
    xcopy /E /I /Y "model_download\" "model\" >nul
)

:found
:: Clean up temp download folder
rmdir /S /Q model_download 2>nul

:setup_done
echo.
if exist "model\best_model.pt" (
    echo  ============================================
    echo   [OK] Model ready at model\best_model.pt
    echo  ============================================
) else (
    echo  [WARN] best_model.pt not found in model\
    echo         Please download manually from:
    echo         https://drive.google.com/drive/folders/13Vzw6JFH7RKT3vyrAsansqrux-wo3Z6Z
    echo         and place files in the model\ folder.
)

echo.
echo  ============================================
echo   Setup complete!
echo   Run the app with:  python app.py
echo   Then open:         http://127.0.0.1:5000
echo  ============================================
echo.
set /p LAUNCH="Launch the app now? (y/n): "
if /i "%LAUNCH%"=="y" (
    echo Starting server...
    start "" cmd /k "python app.py"
    timeout /t 5 /nobreak >nul
    start "" "http://127.0.0.1:5000"
)
echo.
pause
