/**
 * Kiểm tra bộ lọc câu rác trước khi gọi API.
 *
 * Câu trong file này lấy nguyên văn từ log chạy thật — cột trái là những mẩu
 * micro nghe được lúc sales nói chuyện (phải chặn), cột phải là câu hỏi thật
 * (tuyệt đối không được chặn).
 *
 * Bắt hụt một câu rác chỉ tốn tiền. Chặn nhầm một câu hỏi thật thì khách đứng
 * trước TV mà không có gì xảy ra — nặng hơn nhiều. Nên khi sửa bộ lọc, số ca
 * "CHẶN NHẦM" phải luôn bằng 0.
 *
 * Chạy: npm run test:junk   (không cần server, không tốn tiền API)
 */
import { isJunkUtterance } from "../junk-filter.ts";

// Lấy từ log thật — phải CHẶN
const RAC = [
  "nè", "rồi", "hả", "mày", "nghỉ hả", "vừa nãy", "đúng không",
  "ten tén ten tèn ten", "tèn ten ten ten ten ten",
  "nó đi sửa", "mổ mắt", "nên cu rừng", "sữa gì",
  "đừng buồn đến sáng", "bác này ngang ngang",
];

// Câu hỏi thật — KHÔNG được chặn
const THAT = [
  "so sánh", "nội thất đâu", "so với fusion thì sao",
  "xem bếp fusion gen 5", "thông tin mẫu opus", "cosmo gen 2 có mấy phòng ngủ",
  "tầng 4 của Fusion Z4", "chi tiết pháp lý dự án", "lô 12 mẫu gì",
  "giá bao nhiêu", "phòng nào có bồn tắm nằm", "tổng diện tích sàn cosmo gen 2",
  "nên chọn cosmo hay fusion", "mẫu này có mấy phòng ngủ",
  "bếp đâu", "ngang mấy mét", "vòi sen gắn trần hay gắn tường",
  "giá bitcoin hôm nay",   // ngoài phạm vi nhưng vẫn phải để Claude trả lời tử tế
];

let hong = 0;
for (const c of RAC) {
  if (!isJunkUtterance(c)) { hong++; console.log(`❌ LỌT RÁC   "${c}" — vẫn gọi API`); }
}
for (const c of THAT) {
  if (isJunkUtterance(c)) { hong++; console.log(`❌ CHẶN NHẦM "${c}" — câu hỏi thật bị nuốt`); }
}

const tong = RAC.length + THAT.length;
console.log(`\n${tong - hong}/${tong} đạt  (chặn ${RAC.length} câu rác, giữ ${THAT.length} câu thật)`);
process.exit(hong ? 1 : 0);
