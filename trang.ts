/**
 * KHO TRANG HTML — những trang tự dựng để chiếu lên TV.
 *
 * Hai chỗ chứa, cùng một cách dùng:
 *
 *   SSOT/…/<tên>.html        người làm nội dung thả vào Drive, không cần lập trình
 *   public/trang/<tên>.html  trang do dự án tự xây, đi theo gói cài đặt
 *
 * Vì sao chỉ nhận trang CỦA MÌNH, không nhận URL bất kỳ: trang ngoài phần lớn
 * chặn nhúng (Facebook, YouTube dạng watch, mọi URL Google Maps), mà hỏng thì
 * hỏng IM LẶNG — khung trắng trơn trước mặt khách, không một lời báo. Đo thật
 * hồi 21/10. Trang của mình thì cùng gốc với máy chủ nên không bao giờ dính.
 *
 * Tên trang CHÍNH LÀ TÊN FILE. Người thả file vào Drive đặt tên sao thì sales gọi
 * y vậy: "bảng tính trả góp.html" → nói "bảng tính trả góp" là nó lên. Không có
 * bảng khai báo nào ở giữa để quên cập nhật.
 */
import fs from "fs";
import path from "path";

export interface TrangHtml {
  /** Tên để gọi và để in lên thẻ — lấy từ tên file, bỏ đuôi .html */
  ten: string;
  /** "ssot" hoặc "du-an" — in lên thẻ cho sales biết sửa ở đâu */
  nguon: "ssot" | "du-an";
  /** Đường dẫn tuyệt đối trên đĩa */
  tep: string;
  /** Đường dẫn để trình duyệt gọi: /trang/<nguon>/<tên file> */
  duong: string;
}

const DUOI = new Set([".html", ".htm"]);
/** Không quét sâu quá: thư mục ảnh trong SSOT rất nhiều tầng, lội hết thì chậm. */
const SAU_TOI_DA = 4;

function quet(goc: string, nguon: "ssot" | "du-an"): TrangHtml[] {
  const ra: TrangHtml[] = [];
  const di = (thu: string, sau: number) => {
    if (sau > SAU_TOI_DA) return;
    let muc: fs.Dirent[];
    try { muc = fs.readdirSync(thu, { withFileTypes: true }); } catch { return; }
    for (const e of muc) {
      const p = path.join(thu, e.name);
      if (e.isDirectory()) {
        if (e.name.startsWith(".")) continue;
        di(p, sau + 1);
      } else if (DUOI.has(path.extname(e.name).toLowerCase())) {
        const ten = path.basename(e.name, path.extname(e.name)).trim();
        if (!ten) continue;
        ra.push({ ten, nguon, tep: p, duong: `/trang/${nguon}/${encodeURIComponent(e.name)}` });
      }
    }
  };
  if (fs.existsSync(goc)) di(goc, 0);
  return ra;
}

/**
 * Đọc lại cả hai kho.
 *
 * Trùng tên thì bản TRONG DỰ ÁN thắng: nó đi theo gói cài đặt nên chắc chắn có,
 * còn SSOT là ổ mạng, mất kết nối là mất file.
 */
export function quetTrang(ssotDir: string, gocDuAn: string): TrangHtml[] {
  const duAn = quet(path.join(gocDuAn, "public", "trang"), "du-an");
  const ssot = ssotDir ? quet(ssotDir, "ssot") : [];
  const theoTen = new Map<string, TrangHtml>();
  for (const t of [...ssot, ...duAn]) theoTen.set(t.ten.toLowerCase(), t);
  return [...theoTen.values()].sort((a, b) => a.ten.localeCompare(b.ten, "vi"));
}

/** Bỏ dấu để so tên — người nói không bỏ dấu đúng như tên file. */
const khongDau = (s: string) => s
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/đ/gi, "d").toLowerCase();

const tachTu = (s: string) => khongDau(s).split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Câu hỏi có gọi tên trang nào không.
 *
 * Đòi ĐỦ CHỮ của tên trang, ĐÚNG THỨ TỰ, cho phép chữ chen giữa: "mở bảng tính
 * trả góp lên" khớp "bảng tính trả góp". Không đòi liền nhau vì người nói hay
 * chèn chữ ("bảng tính trả góp ngân hàng").
 *
 * Tên dài khớp trước: có cả "sơ đồ" lẫn "sơ đồ phân lô" thì câu nhắc "sơ đồ phân
 * lô" phải ra cái cụ thể, chứ không phải cái chung chung trùng một nửa.
 *
 * KHÔNG để AI chọn trang. Nó bịa tên file rất tự nhiên, mà thẻ bịa thì bấm vào
 * ra khung trắng — đúng kiểu hỏng im lặng đã tránh ở trên.
 */
export function timTrang(cau: string, kho: TrangHtml[]): TrangHtml | undefined {
  const tuCau = tachTu(cau);
  if (!tuCau.length) return undefined;
  const hopLe = kho
    .map(t => ({ t, tu: tachTu(t.ten) }))
    .filter(x => x.tu.length > 0)
    .sort((a, b) => b.tu.length - a.tu.length);
  for (const { t, tu } of hopLe) {
    let i = 0;
    for (const c of tuCau) if (c === tu[i]) i++;
    if (i === tu.length) return t;
  }
  return undefined;
}
