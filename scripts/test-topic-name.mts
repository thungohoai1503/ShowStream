/**
 * Kiểm bộ cứu tên chủ đề — chạy được không cần server, không tốn API.
 *   npm run test:topic-name
 *
 * Dữ liệu mẫu lấy đúng theo thư viện thật: tên chủ đề ngắn ("Cosmo Gen 1") nhưng
 * thư mục ảnh dài ("Mẫu nhà Cosmo thế hệ thứ nhất") — chính chỗ AI nhặt nhầm.
 */
import { timTopicGanDung, type TopicNhe } from "../topic-name.ts";

let hong = 0;
const kiem = (ten: string, thuc: unknown, mong: unknown) => {
  const a = JSON.stringify(thuc), b = JSON.stringify(mong);
  if (a === b) console.log(`✅ ${ten}`);
  else { hong++; console.log(`❌ ${ten}\n   được : ${a}\n   mong  : ${b}`); }
};

const TM1 = "Mẫu nhà Cosmo thế hệ thứ nhất";
const TM2 = "Mẫu nhà Fusion Gen 4 chi tiết";
const kho: TopicNhe[] = [
  { name: "Cosmo Gen 1", images: [`${TM1}/ngoai-that-1.jpg`, `${TM1}/ngoai-that-2.jpg`] },
  { name: "Cosmo Gen 1 - Tầng 4", images: [`${TM1}/Tầng 4/a.jpg`, `${TM1}/Tầng 4/b.jpg`] },
  { name: "Cosmo Gen 1 - Tầng 4 - phòng ngủ 2", images: [`${TM1}/Tầng 4/phòng ngủ 2/c.jpg`] },
  { name: "Fusion Gen 4", images: [`${TM2}/ngoai-that.jpg`] },
  { name: "Chủ đề rỗng", images: [] },
];

// ─── Khớp đúng tên, vẫn phải chạy như cũ ───
kiem("tên đúng y hệt", timTopicGanDung("Cosmo Gen 1", kho), "Cosmo Gen 1");
kiem("khác hoa thường vẫn khớp", timTopicGanDung("cosmo gen 1", kho), "Cosmo Gen 1");
kiem("thừa khoảng trắng vẫn khớp", timTopicGanDung("  Cosmo   Gen 1 ", kho), "Cosmo Gen 1");
kiem("tên chi tiết giữ nguyên, không bị kéo về cha", timTopicGanDung("Cosmo Gen 1 - Tầng 4", kho), "Cosmo Gen 1 - Tầng 4");

// ─── Lỗi thật đã bắt được: AI gửi tên THƯ MỤC ───
kiem("AI gửi tên thư mục → cứu về chủ đề tổng quát", timTopicGanDung(TM1, kho), "Cosmo Gen 1");
kiem("  thư mục khác cũng cứu được", timTopicGanDung(TM2, kho), "Fusion Gen 4");
kiem("thư mục con → cứu về chủ đề của tầng đó", timTopicGanDung(`${TM1}/Tầng 4`, kho), "Cosmo Gen 1 - Tầng 4");

// ─── Không đoán mò: thà không chiếu còn hơn chiếu nhầm mẫu nhà ───
kiem("tên bịa → null", timTopicGanDung("Mẫu nhà Không Có Thật", kho), null);
kiem("mẫu chưa có ảnh (Opus) → null", timTopicGanDung("Opus v3", kho), null);
kiem("chuỗi rỗng → null", timTopicGanDung("   ", kho), null);
kiem("một chữ chung chung 'Cosmo' → null, KHÔNG đoán", timTopicGanDung("Cosmo", kho), null);
kiem("chủ đề không có ảnh không được chọn qua thư mục", timTopicGanDung("Chủ đề rỗng", kho), "Chủ đề rỗng");

console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");
process.exit(hong ? 1 : 0);
