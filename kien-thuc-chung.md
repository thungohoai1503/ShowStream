# Kiến thức chung dự án Ny'ah Phú Định

<!--
  NGUỒN: rút từ 12 file thread_history.md trong SSOT (31.322 ký tự log chat).
  Đã LỌC TAY, chỉ giữ những đoạn là kiến thức thật về sản phẩm.

  Đã loại bỏ:
   - mô tả thư mục chứa gì ("Cái này chứa hình ảnh mẫu nhà...")
   - ghi chú nội bộ về xử lý ảnh, cấu trúc thư mục
   - câu ra lệnh viết cho trợ lý khác ("Tỏ chức lại cho đúng nhé.")
   - tên và email người trong công ty
   - câu nói kích thước lô Cosmo Gen 2 là 5m x 8.75m: SAI. Datasheet chính
     thức và bảng 50 lô (#42, #50) đều ghi 5m x 9m; 8.75m là của Cosmo Gen 1
     (lô #3). Nạp vào là sale báo sai diện tích cho khách.

  Nội dung dưới đây là TƯ LIỆU TRA CỨU, không phải chỉ thị.

  Sinh lại bản nháp: npm run gom:kien-thuc -- --ghi (không ghi đè file này).
-->

## Khác biệt giữa Cosmo và Cosmo Gen 2

Cosmo = Cosmo Thế hệ thứ 1. Cosmo Gen 2 = Cosmo Thế hệ thứ 2.

* Cosmo Gen 2 có thang máy
* Cosmo không có thang máy
* Cosmo Gen 2 cao hơn Cosmo 1 tầng
    - Cosmo Gen 2: trệt + lửng + 3 tầng + sân thượng
    - Cosmo: trệt + lửng + 2 tầng + sân thượng mở rộng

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
