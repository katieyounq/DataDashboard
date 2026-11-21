@echo off
setlocal
cd /d "%~dp0"
set "DASHBOARD_CONDA="
if defined CONDA_EXE for %%I in ("%CONDA_EXE%") do if exist "%%~dpI..\condabin\conda.bat" set "DASHBOARD_CONDA=%%~dpI..\condabin\conda.bat"
if not defined DASHBOARD_CONDA for /f "delims=" %%I in ('where conda.bat 2^>nul') do set "DASHBOARD_CONDA=%%I"
if not defined DASHBOARD_CONDA for %%I in ("%USERPROFILE%\miniconda3" "%USERPROFILE%\anaconda3" "%USERPROFILE%\miniforge3" "%LOCALAPPDATA%\miniconda3" "%LOCALAPPDATA%\anaconda3" "%LOCALAPPDATA%\miniforge3" "%ProgramData%\miniconda3" "%ProgramData%\anaconda3") do if exist "%%~I\condabin\conda.bat" set "DASHBOARD_CONDA=%%~I\condabin\conda.bat"
if not defined DASHBOARD_CONDA (
    echo Conda was not found. Open Anaconda Prompt and run this launcher from there.
    pause
    exit /b 1
)
call "%DASHBOARD_CONDA%" activate dashboard-env
if errorlevel 1 (
    echo Could not activate dashboard-env. Check that this Conda environment exists.
    pause
    exit /b 1
)
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0scripts\start-dashboard.ps1" %*
if errorlevel 1 pause
