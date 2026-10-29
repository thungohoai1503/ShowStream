/**
 * Chép thư viện bản đồ từ node_modules ra public/lib/ để tự phục vụ.
 *
 * Chạy tự động sau `npm install` và trước `npm run build` — xem package.json.
 *
 * VÌ SAO: trang bản đồ là HTML tĩnh trong public/, nó không đi qua bước đóng gói
 * của Vite nên không `import` được từ node_modules. Trước đây nó kéo MapLibre từ
 * CDN, tức là giữa buổi tiếp khách mà mạng chặn cdnjs là bản đồ rơi về ảnh ghép.
 * Chép sẵn ra public/lib/ thì máy tự phục vụ, bớt một điểm hỏng.
 *
 * public/lib/ nằm trong .gitignore: nó là bản sao của node_modules, dựng lại
 * được bất cứ lúc nào, đưa vào git chỉ tổ phình kho.
 */
import fs from "fs";
import path from "path";

const goc = path.join(import.meta.dirname, "..");
const tuThuVien = path.join(goc, "node_modules", "maplibre-gl", "dist");
const raLib = path.join(goc, "public", "lib");

const TEP = ["maplibre-gl.js", "maplibre-gl.css"];

if (!fs.existsSync(tuThuVien)) {
  // Không phải lỗi: có thể đang chạy trước khi npm install xong. Bản đồ vẫn
  // chạy được nhờ đường lui CDN, nên chỉ nhắc chứ không làm hỏng cả lệnh build.
  console.warn("[MapLibre] chưa có node_modules/maplibre-gl — bỏ qua bước chép");
  process.exit(0);
}

fs.mkdirSync(raLib, { recursive: true });
for (const t of TEP) {
  const tu = path.join(tuThuVien, t);
  const den = path.join(raLib, t);
  fs.copyFileSync(tu, den);
  const kb = Math.round(fs.statSync(den).size / 1024);
  console.log(`[MapLibre] public/lib/${t}  ${kb} KB`);
}
