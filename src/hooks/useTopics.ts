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

  return { data, loading, rescan, learn, refresh: fetch_ };
}
