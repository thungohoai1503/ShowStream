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

/**
 * Phần hai: khoá so sánh số — bộ lọc "số phải nằm trong câu trả lời" dựa vào nó.
 * Bản CHÉP của khoaSo trong server.ts.
 */
function khoaSo(x: string): string {
  let nguyen = x, thapPhan = "";
  const coCham = x.includes("."), coPhay = x.includes(",");
  if (coCham && coPhay) {
    const [a, b = ""] = x.replace(/[.]/g, "").split(",");
    nguyen = a; thapPhan = b;
  } else if (coPhay) {
    const [a, b = ""] = x.split(",");
    nguyen = a; thapPhan = b;
  } else if (coCham) {
    const phan = x.split(".");
    const cuoi = phan[phan.length - 1];
    if (phan.length > 1 && cuoi.length === 3) nguyen = phan.join("");
    else { nguyen = phan.slice(0, -1).join(""); thapPhan = cuoi; }
  }
  thapPhan = thapPhan.replace(/0+$/, "");
  nguyen = nguyen.replace(/^0+(?=[0-9])/, "");
  return thapPhan ? nguyen + "." + thapPhan : nguyen;
}

console.log("");
console.log("-- Khoa so sanh so --");
const CA_SO: [string, string, boolean][] = [
  // Cùng một số, khác cách viết → PHẢI khớp. Đúng ca đã làm hỏng bảng số liệu
  // giá lô 50: bảng ghi "11,470 tỷ", câu trả lời ghi "11,47 tỷ".
  ["11,470", "11,47", true],
  ["9,710", "9,71", true],
  ["250", "250", true],
  ["0", "0", true],
  ["43,75", "43,75", true],
  // Số KHÁC nhau → phải loại. Đây là lý do bộ lọc tồn tại: hỏi giá lô 50, máy
  // từng thêm dòng "diện tích đất 57 m²" trong khi lô 50 là 42,92.
  ["57", "42,92", false],
  ["11,47", "11,8", false],
  ["70", "30", false],
];
for (const [a, b, mong] of CA_SO) {
  const dat = (khoaSo(a) === khoaSo(b)) === mong;
  if (!dat) hong++;
  console.log(`${dat ? "OK" : "HONG"}  "${a}" ${mong ? "=" : "!="} "${b}"   (khoa: ${khoaSo(a)} / ${khoaSo(b)})`);
}

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt");
console.log("Lưu ý: regex ở đây là BẢN CHÉP của server.ts — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
