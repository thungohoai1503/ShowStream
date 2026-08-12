/**
 * Kiểm bộ sửa lỗi nghe nhầm, dùng câu THẬT ghi lại từ micro.
 *
 * Hướng sai nguy hiểm là sửa nhầm câu tiếng Việt bình thường: "phương thức thanh
 * toán" mà thành tên mẫu nhà thì khách hỏi cách trả góp lại nhận ảnh nhà. Nên
 * phần "KHÔNG ĐƯỢC ĐỔI" là lỗi làm đỏ build, còn nghe nhầm chưa sửa được chỉ
 * cảnh báo — AI vẫn hiểu được ý, chỉ là mất đường ghép ảnh so sánh bằng code.
 *
 * Chạy: npm run test:autocorrect   (không cần server, không tốn tiền API)
 */
import { autocorrectSpeech } from "../autocorrect.ts";

// Nguyên văn micro nghe được → mong muốn có trong kết quả
const NGHE_NHAM: [string, string][] = [
  ["so sánh mẫu nhà costma xem 2 và phương thức sinh năm", "cosmo gen 2"],
  ["costma xem 2", "cosmo gen 2"],
  ["cot ma gen 2", "cosmo gen 2"],
  ["cotsmall gen 2", "cosmo gen 2"],
  ["cốt mô J 2", "cosmo gen 2"],
  ["fusion zen 5", "fusion gen 5"],
  ["phu sin gen 5", "fusion gen 5"],
];

// Câu tiếng Việt bình thường trong showroom — TUYỆT ĐỐI không được đổi
const KHONG_DUOC_DOI = [
  "cột nhà bằng bê tông",
  "cột mốc bàn giao nhà",
  "phương thức thanh toán thế nào",
  "anh ấy sinh năm 1990",
  "cho xem 2 tấm ảnh",
  "vòi sen 2 gắn ở đâu",
  "chị xem 3 căn này giúp em",
];

let hong = 0;
for (const [vao, mong] of NGHE_NHAM) {
  const ra = autocorrectSpeech(vao);
  if (!ra.toLowerCase().includes(mong)) {
    console.log(`⚠️  CHƯA SỬA ĐƯỢC "${vao}"\n     → "${ra}"  (mong có "${mong}")`);
  }
}
for (const c of KHONG_DUOC_DOI) {
  const ra = autocorrectSpeech(c);
  if (ra !== c) { hong++; console.log(`❌ SỬA NHẦM "${c}"\n     → "${ra}"`); }
}

const sua = NGHE_NHAM.filter(([v, m]) => autocorrectSpeech(v).toLowerCase().includes(m)).length;
console.log(`\nNghe nhầm sửa được   : ${sua}/${NGHE_NHAM.length}`);
console.log(`Câu thường giữ nguyên: ${KHONG_DUOC_DOI.length - hong}/${KHONG_DUOC_DOI.length}`);
process.exit(hong ? 1 : 0);
