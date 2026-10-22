/**
 * Thử cách cắt câu trả lời thành gạch đầu dòng cho màn CHỮ trên TV.
 *
 * Chạy: npm run test:dong-tv
 *
 * Bản CHÉP của tachDongTv trong src/App.tsx — nhập thẳng từ đó thì phải kéo theo
 * cả React. Sửa bên kia nhớ sửa cả đây; dòng cuối bài thử sẽ nhắc.
 */
const TOI_DA_DONG_TV = 3;

function tachDongTv(cau: string): string[] {
  const don = (ds: string[]) => ds.map(d => d.trim().replace(/[.;,]+$/, "").trim()).filter(Boolean);
  let ds = don(cau.split(/\s*[;–—]\s*|\.\s+/));
  if (ds.length === 1 && ds[0].length > 40) ds = don(ds[0].split(/,\s*/));
  if (ds.length > TOI_DA_DONG_TV) {
    ds = [...ds.slice(0, TOI_DA_DONG_TV - 1), ds.slice(TOI_DA_DONG_TV - 1).join(", ")];
  }
  return ds;
}

const CA: [string, string[]][] = [
  // Ngăn bằng chấm phẩy — dấu ngăn mạnh, cắt thẳng
  ["Đã có sổ đỏ riêng từng căn; công chứng sang tên ngay sau ký.",
   ["Đã có sổ đỏ riêng từng căn", "công chứng sang tên ngay sau ký"]],

  // Liệt kê bằng dấu phẩy, câu dài → cắt ở phẩy. Câu THẬT của máy, trước đó dồn
  // hết vào một gạch đầu dòng dài thượt.
  ["Sổ hồng riêng từng căn, sở hữu vĩnh viễn, có sẵn giấy phép xây dựng, công chứng sang tên ngay",
   ["Sổ hồng riêng từng căn", "sở hữu vĩnh viễn", "có sẵn giấy phép xây dựng, công chứng sang tên ngay"]],

  // Câu NGẮN có phẩy thì để nguyên — tách ra thành mấy mẩu cụt còn khó đọc hơn
  ["Phí quản lý 0 đồng, vĩnh viễn", ["Phí quản lý 0 đồng, vĩnh viễn"]],

  // Một câu trơn, không dấu ngăn
  ["Dự án đã đủ điều kiện mở bán", ["Dự án đã đủ điều kiện mở bán"]],

  // Quá 3 vế: phần dư phải GỘP vào dòng cuối, không được mất chữ
  ["Một; hai; ba; bốn; năm", ["Một", "hai", "ba, bốn, năm"]],

  // Dấu chấm giữa câu cũng là dấu ngăn
  ["Thanh toán nhanh 85%. Vay tối đa 70%.", ["Thanh toán nhanh 85%", "Vay tối đa 70%"]],
];

let hong = 0;
for (const [cau, mong] of CA) {
  const ra = tachDongTv(cau);
  const dat = JSON.stringify(ra) === JSON.stringify(mong);
  if (!dat) hong++;
  console.log(`${dat ? "✅" : "❌"} "${cau.slice(0, 54)}"`);
  console.log(`   → ${JSON.stringify(ra)}`);
  if (!dat) console.log(`   mong: ${JSON.stringify(mong)}`);
}

/** Không được mất chữ: ghép các dòng lại phải còn đủ số chữ của câu gốc. */
for (const [cau] of CA) {
  const chuGoc = cau.replace(/[.,;]/g, " ").split(/\s+/).filter(Boolean).length;
  const chuRa = tachDongTv(cau).join(" ").replace(/[.,;]/g, " ").split(/\s+/).filter(Boolean).length;
  if (chuRa !== chuGoc) {
    hong++;
    console.log(`❌ MẤT CHỮ: "${cau.slice(0, 40)}" — gốc ${chuGoc} chữ, còn ${chuRa}`);
  }
}

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt — và không ca nào mất chữ");
console.log("Lưu ý: hàm ở đây là BẢN CHÉP của src/App.tsx — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
