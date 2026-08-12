/**
 * Kiểm luật: câu nào ĐƯỢC lưu vào bộ nhớ đệm câu trả lời, câu nào KHÔNG.
 *
 * Hướng sai nguy hiểm là lưu nhầm câu phụ thuộc ngữ cảnh hoặc phụ thuộc vị khách:
 * khách sau hỏi y hệt sẽ nhận đáp án đo ni cho khách trước. Lưu hụt một câu chỉ
 * tốn thêm một lượt gọi API. Nên bài test coi "LƯU NHẦM" là lỗi làm đỏ build.
 *
 * Chạy: npm run test:cache   (không cần server, không tốn tiền API)
 */
import { phuThuocNguCanh, phuThuocKhachHang } from "../model-router.ts";

const duocLuu = (c: string) => !phuThuocNguCanh(c) && !phuThuocKhachHang(c);

// Dữ kiện cố định của dự án — khách nói gì trước đó cũng không đổi được đáp án
const NEN_LUU = [
  "cosmo gen 2 ngang bao nhiêu mét",
  "cho xem bếp cosmo gen 2",
  "fusion gen 5 có mấy phòng ngủ",
  "lô 50 giá bao nhiêu",
  "tổng diện tích sàn cosmo gen 2",
  "phòng tắm master fusion gen 5 đâu",
  "so sánh cosmo gen 2 với fusion gen 5",
  "dự án có bao nhiêu lô",
  "chi tiết pháp lý dự án",
  "cosmo gen 1 có thang máy không",
];

// Đáp án đổi theo ảnh đang chiếu hoặc theo lời khách vừa kể
const KHONG_LUU = [
  // bám ngữ cảnh màn hình
  "mẫu này có mấy phòng ngủ",
  "so với fusion thì sao",
  "còn cái kia thì sao",
  "không phải cosmo, tôi muốn xem fusion",
  "nãy giờ tôi hỏi lô số mấy",
  // đo ni theo vị khách
  "nên chọn cosmo hay fusion",
  "mẫu nào phù hợp với gia đình tôi",
  "nhà tôi 5 người thì nên ở mẫu nào",
  "ngân sách 10 tỷ thì mua được mẫu nào",
  "tư vấn giúp tôi chọn nhà",
  "mẫu nào thích hợp cho người mới lập gia đình",
];

let hong = 0;
for (const c of NEN_LUU) {
  if (!duocLuu(c)) console.log(`⚠️  LƯU HỤT  "${c}" — chỉ tốn thêm 1 lượt API, không sai đáp án`);
}
for (const c of KHONG_LUU) {
  if (duocLuu(c)) { hong++; console.log(`❌ LƯU NHẦM "${c}" — khách sau sẽ nhận đáp án của khách trước`); }
}

const luuDuoc = NEN_LUU.filter(duocLuu).length;
console.log(`\nCâu nguy hiểm chặn đúng : ${KHONG_LUU.length - hong}/${KHONG_LUU.length}`);
console.log(`Câu dữ kiện lưu được    : ${luuDuoc}/${NEN_LUU.length}`);
process.exit(hong ? 1 : 0);
