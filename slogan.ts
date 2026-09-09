/**
 * SLOGAN CHO TỪNG CHỦ ĐỀ — câu chữ duy nhất hiện dưới đáy màn TV.
 *
 * Vì sao có file này: đáy TV trước đây hiện CÂU TRẢ LỜI của máy, tức chữ do máy
 * viết đi thẳng lên màn 75 inch trước mặt khách mà không ai duyệt. Máy nói sai
 * được — trong một buổi đã bắt được hai lần: giá lệch vài tỷ, và "nhà có thang
 * máy" trong khi dự án chỉ giao hố thang. Câu như vậy mà khách đọc được thì
 * không rút lại kịp.
 *
 * Nay câu trả lời chỉ hiện ở MÀN SALE để sales đọc rồi tự nói ra — sales lọc
 * trước khi lời đến tai khách. Còn đáy TV để slogan: câu do người viết, cố định
 * theo chủ đề, không đổi theo từng câu hỏi.
 *
 * Một chủ đề đúng một slogan. Chủ đề con không khai riêng thì dùng của chủ đề
 * cha — tên chủ đề phân cấp bằng " - " nên cứ cắt dần từ phải sang mà tìm lên.
 * Nhờ vậy chỉ cần viết cho mươi mẫu nhà chính là phủ hết 70 chủ đề.
 *
 * File nằm ở THƯ MỤC DỰ ÁN, không phải SSOT: ổ G: là chỉ đọc, ghi vào trả EPERM.
 */
import fs from "fs";

export const TEP_SLOGAN = "slogan.txt";

/**
 * Slogan gói trong 16 chữ.
 *
 * Vì sao có mức này: khoảng trống dưới màn TV cao cố định theo bố cục, và chữ
 * chỉ được phép tràn sang dòng thứ hai. Quá 16 chữ là chạm dòng thứ ba, mà dòng
 * thứ ba thì bị cắt cụt — khách đọc một câu đứt giữa chừng trên màn 75 inch.
 */
export const SO_CHU_TOI_DA = 16;

/** Đếm chữ, bỏ qua dấu gạch ngang và dấu câu đứng một mình. */
export function demChu(cau: string): number {
  return cau.split(/\s+/).filter(t => /[\p{L}\p{N}]/u.test(t)).length;
}

/**
 * Đọc file người soạn. Trả bảng "tên chủ đề → slogan".
 *
 * Định dạng, giống hệt chon-anh.txt cho khỏi phải học thêm cú pháp:
 *
 *   [Cosmo Gen 2]
 *   Nơi khởi đầu một chương mới của gia đình bạn.
 *
 *   [Cosmo Gen 2 - Tầng 1]
 *   # bỏ trống thì dùng slogan của Cosmo Gen 2
 *
 * Dòng bắt đầu bằng # là ghi chú, bỏ qua. Một mục nhiều dòng chữ thì lấy dòng
 * đầu tiên — slogan là MỘT câu, nhiều dòng là dấu hiệu người viết đang phân vân,
 * và lấy đại cả cụm thì tràn mất khoảng trống dưới.
 */
export function docSlogan(duongDan: string): Map<string, string> {
  const bang = new Map<string, string>();
  let raw = "";
  try { raw = fs.readFileSync(duongDan, "utf-8"); } catch { return bang; }

  let ten = "";
  for (const dong of raw.split(/\r?\n/)) {
    const d = dong.trim();
    if (!d || d.startsWith("#")) continue;
    const dau = d.match(/^\[(.+)\]$/);
    if (dau) { ten = dau[1].trim(); continue; }
    if (ten && !bang.has(ten)) bang.set(ten, d);
  }
  return bang;
}

/**
 * Slogan của một chủ đề, có kế thừa từ chủ đề cha.
 *
 * "Cosmo Gen 2 - Tầng 1 - bếp" không có thì thử "Cosmo Gen 2 - Tầng 1", rồi
 * "Cosmo Gen 2". Hết đường thì trả chuỗi rỗng — đáy TV để trống còn hơn hiện
 * một câu không ai duyệt.
 */
export function sloganCuaChuDe(ten: string, bang: Map<string, string>): string {
  const phan = ten.split(" - ");
  for (let i = phan.length; i > 0; i--) {
    const thu = phan.slice(0, i).join(" - ");
    const s = bang.get(thu);
    if (s) return s;
  }
  return "";
}
