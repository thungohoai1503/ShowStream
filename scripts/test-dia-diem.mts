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
  /(?:cách|tới|đến|ra|đi|qua|về)\s+(.{3,45}?)\s*(?:bao xa|xa không|bao nhiêu km|mấy km|bao lâu|mất bao)/i,
  /(?:gần|quanh|xung quanh)\s+(.{3,45}?)\s*(?:không|hông|hem)\s*\??$/i,
  /**
   * "<nơi chốn> gần nhất" — dạng cụt, không có từ dẫn lẫn đuôi hỏi.
   *
   * Thiếu mẫu này thì câu ngắn gọn nhất lại là câu máy không hiểu: user nói
   * "chợ gần nhất" và không ra gì cả.
   */
  /^(?:cho\s+(?:tôi|em|anh|chị)\s+)?(?:xem|tìm|tra|chỉ)?\s*(.{2,45}?)\s+gần (?:nhất|đây nhất)/i,
];
/** Gồm cả từ dẫn (tới, đến, đi...) vì câu hay có HAI từ dẫn lồng nhau:
 *  "ĐI TỪ ĐÂY TỚI Vincom Thủ Đức thì bao lâu" — bắt từ "đi" thì phần tên còn
 *  dính "tới" ở đầu. */
const DEM_DAU = /^(đây|dự án|chỗ|cái|bên|khu|từ|ở|tại|tới|đến|ra|đi|cách|có|còn|thì|rồi|mà|gần|cạnh)\s+/i;
const DEM_DUOI = /\s+(là|thì|rồi|đó|ấy|này|nhỉ|nha|vậy|có|khoảng|chừng|độ|cỡ|tầm|nào|gì|nữa)$/i;
const DICH_LA_DU_AN = /^(đây|chỗ này|dự án|bên (?:anh|em|mình)|chỗ (?:anh|em)|ny.?ah.*)$/i;

/**
 * Nơi XUẤT PHÁT trong câu hỏi ngược chiều — tách theo TỪ, không bằng regex.
 *
 * Regex thua ở đây, và thua vì một lý do rất cụ thể: \b của JavaScript tính theo
 * bảng chữ ASCII, nên sau một chữ có dấu nó KHÔNG BAO GIỜ là biên giới từ.
 * "\bvề\b" không khớp nổi chữ "về" trong "từ đó về đây", thế là tên nơi chốn
 * nuốt trọn nửa câu còn lại. Tiếng Việt thì chữ nào cũng có thể có dấu.
 *
 * Duyệt từng từ thì không dính chuyện đó, mà đọc cũng dễ hơn: gặp từ dẫn thì
 * gom các từ phía sau cho tới chữ ngắt hoặc dấu phẩy.
 */
const TU_DAN_NOI = /^(từ|ở|tại|gần|cạnh|bên)$/i;
const TU_NGAT_NOI = /^(thì|tới|đến|về|đi|ra|qua|là|mà|rồi|nhé|nha)$/i;

function noiXuatPhat(cau: string): string | undefined {
  const tu = cau.split(/\s+/);
  for (let i = 0; i < tu.length; i++) {
    if (!TU_DAN_NOI.test(tu[i].replace(/[,.]+$/, ""))) continue;
    const lay: string[] = [];
    for (let j = i + 1; j < tu.length; j++) {
      const w = tu[j].replace(/[,.]+$/, "");
      if (TU_NGAT_NOI.test(w)) break;
      lay.push(w);
      if (/[,.]/.test(tu[j])) break;   // dấu phẩy khép mệnh đề
    }
    const ten = donTen(lay.join(" "));
    if (ten.length >= 3 && !DICH_LA_DU_AN.test(ten)) return ten;
  }
  return undefined;
}

function donTen(ten: string): string {
  for (let i = 0; i < 3; i++) {
    const truoc = ten;
    ten = ten.replace(DEM_DAU, "").replace(DEM_DUOI, "").trim();
    if (ten === truoc) break;
  }
  return ten;
}

/** Ghi "<tên> ←" khi câu hỏi đi NGƯỢC: từ chỗ khách về dự án. */
function diaDiemTuCau(cau: string): string | undefined {
  const m = HOI_DUONG.map(r => cau.match(r)).find(Boolean);
  if (!m) return undefined;
  const tho = m[1].trim();
  const ten = donTen(tho);
  if (DICH_LA_DU_AN.test(tho) || DICH_LA_DU_AN.test(ten)) {
    /**
     * Không có từ dẫn thì lấy phần đứng TRƯỚC cụm hỏi đường.
     *
     * "Chung cư Valeo đến dự án bao xa" — khách nêu thẳng tên, không "từ" không
     * "ở". Đây là cách nói gọn nhất, mà lại là cách hụt nếu chỉ đi tìm từ dẫn.
     */
    const truoc = donTen(cau.slice(0, m.index ?? 0).trim());
    const tu = noiXuatPhat(cau) || truoc;
    return tu.length >= 3 && !DICH_LA_DU_AN.test(tu) ? tu + " ←" : undefined;
  }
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
  // Chữ đệm bám đuôi — câu user nói thật, trước đó tra "…Bình Tân là" nên trượt
  ["dự án cách Aeon Mall Bình Tân là bao xa", "Aeon Mall Bình Tân"],
  ["cách chợ Bình Điền khoảng bao nhiêu km", "chợ Bình Điền"],
  ["đi từ đây tới Vincom Thủ Đức thì bao lâu", "Vincom Thủ Đức"],
  // Hỏi theo LOẠI, không nêu tên — ban-do.ts sẽ tra ra chỗ gần nhất của loại đó
  ["gần đây có bệnh viện nào không", "bệnh viện"],
  ["quanh đây có siêu thị nào không", "siêu thị"],
  // Dạng cụt — user nói đúng câu này và trước đó máy không hiểu
  ["chợ gần nhất", "chợ"],
  ["bệnh viện gần nhất ở đâu", "bệnh viện"],
  ["cho tôi xem trường học gần nhất", "trường học"],

  /**
   * NGƯỢC CHIỀU: khách lấy nhà mình làm mốc, hỏi từ đó về dự án. Dấu "←" đánh
   * dấu mấy ca này — bản đồ phải đảo điểm xanh/điểm đỏ và dòng tiêu đề.
   *
   * Cách hỏi tự nhiên nhất của người đang ngồi trong showroom, mà trước đây
   * máy chộp luôn chữ "dự án"/"đây" làm nơi ĐẾN rồi đi tra trên bản đồ.
   */
  ["chỗ tôi gần chung cư Akira thì đến dự án bao xa", "chung cư Akira ←"],
  ["từ chung cư Akira tới đây bao xa", "chung cư Akira ←"],
  ["nhà tôi ở quận 7, đến dự án bao nhiêu km", "quận 7 ←"],
  ["tôi ở gần Aeon Bình Tân thì qua bên em bao lâu", "Aeon Bình Tân ←"],
  // Ngược chiều mà KHÔNG nêu chỗ xuất phát → đành im: vẽ dự án → dự án là một
  // chấm, còn tra chữ "dự án" trên bản đồ thì ra một ông ở Tây Ninh.
  // Nêu thẳng tên, không từ dẫn — cách nói gọn nhất
  ["chung cư Valeo đến dự án bao xa", "chung cư Valeo ←"],
  ["Akari City tới đây bao nhiêu km", "Akari City ←"],
  ["tới dự án bao xa", undefined],
  ["từ đó về đây bao xa", undefined],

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
