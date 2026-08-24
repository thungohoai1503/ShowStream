/**
 * Tạo sẵn file chon.txt mẫu cho các chủ đề có hơn 3 ảnh.
 *
 *   npm run tao:chon           — chỉ IN RA xem sẽ tạo ở đâu, không ghi gì
 *   npm run tao:chon -- --ghi  — ghi thật vào thư mục ảnh trong SSOT
 *
 * File tạo ra liệt kê MỌI ảnh của chủ đề dưới dạng ghi chú, kèm nhãn cho biết
 * máy đang chọn tấm nào. Việc của người là bỏ dấu # ở ba dòng mình muốn.
 *
 * KHÔNG bao giờ ghi đè file đã có — chọn tay là công của người, mất là mất thật.
 */
import fs from "fs";
import path from "path";
import { TEP_CHON } from "../chon-anh.ts";

const GHI = process.argv.includes("--ghi");

const topics = await (await fetch("http://localhost:3000/api/topics")).json()
  .catch(() => { throw new Error("Không gọi được /api/topics — server chưa chạy?"); });

const SSOT = process.env.SSOT_DIR || "";
let se = 0, boQua = 0;

for (const t of topics.topics) {
  if (t.images.length <= 3) continue;
  // Thư mục ảnh suy từ đường dẫn ảnh đầu tiên
  const thuMucTuongDoi = path.dirname(t.images[0]);
  const thuMuc = SSOT ? path.join(SSOT, thuMucTuongDoi) : null;
  const daCo = thuMuc && fs.existsSync(path.join(thuMuc, TEP_CHON));
  if (daCo) { boQua++; continue; }

  const dangChon = new Set((t.anhChon || []).map((p: string) => path.basename(p)));
  const dong = [
    `# ${t.name} — ${t.images.length} ảnh`,
    `# Bỏ dấu # ở ĐÚNG BA dòng bạn muốn chiếu lên TV. Thứ tự trên xuống là thứ tự chiếu.`,
    `# Dấu ← là ba tấm máy đang tự chọn.`,
    "",
    ...t.images.map((p: string) => {
      const ten = path.basename(p);
      return `# ${ten}${dangChon.has(ten) ? "   ←" : ""}`;
    }),
  ].join("\n") + "\n";

  se++;
  if (GHI && thuMuc) {
    fs.writeFileSync(path.join(thuMuc, TEP_CHON), dong, "utf8");
    console.log(`  đã tạo: ${thuMucTuongDoi}/${TEP_CHON}`);
  } else {
    console.log(`  sẽ tạo: ${thuMucTuongDoi}/${TEP_CHON}  (${t.images.length} ảnh)`);
  }
}

console.log();
console.log(`${se} chủ đề cần chọn tay, ${boQua} chủ đề đã có ${TEP_CHON} (giữ nguyên)`);
if (!GHI) console.log(`\nChưa ghi gì cả. Chạy lại với  --ghi  để tạo thật.`);
if (!SSOT) console.log(`\nCần đặt SSOT_DIR trỏ tới thư mục SSOT thì mới ghi được.`);
