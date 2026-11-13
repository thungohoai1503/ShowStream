/**
 * BẢNG GIÁ CHI TIẾT từng lô — đọc từ 05_ThongTinCacLo.md trong SSOT, để dựng thẻ
 * SO SÁNH SỐ LIỆU HAI LÔ.
 *
 * Vì sao cần một kho riêng chứ không dùng rổ hàng (RH v*.xlsx): hai bảng đo hai
 * kiểu, và câu "lô 42 với lô 50 khác gì" là câu hỏi về GIÁ.
 *   rổ hàng  → đất theo giấy chứng nhận, sàn theo giấy phép xây dựng (50 lô)
 *   bảng giá → diện tích đất BÁN, sàn SỬ DỤNG, và giá (9 lô)
 * Lô 50: 57 m² ở rổ hàng, 42,92 m² ở bảng giá. Không bên nào sai — trộn hai bên
 * vào một cột mới là sai. Thẻ này lấy TRỌN một nguồn: bảng giá.
 *
 * Chỉ 9 lô có bảng giá chi tiết; 41 lô còn lại đã bán hoặc giữ chỗ tính đến
 * tháng 5/2026 nên tài liệu không ghi giá. Hỏi so sánh một lô ngoài 9 lô đó thì
 * thẻ KHÔNG dựng, và nói ra lý do — thà sales biết là không có số còn hơn nhận
 * một cột trống hoặc một con số lấy từ chỗ khác.
 *
 * Đọc từ CHỮ của tài liệu (rổ taiLieuBanHang) chứ không mở lại tệp: SSOT quét
 * một lần, mọi thứ dùng chung bản chữ đó, và bấm "Quét lại" là bảng này mới theo.
 */

/** Một lô trong bảng giá. null = tài liệu để trống ô đó, KHÔNG phải số 0. */
export interface LoGia {
  ma: number;
  mau: string;
  /** Diện tích đất bán, m² */
  dat: number | null;
  /** Sàn sử dụng, m² */
  san: number | null;
  /** Giá chưa nội thất, đồng */
  chuaNT: number | null;
  /** Giá gói Air, đồng */
  air: number | null;
  conTrong: boolean;
}

/** Một dòng chỉ tiêu trên màn so sánh — hai con số đã sẵn chữ để in. */
export interface DongSoLo {
  nhan: string;
  a: string;
  b: string;
  /** Bên nào nhiều hơn. Chỉ đặt cho chỉ tiêu mà "nhiều hơn" nghĩa là "hơn". */
  hon?: "a" | "b";
}

/**
 * Thẻ so sánh số liệu hai lô. Khớp với TheSoLieuLo trong src/types.ts — giao
 * diện khai lại hình dạng này, y như cách thẻ bản đồ đang làm.
 */
export interface TheSoLieuLo {
  loai: "so-lieu-lo";
  a: { ma: number; mau: string; conTrong: boolean };
  b: { ma: number; mau: string; conTrong: boolean };
  dong: DongSoLo[];
  /** "Chênh 2,49 tỷ" — chỉ có khi cả hai lô đều ghi giá chưa nội thất */
  chenh?: string;
}

