/**
 * SO SÁNH CĂN — tối đa 3 căn, mỗi căn một ô, chung một hàng trong lưới 9 ô.
 *
 * Khác hẳn tính năng so sánh đã gỡ hôm 13/11/2026. Bản cũ ghép ảnh HAI MẪU NHÀ
 * và chia đôi màn TV. Bản này so theo CĂN (lô), và TV vẫn chiếu TỪNG CĂN MỘT —
 * chủ dự án chốt ngày 20/11/2026: sales bấm phím của ô để chuyển căn, khách
 * không thấy các căn cùng lúc. Nên ở đây chỉ việc chọn ĐÚNG THẺ cho từng căn;
 * màn TV dùng lại những màn đang có.
 *
 * Mọi thứ trong file này là LUẬT CHỮ trên dữ liệu có sẵn, không gọi AI:
 *   - số căn rút từ câu nói
 *   - mẫu nhà, diện tích, giá lấy từ bảng giá và rổ hàng
 *   - số đo phòng lấy từ datasheet của mẫu
 *   - ảnh lấy theo tên chủ đề trong SSOT
 * Nên AI chết thì so sánh vẫn chạy, y như thẻ bản đồ và màn chi tiết lô.
 *
 * File thuần — không đụng máy chủ, không đụng đĩa — để thử được bằng
 * scripts/test-so-sanh-lo.mts mà không phải khởi động gì.
 */
import type { SoLieu, TheChu, TheLoAnh } from "./src/types.ts";
export type { TheLoAnh };

/** Một căn, gộp từ bảng giá (khi có) và rổ hàng. */
export interface LoSoSanh {
  ma: number;
  /** Tên mẫu CHUẨN, trùng tiền tố tên chủ đề ảnh: "Cosmo Gen 2", "Cosmo Gen 1" */
  mau: string;
  /** Diện tích đất bán — bảng giá */
  datThuc?: number;
  /** Diện tích đất theo giấy chứng nhận — rổ hàng */
  datGcn?: number;
  /** Sàn sử dụng — bảng giá */
  sanSuDung?: number;
  /** Sàn theo giấy phép xây dựng — rổ hàng */
  sanGpxd?: number;
  /** Đồng */
  giaChuaNT?: number;
  giaAir?: number;
  /** Diện tích phòng ngủ master ghi trong cột kết cấu của bảng giá, nếu có */
  masterBangGia?: number;
}

/** Một dòng số đo phòng trong datasheet của một mẫu. */
export interface PhongMau { ten: string; m2: number }

export interface ChuDeAnh { name: string; images: string[]; anhChon?: string[] }

export type TheSoSanh = TheLoAnh | TheChu;

export interface KetQuaSoSanh {
  /** Tên hàng trong lưới — cũng là danh tính hàng (themNhom gộp theo tên) */
  ten: string;
  /** Các căn đang so, theo thứ tự ô */
  can: number[];
  o: TheSoSanh[];
  /** Bộ căn mới để nhớ cho câu sau; trống = giữ nguyên bộ cũ */
  boMoi?: number[];
  /** Dữ kiện đưa vào lệnh cho AI, để câu trả lời ở màn sale nói đúng số */
  dukien: string;
  ghiChu?: string;
}

export type CheDo = "mat-tien" | "kich-thuoc" | "gia" | "phong-so" | "phong-anh";

export const SO_CAN_TOI_DA = 3;

// ─────────────────────────────────────────────────────────── rút số căn ──

/**
 * Số đi liền sau mấy chữ này là ĐƠN VỊ hay SỐ ĐẾM, không phải số căn.
 * "4 phòng ngủ", "6 tầng", "11 tỷ", "3 căn này".
 */
const DUOI_KHONG_PHAI_LO = String.raw`(?![\d.,]*\s*(?:phòng|tầng|lầu|m²|m2|m\b|mét|tỷ|triệu|nghìn|người|năm|%|căn|lô|km))`;

/**
 * "căn 42, 3 và 50", "lô 3 với lô 50", "căn số 3".
 *
 * Danh sách cách nhau bằng phẩy là danh sách CĂN, không phải số thập phân:
 * "3 căn 42,3,và 50" là ba căn 42, 3, 50 — không có căn nào số 42,3.
 */
