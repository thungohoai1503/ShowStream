@echo off
rem Mo bang theo doi cho admin.
rem File rieng vi bam dup khong truyen duoc tham so cho ShowStream.cmd.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ShowStream.ps1" -man admin
if errorlevel 1 pause
