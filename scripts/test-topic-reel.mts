/**
 * Kiểm logic băng chủ đề (v4) — chạy được không cần server, không tốn API.
 *   npm run test:reel
 */
import { themNhom, dungBangMoi, timTheoPhim, traiPhang, tachTheoMau, type NhomAnh } from "../topic-reel.ts";

const A = (t: string, n = 3) => Array.from({ length: n }, (_, i) => `Mẫu nhà ${t}/anh-${i + 1}.jpg`);
let hong = 0;
const kiem = (ten: string, thuc: unknown, mong: unknown) => {
  const a = JSON.stringify(thuc), b = JSON.stringify(mong);
  if (a === b) console.log(`✅ ${ten}`);
  else { hong++; console.log(`❌ ${ten}\n   được : ${a}\n   mong  : ${b}`); }
};
const soCua = (bang: NhomAnh[]) => traiPhang(bang).map(o => o.phim);
const tenCua = (bang: NhomAnh[]) => bang.map(n => n.ten);

// ─── Cấp khối số theo thứ tự, nhóm mới vào bên trái ───
let b: NhomAnh[] = [];
b = themNhom(b, "bếp", A("Cosmo"));
kiem("chủ đề 1 → phím 1,2,3", soCua(b), [1, 2, 3]);

b = themNhom(b, "phòng tắm", A("Fusion"));
kiem("chủ đề 2 → phím 4,5,6 và nằm BÊN TRÁI", soCua(b), [4, 5, 6, 1, 2, 3]);
kiem("  thứ tự nhóm: mới nhất trước", tenCua(b), ["phòng tắm", "bếp"]);

b = themNhom(b, "phòng ngủ", A("Opus"));
kiem("chủ đề 3 → phím 7,8,9", soCua(b), [7, 8, 9, 4, 5, 6, 1, 2, 3]);

// ─── Cycle: chủ đề 4 đẩy nhóm cũ nhất ra, lấy lại khối số của nó ───
b = themNhom(b, "gara", A("Signature"));
kiem("chủ đề 4 → lấy lại phím 1,2,3", soCua(b), [1, 2, 3, 7, 8, 9, 4, 5, 6]);
kiem("  'bếp' (cũ nhất) đã bị đẩy ra", tenCua(b), ["gara", "phòng ngủ", "phòng tắm"]);

b = themNhom(b, "sân thượng", A("Cashmere"));
kiem("chủ đề 5 → lấy lại phím 4,5,6", soCua(b), [4, 5, 6, 1, 2, 3, 7, 8, 9]);

// ─── Hỏi lại chủ đề đang có → về đầu, GIỮ NGUYÊN số cũ ───
b = themNhom(b, "gara", A("Signature"));
kiem("hỏi lại 'gara' → vẫn phím 1,2,3", traiPhang(b).filter(o => o.ten === "gara").map(o => o.phim), [1, 2, 3]);
kiem("  và nhảy về đầu băng", tenCua(b)[0], "gara");
kiem("  băng vẫn 3 nhóm, không sinh thêm", b.length, 3);

// ─── Bấm phím → đúng ảnh ───
kiem("phím 1 → nhóm đầu, ảnh đầu", timTheoPhim(b, 1), { nhomIdx: 0, anhIdx: 0 });
kiem("phím 9 → nhóm giữ khối 7-9, ảnh 3", timTheoPhim(b, 9)?.anhIdx, 2);
kiem("phím chưa ai giữ → null", timTheoPhim([{ ten: "x", anh: A("Y"), khoi: 0 }], 5), null);

// ─── Ép cứng 3 ảnh ───
const nhieu = themNhom([], "bếp", A("Cosmo", 9));
kiem("chủ đề 9 ảnh → cắt còn đúng 3", nhieu[0].anh.length, 3);

// ─── So sánh 2 mẫu → tách thành 2 nhóm, không nhồi vào 1 ───
const xenKe = ["Mẫu nhà Cosmo/a.jpg", "Mẫu nhà Fusion/a.jpg", "Mẫu nhà Cosmo/b.jpg",
               "Mẫu nhà Fusion/b.jpg", "Mẫu nhà Cosmo/c.jpg", "Mẫu nhà Fusion/c.jpg"];
const tach = tachTheoMau("so sánh", xenKe);
kiem("so sánh 2 mẫu → 2 nhóm", tach.length, 2);
kiem("  mỗi nhóm giữ đủ 3 ảnh của mẫu mình", tach.map(t => t.anh.length), [3, 3]);
kiem("một mẫu → vẫn 1 nhóm", tachTheoMau("bếp", A("Cosmo")).length, 1);

// ─── So sánh DỌN SẠCH băng: chỉ còn đúng 2 mẫu đang cân nhắc ───
let day: NhomAnh[] = [];
for (const t of ["bếp", "phòng tắm", "phòng ngủ"]) day = themNhom(day, t, A("Cosmo"));
kiem("trước so sánh: băng đầy 3 nhóm", day.length, 3);

const soSanh = dungBangMoi(tach);
kiem("so sánh → chỉ còn 2 nhóm", soSanh.length, 2);
kiem("  3 chủ đề cũ bị đá hết", tenCua(soSanh), ["Cosmo", "Fusion"]);
kiem("  số liền mạch trái→phải 1-6", soCua(soSanh), [1, 2, 3, 4, 5, 6]);
kiem("  mẫu ĐẦU của phép so sánh giữ phím 1,2,3", timTheoPhim(soSanh, 1)?.nhomIdx, 0);
kiem("  phím 7 trống, không còn nhóm sót", timTheoPhim(soSanh, 7), null);
kiem("dungBangMoi bỏ nhóm rỗng", dungBangMoi([{ ten: "trống", anh: [] }, { ten: "có", anh: A("Cosmo") }]).length, 1);
kiem("dungBangMoi vẫn ép cứng 3 ảnh", dungBangMoi([{ ten: "x", anh: A("Cosmo", 9) }])[0].anh.length, 3);

console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");
process.exit(hong ? 1 : 0);
