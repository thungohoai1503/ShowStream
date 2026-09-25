# ===================================================================
#  Tắt máy chủ ShowStream.
#
#  Chỉ tắt đúng tiến trình đang giữ cổng 3000 VÀ đúng là server.ts của dự án
#  này — trên máy có thể còn Node.js của việc khác đang chạy.
# ===================================================================
$cong = 3000
$c = Get-NetTCPConnection -LocalPort $cong -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $c) {
  Write-Host "Máy chủ không chạy — không có gì để tắt."
} else {
  $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"
  if ($p.CommandLine -like "*chatbot-v3*server.ts*") {
    Stop-Process -Id $p.ProcessId -Force
    Write-Host "Đã tắt máy chủ ShowStream."
  } else {
    Write-Host "Cổng $cong đang do chương trình KHÁC giữ, không tắt:" -ForegroundColor Yellow
    Write-Host $p.CommandLine
  }
}
Write-Host ""
Write-Host "Cửa sổ trình duyệt đang mở thì đóng tay như bình thường."
Start-Sleep -Seconds 3
