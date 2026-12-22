# Chatbot V3 — Hướng dẫn cài đặt & cấu hình

## Yêu cầu hệ thống

- **Windows** (bộ dò ổ đĩa tìm SSOT và mấy file `.cmd` mở nhanh đều theo Windows)
- Node.js **22 LTS** — hoặc 18, 20, 24. Bản số LẺ (19, 21, 23) thì Vite từ chối
  chạy: `npm install` xong nhưng `npm start` báo lỗi phiên bản, rất khó đoán.
- Trình duyệt Chrome hoặc Edge (bắt buộc cho Web Speech API)
- Microphone (để lắng nghe hội thoại)
- **Google Drive Desktop**, đăng nhập tài khoản có lối tắt thư mục SSOT — đây là
  nguồn ảnh và tài liệu duy nhất; thiếu nó thì máy chạy với kho rỗng
- Kết nối internet (gọi Claude, và Gemini khi Claude lỗi)

---

## Bước 1: Cài đặt dependencies

```bash
cd chatbot-v3
npm install
```

## Bước 2: Tạo file .env

Tạo file `.env` trong thư mục `chatbot-v3/`:

```
GEMINI_API_KEY=your_gemini_api_key_here
ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

### Lấy API key:

- **Anthropic (bắt buộc)**: https://console.anthropic.com → Claude là engine trả lời chính
- **Gemini (nên có)**: https://aistudio.google.com/apikey → chỉ chạy khi Claude lỗi
- **Claude (tùy chọn)**: https://console.anthropic.com → tạo key (dùng làm fallback khi Gemini lỗi)

## Bước 3: Chạy dev server

```bash
npm run dev
```

Mở trình duyệt Chrome/Edge → http://localhost:3000

---

## Cấu trúc thư mục dữ liệu

Nguồn DUY NHẤT là thư mục SSOT trên Google Drive. Hai thư mục OneDrive cũ
(01_NyAh-PhuDinh, 02_Villa-Nyah) đã bị cắt hoàn toàn: không đọc tài liệu, không
đọc ảnh, không phục vụ qua HTTP.

```
G:\.shortcut-targets-by-id\<mã lối tắt>\ShowStream - Ny'ah Phú Định (SSOT)
├── Mẫu nhà Cosmo Gen 2 chi tiết/
│   ├── _msg_ Ảnh trong ngoài mẫu Cosmo Gen 2/
│   │   ├── exterior/                     → chủ đề "Cosmo Gen 2"
│   │   └── interior/
│   │       ├── Tầng 1/                   → "Cosmo Gen 2 - Tầng 1"
│   │       │   ├── bếp/                  → "Cosmo Gen 2 - Tầng 1 - bếp"
│   │       │   └── phòng khách/
│   │       └── Tầng 3/ ...
│   ├── _msg_ Cosmo Gen 2 Datasheet Kỹ Thuật/   (PDF → máy tự OCR sang pdf-md/)
│   └── _thread.md                        (kiến thức, máy tự đọc)
├── Mẫu nhà Cosmo thế hệ thứ nhất/        → "Cosmo Gen 1"
├── Mẫu nhà Fusion Gen 5 chi tiết/        → "Fusion Gen 5"
├── Mẫu nhà Fusion Gen 4 chi tiết/        → "Fusion Gen 4"
├── Cầu thang xoắn Fusion Gen 5/
├── Mặt tiền các phiên bản nhà mẫu/       (thư mục phẳng cũng thành chủ đề)
│   └── _msg_ Mặt tiền so sánh sản phẩm/
│       ├── Cosmo/                        → "Mặt tiền các phiên bản nhà mẫu - Cosmo"
│       └── Fusion/
├── Tài liệu huấn luyện bán hàng/         (chỉ tài liệu, KHÔNG thành chủ đề ảnh)
└── Chi tiết 50 lô đất bán/
```

Máy đọc thư mục theo đúng bốn quy tắc này:

| Thấy gì trong thư mục | Máy hiểu là |
|---|---|
| có `exterior/` hoặc `interior/` | một MẪU NHÀ — tầng và phòng thành chủ đề con |
| có ảnh nhưng không theo khuôn trên | chủ đề thường — thư mục con thành chủ đề con |
| chỉ có .md/.docx/.pdf, không có ảnh | tài liệu kiến thức, không phải chủ đề ảnh |
| tên bắt đầu bằng `_msg_` | lớp bọc của công cụ chat — bỏ qua khi đặt tên chủ đề |

Đổi tên thư mục mẫu nhà vẫn chạy được: máy tìm theo dấu hiệu trong tên ("cosmo"
+ "gen 2") rồi ghi vào log dòng `Thư mục đã đổi tên: X → Y`.

Thư mục SSOT là CHỈ ĐỌC. Mọi thứ máy cần ghi (ảnh thu nhỏ, sổ chi tiêu, chọn ảnh,
slogan) đều nằm trong thư mục dự án.

---

## Quy tắc dữ liệu đầu vào

### Hình ảnh
- Định dạng: .jpg, .jpeg, .png, .webp, .gif, .svg
- AI nhìn được: .jpg, .jpeg, .png, .webp (tối đa 10MB mỗi ảnh)
- Mỗi thư mục có ảnh = một chủ đề; thư mục con = chủ đề con
- Tên thư mục viết tiếng Việt có dấu, đúng như muốn hiện trên màn hình:
  `Tầng 3`, `phòng ngủ master`. Tên thư mục là tên chủ đề, máy không dịch
- Đánh số đầu tên file để quyết thứ tự chiếu: `1. gara_1.jpg`, `2. bep_1.jpg`.
  Máy giữ nguyên thứ tự người đã đánh
- Đặt tên file có nghĩa thì khách hỏi trúng chữ đó là ra đúng ảnh, ví dụ
  `Cosmo Ultra (mẫu bông gió).png` — khách nói "bông gió" là máy lấy đúng tấm

### File kiến thức (.md)
- Bỏ file .md vào thư mục nào trong SSOT cũng được, máy tự đọc
- `thread_history.md` bị bỏ qua: đó là log chat thô, không phải kiến thức
- File PDF được OCR sang .md rồi mới đọc
- Kiến thức đã duyệt cho cả dự án nằm ở `kien-thuc-chung.md` trong thư mục dự án

## Thêm chủ đề mới, thêm mẫu nhà mới

Chỉ cần bỏ thư mục vào SSOT trên Google Drive:

1. Tạo thư mục mới, tên viết như muốn hiện trên màn hình
2. Copy ảnh vào. Muốn chia nhóm thì tạo thư mục con — mỗi thư mục con là một
   chủ đề con
3. Thêm mẫu nhà mới thì tạo `exterior/` và `interior/Tầng N/phòng` bên trong,
   máy sẽ hiểu đó là mẫu nhà và dựng chủ đề theo tầng, theo phòng
4. (Tùy chọn) thêm file .md kiến thức

Máy tự làm phần còn lại trong khoảng 15–20 giây, không phải bấm gì, không phải
khởi động lại:

- Đọc lại cây thư mục (tự quét theo nhịp, xem `SSOT_DO_NHIP`)
- Dựng chủ đề và chủ đề con, chọn 3 ảnh đại diện cho mỗi chủ đề
- Nấu sẵn ảnh thu nhỏ cho ảnh mới
- Nhờ AI nhìn ảnh để rút từ khoá
- Đẩy sang màn sale và TV ngay, không cần tải lại trang

Chờ mãi không thấy thì bấm nút **Quét lại** trên màn sale — cạnh nút mic, có kèm
số chủ đề và số ảnh máy đang thấy. Thường là do Google Drive chưa đồng bộ xuống
máy; mở thư mục đó trong Explorer một lần là Drive kéo về.

**Riêng slogan phải người viết.** Mẫu nhà mới chưa có slogan thì đáy TV để trống,
và log kêu đích danh: `[Slogan] CHƯA CÓ SLOGAN cho: <tên>`. Thêm một dòng vào
`slogan.txt` (tối đa 16 chữ) là xong — mọi tầng và phòng của mẫu đó tự thừa kế.
Slogan là chữ duy nhất máy đưa thẳng lên màn 75 inch trước mặt khách, nên không
để máy tự viết.

## Sử dụng

Ba màn hình, mở bằng ba đường dẫn khác nhau trên CÙNG một máy chủ.

### Màn sale — `http://localhost:3000`

