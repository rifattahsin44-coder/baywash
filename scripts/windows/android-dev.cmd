@echo off
setlocal EnableExtensions
rem Build, install and open BayWash on the Android emulator from this checkout.
rem Safe to run again at any time. Output: .local\android-dev.log and .local\screens\.
set "ROOT=%~dp0..\.."
pushd "%ROOT%" || exit /b 1
set "ROOT=%CD%"
set "LOCAL=%ROOT%\.local"
set "LOG=%LOCAL%\android-dev.log"
set "SHOTS=%LOCAL%\screens"
if not exist "%SHOTS%" mkdir "%SHOTS%"
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%ANDROID_HOME%\emulator;%PATH%"
set "PNPM=npx --yes pnpm@11.25.0"
set "AVD=Medium_Phone_API_37.0"
set "PORT=8084"

echo === BayWash android-dev %DATE% %TIME% > "%LOG%"
git log --oneline -1 >> "%LOG%" 2>&1
echo BayWash: preparing the Android preview. Progress: %LOG%

echo === stop the previous BayWash Metro on port %PORT% >> "%LOG%"
rem Metro watches node_modules, and Windows then refuses pnpm's file moves.
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":%PORT% .*LISTENING"') do taskkill /pid %%p /t /f >> "%LOG%" 2>&1
timeout /t 2 /nobreak > nul

echo === install >> "%LOG%"
call %PNPM% install --frozen-lockfile --config.confirm-modules-purge=false < nul >> "%LOG%" 2>&1
if errorlevel 1 (
  echo INSTALL_RETRY >> "%LOG%"
  timeout /t 5 /nobreak > nul
  call %PNPM% install --frozen-lockfile --config.confirm-modules-purge=false < nul >> "%LOG%" 2>&1 || goto :failed
)

echo === emulator >> "%LOG%"
adb start-server >> "%LOG%" 2>&1
adb devices >> "%LOG%" 2>&1
adb devices | findstr /r /c:"emulator-[0-9]*.device" >nul
if errorlevel 1 (
  echo Starting emulator %AVD% >> "%LOG%"
  echo Starting the Android emulator...
  start "BayWash emulator" emulator -avd %AVD% -no-snapshot-load
)
set /a TRIES=0
:boot
set /a TRIES+=1
if %TRIES% GTR 100 (
  echo EMULATOR_TIMEOUT: the emulator did not finish starting in 5 minutes >> "%LOG%"
  adb devices >> "%LOG%" 2>&1
  goto :failed
)
if %TRIES%==40 (
  echo Restarting adb >> "%LOG%"
  adb kill-server >> "%LOG%" 2>&1
  adb start-server >> "%LOG%" 2>&1
)
adb shell getprop sys.boot_completed 2>nul | findstr /b "1" >nul
if errorlevel 1 (
  timeout /t 3 /nobreak > nul
  goto :boot
)
adb devices >> "%LOG%" 2>&1
echo EMULATOR_READY >> "%LOG%"

echo === native project >> "%LOG%"
cd /d "%ROOT%\apps\mobile" || goto :failed
call node ..\..\node_modules\expo\bin\cli prebuild --platform android --no-install >> "%LOG%" 2>&1 || goto :failed

echo === metro >> "%LOG%"
start "BayWash Metro (keep open)" /d "%ROOT%\apps\mobile" cmd /k node ..\..\node_modules\expo\bin\cli start --dev-client --port %PORT% --clear
echo METRO_STARTED >> "%LOG%"
adb reverse tcp:%PORT% tcp:%PORT% >> "%LOG%" 2>&1

echo === build and install %TIME% >> "%LOG%"
echo Building the Android app...
call node ..\..\node_modules\expo\bin\cli run:android --no-bundler >> "%LOG%" 2>&1
if errorlevel 1 goto :failed
echo BUILD_AND_INSTALL_OK %TIME% >> "%LOG%"

echo === open >> "%LOG%"
adb reverse tcp:%PORT% tcp:%PORT% >> "%LOG%" 2>&1
adb shell am force-stop ae.baywash.mobile >> "%LOG%" 2>&1
adb shell am start -a android.intent.action.VIEW -d "'exp+baywash://?__expo_url=http%%3A%%2F%%2Flocalhost%%3A%PORT%&__expo_disable_fab=1&__expo_disable_onboarding=1'" ae.baywash.mobile >> "%LOG%" 2>&1
timeout /t 40 /nobreak > nul
adb exec-out screencap -p > "%SHOTS%\latest.png"
adb shell input keyevent KEYCODE_HOME
timeout /t 2 /nobreak > nul
adb exec-out screencap -p > "%SHOTS%\home-screen.png"
adb shell am start -a android.intent.action.VIEW -d "'exp+baywash://?__expo_url=http%%3A%%2F%%2Flocalhost%%3A%PORT%&__expo_disable_fab=1&__expo_disable_onboarding=1'" ae.baywash.mobile >> "%LOG%" 2>&1
adb logcat -d -t 800 2>nul | findstr /i "ReactNativeJS FATAL" >> "%LOG%"
echo ANDROID_DEV_DONE %TIME% >> "%LOG%"
echo Done. BayWash is open on the emulator.
popd
exit /b 0

:failed
echo === ANDROID_DEV_FAILED %TIME% >> "%LOG%"
echo Stopped. Claude can read the details in %LOG%
popd
exit /b 1