/** Số trong ô bảng: "**57.24 m²**" → 57.24; "-" hay chữ thường → null. */
function soTrongO(o: string): number | null {
  const sach = o.replace(/\*/g, "").trim();
  const m = sach.match(/(\d+(?:[.,]\d+)?)\s*m²/i) || sach.match(/^(\d+(?:[.,]\d+)?)$/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Tiền trong ô bảng: "14,443,000,000 đ" → 14443000000. Chữ thì null. */
function tienTrongO(o: string): number | null {
  const sach = o.replace(/\*/g, "").trim();
  const m = sach.match(/([\d.,]{9,})\s*đ/);
  if (!m) return null;
  const n = Number(m[1].replace(/[.,]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Cắt một dòng bảng markdown thành các ô. */
const oCuaDong = (d: string) => d.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map(x => x.trim());

/**
 * ĐỌC BẢNG bằng TÊN CỘT, không bằng vị trí.
 *
 * Tài liệu này do người soạn và vẫn đang được sửa; thêm một cột vào giữa là mọi
 * chỉ số đếm tay lệch hết, mà lệch kiểu đó thì không báo lỗi — nó đọc giá ở cột
 * tình trạng rồi ra null, thẻ trống trơn mà chẳng ai biết vì sao.
 */
function cotTheoTen(dongTieuDe: string): Record<string, number> {
  const ra: Record<string, number> = {};
  oCuaDong(dongTieuDe).forEach((o, i) => {
    const t = o.toLowerCase();
    if (/mã lô/.test(t)) ra.ma = i;
    else if (/mẫu nhà/.test(t) && ra.mau === undefined) ra.mau = i;
    else if (/diện tích đất/.test(t)) ra.dat = i;
    else if (/sàn/.test(t)) ra.san = i;
    else if (/chưa nt|chưa nội thất/.test(t)) ra.chuaNT = i;
    else if (/gói air/.test(t)) ra.air = i;
    else if (/tình trạng/.test(t)) ra.trang = i;
  });
  return ra;
}

/** Rút bảng giá từ chữ của tài liệu bán hàng. Không thấy bảng thì trả rỗng. */
export function docBangGia(cacTaiLieu: { ten: string; chu: string }[]): LoGia[] {
  for (const tl of cacTaiLieu) {
    const dong = (tl.chu || "").split(/\r?\n/);
    const iTieuDe = dong.findIndex(d => d.includes("|") && /mã lô/i.test(d));
    if (iTieuDe < 0) continue;
    const cot = cotTheoTen(dong[iTieuDe]);
    if (cot.ma === undefined || cot.chuaNT === undefined) continue;

    const ds: LoGia[] = [];
    for (const d of dong.slice(iTieuDe + 1)) {
      if (!d.trim().startsWith("|")) continue;
      const o = oCuaDong(d);
      const ma = Number((o[cot.ma] || "").replace(/[*#\s]/g, ""));
      if (!Number.isInteger(ma) || ma < 1 || ma > 99) continue;   // bỏ dòng gạch ngang và dòng lạ
      const trang = (o[cot.trang] ?? "").toLowerCase();
      ds.push({
        ma,
        mau: (o[cot.mau] ?? "").replace(/\*/g, "").trim(),
        dat: soTrongO(o[cot.dat] ?? ""),
        san: soTrongO(o[cot.san] ?? ""),
        chuaNT: tienTrongO(o[cot.chuaNT] ?? ""),
        air: cot.air === undefined ? null : tienTrongO(o[cot.air] ?? ""),
        conTrong: /còn trống|còn hàng/.test(trang),
      });
    }
    if (ds.length) return ds;
  }
  return [];
}

/** Đồng ra chữ gọn kiểu người Việt đọc: 11470000000 → "11,47 tỷ". */
export function tien(d: number | null): string {
  if (d == null) return "—";
  const ty = d / 1e9;
  const lam = ty >= 100 ? ty.toFixed(0) : ty.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  return lam.replace(".", ",") + " tỷ";
}

const m2 = (v: number | null) => v == null ? "—" : String(v).replace(".", ",") + " m²";

/**
 * BỐN CHỈ TIÊU, không nhiều hơn.
 *
 * Màn số liệu thường đã chốt trần 4 dòng; ở đây mỗi dòng còn gánh HAI con số nên
 * càng phải giữ. Thừa một dòng là cỡ chữ tụt xuống, mà đọc được con số từ xa mới
 * là việc chính của màn này.
 *
 * `hon` chỉ đặt cho diện tích. Giá thì KHÔNG: rẻ hơn hay đắt hơn là tốt còn tuỳ
 * khách đang cần gì, máy đừng phán hộ.
 */
const CHI_TIEU: { nhan: string; chu: (l: LoGia) => string; do?: (l: LoGia) => number | null }[] = [
  { nhan: "Diện tích đất", chu: l => m2(l.dat), do: l => l.dat },
  { nhan: "Sàn sử dụng", chu: l => m2(l.san), do: l => l.san },
  { nhan: "Giá chưa nội thất", chu: l => tien(l.chuaNT) },
  { nhan: "Giá gói Air", chu: l => tien(l.air) },
];

/** Dựng thẻ từ hai lô đã tra được. */
export function dungThe(a: LoGia, b: LoGia): TheSoLieuLo {
  const dong: DongSoLo[] = [];
  for (const c of CHI_TIEU) {
    const ca = c.chu(a), cb = c.chu(b);
    // Cả hai bên đều trống thì BỎ hẳn dòng, đừng in hai dấu gạch: dòng "— / —"
    // không nói lên điều gì mà vẫn ăn một phần năm chiều cao màn.
    if (ca === "—" && cb === "—") continue;
    const va = c.do?.(a) ?? null, vb = c.do?.(b) ?? null;
    dong.push({
      nhan: c.nhan, a: ca, b: cb,
      hon: va != null && vb != null && va !== vb ? (va > vb ? "a" : "b") : undefined,
    });
  }
  const ben = (l: LoGia) => ({ ma: l.ma, mau: l.mau, conTrong: l.conTrong });
  return {
    loai: "so-lieu-lo",
    a: ben(a), b: ben(b), dong,
    chenh: a.chuaNT != null && b.chuaNT != null
      ? `Chênh ${tien(Math.abs(a.chuaNT - b.chuaNT))}` : undefined,
  };
}

/**
 * Chữ nối báo hiệu một câu SO SÁNH.
 *
 * Bắt buộc phải có một chữ trong đây, không chỉ cần hai số lô: "diện tích đất
 * thực từng lô #01 đến #50" nhắc hai số mà chẳng so gì cả. "đến" cố ý KHÔNG nằm
 * trong danh sách.
 */
const CHU_NOI = /so sánh|đối chiếu|với|và\s|hay\s|hoặc|khác gì|khác nhau|cái nào|lô nào|căn nào|bên nào|chênh|hơn kém|vs\b|⇄/i;

/**
 * Số lô trong câu. Chặn đuôi để khỏi ăn nhầm "căn 4 phòng ngủ", "lô 5 tầng" —
 * mượn đúng luật của nhanManSo() trong server.
 */
const SO_LO = /(?:lô|căn|ô|unit)\s*(?:số\s*)?#?\s*(\d{1,2})(?!\s*(?:phòng|tầng|lầu|m²|m2|mét|tỷ|triệu|nghìn|người|năm|%))/gi;

export interface CapLo {
  the?: TheSoLieuLo;
  /** Số lô có trong câu nhưng KHÔNG có trong bảng giá — để nói cho sales biết */
  thieu?: number[];
}

/**
 * Câu hỏi có đem HAI LÔ ra so không — có thì dựng thẻ.
 *
 * Quyết bằng LUẬT CHỮ, không để AI chọn: hai con số lô là thứ đếm được, mà AI
 * đọc số lô thì sai (đã thấy nó đổi "lô 42" thành "lô 24"). Thẻ này toàn là tiền
 * nên lệch một chữ số là mất khách.
 *
 * Trả undefined khi câu không phải so sánh hai lô.
 */
export function timCapLo(cau: string, bang: LoGia[]): CapLo | undefined {
  if (!bang.length || !CHU_NOI.test(cau)) return undefined;
  const so: number[] = [];
  for (const m of cau.matchAll(SO_LO)) {
    const n = Number(m[1]);
    if (!so.includes(n)) so.push(n);
  }
  if (so.length < 2) return undefined;
  // Hai lô ĐẦU TIÊN trong câu. Nhắc ba lô thì vẫn chỉ so hai: màn chia ba cột
  // thì con số nhỏ tới mức không đọc nổi từ chỗ khách ngồi.
  const [x, y] = so;
  const a = bang.find(l => l.ma === x), b = bang.find(l => l.ma === y);
  if (!a || !b) return { thieu: [x, y].filter(n => !bang.some(l => l.ma === n)) };
  return { the: dungThe(a, b) };
}

/**
 * XIN MÀN SỐ CỦA MỘT LÔ — "hiển thị chi tiết lô 42".
 *
 * Chủ dự án chốt ngày 13/11/2026 một câu lệnh miệng cố định: muốn màn số thì nói
 * "hiển thị chi tiết lô N". Vì sao cần lệnh riêng — màn số đang phải NHƯỜNG ảnh
 * (xem doiAnh trong server), nên đúng câu "chi tiết lô 42" lại là câu dễ bị
 * nhường nhất: AI nghe "lô 42" là nêu chủ đề mẫu nhà, thế là ảnh lên, số không
 * lên. Câu lệnh này đi trước mọi chốt chặn đó.
 *
 * Số thì lấy từ BẢNG GIÁ, không nhờ AI dựng: AI đọc số lô sai (đã thấy nó đổi
 * "lô 42" thành "lô 24") và vẫn sót số dù lệnh đã dặn điền đủ. Sales gọi màn này
 * ra là để chỉ cho khách, nên nó phải đủ số và đúng số mọi lần, không phải
 * thường thường là đúng.
 */
const XIN_CHI_TIET = /chi tiết|chi tiêt|đầy đủ|số liệu|thông số|thông tin/i;

export interface LoChiTiet {
  ma: number;
  /** Có trong bảng giá không — không có thì tầng trên tra rổ hàng */
  lo?: LoGia;
}

/**
 * Câu này có xin màn số của MỘT lô không.
 *
 * Đúng MỘT số lô mới nhận: hai số là câu so sánh, mà so sánh đã có thẻ hai lô
 * riêng — hai màn cùng lên thì màn nọ đè màn kia trước mặt khách.
 */
export function timLoChiTiet(cau: string, bang: LoGia[]): LoChiTiet | undefined {
  if (!XIN_CHI_TIET.test(cau)) return undefined;
  const so: number[] = [];
  for (const m of cau.matchAll(SO_LO)) {
    const n = Number(m[1]);
    if (!so.includes(n)) so.push(n);
  }
  if (so.length !== 1) return undefined;
  return { ma: so[0], lo: bang.find(l => l.ma === so[0]) };
}

/** Các dòng số của một lô, lấy TRỌN từ bảng giá. Ô tài liệu để trống thì bỏ dòng. */
export function dongChiTietLo(l: LoGia): { nhan: string; giaTri: string }[] {
  return CHI_TIEU.map(c => ({ nhan: c.nhan, giaTri: c.chu(l) })).filter(d => d.giaTri !== "—");
}
