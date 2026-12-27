@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0..\.."

set "PORT=5173"
set "URL=http://localhost:%PORT%"
set "MODE=preview"
set "OPEN_BROWSER=1"
set "NEED_BUILD=0"

:parse
if "%~1"=="" goto parsed
if /i "%~1"=="--dev" set "MODE=dev" & goto next
if /i "%~1"=="--no-open" set "OPEN_BROWSER=0" & goto next
if /i "%~1"=="--help" goto showhelp
echo Unknown option: %~1
exit /b 1
:next
shift
goto parse

:showhelp
echo Usage: start.bat [--dev] [--no-open]
echo   Default: build if needed, then preview production output.
echo   --dev: start Vite dev server.
echo   --no-open: do not open the browser automatically.
exit /b 0

:parsed
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 20.19.0+ is required.
  exit /b 1
)
where pnpm >nul 2>&1
if errorlevel 1 (
  echo pnpm 11.13.0+ is required.
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call pnpm install --frozen-lockfile || exit /b 1
)

rem Fixed port: localStorage is scoped by origin, so changing the port loses access to existing data.
where curl >nul 2>&1
if not errorlevel 1 (
  curl -fsS "%URL%" >nul 2>&1
  if not errorlevel 1 (
    echo Workbench is already running at %URL%
    if "%OPEN_BROWSER%"=="1" start "" "%URL%"
    exit /b 0
  )
)

set "VITE_ARGS=--port %PORT% --strictPort"
if "%OPEN_BROWSER%"=="1" set "VITE_ARGS=%VITE_ARGS% --open"

if "%MODE%"=="preview" (
  if not exist "dist\index.html" (
    set "NEED_BUILD=1"
  ) else (
    rem Compare source timestamps with the built entry file.
    powershell -NoProfile -Command "$base=(Get-Item 'dist\index.html').LastWriteTime; $newer=Get-ChildItem 'src','index.html','package.json','vite.config.ts' -Recurse -File | Where-Object { $_.LastWriteTime -gt $base } | Select-Object -First 1; if ($newer) { exit 1 } else { exit 0 }"
    if errorlevel 1 set "NEED_BUILD=1"
  )
  if "!NEED_BUILD!"=="1" (
    echo Building latest output...
    call pnpm build || exit /b 1
  )
  echo Starting workbench - preview: %URL%
  call pnpm exec vite preview %VITE_ARGS%
) else (
  echo Starting workbench - dev: %URL%
  call pnpm exec vite %VITE_ARGS%
)
