@echo off
rem Vo boc de bam dup. Viec that nam trong ShowStream.ps1.
rem File .cmd nay chi viet bang chu KHONG DAU va khong ky tu la:
rem cmd.exe doc file theo bang ma cu, gap tieng Viet la vo lenh.
rem   ShowStream.cmd          -> man sale
rem   ShowStream.cmd tv       -> man TV cho khach
rem   ShowStream.cmd admin    -> bang theo doi
rem   ShowStream.cmd kiemtra  -> chi kiem tra may chu
setlocal
set "MAN=%~1"
if "%MAN%"=="" set "MAN=sale"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ShowStream.ps1" -man %MAN%
if errorlevel 1 pause
