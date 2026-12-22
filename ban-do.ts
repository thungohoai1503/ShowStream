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
import { duAn, tepDuAn } from "./du-an.ts";

/**
 * Toạ độ dự án GHIM CỨNG trong cấu hình dự án, không bao giờ đi tra theo tên.
 *
 * Tra "Ny'ah Phú Định" trên Nominatim ra một ông tên Đinh Văn Phu ở Tây Ninh,
 * cách đây 90 km. Dự án mới, chưa có trên bản đồ mở — mà sai điểm xuất phát thì
 * mọi quãng đường sau đó đều sai, lại sai một cách êm ru không ai phát hiện.
 * Toạ độ Ny'ah trong du-an/nyah-phu-dinh/du-an.json lấy từ chính trang Google
 * Maps của dự án (phần !3d!4d trong link chủ dự án gửi). Điểm đoán ban đầu lệch
 * 493 m.
 *
 * Dự án CHƯA CÓ toạ độ (toaDo: null) thì TẮT HẲN thẻ bản đồ, không đoán: một
 * tấm bản đồ đo từ sai điểm xuất phát còn hại hơn không có bản đồ.
 *
 * `let` chứ không `const`: chuyển dự án là đổi — xem datDuAnBanDo. Xuất ra
 * bằng `export { … }` nên bên nhập đọc được giá trị MỚI (liên kết sống của ES).
 */
let TOA_DO_DU_AN: { lat: number; lon: number } = { lat: 0, lon: 0 };
let CO_TOA_DO = false;
let TEN_DU_AN = "";

/**
 * Nominatim yêu cầu khai báo danh tính và tối đa 1 lượt/giây.
 *
 * Tên CHUNG, không kèm email: mỗi câu hỏi đường của khách đều gửi dòng này ra
 * ngoài, và bộ cài còn được chia cho máy khác. Dùng chung cho mọi dự án.
 * Đổi ngày 22/12/2026 theo yêu cầu chủ dự án.
 */
const DANH_TINH = "ShowStream/1.0 (showroom kiosk)";
const CACH_NHAU = 1200;
let lanTraCuoi = 0;

/** Khung bao TP.HCM (trái,trên,phải,dưới) — chỉ tìm trong phạm vi này. */
const VUNG_TPHCM = "106.20,11.35,107.25,10.25";

/** Mỗi dự án một sổ nhớ: cùng câu "chợ gần nhất" ở hai dự án là hai cái chợ. */
const TEP_NHO = () => tepDuAn("ban-do-cache.json");

interface DiaDiem { ten: string; lat: number; lon: number }
export interface DuongDi {
  /** Tuyến chạy TỪ nơi kia VỀ dự án, không phải chiều ngược lại */
  nguoc?: boolean;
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
function ghiNho() {
  try { fs.writeFileSync(TEP_NHO(), JSON.stringify(nho, null, 1), "utf-8"); } catch { /* đĩa đầy thì thôi */ }
}

const chuanHoa = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Bỏ dấu để so tên. NFD không tách được CHỮ GHÉP, nên phải gỡ tay trước.
 *
 * Bắt được thật: hỏi "Aeon Bình Tân" mà bản đồ ghi "ÆON MALL Bình Tân" — chữ Æ
 * qua NFD vẫn là Æ, nên không khớp chữ nào, và máy báo "không tìm thấy địa điểm"
 * cho một cái mall nằm cách dự án 4,6 km mà kho tuyến đã đo sẵn.
 */
const CHU_GHEP: [RegExp, string][] = [[/æ/gi, "ae"], [/œ/gi, "oe"], [/ø/gi, "o"], [/ß/g, "ss"]];

const khongDau = (s: string) => CHU_GHEP.reduce((t, [r, v]) => t.replace(r, v), s)
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/đ/gi, "d").toLowerCase();

/**
 * Từ chung về loại hình — có mặt ở hàng trăm nơi nên không phân biệt được gì.
 * "chợ Bình Tây" thì chữ đáng tin là "bình tây", không phải "chợ".
 *
 * Có cả chữ chỉ loại NHÀ Ở (chung cư, toà, cao ốc, căn hộ, đô thị): khách gọi
 * "chung cư Akari" trong khi bản đồ ghi "Khu đô thị Akari City" — đòi đủ ba
 * chữ thì trượt, mà chữ thật sự phân biệt chỉ có mỗi "akari".
 */
const TU_CHUNG_NOI = /^(cho|benh|vien|benhvien|truong|hoc|dai|san|bay|cong|vien2|quan|phuong|duong|khu|trung|tam|thuong|mai|sieu|thi|nha|ga|tram|cau|ben|xe|tp|thanh|pho|ho|chi|minh|sai|gon|viet|nam|the|o|tai|cua|chung|cu|toa|cao|oc|can|do|thi|kdt|lo)$/;

/**
 * Tên thành phố và nước — người nói thêm vào cho rõ, bản đồ thì không ghi.
 *
 * "tp", "thanh", "pho", "ho", "chi", "minh", "sai", "gon" đã có trong
 * TU_CHUNG_NOI nhưng chỗ đó chỉ cắt ở ĐẦU câu; mấy chữ này thường nằm ở CUỐI.
 */
