/**
 * Thử bảng giá và màn số chi tiết một lô: npm run test:bang-gia
 *
 * Đọc TÀI LIỆU THẬT trong SSOT, không dựng chữ giả: cái cần kiểm chính là bảng
 * markdown do người soạn có đọc ra số đúng hay không. Tệp lưu
 * tai-lieu-ban-hang.json là bản SSOT đã quét, cùng thứ máy chủ đang dùng.
 *
 * Chưa quét SSOT lần nào thì bỏ qua, báo rõ chứ không coi là đạt.
 */
import fs from "fs";
import path from "path";
import { docBangGia, timLoChiTiet, dongChiTietLo, dongGiaTheoCau, tien, type LoGia } from "../bang-gia.ts";

// Tệp dữ liệu nằm trong du-an/<mã>/ của dự án đang chạy (DU_AN=<mã> để chọn)
import { tepDuAn } from "../du-an.ts";
// Bài thử này kiểm bảng giá NY'AH — ghim dự án, đừng theo dự án máy đang chạy
process.env.DU_AN ||= "nyah-phu-dinh";
const TEP = tepDuAn("tai-lieu-ban-hang.json");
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

// ── MÀN GIÁ dựng bằng code ──
const giaLo42 = dongGiaTheoCau("lô 42 giá bao nhiêu", bang);
soKhop("Gọi đích danh một lô → hai mức giá của lô đó",
  giaLo42?.length === 2 && giaLo42[0].giaTri === tien(bang.find(l => l.ma === 42)!.chuaNT)
    && giaLo42[1].nhan === "Giá gói Air",
  JSON.stringify(giaLo42));

const giaCosmo = dongGiaTheoCau("căn Cosmo Gen 2 giá bao nhiêu", bang);
const conCosmo = bang.filter(l => l.conTrong && l.mau === "Cosmo Gen 2" && l.chuaNT != null);
soKhop("Gọi tên mẫu → mỗi lô còn trống một dòng",
  giaCosmo?.length === conCosmo.length && giaCosmo.every(d => /^Lô \d+$/.test(d.nhan)),
  JSON.stringify(giaCosmo));
soKhop("Dòng giá theo mẫu nói rõ là giá chưa nội thất",
  giaCosmo?.every(d => d.phu === "chưa nội thất") === true);

const giaTrong = dongGiaTheoCau("giá bao nhiêu", bang);
soKhop("Hỏi trống không → bảng giá các lô còn trống",
  giaTrong?.length === bang.filter(l => l.conTrong && l.chuaNT != null).length,
  JSON.stringify(giaTrong?.map(d => d.nhan)));

soKhop("Lô ngoài bảng giá thì không dựng màn giá",
  dongGiaTheoCau("lô 7 giá bao nhiêu", bang)?.length !== 1
    || dongGiaTheoCau("lô 7 giá bao nhiêu", bang)![0].nhan !== "Giá chưa nội thất");

soKhop("Mẫu không còn lô trống thì nhường cho câu chữ",
  dongGiaTheoCau("Office 1 giá bao nhiêu", bang) === undefined,
  JSON.stringify(dongGiaTheoCau("Office 1 giá bao nhiêu", bang)));

soKhop("Hai lô trong một câu → mỗi lô một dòng",
  dongGiaTheoCau("lô 42 với lô 50 giá bao nhiêu", bang)?.length === 2);

console.log(truot ? `\n✗ Trượt ${truot} mục` : "\n✓ Đạt hết");
process.exit(truot ? 1 : 0);
