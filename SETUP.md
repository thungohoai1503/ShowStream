# Chatbot V3 — Hướng dẫn cài đặt & cấu hình

## Yêu cầu hệ thống

- Node.js >= 18 (khuyến nghị 20+)
- Trình duyệt Chrome hoặc Edge (bắt buộc cho Web Speech API)
- Microphone (để lắng nghe hội thoại)
- Kết nối internet (để gọi Gemini API)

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

- **Gemini (bắt buộc)**: https://aistudio.google.com/apikey → tạo key miễn phí
- **Claude (tùy chọn)**: https://console.anthropic.com → tạo key (dùng làm fallback khi Gemini lỗi)

## Bước 3: Chạy dev server

```bash
npm run dev
```

Mở trình duyệt Chrome/Edge → http://localhost:3000

---

## Cấu trúc thư mục dữ liệu

Thư mục nguồn ảnh nằm tại:
```
OneDrive - Nha Dat Co Ltd/
├── 01_NyAh-PhuDinh/          ← THƯ MỤC GỐC (server tự đọc)
│   ├── an_ninh/
│   │   ├── camera_giam_sat/
│   │   └── khoa_thong_minh/
│   ├── canh_quan/
│   │   ├── khuon_vien/
│   │   ├── san_thuong/
│   │   └── san_vuon/
│   ├── chinh_sach/
│   │   ├── chiet_khau/
│   │   ├── ngan_hang/
│   │   └── thanh_toan/
│   ├── chu_dau_tu/
│   │   └── nha_dat/
│   ├── gia_ban/
│   ├── mat_bang/
│   ├── ngoai_that/
│   │   ├── cosmo_gen_2/
│   │   │   ├── mat_tien/
│   │   │   └── phoi_canh/
│   │   ├── fusion_gen_5/
│   │   │   ├── mat_tien/
│   │   │   └── phoi_canh/
│   │   ├── opus/
│   │   │   ├── mat_tien/
│   │   │   └── phoi_canh/
│   │   └── signature_by_codinachs/
│   │       ├── mat_tien/
│   │       └── phoi_canh/
│   ├── noi_that/
│   │   ├── cosmo_gen_2/
│   │   │   ├── bep/
│   │   │   ├── gara/
│   │   │   ├── khac/
│   │   │   ├── phong_khach/
│   │   │   ├── phong_ngu/
│   │   │   ├── tang_1_gara_phong_khach/
│   │   │   ├── tang_2_lung_phong_ngu_ong_ba/
│   │   │   ├── tang_3_bep_phong_an/
│   │   │   ├── tang_4_master_suite/
│   │   │   ├── tang_5_phong_ngu_tre_em/
│   │   │   ├── tang_6_ban_cong/
│   │   │   └── wc/
│   │   ├── fusion_gen_5/
│   │   │   └── ... (tương tự cosmo_gen_2)
│   │   ├── opus/
│   │   │   └── ...
│   │   ├── signature_by_codinachs/
│   │   │   └── ...
│   │   └── thang_xoan/
│   ├── phap_ly/
│   │   ├── giay_phep/
│   │   └── so_hong/
│   ├── tien_do/
│   │   └── xay_dung/
│   ├── tien_ich/
│   │   ├── cong_vao/
│   │   ├── cong_vien/
│   │   ├── ho_boi/
│   │   ├── landmark_coffee/
│   │   ├── lanscape-khuon-vien-anh-chup/
│   │   ├── san_choi_tre_em/
│   │   └── san_the_thao/
│   ├── tong_quan/
│   └── vi_tri/
│       ├── ban_do/
│       └── duong_di/
│
└── chatbot/
    └── chatbot-v3/                ← PROJECT CODE
```

---

## Quy tắc dữ liệu đầu vào

### Hình ảnh
- Định dạng hỗ trợ: .jpg, .jpeg, .png, .webp, .gif, .svg
- AI Vision phân tích được: .jpg, .jpeg, .png, .webp (tối đa 10MB/ảnh)
- Mỗi folder = 1 chủ đề
- Tên folder dùng snake_case (ví dụ: phong_khach, ho_boi)
- Hệ thống tự chuyển tên thành tiếng Việt (phong_khach → "Phòng khách")
- Folder lồng nhau = chủ đề con (noi_that/cosmo_gen_2/bep → "Nội thất - Cosmo Gen 2 - Bếp")

