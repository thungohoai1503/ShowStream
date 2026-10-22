/**
 * Thử bộ đoán LĨNH VỰC của câu hỏi bằng chữ — tên hàng cho thẻ chữ trong lưới.
 *
 * Chạy: npm run test:linh-vuc
 *
 * Đây là đường DỰ PHÒNG: bình thường AI chọn lĩnh vực trong danh sách đóng, luật
 * chữ chỉ chạy khi AI không trả lời được hoặc trả về nhãn lạ. Mà đó lại đúng lúc
 * thẻ vẫn phải có tên tử tế, nên nó phải đúng.
 *
 * Bản CHÉP của server.ts — sửa bên kia nhớ sửa cả đây.
 */
const LINH_VUC = [
  "Pháp lý", "Giá & thanh toán", "Chính sách bán hàng", "Kết cấu & diện tích",
  "Tiện ích", "Bàn giao & nội thất", "Vị trí & giao thông", "Tiến độ", "Khác",
] as const;
type LinhVuc = typeof LINH_VUC[number];

const DAU_HIEU_LINH_VUC: [LinhVuc, RegExp][] = [
  ["Pháp lý", /pháp l[ýy]|sổ hồng|sổ đỏ|sổ riêng|giấy phép|giấy tờ|công chứng|sang tên|hợp đồng|hoàn công|quy hoạch|sở hữu/i],
  ["Giá & thanh toán", /giá|bao nhiêu tiền|tỷ|triệu|chiết khấu|trả góp|vay|lãi suất|thanh toán|đặt cọc|cọc|ngân hàng/i],
  ["Chính sách bán hàng", /chính sách|ưu đãi|khuyến mãi|quà tặng|cam kết|hỗ trợ|ân hạn|tiến độ thanh toán/i],
  ["Bàn giao & nội thất", /bàn giao|nội thất|gói air|gói max|thiết bị|hoàn thiện|sơn|gạch|bếp từ|điều hoà|máy lạnh/i],
  ["Kết cấu & diện tích", /diện tích|mét vuông|m2|mặt tiền|kết cấu|tầng|phòng ngủ|phòng tắm|sàn|thang máy|móng|cọc bê tông/i],
  ["Tiện ích", /tiện ích|hồ bơi|công viên|sân chơi|gym|trường|chợ|siêu thị|bệnh viện|cà phê|nhà hàng|bbq/i],
  ["Vị trí & giao thông", /vị trí|ở đâu|cách|bao xa|đường|cầu|kẹt xe|metro|bến xe|quận|trung tâm/i],
  ["Tiến độ", /tiến độ|khi nào xong|bao giờ xong|thi công|xây tới đâu|mở bán|ra hàng/i],
];
function linhVucTuCau(cau: string): LinhVuc {
  for (const [ten, mau] of DAU_HIEU_LINH_VUC) if (mau.test(cau)) return ten;
  return "Khác";
}

const CA: [string, LinhVuc][] = [
  // Chính câu user lấy làm ví dụ
  ["sổ hồng riêng từng căn hả?", "Pháp lý"],
  ["pháp lý dự án thế nào", "Pháp lý"],
  ["khi nào công chứng sang tên", "Pháp lý"],

  ["lô 50 bao nhiêu tiền", "Giá & thanh toán"],
  ["vay ngân hàng được bao nhiêu phần trăm", "Giá & thanh toán"],
  ["chiết khấu bao nhiêu nếu trả thẳng", "Giá & thanh toán"],

  ["có chính sách ưu đãi gì không", "Chính sách bán hàng"],
  ["ân hạn gốc mấy tháng", "Chính sách bán hàng"],

  ["bàn giao có nội thất không", "Bàn giao & nội thất"],
  ["gói Air gồm những gì", "Bàn giao & nội thất"],

  ["diện tích sàn bao nhiêu", "Kết cấu & diện tích"],
  ["nhà mấy phòng ngủ", "Kết cấu & diện tích"],
  ["có thang máy không", "Kết cấu & diện tích"],

  ["khu này có hồ bơi không", "Tiện ích"],
  ["gần đây có siêu thị nào không", "Tiện ích"],

  ["dự án nằm ở đâu", "Vị trí & giao thông"],

  ["tiến độ thi công tới đâu rồi", "Tiến độ"],
  ["khi nào xong", "Tiến độ"],

  // Không thuộc nhóm nào
  ["chủ đầu tư là ai", "Khác"],
  ["anh tên gì", "Khác"],
];

let hong = 0;
for (const [cau, mong] of CA) {
  const ra = linhVucTuCau(cau);
  const dat = ra === mong;
  if (!dat) hong++;
  console.log(`${dat ? "✅" : "❌"} ${ra.padEnd(21)} ← "${cau}"${dat ? "" : `  (mong: ${mong})`}`);
}

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt");
console.log("Lưu ý: bảng dấu hiệu ở đây là BẢN CHÉP của server.ts — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
