/**
 * Đổi tên chủ đề AI gửi về thành tên có thật trong thư viện.
 *
 * Trước đây chỉ so khớp đúng từng chữ, không khớp là vứt lặng lẽ — màn hình đứng
 * im dù AI đã bảo "hiện ảnh đi". Đo thật thì thấy nguyên nhân là AI gửi tên THƯ
 * MỤC ảnh thay cho tên chủ đề:
 *
 *   hỏi     : "cho xem mẫu nhà cosmo gen 1"
 *   AI gửi  : "Mẫu nhà Cosmo thế hệ thứ nhất"   ← thư mục trên đĩa
 *   thư viện: "Cosmo Gen 1"                      ← tên chủ đề
 *
 * Nhầm này dễ hiểu: trong danh mục gửi cho AI, đường dẫn ảnh mang tên thư mục còn
 * chủ đề mang tên ngắn, hai thứ nằm ngay cạnh nhau.
 *
 * CỐ Ý dừng ở hai bước này, không đoán mò thêm bằng so khớp gần đúng: chiếu nhầm
 * mẫu nhà trước mặt khách tệ hơn hẳn là không chiếu gì.
 */

export interface TopicNhe {
  name: string;
  images: string[];
}

const chuan = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function timTopicGanDung(ten: string, topics: TopicNhe[]): string | null {
  const aiTen = chuan(ten);
  if (!aiTen) return null;

  const dung = topics.find(t => chuan(t.name) === aiTen);
  if (dung) return dung.name;

  // Coi chuỗi AI gửi như một thư mục: chủ đề nào có TOÀN BỘ ảnh nằm trong đó?
  const theoThuMuc = topics.filter(
    t => t.images.length > 0 && t.images.every(img => chuan(img).startsWith(aiTen + "/")),
  );
  if (!theoThuMuc.length) return null;

  // Một thư mục ứng với nhiều chủ đề (ngoại thất, từng tầng, từng phòng). Hỏi
  // "cho xem mẫu nhà X" là muốn nhìn tổng thể → lấy chủ đề tổng quát nhất, tức
  // tên ngắn nhất ("Cosmo Gen 1" chứ không phải "Cosmo Gen 1 - Tầng 4 - phòng ngủ 2").
  return theoThuMuc.reduce((a, b) => (b.name.length < a.name.length ? b : a)).name;
}