### File kiến thức (.md)
- Bỏ file .md vào bất kỳ folder chủ đề nào
- Hệ thống tự đọc nội dung, trích xuất tiêu đề và từ khóa
- Từ khóa được merge vào hệ thống phân tích chủ đề
- Ví dụ: tạo file `noi_that/cosmo_gen_2/thong-tin.md` với nội dung:

```markdown
# Cosmo Gen 2

**Diện tích đất**: 80m2 (5x16m)
**Diện tích xây dựng**: 240m2
**Số tầng**: 6 tầng + 1 tầng lửng
**Phong cách**: Hiện đại tối giản

## Đặc điểm nổi bật
- Thang xoắn trung tâm
- Kính cường lực toàn bộ mặt tiền
- Smart home tích hợp
```

---

## Thêm chủ đề mới

1. Tạo folder trong `01_NyAh-PhuDinh/` (ví dụ: `san_golf/`)
2. Copy ảnh vào folder đó
3. (Tùy chọn) Thêm file .md kiến thức
4. Hệ thống tự động:
   - Phát hiện folder/ảnh mới (chokidar file watcher)
   - Rescan cây thư mục
   - Gọi AI Vision phân tích ảnh → rút từ khóa
   - Đọc file .md → trích xuất kiến thức
   - Broadcast cập nhật đến tất cả client
   - Chủ đề mới xuất hiện trên UI ngay lập tức

Không cần restart server, không cần cấu hình thêm.

---

## Sử dụng

### Dashboard (http://localhost:3000)
- **Lắng nghe**: Nhấn nút → cho phép microphone → nói tiếng Việt
- **AI Học**: Nhấn lần đầu để AI Vision phân tích tất cả ảnh trong thư mục
- **Quét lại**: Rescan thư mục nếu cần
- **Xóa**: Xóa lịch sử transcript và phân tích
- Click vào bất kỳ chủ đề nào để xem ảnh
- Slideshow tự động chạy (chọn tốc độ 3s/5s/8s/12s)

### TV Mode
- Nhấn nút "TV Mode" hoặc F11 để fullscreen
- Tối ưu cho TV 75 inch đứng (2160x3840, tỷ lệ 9:16)
- Hiệu ứng crossfade mượt giữa các slide
- Hiển thị transcript real-time ở trên màn hình
- Tên chủ đề + mô tả ở dưới
- Điều khiển bằng bàn phím:
  - → hoặc Space: slide tiếp
  - ←: slide trước
  - Esc: thoát fullscreen

### Khi tư vấn viên nói chuyện
1. Chatbot lắng nghe hội thoại (Web Speech API)
2. Sau 2.5 giây im lặng → gửi transcript cho AI phân tích
3. AI xác định chủ đề (Gemini → Claude fallback → heuristic)
4. UI tự chuyển sang chủ đề đó, hiển thị ảnh tương ứng
5. TV tự cập nhật slideshow theo chủ đề mới

---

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

| Dịch vụ         | Chi phí                    | Ghi chú                              |
|------------------|---------------------------|---------------------------------------|
| Web Speech API   | Miễn phí                  | Chạy trên trình duyệt, không cần API |
| Gemini 2.0 Flash | Miễn phí (free tier)      | 15 requests/phút, 1M tokens/ngày     |
| Gemini Vision    | Miễn phí (free tier)      | Chỉ chạy 1 lần rồi cache             |
| Claude (fallback)| $3/1M input tokens        | Hầu như không dùng nếu Gemini ổn     |

**Tổng chi phí vận hành: $0/tháng** (trong giới hạn free tier)

---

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
| Ảnh không hiển thị | Kiểm tra đường dẫn thư mục 01_NyAh-PhuDinh có đúng vị trí |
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
3. Chép file `.env` từ máy cũ sang. **Mở Explorer tới thư mục SSOT, copy đường dẫn
   thật rồi thêm dòng `SSOT_DIR=...`** — ổ Drive ở máy này có thể không phải `G:`.
4. Chạy `ShowStream.cmd`. Dòng `📁` lúc khởi động phải in ra đường dẫn SSOT; in ra
   rỗng là Drive chưa đồng bộ hoặc `SSOT_DIR` sai.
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
