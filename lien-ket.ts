/**
 * KHO LIÊN KẾT — link lấy từ tài liệu bán hàng, để chiếu lên TV.
 *
 * Link CHỈ ĐẾN TỪ TÀI LIỆU, không để AI nghĩ ra. AI bịa URL rất tự nhiên và rất
 * giống thật; một link bịa chiếu lên TV trước mặt khách còn tệ hơn một câu chữ
 * bịa, vì khách bấm theo rồi không ra gì.
 *
 * Tên thẻ lấy từ CHỮ ĐỨNG TRƯỚC link trong tài liệu: "Soi mẫu nhà (3D): https://…"
 * thì thẻ tên "Soi mẫu nhà (3D)". Người viết tài liệu đã đặt tên hộ rồi.
 *
 * Hai việc bắt buộc phải làm trước khi dựng thẻ:
 *
 *   1. NẮN LINK. YouTube dạng watch?v= chặn nhúng, dạng /embed/ thì được. Google
 *      Drive dạng /view chặn, dạng /preview thì được. Không nắn thì mất oan.
 *
 *   2. HỎI TRƯỚC XEM CÓ CHO NHÚNG KHÔNG. Trang chặn nhúng hỏng IM LẶNG: khung
 *      trắng trơn trước mặt khách, không một lời báo lỗi nào. Đo thật 21/10/2026:
 *      Facebook chặn (DENY), YouTube dạng watch chặn (SAMEORIGIN), mọi URL Google
 *      Maps chặn. Biết trước thì thẻ ghi rõ "không chiếu lên TV được", sales đọc
 *      là biết đường mở trên điện thoại thay vì đứng nhìn khung trắng.
 */

export interface LienKet {
  /** Tên để gọi và in lên thẻ — chữ đứng trước link trong tài liệu */
  ten: string;
  /** Link gốc như trong tài liệu, để sales mở tay khi không nhúng được */
  goc: string;
  /** Link đã nắn, dùng cho khung nhúng */
  nhungDuoc: string;
  /** Có cho nhúng không. undefined = chưa hỏi được (mất mạng chẳng hạn) */
  nhung?: boolean;
  /** Vì sao không nhúng được — in cho sales đọc, không in lên TV */
  lyDo?: string;
}

/**
 * Máy chủ của CÔNG CỤ NỘI BỘ, không bao giờ chiếu cho khách.
 *
 * tablen.com là chỗ quản lý nội dung SSOT — link của nó nằm đầy trong file
 * _thread.md do công cụ tự ghi. Chiếu lên TV là khách thấy bảng điều hành nội bộ.
 */
const MAY_CHU_NOI_BO = ["tablen.com"];

/** Rác dính theo khi trích chữ từ .docx: Word gói link trong trường HYPERLINK. */
const RAC = /\bHYPERLINK\b|"|\u0013|\u0014|\u0015/g;

/**
 * Nắn link sang dạng CHO PHÉP NHÚNG.
 *
 * Chỉ nắn mấy dạng đã đo. Dạng lạ thì để nguyên rồi hỏi máy chủ của nó, chứ đoán
 * bừa là ra link chết.
 */
export function nanLink(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");

    // YouTube: watch?v=ID và youtu.be/ID đều chặn, /embed/ID thì được
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = u.searchParams.get("v");
      if (id) return `https://www.youtube.com/embed/${id}`;
      const m = u.pathname.match(/^\/(?:shorts|live)\/([\w-]+)/);
      if (m) return `https://www.youtube.com/embed/${m[1]}`;
    }
    if (host === "youtu.be") {
      const id = u.pathname.slice(1).split("/")[0];
      if (id) return `https://www.youtube.com/embed/${id}`;
    }

    // Google Drive: /file/d/ID/view → /file/d/ID/preview
    if (host === "drive.google.com") {
      const m = u.pathname.match(/^\/file\/d\/([^/]+)/);
      if (m) return `https://drive.google.com/file/d/${m[1]}/preview`;
    }
  } catch { /* URL hỏng thì để nguyên, bước hỏi header sẽ loại nó */ }
  return url;
}

/**
 * Hỏi máy chủ của trang xem nó có cho nhúng không.
 *
 * Đọc hai thứ: X-Frame-Options (kiểu cũ) và frame-ancestors trong
 * Content-Security-Policy (kiểu mới). Có cái nào cấm là cấm.
 *
 * Dùng GET chứ không HEAD: nhiều máy chủ trả 405 cho HEAD hoặc không kèm đủ
 * header bảo mật trong câu trả lời HEAD. Chỉ đọc header rồi bỏ thân trang.
 */
