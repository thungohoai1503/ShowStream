/**
 * Thử luật "khi nào TV dựng MÀN SỐ LIỆU".
 *
 * Chạy: npm run test:so-lieu
 *
 * Luật (chủ dự án chốt 5/11/2026): hễ CÂU TRẢ LỜI có con số là dựng màn số.
 * Trước đây xét CÂU HỎI, phải có "bao nhiêu"/"giá"/"diện tích" — chặt quá: hỏi
 * "căn 42 chi tiết như thế nào" thì máy trả đủ 43,75 m² đất và 250 m² sàn mà TV
 * vẫn đứng im.
 *
 * Chỗ chặn duy nhất còn lại là ẢNH MỚI: lượt nào ĐƯA ẢNH KHÁC lên thì nhường
 * ảnh, vì màn số phủ kín khung và che đúng tấm khách vừa xin xem. Cùng một chủ
 * đề đang chiếu thì KHÔNG tính là đổi ảnh — mấy tấm đó vẫn y nguyên trên màn,
 * che chúng bằng màn số không mất gì. Chặn bằng "có nêu chủ đề" thì chặt quá:
 * hỏi "tôi muốn xem thông tin chi tiết căn 42" là AI vẫn nêu chủ đề đang chiếu,
 * và TV đứng im dù câu trả lời đủ số.
 *
 * Bản CHÉP của CO_CON_SO + điều kiện doiAnh trong server.ts — sửa bên kia nhớ
 * sửa cả đây.
 */
const CO_CON_SO = /\d/;
const dungManSo = (cauTraLoi: string, doiAnh: boolean) => !doiAnh && CO_CON_SO.test(cauTraLoi);

const CA: [string, boolean, boolean][] = [
  // [câu trả lời, lượt này có đưa ẢNH MỚI lên không, mong dựng màn số]

  // CÓ SỐ, không ảnh → dựng
  ["Lô 42: đất 43,75 m², sàn 250 m², 6 tầng.", false, true],
  ["Giá 8,981 tỷ chưa nội thất, gói Air 9,277 tỷ.", false, true],
  ["Phí quản lý 0 đồng, vĩnh viễn.", false, true],
  ["Mặt tiền rộng 5 m.", false, true],
  // Câu hỏi không hề có chữ "bao nhiêu" — đúng cảnh luật cũ để lọt
  ["Căn 42 là Cosmo Gen 2, 6 tầng, 4 phòng ngủ.", false, true],

  // CÓ SỐ nhưng lượt này ĐƯA ẢNH MỚI lên → nhường ảnh
  ["Mẫu Cosmo Gen 2 có 6 tầng, 4 phòng ngủ.", true, false],
  ["Phòng khách tầng 1, trần cao 3,2 m.", true, false],
  // Vẫn chủ đề đang chiếu, không tấm ảnh nào đổi → màn số vẫn lên. Đúng câu
  // làm lộ ra luật cũ chặt quá tay.
  ["Lô 42 Cosmo Gen 2: 43,75 m² đất, 250 m² sàn, 6 tầng, 4 phòng ngủ.", false, true],

  // KHÔNG có số → không có gì để dựng
  ["Sổ hồng riêng từng căn, chủ đầu tư bàn giao kèm.", false, false],
  ["Pháp lý đầy đủ, công chứng ngay khi ký.", false, false],
  ["Chủ đầu tư là Nhã Đạt.", false, false],
];

let hong = 0;
for (const [cau, doiAnh, mong] of CA) {
  const ra = dungManSo(cau, doiAnh);
  const dat = ra === mong;
  if (!dat) hong++;
  console.log(`${dat ? "✅" : "❌"} ${ra ? "MÀN SỐ " : "không   "}${doiAnh ? "(ảnh mới)" : "         "}← "${cau}"${dat ? "" : `  (mong: ${mong ? "MÀN SỐ" : "không"})`}`);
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
console.log("Lưu ý: luật ở đây là BẢN CHÉP của server.ts — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
