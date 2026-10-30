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
import { ANH_MOI_NHOM } from "./shared-config.ts";
export { ANH_MOI_NHOM };
/** Bàn phím chỉ có phím 1-9 → tối đa 3 nhóm */
export const SO_NHOM_TOI_DA = 3;

export interface NhomAnh {
  ten: string;      // tên chủ đề, hiện dưới nhóm
  anh: string[];    // tối đa ANH_MOI_NHOM đường dẫn — phần ĐANG hiện trên lưới
  khoi: number;     // 0 → phím 1-3, 1 → phím 4-6, 2 → phím 7-9. Cũng quyết định màu khung.
  /**
   * Toàn bộ ảnh của chủ đề, và ô cửa sổ 3 ảnh đang mở trên nó.
   *
   * Hàng chỉ có 3 ô mà chủ đề thường nhiều ảnh hơn (có chủ đề 14 tấm), nên phải
   * giữ cả rổ ở đây để phím +/- lật tiếp. Không giữ thì ảnh thứ tư coi như không
   * tồn tại với sales.
   */
  tatCa: string[];
  batDau: number;   // vị trí ảnh đầu tiên của cửa sổ, tính trên tatCa
}

/** Ba ảnh đang hiện, cắt từ rổ đầy đủ */
export function cuaSoAnh(tatCa: string[], batDau: number): string[] {
  return tatCa.slice(batDau, batDau + ANH_MOI_NHOM);
}

/** Còn bao nhiêu ảnh phía sau cửa sổ hiện tại — số hiện trên dấu + ở ô cuối */
export function conLai(n: NhomAnh): number {
  return Math.max(0, n.tatCa.length - n.batDau - ANH_MOI_NHOM);
}

/**
 * Trượt cửa sổ ảnh của MỘT nhóm sang trái/phải, từng ảnh một.
 *
 * Dừng ở hai đầu chứ không quay vòng: quay vòng thì bấm + mãi vẫn thấy ảnh đổi,
 * sales không biết mình đã xem hết rổ hay chưa.
 */
export function truotNhom(bang: NhomAnh[], nhomIdx: number, buoc: number): NhomAnh[] {
  const n = bang[nhomIdx];
  if (!n || n.tatCa.length <= ANH_MOI_NHOM) return bang;
  const toiDa = n.tatCa.length - ANH_MOI_NHOM;
  const moi = Math.min(Math.max(n.batDau + buoc, 0), toiDa);
  if (moi === n.batDau) return bang;
  return bang.map((g, i) => i === nhomIdx ? { ...g, batDau: moi, anh: cuaSoAnh(g.tatCa, moi) } : g);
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
/**
 * @param anh    ba ảnh muốn hiện ngay (ảnh đã chọn sẵn cho chủ đề)
 * @param tatCa  toàn bộ ảnh của chủ đề, để phím +/- lật tiếp. Bỏ trống thì rổ
 *               đúng bằng ba ảnh trên, tức là không lật được — đúng cho nhóm
 *               so sánh, nơi mỗi mẫu chỉ góp một ảnh.
 */
export function themNhom(bang: NhomAnh[], ten: string, anh: string[], tatCa?: string[]): NhomAnh[] {
  const anhCat = anh.slice(0, ANH_MOI_NHOM);
  if (!anhCat.length) return bang;
  // Ba ảnh đang hiện phải nằm ĐẦU rổ, nếu không thì bấm + lại nhảy về ảnh đã xem
  const ro = tatCa?.length
    ? [...anhCat, ...tatCa.filter(a => !anhCat.includes(a))]
    : anhCat;

  const daCo = bang.findIndex(n => n.ten === ten);
  if (daCo >= 0) {
    // Hỏi lại chủ đề đang xem → về đầu rổ, coi như xem lại từ đầu
    const giu = { ...bang[daCo], anh: anhCat, tatCa: ro, batDau: 0 };
    return [giu, ...bang.filter((_, i) => i !== daCo)];
  }

  let khoi: number;
  if (bang.length < SO_NHOM_TOI_DA) {
    // Còn khối trống → lấy khối nhỏ nhất chưa ai dùng
    const dangDung = new Set(bang.map(n => n.khoi));
    khoi = [0, 1, 2].find(k => !dangDung.has(k))!;
    return [{ ten, anh: anhCat, khoi, tatCa: ro, batDau: 0 }, ...bang];
  }
  // Đủ 3 nhóm → đẩy nhóm cũ nhất (cuối băng) ra, tái sử dụng khối số của nó
  const cuNhat = bang[bang.length - 1];
  return [{ ten, anh: anhCat, khoi: cuNhat.khoi, tatCa: ro, batDau: 0 }, ...bang.slice(0, -1)];
}

/*
 * dungBangMoi đã BỎ. Nó dọn sạch băng để trải 3 ảnh mỗi mẫu cho lệnh so sánh,
 * chiếm 2 hàng và xoá hết chủ đề vừa xem. Nay một phép so sánh là MỘT nhóm —
 * mỗi mẫu một ảnh, tên nhóm "A ⇄ B" — nên nó đi qua đúng cửa themNhom như chủ
 * đề thường, và lưới so được ba lần cùng lúc (xem App.tsx, chỗ nhận matchedTopic).
 */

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
