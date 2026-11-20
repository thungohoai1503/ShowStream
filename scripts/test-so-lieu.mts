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
 * Chỗ chặn còn lại là ẢNH MỚI: lượt nào ĐƯA ẢNH KHÁC lên thì nhường ảnh, vì
 * màn số phủ kín khung và che đúng tấm khách vừa xin xem. Cùng một chủ đề đang
 * chiếu thì KHÔNG tính là đổi ảnh — mấy tấm đó vẫn y nguyên trên màn, che chúng
 * bằng màn số không mất gì. Chặn bằng "có nêu chủ đề" thì chặt quá: hỏi "tôi
 * muốn xem thông tin chi tiết căn 42" là AI vẫn nêu chủ đề đang chiếu, và TV
 * đứng im dù câu trả lời đủ số.
 *
 * NGOẠI LỆ (chủ dự án chốt 13/11/2026): câu ĐO ĐẠC — giá, diện tích, số tầng,
 * số phòng — thì màn số đi TRƯỚC cả luật nhường ảnh. Khách hỏi "mấy tầng" là
 * xin một CON SỐ, không phải xin nhìn.
 *
 * Bản CHÉP của CO_CON_SO, hoiChiSo và điều kiện doiAnh trong server.ts — sửa
 * bên kia nhớ sửa cả đây.
 */
const CO_CON_SO = /\d/;
const HOI_GIA = /giá|chi phí|bao nhiêu tiền|tổng tiền|đơn giá/i;
const HOI_DIEN_TICH = /diện tích|mét vuông|m²|\bm2\b|bao lớn|bao rộng|rộng bao nhiêu|dài bao nhiêu|ngang bao nhiêu/i;
const CHU_DEM = /bao nhiêu|mấy|số lượng|tổng số|gồm mấy|có mấy/i;
const THU_DEM = /tầng|lầu|phòng|wc|toilet|chỗ đậu|chỗ để xe/i;
const hoiChiSo = (cau: string) =>
  HOI_GIA.test(cau) || HOI_DIEN_TICH.test(cau) || (CHU_DEM.test(cau) && THU_DEM.test(cau));

const dungManSo = (cauHoi: string, cauTraLoi: string, doiAnh: boolean) =>
  (!doiAnh || hoiChiSo(cauHoi)) && CO_CON_SO.test(cauTraLoi);

const CA: [string, string, boolean, boolean][] = [
  // [câu hỏi, câu trả lời, lượt này có đưa ẢNH MỚI lên không, mong dựng màn số]

  // CÓ SỐ, không ảnh → dựng
  ["lô 42 thế nào", "Lô 42: đất 43,75 m², sàn 250 m², 6 tầng.", false, true],
  ["giá lô 42", "Giá 8,981 tỷ chưa nội thất, gói Air 9,277 tỷ.", false, true],
  ["phí quản lý sao", "Phí quản lý 0 đồng, vĩnh viễn.", false, true],
  ["mặt tiền thế nào", "Mặt tiền rộng 5 m.", false, true],
  // Câu hỏi không hề có chữ "bao nhiêu" — đúng cảnh luật cũ để lọt
  ["căn 42 chi tiết như thế nào", "Căn 42 là Cosmo Gen 2, 6 tầng, 4 phòng ngủ.", false, true],

  // Có SỐ nhưng lượt này ĐƯA ẢNH MỚI lên, mà câu hỏi là xin NHÌN → nhường ảnh
  ["cho xem mẫu Cosmo Gen 2", "Mẫu Cosmo Gen 2 có 6 tầng, 4 phòng ngủ.", true, false],
  ["phòng khách trông sao", "Phòng khách tầng 1, trần cao 3,2 m.", true, false],
  ["phòng ngủ master thế nào", "Phòng ngủ master rộng 35 m², có ban công.", true, false],

  // ĐO ĐẠC: có ảnh mới vẫn DỰNG — giá, diện tích, số tầng, số phòng
  ["căn này giá bao nhiêu", "Cosmo Gen 2 giá 8,981 tỷ chưa nội thất.", true, true],
  ["diện tích bao nhiêu", "Đất 43,75 m², sàn sử dụng 250 m².", true, true],
  ["nhà mấy tầng", "Cosmo Gen 2 cao 6 tầng: trệt, lửng, 3 lầu, sân thượng.", true, true],
  ["có bao nhiêu phòng ngủ", "Cosmo Gen 2 có 4 phòng ngủ.", true, true],
  ["mặt tiền ngang bao nhiêu", "Mặt tiền rộng 5 m, dài 9 m.", true, true],

  // Vẫn chủ đề đang chiếu, không tấm ảnh nào đổi → màn số vẫn lên. Đúng câu
  // làm lộ ra luật cũ chặt quá tay.
  ["xem chi tiết căn 42", "Lô 42 Cosmo Gen 2: 43,75 m² đất, 250 m² sàn, 6 tầng, 4 phòng ngủ.", false, true],

  // KHÔNG có số → không có gì để dựng, dù câu hỏi là câu đo đạc
  ["pháp lý sao", "Sổ hồng riêng từng căn, chủ đầu tư bàn giao kèm.", false, false],
  ["giá có thương lượng được không", "Giá đã tốt nhất, anh gặp chủ đầu tư trao đổi thêm.", true, false],
  ["chủ đầu tư là ai", "Chủ đầu tư là Nhã Đạt.", false, false],
];