Màn LÁI. Chỉ mở đúng một cửa sổ; hai cửa sổ cùng lái thì TV bị giằng, và ứng dụng
sẽ hiện cảnh báo "Đang có hai cửa sổ điều khiển".

| Phím | Việc |
|---|---|
| **Giữ Enter** | Nghe khi còn giữ, thả ra là phân tích cả câu |
| **Bấm Enter một cái** | Nghe 10 giây rồi tự tắt. Bấm lần nữa để dừng sớm |
| **1–9** | Chiếu ngay ảnh ở ô đó lên TV |
| **+ / −** | Lật tiếp rổ ảnh của hàng đang chiếu, mỗi lần một ảnh |
| **← →** | Ảnh trước / ảnh sau |
| **Space, P, 0** | Khoá hoặc mở khoá slideshow |
| **Home / End** | Ảnh đầu / ảnh cuối |

Trên thanh đầu: nút micro (xanh = đang nghe, đỏ = đang tắt), nút **Quét lại** kèm
số chủ đề và ảnh máy đang thấy, nút **TV Mode**.

Lưới 9 ô là băng chuyền: mỗi hàng một chủ đề, mới nhất ở trên, số phím đi theo
chủ đề. Ô cuối hàng có dải "+N" báo còn bao nhiêu ảnh chưa xem.

Cột giữa là **nhắc bài — chỉ sales thấy, khách không thấy**: tối đa 3 dòng, mỗi
dòng 15 chữ, để liếc lấy ý rồi tự nói theo cách của mình.

### TV cho khách — `?tv=1`

`http://localhost:3000/?tv=1`, hoặc từ TV thì gõ `http://<IP máy chủ>:3000/?tv=1`.

- Chỉ vẽ lại những gì màn sale đẩy sang, không tự quyết gì
- Màn treo dọc mà Windows để ngang thì thêm `&xoay=90` hoặc `&xoay=270`
- Đáy màn hiện **slogan** — câu cố định do người viết, không phải chữ máy sinh
- Không hiện nhắc bài, không hiện hội thoại

### Thẻ bản đồ — khách hỏi "cách chỗ kia bao xa"

Mỗi ô trong lưới 9 ô là một **thẻ**: thường là ảnh, nhưng có thể là thẻ khác loại.
Hiện có thêm **thẻ bản đồ**.

