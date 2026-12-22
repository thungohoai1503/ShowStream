import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useDeepgram } from "./hooks/useDeepgram";
import { useTopics } from "./hooks/useTopics";
import { useDuAn } from "./hooks/useDuAn";
import { TvVideo } from "./TvVideo";
import type { Topic, Analysis, SoLieu, TheBanDo, TheChu, TheLuoi, TheTrang, TheLienKet, TheLoAnh } from "./types";
import { MAX_DISPLAY_IMAGES, NHIP_DOI_ANH, CAC_NHIP_DOI_ANH, KHOA_NHIP } from "../shared-config";
import { LogoShowStream } from "./LogoShowStream";
import { kenhMan, type KenhMan } from "./kenh-man";
import { themNhom, truotNhom, conLai, traiPhang, tachTheoMau, ANH_MOI_NHOM, SO_NHOM_TOI_DA, soPhim, timTheoPhim, type NhomAnh } from "../topic-reel";

// MAX_DISPLAY_IMAGES lấy từ shared-config.ts — server dùng chung đúng số này,
// khai báo hai nơi thì sửa một bên là lệch âm thầm

/**
 * Rút danh sách ảnh xuống tối đa 9. KHÔNG lấy 9 ảnh đầu: topic "tầng" gom ảnh
 * của nhiều phòng, lấy đầu danh sách sẽ dồn hết vào phòng đầu tiên và bỏ sót
 * các phòng còn lại. Thay vào đó lấy luân phiên mỗi phòng một ảnh (round-robin)
 * để 9 ảnh phủ được nhiều phòng nhất, giữ nguyên thứ tự gốc.
 */
function capImages<T extends { images: string[] }>(topic: T): T {
  if (topic.images.length <= MAX_DISPLAY_IMAGES) return topic;
  const groups = new Map<string, string[]>();
  for (const img of topic.images) {
    const room = img.slice(0, img.lastIndexOf("/")); // thư mục cha = phòng
    if (!groups.has(room)) groups.set(room, []);
    groups.get(room)!.push(img);
  }
  const picked: string[] = [];
  const lists = [...groups.values()];
  for (let round = 0; picked.length < MAX_DISPLAY_IMAGES; round++) {
    let addedThisRound = false;
    for (const list of lists) {
      if (picked.length >= MAX_DISPLAY_IMAGES) break;
      if (round < list.length) { picked.push(list[round]); addedThisRound = true; }
    }
    if (!addedThisRound) break; // hết ảnh ở mọi nhóm
  }
  const order = new Map(topic.images.map((img, i) => [img, i]));
  picked.sort((a, b) => order.get(a)! - order.get(b)!);
  return { ...topic, images: picked };
}

/**
 * Góc trên bên phải của ảnh sáng hay tối — dùng để chọn màu chữ tiêu đề khi
 * tiêu đề phải đè lên ảnh (ảnh đứng, không còn khoảng trống bên trên).
 *
 * Vì sao phải đo: 25/189 ảnh rơi vào diện đè, độ sáng góc trải từ 111 (phòng
 * tắm tối) đến 244 (nền trời ảnh ngoại thất). Một màu chữ cố định sẽ chìm ở
 * khoảng một nửa số ảnh — chữ trắng mất hút trên nền trời, chữ đen mất hút
 * trong phòng tắm tối.
 */
function cornerIsLight(img: HTMLImageElement): boolean {
  try {
    const c = document.createElement("canvas");
    c.width = 40;
    c.height = 10;
    const cx = c.getContext("2d", { willReadFrequently: true });
    if (!cx || !img.naturalWidth) return true;
    const w = img.naturalWidth * 0.45;   // vùng chữ chiếm chưa tới nửa bề ngang
    const h = img.naturalHeight * 0.1;
    cx.drawImage(img, img.naturalWidth - w, 0, w, h, 0, 0, 40, 10);
    const d = cx.getImageData(0, 0, 40, 10).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    return sum / (d.length / 4) > 150;
  } catch {
    return true; // ảnh khác nguồn làm "bẩn" canvas → cứ coi như nền sáng
  }
}

/**
 * Đúng những phím mà bảng điều khiển có xử lý — xem hàm bắt phím trong App.
 *
 * Cần một danh sách đóng vì màn chiếu CHUYỂN TIẾP phím rồi gọi preventDefault.
 * Chuyển tiếp tất tật thì nuốt luôn phím của trình duyệt: F11 không bung được
 * toàn màn hình, F5 không tải lại. Người dùng báo đúng lỗi này.
 *
 * Sửa danh sách ở đây thì nhớ sửa cả hàm xử lý — hai chỗ lệch nhau thì phím bấm
 * ở màn chiếu sẽ im lặng không ăn, mà chẳng có gì báo vì sao.
 */
/**
 * Đổi ảnh trong lưới 9 ô mất đúng ngần này. Phải KHỚP với thời lượng hiệu ứng
 * .bc3-anh-cu / .bc3-anh-moi trong index.css — lệch thì hoặc ảnh cũ biến mất
 * giữa chừng, hoặc nó nằm lại sau khi hiệu ứng đã xong.
 */
const NHIP_DOI_ANH_LUOI = 500;

/**
 * Thả Enter rồi mới tắt micro sau ngần này.
 *
 * Người ta hay thả phím ngay lúc vừa bật ra chữ cuối, chữ đó chưa kịp vào micro.
 * Nán thêm một chút là giữ được đuôi câu. Bấm lại trong khoảng này thì nghe
 * tiếp luôn, không tắt rồi bật (bật lại mất vài trăm ms mở micro).
 */
const NHA_ENTER_TRE = 300;

/**
 * Bấm Enter NHANH (dưới ngần này) = bấm một cái → nghe NGHE_MOT_LAN rồi tự tắt.
 * Giữ lâu hơn = giữ để nói, thả ra là thôi nghe.
 *
 * Hai kiểu hợp nhau: câu ngắn thì giữ phím cho gọn, câu dài hay lúc tay đang
 * bận chỉ vào màn hình thì bấm một cái rồi nói thoải mái. 400ms là quãng bấm
 * dứt khoát, chưa ai giữ để nói mà chỉ giữ ngần ấy.
 */
const NHAN_NHANH = 400;
const NGHE_MOT_LAN = 10_000;

/**
 * Bấm một cái rồi nói xong, im chừng này là DỪNG LUÔN, không chờ hết 10 giây.
 *
 * Mười giây là hạn trên phòng trường hợp không ai nói gì; còn khi khách đã nói
 * xong thì mỗi giây chờ thêm là một giây họ nhìn màn hình đứng yên. 1,5 giây đủ
 * để bắc qua nhịp ngừng giữa câu mà không cắt ngang người đang nói.
 *
 * Chỉ tính SAU khi nghe được tiếng nói đầu tiên: bấm xong còn quay sang khách
 * nói "anh chị hỏi đi" thì chưa có gì để phân tích, cắt lúc đó là cắt hụt.
 */
const IM_LANG_DUNG = 1_500;
/** Nhịp hỏi "im được bao lâu rồi" — 250ms đủ nhạy, không tốn gì */
const NHIP_DO_IM_LANG = 250;

/**
 * Tiền tố đánh dấu một ô trong lưới là THẺ chứ không phải ảnh.
 *
 * Dùng dấu hai chấm vì tên file ảnh trên Windows không bao giờ chứa nó — không
 * có cách nào một tấm ảnh thật bị nhận nhầm thành thẻ.
 */
const TIEN_TO_THE = "the:";

const laThe = (s: string) => s.startsWith(TIEN_TO_THE);

/** Ô VIDEO — tệp .mp4 trong thư mục chủ đề. Khớp VIDEO_EXTS bên server.ts. */
const laVideo = (s: string | null | undefined) => !!s && /\.(mp4|webm|m4v|mov)$/i.test(s);

/** Tối đa ba gạch đầu dòng trên màn chữ — quá ba là khách không đọc hết. */
const TOI_DA_DONG_TV = 3;

function laPhimCuaUngDung(k: string): boolean {
  return /^[0-9]$/.test(k)
    || k === "ArrowLeft" || k === "ArrowRight" || k === "ArrowUp" || k === "ArrowDown"
    || k === " " || k === "p" || k === "P"
    || k === "Insert" || k === "Home" || k === "End" || k === "Escape"
    // Enter là phím micro — bấm ở màn chiếu cũng phải về được sale
    || k === "Enter"
    // T đưa câu trả lời lên TV
    || k === "t" || k === "T" || k === "/"
    || k === "." || k === "Delete" || k === "Backspace" || k === "Decimal"
    // +/- lật tiếp rổ ảnh của hàng đang chiếu
    || k === "+" || k === "=" || k === "-" || k === "_";
}

