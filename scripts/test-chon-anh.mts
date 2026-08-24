/**
 * Kiểm việc chọn 3 ảnh — chạy offline, tự dựng thư mục ảnh giả.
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

/** Vẽ một ảnh thật để sharp đọc được kích thước và độ sáng */
async function ve(ten: string, w: number, h: number, xam: number) {
  await sharp({ create: { width: w, height: h, channels: 3, background: { r: xam, g: xam, b: xam } } })
    .jpeg().toFile(path.join(tmp, ten));
}
const that = (rel: string) => path.join(tmp, rel);

// dung = ảnh đứng, ngang = ảnh ngang, toi/chay = hỏng sáng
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

// ─── Ít hơn hoặc bằng 3 thì lấy hết, không xáo trộn ───
kiem("2 ảnh → giữ nguyên cả hai",
  await chonAnh(["ngang-1.jpg", "dung-1.jpg"], null, that), ["ngang-1.jpg", "dung-1.jpg"]);

// ─── Máy chọn: ảnh đứng lên trước ───
kiem("ảnh đứng được ưu tiên hơn ảnh ngang",
  await chonAnh(["ngang-1.jpg", "ngang-2.jpg", "dung-1.jpg", "dung-2.jpg"], null, that),
  ["dung-1.jpg", "dung-2.jpg", "ngang-1.jpg"]);

// ─── Ảnh cháy sáng và tối thui bị đẩy xuống cuối ───
kiem("ảnh cháy sáng / tối thui xuống cuối",
  await chonAnh(["chay-sang.jpg", "toi-thui.jpg", "dung-1.jpg", "dung-2.jpg", "dung-3.jpg"], null, that),
  ["dung-1.jpg", "dung-2.jpg", "dung-3.jpg"]);

// ─── Tôn trọng số người đánh khi cùng hạng ───
kiem("giữ thứ tự số người đánh ở đầu tên",
  await chonAnh(["9. so-chin.jpg", "1. so-mot.jpg", "2. so-hai.jpg"], null, that),
  ["9. so-chin.jpg", "1. so-mot.jpg", "2. so-hai.jpg"]);   // ≤3 nên giữ nguyên
kiem("  hơn 3 thì sắp theo số người đánh",
  await chonAnh(["9. so-chin.jpg", "1. so-mot.jpg", "2. so-hai.jpg", "ngang-1.jpg"], null, that),
  ["1. so-mot.jpg", "2. so-hai.jpg", "9. so-chin.jpg"]);

// ─── Người chọn thì máy nghe theo, kể cả khi trái với tiêu chí máy ───
fs.writeFileSync(path.join(tmp, TEP_CHON), "# ba tấm tôi thích\nngang-1.jpg\nchay-sang.jpg\nngang-2.jpg\n");
kiem("có chon.txt → dùng ĐÚNG ba tấm đó, đúng thứ tự",
  await chonAnh(["dung-1.jpg", "dung-2.jpg", "dung-3.jpg", "ngang-1.jpg", "ngang-2.jpg", "chay-sang.jpg"], tmp, that),
  ["ngang-1.jpg", "chay-sang.jpg", "ngang-2.jpg"]);
kiem("  bỏ qua dòng ghi chú và dòng trống", docChonTay(tmp), ["ngang-1.jpg", "chay-sang.jpg", "ngang-2.jpg"]);

// ─── chon.txt ghi tên không có thật → bỏ qua tên đó, bù bằng máy chọn ───
fs.writeFileSync(path.join(tmp, TEP_CHON), "ngang-1.jpg\nkhong-ton-tai.jpg\n");
{
  const ra = await chonAnh(["dung-1.jpg", "dung-2.jpg", "dung-3.jpg", "ngang-1.jpg"], tmp, that);
  kiem("tên sai trong chon.txt → vẫn đủ 3 ô, tấm chọn tay đứng đầu",
    [ra.length, ra[0]], [3, "ngang-1.jpg"]);
}

// ─── chon.txt rỗng → coi như chưa chọn, máy tự lo ───
fs.writeFileSync(path.join(tmp, TEP_CHON), "# chưa chọn gì\n\n");
kiem("chon.txt chỉ có ghi chú → máy tự chọn",
  await chonAnh(["ngang-1.jpg", "dung-1.jpg", "dung-2.jpg", "dung-3.jpg"], tmp, that),
  ["dung-1.jpg", "dung-2.jpg", "dung-3.jpg"]);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");
process.exit(hong ? 1 : 0);