const DANH_SACH_SAU_TU_CAN = new RegExp(
  String.raw`(?:căn|lô)\s*(?:số\s*)?#?\s*(\d{1,2}(?:\s*(?:,|và|với|hay|hoặc|&|/|-)\s*(?:(?:căn|lô)\s*(?:số\s*)?)?\d{1,2})*)` + DUOI_KHONG_PHAI_LO,
  "gi",
);

/** "so với 50", "hơn căn 42" — vế sau của một phép so, có khi không nhắc chữ "căn". */
const SAU_TU_SO_SANH = new RegExp(
  String.raw`(?:so với|hơn|với|và|hay|hoặc)\s*(?:(?:căn|lô)\s*(?:số\s*)?)?(\d{1,2})` + DUOI_KHONG_PHAI_LO,
  "gi",
);

/** Số đứng trần — chỉ tính khi nó thuộc bộ căn đang so ("đẹp nhất so với 50"). */
const SO_TRAN = new RegExp(String.raw`(?<![\d.,])(\d{1,2})` + DUOI_KHONG_PHAI_LO, "g");

/**
 * Các căn được nhắc tới trong câu, theo thứ tự xuất hiện, không trùng.
 *
 * @param coLo   căn này có thật trong dữ liệu không — loại "căn 99"
 * @param boCu   bộ căn đang so, để nhận số trần "so với 50"
 */
export function timCanTrongCau(cau: string, coLo: (ma: number) => boolean, boCu: number[] = []): number[] {
  const thay: { ma: number; viTri: number }[] = [];
  const them = (ma: number, viTri: number) => {
    if (!coLo(ma) || thay.some(t => t.ma === ma)) return;
    thay.push({ ma, viTri });
  };
  // Có chữ "căn/lô" trong câu thì mới tin vế sau của "so với" là số căn
  const coTuCan = /(?:căn|lô)\s*(?:số\s*)?#?\s*\d/i.test(cau);

  for (const m of cau.matchAll(DANH_SACH_SAU_TU_CAN)) {
    for (const so of (m[1].match(/\d{1,2}/g) || [])) them(Number(so), m.index!);
  }
  if (coTuCan) for (const m of cau.matchAll(SAU_TU_SO_SANH)) them(Number(m[1]), m.index!);
  if (boCu.length) {
    for (const m of cau.matchAll(SO_TRAN)) {
      const ma = Number(m[1]);
      if (boCu.includes(ma)) them(ma, m.index!);
    }
  }
  return thay.sort((a, b) => a.viTri - b.viTri).map(t => t.ma);
}

/** "3 căn này", "mấy căn đó", "căn nào" — câu nhắc lại bộ căn đang so. */
const NHAC_LAI_BO = /(?:\d|hai|ba|mấy|các|những|cả)\s*căn\s*(?:này|đó|kia|ấy|trên|vừa rồi)|\bcăn nào\b|\blô nào\b/i;
/** Câu so sánh: "lớn nhất", "rộng hơn", "so với". */
const TU_SO_SANH = /nhất|hơn|so với|bằng nhau|giống nhau|khác nhau|chênh/i;

/**
 * Câu này có phải câu so sánh không, và so những căn nào.
 *
 *   ≥ 2 căn nhắc trong câu       → so đúng mấy căn đó
 *   nhắc lại bộ ("3 căn này")    → so cả bộ đang nhớ
 *   1 căn + "nhất/hơn" + có bộ   → so cả bộ ("căn 50 rộng nhất")
 *
 * Bộ căn chỉ được THAY khi câu nhắc tới căn NGOÀI bộ cũ. "phòng ăn căn 3 so
 * với 50" chỉ so hai căn trong bộ ba — lượt này hai thẻ, nhưng câu sau nói
 * "trong 3 căn này" vẫn phải hiểu là ba căn cũ.
 */
export function chonCan(cau: string, coLo: (ma: number) => boolean, boCu: number[] = []):
  { can: number[]; boMoi?: number[]; vuot: boolean } | null {
  const nhac = timCanTrongCau(cau, coLo, boCu);
  if (nhac.length >= 2) {
    const can = nhac.slice(0, SO_CAN_TOI_DA);
    const ngoaiBo = can.some(m => !boCu.includes(m));
    return { can, boMoi: ngoaiBo ? can : undefined, vuot: nhac.length > SO_CAN_TOI_DA };
  }
  if (boCu.length >= 2) {
    if (NHAC_LAI_BO.test(cau)) return { can: boCu.slice(0, SO_CAN_TOI_DA), vuot: false };
    if (nhac.length === 1 && boCu.includes(nhac[0]) && TU_SO_SANH.test(cau)) {
      return { can: boCu.slice(0, SO_CAN_TOI_DA), vuot: false };
    }
  }
  return null;
}

