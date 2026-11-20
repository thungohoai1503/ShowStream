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
 * tháng 5/2026 nên tài liệu không ghi giá. Hỏi chi tiết một lô ngoài 9 lô đó
 * thì màn số lấy diện tích từ rổ hàng và nói rõ là không có giá — thà sales
 * biết là thiếu số còn hơn nhận một con số lấy từ chỗ khác.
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
  /** Cột "Kết cấu & đặc điểm" — có câu "Phòng ngủ Master rộng 35m²" */
  ketCau?: string;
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
    else if (/kết cấu/.test(t)) ra.ketCau = i;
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
        ketCau: cot.ketCau === undefined ? undefined : (o[cot.ketCau] ?? "").replace(/\*/g, "").trim(),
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
/**
 * Số lô trong câu. Chặn đuôi để khỏi ăn nhầm "căn 4 phòng ngủ", "lô 5 tầng" —
 * mượn đúng luật của nhanManSo() trong server.
 */
const SO_LO = /(?:lô|căn|ô|unit)\s*(?:số\s*)?#?\s*(\d{1,2})(?!\s*(?:phòng|tầng|lầu|m²|m2|mét|tỷ|triệu|nghìn|người|năm|%))/gi;

const XIN_CHI_TIET = /chi tiết|chi tiêt|đầy đủ|số liệu|thông số|thông tin/i;

export interface LoChiTiet {
  ma: number;
  /** Có trong bảng giá không — không có thì tầng trên tra rổ hàng */
  lo?: LoGia;
}

/**
 * Câu này có xin màn số của MỘT lô không.
 *
 * Đúng MỘT số lô mới nhận: nhắc hai lô trong một câu thì không biết màn số
 * phải nói về lô nào, mà đoán sai thì sales đang chỉ tay vào số của lô kia.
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

/**
 * DÒNG GIÁ dựng bằng CODE cho câu hỏi giá — không nhờ AI điền.
 *
 * Vì sao: đo trên máy thật, hỏi "căn Cosmo Gen 2 giá bao nhiêu" thì câu trả lời
 * nói đúng "từ 8,98 tỷ (lô #42)" mà mấy dòng số liệu AI điền lại chỉ có "Diện
 * tích sàn 250 m²" — TV hiện diện tích cho một câu hỏi giá. Máy đã ghi log mỗi
 * lần AI sót số, và nó sót thường xuyên.
 *
 * Giá là chỗ sai một lần là mất khách, mà bảng giá thì nằm sẵn trong SSOT và
 * đếm được — không có lý do gì để AI quyết.
 *
 * Ba cảnh, theo đúng thứ tự khách hay hỏi:
 *   "lô 42 giá bao nhiêu"        → một lô: giá chưa nội thất + giá gói Air
 *   "Cosmo Gen 2 giá bao nhiêu"  → mọi lô CÒN TRỐNG của mẫu đó, mỗi lô một dòng
 *   "giá bao nhiêu"              → mọi lô còn trống, mỗi lô một dòng
 */
const TOI_DA_DONG_GIA = 6;

/** Tên mẫu nhà trong câu hỏi, so theo chữ thường không dấu. */
function mauTrongCau(cau: string, bang: LoGia[]): string | undefined {
  const q = boDau(cau);
  return [...new Set(bang.map(l => l.mau))]
    .filter(m => m && q.includes(boDau(m)))
    .sort((a, b) => b.length - a.length)[0];
}

const boDau = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

/** Một lô thì in cả hai mức giá; nhiều lô thì mỗi lô một dòng, giá chưa nội thất. */
function dongCuaLo(l: LoGia, motMinh: boolean): { nhan: string; giaTri: string; phu?: string }[] {
  if (motMinh) {
    const ra = [{ nhan: "Giá chưa nội thất", giaTri: tien(l.chuaNT), phu: `Lô ${l.ma} · ${l.mau}` }];
    if (l.air != null) ra.push({ nhan: "Giá gói Air", giaTri: tien(l.air), phu: `Lô ${l.ma} · ${l.mau}` });
    return ra;
  }
  return [{
    nhan: `Lô ${l.ma}`,
    giaTri: tien(l.chuaNT),
    // Lô đã bán vẫn in khi khách gọi đích danh, nhưng phải nói rõ — đừng để
    // sales báo giá một căn không còn bán.
    phu: l.conTrong ? "chưa nội thất" : "đã bán / giữ chỗ",
  }];
}

export function dongGiaTheoCau(cau: string, bang: LoGia[]): { nhan: string; giaTri: string; phu?: string }[] | undefined {
  if (!bang.length) return undefined;

  // 1. Gọi đích danh số lô
  const so: number[] = [];
  for (const m of cau.matchAll(SO_LO)) {
    const n = Number(m[1]);
    if (!so.includes(n)) so.push(n);
  }
  const theoLo = so.map(n => bang.find(l => l.ma === n)).filter((l): l is LoGia => !!l && l.chuaNT != null);
  if (theoLo.length === 1) return dongCuaLo(theoLo[0], true);
  if (theoLo.length > 1) return theoLo.slice(0, TOI_DA_DONG_GIA).flatMap(l => dongCuaLo(l, false));

  // 2. Gọi tên mẫu nhà → mọi lô còn trống của mẫu đó
  const mau = mauTrongCau(cau, bang);
  const con = bang.filter(l => l.conTrong && l.chuaNT != null);
  const theoMau = mau ? con.filter(l => l.mau === mau) : [];
  if (theoMau.length === 1) return dongCuaLo(theoMau[0], true);
  if (theoMau.length > 1) return theoMau.slice(0, TOI_DA_DONG_GIA).flatMap(l => dongCuaLo(l, false));
  // Gọi tên mẫu mà không lô nào còn trống → thôi, để AI trả lời bằng chữ: nói
  // "hết hàng" bằng câu chữ đúng hơn là dựng một màn số trống.
  if (mau) return undefined;

  // 3. Hỏi trống không → bảng giá những lô còn trống
  if (!con.length) return undefined;
  return con.slice(0, TOI_DA_DONG_GIA).flatMap(l => dongCuaLo(l, false));
}