export default function App() {
  const dg = useDeepgram();
  const topics = useTopics();
  /** Dự án đang chạy — ShowStream chạy nhiều dự án, mỗi lúc một (du-an.ts). */
  const { duAn, dangChuyen, chuyen } = useDuAn();
  const thamSo = new URLSearchParams(location.search);
  /**
   * Có xoay nội dung 90 độ không.
   *
   * Mặc định: TỰ XOAY khi khung nhìn nằm NGANG. Lý do — vào chế độ TV trên một
   * màn ngang gần như luôn nghĩa là màn đó đang treo dọc mà hệ điều hành không
   * xoay được. Màn vốn đã dọc thì không có gì phải sửa, nên không xoay.
   *
   * Ép bằng đường dẫn khi cần:
   *   ?xoay=90    quay theo chiều kim đồng hồ
   *   ?xoay=270   quay ngược lại
   *   ?xoay=0     KHÔNG xoay, và nhớ luôn cho máy này
   *
   * Cần ?xoay=0 vì lúc xem thử trên laptop — cũng là màn ngang — tự xoay sẽ làm
   * nội dung nằm nghiêng, phải nghiêng đầu mới đọc được. Đặt một lần là máy nhớ.
   */
  const KHOA_KHONG_XOAY = "nyah.khongXoay";
  const lopXoay = (() => {
    const g = thamSo.get("xoay");
    if (g === "0") { try { localStorage.setItem(KHOA_KHONG_XOAY, "1"); } catch {} return ""; }
    if (g === "90") return "tv-xoay-90";
    if (g === "270") return "tv-xoay-270";
    if (g !== null) return "";                       // gõ sai → không xoay
    try { if (localStorage.getItem(KHOA_KHONG_XOAY)) return ""; } catch {}
    // Không chỉ định gì → tự quyết theo hình dạng màn
    return window.innerWidth > window.innerHeight ? "tv-xoay-90" : "";
  })();
  /**
   * Mở thẳng chế độ TV bằng đường dẫn:  ?tv=1  hoặc  ?xoay=90
   *
   * ?xoay cũng tự vào chế độ TV vì không có lý do nào để xoay bảng điều khiển —
   * xoay chỉ có nghĩa với màn chiếu cho khách. Lần đầu tôi tách hai thứ này, kết
   * quả là mở ?xoay=90 vẫn ra bảng điều khiển nằm ngang và trông như hỏng.
   */
  /**
   * MỘT MÀN:  ?mot=1  — thường là điện thoại.
   *
   * Màn hình vừa NGHE vừa CHIẾU: không có bảng điều khiển nào bên cạnh, không
   * có bàn phím. Nó chạy vai "sale" (tức tự nghe, tự phân tích, tự chọn ảnh)
   * nhưng vẽ ra giao diện TV.
   *
   * Hai thứ khác hẳn bản hai màn:
   *   - Câu nhạy cảm (giá, lãi suất, bàn giao) TỰ HIỆN, không chờ bấm duyệt.
   *     Một màn thì người cầm máy cũng là người hỏi: thấy không đúng ý thì hỏi
   *     lại câu khác, chứ chờ duyệt trên chính cái máy mình đang cầm là thừa.
   *   - Có dải nút chạm, vì không có phím 1-9 / Enter / T / Esc.
   */
  const motMan = thamSo.has("mot");
  const [tvMode, setTvMode] = useState(() => motMan || thamSo.has("tv") || thamSo.has("xoay"));
  /**
   * Cửa sổ này là MÀN CHIẾU CHO KHÁCH hay BẢNG ĐIỀU KHIỂN của sales?
   *
   * Mở bằng ?tv hoặc ?xoay là màn chiếu: nó chỉ vẽ lại những gì bảng điều khiển
   * đẩy sang, không tự chạy slideshow, không bắt phím, không tự đổi chủ đề.
   * Hai cửa sổ mà mỗi bên tự quyết thì chỉ vài phút là lệch nhau.
   *
   * Bấm nút TV Mode trên chính bảng điều khiển thì KHÔNG thành màn chiếu — đó
   * vẫn là cửa sổ đang lái, chỉ là đang xem toàn màn hình.
   */
  /**
   * BA VAI, MỖI VAI MỘT MÀN HÌNH.
   *
   *   sale  (mặc định)      — NGƯỜI LÁI. Có mic, có bàn phím, có nhắc bài. Chạy
   *                           đồng hồ slideshow và đẩy trạng thái sang hai màn kia.
   *   admin (?man=admin)    — CHỈ THEO DÕI. Xem lời nói, xem phân tích ra chủ đề
   *                           gì, xem đang chiếu ảnh nào. Cộng vài nút bảo trì.
   *   tv    (?tv / ?xoay)   — MÀN CHIẾU CHO KHÁCH. Chỉ vẽ lại.
   *
   * VÌ SAO CHỈ MỘT VAI ĐƯỢC LÁI. Mỗi cửa sổ lái sẽ chạy một đồng hồ slideshow
   * riêng và cùng đẩy hình sang TV. Hai cái đẩy thì TV bị giằng qua giằng lại,
   * và bấm dừng bên này thì bên kia vẫn chạy — đúng lỗi đã gặp thật. Nên admin
   * KHÔNG lái, dù nó trông giống bảng điều khiển cũ.
   */
  const vaiTro: "sale" | "admin" | "tv" =
    motMan ? "sale"                       // một màn thì nó vừa lái vừa chiếu
    : thamSo.has("tv") || thamSo.has("xoay") ? "tv"
    : thamSo.get("man") === "admin" ? "admin"
    : "sale";
  /**
   * Cửa sổ này KHÔNG lái — nhận trạng thái từ màn sale rồi vẽ lại.
   *
   * Trước đây biến này tên laManChieu vì chỉ có hai vai. Nay admin cũng không
   * lái nhưng lại chẳng phải màn chiếu, nên tên cũ hoá sai. Đặt theo đúng thứ
   * nó quyết định: có lái hay không.
   */
  const khongLai = vaiTro !== "sale";
  const [slideIdx, setSlideIdx] = useState(0);
  const [prevSlideIdx, setPrevSlideIdx] = useState(-1);
  const [activeTopic, setActiveTopic] = useState<Topic | null>(null);
  const [autoSlide, setAutoSlide] = useState(true);
  // v4: băng 3 chủ đề gần nhất, mỗi chủ đề 3 ảnh. Nhóm mới nhất ở đầu mảng (bên trái).
  const [bang, setBang] = useState<NhomAnh[]>([]);
  /**
   * Băng hiện tại, đọc được từ trong effect mà không phải khai vào danh sách
   * phụ thuộc. Khai vào thì effect đổi chủ đề chạy lại mỗi lần băng nhúc nhích,
   * mà chính nó lại sửa băng — vòng lặp.
   */
  const bangRef = useRef<NhomAnh[]>([]);
  useEffect(() => { bangRef.current = bang; }, [bang]);
  // Nhịp đã chọn phải sống qua lần mở sau: TV Mode không có ô chọn, sales đặt ở
  // bảng điều khiển rồi mới bật TV — reset về mặc định là mất luôn lựa chọn đó.
  const [slideInterval, setSlideInterval] = useState(() => {
    const luu = Number(localStorage.getItem(KHOA_NHIP));
    return CAC_NHIP_DOI_ANH.includes(luu) ? luu : NHIP_DOI_ANH;
  });
  const [transitioning, setTransitioning] = useState(false);
  /* Hình dạng của tấm ĐANG THOÁT. Ảnh vào và ảnh ra dùng chung biến CSS --tv-top
     và --tv-img-h, nên khi ảnh mới tải xong và tính lại bố cục thì tấm đang mờ
     dần bị nhảy sang kích thước mới ngay giữa chừng — thấy rõ khi hai ảnh liên
     tiếp khác tỷ lệ. Chốt lại hình dạng cũ cho nó thoát cho êm. */
  const layoutRef = useRef({ top: 0, imgH: 0, bottom: 0 });
  const [prevLayout, setPrevLayout] = useState({ top: 0, imgH: 0, bottom: 0 });
  const anhDaNap = useRef(new Map<string, HTMLImageElement>());
  const [topicKnowledge, setTopicKnowledge] = useState<{title: string; excerpt: string}[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  /** Enter đang được giữ, và bộ hẹn tắt micro sau khi thả (xem NHA_ENTER_TRE) */
  const giuEnterRef = useRef(false);
  const thaEnterRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Lúc bắt đầu nhấn — để biết là bấm một cái hay giữ (xem NHAN_NHANH) */
  const nhanLucRef = useRef(0);
  /** Bộ hẹn tắt của kiểu bấm một cái, và cờ "lần nhấn này là để dừng nó" */
  const nghe10Ref = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const nhanDeDungRef = useRef(false);
  /**
   * Ảnh đang chiếu, chữ ký băng ảnh, và hàm chuyển cảnh — giữ dạng ref.
   *
   * Người nhận tin bên màn chiếu cần cả ba, nhưng nếu đưa chúng vào danh sách
   * phụ thuộc thì mỗi lần đổi ảnh là gỡ đăng ký rồi đăng ký lại. Tin nào rơi
   * đúng kẽ hở đó là mất, mà mất một bản đẩy nghĩa là TV đứng lại ở ảnh cũ.
   */
  const slideIdxRef = useRef(0);
  const chuKyBangRef = useRef("");
  const goToSlideRef = useRef<(next: number, force?: boolean) => void>(() => {});
  const containerRef = useRef<HTMLDivElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  /**
   * GIỮ MÀN HÌNH THỨC ở chế độ một màn.
   *
   * Điện thoại tự tắt màn sau một hai phút. Đang tư vấn mà màn tối thì phải cầm
   * lên mở khoá, và lần mở lại micro cũng đứt — tệ hơn là khách thấy hết.
   *
   * Trình duyệt chỉ cho xin khoá sau một CỬ CHỈ của người dùng, nên xin lúc chạm
   * nút nghe chứ không xin lúc mở trang. Trả khoá lại khi rời trang; mất khoá do
   * chuyển tab thì xin lại khi quay về.
   */
  const khoaThucRef = useRef<any>(null);
  useEffect(() => {
    if (!motMan || !dg.listening) return;
    let huy = false;
    const xin = async () => {
      try {
        const nav: any = navigator;
        if (!nav.wakeLock || khoaThucRef.current) return;
        const k = await nav.wakeLock.request("screen");
        if (huy) { k.release(); return; }
        khoaThucRef.current = k;
        k.addEventListener?.("release", () => { khoaThucRef.current = null; });
      } catch { /* máy không cho thì thôi, không phải lỗi chặn đường */ }
    };
    xin();
    const khiHien = () => { if (document.visibilityState === "visible") xin(); };
    document.addEventListener("visibilitychange", khiHien);
    return () => {
      huy = true;
      document.removeEventListener("visibilitychange", khiHien);
      try { khoaThucRef.current?.release(); } catch {}
      khoaThucRef.current = null;
    };
  }, [motMan, dg.listening]);

  /**
   * Kênh nối BẢNG ĐIỀU KHIỂN với MÀN CHIẾU.
   *
   * Cùng máy thì đi thẳng qua BroadcastChannel (1ms), khác máy thì đi vòng qua
   * server. Chi tiết và lý do gửi cả hai đường: xem kenh-man.ts.
   *
   * Nhờ đường thứ hai mà TV có thể TỰ MỞ TRANG qua wifi thay vì nhận video quay
   * lại màn laptop — cast tab phóng ảnh 450×800 lên panel 4K nên nhòe, còn TV tự
   * render thì nét đúng độ phân giải của nó.
   */
  const kenhRef = useRef<KenhMan | null>(null);
  /**
   * Băng tự chạy đang CHỜ video nào phát xong, và việc phải làm khi xong.
   * Video phát ở màn TV (cửa sổ khác, có khi máy khác) nên màn sale không tự
   * biết lúc nào hết — TV báo "video-xong" qua kênh, hoặc hết thời lượng.
   */
  const videoDangChoRef = useRef<string | null>(null);
  /**
   * TV đang phát video KHÔNG TIẾNG vì trình duyệt chặn. Giữ thành trạng thái
   * để màn sale hiện DẢI BÁO ĐỨNG YÊN, không phải thông báo 1,2 giây: sales
   * đang nhìn khách, chớp một cái là lỡ, rồi cả buổi video chạy câm.
   */
  const [tvTatTieng, setTvTatTieng] = useState(false);
  const videoXongRef = useRef<(() => void) | null>(null);
  if (!kenhRef.current) kenhRef.current = kenhMan();
  /** Kết quả phân tích do bảng điều khiển đẩy sang — chỉ dùng ở màn chiếu */
  const [phanTichNhan, setPhanTichNhan] = useState<Analysis | null>(null);
  /** Phát hiện có cửa sổ điều khiển thứ hai đang tranh nhau lái TV */
  const [coBangThuHai, setCoBangThuHai] = useState(false);
  /**
   * Ảnh CŨ của từng ô trong lưới 9 ô, giữ tạm 0,5 giây khi đổi chủ đề.
   *
   * Chủ đề mới đẩy chủ đề cũ ra khỏi băng, nên ba ô đổi ảnh cùng lúc. Không có
   * bước đệm thì ba ô thay ngay trong một khung hình — mắt chỉ ghi nhận một cái
   * giật, không kịp thấy đã đổi sang cái gì.
   *
   * Bảng "phím → ảnh cũ". Rỗng nghĩa là không có ô nào đang chuyển.
   */
  const [anhCu, setAnhCu] = useState<Record<number, string>>({});
  /**
   * Lời nói và danh sách phân tích do màn sale đẩy sang — CHỈ màn admin dùng.
   *
   * Mic nằm ở màn sale, nên admin không tự nghe được gì. Muốn admin theo dõi
   * được cuộc trò chuyện thì phải nhận qua kênh, không có đường nào khác.
   */
  const [loiNoiNhan, setLoiNoiNhan] = useState<typeof dg.transcript>([]);
  const [phanTichListNhan, setPhanTichListNhan] = useState<Analysis[]>([]);
  const latestAnalysis = (khongLai && phanTichNhan
    ? phanTichNhan
    : dg.analyses[0]) as Analysis | undefined;

  /**
   * Chấm nhỏ trên TV cho biết AI nào vừa trả lời.
   *
   * Vì sao cần: từ khi Gemini chọn được cả ảnh, việc rơi xuống đường dự phòng
   * trông y hệt lúc chạy bình thường — trước đây còn nhận ra được vì Gemini chỉ
   * trả lời chữ, ảnh đứng im. Giờ không có dấu hiệu nào cả.
   *
   * Các trạng thái khác (throttled, error) không hiện chấm — chúng đã có cách
   * báo riêng và thêm chấm chỉ làm rối màn hình trước mặt khách.
   */
  const engineDot = (() => {
    const e = latestAnalysis?.engine || "";
    if (e.startsWith("claude")) return { loai: "claude", ten: `Đang chạy bằng ${e}` };
    if (e.startsWith("gemini")) return { loai: "gemini", ten: `Claude không dùng được — đang chạy bằng ${e}` };
    return null;
  })();
  /**
   * Quyết chữ có lên TV hay không, mỗi khi có kết quả phân tích mới.
   *
   * Không có ảnh mà có câu trả lời thì chữ lên thẳng. Riêng nhóm nhạy cảm (giá,
   * lãi suất, bàn giao) thì để trống chờ sales bấm T — sales đọc câu trả lời
   * trên màn mình trước, thấy đúng mới đưa ra trước mặt khách.
   *
   * Câu có ảnh thì xoá chữ đi: ảnh với chữ không chiếm cùng một màn.
   */
  useEffect(() => {
    if (khongLai) return;            // màn chiếu chỉ vẽ lại, không tự quyết
    const a = latestAnalysis;
    if (!a) return;
    const so = a.soLieu?.length ? a.soLieu : null;
    /**
     * CHỈ CON SỐ MỚI LÊN TV. Câu chữ thì không, dù máy có trả lời hay tới đâu.
     *
     * Trước đây câu nào không ra ảnh thì chữ tự lên màn 75 inch. Nhưng mấy câu
     * đó — pháp lý, chính sách, mô tả căn nhà — là thứ SALES NÓI thì hơn: người
     * bán nói có nhấn nhá, có nhìn mặt khách mà thêm bớt, còn một khối chữ trên
     * TV thì khách cắm mặt đọc và sales đứng chờ.
     *
     * Con số thì ngược lại: "11,47 tỷ" đọc từ xa chính xác hơn nghe, và nghe xong
     * khách cũng muốn nhìn lại cho chắc. Nên TV giữ đúng ba thứ: ảnh, bản đồ,
     * và màn số liệu.
     *
     * Câu trả lời đủ vẫn nằm ở MÀN SALE để sales đọc trước khi nói.
     */
    /**
     * MÀN CHỮ THUẦN đã gỡ hẳn ngày 18/11/2026, theo lệnh chủ dự án.
     *
     * Nó từng sống sót ở MỘT MÀN với lý lẽ: điện thoại không có màn nào khác,
     * máy trả lời xong mà màn hình đứng im thì người cầm máy tưởng tìm không
     * ra. Lý lẽ đó đúng, nhưng dự án chưa cần tới nó — mà giữ một nhánh chỉ
     * chạy ở một chế độ, lại không ai dùng, thì nó hỏng âm thầm cho tới lần có
     * người mở điện thoại ra giữa buổi tiếp khách.
     *
     * Nay cả hai chế độ dùng CHUNG một luật: màn hình chỉ nhận CON SỐ. Câu trả
     * lời đủ nằm ở màn sale để sales đọc trước khi nói.
     */
    /**
     * KHÔNG còn chốt "câu có tiền thì chờ sales bấm T".
     *
     * Chủ dự án chốt ngày 5/11/2026: giá trong tài liệu là giá công khai, mà
     * bắt bấm thêm một nhịp giữa lúc đang nói chỉ làm sales lúng túng. Máy chủ
     * cũng thôi gửi cờ duyetTruoc. Phím T nay chỉ để gọi lại hoặc gỡ xuống.
     */
    const len = !a.outOfScope && !!a.answer && !!so;
    setChuTv(len ? a.answer! : null);
    setDataTv(len ? so : null);
    setNhanSo(len ? (a.nhanSo ?? null) : null);

    /**
     * Câu hỏi mới thì GỠ LUÔN bản đồ, y như gỡ chữ.
     *
     * Trước đây chỉ chữ mới tự gỡ, còn bản đồ phải bấm Esc. Mà khách hỏi sang
     * chuyện khác thì TV đã tự đổi ảnh bên dưới rồi — bản đồ treo đè lên thành
     * ra sales nói một đằng, khách nhìn một nẻo, lại không ai nhớ phải bấm Esc
     * giữa lúc đang tiếp khách.
     *
     * Còn thêm một cớ nữa: chữ lên mà bản đồ chưa gỡ thì hai lớp phủ chồng
     * nhau trên cùng một màn.
     *
     * Muốn xem lại thì bấm phím số của thẻ bản đồ — nó vẫn nằm trong lưới.
     */
    if (manBanDoRef.current) setManBanDo(null);

    /**
     * ĐỔI CHỦ ĐỀ thì dọn SẠCH mọi lớp phủ, không riêng bản đồ.
     *
     * Chủ dự án báo ngày 13/11/2026: hỏi sang chủ đề khác mà TV vẫn treo nguyên
     * màn của chủ đề trước. Đúng là vậy — chỉ bản đồ mới có dòng tự gỡ,
     * thẻ trang và thẻ liên kết thì không, nên ảnh của chủ đề mới đổi ở
     * BÊN DƯỚI còn khách vẫn nhìn màn cũ.
     *
     * Gỡ ở ĐÂY được vì effect này chạy TRƯỚC mấy effect dựng lớp phủ của chính
     * lượt này (bản đồ, trang, liên kết đều nằm bên dưới trong file). Lượt này
     * có thẻ gì thì thẻ đó dựng lại ngay sau, còn không có thì màn trả về cho
     * ẢNH của chủ đề mới — đúng thứ khách vừa hỏi.
     *
     * Chỉ gỡ khi ĐỔI chủ đề, không gỡ theo mọi câu: hỏi thêm quanh cùng một
     * chủ đề ("căn đó có thang máy không") thì trang đang mở vẫn là thứ sales
     * đang chỉ tay vào.
     */
    const chuDeMoi = (a.topic || "").trim();
    if (chuDeMoi && chuDeMoi !== (activeTopicRef.current?.name || "")) {
      if (manTrangRef.current) setManTrang(null);
      if (manLienKetRef.current) setManLienKet(null);
      if (manLoAnhRef.current) setManLoAnh(null);
    }

    /**
     * Và thêm nó vào LƯỚI thành một thẻ thuộc chủ đề, y như thẻ bản đồ.
     *
     * Trước đây chữ chỉ là một lớp phủ không thuộc về ai: lên rồi thì nằm trên TV
     * cho tới khi có câu khác đủ điều kiện hoặc sales bấm phím — hỏi sang chủ đề
     * mới mà chủ đề đó không ra ảnh là màn chữ cũ cứ thế treo.
     *
     * Thành thẻ thì nó có chỗ để quay về: chủ đề mới chiếm màn, còn thẻ vẫn nằm
     * trong lưới, bấm số của ô đó là chữ lên lại.
     */
    if (!len) return;
    const dauChu = `chu@${a.at}`;
    if (theChuDaThemRef.current === dauChu) return;
    theChuDaThemRef.current = dauChu;
    /**
     * Tên hàng phải KHÁC tên chủ đề, dù thẻ thuộc về chủ đề đó.
     *
     * themNhom coi tên hàng là danh tính: trùng tên thì nó gộp vào hàng cũ và
     * thay sạch ảnh. Đặt đúng tên chủ đề ("Cosmo Gen 2") là thẻ chữ nuốt luôn
     * hàng ba tấm ảnh Cosmo đang xem. Thêm chữ "Trả lời ·" để hai hàng đứng
     * cạnh nhau mà không giẫm chân.
     */
    /**
     * Tên hàng = LĨNH VỰC của câu hỏi ("Pháp lý", "Giá & thanh toán"…).
     *
     * Ghi "Trả lời" thì mọi câu hỏi không ảnh đều dồn vào một hàng cùng tên, mà
     * nhìn vào lưới cũng không biết hàng đó nói chuyện gì. Lĩnh vực do AI chọn
     * trong một danh sách ĐÓNG, AI chết thì server đoán bằng chữ — nên tên hàng
     * luôn có, và luôn nằm trong chín nhãn đã định.
     *
     * Danh sách đóng còn tránh đụng tên chủ đề thật: themNhom coi tên hàng là
     * danh tính, trùng tên là nuốt mất hàng ảnh của chủ đề đó. Đã soát 73 chủ đề
     * trong SSOT, không cái nào mang tên giống chín nhãn này.
     */
    const tenChuDe = a.linhVuc || "Trả lời";
    const khoaChu = `${TIEN_TO_THE}chu:${a.at}`;
    const theChu: TheChu = { loai: "chu", chu: a.answer!, soLieu: so ?? undefined, tenChuDe,
                             nhanSo: a.nhanSo };
    setTheTrongLuoi(cu => ({ ...cu, [khoaChu]: theChu }));
    setBang(cu => themNhom(cu, tenChuDe, [khoaChu]));
  }, [latestAnalysis, khongLai]);

  const matchedTopic = useMemo(() => {
    if (!latestAnalysis || !topics.data) return null;
    if (latestAnalysis.answerOnly) return null; // Question with answer → don't switch images
    const base = topics.data.topics.find(
      (t) => t.name === latestAnalysis.topic || t.id === latestAnalysis.topic
    ) || null;
    // Claude chọn file ảnh cụ thể → dựng topic ảo (có thể ghép ảnh từ nhiều topic để so sánh)
    const picked = latestAnalysis.images;
    if (picked?.length) {
      return {
        id: `ai__${picked.join("|")}`,
        name: base?.name || latestAnalysis.topic,
        path: base?.path || "",
        keywords: [], description: "", caption: "",
        images: picked,
        knowledge: base?.knowledge || [],
        hasKnowledge: base?.hasKnowledge || false,
      } as Topic;
    }
    return base;
  }, [latestAnalysis, topics.data]);

  // Ảnh mở đầu: chủ đề dự án khai trong du-an/<mã>/du-an.json → anhMoDau
  // (Ny'ah: ngoại thất Cosmo Gen 2). Trước đây "Cosmo Gen 2" viết cứng ở đây.
  // (Trước đây trỏ vào "vi_tri" — chủ đề cũ đã bị bỏ khi chuyển sang SSOT, nên
  //  màn hình mở lên trống trơn chứ không phải hiện sai chủ đề.)
  const defaultSetRef = useRef(false);
  useEffect(() => {
    if (khongLai) return;   // chờ bảng điều khiển đẩy sang, đừng tự chọn ảnh mở đầu
    if (defaultSetRef.current || !topics.data?.topics.length || !duAn) return;
    const list = topics.data.topics;
    const tenMoDau = duAn.hienTai.anhMoDau?.[0] ?? "";
    // Ba tầng dự phòng — mỗi tầng chỉ dùng khi tầng trên không còn tồn tại,
    // để không bao giờ lặp lại cảnh màn hình mở lên trống trơn
    const withImages = (t: Topic) => t.images.length > 0;
    const def =
      list.find(t => !!tenMoDau && t.name === tenMoDau && withImages(t))           // 1. đúng chủ đề dự án khai
      || list.find(t => t.name.split(" - ").length === 1 && withImages(t))         // 2. ngoại thất bất kỳ
      || list.find(withImages);                                                    // 3. bất kỳ chủ đề nào có ảnh
    if (def) {
      if (tenMoDau && def.name !== tenMoDau) {
        console.warn(`[Ảnh mở đầu] Không tìm thấy "${tenMoDau}", dùng tạm "${def.name}". Kiểm tra lại tên chủ đề trong SSOT.`);
      }
      setActiveTopic(def);
      // Ảnh mở đầu cũng theo lựa chọn đã chốt, để màn hình lúc chờ khách cũng là
      // ba tấm đẹp nhất chứ không phải ba tấm đầu thư mục.
      // Kèm CẢ RỔ (def.images) như hàng gọi bằng lời — thiếu là phím +/− ở hàng
      // mở đầu chỉ lật được 3 ô rồi báo "hết ảnh" (bắt 22/12/2026, chủ đề 21 ảnh).
      const hangAnh = (b: NhomAnh[]) =>
        themNhom(b, def.name, def.anhChon?.length ? def.anhChon : capImages(def).images, def.images);
      const theVT = duAn.hienTai.theMoDau;
      if (theVT) {
        /**
         * Dự án khai moDauViTri (Villa Ny'ah): THẺ VỊ TRÍ đứng đầu, giữ phím 1,
         * và lên TV ngay; hàng ảnh nằm dưới (phím 4–6).
         *
         * Dựng thẻ TRƯỚC để nó nhận khối số 0, rồi mới thêm hàng ảnh — themNhom
         * luôn chen hàng mới lên đầu, nên sau đó đảo lại cho thẻ đứng trên.
         */
        const khoa = `${TIEN_TO_THE}ban-do:${theVT.ten}`;
        setTheTrongLuoi(cu => ({ ...cu, [khoa]: theVT }));
        const b = hangAnh(themNhom([], `Vị trí ${theVT.tuDuAn}`, [khoa]));
        setBang([...b.slice(1), b[0]]);
        setChuTv(null); setDataTv(null); setManLoAnh(null);
        setManBanDo(theVT);
      } else {
        setBang(hangAnh([]));
      }
      setSlideIdx(0);
      defaultSetRef.current = true;
    } else {
      console.warn("[Ảnh mở đầu] Không có chủ đề nào chứa ảnh — kiểm tra thư mục SSOT.");
    }
  }, [topics.data, duAn]);

  /**
   * v4: dải ảnh hiển thị = BĂNG CHỦ ĐỀ trải phẳng, không phải ảnh của một chủ đề.
   *
   * Mọi chỗ khác trong file vẫn dùng displayTopic.images như cũ (ảnh chính, đếm
   * số, mũi tên, slideshow), nên chỉ cần đổi nguồn ở đây là cả trang chạy theo.
   */
  const oAnh = useMemo(() => traiPhang(bang), [bang]);

  /**
   * Bắt lúc ô đổi ảnh, giữ ảnh cũ đúng 0,5 giây rồi dọn.
   *
   * So theo TỪNG Ô chứ không so cả băng: khách hỏi tiếp về cùng chủ đề thì băng
   * vẫn đổi nhưng nhiều ô giữ nguyên ảnh, cho chúng nhấp nháy theo là thừa.
   *
   * Chốt thời gian ở một chỗ duy nhất: hằng số dưới đây phải khớp với thời lượng
   * hiệu ứng trong CSS. Lệch nhau thì hoặc ảnh cũ biến mất giữa chừng, hoặc nó
   * nằm lại sau khi hiệu ứng đã xong.
   */
  /** Hướng lần trượt +/- vừa bấm: 1 sang phải, -1 sang trái, 0 là không trượt */
  const huongTruotRef = useRef(0);
  const anhCuTruocRef = useRef<Record<number, { anh: string; ten: string }>>({});
  const henDoiAnhRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (khongLai) return;                       // chỉ màn sale có lưới 9 ô
    const nay: Record<number, { anh: string; ten: string }> = {};
    for (const o of oAnh) nay[o.phim] = { anh: o.anh, ten: o.ten };
    const truoc = anhCuTruocRef.current;
    const doi: Record<number, string> = {};
    for (const [phim, cu] of Object.entries(truoc)) {
      const p = Number(phim);
      // Chỉ mờ-chéo khi ô vẫn thuộc CÙNG chủ đề mà đổi ảnh. Chủ đề mới thì cả
      // hàng trượt vào từ trên (xem băng chuyền bên dưới) — mờ-chéo thêm nữa là
      // hai hiệu ứng chồng lên nhau trên cùng một ô.
      if (nay[p] && nay[p].ten === cu.ten && nay[p].anh !== cu.anh) doi[p] = cu.anh;
    }
    anhCuTruocRef.current = nay;
    // Đang trượt +/- thì bỏ qua mờ-chéo: cả hàng trượt ngang (xem hiệu ứng bên
    // dưới), thêm mờ-chéo trên từng ô là hai hiệu ứng đánh nhau trên cùng tấm ảnh
    if (huongTruotRef.current) return;
    if (!Object.keys(doi).length) return;
    /**
     * GỘP chứ không thay, và bộ đếm giờ nằm ở ref chứ không ở hàm dọn của effect.
     *
     * `bang` bị đặt hai lần liên tiếp khi có chủ đề mới. Bản đầu tôi để hẹn giờ
     * trong hàm dọn: lần chạy thứ hai gọi dọn, hủy mất bộ đếm, rồi so với bảng
     * ref đã cập nhật nên thấy 0 ô đổi và thoát sớm — bảng ảnh cũ bị ghi đè mất
     * gần hết. Đo được: 8 ô đổi ảnh nhưng chỉ 2 ô chạy hiệu ứng.
     */
    setAnhCu(cu => ({ ...cu, ...doi }));
    clearTimeout(henDoiAnhRef.current);
    henDoiAnhRef.current = setTimeout(() => setAnhCu({}), NHIP_DOI_ANH_LUOI);
  }, [oAnh, khongLai]);

  /**
   * Lưới 9 ô xếp theo BĂNG CHUYỀN: mỗi hàng là một chủ đề, mới nhất ở trên cùng.
   *
   * Số vẫn là nhãn gắn với nhóm (xem topic-reel.ts) và nằm TRONG ô, nên khi hàng
   * tụt xuống thì số tụt theo — phím 4 vẫn là bếp dù bếp đã xuống hàng giữa. Đổi
   * lại, hàng trên cùng không phải lúc nào cũng là 1 2 3.
   *
   * Khối số chưa nhóm nào giữ thì thành hàng trống, xếp dưới cùng.
   */
  const hangLuoi = useMemo(() => {
    const dangDung = new Set(bang.map(n => n.khoi));
    const khoiTrong = Array.from({ length: SO_NHOM_TOI_DA }, (_, k) => k).filter(k => !dangDung.has(k));
    return [
      ...bang.map(n => ({ khoa: `nhom:${n.ten}`, khoi: n.khoi, ten: n.ten, con: conLai(n), truoc: n.batDau })),
      ...khoiTrong.map(k => ({ khoa: `trong:${k}`, khoi: k, ten: "", con: 0, truoc: 0 })),
    ];
  }, [bang]);
  const chuKyHang = hangLuoi.map(h => h.khoa).join("|");

  /**
   * Cho các hàng TRƯỢT tới chỗ mới thay vì nhảy (kỹ thuật FLIP).
   *
   * React đã đặt hàng vào vị trí mới trước khi hàm này chạy; ở đây chỉ đo độ
   * lệch so với lần vẽ trước rồi cho hàng chạy từ chỗ cũ về chỗ mới:
   *   - hàng còn giữ: trượt từ vị trí cũ xuống (hoặc lên, nếu chủ đề cũ được hỏi lại);
   *   - hàng mới ở trên cùng: trượt vào từ phía trên khung;
   *   - hàng bị đẩy ra: React đã gỡ nó, nên vẽ lại một BẢN SAO ở chỗ cũ, cho nó
   *     trượt xuống rồi mờ đi. Bản sao nằm ở lớp riêng dưới các hàng thật, React
   *     không quản lớp đó nên thêm/bớt con trong đó không đụng tới cây của React.
   * Thay trọn cả băng (lệnh so sánh) thì không có hàng nào để trượt theo — khi đó
   * chỉ mờ cũ, hiện mới.
   *
   * Nhớ THỨ TỰ hàng chứ không nhớ toạ độ điểm ảnh. Ba hàng luôn cách đều nhau,
   * nên độ lệch = (thứ tự cũ − thứ tự mới) × bước một hàng, với bước đo ngay lúc
   * trượt. Bản đầu nhớ toạ độ: đổi cỡ cửa sổ (kéo sang màn 27", bấm F11) giữa
   * hai câu hỏi là toạ độ cũ sai hết, hàng nhảy sai quãng — đo được hàng 7-8-9
   * đứng yên mà vẫn bị cho trượt 454px.
   */
  const hangRef = useRef(new Map<string, HTMLElement>());
  const thuTuHangRef = useRef(new Map<string, number>());
  const lopRoiRef = useRef<HTMLDivElement>(null);

  /**
   * Bấm +/- → ba ảnh của hàng đó TRƯỢT NGANG sang ảnh kế tiếp.
   *
   * Không dùng mờ-chéo như lúc đổi chủ đề: trượt cho thấy rõ ảnh vừa xem đi về
   * đâu và ảnh mới đến từ đâu, nên sales biết mình đang ở khúc nào của rổ. Mờ
   * -chéo thì ba ô cùng đổi một lúc, nhìn như vừa đổi hẳn chủ đề.
   *
   * Chạy sau khi React đã vẽ khung mới: đặt sẵn dải ở vị trí CŨ rồi cho nó chạy
   * về 0, nên không có khung nào nhấp nháy ở giữa.
   */
  const viTriAnhRef = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const truoc = viTriAnhRef.current;
    const nay = new Map(bang.map(n => [`nhom:${n.ten}`, n.batDau]));
    viTriAnhRef.current = nay;
    const huong = huongTruotRef.current;
    huongTruotRef.current = 0;
    if (!huong || !truoc.size) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    nay.forEach((batDau, khoa) => {
      if (truoc.get(khoa) === batDau) return;
      const hang = hangRef.current.get(khoa);
      const dai = hang?.querySelector<HTMLElement>(".bc3-hang-anh");
      const o = dai?.querySelector<HTMLElement>(".bc3-o");
      if (!dai || !o) return;
      const gap = parseFloat(getComputedStyle(dai).columnGap) || 0;
      const buoc = (o.offsetWidth + gap) * huong;   // + thì ảnh mới tới từ bên phải
      dai.getAnimations().forEach(a => a.cancel());
      dai.animate(
        [{ transform: `translateX(${buoc}px)` }, { transform: "none" }],
        { duration: NHIP_DOI_ANH_LUOI, easing: "cubic-bezier(.4,0,.2,1)" },
      );
    });
  }, [bang]);
  useLayoutEffect(() => {
    const hang = hangRef.current;
    const truoc = thuTuHangRef.current;
    const nay = new Map(hangLuoi.filter(h => hang.get(h.khoa)?.isConnected).map((h, i) => [h.khoa, i]));
    thuTuHangRef.current = nay;

    const lop = lopRoiRef.current;
    const tatHieuUng = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (lop && truoc.size && nay.size && !tatHieuUng) {
      lop.replaceChildren();                     // dọn bản sao của lượt trước còn dở
      const mau = hang.get(hangLuoi[0].khoa)!;
      const cao = mau.offsetHeight;
      const buoc = cao + (parseFloat(getComputedStyle(mau.parentElement!).rowGap) || 0);
      const conGiu = [...nay.keys()].some(k => truoc.has(k));
      const nhip = { duration: NHIP_DOI_ANH_LUOI, easing: "cubic-bezier(.4,0,.2,1)" };

      nay.forEach((i, khoa) => {
        const el = hang.get(khoa)!;
        el.getAnimations().forEach(a => a.cancel());
        const cu = truoc.get(khoa);
        if (cu !== undefined) {
          if (cu === i) return;
          // Hàng đi LÊN (chủ đề cũ được hỏi lại) vượt qua các hàng khác → nổi lên trên
          if (cu > i) { el.style.zIndex = "2"; }
          el.animate([{ transform: `translateY(${(cu - i) * buoc}px)` }, { transform: "none" }], nhip)
            .finished.then(() => { el.style.zIndex = ""; }, () => { el.style.zIndex = ""; });
        } else if (conGiu && i === 0) {
          el.animate([{ transform: `translateY(${-buoc}px)` }, { transform: "none" }], nhip);
        } else {
          el.animate([{ opacity: 0 }, { opacity: 1 }], nhip);
        }
      });

      truoc.forEach((i, khoa) => {
        if (nay.has(khoa)) return;
        const goc = hang.get(khoa);
        if (!goc) return;
        const banSao = goc.cloneNode(true) as HTMLElement;
        banSao.querySelectorAll(".dang-chieu").forEach(e => e.classList.remove("dang-chieu"));
        Object.assign(banSao.style, { position: "absolute", left: "0", right: "0", top: `${i * buoc}px`, height: `${cao}px` });
        lop.append(banSao);
        banSao.animate(
          conGiu
            ? [{ transform: "none", opacity: 1 }, { transform: `translateY(${buoc}px)`, opacity: 0 }]
            : [{ opacity: 1 }, { opacity: 0 }],
          { ...nhip, fill: "forwards" },
        ).finished.then(() => banSao.remove(), () => banSao.remove());
      });
    }
    // Hàng đã gỡ khỏi trang thì thôi giữ tham chiếu (chỉ cần tới lúc sao chép ở trên)
    hang.forEach((el, khoa) => { if (!el.isConnected) hang.delete(khoa); });
  }, [chuKyHang]);
  const displayTopic = useMemo(() => {
    if (!oAnh.length) return null;
    return {
      id: `reel__${oAnh.map(o => o.phim).join("-")}`,
      name: bang[0]?.ten || "",
      path: "",
      images: oAnh.map(o => o.anh),
      knowledge: [], hasKnowledge: false, description: "", caption: "",
    } as unknown as Topic;
  }, [oAnh, bang]);

  /**
   * Đổi chủ đề khi có kết quả phân tích mới.
   *
   * Trước đây có dòng `if (!autoSlide) return;` chặn hẳn việc này khi slideshow
   * đang tạm dừng. Ý định ban đầu là: sales bấm phím dừng ở một tấm để thuyết
   * minh thì đừng giật ảnh đi. Nhưng nó chặn luôn cả trường hợp khách hỏi sang
   * chủ đề KHÁC — bấm thumbnail một lần là từ đó màn hình đứng im vĩnh viễn,
   * dù bên dưới vẫn trả lời đúng. Đúng lỗi khách báo.
   *
   * Điều kiện `matchedTopic.id !== activeTopic?.id` đã đủ bảo vệ ý định cũ: cùng
   * chủ đề thì không nhảy về ảnh 1. Câu hỏi mới về chủ đề mới là ý muốn rõ ràng
   * của người dùng, phải được ưu tiên hơn trạng thái tạm dừng.
   */
  useEffect(() => {
    if (khongLai) return;   // màn chiếu chỉ vẽ lại, không tự đổi chủ đề
    if (!matchedTopic) return;
    // Đưa chủ đề mới vào băng.
    //
    // anhChon là 3 tấm đã được chọn: người chọn qua chon.txt, hoặc server tự
    // chọn. Chỉ dùng khi Claude KHÔNG tự chỉ định ảnh — Claude chỉ đích danh
    // ảnh nào (so sánh, "cho xem cái bếp") thì phải tôn trọng lựa chọn đó.
    const tuChon = !latestAnalysis?.images?.length && matchedTopic.anhChon?.length
      ? { ...matchedTopic, images: matchedTopic.anhChon }
      : capImages(matchedTopic);
    const nhomMoi = tachTheoMau(matchedTopic.name, tuChon.images);
    /**
     * MỘT phép so sánh = MỘT chủ đề, chiếm đúng một hàng: mỗi mẫu một ảnh, tên
     * hàng ghi "A ⇄ B". Ô thứ ba của hàng để trống.
     *
     * Bản cũ dọn sạch băng rồi trải 3 ảnh mỗi mẫu, chiếm 2 hàng cho một phép so
     * sánh — khách hỏi so sánh là mất hết chủ đề vừa xem, mà lưới chỉ so được
     * một lần. Nay so sánh đi qua đúng cửa themNhom như chủ đề thường: băng
     * chuyền giữ nguyên hai chủ đề trước đó, và ba hàng so được ba lần.
     */
    const nhom = nhomMoi.length > 1
      ? {
          ten: nhomMoi.map(n => n.ten).join(" ⇄ "),
          anh: nhomMoi.slice(0, ANH_MOI_NHOM).map(n => n.anh[0]).filter(Boolean),
          // So sánh: mỗi mẫu góp đúng một ảnh, không có gì để lật thêm
          tatCa: undefined as string[] | undefined,
        }
      // Câu hỏi thường: giữ cả rổ ảnh của chủ đề để phím +/- lật tiếp.
      //
      // Lấy rổ từ CHỦ ĐỀ THẬT trong thư viện, không lấy matchedTopic: khi Claude
      // chỉ đích danh mấy tấm ("cho xem cái bếp"), matchedTopic là chủ đề ẢO chỉ
      // gồm đúng mấy tấm ấy — đo được tatCa=3 trong khi chủ đề có 9 ảnh, nên bấm
      // + chỉ báo "hết ảnh".
      : {
          ...nhomMoi[0],
          tatCa: topics.data?.topics.find(t => t.name === matchedTopic.name)?.images ?? matchedTopic.images,
        };
    /**
     * CÙNG chủ đề thì thôi — TRỪ KHI hàng của nó đã bị đẩy khỏi lưới.
     *
     * Chốt cũ chỉ so `matchedTopic.id === activeTopic?.id` rồi thoát. Ý đúng:
     * hỏi lại chủ đề đang xem thì đừng giật về ảnh 1 giữa lúc sales đang
     * thuyết minh một tấm.
     *
     * Nhưng lưới chỉ giữ 3 hàng (SO_NHOM_TOI_DA). Chủ dự án bắt được ngày
     * 20/11/2026: đang xem Cosmo Gen 2, hỏi liền một mạch tám câu đường đi —
     * mỗi thẻ bản đồ là một hàng, nên ba câu là hàng ảnh Cosmo bị đẩy ra. Tới
     * lúc quay về "nói về cái mẫu nhà 5 m", máy nhận đúng Cosmo Gen 2 và trả
     * lời đúng, mà `activeTopic` vẫn còn là Cosmo Gen 2 từ đời nào — chốt cũ
     * thoát ngay, không ai dựng lại hàng. Lưới toàn thẻ bản đồ, không một tấm
     * ảnh nhà nào, đúng lúc sales bắt đầu nói về mẫu nhà.
     *
     * Nên xét thứ thật sự quan trọng: hàng ấy CÒN trong lưới không.
     */
    const laChuDeDangXem = matchedTopic.id === activeTopic?.id;
    if (laChuDeDangXem && bangRef.current.some(n => n.ten === nhom.ten)) return;

    setActiveTopic(matchedTopic);
    setBang(cu => themNhom(cu, nhom.ten, nhom.anh, nhom.tatCa));
    setPrevSlideIdx(-1);
    setSlideIdx(0);
    setAutoSlide(true);   // chủ đề mới thì chạy lại, khỏi phải bấm play thủ công
  }, [matchedTopic]);

  /**
   * Nạp và GIẢI NÉN sẵn mọi ảnh trong băng, ngay khi băng đổi.
   *
   * Không có bước này thì trình duyệt mới bắt đầu tải lúc tấm ảnh được gắn vào
   * trang — tức là hiệu ứng mờ dần chạy trên một khung trống, xong ảnh mới bụp
   * hiện ra. decode() ép giải nén xong xuôi trước, nên tới lúc chuyển slide chỉ
   * còn việc đổi độ mờ, không còn việc nặng nào rơi vào giữa hiệu ứng.
   *
   * Giữ tham chiếu trong Map để trình duyệt đừng dọn mất bản đã giải nén. Băng
   * tối đa 9 tấm, mỗi tấm đã thu nhỏ về khung màn hình nên tổng vẫn nhẹ.
   */
  useEffect(() => {
    if (!oAnh.length) return;
    let huy = false;
    const kho = anhDaNap.current;
    (async () => {
      for (const o of oAnh) {
        if (huy) return;
        if (laThe(o.anh)) continue;    // ô thẻ không có ảnh để nạp
        if (laVideo(o.anh)) continue;  // video không giải nén như ảnh được — TV tự tải khi phát
        const src = `/images/${encodeURI(o.anh)}`;
        if (kho.has(src)) continue;
        const im = new Image();
        im.src = src;
        kho.set(src, im);
        try { await im.decode(); } catch { kho.delete(src); }
      }
      // Chỉ giữ ảnh của băng hiện tại, tránh phình bộ nhớ sau một buổi bán hàng
      const dangDung = new Set(oAnh.filter(o => !laThe(o.anh)).map(o => `/images/${encodeURI(o.anh)}`));
      for (const k of kho.keys()) if (!dangDung.has(k)) kho.delete(k);
    })();
    return () => { huy = true; };
  }, [oAnh]);

  /**
   * Lời báo cho SALES khi máy không làm được điều nó vừa định làm.
   *
   * Đặt ở góc dưới trái cạnh chấm báo AI, chữ nhỏ và mờ: sales đứng cạnh màn
   * hình thì đọc được, khách ngồi xa nhìn vào ảnh thì không để ý. Cố ý KHÔNG
   * dùng dải đỏ giữa màn — lỗi của máy không phải chuyện để khách phải thấy.
   *
   * Tự tắt sau 8 giây. Để mãi thì nó thành vết bẩn trên màn suốt buổi.
   */
  /**
   * Chữ đang hiện trên TV thay cho ảnh. null = TV chiếu ảnh như thường.
   *
   * Màn sale quyết, TV chỉ vẽ lại — cùng một lối với ảnh, để không có hai nơi
   * cùng quyết màn chiếu.
   */
  const [chuTv, setChuTv] = useState<string | null>(null);
  /**
   * Số liệu đi kèm chữ đang lên TV. Có số liệu thì TV dựng MÀN DATA (nhãn + con
   * số cỡ lớn) thay cho màn chữ; rỗng thì vẫn là màn chữ như trước.
   *
   * Đi CHUNG một nhịp với chuTv — bật, tắt, bấm T đều cùng lúc. Tách ra hai
   * đường thì có lúc TV hiện số của câu trước dưới câu trả lời của câu sau.
   */
  const [dataTv, setDataTv] = useState<SoLieu[] | null>(null);
  /** Nhãn in mờ trên đầu màn DATA: "Lô 50 · Cosmo Gen 2". Máy dựng từ câu hỏi. */
  const [nhanSo, setNhanSo] = useState<string | null>(null);
  /** Trang HTML đang chiếu nguyên khung lên TV. */
  const [manTrang, setManTrang] = useState<TheTrang | null>(null);
  /** Liên kết đang chiếu. Không nhúng được thì TV hiện lời nhắc thay cho khung. */
  const [manLienKet, setManLienKet] = useState<TheLienKet | null>(null);
  /**
   * Ảnh của MỘT CĂN đang chiếu — so sánh căn (so-sanh-lo.ts).
   *
   * Là lớp phủ chứ không đi đường ảnh thường, vì nó phải mang TÊN CĂN lên TV:
   * lô 42 và lô 50 cùng mẫu nên cùng một tấm ảnh, thiếu nhãn thì khách không
   * biết mình đang nhìn căn nào.
   */
  const [manLoAnh, setManLoAnh] = useState<TheLoAnh | null>(null);
  const manLoAnhRef = useRef<TheLoAnh | null>(null);
  useEffect(() => { manLoAnhRef.current = manLoAnh; }, [manLoAnh]);
  /**
   * Bản mới nhất của hai thứ phím T cần đọc.
   *
   * Trình xử lý bàn phím nằm trong một effect KHÔNG có chuTv/latestAnalysis
   * trong danh sách phụ thuộc, nên nó giữ nguyên giá trị của lần chạy gần nhất.
   * Câu nhóm nhạy cảm thường KHÔNG đổi ảnh (không có ảnh nào để chiếu) — tức
   * không thứ nào trong danh sách kia đổi, effect không chạy lại, và T đem câu
   * của lượt TRƯỚC lên TV. Đúng cái phím dựng riêng cho nhóm nhạy cảm là cái sai.
   *
   * Dùng ref chứ không thêm vào danh sách phụ thuộc: gắn/tháo lại ba trình lắng
   * nghe bàn phím sau mỗi lượt phân tích là đổi một chỗ dễ vỡ sang chỗ khác.
   */
  const chuTvRef = useRef<string | null>(null);
  const activeTopicRef = useRef<Topic | null>(null);
  const manTrangRef = useRef<TheTrang | null>(null);
  const manLienKetRef = useRef<TheLienKet | null>(null);
  const phanTichRef = useRef<Analysis | null>(null);

  /**
   * THẺ trong lưới 9 ô.
   *
   * Mỗi ô vốn là một tấm ảnh. Nay ô có thể là một THẺ khác loại — hiện giờ là
   * thẻ bản đồ đường đi. Đánh dấu bằng tiền tố trong chính chỗ chứa đường dẫn
   * ảnh, nên băng chuyền (themNhom, truotNhom, phím số, +/-) chạy y như cũ,
   * không phải dựng thêm một hệ thứ hai chỉ để chứa một loại ô mới.
   */
  const [theTrongLuoi, setTheTrongLuoi] = useState<Record<string, TheLuoi>>({});
  /** Bản đồ đang chiếu trên TV. null = không chiếu. */
  const [manBanDo, setManBanDo] = useState<TheBanDo | null>(null);
  const manBanDoRef = useRef<TheBanDo | null>(null);
  useEffect(() => { manBanDoRef.current = manBanDo; }, [manBanDo]);
  const khungBanDoRef = useRef<HTMLIFrameElement | null>(null);

  /**
   * Thẻ bản đồ về → thêm một HÀNG mới vào lưới, đúng cửa themNhom như chủ đề
   * thường. Băng chuyền giữ nguyên các chủ đề trước đó, sales vẫn quay lại được.
   */
  /**
   * Sales tự tay chọn ảnh (phím số, mũi tên, +/-, bấm vào ô) là nói "giờ nhìn
   * ẢNH" → gỡ MỌI lớp phủ trên TV: chữ, số liệu, bản đồ, trang, liên kết.
   *
   * Trước đây chỗ này chỉ gỡ chữ và số liệu, nên bấm phím số lúc đang chiếu bản
   * đồ thì TV đổi ảnh BÊN DƯỚI còn bản đồ vẫn treo đè lên: màn sale sáng ô số 2
   * mà khách vẫn đang nhìn bản đồ. Lớp nào cũng là lớp phủ, nên gỡ thì gỡ hết.
   *
   * Riêng slideshow tự chạy thì KHÔNG gỡ — nó chỉ đổi ảnh nền sau lớp phủ, đó
   * không phải ý của sales.
   */
  const veVoiAnh = useCallback(() => {
    if (chuTvRef.current) { setChuTv(null); setDataTv(null); setNhanSo(null); }
    if (manTrangRef.current) setManTrang(null);
    if (manLienKetRef.current) setManLienKet(null);
    if (manBanDoRef.current) setManBanDo(null);
    if (manLoAnhRef.current) setManLoAnh(null);
  }, []);

  /**
   * Ô THẺ có đang chiếu trên TV không — để tô viền xanh y như ô ảnh.
   *
   * Trước đây chỉ ô ẢNH mới có viền: lớp "dang-chieu" gắn theo slideIdx, mà
   * slideIdx là vị trí trong băng ảnh. Bấm thẻ bản đồ thì TV đổi, còn lưới
   * không ô nào sáng — sales liếc xuống không biết mình vừa bật cái gì, mà màn
   * TV thì quay ra phía khách.
   *
   * So bằng ĐẶC ĐIỂM của thẻ chứ không so cả vật: thẻ trong lưới và thẻ đang
   * chiếu là hai vật khác nhau trong bộ nhớ, dù cùng một nội dung.
   */
  const theDangChieu = useCallback((t: TheLuoi) => {
    if (t.loai === "ban-do") return manBanDo?.ten === t.ten && !!manBanDo?.chiViTri === !!t.chiViTri;
    if (t.loai === "trang") return manTrang?.duong === t.duong;
    if (t.loai === "lien-ket") return manLienKet?.goc === t.goc;
    if (t.loai === "chu") return !!chuTv && chuTv === t.chu;
    if (t.loai === "lo-anh") return manLoAnh?.ma === t.ma && manLoAnh?.anh === t.anh;
    return false;
  }, [manBanDo, manTrang, manLienKet, chuTv, manLoAnh]);

  /** Có lớp phủ nào đang chiếm màn TV không — lúc đó không tấm ảnh nào đang hiện. */
  const coLopPhu = !!(chuTv || manBanDo || manTrang || manLienKet || manLoAnh);

  const theDaThemRef = useRef("");
  const theChuDaThemRef = useRef("");
  useEffect(() => {
    if (khongLai) return;
    const the = latestAnalysis?.the;
    if (!the) return;
    const dau = `${the.ten}@${latestAnalysis?.at}`;
    if (theDaThemRef.current === dau) return;   // cùng một lượt phân tích, đừng thêm hai lần
    theDaThemRef.current = dau;
    const khoa = `${TIEN_TO_THE}ban-do:${the.ten}`;
    setTheTrongLuoi(cu => ({ ...cu, [khoa]: the }));
    setBang(cu => themNhom(cu, `${the.tuDuAn} → ${the.ten.split(",")[0]}`, [khoa]));

    /**
     * BẢN ĐỒ TỰ LÊN TV, không chờ sales bấm số.
     *
     * Trước đây thẻ bản đồ chỉ vào lưới rồi nằm đó. Thẻ chữ và màn số thì tự
     * lên, riêng bản đồ phải bấm — hai loại thẻ hai cách cư xử, mà không chỗ
     * nào nói ra. Thử "từ đại học Bách Khoa đến dự án bao xa": máy tra đúng
     * 8,9 km với 286 điểm vẽ tuyến, mà TV đứng im, trông y như hỏng.
     *
     * Dọn sạch mấy lớp phủ khác trước: TV chỉ có một màn, chữ đè lên bản đồ là
     * khách thấy một mớ. Màn số cho câu khoảng cách cũng không cần nữa — tiêu
     * đề bản đồ đã ghi sẵn số km.
     */
    setChuTv(null); setDataTv(null); setManLoAnh(null);
    setManBanDo(the);
  }, [latestAnalysis, khongLai]);

  /**
   * THẺ TRANG — câu hỏi gọi tên một trang HTML trong kho thì chiếu luôn.
   *
   * Tự lên TV như thẻ bản đồ: gọi tên là muốn xem, bắt bấm thêm một nhịp nữa chỉ
   * làm sales lúng túng giữa câu. Thẻ vẫn nằm trong lưới để gọi lại.
   */
  const trangDaThemRef = useRef("");
  useEffect(() => {
    if (khongLai) return;
    const tr = latestAnalysis?.theTrang;
    if (!tr?.duong) return;
    const dau = `${tr.duong}@${latestAnalysis?.at}`;
    if (trangDaThemRef.current === dau) return;
    trangDaThemRef.current = dau;
    const the: TheTrang = { loai: "trang", ten: tr.ten, nguon: tr.nguon, duong: tr.duong };
    const khoa = `${TIEN_TO_THE}trang:${tr.duong}`;
    setTheTrongLuoi(cu => ({ ...cu, [khoa]: the }));
    setBang(cu => themNhom(cu, the.ten, [khoa]));
    setChuTv(null); setDataTv(null); setNhanSo(null); setManBanDo(null); setManLoAnh(null);
    setManTrang(the);
  }, [latestAnalysis, khongLai]);

  /**
   * THẺ LIÊN KẾT — dựng thẻ nhưng KHÔNG tự chiếu.
   *
   * Khác thẻ trang và thẻ bản đồ ở chỗ này: link hay là video, mà video tự chạy
   * giữa lúc sales đang nói thì cướp mất buổi tư vấn — tiếng vang ra, khách quay
   * sang nhìn màn hình. Sales bấm số của thẻ khi thấy đúng lúc.
   */
  const lkDaThemRef = useRef("");
  useEffect(() => {
    if (khongLai) return;
    const lk = latestAnalysis?.theLienKet;
    if (!lk?.duong) return;
    const dau = `${lk.goc}@${latestAnalysis?.at}`;
    if (lkDaThemRef.current === dau) return;
    lkDaThemRef.current = dau;
    const the: TheLienKet = { loai: "lien-ket", ten: lk.ten, goc: lk.goc, duong: lk.duong, nhung: lk.nhung, lyDo: lk.lyDo };
    const khoa = `${TIEN_TO_THE}lien-ket:${lk.goc}`;
    setTheTrongLuoi(cu => ({ ...cu, [khoa]: the }));
    setBang(cu => themNhom(cu, the.ten, [khoa]));
  }, [latestAnalysis, khongLai]);



  /**
   * Đổi tuyến khi khung bản đồ đã mở sẵn.
   *
   * onLoad chỉ chạy lần đầu; khách hỏi nơi thứ hai thì khung vẫn là khung cũ,
   * không có chỗ này thì TV đứng im ở tuyến trước.
   */
  useEffect(() => {
    if (!khongLai || !manBanDo) return;
    const w = khungBanDoRef.current?.contentWindow as any;
    w?.veBanDo?.(manBanDo);
  }, [manBanDo, khongLai]);

  useEffect(() => { chuTvRef.current = chuTv; }, [chuTv]);
  /**
   * Chủ đề ĐANG hiện trên TV. Ref chứ không đọc thẳng state: nơi dùng nó là một
   * effect chạy sớm hơn trong cùng một lượt dựng, mà ref thì mang giá trị của
   * lượt trước — tức đúng thứ khách đang nhìn.
   */
  useEffect(() => { activeTopicRef.current = activeTopic; }, [activeTopic]);
  useEffect(() => { manTrangRef.current = manTrang; }, [manTrang]);
  useEffect(() => { manLienKetRef.current = manLienKet; }, [manLienKet]);
  useEffect(() => { phanTichRef.current = latestAnalysis ?? null; }, [latestAnalysis]);

  const [ghiChu, setGhiChu] = useState<string | null>(null);
  useEffect(() => {
    const g = latestAnalysis?.ghiChu;
    if (!g) return;
    setGhiChu(g);
    const t = setTimeout(() => setGhiChu(null), 8000);
    return () => clearTimeout(t);
  }, [latestAnalysis]);

  /**
   * BẢNG ĐIỀU KHIỂN đẩy trạng thái màn hình sang cửa sổ màn chiếu.
   *
   * Đẩy nguyên trạng thái chứ không đẩy "sự kiện": màn chiếu mở sau, tải lại
   * giữa chừng, hay lỡ một tin nhắn thì vẫn khớp lại được ở lần đẩy kế tiếp.
   * Đẩy sự kiện thì lệch một lần là lệch mãi.
   */
  useEffect(() => {
    if (khongLai || !kenhRef.current) return;
    kenhRef.current.gui({
      loai: "man",
      bang,
      slideIdx,
      chuTv,
      dataTv,
      nhanSo,
      manTrang,
      manLienKet,
      manBanDo,
      manLoAnh,
      phanTich: latestAnalysis ?? null,
      tenChuDe: activeTopic?.name ?? null,
      dangTim: dg.analyzing,
      /**
       * Hai thứ dưới đây chỉ màn ADMIN dùng: nó cần xem khách nói gì và máy phân
       * tích ra chủ đề nào, mà mic lại nằm ở màn sale nên admin không tự có.
       *
       * Cắt bớt trước khi gửi. Một buổi tư vấn dài có thể sinh hàng trăm dòng,
       * đẩy trọn cả bản ghi qua mạng vài giây một lần là lãng phí — mà admin
       * cũng chỉ nhìn phần gần đây.
       */
      loiNoi: dg.transcript.slice(-40),
      cacPhanTich: dg.analyses.slice(0, 8),
    });
  }, [khongLai, bang, slideIdx, chuTv, dataTv, nhanSo, manTrang, manLienKet, manBanDo, manLoAnh, latestAnalysis, activeTopic, dg.analyzing, dg.transcript, dg.analyses]);

  /**
   * MÀN CHIẾU nhận và vẽ lại. Mở sau thì xin một lần cho khỏi phải chờ câu kế tiếp.
   */
  useEffect(() => {
    const k = kenhRef.current;
    if (!k) return;
    const bo = k.nghe((m: any) => {
      if (khongLai && m?.loai === "man") {
        /**
         * Đổi ảnh TRONG CÙNG một băng thì phải mờ chồng như bên bảng điều khiển.
         *
         * Trước đây chỗ này đặt thẳng setSlideIdx, tức bỏ qua cả hiệu ứng 600ms
         * mà goToSlide dựng ra. Bảng điều khiển mờ chồng êm còn TV cắt phựt —
         * hai màn chạy lệch nhau thấy rõ. Lỗi này sinh ra lúc tách hai cửa sổ:
         * hồi còn một cửa sổ, TV chính là nơi gọi goToSlide.
         *
         * ĐỔI CẢ BĂNG thì vẫn đặt thẳng: nội dung mới hoàn toàn, mờ chồng từ một
         * tấm không liên quan sang chỉ làm rối. Bảng điều khiển cũng xử lý y vậy.
         *
         * force = true vì trạng thái có thể tới dày hơn 600ms; chốt chặn hiệu ứng
         * sẽ nuốt mất bản đẩy kế tiếp và TV đứng lại ở ảnh cũ.
         */
        const chuKy = (m.bang || []).map((n: any) => (n.anh || []).join("|")).join("#");
        const doiBang = chuKy !== chuKyBangRef.current;
        chuKyBangRef.current = chuKy;
        const idxMoi = m.slideIdx || 0;

        setBang(m.bang || []);
        if (doiBang || idxMoi === slideIdxRef.current) setSlideIdx(idxMoi);
        else goToSlideRef.current(idxMoi, true);
        setPhanTichNhan(m.phanTich || null);
        setChuTv(m.chuTv ?? null);
        setDataTv(Array.isArray(m.dataTv) && m.dataTv.length ? m.dataTv : null);
        setNhanSo(typeof m.nhanSo === "string" ? m.nhanSo : null);
        setManTrang((m.manTrang as TheTrang) ?? null);
        setManLienKet((m.manLienKet as TheLienKet) ?? null);
        setManLoAnh((m.manLoAnh as TheLoAnh) ?? null);
        setManBanDo(m.manBanDo ?? null);
        if (vaiTro === "admin") {
          setLoiNoiNhan(m.loiNoi || []);
          setPhanTichListNhan(m.cacPhanTich || []);
        }
        if (m.tenChuDe) {
          const t = topics.data?.topics.find(x => x.name === m.tenChuDe);
          setActiveTopic(t || ({ name: m.tenChuDe, images: [] } as unknown as Topic));
        }
      }
      // Bảng điều khiển nghe tiếng "xin" của màn chiếu mới mở → đẩy lại ngay
      if (!khongLai && m?.loai === "xin") setBang(b => [...b]);
      // TV phát xong video → băng sang ô kế (nếu vẫn đang chờ đúng video đó)
      if (!khongLai && m?.loai === "video-xong" && m.anh === videoDangChoRef.current) videoXongRef.current?.();
      // TV bị trình duyệt chặn tiếng → báo sales, vì sales không nhìn màn TV
      if (!khongLai && m?.loai === "video-tieng") setTvTatTieng(m.co === false);

      /**
       * Bảng điều khiển mà NHẬN được tin "man" nghĩa là có bảng điều khiển THỨ HAI.
       *
       * Chỉ màn chiếu mới nghe tin này; bảng điều khiển là bên đẩy đi. Nhận được
       * tức bên kia cũng đang đẩy — hai đồng hồ slideshow chạy song song, TV bị
       * giằng qua giằng lại và vẫn nhảy hình dù bên này đã bấm dừng.
       *
       * Rơi vào cảnh này rất dễ: mở localhost:3000 rồi bấm nút TV Mode thì cửa sổ
       * đó VẪN là bảng điều khiển — nút ấy chỉ bật toàn màn hình, không đổi vai
       * trò. Vai trò quyết định bởi ?tv trên đường dẫn, xem chỗ khai khongLai.
       *
       * Phép thử này không tốn thêm tin nào: dùng đúng luồng đã có.
       *
       * Bỏ qua bản server PHÁT LẠI lúc vừa nối (__luuLai): bản đó gửi cho mọi
       * kết nối mới, kể cả bảng điều khiển duy nhất đang chạy — không đánh dấu
       * thì mở một cửa sổ cũng bị báo có hai. Lần đầu tôi quên, và nó báo oan
       * ngay ở phép thử đầu tiên.
       */
      if (!khongLai && m?.loai === "man" && !m.__luuLai) setCoBangThuHai(true);
    });
    if (khongLai) k.gui({ loai: "xin" });
    return bo;
  }, [khongLai, topics.data]);

  // Sync activeTopic to speech analysis context
  useEffect(() => {
    dg.setCurrentTopic(activeTopic?.name || null);
  }, [activeTopic]);

  // (Tải kiến thức đã chuyển xuống dưới, cạnh currentTopicInfo — xem chú thích ở đó)

  // Smooth slide transition
  // force = bỏ qua chốt chặn hiệu ứng 600ms. Dùng cho thao tác chủ động (phím số,
  // bấm thumbnail): sales đối chiếu nhanh 1→3→1 thì phím thứ hai không được rơi mất.
  const goToSlide = useCallback((next: number, force = false) => {
    if (transitioning && !force) return;
    setTransitioning(true);
    setPrevLayout(layoutRef.current);
    setPrevSlideIdx(slideIdx);
    setSlideIdx(next);
    setTimeout(() => {
      setTransitioning(false);
      setPrevSlideIdx(-1);
    }, 600);
  }, [slideIdx, transitioning]);

  // Không có danh sách phụ thuộc: chạy sau MỌI lần vẽ, nên ref luôn là bản mới.
  useEffect(() => {
    slideIdxRef.current = slideIdx;
    goToSlideRef.current = goToSlide;
  });

  /**
   * Slideshow chạy vòng trong NHÓM ĐANG XEM, không bao giờ nhảy sang nhóm khác.
   *
   * Không lật hết cả băng: đang bàn về bếp mà TV tự nhảy về phòng tắm nói lúc
   * nãy thì khách tưởng máy hiểu sai.
   *
   * Trước đây chốt cứng vào nhóm MỚI NHẤT, và đó là một lỗi thật: bấm phím 4 để
   * xem mẫu thứ hai lúc so sánh là rơi ra ngoài nhóm mới nhất, slideshow tắt
   * hẳn. Bấm Space mở khoá thì huy hiệu tạm dừng biến mất — máy báo đã chạy —
   * mà ảnh vẫn đứng im, không một lời giải thích. Nay lấy nhóm theo đúng ô đang
   * xem nên trạng thái luôn nói thật.
   */
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (khongLai) return;   // slideshow do bảng điều khiển chạy, đẩy slideIdx sang
    const nhomDangXem = oAnh[slideIdx]?.nhomIdx;
    const oCungNhom = oAnh.reduce<number[]>((ds, o, i) => (o.nhomIdx === nhomDangXem ? [...ds, i] : ds), []);
    if (!autoSlide || oCungNhom.length < 2) return;
    const sangTiep = () => {
      const vt = oCungNhom.indexOf(slideIdx);
      goToSlide(oCungNhom[(vt + 1) % oCungNhom.length]);
    };
    /**
     * Ô VIDEO: chờ video PHÁT HẾT rồi mới sang ô kế, không theo nhịp ảnh.
     *
     * Hai cách biết hết, cái nào tới trước thì dùng: TV báo "video-xong", hoặc
     * hết thời lượng (đọc từ tệp) cộng vài giây dư cho TV tải. Có cách thứ hai
     * vì TV có thể chưa mở, hoặc mất kết nối — đừng để băng kẹt mãi ở một ô.
     */
    const oDang = oAnh[slideIdx]?.anh;
    if (laVideo(oDang)) {
      let xong = false;
      const motLan = () => { if (!xong) { xong = true; sangTiep(); } };
      videoDangChoRef.current = oDang!;
      videoXongRef.current = motLan;
      let henThoiLuong: ReturnType<typeof setTimeout> | undefined;
      const do_ = document.createElement("video");
      do_.preload = "metadata";
      do_.muted = true;
      do_.onloadedmetadata = () => {
        if (Number.isFinite(do_.duration) && do_.duration > 0) henThoiLuong = setTimeout(motLan, (do_.duration + 4) * 1000);
      };
      do_.src = `/images/${encodeURI(oDang!)}`;
      // Không đọc được thời lượng thì vẫn có trần — 10 phút
      const henTran = setTimeout(motLan, 10 * 60 * 1000);
      return () => {
        clearTimeout(henThoiLuong); clearTimeout(henTran);
        do_.removeAttribute("src"); do_.load();
        if (videoDangChoRef.current === oDang) { videoDangChoRef.current = null; videoXongRef.current = null; }
      };
    }
    timerRef.current = setInterval(sangTiep, slideInterval * 1000);
    return () => clearInterval(timerRef.current);
  }, [autoSlide, activeTopic, slideIdx, slideInterval, goToSlide, oAnh]);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [dg.transcript, dg.interim]);

  /**
   * Nhờ server xoay MÀN HÌNH THẬT sang dọc, và trả về ngang khi thoát.
   *
   * Trang web không tự làm được — không có API nào cho phép xoay màn hình, và đó
   * là điều đúng đắn. Server chạy ngay trên máy nên gọi được Win32.
   *
   * Chỉ chạy khi .env có khai báo MAN_TV. Không khai thì lặng lẽ bỏ qua và dùng
   * cách xoay bằng CSS — vẫn xem được, chỉ là chuột không quay theo.
   */
  const xoayManThat = useCallback(async (huong: "doc" | "ngang") => {
    try {
      const r = await fetch("/api/man-hinh/xoay", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ huong }),
      });
      const j = await r.json();
      if (!j.coCauHinh) return false;          // chưa khai MAN_TV → để CSS lo
      if (!j.ok) console.warn("[Màn hình]", j.loi);
      return !!j.ok;
    } catch { return false; }
  }, []);

  // TV fullscreen
  const toggleTV = useCallback(() => {
    if (!tvMode) { containerRef.current?.requestFullscreen?.(); xoayManThat("doc"); }
    else { document.exitFullscreen?.(); xoayManThat("ngang"); }
    setTvMode(!tvMode);
  }, [tvMode, xoayManThat]);

  useEffect(() => {
    const h = () => setTvMode(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);

  // Keyboard toast
  const [keyToast, setKeyToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const showToast = useCallback((msg: string) => {
    setKeyToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setKeyToast(null), 1200);
  }, []);

  /**
   * TV báo về màn sale. Ở màn chiếu riêng thì gửi qua kênh; ở cửa sổ vừa lái
   * vừa chiếu (TV Mode trên màn sale, một màn trên điện thoại) thì xử lý luôn.
   */
  const baoVideoXong = useCallback((anh: string) => {
    if (khongLai) { kenhRef.current?.gui({ loai: "video-xong", anh }); return; }
    if (videoDangChoRef.current === anh) videoXongRef.current?.();
  }, [khongLai]);
  const baoTiengVideo = useCallback((co: boolean) => {
    if (khongLai) { kenhRef.current?.gui({ loai: "video-tieng", co }); return; }
    setTvTatTieng(!co);
  }, [khongLai]);

  /**
   * Đưa một thẻ lên TV. Dùng chung cho bấm chuột và bấm phím số, nên hai đường
   * không bao giờ lệch nhau.
   *
   * Gỡ hết mấy lớp phủ khác (chữ, số liệu, bản đồ): TV chỉ có một màn, hai
   * thứ cùng phủ lên nhau thì khách thấy một mớ.
   */
  const hienThe = useCallback((the: TheLuoi) => {
    // Dọn sạch trước: TV chỉ có một màn, hai lớp phủ chồng nhau là khách thấy mớ
    setChuTv(null); setDataTv(null); setNhanSo(null); setManBanDo(null);
    setManTrang(null); setManLienKet(null); setManLoAnh(null);
    if (the.loai === "lien-ket") {
      setManLienKet(the);
      showToast(the.nhung ? `🔗 ${the.ten}` : `🔗 ${the.ten} — trang không cho chiếu, mở bằng điện thoại`);
    } else if (the.loai === "trang") {
      setManTrang(the);
      showToast(`📄 ${the.ten}`);
    } else if (the.loai === "ban-do") {
      setManBanDo(the);
      showToast(the.chiViTri
        ? `📍 Vị trí ${the.tuDuAn} — ${the.ten}`
        : `🗺 ${the.tuDuAn} → ${the.ten.split(",")[0]} · ${String(the.km).replace(".", ",")} km`);
    } else if (the.loai === "lo-anh") {
      setManLoAnh(the);
      showToast(`🏠 Lô ${the.ma} · ${the.mau}${the.phong ? ` — ${the.phong}` : ""}`);
    } else if (the.soLieu?.length) {
      setChuTv(the.chu);
      setDataTv(the.soLieu);
      setNhanSo(the.nhanSo ?? null);
      showToast("📊 Số liệu lên TV");
    } else {
      /**
       * Thẻ chữ KHÔNG có số thì không lên TV được — nó chỉ còn là chỗ để sales
       * đọc lại câu máy đã trả lời. Nói thẳng ra, đừng im lặng: bấm một thẻ mà
       * màn hình không đổi gì thì sales tưởng máy treo.
       */
      showToast("📖 Câu này để bạn nói — TV chỉ nhận con số");
    }
  }, [showToast]);

  /**
   * SO SÁNH CĂN — một HÀNG trong lưới, mỗi căn một Ô, rồi chiếu căn ĐẦU lên TV.
   *
   * Chủ dự án chốt ngày 20/11/2026: TV chiếu TỪNG CĂN MỘT, sales bấm phím của
   * ô để đổi căn. Nên ở đây chỉ việc dựng hàng và đưa ô đầu lên — phím số và
   * bấm chuột đã biết đưa thẻ lên TV, không cần dạy thêm gì.
   *
   * Dừng slideshow: đang so căn mà TV tự trôi sang ảnh khác là sales mất chỗ
   * đang chỉ tay vào.
   *
   * Đặt SAU hienThe vì dùng nó, và sau effect chữ/số vì effect đó gỡ màn số
   * của chính lượt này trước — đặt trước thì thẻ số căn đầu vừa lên đã bị gỡ.
   */
  const soSanhDaThemRef = useRef("");
  useEffect(() => {
    if (khongLai) return;
    const ss = latestAnalysis?.soSanh;
    if (!ss?.o.length) return;
    const dau = `${ss.ten}@${latestAnalysis?.at}`;
    if (soSanhDaThemRef.current === dau) return;
    soSanhDaThemRef.current = dau;
    const khoa = ss.o.map(t => `${TIEN_TO_THE}so-sanh:${ss.ten}:${t.loai === "lo-anh" ? t.ma : t.nhanSo}`);
    setTheTrongLuoi(cu => {
      const moi = { ...cu };
      ss.o.forEach((t, i) => { moi[khoa[i]] = t; });
      return moi;
    });
    setBang(cu => themNhom(cu, ss.ten, khoa));
    if (timerRef.current) clearInterval(timerRef.current);
    setAutoSlide(false);
    // Lên thẻ ĐẦU TIÊN CÓ GÌ ĐỂ CHIẾU. Hỏi phòng khách lô 3 với lô 42: lô 3
    // không có số đo phòng khách nên thẻ trống — đưa nó lên thì TV đứng im.
    hienThe(ss.o.find(t => t.loai === "lo-anh" || !!t.soLieu?.length) ?? ss.o[0]);
  }, [latestAnalysis, khongLai, hienThe]);

  /**
   * DỰ ÁN ĐỔI → dọn SẠCH màn hình rồi tải chủ đề của dự án mới.
   *
   * Không dọn thì lưới vẫn giữ ba hàng ảnh Ny'ah, TV vẫn chiếu tấm Ny'ah đang
   * dở, ô nhắc bài vẫn là câu trả lời Ny'ah — trong khi sales đã sang CAG và
   * đang mở miệng giới thiệu dự án kia.
   *
   * Lần nạp ĐẦU không tính là đổi: mở trang lên là nhận dự án đang chạy.
   */
  const maDuAnRef = useRef<string | null>(null);
  useEffect(() => {
    const ma = duAn?.hienTai.ma;
    if (!ma) return;
    if (maDuAnRef.current === null) { maDuAnRef.current = ma; return; }
    if (maDuAnRef.current === ma) return;
    maDuAnRef.current = ma;
    topics.xoa();   // bỏ danh sách cũ TRƯỚC — xem chú thích ở useTopics.xoa
    topics.refresh();
    if (khongLai) return;   // TV / admin chỉ vẽ lại thứ màn sale đẩy sang
    if (timerRef.current) clearInterval(timerRef.current);
    setChuTv(null); setDataTv(null); setNhanSo(null);
    setManBanDo(null); setManTrang(null); setManLienKet(null); setManLoAnh(null);
    setBang([]); setTheTrongLuoi({}); setActiveTopic(null);
    setSlideIdx(0); setPrevSlideIdx(-1);
    defaultSetRef.current = false;
    dg.clearTranscript();
    showToast(`🔀 Đã chuyển sang dự án ${duAn!.hienTai.ten}`);
  }, [duAn?.hienTai.ma]);


  // Keyboard nav
  useEffect(() => {
    /**
     * MÀN CHIẾU: không tự xử lý phím, mà CHUYỂN TIẾP sang bảng điều khiển.
     *
     * Trình duyệt chỉ giao phím cho cửa sổ đang được chọn — giới hạn cứng, không
     * lách được. Nếu màn chiếu chỉ lặng lẽ bỏ qua thì sales lỡ bấm chuột vào nó
     * một cái là từ đó bấm phím không ăn gì, mà chẳng có dấu hiệu nào báo vì sao.
     *
     * Chuyển tiếp thì bấm ở cửa sổ nào cũng được, nhưng việc XỬ LÝ vẫn chỉ xảy ra
     * ở bảng điều khiển — một nơi quyết định, không có chuyện hai bên lệch nhau.
     */
    if (vaiTro === "tv") {
      const chuyen = (e: KeyboardEvent) => {
        if (e.key === "Escape") return;        // Escape là để thoát chính cửa sổ này
        // Có Ctrl/Alt/Cmd là phím của trình duyệt hay hệ điều hành, không phải của
        // ứng dụng: Ctrl+1 chuyển tab Chrome, Alt+Tab đổi cửa sổ.
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        // Phím lạ thì để yên cho trình duyệt — F11 bung toàn màn hình, F5 tải lại.
        if (!laPhimCuaUngDung(e.key)) return;
        kenhRef.current?.gui({ loai: "phim", key: e.key, repeat: e.repeat });
        if (e.key === "Enter") dangGiuEnter = true;
        e.preventDefault();
      };
      // Giữ Enter để nói thì lúc THẢ cũng phải về tới sale, không thì micro bật
      // mãi. Rời cửa sổ khi đang giữ (Alt+Tab) thì trình duyệt không bao giờ báo
      // thả, nên coi như thả luôn.
      let dangGiuEnter = false;
      const thaEnter = () => {
        if (!dangGiuEnter) return;
        dangGiuEnter = false;
        kenhRef.current?.gui({ loai: "phim", key: "Enter", nha: true });
      };
      const nha = (e: KeyboardEvent) => { if (e.key === "Enter") thaEnter(); };
      window.addEventListener("keydown", chuyen);
      window.addEventListener("keyup", nha);
      window.addEventListener("blur", thaEnter);
      return () => {
        window.removeEventListener("keydown", chuyen);
        window.removeEventListener("keyup", nha);
        window.removeEventListener("blur", thaEnter);
      };
    }
    /**
     * Màn admin KHÔNG bắt phím, cũng không chuyển tiếp.
     *
     * Không chuyển tiếp vì admin là chỗ ngồi theo dõi, có thể đang gõ ghi chú
     * hay tìm kiếm — mỗi lần gõ mà ảnh trước mặt khách nhảy một cái thì hỏng.
     * Cũng không xử lý tại chỗ, vì xử lý tại chỗ tức là lái, mà admin không lái.
     */
    if (vaiTro === "admin") return;
    const h = (e: KeyboardEvent) => {
      const laPhimGo = e.key === "Escape" || e.key === "." || e.key === "Delete" || e.key === "Backspace" || e.key === "Decimal";
      if (laPhimGo) {
        if (chuTvRef.current) { setChuTv(null); setDataTv(null); setNhanSo(null); showToast("⬅ Đã gỡ số liệu khỏi TV"); return; }
        if (manBanDoRef.current) { setManBanDo(null); showToast("⬅ Đã gỡ bản đồ khỏi TV"); return; }
        /**
         * Gỡ LỚP PHỦ trước đã — bấm Esc lúc đang chiếu cái gì đó là muốn về với
         * ảnh, chứ không phải muốn thoát toàn màn hình.
         *
         * Trước đây chỉ bản đồ mới gỡ được bằng Esc. Thẻ trang và thẻ liên kết
         * thêm sau thì không ai nối vào đây — bấm Esc không xi nhê, mà sales
         * đang đứng trước khách thì không có thời gian đoán phím nào mới đúng.
         */
        if (manLienKetRef.current) { setManLienKet(null); showToast("⬅ Đã gỡ liên kết khỏi TV"); return; }
        if (manLoAnhRef.current) { setManLoAnh(null); showToast("⬅ Đã gỡ ảnh căn khỏi TV"); return; }
        if (manTrangRef.current) { setManTrang(null); showToast("⬅ Đã gỡ trang khỏi TV"); return; }
        if (manBanDoRef.current) { setManBanDo(null); showToast("⬅ Đã gỡ bản đồ khỏi TV"); return; }
        if (e.key === "Escape" && tvMode) {
          if (document.fullscreenElement) document.exitFullscreen?.();
          else setTvMode(false);
        }
        return;
      }
      /**
       * Enter có hai kiểu, phân biệt bằng thời gian nhấn (xem hàm `tha` bên dưới):
       * GIỮ để nói, thả ra là thôi nghe; hoặc BẤM MỘT CÁI, nghe 10 giây rồi tự
       * tắt (bấm lần nữa trong 10 giây đó là dừng sớm).
       * Nút mute/listening vẫn bật/tắt bằng một cú bấm.
       *
       * Đặt TRƯỚC chốt "chưa có ảnh thì thoát": đầu buổi chưa ai nói gì nên chưa
       * có ảnh nào, mà đó đúng là lúc sales cần Enter để bắt đầu. Để sau chốt kia
       * thì phím bật mic chỉ chạy khi đã có ảnh — tức là không bao giờ chạy được
       * lần đầu.
       *
       * preventDefault cho Enter còn một tác dụng nữa: nếu sales vừa bấm chuột
       * vào một nút nào đó thì nút ấy đang được chọn, Enter sẽ kích hoạt lại nó.
       * Chặn đi thì Enter luôn có đúng một nghĩa là micro.
       */
      if (e.key === "Enter") {
        e.preventDefault();
        // Giữ phím thì trình duyệt bắn keydown liên tục — chỉ lần đầu mới tính
        if (e.repeat || giuEnterRef.current) return;
        giuEnterRef.current = true;
        nhanLucRef.current = Date.now();
        if (nghe10Ref.current) {
          // Đang trong 10 giây của lần bấm trước → lần nhấn này là để DỪNG SỚM.
          // Dừng ngay ở đây thì hỏng nếu sales định giữ để nói tiếp, nên chỉ
          // đánh dấu; lúc thả phím mới biết là bấm hay giữ.
          clearInterval(nghe10Ref.current);
          nghe10Ref.current = undefined;
          nhanDeDungRef.current = true;
          return;
        }
        if (thaEnterRef.current) {
          // Vừa thả, micro chưa kịp tắt → nghe tiếp luôn
          clearTimeout(thaEnterRef.current);
          thaEnterRef.current = undefined;
          if (dg.listening) return;
        }
        if (!dg.listening) { dg.startListening({ giu: true }); showToast("🎙 Đang nghe"); }
        return;
      }
      /**
       * +/- lật tiếp rổ ảnh của HÀNG ĐANG CHIẾU, mỗi lần một ảnh.
       *
       * Hàng chỉ có 3 ô mà chủ đề có tới 14 ảnh, nên không có phím này thì ảnh
       * thứ tư coi như không tồn tại với sales. Chọn hàng bằng cách bấm số của
       * hàng đó trước — ô viền xanh nằm hàng nào thì + trượt hàng đó.
       *
       * Nhận cả "=" và "_" vì trên bàn phím Việt, + và - là phím có Shift; bấm
       * vội chưa kịp giữ Shift thì vẫn chạy, đỡ phải bấm lại giữa lúc tiếp khách.
       */
      /**
       * T = đưa câu trả lời lên TV. Chỉ cần cho nhóm nhạy cảm (giá, lãi suất,
       * bàn giao) — nhóm còn lại chữ tự lên. Bấm lại để gỡ xuống.
       */
      if (e.key === "t" || e.key === "T" || e.key === "/") {
        e.preventDefault();
        if (chuTvRef.current) { setChuTv(null); setDataTv(null); setNhanSo(null); showToast("⬅ Đã gỡ số liệu khỏi TV"); return; }
        const a = phanTichRef.current;
        const so = a?.soLieu?.length ? a.soLieu : null;
        if (!a?.answer || a.outOfScope || !so) {
          showToast("Câu này không có số liệu — TV chỉ nhận con số, phần còn lại bạn nói"); return;
        }
        setChuTv(a.answer);
        setDataTv(so);
        showToast("📺 Đã đưa câu trả lời lên TV");
        return;
      }
      if (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "_") {
        e.preventDefault();
        const buoc = (e.key === "+" || e.key === "=") ? 1 : -1;
        const dang = oAnh[slideIdx];
        if (!dang) { showToast("Chưa có ảnh nào đang chiếu"); return; }
        const nhom = bang[dang.nhomIdx];
        // Số thứ tự tấm đang chiếu trong CẢ RỔ, không phải trong ba ô đang hiện
        const soTrongRo = nhom.batDau + dang.anhIdx + 1;
        const bao = (so: number) => showToast(`${nhom.ten} — ảnh ${so} / ${nhom.tatCa.length}`);

        /**
         * Đi DỌC trong hàng trước, hết hàng mới trượt rổ.
         *
         * Bấm + là sang ô kế bên (7 → 8 → 9). Tới ô cuối mà rổ còn ảnh thì cả
         * hàng trượt một tấm, ảnh mới vào ô cuối và chiếu luôn — nên bấm + mãi
         * là xem hết rổ đúng thứ tự, không phải bấm phím số để nhảy ô.
         */
        const oKe = dang.anhIdx + buoc;
        if (oKe >= 0 && oKe < nhom.anh.length) {
          const idx = oAnh.findIndex(o => o.nhomIdx === dang.nhomIdx && o.anhIdx === oKe);
          if (idx >= 0) {
            if (timerRef.current) clearInterval(timerRef.current);
            veVoiAnh();
            goToSlide(idx, true);
            setAutoSlide(false);
            bao(soTrongRo + buoc);
          }
          return;
        }

        // Đang ở đầu hoặc cuối hàng → trượt rổ, ô đang chiếu giữ nguyên vị trí
        const bangMoi = truotNhom(bang, dang.nhomIdx, buoc);
        if (bangMoi === bang) {
          showToast(buoc > 0 ? "Hết ảnh của chủ đề này" : "Đang ở ảnh đầu");
          return;
        }
        huongTruotRef.current = buoc;
        veVoiAnh();
        setBang(bangMoi);
        if (timerRef.current) clearInterval(timerRef.current);
        setAutoSlide(false);
        const m = bangMoi[dang.nhomIdx];
        showToast(`${nhom.ten} — ảnh ${m.batDau + dang.anhIdx + 1} / ${m.tatCa.length}`);
        return;
      }
      if (!displayTopic?.images.length) return;
      const len = displayTopic.images.length;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        veVoiAnh();
        goToSlide((slideIdx + 1) % len);
        showToast(`${((slideIdx + 1) % len) + 1} / ${len}`);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        veVoiAnh();
        goToSlide((slideIdx - 1 + len) % len);
        showToast(`${((slideIdx - 1 + len) % len) + 1} / ${len}`);
      } else if (e.key === " " || e.key === "p" || e.key === "P" || e.key === "0" || e.key === "Insert") {
        e.preventDefault();
        setAutoSlide(prev => {
          showToast(!prev ? "▶ Mở khóa ảnh" : "⏸ Khóa ảnh");
          return !prev;
        });
      } else if (e.key === "Home") {
        e.preventDefault();
        veVoiAnh();
        goToSlide(0);
        showToast(`1 / ${len}`);
      } else if (e.key === "End") {
        e.preventDefault();
        veVoiAnh();
        goToSlide(len - 1);
        showToast(`${len} / ${len}`);
      } else if (/^[1-9]$/.test(e.key)) {
        // v4: số là NHÃN CỦA NHÓM, không phải vị trí trong dải. Sau một vòng cycle,
        // nhìn từ trái sang phải số không liền mạch (1 2 3 | 7 8 9 | 4 5 6), nên
        // phải tra ngược qua băng chứ không lấy phím trừ một.
        const phim = parseInt(e.key);
        const o = timTheoPhim(bang, phim);
        if (!o) { showToast(`Phím ${phim} chưa có ảnh`); return; }
        // Ô thẻ: bấm số cũng mở thẻ, y như bấm chuột
        const theO = theTrongLuoi[bang[o.nhomIdx]?.anh[o.anhIdx] ?? ""];
        if (theO) {
          e.preventDefault();
          /**
           * Bấm lại ĐÚNG thẻ đang chiếu thì gỡ; bấm thẻ KHÁC thì chuyển sang nó.
           *
           * Trước đây hễ đang có số liệu trên TV là phím của BẤT KỲ thẻ chữ nào
           * cũng gỡ xuống. Với một thẻ thì không sao, nhưng so sánh căn đặt ba
           * thẻ số cạnh nhau: đang chiếu lô 42, bấm phím lô 50 thì TV tắt thay
           * vì chuyển — đúng thao tác chủ dự án chốt là "bấm để đổi căn".
           */
          if (theO.loai === "chu" && chuTvRef.current === theO.chu) {
            setChuTv(null); setDataTv(null); setNhanSo(null);
            showToast("⬅ Đã gỡ số liệu khỏi TV");
            return;
          }
          if (theO.loai === "lo-anh" && manLoAnhRef.current?.ma === theO.ma && manLoAnhRef.current?.anh === theO.anh) {
            setManLoAnh(null);
            showToast("⬅ Đã gỡ ảnh căn khỏi TV");
            return;
          }
          if (theO.loai === "ban-do" && manBanDoRef.current?.ten === theO.ten) {
            setManBanDo(null);
            showToast("⬅ Đã gỡ bản đồ khỏi TV");
            return;
          }
          hienThe(theO);
          return;
        }
        const idx = oAnh.findIndex(x => x.phim === phim);
        if (idx < 0 || idx >= len) { showToast(`Phím ${phim} chưa có ảnh`); return; }
        e.preventDefault();
        // Dừng timer NGAY, đừng đợi effect dọn theo autoSlide — nếu không, một nhịp
        // slideshow đang chờ có thể chen vào và đẩy sang ảnh kế tiếp sau khi đã chọn
        if (timerRef.current) clearInterval(timerRef.current);
        veVoiAnh();
        goToSlide(idx, true);
        setAutoSlide(false);
        showToast(`⏸ phím ${phim} — ${bang[o.nhomIdx]?.ten ?? ""}`.trim());
      }
    };
    // Phím màn chiếu chuyển sang — dựng lại thành sự kiện giả rồi cho đi qua ĐÚNG
    // một đường xử lý với phím bấm tại chỗ, khỏi phải chép logic thành hai bản
    // rồi một hôm sửa một bên quên bên kia.
    /**
     * Thả Enter → tắt micro, nhưng nán NHA_ENTER_TRE cho đuôi câu kịp vào.
     * guiNot: câu vừa nói được đem đi phân tích ngay, không bị bỏ như khi mute.
     *
     * Rời cửa sổ khi đang giữ (bấm chuột sang màn TV, Alt+Tab) thì trình duyệt
     * không bao giờ báo thả phím — không coi đó là thả thì micro nghe mãi.
     */
    const dungNghe = (loi: string) => {
      dg.stopListening({ guiNot: true });
      showToast(loi);
    };
    const tha = (key: string) => {
      if (key !== "Enter" || !giuEnterRef.current) return;
      giuEnterRef.current = false;
      const lau = Date.now() - nhanLucRef.current;
      clearTimeout(thaEnterRef.current);

      // Vừa bấm để dừng lần nghe 10 giây trước — mà lại bấm nhanh, đúng là ý
      // dừng thật (giữ lâu thì rơi xuống nhánh dưới, thành giữ để nói tiếp)
      if (nhanDeDungRef.current && lau < NHAN_NHANH) {
        nhanDeDungRef.current = false;
        thaEnterRef.current = undefined;
        dungNghe("⏸ Đã dừng nghe");
        return;
      }
      nhanDeDungRef.current = false;

      // BẤM MỘT CÁI: nghe tối đa 10 giây, nhưng nói xong im 1,5 giây là dừng
      // luôn. Cho sales rảnh tay chỉ vào màn hình hay lật tài liệu khi khách nói.
      if (lau < NHAN_NHANH) {
        thaEnterRef.current = undefined;
        clearInterval(nghe10Ref.current);
        const batDau = Date.now();
        nghe10Ref.current = setInterval(() => {
          const gio = Date.now();
          const noiCuoi = dg.lucNoiCuoi();
          // Chỉ chốt im lặng SAU khi đã nghe được tiếng nói trong lượt này
          const daNoi = noiCuoi > batDau;
          const imLau = gio - noiCuoi >= IM_LANG_DUNG;
          const hetGio = gio - batDau >= NGHE_MOT_LAN;
          if (!hetGio && !(daNoi && imLau)) return;
          clearInterval(nghe10Ref.current);
          nghe10Ref.current = undefined;
          dungNghe(hetGio ? "⏸ Hết 10 giây — thôi nghe" : "⏸ Nói xong — phân tích luôn");
        }, NHIP_DO_IM_LANG);
        showToast(`🎙 Nghe tối đa ${NGHE_MOT_LAN / 1000} giây — nói xong là phân tích ngay`);
        return;
      }

      // GIỮ ĐỂ NÓI: nán một chút cho đuôi câu kịp vào rồi mới tắt
      thaEnterRef.current = setTimeout(() => {
        thaEnterRef.current = undefined;
        dungNghe("⏸ Đã thả Enter — thôi nghe");
      }, NHA_ENTER_TRE);
    };
    const nha = (e: KeyboardEvent) => tha(e.key);
    /**
     * Rời cửa sổ (bấm chuột sang màn TV, Alt+Tab): trình duyệt không bao giờ báo
     * thả phím nữa, nên phải tự kết thúc — cả lượt giữ lẫn lượt nghe 10 giây.
     */
    const roiCuaSo = () => {
      tha("Enter");
      if (nghe10Ref.current) {
        clearInterval(nghe10Ref.current);
        nghe10Ref.current = undefined;
        dungNghe("⏸ Rời cửa sổ — thôi nghe");
      }
    };
    const tuManChieu = (m: any) => {
      if (m?.loai !== "phim") return;
      if (m.nha) { tha(m.key); return; }
      h({ key: m.key, repeat: !!m.repeat, preventDefault() {} } as KeyboardEvent);
    };
    const boNghe = kenhRef.current?.nghe(tuManChieu);
    window.addEventListener("keydown", h);
    window.addEventListener("keyup", nha);
    window.addEventListener("blur", roiCuaSo);
    return () => {
      window.removeEventListener("keydown", h);
      window.removeEventListener("keyup", nha);
      window.removeEventListener("blur", roiCuaSo);
      boNghe?.();
    };
  }, [activeTopic, tvMode, slideIdx, goToSlide, showToast, bang, oAnh, theTrongLuoi, hienThe, veVoiAnh,
      dg.listening, dg.startListening, dg.stopListening]);

  /**
   * Ảnh đang chiếu — BỎ QUA ô thẻ.
   *
   * Ô thẻ (bản đồ, chữ, số liệu) không phải ảnh: chỗ chứa đường dẫn của nó mang
   * một mã đánh dấu. Lấy thẳng theo chỉ số thì màn chiếu đi tải
   * "/images/the:chu:1792661349928" → 404 → TV đen thui phía sau lớp chữ. Bắt
   * được đúng cảnh đó khi lớp phủ chuyển sang mờ nhẹ: trước đây phủ đậm nên cái
   * nền hỏng bị che mất, không ai thấy.
   *
   * Thẻ thì lấy ảnh THẬT gần nhất trong băng làm nền — đúng thứ màn chữ cần:
   * ảnh của chủ đề vừa xem.
   */
  const anhThat = (ds: string[] | undefined, i: number) => {
    const d = ds?.[i];
    if (d && !laThe(d)) return d;
    return ds?.find(x => !laThe(x));
  };
  const currentImage = anhThat(displayTopic?.images, slideIdx);

  // Bảng tra "file ảnh → chủ đề", ưu tiên chủ đề cụ thể nhất chứa ảnh đó.
  // Cần vì bộ ảnh so sánh trải nhiều mẫu: tiêu đề, mô tả và tài liệu đều phải
  // đổi theo ảnh đang chiếu, không thể dùng một chủ đề chung cho cả bộ.
  const imageToTopic = useMemo(() => {
    const m = new Map<string, Topic>();
    if (!topics.data) return m;
    const deepestFirst = [...topics.data.topics].sort(
      (a, b) => b.name.split(" - ").length - a.name.split(" - ").length
    );
    for (const t of deepestFirst) for (const img of t.images) if (!m.has(img)) m.set(img, t);
    return m;
  }, [topics.data]);

  // Chủ đề của đúng tấm ảnh đang chiếu
  const currentTopicInfo = (currentImage && imageToTopic.get(currentImage)) || activeTopic;
  const currentTopicName = currentTopicInfo?.name || "";

  // Tải tài liệu kiến thức theo chủ đề của ẢNH ĐANG CHIẾU, không theo topic gốc —
  // nếu không, huy hiệu "N tài liệu" và danh sách bên dưới sẽ nói khác nhau khi
  // bộ ảnh trải nhiều chủ đề. Phụ thuộc vào path (chuỗi) để chỉ tải lại khi thật sự đổi.
  const knowledgePath = currentTopicInfo?.hasKnowledge ? currentTopicInfo.path : "";
  useEffect(() => {
    if (!knowledgePath) { setTopicKnowledge([]); return; }
    fetch(`/api/knowledge/${knowledgePath.replace(/\//g, "__")}`)
      .then(r => r.json())
      .then((entries: any[]) => {
        if (Array.isArray(entries) && entries.length) {
          setTopicKnowledge(entries.map(e => ({ title: e.title, excerpt: e.content || e.excerpt || "" })));
        } else setTopicKnowledge([]);
      })
      .catch(() => setTopicKnowledge([]));
  }, [knowledgePath]);
  const prevImage = prevSlideIdx >= 0 ? anhThat(displayTopic?.images, prevSlideIdx) : null;

  // TV layout: compute image position + margins based on actual image dimensions
  const [tvLayout, setTvLayout] = useState({ top: 0, imgH: 0, bottom: 0 });
  // Góc trên bên phải của ảnh đang chiếu có sáng không — quyết định màu chữ tiêu đề
  const [tvTitleOnLight, setTvTitleOnLight] = useState(true);

  const computeTvLayout = useCallback((img: HTMLImageElement) => {
    const root = containerRef.current;
    if (!root) return;
    const H = root.clientHeight;
    const B = root.clientWidth;
    const minH1 = H / 5;
    const maxImgH = H - minH1;

    const scale = Math.min(B / img.naturalWidth, maxImgH / img.naturalHeight);
    const h2 = img.naturalHeight * scale;

    /**
     * CHIA KHOẢNG TRỐNG ĐỨNG theo quy định của chủ đầu tư.
     *
     * Đáy LUÔN giữ tối thiểu H/5. Phần dôi ra ngoài mức tối thiểu gọi là `du`,
     * và ba luật dưới đây quyết định chia `du` thế nào:
     *
     *   du ≤ H/15        → dồn hết xuống đáy, không chừa trên.
     *   H/15 < du ≤ 4H/15 → chừa trên đúng H/15, còn lại xuống đáy.
     *   du > 4H/15        → chia phần dôi: 1/4 lên trên, 3/4 xuống đáy.
     *
     * BẢN TRƯỚC CÓ LỖI: luật 1 xét theo `du` nhưng luật 3 lại xét theo tổng
     * khoảng trống. Hai điều kiện đó tương đương nhau (du > H/15 ⟺ gap > 4H/15)
     * nên nhánh giữa KHÔNG BAO GIỜ chạy — đo được: mọi chiều cao ảnh thử đều rơi
     * vào luật 1 hoặc luật 3, không cái nào vào luật 2.
     *
     * Luật 3 chia phần DÔI chứ không chia tổng khoảng trống. Chia tổng thì mức
     * sàn H/5 ở đáy mất ý nghĩa, và ba luật không còn nối liền nhau. Chia phần
     * dôi thì tại du = 4H/15 cả hai luật cùng cho trên = H/15, đáy = 2H/5 —
     * khớp nhau, không nhảy.
     */
    const gap = H - h2;
    const du = gap - minH1;

    let top: number;
    if (du <= H / 15) top = 0;
    else if (du <= (4 * H) / 15) top = H / 15;
    else top = du / 4;
    const bottom = gap - top;

    layoutRef.current = { top, imgH: H - top - bottom, bottom };
    setTvLayout(layoutRef.current);
    setTvTitleOnLight(cornerIsLight(img));
  }, []);

  // Recalculate layout on resize
  useEffect(() => {
    if (!tvMode) return;
    const onResize = () => {
      const img = containerRef.current?.querySelector<HTMLImageElement>("img.tv-img:not(.tv-img-exit)");
      if (img && img.naturalWidth) computeTvLayout(img);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [tvMode, computeTvLayout]);

  // ── TV Mode ──
  if (tvMode) {
    const cH = containerRef.current?.clientHeight || window.innerHeight;
    /**
     * Tự xoay nội dung khi Windows không xoay được màn hình.
     *
     *   localhost:3000/?xoay=90    quay theo chiều kim đồng hồ
     *   localhost:3000/?xoay=270   quay ngược lại
     *
     * Dùng khi treo màn dọc nhưng driver hoặc hệ điều hành không cho đặt hướng
     * Portrait. Ứng dụng tự dựng khung dọc rồi quay cả khung, nên bố cục bên
     * trong không phải sửa gì — mọi kích thước vẫn tính theo khung chứa.
     *
     * Chuột và bàn phím KHÔNG quay theo, vẫn đi theo hướng gốc của hệ điều hành.
     * Với màn TV thì không sao vì sales điều khiển từ máy bên kia.
     */
    const cssVars = {
      "--tv-top": `${tvLayout.top}px`,
      "--tv-img-h": `${tvLayout.imgH || cH * 0.8}px`,
      "--tv-bottom": `${tvLayout.bottom || cH * 0.2}px`,
    } as React.CSSProperties;

    const imgSrc = currentImage ? `/images/${encodeURI(currentImage)}` : null;
    const prevSrc = prevImage ? `/images/${encodeURI(prevImage)}` : null;

    return (
      <div ref={containerRef} className={`tv-root ${lopXoay}`} style={cssVars}>
        {/* Câu ngoài phạm vi dự án thì chỉ đổi phần chữ bên dưới, ảnh giữ nguyên —
            khách quay sang nói chuyện riêng vài câu mà TV tắt trắng thì sales mất
            luôn cái đang chỉ trỏ. Ảnh cũ cứ để đó, không ảnh hưởng gì. */}
        {/* Nền mờ. Dùng bản tí hon (?nen=1) chứ không phải ảnh 4K: nền đã blur
            20px rồi thì rộng 240 hay 2160 điểm ảnh cũng như nhau, nhưng làm mờ
            tấm 4K thì tốn gấp bội và cái giá đó rơi đúng lúc chuyển slide.
            Hai lớp chồng nhau để nền cũng mờ chuyển cùng ảnh, không cắt phựt. */}
        {prevSrc && !laVideo(prevImage) && <div className="tv-bg" key={`bg-prev-${prevSlideIdx}`} style={{ backgroundImage: `url(${prevSrc}?nen=1)` }} />}
        {imgSrc && !laVideo(currentImage) && (
          <div
            className={`tv-bg ${prevSrc ? "tv-bg-enter" : ""}`}
            key={`bg-${slideIdx}`}
            style={{ backgroundImage: `url(${imgSrc}?nen=1)` }}
          />
        )}

        {/**
          * SLIDE CHỮ — khi câu hỏi có dữ liệu nhưng không có ảnh (pháp lý, chính
          * sách bán hàng, phí quản lý).
          *
          * Nằm ĐÈ lên toàn bộ phần ảnh, dùng chính ảnh đang chiếu làm nền đã làm
          * tối và mờ. Trước đây TV đứng nguyên ở ảnh của câu trước, khách nghe
          * một đằng nhìn một nẻo.
          */}
        {/**
          * KHUNG BẢN ĐỒ — chỉ dựng khi cần.
          *
          * Trang bản đồ nhẹ (vài chục tấm ảnh nền), tải xong trong khoảng một
          * giây, nên nạp sẵn cả buổi chỉ tổ giữ bộ nhớ.
          */}
        {manBanDo && (
          <iframe
            ref={khungBanDoRef}
            className="tv-ban-do"
            src="/ban-do.html"
            title="Bản đồ đường đi"
            onLoad={() => {
              const w = khungBanDoRef.current?.contentWindow as any;
              w?.veBanDo?.(manBanDo);
            }}
          />
        )}

        {/**
         * TRANG HTML chiếm nguyên khung TV.
         *
         * Nạp khi cần rồi gỡ hẳn khi thôi. Trang tự dựng thì nhẹ, giữ lại chỉ tổ
         * để một trang có đồng hồ hay hoạt ảnh chạy ngầm cả buổi.
         *
         * sandbox: trang trong SSOT do người khác soạn, có thể dán cả mã lạ vào.
         * Cho chạy script (không có script thì trang tính toán vô dụng) nhưng
         * chặn cửa sổ bật lên và chặn nó tự điều hướng cả màn TV đi chỗ khác.
         */}
        {/**
         * ẢNH CỦA MỘT CĂN — so sánh căn. Ảnh đầy khung trên nền mờ của chính
         * nó, tên căn ở trên. Lời nhắc "chưa có ảnh phòng ăn" KHÔNG lên đây:
         * đó là chuyện của sales, nằm ở màn sale; khách chỉ cần biết căn nào.
         */}
        {manLoAnh && (
          <div className="tv-lo-anh" key={`${manLoAnh.ma}|${manLoAnh.anh}`}>
            {manLoAnh.anh && (
              <>
                <div className="tv-lo-anh-nen"
                     style={{ backgroundImage: `url(/images/${encodeURI(manLoAnh.anh)}?nen=1)` }} />
                <img className="tv-lo-anh-img" src={`/images/${encodeURI(manLoAnh.anh)}`} alt="" />
              </>
            )}
            <div className="tv-lo-anh-ten">
              Lô {manLoAnh.ma} · {manLoAnh.mau}{manLoAnh.phong ? ` · ${manLoAnh.phong}` : ""}
            </div>
          </div>
        )}

        {manTrang && (
          <iframe
            className="tv-trang"
            src={manTrang.duong}
            title={manTrang.ten}
            sandbox="allow-scripts allow-same-origin allow-forms"
          />
        )}

        {/**
         * LIÊN KẾT trên TV.
         *
         * Nhúng được thì chiếm nguyên khung. KHÔNG nhúng được thì hiện lời nhắc
         * kèm địa chỉ, chứ tuyệt đối không dựng khung rỗng: trang chặn nhúng
         * hỏng im lặng, khung trắng trơn và không ai biết tại sao.
         */}
        {manLienKet && (manLienKet.nhung ? (
          <iframe
            className="tv-trang"
            src={manLienKet.duong}
            title={manLienKet.ten}
            sandbox="allow-scripts allow-same-origin allow-presentation"
            allow="autoplay; fullscreen; encrypted-media"
          />
        ) : (
          <div className="tv-lien-ket-chan">
            <div className="tv-lk-ten">{manLienKet.ten}</div>
            <div className="tv-lk-nhac">Trang này không cho chiếu lên màn hình</div>
            <div className="tv-lk-dia-chi">{manLienKet.goc}</div>
          </div>
        ))}




        {/**
         * MÀN SỐ LIỆU — thứ DUY NHẤT bằng chữ mà TV được phép hiện.
         *
         * Con số nằm lẫn trong câu thì khách phải tự lọc: "giá 8,981 tỷ, sàn
         * 250 m2, sáu tầng" đọc từ xa trên màn 75 inch chỉ là một dải chữ. Tách
         * nhãn ra khỏi số, số cỡ lớn, mỗi dòng một chỉ tiêu.
         *
         * KHÔNG kèm câu trả lời đủ ở dưới: mấy câu không có số là thứ sales nói
         * thì hơn — xem chú thích ở chỗ đặt chuTv. Câu trả lời đủ nằm ở màn
         * sale, cả bản hai màn lẫn bản một màn.
         */}
        {dataTv && (
          <div className="tv-chu" role="status">
            {nhanSo && <div className="tv-data-chu-de">{nhanSo}</div>}
            <span className="tv-chu-gach" />
            <div className="tv-data">
              {dataTv.map((d, i) => (
                <div className="tv-data-dong" key={`${d.nhan}-${i}`}>
                  <div className="tv-data-nhan">{d.nhan}</div>
                  {/* Giá trị dài (cấu trúc tầng, gói nội thất…) hạ cỡ chữ và cho
                      xuống dòng. Đếm bằng chữ ở đây chứ không bằng CSS: CSS không đo
                      được độ dài chữ, mà để nguyên cỡ 7,4cqw thì một giá trị 30 ký
                      tự chiếm trọn khung và đẩy mấy dòng kia ra ngoài. */}
                  <div className={`tv-data-so${d.giaTri.length > 14 ? " dai" : ""}`}>{d.giaTri}</div>
                  {d.phu && <div className="tv-data-phu">{d.phu}</div>}
                </div>
              ))}
            </div>
            <span className="tv-chu-gach" />
          </div>
        )}

        {/* Ảnh đang thoát — chốt hình dạng cũ để nó không nhảy khi ảnh mới tải
            xong và bố cục được tính lại (hai tấm vốn dùng chung biến CSS). */}
        {prevSrc && !laVideo(prevImage) && (
          <img
            key={`prev-${prevSlideIdx}`}
            src={prevSrc}
            alt=""
            className="tv-img tv-img-exit"
            style={prevLayout.imgH > 0 ? { top: prevLayout.top, height: prevLayout.imgH } : undefined}
          />
        )}
        {/* Current image (fading in) */}
        {imgSrc && laVideo(currentImage) ? (
          /* Ô VIDEO: tự phát có tiếng, hết thì báo màn sale sang ô kế — TvVideo.tsx */
          <TvVideo
            key={`video-${slideIdx}-${currentImage}`}
            src={imgSrc}
            onXong={() => baoVideoXong(currentImage!)}
            onTieng={baoTiengVideo}
          />
        ) : imgSrc ? (
          <img
            key={`curr-${slideIdx}`}
            src={imgSrc}
            alt=""
            className={`tv-img ${prevSrc ? "tv-img-enter" : ""}`}
            onLoad={(e) => computeTvLayout(e.currentTarget)}
          />
        ) : activeTopic ? (
          <div className="tv-empty">
            <div className="tv-no-images">
              <h2 className="tv-no-images-title">{activeTopic.name}</h2>
              {activeTopic.description && (
                <p className="tv-no-images-desc">{activeTopic.description}</p>
              )}
              <p className="tv-no-images-hint">Chưa có hình ảnh</p>
            </div>
          </div>
        ) : (
          <div className="tv-empty">
            <div className="tv-waiting">
              <LogoShowStream className="logo-cho" />
              <p>Đang chờ chủ đề...</p>
            </div>
          </div>
        )}

        {/* Tiêu đề của ĐÚNG tấm ảnh đang chiếu — gióng phải, canh giữa dọc.
            Ảnh đứng lấp gần hết chiều cao thì tvLayout.top = 0, trước đây tiêu đề
            biến mất hẳn. Nhưng khi so sánh hai mẫu, đây chính là thứ để khách biết
            đang nhìn Cosmo hay Fusion — nên hết chỗ thì in mờ lên góc trên của ảnh,
            màu chữ đảo theo nền sáng/tối để lúc nào cũng đọc được.

            ẨN khi đang chiếu màn CHỮ / SỐ LIỆU: lúc đó ảnh chỉ còn là nền mờ, mà
            tiêu đề nằm trên lại là tên chủ đề CŨ — khách đọc "Cosmo Gen 2 · Tầng 1
            · phòng khách" ngay phía trên một câu nói về pháp lý thì tưởng hai thứ
            dính nhau. Màn chữ chỉ để lại đúng cái nền, không gì khác. */}
        {activeTopic && currentTopicName && !dataTv && (
          <div
            className={
              tvLayout.top > 10
                ? "tv-title-area"
                : `tv-title-area tv-title-overlay ${tvTitleOnLight ? "on-light" : "on-dark"}`
            }
          >
            <span className="tv-title-text">{currentTopicName}</span>
          </div>
        )}

        {/**
         * ĐÁY TV CHỈ CÒN SLOGAN, không còn câu trả lời của máy.
         *
         * Trước đây chỗ này in thẳng latestAnalysis.answer — tức chữ do máy viết
         * lên màn 75 inch trước mặt khách mà không ai duyệt. Máy nói sai được:
         * trong một buổi đã bắt được giá lệch vài tỷ, và câu "nhà có thang máy"
         * trong khi dự án chỉ giao hố thang. Khách đọc rồi thì không rút lại kịp.
         *
         * Nay câu trả lời chỉ hiện ở MÀN SALE. Sales liếc, thấy đúng thì nói ra,
         * thấy sai thì im — con người thành lớp lọc, và khách nghe người bán chứ
         * không đọc máy. Đáy TV để slogan: câu người viết, cố định theo chủ đề.
         *
         * Câu "ngoài phạm vi" cũng bỏ khỏi TV: khách nói chuyện riêng vài câu mà
         * màn hình xin lỗi thì vừa lạ vừa thừa. Ảnh cứ chạy, slogan cứ nằm đó.
         * Sales vẫn thấy cảnh báo ngoài phạm vi ở màn của mình.
         */}
        {/* Slogan nói về ẢNH đang chiếu. Lúc slide chữ đang lên, ảnh đó không còn
            là thứ khách nhìn nữa — để nguyên thì đáy màn tả một đằng, giữa màn
            trả lời một nẻo. Ẩn đi, chừa đáy cho logo. */}
        {currentTopicInfo?.caption && !dataTv && (
          <div className="tv-answer-area">
            <p className="tv-answer-text">{currentTopicInfo.caption}</p>
          </div>
        )}

        {/* Dải thumbnail đánh số đã BỎ khỏi TV.
            Nó vốn để sales biết bấm phím nào — mà sales không nhìn TV, sales nhìn
            màn của mình, nơi đã có lưới 9 ô đánh số to hơn hẳn. Trên TV nó chỉ
            chiếm chỗ trong khoảng trống dưới và tranh chỗ với slogan.
            Khách thì chẳng cần biết còn mấy tấm nữa. */}
        <div className="tv-bottom-area">
          <LogoShowStream className="logo-goc" />
        </div>

        {/* Pause indicator */}
        {!autoSlide && displayTopic?.images.length! > 1 && (
          <div className="tv-pause-badge">⏸</div>
        )}

        {/* Keyboard toast */}
        {keyToast && <div className="tv-key-toast">{keyToast}</div>}

        {/**
         * DẢI NÚT CHẠM — chỉ có ở chế độ MỘT MÀN (?mot=1).
         *
         * Màn TV treo tường thì sales điều khiển từ máy bên kia, nên nó không cần
         * nút nào. Điện thoại thì không có bàn phím: không có phím Enter để giữ
         * mà nói, không có Esc để gỡ lớp phủ, không có 1-9 để lật ảnh. Thiếu dải
         * này thì mở lên chỉ xem được chứ không hỏi được gì.
         *
         * Để MỜ ở mép dưới và nhỏ: người cầm máy vẫn chạm trúng, còn khách ngồi
         * đối diện nhìn vào thì chỉ thấy ảnh.
         */}
        {motMan && (
          <div className="tv-nut-cham">
            {/**
             * Chạm lần nữa là GỬI CÂU ĐI, không phải vứt đi.
             *
             * stopListening() trần là nút tắt tiếng của màn sale: ở đó nó có
             * nghĩa "thôi, bỏ câu này" vì sales còn phím Enter để nói từng câu.
             * Điện thoại chỉ có đúng nút này, mà cử chỉ tự nhiên là chạm - nói -
             * chạm tắt. Gọi bản trần thì nói xong tắt là câu bay mất, máy không
             * phân tích gì cả — đúng cảnh đo được trên máy thật.
             */}
            <button
              className={`tv-nut ${dg.listening ? "dang-nghe" : ""}`}
              onClick={() => {
                if (dg.listening) dg.stopListening({ guiNot: true });
                else dg.startListening();
              }}
              title={dg.listening ? "Đang nghe — chạm để dừng và gửi câu đi" : "Chạm để nghe"}
            >
              {dg.listening ? "● đang nghe" : "◌ nghe"}
            </button>
            <button className="tv-nut" onClick={() => { goToSlide(slideIdx - 1, true); setAutoSlide(false); }} title="Ảnh trước">‹</button>
            <button className="tv-nut" onClick={() => { goToSlide(slideIdx + 1, true); setAutoSlide(false); }} title="Ảnh sau">›</button>
            {/* Chỉ hiện khi CÓ cái để gỡ: nút chết nằm đó chỉ tổ làm người ta thử bấm */}
            {(chuTv || manTrang || manLienKet || manBanDo || manLoAnh) && (
              <button className="tv-nut" onClick={veVoiAnh} title="Gỡ lớp phủ, quay về ảnh">✕ gỡ</button>
            )}
          </div>
        )}

        {/* Có bảng điều khiển thứ hai — xem chú thích ở chỗ bắt tin "man" */}
        {coBangThuHai && !khongLai && (
          <div className="canh-bao-hai-bang">
            <b>Đang có hai cửa sổ điều khiển.</b> Mỗi cửa sổ chạy đồng hồ riêng nên
            TV sẽ nhảy hình cả khi bên này đã dừng. Đóng bớt một cửa sổ, và mở màn
            chiếu bằng <code>?tv=1</code> chứ đừng bấm nút TV Mode.
          </div>
        )}

        {/* Listening indicator */}
        {dg.listening && (
          <div className="tv-mic-indicator">
            <div className="tv-mic-wave"></div>
            <div className="tv-mic-wave w2"></div>
            <div className="tv-mic-wave w3"></div>
          </div>
        )}

        {/* Chấm báo AI nào vừa trả lời. Claude chạy được thì chấm xám rất mờ,
            gần như không thấy — khách không cần biết. Rơi xuống Gemini thì chuyển
            hổ phách để sales liếc qua là nhận ra đang chạy bằng đường dự phòng. */}
        {engineDot && (
          <div className={`tv-engine-dot ${engineDot.loai}`} title={engineDot.ten} />
        )}

        {/* Máy đang nghĩ — trước đây TV không báo gì, khách hỏi xong màn hình
            đứng vài giây và không ai biết máy có nghe không hay đã treo.
            Lời báo lỗi được ưu tiên hơn, hai dòng cùng một chỗ. */}
        {dg.analyzing && !ghiChu && (
          <div className="tv-dang-nghi" aria-live="polite">đang tìm…</div>
        )}

        {/* Lời báo khi máy không làm được điều nó vừa định làm */}
        {ghiChu && <div className="tv-ghi-chu" role="status">{ghiChu}</div>}
      </div>
    );
  }

  // ── Dashboard ──
  /**
   * MÀN SALE — bố cục ba cột, là màn mặc định khi mở localhost:3000
   *
   * Theo bản vẽ tay: lưới 9 ô đánh số bên trái, nhắc bài chiếm giữa, ảnh đang
   * chiếu thu nhỏ bên phải.
   *
   * Ý đồ khác hẳn bản cũ. Bản cũ đặt ẢNH LỚN ở giữa — nhưng ảnh lớn thì khách
   * đã xem trên TV rồi, sales nhìn lại lần nữa không thêm được gì. Thứ sales
   * thật sự cần trong lúc nói là LỜI NHẮC, nên nó chiếm chỗ giữa. Ảnh co về
   * một cột hẹp, chỉ để biết khách đang nhìn tấm nào.
   *
   * Lưới 9 ô thay dải thumbnail, xếp theo băng chuyền: mỗi hàng một chủ đề,
   * mới nhất trên cùng, số phím đi theo chủ đề (xem hangLuoi).
   */
  if (vaiTro === "sale") {
    const oTheoPhim = new Map(oAnh.map((o, i) => [o.phim, { ...o, idx: i }]));
    return (
      <div ref={containerRef} className="dashboard bc3">
        {coBangThuHai && !khongLai && (
          <div className="canh-bao-hai-bang">
            <b>Đang có hai cửa sổ điều khiển.</b> Mỗi cửa sổ chạy đồng hồ riêng nên
            TV sẽ nhảy hình cả khi bên này đã dừng. Đóng bớt một cửa sổ, và mở màn
            chiếu bằng <code>?tv=1</code> chứ đừng bấm nút TV Mode.
          </div>
        )}

        <header className="header bc3-header">
          <div className="header-left">
            <LogoShowStream className="bc3-logo" />
            <h1>ShowStream</h1>
            <span className="nhan-vai-tro sale">Sale — đang lái</span>
            <span className={`status-dot ${dg.connected ? "on" : ""}`} />
          </div>
          <div className="header-right">
            {/* MỘT nút cho micro, hai trạng thái tự nói ra bằng màu:
                xanh = đang nghe, đỏ = đang tắt tiếng. Trước đây là hai nút
                "Lắng nghe" và "Tạm dừng" nằm cạnh nhau, sales phải đọc chữ mới
                biết đang ở trạng thái nào; nay liếc màu là đủ.
                Phím tắt: GIỮ Enter để nói, hoặc bấm một cái để nghe 10 giây. */}
            <button
              className={`btn nut-mic ${dg.listening ? "dang-nghe" : "dang-tat"}`}
              onClick={() => { if (dg.listening) dg.stopListening(); else dg.startListening(); }}
              title={dg.listening ? "Đang nghe — bấm để tắt" : "Đang tắt — giữ Enter để nói, hoặc bấm để nghe liên tục"}
            >
              {dg.listening ? "listening" : "mute"}
            </button>
            {/* CHUYỂN DỰ ÁN — mỗi dự án một nút, nút đang chạy tô đậm. Chỉ hiện
                khi có từ hai dự án trở lên. Nói "chuyển sang dự án …" cũng được. */}
            {duAn && duAn.ds.length > 1 && (
              <div className="chon-du-an" role="group" aria-label="Dự án đang chạy">
                {duAn.ds.map(d => {
                  const dangChay = d.ma === duAn.hienTai.ma;
                  return (
                    <button
                      key={d.ma}
                      className={`btn chon-du-an-nut${dangChay ? " dang-chay" : ""}`}
                      disabled={dangChuyen || dangChay}
                      aria-pressed={dangChay}
                      title={dangChay ? "Dự án đang chạy" : `Chuyển sang dự án ${d.ten}`}
                      onClick={async () => {
                        showToast(`⏳ Đang chuyển sang ${d.ten}…`);
                        const loi = await chuyen(d.ma);
                        if (loi) showToast(`⚠ ${loi}`);
                      }}
                    >
                      {d.ten}
                    </button>
                  );
                })}
              </div>
            )}
            {/* Quét lại — trước đây chỉ có ở bảng admin. Nhưng người đứng trước
                khách là sales, và người bỏ ảnh mới vào Drive cũng thường là họ.
                Bắt mở thêm một cửa sổ admin chỉ để bấm một nút là thừa.
                Số bên cạnh cho biết máy đang thấy bao nhiêu — thiếu ảnh thì nhìn
                số là biết ngay, khỏi đoán. */}
            <button
              className="btn"
              onClick={async () => {
                showToast("⏳ Đang quét lại thư mục SSOT…");
                await topics.rescan();
                showToast(`✅ ${topics.data?.total ?? 0} chủ đề · ${topics.data?.totalImages ?? 0} ảnh`);
              }}
              title="Đọc lại thư mục ảnh và tài liệu trong SSOT — bấm khi vừa thêm ảnh mà chưa thấy"
            >
              Quét lại
            </button>
            <span className="bc3-kho" title="Số chủ đề và số ảnh máy đang thấy trong SSOT">
              {topics.data?.total ?? 0} chủ đề · {topics.data?.totalImages ?? 0} ảnh
            </span>
            <button className="btn" onClick={toggleTV}>TV Mode</button>
          </div>
        </header>

        {dg.error && <div className="error-bar">{dg.error}</div>}

        {/* Báo phím vừa bấm.
            Trước đây khung này CHỈ có ở nhánh TV, nên mọi lời gọi showToast từ
            màn sale đều rơi vào hư không — bấm phím 1-9 hay Enter đều không có
            phản hồi nào. Bàn phím là cách sales điều khiển chính, im lặng thì
            không biết máy có nhận không. */}
        {keyToast && <div className="tv-key-toast bc3-toast">{keyToast}</div>}

        <div className="bc3-grid">
          {/* ── Cột trái: lưới 9 ô ── */}
          <section className="bc3-luoi">
            {/* Lớp chứa bản sao của hàng vừa bị đẩy ra, để nó kịp trượt xuống
                rồi mờ đi. React luôn để lớp này rỗng; con của nó do hiệu ứng
                băng chuyền tự thêm và tự gỡ. */}
            <div ref={lopRoiRef} className="bc3-lop-roi" aria-hidden="true" />
            {hangLuoi.map(h => (
            <div key={h.khoa} className="bc3-hang"
                 ref={el => { if (el) hangRef.current.set(h.khoa, el); }}>
            <div className="bc3-hang-anh">
            {Array.from({ length: ANH_MOI_NHOM }, (_, viTri) => soPhim(h.khoi, viTri)).map((phim, viTri) => {
              const o = oTheoPhim.get(phim);
              if (!o) return <div key={phim} className="bc3-o trong"><span className="bc3-so">{phim}</span></div>;
              // Hai đầu hàng mang dải +/-: ô CUỐI báo còn bao nhiêu ảnh chưa xem,
              // ô ĐẦU báo đã lật qua bao nhiêu. Không có chúng thì ảnh thứ tư trở
              // đi coi như không tồn tại với sales, mà lật rồi cũng không biết
              // mình đang ở khúc nào của rổ.
              const conAnh = viTri === ANH_MOI_NHOM - 1 ? h.con : 0;
              const truocAnh = viTri === 0 ? h.truoc : 0;
              // Ô thẻ xét theo thẻ ĐANG TRÊN TV, ô ảnh xét theo vị trí băng ảnh.
              // Không dùng chung slideIdx cho cả hai: ô thẻ cũng có idx riêng
              // trong băng, nên có lúc trùng slideIdx và sáng lên oan.
              const theCuaO = theTrongLuoi[o.anh];
              // Ô ẢNH chỉ xanh khi TV ĐANG CHIẾU ẢNH. Đang có lớp phủ mà ô ảnh
              // vẫn xanh thì lưới sáng hai ô một lúc, mà chỉ một trong hai là
              // thứ khách đang nhìn — viền xanh phải có đúng một nghĩa.
              const dangChieu = theCuaO ? theDangChieu(theCuaO) : (!coLopPhu && o.idx === slideIdx);
              return (
                <button
                  key={phim}
                  className={`bc3-o khoi-${o.khoi} ${dangChieu ? "dang-chieu" : ""}`}
                  title={`${o.ten} — phím ${phim}`
                    + (conAnh ? ` · còn ${conAnh} ảnh, bấm + để xem tiếp` : "")
                    + (truocAnh ? ` · đã qua ${truocAnh} ảnh, bấm − để lùi` : "")}
                  onClick={() => {
                    if (timerRef.current) clearInterval(timerRef.current);
                    // Ô thẻ không phải ảnh: bấm vào là đưa THẺ lên TV
                    const t = theTrongLuoi[o.anh];
                    if (t) { hienThe(t); return; }
                    // Bấm ảnh cũng là chọn ảnh — gỡ mọi lớp phủ như bấm phím số
                    veVoiAnh();
                    goToSlide(o.idx, true);
                    setAutoSlide(false);
                  }}
                >
                  {/* Ô THẺ: không có ảnh, vẽ nội dung thẻ theo từng loại. */}
                  {theTrongLuoi[o.anh] ? (() => {
                    const t = theTrongLuoi[o.anh];
                    if (t.loai === "lien-ket") return (
                      <span className="bc3-the">
                        <span className="bc3-the-icon">{t.nhung ? "🔗" : "⚠"}</span>
                        <span className="bc3-the-den">{t.ten}</span>
                        <span className="bc3-the-nhac">
                          {t.nhung ? "bấm để chiếu lên TV" : "không chiếu được — mở bằng điện thoại"}
                        </span>
                      </span>
                    );
                    if (t.loai === "trang") return (
                      <span className="bc3-the">
                        <span className="bc3-the-icon">📄</span>
                        <span className="bc3-the-den">{t.ten}</span>
                        <span className="bc3-the-nhac">bấm để mở trang</span>
                      </span>
                    );
                    if (t.loai === "ban-do" && t.chiViTri) return (
                      /* Thẻ CHỈ VỊ TRÍ: không có km để in, mà địa chỉ mới là thứ
                         sales cần đọc cho khách. */
                      <span className="bc3-the">
                        <span className="bc3-the-icon">📍</span>
                        <span className="bc3-the-km">Vị trí</span>
                        <span className="bc3-the-den">{t.ten}</span>
                        <span className="bc3-the-nhac">bấm để mở bản đồ</span>
                      </span>
                    );
                    /* Ô ẢNH CĂN: ảnh như ô thường, thêm nhãn số căn — hai căn
                       cùng mẫu là cùng một tấm ảnh, chỉ nhãn này phân biệt. */
                    if (t.loai === "lo-anh") return (
                      <>
                        {t.anh && <img src={`/images/${encodeURI(t.anh)}`} alt="" loading="lazy" />}
                        <span className={`bc3-lo-nhan${t.chuThich ? " thieu" : ""}`}
                              title={t.chuThich || `Lô ${t.ma} · ${t.mau}`}>
                          Lô {t.ma}
                        </span>
                      </>
                    );
                    return t.loai === "ban-do" ? (
                      <span className="bc3-the">
                        <span className="bc3-the-icon">🗺</span>
                        <span className="bc3-the-km">{String(t.km).replace(".", ",")} km</span>
                        <span className="bc3-the-den">{t.ten.split(",")[0]}</span>
                        <span className="bc3-the-nhac">bấm để mở bản đồ</span>
                      </span>
                    ) : (
                      /* Thẻ CHỮ / SỐ LIỆU. Hiện con số đầu tiên cho dễ nhận ra từ
                         xa; không có số thì hiện mấy chữ đầu của câu trả lời. */
                      <span className="bc3-the the-chu">
                        <span className="bc3-the-icon">{t.soLieu?.length ? "📊" : "📺"}</span>
                        {t.nhanSo && <span className="bc3-the-lo">{t.nhanSo}</span>}
                        {t.soLieu?.length ? (
                          <>
                            <span className="bc3-the-km">{t.soLieu[0].giaTri}</span>
                            <span className="bc3-the-den">{t.soLieu[0].nhan}</span>
                          </>
                        ) : (
                          <span className="bc3-the-chu-tom">{t.chu}</span>
                        )}
                        <span className="bc3-the-nhac">bấm để đưa lên TV</span>
                      </span>
                    );
                  })() : (
                  <>
                  {/* Ảnh CŨ của đúng ô này, giữ lại để mờ dần đi trước khi ảnh
                      mới hiện lên. Không giữ thì đổi chủ đề là ảnh thay ngay
                      lập tức, mắt chỉ thấy một cái giật. */}
                  {laVideo(o.anh) ? (
                    /* Ô VIDEO: hiện khung hình đầu (không phát ở màn sale), dấu ▶ để
                       sales nhận ra ô này là video — bấm phím là TV phát từ đầu. */
                    <>
                      <video key={`video-${o.anh}`} src={`/images/${encodeURI(o.anh)}#t=0.5`}
                             muted playsInline preload="metadata" className="bc3-video" />
                      <span className="bc3-video-dau" aria-label="video">▶</span>
                    </>
                  ) : <>
                  {anhCu[phim] && anhCu[phim] !== o.anh && (
                    <img key={`cu-${anhCu[phim]}`} src={`/images/${encodeURI(anhCu[phim])}`}
                         alt="" className="bc3-anh-cu" />
                  )}
                  <img key={`moi-${o.anh}`} src={`/images/${encodeURI(o.anh)}`} alt="" loading="lazy"
                       className={anhCu[phim] && anhCu[phim] !== o.anh ? "bc3-anh-moi" : ""} />
                  </>}
                  </>
                  )}
                  <span className="bc3-so">{phim}</span>
                  {truocAnh > 0 && (
                    <span className="bc3-dai trai"><span className="dau">−</span><span className="con">{truocAnh}</span></span>
                  )}
                  {conAnh > 0 && (
                    <span className="bc3-dai phai"><span className="dau">+</span><span className="con">{conAnh}</span></span>
                  )}
                </button>
              );
            })}
            </div>
            {/* Tên chủ đề của CẢ HÀNG, nằm dưới 3 ảnh của nó. Ở trong hàng nên
                trượt theo hàng lúc băng chuyền chạy, giống các số 1-9. */}
            <div className="bc3-hang-ten" title={h.ten}>{h.ten}</div>
            </div>
            ))}
          </section>

          {/* ── Cột giữa: tên chủ đề + nhắc bài ── */}
          <section className="bc3-giua">
            {/**
              * Tiêu đề cột này nói về CÂU TRẢ LỜI, không phải về mấy tấm ảnh.
              *
              * Trước đây nó lấy chủ đề của ảnh đang chiếu. Từ khi câu đo đạc
              * thôi đổi ảnh, hai thứ tách nhau: hỏi "Fusion Gen 5 mấy tầng"
              * trong lúc TV chiếu bếp Cosmo thì tiêu đề ghi "Cosmo Gen 2 -
              * Tầng 3 - bếp" còn câu trả lời nói về Fusion. Chủ dự án bắt được
              * ngày 13/11/2026.
              *
              * Ảnh vẫn có nhãn riêng: mỗi hàng trong lưới mang tên chủ đề của
              * nó, nên không mất thông tin nào.
              */}
            <h2 className="bc3-ten">{latestAnalysis?.topic || currentTopicName || "Chưa có chủ đề"}</h2>
            {latestAnalysis?.outOfScope && (
              <div className="bc3-ngoai-pham-vi">Câu này nằm ngoài phạm vi tư vấn dự án.</div>
            )}

            {latestAnalysis?.answer && !latestAnalysis?.outOfScope && (
              <p className="bc3-tra-loi">{latestAnalysis.answer}</p>
            )}

            {/**
             * Dải báo "TV ĐANG HIỆN GÌ" cho thẻ liên kết và thẻ trang.
             *
             * Thiếu nó thì sales bấm thẻ xong, màn của mình không đổi gì cả —
             * không biết TV đã lên chưa, cũng không biết gỡ xuống bằng cách nào.
             * Bản đồ đã có dải này từ trước, hai thẻ mới thì chưa.
             *
             * Với liên kết còn in luôn địa chỉ: nhắc bài hay bảo "copy link gửi
             * khách", mà chỗ copy được thì phải nằm ngay đây.
             */}
            {manLienKet && (
              <div className="bc3-dai-bao">
                <b>🔗 {manLienKet.ten}</b>
                <div className="bc3-dai-bao-kq">
                  {manLienKet.nhung
                    ? "đang chiếu trên TV — bấm "
                    : "trang không cho chiếu, mở bằng điện thoại — bấm "}
                  <b>.</b> hoặc <b>Esc</b> để gỡ xuống
                  <div className="bc3-lk-url">{manLienKet.goc}</div>
                </div>
              </div>
            )}

            {tvTatTieng && (
              <div className="bc3-dai-bao bc3-dai-bao-tieng" role="alert">
                <b>🔇 TV đang phát video KHÔNG TIẾNG</b>
                <div className="bc3-dai-bao-kq">
                  trình duyệt chặn tiếng — chạm vào màn TV một lần là có tiếng cả buổi.
                  Mở TV bằng ShowStream-TV.cmd thì không bị chặn.
                </div>
              </div>
            )}

            {manLoAnh && (
              <div className="bc3-dai-bao">
                <b>🏠 Lô {manLoAnh.ma} · {manLoAnh.mau}{manLoAnh.phong ? ` — ${manLoAnh.phong}` : ""}</b>
                <div className="bc3-dai-bao-kq">
                  {manLoAnh.chuThich ? `${manLoAnh.chuThich} — ` : "đang chiếu trên TV — "}
                  bấm phím ô khác trong hàng để đổi căn, <b>.</b> hoặc <b>Esc</b> để gỡ
                </div>
              </div>
            )}

            {manTrang && (
              <div className="bc3-dai-bao">
                <b>📄 {manTrang.ten}</b>
                <div className="bc3-dai-bao-kq">
                  đang chiếu trên TV ({manTrang.nguon === "ssot" ? "từ SSOT" : "trong dự án"})
                  — bấm <b>.</b> hoặc <b>Esc</b> để gỡ xuống
                </div>
              </div>
            )}

            {manBanDo && (
              <div className="bc3-dai-bao">
                <b>{manBanDo.chiViTri
                  ? `📍 Vị trí ${manBanDo.tuDuAn}`
                  : `🗺 ${manBanDo.tuDuAn} → ${manBanDo.ten.split(",")[0]}`}</b>
                <div className="bc3-dai-bao-kq">
                  {manBanDo.chiViTri
                    ? manBanDo.ten
                    : `${String(manBanDo.km).replace(".", ",")} km đường bộ`}
                  {" — bấm "}<b>.</b> hoặc <b>Esc</b> để gỡ xuống
                </div>
              </div>
            )}

            {chuTv && (
              <div className="bc3-dang-tren-tv">
                📺 Đang hiện số liệu trên TV — bấm <b>/</b> hoặc <b>.</b> để gỡ xuống
              </div>
            )}

            <div className="bc3-nhac">
              <div className="bc3-nhac-nhan">Nhắc bài — chỉ bạn thấy</div>
              {latestAnalysis?.goiY && !latestAnalysis?.outOfScope ? (
                /**
                 * CHẶN CỨNG 3 Ý. Lệnh sinh nhắc bài đã ghi "1 đến 3 dòng", nhưng
                 * bắt được máy trả về 4 ý — và ý thứ tư tràn khỏi khung, sales
                 * phải cuộn mới thấy, mà giữa lúc tiếp khách thì không ai cuộn.
                 *
                 * Bố cục chỉ chứa được 3 ý ở mọi cỡ màn (mỗi ý tối đa 3 dòng),
                 * nên giới hạn phải nằm ở đây chứ không thể chỉ trông vào việc
                 * máy nghe lời.
                 */
                latestAnalysis.goiY.split("\n").filter(Boolean).slice(0, 3).map((d, i) => (
                  <p key={i} className="bc3-nhac-dong">{d.replace(/^[-•*]\s*/, "")}</p>
                ))
              ) : (
                <p className="bc3-nhac-cho">
                  {dg.analyzing ? "Đang nghĩ..." : "Chưa có gì để nhắc. Cứ nói chuyện với khách."}
                </p>
              )}
            </div>

            <div className="bc3-loi-noi">
              {/* Khung cao gấp mấy lần trước nên giữ nhiều lượt hơn: ba dòng
                  là trôi mất trước khi sales kịp liếc xem máy nghe ra chữ gì. */}
              {dg.transcript.slice(-10).map((t, i) => (
                <p key={i} className="bc3-loi-dong">{t.text}</p>
              ))}
              {dg.interim && <p className="bc3-loi-dong tam">{dg.interim}</p>}
              {!dg.transcript.length && !dg.interim && (
                <p className="bc3-loi-dong tam">Nhấn "Lắng nghe" để bắt đầu…</p>
              )}
            </div>
          </section>

          {/* Cột "Khách đang xem" đã BỎ. Nó chỉ để sales biết khách đang nhìn
              tấm nào — mà ô đang chiếu trong lưới 9 ô nói đúng điều đó, nay còn
              viền đỏ dày nên nhận ra ngay. Bỏ đi thì nhắc bài rộng thêm. */}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="dashboard">
      {/* Cùng cảnh báo như ở nhánh TV. Phải có ở CẢ HAI nhánh: cửa sổ lái nhầm
          có thể đang bật toàn màn hình (nhánh trên) hoặc là cửa sổ thường của
          sales (nhánh này) — chỉ đặt một chỗ là nửa số trường hợp im lặng. */}
      {coBangThuHai && !khongLai && (
        <div className="canh-bao-hai-bang">
          <b>Đang có hai cửa sổ điều khiển.</b> Mỗi cửa sổ chạy đồng hồ riêng nên
          TV sẽ nhảy hình cả khi bên này đã dừng. Đóng bớt một cửa sổ, và mở màn
          chiếu bằng <code>?tv=1</code> chứ đừng bấm nút TV Mode.
        </div>
      )}
      <header className="header">
        <div className="header-left">
          <LogoShowStream className="bc3-logo" />
          <h1>ShowStream</h1>
          {/* Nhãn vai trò: ba màn hình trông khác nhau, nhưng lúc mở nhiều cửa sổ
              vẫn cần một chữ nói thẳng đây là màn nào. */}
          <span className="nhan-vai-tro">Admin — theo dõi</span>
          <span className={`status-dot ${dg.connected ? "on" : ""}`} />
        </div>
        <div className="header-right">
          <span className="header-stat">{topics.data?.total || 0} chủ đề</span>
          <span className="header-stat">{topics.data?.totalImages || 0} ảnh</span>
          {(topics.data as any)?.totalKnowledge > 0 && (
            <span className="header-stat">{(topics.data as any).totalKnowledge} tài liệu</span>
          )}
        </div>
      </header>

      <div className="main-grid">
        {/* Left panel */}
        <div className="panel left-panel">
          {/* Chỉ còn nút BẢO TRÌ. Mic, nút Xóa và mọi thứ điều khiển slideshow đã
              chuyển hẳn sang màn sale — admin bấm được nghĩa là admin lái, mà hai
              nơi cùng lái thì TV bị giằng. Hai nút dưới đây không đụng tới màn
              chiếu nên để lại an toàn, và đây mới đúng là chỗ của chúng. */}
          <div className="controls">
            <button className="btn" onClick={topics.rescan} title="Đọc lại thư mục ảnh và tài liệu trong SSOT">
              Quét lại
            </button>
            <button className="btn learn-btn" onClick={topics.learn} title="Nhờ AI đọc và học lại từ khoá cho các chủ đề — có tính tiền">
              AI Học
            </button>
          </div>

          <div className="transcript-area">
            <h3>Nội dung hội thoại</h3>
            <div className="transcript-scroll">
              {loiNoiNhan.map((t, i) => (
                <p key={i} className={`transcript-line${t.analyzed ? " analyzed" : ""}`}>
                  <span className="transcript-conf" title={`${Math.round(t.confidence * 100)}%`}>
                    {t.confidence >= 0.8 ? "●" : t.confidence >= 0.5 ? "◐" : "○"}
                  </span>
                  {t.text}
                </p>
              ))}
              {!loiNoiNhan.length && (
                <p className="transcript-empty">
                  Chưa có gì. Bật "Lắng nghe" bên màn sale thì lời nói sẽ chảy sang đây.
                </p>
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>

          <div className="analysis-list">
            <h3>Phân tích {dg.analyzing && <span className="pulse">...</span>}</h3>
            {phanTichListNhan.map((a, i) => (
              <div
                key={i}
                className={`analysis-card ${activeTopic && a.topic === activeTopic.name ? "active" : ""}`}
              >
                <div className="analysis-header">
                  <span className="analysis-topic">{a.topic}</span>
                  <span className="analysis-engine">{a.engine}</span>
                </div>
                <div className="analysis-conf-bar">
                  <div className="analysis-conf-fill" style={{ width: `${Math.round(a.confidence * 100)}%` }} />
                </div>
                {a.summary && <div className="analysis-summary">{a.summary}</div>}
                {a.keywords?.length > 0 && (
                  <div className="analysis-keywords">
                    {a.keywords.slice(0, 6).map((k, j) => <span key={j} className="kw-tag">{k}</span>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right panel */}
        <div className="panel right-panel">
          {activeTopic ? (
            <>
              {/* Ngoài phạm vi vẫn giữ nguyên chủ đề + ảnh đang chiếu, xem chú thích ở TV mode */}
              <div className="topic-header">
                <div>
                  <h2>{currentTopicName}</h2>
                  {currentTopicInfo?.description && <p className="topic-desc">{currentTopicInfo.description}</p>}
                  {currentTopicInfo?.hasKnowledge && (
                    <div className="topic-knowledge-badge">
                      {currentTopicInfo.knowledge.length} tài liệu kiến thức
                    </div>
                  )}
                </div>
                {/* Chỉ còn SỐ ĐẾM, không còn nút bấm.
                    Cụm ←/→/tạm dừng/nhịp đã bỏ: mỗi nút trong đó đều là lái. Bấm
                    một cái là admin giành quyền với sale, và ảnh trước mặt khách
                    nhảy mà sale không hiểu vì sao. Số đếm thì vẫn cần, để biết
                    khách đang xem tấm thứ mấy. */}
                {displayTopic && displayTopic.images.length > 0 && (
                  <div className="slide-nav">
                    <span className="slide-counter">{slideIdx + 1}/{displayTopic.images.length}</span>
                  </div>
                )}
              </div>

              {/* [OUT-OF-SCOPE] Thông báo ngoài phạm vi — xóa block này để tắt */}
              {latestAnalysis?.outOfScope && (
                <div className="answer-banner" style={{background:"#fff3cd",borderLeft:"4px solid #f0ad4e"}}>
                  <p className="answer-text" style={{color:"#856404"}}>Nội dung này nằm ngoài phạm vi tư vấn dự án.</p>
                </div>
              )}
              {/* [END OUT-OF-SCOPE] */}

              {latestAnalysis?.answer && !latestAnalysis?.outOfScope && (
                <div className="answer-banner">
                  <p className="answer-text">{latestAnalysis.answer}</p>
                </div>
              )}

              {/* Nhắc bài cho sales — rút từ kịch bản và Q&A do người trong nghề
                  viết, nằm trong SSOT. CHỈ hiện ở bảng điều khiển: khách mà đọc
                  được phần nhắc thì hỏng cả buổi tư vấn.
                  Khung này không có trong nhánh TV, nên không cần thêm điều kiện. */}
              {latestAnalysis?.goiY && !latestAnalysis?.outOfScope && (
                <div className="nhac-bai">
                  {/* Khung này nay chỉ còn ở màn admin, nên đổi chữ: "chỉ bạn
                      thấy" là câu nói với sales, ở đây thành sai. Admin xem để
                      biết máy đang mách sales điều gì. */}
                  <div className="nhac-bai-nhan">Nhắc bài đang gợi cho sale</div>
                  {/* Cắt 3 ý như bên màn sale, để admin thấy ĐÚNG thứ sales
                      thấy — lệch nhau thì admin theo dõi cái không có thật. */}
                  {latestAnalysis.goiY.split("\n").filter(Boolean).slice(0, 3).map((d, i) => (
                    <p key={i} className="nhac-bai-dong">{d.replace(/^[-•*]\s*/, "")}</p>
                  ))}
                </div>
              )}

              <div className="img-container">
                {prevImage && (
                  <img
                    key={`dp-${prevSlideIdx}`}
                    src={`/images/${encodeURI(prevImage)}`}
                    alt=""
                    className="main-img slide-exit"
                  />
                )}
                {currentImage ? (
                  <img
                    key={`dc-${slideIdx}`}
                    src={`/images/${encodeURI(currentImage)}`}
                    alt={activeTopic.name}
                    className={`main-img ${prevImage ? "slide-enter" : ""}`}
                  />
                ) : (latestAnalysis?.knowledge?.length || topicKnowledge.length) ? (
                  <div className="knowledge-display">
                    {(latestAnalysis?.knowledge?.length ? latestAnalysis.knowledge : topicKnowledge).map((k, i) => (
                      <div key={i} className="knowledge-card">
                        <h3 className="knowledge-title">{k.title}</h3>
                        <p className="knowledge-excerpt">{k.excerpt}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ opacity: 0.3 }}>Chưa có hình ảnh</p>
                )}
              </div>

              <div className="thumb-strip">
                {oAnh.map((o, i) => (
                  <div
                    key={`${o.phim}-${o.anh}`}
                    className={`thumb-wrap khoi-${o.khoi} ${i === slideIdx ? "active" : ""} ${
                      i > 0 && oAnh[i - 1].khoi !== o.khoi ? "dau-nhom" : ""}`}
                    title={`${o.ten} — phím ${o.phim} (bấm bên màn sale)`}
                  >
                    <img src={`/images/${encodeURI(o.anh)}`} alt="" className="thumb" loading="lazy" />
                    <span className="thumb-num">{o.phim}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty-display">
              <div className="empty-icon">
                <div className="empty-pulse"></div>
              </div>
              <p className="empty-text">Chọn chủ đề hoặc bắt đầu lắng nghe</p>
              {topics.data && (
                <div className="topic-grid">
                  {[...topics.data.topics].sort((a, b) => (b.images.length > 0 ? 1 : 0) - (a.images.length > 0 ? 1 : 0)).map((t) => (
                    <button
                      key={t.id}
                      className="topic-card"
                      disabled
                    >
                      {t.images[0] && (
                        <img src={`/images/${encodeURI(t.images[0])}`} alt="" className="topic-card-thumb" loading="lazy" />
                      )}
                      <div className="topic-card-info">
                        <div className="topic-card-name">{t.name}</div>
                        <div className="topic-card-count">
                          {t.images.length} ảnh
                          {t.hasKnowledge && " + KB"}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
