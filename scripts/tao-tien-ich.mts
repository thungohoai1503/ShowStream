/**
 * Lấy tiện ích quanh dự án về máy, ghi ra tien-ich-quanh-du-an.json.
 *
 * Chạy: npm run tao:tien-ich        (thêm số để đổi bán kính: npm run tao:tien-ich -- 4000)
 *
 * VÌ SAO CẦN: hiện mỗi lần khách hỏi là đi tra Nominatim, mà tra theo tên thì
 * vừa chậm (chờ mạng giữa lúc khách ngồi đó) vừa sai được — đã bắt được "chợ
 * Bình Tây" ra "Đường Vành đai 4". Có sẵn danh sách quanh đây thì so khớp ngay
 * trên máy: nhanh, không sai sang tỉnh khác, và còn trả lời được câu "gần đây có
 * trường nào không" mà tra theo tên không làm được.
 *
 * CÓ lấy sẵn quãng đường ĐƯỜNG BỘ cho từng chỗ, và phải lấy: xếp theo đường chim
 * bay thì "chợ gần nhất" ra một cái chợ cách 12,7 km đường đi — Phú Định nằm cạnh
 * sông, gần theo đường chim bay mà phải vòng qua cầu. Nói với khách "chợ gần
 * nhất" trong khi lái 12 km là mất tin ngay.
 *
 * Không gọi 200 lượt lẻ: OSRM có sẵn phép tính MA TRẬN, một lượt gọi đo được cả
 * trăm điểm. Ba lượt là xong, vừa nhanh vừa không làm phiền máy chủ miễn phí.
 */
import fs from "fs";
import path from "path";

// Phải TRÙNG với TOA_DO_DU_AN trong ban-do.ts — sửa bên kia nhớ sửa cả đây,
// lệch nhau thì quãng đường trong danh sách đo từ một chỗ, lúc vẽ lại từ chỗ khác.
// Toạ độ lấy từ cấu hình dự án đang chạy — du-an/<mã>/du-an.json
import { duAn, tepDuAn } from "../du-an.ts";
if (!duAn().toaDo) { console.error(`${duAn().ten} chưa có toạ độ trong du-an.json — không lấy tiện ích được`); process.exit(1); }
const TOA_DO = duAn().toaDo!;
const BAN_KINH = Number(process.argv[2]) || 3000;
const TOI_DA = Number(process.argv[3]) || 200;
const TEP = tepDuAn("tien-ich-quanh-du-an.json");
// Tên chung, không kèm email — cùng dòng với ban-do.ts
const DANH_TINH = "ShowStream/1.0 (showroom kiosk)";

/**
 * Máy chủ Overpass — thử lần lượt.
 *
 * Bản công cộng rất hay trả 502 "at capacity" (gặp ngay lần chạy đầu), nên một
 * máy chủ là không đủ. Chúng cùng dữ liệu nên đổi qua lại không lệch kết quả.
 */
const MAY_CHU = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.osm.jp/api/interpreter",
];

/**
 * Loại tiện ích đáng lấy — thứ khách MUA NHÀ thực sự hỏi.
 *
 * Cố tình bỏ quán cà phê, ATM, cửa hàng tiện lợi: chúng đông gấp mấy lần phần
 * còn lại, lấy vào là 200 chỗ toàn quán nước còn bệnh viện với trường thì rớt.
 *
 * Bỏ cả NƠI THỜ TỰ (chùa, đình, nhà thờ): lần lấy đầu nó chiếm 37/200 chỗ, gần
 * một phần năm danh sách, trong khi khách mua nhà hỏi chợ, trường, bệnh viện là
 * chính. Bỏ ra thì chỗ trống nhường cho mấy loại đó ở bán kính xa hơn.
 *
 * Bỏ KHÁCH SẠN nốt: 16/200 chỗ, mà người đi mua nhà để ở không hỏi khách sạn.
 *
 * KHÔNG có nhóm bách hoá. Ba cửa hàng lần trước lấy được đều tên cụt ("Thiên",
 * "Nhi") nên đã bỏ; thử lấy riêng chuỗi Bách Hoá Xanh theo tên thì trong bán
 * kính 5 km OSM không đánh dấu cái nào. Hỏi "bách hoá" đành rơi ra tra mạng.
 *
 * Thêm vào mấy loại trước đây thiếu, đều là thứ khách có hỏi thật: UBND phường
 * (đi làm giấy tờ), ga tàu (tuyến metro chạy ngang khu này), rạp phim và phòng
 * gym (hai câu "cuối tuần đi đâu" hay gặp nhất sau công viên).
 */
