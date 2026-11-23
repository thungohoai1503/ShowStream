/**
 * Thử so sánh căn (so-sanh-lo.ts) bằng ĐÚNG kịch bản chủ dự án đưa ngày
 * 20/11/2026, trên số thật của lô 3, 42, 50.
 *
 * Chạy: npm run test:so-sanh-lo
 */
import {
  dungSoSanh, timCanTrongCau, chonCan, cheDo, docBangPhong, masterTuKetCau,
  type LoSoSanh, type ChuDeAnh,
} from "../so-sanh-lo.ts";

// ── Số thật, chép từ bảng giá (05_ThongTinCacLo.md) và rổ hàng (RH v12.xlsx) ──
const LO: Record<number, LoSoSanh> = {
  3:  { ma: 3,  mau: "Cosmo Gen 1", datThuc: 56.37, datGcn: 49,   sanSuDung: 175, sanGpxd: 211,    giaChuaNT: 9_710_000_000,  giaAir: 9_957_800_000,  masterBangGia: 35 },
  42: { ma: 42, mau: "Cosmo Gen 2", datThuc: 43.75, datGcn: 43.8, sanSuDung: 250, sanGpxd: 217,    giaChuaNT: 8_981_000_000,  giaAir: 9_277_100_000,  masterBangGia: 35 },
  50: { ma: 50, mau: "Cosmo Gen 2", datThuc: 42.92, datGcn: 57,   sanSuDung: 250, sanGpxd: 249.32, giaChuaNT: 11_470_000_000, giaAir: 11_797_600_000, masterBangGia: 35 },
  // Lô có trong rổ hàng nhưng không có trong bảng giá — chỉ có số giấy tờ
  7:  { ma: 7,  mau: "Fusion Gen 5", datGcn: 52, sanGpxd: 230 },
};
const layLo = (ma: number) => LO[ma] ?? null;
const coLo = (ma: number) => !!LO[ma];

// Bảng phòng: chép đúng dạng bảng trong datasheet Cosmo Gen 2
const DATASHEET_GEN2 = `
| Garage | 21.5 m² | |
| Phòng sinh hoạt | 18 m² | |
| Phòng ngủ ông bà | 21 m² | |
| Bếp | 17.5 m² | Bếp + Phòng ăn = 35 m² |
| Phòng ăn | 17.5 m² | |
| Sảnh master | 4 m² | Sảnh master + Phòng ngủ master = 37.5 m² |
| Phòng ngủ master | 33.5 m² | |
| Phòng ngủ 2 | 16 m² | |
| Phòng ngủ 3 | 11.3 m² | |`;
const PHONG: Record<string, ReturnType<typeof docBangPhong>> = { "Cosmo Gen 2": docBangPhong(DATASHEET_GEN2) };
const phongCua = (mau: string) => PHONG[mau];

const CHU_DE: ChuDeAnh[] = [
  { name: "Cosmo Gen 2", images: ["g2/mat-tien.jpg"] },
  { name: "Cosmo Gen 2 - Tầng 3 - phòng ăn", images: ["g2/phong-an.jpg"] },
  { name: "Cosmo Gen 2 - Tầng 4 - phòng ngủ master", images: ["g2/master.jpg"] },
  { name: "Cosmo Gen 1", images: ["g1/mat-tien.jpg"], anhChon: ["g1/mat-tien-chon.jpg"] },
  { name: "Cosmo Gen 1 - Tầng 2 - bếp và phòng ăn", images: ["g1/bep-an.jpg"] },
  { name: "Fusion Gen 5", images: ["f5/mat-tien.jpg"] },
];

let hong = 0;
const kiem = (ten: string, dat: boolean, chiTiet = "") => {
  if (!dat) hong++;
  console.log(`${dat ? "OK  " : "HONG"} ${ten}${chiTiet ? "  — " + chiTiet : ""}`);
};

// ════════════════════════════════════════ KỊCH BẢN CỦA CHỦ DỰ ÁN, theo thứ tự ══
console.log("── Kịch bản chủ dự án ──");
let bo: number[] = [];

