/**
 * Chọn model cho từng câu hỏi: câu dễ đưa Haiku, câu khó để Opus.
 *
 * Vì sao: mỗi câu đều nạp ~53k token danh mục. Đọc cache bằng Opus đắt gấp
 * khoảng 15 lần Haiku, mà phần lớn câu khách hỏi chỉ là tra cứu một con số đã
 * nằm sẵn trong danh mục ("cosmo ngang mấy mét") — không cần tới Opus.
 *
 * Hướng thận trọng: MẶC ĐỊNH LÀ OPUS. Chỉ hạ xuống Haiku khi câu hỏi rõ ràng là
 * dễ. Trả lời sai trước mặt khách đắt hơn nhiều so với tiền API tiết kiệm được.
 *
 * Tách khỏi server.ts để test được mà không phải bật server và không tốn tiền API.
 */

// Dấu hiệu câu KHÓ — gặp bất kỳ cái nào là dùng Opus.
// KHÔNG dùng \b: với chữ tiếng Việt nó không khớp (à, ó, ế... không phải \w).

// So sánh, cân nhắc, tư vấn — cần suy luận chứ không phải tra bảng
// "hay" ở giữa câu là dạng hỏi A-hay-B ("vòi sen gắn trần hay gắn tường") —
// vẫn là so sánh dù không có chữ "so sánh"
const SO_SANH = /so sánh|khác nhau|khác gì|khác chỗ nào|đối chiếu|hơn kém|tốt hơn|đẹp hơn|rộng hơn|rẻ hơn|đắt hơn|nên chọn|nên mua|nên lấy|nên xem|tư vấn|phù hợp|hợp với|khuyên|ưu điểm|nhược điểm|lợi thế|so với|thì sao|ra sao|đánh giá|\shay\s/i;

// Câu dựa vào ngữ cảnh trước đó ("cái này", "mẫu đó", "còn cái kia thì sao") —
// phải đọc lại lịch sử hội thoại mới hiểu, đúng chỗ Opus hơn hẳn
// "so với ... thì sao" là lối nói tỉnh lược: so với cái gì thì phải nhìn câu
// trước mới biết, chưa chắc là chủ đề đang chiếu. Khác với "so sánh A với B"
// nêu đủ hai vế nên tự đứng một mình được.
const NGU_CANH = /(?:^|\s)(?:cái|mẫu|căn|lô|phòng|tầng|hình|ảnh)\s+(?:này|đó|kia|ấy|nọ)(?=\s|$|[,.?!])|(?:^|\s)(?:nó|đó|đấy|ấy|thế|vậy)(?=\s|$|[,.?!])|vừa nãy|lúc nãy|hồi nãy|ban nãy|nãy giờ|thế còn|vậy còn|còn lại|sao lại|so với|thì sao/i;

// Khách phủ định câu trước ("không phải cosmo, tôi muốn xem fusion") — phải hiểu
// cả ý bị bác bỏ lẫn ý thay thế, Haiku hay bám nhầm vào từ khóa bị phủ định
const PHU_DINH = /không phải|chứ không|đâu phải|nhầm rồi|sai rồi|ý tôi là|ý em là/i;

// So sánh ngầm bằng so sánh nhất: "mẫu nào rộng nhất dự án" — phải quét hết
// mọi mẫu rồi xếp hạng, không phải tra một dòng
const NHAT = /(?:^|\s)(?:rộng|lớn|to|nhỏ|hẹp|đẹp|rẻ|đắt|cao|mới|cũ|nhiều|ít)\s*nhất(?=\s|$|[,.?!])/i;

// Các hãng nhà — nhắc từ 2 hãng trở lên là câu so sánh dù không có chữ "so sánh"
const BRANDS = /cosmo|fusion|opus|signature|cashmere|office/gi;

/**
 * Câu trả lời có phụ thuộc vào những gì vừa nói trước đó không.
 *
 * Dùng để quyết định có được lưu câu trả lời vào bộ nhớ đệm hay không: "mẫu này
 * có mấy phòng ngủ" cho ra đáp án khác nhau tuỳ đang chiếu Cosmo hay Fusion, lưu
 * lại là sai. Còn "cosmo gen 2 ngang bao nhiêu mét" thì lúc nào cũng một đáp án.
 */
export function phuThuocNguCanh(question: string): boolean {
  const q = question.trim();
  return NGU_CANH.test(q) || PHU_DINH.test(q);
}

// Câu tư vấn cá nhân hoá — đáp án phụ thuộc vào những gì KHÁCH đã kể (số người
// trong nhà, ngân sách, sở thích), chứ không phải dữ kiện cố định của dự án.
const TU_VAN = /nên chọn|nên mua|nên lấy|nên xem|nên ở|tư vấn|phù hợp|hợp với|khuyên|dành cho|thích hợp|gia đình (tôi|em|mình|anh|chị)|nhà (tôi|em|mình)|ngân sách|khả năng tài chính/i;

/**
 * Đáp án có phụ thuộc vào riêng vị khách đang đứng trước máy không.
 *
 * Dùng để chặn ghi cache. Claude nhận TOÀN BỘ lịch sử hội thoại, nhưng khoá cache
 * chỉ có câu hỏi + chủ đề — lịch sử bị bỏ ra ngoài. Nếu lưu câu tư vấn thì khách
 * sau hỏi y hệt sẽ nhận lời khuyên đo ni theo ngân sách của khách trước.
 *
 * Câu tra cứu dữ kiện ("cosmo ngang mấy mét") thì không dính: khách nói gì trước
 * đó cũng không đổi được con số 5m.
 */
export function phuThuocKhachHang(question: string): boolean {
  return TU_VAN.test(question.trim());
}

/** Câu này có cần Opus không (true = khó) */
export function needsSmartModel(question: string, coLichSu: boolean): boolean {
  const q = question.trim();
  if (!q) return true;

  if (SO_SANH.test(q) || PHU_DINH.test(q) || NHAT.test(q)) return true;
  // Chỉ tính là câu ngữ cảnh khi thật sự CÓ hội thoại trước đó — câu đầu phiên
  // mà có chữ "này" thì cũng chẳng có gì để tham chiếu
  if (coLichSu && NGU_CANH.test(q)) return true;

  const brands = new Set((q.match(BRANDS) || []).map(b => b.toLowerCase()));
  if (brands.size >= 2) return true;

  // Câu dài hoặc nhiều vế ("lô 12 mẫu gì, tổng sàn bao nhiêu") — dễ trả lời sót vế
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 12) return true;
  if (/[,;]|(?:^|\s)(?:và|còn|rồi)\s/i.test(q) && words.length > 8) return true;

  return false;
}
