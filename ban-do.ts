/**
 * Tra đường đi từ dự án tới một địa điểm khách hỏi — KHÔNG dùng Google.
 *
 * Google Maps không nhúng được: mọi URL maps trả về X-Frame-Options: SAMEORIGIN,
 * kể cả link chỉ đường. Đưa vào khung trên TV là trắng màn, không có cách lách.
 * Nên: tìm địa điểm bằng Nominatim, tính đường bằng OSRM, vẽ bằng ảnh nền OSM —
 * cả ba đều miễn phí và không cần khoá.
 *
 * CHỈ GHI QUÃNG ĐƯỜNG, KHÔNG GHI THỜI GIAN. OSRM chạy theo tốc độ đường thông
 * thoáng, không có dữ liệu kẹt xe: đo thử tuyến Phú Định → Chợ Rẫy ra 10 phút
 * trong khi Google (có kẹt xe) là 22 phút. Khách Sài Gòn nhìn "10 phút tới Chợ
 * Rẫy" là biết ngay không thật, mà mất tin một lần thì mất cả buổi. Quãng đường
 * thì khớp (8,2 so với 8,0 km) nên vẫn dùng được.
 */
import fs from "fs";
import path from "path";

/**
 * Toạ độ dự án GHIM CỨNG, không bao giờ đi tra theo tên.
 *
 * Tra "Ny'ah Phú Định" trên Nominatim ra một ông tên Đinh Văn Phu ở Tây Ninh,
 * cách đây 90 km. Dự án mới, chưa có trên bản đồ mở — mà sai điểm xuất phát thì
 * mọi quãng đường sau đó đều sai, lại sai một cách êm ru không ai phát hiện.
 * Số dưới đây là đường Trương Đình Hội, phường Phú Định (tra được, đã đối chiếu).
 */
const TOA_DO_DU_AN = (() => {
  const t = (process.env.TOA_DO_DU_AN || "10.7168642,106.6258822").split(",");
  return { lat: Number(t[0]), lon: Number(t[1]) };
})();
const TEN_DU_AN = process.env.TEN_DU_AN_NGAN || "Ny'ah Phú Định";

/** Nominatim yêu cầu khai báo danh tính và tối đa 1 lượt/giây. */
const DANH_TINH = "ShowStream/1.0 (showroom kiosk; explore@nhadat.company)";
const CACH_NHAU = 1200;
let lanTraCuoi = 0;

/** Khung bao TP.HCM (trái,trên,phải,dưới) — chỉ tìm trong phạm vi này. */
const VUNG_TPHCM = "106.36,11.17,107.03,10.35";

const TEP_NHO = path.join(import.meta.dirname, "ban-do-cache.json");

interface DiaDiem { ten: string; lat: number; lon: number }
export interface DuongDi {
  ten: string;
  km: number;
  /** Toạ độ [lat, lon] dọc tuyến để vẽ */
  diem: [number, number][];
  tuDauDen: { tu: [number, number]; den: [number, number] };
}

/**
 * Nhớ lại những gì đã tra.
 *
 * Hai lý do, lý do nào cũng đủ: Nominatim giới hạn 1 lượt/giây và nói rõ là đừng
 * tra lại thứ đã tra; và showroom hỏi đi hỏi lại đúng mấy chỗ đó (bệnh viện,
 * trường, chợ, sân bay) nên tra lần hai là phí cả giây chờ trước mặt khách.
 */
let nho: Record<string, DiaDiem | null> = {};
try { nho = JSON.parse(fs.readFileSync(TEP_NHO, "utf-8")); } catch { /* chưa có */ }
function ghiNho() {
  try { fs.writeFileSync(TEP_NHO, JSON.stringify(nho, null, 1), "utf-8"); } catch { /* đĩa đầy thì thôi */ }
}

const chuanHoa = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

const khongDau = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/đ/gi, "d").toLowerCase();

/**
 * Từ chung về loại hình — có mặt ở hàng trăm nơi nên không phân biệt được gì.
 * "chợ Bình Tây" thì chữ đáng tin là "bình tây", không phải "chợ".
 */
const TU_CHUNG_NOI = /^(cho|benh|vien|benhvien|truong|hoc|dai|san|bay|cong|vien2|quan|phuong|duong|khu|trung|tam|thuong|mai|sieu|thi|nha|ga|tram|cau|ben|xe|tp|thanh|pho|ho|chi|minh|sai|gon|viet|nam|the|o|tai|cua)$/;

/**
 * Kết quả tra được có đúng là nơi khách hỏi không.
 *
 * Luật: ít nhất một từ ĐẶC TRƯNG của câu hỏi phải xuất hiện trong tên kết quả.
 * Thiếu chốt này thì Nominatim trả về thứ gần đúng nào đó cũng được nhận.
 */
function tenKhop(hoi: string, ketQua: string): boolean {
  const kq = khongDau(ketQua);
  const tu = khongDau(hoi).split(/[^a-z0-9]+/).filter(t => t.length >= 2 && !TU_CHUNG_NOI.test(t));
  if (!tu.length) return true;   // hỏi toàn từ chung ("cái chợ") thì không chặn được gì
  return tu.some(t => kq.includes(t));
}

