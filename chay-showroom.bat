@echo off
chcp 65001 >nul
title ShowStream - chatbot showroom
cd /d "%~dp0"

REM ===================================================================
REM  Chay chatbot cho ca buoi ban hang.
REM
REM  Vi sao can file nay: server khong tu dung day khi sap. Mot loi bat ky
REM  giua buoi tu van la man hinh dung luon, sales phai mo terminal go lenh
REM  truoc mat khach. Vong lap duoi day bat lai sau 3 giay.
REM
REM  Cach dung: nhay doi file nay. De cua so do YEN, dung dong lai.
REM  Muon tu chay khi mo may: bam Win+R, go  shell:startup  roi keo mot
REM  shortcut cua file nay vao thu muc hien ra.
REM
REM  Muon dung han: dong cua so, hoac bam Ctrl+C hai lan.
REM ===================================================================

set LOGDIR=%~dp0logs
if not exist "%LOGDIR%" mkdir "%LOGDIR%"

:vonglap
for /f "tokens=1-3 delims=/: " %%a in ("%date% %time%") do set STAMP=%%c%%b%%a
echo.
echo [%date% %time%] Khoi dong ShowStream...
echo.

npx tsx server.ts

REM Den day nghia la server da thoat.
echo.
echo [%date% %time%] Server da dung (ma thoat %ERRORLEVEL%). Bat lai sau 3 giay...
echo [%date% %time%] exit=%ERRORLEVEL% >> "%LOGDIR%\khoi-dong-lai.log"
timeout /t 3 /nobreak >nul
goto vonglap
