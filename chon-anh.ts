/**
 * Chọn 3 ảnh đưa lên TV cho mỗi chủ đề.
 *
 * NGƯỜI CHỌN TRƯỚC, MÁY CHỌN SAU. Mở file `chon-anh.txt` ở thư mục dự án, mỗi
 * chủ đề một mục, mỗi dòng một tên ảnh — thứ tự trên xuống là thứ tự chiếu:
 *
 *     [Cosmo Gen 1 - Tầng 1]
 *     phong-khach_3.jpg
 *     phong-khach_1.jpg
 *     phong-khach_7.jpg
 *
 * Có mục cho chủ đề nào thì máy dùng đúng các tấm đó, không bàn thêm.
 *
 * Vì sao một file chung chứ không phải chon.txt cạnh ảnh: thư mục SSOT trên
 * Google Drive là CHỈ ĐỌC — đã thử ghi, trả về EPERM ở cả thư mục gốc lẫn thư
 * mục con. Đổi lại thì sửa một file dễ hơn mở 41 thư mục.
 *
 * Vì sao ưu tiên người, đo được chứ không phải cảm tính:
 *
 *   - 31% ảnh trong kho đã có người đánh số sẵn ở đầu tên file ("1. gara_1.jpg",
 *     "2. phong-khach_2.jpg"). Thứ tự đó là phán đoán của người, thay bằng thuật
 *     toán là ghi đè lên nó.
 *   - Đo 25 chủ đề có hơn 3 ảnh: chọn lại hoàn toàn bằng máy chỉ đổi 1.5/3 ô và
 *     tăng độ lấp màn 12%. Có ích, nhưng không đủ để đánh đổi lấy quyền quyết định.
 *   - Máy đo được độ nét, độ lấp màn, thậm chí nhận ra căn phòng. Nó KHÔNG biết
 *     tấm nào khiến khách gật đầu — người đứng bán hàng mới biết.
 *
 * Chỉ 35/74 chủ đề có hơn 3 ảnh, nên việc chọn tay là hữu hạn: làm một buổi là xong.
 *
 * Phần tự động chỉ đỡ cho chủ đề chưa ai chọn, xếp theo thứ tự:
 *   1. Ảnh ĐỨNG trước ảnh ngang — đo được: ảnh đứng lấp 72% màn 9:16, ảnh ngang 36%
 *   2. Ảnh quá tối hoặc cháy sáng bị đẩy xuống cuối
 *   3. Giữ nguyên thứ tự người đã đánh số khi các tiêu chí trên ngang nhau
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";

/** File người dùng sửa để tự chọn ảnh, nằm ở thư mục dự án */
export const TEP_CHON = "chon-anh.txt";

export interface DiemAnh {
  dung: boolean;    // ảnh đứng hay ngang
  lap: number;      // lấp bao nhiêu phần màn 2160x3840
  sang: number;     // độ sáng trung bình 0-255
  hong: boolean;    // đọc không được
}

const W = 2160, H = 3840;
let thuMucDiem = "";
let soDiem: Record<string, DiemAnh & { khoa: string }> = {};

export function moSoDiem(thuMuc: string) {
  thuMucDiem = path.join(thuMuc, "diem-anh.json");
  try { soDiem = JSON.parse(fs.readFileSync(thuMucDiem, "utf8")); } catch { soDiem = {}; }
}
function luuSoDiem() {
  if (!thuMucDiem) return;
  try { fs.writeFileSync(thuMucDiem, JSON.stringify(soDiem)); } catch {}
}

/**
 * Đọc toàn bộ lựa chọn tay từ chon-anh.txt.
 *
 * Định dạng: `[Tên chủ đề]` mở một mục, các dòng sau là tên ảnh cho mục đó.
 * Dòng bắt đầu bằng # là ghi chú, dòng trống bỏ qua.
 *
 * Dùng `[...]` cho tên chủ đề thay vì `#` để phân biệt rạch ròi với ghi chú —
 * nếu cả hai cùng dùng `#` thì bỏ dấu # ở một dòng ảnh có thể vô tình biến nó
 * thành tên chủ đề.
 */
export function docChonTay(tepChon: string): Map<string, string[]> {
  const bang = new Map<string, string[]>();
  let mucHienTai: string | null = null;
  let noiDung: string;
  try { noiDung = fs.readFileSync(tepChon, "utf8"); } catch { return bang; }

  for (const dongTho of noiDung.split(/\r?\n/)) {
    const dong = dongTho.trim();
    if (!dong || dong.startsWith("#")) continue;
    const mo = dong.match(/^\[(.+)\]$/);
    if (mo) { mucHienTai = mo[1].trim(); bang.set(mucHienTai, []); continue; }
    if (mucHienTai) bang.get(mucHienTai)!.push(dong);
  }
  // Mục mở ra nhưng không liệt kê ảnh nào → coi như chưa chọn, để máy tự lo
  for (const [k, v] of bang) if (!v.length) bang.delete(k);
  return bang;
}

