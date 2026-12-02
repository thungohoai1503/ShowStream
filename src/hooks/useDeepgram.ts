import { useCallback, useEffect, useRef, useState } from "react";
import { CHO_GOM_CAU } from "../../shared-config";
import type { TranscriptLine, Analysis } from "../types";

interface SpeechState {
  listening: boolean;
  connected: boolean;
  transcript: TranscriptLine[];
  interim: string;
  analyses: Analysis[];
  analyzing: boolean;
  error: string | null;
  sttEngine: "deepgram" | "webspeech" | null;
}

const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

/**
 * NỐI LẠI khi đứt — chờ bao lâu giữa hai lần thử.
 *
 * Trước đây đứt là thôi: dải đỏ hiện lên bảo sales bấm F5. Mà máy chủ khởi
 * động lại là chuyện thường (sửa tài liệu, cập nhật máy), và sales thì đang
 * đứng trước khách — không ai nhớ phải bấm F5, cũng không ai muốn tải lại
 * trang giữa lúc đang tư vấn.
 *
 * Giãn dần rồi chặn ở 5 giây: máy chủ vừa tắt thì thử ngay cho kịp, còn tắt
 * lâu thì đừng dội hàng trăm lượt mỗi phút lên một cổng không ai nghe.
 */
const CHO_NOI_LAI_DAU = 800;
const CHO_NOI_LAI_TOI_DA = 5000;

