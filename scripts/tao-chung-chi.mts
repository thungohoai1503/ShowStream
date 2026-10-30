/**
 * Tạo chứng chỉ tự ký để chạy HTTPS trong mạng showroom.
 *
 * Chạy: npm run tao:chung-chi
 *
 * VÌ SAO CẦN: điện thoại mở app qua wifi (http://192.168.x.x:3000) thì Chrome và
 * Safari KHÔNG cho mở micro — luật bảo mật của trình duyệt, chỉ địa chỉ localhost
 * mới được miễn. Không có HTTPS thì chế độ một màn (?mot=1) chỉ xem được chứ
 * không nghe được gì.
 *
 * KHÔNG đi đường hầm ra internet (cloudflared, ngrok): máy chủ này phục vụ bảng
 * giá, rổ hàng 50 lô và cả mã nguồn. Chứng chỉ tự ký giữ mọi thứ trong mạng nhà.
 *
 * Đổi lại: lần đầu mở trên điện thoại sẽ có màn cảnh báo "kết nối không riêng
 * tư" — bấm Nâng cao → Tiếp tục. Máy nhớ, các lần sau vào thẳng. Đó là cái giá
 * của chứng chỉ không do hãng nào ký, không phải dấu hiệu hỏng.
 *
 * Chạy lại khi nào: đổi wifi, đổi router, hoặc máy đổi địa chỉ IP. Chứng chỉ ghi
 * sẵn danh sách IP; IP mới không nằm trong đó thì trình duyệt từ chối hẳn chứ
 * không chỉ cảnh báo.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";

const THU_MUC = path.join(import.meta.dirname, "..", ".cert");
const TEP_KHOA = path.join(THU_MUC, "key.pem");
const TEP_CHUNG = path.join(THU_MUC, "cert.pem");

/** Mọi địa chỉ IPv4 thật của máy — điện thoại sẽ gõ một trong số này. */
function diaChiMay(): string[] {
  const ds: string[] = [];
  for (const nhom of Object.values(os.networkInterfaces())) {
    for (const c of nhom || []) {
      if (c.family === "IPv4" && !c.internal) ds.push(c.address);
    }
  }
  return [...new Set(ds)];
}

const ip = diaChiMay();
if (!ip.length) {
  console.warn("⚠️  Máy không có địa chỉ mạng nào — chứng chỉ sẽ chỉ dùng được ở localhost");
}

/**
 * subjectAltName phải liệt kê ĐỦ cả tên lẫn IP.
 *
 * Trình duyệt hiện đại bỏ hẳn trường CN cũ: thiếu SAN là nó từ chối ngay cả khi
 * người dùng bấm chấp nhận. Đây là chỗ dễ mất nửa buổi nhất khi tự ký.
 */
const san = ["DNS:localhost", "IP:127.0.0.1", ...ip.map(a => `IP:${a}`)].join(",");

fs.mkdirSync(THU_MUC, { recursive: true });

const kq = spawnSync("openssl", [
  "req", "-x509", "-nodes",
  "-newkey", "rsa:2048",
  "-keyout", TEP_KHOA,
  "-out", TEP_CHUNG,
  "-days", "825",            // trần của Safari: chứng chỉ dài hơn bị từ chối
  "-subj", "/CN=ShowStream",
  "-addext", `subjectAltName=${san}`,
], { encoding: "utf-8" });

if (kq.error || kq.status !== 0) {
  console.error("✗ Không chạy được openssl.");
  console.error("  Windows: openssl đi kèm Git for Windows — mở Git Bash rồi chạy lại lệnh này.");
  if (kq.stderr) console.error(kq.stderr.trim());
  process.exit(1);
}

const kb = (p: string) => Math.round(fs.statSync(p).size / 1024);
console.log(`✓ Đã tạo chứng chỉ trong .cert/  (key ${kb(TEP_KHOA)} KB · cert ${kb(TEP_CHUNG)} KB)`);
console.log(`  Dùng được cho: localhost${ip.length ? ", " + ip.join(", ") : ""}`);
console.log("");
console.log("Bước tiếp: khởi động lại máy chủ, nó sẽ in địa chỉ https để gõ vào điện thoại.");
console.log("Lần đầu điện thoại sẽ cảnh báo 'kết nối không riêng tư' — bấm Nâng cao → Tiếp tục.");
