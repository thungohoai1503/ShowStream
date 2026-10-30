/**
 * Chỉ cần ba thứ của một chủ đề ảnh. Khai riêng để module này không kéo theo
 * kiểu Topic của giao diện — bài thử dựng dữ liệu giả cũng gọn hơn.
 */
export interface ChuDeAnh { name: string; images: string[]; anhChon?: string[] }

/**
 * GHÉP CẶP PHÒNG cho phép so sánh hai mẫu nhà.
 *
 * Trước đây so sánh là trộn ảnh hai mẫu rồi chiếu lần lượt từng tấm: khách thấy
 * bếp Cosmo, tấm sau là phòng ngủ Fusion — hai thứ không so được với nhau, mà
 * cũng không nhãn nào nói tấm nào của mẫu nào.
 *
 * Ghép cặp KHÔNG cần AI: mỗi mẫu nhà trong SSOT có thư mục ảnh chia theo tầng
 * rồi theo phòng, và tên phòng trùng nhau giữa các mẫu (garage, phòng khách,
 * bếp, phòng ngủ master…). Chủ đề con tên "Cosmo Gen 2 - Tầng 1 - phòng khách",
 * nên so đoạn thứ ba là xong.
 *
 * Phòng nào CHỈ MỘT MẪU CÓ thì bỏ qua ở đây — Fusion có phòng học, Cosmo có
 * phòng ngủ 3. Chúng vẫn tới được khách qua đường thường: hỏi đúng tên phòng thì
 * máy chiếu đúng chủ đề phòng đó, một ảnh một phòng.
 */
export interface CapPhong { phong: string; anhA: string; anhB: string }

/**
 * Thứ tự ưu tiên khi khách hỏi chung chung ("hai mẫu khác gì nhau").
 *
 * Phòng khách rồi bếp đứng đầu: hai chỗ khách hỏi nhiều nhất, và cũng là hai chỗ
 * khác biệt thiết kế lộ rõ nhất. Phòng tắm và garage xuống cuối — có thì tốt,
 * không ai mở đầu buổi tư vấn bằng cái nhà tắm.
 *
 * Phòng không nằm trong danh sách vẫn được ghép, chỉ xếp sau.
 */
const THU_TU_PHONG = [
  "phòng khách", "bếp", "bếp và phòng ăn", "phòng ăn",
  "phòng ngủ master", "sảnh master", "phòng ngủ ông bà",
  "phòng ngủ 2", "phòng ngủ 3", "phòng ngủ 1", "phòng học",
  "phòng tắm master", "phòng tắm 1", "phòng tắm 2",
  "garage", "phòng thờ", "terrace",
];

/** Ảnh đại diện từng phòng của một mẫu nhà: khoá là tên phòng viết thường. */
function phongCuaMau(chuDe: ChuDeAnh[], mau: string): Map<string, string> {
  const ra = new Map<string, string>();
  for (const t of chuDe) {
    const phan = t.name.split(" - ");
    if (phan.length !== 3 || phan[0] !== mau) continue;
    const anh = t.anhChon?.[0] || t.images[0];
    if (anh) ra.set(phan[2].trim().toLowerCase(), anh);
  }
  return ra;
}

/** Các cặp phòng có ở CẢ HAI mẫu, xếp theo THU_TU_PHONG, nhiều nhất `toiDa` cặp. */
export function ghepCapPhong(chuDe: ChuDeAnh[], mauA: string, mauB: string, toiDa: number): CapPhong[] {
  const a = phongCuaMau(chuDe, mauA), b = phongCuaMau(chuDe, mauB);
  const chung = [...a.keys()].filter(p => b.has(p));
  chung.sort((x, y) => {
    const ix = THU_TU_PHONG.indexOf(x), iy = THU_TU_PHONG.indexOf(y);
    return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy);
  });
  return chung.slice(0, toiDa).map(p => ({
    // Hiện lên TV nên viết hoa chữ đầu, chứ khoá thì viết thường để so cho chắc
    phong: p.charAt(0).toUpperCase() + p.slice(1),
    anhA: a.get(p)!, anhB: b.get(p)!,
  }));
}
