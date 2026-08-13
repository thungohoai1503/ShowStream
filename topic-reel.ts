/**
 * Băng chủ đề — dải thumbnail cuộn theo lịch sử hội thoại (v4).
 *
 * Khác v3: v3 chỉ chiếu ảnh của chủ đề đang nói (tới 9 ảnh). v4 giữ lại 3 chủ đề
 * gần nhất, mỗi chủ đề đúng 3 ảnh, để sales bấm một phím là quay lại chủ đề vừa
 * nói mà không phải hỏi lại và chờ AI trả lời.
 *
 * Bố cục: chủ đề MỚI chen vào bên TRÁI, chủ đề cũ bị đẩy sang phải.
 *
 *   Nói chủ đề 1:   [1 2 3]
 *   Nói chủ đề 2:   [4 5 6] [1 2 3]
 *   Nói chủ đề 3:   [7 8 9] [4 5 6] [1 2 3]
 *   Nói chủ đề 4:   [1 2 3] [7 8 9] [4 5 6]     ← nhóm cũ nhất bị đẩy ra,
 *                                                  khối số 1-3 được cấp lại
 *
 * Số là NHÃN GẮN VỚI NHÓM, không phải vị trí: sales nhớ "bếp là phím 4" thì bấm 4
 * vẫn ra bếp cho tới khi nhóm đó bị đẩy ra. Đổi lại, nhìn từ trái sang phải số
 * không liền mạch — đó là đánh đổi có chủ đích, ưu tiên tay quen hơn mắt nhìn.
 */

/** Mỗi chủ đề chiếm đúng chừng này ô */
export const ANH_MOI_NHOM = 3;
/** Bàn phím chỉ có phím 1-9 → tối đa 3 nhóm */
export const SO_NHOM_TOI_DA = 3;

export interface NhomAnh {
  ten: string;      // tên chủ đề, hiện dưới nhóm
  anh: string[];    // tối đa ANH_MOI_NHOM đường dẫn
  khoi: number;     // 0 → phím 1-3, 1 → phím 4-6, 2 → phím 7-9. Cũng quyết định màu khung.
}

/** Phím số của ảnh thứ `viTri` trong nhóm giữ khối `khoi` */
export function soPhim(khoi: number, viTri: number): number {
  return khoi * ANH_MOI_NHOM + viTri + 1;
}

/**
 * Tách một bộ ảnh trải nhiều mẫu nhà thành từng nhóm riêng.
 *
 * Cần vì lệnh so sánh trả về ảnh xen kẽ hai mẫu (Cosmo → Fusion → Cosmo...).
 * Nhồi cả vào một nhóm 3 ô là mất một nửa. Tách ra thì so sánh chiếm 2 nhóm,
 * giữ đủ ảnh và mỗi mẫu một màu khung — vừa đúng tinh thần của băng cuộn.
 */
export function tachTheoMau(ten: string, anh: string[]): { ten: string; anh: string[] }[] {
  const nhom = new Map<string, string[]>();
  for (const a of anh) {
    const mau = (a.match(/Mẫu nhà [^/]+/) || ["?"])[0];
    if (!nhom.has(mau)) nhom.set(mau, []);
    nhom.get(mau)!.push(a);
  }
  if (nhom.size <= 1) return [{ ten, anh }];
  // Giữ nguyên thứ tự xuất hiện; tên nhóm lấy từ thư mục mẫu cho gọn
  return [...nhom.entries()].map(([mau, list]) => ({
    ten: mau.replace(/^Mẫu nhà /, "").replace(/ chi tiết$/, "").replace(/ thế hệ thứ hai$/, " Gen 2").replace(/ thế hệ thứ nhất$/, " Gen 1"),
    anh: list,
  }));
}

/**
 * Thêm chủ đề mới vào bên trái băng.
 *
 * Trả về băng MỚI, không sửa băng cũ. Nếu chủ đề đã có sẵn trong băng thì đưa nó
 * về đầu và giữ nguyên khối số — khách hỏi lại đúng chủ đề đang xem thì phím cũ
 * vẫn dùng được, không bắt họ nhớ số mới.
 */
export function themNhom(bang: NhomAnh[], ten: string, anh: string[]): NhomAnh[] {
  const anhCat = anh.slice(0, ANH_MOI_NHOM);
  if (!anhCat.length) return bang;

  const daCo = bang.findIndex(n => n.ten === ten);
  if (daCo >= 0) {
    const giu = { ...bang[daCo], anh: anhCat };
    return [giu, ...bang.filter((_, i) => i !== daCo)];
  }

  let khoi: number;
  if (bang.length < SO_NHOM_TOI_DA) {
    // Còn khối trống → lấy khối nhỏ nhất chưa ai dùng
    const dangDung = new Set(bang.map(n => n.khoi));
    khoi = [0, 1, 2].find(k => !dangDung.has(k))!;
    return [{ ten, anh: anhCat, khoi }, ...bang];
  }
  // Đủ 3 nhóm → đẩy nhóm cũ nhất (cuối băng) ra, tái sử dụng khối số của nó
  const cuNhat = bang[bang.length - 1];
  return [{ ten, anh: anhCat, khoi: cuNhat.khoi }, ...bang.slice(0, -1)];
}

/**
 * Dựng băng MỚI HOÀN TOÀN, xoá sạch nhóm cũ — dùng cho lệnh so sánh.
 *
 * Nếu so sánh chỉ chen thêm nhóm như câu hỏi thường thì màn hình còn sót lại một
 * nhóm không liên quan, và số phím của hai mẫu đang so bị nhảy cóc (4-5-6 rồi
 * mới 1-2-3). Lúc khách đang cân nhắc giữa đúng hai mẫu, thứ gì không thuộc phép
 * so sánh đều là nhiễu.
 *
 * Nhóm đầu danh sách nằm ngoài cùng bên trái và giữ phím 1-3, nhóm sau 4-6 —
 * trái sang phải số liền mạch, khác hẳn lúc chen nhóm bình thường.
 */
export function dungBangMoi(nhoms: { ten: string; anh: string[] }[]): NhomAnh[] {
  return nhoms
    .filter(n => n.anh.length)
    .slice(0, SO_NHOM_TOI_DA)
    .map((n, i) => ({ ten: n.ten, anh: n.anh.slice(0, ANH_MOI_NHOM), khoi: i }));
}

/** Bấm phím số → ảnh nào. Trả null nếu phím đó chưa có nhóm nào giữ. */
export function timTheoPhim(bang: NhomAnh[], phim: number): { nhomIdx: number; anhIdx: number } | null {
  const khoi = Math.floor((phim - 1) / ANH_MOI_NHOM);
  const anhIdx = (phim - 1) % ANH_MOI_NHOM;
  const nhomIdx = bang.findIndex(n => n.khoi === khoi);
  if (nhomIdx < 0 || anhIdx >= bang[nhomIdx].anh.length) return null;
  return { nhomIdx, anhIdx };
}

/** Băng trải phẳng thành danh sách ô để vẽ, kèm số phím và khối màu */
export function traiPhang(bang: NhomAnh[]): { anh: string; phim: number; khoi: number; ten: string; nhomIdx: number; anhIdx: number }[] {
  return bang.flatMap((n, nhomIdx) =>
    n.anh.map((anh, anhIdx) => ({ anh, phim: soPhim(n.khoi, anhIdx), khoi: n.khoi, ten: n.ten, nhomIdx, anhIdx }))
  );
}