// ──────────────────────────────────────────────────────────── chế độ ──

/**
 * Phòng — khoá chuẩn + ba cách nhận ra nó.
 *
 *   goi    cách NGƯỜI TA NÓI, rộng tay: "phòng ngủ chính", "master"
 *   chuDe  tên CHỦ ĐỀ ẢNH trong SSOT: "Cosmo Gen 2 - Tầng 4 - phòng ngủ master"
 *   bang   tên DÒNG trong bảng datasheet, chặt tay, khớp từ đầu dòng
 *
 * Phải tách `bang` khỏi `goi`: datasheet có dòng "Sảnh master 4 m²" đứng TRƯỚC
 * "Phòng ngủ master 33.5 m²". Khớp bằng cách nói tắt thì chữ "master" ăn luôn
 * dòng sảnh, và TV in "Phòng ngủ master 4 m²". Bài thử bắt được ngay lần chạy
 * đầu tiên.
 *
 * Thứ tự trong mảng chính là thứ tự ƯU TIÊN khi dựng thẻ số đo phòng: chủ dự
 * án dặn "ưu tiên phòng ngủ".
 */
const PHONG: { khoa: string; ten: string; goi: RegExp; chuDe: RegExp; bang: RegExp }[] = [
  { khoa: "master", ten: "phòng ngủ master", goi: /phòng ngủ\s*(?:master|chính|lớn|bố mẹ)|\bmaster\b/i, chuDe: /phòng ngủ master/i, bang: /^phòng ngủ master/i },
  { khoa: "ngu2", ten: "phòng ngủ 2", goi: /phòng ngủ\s*(?:số\s*)?(?:2|hai)\b/i, chuDe: /phòng ngủ 2/i, bang: /^phòng ngủ 2\b/i },
  { khoa: "ngu3", ten: "phòng ngủ 3", goi: /phòng ngủ\s*(?:số\s*)?(?:3|ba)\b/i, chuDe: /phòng ngủ 3/i, bang: /^phòng ngủ 3\b/i },
  { khoa: "ongba", ten: "phòng ngủ ông bà", goi: /ông bà|phòng ngủ\s*(?:số\s*)?(?:4|bốn)\b/i, chuDe: /phòng ngủ ông bà/i, bang: /^phòng ngủ (?:ông bà|4\b)/i },
  { khoa: "khach", ten: "phòng khách", goi: /phòng khách|sinh hoạt/i, chuDe: /phòng khách/i, bang: /^phòng (?:khách|sinh hoạt)/i },
  { khoa: "bep", ten: "bếp", goi: /\bbếp\b/i, chuDe: /bếp/i, bang: /^(?:phòng )?bếp\b/i },
  { khoa: "an", ten: "phòng ăn", goi: /phòng ăn|chỗ ăn|ăn uống/i, chuDe: /phòng ăn/i, bang: /^phòng ăn/i },
  { khoa: "garage", ten: "garage", goi: /garage|gara|chỗ để xe|chỗ đậu xe/i, chuDe: /garage/i, bang: /^garage/i },
  { khoa: "tam", ten: "phòng tắm", goi: /phòng tắm|\bwc\b|toilet|vệ sinh/i, chuDe: /phòng tắm/i, bang: /^phòng tắm/i },
  { khoa: "san-thuong", ten: "sân thượng", goi: /sân thượng|terrace/i, chuDe: /terrace|sân thượng/i, bang: /^sân thượng/i },
];

/** "phòng ngủ" không kèm số → coi là phòng ngủ master: phòng ngủ khách hỏi nhiều nhất. */
const PHONG_NGU_CHUNG = /phòng ngủ/i;

export function timPhong(cau: string): typeof PHONG[number] | undefined {
  return PHONG.find(p => p.goi.test(cau))
    ?? (PHONG_NGU_CHUNG.test(cau) ? PHONG[0] : undefined);
}

const HOI_DO = /rộng|lớn|nhỏ|hẹp|diện tích|m²|\bm2\b|bao nhiêu mét|mét vuông|to nhất|to hơn/i;
const HOI_GIA = /giá|bao nhiêu tiền|rẻ|đắt|mắc|tiền/i;