/** Chấm điểm một ảnh, có nhớ theo mtime nên chỉ tính một lần cho mỗi bản ảnh. */
export async function chamDiem(tuyetDoi: string): Promise<DiemAnh> {
  let st: fs.Stats;
  try { st = fs.statSync(tuyetDoi); } catch { return { dung: false, lap: 0, sang: 128, hong: true }; }
  const khoa = crypto.createHash("sha1").update(`${tuyetDoi}|${st.mtimeMs}|${st.size}`).digest("hex").slice(0, 16);
  const cu = soDiem[tuyetDoi];
  if (cu && cu.khoa === khoa) return cu;

  let d: DiemAnh = { dung: false, lap: 0, sang: 128, hong: true };
  try {
    const anh = sharp(tuyetDoi, { failOn: "none" });
    const md = await anh.metadata();
    const w = md.width || 1, h = md.height || 1;
    const k = Math.min(W / w, H / h);
    // Thu về 64px rồi mới lấy thống kê — đủ để biết sáng tối mà nhanh hơn hẳn
    // so với giải nén cả tấm 20 MP.
    const stat = await sharp(tuyetDoi, { failOn: "none" }).resize(64, 64, { fit: "inside" }).stats();
    const sang = stat.channels.slice(0, 3).reduce((s, c) => s + c.mean, 0) / 3;
    d = { dung: h > w, lap: (w * k * h * k) / (W * H), sang, hong: false };
  } catch { /* giữ nguyên d.hong = true */ }

  soDiem[tuyetDoi] = { ...d, khoa };
  luuSoDiem();
  return d;
}

/** Ảnh quá tối hoặc cháy sáng thì đẩy xuống cuối, không loại hẳn — thà chiếu ảnh
 *  hơi tối còn hơn để trống một ô trên màn hình. */
const chupHong = (d: DiemAnh) => d.hong || d.sang < 25 || d.sang > 240;

/** Số thứ tự người đánh ở đầu tên file, không có thì trả số rất lớn để xuống cuối */
function soNguoiDanh(tep: string): number {
  const m = path.basename(tep).match(/^\s*(\d+)[.\s_-]/);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

/**
 * Chọn tối đa `soLuong` ảnh cho một chủ đề.
 *
 * `tenTayChon` là danh sách tên ảnh người đã chọn cho ĐÚNG chủ đề này, lấy từ
 * docChonTay(). Rỗng nghĩa là chưa ai chọn, lúc đó chỉ còn phần tự động.
 */
export async function chonAnh(
  danhSach: string[],
  tenTayChon: string[],
  duongDanThat: (rel: string) => string,
  soLuong = 3,
): Promise<string[]> {
  if (danhSach.length <= soLuong) return danhSach;

  // ── Người chọn ──
  if (tenTayChon.length) {
    const theoTen = new Map(danhSach.map(p => [path.basename(p).toLowerCase(), p]));
    const ra: string[] = [];
    for (const ten of tenTayChon) {
      const khop = theoTen.get(ten.toLowerCase());
      if (khop) ra.push(khop);
      else console.warn(`[Chọn ảnh] ${TEP_CHON} ghi "${ten}" nhưng chủ đề không có ảnh đó`);
    }
    if (ra.length) {
      if (ra.length < soLuong) {
        // Thiếu thì bù bằng phần tự động, KHÔNG bỏ trống ô trên màn hình
        const con = danhSach.filter(p => !ra.includes(p));
        const bu = await chonAnh(con, [], duongDanThat, soLuong - ra.length);
        return [...ra, ...bu];
      }
      return ra.slice(0, soLuong);
    }
  }

  // ── Máy chọn ──
  const diem = new Map<string, DiemAnh>();
  for (const p of danhSach) diem.set(p, await chamDiem(duongDanThat(p)));

  const thuTuGoc = new Map(danhSach.map((p, i) => [p, i]));
  const xep = [...danhSach].sort((a, b) => {
    const da = diem.get(a)!, db = diem.get(b)!;
    if (chupHong(da) !== chupHong(db)) return chupHong(da) ? 1 : -1;   // ảnh hỏng xuống cuối
    if (da.dung !== db.dung) return da.dung ? -1 : 1;                  // ảnh đứng lên trước
    const sa = soNguoiDanh(a), sb = soNguoiDanh(b);
    if (sa !== sb) return sa - sb;                                     // tôn trọng số người đánh
    return thuTuGoc.get(a)! - thuTuGoc.get(b)!;                        // hoà thì giữ thứ tự gốc
  });
  return xep.slice(0, soLuong);
}
