/**
 * Hằng số dùng chung cho CẢ server lẫn giao diện.
 *
 * Vì sao tách file: trước đây MAX_DISPLAY_IMAGES được khai báo hai nơi — server.ts
 * và src/App.tsx — cùng bằng 9. Sửa một bên là lệch âm thầm: server gửi 12 ảnh
 * còn giao diện vẫn cắt xuống 9, không báo lỗi gì cả.
 */

/**
 * Tối đa bao nhiêu ảnh mỗi lần chiếu.
 *
 * 9 không phải con số tuỳ ý: sales nhảy tới từng ảnh bằng phím 1-9, mà bàn phím
 * chỉ có 9 phím số (phím 0 dành cho việc khác). Muốn tăng thì phải nghĩ lại cách
 * điều khiển trước.
 */
export const MAX_DISPLAY_IMAGES = 9;

/**
 * Nhịp đổi ảnh, tính bằng giây.
 *
 * 15 giây chứ không phải 5: ảnh trên màn 75 inch là cái để sales CHỈ VÀO trong lúc
 * nói, không phải đoạn phim chạy nền. Đổi 5 giây một tấm thì đang giải thích cái bếp
 * đã bị kéo sang phòng khác, khách phải quay lại nhìn màn hình thay vì nghe.
 *
 * Danh sách chạy từ 5 tới 60 giây để thử được cả hai kiểu bán: nói nhanh lướt nhiều
 * ảnh, hay dừng lâu ở từng ảnh. Sửa ngay ở đây là cả ô chọn lẫn giá trị mặc định
 * đổi theo.
 */
export const NHIP_DOI_ANH = 15;
export const CAC_NHIP_DOI_ANH = [5, 8, 12, 15, 20, 30, 45, 60];

/** Khoá lưu lựa chọn nhịp trong trình duyệt — đặt xong phải giữ qua lần mở sau,
 *  nếu không thì nó là nút bấm chơi chứ không phải cấu hình. */
export const KHOA_NHIP = "nyah.nhipDoiAnh";
