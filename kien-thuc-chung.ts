/**
 * KIẾN THỨC CHUNG — gom từ các file thread_history.md trong SSOT.
 *
 * Vì sao cần: 12 file thread_history.md nằm rải trong SSOT, tổng 31.322 ký tự,
 * trước nay bị bỏ qua hoàn toàn. Đúng là phần lớn chỉ là log chat và danh sách
 * link Drive — nhưng lẫn trong đó có kiến thức thật không tồn tại ở chỗ nào
 * khác: khác biệt giữa Cosmo và Cosmo Gen 2, bài "thang biến hoá", bảng viết
 * tắt GCN/GPXD/DT đỏ/DT sàn.
 *
 * VÌ SAO KHÔNG ĐỌC THẲNG. Ba lý do, lý do thứ ba là quan trọng nhất:
 *
 *   1. Thông tin cá nhân — mỗi lượt nói mở đầu bằng tên và email thật.
 *   2. Rác — danh sách đính kèm chiếm 90% dung lượng, toàn link Drive.
 *   3. LỆNH LẠC VÀO. Log chat chứa câu người viết ra lệnh cho một trợ lý khác,
 *      ví dụ có thật: "Tỏ chức lại cho đúng nhé." Nhồi thẳng vào prompt nghĩa
 *      là mệnh lệnh viết cho người khác rơi vào prompt của ShowStream. Nội dung
 *      lấy từ tài liệu là DỮ LIỆU để tham khảo, không phải lệnh để thi hành.
 *
 * Nên đi qua một file người duyệt, đúng nếp chon-anh.txt: máy soạn sẵn, người
 * bỏ dấu chú thích ở đoạn mình đồng ý. Đoạn nào máy ngờ là tạp chat thì soạn
 * sẵn ở trạng thái TẮT, người muốn bật thì bỏ dấu.
 *
 * File nằm ở THƯ MỤC DỰ ÁN, không phải SSOT: ổ G: là chỉ đọc, ghi vào trả EPERM.
 */
import fs from "fs";
import path from "path";

export const TEP_KIEN_THUC = "kien-thuc-chung.md";

/** Cắt theo từng lượt nói: "### Tên <email> — ngày giờ" */
const TIEU_DE_LUOT = /^###\s+.+?<[^>]*@[^>]*>\s+—.*$/gm;
/** Khối đính kèm chạy tới hết lượt nói, chiếm gần hết dung lượng */
const KHOI_DINH_KEM = /<!--tablen:attachments-->[\s\S]*$/;
const DONG_DINH_KEM = /^\s*\*\*Đính kèm[\s\S]*$/m;
/** Ngắn hơn ngần này thì là câu xã giao, không phải kiến thức */
const DAI_TOI_THIEU = 40;

/**
 * Dấu hiệu tạp chat: mô tả thư mục chứa gì, ghi chú nội bộ về xử lý ảnh, và
 * câu ra lệnh cho trợ lý. Chỉ dùng để ĐỀ XUẤT tắt sẵn — người vẫn bật lại được.
 *
 * Cố ý để hẹp: thà bỏ sót một đoạn tạp cho người tự tắt, còn hơn tự tắt nhầm
 * một đoạn kiến thức rồi không ai nhận ra là nó đã biến mất.
 */
const NGO_TAP_CHAT = [
  /^(Cái này|Đây là cái|Các hình ảnh|Hình ảnh của)\b/i,
  /\bnhé\.?\s*$/i,
  /\bdownsize\b/i,
];

export function laTapChat(doan: string): boolean {
  return NGO_TAP_CHAT.some(r => r.test(doan.trim()));
}

/** Rút các đoạn văn xuôi ra khỏi một file thread_history.md */
export function rutDoan(raw: string): string[] {
  return raw
    .split(TIEU_DE_LUOT)
    .map(k => k.replace(KHOI_DINH_KEM, "").replace(DONG_DINH_KEM, "").trim())
    .filter(k => k.length >= DAI_TOI_THIEU)
    .filter((k, i, a) => a.indexOf(k) === i);   // cùng một câu nói lặp ở nhiều lượt
}

/** Tìm mọi thread_history.md trong SSOT, trả [tên thread, các đoạn] */
export function quetThreadHistory(gocSSOT: string): { thread: string; doan: string[] }[] {
  const ra: { thread: string; doan: string[] }[] = [];
  const di = (d: string, nhanh: string) => {
    let es: fs.Dirent[];
    try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) {
      const fp = path.join(d, e.name);
      if (e.isDirectory()) { di(fp, nhanh || e.name); continue; }
      if (e.name.toLowerCase() !== "thread_history.md") continue;
      let raw = "";
      try { raw = fs.readFileSync(fp, "utf-8"); } catch { continue; }
      const doan = rutDoan(raw);
      if (doan.length) ra.push({ thread: nhanh || "chung", doan });
    }
  };
  di(gocSSOT, "");
  return ra;
}

/**
 * Đọc file người đã duyệt. Trả về null khi chưa có file — server im lặng bỏ qua
 * chứ không tự bịa ra kiến thức từ log chat chưa ai đọc.
 *
 * Định dạng: markdown thường. Dòng bắt đầu bằng "<!--" tới "-->" là đoạn đang
 * TẮT, bỏ qua. Không có cú pháp riêng nào phải học.
 */
export function docKienThucChung(thuMucDuAn: string): string | null {
  const fp = path.join(thuMucDuAn, TEP_KIEN_THUC);
  let raw = "";
  try { raw = fs.readFileSync(fp, "utf-8"); } catch { return null; }
  const con = raw.replace(/<!--[\s\S]*?-->/g, "").trim();
  return con.length ? con : null;
}
