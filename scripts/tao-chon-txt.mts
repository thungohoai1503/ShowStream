/**
 * Sinh file chon-anh.txt để người chọn 3 ảnh cho từng chủ đề.
 *
 *   npm run tao:chon           — chỉ IN RA màn hình, không ghi
 *   npm run tao:chon -- --ghi  — ghi thật vào thư mục dự án
 *
 * File sinh ra liệt kê MỌI ảnh của mỗi chủ đề dưới dạng ghi chú, đánh dấu ← ở
 * ba tấm máy đang tự chọn. Việc của người là bỏ dấu # ở ba dòng mình muốn.
 *
 * Ghi vào THƯ MỤC DỰ ÁN chứ không phải cạnh ảnh: thư mục SSOT trên Google Drive
 * là chỉ đọc, thử ghi trả về EPERM.
 *
 * KHÔNG bao giờ ghi đè file đã có — chọn tay là công của người.
 */
import fs from "fs";
import path from "path";
import { TEP_CHON } from "../chon-anh.ts";

const GHI = process.argv.includes("--ghi");
// Tệp dữ liệu nằm trong du-an/<mã>/ của dự án đang chạy (DU_AN=<mã> để chọn)
import { tepDuAn } from "../du-an.ts";
const DICH = tepDuAn(TEP_CHON);

if (GHI && fs.existsSync(DICH)) {
  console.log(`${TEP_CHON} đã có rồi — không ghi đè.`);
  console.log(`Muốn tạo lại thì đổi tên file cũ đi trước.`);
  process.exit(0);
}

const topics = await (await fetch("http://localhost:3000/api/topics")).json()
  .catch(() => { throw new Error("Không gọi được /api/topics — server chưa chạy?"); });

const canChon = topics.topics.filter((t: any) => t.images.length > 3);

const dong: string[] = [
  `# CHỌN ẢNH LÊN TV`,
  `#`,
  `# Mỗi chủ đề một mục. Bỏ dấu # ở ĐÚNG BA dòng bạn muốn chiếu.`,
  `# Thứ tự trên xuống là thứ tự chiếu.`,
  `# Dấu ← là ba tấm máy đang tự chọn — để nguyên cũng được.`,
  `#`,
  `# Chỉ liệt kê ${canChon.length} chủ đề có hơn 3 ảnh; các chủ đề khác lấy hết, không cần chọn.`,
  `# Sửa xong khởi động lại server là có hiệu lực.`,
  ``,
];

for (const t of canChon) {
  const dangChon = new Set((t.anhChon || []).map((p: string) => path.basename(p)));
  dong.push(`[${t.name}]`);
  for (const p of t.images) {
    const ten = path.basename(p);
    dong.push(`# ${ten}${dangChon.has(ten) ? "   ←" : ""}`);
  }
  dong.push("");
}

const noiDung = dong.join("\n");
if (GHI) {
  fs.writeFileSync(DICH, noiDung, "utf8");
  console.log(`Đã tạo ${TEP_CHON} — ${canChon.length} chủ đề, ${canChon.reduce((s: number, t: any) => s + t.images.length, 0)} ảnh.`);
  console.log(`Mở file lên, bỏ dấu # ở ba dòng mỗi mục.`);
} else {
  console.log(noiDung.split("\n").slice(0, 24).join("\n"));
  console.log(`...`);
  console.log(`\n${canChon.length} chủ đề cần chọn. Chưa ghi gì — thêm  -- --ghi  để tạo thật.`);
}