const LOAI: Record<string, string> = {
  hospital: "bệnh viện", clinic: "phòng khám", doctors: "phòng khám",
  school: "trường học", university: "đại học", college: "cao đẳng",
  kindergarten: "mầm non", marketplace: "chợ", bank: "ngân hàng",
  pharmacy: "nhà thuốc", bus_station: "bến xe", fuel: "cây xăng",
  police: "công an", post_office: "bưu điện",
  library: "thư viện", fire_station: "cứu hoả", townhall: "uỷ ban",
  cinema: "rạp phim",
  mall: "trung tâm thương mại", supermarket: "siêu thị",
  department_store: "bách hoá",
  park: "công viên", sports_centre: "trung tâm thể thao", stadium: "sân vận động",
  swimming_pool: "hồ bơi", pitch: "sân thể thao", fitness_centre: "phòng gym",
  // Nhãn tiếng Việt cho hai loại lấy từ nhánh tourism — thiếu là nó in thẳng
  // chữ Anh lên danh sách, như "attraction" ở lần chạy trước.
  attraction: "điểm tham quan", museum: "bảo tàng", station: "ga tàu",
};

const cauHoi = `[out:json][timeout:90];
(
  nwr(around:${BAN_KINH},${TOA_DO[0]},${TOA_DO[1]})["amenity"~"^(${Object.keys(LOAI).join("|")})$"];
  nwr(around:${BAN_KINH},${TOA_DO[0]},${TOA_DO[1]})["shop"~"^(mall|supermarket|department_store)$"];
  nwr(around:${BAN_KINH},${TOA_DO[0]},${TOA_DO[1]})["leisure"~"^(park|sports_centre|stadium|swimming_pool|pitch|fitness_centre)$"];
  nwr(around:${BAN_KINH},${TOA_DO[0]},${TOA_DO[1]})["tourism"~"^(attraction|museum)$"];
  nwr(around:${BAN_KINH},${TOA_DO[0]},${TOA_DO[1]})["railway"="station"];
);
out center tags;`;

/**
 * Những mục BỎ THẲNG, soi bằng mắt trên /tien-ich.html mà ra.
 *
 * Ba kiểu, đều làm khách hiểu sai nếu để lại:
 *  - Gắn nhãn sai: "Nhà Thuốc Tây Quàng Hòa" bị OSM ghi là BỆNH VIỆN, lại gần
 *    nhất, nên "bệnh viện gần nhất" chỉ vào một tiệm thuốc.
 *  - Tên cụt, không nói lên gì: một cửa hàng bách hoá tên "Nhi", một nhà thuốc
 *    tên "Phú Định 1" — đưa lên TV thì khách chẳng biết đó là chỗ nào.
 *  - Nhãn gần đúng nhưng không phải thứ khách hỏi: trung tâm ngoại ngữ nằm
 *    trong nhóm TRƯỜNG HỌC, điểm nhận hàng nằm trong nhóm BƯU ĐIỆN, "Trụ sở
 *    khu phố 4" nằm trong nhóm UỶ BAN.
 *
 * So theo đúng tên, không so gần đúng: lần lấy sau OSM đổi tên thì mục đó quay
 * lại danh sách và phải soi lại — đúng hơn là lặng lẽ lọc nhầm một chỗ khác.
 */
const BO_RA = new Set([
  "Nhà Thuốc Tây Quàng Hòa",
  "Thiên", "Phú lâm", "Nhi",
  "Phú Lâm 2", "Phú Định 1",
  "Trụ sở khu phố 4", "Đảng Ủy - Hội đồng nhân dân phường 7",
  "Châu Văn Liêm", "University of Green",
  "Trung Tâm Tiếng Anh Yola", "Trường Ngoại Ngữ Thần Đồng",
  "Trung Tâm Hướng Nghiệp Quận 6",
  "Giaohangtietkiem",
]);

