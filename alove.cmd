@echo off
setlocal
set "ALOVE_NODE="
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "ALOVE_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not defined ALOVE_NODE for /f "delims=" %%N in ('where node.exe 2^>nul') do if not defined ALOVE_NODE set "ALOVE_NODE=%%N"
if not defined ALOVE_NODE (
  echo Node.js 24 or newer was not found. Ask for help locating Node.js.
  exit /b 1
)
"%ALOVE_NODE%" -e "require('node:sqlite');if(Number(process.versions.node.split('.')[0])<24)process.exit(1)" >nul 2>&1
if errorlevel 1 (
  echo Alove requires Node.js 24 or newer with node:sqlite.
  exit /b 1
)
pushd "%~dp0"
if "%~1"=="--version" goto version
if "%~1"=="dev" goto dev
if "%~1"=="start" goto start
if "%~1"=="cloud-data" goto clouddata
if "%~1"=="cloud-admin" goto cloudadmin
if "%~1"=="" goto start
"%ALOVE_NODE%" --env-file-if-exists=.env scripts\manage.cjs %*
goto done
:cloudadmin
"%ALOVE_NODE%" scripts\cloud-admin.cjs admin %2
goto done
:clouddata
"%ALOVE_NODE%" scripts\cloud-data.cjs %2 %3 %4
goto done
:dev
"%ALOVE_NODE%" scripts\development.cjs
goto done
:start
"%ALOVE_NODE%" serve.cjs
goto done
:version
"%ALOVE_NODE%" --version
:done
set "ALOVE_EXIT=%errorlevel%"
popd
exit /b %ALOVE_EXIT%
