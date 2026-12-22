# ===================================================================
#  Mở ShowStream: chạy máy chủ nếu chưa chạy, rồi mở màn hình cần dùng
#  trong một cửa sổ riêng — không tab, không thanh địa chỉ.
#
#  KHÔNG sửa gì trong ứng dụng. Xoá mấy file này là mọi thứ như cũ.
#
#  Gọi qua ShowStream.cmd:
#    ShowStream.cmd           mở màn sale
#    ShowStream.cmd tv        mở màn TV cho khách, toàn màn hình
#    ShowStream.cmd admin     mở bảng theo dõi cho admin
#    ShowStream.cmd kiemtra   chỉ kiểm tra máy chủ, không mở cửa sổ nào
# ===================================================================
#  Riêng màn TV có thêm -xoay:
#    -xoay 90    quay theo chiều kim đồng hồ
#    -xoay 270   quay ngược lại — dùng khi hình bị ngược đầu
#    -xoay 0     không xoay (TV đã dựng đứng sẵn trong Windows)
#    bỏ trống    để ứng dụng tự đoán theo chiều màn hình
param([string]$man = "sale", [string]$xoay = "")

$ErrorActionPreference = "Stop"
$goc = Split-Path -Parent $MyInvocation.MyCommand.Path
$cong = 3000

$manHinh = @{
  sale  = @{ trang = "/";             ten = "màn sale";        toanManHinh = $false }
  tv    = @{ trang = "/?tv=1";        ten = "TV cho khách";     toanManHinh = $true  }
  admin = @{ trang = "/?man=admin";   ten = "bảng theo dõi";    toanManHinh = $false }
}
if (-not $manHinh.ContainsKey($man) -and $man -ne "kiemtra") {
  Write-Host "Không biết màn '$man'. Dùng: sale, tv, admin, kiemtra." -ForegroundColor Red
  exit 1
}

function Test-MayChu {
  try {
    Invoke-WebRequest -Uri "http://localhost:$cong/api/health" -TimeoutSec 2 -UseBasicParsing | Out-Null
    return $true
  } catch { return $false }
}

# Máy chủ đã chạy thì DÙNG LẠI. Mở bản thứ hai là hai bản tranh cổng 3000,
# bản sau chết ngay mà không ai biết vì sao.
if (Test-MayChu) {
  Write-Host "[1/2] Máy chủ đã chạy sẵn, dùng lại."
} else {
  Write-Host "[1/2] Chưa có máy chủ, đang khởi động..."
  Start-Process -FilePath "cmd.exe" -ArgumentList "/c", "npm start" -WorkingDirectory $goc -WindowStyle Minimized
  $xong = $false
  foreach ($i in 1..60) {
    Start-Sleep -Seconds 1
    if (Test-MayChu) { $xong = $true; break }
  }
  if (-not $xong) {
    Write-Host ""
    Write-Host "KHÔNG khởi động được máy chủ sau 60 giây." -ForegroundColor Red
    Write-Host "Mở cửa sổ 'npm start' vừa hiện dưới thanh tác vụ để xem lỗi gì."
    Read-Host "Bấm Enter để đóng"
    exit 1
  }
  Write-Host "      Máy chủ đã sẵn sàng."
}

if ($man -eq "kiemtra") {
  Write-Host "[2/2] Chế độ kiểm tra — không mở cửa sổ nào."
  exit 0
}

# Mở ở chế độ cửa sổ riêng (--app): không tab, không thanh địa chỉ.
# Dùng ĐÚNG hồ sơ Chrome hằng ngày, không tạo hồ sơ riêng — hồ sơ mới là phải
# cấp lại quyền micro, mà micro là thứ cả màn sale dựa vào.
$ungVien = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)
$trinhDuyet = $ungVien | Where-Object { Test-Path $_ } | Select-Object -First 1

$m = $manHinh[$man]
$duong = $m.trang
# Hướng xoay do CÁI TV quyết định, không đoán được từ đây: TV treo dọc quay cách
# nào thì chữ xuôi theo cách đó. Nên để ngoài file .cmd, đổi một số là xong.
if ($man -eq "tv" -and $xoay -ne "") { $duong = "/?tv=1&xoay=$xoay" }
$diaChi = "http://localhost:$cong$duong"
Write-Host "[2/2] Mở $($m.ten)..."

if ($trinhDuyet) {
  $thamSo = @("--app=$diaChi")
  if ($m.toanManHinh) { $thamSo += "--start-fullscreen" }
  # MÀN TV: cho video TỰ PHÁT CÓ TIẾNG (chủ dự án chốt 22/12/2026).
  # Trình duyệt mặc định chặn tự phát có tiếng khi chưa ai bấm vào trang.
  # Cờ này chỉ ăn khi trình duyệt KHỞI ĐỘNG với nó — Chrome đang mở sẵn bằng
  # hồ sơ thường thì cửa sổ mới nhập vào tiến trình cũ và bỏ qua cờ. Nên TV
  # chạy HỒ SƠ RIÊNG. Ghi chú ở trên dặn đừng tách hồ sơ là vì MICRO của màn
  # sale; màn TV không dùng micro nên tách được.
  if ($man -eq "tv") {
    $hoSoTV = Join-Path $env:LOCALAPPDATA "ShowStream\ho-so-tv"
    $thamSo += "--autoplay-policy=no-user-gesture-required"
    $thamSo += "--user-data-dir=$hoSoTV"
    $thamSo += "--no-first-run"
  }
  Start-Process -FilePath $trinhDuyet -ArgumentList $thamSo
} else {
  Write-Host "      Không thấy Chrome hay Edge — mở bằng trình duyệt mặc định."
  Start-Process $diaChi
}
