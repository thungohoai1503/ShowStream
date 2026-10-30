/**
 * Thử ghép cặp phòng cho màn so sánh: npm run test:so-sanh
 *
 * Nạp THẲNG hàm thật từ so-sanh.ts, và chạy trên DANH SÁCH CHỦ ĐỀ THẬT lấy từ
 * máy chủ đang chạy (/api/topics) — không dựng dữ liệu giả, vì cái cần kiểm là
 * tên phòng trong SSOT có thật sự trùng nhau giữa các mẫu nhà hay không.
 *
 * Máy chủ chưa chạy thì bỏ qua, báo rõ chứ không coi là đạt.
 */
import { ghepCapPhong, type ChuDeAnh } from "../so-sanh.ts";

const API = process.env.API || "http://localhost:3000";
let chuDe: ChuDeAnh[];
try {
  const r = await fetch(`${API}/api/topics`);
  chuDe = (await r.json() as { topics: ChuDeAnh[] }).topics;
} catch {
  console.error(`✗ Không gọi được ${API}/api/topics — bật máy chủ rồi chạy lại`);
  process.exit(1);
}
console.log(`Đọc ${chuDe.length} chủ đề từ ${API}`);

let truot = 0;
const soKhop = (ten: string, dat: boolean, ghi = "") => {
  if (dat) console.log(`✓ ${ten}`);
  else { truot++; console.error(`✗ ${ten}${ghi ? "\n   " + ghi : ""}`); }
};

// ── Cặp mẫu nhà có đủ phòng ở cả hai bên ──
const cap = ghepCapPhong(chuDe, "Cosmo Gen 2", "Fusion Gen 5", 3);
soKhop("Cosmo Gen 2 ⇄ Fusion Gen 5 ra đúng 3 cặp", cap.length === 3,
  `ra ${cap.length} cặp: ${cap.map(c => c.phong).join(", ")}`);
soKhop("Phòng khách đứng đầu", cap[0]?.phong === "Phòng khách", `đứng đầu là "${cap[0]?.phong}"`);
soKhop("Bếp đứng thứ hai", cap[1]?.phong === "Bếp", `thứ hai là "${cap[1]?.phong}"`);
soKhop("Mỗi cặp có đủ hai ảnh", cap.every(c => !!c.anhA && !!c.anhB));
soKhop("Hai ảnh của một cặp KHÁC nhau", cap.every(c => c.anhA !== c.anhB));
soKhop("Ảnh A thuộc Cosmo, ảnh B thuộc Fusion",
  cap.every(c => c.anhA.includes("Cosmo") && c.anhB.includes("Fusion")),
  cap.map(c => `${c.anhA.slice(0, 20)} | ${c.anhB.slice(0, 20)}`).join("\n   "));

// ── Phòng lẻ KHÔNG được ghép ──
const tatCa = ghepCapPhong(chuDe, "Cosmo Gen 2", "Fusion Gen 5", 99);
const ten = tatCa.map(c => c.phong.toLowerCase());
soKhop("Phòng học (chỉ Fusion có) không bị ghép", !ten.includes("phòng học"));
soKhop("Phòng ngủ 3 (chỉ Cosmo có) không bị ghép", !ten.includes("phòng ngủ 3"));
soKhop("Ghép được từ 8 phòng trở lên", tatCa.length >= 8, `ghép được ${tatCa.length}: ${ten.join(", ")}`);

// ── Mẫu không có trong kho ──
soKhop("Mẫu lạ thì ra rỗng, không nổ", ghepCapPhong(chuDe, "Không Có Mẫu Này", "Fusion Gen 5", 3).length === 0);
soKhop("Danh sách chủ đề rỗng thì ra rỗng", ghepCapPhong([], "Cosmo Gen 2", "Fusion Gen 5", 3).length === 0);

console.log(truot ? `\n${truot} ca trượt` : `\nTất cả đạt`);
process.exit(truot ? 1 : 0);