// 1. "để em cho chị xem 3 căn 42,3,và 50 nha" → 3 thẻ, ảnh mặt tiền, mỗi thẻ 1 tấm
{
  const k = dungSoSanh("để em cho chị xem 3 căn 42,3,và 50 nha", bo, layLo, phongCua, CHU_DE)!;
  kiem("1. nhận ra câu so sánh", !!k);
  kiem("1. đúng 3 căn, đúng thứ tự nói", JSON.stringify(k.o.map(o => o.loai === "lo-anh" ? o.ma : 0)) === "[42,3,50]",
    JSON.stringify(k.o.map(o => (o as any).ma)));
  kiem("1. số 3 trong \"3 căn\" là SỐ ĐẾM, không thành căn thứ tư", k.o.length === 3);
  kiem("1. cả ba là thẻ ảnh", k.o.every(o => o.loai === "lo-anh"));
  kiem("1. ảnh mặt tiền đúng mẫu", (k.o[1] as any).anh === "g1/mat-tien-chon.jpg" && (k.o[0] as any).anh === "g2/mat-tien.jpg",
    k.o.map(o => (o as any).anh).join(" | "));
  kiem("1. nhớ bộ căn mới", JSON.stringify(k.boMoi) === "[42,3,50]");
  bo = k.boMoi!;
}

// 2. "trong 3 căn này căn số 50 lớn nhất đó chị" → 3 thẻ số kích thước
{
  const k = dungSoSanh("trong 3 căn này căn số 50 lớn nhất đó chị", bo, layLo, phongCua, CHU_DE)!;
  kiem("2. nhận ra câu so sánh (nhắc lại bộ)", !!k);
  kiem("2. so cả bộ ba căn", k?.o.length === 3);
  kiem("2. thẻ số liệu, không phải ảnh", k?.o.every(o => o.loai === "chu"));
  const l50 = k.o.find(o => o.loai === "chu" && o.nhanSo?.startsWith("Lô 50")) as any;
  kiem("2. lô 50 có đủ BỐN thước đo", l50?.soLieu?.length === 4, l50?.soLieu?.map((s: any) => `${s.nhan} ${s.giaTri}`).join(" · "));
  kiem("2. đất thực lô 50 = 42,92 m² (nhỏ nhất — không giấu)", l50?.soLieu?.[0]?.giaTri === "42,92 m²");
  kiem("2. đất theo GCN lô 50 = 57 m²", l50?.soLieu?.[1]?.giaTri === "57 m²");
  kiem("2. KHÔNG đổi bộ căn", k.boMoi === undefined);
}

// 3. "chị thích phòng ngủ chính, thì căn 50 rộng nhất rồi" → số đo phòng, ưu tiên phòng ngủ
{
  const k = dungSoSanh("chị thích phòng ngủ chính, thì căn 50 rộng nhất rồi", bo, layLo, phongCua, CHU_DE)!;
  kiem("3. nhận ra câu so sánh (1 căn + \"nhất\")", !!k);
  kiem("3. so cả bộ ba căn", k?.o.length === 3);
  const l42 = k.o.find(o => o.loai === "chu" && o.nhanSo?.startsWith("Lô 42")) as any;
  const l3 = k.o.find(o => o.loai === "chu" && o.nhanSo?.startsWith("Lô 3")) as any;
  kiem("3. dòng ĐẦU là phòng ngủ master", l42?.soLieu?.[0]?.nhan === "Phòng ngủ master", l42?.soLieu?.[0]?.nhan);
  kiem("3. master Gen 2 lấy datasheet = 33,5 m²", l42?.soLieu?.[0]?.giaTri === "33,5 m²");
  kiem("3. sau master là các phòng ngủ khác", l42?.soLieu?.slice(1, 4).every((s: any) => /phòng ngủ/i.test(s.nhan)),
    l42?.soLieu?.map((s: any) => s.nhan).join(" · "));
  kiem("3. Gen 1 không có datasheet → lùi về bảng giá, GHI NGUỒN", l3?.soLieu?.[0]?.giaTri === "35 m²" && l3?.soLieu?.[0]?.phu === "theo bảng giá");
  kiem("3. tối đa 6 dòng", (l42?.soLieu?.length ?? 0) <= 6);
}

