/**
 * Kiểm việc gom các đoạn nói thành một câu — chạy offline, không cần mic.
 *   npm run test:gom
 *
 * Mô phỏng đúng cách bộ nhận dạng hoạt động: nó chốt một đoạn mỗi lần người nói
 * ngừng một nhịp. Trước đây mỗi đoạn bị gửi đi riêng sau 400ms, ngắn hơn nhịp
 * thở bình thường, nên một câu thành hai lần phân tích.
 */
import { CHO_GOM_CAU } from "../shared-config.ts";

let hong = 0;
const kiem = (ten: string, thuc: unknown, mong: unknown) => {
  const a = JSON.stringify(thuc), b = JSON.stringify(mong);
  if (a === b) console.log(`✅ ${ten}`);
  else { hong++; console.log(`❌ ${ten}\n   được : ${a}\n   mong  : ${b}`); }
};

/** Bản rút gọn của luồng gom trong useDeepgram, giữ nguyên cách tính. */
function tao() {
  let goi: string[] = [];
  let hen: ReturnType<typeof setTimeout> | undefined;
  const daGui: string[] = [];
  const guiCaCau = () => {
    const caCau = goi.join(" ").replace(/\s+/g, " ").trim();
    goi = [];
    if (caCau) daGui.push(caCau);
  };
  return {
    daGui,
    /** Bộ nhận dạng chốt một đoạn */
    doanChot(text: string) {
      if (hen) clearTimeout(hen);
      goi.push(text);
      hen = setTimeout(guiCaCau, CHO_GOM_CAU);
    },
    /** Im lặng đủ lâu → chốt câu */
    imLang() { if (hen) clearTimeout(hen); guiCaCau(); },
  };
}
const doi = (ms: number) => new Promise(r => setTimeout(r, ms));

console.log(`(ngưỡng gom hiện tại: ${CHO_GOM_CAU}ms)\n`);

// ─── Đúng lỗi khách báo: ngừng chưa đầy 2 giây giữa câu ───
{
  const m = tao();
  m.doanChot("cho xem bếp");
  await doi(1800);                    // ngừng 1.8s — đúng nhịp khách báo bị cắt
  m.doanChot("cosmo gen 2");
  m.imLang();
  kiem("ngừng 1.8s giữa câu → VẪN là một câu", m.daGui, ["cho xem bếp cosmo gen 2"]);
}

// ─── Ngừng ngắn, kiểu nói liền mạch ───
{
  const m = tao();
  m.doanChot("lô 42");
  await doi(300);
  m.doanChot("giá bao nhiêu");
  m.imLang();
  kiem("ngừng 0.3s → một câu", m.daGui, ["lô 42 giá bao nhiêu"]);
}

// ─── Ba đoạn liên tiếp ───
{
  const m = tao();
  for (const t of ["so sánh", "cosmo gen 2", "với fusion gen 5"]) { m.doanChot(t); await doi(500); }
  m.imLang();
  kiem("ba đoạn → một câu", m.daGui, ["so sánh cosmo gen 2 với fusion gen 5"]);
}

// ─── Hai câu hỏi thật sự tách nhau thì PHẢI tách ───
{
  const m = tao();
  m.doanChot("bếp rộng bao nhiêu");
  await doi(CHO_GOM_CAU + 250);       // để nó tự chốt
  m.doanChot("còn phòng ngủ thì sao");
  m.imLang();
  kiem("nghỉ hẳn giữa hai câu → tách đúng hai", m.daGui,
       ["bếp rộng bao nhiêu", "còn phòng ngủ thì sao"]);
}

// ─── Không đoạn nào bị mất, kể cả khi tới dồn dập ───
{
  const m = tao();
  for (const t of ["một", "hai", "ba", "bốn"]) { m.doanChot(t); await doi(50); }
  m.imLang();
  kiem("bốn đoạn dồn dập → không mất đoạn nào", m.daGui, ["một hai ba bốn"]);
}

// ─── Khoảng trắng thừa được dọn ───
{
  const m = tao();
  m.doanChot("  cho xem   ");
  m.doanChot("  mẫu nhà  ");
  m.imLang();
  kiem("dọn khoảng trắng thừa", m.daGui, ["cho xem mẫu nhà"]);
}

// ─── Không có gì thì không gửi ───
{
  const m = tao();
  m.imLang();
  kiem("không nói gì → không gọi API", m.daGui, []);
}

console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");
process.exit(hong ? 1 : 0);
