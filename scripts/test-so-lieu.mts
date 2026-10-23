/**
 * Thử luật "khi nào TV dựng MÀN SỐ LIỆU".
 *
 * Chạy: npm run test:so-lieu
 *
 * Luật: chỉ dựng bảng số khi CHÍNH CÂU HỎI cần con số chính xác. Câu trả lời có
 * dính con số thì chưa đủ — hỏi pháp lý mà đáp án nhắc "0 đồng phí quản lý" thì
 * khách nhận một bảng số cho một câu chẳng ai hỏi số.
 *
 * Bản CHÉP của HOI_SO_LIEU trong server.ts — sửa bên kia nhớ sửa cả đây.
 */
const HOI_SO_LIEU = /bao nhiêu|mấy |bao lớn|bao rộng|bao xa|bao lâu|giá|tiền|phí|chi phí|diện tích|m2|mét vuông|lãi|trả góp|thanh toán|rộng|dài|cao/i;

const CA: [string, boolean][] = [
  // CẦN bảng số — câu hỏi đòi con số chính xác
  ["lô 42 giá bao nhiêu", true],
  ["diện tích sàn bao nhiêu", true],
  ["phí quản lý mỗi tháng bao nhiêu", true],
  ["mặt tiền rộng mấy mét", true],
  ["lãi suất vay bao nhiêu", true],
  ["tiến độ thanh toán thế nào", true],
  ["nhà này cao bao nhiêu", true],

  // KHÔNG cần bảng số — trả lời bằng gạch đầu dòng chữ là đủ
  ["pháp lý dự án thế nào", false],
  ["sổ hồng riêng từng căn hả", false],
  ["cho xem mẫu nhà Cosmo Gen 2", false],
  ["có chính sách ưu đãi gì không", false],
  ["bàn giao có nội thất không", false],
  ["chủ đầu tư là ai", false],
  ["khi nào xong", false],
];

let hong = 0;
for (const [cau, mong] of CA) {
  const ra = HOI_SO_LIEU.test(cau);
  const dat = ra === mong;
  if (!dat) hong++;
  console.log(`${dat ? "✅" : "❌"} ${ra ? "BẢNG SỐ " : "chữ     "} ← "${cau}"${dat ? "" : `  (mong: ${mong ? "BẢNG SỐ" : "chữ"})`}`);
}

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt");
console.log("Lưu ý: regex ở đây là BẢN CHÉP của server.ts — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
