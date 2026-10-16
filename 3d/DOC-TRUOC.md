# Thư mục cho trang 3D

Chép **nguyên cụm** file 3D vào đây, giữ đúng cấu trúc thư mục gốc của nó:

    3d/
      index.html          ← trang chính, ĐẶT ĐÚNG TÊN NÀY
      <mọi thứ đi kèm>    ← .glb .gltf .bin .js .css, thư mục ảnh/texture...

Vài điều quan trọng:

- **Đặt tên trang chính là `index.html`.** Tên khác cũng chạy nhưng phải sửa code,
  mà sửa xong rồi đổi tên file lần nữa là lại hỏng.
- **Giữ nguyên cấu trúc thư mục con.** Trang 3D tham chiếu model/texture theo
  đường dẫn tương đối; gom phẳng hết vào một chỗ là nó không tìm thấy file.
- **Đừng để trên Google Drive.** Ổ ảo đọc chậm, model vài chục MB thì khách ngồi
  chờ. Chỗ này nằm trên ổ cứng thật.

Thư mục này server phục vụ ở `/3d/` — cùng gốc với màn TV, nên gọi thẳng được
hàm trong trang 3D. Xem phần "hợp đồng" (`chiLo`) khi dựng slide 3D.
