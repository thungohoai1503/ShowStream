/**
 * Thử chốt chặn quãng đường: npm run test:quang-duong
 *
 * Nạp THẲNG hàm thật từ quang-duong.ts, không chép lại regex sang đây — mấy bài
 * thử chép tay trước kia có lần lệch với bản thật mà không ai hay.
 *
 * Số đo trong các ca dưới đây lấy từ tuyen-san.json (kho tuyến đo sẵn), còn câu
 * trả lời lấy nguyên văn từ answer-cache.json ngày 29/10 — tức là máy đã nói
 * đúng mấy câu này trước mặt khách.
 */
import { chotQuangDuong } from "../quang-duong.ts";

interface Ca {
  ten: string;
  cau: string;
  hoi: string;
  the?: { ten: string; km: number };
  mongDoi: { cau: string; so?: string; nhac?: boolean };
}

const CA: Ca[] = [
  {
    ten: "Thẻ VỊ TRÍ dự án (0 km) → giữ câu AI, không dựng \"0 m\"",
    cau: "Villa Ny'ah tại xã Phước Lý, cửa ngõ Tây Nam TP.HCM, kế cận Bình Chánh.",
    hoi: "dự án nằm ở đâu",
    the: { ten: "Villa Ny'ah", km: 0 },
    mongDoi: { cau: "Villa Ny'ah tại xã Phước Lý, cửa ngõ Tây Nam TP.HCM, kế cận Bình Chánh." },
  },
  {
    ten: "Không số mà sai (\"ngay cạnh\" khi đo 12,4 km) → dựng từ thẻ",
    cau: "Chợ Bình Điền cách Villa Ny'ah ngay cạnh, kết nối thuận tiện qua Bình Chánh.",
    hoi: "từ chợ bình điền về dự án bao xa",
    the: { ten: "Chợ Bình Điền, Quản Trọng Linh, Khu phố 28", km: 12.4 },
    mongDoi: { cau: "Từ Chợ Bình Điền về dự án khoảng 12,4 km.", so: "12,4 km" },
  },
  {
    ten: "Hỏi đi đường nào, AI kể cầu sai hướng → số km + mời xem bản đồ",
    cau: "Từ Quận 7 qua cầu Phú Mỹ, Bình Chánh rồi vào Phước Lý.",
    hoi: "từ quận 7 về dự án đi đường nào",
    the: { ten: "Quận 7, Thành phố Hồ Chí Minh", km: 26.4 },
    mongDoi: { cau: "Từ Quận 7 về dự án khoảng 26,4 km, đường đi đang hiện trên bản đồ.", so: "26,4 km" },
  },
  {
    ten: "Lộ trình AI tự thêm (cầu Rạch Chiếc) → bỏ mệnh đề, giữ số",
    cau: "Chợ Bình Điền cách dự án khoảng 12,4 km, đi qua cầu Rạch Chiếc.",
    hoi: "từ chợ bình điền về dự án bao xa",
    the: { ten: "Chợ Bình Điền, Quản Trọng Linh, Khu phố 28", km: 12.4 },
    mongDoi: { cau: "Chợ Bình Điền cách dự án khoảng 12,4 km.", so: "12,4 km" },
  },
  {
    ten: "Lộ trình theo quốc lộ + phút → bỏ cả hai",
    cau: "Từ quận 8 về dự án khoảng 15 km, chủ yếu theo QL50, mất 30 phút.",
    hoi: "từ quận 8 về dự án bao xa",
    the: { ten: "Quận 8, Thành phố Hồ Chí Minh", km: 14.2 },
    mongDoi: { cau: "Từ quận 8 về dự án khoảng 14,2 km.", so: "14,2 km" },
  },
  {
    ten: "Lộ trình giữa câu, trước con số → dựng từ thẻ, không cuốn mất km",
    cau: "Qua cầu Kênh Tẻ về dự án khoảng 9 km.",
    hoi: "từ quận 7 về dự án bao xa",
    the: { ten: "Quận 7, Thành phố Hồ Chí Minh", km: 9.8 },
    mongDoi: { cau: "Từ Quận 7 về dự án khoảng 9,8 km.", so: "9,8 km" },
  },
  {
    ten: "Số bịa + phút, đo được → thay số, cắt phút",
    cau: "Aeon Bình Tân cách dự án khoảng 3 km, mất 8 phút.",
    hoi: "từ đây tới aeon bình tân thì không xa",
    the: { ten: "AEON Mall Bình Tân, Tên Lửa, Khu phố 16", km: 4.6 },
    mongDoi: { cau: "Aeon Bình Tân cách dự án khoảng 4,6 km.", so: "4,6 km" },
  },
  {
    ten: "Lệch 3,5 km — câu nặng nhất bắt được",
    cau: "Từ Ny'ah Phú Định tới Bệnh viện Chợ Rẫy khoảng 4 km, mất 12 phút.",
    hoi: "đi liền từ đây tới bệnh viện chợ rẫy bao xa",
    the: { ten: "Bệnh viện Chợ Rẫy, Hồng Bàng, Khu phố 10", km: 7.5 },
    mongDoi: { cau: "Từ Ny'ah Phú Định tới Bệnh viện Chợ Rẫy khoảng 7,5 km.", so: "7,5 km" },
  },
  {
    ten: "Dưới 1 km thì nói mét, không nói 0,6 km",
    cau: "Chợ Phú Định cách dự án khoảng 600 m, đi bộ chừng 10 phút.",
    hoi: "chợ phú định thì cách đây bao xa nhỉ",
    the: { ten: "Chợ Phú Định", km: 0.62 },
    mongDoi: { cau: "Chợ Phú Định cách dự án khoảng 620 m.", so: "620 m" },
  },
  {
    ten: "Chỉ nói PHÚT, không nói km → ghép quãng đường đo được vào",
    cau: "Từ Q.1 về dự án chỉ 20 phút chạy xe.",
    hoi: "ở đây từ quận 1 đến dự án thì bao xa",
    the: { ten: "Quận 1, Thành phố Hồ Chí Minh, Việt Nam", km: 13.5 },
    mongDoi: { cau: "Từ Q.1 về dự án chỉ 13,5 km.", so: "13,5 km" },
  },
  {
    // Mệnh đề phút nuốt luôn chữ dẫn "đi bộ", nên câu còn lại đọc hơi trúc trắc
    // ("là tới 300 m"). Chấp nhận: vẫn đúng và vẫn hiểu được, mà muốn mượt hơn
    // thì phải viết lại câu của AI — việc đó đắt hơn ích lợi.
    ten: "Chỉ nói phút, dưới 1 km → ghép bằng mét",
    cau: "Chợ ngay cạnh, đi bộ 5 phút là tới.",
    hoi: "chợ gần nhất bao xa",
    the: { ten: "Chợ Phú Định", km: 0.3 },
    mongDoi: { cau: "Chợ Phú Định cách dự án 300 m.", so: "300 m" },
  },
  {
    ten: "Không đo được → bỏ cả câu có số, nhắc sales",
    cau: "Khách sạn Nikko từ Ny'ah Phú Định khoảng 3,5 km, mất 10 phút.",
    hoi: "tôi mới biết về tới khách sạn nikko",
    mongDoi: { cau: "Chưa đo được quãng đường tới nơi này.", nhac: true },
  },
  {
    ten: "Không đo được nhưng còn câu tử tế → giữ phần còn lại",
    cau: "Trường tiểu học Phú Định nằm ngay trong phường. Cách dự án chừng 900 m, đi bộ 12 phút.",
    hoi: "trường tiểu học gần đây",
    mongDoi: { cau: "Trường tiểu học Phú Định nằm ngay trong phường.", nhac: true },
  },
  {
    ten: "Khoảng ước chừng thì thay CẢ CỤM, không để lại đầu khoảng",
    cau: "Dự án cách Đại học Bách Khoa khoảng 3–5 km, đi Võ Văn Kiệt.",
    hoi: "dự án cách đại học bách khoa bao xa",
    the: { ten: "Đại học Bách Khoa, Lý Thường Kiệt", km: 8.9 },
    mongDoi: { cau: "Dự án cách Đại học Bách Khoa khoảng 8,9 km, đi Võ Văn Kiệt.", so: "8,9 km" },
  },
  {
    ten: "DIỆN TÍCH không được đụng vào — 250 m² là số đúng",
    cau: "Lô 50 mẫu Cosmo Gen 2: 42,92 m² đất, 250 m² sàn 6 tầng, giá 11,47 tỷ chưa nội thất.",
    hoi: "cho em xin thông tin lô 50",
    mongDoi: { cau: "Lô 50 mẫu Cosmo Gen 2: 42,92 m² đất, 250 m² sàn 6 tầng, giá 11,47 tỷ chưa nội thất." },
  },
  {
    ten: "KÍCH THƯỚC NHÀ không được đụng vào — mặt tiền 5 m",
    cau: "Mẫu nhà chuẩn mặt tiền 5 m, dài 9 m, sàn sử dụng 250 m².",
    hoi: "nhà rộng bao nhiêu mét",
    mongDoi: { cau: "Mẫu nhà chuẩn mặt tiền 5 m, dài 9 m, sàn sử dụng 250 m²." },
  },
  {
    ten: "GẦN ĐÂY CÓ CHỢ: máy bịa tên chợ khác thẻ → dựng lại câu từ thẻ",
    cau: "Có chợ Phước Lý gần dự án, tiện mua sắm hàng ngày.",
    hoi: "gần đây có chợ không",
    the: { ten: "Chợ Long Thượng (chợ gần nhất)", km: 1.3 },
    mongDoi: { cau: "Chợ Long Thượng cách dự án 1,3 km.", so: "1,3 km" },
  },
  {
    ten: "GẦN NHẤT: máy nói ĐÚNG tên trên thẻ thì giữ câu của máy",
    cau: "Chợ Long Thượng là chợ gần dự án nhất, cách khoảng 2 km.",
    hoi: "chợ gần nhất ở đâu",
    the: { ten: "Chợ Long Thượng (chợ gần nhất)", km: 1.3 },
    mongDoi: { cau: "Chợ Long Thượng là chợ gần dự án nhất, cách khoảng 1,3 km.", so: "1,3 km" },
  },
  {
    ten: "Tên dài: câu đọc cho khách giữ ĐỦ tên, chỉ ô số liệu mới cắt",
    cau: "Trường THCS Phước Lý ngay gần dự án.",
    hoi: "trường học gần nhất ở đâu",
    the: { ten: "Trường Trung học cơ sở Tân Quý Tây (trường học gần nhất)", km: 3.6 },
    mongDoi: { cau: "Trường Trung học cơ sở Tân Quý Tây cách dự án 3,6 km.", so: "3,6 km" },
  },
  {
    ten: "Câu không dính gì tới đường đi thì để yên",
    cau: "Sổ hồng riêng từng căn, sở hữu vĩnh viễn.",
    hoi: "pháp lý thế nào",
    mongDoi: { cau: "Sổ hồng riêng từng căn, sở hữu vĩnh viễn." },
  },
];

let truot = 0;
for (const c of CA) {
  const kq = chotQuangDuong(c.cau, c.the, c.hoi);
  const loi: string[] = [];
  if (kq.cau !== c.mongDoi.cau) loi.push(`câu:\n      mong  ${c.mongDoi.cau}\n      thật  ${kq.cau}`);
  if (c.mongDoi.so && kq.soLieu?.[0]?.giaTri !== c.mongDoi.so)
    loi.push(`số liệu: mong "${c.mongDoi.so}", thật "${kq.soLieu?.[0]?.giaTri}"`);
  if (!c.mongDoi.so && !c.the && kq.soLieu) loi.push("không đo được mà vẫn dựng dòng số liệu");
  if (c.mongDoi.nhac && !kq.ghiChu) loi.push("thiếu lời nhắc cho sales");
  if (/\d+\s*phút/.test(kq.cau || "")) loi.push("CÒN SÓT PHÚT");
  if (loi.length) { truot++; console.error(`✗ ${c.ten}\n   ${loi.join("\n   ")}`); }
  else console.log(`✓ ${c.ten}`);
}
console.log(truot ? `\n${truot}/${CA.length} ca trượt` : `\nTất cả ${CA.length} ca đạt`);
process.exit(truot ? 1 : 0);
