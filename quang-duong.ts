/** Một dòng trên màn DATA. Giống hệt kiểu cùng tên trong server.ts — TypeScript so theo hình dáng. */
interface SoLieu { nhan: string; giaTri: string; phu?: string }

/**
 * CHỐT CHẶN QUÃNG ĐƯỜNG — máy không được tự ra con số đường đi.
 *
 * Bắt được thật, bốn trên bảy câu đang nằm trong bộ nhớ đệm:
 *   "Aeon Bình Tân cách dự án khoảng 3 km, mất 8 phút"   — đo thật 4,6 km
 *   "tới Bệnh viện Chợ Rẫy khoảng 4 km, mất 12 phút"      — đo thật 7,5 km
 *   "Khách sạn Nikko khoảng 3,5 km, mất 10 phút"          — không đo được, bịa trọn
 *
 * Sales đọc câu đó cho khách nghe, rồi bấm thẻ bản đồ — thẻ hiện số khác. Hai
 * con số đá nhau ngay trước mặt khách.
 *
 * Lệnh đã ghi rõ "ĐỪNG TỰ ĐOÁN KHOẢNG CÁCH" mà máy vẫn đoán, nên chốt chặn phải
 * nằm ở CỬA RA chứ không nằm trong lệnh — y như HOI_SO_LIEU. Đặt ở cửa ra thì
 * câu lấy từ bộ nhớ đệm cũng được sửa, khỏi phải xoá cache.
 *
 * THỜI GIAN thì cắt sạch, không thay số: nguồn đường đi miễn phí không biết kẹt
 * xe — đo thử Phú Định → Chợ Rẫy ra 10 phút trong khi thực tế 22 phút. Không có
 * nguồn nào để thay vào, nên bỏ hẳn.
 */

/** Câu HỎI khoảng cách. Rộng hơn HOI_SO_LIEU: "không xa", "gần đây" không có chữ "bao xa". */
export const HOI_KHOANG_CACH = /bao xa|bao nhiêu km|mấy km|cách (?:đây|dự án|bao)|gần (?:đây|nhất)|xa không|không xa|đi (?:bao lâu|mất bao)/i;

/**
 * Số đo quãng đường trong câu chữ: "4 km", "600 m", "3,5 ki-lô-mét".
 *
 * Chặn đuôi bằng (?![²\w]) để KHÔNG ăn nhầm diện tích và kích thước nhà — "250
 * m²" và "mặt tiền 5 m" là số đúng, không phải chuyện đường đi.
 */
/**
 * Nuốt luôn ĐẦU KHOẢNG nếu có: "3–5 km" phải thay cả cụm, không chỉ "5 km".
 * Thay mỗi vế sau thì ra "3–8,9 km" — một khoảng vô nghĩa mà sales vẫn đọc.
 * Bắt được khi thử câu "dự án cách đại học Bách Khoa bao xa".
 */
const SO_QUANG_DUONG = /(?:\d+(?:[.,]\d+)?\s*[–—-]\s*)?\d+(?:[.,]\d+)?\s*(?:km|ki-?lô-?mét|kilômét|mét|m)(?![²\w])/gi;

/** Mệnh đề thời gian đi đường, cắt cả chữ dẫn: ", mất 8 phút", " đi bộ chừng 10 phút". */
/** Câu trả lời ĐANG KHAI một con số đường đi: "cách dự án khoảng 3 km". */
const KHAI_KHOANG_CACH = /cách[^.!?]{0,40}\d/i;

/** Thời gian đi đường — không nguồn nào đo được, nên hễ thấy là bỏ. */
const CO_PHUT = /\d+\s*phút/i;

const MENH_DE_PHUT = /\s*[,;–-]?\s*(?:và\s+)?(?:(?:mất|đi(?:\s+bộ)?|chạy xe|chừng|khoảng|tầm|độ)\s*)*\d+\s*phút(?:\s*(?:đi bộ|chạy xe|xe máy|ô tô))?/gi;

