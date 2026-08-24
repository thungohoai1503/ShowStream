/**
 * Liệt kê màn hình để biết đặt MAN_TV bằng gì.
 *   npm run xem:man
 */
import { execFileSync } from "child_process";

// Mã hoá base64 UTF-16LE: cách duy nhất truyền lệnh PowerShell nhiều dòng mà
// không vướng dấu nháy qua nhiều lớp shell.
const ps = [
  "Add-Type -AssemblyName System.Windows.Forms",
  "$i = 0",
  "[System.Windows.Forms.Screen]::AllScreens | ForEach-Object { $i++; ",
  "  '{0}|{1}|{2}x{3}|{4}' -f $i, $_.DeviceName, $_.Bounds.Width, $_.Bounds.Height, $_.Primary }",
].join("\n");
const maHoa = Buffer.from(ps, "utf16le").toString("base64");
const ra = execFileSync("powershell", ["-NoProfile", "-EncodedCommand", maHoa]).toString();

console.log("Các màn hình đang nối:\n");
// PowerShell chèn một khối CLIXML báo tiến độ vào đầu luồng — lọc bỏ bằng cách
// chỉ nhận dòng đúng định dạng có dấu gạch đứng.
for (const d of ra.trim().split(/\r?\n/).filter(l => l.includes("|") && l.includes("DISPLAY"))) {
  const [i, ten, cd, chinh] = d.split("|");
  const nhan = chinh === "True" ? "   ← màn chính (thường là laptop)" : "";
  console.log(`  ${i}. ${ten}   ${cd}${nhan}`);
}
console.log(`
Chép tên màn CHIẾU CHO KHÁCH vào .env, nhớ gấp đôi dấu gạch chéo:

    MAN_TV=\\\\.\\DISPLAY6

ĐỪNG khai màn chính — xoay nhầm là bạn phải mò mẫm với một màn hình nằm nghiêng
để sửa lại.`);