Khách hỏi dự án cách một nơi ngoài dự án bao xa ("cách bệnh viện Chợ Rẫy bao xa",
"gần chợ Bình Tây không") → máy tra đường rồi thêm **một hàng mới** vào lưới, ô đầu
hàng là thẻ ghi số km. Sales **bấm vào thẻ** (hoặc bấm phím số của ô đó) thì TV hiện
bản đồ có vẽ tuyến đường. Bấm `Esc` để gỡ xuống.

**Chỉ ghi quãng đường, không ghi thời gian.** Nguồn đường đi miễn phí không biết kẹt
xe: đo Phú Định → Chợ Rẫy ra 10 phút trong khi thực tế 22 phút. Quãng đường thì khớp
(8,2 so với 8,0 km) nên dùng được, còn số phút thì thà không nói.

Không dùng Google Maps vì Google chặn nhúng (`X-Frame-Options: SAMEORIGIN`) — mọi
URL maps đưa vào khung đều trắng màn. Còn Routes API thì điều khoản cấm dùng nội
dung của họ kèm một bản đồ không phải của Google, tức là lấy tuyến Google vẽ lên
nền mình cũng không được. Máy dùng OpenStreetMap, **không cần khoá API**.

**Chạy được tới đâu khi mất mạng:** 67 câu hay hỏi nhất đã đo sẵn tuyến đường nên
vẽ được ngay cả khi rớt mạng hoàn toàn (3 ms thay vì chờ mạng). Câu ngoài danh
sách thì vẫn cần mạng — xem hai mục dưới.

Toạ độ dự án ghim cứng trong `ban-do.ts` (đổi được bằng `TOA_DO_DU_AN` trong `.env`).
Không tra theo tên: tra "Ny'ah Phú Định" ra một người tên Đinh Văn Phu ở Tây Ninh.

Địa điểm đã tra được lưu ở `ban-do-cache.json` để khỏi tra lại — xoá file đó là máy
tra lại từ đầu.

**200 tiện ích quanh dự án** nằm sẵn trong `tien-ich-quanh-du-an.json`, dựng lại bằng:

```
npm run tao:tien-ich            # bán kính 5 km, 200 chỗ
npm run tao:tien-ich -- 8000 300
```

**67 tuyến đo sẵn** nằm ở `tuyen-san.json`, dựng lại bằng:

```
npm run tao:tuyen-san
```

Gồm: chỗ gần nhất của từng loại tiện ích (cả hai lối hỏi — "chợ" và "chợ gần nhất"),
mấy chỗ ghim tay, và hơn hai chục chung cư/địa điểm khách hay nêu đích danh. Có kho
này thì không phải hỏi Nominatim lẫn OSRM nữa: **3 ms, không cần mạng, và không bao
giờ ra kết quả khác giữa hai lần hỏi**. Chạy lại khi đổi toạ độ dự án, chạy lại
`tao:tien-ich`, hoặc thêm chỗ vào `GHIM_TAY`.

**Thư viện bản đồ phục vụ từ máy**, không kéo từ CDN: `npm run chep:maplibre` chép
MapLibre từ `node_modules` ra `public/lib/`. Bước này tự chạy sau mỗi `npm install`
và trước mỗi `npm run build`, nên bình thường không phải gõ. Mạng chặn cdnjs cũng
không ảnh hưởng gì (CDN vẫn giữ làm lối dự phòng phía sau).

Nhờ 200 tiện ích, máy tra tại chỗ trước khi hỏi mạng: nhanh hơn, không lạc sang tỉnh khác,
và trả lời được cả câu **hỏi theo loại** — "gần đây có bệnh viện nào không" → bệnh
viện gần nhất, không cần khách nêu tên. Khoảng cách trong file là **đường bộ thật**
(đo bằng phép ma trận của OSRM), không phải đường chim bay: Phú Định nằm cạnh sông
nên có chỗ gần chim bay mà phải vòng 12 km qua cầu.

### Bảng theo dõi — `?man=admin`

Chỗ ngồi xem: hội thoại, chủ đề máy nhận ra, ảnh đang chiếu. Không lái được, và
đó là chủ ý — hai nơi cùng lái thì TV giằng nhau.

### Một lượt hỏi đi qua đâu

1. Sales giữ Enter, nói; thả ra là cả lượt được gom thành MỘT câu hỏi
2. Câu đi tới máy chủ, chọn model theo độ khó (Haiku cho câu dễ, Opus cho câu
   so sánh / phủ định / bám ngữ cảnh)
3. Claude trả về: câu trả lời ngắn, chủ đề cần chiếu, danh sách ảnh, và phần
   nhắc bài cho sales
4. Máy chủ kiểm lại: ảnh có thật không, hỏi cả tầng thì nâng lên chủ đề tầng,
   AI bỏ trống thì tra theo tên chủ đề rồi tra theo tên file
5. Màn sale và TV cập nhật cùng lúc

## API Endpoints

| Method | Endpoint              | Mô tả                                    |
|--------|----------------------|-------------------------------------------|
| GET    | /api/health          | Trạng thái hệ thống, API keys, thống kê  |
| GET    | /api/topics          | Danh sách chủ đề + keywords + ảnh         |
| POST   | /api/rescan          | Quét lại thư mục                          |
| POST   | /api/learn           | AI Vision phân tích ảnh + đọc kiến thức   |
| GET    | /api/learn-status    | Tiến trình phân tích                      |
| POST   | /api/analyze         | Phân tích text → chủ đề. Body: {"text":""} |
| GET    | /api/knowledge       | Toàn bộ kiến thức. ?q=... để tìm kiếm     |
| GET    | /api/knowledge/:path | Kiến thức của 1 chủ đề cụ thể            |
| GET    | /api/answer-cache    | Các câu đã lưu đáp án                     |
| POST   | /api/answer-cache/clear | Xoá đáp án đã lưu khi nghi nó giữ câu sai |
| POST   | /api/man-hinh/xoay   | Xoay màn hình thật sang dọc/ngang         |

