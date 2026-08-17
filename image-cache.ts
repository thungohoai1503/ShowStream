/**
 * Thu nhỏ ảnh về đúng khung màn hình TV trước khi gửi ra trình duyệt.
 *
 * Đo thư viện SSOT: 136/303 ảnh vượt khung 2160×3840, tấm lớn nhất 4400×5000
 * (22 MP, 13 MB). Trình duyệt phải giải nén 22 MP thành ~88 MB bộ nhớ ảnh, mà
 * lúc chuyển slide có HAI tấm cùng nằm trên màn — gần 180 MB texture cộng vài
 * trăm mili giây giải nén, rơi đúng vào lúc đang fade. Đó là chỗ hình bị khựng.
 *
 * Màn 75 inch 4K dựng đứng chỉ có 2160×3840 điểm ảnh, nên mọi điểm ảnh vượt quá
 * đó là công giải nén đổ đi. Thu nhỏ đúng bằng khung màn hình thì không mất một
 * chút chi tiết nào mắt thấy được.
 *
 * Bản thu nhỏ ghi ra đĩa, khoá theo đường dẫn + thời điểm sửa + dung lượng — sửa
 * ảnh trong SSOT là tự sinh bản mới, không cần xoá cache tay.
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";
import crypto from "crypto";

/** Đúng độ phân giải màn hình đích. Vượt quá là phí. */
export const TV_W = 2160;
export const TV_H = 3840;

/** Chỉ những đuôi này được phục vụ qua /images — .md và .pdf trong SSOT là tài
 *  liệu nội bộ (bảng giá, giấy phép), không được lộ qua HTTP. */
export const DUOI_ANH = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/** sharp không đọc được thì trả nguyên bản, đừng để hỏng cả trang vì một tấm. */
const KHONG_THU_NHO = new Set<string>();

let thuMucCache = "";

export function moBoNhoAnh(duongDan: string) {
  thuMucCache = duongDan;
  try { fs.mkdirSync(thuMucCache, { recursive: true }); } catch {}
}

/**
 * Bề ngang bản tí hon dùng làm ảnh nền mờ.
 *
 * Nền bị blur(20px) rồi phóng to nên không ai phân biệt được nó vốn rộng 240 hay
 * 2160 điểm ảnh. Nhưng làm mờ một tấm 4K thì tốn gấp bội, và cái giá đó rơi đúng
 * vào lúc chuyển slide. 240 điểm ảnh làm mờ gần như miễn phí.
 */
export const NEN_W = 240;

function khoaCache(tuyetDoi: string, st: fs.Stats, rong: number, cao: number): string {
  const v = `${tuyetDoi}|${st.mtimeMs}|${st.size}|${rong}x${cao}`;
  return crypto.createHash("sha1").update(v).digest("hex").slice(0, 16) + ".jpg";
}

/**
 * Trả về đường dẫn file NÊN gửi đi: bản thu nhỏ nếu ảnh quá khổ, ngược lại là
 * chính nó. Không bao giờ ném lỗi — hỏng thì lùi về nguyên bản.
 *
 * `nen` = true thì luôn dựng bản tí hon để làm ảnh nền mờ.
 */
export async function layAnhVua(tuyetDoi: string, nen = false): Promise<string> {
  if (!thuMucCache || KHONG_THU_NHO.has(tuyetDoi)) return tuyetDoi;
  let st: fs.Stats;
  try { st = fs.statSync(tuyetDoi); } catch { return tuyetDoi; }

  const rong = nen ? NEN_W : TV_W;
  const cao = nen ? NEN_W * 4 : TV_H;   // nền chỉ chặn bề ngang, cao bao nhiêu cũng được
  const dich = path.join(thuMucCache, khoaCache(tuyetDoi, st, rong, cao));
  if (fs.existsSync(dich)) return dich;

  try {
    const anh = sharp(tuyetDoi, { failOn: "none" });
    const meta = await anh.metadata();
    // Đã nằm gọn trong khung → gửi nguyên bản, thu nhỏ chỉ tổ mất nét
    if (!nen && (meta.width ?? 0) <= TV_W && (meta.height ?? 0) <= TV_H) return tuyetDoi;

    await anh
      .rotate()                                   // tôn trọng hướng EXIF
      .resize(rong, cao, { fit: "inside", withoutEnlargement: true })
      .jpeg(nen
        ? { quality: 60 }                         // nền mờ tịt, nét làm gì
        : { quality: 82, mozjpeg: true, progressive: true })
      .toFile(dich);
    return dich;
  } catch {
    KHONG_THU_NHO.add(tuyetDoi);
    return tuyetDoi;
  }
}

/**
 * Nấu sẵn cả thư viện lúc khởi động, chạy nền.
 *
 * Không có bước này thì tấm ảnh nào cũng bị thu nhỏ ngay lần đầu chiếu — tức là
 * khách đang ngồi trước màn hình phải chờ. Nấu trước thì lần chiếu nào cũng chỉ
 * là đọc file có sẵn.
 *
 * Chạy từng ít một để không giành hết CPU với việc trả lời câu hỏi.
 */
export async function nauTruoc(goc: string, songSong = 3): Promise<{ lam: number; bo: number }> {
  const dsAnh: string[] = [];
  (function quet(d: string) {
    let items: fs.Dirent[];
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const it of items) {
      const p = path.join(d, it.name);
      if (it.isDirectory()) quet(p);
      else if (DUOI_ANH.has(path.extname(it.name).toLowerCase())) dsAnh.push(p);
    }
  })(goc);

  let lam = 0, bo = 0, i = 0;
  async function chay() {
    while (i < dsAnh.length) {
      const p = dsAnh[i++];
      const ra = await layAnhVua(p);
      await layAnhVua(p, true);   // nấu luôn bản nền tí hon
      if (ra === p) bo++; else lam++;
    }
  }
  await Promise.all(Array.from({ length: songSong }, chay));
  return { lam, bo };
}
