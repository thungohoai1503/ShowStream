/**
 * Đo sẵn tuyến đường cho những câu hay hỏi nhất, ghi ra tuyen-san.json.
 *
 * Chạy: npm run tao:tuyen-san
 *
 * VÌ SAO: bản đồ hiện dựa vào hai máy chủ ngoài mỗi lần khách hỏi — Nominatim
 * để tra tên, OSRM để tính đường. Mạng showroom chập một cái là khách đang ngồi
 * trước mặt mà màn hình trắng. Đo sẵn thì những câu hay gặp nhất vẽ được ngay,
 * không chờ mạng, và không bao giờ ra kết quả khác nhau giữa hai lần hỏi.
 *
 * Chạy lại khi nào: đổi toạ độ dự án, chạy lại tao:tien-ich, hoặc thêm chỗ vào
 * GHIM_TAY. Không chạy lại cũng không sao — câu nào chưa có trong kho thì vẫn
 * đi đường cũ, chỉ là phải chờ mạng.
 */
import fs from "fs";
import path from "path";

// Script này GHI kho, nên nó phải đọc thẳng từ mạng — bật cờ trước khi nạp
// ban-do.ts, không thì nó đọc lại chính cái nó vừa ghi.
process.env.BO_QUA_TUYEN_SAN = "1";
// ban-do.ts không tự nạp lúc import nữa: phải gọi datDuAnBanDo() cho dự án đang chạy
const BanDo = await import("../ban-do.ts");
BanDo.datDuAnBanDo();
const { duongDiTu, GHIM_TAY, quanhDay, TOA_DO_DU_AN } = BanDo;
const { tepDuAn } = await import("../du-an.ts");

const TEP = tepDuAn("tuyen-san.json");
const chuanHoa = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Chỗ hay được hỏi đích danh, gõ tay.
 *
 * Toàn những cái nghe thật trong phòng bán hàng: khách lấy nơi mình biết làm
 * mốc. Thêm bớt thoải mái — sai tên thì chỉ là câu đó không vào kho, chứ không
 * làm hỏng gì.
 */
const HOI_DICH_DANH = [
  "chợ Bình Tây", "bệnh viện Chợ Rẫy", "sân bay Tân Sơn Nhất", "bến xe Miền Tây",
  "Aeon Mall Bình Tân", "Đại học Bách Khoa", "Nhà thờ Đức Bà", "chợ Lớn",
  "Landmark 81", "Phú Mỹ Hưng", "Vinhomes Grand Park",
  "chung cư Akari", "Ehome 3", "City Gate", "Lê Thành", "Him Lam Chợ Lớn",
  "Moonlight Boulevard", "Diamond Riverside", "Western Capital", "Tecco Town",
  "Topaz City", "Celadon City",
];

/** Gom danh sách câu cần đo: theo LOẠI tiện ích, chỗ ghim tay, rồi đích danh. */
function cauCanDo(): string[] {
  const loai = [...new Set(quanhDay.map(x => x.loai))];
  const ds = [
    // Hỏi theo loại, cả hai lối nói
    ...loai,
    ...loai.map(l => `${l} gần nhất`),
    ...GHIM_TAY.map(g => g.tu),
    ...HOI_DICH_DANH,
  ];
  return [...new Set(ds.map(chuanHoa))];
}

/** Làm tròn toạ độ còn 5 chữ số thập phân — khoảng 1 mét, thừa sức để vẽ. */
const gonToaDo = (d: [number, number]): [number, number] =>
  [Number(d[0].toFixed(5)), Number(d[1].toFixed(5))];

const cau = cauCanDo();
console.log(`Đo ${cau.length} câu hỏi (từ ${TOA_DO_DU_AN.lat}, ${TOA_DO_DU_AN.lon})`);

const ds: Record<string, unknown> = {};
let xong = 0, truot = 0;
for (const c of cau) {
  try {
    const d = await duongDiTu(c);
    if (!d) {
      truot++;
      console.warn(`  ✗ ${c}`);
    } else {
      ds[c] = {
        ten: d.ten,
        km: d.km,
        diem: d.diem.map(gonToaDo),
        den: gonToaDo(d.tuDauDen.den),
      };
      xong++;
      console.log(`  ✓ ${c.padEnd(26)} → ${d.km} km · ${d.ten.slice(0, 40)}`);
    }
  } catch (e: any) {
    truot++;
    console.warn(`  ✗ ${c} — ${e?.message?.slice(0, 60)}`);
  }
  // Nominatim chỉ cho 1 lượt/giây; câu nào tra được tại chỗ thì không đụng tới
  // nó, nhưng nghỉ đều tay cho chắc.
  await new Promise(r => setTimeout(r, 1200));
}

fs.writeFileSync(TEP, JSON.stringify({
  tam: [TOA_DO_DU_AN.lat, TOA_DO_DU_AN.lon],
  luc: new Date().toISOString(),
  ds,
}, null, 1), "utf-8");

const kb = Math.round(fs.statSync(TEP).size / 1024);
console.log(`\nGhi ${xong} tuyến vào ${path.basename(TEP)} (${kb} KB)${truot ? `, ${truot} câu không tra ra` : ""}`);