### WebSocket: /man

Kênh đồng bộ màn chiếu: màn sale đẩy trạng thái, TV và bảng theo dõi vẽ lại.
Giữ lại tin gần nhất nên TV bật sau vẫn có ngay hình đúng.

### WebSocket: /ws

| Hướng   | Type             | Mô tả                                     |
|---------|------------------|--------------------------------------------|
| Client  | analyze          | Gửi text để phân tích: {"type":"analyze","text":"..."} |
| Server  | analyzing        | Đang phân tích                             |
| Server  | analysis         | Kết quả: topic, summary, keywords, confidence, engine |
| Server  | topics-updated   | Thư mục thay đổi, dữ liệu topics mới     |
| Server  | knowledge-updated| File .md mới được phát hiện                |
| Server  | error            | Thông báo lỗi                              |

---

## Chi phí

Số đo thật trên máy showroom, ngày 25/9/2026 — không phải ước lượng:

| Khoản | Tiền |
|---|---|
| Một lượt hỏi đi Haiku (câu dễ) | ~0,9 xu |
| Một lượt hỏi đi Opus (so sánh, câu khó, bám ngữ cảnh) | ~5 xu |
| Một ngày tư vấn bình thường | 2–4 $ |

**85% tiền mỗi lượt là để ĐỌC LẠI prompt**, không phải để AI suy nghĩ: prompt
chứa toàn bộ thư viện ảnh, rổ hàng 50 lô và tài liệu bán hàng, khoảng 75.800
token. Nó được đánh dấu bộ nhớ đệm 1 giờ nên chỉ tính 10% giá đầu vào.

Ba thứ đang giữ chi phí xuống:

- **Bộ nhớ đệm của Anthropic**, 1 giờ. Đệm nguội quá 1 giờ thì lần hỏi sau phải
  GHI lại, mà ghi tính gấp đôi giá vào — khoảng 15 xu, bằng 17 lượt hỏi.
- **Chọn model theo độ khó**: câu tra một con số đi Haiku, câu so sánh / phủ định
  / bám ngữ cảnh / dài quá 12 chữ mới đi Opus.
- **Bộ nhớ đệm câu trả lời của chính dự án**: câu đã hỏi rồi thì lấy lại, không
  gọi API.

Gemini chỉ chạy khi Claude lỗi, và dùng cho phần nhúng vector. Web Speech của
trình duyệt miễn phí; Deepgram tính tiền theo phút, chỉ bật khi đặt khoá.

**Trần chi tiêu ngày: MẶC ĐỊNH KHÔNG CÓ.** Từng đặt 5$/ngày nhưng đã bỏ: trần
chặn đúng vào lúc không được chặn, giữa buổi tư vấn khi khách đang đứng trước
màn hình. Muốn bật lại thì đặt `TRAN_CHI_TIEU_NGAY=5` trong `.env`; khi đó qua
60% trần là mọi câu bị ép xuống Haiku, chạm trần thì ngừng gọi API và màn hình
giữ nguyên. Chi tiêu mỗi lượt vẫn luôn được ghi ra log dù có trần hay không.

## Build production

```bash
npm run build
npm start
```

Output: `dist/server.mjs` (Express server) + `dist/` (Vite static files)

---

## Troubleshooting

| Vấn đề | Giải pháp |
|--------|-----------|
| "Trình duyệt không hỗ trợ Web Speech API" | Dùng Chrome hoặc Edge |
| Microphone không hoạt động | Kiểm tra quyền mic trong trình duyệt |
| Gemini lỗi 429 (rate limit) | Đợi 1 phút, hoặc thêm ANTHROPIC_API_KEY làm fallback |
| Ảnh không hiển thị | Xem lúc khởi động có dòng `[SSOT] Tìm thấy ở ổ X:` không; không có thì Google Drive chưa chạy/chưa đăng nhập đúng tài khoản, hoặc `SSOT_DIR` trong `.env` trỏ sai |
| Thêm ảnh mà không thấy | Đợi ~20 giây, hoặc bấm Quét lại trên màn sale. Kiểm thư mục đã đồng bộ về máy chưa |
| Mất cả một mẫu nhà | Log có dòng `[SSOT] KHÔNG THẤY ảnh của <mẫu>` — thư mục bị đổi tên quá khác hoặc bị xoá |
| Chủ đề mới không xuất hiện | Nhấn "Quét lại" hoặc kiểm tra ảnh có đúng định dạng |
| AI Học không chạy | Kiểm tra GEMINI_API_KEY trong file .env |

---

## Chạy hai khu trong showroom (mỗi quầy một máy chủ)

Hai quầy sale, hai TV, hoạt động độc lập. **Mỗi quầy một máy chủ riêng** — không
phải một máy chủ chung.

Vì sao không dùng một máy chủ cho cả hai: Chrome chỉ cho trang dùng micro khi
trang chạy ở `localhost` hoặc `https`. Máy chủ nằm ở một máy, nên quầy ngồi máy
khác mở qua `http://<IP>:3000` là bị chặn micro — luật của trình duyệt, không
lách được bằng code. Ngoài ra kênh đồng bộ màn chiếu hiện phát cho mọi kết nối,
nên một máy chủ chung sẽ làm TV của quầy A nhảy theo quầy B.

