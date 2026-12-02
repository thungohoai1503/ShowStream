/**
 * Sinh file slogan.txt để người viết slogan cho từng chủ đề.
 *
 *   npm run tao:slogan           — chỉ IN RA màn hình, không ghi
 *   npm run tao:slogan -- --ghi  — ghi thật vào thư mục dự án
 *
 * Chủ đề CHÍNH (mẫu nhà, không có " - " trong tên) được soạn sẵn một câu gợi ý
 * để người sửa. Chủ đề CON để trống kèm ghi chú: bỏ trống thì nó tự dùng slogan
 * của mẫu nhà cha, nên đa số không cần viết gì.
 *
 * KHÔNG bao giờ ghi đè file đã có — chữ người viết là công của người.
 */
import fs from "fs";
import path from "path";
import { TEP_SLOGAN, SO_CHU_TOI_DA } from "../slogan.ts";

const GHI = process.argv.includes("--ghi");
// Tệp dữ liệu nằm trong du-an/<mã>/ của dự án đang chạy (DU_AN=<mã> để chọn)
import { tepDuAn } from "../du-an.ts";
const DICH = tepDuAn(TEP_SLOGAN);

if (GHI && fs.existsSync(DICH)) {
  console.log(`${TEP_SLOGAN} đã có rồi — không ghi đè.`);
  console.log(`Muốn tạo lại thì đổi tên file cũ đi trước.`);
  process.exit(0);
}

const topics = await (await fetch("http://localhost:3000/api/topics")).json()
  .catch(() => { throw new Error("Không gọi được /api/topics — server chưa chạy?"); });

const ds: { name: string; images: string[] }[] = topics.topics.filter((t: any) => t.images.length > 0);

/**
 * "Chính" = chủ đề KHÔNG kế thừa được từ ai, nên bắt buộc phải có slogan riêng.
 *
 * Không chỉ là "tên không chứa dấu -". Có chủ đề như "Cầu thang xoắn - thang
 * xoắn" mang dấu - nhưng chủ đề cha "Cầu thang xoắn" lại không tồn tại trong
 * thư viện, nên nó chẳng kế thừa được gì và sẽ trống trơn. Lần đầu tôi phân
 * loại theo dấu - và đúng một chủ đề đó bị bỏ rơi: 69/70 có slogan.
 */
const tenCo = new Set(ds.map(t => t.name));
const keThuaDuoc = (ten: string) => {
  const p = ten.split(" - ");
  for (let i = p.length - 1; i > 0; i--) if (tenCo.has(p.slice(0, i).join(" - "))) return true;
  return false;
};
const chinh = ds.filter(t => !keThuaDuoc(t.name));
const con = ds.filter(t => keThuaDuoc(t.name));

const d: string[] = [];
d.push(`# SLOGAN CHO TỪNG CHỦ ĐỀ — câu hiện dưới đáy màn TV cho khách`);
d.push(`#`);
d.push(`# Một chủ đề đúng một slogan, một câu, không xuống dòng trong file.`);
d.push(`# TỐI ĐA ${SO_CHU_TOI_DA} CHỮ. Dài hơn thì TV chỉ hiện 2 dòng rồi cắt cụt.`);
d.push(`# Chủ đề con để TRỐNG thì tự dùng slogan của mẫu nhà cha.`);
d.push(`# Dòng bắt đầu bằng # là ghi chú, máy bỏ qua.`);
d.push(`#`);
d.push(`# Sửa xong LƯU LẠI là server tự nhận, không phải khởi động lại.`);
d.push(`#`);
d.push(`# Câu dưới đây là gợi ý của máy — sửa hết cho ra giọng của công ty.`);
d.push(``);
d.push(`# ═══════════ MẪU NHÀ CHÍNH — nên viết cho hết ═══════════`);
d.push(``);
for (const t of chinh) {
  d.push(`[${t.name}]`);
  d.push(`${t.name} — không gian sống dành cho gia đình bạn.`);
  d.push(``);
}
d.push(`# ═══════════ CHỦ ĐỀ CON — để trống là kế thừa ═══════════`);
d.push(`#`);
d.push(`# ${con.length} mục dưới đây đều đang trống. Chỉ điền khi muốn một câu`);
d.push(`# riêng cho đúng phòng đó, ví dụ bếp hay phòng ngủ master.`);
d.push(``);
for (const t of con) {
  d.push(`[${t.name}]`);
  d.push(``);
}

const ra = d.join("\n");
if (GHI) {
  fs.writeFileSync(DICH, ra, "utf-8");
  console.log(`Đã ghi ${TEP_SLOGAN}`);
} else {
  console.log(ra.split("\n").slice(0, 40).join("\n"));
  console.log(`\n... (còn nữa)\n───\nChưa ghi gì. Thêm -- --ghi để ghi thật.`);
}
console.log(`\n${chinh.length} mẫu nhà chính · ${con.length} chủ đề con để trống`);
