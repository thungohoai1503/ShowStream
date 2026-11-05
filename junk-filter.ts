/**
 * Lọc tiếng đệm trước khi gọi API trả lời.
 *
 * Tách khỏi server.ts để test được mà không phải khởi động server (và không tốn
 * tiền API): xem scripts/test-junk-filter.mts.
 */

// Có dính tới dự án không. Câu ngắn mà chạm một trong các từ này thì vẫn gọi API
// ("so sánh", "bếp đâu"). KHÔNG dùng \b — với chữ tiếng Việt nó không khớp.
const PROJECT_WORDS = /cosmo|fusion|opus|signature|cashmere|office|nhà|lô|giá|tiền|tỷ|sàn|đất|tầng|phòng|bếp|gara|garage|thang máy|ban công|sân thượng|nội thất|ngoại thất|mẫu|diện tích|pháp lý|sổ|giấy phép|dự án|ny.?ah|phú định|so sánh|hình|ảnh|xem|bồn tắm|vòi sen|cầu thang|cửa|sân vườn|bếp|giường|tủ|đèn|gạch|sơn/i;

// "ngang", "rộng", "cao" chỉ tính là hỏi kích thước khi đi kèm số hoặc từ hỏi —
// nếu không thì "bác này ngang ngang" cũng bị coi là câu hỏi về nhà.
const MEASURE_WORDS = /(?:ngang|rộng|dài|cao|sâu)\s*(?:mấy|bao nhiêu|là|\d)/i;

// Dấu hiệu đang HỎI. Câu ngắn không dính dự án mà cũng không có dấu hỏi nào thì
// gần như chắc là sales đang nói chuyện riêng.
// "bao lớn", "bao rộng", "bao xa", "bao lâu" cũng là hỏi. Thiếu mấy chữ này thì
// "căn 42 bao lớn nhỉ" bị vứt làm tiếng đệm — câu hỏi thật của khách, mà máy im
// re: không gọi API, không màn số, không gì cả. Bắt được trong log ngày 4/11/2026.
const QUESTION_WORDS = /\?|đâu|nào|gì|sao|mấy|bao nhiêu|bao lớn|bao rộng|bao xa|bao lâu|thế nào|ra sao|hay là|hay không| hay |có không|khác nhau|nên chọn|còn/i;

// Tiếng đệm trong lúc nói chuyện, tự nó không hỏi gì cả
const FILLER_ONLY = /^(?:ừ|ờ|à|á|ạ|dạ|vâng|ok|okê|okay|rồi|hả|hử|ha|hà|nè|nha|nhé|nhỉ|đấy|đó|thế|vậy|gì|sao|đúng không|vậy à|thế à|ừm|hmm|alo|a lô|ai|mày|tao|nó)[\s,.!?]*$/i;

/**
 * Câu nói này có đáng gọi API không.
 *
 * Micro nghe cả buổi trò chuyện của sales với khách, nên rất nhiều mẩu lọt vào
 * mà không phải câu hỏi: "nè", "rồi", "hả", "ten tén ten tèn ten". Đếm trong log
 * một ngày: 27/251 lượt gọi Opus là loại này — trả tiền để nghe tiếng đệm, mỗi
 * lượt vẫn nạp đủ ~53k token danh mục.
 *
 * Nguyên tắc: CHỈ chặn khi chắc chắn là rác. Thà gọi thừa một câu còn hơn nuốt
 * mất câu hỏi thật của khách — nên hễ chạm từ khóa dự án là cho qua, kể cả câu
 * hai chữ như "bếp đâu".
 */
export function isJunkUtterance(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  // Dính tới dự án → luôn gọi, kể cả câu hai chữ như "bếp đâu"
  if (PROJECT_WORDS.test(t) || MEASURE_WORDS.test(t)) return false;

  if (t.length < 6) return true;             // "nè", "rồi", "hả"
  if (FILLER_ONLY.test(t)) return true;      // "đúng không", "vậy à"

  const words = t.split(/\s+/).filter(Boolean);
  if (words.length <= 2) return true;        // hai chữ mà không dính dự án

  // Lặp âm: "ten tén ten tèn ten", "hê hê hê hê"
  const dem = new Map<string, number>();
  for (const w of words) {
    const k = w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    dem.set(k, (dem.get(k) || 0) + 1);
    if (dem.get(k)! >= 3) return true;
  }

  // Câu ngắn, không nhắc gì tới dự án, cũng không có dấu hiệu đang hỏi
  // → "nó đi sửa", "đừng buồn đến sáng". Chỉ áp cho câu ≤5 chữ: câu dài hơn
  // thì để Claude đọc, chặn nhầm một câu hỏi thật tốn hơn nhiều so với
  // một lần gọi API thừa.
  if (words.length <= 5 && !QUESTION_WORDS.test(t)) return true;

  return false;
}