### Máy quầy cần gì

| Thứ | Vì sao |
|---|---|
| Node.js 20+ | chạy máy chủ |
| Google Drive Desktop, đăng nhập tài khoản có lối tắt SSOT | máy chủ đọc ảnh và tài liệu từ ổ Drive |
| Mã nguồn dự án | `git clone` repo riêng, hoặc copy cả thư mục |
| File `.env` với khoá API | KHÔNG nằm trong git, phải chép tay |
| Micro | sale nói, máy nghe |

### Các bước trên máy quầy thứ hai

1. Cài Node.js và Google Drive Desktop, đăng nhập đúng tài khoản, chờ Drive đồng
   bộ xong thư mục SSOT.
2. Lấy mã nguồn, rồi `npm install`.
3. Chép file `.env` từ máy cũ sang. **Không cần sửa đường dẫn SSOT** — máy tự quét
   các ổ đĩa tìm lối tắt của thư mục SSOT, ổ `G:` hay `H:` đều ra.
4. Chạy `ShowStream.cmd`. Lúc khởi động phải thấy dòng `[SSOT] Tìm thấy ở ổ X:`.
   Không thấy thì Google Drive chưa chạy, chưa đăng nhập đúng tài khoản, hoặc chưa
   mở thư mục ShowStream lần nào — lúc đó mới cần khai `SSOT_DIR` trong `.env`.
5. Lần chạy đầu máy nấu sẵn ~300 ảnh thu nhỏ và tự học từ khoá cho chủ đề nào còn
   thiếu — mất vài phút và có gọi AI. Chạy trước giờ mở cửa, đừng chạy lúc có khách.
6. TV của quầy này mở `http://<IP máy quầy này>:3000/?tv=1`. **Đặt IP tĩnh** cho
   máy trong modem, nếu không IP đổi là TV mất kết nối.

### Vận hành hằng ngày

- Mỗi quầy: bấm `ShowStream.cmd` (màn sale) và `ShowStream-TV.cmd` (TV).
- Tắt: `Dung-ShowStream.cmd`, hoặc đóng cửa sổ rồi tắt máy.
- Máy chủ phải thức suốt giờ mở cửa: tắt chế độ ngủ trong Windows.

### Điều gì KHÔNG dùng chung giữa hai máy

- **Sổ chi tiêu AI** và **bộ nhớ đệm câu trả lời**: mỗi máy một sổ riêng. Cùng một
  câu hỏi có thể trả tiền hai lần — dưới 1 xu mỗi lượt nên không đáng kể.
- **Ảnh thu nhỏ** (`.img-cache`): mỗi máy tự nấu.
- Tài liệu và ảnh gốc thì dùng chung, vì cùng đọc một thư mục SSOT trên Drive.

### Cập nhật khi sửa code

Sửa trên máy phát triển → `git push`. Trên từng máy quầy: `git pull` rồi
`npm install` (nếu có gói mới) và khởi động lại bằng `Dung-ShowStream.cmd` +
`ShowStream.cmd`. Hai máy phải cùng một phiên bản, lệch nhau là hai quầy hành xử
khác nhau và rất khó dò.

### Máy không được tự ra con số đường đi

Mọi câu trả lời đi qua `chotQuangDuong()` trong `quang-duong.ts` trước khi lên
màn hình. Lớp này sửa hai thứ:

- **Quãng đường** — con số trong câu chữ bị thay bằng con số ĐO ĐƯỢC từ tuyến
  đường. Đo thật bắt được: máy nói Aeon Bình Tân "3 km" (thật 4,9 km), Bệnh viện
  Chợ Rẫy "4 km" (thật 7,5 km).
- **Thời gian** — mọi mệnh đề có chữ "phút" bị cắt bỏ, không thay gì vào. Nguồn
  đường đi miễn phí không biết kẹt xe: đo thử Phú Định → Chợ Rẫy ra 10 phút
  trong khi thực tế 22 phút.

Không đo được thì bỏ cả câu chứa con số, và sales nhận lời nhắc *"máy chưa đo
được quãng đường — đừng nói con số"*.

Diện tích và kích thước nhà KHÔNG bị đụng tới: `250 m²`, `mặt tiền 5 m` là số
đúng, lấy từ hồ sơ. Lớp lọc chỉ nhắm vào số đường đi.

Câu hỏi khoảng cách luôn ra **màn DATA** (nhãn nhỏ, số to), kể cả khi câu hỏi
không có chữ "bao xa" — trước đây "từ đây tới Aeon thì không xa" cho ra một dải
chữ nằm xoay dọc trên TV, cùng loại câu hỏi mà hai kiểu hiển thị.

Thử: `npm run test:quang-duong` (8 ca, gồm cả hai ca canh diện tích).

### Khi nền bản đồ không về

Trang bản đồ vẽ tuyến ngay khi *kiểu nền* tải xong (~30 ms) chứ không chờ ô nền
— chờ đủ ô thì tuyến 14 km tới sân bay quá 8 giây rồi rơi oan về ảnh ghép. Hệ
quả cũ: nửa giây đầu TV là tờ giấy trắng có một đường xanh, vì kiểu nền
`positron` tự sơn nền trắng trước.

