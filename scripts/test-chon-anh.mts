/**
 * Kiểm việc chọn 3 ảnh — chạy offline, tự dựng ảnh giả.
 *   npm run test:chon
 */
import fs from "fs";
import os from "os";
import path from "path";
import sharp from "sharp";
import { chonAnh, docChonTay, moSoDiem, TEP_CHON } from "../chon-anh.ts";

let hong = 0;
const kiem = (ten: string, thuc: unknown, mong: unknown) => {
  const a = JSON.stringify(thuc), b = JSON.stringify(mong);
  if (a === b) console.log(`✅ ${ten}`);
  else { hong++; console.log(`❌ ${ten}\n   được : ${a}\n   mong  : ${b}`); }
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "chon-anh-"));
moSoDiem(tmp);

/** Vẽ ảnh thật để sharp đọc được kích thước và độ sáng */
async function ve(ten: string, w: number, h: number, xam: number) {
  await sharp({ create: { width: w, height: h, channels: 3, background: { r: xam, g: xam, b: xam } } })
    .jpeg().toFile(path.join(tmp, ten));
}
const that = (rel: string) => path.join(tmp, rel);

await ve("dung-1.jpg", 1000, 1800, 128);
await ve("dung-2.jpg", 1000, 1800, 128);
await ve("dung-3.jpg", 1000, 1800, 128);
await ve("ngang-1.jpg", 1800, 1000, 128);
await ve("ngang-2.jpg", 1800, 1000, 128);
await ve("chay-sang.jpg", 1000, 1800, 252);
await ve("toi-thui.jpg", 1000, 1800, 4);
await ve("1. so-mot.jpg", 1800, 1000, 128);
await ve("2. so-hai.jpg", 1800, 1000, 128);
await ve("9. so-chin.jpg", 1800, 1000, 128);

// ═══ Đọc file chọn tay ═══
const tepChon = path.join(tmp, TEP_CHON);
fs.writeFileSync(tepChon, [
  "# ghi chú đầu file", "",
  "[Phòng khách]",
  "ngang-1.jpg",
  "chay-sang.jpg",
  "ngang-2.jpg", "",
  "# ghi chú giữa file",
  "[Bếp]",
  "dung-1.jpg", "",
  "[Mục để trống]", "",
].join("\n"));

const bang = docChonTay(tepChon);
kiem("đọc đúng mục theo tên chủ đề", bang.get("Phòng khách"), ["ngang-1.jpg", "chay-sang.jpg", "ngang-2.jpg"]);
kiem("  mục sau không lẫn vào mục trước", bang.get("Bếp"), ["dung-1.jpg"]);
kiem("  mục để trống coi như chưa chọn", bang.has("Mục để trống"), false);
kiem("  chủ đề không có trong file", bang.has("Chưa ai chọn"), false);
kiem("  ghi chú không bị hiểu là tên ảnh", bang.get("Bếp")!.includes("# ghi chú giữa file"), false);
kiem("file không tồn tại → bảng rỗng", docChonTay(path.join(tmp, "khong-co.txt")).size, 0);

// ═══ Người chọn thì máy nghe theo, kể cả khi trái tiêu chí máy ═══
kiem("người chọn → dùng ĐÚNG các tấm đó, đúng thứ tự",
  await chonAnh(["dung-1.jpg", "dung-2.jpg", "dung-3.jpg", "ngang-1.jpg", "ngang-2.jpg", "chay-sang.jpg"],
    bang.get("Phòng khách")!, that),
  ["ngang-1.jpg", "chay-sang.jpg", "ngang-2.jpg"]);

// ═══ Ghi tên không có thật → bỏ tên đó, bù cho đủ ba ô ═══
{
  const ra = await chonAnh(["dung-1.jpg", "dung-2.jpg", "dung-3.jpg", "ngang-1.jpg"],
    ["ngang-1.jpg", "khong-ton-tai.jpg"], that);
  kiem("tên sai → vẫn đủ 3 ô, tấm chọn tay đứng đầu", [ra.length, ra[0]], [3, "ngang-1.jpg"]);
}

// ═══ Máy chọn khi chưa ai chọn ═══
kiem("2 ảnh → giữ nguyên cả hai",
  await chonAnh(["ngang-1.jpg", "dung-1.jpg"], [], that), ["ngang-1.jpg", "dung-1.jpg"]);

kiem("ảnh đứng được ưu tiên hơn ảnh ngang",
  await chonAnh(["ngang-1.jpg", "ngang-2.jpg", "dung-1.jpg", "dung-2.jpg"], [], that),
  ["dung-1.jpg", "dung-2.jpg", "ngang-1.jpg"]);

kiem("ảnh cháy sáng / tối thui xuống cuối",
  await chonAnh(["chay-sang.jpg", "toi-thui.jpg", "dung-1.jpg", "dung-2.jpg", "dung-3.jpg"], [], that),
  ["dung-1.jpg", "dung-2.jpg", "dung-3.jpg"]);

kiem("hơn 3 ảnh → sắp theo số người đánh ở đầu tên",
  await chonAnh(["9. so-chin.jpg", "1. so-mot.jpg", "2. so-hai.jpg", "ngang-1.jpg"], [], that),
  ["1. so-mot.jpg", "2. so-hai.jpg", "9. so-chin.jpg"]);

kiem("chưa ai chọn → máy tự lo",
  await chonAnh(["ngang-1.jpg", "dung-1.jpg", "dung-2.jpg", "dung-3.jpg"], [], that),
  ["dung-1.jpg", "dung-2.jpg", "dung-3.jpg"]);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");
process.exit(hong ? 1 : 0);
