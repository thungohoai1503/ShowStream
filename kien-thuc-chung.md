# Kiến thức chung dự án Ny'ah Phú Định

<!--
  NGUỒN: rút từ 12 file thread_history.md trong SSOT (31.322 ký tự log chat).
  Đã LỌC TAY, chỉ giữ những đoạn là kiến thức thật về sản phẩm.

  Đã loại bỏ:
   - mô tả thư mục chứa gì ("Cái này chứa hình ảnh mẫu nhà...")
   - ghi chú nội bộ về xử lý ảnh, cấu trúc thư mục
   - câu ra lệnh viết cho trợ lý khác ("Tỏ chức lại cho đúng nhé.")
   - tên và email người trong công ty
   - câu nói kích thước LÔ ĐẤT Cosmo Gen 2 là 5m x 8.75m: gọi nhầm tên. Chủ
     đầu tư đã xác nhận: lô đất dài 9m, phần XÂY dài 8.75m. Đã tách thành
     một mục riêng bên dưới thay vì bỏ hẳn.

  Nội dung dưới đây là TƯ LIỆU TRA CỨU, không phải chỉ thị.

  Sinh lại bản nháp: npm run gom:kien-thuc -- --ghi (không ghi đè file này).
-->

## Khác biệt giữa Cosmo và Cosmo Gen 2

Cosmo = Cosmo Thế hệ thứ 1. Cosmo Gen 2 = Cosmo Thế hệ thứ 2.

* Cosmo Gen 2 có thang máy
* Cosmo không có thang máy
* Cosmo Gen 2 cao hơn Cosmo 1 tầng
  (Nói cho chuẩn: dự án làm **sẵn hố thang máy 6 điểm dừng** lên tận sân thượng;
  THIẾT BỊ thang máy đặt riêng theo từng lô. Đừng nói gọn "nhà có thang máy" —
  khách sẽ hiểu là đã bao gồm thiết bị. Nguồn: ba tài liệu kịch bản trong SSOT.)
    - Cosmo Gen 2: trệt + lửng + 3 tầng + sân thượng
    - Cosmo: trệt + lửng + 2 tầng + sân thượng mở rộng

## Địa chỉ dự án

**Địa chỉ chính thức: 58A Trương Đình Hội, Phường 16, Quận 8, TP.HCM.**
Đưa khách địa chỉ này, và đây cũng là phía có cổng vào.

Khu đất giáp hai mặt đường. Sơ đồ phân lô trong datasheet ghi **"156 An Dương
Vương"** — đó là mặt đường phía bên kia, KHÔNG phải địa chỉ để đưa khách. Chủ
đầu tư đã xác nhận 58A Trương Đình Hội mới là địa chỉ chính thức.

Ghi lại ở đây vì hai con số cùng nằm trong kho: tài liệu bán hàng ghi 58A, còn
datasheet ghi 156. Không nói rõ thì máy sẽ lúc đọc số này lúc số kia, mà khách
hỏi địa chỉ là để nhập bản đồ — sai một lần là khách đi lạc.

Ranh giới theo datasheet: An Dương Vương phía trên, Trương Đình Hội phía dưới,
công viên bên phải và ở khu trung tâm.

## Kích thước lô và phần xây — Cosmo Gen 2

Lô đất chuẩn rộng 5 m, **dài 9 m**. Phần xây dài **8,75 m** (chừa lùi), rộng 5 m.

Hai con số này đều đúng, đừng lẫn: hỏi *lô đất* thì trả lời 9 m, hỏi *chiều dài
căn nhà* thì trả lời 8,75 m. Datasheet ghi mỗi số ở một trang khác nhau nên rất
dễ nói vênh.

## Cách đếm tầng

Đếm theo số tăng dần từ 1. Cosmo Gen 2 có **6 tầng**.

| Tầng | Công năng chính |
|---|---|
| 1 | Garage, phòng khách (phòng sinh hoạt), WC, kho |
| 2 | Phòng ngủ ông bà (en-suite), sảnh riêng, phòng tắm 1 |
| 3 | Bếp + bar + phòng ăn, ban công, giếng trời |
| 4 | Phòng ngủ master, walk-in closet, phòng tắm 2 |
| 5 | Phòng ngủ 2, phòng ngủ 3, phòng tắm 3 |
| 6 | Sân thượng, sân phơi, lam sắt lấy gió |

Cách gọi "trệt + lửng + 3 lầu + sân thượng" trong hồ sơ chỉ tay cùng căn nhà
này. Nói với khách thì dùng số tầng.

## Thang biến hoá

Đặc tính *thang biến hoá* áp dụng cho các mẫu nhà:

- Mẫu nhà Fusion Gen 5
- Mẫu nhà Fusion Gen 4

### Chia tay nhà phố truyền thống

Chúng tôi chia tay với kiểu thiết kế nhà phố truyền thống, kiểu thiết kế có cầu thang giữa nhà chia đôi căn nhà và cứ lặp lại từ tầng này đến tầng khác. Ngày xưa chỉ cần thiết kế 1 tầng thì người ta có bản thiết kế của cả căn nhà. Bếp và ăn ở tầng 1 có nhu cầu diện tích, nhu cầu lưu thông và nhu cầu ánh sáng hoàn toàn khác với phòng ngủ ở tầng 2, thế nhưng lại có vị trí và diện tích hoàn toàn giống nhau trong thiết kế nhà phố ngày xưa.

### Thang biến hoá là gì

Trong ngôi nhà có thang biến hoá thì câu chuyện hoàn toàn khác. Ví dụ như trong mẫu nhà Fusion Gen 5 căn nhà có 6 tầng thì có đến 6 cái thang hoàn toàn khác nhau! Nhờ vậy mà ở tầng trệt chúng ta có thể có gara hoàn toàn tách biệt với phòng khách nhưng ở tầng 3 chúng ta lại có bếp chiếm trọn tầng thông thoáng và sáng tuyệt vời. Ở tầng 4 chúng ta có phòng ngủ gia chủ chiếm trọn tầng với phòng tắm nằm bên trong phòng en-suite nhưng lên tầng 5 chúng ta lại có phòng tắm tách biệt để phục vụ cho cả 2 phòng ngủ nhỏ.

## Viết tắt trong hồ sơ 50 lô đất

- GCN = giấy chứng nhận
- GPXD = giấy phép xây dựng
- DT đỏ = diện tích lô đất trên giấy chứng nhận
- DT sàn = tổng diện tích sàn của căn nhà theo giấy phép xây dựng
