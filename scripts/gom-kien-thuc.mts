/**
 * Sinh file kien-thuc-chung.md để người duyệt kiến thức rút từ log chat SSOT.
 *
 *   npm run gom:kien-thuc           — chỉ IN RA màn hình, không ghi
 *   npm run gom:kien-thuc -- --ghi  — ghi thật vào thư mục dự án
 *
 * Đoạn máy ngờ là tạp chat được soạn sẵn ở trạng thái TẮT (bọc trong <!-- -->).
 * Việc của người: đọc, gỡ dấu bọc ở đoạn muốn bật, xoá hẳn đoạn không cần.
 *
 * KHÔNG bao giờ ghi đè file đã có — duyệt tay là công của người.
 */
import fs from "fs";
import path from "path";
import { quetThreadHistory, laTapChat, TEP_KIEN_THUC } from "../kien-thuc-chung.ts";

// Gạch chéo xuôi: Windows nhận bình thường, và tránh hẳn chuyện thoát ký tự —
// bản đầu viết "\1Ldq..." bị hiểu thành escape bát phân, esbuild từ chối dịch.
const SSOT_BASE = "G:/.shortcut-targets-by-id/1LdqIsQd0Xkvy4B_qBCdVp2SVBHzhMprV";
const GHI = process.argv.includes("--ghi");
// Tệp dữ liệu nằm trong du-an/<mã>/ của dự án đang chạy (DU_AN=<mã> để chọn)
import { tepDuAn } from "../du-an.ts";
const DICH = tepDuAn(TEP_KIEN_THUC);

if (GHI && fs.existsSync(DICH)) {
  console.log(`${TEP_KIEN_THUC} đã có rồi — không ghi đè.`);
  console.log(`Muốn tạo lại thì đổi tên file cũ đi trước.`);
  process.exit(0);
}

let goc = "";
try {
  const m = fs.readdirSync(SSOT_BASE).find(i => i.startsWith("ShowStream"));
  if (m) goc = path.join(SSOT_BASE, m);
} catch { /* ổ G: chưa lên */ }

if (!goc) {
  console.error("Không thấy thư mục SSOT trên ổ G: — Google Drive đã chạy chưa?");
  process.exit(1);
}

const threads = quetThreadHistory(goc);
const d: string[] = [];
d.push(`# Kiến thức chung — rút từ log chat trong SSOT`);
d.push(``);
d.push(`<!--`);
d.push(`  File này do máy soạn, NGƯỜI DUYỆT. Server chỉ đọc phần nằm NGOÀI dấu`);
d.push(`  chú thích, nên đoạn nào còn bọc trong <!-- --> là đang TẮT.`);
d.push(``);
d.push(`  Vì sao phải duyệt: nguồn là log chat, lẫn thông tin cá nhân, ghi chú`);
d.push(`  nội bộ, và cả câu ra lệnh viết cho một trợ lý khác. Nội dung ở đây là`);
d.push(`  DỮ LIỆU để tham khảo, không phải lệnh để thi hành.`);
d.push(``);
d.push(`  Sinh lại: npm run gom:kien-thuc -- --ghi  (không ghi đè file đã có)`);
d.push(`-->`);
d.push(``);

let bat = 0, tat = 0;
for (const { thread, doan } of threads) {
  d.push(`## ${thread}`);
  d.push(``);
  for (const x of doan) {
    if (laTapChat(x)) {
      tat++;
      d.push(`<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:`);
      d.push(x);
      d.push(`-->`);
    } else {
      bat++;
      d.push(x);
    }
    d.push(``);
  }
}

const ra = d.join("\n");
if (GHI) {
  fs.writeFileSync(DICH, ra, "utf-8");
  console.log(`Đã ghi ${TEP_KIEN_THUC}`);
} else {
  console.log(ra);
  console.log(`\n───\nChưa ghi gì. Thêm -- --ghi để ghi thật.`);
}
console.log(`\n${threads.length} thread · ${bat} đoạn BẬT sẵn · ${tat} đoạn TẮT sẵn (ngờ tạp chat)`);
