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

  const sendForAnalysis = useCallback((text: string, latest?: string) => {
    if (!text.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const latestNorm = (latest || text).toLowerCase().replace(/\s+/g, " ").trim();
    const prev = lastAnalysisSentRef.current;
    if (prev.text === latestNorm && Date.now() - prev.at < 3000) return;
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
    const cac = goiCauRef.current;
    goiCauRef.current = [];
    const caCau = cac.join(" ").replace(/\s+/g, " ").trim();
    if (caCau) sendForAnalysis(caCau, moiNhat);
  }, [sendForAnalysis]);

  // ── Handle server messages (shared by both engines) ──
  const handleServerMessage = useCallback((msg: any) => {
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
      goiCauRef.current = [];
      lastAnalysisSentRef.current = { text: "", at: 0 };
      lastInterimRef.current = "";
      lastFinalTextRef.current = "";
      if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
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
              compareOf: msg.compareOf || undefined,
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
    if (msg.type === "error") {
      setState((s) => ({ ...s, error: msg.message }));
    }
  }, [sendForAnalysis]);

  // ── WebSocket connection ──
  const connectWs = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    wsRef.current = ws;
    // Chỉ ở dev: tay cầm để gõ câu hỏi từ console khi không có micro, ví dụ
    //   __ws.send(JSON.stringify({type:"analyze", text:"bếp cosmo gen 2 thế nào"}))
    // Đi đúng đường thật (WS → server → phân tích → về UI), khác /api/analyze là
    // REST nên chỉ trả cho người gọi, màn hình không đổi.
    if (import.meta.env.DEV) (window as any).__ws = ws;
    ws.binaryType = "arraybuffer";
    ws.onopen = () => setState((s) => ({ ...s, connected: true, error: null }));
    ws.onmessage = (e) => {
      if (typeof e.data === "string") {
        try { handleServerMessage(JSON.parse(e.data)); } catch {}
      }
    };
    ws.onclose = () => setState((s) => ({ ...s, connected: false }));
    ws.onerror = () => setState((s) => ({ ...s, error: "WebSocket error" }));
  }, [handleServerMessage]);

  // ── Deepgram: capture audio via MediaRecorder and stream to server ──
  const startDeepgram = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 });
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0 && wsRef.current?.readyState === WebSocket.OPEN) {
          e.data.arrayBuffer().then(buf => wsRef.current?.send(buf));
        }
      };

      recorder.start(250);
      wsRef.current?.send(JSON.stringify({ type: "start-audio" }));
      setState((s) => ({ ...s, listening: true, error: null }));
    } catch (err: any) {
      setState((s) => ({ ...s, error: `Mic error: ${err.message}` }));
    }
  }, []);

  const stopDeepgramAudio = useCallback(() => {
    if (recorderRef.current?.state !== "inactive") {
      try { recorderRef.current?.stop(); } catch {}
    }
    recorderRef.current = null;
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    mediaStreamRef.current = null;
    wsRef.current?.send(JSON.stringify({ type: "stop-audio" }));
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

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          newFinal += text;
          const stripped = stripFinalized(text);
          if (stripped && !isDuplicate(stripped)) {
            addFinal(stripped, result[0].confidence || 0);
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

      if (newFinal.trim()) {
        lastInterimRef.current = "";
        if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
        const latestUtterance = stripFinalized(newFinal.trim());
        if (latestUtterance) {
          const latest = extractLatest(latestUtterance);
          analyzeTimerRef.current = setTimeout(() => {
            sendForAnalysis(latestUtterance, latest);
          }, 400);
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
          const latest = extractLatest(pending);
          sendForAnalysis(pending, latest);
        }
      }, 1200);
    };

    recognition.onerror = (event: any) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      setState((s) => ({ ...s, error: `Speech error: ${event.error}` }));
    };
    recognition.onend = () => {
      finalizedTextRef.current = "";
      if (recognitionRef.current) {
        try { recognitionRef.current.start(); } catch {}
      }
    };

    try {
      recognition.start();
      setState((s) => ({ ...s, listening: true, error: null }));
    } catch (err: any) {
      setState((s) => ({ ...s, error: `Mic error: ${err.message}` }));
    }
  }, [sendForAnalysis]);

  // ── Public API ──
  const startListening = useCallback(async () => {
    if (sttEngineRef.current === "deepgram") {
      await startDeepgram();
    } else {
      await startWebSpeech();
    }
  }, [startDeepgram, startWebSpeech]);

  const stopListening = useCallback(() => {
    if (sttEngineRef.current === "deepgram") {
      stopDeepgramAudio();
    } else {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) { try { recognition.stop(); } catch {} }
    }
    lastInterimRef.current = "";
    if (analyzeTimerRef.current) clearTimeout(analyzeTimerRef.current);
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (maxSpeechTimerRef.current) clearTimeout(maxSpeechTimerRef.current);
    maxSpeechTimerRef.current = undefined;
    maxSpeechReadyRef.current = false;
    setState((s) => ({ ...s, listening: false, interim: "" }));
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

  useEffect(() => {
    connectWs();
    return () => {
      stopListening();
      wsRef.current?.close();
    };
  }, [connectWs, stopListening]);

  const switchEngine = useCallback((engine: "deepgram" | "webspeech") => {
    if (state.listening) stopListening();
    sttEngineRef.current = engine;
    setState((s) => ({ ...s, sttEngine: engine }));
  }, [state.listening, stopListening]);

  return { ...state, startListening, stopListening, analyzeNow, clearTranscript, setCurrentTopic, switchEngine };
}
