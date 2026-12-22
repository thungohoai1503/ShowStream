/**
 * DANH BẠ DỰ ÁN — ShowStream chạy nhiều dự án, mỗi lúc MỘT dự án.
 *
 * Chủ dự án chốt ngày 02/12/2026: ShowStream phục vụ cả Ny'ah Phú Định lẫn dự
 * án CAG; sales bấm nút trên màn sale để chuyển, cả màn sale lẫn TV đổi theo.
 *
 * Mỗi dự án là MỘT THƯ MỤC trong du-an/:
 *
 *   du-an/<mã>/du-an.json   cấu hình — tên, địa chỉ, toạ độ, chỗ tìm SSOT…
 *   du-an/<mã>/*            dữ liệu RIÊNG của dự án đó: kiến thức chung, kịch
 *                           bản, slogan, tiện ích quanh dự án, tuyến đường đo
 *                           sẵn, các bộ đệm…
 *
 * Code không còn chữ "Ny'ah" nào: mọi chỗ cần tên, toạ độ hay tệp dữ liệu đều
 * hỏi qua đây. Thêm dự án thứ ba là thêm một thư mục, không sửa code.
 *
 * Vì sao MỖI LÚC MỘT dự án chứ không nạp cả hai: "lô 42" của Ny'ah và "lô 42"
 * của CAG là hai lô khác nhau. Nạp chung thì mỗi câu hỏi phải đoán khách đang
 * nói dự án nào — đoán sai là đọc nhầm giá của dự án kia trước mặt khách. Hôm
 * 16/11/2026 mô hình 3D bị gỡ khỏi showroom Ny'ah đúng vì lẽ này: nó là dự án
 * khác, chiếu lẫn vào thì khách tưởng tiện ích bên kia thuộc dự án đang bán.
 */
import fs from "fs";
import path from "path";

export interface MauNhaGoiY { thread: string; msg: string; brand: string; dauHieu: string[] }

export interface CauHinhDuAn {
  /** Mã thư mục trong du-an/ — "nyah-phu-dinh", "cag" */
  ma: string;
  /** Tên ngắn để in lên màn hình và bản đồ: "Ny'ah Phú Định" */
  ten: string;
  /** Cách gọi trong câu cho AI: "dự án nhà phố Ny'ah Phú Định" */
  moTa: string;
  /**
   * Các cách KHÁCH GỌI TÊN dự án, dạng biểu thức chính quy — để nhận ra "Ny'ah
   * nằm ở đâu" cũng là hỏi vị trí dự án, và "chuyển sang dự án CAG".
   */
  goiTen: string[];
  /**
   * Chỗ tìm SSOT trên Google Drive.
   *   maLoiTat   mã lối tắt của thư mục — GIỐNG NHAU trên mọi máy
   *   tenThuMuc  tiền tố tên thư mục bên trong lối tắt
   * Biến môi trường SSOT_DIR_<MÃ> (chữ hoa, gạch dưới) ghi đè khi cần.
   */
  ssot: { maLoiTat?: string; tenThuMuc: string };
  /**
   * Tệp trong SSOT KHÔNG được đọc làm kiến thức bán hàng (biểu thức chính quy,
   * so với đường dẫn tương đối). Dùng cho tài liệu NỘI BỘ nằm chung thư mục:
   * thư mục CAG có tài liệu yêu cầu kỹ thuật (Blender, máy render…) — đọc vào
   * thì AI kể chuyện đó cho khách.
   */
  boQuaTaiLieu?: string[];
  /** [vĩ độ, kinh độ]. null = chưa có toạ độ → tắt thẻ bản đồ cho dự án này */
  toaDo: [number, number] | null;
  /** Rổ hàng: thư mục con trong SSOT + mẫu tên tệp xlsx (nhóm 1 = số phiên bản) */
  roHang?: { thuMuc: string; tep: string };
  /** Kịch bản bán hàng do người soạn, nằm trong thư mục dự án */
  kichBan?: { tep: string; ten: string }[];
  /** Gợi ý thư mục mẫu nhà trong SSOT — máy vẫn tự khám phá nếu thiếu */
  mauNhaGoiY?: MauNhaGoiY[];
  /** Chủ đề mở đầu, thử lần lượt — tên chủ đề trong SSOT */
  anhMoDau?: string[];
  /**
   * Mô hình 3D — tệp HTML, đường dẫn tương đối. Hiện lên kho trang với tên dễ
   * gọi `tenGoi` ("mô hình 3D"), không phải tên tệp xuất từ ChatGPT.
   * `ssot`: thư mục chứa tệp, khi nó KHÔNG nằm trong SSOT của dự án (CAG: mô
   * hình ở thư mục Urban Walk app, tài liệu ở Villa Ny'ah SSOT). Bỏ trống =
   * tương đối với SSOT của dự án.
   */
  moHinh3D?: { tep: string; tenGoi: string; ssot?: { maLoiTat?: string; tenThuMuc: string } };
  /**
   * Đọc NHẬT KÝ thread Tablen (thread_history.md) làm kiến thức — đã gột tên,
   * email, số điện thoại người viết (nhat-ky.ts). Bật cho dự án để nội dung
   * trong tin nhắn thread chứ không trong tệp .md riêng (Villa Ny'ah). Thread
   * nội bộ phải chặn bằng boQuaTaiLieu. Mặc định tắt.
   */
  docNhatKy?: boolean;
  /**
   * Thẻ "dự án ở đâu": mốc [vĩ độ, kinh độ] phải LỌT KHUNG cùng dự án. Có thì
   * bản đồ tự lùi xa vừa đủ chứa dự án và các mốc này; không có thì phóng cố
   * định quanh dự án (MUC_CHI_VI_TRI trong public/ban-do.html).
   * Villa Ny'ah (22/12/2026): chủ dự án muốn nhìn bao quát "hướng về QL1A" —
   * dự án nằm ở vùng ven, khách định vị bằng trục lớn họ quen đi.
   */
  khungViTri?: [number, number][];
  /**
   * Mở ShowStream lên là THẺ VỊ TRÍ DỰ ÁN đứng đầu (phím 1) và chiếu luôn lên
   * TV; hàng ảnh mở đầu nằm dưới. Cần có toaDo. Villa Ny'ah, 22/12/2026.
   */
  moDauViTri?: boolean;
}