Nay khung bản đồ **hiện dần** khi ô nền đầu tiên về (chậm nhất 2,5 giây thì hiện
dù chưa thấy ô nào, kẻo giấu luôn bản đồ). Khách thấy nền tối của khung rồi bản
đồ hiện ra nguyên vẹn.

Sau 4 giây mà **đã đòi ô nền nhưng không cái nào về** thì hiện dòng *"Không tải
được nền bản đồ — tuyến và số km vẫn đúng"*. Phân biệt với cảnh trang nằm ẩn
(trình duyệt không cấp khung hình nên MapLibre chưa đòi ô nào) — cảnh đó không
báo, vì báo là báo oan.

CHƯA CÓ: nền bản đồ chạy khi mất mạng hẳn. Cả hai lối đều ra mạng ngoài —
`tiles.openfreemap.org` cho nền vector, `tile.openstreetmap.org` cho ảnh ghép.
Muốn offline thật thì phải tải sẵn ô nền quanh Sài Gòn (50–150 MB cho bán kính
15 km) và thêm một bước dựng.

### Rổ hàng 50 lô đọc thẳng từ SSOT

Máy mở `Chi tiết 50 lô đất bán/…/RH v12.xlsx` trong SSOT mỗi lần khởi động (có
nhiều bản thì lấy số hiệu lớn nhất). Trước đây bảng này gõ tay 50 dòng vào
`server.ts` — file trong SSOT cập nhật mà máy vẫn đọc bản cũ, không ai hay cho
tới lúc đứng trước khách.

Đọc .xlsx bằng `docXlsx()` trong `tai-lieu.ts`: .xlsx là file nén, gỡ bằng zlib
có sẵn trong Node y như cách đã làm với .docx — không cài thêm thư viện.

**HAI THƯỚC ĐO, đừng trộn.** SSOT có hai bảng và chúng đo khác nhau:

| | RH v12.xlsx | 05_ThongTinCacLo.md (bảng giá) |
|---|---|---|
| Lô 50 — đất | 57 m² *theo GCN* | 42,92 m² *đất bán* |
| Lô 42 — sàn | 217 m² *theo GPXD* | 250 m² *sàn sử dụng* |

Không phải bảng nào sai: GCN là giấy chứng nhận, GPXD là giấy phép xây dựng, còn
bảng giá ghi diện tích bán và sàn sử dụng. Nên mọi chỗ máy đưa con số rổ hàng ra
đều phải kèm thước đo, và lệnh cho AI ghi rõ *"hỏi giá thì lấy bảng giá"*.

Không đọc được tệp thì rổ hàng để RỖNG, máy trả lời "chưa tra được" — thà vậy
còn hơn đọc một con số không ai bảo chứng.

### Chế độ MỘT MÀN trên điện thoại — `?mot=1`

Điện thoại vừa nghe vừa chiếu, không cần màn sale bên cạnh. Mở:

```
https://<IP-máy-này>:3443/?mot=1
```

Máy chủ in sẵn địa chỉ này lúc khởi động.

**Phải là HTTPS.** Chrome và Safari không cho mở micro trên `http://` ở bất kỳ
địa chỉ nào trừ `localhost` — luật bảo mật của trình duyệt, không sửa bằng code
được. Tạo chứng chỉ một lần bằng `npm run tao:chung-chi`, máy chủ thấy chứng chỉ
trong `.cert/` là tự mở thêm cổng 3443 (cổng 3000 vẫn chạy http như cũ cho TV và
laptop). Lần đầu điện thoại báo *"kết nối không riêng tư"* → Nâng cao → Tiếp tục;
máy nhớ cho các lần sau. Chạy lại script khi đổi wifi hoặc máy đổi IP.

Khác bản hai màn đúng một chỗ:

- **Dải nút chạm** ở mép dưới: nghe / ảnh trước / ảnh sau / gỡ lớp phủ. Vì không
  có phím Enter, Esc hay 1-9. Để mờ 55% và nhỏ — người cầm máy chạm trúng, khách
  ngồi đối diện nhìn vào thì chỉ thấy ảnh.

Màn hình được giữ thức bằng Wake Lock trong lúc đang nghe, xin khoá lúc chạm nút
nghe (trình duyệt chỉ cho xin sau một cử chỉ của người dùng).

### Nhiều dự án — nút chuyển trên màn sale

ShowStream chạy nhiều dự án, **mỗi lúc một dự án**. Đổi bằng cụm nút trên thanh
đầu màn sale, hoặc nói *"chuyển sang dự án CAG"*. Màn sale dọn sạch lưới và lớp
phủ, TV đổi theo. Máy nhớ dự án đang chạy (`du-an/dang-chay.txt`, riêng từng
máy), nên khởi động lại vẫn giữ.

Vì sao không nạp chung: "lô 42" của dự án này và "lô 42" của dự án kia là hai lô
khác nhau. Nạp chung thì mỗi câu hỏi phải đoán khách đang nói dự án nào.

Mỗi dự án là **một thư mục** `du-an/<mã>/`:

| Tệp | Là gì |
|---|---|
| `du-an.json` | tên, cách khách gọi tên, chỗ tìm SSOT, toạ độ, rổ hàng, kịch bản, mô hình 3D, tài liệu không được đọc |
| còn lại | dữ liệu riêng: kiến thức chung, slogan, chọn ảnh, tiện ích quanh dự án, tuyến đo sẵn, các bộ đệm |

Thêm dự án là thêm một thư mục, không sửa code.

