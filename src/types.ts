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
 * Thẻ SO SÁNH — hai mẫu nhà, CÙNG MỘT PHÒNG, màn hình chia đôi trên dưới.
 *
 * Mỗi thẻ là một phòng. Một phép so sánh chiếm đúng một hàng ba ô, nên ba ô là
 * ba phòng (phòng khách, bếp, phòng ăn…). Ảnh trong ô lưới chính là ảnh trên TV:
 * liếc ô là biết TV đang hiện gì.
 */
export interface TheSoSanh {
  loai: "so-sanh";
  mauA: string;
  mauB: string;
  /** Tên phòng, đã viết hoa chữ đầu để in thẳng lên màn */
  phong: string;
  anhA: string;
  anhB: string;
}

/**
 * Thẻ SO SÁNH SỐ LIỆU HAI LÔ — "lô 42 với lô 50 khác gì nhau".
 *
 * Màn hình chia TRÁI PHẢI, không trên dưới: con số đọc theo cột, mắt chạy dọc
 * một cột là nắm hết một lô rồi liếc ngang là thấy chênh ở đâu. Xếp trên dưới
 * thì hai con số cùng một chỉ tiêu nằm xa nhau, phải nhớ mới so được. (Ảnh thì
 * ngược lại — xem TheSoSanh.)
 *
 * Số đã sẵn thành chữ từ máy chủ: nguồn là bảng giá trong SSOT, và chỗ đổi đồng
 * ra "11,47 tỷ" chỉ nên có MỘT. Xem bang-gia.ts.
 *
 * TỰ LÊN TV ngay, như thẻ bản đồ. Đã cân nhắc bắt sales duyệt vì thẻ toàn là
 * tiền, nhưng số lấy nguyên từ bảng giá của dự án — giá công khai, ai hỏi cũng
 * được trả lời — chứ không phải con số máy tự ghép ra như một câu văn.
 */
export interface TheSoLieuLo {
  loai: "so-lieu-lo";
  a: { ma: number; mau: string; conTrong: boolean };
  b: { ma: number; mau: string; conTrong: boolean };
  /** Mỗi dòng một chỉ tiêu, hai con số hai bên. `hon` = bên nhiều hơn, chỉ cho diện tích */
  dong: { nhan: string; a: string; b: string; hon?: "a" | "b" }[];
  /** "Chênh 2,49 tỷ" — chỉ có khi cả hai lô đều ghi giá */
  chenh?: string;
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

export type TheLuoi = TheBanDo | TheChu | TheSoSanh | TheSoLieuLo | TheTrang | TheLienKet;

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
  /** Bộ ảnh trải nhiều mẫu nhà → tên các mẫu đang được so sánh */
  compareOf?: string[];
  /** Cặp phòng trùng tên ở cả hai mẫu, để dựng màn so sánh chia đôi */
  capSoSanh?: { phong: string; anhA: string; anhB: string }[];
  /** Không có ảnh nhưng có câu trả lời → đưa CHỮ lên TV thay cho ảnh */
  chuLenTv?: boolean;
  /** Con số đã tách nhãn/giá trị → TV dựng màn DATA thay cho màn chữ */
  soLieu?: SoLieu[];
  /** Nhãn in mờ trên đầu màn DATA — máy dựng từ chính câu hỏi, xem nhanManSo() */
  nhanSo?: string;
  /** Thẻ bản đồ đường đi tới một nơi ngoài dự án */
  the?: TheBanDo;
  /** Thẻ so sánh số liệu hai lô — câu hỏi đem hai số lô ra đối chiếu */
  theSoLieuLo?: TheSoLieuLo;
  /** Thẻ trang HTML — câu hỏi gọi tên một trang trong kho */
  theTrang?: { ten: string; nguon: "ssot" | "du-an"; duong: string };
  /** Thẻ liên kết — câu hỏi gọi tên một link trong tài liệu bán hàng */
  theLienKet?: { ten: string; goc: string; duong: string; nhung: boolean; lyDo?: string };
  /** Lĩnh vực của câu hỏi ("Pháp lý", "Giá & thanh toán"…) — tên hàng cho thẻ chữ */
  linhVuc?: string;
  at: number;
}

export interface TranscriptLine {
  text: string;
  isFinal: boolean;
  confidence: number;
  at: number;
  analyzed?: boolean;
}