const GOC = path.join(import.meta.dirname, "du-an");
/** Dự án đang chạy — ghi ra đĩa để khởi động lại vẫn giữ. Riêng từng máy, không vào git. */
const TEP_DANG_CHAY = path.join(GOC, "dang-chay.txt");

export function dsDuAn(): CauHinhDuAn[] {
  let thu: string[] = [];
  try { thu = fs.readdirSync(GOC, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name); } catch { return []; }
  const ds: CauHinhDuAn[] = [];
  for (const ma of thu) {
    try {
      const c = JSON.parse(fs.readFileSync(path.join(GOC, ma, "du-an.json"), "utf-8")) as CauHinhDuAn;
      if (c.ma !== ma) { console.warn(`⚠️  du-an/${ma}/du-an.json ghi mã "${c.ma}" — phải trùng tên thư mục, bỏ qua`); continue; }
      ds.push(c);
    } catch (e: any) {
      console.warn(`⚠️  Không đọc được du-an/${ma}/du-an.json: ${e?.message || e}`);
    }
  }
  // Ny'ah đứng đầu: dự án gốc, máy mới chưa chọn gì thì chạy nó
  return ds.sort((a, b) => (a.ma === "nyah-phu-dinh" ? -1 : b.ma === "nyah-phu-dinh" ? 1 : a.ma.localeCompare(b.ma)));
}

let hienTai: CauHinhDuAn | null = null;

/** Dự án đang chạy. Chưa chọn thì đọc lựa chọn đã lưu, không có thì lấy dự án đầu. */
export function duAn(): CauHinhDuAn {
  if (hienTai) return hienTai;
  const ds = dsDuAn();
  if (!ds.length) throw new Error("Không có dự án nào trong du-an/ — thiếu du-an/<mã>/du-an.json");
  let ma = (process.env.DU_AN || "").trim();
  if (!ma) { try { ma = fs.readFileSync(TEP_DANG_CHAY, "utf-8").trim(); } catch { /* chưa chọn lần nào */ } }
  hienTai = ds.find(d => d.ma === ma) ?? ds[0];
  return hienTai;
}

/** Chuyển dự án. Trả cấu hình mới; mã lạ thì ném lỗi — đừng lặng lẽ chạy nhầm dự án. */
export function chonDuAn(ma: string): CauHinhDuAn {
  const d = dsDuAn().find(x => x.ma === ma);
  if (!d) throw new Error(`Không có dự án "${ma}"`);
  hienTai = d;
  try { fs.writeFileSync(TEP_DANG_CHAY, ma, "utf-8"); } catch { /* đĩa chỉ đọc thì chỉ mất phần nhớ qua lần khởi động */ }
  return d;
}

/** Thư mục dữ liệu của dự án đang chạy. */
export function thuMucDuAn(): string {
  return path.join(GOC, duAn().ma);
}

/** Đường dẫn một tệp dữ liệu của dự án đang chạy: tepDuAn("slogan.txt") */
export function tepDuAn(ten: string): string {
  return path.join(thuMucDuAn(), ten);
}

const boDau = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/**
 * Câu này có gọi tên MỘT dự án khác dự án đang chạy để chuyển sang không.
 * "chuyển sang dự án CAG", "qua Ny'ah Phú Định", "mở dự án cag".
 */
export function duAnDuocGoi(cau: string): CauHinhDuAn | null {
  /**
   * Phải là LỆNH chuyển rõ ràng: "chuyển sang…", "đổi qua…", "sang dự án…",
   * "mở dự án…". Chỉ có chữ "qua" hay "mở" thì không tính — "đi qua dự án bao
   * lâu", "mở mô hình 3D" là câu hỏi thường, chuyển nhầm dự án giữa buổi bán là
   * cả màn hình đổi sang dự án khác trước mặt khách.
   */
  if (!/(?:chuyển|đổi)\s+(?:sang|qua)|(?:sang|qua|mở|vào)\s+dự án/i.test(cau)) return null;
  const c = boDau(cau);
  for (const d of dsDuAn()) {
    if (d.ma === duAn().ma) continue;
    const ten = [boDau(d.ten).replace(/[^a-z0-9 ]/g, "."), ...d.goiTen];
    if (ten.some(t => new RegExp(t, "i").test(c) || new RegExp(t, "i").test(cau))) return d;
  }
  return null;
}