/**
 * Mệnh đề KỂ LỘ TRÌNH: "đi qua cầu Rạch Chiếc", "theo đường Nguyễn Văn Linh",
 * "qua QL1A"… — cắt tới dấu câu kế tiếp.
 *
 * Bắt ngày 22/12/2026: "Chợ Bình Điền cách dự án khoảng 12,4 km, đi qua cầu
 * Rạch Chiếc." Số km đúng (đo OSRM), mà cầu Rạch Chiếc nằm tận Thủ Đức. Tuyến
 * đo được chỉ là dãy toạ độ, không có tên cầu tên đường nào, nên mọi tên kiểu
 * này trong câu đều là AI đoán — sales đọc lên là khách bắt lỗi ngay.
 */
const MENH_DE_LO_TRINH = /\s*[,;–]\s*(?:và\s+)?(?:(?:chủ yếu|đi|chạy|men|đi thẳng)\s+)?(?:qua|theo|dọc(?:\s+theo)?|xuôi|ngang qua|băng qua|vượt)\s+(?:cầu|đường|quốc lộ|ql\.?\s*\d|tỉnh lộ|đại lộ|cao tốc|hầm|vòng xoay|nút giao|ngã (?:ba|tư|sáu)|phà|trục|dt\.?\s*\d|đt\.?\s*\d)[^,.;!?]*/gi;

/** Còn KỂ LỘ TRÌNH ở bất kỳ đâu trong câu (sau khi đã cắt mệnh đề đuôi) */
const KE_LO_TRINH = new RegExp(MENH_DE_LO_TRINH.source.replace(String.raw`\s*[,;–]\s*`, String.raw`(?:^|\s)`), "i");