| Dự án | SSOT trên Drive | Hiện có |
|---|---|---|
| Ny'ah Phú Định | ShowStream — Ny'ah Phú Định (SSOT) | đủ: ảnh, tài liệu, rổ hàng, bảng giá, bản đồ |
| CAG | Urban Walk app | mới có mô hình 3D — nói *"mở mô hình 3D"* |

Mấy khoá trong `du-an.json` cần biết:

- `toaDo: null` → **tắt hẳn thẻ bản đồ** cho dự án đó. Không đoán: bản đồ đo từ
  sai điểm xuất phát còn hại hơn không có bản đồ.
- `boQuaTaiLieu` → tài liệu trong SSOT **không được đọc** làm kiến thức. Thư mục
  CAG để chung tài liệu yêu cầu kỹ thuật nội bộ (Blender, máy render…) với tư
  liệu dự án — đọc vào thì AI đem chuyện đó kể cho khách.
- `moHinh3D` → tệp HTML 3D trong SSOT, lên kho trang với tên dễ gọi.

Các script tạo dữ liệu (`tao:tien-ich`, `tao:tuyen-san`, `tao:slogan`…) chạy cho
dự án đang chạy; muốn chạy cho dự án khác thì đặt `DU_AN=<mã>`. Ghi đè chỗ tìm
SSOT bằng `SSOT_DIR_<MÃ>` trong `.env` (ví dụ `SSOT_DIR_CAG`).

### Video trong chủ đề — tự phát có tiếng

Thả tệp video vào thư mục chủ đề trong SSOT, cạnh ảnh: máy tự nhận, video thành
**một ô trong hàng** của chủ đề đó, có dấu ▶. Dùng **.mp4 (H.264)** — trình duyệt
nào cũng phát. `.mov` quay từ iPhone hay là mã HEVC, Chrome trên Windows không
phát được.

- Video **luôn có mặt** trong ba ô đầu của hàng, và nằm **cuối hàng**: chủ đề mở
  lên bằng ảnh, băng chạy **tới** ô video thì video tự phát.
- Băng **chờ video phát hết** rồi mới sang ô kế. Bấm phím của ô video thì băng
  dừng ở đó, video phát hết rồi đứng ở khung cuối.

**Tiếng.** Trình duyệt chặn tự phát CÓ TIẾNG khi chưa ai bấm vào trang. Mở TV bằng
`ShowStream-TV.cmd` thì không bị chặn: lối tắt mở TV bằng một hồ sơ Chrome riêng
kèm cờ cho phép tự phát có tiếng (hồ sơ riêng vì Chrome đang mở sẵn sẽ bỏ qua
cờ). Mở TV kiểu khác — gõ địa chỉ, hay TV ở máy khác — thì video vẫn phát nhưng
**không tiếng**, TV hiện *"chạm vào màn hình để bật tiếng"*, và màn sale hiện dải
báo màu cam cho tới khi TV có tiếng lại. Chạm vào TV một lần là có tiếng cả buổi.

### Thẻ TRANG — chiếu một trang HTML tự dựng lên TV

Thả file `.html` vào `public/trang/` (đi theo gói cài đặt) hoặc vào SSOT trên
Google Drive (thả xong bấm **Quét lại** ở màn sale). **Tên file chính là tên để
gọi**: `Bảng tính trả góp.html` thì sales nói *"mở bảng tính trả góp"* là nó lên
TV, không có bảng khai báo nào ở giữa để quên cập nhật. Xem `public/trang/DOC-TRUOC.md`.

Dò tên bằng **luật chữ**, không để AI chọn: đòi đủ chữ của tên trang theo đúng thứ
tự, cho phép chữ chen giữa ("mở bảng tính trả góp lên"). Tên dài khớp trước. AI bịa
tên file rất tự nhiên, mà thẻ trỏ vào file không có thì bấm ra khung trắng.

Nhờ đi bằng luật chữ nên thẻ trang **vẫn chạy khi AI hết hạn mức** — y như thẻ bản đồ.

**Chỉ nhận trang CỦA MÌNH, không nhận URL bất kỳ.** Đo thật hồi 21/10/2026:
Facebook, YouTube dạng `watch?v=` và mọi URL Google Maps đều chặn nhúng, mà hỏng
kiểu đó thì hỏng im lặng — khung trắng trơn trước mặt khách, không một lời báo.
Muốn chiếu YouTube thì làm một trang trong `public/trang/`, bên trong nhúng dạng
`youtube.com/embed/…`.

Đường phục vụ `/trang/<nguồn>/<tên file>` tra trong KHO đã quét chứ không ghép
đường dẫn từ chuỗi người gửi — ghép tay là mở cửa cho `../` leo ra ngoài, mà trang
này nằm ngay cạnh bảng giá và hồ sơ 50 lô. Khung nhúng chạy trong `sandbox`: cho
chạy script (không thì trang tính toán vô dụng) nhưng chặn cửa sổ bật lên và chặn
nó tự điều hướng cả màn TV đi chỗ khác.

### Thẻ LIÊN KẾT — chiếu một link lên TV

Link **rút thẳng từ tài liệu bán hàng trong SSOT**, không để AI nghĩ ra: AI bịa
URL rất tự nhiên và rất giống thật, mà link bịa chiếu lên TV thì khách bấm theo
rồi không ra gì. Tên thẻ lấy từ chữ đứng trước link trong tài liệu —
*"Soi mẫu nhà (3D): https://…"* thành thẻ tên **Soi mẫu nhà (3D)**.

