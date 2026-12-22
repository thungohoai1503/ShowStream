export interface Topic {
  id: string;
  name: string;
  path: string;
  keywords: string[];
  description: string;
  caption: string;
  images: string[];
  /** 3 ảnh đưa lên TV. Người chọn qua file chon.txt trong thư mục ảnh; không có
   *  thì server tự chọn (ưu tiên ảnh đứng, bỏ ảnh cháy sáng, giữ số người đánh).
   *  Chưa tính xong thì thiếu trường này, lúc đó dùng tạm 3 ảnh đầu. */
  anhChon?: string[];
  knowledge: string[];
  hasKnowledge: boolean;
}

export interface TopicsData {
  at: string;
  total: number;
  totalImages: number;
  totalKnowledge: number;
  topics: Topic[];
}

export interface KnowledgeResult {
  topic: string;
  title: string;
  excerpt: string;
}

/** Một dòng số liệu trên màn DATA của TV. giaTri giữ nguyên cả đơn vị. */
export interface SoLieu {
  nhan: string;
  giaTri: string;
  phu?: string;
}

/**
 * Thẻ BẢN ĐỒ — khách hỏi dự án cách một nơi ngoài dự án bao xa.
 *
 * Mang theo luôn tuyến đường chứ không chỉ mỗi tên: sales bấm thẻ là màn chiếu
 * vẽ được ngay, không phải tra lại giữa lúc khách đang nhìn.
 *
 * KHÔNG có trường thời gian, và đó là cố ý: nguồn đường đi miễn phí không biết
 * kẹt xe, đo thử Phú Định → Chợ Rẫy ra 10 phút trong khi thực tế 22 phút.
 */
export interface TheBanDo {
  loai: "ban-do";
  tuDuAn: string;
  /** Tên nơi đến, như bản đồ ghi nhận */
  ten: string;
  km: number;
  /** Toạ độ [vĩ độ, kinh độ] dọc tuyến, để vẽ đường */
  diem: [number, number][];
  tuDauDen: { tu: [number, number]; den: [number, number] };
  /** Tuyến chạy TỪ nơi kia VỀ dự án — tiêu đề và hai đầu tuyến phải đảo */
  nguoc?: boolean;
  /**
   * Thẻ CHỈ VỊ TRÍ dự án: "dự án ở đâu". Không có tuyến đường — km là 0, `diem`
   * chỉ một điểm, và `ten` là ĐỊA CHỈ chứ không phải tên nơi đến.
   */
  chiViTri?: boolean;
  /** Thẻ chỉ vị trí: mốc phải lọt khung cùng dự án (vd. QL1A) — khungViTri trong du-an.json */
  khung?: [number, number][];
}

/**
 * Thẻ CHỮ / SỐ LIỆU — câu hỏi có dữ liệu nhưng không có ảnh.
 *
 * Cũng là một thẻ thuộc một chủ đề, y như thẻ bản đồ: nó nằm trong lưới 9 ô,
 * tự lên TV ngay sau khi hỏi, nhưng hỏi sang chủ đề khác thì nhường màn cho chủ
 * đề mới — và vẫn còn đó trong lưới để sales bấm số gọi lại.
 *
 * Trước đây nó là một lớp phủ không thuộc về ai: lên rồi thì nằm lì trên TV.
 */
export interface TheChu {
  loai: "chu";
  /** Câu trả lời đủ — sales đọc câu này để kiểm trước khi nói */
  chu: string;
  /** Có số liệu thì TV dựng màn DATA thay cho màn chữ */
  soLieu?: SoLieu[];
  /** Nhãn in mờ trên đầu màn DATA: "Lô 50 · Cosmo Gen 2" */
  nhanSo?: string;
  /** Chủ đề mà câu hỏi thuộc về, để ghi tên hàng trong lưới */
  tenChuDe: string;
}

/**
 * Thẻ TRANG — một trang HTML tự dựng, chiếu nguyên trang lên TV.
 *
 * Chỉ nhận trang CỦA MÌNH (trong SSOT hoặc trong dự án), không nhận URL bất kỳ:
 * trang ngoài phần lớn chặn nhúng và hỏng thì hỏng im lặng — khung trắng trơn
 * trước mặt khách, không một lời báo.
 */
export interface TheTrang {
  loai: "trang";
  ten: string;
  nguon: "ssot" | "du-an";
  /** Đường dẫn trên máy chủ này, dạng /trang/<nguon>/<tên file> */
  duong: string;
}

