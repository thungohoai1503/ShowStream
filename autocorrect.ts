/**
 * Sửa lỗi nhận dạng giọng nói cho tên sản phẩm.
 *
 * Tên mẫu nhà toàn từ tiếng Anh ("Cosmo Gen 2", "Fusion Gen 5") nên bộ nhận dạng
 * tiếng Việt nghe rất sai. Dữ liệu micro thật: "cosmo gen 2" → "costma xem 2",
 * "fusion gen 5" → "phương thức sinh năm".
 *
 * Nguyên tắc: CHỈ sửa khi chắc chắn. Sửa nhầm "phương thức thanh toán" thành tên
 * mẫu nhà thì khách hỏi cách trả góp lại nhận ảnh nhà — tệ hơn nhiều so với việc
 * để nguyên và tin vào khả năng đoán ý của AI.
 *
 * Tách khỏi server.ts để test được mà không phải khởi động server:
 * xem scripts/test-autocorrect.mts
 */
// Auto-correct: fix common speech recognition errors for product names
export const AUTOCORRECT: [RegExp, string][] = [
  // Cosmo Gen 2
  [/cosmo\s*sen\s*2/gi, "cosmo gen 2"],
  [/cốt\s*mô\s*gen\s*2/gi, "cosmo gen 2"],
  [/cốt\s*mô\s*sen\s*2/gi, "cosmo gen 2"],
  [/cos\s*mo\s*gen\s*2/gi, "cosmo gen 2"],
  [/cosmo\s*thế\s*hệ\s*thứ\s*hai/gi, "cosmo gen 2"],
  [/cosmo\s*thế\s*hệ\s*thứ\s*2/gi, "cosmo gen 2"],
  [/cosmo\s*thế\s*hệ\s*2/gi, "cosmo gen 2"],
  // Cosmo Gen 1
  [/cosmo\s*sen\s*1/gi, "cosmo gen 1"],
  [/cốt\s*mô\s*gen\s*1/gi, "cosmo gen 1"],
  [/cốt\s*mô\s*sen\s*1/gi, "cosmo gen 1"],
  [/cos\s*mo\s*gen\s*1/gi, "cosmo gen 1"],
  [/cosmo\s*thế\s*hệ\s*(?:đầu\s*tiên|thứ\s*nhất|thứ\s*1)/gi, "cosmo gen 1"],
  [/cosmo\s*thế\s*hệ\s*1/gi, "cosmo gen 1"],
  // Fusion Gen 5
  [/phu\s*s[iơ]n\s*gen\s*5/gi, "fusion gen 5"],
  [/fusion\s*sen\s*5/gi, "fusion gen 5"],
  [/fu\s*sion\s*gen\s*5/gi, "fusion gen 5"],
  [/fusion\s*thế\s*hệ\s*(?:thứ\s*năm|thứ\s*5)/gi, "fusion gen 5"],
  [/fusion\s*thế\s*hệ\s*5/gi, "fusion gen 5"],
  // Fusion Gen 4
  [/phu\s*s[iơ]n\s*gen\s*4/gi, "fusion gen 4"],
  [/fusion\s*sen\s*4/gi, "fusion gen 4"],
  [/fu\s*sion\s*gen\s*4/gi, "fusion gen 4"],
  [/fusion\s*thế\s*hệ\s*(?:thứ\s*tư|thứ\s*4)/gi, "fusion gen 4"],
  [/fusion\s*thế\s*hệ\s*4/gi, "fusion gen 4"],
  [/few\s*sion/gi, "fusion"],
  // Opus
  [/ô\s*pút/gi, "opus"],
  [/ô\s*bớt/gi, "opus"],
  [/o\s*pus/gi, "opus"],
  // Signature
  [/xích\s*nê\s*chơ/gi, "signature"],
  [/sig\s*na\s*ture/gi, "signature"],
  [/xích\s*nhà\s*chơ/gi, "signature"],
  [/xích\s*nà\s*chơ/gi, "signature"],
  [/xích\s*nơ\s*chơ/gi, "signature"],
  [/xích\s*nê\s*cho/gi, "signature"],
  [/xích\s*nê\s*giơ/gi, "signature"],
  [/xích\s*nết\s*chơ/gi, "signature"],
  [/xích\s*nê$/gim, "signature"],
  [/sích\s*nê\s*chơ/gi, "signature"],
  [/sic\s*nê\s*chơ/gi, "signature"],
  [/síc\s*nê\s*chơ/gi, "signature"],
  [/si\s*nê\s*chơ/gi, "signature"],
  [/sai\s*nơ\s*chơ/gi, "signature"],
  [/sai\s*na\s*chơ/gi, "signature"],
  [/xig\s*na\s*chơ/gi, "signature"],
  [/xig\s*nê\s*chơ/gi, "signature"],
  // Mẫu nhà theo chiều ngang / từ khóa đặc biệt
  [/ngang\s*5\s*m(?:ét|[éeê]t(?:r|re|er)?)?/gi, "cosmo gen 2"],
  [/5\s*m(?:ét|[éeê]t(?:r|re|er)?)?\s*ngang/gi, "cosmo gen 2"],
  [/nhà\s*5\s*m(?:ét|[éeê]t(?:r|re|er)?)?/gi, "cosmo gen 2"],
  [/ngang\s*4\s*m(?:ét|[éeê]t(?:r|re|er)?)?/gi, "fusion gen 5"],
  [/4\s*m(?:ét|[éeê]t(?:r|re|er)?)?\s*ngang/gi, "fusion gen 5"],
  [/nhà\s*4\s*m(?:ét|[éeê]t(?:r|re|er)?)?/gi, "fusion gen 5"],
  [/khởi\s*nghiệp/gi, "opus"],
  [/nhà\s*khởi\s*nghiệp/gi, "opus"],
  [/mẫu\s*khởi\s*nghiệp/gi, "opus"],
  // Ny'ah Phú Định
  [/nia\s*phú\s*định/gi, "ny'ah phú định"],
  [/ny\s*a\s*phú\s*định/gi, "ny'ah phú định"],
  // Common room names → expand to full topic name
  [/mát\s*xơ\s*xúyt/gi, "master suite"],
  [/mát\s*tơ\s*suit/gi, "master suite"],
  [/mas?\s*tơ/gi, "master suite"],
  [/\bmaster\b(?!\s*suite)/gi, "master suite"],
  [/\bphòng ngủ chính\b/gi, "master suite"],
  [/\bban công\b/gi, "ban công"],
  [/\bmặt tiền\b/gi, "mặt tiền"],
  // ── "Gen" bị nghe nhầm ──
  // Chuẩn hoá nốt tên hãng còn sót, để luật gen bên dưới bắt được
  // ("cốt mô J 2" → "cosmo J 2" → "cosmo gen 2")
  [/cốt\s*mô/gi, "cosmo"],
  [/cos\s*mo/gi, "cosmo"],
  // Micro hay nghe "cosmo" thành "cotsmall" / "cot small" / "cốt smôl" / "cot smoll".
  // Không đụng "cột" (ộ không nằm trong tập nguyên âm) nên "cột nhà" giữ nguyên.
  [/c[oôố]t\s*s?m[aoăâôơ]+l+/gi, "cosmo"],
  // Micro thật (Web Speech) nghe "cosmo" thành "costma" / "cost ma" / "cot ma".
  // Không đụng "cột" (ộ khác ố) nên "cột nhà", "cột mốc" giữ nguyên.
  [/c[oôố]s?t\s*m[aoăâôơ]/gi, "cosmo"],
  [/phu\s*s[iơ]n/gi, "fusion"],
  [/fu\s*sion/gi, "fusion"],
  // Có tên hãng đứng trước thì chắc chắn là "gen": "cosmo Zen 2", "Fusion J5",
  // "fusion ren 4". Bắt buộc có hãng để không đụng "vòi sen 2" trong phòng tắm.
  // "xem/xen/chem" thêm vào từ dữ liệu micro thật: "cosmo gen 2" bị nghe thành
  // "costma xem 2". An toàn vì bắt buộc có tên hãng đứng ngay trước — "cho xem 2
  // tấm ảnh" không có hãng nên không bị đụng.
  [/(cosmo|fusion|opus|signature|cashmere)\s*(?:gen|j|zen|ren|sen|jen|gien|den|xem|xen|chem)\s*(\d)/gi, "$1 gen $2"],
  // Không có tên hãng thì chỉ sửa "sen N", và né trường hợp đang nói về vòi sen
  [/(?<!vòi\s)(?<!sen\s)\bsen\s*(\d)/gi, "gen $1"],
  /**
   * "lô" nghe thành "loa" / "lo" / "nô" khi đứng trước SỐ LÔ.
   *
   * Micro thật: "so sánh giữa lô 42 và lô 50" ra "so sánh giữa LOA 42 và lô 50"
   * — một chữ sai là mất luôn thẻ so sánh hai lô, vì luật dò đòi đủ hai số lô.
   *
   * Chỉ sửa khi SỐ đứng ngay sau và nhỏ hơn 100: dự án có lô 1-50, còn "loa"
   * thật thì không ai gọi kèm số như vậy. "loa 5.1" hay "loa 100W" không dính
   * vì có dấu chấm hoặc chữ W theo sau.
   */
  [/\b(?:loa|nô|no)\s+(\d{1,2})(?![\d.,]|\s*(?:w|oát|watt))\b/gi, "lô $1"],
];

export function autocorrectSpeech(text: string): string {
  let result = text;
  for (const [pattern, replacement] of AUTOCORRECT) {
    result = result.replace(pattern, replacement);
  }
  return result;
}