// 4. "phòng ăn ở căn số 3 chắc là đẹp nhất so với 50" → 2 thẻ, ảnh phòng ăn
{
  const k = dungSoSanh("phòng ăn ở căn số 3 chắc là đẹp nhất so với 50", bo, layLo, phongCua, CHU_DE)!;
  kiem("4. nhận ra câu so sánh", !!k);
  kiem("4. đúng HAI căn: 3 và 50", JSON.stringify(k?.o.map(o => (o as any).ma)) === "[3,50]", JSON.stringify(k?.o.map(o => (o as any).ma)));
  kiem("4. thẻ ảnh phòng ăn đúng mẫu", (k.o[0] as any).anh === "g1/bep-an.jpg" && (k.o[1] as any).anh === "g2/phong-an.jpg",
    k.o.map(o => (o as any).anh).join(" | "));
  kiem("4. KHÔNG thu hẹp bộ ba căn đang nhớ", k.boMoi === undefined);
}

// ════════════════════════════════════════════════════════ CA BIÊN ══
console.log("\n── Ca biên ──");

kiem("không phải so sánh: \"lô 42 giá bao nhiêu\"", dungSoSanh("lô 42 giá bao nhiêu", [], layLo, phongCua, CHU_DE) === null);
kiem("không phải so sánh: \"căn 50 có 4 phòng ngủ\" (4 là số phòng)",
  JSON.stringify(timCanTrongCau("căn 50 có 4 phòng ngủ", coLo)) === "[50]");
kiem("\"6 tầng\", \"11 tỷ\" không thành số căn",
  JSON.stringify(timCanTrongCau("căn 42 cao 6 tầng giá 11 tỷ", coLo)) === "[42]");
kiem("căn không có thật (99) bị loại",
  JSON.stringify(timCanTrongCau("so sánh căn 42 với căn 99", coLo)) === "[42]");
kiem("\"căn 3 so với 50\" — không cần bộ cũ",
  JSON.stringify(chonCan("căn 3 so với 50", coLo)?.can) === "[3,50]");
kiem("\"lô 42 với lô 50\"",
  JSON.stringify(chonCan("lô 42 với lô 50", coLo)?.can) === "[42,50]");
kiem("1 căn, không có bộ cũ → không so", chonCan("căn 50 rộng nhất", coLo) === null);
kiem("bốn căn → lấy 3, báo vượt", (() => { const c = chonCan("so căn 3, 42, 50 và 7", coLo); return c?.can.length === 3 && c.vuot; })());
kiem("nhắc căn ngoài bộ → thay bộ",
  JSON.stringify(chonCan("căn 7 với căn 42", coLo, [42, 3, 50])?.boMoi) === "[7,42]");

kiem("chế độ: \"cho xem 3 căn\" → mặt tiền", cheDo("cho xem 3 căn 42, 3, 50").che === "mat-tien");
kiem("chế độ: \"lớn nhất\" → kích thước", cheDo("căn 50 lớn nhất").che === "kich-thuoc");
kiem("chế độ: \"rẻ nhất\" → giá", cheDo("căn nào rẻ nhất").che === "gia");
kiem("chế độ: \"phòng ngủ chính rộng\" → số đo phòng", cheDo("phòng ngủ chính căn 50 rộng nhất").che === "phong-so");
kiem("chế độ: \"phòng ăn đẹp\" → ảnh phòng", cheDo("phòng ăn căn 3 đẹp nhất").che === "phong-anh");

{
  const k = dungSoSanh("so sánh căn 42 với căn 7", [], layLo, phongCua, CHU_DE)!;
  const l7 = k.o.find(o => (o as any).ma === 7) as any;
  kiem("lô ngoài bảng giá: chỉ có ảnh mặt tiền của mẫu mình", l7?.anh === "f5/mat-tien.jpg");
}
{
  const k = dungSoSanh("căn 42 với căn 7 cái nào lớn hơn", [], layLo, phongCua, CHU_DE)!;
  const l7 = k.o.find(o => (o as any).nhanSo?.startsWith("Lô 7")) as any;
  kiem("lô ngoài bảng giá: chỉ hai dòng giấy tờ, không bịa số bảng giá", l7?.soLieu?.length === 2,
    l7?.soLieu?.map((s: any) => s.nhan).join(" · "));
}
{
  const k = dungSoSanh("phòng ăn căn 42 với căn 7", [], layLo, phongCua, CHU_DE)!;
  const l7 = k.o.find(o => (o as any).ma === 7) as any;
  kiem("thiếu ảnh phòng → lùi về mặt tiền VÀ nói ra", l7?.anh === "f5/mat-tien.jpg" && /chưa có ảnh phòng ăn/.test(l7?.chuThich ?? ""), l7?.chuThich);
}

