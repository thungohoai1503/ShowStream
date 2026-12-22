import { useCallback, useEffect, useState } from "react";
import type { TheBanDo } from "../types";

/**
 * DỰ ÁN ĐANG CHẠY — ShowStream chạy nhiều dự án, mỗi lúc một (xem du-an.ts).
 *
 * Biết dự án đổi qua HAI đường, vì đổi được từ ba chỗ:
 *   - màn này bấm nút          → chính nó gọi POST, có kết quả ngay
 *   - sales nói "chuyển sang…" → máy chủ phát tin "du-an" qua WS
 *   - một màn sale KHÁC chuyển → cũng tin "du-an" qua WS
 * useDeepgram nhận tin WS rồi phát thành sự kiện cửa sổ "showstream:du-an".
 */
export interface ThongTinDuAn {
  hienTai: {
    ma: string; ten: string; coBanDo: boolean; anhMoDau: string[]; coSSOT: boolean;
    /** Thẻ vị trí dự án đứng đầu lưới lúc mở app (du-an.json moDauViTri) */
    theMoDau?: TheBanDo | null;
  };
  ds: { ma: string; ten: string }[];
}

export function useDuAn() {
  const [duAn, setDuAn] = useState<ThongTinDuAn | null>(null);
  const [dangChuyen, setDangChuyen] = useState(false);

  useEffect(() => {
    fetch("/api/du-an").then(r => r.json()).then(setDuAn).catch(() => {});
    const nghe = (e: Event) => {
      const m = (e as CustomEvent).detail;
      if (m?.hienTai) setDuAn({ hienTai: m.hienTai, ds: m.ds });
    };
    window.addEventListener("showstream:du-an", nghe);
    return () => window.removeEventListener("showstream:du-an", nghe);
  }, []);

  /** Chuyển sang dự án `ma`. Trả lời lỗi (chuỗi) nếu không chuyển được. */
  const chuyen = useCallback(async (ma: string): Promise<string | null> => {
    setDangChuyen(true);
    try {
      const r = await fetch("/api/du-an", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ma }),
      });
      const j = await r.json();
      if (!r.ok) return j?.loi || "Không chuyển được dự án";
      setDuAn(j);
      return null;
    } catch {
      return "Mất kết nối máy chủ — chưa chuyển được dự án";
    } finally {
      setDangChuyen(false);
    }
  }, []);

  return { duAn, dangChuyen, chuyen };
}
