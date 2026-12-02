import { useCallback, useEffect, useState } from "react";
import type { TopicsData } from "../types";

export function useTopics() {
  const [data, setData] = useState<TopicsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetch_ = useCallback(async () => {
    try {
      const r = await fetch("/api/topics");
      setData(await r.json());
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch_(); }, [fetch_]);

  const rescan = useCallback(async () => {
    setLoading(true);
    await fetch("/api/rescan", { method: "POST" });
    await fetch_();
  }, [fetch_]);

  const learn = useCallback(async () => {
    await fetch("/api/learn", { method: "POST" });
  }, []);

  /**
   * Bỏ danh sách đang giữ — dùng khi CHUYỂN DỰ ÁN, trước khi tải danh sách mới.
   *
   * Không bỏ thì trong khoảng chờ tải, mọi thứ đọc topics.data vẫn thấy chủ đề
   * của dự án CŨ. Bắt được lúc thử: chuyển sang CAG, lưới vừa dọn xong thì
   * phần "ảnh mở đầu" chạy lại với danh sách Ny'ah còn sót và cắm lại nguyên
   * hàng Cosmo Gen 2 vào giữa màn hình CAG.
   */
  const xoa = useCallback(() => setData(null), []);

  return { data, loading, rescan, learn, refresh: fetch_, xoa };
}
