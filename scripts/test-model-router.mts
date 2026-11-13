/**
 * Kiểm tra việc chia câu hỏi cho Haiku (rẻ) hay Opus (giỏi).
 *
 * Hướng sai nguy hiểm là đưa câu KHÓ xuống Haiku — khách đứng trước TV nhận câu
 * trả lời hụt. Đưa nhầm câu dễ lên Opus chỉ tốn tiền. Nên bài test này coi
 * "HẠ NHẦM" là lỗi nặng, còn tỉ lệ tiết kiệm chỉ là thông tin tham khảo.
 *
 * Chạy: npm run test:router   (không cần server, không tốn tiền API)
 */
import { needsSmartModel } from "../model-router.ts";

// Câu tra cứu thẳng, một mẫu, một dữ kiện → Haiku là đủ
const DE: string[] = [
  "cosmo gen 2 ngang bao nhiêu mét",
  "fusion gen 5 ngang bao nhiêu mét",
  "cosmo gen 2 có mấy phòng ngủ",
  "tổng diện tích sàn cosmo gen 2",
  "lô 12 mẫu gì",
  "xem bếp fusion gen 5",
  "cho xem ngoại thất cosmo",
  "thông tin mẫu opus",
  "phòng tắm master fusion gen 5 đâu",
  "chi tiết pháp lý dự án",
  "dự án có bao nhiêu lô",
  "cosmo gen 1 có thang máy không",
  // Dự án bỏ hẳn phần so sánh (13/11/2026) — mấy câu này nay đi model thường.
  // Để ở đây để chốt: ai đó đưa lại luật so sánh vào là bài thử kêu ngay.
  "so sánh cosmo gen 2 với fusion gen 5",
  "cosmo với fusion khác nhau chỗ nào",
  "vòi sen gắn trần hay gắn tường",
  "mẫu nào rộng hơn",
];

// Câu cần suy luận, tư vấn, hoặc bám ngữ cảnh → phải là Opus.
//
// Mấy ca SO SÁNH thuần ("so sánh A với B", "A khác B chỗ nào", "A hay B") đã
// rời khỏi đây ngày 13/11/2026: dự án bỏ hẳn phần so sánh, nên chúng đi model
// thường như mọi câu tra cứu.
const KHO: { hoi: string; coLichSu: boolean }[] = [
  { hoi: "nên chọn cosmo hay fusion", coLichSu: false },
  { hoi: "mẫu này có mấy phòng ngủ", coLichSu: true },
  { hoi: "còn cái kia thì sao", coLichSu: true },
  { hoi: "lô 12 mẫu gì, tổng diện tích sàn cosmo bao nhiêu", coLichSu: false },
  { hoi: "ưu điểm của fusion gen 5 là gì", coLichSu: false },
  // Bốn ca dưới đây lấy từ log thật, ban đầu bị hạ nhầm xuống Haiku
  { hoi: "mẫu nào rộng nhất dự án", coLichSu: false },
  { hoi: "nãy giờ tôi đã hỏi lô số mấy", coLichSu: true },
  { hoi: "không phải cosmo, tôi muốn xem fusion gen 5", coLichSu: true },
  { hoi: "câu 14 mà sao lại là Hóc Môn", coLichSu: true },
];

let hong = 0;
for (const c of DE) {
  if (needsSmartModel(c, false)) {
    console.log(`⚠️  PHÍ    "${c}" — câu dễ mà vẫn đẩy lên Opus`);
  }
}
for (const c of KHO) {
  if (!needsSmartModel(c.hoi, c.coLichSu)) {
    hong++;
    console.log(`❌ HẠ NHẦM "${c.hoi}" — câu khó mà giao Haiku`);
  }
}

const deDungHaiku = DE.filter(c => !needsSmartModel(c, false)).length;
console.log(`\nCâu khó giao đúng Opus : ${KHO.length - hong}/${KHO.length}`);
console.log(`Câu dễ hạ được Haiku   : ${deDungHaiku}/${DE.length}`);
process.exit(hong ? 1 : 0);