export function cheDo(cau: string): { che: CheDo; phong?: typeof PHONG[number] } {
  const phong = timPhong(cau);
  if (phong) return { che: HOI_DO.test(cau) ? "phong-so" : "phong-anh", phong };
  if (HOI_GIA.test(cau)) return { che: "gia" };
  if (HOI_DO.test(cau)) return { che: "kich-thuoc" };
  return { che: "mat-tien" };
}

// ──────────────────────────────────────────────────────────── số liệu ──

const m2 = (n: number) => `${String(Math.round(n * 100) / 100).replace(".", ",")} m²`;

/** Đồng ra chữ: 11470000000 → "11,47 tỷ". Chép gọn từ bang-gia.ts để file này thuần. */
function tien(d: number): string {
  if (d >= 1e9) return `${String(Math.round((d / 1e9) * 100) / 100).replace(".", ",")} tỷ`;
  return `${Math.round(d / 1e6)} triệu`;
}

/**
 * Bốn dòng kích thước, ghi rõ THƯỚC ĐO — chủ dự án chốt ngày 20/11/2026.
 *
 * Phải đủ cả hai thước đo, vì chúng nói ngược nhau: lô 50 có đất thực NHỎ NHẤT
 * trong ba căn 3-42-50 (42,92 m², theo bảng giá) nhưng đất theo giấy chứng
 * nhận LỚN NHẤT (57 m²). Chỉ in một thước là chọn hộ khách một sự thật.
 */
export function dongKichThuoc(l: LoSoSanh): SoLieu[] {
  const d: SoLieu[] = [];
  if (l.datThuc != null) d.push({ nhan: "Đất thực", giaTri: m2(l.datThuc) });
  if (l.datGcn != null) d.push({ nhan: "Đất theo GCN", giaTri: m2(l.datGcn) });
  if (l.sanSuDung != null) d.push({ nhan: "Sàn sử dụng", giaTri: m2(l.sanSuDung) });
  if (l.sanGpxd != null) d.push({ nhan: "Sàn theo GPXD", giaTri: m2(l.sanGpxd) });
  return d;
}

export function dongGia(l: LoSoSanh): SoLieu[] {
  const d: SoLieu[] = [];
  if (l.giaChuaNT != null) d.push({ nhan: "Giá chưa nội thất", giaTri: tien(l.giaChuaNT) });
  if (l.giaAir != null) d.push({ nhan: "Giá gói Air", giaTri: tien(l.giaAir) });
  return d;
}

/**
 * Số đo phòng của một căn — ưu tiên phòng ngủ, phòng khách hỏi lên đầu.
 *
 * Lấy theo MẪU NHÀ, vì kho chỉ có số đo theo mẫu, không có theo từng căn: lô 42
 * và lô 50 cùng mẫu Cosmo Gen 2 thì ra đúng một bộ số. Đó là sự thật của dữ
 * liệu, không phải lỗi — và nó nghĩa là câu "căn 50 phòng ngủ rộng nhất" không
 * có số nào đỡ, vì cả ba căn đều ghi master 35 m² trong bảng giá.
 *
 * Mẫu có datasheet thì lấy datasheet (chi tiết hơn). Không có — như Cosmo đời 1
 * — thì lùi về con số duy nhất bảng giá ghi, và ĐÁNH DẤU nguồn ở dòng phụ: đặt
 * cạnh nhau mà không ghi nguồn thì 35 m² (bảng giá) với 33,5 m² (datasheet)
 * trông như căn này rộng hơn căn kia, trong khi chỉ là hai cách đo.
 */