/** Khoảng cách đường chim bay, km — dùng tạm trước khi đo đường bộ thật. */
function chimBay(lat: number, lon: number): number {
  const R = 6371, rad = (d: number) => d * Math.PI / 180;
  const dLat = rad(lat - TOA_DO[0]), dLon = rad(lon - TOA_DO[1]);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(TOA_DO[0])) * Math.cos(rad(lat)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

async function hoiOverpass(): Promise<any[]> {
  for (const may of MAY_CHU) {
    for (let lan = 1; lan <= 2; lan++) {
      try {
        const r = await fetch(may, {
          method: "POST",
          headers: { "User-Agent": DANH_TINH, "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ data: cauHoi }),
        });
        const chu = await r.text();
        if (!chu.trimStart().startsWith("{")) {
          console.warn(`  ${may} → ${chu.split("\n")[0].slice(0, 60)}`);
        } else {
          const d = JSON.parse(chu);
          console.log(`  ${may} → ${d.elements?.length || 0} đối tượng`);
          return d.elements || [];
        }
      } catch (e: any) {
        console.warn(`  ${may} → lỗi: ${e?.message?.slice(0, 60)}`);
      }
      // Chờ tăng dần rồi mới thử lại, đúng như máy chủ Overpass yêu cầu
      await new Promise(r => setTimeout(r, lan * 5000));
    }
  }
  throw new Error("Không máy chủ Overpass nào trả lời — thử lại sau vài phút");
}

console.log(`Lấy tiện ích trong bán kính ${BAN_KINH} m quanh ${TOA_DO.join(", ")}`);
const els = await hoiOverpass();

const ds = els
  .map((e: any) => {
    const t = e.tags || {};
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    const khoa = t.amenity || t.shop || t.leisure || t.tourism
      || (t.railway === "station" ? "station" : undefined);
    const ten0 = String(t.name || "").trim();
    const loai = LOAI[khoa] || khoa;
    return {
      ten: ten0,
      loai,
      lat, lon,
      xa: lat && lon ? Math.round(chimBay(lat, lon) * 100) / 100 : 99,
    };
  })
  // Không tên thì bỏ: khách gọi tên mới tra được, mà "trường học" vô danh thì
  // đưa lên bản đồ cũng chẳng nói được gì.
  .filter(x => x.ten && x.lat && x.lon && !BO_RA.has(x.ten))
  .sort((a, b) => a.xa - b.xa);

/**
 * Khử trùng theo TÊN + LOẠI: một trường có cả điểm lẫn vùng là hai đối tượng
 * OSM cùng tên.
 *
 * Gộp cả chi nhánh cùng tên của một chuỗi, và đó là CHỦ Ý: danh sách đã xếp
 * theo khoảng cách nên cái giữ lại là cái gần nhất, mà năm dòng "Petrolimex"
 * y hệt nhau thì vừa chiếm chỗ vừa chẳng nói thêm được gì. Thử kèm toạ độ vào
 * khoá một lần rồi: cây xăng nhảy từ 12 lên 19 chỗ, trường học rớt mất 8.
 */
const thay = new Set<string>();
const sach = ds.filter(x => {
  const k = `${x.ten.toLowerCase()}|${x.loai}`;
  if (thay.has(k)) return false;
  thay.add(k);
  return true;
});

/**
 * Đo quãng ĐƯỜNG BỘ từ dự án tới từng chỗ, bằng phép tính ma trận của OSRM.
 *
 * Mỗi lượt gọi tối đa 100 toạ độ (giới hạn của máy chủ công cộng), nên cắt thành
 * từng mẻ 99 điểm + 1 điểm xuất phát. Chỗ nào OSRM không nối được đường thì giữ
 * nguyên khoảng cách chim bay và đánh dấu, chứ không bỏ đi — vẫn chỉ được trên
 * bản đồ, chỉ là con số kém chắc.
 */
async function doDuongBo(ds: typeof sach) {
  const ME = 99;
  for (let i = 0; i < ds.length; i += ME) {
    const me = ds.slice(i, i + ME);
    const toaDo = [`${TOA_DO[1]},${TOA_DO[0]}`, ...me.map(x => `${x.lon},${x.lat}`)].join(";");
    try {
      const u = `https://router.project-osrm.org/table/v1/driving/${toaDo}`
        + `?sources=0&annotations=distance`;
      const r: any = await (await fetch(u, { headers: { "User-Agent": DANH_TINH } })).json();
      const hang: (number | null)[] = r?.distances?.[0] || [];
      me.forEach((x, j) => {
        const m = hang[j + 1];
        if (typeof m === "number") { x.xa = Math.round(m / 100) / 10; (x as any).theoDuong = true; }
      });
      console.log(`  đo đường bộ ${Math.min(i + ME, ds.length)}/${ds.length}`);
    } catch (e: any) {
      console.warn(`  mẻ ${i}: không đo được đường bộ (${e?.message?.slice(0, 50)}) — giữ đường chim bay`);
    }
    await new Promise(r => setTimeout(r, 1500));
  }
}

await doDuongBo(sach);
const giu = sach.sort((a, b) => a.xa - b.xa).slice(0, TOI_DA);

fs.writeFileSync(TEP, JSON.stringify({
  tam: TOA_DO, banKinh: BAN_KINH, luc: new Date().toISOString(), ds: giu,
}, null, 1), "utf-8");

const dem: Record<string, number> = {};
for (const x of giu) dem[x.loai] = (dem[x.loai] || 0) + 1;
console.log(`\nGhi ${giu.length} tiện ích vào ${path.basename(TEP)}`);
console.log(Object.entries(dem).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · "));
console.log(`Gần nhất theo ĐƯỜNG BỘ: ${giu.slice(0, 3).map(x => `${x.ten} (${x.xa} km)`).join(" · ")}`);
const uocLuong = giu.filter(x => !(x as any).theoDuong).length;
if (uocLuong) console.warn(`${uocLuong} chỗ không đo được đường bộ — đang để khoảng cách chim bay`);
