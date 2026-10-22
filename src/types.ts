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
  /** Bộ ảnh trải nhiều mẫu nhà → tên các mẫu đang được so sánh */
  compareOf?: string[];
  /** Không có ảnh nhưng có câu trả lời → đưa CHỮ lên TV thay cho ảnh */
  chuLenTv?: boolean;
  /** Chữ chạm nhóm nhạy cảm (giá, lãi suất, bàn giao) → sales phải duyệt mới lên TV */
  duyetTruoc?: boolean;
  /** Con số đã tách nhãn/giá trị → TV dựng màn DATA thay cho màn chữ */
  soLieu?: SoLieu[];
  /** Thẻ bản đồ đường đi tới một nơi ngoài dự án */
  the?: TheBanDo;
  at: number;
}

export interface TranscriptLine {
  text: string;
  isFinal: boolean;
  confidence: number;
  at: number;
  analyzed?: boolean;
}