{
  // Chủ đề GỘP: tên tệp trùng tên phòng thì được ưu tiên hơn tấm máy chọn đầu
  const gop: ChuDeAnh[] = [{ name: "Cosmo Gen 1 - Tầng 2 - bếp và phòng ăn",
    images: ["x/bep_7.jpg", "x/bep_2.jpg", "x/phong-an_1.jpg"], anhChon: ["x/bep_7.jpg"] }];
  const lo1 = { ...LO[3] };
  const k = dungSoSanh("phòng ăn căn 3 với căn 42", [], ma => ma === 3 ? lo1 : layLo(ma), phongCua, [...gop, ...CHU_DE])!;
  kiem("chủ đề gộp: ưu tiên tệp tên \"phong-an\" cho thẻ phòng ăn", (k.o[0] as any).anh === "x/phong-an_1.jpg", (k.o[0] as any).anh);
  const k2 = dungSoSanh("bếp căn 3 với căn 42", [], ma => ma === 3 ? lo1 : layLo(ma), phongCua, [...gop, ...CHU_DE])!;
  kiem("chủ đề gộp: hỏi bếp thì lấy tệp tên \"bep\"", (k2.o[0] as any).anh === "x/bep_7.jpg", (k2.o[0] as any).anh);
}

{
  // Hỏi ĐÍCH DANH một phòng mà mẫu không có số đo phòng đó → thẻ trống,
  // KHÔNG lấy phòng khác lấp vào (lỗi bắt được 20/11/2026)
  const k = dungSoSanh("diện tích phòng khách lô 3 với lô 42 cái nào rộng hơn", [], layLo, phongCua, CHU_DE)!;
  const l3 = k.o.find(o => (o as any).nhanSo?.startsWith("Lô 3")) as any;
  const l42 = k.o.find(o => (o as any).nhanSo?.startsWith("Lô 42")) as any;
  kiem("hỏi phòng khách: lô 3 (không có số) KHÔNG hiện master thay vào", !l3?.soLieu, l3?.soLieu?.[0]?.nhan);
  kiem("hỏi phòng khách: thẻ trống nói rõ thiếu phòng khách", /chưa có số đo phòng khách/.test(l3?.chu ?? ""), l3?.chu);
  kiem("hỏi phòng khách: lô 42 dòng đầu là phòng sinh hoạt", l42?.soLieu?.[0]?.nhan === "Phòng sinh hoạt", l42?.soLieu?.[0]?.nhan);
  const kb = dungSoSanh("so sánh diện tích bếp lô 42 với lô 50", [], layLo, phongCua, CHU_DE)!;
  kiem("hỏi bếp: dòng đầu là bếp", (kb.o[0] as any).soLieu?.[0]?.nhan === "Bếp", (kb.o[0] as any).soLieu?.[0]?.nhan);
  const km = dungSoSanh("phòng ngủ master lô 3 với lô 42 rộng bao nhiêu", [], layLo, phongCua, CHU_DE)!;
  kiem("hỏi master: Gen 1 vẫn lùi về bảng giá", (km.o[0] as any).soLieu?.[0]?.giaTri === "35 m²");
}

kiem("đọc master từ cột kết cấu bảng giá",
  masterTuKetCau("Mẫu nhà phố cao cấp: Mặt tiền rộng 5m, Phòng ngủ Master rộng 35m². Kết cấu: ...") === 35);
kiem("đọc bảng phòng datasheet: 9 dòng", PHONG["Cosmo Gen 2"].length === 9);

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt");
if (hong) process.exit(1);
