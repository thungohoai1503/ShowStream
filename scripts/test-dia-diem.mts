/**
 * Thử bộ bắt địa điểm ngoài dự án bằng CHỮ (đường dự phòng khi AI hết tiền).
 *
 * Chạy: npm run test:dia-diem
 *
 * Chép nguyên hai mẫu regex từ server.ts thay vì nhập vào — server.ts kéo theo
 * cả Express, Anthropic SDK và việc đọc SSOT, nhập vào là phải bật nguyên máy
 * chủ mới chạy được một phép thử chuỗi. Đổi regex bên kia thì sửa cả ở đây, và
 * dòng cuối của bài thử sẽ nhắc điều đó.
 */
const HOI_DUONG = [
  /(?:cách|tới|đến|ra|đi)\s+(.{3,45}?)\s*(?:bao xa|xa không|bao nhiêu km|mấy km|bao lâu|mất bao)/i,
  /gần\s+(.{3,45}?)\s*(?:không|hông|hem)\s*\??$/i,
];
function diaDiemTuCau(cau: string): string | undefined {
  const m = HOI_DUONG.map(r => cau.match(r)).find(Boolean);
  if (!m) return undefined;
  const ten = m[1].trim().replace(/^(đây|dự án|chỗ|cái|bên)\s+/i, "").trim();
  return ten.length >= 3 ? ten : undefined;
}

const CA: [string, string | undefined][] = [
  // Có hỏi đường — phải ra tên nơi chốn
  ["dự án này cách bệnh viện Chợ Rẫy bao xa", "bệnh viện Chợ Rẫy"],
  ["từ đây tới sân bay Tân Sơn Nhất bao nhiêu km", "sân bay Tân Sơn Nhất"],
  ["đi chợ Bình Tây mất bao lâu", "chợ Bình Tây"],
  ["có gần trường Đại học Văn Hiến không", "trường Đại học Văn Hiến"],
  ["chỗ này gần chợ Bình Tây hem", "chợ Bình Tây"],
  ["ra quận 1 bao xa", "quận 1"],

  // KHÔNG hỏi đường — phải im lặng
  ["hồ bơi ở đâu", undefined],
  ["lô 42 giá bao nhiêu", undefined],
  ["tầng 3 có gì", undefined],
  // "cách đó" là trỏ ngược về câu trước, không phải tên nơi chốn
  ["nhà này cách đó bao xa", undefined],
  // Đuôi "không" rất dễ ăn nhầm nếu gộp vào mẫu thứ nhất
  ["đi tắm không", undefined],
  ["mẫu này có thang máy không", undefined],
];

let hong = 0;
for (const [cau, mong] of CA) {
  const ra = diaDiemTuCau(cau);
  const dat = ra === mong;
  if (!dat) hong++;
  console.log(`${dat ? "✅" : "❌"} "${cau}" → ${ra ?? "—"}${dat ? "" : `  (mong: ${mong ?? "—"})`}`);
}

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt");
console.log("Lưu ý: hai mẫu regex ở đây là BẢN CHÉP của server.ts — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
