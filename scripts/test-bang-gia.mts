/**
 * Thử bảng giá và thẻ so sánh số liệu hai lô: npm run test:bang-gia
 *
 * Đọc TÀI LIỆU THẬT trong SSOT, không dựng chữ giả: cái cần kiểm chính là bảng
 * markdown do người soạn có đọc ra số đúng hay không. Tệp lưu
 * tai-lieu-ban-hang.json là bản SSOT đã quét, cùng thứ máy chủ đang dùng.
 *
 * Chưa quét SSOT lần nào thì bỏ qua, báo rõ chứ không coi là đạt.
 */
import fs from "fs";
import path from "path";
import { docBangGia, timCapLo, timLoChiTiet, dongChiTietLo, tien, type LoGia } from "../bang-gia.ts";

const TEP = path.join(import.meta.dirname, "..", "tai-lieu-ban-hang.json");
let taiLieu: { ten: string; chu: string }[];
try {
  taiLieu = JSON.parse(fs.readFileSync(TEP, "utf8")).ds;
} catch {
  console.error(`✗ Chưa có ${path.basename(TEP)} — chạy máy chủ một lần cho nó quét SSOT rồi thử lại`);
  process.exit(1);
}

let truot = 0;
const soKhop = (ten: string, dat: boolean, ghi = "") => {
  if (dat) console.log(`✓ ${ten}`);
  else { truot++; console.error(`✗ ${ten}${ghi ? "\n   " + ghi : ""}`); }
};

// ── Đọc bảng ──
const bang = docBangGia(taiLieu);
console.log(`Đọc ${bang.length} lô có bảng giá: ${bang.map(l => "#" + l.ma).join(", ")}\n`);
soKhop("Đọc được bảng giá", bang.length >= 9, `ra ${bang.length} lô`);

const lo = (ma: number) => bang.find(l => l.ma === ma) as LoGia;
soKhop("Lô 50 là Cosmo Gen 2", lo(50)?.mau === "Cosmo Gen 2", `ra "${lo(50)?.mau}"`);
soKhop("Lô 50 đất 42,92 m² (diện tích BÁN, khác 57 m² của rổ hàng)",
  lo(50)?.dat === 42.92, `ra ${lo(50)?.dat}`);
soKhop("Lô 50 sàn 250 m²", lo(50)?.san === 250, `ra ${lo(50)?.san}`);
soKhop("Lô 50 giá chưa nội thất 11,47 tỷ",
  lo(50)?.chuaNT === 11_470_000_000, `ra ${lo(50)?.chuaNT}`);
soKhop("Lô 50 giá gói Air 11,7976 tỷ",
  lo(50)?.air === 11_797_600_000, `ra ${lo(50)?.air}`);
soKhop("Lô 50 còn trống", lo(50)?.conTrong === true);
soKhop("Lô 1 đã bán", lo(1)?.conTrong === false);
// Ô ghi chữ ("Kèm giá NT mẫu Opus") phải ra null, không được ra 0: 0 đồng in lên
// TV trước mặt khách là một lời hứa máy không được phép đưa ra.
soKhop("Lô 1 không có giá gói Air (ô ghi chữ → null)", lo(1)?.air === null, `ra ${lo(1)?.air}`);
soKhop("Lô 25 không có sàn (ô để gạch → null)", lo(25)?.san === null, `ra ${lo(25)?.san}`);

// ── Đổi tiền ra chữ ──
soKhop("11470000000 → 11,47 tỷ", tien(11_470_000_000) === "11,47 tỷ", tien(11_470_000_000));
soKhop("9710000000 → 9,71 tỷ", tien(9_710_000_000) === "9,71 tỷ", tien(9_710_000_000));
soKhop("null → dấu gạch", tien(null) === "—");

// ── Bắt câu so sánh ──
const the42_50 = timCapLo("lô 42 với lô 50 khác gì nhau", bang)?.the;
soKhop("“lô 42 với lô 50 khác gì nhau” ra thẻ", !!the42_50);
soKhop("Thẻ xếp lô 42 bên A, lô 50 bên B",
  the42_50?.a.ma === 42 && the42_50?.b.ma === 50);
soKhop("Thẻ có 4 dòng chỉ tiêu", the42_50?.dong.length === 4,
  `ra ${the42_50?.dong.length}: ${the42_50?.dong.map(d => d.nhan).join(", ")}`);
soKhop("Lô 42 đất rộng hơn → tô bên A",
  the42_50?.dong[0].hon === "a", `ra ${the42_50?.dong[0].hon}`);
soKhop("Sàn bằng nhau → KHÔNG tô bên nào",
  the42_50?.dong[1].hon === undefined, `ra ${the42_50?.dong[1].hon}`);
// Giá: không tô bên nào, dù chênh gần 2,5 tỷ. Rẻ hơn hay đắt hơn là tốt còn tuỳ
// khách đang cần gì — máy không phán hộ.
soKhop("Giá không tô bên nào",
  the42_50?.dong[2].hon === undefined && the42_50?.dong[3].hon === undefined);
