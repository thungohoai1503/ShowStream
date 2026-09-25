@echo off
rem Mo man TV cho khach, tu bung toan man hinh.
rem File rieng vi bam dup khong truyen duoc tham so cho ShowStream.cmd.
rem
rem HUONG XOAY nam o dong duoi. Hinh bi nguoc dau thi doi so do:
rem   270  quay nguoc chieu kim dong ho  (dang dung)
rem   90   quay theo chieu kim dong ho
rem   0    khong xoay (TV da dung dung san trong Windows)
rem Bo han "-xoay 270" thi ung dung tu doan theo chieu man hinh.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ShowStream.ps1" -man tv -xoay 270
if errorlevel 1 pause
