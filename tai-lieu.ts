/**
 * Đọc tài liệu bán hàng trong SSOT thành chữ, để nhắc bài cho sales.
 *
 * Vì sao cần: khảo sát SSOT thấy ba file .docx chứa 65 KB nội dung bán hàng do
 * người viết — Q&A theo hành trình khách hàng, phân định gói AIR và MAX — mà
 * chatbot CHƯA BAO GIỜ đọc tới, vì nó chỉ đọc .md. Đó là nguyên liệu tốt nhất
 * đang nằm không.
 *
 * .docx thật ra là file nén chứa word/document.xml, nên trích được bằng zlib có
 * sẵn trong Node, không phải cài thêm thư viện nào.
 *
 * Kết quả ghi vào THƯ MỤC DỰ ÁN, không ghi ngược vào SSOT: ổ Google Drive là chỉ
 * đọc, đã thử và nhận EPERM. Đó cũng chính là lý do bản OCR của datasheet PDF
 * thất bại suốt bấy lâu.
 */
import fs from "fs";
import path from "path";
import zlib from "zlib";
import crypto from "crypto";

export interface TaiLieu {
  ten: string;      // tên file, để người đọc biết nội dung từ đâu ra
  chu: string;      // toàn văn
  nguon: string;    // đường dẫn tương đối trong SSOT
}

/** Trích chữ từ .docx. Trả chuỗi rỗng nếu file hỏng — không ném lỗi làm chết cả lượt quét. */
export function docDocx(tuyetDoi: string): string {
  try {
    const b = fs.readFileSync(tuyetDoi);
    const dauMuc = Buffer.from("PK\x03\x04");
    let i = 0;
    while ((i = b.indexOf(dauMuc, i)) >= 0) {
      const nlen = b.readUInt16LE(i + 26), elen = b.readUInt16LE(i + 28);
      const ten = b.slice(i + 30, i + 30 + nlen).toString();
      const dau = i + 30 + nlen + elen;
      const nen = b.readUInt32LE(i + 18);
      const cachNen = b.readUInt16LE(i + 8);
      if (ten === "word/document.xml") {
        const tho = b.slice(dau, dau + nen);
        const xml = (cachNen === 8 ? zlib.inflateRawSync(tho) : tho).toString("utf8");
        return xml
          .replace(/<\/w:p>/g, "\n")           // mỗi đoạn một dòng
          .replace(/<[^>]+>/g, "")             // bỏ hết thẻ
          .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
          .split(/\n/).map(d => d.trim()).filter(Boolean).join("\n");
      }
      i = dau + nen;
    }
  } catch {}
  return "";
}

/**
 * Lấy một tệp con trong gói nén (.docx, .xlsx đều là zip).
 *
 * Tách ra từ docDocx để .xlsx dùng chung: cùng một thủ thuật đọc mục lục zip
 * bằng zlib có sẵn trong Node, không phải cài thư viện đọc Office.
 */
function layTepTrongZip(tuyetDoi: string, ten: string): string {
  try {
    const b = fs.readFileSync(tuyetDoi);
    const dauMuc = Buffer.from("PK\x03\x04");
    let i = 0;
    while ((i = b.indexOf(dauMuc, i)) >= 0) {
      const nlen = b.readUInt16LE(i + 26), elen = b.readUInt16LE(i + 28);
      const tenTrong = b.slice(i + 30, i + 30 + nlen).toString();
      const dau = i + 30 + nlen + elen;
      const nen = b.readUInt32LE(i + 18);
      const cachNen = b.readUInt16LE(i + 8);
      if (tenTrong === ten) {
        const tho = b.slice(dau, dau + nen);
        return (cachNen === 8 ? zlib.inflateRawSync(tho) : tho).toString("utf8");
      }
      i = dau + nen;
    }
  } catch { /* file hỏng thì coi như không có */ }
  return "";
}

/**
 * Đọc TRANG ĐẦU của một .xlsx thành bảng chữ.
 *
 * Vì sao tự đọc thay vì cài thư viện: rổ hàng 50 lô nằm trong SSOT dưới dạng
 * RH v12.xlsx, mà số liệu phải LẤY TỪ SSOT chứ không chép tay vào mã nguồn —
 * chép tay thì file cập nhật mà máy vẫn đọc bản cũ, không ai hay. Dự án đã có
 * sẵn cách đọc .docx bằng zlib, .xlsx cũng là zip nên đi chung đường.
 *
 * Giới hạn đã biết: chỉ đọc trang đầu, chỉ lấy chữ và số đã tính sẵn. Không đọc
 * công thức chưa tính, không đọc định dạng. Đủ cho một bảng danh sách.
 */