const TEN_THANH_PHO = new Set([
  "hcm", "tphcm", "hcmc", "sg", "saigon", "vn",
  "tp", "thanh", "pho", "ho", "chi", "minh", "sai", "gon", "viet", "nam",
]);

/**
 * Kết quả tra được có đúng là nơi khách hỏi không.
 *
 * Luật: các từ đặc trưng của câu hỏi phải nằm trong tên kết quả ĐÚNG THỨ TỰ VÀ
 * LIỀN NHAU, mỗi từ trọn vẹn.
 *
 * Nới ra chỗ nào cũng lọt, đã thử đủ ba mức:
 *  - "một từ khớp là được" + so chuỗi con: hỏi "Bình Châu" (bãi biển Vũng Tàu,
 *    ngoài vùng tra) nhận "Bệnh viện An Bình" cách 7,9 km, chung mỗi chữ "bình".
 *  - "mọi từ đều phải có", không cần thứ tự: vẫn nhận "Nhà Thờ Châu Bình"
 *    cách 24,9 km — đủ cả hai chữ, chỉ là đảo ngược.
 * Cả hai lần khách đều nhận một quãng đường trông rất hợp lý dẫn tới nơi khác.
 *
 * Chặt thế này thì có chỗ tra không ra, nhưng KHÔNG RA còn chữa được — sales
 * nói "để em xem lại" — chứ đưa nhầm một nhà thờ thì không ai biết mà sửa.
 */
/**
 * Những từ ĐÁNG TIN trong câu hỏi — bỏ chữ chỉ loại, giữ tên riêng.
 *
 * Chỉ bỏ những chữ chỉ loại nằm Ở ĐẦU, không bỏ chữ nằm giữa tên. Tiếng Việt
 * đặt chữ chỉ loại lên trước ("chung cư Akari", "bệnh viện Chợ Rẫy"), nên chữ
 * chung mà đứng sau một tên riêng thì chính nó cũng là tên riêng.
 *
 * Bắt được bằng hai ca cãi nhau:
 *  - "chung cư Akari": lọc hết chữ chung thì còn "akari", khớp đúng "Khu đô thị
 *    Akari City". Lọc thiếu thì đòi đủ ba chữ, tra ra trống.
 *  - "Lê Thành": chữ "thành" nằm trong danh sách từ chung (vì "Thành phố"), bỏ
 *    đi thì còn mỗi "lê" và khớp luôn "Trường THCS Lê Tấn Bê". Mà "thành" ở đây
 *    đứng SAU "lê", tức là một phần của tên.
 *
 * CHỮ SỐ luôn giữ, kể cả một ký tự: số là thứ phân biệt mạnh nhất trong tên
 * chung cư — bỏ chữ "3" đi thì "Res 3" khớp luôn "Cao ốc RES 11".
 */
/**
 * Đuôi hỏi "gần nhất" không phải tên nơi chốn — cắt trước khi tách từ.
 *
 * Phải cắt riêng chứ không nhét vào danh sách từ chung: danh sách đó chỉ dọn
 * phần ĐẦU, nên hai chữ này nằm ở đuôi thì không ai dọn. Để sót là "phòng khám
 * gần nhất" bị coi như đi tìm một chỗ TÊN LÀ "gần nhất", tra ra trống.
 */
const DUOI_GAN_NHAT = /\s*(gần (nhất|đây nhất)|quanh đây|ở đâu)\s*$/i;

function tuDangTin(cau: string): string[] {
  const het = khongDau(cau.replace(DUOI_GAN_NHAT, "")).split(/[^a-z0-9]+/)
    .filter(t => t.length >= 2 || /[0-9]/.test(t));
  /** Bỏ chữ loại ở ĐẦU: hết thảy, hoặc đúng một chữ. */
  const boDauChu = (ds: string[], motChu = false) => {
    let i = 0;
    if (motChu) { if (ds.length && TU_CHUNG_NOI.test(ds[0])) i = 1; }
    else while (i < ds.length && TU_CHUNG_NOI.test(ds[i])) i++;
    return ds.slice(i);
  };
  /**
   * LẦN MỘT, lọc chặt: bỏ TÊN THÀNH PHỐ ở bất kỳ đâu trong câu, rồi bỏ mọi chữ
   * loại ở đầu.
   *
   * Người nói hay thêm tên thành phố cho rõ: "đại học Bách Khoa HCM". Nhưng bản
   * đồ trả về "Đại học Bách Khoa, Lý Thường Kiệt, Khu phố 4" — không có chữ HCM
   * nào. Luật khớp tên đòi ĐỦ CHỮ, nên dư một chữ thành phố là trượt sạch, và
   * máy trả lời "chưa đo được quãng đường". Đo được đúng vậy: "đại học bách
   * khoa" ra 8,9 km, thêm chữ "hcm" vào thì không ra gì.
   *
   * Chỉ bỏ ở bước SO TÊN. Câu gửi đi tra vẫn giữ nguyên chữ thành phố, vì nó
   * giúp Nominatim tìm đúng vùng.
   *
   * Toàn chữ chung ("cái chợ", "trường học") thì không còn gì để so — trả rỗng,
   * bên gọi tự hiểu là hỏi theo loại.
   */
  const chat = boDauChu(het.filter(t => !TEN_THANH_PHO.has(t)));
  if (chat.length) return chat;
  /**
   * ĐƯỜNG LUI khi lọc sạch quá tay.
   *
   * Hai bộ lọc cộng lại nuốt trọn một cái tên có thật: "chợ Bến Thành" thì
   * "bến" nằm trong danh sách từ chung (vì "bến xe") còn "thành" nằm trong
   * danh sách tên thành phố — xoá xong chẳng còn chữ nào. Mà "không còn chữ
   * nào" lại mang nghĩa KHÁCH HỎI THEO LOẠI, nên máy đưa luôn chợ gần nhất:
   * hỏi chợ Bến Thành, chiếu Chợ Phú Định cách 0,3 km. Bắt được ngày 9/11/2026.
   *
   * Lần hai thì nới cả hai tay: giữ chữ thành phố, và chỉ bỏ ĐÚNG MỘT chữ loại
   * ở đầu. "chợ bến thành" còn lại "bến thành" — đủ để tra ra đúng chỗ.
   *
   * Hỏi trống trơn ("chợ", "bệnh viện") vẫn trả rỗng: bỏ một chữ loại của một
   * câu chỉ có một chữ thì vẫn không còn gì.
   */
  return boDauChu(het, true);
}