Xem máy rút được gì: `GET /api/lien-ket`.

**Thẻ này KHÔNG tự lên TV** — khác thẻ bản đồ và thẻ trang. Link hay là video, tự
chạy giữa lúc sales đang nói thì tiếng vang ra, khách quay sang nhìn màn hình và
mất mạch tư vấn. Sales bấm số của thẻ khi thấy đúng lúc.

Trước khi dựng thẻ, máy làm hai việc:

1. **Nắn link.** YouTube `watch?v=` → `/embed/`, Google Drive `/view` → `/preview`.
   Không nắn thì mất oan, vì dạng gốc chặn nhúng còn dạng kia thì được.
2. **Hỏi xem trang có cho nhúng không** (`X-Frame-Options`, CSP `frame-ancestors`).
   Chặn thì thẻ ghi rõ *"không chiếu được — mở bằng điện thoại"* và TV hiện lời
   nhắc kèm địa chỉ, chứ không dựng khung rỗng: trang chặn nhúng **hỏng im lặng**,
   khung trắng trơn trước mặt khách và không ai biết tại sao.

**YouTube phải hỏi riêng bằng oEmbed.** Trang `/embed/<id>` của video đã xoá vẫn
trả 200 và vẫn cho nhúng — nhúng vào thì hiện *"Video unavailable"* trên nền đen.
Kiểm header thấy ngon lành mà bấm lên TV lại ra màn báo lỗi. Bắt được thật ngay
lần thử đầu: link *"Soi mẫu nhà (3D)"* trong tài liệu bán hàng trỏ vào một video
**không còn tồn tại**.

Hiện trạng 30/10/2026 — 5 link rút được, chỉ 1 chiếu lên TV được:

| Link | Chiếu được |
|---|---|
| Website chính thức | ✓ |
| Link Google Maps | ✗ `X-Frame-Options: SAMEORIGIN` |
| Datasheet layout Cosmo gen 2 (Google Photos) | ✗ `SAMEORIGIN` |
| Bấm chuông nhà mình (Google Photos) | ✗ `SAMEORIGIN` |
| Soi mẫu nhà (3D) (YouTube) | ✗ video đã bị xoá |

Muốn chiếu được thứ nào trong số bị chặn thì làm một trang trong `public/trang/`
và nhúng dạng cho phép (YouTube `embed`, Drive `preview`) — xem thẻ TRANG ở trên.

### Thử một link trước khi đưa vào tài liệu

Mở `http://localhost:3000/thu-link.html`, dán địa chỉ, bấm **Thử**. Máy chủ đi
hỏi hộ (trình duyệt không đọc được header của trang khác) rồi trả lời ngay là
chiếu lên TV được hay không, kèm lý do nếu không.

Cần vì đa số trang của người khác chặn nhúng — đo trên tài liệu hiện có thì bốn
trên năm link đều chặn. Không thử trước thì phải viết vào tài liệu, bấm Quét
lại, rồi mới biết là hỏng, lại phải xoá đi.

Trang cũng in **link đã nắn** khi nó khác link dán vào: YouTube dạng `watch` được
đổi sang dạng `embed`, không nói ra thì tưởng máy mở nhầm.

Đường API phía sau: `GET /api/thu-link?url=…`

### Nền bản đồ chạy khi mất mạng

```bash
npm run tai:nen            # đếm thử, không tải
npm run tai:nen -- tai     # tải thật, khoảng 21 MB
```

Tải ô nền dạng vector, kiểu nền, bộ biểu tượng và bộ chữ của OpenFreeMap về
`public/nen/`. Trang bản đồ tự thấy và dùng; không có thì ra mạng như cũ.

Trước đó tuyến đường và 200 tiện ích đã nằm sẵn trong máy, nhưng **nền** — đường
phố, tên khu — vẫn kéo từ máy chủ ngoài mỗi lần vẽ. Mạng showroom chập một cái là
khách thấy tuyến xanh trôi trên nền trắng.

Chia ba tầng để khỏi tải cả thành phố ở mức phóng to:

| Mức phóng | Bán kính | Số ô |
|---|---|---|
| z9–z11 | 60 km | 74 |
| z12 | 36 km | 72 |
| z13–z15 | 8 km | 286 |

Lùi xa để nhìn cả tuyến 33 km thì khung nhìn còn rộng hơn chính tuyến đó, nên mức
thấp phải phủ rộng hơn hẳn — thiếu ô ở rìa là bốn góc màn trắng bệch.

Chạy lại khi nào: đổi toạ độ dự án, hoặc muốn phủ xa hơn (sửa `TANG` trong
`scripts/tai-nen-ban-do.mts`). Tải lại chỉ lấy ô còn thiếu, ô đã có thì bỏ qua.

**Đường dẫn ô nền phải tuyệt đối** — MapLibre tải ô trong một luồng phụ, mà luồng
phụ không có trang nào làm gốc để hiểu `/nen/...` là ở đâu. Trang tự ghép
`location.origin` lúc nạp, nên cùng một bản chạy được ở localhost, ở IP mạng nội
bộ và ở cổng https. Để tương đối thì nó báo lỗi ở chỗ không ai thấy: bản đồ vẫn
vẽ được tuyến, chỉ mỗi nền trắng trơn.

`public/nen/` nằm trong `.gitignore` — 21 MB bản sao tải về, dựng lại được.