soKhop("Chênh giá 2,489 tỷ", the42_50?.chenh === "Chênh 2,49 tỷ", `ra "${the42_50?.chenh}"`);

soKhop("“so sánh căn 3 và căn 24” ra thẻ", !!timCapLo("so sánh căn 3 và căn 24", bang)?.the);
soKhop("“#23 với #24 cái nào rẻ hơn” ra thẻ — viết dạng #",
  !!timCapLo("lô #23 với lô #24 cái nào rẻ hơn", bang)?.the);

// Lô 23 không có giá Air, lô 24 có → dòng vẫn còn, một bên dấu gạch
const the23_24 = timCapLo("so sánh lô 23 và lô 24", bang)?.the;
soKhop("Một bên thiếu giá Air thì dòng vẫn còn, bên kia ghi gạch",
  the23_24?.dong.some(d => d.nhan === "Giá gói Air" && d.a === "—" && d.b !== "—"),
  JSON.stringify(the23_24?.dong.find(d => d.nhan === "Giá gói Air")));

// Lô 25, 26 đều không có sàn → BỎ hẳn dòng, không in hai dấu gạch
const the25_26 = timCapLo("lô 25 với lô 26", bang)?.the;
soKhop("Cả hai bên trống thì bỏ hẳn dòng đó",
  !the25_26?.dong.some(d => d.nhan === "Sàn sử dụng"),
  `ra ${the25_26?.dong.map(d => d.nhan).join(", ")}`);

// ── Những câu KHÔNG được dựng thẻ ──
soKhop("Hỏi một lô thì không dựng thẻ", !timCapLo("lô 50 giá bao nhiêu", bang));
soKhop("“từ lô 1 đến lô 50” không phải so sánh",
  !timCapLo("diện tích đất thực từng lô 1 đến lô 50", bang));
soKhop("“căn 4 phòng ngủ và căn 3 phòng ngủ” không ăn nhầm số phòng",
  !timCapLo("căn 4 phòng ngủ và căn 3 phòng ngủ khác gì nhau", bang));

// Lô ngoài 9 lô có bảng giá: KHÔNG dựng thẻ, nhưng nói ra là thiếu lô nào —
// sales đang đứng trước khách cần biết vì sao không có thẻ.
const thieu = timCapLo("so sánh lô 7 với lô 50", bang);
soKhop("Lô ngoài bảng giá: không dựng thẻ, có báo thiếu",
  !thieu?.the && thieu?.thieu?.includes(7) === true && thieu?.thieu?.includes(50) === false,
  JSON.stringify(thieu));

// ── MÀN SỐ CỦA MỘT LÔ: "hiển thị chi tiết lô 42" ──
const ct42 = timLoChiTiet("hiển thị chi tiết lô 42", bang);
soKhop("Câu lệnh gọi màn số bắt đúng lô 42 trong bảng giá",
  ct42?.ma === 42 && ct42?.lo?.ma === 42, JSON.stringify(ct42?.ma));

const dong42 = ct42?.lo ? dongChiTietLo(ct42.lo) : [];
soKhop("Màn số một lô có đủ bốn chỉ tiêu, không dòng nào trống",
  dong42.length === 4 && dong42.every(d => d.giaTri !== "—"),
  JSON.stringify(dong42));
soKhop("Giá lô 42 trên màn số lấy đúng bảng giá",
  dong42.find(d => d.nhan === "Giá chưa nội thất")?.giaTri === tien(bang.find(l => l.ma === 42)!.chuaNT),
  JSON.stringify(dong42.find(d => d.nhan === "Giá chưa nội thất")));

soKhop("Nói cách khác vẫn gọi được màn số",
  timLoChiTiet("cho xem thông tin chi tiết căn 50", bang)?.ma === 50 &&
  timLoChiTiet("số liệu lô 23", bang)?.ma === 23);

soKhop("Lô ngoài bảng giá vẫn nhận, nhưng không có dòng giá",
  timLoChiTiet("hiển thị chi tiết lô 7", bang)?.ma === 7 &&
  timLoChiTiet("hiển thị chi tiết lô 7", bang)?.lo === undefined);

soKhop("Câu so sánh hai lô KHÔNG gọi màn số một lô",
  !timLoChiTiet("so sánh chi tiết lô 42 và lô 50", bang));
soKhop("Câu không xin chi tiết thì không gọi màn số",
  !timLoChiTiet("lô 42 giá bao nhiêu", bang));
soKhop("Xin chi tiết mà không nói lô nào thì không gọi",
  !timLoChiTiet("cho xem thông tin chi tiết dự án", bang));
soKhop("“căn 4 phòng ngủ” không bị đọc thành lô 4",
  !timLoChiTiet("thông tin chi tiết căn 4 phòng ngủ", bang));

console.log(truot ? `\n✗ Trượt ${truot} mục` : "\n✓ Đạt hết");
process.exit(truot ? 1 : 0);
