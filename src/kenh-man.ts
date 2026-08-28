/**
 * ĐƯỜNG ĐỒNG BỘ giữa BẢNG ĐIỀU KHIỂN (sales) và MÀN CHIẾU (khách).
 *
 * Chạy SONG SONG hai đường, cùng lúc:
 *
 *   BroadcastChannel  — hai cửa sổ trên CÙNG một máy. Đo được 1ms, không qua
 *                       server, nên không chết theo server.
 *   WebSocket /man    — màn chiếu nằm ở MÁY KHÁC. Đây là đường cho TV tự mở
 *                       trang qua wifi thay vì nhận một luồng video quay lại
 *                       màn laptop: TV render ở đúng độ phân giải của nó, hết
 *                       cảnh phóng to ảnh 450×800 lên panel 4K.
 *
 * Vì sao giữ cả hai chứ không bỏ hẳn BroadcastChannel: laptop cắm HDMI vẫn là
 * cách lắp chính, không có lý do bắt nó đi vòng qua server.
 *
 * Gửi cả hai đường thì bên kia nhận hai lần. Tin "man" là TRẠNG THÁI nên nhận
 * lại vô hại — nhưng "phim" là SỰ KIỆN, bấm một phím mà xử lý hai lần là nhảy
 * hai ảnh. Nên mỗi tin mang một mã riêng, ai thấy rồi thì bỏ qua.
 */

export type TinMan = { loai: string } & Record<string, unknown>;

const TEN_KENH = "showstream-man";
/** Số mã tin gần nhất còn nhớ để chống trùng. Đủ lớn so với nhịp đẩy vài tin/giây. */
const NHO_MA = 200;
/** Mất wifi giữa buổi bán hàng phải tự nối lại — không ai chạy ra TV bấm F5. */
const CHO_NOI_LAI = 1500;

export interface KenhMan {
  gui(m: TinMan): void;
  /** Đăng ký người nhận. Trả về hàm gỡ đăng ký. */
  nghe(fn: (m: TinMan) => void): () => void;
  dong(): void;
}

export function moKenhMan(): KenhMan {
  const toi = Math.random().toString(36).slice(2, 10);
  let dem = 0;

  const nguoiNghe = new Set<(m: TinMan) => void>();
  const daThay = new Set<string>();
  const thuTu: string[] = [];

  const tiepNhan = (m: any) => {
    if (!m || typeof m !== "object" || typeof m.__ma !== "string") return;
    if (m.__tu === toi) return;              // tin của chính mình vọng lại
    if (daThay.has(m.__ma)) return;          // đã nhận rồi qua đường kia
    daThay.add(m.__ma);
    thuTu.push(m.__ma);
    while (thuTu.length > NHO_MA) daThay.delete(thuTu.shift()!);
    for (const fn of nguoiNghe) fn(m as TinMan);
  };

  // ── Đường 1: cùng máy ──
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(TEN_KENH) : null;
  bc?.addEventListener("message", (e) => tiepNhan(e.data));

  // ── Đường 2: khác máy ──
  let ws: WebSocket | null = null;
  let hen: ReturnType<typeof setTimeout> | undefined;
  let dongHan = false;

  const noi = () => {
    if (dongHan) return;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const k = new WebSocket(`${proto}//${location.host}/man`);
    ws = k;
    k.onmessage = (e) => { try { tiepNhan(JSON.parse(e.data)); } catch { /* tin hỏng, bỏ */ } };
    k.onclose = () => {
      if (ws === k) ws = null;
      if (!dongHan) hen = setTimeout(noi, CHO_NOI_LAI);
    };
    k.onerror = () => k.close();
  };
  noi();

  return {
    gui(m) {
      const goi = { ...m, __tu: toi, __ma: `${toi}-${++dem}` };
      // postMessage NÉM LỖI nếu kênh đã đóng, và lỗi đó nổ ra giữa lượt render
      // của React. Nuốt nó: đường WS vẫn chạy, mất kênh nội bộ không đáng để
      // sập cả màn hình đang có khách ngồi trước mặt.
      try { bc?.postMessage(goi); } catch { /* kênh đã đóng */ }
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(goi));
    },
    nghe(fn) {
      nguoiNghe.add(fn);
      return () => { nguoiNghe.delete(fn); };
    },
    dong() {
      dongHan = true;
      clearTimeout(hen);
      nguoiNghe.clear();
      bc?.close();
      ws?.close();
    },
  };
}

/**
 * MỘT kênh cho MỘT TRANG, không phải một kênh cho mỗi lần gắn component.
 *
 * Lúc đầu tôi để App tự mở rồi tự đóng kênh theo vòng đời của nó. Sai: React ở
 * chế độ StrictMode gắn — gỡ — gắn lại, nên hàm dọn dẹp đóng kênh xong lần gắn
 * thứ hai vẫn cầm đúng cái kênh đã đóng đó. Console báo thẳng:
 *   InvalidStateError: postMessage on 'BroadcastChannel': Channel is closed
 *
 * Kênh sống bằng tuổi của trang mới là đúng bản chất: mở trang là một màn hình,
 * đóng trang thì trình duyệt tự thu dọn.
 */
let dungChung: KenhMan | null = null;

export function kenhMan(): KenhMan {
  if (!dungChung) dungChung = moKenhMan();
  return dungChung;
}

// Chỉ ở chế độ phát triển: Vite thay module này khi sửa mã, không đóng kênh cũ
// thì mỗi lần lưu file lại thừa ra một WebSocket cứ thế nối lại mãi.
if (import.meta.hot) {
  import.meta.hot.dispose(() => { dungChung?.dong(); dungChung = null; });
}
