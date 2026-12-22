/**
 * Nhật ký thread Tablen (thread_history.md) → kiến thức đọc được cho AI.
 *
 * Vì sao có: Villa Ny'ah (22/12/2026) để TOÀN BỘ nội dung cho khách — vị trí,
 * triết lý, tiện ích, Đình Club — trong tin nhắn của thread, không có tệp .md
 * riêng như Phú Định. Chủ dự án chốt: cho đọc nhật ký các thread dành cho khách.
 *
 * Nhật ký là log chat, nên trước khi vào lệnh cho AI phải gột:
 *  - dòng đầu mỗi tin "### Tên người <email> — 2026-12-18 11:29:41 GMT+7":
 *    tên và email người soạn không phải thông tin dự án, để lọt là AI có thể đọc
 *    tên nhân viên cho khách nghe;
 *  - mọi email và số điện thoại còn sót trong thân tin;
 *  - tin chỉ là lời nhắn nội bộ ("cho 1 file vào đây", "Mô tả vị trí của Dự án")
 *    — ngắn, không có nội dung cho khách.
 *
 * Thread NỘI BỘ (chính sách NMG, hoa hồng) KHÔNG đi qua đây: chặn từ trước bằng
 * boQuaTaiLieu trong du-an.json, theo tên thư mục thread.
 */

const DAU_TIN = /^#{1,6}\s+.+?—\s*\d{4}-\d{2}-\d{2}[^\n]*$/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Số điện thoại VN: 0xxx xxx xxx, +84…, có hoặc không dấu cách/chấm/gạch
const DIEN_THOAI = /(?:\+?84|0)(?:[\s.-]?\d){8,10}\b/g;

/** Tin quá ngắn mà không có số liệu nào thì là lời nhắn nội bộ, bỏ. */
function laLoiNhan(tin: string): boolean {
  const chu = tin.replace(/\s+/g, " ").trim();
  return chu.length < 40 && !/\d/.test(chu);
}

export function lamSachNhatKy(noiDung: string): string {
  const tin: string[] = [];
  let dang: string[] = [];
  const day = () => {
    const t = dang.join("\n").trim();
    if (t && !laLoiNhan(t)) tin.push(t);
    dang = [];
  };
  /**
   * Khối "<!--tablen:attachments-->" Tablen tự chèn: "**Đính kèm (1 tệp) — Tên
   * người:**" kèm link Drive nội bộ, mỗi tệp một dòng, hết khối là dòng trống.
   * Bắt được ngày 22/12/2026: tên người gửi lọt qua đúng đường này.
   */
  let trongKhoiDinhKem = false;
  for (const dong of noiDung.replace(/\r\n?/g, "\n").split("\n")) {
    if (/<!--\s*tablen:attachments\s*-->/.test(dong)) { trongKhoiDinhKem = true; continue; }
    if (trongKhoiDinhKem) { if (dong.trim()) continue; trongKhoiDinhKem = false; }
    if (DAU_TIN.test(dong)) { day(); continue; }
    dang.push(dong);
  }
  day();
  return tin.join("\n\n")
    // Link Drive / Tablen là đường nội bộ — khách không mở được, AI đọc ra chỉ nhiễu
    .replace(/\[([^\]]*)\]\(https?:\/\/(?:drive\.google\.com|docs\.google\.com|[a-z0-9-]+\.tablen\.com)[^)]*\)/gi, "$1")
    .replace(/https?:\/\/(?:drive\.google\.com|docs\.google\.com|[a-z0-9-]+\.tablen\.com)\S*/gi, "")
    .replace(EMAIL, "")
    .replace(DIEN_THOAI, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
