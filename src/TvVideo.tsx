import { useEffect, useRef, useState } from "react";

/**
 * VIDEO trên màn khách — tự phát, CÓ TIẾNG (chủ dự án chốt ngày 22/12/2026).
 *
 * Trình duyệt chặn tự phát có tiếng khi chưa ai bấm vào trang. Hai lớp:
 *
 *   1. Mở TV bằng ShowStream-TV.cmd: lối tắt bật cờ cho phép tự phát có tiếng
 *      → phát có tiếng ngay, không cần làm gì.
 *   2. Mở TV kiểu khác (gõ địa chỉ, TV ở máy khác): lần phát có tiếng bị chặn
 *      → phát KHÔNG TIẾNG để video vẫn chạy, hiện lời nhắc "chạm để bật tiếng",
 *      và báo về màn sale. Chạm một lần là có tiếng cho cả buổi.
 *
 * Không bao giờ để video đứng im chờ: một khung đen giữa buổi tư vấn tệ hơn
 * một video chạy không tiếng.
 */
export function TvVideo({ src, onXong, onTieng }: {
  src: string;
  /** Phát hết — để băng tự chạy sang ô kế */
  onXong: () => void;
  /** true = đang có tiếng, false = trình duyệt chặn, đang phát không tiếng */
  onTieng: (coTieng: boolean) => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [canCham, setCanCham] = useState(false);
  // Giữ bản mới nhất của hai hàm báo, kẻo effect phát lại video mỗi lần cha vẽ lại
  const baoRef = useRef({ onXong, onTieng });
  baoRef.current = { onXong, onTieng };

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    setCanCham(false);
    v.muted = false;
    v.play()
      .then(() => baoRef.current.onTieng(true))
      .catch(() => {
        v.muted = true;
        v.play().catch(() => { /* tệp hỏng hoặc mã không phát được — để khung đen */ });
        setCanCham(true);
        baoRef.current.onTieng(false);
      });
  }, [src]);

  // Chạm hay bấm phím bất kỳ trên màn TV → bật tiếng ngay
  useEffect(() => {
    if (!canCham) return;
    const bat = () => {
      const v = ref.current;
      if (v) { v.muted = false; v.play().catch(() => {}); }
      setCanCham(false);
      baoRef.current.onTieng(true);
    };
    window.addEventListener("pointerdown", bat, { once: true });
    window.addEventListener("keydown", bat, { once: true });
    return () => {
      window.removeEventListener("pointerdown", bat);
      window.removeEventListener("keydown", bat);
    };
  }, [canCham]);

  return (
    <>
      <video
        ref={ref}
        className="tv-video"
        src={src}
        playsInline
        preload="auto"
        onEnded={() => baoRef.current.onXong()}
      />
      {canCham && <div className="tv-video-cham" role="status">🔇 Chạm vào màn hình để bật tiếng</div>}
    </>
  );
}