/** Đổi km đo được ra chữ người đọc: dưới 1 km thì nói mét cho khỏi "0,6 km". */
export function kmRaChu(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace(".", ",")} km`;
}

/**
 * Tên nơi đến gọn lại cho dòng phụ trên màn DATA.
 *
 * Bản đồ trả về đủ kiểu đuôi: "AEON Mall Bình Tân, Tên Lửa, Khu phố 16" hoặc
 * "ÆON MALL Bình Tân (trung tâm thương mại)". Cắt thẳng 28 ký tự thì ra
 * "ÆON MALL Bình Tân (trung tâm" — hở ngoặc giữa chừng ngay trên màn 75 inch.
 * Nên bỏ đuôi trước, rồi nếu vẫn dài thì cắt theo TỪ, không cắt giữa chữ.
 */
const DAI_TOI_DA = 28;

/**
 * Cắt chuỗi theo TỪ, không cắt giữa chữ.
 *
 * Cắt thẳng theo ký tự thì ra "ÆON MALL Bình Tân (trung tâm" — hở ngoặc giữa
 * chừng — hoặc "Khoảng cách tới BV Chợ" cho nhãn "…tới BV Chợ Rẫy", mất đúng
 * chữ nói rõ là bệnh viện nào. Thà ngắn hơn một từ còn hơn cụt một chữ.
 */
export function catTheoTu(s: string, dai: number): string {
  if (s.length <= dai) return s;
  const tu = s.split(" ");
  let ra = tu[0];
  for (const t of tu.slice(1)) {
    if ((ra + " " + t).length > dai) break;
    ra += " " + t;
  }
  return ra;
}

function tenGonNoiDen(ten: string): string {
  return catTheoTu(ten.split(",")[0].replace(/\s*\([^)]*\)?\s*$/, "").trim(), DAI_TOI_DA);
}

/**
 * Sửa câu trả lời cho khớp quãng đường ĐO ĐƯỢC, và dựng dòng số liệu cho màn DATA.
 *
 * Màn DATA là định dạng DUY NHẤT cho câu có con số. Trước đây câu nào không chạm
 * HOI_SO_LIEU thì con số đi lên TV dưới dạng một dải chữ — "Aeon Bình Tân cách
 * dự án khoảng 3 km, mất 8 phút" nằm xoay dọc trên màn 75 inch. Cùng một loại
 * câu hỏi mà hai kiểu hiển thị, tuỳ máy nghĩ ra.
 */
export function chotQuangDuong(
  cau: string | null | undefined,
  the: { ten: string; km: number } | undefined,
  cauHoi: string,
): { cau: string | null | undefined; soLieu?: SoLieu[]; ghiChu?: string } {
  if (!cau) return { cau };

  SO_QUANG_DUONG.lastIndex = 0;            // regex có cờ g, test() để lại con trỏ
  const coSo = SO_QUANG_DUONG.test(cau);
  SO_QUANG_DUONG.lastIndex = 0;
  const coPhut = CO_PHUT.test(cau);
  /**
   * Bật lớp lọc theo CẢ BA đường, vì câu hỏi không phải lúc nào cũng lộ ra.
   *
   * "tôi mới biết về tới khách sạn Nikko" chẳng có chữ nào nói khoảng cách, mà
   * máy vẫn trả "khoảng 3,5 km, mất 10 phút" — bịa trọn cả câu. Nên ngoài câu
   * hỏi, còn xét chính CÂU TRẢ LỜI: hễ nó nói phút, hoặc nói "cách … <số>", là
   * đang khai một con số đường đi.
   */
  if (!the && !coPhut && !HOI_KHOANG_CACH.test(cauHoi) && !KHAI_KHOANG_CACH.test(cau)) return { cau };
  if (!coSo && !coPhut && !the) return { cau };

  if (the) {
    /**
     * Câu "X GẦN NHẤT / gần đây có X không": TÊN chỗ phải theo thẻ, không theo AI.
     *
     * Bắt ngày 22/12/2026 ở Villa Ny'ah: thẻ chỉ "Chợ Long Thượng" 1,3 km, mà
     * máy nói "Có chợ Phước Lý gần dự án" — một cái chợ không có trong danh
     * sách. AI không có danh sách tiện ích, nó đoán theo tên xã. Sales đọc tên
     * đó cho khách trong khi TV ghi tên khác là hỏng cả hai. Câu AI không nhắc
     * đúng tên chỗ trên thẻ thì thay bằng câu dựng từ thẻ.
     */
    const ten = tenGonNoiDen(the.ten);
    // Câu ĐỌC cho khách dùng tên ĐỦ — tên cắt 28 ký tự chỉ hợp ô số liệu nhỏ
    // ("Trường Trung học cơ sở Tân" là cụt mất tên trường).
    const tenDu = the.ten.split(",")[0].replace(/\s*\([^)]*\)?\s*$/, "").trim();
    const thuong = (s: string) => s.normalize("NFC").toLowerCase();
    if (/gần (?:nhất|đây|dự án)/i.test(cauHoi) && !thuong(cau).includes(thuong(tenDu))) {
      console.warn(`[Quãng đường] câu máy không nhắc "${tenDu}" như thẻ — dựng lại từ thẻ`);
      return {
        cau: `${tenDu} cách dự án ${kmRaChu(the.km)}.`,
        soLieu: [{ nhan: "Khoảng cách", giaTri: kmRaChu(the.km), phu: ten }],
      };
    }
    /**
     * Đo được mà câu AI KHÔNG có con số nào → dựng câu từ thẻ.
     *
     * Bắt ngày 22/12/2026 ở Villa Ny'ah, hai câu không số mà sai trắng:
     * "Chợ Bình Điền cách Villa Ny'ah ngay cạnh" (đo được 12,4 km), và hỏi
     * "từ quận 7 đi đường nào" thì "qua cầu Phú Mỹ…" — cầu đó dẫn sang Thủ Đức.
     * Không có số để thay, lọc mệnh đề cũng không cứu được câu. Đường đi thật
     * đã vẽ trên TV, nên câu chỉ cần nói số km và mời nhìn bản đồ.
     */
    // Câu không số, hoặc cắt mệnh đề đuôi rồi mà VẪN còn kể cầu/đường giữa câu
    // ("Qua cầu Kênh Tẻ về dự án 9 km") → câu đó không cứu được, dựng từ thẻ.
    // the.km > 0: thẻ VỊ TRÍ dự án (0 km, không phải tuyến) thì để câu AI yên.
    if (the.km > 0 && ((!coSo && !coPhut) || KE_LO_TRINH.test(cau.replace(MENH_DE_LO_TRINH, "")))) {
      const hoiDuong = /đường nào|đi (?:sao|thế nào|như thế nào|ra sao)|lộ trình|chỉ đường|hướng dẫn đường/i.test(cauHoi);
      console.warn(`[Quãng đường] câu máy không có số đo — dựng lại từ thẻ: "${cau}"`);
      return {
        cau: `Từ ${tenDu} về dự án khoảng ${kmRaChu(the.km)}${hoiDuong ? ", đường đi đang hiện trên bản đồ" : ""}.`,
        soLieu: [{ nhan: "Khoảng cách", giaTri: kmRaChu(the.km), phu: ten }],
      };
    }
    // Đo được: giữ nguyên câu chữ, chỉ thay con số và cắt mệnh đề phút.
    // Kèm cắt mệnh đề kể lộ trình — tên cầu/đường không có trong dữ liệu tuyến.
    const boLoTrinh = cau.replace(MENH_DE_LO_TRINH, "");
    if (boLoTrinh !== cau) console.warn(`[Quãng đường] bỏ mệnh đề kể lộ trình AI tự thêm: "${cau}"`);
    let ra = boLoTrinh.replace(MENH_DE_PHUT, "").replace(SO_QUANG_DUONG, kmRaChu(the.km));
    ra = ra.replace(/\s+([,.;])/g, "$1").replace(/[,;]\s*$/, "").trim();
    /**
     * Câu chỉ nói THỜI GIAN, không nói km → cắt mệnh đề phút xong là câu CỤT.
     *
     * Thấy trên máy thật: hỏi "từ quận 1 đến dự án bao xa", máy đáp "Từ Q.1 về
     * dự án chỉ 20 phút chạy xe", cắt phút đi còn "Từ Q.1 về dự án chỉ." — sales
     * đọc nguyên câu đó cho khách. Không có con số nào trong câu để thay, nên
     * phải GHÉP quãng đường đo được vào, chứ xoá rồi bỏ đó là mất luôn phần trả
     * lời.
     */
    if (!coSo && coPhut) ra = ra.replace(/\s*[.!?]+\s*$/, "") + ` ${kmRaChu(the.km)}`;
    if (ra && !/[.!?]$/.test(ra)) ra += ".";
    if (coSo) console.warn(`[Quãng đường] sửa số trong câu → ${kmRaChu(the.km)} (${tenGonNoiDen(the.ten)})`);
    return {
      cau: ra,
      soLieu: [{ nhan: "Khoảng cách", giaTri: kmRaChu(the.km), phu: tenGonNoiDen(the.ten) }],
    };
  }

  /**
   * Không đo được → BỎ CẢ CÂU chứa con số, không chỉ xoá con số.
   *
   * Xoá mỗi con số thì còn lại "Khách sạn Nikko từ Ny'ah Phú Định khoảng." —
   * một câu cụt chẳng nói lên gì, mà sales vẫn đọc cho khách nghe. Bỏ trọn câu
   * thì phần còn lại vẫn là câu tử tế, hoặc không còn gì và ta nói thẳng là
   * chưa đo được.
   */
  const conLai = cau.split(/(?<=[.!?])\s+/)
    .filter(c => { SO_QUANG_DUONG.lastIndex = 0; return !SO_QUANG_DUONG.test(c) && !CO_PHUT.test(c); })
    .join(" ").trim();
  console.warn(`[Quãng đường] không đo được "${cauHoi.slice(0, 40)}" — bỏ con số máy tự đoán`);
  return {
    cau: conLai.split(/\s+/).filter(Boolean).length >= 4 ? conLai : "Chưa đo được quãng đường tới nơi này.",
    ghiChu: "Máy chưa đo được quãng đường — đừng nói con số, chỉ nói gần/xa",
  };
}