/** Các từ của câu hỏi có nằm trong tên, ĐÚNG THỨ TỰ (cho phép chữ chen giữa). */
function theoThuTu(tu: string[], tuKq: string[]): boolean {
  let i = 0;
  for (const t of tuKq) if (t === tu[i] && ++i === tu.length) return true;
  return !tu.length;
}

/**
 * MỌI TÊN của một chỗ, để so với tên khách gọi.
 *
 * Khách gọi tên quen, bản đồ ghi tên khai sinh. Hỏi "hầm Thủ Thiêm" thì
 * Nominatim trả về đúng cái hầm đó nhưng tên chính là "Hầm vượt Sông Sài Gòn"
 * — luật khớp tên gạt sạch năm kết quả, và máy nói "chưa đo được quãng đường"
 * cho một nơi nó vừa tìm thấy. Bắt được ngày 9/11/2026 ngay trước mặt khách.
 *
 * Tên quen nằm trong namedetails: chỗ đó có alt_name = "Hầm Thủ Thiêm". Nên so
 * với TẤT CẢ các tên (tên chính, tên tiếng Việt, tên khác, tên cũ, tên tắt)
 * chứ không chỉ tên chính. Khớp một tên nào cũng được tính.
 *
 * Vẫn an toàn: luật khớp tên không đổi, chỉ có nhiều tên hơn để so. Tên tiếng
 * Trung hay tiếng Anh thì chẳng bao giờ khớp câu tiếng Việt, cho vào vô hại.
 */
function moiTen(kq: any): string[] {
  const ds = [kq.name, String(kq.display_name || "").split(",")[0],
              ...Object.values(kq.namedetails || {})];
  return [...new Set(ds.map(x => String(x || "").trim()).filter(Boolean))];
}

function tenKhop(hoi: string, ketQua: string): boolean {
  const tu = tuDangTin(hoi);
  if (!tu.length) return true;   // hỏi toàn từ chung ("cái chợ") thì không chặn được gì
  /**
   * Cho phép chữ CHEN GIỮA, miễn đúng thứ tự.
   *
   * Đòi liền nhau thì chặt quá: "Aeon Tân Phú" trượt "Aeon Mall Tân Phú
   * Celadon" chỉ vì chữ "Mall". Mà thứ tự vẫn phải giữ — đó mới là chốt chặn
   * "Bình Châu" khớp "Châu Bình", ca sai nguy hiểm nhất bắt được.
   */
  return theoThuTu(tu, khongDau(ketQua).split(/[^a-z0-9]+/).filter(Boolean));
}

