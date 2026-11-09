/**
 * Tải nền bản đồ về máy để vẽ được khi MẤT MẠNG.
 *
 * Chạy:  npm run tai:nen            (đếm thử, không tải)
 *        npm run tai:nen -- tai     (tải thật)
 *
 * VÌ SAO: tuyến đường và 200 tiện ích đã nằm sẵn trong máy, nhưng NỀN bản đồ —
 * đường phố, tên khu — vẫn kéo từ tiles.openfreemap.org mỗi lần vẽ. Mạng
 * showroom chập một cái là khách thấy tuyến xanh trôi trên nền trắng.
 *
 * Tải gì: ô nền dạng vector, kiểu nền, bộ biểu tượng và bộ chữ. Tất cả của
 * OpenFreeMap — dữ liệu OpenStreetMap, dùng và tự phục vụ thoải mái.
 *
 * CHIA HAI TẦNG để khỏi tải cả thành phố ở mức phóng to:
 *   z9-z12  bán kính rộng  — nhìn cả tuyến đi xa (Vinhomes Grand Park 33 km)
 *   z13-z14 bán kính hẹp   — nhìn kỹ quanh dự án, nơi khách hỏi nhiều nhất
 *
 * Thư mục public/nen/ nằm trong .gitignore: nó là bản sao tải về, dựng lại được
 * bất cứ lúc nào, đưa vào git chỉ tổ phình kho.
 */
import fs from "fs";
import path from "path";

const GOC = "https://tiles.openfreemap.org";
const KIEU = `${GOC}/styles/positron`;
const RA = path.join(import.meta.dirname, "..", "public", "nen");

/** Tâm: dự án. Trùng TOA_DO_DU_AN trong ban-do.ts. */
const TAM = { lat: 10.7184437, lon: 106.6216662 };

/** Mỗi tầng: mức phóng từ..tới, và bán kính km cần phủ. */
const TANG = [
  // Mức thấp phủ rộng hơn hẳn: lùi xa để nhìn cả tuyến 33 km thì KHUNG NHÌN còn
  // rộng hơn chính tuyến đó, thiếu ô ở rìa là bốn góc màn trắng bệch.
  { tu: 8, den: 11, km: 90 },
  { tu: 12, den: 12, km: 55 },
  { tu: 13, den: 14, km: 25 },
];

const TAI_THAT = process.argv.includes("tai");
const CUNG_LUC = 6;

/** Đổi kinh/vĩ độ sang số thứ tự ô nền ở một mức phóng (Web Mercator). */
function oTai(lat: number, lon: number, z: number) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return { x, y };
}

/** Khung bao quanh tâm, rộng `km` về mỗi phía. */
function khung(km: number) {
  const doVi = km / 111;
  const doKinh = km / (111 * Math.cos((TAM.lat * Math.PI) / 180));
  return { bac: TAM.lat + doVi, nam: TAM.lat - doVi, tay: TAM.lon - doKinh, dong: TAM.lon + doKinh };
}

function danhSachO(): { z: number; x: number; y: number }[] {
  const ds: { z: number; x: number; y: number }[] = [];
  for (const t of TANG) {
    const k = khung(t.km);
    for (let z = t.tu; z <= t.den; z++) {
      const a = oTai(k.bac, k.tay, z);
      const b = oTai(k.nam, k.dong, z);
      for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) ds.push({ z, x, y });
    }
  }
  return ds;
}

async function tai(url: string, tep: string): Promise<number> {
  if (fs.existsSync(tep) && fs.statSync(tep).size > 0) return 0;   // đã có thì thôi
  const r = await fetch(url, { headers: { "User-Agent": "ShowStream/1.0 (showroom kiosk)" } });
  if (!r.ok) return -1;
  const b = Buffer.from(await r.arrayBuffer());
  // Thân RỖNG mà mã vẫn 200: máy chủ nói "có" nhưng không có gì. Ghi ra đĩa thì
  // được một tệp 0 byte, mà chính máy chủ của mình sau này cũng phục vụ nó với
  // mã 200 — MapLibre nhận ô rỗng, vẽ ra khoảng trắng, không ai biết vì sao.
  if (b.length === 0) return -1;
  fs.mkdirSync(path.dirname(tep), { recursive: true });
  fs.writeFileSync(tep, b);
  return b.length;
}

/** Chạy nhiều lượt tải song song, nhưng có trần — đừng dội máy chủ người ta. */
async function chayDan<T>(ds: T[], lam: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: CUNG_LUC }, async () => {
    while (i < ds.length) await lam(ds[i++]);
  }));
}