async function timDiaDiem(ten: string): Promise<DiaDiem | null> {
  const khoa = chuanHoa(ten);
  if (khoa in nho) return nho[khoa];

  const cho = CACH_NHAU - (Date.now() - lanTraCuoi);
  if (cho > 0) await new Promise(r => setTimeout(r, cho));
  lanTraCuoi = Date.now();

  try {
    /**
     * KHOANH VÙNG bằng viewbox, KHÔNG ghép tên thành phố vào câu tra.
     *
     * Ghép vào là hỏng, và hỏng rất khó ngờ: tra "chợ Bình Tây, Thành phố Hồ Chí
     * Minh" trả về năm con ĐƯỜNG — "Đường Vành đai 4 Thành phố Hồ Chí Minh",
     * "Đường vành đai 3 Thành phố Hồ Chí Minh"... vì tên chúng chứa nguyên cụm
     * "Thành phố Hồ Chí Minh" nên khớp chữ tốt hơn cả cái chợ. Bỏ đuôi đó ra thì
     * đúng ngay từ kết quả đầu.
     *
     * Vẫn cần khoanh vùng (nếu không "chợ" ra một nơi nào đó ở tỉnh khác), nên
     * dùng viewbox + bounded — đúng công cụ cho việc này.
     */
    const cauTra = [ten, `${ten} TPHCM`];
    let hop: any = null;
    for (const ct of cauTra) {
      const u = `https://nominatim.openstreetmap.org/search?format=json&limit=5&dedupe=1`
        + `&viewbox=${VUNG_TPHCM}&bounded=1&q=${encodeURIComponent(ct)}`;
      const r = await fetch(u, { headers: { "User-Agent": DANH_TINH } });
      const d = await r.json();
      if (!Array.isArray(d) || !d.length) continue;
      hop = d.find((x: any) => tenKhop(ten, String(x.name || String(x.display_name).split(",")[0])));
      if (hop) break;
      console.warn(`[Bản đồ] "${ct}" ra ${d.length} kết quả nhưng không khớp tên: ${d.map((x: any) => x.name).slice(0, 3).join(" | ")}`);
      await new Promise(r2 => setTimeout(r2, CACH_NHAU));
    }
    const kq: DiaDiem | null = hop
      ? { ten: String(hop.display_name).split(",").slice(0, 3).join(",").trim(), lat: Number(hop.lat), lon: Number(hop.lon) }
      : null;
    /**
     * CHỈ ghi nhớ kết quả TÌM ĐƯỢC.
     *
     * Ghi nhớ cả lần trượt là chôn luôn địa điểm đó: Nominatim chặn nhịp đúng
     * một lượt, thế là "chợ bình tây → null" nằm lại trong file và từ đó về sau
     * hỏi chợ Bình Tây là máy im, không bao giờ tra lại. Bắt được đúng cảnh này
     * lúc thử. Đổi lại: nơi không có thật thì mỗi lần hỏi tốn thêm một lượt tra.
     */
    if (kq) { nho[khoa] = kq; ghiNho(); }
    else console.warn(`[Bản đồ] Không tìm thấy địa điểm: "${ten}"`);
    return kq;
  } catch (e: any) {
    console.warn(`[Bản đồ] Lỗi tra địa điểm "${ten}": ${e?.message?.slice(0, 80)}`);
    return null;   // KHÔNG ghi nhớ khi lỗi mạng — lần sau tra lại
  }
}

/**
 * Đường đi từ dự án tới địa điểm. Trả null khi không tra được, để tầng trên báo
 * cho sales chứ đừng dựng một tấm bản đồ rỗng.
 */
export async function duongDiTu(tenDen: string): Promise<DuongDi | null> {
  const den = await timDiaDiem(tenDen);
  if (!den) return null;
  try {
    const u = `https://router.project-osrm.org/route/v1/driving/`
      + `${TOA_DO_DU_AN.lon},${TOA_DO_DU_AN.lat};${den.lon},${den.lat}`
      + `?overview=full&geometries=geojson`;
    const r: any = await (await fetch(u)).json();
    const t = r?.routes?.[0];
    if (!t) { console.warn(`[Bản đồ] OSRM không ra tuyến tới "${tenDen}"`); return null; }
    return {
      ten: den.ten,
      km: Math.round(t.distance / 100) / 10,
      // GeoJSON đi theo [lon, lat] còn bản đồ vẽ theo [lat, lon] — đảo ngay tại
      // đây, một lần, để phía vẽ khỏi phải nhớ.
      diem: t.geometry.coordinates.map((c: number[]) => [c[1], c[0]] as [number, number]),
      tuDauDen: { tu: [TOA_DO_DU_AN.lat, TOA_DO_DU_AN.lon], den: [den.lat, den.lon] },
    };
  } catch (e: any) {
    console.warn(`[Bản đồ] Lỗi tính đường tới "${tenDen}": ${e?.message?.slice(0, 80)}`);
    return null;
  }
}

export { TEN_DU_AN, TOA_DO_DU_AN };
