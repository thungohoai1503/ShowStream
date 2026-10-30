/**
 * Kiểm tra lệnh so sánh hai mẫu nhà.
 *
 * Vì sao có file này: bài test cũ chỉ hỏi "có ảnh bếp nào không" nên nó vẫn
 * xanh khi màn hình chỉ chiếu bếp của MỘT mẫu — đúng lỗi khách báo. Ở đây bắt
 * buộc hai điều:
 *   1. Đủ cả hai mẫu được nhắc trong câu (không thiếu bên nào)
 *   2. Ảnh xen kẽ Cosmo → Fusion → Cosmo... Slideshow 5 giây/ảnh, gom nhóm
 *      nghĩa là 15 giây đầu chỉ thấy một mẫu — nhìn vào tưởng thiếu mẫu kia.
 *
 * Chạy: server đang bật rồi thì `npm run test:compare`
 */
import WebSocket from "ws";

const CASES: { hoi: string; canCo: string[] }[] = [
  { hoi: "so sánh bếp cosmo gen 2 với bếp fusion gen 5", canCo: ["cosmo", "fusion"] },
  { hoi: "so sánh cosmo gen 2 với fusion gen 5", canCo: ["cosmo", "fusion"] },
  { hoi: "so sánh nội thất cosmo gen 2 và fusion gen 5", canCo: ["cosmo", "fusion"] },
  // Không có chữ "so sánh" — kiểm tra bộ nhận diện không lệ thuộc một từ khóa
  { hoi: "phòng khách cosmo gen 1 và fusion gen 4 khác nhau sao", canCo: ["cosmo", "fusion"] },
];

const mauCuaAnh = (p: string) =>
  (p.match(/(cosmo|fusion|opus|signature|cashmere)/i)?.[1] || "?").toLowerCase();

const ws = new WebSocket("ws://localhost:3000/ws");
await new Promise<void>((r, j) => {
  ws.on("open", () => r());
  ws.on("error", j);
});

let hong = 0;

for (const c of CASES) {
  const nhan: any[] = [];
  const xong = new Promise<void>(res => {
    const h = (d: any) => {
      const m = JSON.parse(d.toString());
      if (m.type !== "analysis") return;
      nhan.push(m);
      if (m.phase === "final") { ws.off("message", h); res(); }
    };
    ws.on("message", h);
  });
  ws.send(JSON.stringify({ type: "analyze", text: c.hoi, latest: c.hoi, currentTopic: "" }));
  await Promise.race([xong, new Promise(r => setTimeout(r, 90_000))]);

  const anh: string[] = nhan[nhan.length - 1]?.images || [];
  const chuoi = anh.map(mauCuaAnh);
  const thieu = c.canCo.filter(m => !chuoi.includes(m));

  // Xen kẽ: trong đoạn đầu — dài bằng 2× số ảnh của mẫu ít ảnh nhất — không được
  // có hai ảnh cùng mẫu nằm liền nhau. Phần đuôi thì cho phép dồn: khi một mẫu
  // có 5 ảnh còn mẫu kia chỉ 4, ảnh dư buộc phải đứng cuối, không tránh được.
  const dem = new Map<string, number>();
  for (const m of chuoi) dem.set(m, (dem.get(m) || 0) + 1);
  const doDaiXenKe = Math.min(...dem.values()) * dem.size;
  const dauXenKe = chuoi.slice(0, doDaiXenKe);
  const gomNhom = dauXenKe.some((m, i) => i > 0 && m === dauXenKe[i - 1]);

  /**
   * CẶP PHÒNG: màn so sánh chia đôi dựng từ trường này, không dựng từ danh sách
   * ảnh nữa. Thiếu nó thì TV quay về lối trộn ảnh chiếu lần lượt từng tấm —
   * khách thấy bếp mẫu này rồi phòng ngủ mẫu kia, không so được gì.
   */
  const cap: { phong: string; anhA: string; anhB: string }[] =
    nhan[nhan.length - 1]?.capSoSanh || [];

  const loi: string[] = [];
  if (!anh.length) loi.push("không có ảnh nào");
  if (!cap.length) loi.push("không có cặp phòng (capSoSanh rỗng)");
  else {
    if (cap.some(x => !x.anhA || !x.anhB)) loi.push("có cặp thiếu một nửa ảnh");
    if (cap.some(x => x.anhA === x.anhB)) loi.push("hai nửa của một cặp trùng ảnh");
    if (cap.some(x => mauCuaAnh(x.anhA) === mauCuaAnh(x.anhB)))
      loi.push("hai nửa cùng một mẫu nhà");
  }
  if (thieu.length) loi.push(`thiếu mẫu: ${thieu.join(", ")}`);
  if (gomNhom) loi.push("ảnh gom theo mẫu, chưa xen kẽ");

  if (loi.length) {
    hong++;
    console.log(`❌ "${c.hoi}"\n   ${loi.join(" | ")}\n   thứ tự: ${chuoi.join(" → ") || "(rỗng)"}`);
  } else {
    console.log(`✅ "${c.hoi}"\n   thứ tự: ${chuoi.join(" → ")}`
      + `\n   cặp phòng: ${cap.map(x => x.phong).join(", ")}`);
  }
  await new Promise(r => setTimeout(r, 2800)); // né bộ chặn spam gọi API
}

ws.close();
console.log(`\n${CASES.length - hong}/${CASES.length} đạt`);
process.exit(hong ? 1 : 0);
