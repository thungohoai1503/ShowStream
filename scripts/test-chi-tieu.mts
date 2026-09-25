/**
 * Kiểm bộ đếm chi tiêu — chạy offline, không gọi API đồng nào.
 *   npm run test:tien
 */
import { spawnSync } from "node:child_process";
import { ghiNhan, daTieu, hetTien, phaiTietKiem, loiNhac, datLaiChoKiemThu, TRAN_NGAY, NGUONG_MEM, CO_TRAN } from "../chi-tieu.ts";

/**
 * Trần đọc từ biến môi trường LÚC NẠP MODULE, nên không đổi được giữa chừng.
 * Muốn kiểm cả hai chế độ thì phải hai tiến trình: lượt này chạy chế độ mặc định
 * (không trần), rồi gọi lại chính file này với TRAN_CHI_TIEU_NGAY=5.
 */
const CHE_DO_CO_TRAN = process.argv.includes("cotran");

let hong = 0;
const kiem = (ten: string, thuc: unknown, mong: unknown) => {
  const a = JSON.stringify(thuc), b = JSON.stringify(mong);
  if (a === b) console.log(`✅ ${ten}`);
  else { hong++; console.log(`❌ ${ten}\n   được : ${a}\n   mong  : ${b}`); }
};
const gan = (ten: string, thuc: number, mong: number, sai = 1e-9) => {
  if (Math.abs(thuc - mong) < sai) console.log(`✅ ${ten}`);
  else { hong++; console.log(`❌ ${ten}\n   được : ${thuc}\n   mong  : ${mong}`); }
};

console.log(CO_TRAN
  ? `(chế độ CÓ trần ${TRAN_NGAY}$/ngày, ngưỡng mềm ${NGUONG_MEM}$)\n`
  : `(chế độ mặc định: KHÔNG trần)\n`);

// ─── Quy đổi token ra tiền, đối chiếu bảng giá Anthropic ───
datLaiChoKiemThu();
// Opus: đầu vào 5$/triệu, đầu ra 25$/triệu
gan("Opus 1tr vào + 1tr ra = 30$", ghiNhan("claude-opus-5", { input_tokens: 1e6, output_tokens: 1e6 }), 30);

datLaiChoKiemThu();
// Haiku: 1$ và 5$ → rẻ hơn Opus đúng 5 lần
gan("Haiku 1tr vào + 1tr ra = 6$", ghiNhan("claude-haiku-4-5", { input_tokens: 1e6, output_tokens: 1e6 }), 6);

datLaiChoKiemThu();
// Đọc lại bộ nhớ đệm chỉ tính 10% giá đầu vào
gan("Opus 1tr token đọc cache = 0.5$", ghiNhan("claude-opus-5", { cache_read_input_tokens: 1e6 }), 0.5);

datLaiChoKiemThu();
// Ghi bộ nhớ đệm 1 giờ tính gấp đôi
gan("Opus 1tr token ghi cache = 10$", ghiNhan("claude-opus-5", { cache_creation_input_tokens: 1e6 }), 10);

datLaiChoKiemThu();
// Model lạ → tính theo giá Opus, thà ước cao còn hơn vượt trần mà không biết
gan("model lạ tính theo giá Opus", ghiNhan("model-la-hoac", { output_tokens: 1e6 }), 25);

// ─── Cộng dồn và đếm lượt ───
datLaiChoKiemThu();
for (let i = 0; i < 3; i++) ghiNhan("claude-haiku-4-5", { output_tokens: 1e5 });
gan("ba lượt Haiku cộng dồn", daTieu().do, 1.5);
kiem("  đếm đủ 3 lượt", daTieu().soLan, 3);

// ─── Sang ngày mới thì bắt đầu lại ───
datLaiChoKiemThu({ ngay: "2020-01-01", do: 999 });
kiem("sổ của hôm qua không tính vào hôm nay", daTieu().do, 0);

if (!CHE_DO_CO_TRAN) {
  // ─── Mặc định: không trần, tiêu bao nhiêu cũng không bị chặn ───
  kiem("mặc định KHÔNG đặt trần", CO_TRAN, false);
  datLaiChoKiemThu({ do: 999 });
  kiem("tiêu 999$ vẫn không bị chặn", [phaiTietKiem(), hetTien()], [false, false]);
  kiem("  và không nhắc gì sales", loiNhac(), null);
} else {
  // ─── Đặt trần thì hai nấc chặn phải chạy đúng như trước ───
  kiem("có đặt trần", [CO_TRAN, TRAN_NGAY], [true, 5]);

  datLaiChoKiemThu();
  kiem("mới mở máy: chưa cần tiết kiệm", [phaiTietKiem(), hetTien()], [false, false]);
  kiem("  chưa có lời nhắc nào", loiNhac(), null);

  datLaiChoKiemThu({ do: NGUONG_MEM });
  kiem("chạm ngưỡng mềm: tiết kiệm nhưng VẪN trả lời", [phaiTietKiem(), hetTien()], [true, false]);
  kiem("  có nhắc nhở cho sales", typeof loiNhac(), "string");

  datLaiChoKiemThu({ do: TRAN_NGAY });
  kiem("chạm trần cứng: ngừng gọi API", [phaiTietKiem(), hetTien()], [true, true]);

  datLaiChoKiemThu({ do: TRAN_NGAY - 0.001 });
  kiem("sát trần nhưng chưa chạm → vẫn gọi", hetTien(), false);

  datLaiChoKiemThu({ ngay: "2020-01-01", do: 999 });
  kiem("sổ hôm qua không làm chạm trần hôm nay", hetTien(), false);

  kiem("ngưỡng mềm thấp hơn trần", NGUONG_MEM < TRAN_NGAY, true);
}

console.log(hong ? `\n${hong} phép kiểm HỎNG` : "\nTất cả đạt");

// Chạy tiếp lượt hai cho chế độ có trần
if (!CHE_DO_CO_TRAN && hong === 0) {
  console.log("\n─── chạy lại với TRAN_CHI_TIEU_NGAY=5 ───\n");
  const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], "cotran"], {
    stdio: "inherit",
    env: { ...process.env, TRAN_CHI_TIEU_NGAY: "5" },
  });
  process.exit(r.status ?? 1);
}
process.exit(hong ? 1 : 0);