export async function kiemNhung(url: string, choToiDa = 8000): Promise<{ nhung: boolean; lyDo?: string }> {
  const yt = await kiemYouTube(url, choToiDa);
  if (yt) return yt;
  const dung = new AbortController();
  const hen = setTimeout(() => dung.abort(), choToiDa);
  try {
    const r = await fetch(url, {
      signal: dung.signal,
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (ShowStream)" },
    });
    const xfo = (r.headers.get("x-frame-options") || "").toLowerCase();
    const csp = (r.headers.get("content-security-policy") || "").toLowerCase();
    const tuChoi = csp.match(/frame-ancestors\s+([^;]+)/)?.[1]?.trim();

    if (xfo.includes("deny")) return { nhung: false, lyDo: "trang đặt X-Frame-Options: DENY" };
    if (xfo.includes("sameorigin")) return { nhung: false, lyDo: "trang đặt X-Frame-Options: SAMEORIGIN" };
    // frame-ancestors 'none' là cấm hẳn; danh sách cụ thể thì gần như chắc không có mình
    if (tuChoi && (tuChoi.includes("'none'") || !tuChoi.includes("*"))) {
      return { nhung: false, lyDo: `trang chỉ cho nhúng từ: ${tuChoi.slice(0, 40)}` };
    }
    if (!r.ok) return { nhung: false, lyDo: `máy chủ trả ${r.status}` };
    return { nhung: true };
  } catch (e: any) {
    // Không hỏi được thì KHÔNG đoán là nhúng được: thà thẻ ghi "chưa kiểm tra
    // được" còn hơn bấm vào ra khung trắng trước mặt khách.
    return { nhung: false, lyDo: e?.name === "AbortError" ? "hỏi quá lâu không trả lời" : "không gọi được tới trang" };
  } finally {
    clearTimeout(hen);
  }
}

/**
 * YouTube phải hỏi RIÊNG, không hỏi header là đủ.
 *
 * Trang /embed/<id> của video đã bị xoá vẫn trả về 200 và vẫn cho nhúng — nhúng
 * vào thì nó hiện "Video unavailable" trên nền đen. Tức là kiểm header thấy ngon
 * lành mà bấm lên TV trước mặt khách lại ra màn báo lỗi của YouTube.
 *
 * Bắt được thật ngay lần thử đầu: link "Soi mẫu nhà (3D)" trong tài liệu bán
 * hàng trỏ vào một video không còn tồn tại.
 *
 * oEmbed là nơi hỏi rẻ và dứt khoát: 200 = còn và cho nhúng, 401 = riêng tư,
 * 404 = đã xoá hoặc chủ kênh tắt nhúng.
 */
async function kiemYouTube(url: string, choToiDa: number): Promise<{ nhung: boolean; lyDo?: string } | null> {
  let id = "";
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host !== "youtube.com" && host !== "m.youtube.com" && host !== "youtu.be") return null;
    id = u.pathname.match(/^\/embed\/([\w-]+)/)?.[1]
      || u.searchParams.get("v")
      || (host === "youtu.be" ? u.pathname.slice(1) : "");
  } catch { return null; }
  if (!id) return null;

  const dung = new AbortController();
  const hen = setTimeout(() => dung.abort(), choToiDa);
  try {
    const hoi = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
    const r = await fetch(hoi, { signal: dung.signal });
    if (r.ok) return { nhung: true };
    if (r.status === 401) return { nhung: false, lyDo: "video để chế độ riêng tư" };
    if (r.status === 404) return { nhung: false, lyDo: "video không còn trên YouTube (đã xoá hoặc chủ kênh tắt nhúng)" };
    return { nhung: false, lyDo: `YouTube trả ${r.status}` };
  } catch {
    return { nhung: false, lyDo: "không hỏi được YouTube" };
  } finally {
    clearTimeout(hen);
  }
}

/**
 * Rút link kèm tên từ chữ của tài liệu.
 *
 * Tên = chữ đứng trước link trên CÙNG MỘT DÒNG, cắt ở dấu hai chấm cuối. Không
 * có chữ nào thì bỏ qua link đó: thẻ không tên thì sales không biết gọi thế nào.
 */
export function rutLienKet(cacTaiLieu: { ten: string; chu: string }[]): LienKet[] {
  const theoLink = new Map<string, LienKet>();
  const timUrl = /https?:\/\/[^\s<>"')\]]+/g;

  for (const tl of cacTaiLieu) {
    for (const dong of (tl.chu || "").split(/\r?\n/)) {
      for (const m of dong.matchAll(timUrl)) {
        const goc = m[0].replace(/[.,;)]+$/, "");       // bỏ dấu câu dính đuôi
        let truoc = dong.slice(0, m.index ?? 0).replace(RAC, " ").trim();
        truoc = truoc.replace(/[:\-–—]\s*$/, "").trim();
        // Lấy mệnh đề cuối: "Chị tham khảo website bên em" thì cả câu là tên được,
        // nhưng câu dài quá thì cắt còn phần sau dấu chấm/phẩy cuối cùng.
        const cat = truoc.split(/[.;]\s+/).pop() || truoc;
        // Bỏ dấu đầu dòng của markdown: "- Tên: url" thì tên là "Tên", không
        // phải "- Tên". Đo trên kịch bản bán hàng, thẻ in ra kèm cả dấu gạch.
        const ten = cat.replace(/^[-*•+]\s*|^\d+[.)]\s*/, "").trim().slice(0, 48);
        /**
         * Tên phải có ÍT NHẤT HAI CHỮ.
         *
         * File do công cụ sinh ra ghi trần trụi "url: https://…" — tên một chữ
         * như "url" thì sales không biết gọi thế nào, mà thẻ cũng chẳng nói lên
         * điều gì. Hai chữ trở lên nghĩa là có người đặt tên cho nó.
         */
        if (!ten || ten.split(/\s+/).length < 2) continue;
        try {
          const host = new URL(goc).hostname.replace(/^www\./, "");
          if (MAY_CHU_NOI_BO.some(x => host === x || host.endsWith("." + x))) continue;
        } catch { continue; }
        if (theoLink.has(goc)) continue;
        theoLink.set(goc, { ten, goc, nhungDuoc: nanLink(goc) });
      }
    }
  }
  return [...theoLink.values()];
}
