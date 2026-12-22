/**
 * Thử bộ gột nhật ký thread: npm run test:nhat-ky
 *
 * Nhật ký mẫu dựng theo đúng khuôn tệp thread_history.md Tablen xuất ra — tên,
 * email, số điện thoại ở đây là bịa, chỉ để xem có lọt qua không.
 */
import { lamSachNhatKy } from "../nhat-ky.ts";

const MAU = `### Trần Thị Mẫu <mau.tran@vidu.test> — 2026-12-18 11:29:41 GMT+7

Mô tả vị trí của Dự án

### Trần Thị Mẫu <mau.tran@vidu.test> — 2026-12-18 15:11:09 GMT+7

Villa Ny’ah tọa lạc tại xã Phước Lý, cửa ngõ phía Tây Nam TP.HCM.
Liên hệ phòng kinh doanh 0909 123 456 hoặc mau.tran@vidu.test.

### Lê Văn Gửi <gui.le@vidu.test> — 2026-12-19 09:00:00 GMT+7

### Thông tin khu nhà
Từ Quận 5 về nhà: khoảng 35 phút.

<!--tablen:attachments-->
**Đính kèm (1 tệp) — Lê Văn Gửi:** [💬 Tin nhắn](https://gen2.tablen.com/dashboard/abc/def) · [📁 Thư mục](https://drive.google.com/drive/folders/xyz)
- [Thông tin.docx](https://drive.google.com/file/d/123/view)

Xem thêm [bản vẽ](https://drive.google.com/file/d/456/view).
`;

const ra = lamSachNhatKy(MAU);
const CAM = [
  ["tên người viết", /Trần Thị Mẫu|Lê Văn Gửi/],
  ["email", /@/],
  ["số điện thoại", /0909\s?123\s?456/],
  ["ngày giờ tin", /2026-12-1\d \d\d:/],
  ["link Drive/Tablen", /drive\.google|tablen\.com/],
  ["khối đính kèm", /Đính kèm/],
  ["lời nhắn nội bộ ngắn", /Mô tả vị trí của Dự án/],
] as const;
const PHAI_CO = [
  "Villa Ny’ah tọa lạc tại xã Phước Lý",
  "### Thông tin khu nhà",
  "khoảng 35 phút",
  "Xem thêm bản vẽ.",
];

let truot = 0;
for (const [ten, re] of CAM) {
  if (re.test(ra)) { truot++; console.error(`✗ còn sót ${ten}`); } else console.log(`✓ đã gột ${ten}`);
}
for (const s of PHAI_CO) {
  if (!ra.includes(s)) { truot++; console.error(`✗ mất nội dung: "${s}"`); } else console.log(`✓ giữ "${s}"`);
}
if (truot) console.error(`\n--- kết quả gột ---\n${ra}`);
console.log(truot ? `\n${truot} ca trượt` : `\nTất cả ${CAM.length + PHAI_CO.length} ca đạt`);
process.exit(truot ? 1 : 0);