export function dongPhong(l: LoSoSanh, bangPhong: PhongMau[] | undefined, uuTien?: string): SoLieu[] {
  const thuTu = PHONG.map(p => p.khoa);
  if (uuTien) thuTu.splice(thuTu.indexOf(uuTien), 1), thuTu.unshift(uuTien);

  if (bangPhong?.length) {
    const theoKhoa = new Map<string, PhongMau>();
    for (const r of bangPhong) {
      const p = PHONG.find(x => x.bang.test(r.ten));
      if (p && !theoKhoa.has(p.khoa)) theoKhoa.set(p.khoa, r);
    }
    /**
     * Khách hỏi ĐÍCH DANH một phòng mà mẫu này không có số đo phòng đó → thẻ
     * TRỐNG, không lấy phòng khác lấp vào. Xem chú thích ở nhánh bảng giá dưới.
     */
    if (uuTien && !theoKhoa.has(uuTien)) return [];
    return thuTu
      .filter(k => theoKhoa.has(k))
      .slice(0, 6)
      .map(k => ({ nhan: hoaDau(theoKhoa.get(k)!.ten), giaTri: m2(theoKhoa.get(k)!.m2) }));
  }
  /**
   * Bảng giá chỉ ghi được PHÒNG NGỦ MASTER — nên chỉ dùng khi khách hỏi master
   * hoặc không hỏi phòng nào.
   *
   * Trước đây nhánh này trả master cho mọi câu. Chủ dự án hỏi "diện tích phòng
   * khách lô 3 với lô 42" (20/11/2026): thẻ lô 42 ra phòng sinh hoạt 18 m²,
   * còn thẻ lô 3 ra "Phòng ngủ master 35 m²" — khách hỏi một phòng, TV đặt
   * cạnh nhau hai phòng khác nhau, nhìn như lô 3 có phòng khách gấp đôi.
   */
  if (l.masterBangGia != null && (!uuTien || uuTien === "master")) {
    return [{ nhan: "Phòng ngủ master", giaTri: m2(l.masterBangGia), phu: "theo bảng giá" }];
  }
  return [];
}

const hoaDau = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ──────────────────────────────────────────────────────────────── ảnh ──

const anhDau = (t: ChuDeAnh) => t.anhChon?.[0] ?? t.images[0];

/** Ảnh mặt tiền của mẫu: chủ đề mang ĐÚNG tên mẫu là bộ ảnh ngoại thất. */
export function anhMatTien(mau: string, chuDe: ChuDeAnh[]): string | undefined {
  const t = chuDe.find(c => c.name === mau && c.images.length);
  return t && anhDau(t);
}

/**
 * Ảnh một phòng của mẫu: chủ đề "<mẫu> - Tầng N - <phòng>".
 * Cosmo đời 1 gộp "bếp và phòng ăn" một chủ đề — khớp cả "bếp" lẫn "phòng ăn".
 */
export function anhPhong(mau: string, phong: typeof PHONG[number], chuDe: ChuDeAnh[]): string | undefined {
  const t = chuDe.find(c => c.name.startsWith(`${mau} - `) && phong.chuDe.test(c.name) && c.images.length);
  if (!t) return undefined;
  /**
   * Trong chủ đề GỘP nhiều phòng, ưu tiên tấm có TÊN TỆP trùng tên phòng.
   *
   * Cosmo đời 1 gộp "bếp và phòng ăn" một chủ đề, chín tấm đều tên bep_1…
   * bep_9. Lấy tấm đầu thì ra bep_7 — chụp bàn console với chậu cây, không
   * phải bếp cũng không phải phòng ăn — trong khi bep_8 và bep_9 chụp rõ bàn
   * ăn. Máy không nhìn được ảnh, nhưng đọc được tên: ai đổi bep_8 thành
   * "phong-an_1.jpg" trong SSOT là thẻ phòng ăn tự lấy đúng tấm đó.
   */
  const ten = boDau(phong.ten);
  return t.images.find(a => tenTep(a).includes(ten)) ?? anhDau(t);
}

const boDau = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
/** "…/5. phong-an-2.jpg" → "5 phong an 2 jpg" — để so với "phong an" */
const tenTep = (p: string) => boDau(p.split("/").pop() || "").replace(/[-_.]+/g, " ");

// ──────────────────────────────────────────────────────────── dựng ──

const nhanLo = (l: LoSoSanh) => `Lô ${l.ma} · ${l.mau}`;

const TEN_CHE_DO: Record<CheDo, string> = {
  "mat-tien": "mặt tiền",
  "kich-thuoc": "kích thước",
  "gia": "giá",
  "phong-so": "số đo phòng",
  "phong-anh": "",
};

/** Dữ kiện cho AI: đủ cả hai thước đo, ghi rõ nguồn, mỗi căn một dòng. */
export function dukienChoAi(lo: LoSoSanh[]): string {
  return "So sánh các căn (dữ liệu tra được, mỗi con số kèm thước đo):\n" + lo.map(l => {
    const p: string[] = [`Lô ${l.ma}: mẫu ${l.mau}`];
    if (l.datThuc != null) p.push(`đất thực ${m2(l.datThuc)} (bảng giá)`);
    if (l.datGcn != null) p.push(`đất ${m2(l.datGcn)} theo giấy chứng nhận`);
    if (l.sanSuDung != null) p.push(`sàn sử dụng ${m2(l.sanSuDung)} (bảng giá)`);
    if (l.sanGpxd != null) p.push(`sàn ${m2(l.sanGpxd)} theo giấy phép xây dựng`);
    if (l.giaChuaNT != null) p.push(`giá chưa nội thất ${tien(l.giaChuaNT)}`);
    if (l.masterBangGia != null) p.push(`phòng ngủ master ${m2(l.masterBangGia)} (bảng giá)`);
    return "- " + p.join("; ");
  }).join("\n") + "\nĐất thực và đất theo GCN là hai thước đo khác nhau — so căn nào lớn hơn thì phải nói theo thước đo nào.";
}

