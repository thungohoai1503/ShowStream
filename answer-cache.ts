/**
 * Bộ nhớ đệm câu trả lời — hỏi lại câu đã hỏi thì lấy đáp án cũ, không gọi API.
 *
 * Khác với cache của Anthropic: cái đó lưu PROMPT (danh mục 53k token) và sống 1
 * giờ, vẫn phải trả tiền đọc mỗi câu. Cái này lưu KẾT QUẢ, nằm trên đĩa máy mình,
 * miễn phí hoàn toàn và không hết hạn. Đo trên log thật: 91/253 lượt là hỏi lại
 * câu cũ — 36% số lần gọi API là trả tiền cho đáp án mình đã có.
 *
 * Trúng cache còn bỏ luôn quãng chờ vài giây: ảnh hiện ra tức thì.
 *
 * Ba luật an toàn:
 *  1. KHÔNG lưu câu phụ thuộc ngữ cảnh ("mẫu này mấy phòng ngủ") — đáp án đổi
 *     theo ảnh đang chiếu, lưu lại là trả sai.
 *  2. KHÔNG lưu câu trả lời từ nhánh dự phòng Gemini — nó chỉ có chữ, không chọn
 *     được ảnh. Lưu vào là đóng băng bản kém chất lượng đó vĩnh viễn.
 *  3. Danh mục ảnh/kiến thức đổi → xoá sạch cache. Thêm ảnh mới mà vẫn trả đáp
 *     án cũ thì ảnh mới không bao giờ được chiếu.
 */
import fs from "fs";
import crypto from "crypto";
import { tepDuAn } from "./du-an.ts";

/**
 * Mỗi DỰ ÁN một bộ đệm riêng, nằm trong du-an/<mã>/.
 *
 * Chung một tệp thì hỏi "giá bao nhiêu" ở dự án CAG có thể trả lại nguyên câu
 * trả lời của Ny'ah — khoá chỉ có câu hỏi và chủ đề, không có tên dự án. Hỏi
 * lại đường dẫn mỗi lần (không chốt lúc nạp mô-đun) để chuyển dự án là đổi tệp.
 */
const FILE = () => tepDuAn("answer-cache.json");

export interface CachedAnswer {
  answer: string;
  topic: string | null;
  showImages: boolean;
  images: string[];
  outOfScope: boolean;
  engine: string;
  hoi: string;   // câu gốc, để người đọc file biết mục này là gì
  at: string;
  /** Nhắc bài cho sales. Vẫn được lưu từ lâu (luuCache chép cả object), chỉ là
   *  kiểu dữ liệu chưa khai — khai ra cho khớp với thứ nằm thật trong file. */
  goiY?: string;
}

let entries: Record<string, CachedAnswer> = {};
let catalogHash = "";
let daNap = false;

/** Chuẩn hoá câu hỏi: chữ thường, bỏ dấu câu, gộp khoảng trắng */
function chuanHoa(s: string): string {
  return s.toLowerCase().replace(/[.,?!;:]/g, "").replace(/\s+/g, " ").trim();
}

function khoa(question: string, topicName: string): string {
  return `${chuanHoa(question)} @ ${topicName || ""}`;
}

/**
 * Nạp cache từ đĩa và gắn với danh mục hiện tại.
 * Danh mục khác lúc lưu → bỏ hết, bắt đầu lại.
 */
export function napAnswerCache(catalog: string) {
  catalogHash = crypto.createHash("sha1").update(catalog).digest("hex").slice(0, 16);
  try {
    const d = JSON.parse(fs.readFileSync(FILE(), "utf-8"));
    if (d.catalogHash === catalogHash && d.entries) {
      entries = d.entries;
      console.log(`[Cache trả lời] ${Object.keys(entries).length} câu sẵn có (miễn phí, trả lời tức thì)`);
      daNap = true;
      return;
    }
    console.log("[Cache trả lời] Danh mục đã đổi → xoá cache cũ, dựng lại từ đầu");
  } catch { /* chưa có file, lần chạy đầu */ }
  entries = {};
  daNap = true;
  luu();
}

function luu() {
  try {
    fs.writeFileSync(FILE(), JSON.stringify({ catalogHash, entries }, null, 1), "utf-8");
  } catch (e: any) {
    console.warn(`[Cache trả lời] Không ghi được file: ${e.message?.slice(0, 80)}`);
  }
}

/** Có đáp án sẵn không. Trả null nếu chưa có hoặc câu không được phép lưu. */
export function layCache(question: string, topicName: string, luuDuoc: boolean): CachedAnswer | null {
  if (!daNap || !luuDuoc) return null;
  return entries[khoa(question, topicName)] || null;
}

/** Lưu đáp án. Người gọi chịu trách nhiệm chỉ đưa vào đáp án từ Claude. */
export function luuCache(question: string, topicName: string, ans: CachedAnswer, luuDuoc: boolean) {
  if (!daNap || !luuDuoc) return;
  entries[khoa(question, topicName)] = { ...ans, hoi: question, at: new Date().toISOString() };
  luu();
}

/** Xoá sạch — dùng khi nghi cache giữ đáp án sai */
export function xoaAnswerCache(): number {
  const n = Object.keys(entries).length;
  entries = {};
  luu();
  return n;
}

export function soCauDaLuu(): number {
  return Object.keys(entries).length;
}