/**
 * Thẻ LIÊN KẾT — link lấy từ tài liệu bán hàng.
 *
 * Khác thẻ TRANG ở chỗ nó trỏ ra ngoài, nên mang theo `nhung`: máy chủ đã hỏi
 * trước xem trang có cho nhúng không. Không cho thì TV hiện lời nhắc thay vì
 * khung trắng — trang chặn nhúng hỏng IM LẶNG, không báo gì cả.
 *
 * Thẻ này KHÔNG tự lên TV: link hay là video, tự chạy giữa lúc đang nói thì cướp
 * mất buổi tư vấn. Sales bấm mới mở.
 */
export interface TheLienKet {
  loai: "lien-ket";
  ten: string;
  /** Link gốc như trong tài liệu — để sales mở tay khi không nhúng được */
  goc: string;
  /** Link đã nắn (watch→embed, Drive→preview), dùng cho khung nhúng */
  duong: string;
  nhung: boolean;
  lyDo?: string;
}

/**
 * Thẻ ẢNH CỦA MỘT CĂN — dùng khi so sánh căn (so-sanh-lo.ts).
 *
 * Khác ô ảnh thường ở chỗ nó mang TÊN CĂN. Ảnh trong kho xếp theo mẫu nhà chứ
 * không theo căn, nên lô 42 và lô 50 (cùng mẫu Cosmo Gen 2) ra đúng một tấm
 * ảnh — thiếu nhãn căn thì cả sales lẫn khách không biết ô nào là căn nào.
 * Trên TV nó là một lớp phủ: ảnh đầy khung, nhãn "Lô 42 · Cosmo Gen 2" ở trên.
 */
export interface TheLoAnh {
  loai: "lo-anh";
  ma: number;
  mau: string;
  anh: string;
  /** Phòng đang so ("phòng ăn"), trống là ảnh mặt tiền */
  phong?: string;
  /** Lời nhắc khi phải lùi về ảnh khác: "chưa có ảnh phòng ăn — đang hiện mặt tiền" */
  chuThich?: string;
}

export type TheLuoi = TheBanDo | TheChu | TheTrang | TheLienKet | TheLoAnh;

/** Một hàng so sánh căn: tối đa 3 ô, mỗi căn một ô. */
export interface HangSoSanh {
  ten: string;
  o: (TheLoAnh | TheChu)[];
}

export interface Analysis {
  topic: string;
  summary: string;
  keywords: string[];
  confidence: number;
  engine: string;
  knowledge?: KnowledgeResult[];
  answer?: string | null;
  outOfScope?: boolean;
  answerOnly?: boolean;
  /** Lời giải thích ngắn cho sales khi máy không làm được điều nó vừa định làm */
  ghiChu?: string;
  /** Nhắc bài cho sales — rút từ tài liệu bán hàng. CHỈ hiện ở bảng điều khiển. */
  goiY?: string;
  /** Danh sách file ảnh do Claude chọn — ghi đè ảnh của topic, có thể ghép nhiều topic */
  images?: string[];
  /** "fast" = kết quả heuristic hiện tạm, "final" = Claude đã chốt */
  phase?: "fast" | "final";
  /** Con số đã tách nhãn/giá trị → TV dựng màn DATA thay cho màn chữ */
  soLieu?: SoLieu[];
  /** Nhãn in mờ trên đầu màn DATA — máy dựng từ chính câu hỏi, xem nhanManSo() */
  nhanSo?: string;
  /** Thẻ bản đồ đường đi tới một nơi ngoài dự án */
  the?: TheBanDo;
  /** Thẻ trang HTML — câu hỏi gọi tên một trang trong kho */
  theTrang?: { ten: string; nguon: "ssot" | "du-an"; duong: string };
  /** Thẻ liên kết — câu hỏi gọi tên một link trong tài liệu bán hàng */
  theLienKet?: { ten: string; goc: string; duong: string; nhung: boolean; lyDo?: string };
  /** Lĩnh vực của câu hỏi ("Pháp lý", "Giá & thanh toán"…) — tên hàng cho thẻ chữ */
  linhVuc?: string;
  /** So sánh căn — một hàng trong lưới, mỗi căn một ô. Xem so-sanh-lo.ts */
  soSanh?: HangSoSanh;
  at: number;
}

export interface TranscriptLine {
  text: string;
  isFinal: boolean;
  confidence: number;
  at: number;
  analyzed?: boolean;
}