/**
 * Dựng một hàng so sánh. Trả null nếu câu không phải câu so sánh.
 *
 * @param layLo     tra một căn theo số — null nếu không có
 * @param phongCua  bảng số đo phòng của một mẫu
 */
export function dungSoSanh(
  cau: string,
  boCu: number[],
  layLo: (ma: number) => LoSoSanh | null,
  phongCua: (mau: string) => PhongMau[] | undefined,
  chuDe: ChuDeAnh[],
): KetQuaSoSanh | null {
  const chon = chonCan(cau, ma => !!layLo(ma), boCu);
  if (!chon) return null;
  const lo = chon.can.map(layLo).filter((l): l is LoSoSanh => !!l);
  if (lo.length < 2) return null;

  const { che, phong } = cheDo(cau);
  const danhSo = lo.map(l => l.ma).join(" · ");
  const ten = che === "phong-anh"
    ? `So sánh ${phong!.ten} · lô ${danhSo}`
    : `So sánh lô ${danhSo} — ${TEN_CHE_DO[che]}`;

  const o: TheSoSanh[] = lo.map(l => {
    if (che === "mat-tien" || che === "phong-anh") {
      const anhP = che === "phong-anh" ? anhPhong(l.mau, phong!, chuDe) : undefined;
      const anh = anhP ?? anhMatTien(l.mau, chuDe) ?? "";
      return {
        loai: "lo-anh" as const, ma: l.ma, mau: l.mau, anh,
        phong: anhP ? phong!.ten : undefined,
        chuThich: che === "phong-anh" && !anhP ? `chưa có ảnh ${phong!.ten} — đang hiện mặt tiền` : undefined,
      };
    }
    const soLieu = che === "kich-thuoc" ? dongKichThuoc(l)
      : che === "gia" ? dongGia(l)
      : dongPhong(l, phongCua(l.mau), phong?.khoa);
    const chu = soLieu.length
      ? `${nhanLo(l)}: ${soLieu.map(s => `${s.nhan.toLowerCase()} ${s.giaTri}${s.phu ? ` (${s.phu})` : ""}`).join(", ")}.`
      : `${nhanLo(l)}: chưa có ${che === "phong-so" && phong ? `số đo ${phong.ten}` : TEN_CHE_DO[che]} trong dữ liệu.`;
    return { loai: "chu" as const, chu, soLieu: soLieu.length ? soLieu : undefined, nhanSo: nhanLo(l), tenChuDe: ten };
  });

  return {
    ten, o,
    can: lo.map(l => l.ma),
    boMoi: chon.boMoi,
    dukien: dukienChoAi(lo),
    ghiChu: chon.vuot ? `Chỉ so tối đa ${SO_CAN_TOI_DA} căn — lấy ${SO_CAN_TOI_DA} căn nhắc trước` : undefined,
  };
}

/**
 * Đọc bảng số đo phòng từ một datasheet dạng markdown:
 *   | Phòng ngủ master | 33.5 m² | |
 * Không có bảng thì trả rỗng.
 */
export function docBangPhong(chu: string): PhongMau[] {
  const ra: PhongMau[] = [];
  for (const d of chu.split(/\r?\n/)) {
    const m = d.match(/^\s*\|\s*([^|]+?)\s*\|\s*(\d+(?:[.,]\d+)?)\s*m²\s*\|/);
    if (!m) continue;
    ra.push({ ten: m[1].trim(), m2: Number(m[2].replace(",", ".")) });
  }
  return ra;
}

/** "Phòng ngủ Master rộng 35m²" trong cột kết cấu của bảng giá. */
export function masterTuKetCau(ketCau: string | undefined): number | undefined {
  const m = (ketCau || "").match(/phòng ngủ master[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*m²/i);
  return m ? Number(m[1].replace(",", ".")) : undefined;
}