export function docXlsx(tuyetDoi: string): string[][] {
  const sheet = layTepTrongZip(tuyetDoi, "xl/worksheets/sheet1.xml");
  if (!sheet) return [];

  // Ô kiểu chuỗi chỉ chứa SỐ THỨ TỰ trỏ vào bảng chuỗi dùng chung
  const kho = layTepTrongZip(tuyetDoi, "xl/sharedStrings.xml");
  const chuoi: string[] = [];
  for (const m of kho.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    const chu = [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join("");
    chuoi.push(goXml(chu));
  }

  const bang: string[][] = [];
  for (const hang of sheet.matchAll(/<row[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const dong: string[] = [];
    for (const o of hang[2].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)) {
      const cot = chiSoCot(o[1].match(/r="([A-Z]+)\d+"/)?.[1] || "A");
      const kieu = o[1].match(/t="([^"]+)"/)?.[1];
      let giaTri = "";
      if (kieu === "inlineStr") {
        giaTri = goXml([...o[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(""));
      } else {
        const v = o[2].match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
        giaTri = kieu === "s" ? (chuoi[Number(v)] ?? "") : goXml(v);
      }
      while (dong.length < cot) dong.push("");   // ô trống bị bỏ hẳn khỏi XML
      dong[cot] = giaTri.trim();
    }
    bang.push(dong);
  }
  return bang;
}

const goXml = (s: string) => s
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'");

/** "A" → 0, "B" → 1, "AA" → 26. Cột trong .xlsx đánh bằng chữ cái. */
function chiSoCot(chu: string): number {
  let n = 0;
  for (const c of chu) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}

/** Trích chữ từ .pdf. `docPdf` truyền vào từ ngoài để module này không phụ thuộc pdf-parse. */
export async function docPdf(tuyetDoi: string, boDoc: (b: Buffer) => Promise<{ text: string }>): Promise<string> {
  try {
    const r = await boDoc(fs.readFileSync(tuyetDoi));
    return (r.text || "").split(/\r?\n/).map(d => d.trim()).filter(Boolean).join("\n");
  } catch { return ""; }
}

const DUOI_DOC = new Set([".docx", ".pdf", ".md"]);
/** Nhật ký hội thoại của công cụ tạo thư mục, không phải nội dung bán hàng */
const BO_QUA = /^thread_history\.md$/i;

let tepLuu = "";
export function moKhoTaiLieu(thuMuc: string) {
  tepLuu = path.join(thuMuc, "tai-lieu-ban-hang.json");
}

/**
 * Quét toàn bộ tài liệu trong SSOT.
 *
 * Có nhớ theo dấu vân tay của cả bộ file (đường dẫn + thời điểm sửa + dung
 * lượng): không đổi thì đọc lại từ đĩa, khỏi phải trích PDF 12 MB mỗi lần khởi động.
 */
/**
 * @param boQuaThem  mẫu đường dẫn (tương đối với SSOT) KHÔNG được đọc làm kiến
 *   thức bán hàng — lấy từ boQuaTaiLieu trong cấu hình dự án. Thư mục CAG để
 *   chung tài liệu yêu cầu kỹ thuật NỘI BỘ (Blender, máy render, phân công…)
 *   với tư liệu dự án; đọc vào thì AI đem chuyện đó kể cho khách.
 */
export async function quetTaiLieu(
  goc: string,
  boDocPdf: (b: Buffer) => Promise<{ text: string }>,
  boQuaThem: RegExp[] = [],
): Promise<TaiLieu[]> {
  const dsFile: { p: string; rel: string; mt: number; kt: number }[] = [];
  (function di(d: string) {
    let items: fs.Dirent[];
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of items) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { di(p); continue; }
      if (!DUOI_DOC.has(path.extname(e.name).toLowerCase())) continue;
      if (BO_QUA.test(e.name)) continue;
      const rel = path.relative(goc, p);
      if (boQuaThem.some(m => m.test(rel) || m.test(rel.replace(/\\/g, "/")))) continue;
      try {
        const st = fs.statSync(p);
        dsFile.push({ p, rel, mt: st.mtimeMs, kt: st.size });
      } catch {}
    }
  })(goc);

  const van = crypto.createHash("sha1")
    .update(dsFile.map(f => `${f.rel}|${f.mt}|${f.kt}`).sort().join("\n"))
    .digest("hex").slice(0, 16);

  if (tepLuu) {
    try {
      const cu = JSON.parse(fs.readFileSync(tepLuu, "utf8"));
      if (cu.van === van) return cu.ds as TaiLieu[];
    } catch {}
  }

  const ds: TaiLieu[] = [];
  for (const f of dsFile) {
    const x = path.extname(f.p).toLowerCase();
    let chu = "";
    if (x === ".docx") chu = docDocx(f.p);
    else if (x === ".pdf") chu = await docPdf(f.p, boDocPdf);
    else chu = (() => { try { return fs.readFileSync(f.p, "utf8").trim(); } catch { return ""; } })();
    if (chu.length > 200) ds.push({ ten: path.basename(f.p), chu, nguon: f.rel });
  }

  if (tepLuu) { try { fs.writeFileSync(tepLuu, JSON.stringify({ van, ds })); } catch {} }
  return ds;
}
