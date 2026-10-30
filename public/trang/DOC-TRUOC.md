# Thư mục trang HTML tự dựng

Thả file `.html` vào đây là máy tự thấy và dựng thẻ. **Tên file chính là tên để
gọi**: `Bảng tính trả góp.html` thì sales nói *"mở bảng tính trả góp"* là nó lên TV.

Không có bảng khai báo nào ở giữa, nên không có chỗ nào để quên cập nhật.

## Hai chỗ chứa, dùng như nhau

| Chỗ | Ai thả vào | Khi nào dùng |
|---|---|---|
| `public/trang/` (chỗ này) | người lập trình | trang đi theo gói cài đặt, chắc chắn có |
| SSOT trên Google Drive | người làm nội dung | thả xong bấm **Quét lại** ở màn sale là có thẻ |

Trùng tên thì bản trong dự án thắng — SSOT là ổ mạng, mất kết nối là mất file.

## Viết trang thế nào cho vừa TV

- **Khung dựng đứng 9:16.** Trang sẽ chiếm nguyên khung đó, không có thanh cuộn
  của trình duyệt bao quanh. Viết theo chiều dọc, đừng bày hai cột ngang.
- **Chữ to.** Khách ngồi cách TV 75 inch chừng ba mét. Cỡ chữ nhỏ hơn 2% chiều
  cao khung là coi như không đọc được.
- **Tự chứa.** Ảnh, CSS, JavaScript nên nằm luôn trong file. Trang kéo thư viện
  từ internet thì mất mạng là trắng khung giữa buổi tiếp khách.
- **Nền sáng hay tối đều được**, nhưng phải đặt nền rõ ràng — để trong suốt thì
  nó lộ ảnh nhà phía sau và chữ không đọc nổi.

## Điều máy KHÔNG làm

Không nhận URL bất kỳ, chỉ nhận trang của mình. Đo thật hồi 21/10/2026: Facebook,
YouTube dạng `watch?v=`, và mọi URL Google Maps đều **chặn nhúng** — mà hỏng kiểu
đó thì hỏng im lặng, khung trắng trơn trước mặt khách, không một lời báo.

Muốn chiếu video YouTube thì làm một trang ở đây, bên trong nhúng dạng
`youtube.com/embed/…` (dạng này cho nhúng), rồi gọi tên trang.
