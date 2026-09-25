/**
 * Kiểm logic băng chủ đề (v4) — chạy được không cần server, không tốn API.
 *   npm run test:reel
 */
import { themNhom, truotNhom, conLai, timTheoPhim, traiPhang, tachTheoMau, ANH_MOI_NHOM, type NhomAnh } from "../topic-reel.ts";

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

// ─── So sánh nay là MỘT nhóm một hàng (dungBangMoi đã bỏ) ───
let day: NhomAnh[] = [];
for (const t of ['bếp', 'phòng tắm', 'phòng ngủ']) day = themNhom(day, t, A('Cosmo'));
kiem('băng giữ đúng 3 nhóm gần nhất', day.length, 3);
const daySoSanh = themNhom(day, 'Cosmo ⇄ Fusion', tach.map(t => t.anh[0]));
// Nhóm cũ NHẤT bị đẩy ra là 'bếp' (vào đầu tiên), không phải nhóm cuối danh sách
kiem('so sánh chen vào như chủ đề thường', tenCua(daySoSanh), ['Cosmo ⇄ Fusion', 'phòng ngủ', 'phòng tắm']);
kiem('  chiếm đúng MỘT hàng, 2 ảnh', daySoSanh[0].anh.length, 2);
kiem('  chủ đề cũ vẫn còn, không bị dọn', daySoSanh.length, 3);

// ─── Rổ ảnh và phím +/- ───
const ro = A('Cosmo', 7);
let banh = themNhom([], 'bếp', ro.slice(0, 3), ro);
kiem('hiện 3 ảnh đầu', banh[0].anh, ro.slice(0, 3));
kiem('  giữ cả rổ 7 ảnh', banh[0].tatCa.length, 7);
kiem('  còn 4 ảnh chưa xem', conLai(banh[0]), 4);

banh = truotNhom(banh, 0, 1);
kiem('bấm + → trượt đúng MỘT ảnh', banh[0].anh, ro.slice(1, 4));
kiem('  số ảnh còn lại giảm theo', conLai(banh[0]), 3);
banh = truotNhom(banh, 0, -1);
kiem('bấm - → quay lại chỗ cũ', banh[0].anh, ro.slice(0, 3));
kiem('ở đầu rổ, bấm - không đổi gì', truotNhom(banh, 0, -1), banh);

let cuoi = banh;
for (let i = 0; i < 20; i++) cuoi = truotNhom(cuoi, 0, 1);
kiem('bấm + mãi thì DỪNG ở cuối rổ, không quay vòng', cuoi[0].anh, ro.slice(4, 7));
kiem('  tới cuối thì không còn ảnh nào', conLai(cuoi[0]), 0);

const it = themNhom([], 'ít ảnh', A('Cosmo', 2), A('Cosmo', 2));
kiem('chủ đề ít hơn 3 ảnh: không có gì để lật', [conLai(it[0]), truotNhom(it, 0, 1) === it], [0, true]);

const soSanhNhom = themNhom([], 'A ⇄ B', ['Mẫu nhà Cosmo/a.jpg', 'Mẫu nhà Fusion/a.jpg']);
kiem('nhóm so sánh không lật được', truotNhom(soSanhNhom, 0, 1) === soSanhNhom, true);

const hoiLai = truotNhom(themNhom([], 'bếp', ro.slice(0, 3), ro), 0, 2);
kiem('hỏi lại chủ đề đang lật dở → về đầu rổ', themNhom(hoiLai, 'bếp', ro.slice(0, 3), ro)[0].batDau, 0);

console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");
process.exit(hong ? 1 : 0);