/** Khoảng cách đường chim bay tới dự án, km — để chọn kết quả gần nhất. */
function xaDuAn(lat: number, lon: number): number {
  const R = 6371, rad = (d: number) => d * Math.PI / 180;
  const a = Math.sin(rad(lat - TOA_DO_DU_AN.lat) / 2) ** 2
    + Math.cos(rad(TOA_DO_DU_AN.lat)) * Math.cos(rad(lat))
    * Math.sin(rad(lon - TOA_DO_DU_AN.lon) / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

/**
 * Tuyến đường ĐO SẴN, nằm trong tuyen-san.json (npm run tao:tuyen-san).
 *
 * Vì sao cần, dù đã có sẵn danh sách tiện ích: danh sách kia chỉ có TOẠ ĐỘ và
 * số ki lô mét, còn hình dạng tuyến thì vẫn phải hỏi OSRM mỗi lần. Mạng showroom
 * chập một cái là khách đang ngồi trước mặt mà màn hình trắng.
 *
 * Có kho này thì những câu hay hỏi nhất — chợ, trường, bệnh viện, mấy chung cư
 * quanh đây — vẽ được ngay, không chờ mạng, và không bao giờ ra kết quả khác.
 *
 * Khoá là câu hỏi đã chuẩn hoá. Chính script tạo kho phải BỎ QUA kho, không thì
 * nó đọc lại cái nó vừa ghi.
 */
interface TuyenSan { ten: string; km: number; diem: [number, number][]; den: [number, number] }
const BO_QUA_TUYEN_SAN = process.env.BO_QUA_TUYEN_SAN === "1";
let tuyenSan: Record<string, TuyenSan> = {};

/**
 * Danh sách tiện ích quanh dự án, lấy sẵn về máy (npm run tao:tien-ich).
 *
 * Tra ở đây TRƯỚC khi hỏi mạng, ba cái lợi:
 *  - Nhanh: không chờ mạng giữa lúc khách ngồi trước mặt.
 *  - Đúng: chỉ có những chỗ quanh dự án, không thể ra một nơi ở tỉnh khác như
 *    lần "chợ Bình Tây" ra "Đường Vành đai 4".
 *  - Trả lời được câu HỎI THEO LOẠI ("gần đây có trường nào không") — tra theo
 *    tên thì chịu, vì khách không nêu tên.
 * Không có file thì vẫn chạy, chỉ là mất ba cái lợi trên.
 */
interface TienIch { ten: string; loai: string; lat: number; lon: number; xa: number }
let quanhDay: TienIch[] = [];

/**
 * NẠP LẠI mọi thứ của bản đồ theo dự án đang chạy: toạ độ, tên, sổ nhớ, tuyến
 * đo sẵn, tiện ích quanh dự án, và cách khách gọi tên dự án.
 *
 * Gọi lúc khởi động và MỖI LẦN chuyển dự án. Thiếu bước này thì chuyển sang
 * CAG mà bản đồ vẫn đo từ Phú Định, vẫn tra trong 200 tiện ích quanh Phú Định.
 */
export function datDuAnBanDo(): void {
  const d = duAn();
  TEN_DU_AN = d.ten;
  CO_TOA_DO = Array.isArray(d.toaDo) && d.toaDo.length === 2;
  TOA_DO_DU_AN = CO_TOA_DO ? { lat: d.toaDo![0], lon: d.toaDo![1] } : { lat: 0, lon: 0 };
  NOI_VE_DU_AN = dungNoiVeDuAn(d.goiTen);

  nho = {};
  try { nho = JSON.parse(fs.readFileSync(TEP_NHO(), "utf-8")); } catch { /* chưa có */ }

  tuyenSan = {};
  if (!BO_QUA_TUYEN_SAN && CO_TOA_DO) {
    try {
      tuyenSan = JSON.parse(fs.readFileSync(tepDuAn("tuyen-san.json"), "utf-8"))?.ds || {};
      const so = Object.keys(tuyenSan).length;
      if (so) console.log(`[Bản đồ] ${so} câu hỏi đã có tuyến đo sẵn — vẽ ngay, khỏi chờ mạng`);
    } catch { /* chưa chạy tao:tuyen-san cho dự án này */ }
  }

  quanhDay = [];
  if (CO_TOA_DO) {
    try {
      const j = JSON.parse(fs.readFileSync(tepDuAn("tien-ich-quanh-du-an.json"), "utf-8"));
      quanhDay = Array.isArray(j?.ds) ? j.ds : [];
      if (quanhDay.length) console.log(`[Bản đồ] ${quanhDay.length} tiện ích quanh dự án có sẵn — tra tại chỗ, khỏi hỏi mạng`);
    } catch { /* chưa chạy tao:tien-ich cho dự án này */ }
  } else {
    console.log(`[Bản đồ] ${d.ten} chưa có toạ độ — tắt thẻ bản đồ cho dự án này`);
  }
}

/** Dự án đang chạy có bản đồ không (có toạ độ chưa). */
export function coBanDo(): boolean { return CO_TOA_DO; }

/**
 * Nhãn loại có mâu thuẫn với chính cái tên không — TIN TÊN HƠN TIN NHÃN.
 *
 * Dữ liệu bản đồ mở do người dùng đóng góp nên có chỗ gắn nhãn sai, và sai ngay
 * chỗ đau: "Nhà Thuốc Tây Quàng Hòa" bị ghi là BỆNH VIỆN, lại gần nhất, nên hỏi
 * "gần đây có bệnh viện không" là máy chỉ vào một tiệm thuốc cách 2,6 km trong
 * khi bệnh viện thật (Triều An) cách 4,5 km. Tên nó đã tự khai là nhà thuốc.
 *
 * Chỉ dùng cho câu hỏi THEO LOẠI. Khách gọi đích danh tên thì vẫn đưa đúng chỗ
 * đó, dù nhãn có sai — họ hỏi tên chứ không hỏi loại.
 */
function nhanSai(x: TienIch): boolean {
  // So TRỌN TỪ, không so chuỗi con: "Royal SCHOol" có chữ "cho" nằm lọt bên
  // trong nên từng bị coi là tự khai mình là CHỢ, và bị loại khỏi câu hỏi
  // "trường gần nhất". Cùng một cái bẫy đã làm hỏng chỗ tra theo tên.
  const tuTen = khongDau(x.ten).split(/[^a-z0-9]+/).filter(Boolean);
  const cuaNo = khongDau(x.loai);
  const tenNoi = (l: string) => {
    const tuL = khongDau(l).split(" ").filter(Boolean);
    return tuTen.some((_, i) => tuL.every((t, j) => tuTen[i + j] === t));
  };
  return [...new Set(quanhDay.map(y => y.loai))]
    .some(l => khongDau(l) !== cuaNo && tenNoi(l));
}

/** Tra trong danh sách tại chỗ. Trả về mục gần nhất khớp tên hoặc khớp LOẠI. */
function timQuanhDay(ten: string): DiaDiem | null {
  if (!quanhDay.length) return null;
  const q = khongDau(ten);
  const tu = tuDangTin(ten);

  /**
   * LOẠI mà câu hỏi nhắc tới, lấy nhãn DÀI NHẤT khớp được.
   *
   * Dài nhất vì tên loại lồng nhau: "bệnh viện Chợ Rẫy" chứa cả "bệnh viện" lẫn
   * "chợ", mà loại đúng là bệnh viện.
   */
  const nhan = [...new Set(quanhDay.map(x => x.loai))]
    .filter(l => q.includes(khongDau(l)))
    .sort((a, b) => b.length - a.length)[0];

  /**
   * Có nhắc loại thì CHỈ xét trong loại đó.
   *
   * Thiếu chốt này thì từ loại bị vứt đi cùng với mấy từ chung, và chỉ còn mấy
   * từ riêng để so: "Chợ Bình Tây" còn ["binh","tay"] → khớp luôn "Nhà thờ Tin
   * Lành Bình Tây" vì nhà thờ đó gần hơn. Bắt được đúng cảnh đó khi thử.
   */
  const trongLoai = nhan
    ? quanhDay.filter(x => x.loai === nhan && !nhanSai(x))
    : quanhDay;

  /**
   * Chữ của CHÍNH TÊN LOẠI không phải tên riêng — bỏ ra khỏi danh sách từ đặc
   * trưng trước khi so tên.
   *
   * Thiếu bước này thì câu hỏi trống trơn vẫn bị coi là có tên riêng: hỏi "phòng
   * gym" máy đi tìm một chỗ tên là "phòng gym", không có, bèn hỏi Nominatim và
   * trả về một phòng tập cách 29 km ở Khu công nghệ cao. Bỏ ra thì không còn từ
   * riêng nào, rơi đúng vào nhánh "đưa chỗ gần nhất của loại đó".
   */
  const tuRieng = nhan
    ? tu.filter(t => !khongDau(nhan).split(" ").includes(t))
    : tu;

  /**
   * Khớp TÊN: mọi từ đặc trưng của câu hỏi phải là MỘT TỪ TRỌN VẸN trong tên.
   *
   * Trọn từ chứ không phải chuỗi con, vì chuỗi con khớp bừa: bỏ nhóm nơi thờ tự
   * ra khỏi danh sách rồi, hỏi "chùa" lại ra "Phòng CHUẨN Trị Y Học Cổ Truyền" —
   * chữ "chua" nằm lọt trong "chuan". Tiếng Việt bỏ dấu thì chuyện này xảy ra
   * liên tục, nên so theo từ là bắt buộc.
   *
   * Danh sách đã xếp theo quãng đường bộ nên mục đầu tiên khớp là mục gần nhất.
   */
  const coTronTu = (ten: string, t: string) => khongDau(ten).split(" ").includes(t);

  /**
   * TOÀN SỐ thì KHÔNG phải tên riêng — để Nominatim tra.
   *
   * "quận 1" bỏ chữ chung đi còn mỗi ["1"], mà chữ số 1 là một từ trọn vẹn
   * trong tên hàng chục tiện ích quanh đây, nên nó khớp ngay cái gần nhất:
   * khách hỏi "từ quận 1 đến dự án bao xa" mà bản đồ vẽ tuyến tới "Trường Tiểu
   * học An Lạc 1" cách 3,5 km. Chủ dự án bắt được ngày 13/11/2026.
   *
   * Số vẫn giữ khi đi KÈM chữ ("An Lạc 1" khác "An Lạc 2") — chỉ chặn trường
   * hợp chẳng còn chữ nào để nhận mặt.
   */
  if (tuRieng.length && !tuRieng.some(t => /[a-z]/.test(t))) return null;

  if (tuRieng.length) {
    const theoTen = trongLoai.find(x => tuRieng.every(t => coTronTu(x.ten, t)));
    if (theoTen) return { ten: `${theoTen.ten} (${theoTen.loai})`, lat: theoTen.lat, lon: theoTen.lon };
    // Có tên riêng mà trong vùng không có → để Nominatim tra, đừng đưa bừa một
    // chỗ cùng loại: khách hỏi Chợ Rẫy thì không thể đưa bệnh viện khác.
    return null;
  }

  /** Không có từ riêng nào → khách hỏi theo LOẠI: đưa chỗ gần nhất của loại đó. */
  if (nhan && trongLoai.length) {
    const g = trongLoai[0];
    return { ten: `${g.ten} (${g.loai} gần nhất)`, lat: g.lat, lon: g.lon };
  }
  return null;
}

/**
 * Địa điểm GHIM TAY — nơi có thật mà Nominatim không chịu trả ra.
 *
 * Landmark 81 là ca mẫu: OSM CÓ nó, nhưng tên đầy đủ là "Vinhomes Central Park
 * - Toà nhà Landmark 81", nên tra "Landmark 81" thì Nominatim xếp "PetroVietnam
 * Landmark" (một chung cư khác, cách 20 km) lên trước. Tra gì ra nấy đều không
 * sửa được từ phía mình, chỉ ghim được.
 *
 * Toạ độ lấy từ chính OSM (hỏi Overpass quanh Vinhomes Central Park), không gõ
 * theo trí nhớ. Chỗ nào khách hay hỏi mà tra không ra thì thêm vào đây.
 */
const GHIM_TAY: { tu: string; ten: string; lat: number; lon: number }[] = [
  { tu: "landmark 81", ten: "Landmark 81", lat: 10.795827, lon: 106.7225902 },
  // Khu đô thị không có ranh giới trong OSM, chỉ có mấy toà lẻ. Tra thẳng tên
  // thì ra "Ấp Phú Mỹ Hưng" ở Củ Chi, cách 58,7 km — trùng tên, khác hẳn chỗ.
  // Toạ độ lấy từ Phú Mỹ Hưng Tower, nằm giữa khu, trên Nguyễn Văn Linh.
  { tu: "phu my hung", ten: "Phú Mỹ Hưng (Quận 7)", lat: 10.72919, lon: 106.71955 },
];

/** Câu hỏi có nhắc tới một địa điểm ghim tay không (so trọn từ, đúng thứ tự). */
function timGhimTay(hoi: string): DiaDiem | null {
  const tuHoi = khongDau(hoi).split(/[^a-z0-9]+/).filter(Boolean);
  for (const g of GHIM_TAY) {
    const tu = g.tu.split(" ");
    if (tuHoi.some((_, i) => tu.every((t, j) => tuHoi[i + j] === t))) {
      return { ten: g.ten, lat: g.lat, lon: g.lon };
    }
  }
  return null;
}

/**
 * Số nhà kiểu Việt Nam ở đầu một địa chỉ: 101, 101/50A6, 1646A, 15B/3...
 */
const SO_NHA = /^\d+[\d/A-Za-z-]*\s+/;

/**
 * Tra một ĐỊA CHỈ: bỏ số nhà, chỉ tìm con đường.
 *
 * Nominatim không có số nhà trong hẻm Việt Nam — "101/50A6 Tân Hóa, Phường 14
 * Q6" trả về trống, mà "101 Tân Hóa, Quận 6" cũng trống. Chỉ tên đường mới ra.
 * Đổi lại con số chỉ đúng tới mức CON ĐƯỜNG, lệch vài trăm mét; với câu hỏi
 * "nhà tôi tới đây bao xa" thì thế là đủ, mà cũng là tất cả những gì bản đồ mở
 * có — hơn hẳn việc im lặng.
 *
 * Dùng lối tra THEO CẤU TRÚC (street= riêng, city= riêng): nhét cả chuỗi vào
 * q= thì "Tân Hóa, Quận 6" ra BƯU ĐIỆN TÂN HOÀ ĐÔNG, còn tách ra thì đúng
 * đường Tân Hóa.
 */
async function traDiaChi(diaChi: string): Promise<DiaDiem | null> {
  const dau = diaChi.split(",")[0].trim();
  if (!SO_NHA.test(dau)) return null;              // không có số nhà thì không phải địa chỉ
  const duong = dau.replace(SO_NHA, "").trim();
  if (duong.length < 3) return null;

  const u = `https://nominatim.openstreetmap.org/search?format=json&limit=5&dedupe=1`
    + `&countrycodes=vn&street=${encodeURIComponent(duong)}`
    + `&city=${encodeURIComponent("Thành phố Hồ Chí Minh")}`;
  try {
    const d = await (await fetch(u, { headers: { "User-Agent": DANH_TINH } })).json();
    if (!Array.isArray(d) || !d.length) return null;
    const x = d
      .filter((y: any) => tenKhop(duong, String(y.name || String(y.display_name).split(",")[0])))
      .sort((a: any, b: any) =>
        xaDuAn(Number(a.lat), Number(a.lon)) - xaDuAn(Number(b.lat), Number(b.lon)))[0];
    if (!x) return null;
    console.log(`[Bản đồ] địa chỉ "${diaChi}" → đường ${duong} (chỉ tới mức con đường)`);
    /**
     * Tên KHÔNG được chứa dấu phẩy trong ngoặc: màn bản đồ cắt tên ở phẩy đầu
     * tiên để lấy phần gọn, nên "Tân Hóa (Khu phố 1, Phường Phú Lâm)" lên tiêu
     * đề thành "Tân Hóa (Khu phố 1" — cụt ngang, hở một dấu ngoặc.
     */
    const phan = String(x.display_name).split(",").map(t => t.trim());
    const phuong = phan.find(t => /^(Phường|Xã|Thị trấn|Quận|Huyện)/i.test(t));
    return { ten: phuong ? `${duong} (${phuong})` : duong,
             lat: Number(x.lat), lon: Number(x.lon) };
  } catch { return null; }
}

async function timDiaDiem(ten: string): Promise<DiaDiem | null> {
  const khoa = chuanHoa(ten);
  if (khoa in nho) return nho[khoa];

  const ghim = timGhimTay(ten);
  if (ghim) {
    console.log(`[Bản đồ] "${ten}" → ${ghim.ten} (toạ độ ghim tay)`);
    return ghim;
  }

  const gan = timQuanhDay(ten);
  if (gan) {
    console.log(`[Bản đồ] "${ten}" → ${gan.ten} (lấy từ danh sách quanh dự án)`);
    nho[khoa] = gan;
    ghiNho();
    return gan;
  }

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
    /**
     * Lượt tra thứ hai: BỎ HẾT chữ chỉ loại, chỉ giữ chữ riêng.
     *
     * Nominatim khớp theo cụm nên chữ thừa làm hỏng cả câu tra: "chung cư
     * Akari" trả về TRỐNG, trong khi mỗi chữ "Akari" ra đúng "Khu đô thị Akari
     * City". Khách thì gọi theo cách họ quen, không theo cách bản đồ ghi.
     */
    const rutGon = ten.split(/\s+/).filter(t => !TU_CHUNG_NOI.test(khongDau(t))).join(" ");
    /**
     * BỎ TÊN THÀNH PHỐ và hỏi cái đó TRƯỚC.
     *
     * Chữ thành phố không giúp gì — cuộc tra đã khoanh sẵn trong viewbox TPHCM
     * rồi — mà lại lái Nominatim đi chỗ khác. Đo thật: "đại học bách khoa" ra
     * cơ sở Lý Thường Kiệt cách 8,9 km; thêm "hcm" vào thì ra cơ sở Dĩ An cách
     * 31,6 km, vì tên cơ sở đó chứa nguyên cụm "Đại học Quốc gia Thành phố Hồ
     * Chí Minh" nên khớp chữ tốt hơn.
     *
     * Hỏi 31,6 km cho một nơi cách 8,9 km là kiểu sai nguy nhất: con số trông
     * rất hợp lý, khách không có cách nào biết là nhầm cơ sở.
     */
    // Gỡ dấu chấm trước khi so: người ta viết "TP.HCM" liền một cục, mà danh
    // sách thành phố thì ghi từng chữ rời. Không gỡ thì chữ đó lọt qua.
    const laTenTP = (t: string) => TEN_THANH_PHO.has(khongDau(t).replace(/[^a-z0-9]/g, ""));
    const khongTP = ten.split(/\s+/).filter(t => !laTenTP(t)).join(" ").trim();
    const cauTra = [
      ...(khongTP && khongTP !== ten ? [khongTP] : []),
      ten,
      ...(rutGon && rutGon !== ten && rutGon !== khongTP ? [rutGon] : []),
      `${ten} TPHCM`,
    ];
    let hop: any = null;
    for (const ct of cauTra) {
      // namedetails=1: xin về MỌI TÊN của chỗ đó, không chỉ tên chính — xem moiTen()
      const u = `https://nominatim.openstreetmap.org/search?format=json&namedetails=1&limit=5&dedupe=1`
        + `&viewbox=${VUNG_TPHCM}&bounded=1&q=${encodeURIComponent(ct)}`;
      const r = await fetch(u, { headers: { "User-Agent": DANH_TINH } });
      const d = await r.json();
      if (!Array.isArray(d) || !d.length) continue;
      /**
       * Lấy chỗ GẦN DỰ ÁN NHẤT trong số kết quả hợp lệ, không lấy chỗ đứng đầu.
       *
       * Nominatim xếp theo độ quan trọng của chính nó, mà cái đó không liên
       * quan gì tới khách đang ngồi đây: hỏi "Lê Thành" nó trả về năm chung cư
       * Lê Thành khắp thành phố, chọn bừa cái đầu là ra chỗ cách 6 km trong
       * khi có một cái cách 0,5 km. Khách hỏi thì đang nghĩ tới chỗ gần.
       */
      hop = d
        .filter((x: any) => moiTen(x).some(t => tenKhop(ten, t)))
        .sort((a: any, b: any) =>
          xaDuAn(Number(a.lat), Number(a.lon)) - xaDuAn(Number(b.lat), Number(b.lon)))[0] || null;
      if (hop) break;
      console.warn(`[Bản đồ] "${ct}" ra ${d.length} kết quả nhưng không khớp tên: ${d.map((x: any) => x.name).slice(0, 3).join(" | ")}`);
      await new Promise(r2 => setTimeout(r2, CACH_NHAU));
    }
    // Hết cách tra theo TÊN thì thử coi nó là một ĐỊA CHỈ
    if (!hop) {
      const theoDiaChi = await traDiaChi(ten);
      if (theoDiaChi) { nho[khoa] = theoDiaChi; ghiNho(); return theoDiaChi; }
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
/**
 * @param nguoc Khách hỏi NGƯỢC CHIỀU: từ chỗ họ VỀ dự án, chứ không phải từ dự
 *   án đi ra. Quãng đường gần như nhau, nhưng điểm xanh/điểm đỏ và dòng tiêu đề
 *   phải đảo, không thì bản đồ nói ngược hẳn ý khách vừa hỏi.
 */
export async function duongDiTu(tenDen: string, nguoc = false): Promise<DuongDi | null> {
  // Chưa có toạ độ dự án thì không đo: đo từ (0, 0) là ra tuyến giữa biển
  if (!CO_TOA_DO) return null;
  const san = tuyenSan[chuanHoa(tenDen)];
  if (san) {
    console.log(`[Bản đồ] "${tenDen}" → ${san.ten} · ${san.km} km (tuyến đo sẵn)`);
    const duAn: [number, number] = [TOA_DO_DU_AN.lat, TOA_DO_DU_AN.lon];
    return {
      ten: san.ten,
      km: san.km,
      // Đi ngược thì đảo luôn thứ tự điểm: màn bản đồ vẽ theo đúng mảng này, để
      // xuôi thì tuyến chạy từ dự án ra trong khi hai đầu đã đảo.
      diem: nguoc ? [...san.diem].reverse() : san.diem,
      tuDauDen: nguoc ? { tu: san.den, den: duAn } : { tu: duAn, den: san.den },
      nguoc,
    };
  }

  const den = await timDiaDiem(tenDen);
  if (!den) return null;
  try {
    const duAn = `${TOA_DO_DU_AN.lon},${TOA_DO_DU_AN.lat}`;
    const kia = `${den.lon},${den.lat}`;
    const u = `https://router.project-osrm.org/route/v1/driving/`
      + (nguoc ? `${kia};${duAn}` : `${duAn};${kia}`)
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
      tuDauDen: nguoc
        ? { tu: [den.lat, den.lon], den: [TOA_DO_DU_AN.lat, TOA_DO_DU_AN.lon] }
        : { tu: [TOA_DO_DU_AN.lat, TOA_DO_DU_AN.lon], den: [den.lat, den.lon] },
      nguoc,
    };
  } catch (e: any) {
    console.warn(`[Bản đồ] Lỗi tính đường tới "${tenDen}": ${e?.message?.slice(0, 80)}`);
    return null;
  }
}

/**
 * HỎI DỰ ÁN Ở ĐÂU — câu xin xem VỊ TRÍ, không phải xin đo đường.
 *
 * Chủ dự án chốt ngày 13/11/2026: hỏi dự án ở đâu thì mở bản đồ lên chỉ luôn,
 * đừng để sales phải tả bằng miệng.
 *
 * Dò bằng luật chữ, như mọi thẻ khác, và tầng trên chỉ gọi tới đây KHI KHÔNG
 * tra ra nơi chốn nào trong câu — "chỉ đường từ dự án tới chợ Bến Thành" là câu
 * đo đường, tuyến đường mới là thứ khách cần chứ không phải một cái ghim.
 */
/**
 * Câu có nói về DỰ ÁN không: "dự án", "khu này", "bên em" — cộng các cách gọi
 * TÊN của dự án đang chạy ("Ny'ah", "CAG"), lấy từ goiTen trong cấu hình.
 * Trước đây "ny'?ah|nyah" viết cứng ở đây, nên hỏi "CAG ở đâu" không ra gì.
 */
const NOI_VE_CHUNG = String.raw`d[ựu]\s*án|khu n[àa]y|ch[ỗo] n[àa]y|[ởo]\s*đây|b[êe]n em|b[êe]n m[ìi]nh`;
function dungNoiVeDuAn(goiTen: string[]): RegExp {
  return new RegExp([NOI_VE_CHUNG, ...goiTen].join("|"), "i");
}
let NOI_VE_DU_AN = dungNoiVeDuAn([]);
const HOI_CHO_NAO = /[ởo]\s*đ[âa]u|ch[ỗo] n[àa]o|n[ằa]m\s*đ[âa]u|v[ịi] tr[íi]|đ[ịi]a ch[ỉi]|to[ạa] l[ạa]c|ch[ỉi]\s*đ[ưu][ờo]ng|b[ảa]n đ[ồo]|map/i;
/**
 * Hỏi vị trí của MỘT LÔ thì bản đồ thành phố không trả lời được: nó chỉ biết
 * dự án nằm ở đâu trong thành phố, không biết lô 42 nằm chỗ nào trong dự án.
 * Để sales chỉ tay trên sơ đồ phân lô thì hơn.
 */
const CO_SO_LO = /(?:l[ôo]|c[ăa]n|unit)\s*(?:s[ốo]\s*)?#?\s*\d{1,2}/i;

export function hoiViTriDuAn(cau: string): boolean {
  if (!CO_TOA_DO) return false;
  if (CO_SO_LO.test(cau)) return false;
  return NOI_VE_DU_AN.test(cau) && HOI_CHO_NAO.test(cau);
}

/**
 * Thẻ CHỈ VỊ TRÍ: một cái ghim ở dự án, không tuyến đường, không số km.
 *
 * Dùng chung hình dạng với thẻ đường đi (cùng `loai: "ban-do"`) chứ không dựng
 * một loại thẻ mới: màn chiếu, lưới 9 ô, phím tắt và đường đẩy sang TV đã biết
 * thẻ bản đồ rồi — thêm một loại nữa là thêm bốn chỗ phải sửa và bốn chỗ có thể
 * quên. `chiViTri` là cờ duy nhất phân biệt.
 */
export function theViTriDuAn(diaChi?: string) {
  const d: [number, number] = [TOA_DO_DU_AN.lat, TOA_DO_DU_AN.lon];
  return {
    loai: "ban-do" as const,
    chiViTri: true,
    tuDuAn: TEN_DU_AN,
    ten: diaChi || TEN_DU_AN,
    km: 0,
    diem: [d],
    tuDauDen: { tu: d, den: d },
    // Mốc phải lọt khung cùng dự án (QL1A cho Villa Ny'ah) — xem du-an.ts
    ...(duAn().khungViTri?.length ? { khung: duAn().khungViTri } : {}),
  };
}

export { TEN_DU_AN, TOA_DO_DU_AN, GHIM_TAY, quanhDay };