export function useDeepgram() {
  const [state, setState] = useState<SpeechState>({
    listening: false,
    connected: false,
    transcript: [],
    interim: "",
    analyses: [],
    analyzing: false,
    error: null,
    sttEngine: null,
  });

  const recognitionRef = useRef<any>(null);
  const wsRef = useRef<WebSocket | null>(null);
  /** Hẹn giờ của lần nối lại kế tiếp, và khoảng chờ hiện tại (giãn dần). */
  const henNoiLaiRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const choNoiLaiRef = useRef(CHO_NOI_LAI_DAU);
  /** Đóng HẲN (trang đang gỡ) — khác với đứt giữa chừng, đóng hẳn thì thôi nối. */
  const dongHanRef = useRef(false);
  /** Chính hàm nối, để onclose gọi lại được mà không tự tham chiếu vòng. */
  const noiLaiRef = useRef<() => void>(() => {});
  const analyzeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSpeechRef = useRef(0);
  const lastInterimRef = useRef("");
  const currentTopicRef = useRef<string | null>(null);
  const recentFinalsRef = useRef<Set<string>>(new Set());
  const finalizedTextRef = useRef("");
  const sttEngineRef = useRef<"deepgram" | "webspeech">("webspeech");
  const serverEngineRef = useRef<"deepgram" | "webspeech">("webspeech");
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  /**
   * Phục vụ kiểu GIỮ ENTER ĐỂ NÓI: bật/tắt dồn dập, mỗi câu một lượt.
   *
   * lanRef — số lượt. Bật hay tắt đều tăng một; lượt bật nào chờ micro xong mà
   *   số đã khác nghĩa là trong lúc chờ đã có lệnh mới (thả phím, bấm lại) → bỏ.
   *   Không có nó thì thả Enter quá nhanh, micro vẫn bật lên SAU khi đã thả, và
   *   cứ thế nghe mãi.
   * chuoiGuiRef — gửi các mẩu âm thanh nối đuôi nhau, để lệnh dừng chỉ đi sau
   *   mẩu cuối cùng; không thì đuôi câu tới server sau lệnh dừng và bị bỏ.
   * dungXongRef — lượt tắt trước đã gửi hết đuôi chưa. Lượt bật sau chờ nó, để
   *   âm thanh hai lượt không lẫn vào nhau trên cùng một đường truyền.
   * dangChotRef — vừa thả phím, đang chờ chốt câu (xem chotCau).
   */
  const lanRef = useRef(0);
  const chuoiGuiRef = useRef<Promise<void>>(Promise.resolve());
  const dungXongRef = useRef<Promise<void>>(Promise.resolve());
  const dangChotRef = useRef(false);
  const henChotRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const chotCauRef = useRef<() => void>(() => {});
  /**
   * Đang GIỮ Enter: chỉ gom, chưa gửi đoạn nào. Thả ra mới gửi cả câu một lần.
   *
   * Không chặn thì mỗi nhịp ngừng giữa câu lại bắn đi một mẩu ("chúng ta" cũng
   * thành một câu hỏi), và mẩu sau đụng bộ chặn 2 giây chống hỏi dồn ở server
   * nên bị bỏ — đúng câu quan trọng nhất ở cuối lại mất.
   */
  const dangGiuRef = useRef(false);

  const lastAnalysisSentRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const maxSpeechTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const maxSpeechReadyRef = useRef(false);
  /** Các đoạn đã chốt của CÙNG một câu, chờ gom đủ rồi mới đem đi phân tích. */
  const goiCauRef = useRef<string[]>([]);
  const lastFinalTextRef = useRef("");

  const norm = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

  const extractLatest = (text: string, maxWords = 12): string => {
    const words = text.trim().split(/\s+/);
    if (words.length <= maxWords) return text.trim();
    return words.slice(-maxWords).join(" ");
  };

  const stripFinalized = (text: string): string => {
    if (!finalizedTextRef.current) return text.trim();
    // Direct raw comparison
    if (text.startsWith(finalizedTextRef.current)) {
      return text.slice(finalizedTextRef.current.length).trim();
    }
    // Space-normalized comparison (preserve casing)
    const finClean = finalizedTextRef.current.normalize("NFC").replace(/\s+/g, " ").trim();
    const textClean = text.normalize("NFC").replace(/\s+/g, " ").trim();
    if (textClean.startsWith(finClean)) {
      return textClean.slice(finClean.length).trim();
    }
    // Lowercase fallback
    if (textClean.toLowerCase().startsWith(finClean.toLowerCase())) {
      return textClean.slice(finClean.length).trim();
    }
    return text.trim();
  };

  const isDuplicate = (text: string): boolean => {
    const n = norm(text);
    if (!n) return true;
    if (n === norm(lastFinalTextRef.current)) return true;
    for (const prev of recentFinalsRef.current) {
      if (n === prev || n.includes(prev) || prev.includes(n)) return true;
    }
    return false;
  };

  const addFinal = (text: string, confidence: number) => {
    const n = norm(text);
    lastFinalTextRef.current = text;
    recentFinalsRef.current.add(n);
    if (recentFinalsRef.current.size > 50) {
      recentFinalsRef.current = new Set(Array.from(recentFinalsRef.current).slice(-30));
    }
    setState((s) => {
      const dup = s.transcript.slice(-5).some(e => {
        const p = norm(e.text);
        return p === n || p.includes(n) || n.includes(p);
      });
      if (dup) return s;
      return {
        ...s,
        interim: "",
        transcript: [...s.transcript, { text, isFinal: true, confidence, at: Date.now() }],
      };
    });
  };

  /**
   * Nhật ký một lượt giữ Enter, in ra ở cửa sổ chạy server dưới nhãn [PTT].
   *
   * Nhận dạng giọng nói của Chrome chỉ chạy được với micro thật, nên không dựng
   * lại được lỗi ở máy khác. Ghi từng bước (bật, nghe được gì, thả, chốt, gửi)
   * về server là cách duy nhất để thấy câu rơi ở đâu khi sales báo "nói rồi mà
   * không phân tích".
   */
  const nk = (s: string) => {
    console.debug("[PTT]", s);
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: "nk", s }));
  };

  const sendForAnalysis = useCallback((text: string, latest?: string) => {
    if (!text.trim()) return;
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn("[PTT] mất kết nối server — câu không gửi được:", text);
      setState((s) => ({ ...s, error: "Mất kết nối server — câu vừa nói chưa được phân tích. Máy đang tự nối lại, hỏi lại sau vài giây." }));
      return;
    }
    const latestNorm = (latest || text).toLowerCase().replace(/\s+/g, " ").trim();
    const prev = lastAnalysisSentRef.current;
    if (prev.text === latestNorm && Date.now() - prev.at < 3000) { nk(`bỏ vì trùng câu vừa gửi: "${latestNorm}"`); return; }
    nk(`GỬI phân tích: "${latest || text}"`);
    lastAnalysisSentRef.current = { text: latestNorm, at: Date.now() };
    wsRef.current.send(JSON.stringify({ type: "analyze", text, latest: latest || text, currentTopic: currentTopicRef.current }));
  }, []);

  /**
   * Ghép mọi đoạn đã gom thành MỘT câu rồi mới đem đi phân tích.
   *
   * Bộ nhận dạng chốt một đoạn mỗi lần người nói ngừng một nhịp. Gửi rời từng
   * đoạn thì "cho xem bếp Cosmo Gen 2" thành hai câu hỏi nửa nghĩa — máy trả
   * lời hai lần, ảnh nhảy hai lần, và tốn hai lượt gọi API.
   */
  const guiCaCau = useCallback((moiNhat: string) => {
    if (dangGiuRef.current) { nk(`gom (đang giữ): ${goiCauRef.current.length} đoạn`); return; }
    const cac = goiCauRef.current;
    goiCauRef.current = [];
    const caCau = cac.join(" ").replace(/\s+/g, " ").trim();
    if (caCau) sendForAnalysis(caCau, moiNhat);
  }, [sendForAnalysis]);

  /**
   * Thả Enter = câu đã nói xong → đem đi phân tích NGAY, không chờ đếm im lặng.
   *
   * Chạy đúng một lần mỗi lượt thả, khi tới trước một trong hai: bộ nhận dạng
   * báo đã trả hết (stt-xong từ server, hoặc Web Speech kết thúc), hoặc hạn chót
   * phòng hờ trong stopListening.
   */
  const chotCau = useCallback(() => {
    if (!dangChotRef.current) return;
    dangChotRef.current = false;
    clearTimeout(henChotRef.current);
    const pending = lastInterimRef.current.trim();
    nk(`chốt câu: dở="${pending}", đã gom ${goiCauRef.current.length} đoạn [${goiCauRef.current.join(" | ")}]`);
    if (pending && !isDuplicate(pending)) {
      addFinal(pending, 0.8);
      goiCauRef.current.push(pending);
    }
    lastInterimRef.current = "";
    setState((s) => ({ ...s, interim: "" }));
    /**
     * Lấy CẢ VĂN BẢN của lượt nghe, không chỉ mấy mẩu gom được.
     *
     * Web Speech trên điện thoại chốt đoạn theo kiểu KHÁC máy bàn: nó đọc lại cả
     * câu đang lớn dần, lần nào cũng đánh dấu "đã chốt" — "mẫu" rồi "mẫu nhà"
     * rồi "mẫu nhà Fusion" rồi "mẫu nhà Fusion Z5". Bộ gom cắt phần trùng nên từ
     * lần thứ hai trở đi ra chuỗi rỗng, và cuối lượt chỉ còn đúng mẩu đầu.
     *
     * Đo được trong nhật ký [PTT] trên máy thật: Chrome chốt tới "mẫu nhà Fusion
     * Z5" mà gom được 1 đoạn [mẫu] — máy đem chữ "mẫu" đi hỏi AI.
     *
     * finalizedTextRef giữ toàn văn của lượt nghe, nên chỗ nào dài hơn thì tin
     * chỗ đó. Chỉ đúng cho lối BẤM-NÓI-THẢ (một lượt là một câu); nghe liên tục
     * đi đường khác, không qua đây.
     */
    const gom = goiCauRef.current.join(" ").trim();
    const toanVan = finalizedTextRef.current.trim();
    const demTu = (c: string) => c.split(/\s+/).filter(Boolean).length;
    const cau = demTu(toanVan) > demTu(gom) ? toanVan : gom;
    if (cau) {
      if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (cau !== gom) nk(`dùng toàn văn thay cho mẩu gom: "${cau}"`);
      // Cả lượt giữ là MỘT câu hỏi, nên phần "mới nhất" (thứ server đem đi hỏi
      // AI) là cả câu — không phải mẩu cuối như khi nghe liên tục.
      guiCaCau(cau);
    }
  }, [guiCaCau]);
  chotCauRef.current = chotCau;

  // ── Handle server messages (shared by both engines) ──
  const handleServerMessage = useCallback((msg: any) => {
    /**
     * Máy chủ báo DỰ ÁN ĐÃ ĐỔI (bấm nút, nói lệnh, hoặc một màn sale khác
     * chuyển). Phát thành sự kiện cửa sổ để useDuAn bắt — hook này chỉ lo
     * giọng nói, không nên ôm luôn việc dọn màn hình theo dự án.
     */
    if (msg.type === "du-an") {
      window.dispatchEvent(new CustomEvent("showstream:du-an", { detail: msg }));
      return;
    }
    if (msg.type === "stt-config") {
      serverEngineRef.current = msg.engine || "webspeech";
      setState((s) => ({ ...s, sttEngine: sttEngineRef.current }));
      return;
    }
    if (msg.type === "analyzing") {
      setState((s) => ({ ...s, analyzing: true }));
      return;
    }
    if (msg.type === "analysis") {
      recentFinalsRef.current.clear();
      lastAnalysisSentRef.current = { text: "", at: 0 };
      lastFinalTextRef.current = "";
      // KHÔNG dọn goiCauRef, lastInterimRef, bộ hẹn gửi và bộ đếm im lặng ở đây.
      // Kết quả này là của câu ĐÃ gửi (guiCaCau đã tự dọn phần của nó); những
      // thứ còn lại là câu KẾ TIẾP đang nói dở. Bản cũ dọn sạch, nên nói câu thứ
      // hai trong lúc máy còn phân tích câu thứ nhất là câu thứ hai biến mất.
      if (maxSpeechTimerRef.current) clearTimeout(maxSpeechTimerRef.current);
      maxSpeechTimerRef.current = undefined;
      maxSpeechReadyRef.current = false;
      setState((s) => {
        const markedTranscript = s.transcript.map(t => t.analyzed ? t : { ...t, analyzed: true });
        const prev = s.analyses[0];
        // Chống trùng — nhưng KHÔNG được nuốt kết quả cuối của Claude (phase="final"),
        // vì nó mang câu trả lời và danh sách ảnh mà giai đoạn "fast" chưa có
        const isRefinement = msg.phase === "final" && (msg.images?.length || msg.answer);
        if (!isRefinement && prev && prev.topic === msg.topic && prev.engine === (msg.engine || "unknown") && Date.now() - prev.at < 5000) {
          return { ...s, analyzing: false, transcript: markedTranscript, interim: "" };
        }
        return {
          ...s,
          analyzing: false,
          interim: "",
          transcript: markedTranscript,
          analyses: [
            {
              topic: msg.topic,
              summary: msg.summary,
              keywords: msg.keywords || [],
              confidence: msg.confidence || 0,
              engine: msg.engine || "unknown",
              knowledge: msg.knowledge || [],
              answer: msg.answer || null,
              outOfScope: msg.outOfScope || false,
              answerOnly: msg.answerOnly || false,
              ghiChu: msg.ghiChu || undefined,
              goiY: msg.goiY || undefined,
              // Ảnh Claude tự chọn + giai đoạn (fast = heuristic tạm, final = Claude chốt)
              images: msg.images || undefined,
              phase: msg.phase || undefined,
              // Không có ảnh nhưng có câu trả lời → đưa chữ lên TV
              soLieu: Array.isArray(msg.soLieu) && msg.soLieu.length ? msg.soLieu : undefined,
              nhanSo: msg.nhanSo || undefined,
              the: msg.the?.loai === "ban-do" ? msg.the : undefined,
              theTrang: msg.theTrang?.duong ? msg.theTrang : undefined,
              theLienKet: msg.theLienKet?.duong ? msg.theLienKet : undefined,
              linhVuc: msg.linhVuc || undefined,
              // So sánh căn — PHẢI chép ở đây: thiếu dòng này thì máy chủ gửi đủ
              // mà màn sale không bao giờ thấy, đúng cái bẫy chép-từng-trường.
              soSanh: Array.isArray(msg.soSanh?.o) && msg.soSanh.o.length ? msg.soSanh : undefined,
              at: Date.now(),
            },
            ...s.analyses,
          ].slice(0, 20),
        };
      });
      return;
    }
    if (msg.type === "transcript") {
      lastSpeechRef.current = Date.now();
      const text = msg.text?.trim();
      if (!text) return;

      if (msg.isFinal) {
        if (!isDuplicate(text)) {
          addFinal(text, msg.confidence || 0);
          lastInterimRef.current = "";
          if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
          // GOM đoạn này vào câu đang dở, KHÔNG gửi riêng.
          goiCauRef.current.push(text);
          // Nói liên tục quá 10s → gửi ngay khi có đoạn chốt, đừng bắt chờ thêm
          if (maxSpeechReadyRef.current) {
            maxSpeechReadyRef.current = false;
            if (maxSpeechTimerRef.current) clearTimeout(maxSpeechTimerRef.current);
            maxSpeechTimerRef.current = undefined;
            guiCaCau(text);
          } else {
            analyzeTimerRef.current = setTimeout(() => guiCaCau(text), CHO_GOM_CAU);
          }
        }
      } else {
        lastInterimRef.current = text;
        setState((s) => ({ ...s, interim: text }));
      }

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        const pending = lastInterimRef.current.trim();
        if (pending && !isDuplicate(pending)) {
          addFinal(pending, 0.8);
          lastInterimRef.current = "";
          if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
          goiCauRef.current.push(pending);
          guiCaCau(pending);
        } else if (goiCauRef.current.length) {
          // Hết phần dở nhưng còn đoạn đã gom → im lặng nghĩa là câu đã xong
          if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
          guiCaCau(goiCauRef.current[goiCauRef.current.length - 1]);
        }
      // DÙNG CHUNG ngưỡng với chỗ gom câu. Trước đây cố định 1200ms, thành ra
      // dù nới ngưỡng gom thì bộ đếm này vẫn cắt trước — chỉnh một chỗ mà chỗ
      // kia phá, rất khó hiểu khi dò lỗi.
      }, CHO_GOM_CAU);

      // 10s max-speech: nói liên tục → đánh dấu sẵn sàng, chờ final tự nhiên rồi mới phân tích
      if (!maxSpeechTimerRef.current) {
        maxSpeechTimerRef.current = setTimeout(() => {
          maxSpeechReadyRef.current = true;
          maxSpeechTimerRef.current = undefined;
        }, 10000);
      }
      return;
    }
    if (msg.type === "utterance-end") {
      const pending = lastInterimRef.current.trim();
      if (pending && !isDuplicate(pending)) {
        addFinal(pending, 0.8);
        lastInterimRef.current = "";
        if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
        goiCauRef.current.push(pending);
        guiCaCau(pending);
      } else if (goiCauRef.current.length) {
        // Hết phần dở nhưng còn đoạn đã gom → im lặng nghĩa là câu đã xong
        if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
        guiCaCau(goiCauRef.current[goiCauRef.current.length - 1]);
      }
      return;
    }
    if (msg.type === "stt-xong") {
      chotCauRef.current();
      return;
    }
    if (msg.type === "error") {
      setState((s) => ({ ...s, error: msg.message }));
    }
  }, [sendForAnalysis]);

  // ── WebSocket connection ──
  const connectWs = useCallback(() => {
    if (dongHanRef.current) return;
    clearTimeout(henNoiLaiRef.current);
    // CONNECTING cũng là đang nối: bỏ qua, không thì mỗi lần hẹn giờ nổ là
    // thêm một mối nối nữa, và cái cũ chết đi lại hẹn tiếp — càng lúc càng dày.
    if (wsRef.current?.readyState === WebSocket.OPEN
        || wsRef.current?.readyState === WebSocket.CONNECTING) return;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    wsRef.current = ws;
    // Chỉ ở dev: tay cầm để gõ câu hỏi từ console khi không có micro, ví dụ
    //   __ws.send(JSON.stringify({type:"analyze", text:"bếp cosmo gen 2 thế nào"}))
    // Đi đúng đường thật (WS → server → phân tích → về UI), khác /api/analyze là
    // REST nên chỉ trả cho người gọi, màn hình không đổi.
    if (import.meta.env.DEV) (window as any).__ws = ws;
    ws.binaryType = "arraybuffer";
    ws.onopen = () => {
      choNoiLaiRef.current = CHO_NOI_LAI_DAU;   // nối được rồi thì đặt lại nhịp
      setState((s) => ({ ...s, connected: true, error: null }));
    };
    ws.onmessage = (e) => {
      if (typeof e.data === "string") {
        try { handleServerMessage(JSON.parse(e.data)); } catch {}
      }
    };
    ws.onclose = () => {
      if (wsRef.current === ws) wsRef.current = null;
      setState((s) => ({ ...s, connected: false }));
      if (dongHanRef.current) return;
      henNoiLaiRef.current = setTimeout(() => noiLaiRef.current(), choNoiLaiRef.current);
      choNoiLaiRef.current = Math.min(choNoiLaiRef.current * 2, CHO_NOI_LAI_TOI_DA);
    };
    ws.onerror = () => setState((s) => ({ ...s, error: "WebSocket error" }));
  }, [handleServerMessage]);

  // ── Deepgram: capture audio via MediaRecorder and stream to server ──
  const startDeepgram = useCallback(async () => {
    const lan = ++lanRef.current;
    try {
      await dungXongRef.current;            // đuôi âm thanh lượt trước phải đi hết đã
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (lan !== lanRef.current) {         // trong lúc chờ micro đã có lệnh mới
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 });
      recorderRef.current = recorder;

      chuoiGuiRef.current = Promise.resolve();
      recorder.ondataavailable = (e) => {
        if (e.data.size === 0) return;
        chuoiGuiRef.current = chuoiGuiRef.current
          .then(() => e.data.arrayBuffer())
          .then(buf => { if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(buf); })
          .catch(() => {});
      };

      recorder.start(250);
      wsRef.current?.send(JSON.stringify({ type: "start-audio" }));
      setState((s) => ({ ...s, listening: true, error: null }));
    } catch (err: any) {
      setState((s) => ({ ...s, error: `Mic error: ${err.message}` }));
    }
  }, []);

  /**
   * Dừng thu, rồi mới báo server dừng — theo đúng thứ tự đó.
   *
   * recorder.stop() còn nhả thêm một mẩu âm thanh cuối (phần sau lần cắt 250ms
   * gần nhất). Bản cũ gửi stop-audio ngay, mẩu đó tới server khi kết nối Deepgram
   * đã bị gỡ nên bị vứt — thường là đúng chữ cuối câu. Nay chờ sự kiện "stop"
   * (luôn tới SAU mẩu cuối) và chờ chuỗi gửi đi hết rồi mới báo dừng.
   */
  const stopDeepgramAudio = useCallback((): Promise<void> => {
    const recorder = recorderRef.current;
    const stream = mediaStreamRef.current;
    recorderRef.current = null;
    mediaStreamRef.current = null;
    const baoDung = () => {
      stream?.getTracks().forEach(t => t.stop());
      if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: "stop-audio" }));
    };
    if (!recorder || recorder.state === "inactive") { baoDung(); return Promise.resolve(); }
    return new Promise<void>((xong) => {
      let daXong = false;
      const ket = () => {
        if (daXong) return;
        daXong = true;
        chuoiGuiRef.current.then(() => { baoDung(); xong(); });
      };
      recorder.addEventListener("stop", ket, { once: true });
      setTimeout(ket, 1000);                // phòng khi sự kiện stop không tới
      try { recorder.stop(); } catch { ket(); }
    });
  }, []);

  // ── Web Speech API fallback ──
  const startWebSpeech = useCallback(async () => {
    if (!SpeechRecognition) {
      setState((s) => ({ ...s, error: "Trình duyệt không hỗ trợ Web Speech API. Dùng Chrome/Edge." }));
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "vi-VN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    finalizedTextRef.current = "";
    lastFinalTextRef.current = "";
    lastInterimRef.current = "";
    recentFinalsRef.current.clear();

    recognition.onresult = (event: any) => {
      let interim = "";
      let newFinal = "";
      lastSpeechRef.current = Date.now();

      // Collect ALL text from results to get the full accumulated string
      let fullText = "";
      for (let i = 0; i < event.results.length; i++) {
        fullText += event.results[i][0].transcript;
      }

      // Đoạn mới chốt, đã cắt phần cũ — lấy NGAY lúc cắt, trước khi
      // finalizedTextRef được cập nhật (xem chỗ gom bên dưới).
      const doanMoi: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          nk(`Chrome chốt đoạn: "${text}"`);
          newFinal += text;
          const stripped = stripFinalized(text);
          if (stripped && !isDuplicate(stripped)) {
            addFinal(stripped, result[0].confidence || 0);
            doanMoi.push(stripped);
          }
          finalizedTextRef.current = fullText;
        } else {
          interim += text;
        }
      }

      if (interim) {
        const strippedInterim = stripFinalized(interim);
        lastInterimRef.current = strippedInterim;
        setState((s) => ({ ...s, interim: strippedInterim }));
      }
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

      /**
       * Đoạn đã chốt vào goiCauRef rồi mới gửi — CÙNG chỗ với Deepgram.
       *
       * Bản trước gửi thẳng bằng một bộ hẹn riêng. Khi thêm kiểu giữ Enter, thả
       * phím thì chotCau chạy (lúc Web Speech kết thúc) và dọn bộ hẹn đó, nhưng
       * nó chỉ biết tìm câu trong goiCauRef — mà Web Speech không để gì ở đấy.
       * Kết quả: câu hiện lên màn hình nhưng không bao giờ được phân tích. Đo được
       * trong log: nói 3 câu, server chỉ nhận câu đầu.
       *
       * Gom `doanMoi` chứ KHÔNG cắt lại newFinal bằng stripFinalized ở đây: lúc
       * này finalizedTextRef đã là toàn bộ văn bản, gồm cả chính đoạn vừa chốt,
       * nên cắt xong còn lại chuỗi rỗng. Nghe liên tục thì lỗi bị che vì sau đoạn
       * chốt luôn còn phần đang nói dở; thả Enter thì không còn gì phía sau, và
       * cả câu biến mất. Nhật ký [PTT] bắt được đúng vậy: Chrome chốt
       * "mẫu nhà cosmo zen 2 phòng bếp" mà gom được 0 đoạn.
       */
      if (newFinal.trim()) {
        lastInterimRef.current = "";
        if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
        if (doanMoi.length) {
          goiCauRef.current.push(...doanMoi);
          const cuoi = doanMoi.join(" ");
          analyzeTimerRef.current = setTimeout(() => guiCaCau(extractLatest(cuoi)), 400);
        }
      }

      silenceTimerRef.current = setTimeout(() => {
        const pending = lastInterimRef.current.trim();
        if (pending && !isDuplicate(pending)) {
          addFinal(pending, 0.7);
          finalizedTextRef.current += " " + pending;
          lastInterimRef.current = "";
          setState((s) => ({ ...s, interim: "" }));
          if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
          goiCauRef.current.push(pending);
          guiCaCau(extractLatest(pending));
        }
      }, 1200);
    };

    recognition.onerror = (event: any) => {
      nk(`Chrome báo lỗi: ${event.error}`);
      if (event.error === "no-speech" || event.error === "aborted") return;
      setState((s) => ({ ...s, error: `Speech error: ${event.error}` }));
    };
    recognition.onend = () => {
      nk(`Chrome kết thúc lượt nghe (${recognitionRef.current === recognition ? "tự ngắt, bật lại" : "do mình dừng"}), dở="${lastInterimRef.current}"`);
      // Chrome tự ngắt sau một lúc im lặng → bật lại, vẫn đang nghe.
      if (recognitionRef.current === recognition) {
        finalizedTextRef.current = "";
        try { recognition.start(); } catch {}
        return;
      }
      // Đã dừng chủ động (thả Enter) và trả hết kết quả → chốt câu. So đúng đối
      // tượng chứ không chỉ "có hay không": thả rồi bấm lại nhanh thì lượt cũ kết
      // thúc khi lượt MỚI đã chạy, bản cũ tưởng mình còn nghe, đi bật lại lượt mới
      // và xoá luôn phần đã chốt của nó.
      if (!recognitionRef.current) finalizedTextRef.current = "";
      chotCauRef.current();
    };

    try {
      recognition.start();
      setState((s) => ({ ...s, listening: true, error: null }));
    } catch (err: any) {
      setState((s) => ({ ...s, error: `Mic error: ${err.message}` }));
    }
  }, [guiCaCau]);

  // ── Public API ──
  /** giu: true — bật vì sales đang GIỮ Enter (xem dangGiuRef). Nút bấm thì không. */
  const startListening = useCallback(async (tuyChon?: { giu?: boolean }) => {
    // Câu của lượt trước còn đang chờ chốt thì chốt luôn, đừng để nó dồn chung
    // với câu mới
    chotCauRef.current();
    dangGiuRef.current = tuyChon?.giu === true;
    nk(`BẬT nghe (${dangGiuRef.current ? "giữ Enter" : "nút bấm"}, ${sttEngineRef.current})`);
    if (sttEngineRef.current === "deepgram") {
      await startDeepgram();
    } else {
      await startWebSpeech();
    }
  }, [startDeepgram, startWebSpeech]);

  /**
   * guiNot: true — dừng vì sales THẢ ENTER, tức là vừa nói xong một câu. Giữ lại
   * phần đang nghe dở và đem đi phân tích (chotCau). Không có cờ này là dừng hẳn
   * (nút mute): bỏ luôn phần dở, như trước.
   *
   * So đúng `=== true` vì nút bấm gọi thẳng hàm này và truyền vào sự kiện chuột.
   */
  const stopListening = useCallback((tuyChon?: { guiNot?: boolean }) => {
    const guiNot = tuyChon?.guiNot === true;
    nk(`TẮT nghe (${guiNot ? "thả Enter → sẽ gửi" : "nút mute → bỏ"}), dở="${lastInterimRef.current}", đã gom ${goiCauRef.current.length} đoạn`);
    dangGiuRef.current = false;           // từ đây gửi được — chotCau sẽ gửi cả câu
    lanRef.current++;
    if (sttEngineRef.current === "deepgram") {
      dungXongRef.current = stopDeepgramAudio();
    } else {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) { try { recognition.stop(); } catch {} }
    }
    clearTimeout(henChotRef.current);
    if (guiNot) {
      dangChotRef.current = true;
      // Hạn chót phòng hờ: bộ nhận dạng không báo xong thì vẫn chốt
      henChotRef.current = setTimeout(() => chotCauRef.current(), 2500);
    } else {
      dangChotRef.current = false;
      lastInterimRef.current = "";
      if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    }
    if (maxSpeechTimerRef.current) clearTimeout(maxSpeechTimerRef.current);
    maxSpeechTimerRef.current = undefined;
    maxSpeechReadyRef.current = false;
    setState((s) => ({ ...s, listening: false, interim: guiNot ? s.interim : "" }));
  }, [stopDeepgramAudio]);

  const setCurrentTopic = useCallback((topicName: string | null) => {
    currentTopicRef.current = topicName;
  }, []);

  const analyzeNow = useCallback((text: string) => {
    sendForAnalysis(text);
  }, [sendForAnalysis]);

  const clearTranscript = useCallback(() => {
    recentFinalsRef.current.clear();
    setState((s) => ({ ...s, transcript: [], interim: "", analyses: [] }));
  }, []);

  useEffect(() => { noiLaiRef.current = connectWs; }, [connectWs]);

  useEffect(() => {
    // Đặt lại cờ mỗi lần effect chạy: lần dọn trước đã bật nó lên, không hạ
    // xuống thì từ đó về sau không bao giờ nối lại nữa.
    dongHanRef.current = false;
    connectWs();
    return () => {
      dongHanRef.current = true;
      clearTimeout(henNoiLaiRef.current);
      stopListening();
      wsRef.current?.close();
    };
  }, [connectWs, stopListening]);

  const switchEngine = useCallback((engine: "deepgram" | "webspeech") => {
    if (state.listening) stopListening();
    sttEngineRef.current = engine;
    setState((s) => ({ ...s, sttEngine: engine }));
  }, [state.listening, stopListening]);

  /**
   * Lúc bộ nhận dạng nghe được tiếng nói gần nhất, tính bằng mốc thời gian máy.
   *
   * Trả bằng HÀM chứ không bằng state: nó đổi theo từng mẩu chữ nghe được, đưa
   * vào state là cả màn sale vẽ lại mấy lần mỗi giây. Nơi cần nó (chốt im lặng
   * bên App) chỉ hỏi vài trăm mili giây một lần.
   */
  const lucNoiCuoi = useCallback(() => lastSpeechRef.current, []);

  return { ...state, startListening, stopListening, analyzeNow, clearTranscript, setCurrentTopic, switchEngine, lucNoiCuoi };
}
