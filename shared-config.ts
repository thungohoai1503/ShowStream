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