/**
 * HỎI MÁY CHỦ XEM NÓ CÓ TỚI MỨC PHÓNG NÀO — rồi cắt TANG cho vừa.
 *
 * Phải hỏi, không được đoán. OpenFreeMap chỉ dựng tới z14; xin z15 thì nó vẫn
 * trả 200 nhưng THÂN RỖNG. Tải về là 210 tệp 0 byte nằm im trong public/nen/,
 * máy chủ phục vụ chúng cũng với mã 200, MapLibre nhận ô rỗng và vẽ ra... không
 * gì cả. Tức là bản đồ trắng bệch ở mọi mức phóng từ 15 trở lên, mà không một
 * lời báo lỗi nào — đúng kiểu hỏng im lặng.
 *
 * Bắt được thật: tuyến ngắn trên khung TV 1080×1920 ra mức phóng 15,6 nên nền
 * trắng; cũng tuyến đó trên cửa sổ hẹp hơn ra 13,7 nên nền hiện bình thường.
 * Cắt ở đây rồi thì mức cao hơn tự lấy ô z14 phóng to ra, vẫn đọc được.
 */
const kieu = await (await fetch(KIEU)).json() as any;
const planet = await (await fetch(kieu.sources.openmaptiles.url)).json() as any;
const mauO: string = planet.tiles[0];
const MAX_THAT: number = Number(planet.maxzoom);
for (const t of TANG) {
  if (t.den <= MAX_THAT) continue;
  console.log(`⚠️  Máy chủ chỉ có tới z${MAX_THAT} — cắt tầng z${t.tu}-z${t.den} xuống z${t.tu}-z${MAX_THAT}`);
  t.den = MAX_THAT;
}
// ── Đếm trước ──
const oNen = danhSachO();
const demTheoZ: Record<number, number> = {};
for (const o of oNen) demTheoZ[o.z] = (demTheoZ[o.z] || 0) + 1;
console.log("Số ô nền cần tải:");
for (const [z, n] of Object.entries(demTheoZ)) console.log(`  z${z}: ${n.toLocaleString()} ô`);
console.log(`  cộng: ${oNen.length.toLocaleString()} ô · ước chừng ${Math.round(oNen.length * 90 / 1024)} MB`);

if (!TAI_THAT) {
  console.log("\nĐây mới là đếm thử. Tải thật: npm run tai:nen -- tai");
  process.exit(0);
}

console.log(`\nĐường ô nền: ${mauO}`);

// ── Ô nền ──
let xong = 0, bo = 0, byte = 0;
await chayDan(oNen, async (o) => {
  const url = mauO.replace("{z}", String(o.z)).replace("{x}", String(o.x)).replace("{y}", String(o.y));
  const n = await tai(url, path.join(RA, "planet", String(o.z), String(o.x), `${o.y}.pbf`));
  if (n < 0) bo++; else { xong++; byte += n; }
  if ((xong + bo) % 200 === 0) process.stdout.write(`\r  ô nền ${xong + bo}/${oNen.length}`);
});
console.log(`\r  ô nền: ${xong} tải được, ${bo} không có (vùng trống thì máy chủ trả 404 — bình thường)`);

// ── Biểu tượng ──
for (const t of ["ofm.json", "ofm.png", "ofm@2x.json", "ofm@2x.png"]) {
  const n = await tai(`${GOC}/sprites/ofm_f384/${t}`, path.join(RA, "sprites", t));
  if (n >= 0) byte += n;
}

/**
 * Bộ chữ. Mỗi khoảng 256 ký tự một tệp; tải tới 8191 là đủ cho tiếng Việt
 * (Latin mở rộng nằm ở 7680-7935) và vẫn nhẹ.
 */
const fontStacks = ["Noto Sans Regular", "Noto Sans Bold", "Noto Sans Italic"];
for (const f of fontStacks) {
  for (let d = 0; d < 8192; d += 256) {
    const ten = `${d}-${d + 255}.pbf`;
    const n = await tai(`${GOC}/fonts/${encodeURIComponent(f)}/${ten}`, path.join(RA, "fonts", f, ten));
    if (n > 0) byte += n;
  }
}

/**
 * Kiểu nền bản ĐỊA PHƯƠNG: trỏ mọi đường dẫn về máy mình.
 *
 * Bỏ luôn lớp bóng đồi `ne2_shaded`: nó chỉ hiện ở mức phóng ≤ 6 — tức nhìn cả
 * nước — mà bản đồ chỉ đường thì không bao giờ lùi xa thế. Giữ lại thì mất mạng
 * là trình duyệt kêu lỗi tải ảnh suốt.
 */
delete kieu.sources.ne2_shaded;
kieu.layers = kieu.layers.filter((l: any) => l.source !== "ne2_shaded");
kieu.sources.openmaptiles = {
  type: "vector",
  tiles: ["/nen/planet/{z}/{x}/{y}.pbf"],
  minzoom: Math.min(...TANG.map(t => t.tu)),
  maxzoom: Math.max(...TANG.map(t => t.den)),
};
kieu.sprite = "/nen/sprites/ofm";
kieu.glyphs = "/nen/fonts/{fontstack}/{range}.pbf";
fs.writeFileSync(path.join(RA, "style.json"), JSON.stringify(kieu), "utf-8");

const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
console.log(`\n✓ Xong — ${mb(byte)} MB trong public/nen/`);
console.log("  Khởi động lại máy chủ; trang bản đồ tự thấy và dùng nền này.");