let hong = 0;
for (const [hoi, cau, doiAnh, mong] of CA) {
  const ra = dungManSo(hoi, cau, doiAnh);
  const dat = ra === mong;
  if (!dat) hong++;
  console.log(`${dat ? "✅" : "❌"} ${ra ? "MÀN SỐ " : "không   "}${doiAnh ? "(ảnh mới)" : "         "}← "${hoi}" → "${cau}"${dat ? "" : `  (mong: ${mong ? "MÀN SỐ" : "không"})`}`);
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

console.log("");
console.log("-- Doc con so trong mot cau (layConSo) --");
/**
 * Bản CHÉP của layConSo trong server.ts.
 *
 * Chữ số dính liền sau một chữ cái là ĐƠN VỊ, không phải con số: "m2", "m3".
 * Đọc nhầm thì "18 m2" ra HAI số, bộ lọc đòi cả số 2 phải nằm trong câu trả
 * lời, và cả dòng bị vứt — màn số không dựng được, TV giữ nguyên ảnh của câu
 * TRƯỚC. Nhìn từ ngoài y như "hỏi diện tích mà máy ra hình".
 */
const layConSo = (x: string): string[] =>
  (x.match(/(?<!\p{L})\d+(?:[.,]\d+)*/gu) || []).map(khoaSo);

const CA_DOC: [string, string[]][] = [
  // Lỗi chủ dự án bắt được 20/11/2026 — AI gõ "m2" thay vì "m²"
  ["18 m2", ["18"]],
  ["21,5 m2", ["21.5"]],
  ["250 m3", ["250"]],
  // Dạng có dấu mũ vẫn phải y như cũ
  ["18 m²", ["18"]],
  ["43,75 m²", ["43.75"]],
  // Số đứng riêng sau khoảng trắng thì KHÔNG được bỏ
  ["Cosmo Gen 2", ["2"]],
  ["6 tầng", ["6"]],
  ["11,470 tỷ", ["11.47"]],
  ["Trệt + 3 Lầu", ["3"]],
];
for (const [vao, mong] of CA_DOC) {
  const ra = layConSo(vao);
  const dat = JSON.stringify(ra) === JSON.stringify(mong);
  if (!dat) hong++;
  console.log(`${dat ? "OK" : "HONG"}  "${vao}" -> [${ra.join(", ")}]${dat ? "" : "  (mong [" + mong.join(", ") + "])"}`);
}

console.log(hong ? `\n${hong} ca HỎNG` : "\nTất cả đạt");
console.log("Lưu ý: luật ở đây là BẢN CHÉP của server.ts — sửa bên kia thì sửa cả đây.");
if (hong) process.exit(1);
