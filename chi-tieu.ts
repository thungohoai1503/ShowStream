/**
 * Đếm tiền API đã tiêu trong ngày, và chặn khi chạm trần.
 *
 * Vì sao cần: trước đây KHÔNG có giới hạn nào. Chủ dự án từng phàn nàn $10 một
 * ngày lúc showroom còn chưa mở cửa. Một buổi đông khách, nhiều câu hỏi khó đi
 * Opus, thì không ai biết đang tiêu bao nhiêu cho tới khi nhìn hoá đơn cuối tháng.
 *
 * Cách chặn CỐ Ý làm hai nấc thay vì tắt phụt:
 *   - Chạm ngưỡng mềm  → hạ hết câu hỏi xuống Haiku (rẻ hơn 5 lần), vẫn trả lời được
 *   - Chạm trần cứng   → ngừng gọi API, giữ nguyên màn hình và báo cho sales
 * Tắt phụt giữa buổi tư vấn là để khách đứng nhìn màn hình chết; hạ mô hình thì
 * câu trả lời kém tinh hơn nhưng khách không nhận ra có chuyện gì.
 *
 * Mốc ngày theo giờ máy, đúng với cách người bán hàng nghĩ về "hôm nay".
 */
import fs from "fs";
import path from "path";

/** Giá mỗi triệu token, đô la. Nguồn: bảng giá Anthropic. */
const GIA = {
  "claude-opus-5":     { vao: 5,  ra: 25 },
  "claude-haiku-4-5":  { vao: 1,  ra: 5 },
} as const;

/** Token đọc lại từ bộ nhớ đệm chỉ tính 10% giá đầu vào. */
const HE_SO_CACHE_DOC = 0.1;
/** Ghi bộ nhớ đệm 1 giờ tính gấp đôi giá đầu vào. */
const HE_SO_CACHE_GHI = 2;

export interface MucTieu {
  ngay: string;      // YYYY-MM-DD
  do: number;        // đô la đã tiêu
  soLan: number;     // số lượt gọi API
}

let tep = "";
let hienTai: MucTieu = { ngay: "", do: 0, soLan: 0 };

/**
 * Trần cứng mỗi ngày, đô la. Chạm là ngừng gọi API.
 *
 * MẶC ĐỊNH 0 = KHÔNG TRẦN. Trước đây mặc định 5$, nhưng trần chặn đúng vào lúc
 * không được chặn: giữa buổi tư vấn, khách đang đứng trước màn hình. Chủ dự án
 * chọn bỏ trần và theo dõi bằng số liệu — mỗi lượt vẫn ghi sổ và in ra log.
 *
 * Muốn bật lại thì đặt biến môi trường, ví dụ TRAN_CHI_TIEU_NGAY=5 trong .env
 */
export const TRAN_NGAY = Number(process.env.TRAN_CHI_TIEU_NGAY) || 0;
export const CO_TRAN = TRAN_NGAY > 0;
/** Ngưỡng mềm — quá mức này thì hạ hết xuống Haiku. Mặc định 60% trần. */
export const NGUONG_MEM = TRAN_NGAY * 0.6;

const homNay = (luc = new Date()) =>
  `${luc.getFullYear()}-${String(luc.getMonth() + 1).padStart(2, "0")}-${String(luc.getDate()).padStart(2, "0")}`;

export function moSoChiTieu(thuMuc: string) {
  tep = path.join(thuMuc, "chi-tieu-ngay.json");
  try {
    const j = JSON.parse(fs.readFileSync(tep, "utf8"));
    hienTai = j.ngay === homNay() ? j : { ngay: homNay(), do: 0, soLan: 0 };
  } catch {
    hienTai = { ngay: homNay(), do: 0, soLan: 0 };
  }
}

function luu() {
  if (!tep) return;
  try { fs.writeFileSync(tep, JSON.stringify(hienTai)); } catch {}
}

/** Sang ngày mới thì bắt đầu lại từ 0 */
function doiNgayNeuCan() {
  const n = homNay();
  if (hienTai.ngay !== n) { hienTai = { ngay: n, do: 0, soLan: 0 }; luu(); }
}

/**
 * Quy đổi một lượt gọi ra tiền và cộng vào sổ.
 * Model lạ thì tính theo giá Opus — thà ước cao còn hơn ước thấp rồi vượt trần.
 */
export function ghiNhan(model: string, u: {
  input_tokens?: number; output_tokens?: number;
  cache_read_input_tokens?: number; cache_creation_input_tokens?: number;
}): number {
  doiNgayNeuCan();
  const g = (GIA as Record<string, { vao: number; ra: number }>)[model] || GIA["claude-opus-5"];
  const tien =
    ((u.input_tokens || 0) * g.vao +
     (u.cache_read_input_tokens || 0) * g.vao * HE_SO_CACHE_DOC +
     (u.cache_creation_input_tokens || 0) * g.vao * HE_SO_CACHE_GHI +
     (u.output_tokens || 0) * g.ra) / 1_000_000;
  hienTai.do += tien;
  hienTai.soLan += 1;
  luu();
  return tien;
}

export function daTieu(): MucTieu {
  doiNgayNeuCan();
  return { ...hienTai };
}

/** Đã vượt trần cứng chưa — vượt thì ngừng gọi API. Không đặt trần thì không bao giờ. */
export function hetTien(): boolean {
  if (!CO_TRAN) return false;
  doiNgayNeuCan();
  return hienTai.do >= TRAN_NGAY;
}

/** Đã qua ngưỡng mềm chưa — qua thì ép mọi câu xuống Haiku */
export function phaiTietKiem(): boolean {
  if (!CO_TRAN) return false;
  doiNgayNeuCan();
  return hienTai.do >= NGUONG_MEM;
}

/** Dòng chữ ngắn cho sales, hoặc null khi chưa cần lo */
export function loiNhac(): string | null {
  if (!CO_TRAN) return null;
  doiNgayNeuCan();
  if (hetTien()) return `Đã dùng hết ngân sách AI hôm nay (${TRAN_NGAY}$) — máy giữ nguyên màn hình, hỏi lại ngày mai`;
  if (phaiTietKiem()) return `Gần chạm ngân sách ngày — máy chuyển sang trả lời tiết kiệm`;
  return null;
}

/** Chỉ dùng cho kiểm thử: đặt lại sổ mà không đụng đĩa */
export function datLaiChoKiemThu(m?: Partial<MucTieu>) {
  tep = "";
  hienTai = { ngay: homNay(), do: 0, soLan: 0, ...m };
}
