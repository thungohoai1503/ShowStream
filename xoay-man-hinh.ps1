# Xoay một màn hình sang dọc hoặc ngang.
#
#   powershell -File xoay-man-hinh.ps1 -Man "\\.\DISPLAY6" -Huong doc
#   powershell -File xoay-man-hinh.ps1 -Man "\\.\DISPLAY6" -Huong ngang
#   powershell -File xoay-man-hinh.ps1 -Man "\\.\DISPLAY6" -Huong doc -ChiThu
#
# Trang web KHÔNG xoay được màn hình thật — không có API nào cho phép, và đó là
# điều đúng đắn. Nhưng server chạy ngay trên máy nên gọi được Win32.
#
# -ChiThu dùng cờ CDS_TEST: hỏi driver xem có chấp nhận không mà KHÔNG đổi gì.

param(
  [Parameter(Mandatory=$true)][string]$Man,
  [Parameter(Mandatory=$true)][ValidateSet("doc","ngang")][string]$Huong,
  # 90 hay 270 tuy man treo quay ve phia nao. Chon nham thi hinh nguoc dau:
  # thanh tab trinh duyet nam duoi day thay vi tren dinh.
  [ValidateSet("90","270")][string]$Goc = "90",
  [switch]$ChiThu
)

$sig = @'
using System;
using System.Runtime.InteropServices;
public class XoayMan {
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Ansi)]
  public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmDeviceName;
    public short dmSpecVersion, dmDriverVersion, dmSize, dmDriverExtra;
    public int dmFields;
    public int dmPositionX, dmPositionY, dmDisplayOrientation, dmDisplayFixedOutput;
    public short dmColor, dmDuplex, dmYResolution, dmTTOption, dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)] public string dmFormName;
    public short dmLogPixels;
    public int dmBitsPerPel, dmPelsWidth, dmPelsHeight, dmDisplayFlags, dmDisplayFrequency;
    public int dmICMMethod, dmICMIntent, dmMediaType, dmDitherType, dmReserved1, dmReserved2, dmPanningWidth, dmPanningHeight;
  }
  [DllImport("user32.dll", CharSet=CharSet.Ansi)] public static extern bool EnumDisplaySettings(string d, int m, ref DEVMODE dm);
  [DllImport("user32.dll", CharSet=CharSet.Ansi)] public static extern int ChangeDisplaySettingsEx(string d, ref DEVMODE dm, IntPtr h, int f, IntPtr p);
}
'@
Add-Type -TypeDefinition $sig -ErrorAction SilentlyContinue

$dm = New-Object XoayMan+DEVMODE
$dm.dmSize = [System.Runtime.InteropServices.Marshal]::SizeOf($dm)
if (-not [XoayMan]::EnumDisplaySettings($Man, -1, [ref]$dm)) {
  Write-Output "LOI: khong doc duoc cau hinh cua $Man"
  exit 2
}

# DMDO_DEFAULT = 0, DMDO_90 = 1, DMDO_270 = 3
$muonDoc = ($Huong -eq "doc")
$huongMuon = if ($muonDoc) { if ($Goc -eq "270") { 3 } else { 1 } } else { 0 }
$huongDang = $dm.dmDisplayOrientation

# So ĐÚNG giá trị hướng, không chỉ so "dọc hay ngang". Lần đầu tôi chỉ so dọc/ngang,
# hậu quả là đang ở 90 mà muốn đổi sang 270 thì bị bỏ qua — người dùng sửa cấu hình
# xong chạy lại vẫn thấy hình ngược đầu, không hiểu vì sao.
if ($huongDang -eq $huongMuon -and -not $ChiThu) {
  Write-Output "BOQUA: $Man da o dung huong roi ($Huong $Goc)"
  exit 0
}

# Đổi giữa dọc và ngang thì phải hoán đổi chiều rộng/cao; đổi 90 sang 270 thì
# KHÔNG, vì cả hai đều dọc — hoán đổi nữa là quay về ngang.
$dm.dmDisplayOrientation = $huongMuon
$dangDoc = ($huongDang -eq 1 -or $huongDang -eq 3)
if ($dangDoc -ne $muonDoc) {
  $w = $dm.dmPelsWidth; $dm.dmPelsWidth = $dm.dmPelsHeight; $dm.dmPelsHeight = $w
}
$dm.dmFields = $dm.dmFields -bor 0x00000080     # DM_DISPLAYORIENTATION

# CDS_TEST=0x02 chỉ hỏi; CDS_UPDATEREGISTRY=0x01 áp dụng và ghi nhớ
$co = if ($ChiThu) { 0x02 } else { 0x01 }
$kq = [XoayMan]::ChangeDisplaySettingsEx($Man, [ref]$dm, [IntPtr]::Zero, $co, [IntPtr]::Zero)

switch ($kq) {
  0  { Write-Output $(if ($ChiThu) { "THU-OK: $Man xoay duoc sang $Huong" } else { "OK: da xoay $Man sang $Huong" }); exit 0 }
  1  { Write-Output "CAN-KHOI-DONG-LAI: $Man"; exit 0 }
  -2 { Write-Output "LOI: driver tu choi che do nay cho $Man"; exit 3 }
  -4 { Write-Output "LOI: driver bao loi khi doi $Man"; exit 4 }
  -5 { Write-Output "LOI: khong ghi duoc cau hinh cho $Man"; exit 5 }
  default { Write-Output "LOI: ma la $kq cho $Man"; exit 6 }
}
