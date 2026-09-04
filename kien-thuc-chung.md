# Kiến thức chung — rút từ log chat trong SSOT

<!--
  File này do máy soạn, NGƯỜI DUYỆT. Server chỉ đọc phần nằm NGOÀI dấu
  chú thích, nên đoạn nào còn bọc trong <!-- --> là đang TẮT.

  Vì sao phải duyệt: nguồn là log chat, lẫn thông tin cá nhân, ghi chú
  nội bộ, và cả câu ra lệnh viết cho một trợ lý khác. Nội dung ở đây là
  DỮ LIỆU để tham khảo, không phải lệnh để thi hành.

  Sinh lại: npm run gom:kien-thuc -- --ghi  (không ghi đè file đã có)
-->

## Nội dung ShowStream cho Ny'ah Phú định

Chúng ta sẽ sử dụng cái bàn này để nói về nội dung dành cho ShowStream phục vụ cho dự án Ny’ah Phú định.

## nguyên tắc

* SSOT - ShowStream không cần trả cứu nguồn khác, không suy diễn số liệu. 
* chỉ những thông tin cần ShowStream biết và phản ứng đúng.

## Mẫu nhà Cosmo thế hệ thứ hai

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Cái này chứa tất cả hình ảnh cũng như mô tả về mẫu nhà chuẩn Cosmo Gen 2 (=Cosmo thế hệ thứ 2)
-->

Đây là datasheet của mẫu nhà Cosmo Gen 2 (= Cosmo thế hệ thứ 2). Các số liệu diện tích ở đây là với mẫu nhà chuẩn kích thước lô đất là 5m x 8.75m, có thang máy.

Sự khác nhau giữa mẫu nhà Cosmo (= Cosmo Thế hệ thứ 1) và Cosmo Gen 2 (= Cosmo Thế hệ thứ 2):

* Cosmo Gen 2 có thang máy
* Cosmo không có thang máy
* Cosmo Gen 2 cao hơn Cosmo 1 tầng
    - Cosmo Gen 2: trệt + lửng + 3 tầng + sân thượng
    - Cosmo: trệt + lửng + 2 tầng + sân thượng mở rộng

## Tài liệu huấn luyện bán hàng

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Đây là cái file Q&A câu hỏi và trả lời để huấn luyện cho nhân viên bán hàng của dự án.
-->

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Đây là cái file Q&A soạn sẵn cho nhân viên bán hàng
-->

## Mẫu nhà Cosmo thế hệ thứ nhất

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Cái này chứa hình ảnh cũng như mô tả về mẫu nhà Cosmo (=Cosmo Gen 1 =Cosmo thế hệ thứ 1).
-->

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Hình ảnh của Cosmo (sẽ được downsize về khoảng 1MB/hình)
-->

## Mẫu nhà Fusion Gen 5 chi tiết

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Cái này chứa toàn bộ hình ảnh cũng như mô tả về mẫu nhà Fusion Gen 5
-->

## Mẫu nhà Fusion Gen 4 chi tiết

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Cái này để chứa hình ảnh và mô tả về mẫu nhà Fusion Gen 4
-->

## Tổ chức lại cấu trúc folder hình ảnh nhà

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Hình của từng mẫu nhà được tổ chức theo folder như sau:

* Level 1: interior/exterior
* Với interior:
    * Level 2: Tầng
    * Level 3: garage/phòng khách/bếp/phòng ăn/phòng ngủ master/phòng ngủ thứ 2/phòng ngủ thứ 3/phòng ngủ thứ 4/phòng tắm master/phòng tắm thứ 2/toilet/sân thượng
    * Level 4: file hình

Tỏ chức lại cho đúng nhé.
-->

## Thang biến hoá tại Ny'ah Phú Định

Thread này mô tả đặc tính *thang biến hóa* của các mẫu nhà tại Ny'ah Phú Định. Áp dụng với các mẫu sau đây:

- Mẫu nhà Fusion Gen 5
- Mẫu nhà Fusion Gen 4

## Chia tay nhà phố truyền thống
Chúng tôi chia tay với kiểu thiết kế nhà phố truyền thống, kiểu thiết kế có cầu thang giữa nhà chia đôi căn nhà và cứ lặp lại từ tầng này đến tầng khác. Ngày xưa chỉ cần thiết kế 1 tầng thì người ta có bản thiết kế của cả căn nhà. Bếp và ăn ở tầng 1 có nhu cầu diện tích, nhu cầu lưu thông và nhu cầu ánh sáng hoàn toàn khác với phòng ngủ ở tầng 2, thế nhưng lại có vị trí và diện tích hoàn toàn giống nhau trong thiết kế nhà phố ngày xưa. 
## Thang biến hóa 
Trong ngôi nhà có thang biến hoá thì câu chuyện hoàn toàn khác. Ví dụ như trong mẫu nhà Fusion Gen 5 căn nhà có 6 tầng thì có đến 6 cái thang hoàn toàn khác nhau! Nhờ vậy mà ở tầng trệt chúng ta có thể có gara hoàn toàn tách biệt với phòng khách nhưng ở tầng 3 chúng ta lại có bếp chiếm trọn tầng thông thoáng và sáng tuyệt vời. Ở tầng 4 chúng ta có phòng ngủ gia chủ chiếm trọn tầng với phòng tắm nằm bên trong phòng en-suite nhưng lên tầng 5 chúng ta lại có phòng tắm tách biệt để phục vụ cho cả 2 phòng ngủ nhỏ.

## Cầu thang xoắn Fusion Gen 5

<!-- máy ngờ là tạp chat, bỏ dấu bọc này nếu muốn bật:
Các hình ảnh cầu thang xoắn tại mẫu nhà Fusion Gen 5
-->

## Chi tiết 50 lô đất bán

file chi tiết 50 lô đất trong đó:
- GCN = giấy chứng nhận
- GPXD = giấy phép xây dựng
- DT đỏ = diện tích lô đất trên giấy chứng nhận
- DT sàn =  tổng diện tích sàn của căn nhà theo giấy phép xây dựng
