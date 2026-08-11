import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import Anthropic from "@anthropic-ai/sdk";
import dotenv from "dotenv";
import chokidar from "chokidar";
import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

dotenv.config();

const ROOT = path.resolve(import.meta.dirname, "../../");
const SOURCE_DIRS = [
  path.join(ROOT, "01_NyAh-PhuDinh"),
  path.join(ROOT, "02_Villa-Nyah"),
];

// ─── SSOT: ShowStream folder on Google Drive ───
const SSOT_BASE = "G:\\.shortcut-targets-by-id\\1LdqIsQd0Xkvy4B_qBCdVp2SVBHzhMprV";
const SSOT_DIR = (() => {
  try {
    const items = fs.readdirSync(SSOT_BASE);
    const match = items.find(i => i.startsWith("ShowStream"));
    return match ? path.join(SSOT_BASE, match) : "";
  } catch { return ""; }
})();
const SSOT_MODELS: { thread: string; msg: string; brand: string }[] = [
  { thread: "Mẫu nhà Cosmo thế hệ thứ hai", msg: "_msg_ Ảnh trong ngoài mẫu Cosmo Gen 2", brand: "Cosmo Gen 2" },
  { thread: "Mẫu nhà Cosmo thế hệ thứ nhất", msg: "_msg_ Ảnh Cosmo ngoài trong", brand: "Cosmo Gen 1" },
  { thread: "Mẫu nhà Fusion Gen 5 chi tiết", msg: "_msg_ Ảnh trong ngoài Fusion Gen 5", brand: "Fusion Gen 5" },
  { thread: "Mẫu nhà Fusion Gen 4 chi tiết", msg: "_msg_ Ảnh Ngoài Trong Fusion Gen 4", brand: "Fusion Gen 4" },
  { thread: "Cầu thang xoắn Fusion Gen 5", msg: "_msg_ Hình ảnh cầu thang xoắn", brand: "Cầu thang xoắn" },
];

function findSourceDir(topicPath: string): string | null {
  if (topicPath.startsWith("ssot/") && SSOT_DIR) return SSOT_DIR;
  for (const dir of SOURCE_DIRS) {
    const full = path.join(dir, topicPath);
    if (fs.existsSync(full)) return dir;
  }
  return SOURCE_DIRS[0];
}

function resolveSSOTDir(topic: Topic): string | null {
  if (!SSOT_DIR) return null;
  for (const model of SSOT_MODELS) {
    const brandId = model.brand.toLowerCase().replace(/\s+/g, "-");
    if (topic.id.startsWith(`ssot__${brandId}`)) {
      const msgDir = path.join(SSOT_DIR, model.thread, model.msg);
      const parts = topic.id.replace(`ssot__${brandId}`, "").replace(/^__/, "").split("__").filter(Boolean);
      if (parts.length === 0) return path.join(msgDir, "exterior");
      if (parts.length >= 1) {
        const intDir = path.join(msgDir, "interior");
        const floors = fs.existsSync(intDir) ? fs.readdirSync(intDir) : [];
        const floorMatch = floors.find(f => f.toLowerCase().replace(/\s+/g, "-") === parts[0] || f.toLowerCase().replace(/\s+/g, "-").startsWith(parts[0]));
        if (floorMatch) {
          const floorDir = path.join(intDir, floorMatch);
          if (parts.length === 1) return floorDir;
          const rooms = fs.readdirSync(floorDir);
          const roomMatch = rooms.find(r => r.toLowerCase().replace(/\s+/g, "-") === parts[1]);
          if (roomMatch) return path.join(floorDir, roomMatch);
        }
        const specialDirs = fs.readdirSync(msgDir).filter(d => d !== "interior" && d !== "exterior");
        const spMatch = specialDirs.find(d => d.toLowerCase().replace(/\s+/g, "-") === parts[0]);
        if (spMatch) return path.join(msgDir, spMatch);
      }
      return msgDir;
    }
  }
  return null;
}
// ─── Rổ hàng: 50 lô đất (source: RH v12.xlsx) ───
const LOT_DATA: { lot: number; model: string; landArea: number; floorArea: number }[] = [
  { lot: 1, model: "Office 1", landArea: 67.3, floorArea: 472.53 },
  { lot: 2, model: "Office 1", landArea: 62.9, floorArea: 396.07 },
  { lot: 3, model: "Cosmo v2", landArea: 49, floorArea: 211 },
  { lot: 4, model: "Fusion Gen 5 v2", landArea: 42.9, floorArea: 211.4 },
  { lot: 5, model: "Fusion Gen 5 v2", landArea: 43.1, floorArea: 213.7 },
  { lot: 6, model: "Fusion Gen 5 v2", landArea: 43.3, floorArea: 213.41 },
  { lot: 7, model: "Fusion Gen 5 v2", landArea: 43.5, floorArea: 214.21 },
  { lot: 8, model: "Fusion Gen 5 v2", landArea: 43.8, floorArea: 215.61 },
  { lot: 9, model: "Fusion Gen 5 v2", landArea: 43.9, floorArea: 216.18 },
  { lot: 10, model: "Fusion Gen 5 v2", landArea: 44.2, floorArea: 217.33 },
  { lot: 11, model: "Fusion Gen 5 v2", landArea: 44.4, floorArea: 219.81 },
  { lot: 12, model: "Fusion Gen 5 v2", landArea: 44.6, floorArea: 220.72 },
  { lot: 13, model: "Fusion Gen 4 v4", landArea: 44.8, floorArea: 190.02 },
  { lot: 14, model: "Cosmo Gen 2", landArea: 54.7, floorArea: 245.86 },
  { lot: 15, model: "Opus v3", landArea: 77.5, floorArea: 349.09 },
  { lot: 16, model: "Opus v3", landArea: 74.7, floorArea: 345.01 },
  { lot: 17, model: "Opus v3", landArea: 71.9, floorArea: 335.23 },
  { lot: 18, model: "Opus v3", landArea: 55.4, floorArea: 263.5 },
  { lot: 19, model: "Cashmere", landArea: 65.9, floorArea: 294.26 },
  { lot: 20, model: "Opus v3", landArea: 61.8, floorArea: 274.06 },
  { lot: 21, model: "Opus v3", landArea: 57.5, floorArea: 271.63 },
  { lot: 22, model: "Cashmere", landArea: 73.8, floorArea: 334.92 },
  { lot: 23, model: "Cashmere", landArea: 69.6, floorArea: 313.84 },
  { lot: 24, model: "Opus v3", landArea: 73.5, floorArea: 351.2 },
  { lot: 25, model: "Office 2", landArea: 64.5, floorArea: 358.46 },
  { lot: 26, model: "Office 2", landArea: 91.8, floorArea: 517 },
  { lot: 27, model: "Fusion 2MT Gen 5", landArea: 49.2, floorArea: 246.46 },
  { lot: 28, model: "Fusion 2MT Gen 5", landArea: 47.3, floorArea: 237.1 },
  { lot: 29, model: "Fusion 2MT Gen 4 v4", landArea: 45.4, floorArea: 194.64 },
  { lot: 30, model: "Fusion 2MT Gen 4 v4", landArea: 44.5, floorArea: 193.49 },
  { lot: 31, model: "Fusion 2MT Gen 5", landArea: 44.3, floorArea: 223.16 },
  { lot: 32, model: "Fusion 2MT Gen 4 v3", landArea: 44, floorArea: 178.62 },
  { lot: 33, model: "Fusion 2MT Gen 4 v3", landArea: 43.8, floorArea: 176.1 },
  { lot: 34, model: "Fusion 2MT Gen 4 v3", landArea: 43.5, floorArea: 175.36 },
  { lot: 35, model: "Fusion 2MT Gen 5", landArea: 43.3, floorArea: 218.9 },
  { lot: 36, model: "Fusion Gen 5 v2", landArea: 43.1, floorArea: 214.85 },
  { lot: 37, model: "Cosmo Gen 2", landArea: 54, floorArea: 234.01 },
  { lot: 38, model: "Cosmo", landArea: 43.8, floorArea: 176.52 },
  { lot: 39, model: "Cosmo Gen 2", landArea: 43.8, floorArea: 217.05 },
  { lot: 40, model: "Cosmo Gen 2", landArea: 43.8, floorArea: 217.05 },
  { lot: 41, model: "Cosmo Gen 2", landArea: 43.8, floorArea: 217.05 },
  { lot: 42, model: "Cosmo Gen 2", landArea: 43.8, floorArea: 217 },
  { lot: 43, model: "Signature v2", landArea: 55.8, floorArea: 296.48 },
  { lot: 44, model: "Signature v2", landArea: 55.8, floorArea: 296.48 },
  { lot: 45, model: "Cosmo v2", landArea: 43.8, floorArea: 187.84 },
  { lot: 46, model: "Cosmo Gen 2", landArea: 43.8, floorArea: 217.05 },
  { lot: 47, model: "Cosmo v2", landArea: 43.8, floorArea: 186.18 },
  { lot: 48, model: "Cosmo Gen 2", landArea: 43.8, floorArea: 217.05 },
  { lot: 49, model: "Cosmo v2", landArea: 43.8, floorArea: 187.84 },
  { lot: 50, model: "Cosmo Gen 2", landArea: 57, floorArea: 249.32 },
];

// Normalize lot model names to match SSOT brand names
function lotModelToBrand(model: string): string {
  const m = model.toLowerCase();
  if (m.includes("cosmo gen 2") || m === "cosmo v2") return "Cosmo Gen 2";
  if (m === "cosmo") return "Cosmo Gen 1";
  if (m.includes("fusion") && m.includes("gen 5")) return "Fusion Gen 5";
  if (m.includes("fusion") && m.includes("gen 4")) return "Fusion Gen 4";
  if (m.includes("opus")) return "Opus";
  if (m.includes("signature")) return "Signature";
  if (m.includes("cashmere")) return "Cashmere";
  if (m.includes("office")) return model;
  return model;
}

function getLotInfo(): string {
  const lines = LOT_DATA.map(l =>
    `Lô ${l.lot}: ${l.model} (${lotModelToBrand(l.model)}) — DT đất: ${l.landArea}m², DT sàn: ${l.floorArea}m²`
  );
  return lines.join("\n");
}

const CACHE_FILE = path.join(import.meta.dirname, "topics-cache.json");
const KNOWLEDGE_FILE = path.join(import.meta.dirname, "knowledge-base.json");
const EMBEDDINGS_FILE = path.join(import.meta.dirname, "embeddings-cache.json");
const IMG_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"]);
const VISION_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

// ─── Types ───
interface VisionData {
  keywords: string[];
  description: string;
  samples: string[];
  at: string;
}
interface KnowledgeEntry {
  file: string;
  title: string;
  content: string;
  at: string;
}
interface TopicCache {
  vision?: VisionData;
  knowledge?: KnowledgeEntry[];
  allKeywords?: string[];
  displayName?: string;
}
interface Topic {
  id: string;
  name: string;
  path: string;
  keywords: string[];
  description: string;
  caption: string;
  images: string[];
  knowledge: string[];
  hasKnowledge: boolean;
}
interface TopicsData {
  at: string;
  total: number;
  totalImages: number;
  totalKnowledge: number;
  topics: Topic[];
}

// ─── Retry helper for Gemini 429 ───
async function retryGemini<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let i = 0; i <= maxRetries; i++) {
    try { return await fn(); }
    catch (e: any) {
      const msg = e?.message || "";
      const is429 = e?.status === 429 || msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
      const isDailyQuota = msg.includes("limit: 0") || msg.includes("PerDay");
      if (!is429 || isDailyQuota || i === maxRetries) throw e;
      const retryMatch = msg.match(/retry in (\d+)/i);
      const delay = retryMatch ? parseInt(retryMatch[1]) * 1000 : Math.min(2000 * Math.pow(2, i), 15000);
      console.log(`[Gemini] Rate limit, retry ${i + 1}/${maxRetries} in ${Math.round(delay / 1000)}s...`);
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw new Error("unreachable");
}

// ─── Cache ───
let cache: Record<string, TopicCache> = {};
function loadCache() {
  try {
    if (fs.existsSync(CACHE_FILE))
      cache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
  } catch { cache = {}; }
}
function saveCache() {
  try { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), "utf-8"); } catch {}
}

// ─── Knowledge base (unified index) ───
let knowledgeBase: Record<string, KnowledgeEntry[]> = {};
function loadKnowledgeBase() {
  try {
    if (fs.existsSync(KNOWLEDGE_FILE))
      knowledgeBase = JSON.parse(fs.readFileSync(KNOWLEDGE_FILE, "utf-8"));
  } catch { knowledgeBase = {}; }
}
function saveKnowledgeBase() {
  try { fs.writeFileSync(KNOWLEDGE_FILE, JSON.stringify(knowledgeBase, null, 2), "utf-8"); } catch {}
}

// ─── AI clients ───
function gemini() {
  const k = process.env.GEMINI_API_KEY;
  if (!k) throw new Error("GEMINI_API_KEY missing");
  return new GoogleGenAI({ apiKey: k });
}
function claude(): Anthropic | null {
  const k = process.env.ANTHROPIC_API_KEY;
  return k ? new Anthropic({ apiKey: k }) : null;
}
// Model tiers: SMART = trả lời khách + OCR (chất lượng), FAST = phân loại/vision hàng loạt (rẻ, nhanh)
const CLAUDE_SMART = "claude-opus-5";
const CLAUDE_FAST = "claude-haiku-4-5";

/**
 * Trích khối JSON đầu tiên từ output của AI.
 * Regex /\{[\s\S]*\}/ là GREEDY — lấy tới dấu } CUỐI CÙNG, nên hỏng khi AI viết
 * thêm chữ (hoặc thêm một khối JSON nữa) phía sau. Hàm này đếm ngoặc và bỏ qua
 * ngoặc nằm trong chuỗi, nên lấy đúng khối đầu tiên và cân bằng.
 */
function extractJson(text: string): any | null {
  if (!text) return null;
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(text.slice(start, i + 1)); } catch { return null; }
      }
    }
  }
  return null;
}

// ─── RAG: Embeddings ───
interface EmbeddingEntry {
  path: string;
  text: string;
  vector: number[];
  at: string;
}
let embeddingsCache: EmbeddingEntry[] = [];

function loadEmbeddings() {
  try {
    if (fs.existsSync(EMBEDDINGS_FILE))
      embeddingsCache = JSON.parse(fs.readFileSync(EMBEDDINGS_FILE, "utf-8"));
  } catch { embeddingsCache = []; }
}
function saveEmbeddings() {
  try { fs.writeFileSync(EMBEDDINGS_FILE, JSON.stringify(embeddingsCache, null, 2), "utf-8"); } catch {}
}

const SYNONYM_MAP: Record<string, string> = {
  "master suite": "phòng ngủ chính phòng ngủ master phòng ngủ lớn phòng ngủ vợ chồng",
  "gara": "garage ô tô xe hơi chỗ đậu xe tầng trệt",
  "phòng khách": "phòng sinh hoạt phòng tiếp khách",
  "bếp": "nhà bếp phòng bếp nấu ăn",
  "phòng ăn": "phòng ăn ăn uống bàn ăn",
  "phòng ngủ": "phòng ngủ ngủ nghỉ giường ngủ",
  "phòng ngủ trẻ em": "phòng ngủ con phòng trẻ em phòng bé",
  "phòng ngủ ông bà": "phòng ngủ ông bà phòng ông bà phòng ba mẹ",
  "ban công": "sân thượng ban công tầng thượng",
  "wc": "nhà vệ sinh toilet phòng tắm phòng vệ sinh",
  "văn phòng": "phòng làm việc văn phòng kinh doanh",
  "thang xoắn": "cầu thang xoắn thang xoắn cầu thang",
  "showroom": "phòng trưng bày cửa hàng kinh doanh thương mại",
  "landmark coffee": "quán cà phê coffee cà phê",
  "cổng vào": "cổng chính lối vào entrance",
  "công viên": "công viên nội khu sân chơi khu vui chơi park",
  "sân chơi trẻ em": "sân chơi trẻ em sân chơi bé khu vui chơi trẻ em",
  "sân thể thao": "sân thể thao bóng rổ cầu lông thể dục gym",
  "sơ đồ phân lô": "sơ đồ phân lô phân lô lô đất bản đồ phân lô diện tích lô sơ đồ mặt bằng plot plan",
  "mặt bằng": "mặt bằng phân lô diện tích bố trí layout",
  "vị trí": "vị trí địa điểm tọa lạc location ở đâu chỗ nào địa chỉ quận phường khu vực nằm ở",
  "bản đồ": "bản đồ liên kết vùng kết nối giao thông map bản đồ vị trí",
  "đường đi": "đường đi lộ trình di chuyển giao thông khoảng cách cách bao xa đi thế nào",
  "tiến độ": "tiến độ thi công xây dựng cập nhật",
  "xây dựng": "xây dựng thi công công trình",
  "pháp lý": "pháp lý sổ hồng giấy tờ pháp luật",
  "chủ đầu tư": "chủ đầu tư nhà phát triển developer công ty",
  "chính sách": "chính sách ưu đãi khuyến mãi",
  "giá bán": "giá bán bảng giá giá cả chi phí",
  "chiết khấu": "chiết khấu giảm giá khuyến mãi ưu đãi",
  "ngân hàng": "ngân hàng vay vốn trả góp ngân hàng hỗ trợ",
  "sổ hồng": "sổ hồng sổ đỏ giấy chủ quyền giấy tờ nhà",
  "thanh toán": "thanh toán trả tiền đóng tiền phương thức thanh toán",
  "hồ bơi": "hồ bơi bể bơi swimming pool",
  "camera giám sát": "camera giám sát an ninh bảo vệ",
  "khóa thông minh": "khóa thông minh smart lock khóa vân tay",
  "cosmo": "cosmo ngang 5m nhà 5m mẫu nhà 5 mét",
  "cosmo gen 1": "cosmo gen 1 cosmo thế hệ đầu tiên cosmo thế hệ thứ nhất",
  "cosmo gen 2": "cosmo gen 2 cosmo thế hệ thứ hai cosmo thế hệ thứ 2",
  "fusion": "fusion ngang 4m nhà 4m mẫu nhà 4 mét",
  "fusion gen 4": "fusion gen 4 fusion thế hệ thứ tư fusion thế hệ 4",
  "fusion gen 5": "fusion gen 5 fusion thế hệ thứ năm fusion thế hệ 5",
  "opus": "opus khởi nghiệp nhà khởi nghiệp mẫu khởi nghiệp văn phòng kết hợp nhà ở",
  "ngoại thất": "ngoại thất mặt ngoài kiến trúc bên ngoài",
  "sân vườn": "sân vườn vườn cây xanh",
  "sân thượng": "sân thượng tầng thượng rooftop",
  "phối cảnh": "phối cảnh render hình ảnh dự án",
  "mặt tiền": "mặt tiền mặt trước kiến trúc mặt đứng",
  "khuôn viên": "khuôn viên cảnh quan cây xanh landscape",
  "tổng quan": "tổng quan giới thiệu overview dự án",
  "giấy phép": "giấy phép xây dựng cấp phép",
  "an ninh": "an ninh bảo vệ camera",
  "cảnh quan": "cảnh quan thiết kế cảnh quan cây xanh landscape",
};

// Auto-correct: fix common speech recognition errors for product names
const AUTOCORRECT: [RegExp, string][] = [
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
  [/phu\s*s[iơ]n/gi, "fusion"],
  [/fu\s*sion/gi, "fusion"],
  // Có tên hãng đứng trước thì chắc chắn là "gen": "cosmo Zen 2", "Fusion J5",
  // "fusion ren 4". Bắt buộc có hãng để không đụng "vòi sen 2" trong phòng tắm.
  [/(cosmo|fusion|opus|signature|cashmere)\s*(?:gen|j|zen|ren|sen|jen|gien|den)\s*(\d)/gi, "$1 gen $2"],
  // Không có tên hãng thì chỉ sửa "sen N", và né trường hợp đang nói về vòi sen
  [/(?<!vòi\s)(?<!sen\s)\bsen\s*(\d)/gi, "gen $1"],
];

function autocorrectSpeech(text: string): string {
  let result = text;
  for (const [pattern, replacement] of AUTOCORRECT) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

// Intent detection: question patterns → topic path prefix
// When speech matches these phrases, boost matching topics heavily
const INTENT_MAP: { phrases: string[]; topicPrefix: string; boost: number; exact?: boolean }[] = [
  {
    phrases: [
      "ở đâu", "chỗ nào", "nằm ở", "tọa lạc", "địa chỉ", "địa điểm",
      "đường nào", "quận mấy", "phường nào", "khu vực nào",
      "vị trí", "bản đồ", "map", "location",
      "đường đi", "cách bao xa", "bao xa", "đi như thế nào", "đi thế nào",
      "gần đây", "gần chỗ nào", "gần chợ", "gần trường", "gần bệnh viện", "gần công viên",
      "gần ga", "gần sân bay", "gần chợ mới", "kết nối", "liên kết vùng",
      "dự án ở", "nằm ở đâu", "ở chỗ nào", "ở khu nào", "gần cái gì", "gần lắm không",
      "tiện ích xung quanh", "xung quanh dự án", "xung quanh có gì",
      "tiện ích ngoại khu", "ngoại khu", "xung quanh có gần",
    ],
    topicPrefix: "vi_tri",
    boost: 25,
  },
  {
    phrases: [
      "tổng quan", "giới thiệu", "chung chung", "toàn cảnh",
      "nhìn chung", "overview", "hình chung", "ảnh chung",
      "hình ảnh dự án", "hình dự án", "ảnh dự án",
      "giới thiệu dự án", "tổng thể",
    ],
    topicPrefix: "",
    boost: 25,
    exact: true,
  },
  {
    phrases: [
      "giá bán", "bảng giá", "giá bao nhiêu", "giá căn",
      "giá nhà", "bao nhiêu tiền", "chi phí",
    ],
    topicPrefix: "gia_ban",
    boost: 25,
  },
  {
    phrases: [
      "tiến độ", "xây dựng", "thi công", "đang xây",
      "xây tới đâu", "hoàn thiện",
    ],
    topicPrefix: "tien_do",
    boost: 20,
  },
  {
    phrases: [
      "pháp lý", "sổ hồng", "giấy phép", "giấy tờ",
      "pháp luật", "hợp pháp",
    ],
    topicPrefix: "phap_ly",
    boost: 25,
  },
  {
    phrases: [
      "chính sách", "chiết khấu", "thanh toán", "ngân hàng",
      "trả góp", "vay", "ưu đãi", "khuyến mãi",
    ],
    topicPrefix: "chinh_sach",
    boost: 20,
  },
];

function topicToEmbedText(t: Topic): string {
  const parts = [t.name];
  if (t.description) parts.push(t.description);
  if (t.keywords.length) parts.push(t.keywords.join(", "));
  // Add Vietnamese synonyms for terms in the topic name
  const nameLower = t.name.toLowerCase();
  for (const [term, synonyms] of Object.entries(SYNONYM_MAP)) {
    if (nameLower.includes(term)) parts.push(synonyms);
  }
  return parts.join(". ");
}

async function embedTexts(texts: string[]): Promise<number[][]> {
  const ai = gemini();
  const results: number[][] = [];
  // Gemini embedding API supports batch, but limit to 20 per call
  for (let i = 0; i < texts.length; i += 20) {
    const batch = texts.slice(i, i + 20);
    const r = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: batch,
    });
    if (r.embeddings) {
      for (const e of r.embeddings) {
        results.push(e.values || []);
      }
    }
  }
  return results;
}

async function buildEmbeddings(): Promise<void> {
  if (!topicsData) rebuild();
  const topics = topicsData!.topics;
  loadEmbeddings();

  const existingMap = new Map(embeddingsCache.map(e => [e.path, e]));
  const toEmbed: { topic: Topic; text: string }[] = [];

  for (const t of topics) {
    const text = topicToEmbedText(t);
    const existing = existingMap.get(t.path);
    if (existing && existing.text === text && existing.vector.length > 0) continue;
    toEmbed.push({ topic: t, text });
  }

  if (toEmbed.length === 0) {
    console.log(`[RAG] ${embeddingsCache.length} embeddings up to date`);
    return;
  }

  console.log(`[RAG] Embedding ${toEmbed.length} topics...`);
  try {
    const vectors = await embedTexts(toEmbed.map(e => e.text));
    const now = new Date().toISOString();
    for (let i = 0; i < toEmbed.length; i++) {
      const entry: EmbeddingEntry = {
        path: toEmbed[i].topic.path,
        text: toEmbed[i].text,
        vector: vectors[i],
        at: now,
      };
      existingMap.set(entry.path, entry);
    }
    // Keep only topics that still exist
    const validPaths = new Set(topics.map(t => t.path));
    embeddingsCache = [...existingMap.values()].filter(e => validPaths.has(e.path));
    saveEmbeddings();
    console.log(`[RAG] ${embeddingsCache.length} embeddings saved`);
  } catch (e: any) {
    console.error("[RAG] Embedding failed:", e?.message?.slice(0, 150) || e);
  }
}

function cosineSim(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

async function ragAnalyze(text: string, currentTopic?: string): Promise<{ engine: string; result: any } | null> {
  if (embeddingsCache.length === 0) return null;
  if (!topicsData) rebuild();
  const topics = topicsData!.topics;
  const topicMap = new Map(topics.map(t => [t.path, t]));

  try {
    // Strip lot/street numbers to prevent "lô số 5" from matching "Gen 5"
    const numStripped = text.replace(/lô\s*(?:số\s*)?\d+/gi, "lô").replace(/đường\s*(?:số\s*)?\d+/gi, "đường");
    // Bỏ phần bị phủ định — embedding không hiểu "không phải X"
    const negRag = parseNegation(numStripped);
    const cleanedText = negRag.positive || numStripped;
    const [queryVec] = await embedTexts([cleanedText]);
    if (!queryVec || queryVec.length === 0) return null;

    // Score all topics by cosine similarity
    const scored = embeddingsCache
      .map(e => ({ path: e.path, sim: cosineSim(queryVec, e.vector) }))
      .sort((a, b) => b.sim - a.sim);

    // Context boost: if currentTopic is set, boost same-branch topics
    if (currentTopic) {
      const ctxTopic = topics.find(t => t.name === currentTopic);
      if (ctxTopic) {
        const ctxPrefix = ctxTopic.path.split("/").slice(0, 2).join("/");
        // Check if text explicitly mentions a different brand
        const lower = cleanedText.toLowerCase();
        const ctxBrand = ["cosmo", "fusion", "opus", "signature"].find(b => ctxTopic.name.toLowerCase().includes(b));
        const switchesBrand = ctxBrand && ["cosmo", "fusion", "opus", "signature"].some(b => b !== ctxBrand && lower.includes(b));

        if (!switchesBrand) {
          for (const s of scored) {
            if (s.path.startsWith(ctxPrefix) || ctxPrefix.startsWith(s.path)) {
              s.sim += 0.15;
            }
          }
          scored.sort((a, b) => b.sim - a.sim);
        }
      }
    }

    // Dập topic khớp phần bị phủ định
    if (negRag.negated.length > 0) {
      const negBlob = removeDiacritics(negRag.negated.join(" "));
      for (const s of scored) {
        const name = removeDiacritics((topicMap.get(s.path)?.name || s.path).toLowerCase());
        if (name.split(" - ").some(np => np.length > 2 && ndIncludes(negBlob, np))) s.sim -= 0.4;
      }
      scored.sort((a, b) => b.sim - a.sim);
    }

    const best = scored[0];
    if (!best) return null;

    const bestTopic = topicMap.get(best.path);
    const relatedTopics = scored.slice(1, 4)
      .filter(s => s.sim > 0.3)
      .map(s => topicMap.get(s.path)?.name || s.path);

    return {
      engine: "rag",
      result: {
        topic: bestTopic?.name || best.path,
        summary: bestTopic?.name || best.path,
        keywords: bestTopic?.keywords || [],
        confidence: Math.min(best.sim, 1),
        relatedTopics,
      },
    };
  } catch (e: any) {
    console.error("[RAG] Query failed:", e?.message?.slice(0, 150) || e);
    return null;
  }
}

// ─── Vision ───
function img2b64(p: string) {
  try {
    if (!fs.existsSync(p)) return null;
    if (fs.statSync(p).size > 10_000_000) return null;
    const ext = path.extname(p).toLowerCase();
    const mime: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
    if (!mime[ext]) return null;
    return { data: fs.readFileSync(p).toString("base64"), mime: mime[ext] };
  } catch { return null; }
}

function pickSamples(dir: string, n = 3): string[] {
  const all: string[] = [];
  const walk = (d: string) => {
    try {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isFile() && VISION_EXTS.has(path.extname(e.name).toLowerCase()))
          all.push(path.join(d, e.name));
        else if (e.isDirectory()) walk(path.join(d, e.name));
      }
    } catch {}
  };
  walk(dir);
  if (all.length <= n) return all;
  const step = Math.floor(all.length / n);
  return Array.from({ length: n }, (_, i) => all[Math.min(i * step, all.length - 1)]);
}

const VISION_PROMPT = `Bạn là chuyên gia phân tích hình ảnh bất động sản. Phân tích kỹ hình ảnh và trả về JSON:
{"description":"mô tả chi tiết 2-3 câu tiếng Việt về nội dung hình ảnh","keywords":["10-20 từ khóa tiếng Việt"]}

Từ khóa phải bao gồm:
- Loại không gian (phòng khách, phòng ngủ, bếp, ban công, gara, hồ bơi...)
- Phong cách thiết kế (hiện đại, tối giản, cổ điển, sang trọng...)
- Vật liệu nhìn thấy (gỗ, đá, kính, inox, gạch men...)
- Nội thất / thiết bị (sofa, giường, tủ bếp, bồn tắm...)
- Đặc điểm nổi bật (view sông, tầng cao, ánh sáng tự nhiên...)
- Tên thương hiệu / sản phẩm nếu nhận diện được (Cosmo, Fusion, Opus...)
- Màu sắc chủ đạo
- Bất kỳ text/chữ nào xuất hiện trong ảnh`;

async function visionGemini(paths: string[]): Promise<VisionData | null> {
  try {
    const ai = gemini();
    const parts: any[] = [{ text: VISION_PROMPT }];
    for (const p of paths) {
      const img = img2b64(p);
      if (img) parts.push({ inlineData: { mimeType: img.mime, data: img.data } });
    }
    if (parts.length <= 1) return null;
    const r = await retryGemini(() => ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [{ role: "user", parts }],
      config: { responseMimeType: "application/json", temperature: 0 },
    }));
    const parsed = extractJson(r.text || "");
    if (!parsed) return null;
    return { keywords: parsed.keywords || [], description: parsed.description || "", samples: paths.map(p => path.basename(p)), at: new Date().toISOString() };
  } catch (e: any) { console.warn(`[Vision/Gemini] ${e.message?.slice(0, 120)}`); return null; }
}

async function visionClaude(paths: string[]): Promise<VisionData | null> {
  const c = claude();
  if (!c) return null;
  try {
    const content: any[] = [{ type: "text", text: VISION_PROMPT }];
    for (const p of paths) {
      const img = img2b64(p);
      if (img) content.push({ type: "image", source: { type: "base64", media_type: img.mime, data: img.data } });
    }
    if (content.length <= 1) return null;
    const r = await c.messages.create({ model: CLAUDE_FAST, max_tokens: 1024, messages: [{ role: "user", content }] });
    const tb = r.content.find((b: any) => b.type === "text");
    if (!tb || tb.type !== "text") return null;
    const parsed = extractJson(tb.text);
    if (!parsed) return null;
    return { keywords: parsed.keywords || [], description: parsed.description || "", samples: paths.map(p => path.basename(p)), at: new Date().toISOString() };
  } catch (e: any) { console.warn(`[Vision/Claude] ${e.message?.slice(0, 120)}`); return null; }
}

async function generateDisplayName(topicPath: string, fallbackName: string, description: string): Promise<string | null> {
  const namePrompt = `Chuyển tên folder thành tên tiếng Việt có dấu đúng chính tả.

Tên folder: "${topicPath}"
Tên tự sinh (không dấu): "${fallbackName}"
Mô tả nội dung: "${description}"

Trả về JSON: {"name": "Tên tiếng Việt có dấu"}
Ví dụ: "mau_nha" → "Mẫu nhà", "so_do_phan_lo" → "Sơ đồ phân lô", "noi_that/fusion_gen_5/tang_4_ngu_master" → "Nội thất - Fusion Gen 5 - Tầng 4 - Ngủ Master"
Giữ nguyên tên riêng tiếng Anh (Cosmo, Fusion, Opus, Signature). Dùng " - " ngăn cách các cấp.`;
  // Claude primary
  try {
    const c = claude();
    if (c) {
      const r = await c.messages.create({
        model: CLAUDE_FAST, max_tokens: 256,
        messages: [{ role: "user", content: namePrompt }],
      });
      const b = r.content[0];
      if (b.type === "text") {
        const p = extractJson(b.text);
        if (p?.name) { const cleaned = p.name.replace(/^SSOT\s*-\s*/i, ""); console.log(`[DisplayName] ${topicPath} → ${cleaned}`); return cleaned; }
      }
    }
  } catch (e: any) {
    console.warn(`[DisplayName/Claude] ${e.message?.slice(0, 80)}`);
  }
  // Gemini fallback
  try {
    const ai = gemini();
    const r = await retryGemini(() => ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: namePrompt,
      config: { responseMimeType: "application/json", temperature: 0 },
    }));
    const parsed = extractJson(r.text || "");
    if (parsed?.name) {
      const cleaned = parsed.name.replace(/^SSOT\s*-\s*/i, "");
      console.log(`[DisplayName/Gemini] ${topicPath} → ${cleaned}`);
      return cleaned;
    }
  } catch (e: any) {
    console.warn(`[DisplayName/Gemini fallback] ${e.message?.slice(0, 80)}`);
  }
  return null;
}

async function analyzeFolder(topicPath: string, dir: string): Promise<VisionData | null> {
  const samples = pickSamples(dir, 3);
  if (!samples.length) return null;
  const tc = cache[topicPath] || {};
  // Chỉ dùng lại cache khi phân tích trước đó THÀNH CÔNG — kết quả rỗng (do API lỗi)
  // phải được thử lại, nếu không một lần thất bại sẽ bị cache vĩnh viễn
  const cachedOk = !!tc.vision?.description?.trim() || !!tc.vision?.keywords?.length;
  if (cachedOk && samples.map(s => path.basename(s)).every(n => tc.vision!.samples.includes(n))) return tc.vision!;
  console.log(`[Vision] Analyzing: ${topicPath || "root"} (${samples.length} samples)`);
  const raw = await visionClaude(samples) || await visionGemini(samples);
  // Kết quả rỗng = thất bại → không ghi cache, để lần sau thử lại
  const result = (raw?.description?.trim() || raw?.keywords?.length) ? raw : null;
  if (!raw) console.warn(`[Vision] Không phân tích được: ${topicPath}`);
  else if (!result) console.warn(`[Vision] Kết quả rỗng, sẽ thử lại lần sau: ${topicPath}`);
  if (result) {
    if (!cache[topicPath]) cache[topicPath] = {};
    cache[topicPath].vision = result;
    mergeKeywords(topicPath);
    // Auto-generate displayName if not in NAMES map
    const parts = topicPath.split("/");
    const fallbackName = parts.map(dn).join(" - ");
    const hasUnmapped = parts.some(p => !NAMES[p]);
    if (hasUnmapped && !cache[topicPath].displayName) {
      const generated = await generateDisplayName(topicPath, fallbackName, result.description);
      if (generated) cache[topicPath].displayName = generated;
    }
    saveCache();
  }
  return result;
}

// ─── PDF → Markdown converter ───
async function convertPdfToMd(pdfPath: string): Promise<string | null> {
  const mdPath = pdfPath.replace(/\.pdf$/i, ".md");
  if (fs.existsSync(mdPath)) return null;

  try {
    const buf = fs.readFileSync(pdfPath);
    const data = await pdfParse(buf);
    let text = (data.text || "").trim();

    // If text extraction got very little content, it's likely a scanned PDF → use Claude OCR (Gemini fallback)
    if (text.length < 100) {
      console.log(`[PDF] "${path.basename(pdfPath)}" text quá ít (${text.length} chars), dùng AI OCR...`);
      const ocrPrompt = `Đọc toàn bộ nội dung tài liệu PDF này và chuyển thành Markdown tiếng Việt.
Giữ nguyên cấu trúc: tiêu đề dùng #, danh sách dùng -, bảng dùng | |.
Không bỏ sót thông tin. Nếu có bảng giá, số liệu thì giữ nguyên.`;
      const b64 = buf.toString("base64");
      // Claude primary
      try {
        const c = claude();
        if (c) {
          const r = await c.messages.create({
            model: CLAUDE_SMART, max_tokens: 4096,
            messages: [{ role: "user", content: [
              { type: "text", text: ocrPrompt },
              { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } },
            ] as any }],
          });
          const tb = r.content.find((b: any) => b.type === "text");
          text = (tb && tb.type === "text" ? tb.text : "").trim();
        }
      } catch (e: any) {
        console.warn(`[PDF] Claude OCR failed: ${e.message?.slice(0, 100)}`);
      }
      // Gemini fallback
      if (!text) {
        try {
          const ai = gemini();
          const r = await retryGemini(() => ai.models.generateContent({
            model: "gemini-2.0-flash",
            contents: [{ role: "user", parts: [
              { text: ocrPrompt },
              { inlineData: { mimeType: "application/pdf", data: b64 } },
            ]}],
          }));
          text = (r.text || "").trim();
        } catch (e: any) {
          console.warn(`[PDF] Gemini OCR fallback failed: ${e.message?.slice(0, 100)}`);
        }
      }
      if (!text) { console.warn(`[PDF] AI OCR trả về rỗng cho ${path.basename(pdfPath)}`); return null; }
    }

    const filename = path.basename(pdfPath, ".pdf");
    const title = filename.replace(/[-_]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    const md = `# ${title}\n\n${text}`;
    fs.writeFileSync(mdPath, md, "utf-8");
    console.log(`[PDF] ${path.basename(pdfPath)} → ${path.basename(mdPath)} (${text.length} chars)`);
    return mdPath;
  } catch (e: any) {
    console.error(`[PDF] Convert failed "${path.basename(pdfPath)}": ${e.message?.slice(0, 120)}`);
    return null;
  }
}

async function convertAllPdfs(dir: string): Promise<number> {
  let count = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, e.name);
      if (e.isFile() && e.name.toLowerCase().endsWith(".pdf")) {
        const result = await convertPdfToMd(fp);
        if (result) count++;
      }
      if (e.isDirectory()) count += await convertAllPdfs(fp);
    }
  } catch {}
  return count;
}

// ─── Markdown knowledge reader ───
function scanMarkdownFiles(dir: string, topicPath: string, recurse = true): KnowledgeEntry[] {
  const entries: KnowledgeEntry[] = [];
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && e.name.toLowerCase().endsWith(".md")) {
        const fp = path.join(dir, e.name);
        const content = fs.readFileSync(fp, "utf-8").trim();
        if (!content) continue;
        const titleMatch = content.match(/^#\s+(.+)/m);
        entries.push({
          file: e.name,
          title: titleMatch ? titleMatch[1].trim() : e.name.replace(/\.md$/i, ""),
          content,
          at: new Date().toISOString(),
        });
      }
      if (recurse && e.isDirectory()) {
        entries.push(...scanMarkdownFiles(path.join(dir, e.name), topicPath, true));
      }
    }
  } catch {}
  return entries;
}

function readKnowledge(topicPath: string, dir: string) {
  const entries = scanMarkdownFiles(dir, topicPath, false);
  if (entries.length) {
    if (!cache[topicPath]) cache[topicPath] = {};
    cache[topicPath].knowledge = entries;
    knowledgeBase[topicPath] = entries;
    mergeKeywords(topicPath);
    saveCache();
    saveKnowledgeBase();
    console.log(`[Knowledge] ${topicPath}: ${entries.length} markdown file(s)`);
  }
}

// Merge vision keywords + knowledge content into unified keyword set
function mergeKeywords(topicPath: string) {
  const tc = cache[topicPath];
  if (!tc) return;
  const kws = new Set<string>(tc.vision?.keywords || []);
  // Extract keywords from knowledge titles and first paragraph
  if (tc.knowledge) {
    for (const k of tc.knowledge) {
      kws.add(k.title.toLowerCase());
      // Extract bold terms as keywords
      const bolds = k.content.match(/\*\*([^*]+)\*\*/g);
      if (bolds) bolds.forEach(b => kws.add(b.replace(/\*\*/g, "").toLowerCase()));
    }
  }
  tc.allKeywords = [...kws];
}

// ─── Folder scanner ───
const NAMES: Record<string, string> = {
  an_ninh:"An ninh", canh_quan:"Cảnh quan", chinh_sach:"Chính sách",
  chu_dau_tu:"Chủ đầu tư", gia_ban:"Giá bán", mat_bang:"Mặt bằng",
  ngoai_that:"Ngoại thất", noi_that:"Nội thất", phap_ly:"Pháp lý",
  tien_do:"Tiến độ", tien_ich:"Tiện ích", tong_quan:"Tổng quan",
  vi_tri:"Vị trí",
  camera_giam_sat:"Camera giám sát", khoa_thong_minh:"Khóa thông minh",
  khuon_vien:"Khuôn viên", san_thuong:"Sân thượng", san_vuon:"Sân vườn",
  chiet_khau:"Chiết khấu", ngan_hang:"Ngân hàng", thanh_toan:"Thanh toán",
  nha_dat:"Nhã Đạt",
  cosmo_gen_2:"Cosmo Gen 2", fusion_gen_5:"Fusion Gen 5",
  opus:"Opus", signature_by_codinachs:"Signature by Codinachs",
  mat_tien:"Mặt tiền", phoi_canh:"Phối cảnh",
  bep:"Bếp", gara:"Gara", khac:"Khác",
  phong_khach:"Phòng khách", phong_ngu:"Phòng ngủ", wc:"WC",
  thang_xoan:"Thang xoắn", showroom:"Showroom", "van phong":"Văn phòng",
  tang_1_gara:"Tầng 1 - Gara",
  tang_1_phong_khach:"Tầng 1 - Phòng khách",
  tang_1_gara_phong_khach:"Tầng 1 - Gara & Phòng khách",
  tang_2_lung_phong_ngu_ong_ba:"Tầng 2 lửng - Phòng ngủ ông bà",
  tang_2_lung_van_phong:"Tầng 2 lửng - Văn phòng",
  tang_3_bep_phong_an:"Tầng 3 - Bếp & Phòng ăn",
  tang_4_master_suite:"Tầng 4 - Master Suite",
  tang_4_ngu_master:"Tầng 4 - Master Suite",
  tang_5_phong_ngu_tre_em:"Tầng 5 - Phòng ngủ trẻ em",
  tang_6_ban_cong:"Tầng 6 - Ban công",
  "tang-2":"Tầng 2",
  giay_phep:"Giấy phép", so_hong:"Sổ hồng",
  xay_dung:"Xây dựng",
  cong_vao:"Cổng vào", cong_vien:"Công viên", ho_boi:"Hồ bơi",
  landmark_coffee:"Landmark Coffee",
  "lanscape-khuon-vien-anh-chup":"Khuôn viên (ảnh chụp)",
  san_choi_tre_em:"Sân chơi trẻ em", san_the_thao:"Sân thể thao",
  ban_do:"Bản đồ", duong_di:"Đường đi",
  so_do_phan_lo:"Sơ đồ phân lô", mau_nha:"Mẫu nhà",
};
function dn(f: string): string {
  return NAMES[f] || f.replace(/[_-]/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}
function removeDiacritics(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}
function ndIncludes(haystack: string, needle: string): boolean {
  if (needle.length < 5) return false;
  const idx = haystack.indexOf(needle);
  if (idx === -1) return false;
  const before = idx === 0 || /\s/.test(haystack[idx - 1]);
  const after = idx + needle.length >= haystack.length || /\s/.test(haystack[idx + needle.length]);
  return before && after;
}

function collectImgs(dir: string, base: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const r: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isFile() && IMG_EXTS.has(path.extname(e.name).toLowerCase())) r.push(rel);
    else if (e.isDirectory()) r.push(...collectImgs(path.join(dir, e.name), rel));
  }
  return r;
}

// ─── SSOT Scanner: scan ShowStream folder structure ───
function scanSSOT(): Topic[] {
  if (!SSOT_DIR || !fs.existsSync(SSOT_DIR)) return [];
  const topics: Topic[] = [];

  for (const model of SSOT_MODELS) {
    const msgDir = path.join(SSOT_DIR, model.thread, model.msg);
    if (!fs.existsSync(msgDir)) { console.log(`[SSOT] Missing: ${model.brand} → ${msgDir}`); continue; }

    const extDir = path.join(msgDir, "exterior");
    const intDir = path.join(msgDir, "interior");
    const brand = model.brand;
    const brandId = brand.toLowerCase().replace(/\s+/g, "-");

    // Relative path from SSOT_DIR for image serving
    const relBase = path.join(model.thread, model.msg).replace(/\\/g, "/");

    // 1. Exterior topic (brand-level)
    if (fs.existsSync(extDir)) {
      const imgs = collectImgs(extDir, `${relBase}/exterior`);
      if (imgs.length) {
        topics.push({
          id: `ssot__${brandId}`,
          name: brand,
          path: `ssot/${brandId}`,
          keywords: [brand.toLowerCase(), ...brand.toLowerCase().split(/\s+/), "ngoại thất", "exterior", "mặt tiền"],
          description: `Ngoại thất mẫu nhà ${brand}`,
          caption: "",
          images: imgs,
          knowledge: [],
          hasKnowledge: false,
        });
      }
    }

    // 2. Interior: scan Tầng folders
    if (fs.existsSync(intDir)) {
      const floors = fs.readdirSync(intDir, { withFileTypes: true }).filter(e => e.isDirectory());
      for (const floor of floors) {
        const floorDir = path.join(intDir, floor.name);
        const floorName = floor.name.replace(/\s*=\s*.+$/, "").trim(); // "Tầng 5 = sân thượng" → "Tầng 5"
        const floorId = floorName.toLowerCase().replace(/\s+/g, "-");
        const floorRelBase = `${relBase}/interior/${floor.name}`;

        // Collect ALL images from all rooms in this floor
        const floorImgs = collectImgs(floorDir, floorRelBase);

        // Floor-level topic (gộp tất cả phòng trong tầng)
        if (floorImgs.length) {
          topics.push({
            id: `ssot__${brandId}__${floorId}`,
            name: `${brand} - ${floorName}`,
            path: `ssot/${brandId}/${floorId}`,
            keywords: [brand.toLowerCase(), floorName.toLowerCase(), "nội thất", "interior"],
            description: `Nội thất ${brand} ${floorName}`,
            caption: "",
            images: floorImgs,
            knowledge: [],
            hasKnowledge: false,
          });
        }

        // Room-level topics
        const rooms = fs.readdirSync(floorDir, { withFileTypes: true }).filter(e => e.isDirectory());
        for (const room of rooms) {
          const roomDir = path.join(floorDir, room.name);
          const roomRelBase = `${floorRelBase}/${room.name}`;
          const roomImgs = collectImgs(roomDir, roomRelBase);
          if (!roomImgs.length) continue;

          const roomName = room.name;
          const roomId = roomName.toLowerCase().replace(/\s+/g, "-");
          topics.push({
            id: `ssot__${brandId}__${floorId}__${roomId}`,
            name: `${brand} - ${floorName} - ${roomName}`,
            path: `ssot/${brandId}/${floorId}/${roomId}`,
            keywords: [brand.toLowerCase(), floorName.toLowerCase(), roomName.toLowerCase(), "nội thất"],
            description: `${roomName} ${brand} ${floorName}`,
            caption: "",
            images: roomImgs,
            knowledge: [],
            hasKnowledge: false,
          });
        }
      }
    }

    // 3. Special folders (thang xoắn, terrace) — direct subfolders of msgDir
    const specialDirs = fs.readdirSync(msgDir, { withFileTypes: true })
      .filter(e => e.isDirectory() && e.name !== "interior" && e.name !== "exterior");
    for (const sp of specialDirs) {
      const spImgs = collectImgs(path.join(msgDir, sp.name), `${relBase}/${sp.name}`);
      if (!spImgs.length) continue;
      const spId = sp.name.toLowerCase().replace(/\s+/g, "-");
      topics.push({
        id: `ssot__${brandId}__${spId}`,
        name: `${brand} - ${sp.name}`,
        path: `ssot/${brandId}/${spId}`,
        keywords: [brand.toLowerCase(), sp.name.toLowerCase()],
        description: `${sp.name} ${brand}`,
        caption: "",
        images: spImgs,
        knowledge: [],
        hasKnowledge: false,
      });
    }
  }

  console.log(`[SSOT] ${topics.length} topics, ${topics.reduce((s, t) => s + t.images.length, 0)} images from ShowStream`);
  return topics;
}

function scan(dir: string, parts: string[] = []): Topic[] {
  if (!fs.existsSync(dir)) return [];
  const topics: Topic[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const imgs = entries.filter(e => e.isFile() && IMG_EXTS.has(path.extname(e.name).toLowerCase())).map(e => e.name);
  const mds = entries.filter(e => e.isFile() && e.name.toLowerCase().endsWith(".md")).map(e => e.name);
  const subs = entries.filter(e => e.isDirectory());
  const tp = parts.join("/");

  const mk = (images: string[]): Topic => {
    const tc = cache[tp];
    const kbs = tc?.knowledge || knowledgeBase[tp] || [];
    let caption = "";
    try {
      const cf = path.join(dir, "caption.txt");
      if (fs.existsSync(cf)) caption = fs.readFileSync(cf, "utf-8").trim().slice(0, 80);
    } catch {}
    return {
      id: parts.length ? parts.join("__") : "root",
      name: parts.length ? (cache[tp]?.displayName || parts.map(dn).join(" - ")) : "Tổng quan Ny'ah Phú Định",
      path: tp,
      keywords: (tc?.allKeywords?.length ? tc.allKeywords : tc?.vision?.keywords?.length ? tc.vision.keywords : null) || (parts.length ? parts.map(p => dn(p)).concat(parts.map(p => p.replace(/[_-]/g, " "))) : ["Tổng quan", "tong quan", "dự án", "du an", "Ny'ah", "Phú Định"]).filter(Boolean),
      description: tc?.vision?.description || "",
      caption,
      images,
      knowledge: kbs.map(k => k.title),
      hasKnowledge: kbs.length > 0,
    };
  };

  if (imgs.length > 0 || mds.length > 0) {
    const imgPaths = imgs.map(i => tp ? `${tp}/${i}` : i);
    if (imgs.length === 0 && subs.length > 0) {
      const all = collectImgs(dir, tp);
      topics.push(mk(all));
    } else {
      topics.push(mk(imgPaths));
    }
  } else if (subs.length > 0 && parts.length > 0) {
    const all = collectImgs(dir, tp);
    topics.push(mk(all));
  } else if (parts.length > 0) {
    topics.push(mk([]));
  }
  for (const s of subs) topics.push(...scan(path.join(dir, s.name), [...parts, s.name]));
  return topics;
}

let topicsData: TopicsData | null = null;
function rebuild(): TopicsData {
  knowledgeBase = {};
  const allTopics: Topic[] = [];
  // Read knowledge .md files from SOURCE_DIRS (no image topics)
  for (const dir of SOURCE_DIRS) {
    const oldTopics = scan(dir);
    for (const t of oldTopics) {
      const tDir = path.join(dir, t.path);
      if (fs.existsSync(tDir)) readKnowledge(t.path, tDir);
    }
  }
  // Only SSOT topics for image display
  const ssotTopics = scanSSOT();
  allTopics.push(...ssotTopics);

  const totalImages = allTopics.reduce((s, t) => s + t.images.length, 0);
  const totalKnowledge = Object.values(knowledgeBase).reduce((s, entries) => s + entries.length, 0);
  topicsData = { at: new Date().toISOString(), total: allTopics.length, totalImages, totalKnowledge, topics: allTopics };
  console.log(`[Scan] ${allTopics.length} topics, ${totalImages} images, ${totalKnowledge} knowledge docs`);
  warnDeadTopicRefs();
  saveKnowledgeBase();
  return topicsData;
}

/**
 * Cảnh báo khi code trỏ vào tên chủ đề KHÔNG còn tồn tại.
 *
 * Vì sao cần: ảnh mở đầu từng trỏ vào chủ đề "vi_tri", bị bỏ khi chuyển sang
 * dùng riêng SSOT. Không ai báo lỗi — màn hình chỉ lặng lẽ mở lên trống. Kiểm
 * lại thì thấy 4/5 tên viết cứng trong code đã chết, kéo theo cả mảng logic
 * chấm điểm không bao giờ chạy. Kiểu hỏng này im lặng nên phải chủ động soi.
 */
function warnDeadTopicRefs() {
  if (!topicsData) return;
  const names = topicsData.topics.map(t => t.name);
  const refs: { ten: string; kieu: "exact" | "prefix"; dungO: string }[] = [
    { ten: "Cosmo Gen 2", kieu: "exact", dungO: "ảnh mở đầu trên TV (App.tsx)" },
    { ten: "Vị trí", kieu: "exact", dungO: "heuristicAnalyze — ưu tiên/hạ điểm câu hỏi vị trí" },
    { ten: "Ngoại thất", kieu: "prefix", dungO: "heuristicAnalyze — hạ điểm khi khách hỏi nội thất" },
  ];
  const chet = refs.filter(r =>
    r.kieu === "exact" ? !names.includes(r.ten) : !names.some(n => n.startsWith(r.ten))
  );
  if (!chet.length) return;
  console.warn(`[Kiểm tra] ${chet.length}/${refs.length} chủ đề được code tham chiếu nhưng KHÔNG còn tồn tại — logic liên quan sẽ không bao giờ chạy:`);
  for (const r of chet) {
    console.warn(`   • "${r.ten}" (${r.kieu === "exact" ? "tên chính xác" : "tiền tố"}) — dùng ở: ${r.dungO}`);
  }
}

// ─── Background analysis ───
let analyzing = false;
let progress = { total: 0, done: 0, current: "", phase: "" };

async function analyzeAll() {
  if (analyzing) return;
  analyzing = true;

  // Phase 1: Read all markdown knowledge from SOURCE_DIRS
  progress = { total: 0, done: 0, current: "", phase: "knowledge" };
  for (const dir of SOURCE_DIRS) {
    const oldTopics = scan(dir);
    for (const t of oldTopics) {
      const tDir = path.join(dir, t.path);
      if (fs.existsSync(tDir)) readKnowledge(t.path, tDir);
    }
  }

  // Phase 2: Vision analysis (SSOT topics only)
  const ssotTopics = scanSSOT();
  const todo = ssotTopics.filter(t => {
    const tc = cache[t.path];
    if (!tc?.vision) return true;
    const dir = resolveSSOTDir(t);
    if (!dir) return false;
    const sn = pickSamples(dir, 3).map(s => path.basename(s));
    return !sn.every(n => tc.vision!.samples.includes(n));
  });
  progress = { total: todo.length, done: 0, current: "", phase: "vision" };
  console.log(`[Vision] Analyzing ${todo.length} topics...`);
  for (const t of todo) {
    progress.current = t.name;
    const dir = resolveSSOTDir(t);
    if (dir) await analyzeFolder(t.path, dir);
    progress.done++;
    await new Promise(r => setTimeout(r, 500));
  }

  rebuild();
  analyzing = false;
  progress = { total: 0, done: 0, current: "", phase: "" };
  console.log("[Learn] Done!");
  broadcast({ type: "topics-updated", data: topicsData });
}

// Auto-analyze a single topic (triggered by file watcher)
async function autoAnalyzeTopic(topicPath: string, sourceDir?: string) {
  const dir = path.join(sourceDir || findSourceDir(topicPath) || SOURCE_DIRS[0], topicPath);
  if (!fs.existsSync(dir)) return;

  // Read any .md files
  readKnowledge(topicPath, dir);

  // Vision analyze images
  delete cache[topicPath]?.vision;
  await analyzeFolder(topicPath, dir);

  rebuild();
  broadcast({ type: "topics-updated", data: topicsData });
  console.log(`[Auto] Analyzed: ${topicPath}`);
}

// ─── Conversation analysis ───
function buildPrompt(text: string, topics: Topic[], currentTopic?: string): string {
  const list = topics.map((t, i) => {
    const kw = t.keywords.slice(0, 15).join(", ");
    const kb = t.hasKnowledge ? ` [KB: ${t.knowledge.join(", ")}]` : "";
    return `${i + 1}. "${t.name}" [${kw}]${kb}`;
  }).join("\n");

  const ctx = currentTopic ? `\nChủ đề ĐANG hiển thị: "${currentTopic}"
- Nếu người nói đề cập chi tiết (bếp, phòng ngủ, phòng khách, gara...) mà KHÔNG nói rõ mẫu nhà khác → ưu tiên chủ đề con/cùng nhánh với chủ đề đang hiển thị.
- Ví dụ: đang xem "Cosmo Gen 2", nói "bếp" → chọn "Nội thất - Cosmo Gen 2 - Bếp" hoặc "Nội thất - Cosmo Gen 2 - Tầng 3 - Bếp & Phòng ăn".
- Chỉ chuyển sang nhánh khác nếu người nói NÓI RÕ tên mẫu nhà mới hoặc chủ đề hoàn toàn khác.` : "";

  return `Bạn là AI phân tích hội thoại bất động sản tiếng Việt.
Lưu ý: hội thoại có thể xen lẫn tiếng Anh (tên sản phẩm: Cosmo, Fusion, Opus, Signature...).

Nhiệm vụ: xác định chủ đề CHÍNH đang được thảo luận.
- Ưu tiên nội dung MỚI NHẤT (cuối đoạn).
- So khớp từ khóa đã học từ hình ảnh và kiến thức.
- Nếu nhắc tên dòng sản phẩm (Cosmo Gen 2, Fusion Gen 5, Opus, Signature), ưu tiên chủ đề chứa tên đó.
- Nếu nhắc phòng cụ thể (phòng khách, bếp, phòng ngủ...) + dòng sản phẩm → chọn chủ đề chi tiết nhất.
${ctx}

Chủ đề có sẵn:
${list}

Hội thoại gần đây: "${text}"

Trả về JSON duy nhất:
{"topic":"tên chủ đề chính xác từ danh sách","summary":"tóm tắt nội dung 1-2 câu","keywords":["5-8 từ khóa nhận diện được"],"confidence":0.0-1.0,"relatedTopics":["tên chủ đề liên quan nếu có"]}`;
}

const ROOM_SYNONYMS: [string[], string][] = [
  // Nội thất - phòng
  [["nhà bếp", "phòng bếp", "nấu ăn", "nấu nướng", "bếp núc", "tủ lạnh", "lò vi sóng", "máy rửa chén", "máy rửa bát", "bếp gas", "bếp từ", "bếp điện", "máy hút mùi", "lò nướng", "máy xay", "nồi cơm", "nồi chiên", "nồi chiên không dầu", "bồn rửa", "chậu rửa", "kệ bếp", "tủ bếp", "bàn bếp", "quầy bar", "quầy bếp", "máy lọc nước", "máy pha cà phê", "máy pha cafe", "ấm đun nước", "bình nước nóng", "máy nướng bánh", "máy sấy bát", "kệ chén", "giá chén", "máy hấp", "nồi hấp", "chảo", "xoong", "nồi"], "bếp"],
  [["phòng khách", "tiếp khách", "sinh hoạt chung", "phòng sinh hoạt"], "phòng khách"],
  [["phòng ngủ chính", "phòng ngủ master", "phòng vợ chồng", "phòng ngủ lớn", "phòng master"], "master suite"],
  [["phòng ngủ con", "phòng trẻ em", "phòng bé", "phòng con", "phòng ngủ bé"], "phòng ngủ trẻ em"],
  [["phòng ông bà", "phòng ba mẹ", "phòng ngủ ông bà", "phòng người lớn tuổi"], "phòng ngủ ông bà"],
  [["nhà vệ sinh", "toilet", "phòng tắm", "phòng vệ sinh", "toa lét", "toa let"], "wc"],
  [["sân thượng", "tầng thượng", "ban công trên", "tầng mái"], "ban công"],
  [["phòng làm việc", "office", "văn phòng làm việc", "phòng văn phòng"], "văn phòng"],
  [["cầu thang", "thang bộ", "cầu thang bộ"], "thang xoắn"],
  [["để xe", "đậu xe", "chỗ đậu xe", "ga ra", "nhà xe"], "gara"],
  [["phòng ăn", "chỗ ăn", "khu ăn uống", "bàn ăn"], "phòng ăn"],
  // Tiện ích
  [["sân thể dục", "sân tập thể dục", "khu thể thao", "khu thể dục", "sân tập", "thể dục thể thao", "gym", "tập gym"], "sân thể thao"],
  [["công viên cây xanh", "vườn cây", "khu cây xanh", "mảng xanh", "khu vườn"], "công viên"],
  [["sân chơi", "khu vui chơi", "khu chơi", "chỗ chơi", "sân chơi bé", "khu trẻ em"], "sân chơi trẻ em"],
  [["cổng chính", "cổng dự án", "lối vào", "cổng ra vào", "cổng vào"], "cổng vào"],
  [["quán cà phê", "quán cafe", "coffee shop", "cà phê", "cafe", "coffee"], "landmark coffee"],
  // Ngoại thất
  [["mặt trước", "mặt tiền nhà", "mặt đứng", "facade"], "mặt tiện"],
  [["phối cảnh tổng thể", "nhìn tổng quan", "toàn cảnh", "tổng thể"], "phối cảnh"],
  // Chính sách
  [["trả góp", "ngân hàng hỗ trợ", "vay ngân hàng", "vay mua nhà"], "ngân hàng"],
  [["giảm giá", "ưu đãi", "khuyến mãi", "chiết khấu đặc biệt"], "chiết khấu"],
  [["hình thức thanh toán", "trả tiền", "đóng tiền", "phương thức thanh toán"], "thanh toán"],
  // An ninh
  [["camera an ninh", "hệ thống camera", "giám sát an ninh", "camera quan sát"], "camera giám sát"],
  [["khóa vân tay", "khóa điện tử", "smart lock", "khóa cửa thông minh"], "khóa thông minh"],
  // Pháp lý
  [["giấy tờ pháp lý", "pháp lý dự án", "giấy phép xây dựng", "giấy phép"], "pháp lý"],
  [["sổ đỏ", "sổ hồng riêng", "giấy chủ quyền"], "sổ hồng"],
  // Khác
  [["bảng giá", "giá bán", "giá nhà", "giá cả", "báo giá", "bao nhiêu tiền", "bán thế nào", "bán bao nhiêu", "mua bao nhiêu", "thanh toán", "trả góp", "giá từng", "giá mỗi", "tầm giá", "khoảng giá", "mức giá", "chi phí", "tổng giá", "giá gốc"], "giá bán"],
  [["vị trí dự án", "ở đâu", "địa chỉ", "nằm ở đâu", "chỗ nào"], "vị trí"],
  [["mặt bằng", "phân lô", "sơ đồ lô", "bản đồ phân lô", "diện tích lô", "diện tích từng lô", "diện tích", "lô số", "lô nào", "bao nhiêu m2", "mét vuông", "rổ hàng", "bao nhiêu lô", "mấy lô", "lô đất", "50 lô"], "sơ đồ phân lô"],
  [["tiến độ xây", "tiến độ thi công", "xây đến đâu", "xây dựng đến đâu"], "tiến độ"],
  [["cảnh quan dự án", "thiết kế cảnh quan", "cây xanh dự án"], "cảnh quan"],
  [["mẫu nhà", "kiểu nhà", "loại nhà", "dòng sản phẩm", "sản phẩm", "xem nhà", "căn nhà", "ngôi nhà", "mấy nhà", "mấy mẫu", "mấy căn"], "mẫu nhà"],
];

function expandWithSynonyms(text: string): string {
  let expanded = text;
  for (const [synonyms, canonical] of ROOM_SYNONYMS) {
    for (const syn of synonyms) {
      if (text.includes(syn)) {
        expanded += " " + canonical;
        break;
      }
    }
  }
  return expanded;
}

// ── [NEGATION] Tách phần bị phủ định khỏi phần khách thực sự muốn xem ──
// "không phải cosmo mà fusion" → positive="mà fusion", negated=["cosmo"]
// Lưu ý: "có bếp không?" — "không" cuối câu là từ hỏi, KHÔNG phải phủ định,
// nên mọi cue đều bắt buộc có từ đi sau (phải/muốn/cần/...).
const NEG_CUE = /(?:không\s*(?:phải|muốn|thích|cần|xem|quan\s*tâm|có)|đừng|chưa\s*muốn|bỏ\s*qua|thôi\s*(?:không|đừng)|khỏi\s*(?:cần|xem))\s+/gi;
// Lưu ý: KHÔNG dùng \b với từ tiếng Việt có dấu — JS coi ký tự có dấu là non-word
// nên \bmà\b không khớp. Dùng (?:^|\s) ... (?=\s|$) thay thế.
const CLAUSE_BREAK = /(?:^|\s)(?:mà|chứ|nhưng|còn|thì|thay\s*vào\s*đó|đổi\s*sang)(?=\s|$)|[,.;?!]/i;
// Đại từ chỉ định — dùng để biết khách đang nhắc tới thứ vừa xem.
// Cũng KHÔNG dùng \b: "đó"/"nó"/"thế" kết thúc bằng nguyên âm có dấu, "đấy"/"ấy"
// bắt đầu bằng ký tự có dấu → \b không khớp và tính năng hiểu ngữ cảnh câm lặng hỏng.
const PRONOUN_REF = /(?:^|\s)(?:này|đó|nó|đấy|ấy|kia|vậy|thế)(?=\s|$|[,.?!])/i;
// Bản có nhóm bắt để thay thế mà vẫn giữ nguyên khoảng trắng phía trước
const PRONOUN_SUBST = /(^|\s)(?:này|đó|nó|đấy|ấy)(?=\s|$|[,.?!])/i;
// Động từ ra lệnh hiển thị — có nó nghĩa là khách muốn XEM (heuristic lo được,
// không cần gọi AI); không có nó mà vẫn nhắc tới dự án thì là HỎI thông tin.
const DISPLAY_VERB = /(?:^|\s)(?:xem|coi|chiếu|mở|hiện|show|quay\s*lại|trở\s*lại|chuyển\s*(?:sang|qua))(?=\s|$)/i;
// Động từ ra lệnh xem → kết thúc phạm vi phủ định, TRỪ khi nó dính ngay sau cue
// ("không muốn xem bếp" → "xem bếp" vẫn bị phủ định)
const INTENT_BREAK = /(?:^|\s)(?:cho\s*(?:tôi|em|anh|chị)?\s*xem|xem|chiếu|hiện|mở|chuyển\s*sang|qua)(?=\s|$)/i;
const NEG_SCOPE_MAX_WORDS = 4;

function parseNegation(text: string): { positive: string; negated: string[] } {
  const negated: string[] = [];
  const spans: [number, number][] = [];
  NEG_CUE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NEG_CUE.exec(text)) !== null) {
    const cueEnd = m.index + m[0].length;
    const rest = text.slice(cueEnd);
    let end = rest.length;
    const cb = rest.search(CLAUSE_BREAK);
    if (cb >= 0) end = Math.min(end, cb);
    const ib = rest.search(INTENT_BREAK);
    if (ib > 0) end = Math.min(end, ib);
    let scope = rest.slice(0, end);
    const words = scope.trim().split(/\s+/).filter(Boolean);
    if (words.length > NEG_SCOPE_MAX_WORDS) scope = words.slice(0, NEG_SCOPE_MAX_WORDS).join(" ");
    const trimmed = scope.trim();
    if (trimmed) negated.push(trimmed.toLowerCase());
    spans.push([m.index, cueEnd + scope.length]);
    NEG_CUE.lastIndex = cueEnd + scope.length;
  }
  if (spans.length === 0) return { positive: text, negated: [] };
  let positive = "";
  let cursor = 0;
  for (const [s, e] of spans) {
    positive += text.slice(cursor, s) + " ";
    cursor = e;
  }
  positive += text.slice(cursor);
  return { positive: positive.replace(/\s+/g, " ").trim(), negated };
}
// ── [END NEGATION] ──

function heuristicAnalyze(text: string, currentTopic?: string): { engine: string; result: any; mentionsOffTopic?: boolean; hasProjectWord?: boolean; scored?: any[] } {
  if (!topicsData) rebuild();
  const topics = topicsData!.topics;
  // Strip lot numbers to prevent "lô số 5" from matching "Gen 5" / "Tầng 5"
  const rawCleaned = text.replace(/lô\s*(?:số\s*)?\d+/gi, "lô").replace(/đường\s*(?:số\s*)?\d+/gi, "đường");
  // Bỏ phần bị phủ định ("không phải cosmo") khỏi text dùng để match
  const neg = parseNegation(rawCleaned);
  const cleaned = neg.positive || rawCleaned;
  const negatedTerms = neg.negated;
  const lower = expandWithSynonyms(cleaned.toLowerCase().normalize("NFC"));

  // Extract the "branch" from currentTopic for context-aware matching
  // e.g. "Nội thất - Cosmo Gen 2 - Bếp" → branch prefix = "nội thất - cosmo gen 2"
  let ctxBranch = "";
  let ctxBrand = "";
  let ctxBrandFull = ""; // e.g. "cosmo gen 2", "fusion gen 5"
  if (currentTopic) {
    const parts = currentTopic.split(" - ").map(p => p.trim().toLowerCase());
    ctxBranch = parts.slice(0, Math.min(parts.length, 2)).join(" - ");
    for (const brand of ["cosmo", "fusion", "opus", "signature"]) {
      if (currentTopic.toLowerCase().includes(brand)) {
        ctxBrand = brand;
        const genMatch = currentTopic.toLowerCase().match(new RegExp(`${brand}\\s+gen\\s+\\d+`));
        ctxBrandFull = genMatch ? genMatch[0] : brand;
        break;
      }
    }
  }

  // Check if the NEW text (last part) explicitly mentions a different brand
  const recentWords = cleaned.split(/\s+/).slice(-30).join(" ").toLowerCase();
  let explicitBrandSwitch = false;
  if (ctxBrand) {
    for (const brand of ["cosmo", "fusion", "opus", "signature"]) {
      if (brand !== ctxBrand && recentWords.includes(brand)) {
        explicitBrandSwitch = true;
        break;
      }
    }
  }

  // ── [OUT-OF-SCOPE] Phát hiện câu hỏi ngoài phạm vi dự án ──
  // Để tắt: xóa toàn bộ block này và điều kiện !mentionsOffTopic bên dưới
  const OFF_TOPIC_WORDS = [
    "bitcoin", "crypto", "tiền ảo", "tiền điện tử", "ethereum", "coin",
    "bóng đá", "world cup", "ngoại hạng", "champions league", "sea games",
    "thời tiết", "trời mưa", "trời nắng", "nhiệt độ", "dự báo",
    "phim", "netflix", "youtube", "tiktok", "facebook", "instagram",
    "game", "liên quân", "pubg", "free fire",
    "ăn phở", "ăn cơm", "nhà hàng", "quán ăn", "đồ ăn", "món ăn",
    "bệnh viện", "bác sĩ", "thuốc", "covid", "sức khỏe",
    "chứng khoán", "cổ phiếu", "forex", "vàng sjc",
    "xe máy", "ô tô", "toyota", "honda", "vinfast",
    "du lịch", "khách sạn", "resort", "vé máy bay",
    "tuyển dụng", "xin việc", "lương", "công việc",
  ];
  const PRICE_WORDS = ["giá", "bao nhiêu", "giá bán", "giá bao", "bảng giá", "chi phí"];
  const PROJECT_WORDS = [
    "dự án", "ny'ah", "nyah", "phú định", "cosmo", "fusion", "opus", "signature",
    "mẫu nhà", "căn nhà", "căn hộ", "nhà phố", "nhà mẫu", "mẫu",
    "nội thất", "ngoại thất", "tiện ích", "pháp lý", "tiến độ",
    "phòng ngủ", "phòng khách", "bếp", "ban công", "sân thượng",
    "chủ đầu tư", "nhã đạt", "sổ hồng", "giấy phép",
    "căn", "lô", "thửa", "diện tích", "m2",
  ];
  const hasOffTopic = OFF_TOPIC_WORDS.some(w => lower.includes(w));
  const hasProjectWord = PROJECT_WORDS.some(w => lower.includes(w));
  const hasPriceWord = PRICE_WORDS.some(w => lower.includes(w));
  // Chatbot chuyên dự án → câu hỏi giá luôn thuộc phạm vi
  const mentionsOffTopic = hasOffTopic && !hasProjectWord && !hasPriceWord;
  // ── [END OUT-OF-SCOPE] ──

  // Intent detection: check if text matches any intent phrases
  const intentBoosts = new Map<string, { boost: number; exact?: boolean }>();
  if (!mentionsOffTopic) {
    for (const intent of INTENT_MAP) {
      for (const phrase of intent.phrases) {
        if (lower.includes(phrase)) {
          const current = intentBoosts.get(intent.topicPrefix);
          if (!current || intent.boost > current.boost) {
            intentBoosts.set(intent.topicPrefix, { boost: intent.boost, exact: intent.exact });
          }
          break;
        }
      }
    }
  }

  const BRANDS = ["cosmo", "fusion", "opus", "signature"];
  const lowerNd = removeDiacritics(lower);
  const scored: { name: string; score: number; depth: number; ratio: number; hasImages?: boolean }[] = [];
  for (const t of topics) {
    let sc = 0;
    for (const kw of t.keywords) {
      const kwLower = kw.toLowerCase().normalize("NFC");
      if (BRANDS.some(b => kwLower === b)) continue;
      if (lower.includes(kwLower) || ndIncludes(lowerNd, removeDiacritics(kwLower))) sc += 2;
    }
    const nameParts = t.name.split(" - ").map(p => p.trim().toLowerCase().normalize("NFC"));
    let namePartsMatched = 0;
    for (const np of nameParts) {
      const npNd = removeDiacritics(np);
      const exactMatch = lower.includes(np);
      const ndMatch = !exactMatch && ndIncludes(lowerNd, npNd);
      if (exactMatch || ndMatch) {
        sc += exactMatch ? 5 : 2; namePartsMatched++;
      } else {
        const words = np.split(/\s+/).filter(w => w.length > 1 || /\d/.test(w));
        const wordMatch = (w: string) => {
          if (w.length <= 3) {
            // Short words: require word boundary to prevent "an" matching inside "anh"/"quang"
            const idx = lower.indexOf(w);
            if (idx === -1) return false;
            const before = idx === 0 || /\s/.test(lower[idx - 1]);
            const after = idx + w.length >= lower.length || /\s/.test(lower[idx + w.length]);
            return before && after;
          }
          if (lower.includes(w)) return true;
          return ndIncludes(lowerNd, removeDiacritics(w));
        };
        const matchedWords = words.filter(wordMatch);
        const firstWordMatch = words.length > 0 && wordMatch(words[0]);
        const isCompound = np.includes("&") || np.includes(",");
        const minRatio = words.length <= 2 ? 1.0 : 0.6;
        // If name part has a number (tầng 1, tầng 2...), the number MUST match
        const hasDigit = words.some(w => /^\d+$/.test(w));
        const digitMatched = !hasDigit || words.filter(w => /^\d+$/.test(w)).every(wordMatch);
        const effectiveFirstWord = firstWordMatch && digitMatched;
        if (matchedWords.length > 0 && digitMatched && (matchedWords.length >= words.length * minRatio || effectiveFirstWord)) {
          if (isCompound && firstWordMatch) {
            sc += 3;
            namePartsMatched += 0.8;
          } else {
            sc += Math.round(3 * matchedWords.length / words.length);
            if (matchedWords.length === words.length) namePartsMatched++;
            else namePartsMatched += 0.5;
          }
        }
      }
    }
    const matchRatio = nameParts.length > 0 ? namePartsMatched / nameParts.length : 0;
    const leafPart = nameParts[nameParts.length - 1];
    const leafWords = leafPart.split(/\s+/).filter(w => w.length > 1 && w !== "&" && w !== ",");
    const leafMatched = lower.includes(leafPart) || ndIncludes(lowerNd, removeDiacritics(leafPart))
      || (leafWords.length > 0 && leafWords.some(w => lower.includes(w) || ndIncludes(lowerNd, removeDiacritics(w))));
    if (leafMatched && nameParts.length >= 3) {
      sc += 5;
    }
    const tNameLower = t.name.toLowerCase();
    let textMentionsBrand = false;
    let topicHasBrand = false;
    for (const brand of BRANDS) {
      if (lower.includes(brand)) textMentionsBrand = true;
      if (lower.includes(brand) && tNameLower.includes(brand)) { sc += 4; topicHasBrand = true; }
    }
    const depth = t.path.split("/").length;
    if (matchRatio >= 0.6) sc += Math.round(matchRatio * depth * 3);

    // Context-aware boost: apply BEFORE penalties so context doesn't get zeroed out
    if (ctxBranch && !explicitBrandSwitch && namePartsMatched > 0) {
      // Same branch (parent/sibling/child)
      if (tNameLower.startsWith(ctxBranch) || ctxBranch.startsWith(tNameLower.split(" - ").slice(0, 2).join(" - "))) {
        sc += 10;
      }
      // Same brand+gen across categories (nội thất → ngoại thất, etc.)
      else if (ctxBrandFull && tNameLower.includes(ctxBrandFull) && !textMentionsBrand) {
        sc += 14;
      }
      // Same brand but different gen — smaller boost
      else if (ctxBrand && tNameLower.includes(ctxBrand) && !textMentionsBrand) {
        sc += 4;
      }
    }
    // Penalize parent topics when context has a brand — prefer brand-specific child
    // e.g. ctx="Fusion", text="nội thất" → penalize parent "Nội thất", keep "Nội thất - Fusion Gen 5"
    if (ctxBrand && !explicitBrandSwitch && !textMentionsBrand && !tNameLower.includes(ctxBrand)) {
      const isParentOfBrandChild = nameParts.length === 1 && topics.some(other =>
        other.name.toLowerCase().includes(ctxBrand) && other.name.toLowerCase().startsWith(tNameLower)
      );
      if (isParentOfBrandChild) {
        sc = Math.max(1, Math.floor(sc * 0.4));
      }
    }
    // Penalize other brands when context has a brand and user didn't explicitly switch
    if (ctxBrand && !explicitBrandSwitch && !textMentionsBrand) {
      const otherBrand = BRANDS.find(b => b !== ctxBrand && tNameLower.includes(b));
      if (otherBrand) {
        sc = Math.max(1, Math.floor(sc * 0.3));
      }
      // Same brand but different generation (e.g. ctx="fusion gen 5", topic="fusion gen 4")
      if (!otherBrand && ctxBrandFull.includes("gen") && tNameLower.includes(ctxBrand)) {
        const topicGenMatch = tNameLower.match(new RegExp(`${ctxBrand}\\s+gen\\s+\\d+`));
        if (topicGenMatch && topicGenMatch[0] !== ctxBrandFull) {
          sc = Math.max(1, Math.floor(sc * 0.25));
        }
      }
    }

    // Low-ratio penalty: only for topics without context boost
    if (nameParts.length > 1 && namePartsMatched > 0 && matchRatio < 0.5 && !leafMatched) {
      const hasCtxBoost = ctxBranch && !explicitBrandSwitch && (tNameLower.startsWith(ctxBranch) || (ctxBrand && tNameLower.includes(ctxBrand)));
      if (!hasCtxBoost) {
        sc = Math.floor(sc * 0.5);
      }
    }
    // Penalize generic topics when text mentions a brand but topic doesn't contain it
    if (textMentionsBrand && !topicHasBrand && sc > 0) {
      sc = Math.max(1, Math.floor(sc * 0.15));
    }
    // Boost brand-matching topics when brand is explicitly mentioned
    if (textMentionsBrand && topicHasBrand) {
      sc += 6;
    }
    // ── [NEGATION] Dập topic mà khách vừa nói là KHÔNG muốn xem ──
    if (negatedTerms.length > 0 && sc > 0) {
      const negBlob = negatedTerms.join(" ");
      const negBlobNd = removeDiacritics(negBlob);
      const hitNegated = nameParts.some(np => {
        if (negBlob.includes(np) || ndIncludes(negBlobNd, removeDiacritics(np))) return true;
        const npWords = np.split(/\s+/).filter(w => w.length > 2);
        return npWords.length > 0 && npWords.every(w => negBlob.includes(w) || ndIncludes(negBlobNd, removeDiacritics(w)));
      });
      if (hitNegated) sc = Math.max(0, Math.floor(sc * 0.1));
    }

    // Intent-based boost: if text matches intent phrases, boost matching topics
    for (const [prefix, { boost, exact }] of intentBoosts) {
      if (exact ? t.path === prefix : (t.path.startsWith(prefix + "/") || t.path === prefix)) {
        sc += boost;
      }
    }

    if (sc > 0) scored.push({ name: t.name, score: sc, depth, ratio: matchRatio, hasImages: t.images.length > 0 });
  }

  // When text doesn't mention a specific room/floor, penalize deep subfolders
  // so parent topics win (e.g. "nội thất Cosmo" → Cosmo Gen 2, not Cosmo Gen 2 - WC)
  const ROOM_WORDS = ["bếp", "phòng ngủ", "phòng khách", "wc", "toilet", "nhà vệ sinh", "ban công", "gara", "garage", "sân thượng", "phòng ăn", "phòng tắm", "tầng", "lửng", "master", "trẻ em", "sân thể thao", "sân thể dục", "sân tập", "công viên", "sân chơi", "cổng vào", "coffee", "cà phê", "cafe", "văn phòng", "thang xoắn", "mặt tiền", "phối cảnh", "showroom", "camera", "khóa", "sổ hồng", "giấy phép", "tủ lạnh", "lò vi sóng", "máy rửa chén", "bếp gas", "bếp từ", "máy hút mùi", "lò nướng", "tủ bếp"];
  const mentionsRoom = ROOM_WORDS.some(w => lower.includes(w));
  if (!mentionsRoom) {
    for (const s of scored) {
      if (s.depth > 2) {
        s.score = Math.max(1, Math.floor(s.score * 0.5));
      }
    }
  }

  // ── Vị trí penalty: penalize when user asks about a specific topic, not project location ──
  const INTERIOR_WORDS = [
    // Thiết bị bếp
    "tủ lạnh", "tủ bếp", "bếp gas", "bếp từ", "bếp điện", "lò vi sóng", "lò nướng",
    "máy hút mùi", "máy rửa chén", "máy rửa bát", "máy xay", "máy lọc nước",
    "máy pha cà phê", "máy pha cafe", "máy nướng bánh", "máy sấy bát", "máy hấp",
    "nồi cơm", "nồi chiên", "nồi chiên không dầu", "nồi hấp", "chảo", "xoong", "nồi",
    "bồn rửa", "chậu rửa", "kệ bếp", "kệ chén", "giá chén", "bàn bếp", "quầy bar", "quầy bếp",
    "ấm đun nước", "bình nước nóng", "bếp", "nhà bếp", "nấu ăn", "nấu nướng", "bếp núc",
    // Nội thất khác
    "bàn ăn", "ghế", "sofa", "giường", "tủ quần áo", "kệ", "đèn", "quạt",
    "máy giặt", "máy lạnh", "điều hòa", "bồn tắm", "lavabo",
    "nội thất", "thiết bị", "đồ dùng",
    // Phòng & cấu trúc
    "phòng ngủ", "phòng khách", "phòng tắm", "ban công", "wc", "toilet", "cầu thang",
    // Bổ sung: vật dụng & cấu trúc nhà
    "vòi sen", "bồn cầu", "máy nước nóng", "bình nóng lạnh", "máy sấy tóc",
    "rèm cửa", "rèm", "màn cửa", "sàn gỗ", "sàn nhà", "gạch lát", "trần nhà",
    "cửa kính", "cửa sổ", "cửa chính", "lan can", "tay vịn", "hành lang",
    "gương", "thảm", "ổ cắm", "công tắc", "ổ điện",
    "tivi", "tủ giày", "kệ sách", "kệ trang trí", "đèn chùm", "đèn led",
  ];
  const AMENITY_WORDS = [
    "hồ bơi", "bể bơi", "sân thể thao", "sân bóng", "cầu lông", "bóng rổ",
    "sân chơi", "khu vui chơi", "cổng vào", "cổng chính", "lối vào",
    "công viên", "sân chơi trẻ em", "phòng gym", "gym",
    "quán cà phê", "quán cafe", "coffee", "landmark",
    "camera giám sát", "khóa thông minh", "an ninh",
  ];
  const EXTERIOR_WORDS = [
    "mặt tiền", "phối cảnh", "kiến trúc", "ngoại thất", "mái nhà",
    "sân vườn", "hàng rào", "tường rào", "facade",
  ];
  const PROXIMITY_WORDS = ["gần", "xung quanh", "khoảng cách", "bao xa", "cách bao", "xa không", "gần không", "gần đây", "ngoại khu", "liên kết vùng", "kết nối"];

  const mentionsInterior = INTERIOR_WORDS.some(w => lower.includes(w));
  const mentionsProximity = PROXIMITY_WORDS.some(w => lower.includes(w));
  const mentionsAmenity = !mentionsProximity && AMENITY_WORDS.some(w => lower.includes(w));
  const mentionsExterior = !mentionsProximity && EXTERIOR_WORDS.some(w => lower.includes(w));

  const penalizeViTri = () => { for (const s of scored) if (s.name === "Vị trí") s.score = Math.max(1, Math.floor(s.score * 0.1)); };

  if (mentionsInterior) {
    penalizeViTri();
    for (const s of scored) if (s.name.startsWith("Ngoại thất")) s.score = Math.max(1, Math.floor(s.score * 0.2));
  } else if (mentionsAmenity || mentionsExterior) {
    penalizeViTri();
  } else {
    const STRONG_LOCATION = ["quận", "đường", "bản đồ", "ban do", "địa chỉ", "dia chi", "ở đâu", "o dau", "nằm ở", "phường", "khu vực", "gần đây", "xung quanh", "phú định", "quận 8", "quận 7", "bệnh viện", "benh vien", "chợ", "trường học", "truong hoc", "siêu thị", "sieu thi", "gần không", "gan khong", "khoảng cách", "khoang cach", "xa không", "xa khong", "bao xa", "công viên", "cong vien", "nhà thờ", "nha tho", "ngân hàng", "ngan hang", "trạm xe buýt", "bến xe", "sân bay", "tiện ích"];
    const WEAK_LOCATION = ["dự án", "du an", "hướng", "gần"];
    const hasStrongLocation = STRONG_LOCATION.some(w => lower.includes(w));
    const hasWeakLocation = WEAK_LOCATION.some(w => lower.includes(w));
    const viTriTopic = scored.find(s => s.name === "Vị trí");
    const bestNonViTri = scored.filter(s => s.name !== "Vị trí").sort((a, b) => b.score - a.score)[0];
    if (hasStrongLocation) {
      // Strong location words → keep Vị trí score
    } else if (hasWeakLocation && (!bestNonViTri || (viTriTopic && viTriTopic.score > bestNonViTri.score))) {
      // Weak location word + Vị trí already winning → keep it
    } else {
      penalizeViTri();
    }
  }

  scored.sort((a, b) => b.score - a.score || (b.hasImages ? 1 : 0) - (a.hasImages ? 1 : 0) || b.ratio - a.ratio || a.depth - b.depth);

  const best = scored[0]?.name || "Chủ đề khác";
  const bestScore = scored[0]?.score || 0;
  const related = scored.slice(1, 4).map(s => s.name);
  return { engine: "heuristic", scored, mentionsOffTopic, hasProjectWord, result: { topic: best, summary: best, keywords: [], confidence: Math.min(bestScore / 15, 1), relatedTopics: related } };
}

async function aiAnalyze(text: string, currentTopic?: string): Promise<{ engine: string; result: any } | null> {
  if (!topicsData) rebuild();
  const topics = topicsData!.topics;
  // Claude primary
  try {
    const c = claude();
    if (c) {
      const r = await c.messages.create({
        model: CLAUDE_FAST, max_tokens: 512,
        messages: [{ role: "user", content: buildPrompt(text, topics, currentTopic) }],
      });
      const b = r.content[0];
      if (b.type === "text") {
        const p = extractJson(b.text);
        if (p) return { engine: "claude", result: p };
      }
    }
  } catch (e: any) { console.error("[Claude]", e?.status || e?.code || "", e?.message?.slice(0, 150) || e); }
  // Gemini fallback
  try {
    const ai = gemini();
    const r = await retryGemini(() => ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: buildPrompt(text, topics, currentTopic),
      config: { responseMimeType: "application/json", temperature: 0 },
    }));
    const p = extractJson(r.text || "");
    if (p) return { engine: "gemini", result: p };
  } catch (e: any) { console.error("[Gemini fallback]", e?.message?.slice(0, 150) || e); }
  return null;
}

async function aiJudge(
  text: string,
  heuristicTopic: string,
  ragTopic: string,
  currentTopic?: string,
): Promise<{ engine: string; result: any } | null> {
  if (!topicsData) rebuild();
  const topics = topicsData!.topics;
  const ctx = currentTopic ? `\nChủ đề đang hiển thị: "${currentTopic}".` : "";
  const bothSame = heuristicTopic === ragTopic;
  const candidateInfo = bothSame
    ? `Hai hệ thống gợi ý: "${heuristicTopic}" — nhưng ĐỪNG tin mù quáng, hãy tự đánh giá lại.`
    : `Hai hệ thống đưa ra kết quả khác nhau:\n- Hệ thống A (keyword): "${heuristicTopic}"\n- Hệ thống B (semantic): "${ragTopic}"`;

  const prompt = `Bạn là AI phân tích ý định khách hàng bất động sản.

Khách hàng vừa nói: "${text}"
${ctx}

${candidateInfo}

Danh sách chủ đề hợp lệ:
${topics.map((t, i) => `${i + 1}. "${t.name}"`).join("\n")}

Nhiệm vụ: Xác định chủ đề PHÙ HỢP NHẤT với ý định thực sự của khách.
Quy tắc:
- Nếu khách nói "nội thất" → chọn chủ đề thuộc nhóm "Nội thất", KHÔNG chọn "Ngoại thất".
- Nếu khách nói "tầng X" → chọn chủ đề chứa đúng tầng đó.
- Nếu khách nói tên phòng cụ thể (bếp, phòng ngủ, master...) → chọn chủ đề chi tiết nhất.
- Phân biệt rõ: "Nội thất" (bên trong nhà) ≠ "Ngoại thất" (bên ngoài nhà).
- Có thể chọn gợi ý của hệ thống, hoặc chọn chủ đề khác nếu cả hai đều sai.

Trả về JSON: {"topic":"tên chủ đề chính xác từ danh sách","summary":"giải thích ngắn","confidence":0.0-1.0,"keywords":[]}`;

  // Claude primary
  try {
    const c = claude();
    if (c) {
      const r = await c.messages.create({
        model: CLAUDE_FAST, max_tokens: 512,
        messages: [{ role: "user", content: prompt }],
      });
      const b = r.content[0];
      if (b.type === "text") {
        const p = extractJson(b.text);
        if (p) return { engine: "ai-judge", result: p };
      }
    }
  } catch (e: any) {
    console.error("[AI Judge/Claude]", e?.message?.slice(0, 150) || e);
  }
  // Gemini fallback
  try {
    const ai = gemini();
    const r = await retryGemini(() => ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: { responseMimeType: "application/json", temperature: 0 },
    }));
    const p = extractJson(r.text || "");
    if (p) return { engine: "ai-judge-gemini", result: p };
  } catch (e: any) {
    console.error("[AI Judge/Gemini fallback]", e?.message?.slice(0, 150) || e);
  }
  return null;
}

async function analyzeText(text: string): Promise<{ engine: string; result: any }> {
  const ai = await aiAnalyze(text);
  if (ai) return ai;
  return heuristicAnalyze(text);
}

// ─── Knowledge search ───
function searchKnowledge(query: string): { topic: string; title: string; excerpt: string }[] {
  const lower = query.toLowerCase();
  const results: { topic: string; title: string; excerpt: string; score: number }[] = [];
  for (const [tp, entries] of Object.entries(knowledgeBase)) {
    for (const entry of entries) {
      let score = 0;
      const cl = entry.content.toLowerCase();
      const words = lower.split(/\s+/).filter(w => w.length > 1);
      for (const w of words) {
        if (cl.includes(w)) score += 2;
        if (entry.title.toLowerCase().includes(w)) score += 5;
      }
      if (score > 0) {
        const idx = Math.max(0, cl.indexOf(words[0] || "") - 50);
        const excerpt = entry.content.slice(idx, idx + 200).replace(/\n/g, " ").trim();
        const topicName = tp.split("/").map(dn).join(" - ");
        results.push({ topic: topicName, title: entry.title, excerpt, score });
      }
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 5).map(({ score, ...r }) => r);
}

// ─── Q&A: Full catalog cho AI (được cache qua prompt caching, giá đọc cache = 0.1×) ───
/**
 * Bảng thông số từng mẫu nhà, TÍNH TỪ cây thư mục thật.
 * Trước đây Claude phải tự đếm phòng ngủ từ danh sách topic → cùng một câu hỏi
 * lúc trả lời 4 phòng, lúc 3 phòng. Đếm sẵn bằng code thì số liệu luôn nhất quán.
 */
function buildModelSpecs(): string {
  if (!topicsData) return "";
  const models = new Map<string, { floors: Set<string>; bedrooms: Set<string>; bathrooms: Set<string>; rooms: Set<string> }>();
  for (const t of topicsData.topics) {
    const parts = t.name.split(" - ").map(s => s.trim());
    if (parts.length < 3) continue; // cần dạng "Mẫu - Tầng X - Phòng"
    const [model, floor, room] = parts;
    if (!/^(cosmo|fusion|opus|signature|cashmere|office)/i.test(model)) continue;
    if (!models.has(model)) models.set(model, { floors: new Set(), bedrooms: new Set(), bathrooms: new Set(), rooms: new Set() });
    const m = models.get(model)!;
    m.floors.add(floor);
    const key = `${floor}/${room}`;
    m.rooms.add(key);
    if (/phòng ngủ/i.test(room)) m.bedrooms.add(key);
    if (/phòng tắm|wc|nhà vệ sinh/i.test(room)) m.bathrooms.add(key);
  }
  if (models.size === 0) return "";
  const lines = ["# THÔNG SỐ MẪU NHÀ (đếm từ thư viện ảnh — dùng CHÍNH XÁC số này, không tự đếm lại)"];
  for (const [model, m] of models) {
    const beds = [...m.bedrooms].map(k => k.split("/")[1]).join(", ");
    const baths = [...m.bathrooms].map(k => k.split("/")[1]).join(", ");
    lines.push(`- ${model}: ${m.bedrooms.size} phòng ngủ (${beds}); ${m.bathrooms.size} phòng tắm (${baths}); có ảnh ${m.floors.size} tầng, tổng ${m.rooms.size} phòng`);
  }
  return lines.join("\n");
}

function buildCatalog(): string {
  const parts: string[] = [];
  const specs = buildModelSpecs();
  if (specs) parts.push(specs + "\n");
  // 1. Danh sách chủ đề + TÊN FILE ẢNH (để AI chọn chính xác ảnh nào cần chiếu)
  // Topic tầng (cha) gom ảnh của các phòng (con) → liệt kê mỗi file MỘT LẦN duy nhất,
  // dưới topic cụ thể nhất, tránh Claude chọn trùng và tránh phình token.
  if (topicsData) {
    parts.push("# THƯ VIỆN HÌNH ẢNH (topic → các file ảnh bên trong, mỗi ảnh chỉ liệt kê 1 lần)");
    const withImages = topicsData.topics.filter(t => t.images.length > 0);
    // Sâu nhất trước → topic phòng "giành" ảnh của mình, topic tầng chỉ còn ảnh riêng
    const byDepth = [...withImages].sort((a, b) => b.name.split(" - ").length - a.name.split(" - ").length);
    const claimed = new Set<string>();
    const listing = new Map<string, string[]>();
    for (const t of byDepth) {
      const own = t.images.filter(img => !claimed.has(img));
      own.forEach(img => claimed.add(img));
      listing.set(t.name, own);
    }
    // In theo thứ tự gốc để giữ cấu trúc dễ đọc
    for (const t of withImages) {
      const own = listing.get(t.name) || [];
      if (own.length > 0) {
        parts.push(`\n## ${t.name}`);
        // Mô tả NỘI DUNG ẢNH do vision AI phân tích → Claude "nhìn" được ảnh
        const v = cache[t.path]?.vision;
        if (v?.description) parts.push(`  Nội dung: ${v.description}`);
        if (v?.keywords?.length) parts.push(`  Chi tiết thấy trong ảnh: ${v.keywords.join(", ")}`);
        for (const img of own) parts.push(`  ${img}`);
      } else {
        parts.push(`\n## ${t.name}  (gồm toàn bộ ảnh của các phòng bên dưới)`);
      }
    }
  }
  // 2. Rổ hàng 50 lô
  parts.push(`\n# RỔ HÀNG 50 LÔ ĐẤT NY'AH PHÚ ĐỊNH (RH v12)\n${getLotInfo()}`);
  // 3. Toàn bộ kiến thức dự án (.md + PDF đã OCR)
  parts.push("\n# KIẾN THỨC DỰ ÁN");
  for (const entries of Object.values(knowledgeBase)) {
    for (const e of entries) parts.push(`\n## ${e.title}\n${e.content}`);
  }
  return parts.join("\n");
}

// Khách có nêu tên phòng/không gian cụ thể không — dùng để biết so sánh cả căn nhà
// (chiếu ngoại thất) hay so sánh một phòng (để Claude chọn ảnh phòng đó).
const ROOM_WORDS = /phòng khách|phòng ngủ|phòng tắm|phòng ăn|phòng thờ|phòng học|bếp|gara|garage|sân thượng|ban công|sảnh|terrace|nội thất|vệ sinh|wc|tầng/i;

/** Danh sách mẫu nhà mà bộ ảnh đang trải qua — để UI nói rõ "đang so sánh A với B" */
function modelNamesOf(images: string[]): string[] {
  if (!topicsData || !images.length) return [];
  const models = topicsData.topics.filter(t => t.name.split(" - ").length === 1);
  const names: string[] = [];
  for (const img of images) {
    const owner = models.find(t => t.images.includes(img))
      || topicsData.topics.find(t => t.images.includes(img));
    const name = owner?.name.split(" - ")[0];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * Khách hỏi so sánh 2 mẫu nhà → ghép ảnh ngoại thất của TỪNG mẫu.
 *
 * Trước đây việc này giao cho Claude tự quyết trong prompt, nên lúc được lúc không:
 * hỏi "so sánh mẫu nhà Fusion và mẫu nhà Cosmo" thì nó trả lời cả hai nhưng chỉ
 * chiếu ảnh Fusion. Đếm được bằng code thì đừng để AI đoán.
 *
 * Trả về null nếu câu nói không phải so sánh nhiều mẫu.
 */
function buildComparisonImages(text: string): string[] | null {
  if (!topicsData) return null;
  const lower = text.toLowerCase();
  // Mọi topic ngoại thất (tên 1 cấp = "Cosmo Gen 2", "Fusion Gen 5"...)
  const exteriors = topicsData.topics.filter(t => t.name.split(" - ").length === 1 && t.images.length > 0);
  const picked: typeof exteriors = [];
  for (const t of exteriors) {
    const name = t.name.toLowerCase();                    // "cosmo gen 2"
    const brand = name.split(" gen ")[0];                 // "cosmo"
    const genMatch = name.match(/gen\s*(\d+)/);
    if (!lower.includes(brand)) continue;
    if (genMatch) {
      // Khách nói rõ gen ("fusion gen 5") → chỉ lấy đúng gen đó.
      // Khách nói chung chung ("fusion") → lấy gen mới nhất của hãng.
      const saysThisGen = new RegExp(`${brand}\\s*gen\\s*${genMatch[1]}`).test(lower);
      const saysAnyGen = new RegExp(`${brand}\\s*gen\\s*\\d`).test(lower);
      if (saysAnyGen && !saysThisGen) continue;
      if (!saysAnyGen) {
        const newest = exteriors
          .filter(o => o.name.toLowerCase().startsWith(brand))
          .sort((a, b) => (+(b.name.match(/\d+/)?.[0] || 0)) - (+(a.name.match(/\d+/)?.[0] || 0)))[0];
        if (newest?.name !== t.name) continue;
      }
    }
    picked.push(t);
  }
  if (picked.length < 2) return null;                     // không phải so sánh nhiều mẫu
  const perModel = Math.max(1, Math.floor(MAX_DISPLAY_IMAGES / picked.length));
  const out: string[] = [];
  for (const t of picked) out.push(...t.images.slice(0, perModel));
  console.log(`[So sánh] ${picked.map(t => t.name).join(" + ")} → ${out.length} ảnh`);
  return out.slice(0, MAX_DISPLAY_IMAGES);
}

// Câu trả lời hiện trên TV 75 inch — khách chỉ liếc qua, sales nói chi tiết bằng miệng
const ANSWER_MAX_WORDS = 20;
// Tối đa 9 ảnh mỗi lần chiếu — khớp với phím tắt 1-9 để sales nhảy tới từng ảnh
const MAX_DISPLAY_IMAGES = 9;

// ─── Q&A: Generate answer — Opus 5 với full catalog + structured output ───
interface SmartAnswer { answer: string; topic: string | null; showImages: boolean; images: string[] }
async function generateAnswer(question: string, topicName: string, conversation: string[] = []): Promise<SmartAnswer | null> {
  const systemPrompt = `Bạn là trợ lý bán hàng bất động sản dự án Ny'ah Phú Định, hiển thị trên TV showroom. Khách nói chuyện với sales, hệ thống nghe và bạn trả lời + chọn hình ảnh minh họa.

QUY TẮC TRẢ LỜI — VIẾT CHO MÀN HÌNH TV, KHÔNG PHẢI ĐOẠN VĂN:
- **TỐI ĐA 20 CHỮ. Một câu duy nhất.** Khách chỉ liếc mắt qua màn hình; sales sẽ nói chi tiết bằng miệng.
- Vào thẳng thông tin. BỎ hết: "Dạ", "ạ", "anh/chị", "em xin", "vâng", "rất tiếc", câu chào, câu mời.
- BỎ câu hỏi ngược ("anh/chị muốn xem thêm không?") — chiếm chỗ mà không mang thông tin.
- Nhiều số liệu thì gộp thành khoảng hoặc nêu con số tiêu biểu, ĐỪNG liệt kê hết.
- Chỉ dựa trên dữ liệu bên dưới, không bịa. Không có thông tin thì viết đúng: "Chưa có thông tin này."
- Giá tiền format dễ đọc (ví dụ: 11.47 tỷ)

VÍ DỤ ĐỘ DÀI ĐÚNG:
- "Bồn tắm nằm ở phòng tắm master tầng 4, cạnh cửa sổ." (11 chữ)
- "Cosmo Gen 2: 4 phòng ngủ, 3 phòng tắm, 6 tầng có thang máy." (14 chữ)
- "Lô 50 giá 11.47 tỷ gói Air, 11.8 tỷ gói Max." (12 chữ)
- "Sàn Cosmo Gen 2 từ 186 đến 249 m², phổ biến 217 m²." (13 chữ)
SAI (quá dài): "Dạ Cosmo Gen 2 có 4 phòng ngủ ạ: phòng ngủ ông bà ở tầng 2 lửng, Master Suite ở tầng 4... Anh/chị muốn xem chi tiết không ạ?"

QUY TẮC CHỌN HÌNH ẢNH CHIẾU LÊN TV:
- "topic": tên CHÍNH XÁC từ thư viện nếu có hình minh họa phù hợp, ngược lại null
- "showImages": true nếu nên chuyển ảnh TV, false nếu chỉ cần trả lời text
- "images": danh sách ĐƯỜNG DẪN FILE chính xác (copy nguyên văn từ thư viện) muốn chiếu.
  * Để trống [] nếu muốn chiếu cả topic
  * TỐI ĐA 9 ẢNH (sales bấm phím 1-9 để nhảy tới từng ảnh). Nhiều hơn thì chọn 9 ảnh đẹp/liên quan nhất.
  * Thường 2-6 ảnh là đủ; chỉ dùng tới 9 khi thật sự cần
  * KHI KHÁCH MUỐN SO SÁNH: lấy ảnh từ NHIỀU topic khác nhau để chiếu cạnh nhau
- Ví dụ: "lô 12 mẫu gì" → topic = ngoại thất mẫu đó, showImages = true
- Ví dụ: "so sánh 2 phòng tắm" → images = [ảnh phòng tắm master, ảnh phòng tắm 2]

Trả về CHỈ MỘT khối JSON, không markdown:
{"answer":"...","topic":"tên topic hoặc null","showImages":true|false,"images":["đường/dẫn/file.jpg"]}

${buildCatalog()}`;

  // Toàn bộ hội thoại (cả lời khách lẫn lời máy đã trả lời) → nhớ được cả phiên
  const convContext = conversation.length > 0
    ? `HỘI THOẠI TỪ ĐẦU PHIÊN:\n${conversation.join("\n")}\n\n`
    : "";
  const userMsg = `${convContext}Chủ đề TV đang hiển thị: ${topicName}\nCÂU HỎI KHÁCH HÀNG: ${question}`;

  // Claude primary
  try {
    const cl = claude();
    if (cl) {
      const r = await cl.messages.create({
        model: CLAUDE_SMART,
        // Opus 5: thinking bật mặc định và tính vào max_tokens → cần headroom
        max_tokens: 2048,
        system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } } as any],
        messages: [{ role: "user", content: userMsg }],
      });
      // Opus 5: content[0] có thể là thinking block → tìm text block
      const textBlock = r.content.find((b: any) => b.type === "text");
      const text = textBlock?.type === "text" ? textBlock.text : "";
      const p = extractJson(text);
      {
        if (p?.answer) {
          // Validate topic AI chọn có tồn tại thật (tránh bịa tên)
          let validTopic: string | null = null;
          if (p.topic && topicsData) {
            const found = topicsData.topics.find(t => t.name.toLowerCase() === String(p.topic).toLowerCase());
            if (found) validTopic = found.name;
          }
          // Validate từng file ảnh có thật trong thư viện (tránh bịa đường dẫn) + khử trùng
          const allImages = new Set(topicsData?.topics.flatMap(t => t.images) || []);
          const validImages: string[] = Array.isArray(p.images)
            ? [...new Set<string>(p.images.map(String).filter((img: string) => allImages.has(img)))].slice(0, MAX_DISPLAY_IMAGES)
            : [];
          const dropped = Array.isArray(p.images) ? p.images.length - validImages.length : 0;
          if (dropped > 0) console.warn(`[Q&A] Bỏ ${dropped} đường dẫn ảnh không tồn tại`);
          const cacheInfo = (r.usage as any).cache_read_input_tokens ? `cache-read=${(r.usage as any).cache_read_input_tokens}` : `cache-write=${(r.usage as any).cache_creation_input_tokens || 0}`;
          // Cảnh báo khi prompt không giữ được giới hạn độ dài cho màn hình TV
          const ansText = String(p.answer).trim();
          const wordCount = ansText.split(/\s+/).filter(Boolean).length;
          if (wordCount > ANSWER_MAX_WORDS) console.warn(`[Q&A] Câu trả lời ${wordCount} chữ (giới hạn ${ANSWER_MAX_WORDS}): "${ansText.slice(0, 70)}..."`);
          console.log(`[Q&A] "${question}" → ${wordCount} chữ, topic=${validTopic} imgs=${validImages.length} show=${!!p.showImages} (${cacheInfo})`);
          return {
            answer: ansText,
            topic: validTopic,
            showImages: !!p.showImages && (!!validTopic || validImages.length > 0),
            images: validImages,
          };
        }
      }
      // JSON parse fail nhưng có text → dùng text làm answer
      if (text.trim()) return { answer: text.trim(), topic: null, showImages: false, images: [] };
    }
  } catch (e: any) {
    console.error(`[Q&A] Claude error:`, e.message?.slice(0, 150));
  }
  // Gemini fallback (chỉ trả lời text, không chọn topic)
  try {
    const ai = gemini();
    const r = await retryGemini(() =>
      ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: `${systemPrompt}\n\n${userMsg}`,
      })
    );
    const raw = (r.text || "").trim();
    const p = extractJson(raw);
    if (p?.answer) return { answer: String(p.answer).trim(), topic: null, showImages: false, images: [] };
    if (raw) return { answer: raw, topic: null, showImages: false, images: [] };
  } catch (e: any) {
    console.error(`[Q&A] Gemini fallback error:`, e.message?.slice(0, 100));
  }
  return null;
}

function isQuestion(text: string): boolean {
  const q = text.trim().toLowerCase();
  const questionWords = [
    "bao nhiêu", "mấy", "giá", "có không", "là gì", "ở đâu", "khi nào", "thế nào", "như thế nào",
    "sao", "tại sao", "vì sao", "ai là", "nào", "hả", "nhỉ", "không", "chưa", "rồi chưa",
    "được không", "phải không",
    // Yêu cầu tư vấn — không có từ hỏi nhưng vẫn cần AI trả lời
    "so sánh", "khác nhau", "khác gì", "gì", "nên chọn", "nên mua", "tư vấn", "giải thích",
    "cho biết", "ưu điểm", "nhược điểm", "phù hợp",
    "tốt hơn", "lớn hơn", "rộng hơn", "đẹp hơn", "rẻ hơn", "đắt hơn", "nhiều hơn",
    // Yêu cầu chọn lọc ảnh — cần AI quyết định chiếu ảnh nào
    "chọn", "nhất", "lọc", "chỉ hiện", "chỉ xem", "ảnh nào", "cái nào", "hình nào",
  ];
  if (q.endsWith("?")) return true;
  if (questionWords.some(w => q.includes(w))) return true;
  // Câu hỏi lựa chọn "A hay B" / "A hoặc B" — phải có vế sau, và loại trừ
  // "hay" nghĩa khen ngợi ("thiết kế rất hay", "nghe cũng hay")
  if (/\s(hay|hoặc)\s+\S+/.test(q) && !/(rất|khá|thật|cũng|quá|thấy)\s+hay/.test(q)) return true;
  return false;
}

function getTopicKnowledge(topicName: string): { topic: string; title: string; excerpt: string }[] {
  const topic = topicsData?.topics.find(t => t.name === topicName);
  if (!topic) return [];
  const entries = knowledgeBase[topic.path] || cache[topic.path]?.knowledge || [];
  if (!entries.length) return [];
  return entries.map(e => ({
    topic: topicName,
    title: e.title,
    excerpt: e.content.slice(0, 500).replace(/\n/g, " ").trim(),
  }));
}

// ─── WebSocket ───
const clients = new Set<WebSocket>();
function broadcast(msg: any) {
  const data = JSON.stringify(msg);
  for (const ws of clients) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}

// ─── Server ───
async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));
  loadCache();
  loadKnowledgeBase();
  loadEmbeddings();
  rebuild();
  // Convert any existing PDFs to .md, then rebuild
  Promise.all(SOURCE_DIRS.map(d => convertAllPdfs(d))).then(counts => {
    const n = counts.reduce((a, b) => a + b, 0);
    if (n > 0) { console.log(`[PDF] Converted ${n} PDF(s) to .md`); rebuild(); }
  }).catch(() => {});
  // Build embeddings in background (non-blocking)
  buildEmbeddings().catch(e => console.error("[RAG] Init failed:", e?.message || e));

  // ── Auto-learn on startup: analyze topics missing vision keywords ──
  (async () => {
    if (!topicsData) return;
    const needLearn = topicsData.topics.filter(t => {
      const tc = cache[t.path];
      if (tc?.vision?.keywords?.length) return false;
      const dir = t.id.startsWith("ssot__") ? resolveSSOTDir(t) : (findSourceDir(t.path) || SOURCE_DIRS[0]);
      if (!dir) return false;
      const samples = pickSamples(t.id.startsWith("ssot__") ? dir : path.join(dir, t.path), 3);
      return samples.length > 0;
    });
    if (!needLearn.length) {
      console.log(`[Auto-Learn] All ${topicsData.topics.length} topics already have keywords ✓`);
      return;
    }
    console.log(`[Auto-Learn] ${needLearn.length} topics need vision analysis, starting in background...`);
    let done = 0;
    for (const t of needLearn) {
      const dir = t.id.startsWith("ssot__") ? resolveSSOTDir(t) : (findSourceDir(t.path) || SOURCE_DIRS[0]);
      if (!dir) continue;
      const analyzeDir = t.id.startsWith("ssot__") ? dir : path.join(dir, t.path);
      try {
        await analyzeFolder(t.path, analyzeDir);
        done++;
        console.log(`[Auto-Learn] ${done}/${needLearn.length} — ${t.name}`);
      } catch (e: any) {
        console.warn(`[Auto-Learn] Failed: ${t.name} — ${e?.message?.slice(0, 80) || e}`);
      }
      // Throttle: wait 13s between calls to stay within 5 RPM free tier
      if (done < needLearn.length) await new Promise(r => setTimeout(r, 13000));
    }
    rebuild();
    buildEmbeddings().catch(() => {});
    broadcast({ type: "topics-updated", data: topicsData });
    console.log(`[Auto-Learn] Done! ${done}/${needLearn.length} topics learned`);
  })();

  // ── File watcher — auto-detect .md and .pdf knowledge files in SOURCE_DIRS ──
  const pending = new Map<string, ReturnType<typeof setTimeout>>();
  for (const sourceDir of SOURCE_DIRS) {
    if (!fs.existsSync(sourceDir)) continue;
    const watcher = chokidar.watch(sourceDir, {
      ignoreInitial: true, depth: 10,
      ignored: /(^|[\/\\])\.|\.gitkeep$/,
    });

    const onchange = (fp: string) => {
      const rel = path.relative(sourceDir, fp).split(path.sep).join("/");
      const ext = path.extname(fp).toLowerCase();
      const isMd = ext === ".md";
      const isPdf = ext === ".pdf";
      if (!isMd && !isPdf) return; // Only watch knowledge files, images come from SSOT

      const segments = rel.split("/");
      let topicPath = segments[0];
      if (segments.length >= 2) topicPath = segments.slice(0, 2).join("/");

      if (pending.has(topicPath)) clearTimeout(pending.get(topicPath)!);
      pending.set(topicPath, setTimeout(async () => {
        pending.delete(topicPath);

        console.log(`[Watch] ${isMd ? "Knowledge" : "PDF"}: ${rel}`);

        if (isPdf) {
          const mdPath = await convertPdfToMd(fp);
          if (mdPath) {
            readKnowledge(topicPath, path.join(sourceDir, topicPath));
            rebuild();
            broadcast({ type: "topics-updated", data: topicsData });
            broadcast({ type: "knowledge-updated", topicPath, count: (cache[topicPath]?.knowledge || []).length });
            buildEmbeddings().catch(e => console.error("[RAG] Rebuild failed:", e?.message || e));
          }
        } else if (isMd) {
          readKnowledge(topicPath, path.join(sourceDir, topicPath));
          rebuild();
          broadcast({ type: "topics-updated", data: topicsData });
          broadcast({ type: "knowledge-updated", topicPath, count: (cache[topicPath]?.knowledge || []).length });
          buildEmbeddings().catch(e => console.error("[RAG] Rebuild failed:", e?.message || e));
        }
      }, 2000));
    };

    watcher
      .on("add", onchange)
      .on("addDir", onchange)
      .on("change", onchange)
      .on("unlink", () => { rebuild(); broadcast({ type: "topics-updated", data: topicsData }); })
      .on("unlinkDir", () => { rebuild(); broadcast({ type: "topics-updated", data: topicsData }); });
    console.log(`[Watch] Monitoring: ${sourceDir}`);
  }

  // ── Conversation Memory ──
  // utterances: dùng cho matching topic (ngắn, chỉ cần vài lượt gần nhất)
  // transcript: dùng cho AI (dài, có cả câu trả lời của máy) → nhớ được cả phiên tư vấn
  interface ConversationMemory {
    utterances: { text: string; topic: string; at: number }[];
    transcript: { role: "khách" | "máy"; text: string }[];
  }
  const memories = new WeakMap<WebSocket, ConversationMemory>();
  const UTTERANCE_WINDOW = 5;   // cho heuristic/RAG
  const TRANSCRIPT_WINDOW = 40; // cho AI — ~20 lượt hỏi đáp, đủ 1 phiên tư vấn

  function getMemory(ws: WebSocket): ConversationMemory {
    let mem = memories.get(ws);
    if (!mem) { mem = { utterances: [], transcript: [] }; memories.set(ws, mem); }
    return mem;
  }

  function addToMemory(ws: WebSocket, text: string, topic: string) {
    const mem = getMemory(ws);
    mem.utterances.push({ text, topic, at: Date.now() });
    if (mem.utterances.length > UTTERANCE_WINDOW) mem.utterances.shift();
    mem.transcript.push({ role: "khách", text });
    if (mem.transcript.length > TRANSCRIPT_WINDOW) mem.transcript.shift();
  }

  // Lưu câu trả lời của máy để lượt sau nhớ "giá vừa báo", "mẫu vừa nói"
  function addAnswerToMemory(ws: WebSocket, answer: string) {
    const mem = getMemory(ws);
    mem.transcript.push({ role: "máy", text: answer });
    if (mem.transcript.length > TRANSCRIPT_WINDOW) mem.transcript.shift();
  }

  function buildContextFromMemory(ws: WebSocket, latest: string): string {
    const mem = getMemory(ws);
    if (mem.utterances.length === 0) return latest;
    const recentTexts = mem.utterances.slice(-2).map(u => u.text);
    let combined = [...recentTexts, latest].join(". ");
    // Inject brand from recent topic when text has pronoun reference
    if (PRONOUN_REF.test(latest)) {
      const lastTopic = mem.utterances[mem.utterances.length - 1]?.topic || "";
      const brand = ["cosmo", "fusion", "opus", "signature"].find(b => lastTopic.toLowerCase().includes(b));
      if (brand && !combined.toLowerCase().includes(brand)) {
        combined = combined.replace(PRONOUN_SUBST, (_m, pre) => `${pre}${brand}`);
      }
    }
    return combined;
  }

  // ── API call throttle ──
  // Phân loại topic (aiJudge/aiAnalyze): chặn 15s vì heuristic+RAG đã lo được
  // Câu hỏi khách (Q&A): chỉ chặn 2s để lọc spam từ speech partial, khách hỏi là phải trả lời
  let lastAiCallAt = 0;
  let lastQaCallAt = 0;
  function canCallAi(): boolean {
    const now = Date.now();
    if (now - lastAiCallAt < 15000) return false;
    lastAiCallAt = now;
    return true;
  }
  function canCallQa(): boolean {
    const now = Date.now();
    if (now - lastQaCallAt < 2000) return false;
    lastQaCallAt = now;
    return true;
  }

  // ── Deepgram STT ──
  const DEEPGRAM_KEY = process.env.DEEPGRAM_API_KEY || "";
  const deepgramConnections = new WeakMap<WebSocket, WebSocket>();

  function startDeepgram(clientWs: WebSocket) {
    if (!DEEPGRAM_KEY) {
      clientWs.send(JSON.stringify({ type: "error", message: "DEEPGRAM_API_KEY not set" }));
      return;
    }
    // Close existing connection
    const existing = deepgramConnections.get(clientWs);
    if (existing && existing.readyState === WebSocket.OPEN) existing.close();

    const dgWs = new WebSocket(
      "wss://api.deepgram.com/v1/listen?language=vi&model=nova-2&punctuate=true&interim_results=true&utterance_end_ms=1500&smart_format=true",
      { headers: { Authorization: `Token ${DEEPGRAM_KEY}` } }
    );
    deepgramConnections.set(clientWs, dgWs);

    dgWs.on("open", () => {
      console.log("[Deepgram] Connected");
      clientWs.send(JSON.stringify({ type: "deepgram-ready" }));
    });

    dgWs.on("message", (data) => {
      try {
        const resp = JSON.parse(data.toString());
        if (resp.type === "Results") {
          const alt = resp.channel?.alternatives?.[0];
          if (alt && alt.transcript) {
            clientWs.send(JSON.stringify({
              type: "transcript",
              text: alt.transcript,
              confidence: alt.confidence || 0,
              isFinal: resp.is_final || false,
              speechFinal: resp.speech_final || false,
            }));
          }
        } else if (resp.type === "UtteranceEnd") {
          clientWs.send(JSON.stringify({ type: "utterance-end" }));
        }
      } catch {}
    });

    dgWs.on("close", () => {
      console.log("[Deepgram] Disconnected");
      deepgramConnections.delete(clientWs);
    });

    dgWs.on("error", (e: any) => {
      console.error("[Deepgram] Error:", e?.message?.slice(0, 100) || e);
      clientWs.send(JSON.stringify({ type: "error", message: "Deepgram connection error" }));
    });
  }

  function stopDeepgram(clientWs: WebSocket) {
    const dg = deepgramConnections.get(clientWs);
    if (dg && dg.readyState === WebSocket.OPEN) {
      dg.send(JSON.stringify({ type: "CloseStream" }));
      dg.close();
    }
    deepgramConnections.delete(clientWs);
  }

  // ── WebSocket ──
  wss.on("connection", (ws) => {
    clients.add(ws);
    console.log(`[WS] Client connected (${clients.size})`);
    // Tell client if Deepgram is available
    ws.send(JSON.stringify({ type: "stt-config", engine: DEEPGRAM_KEY ? "deepgram" : "webspeech" }));

    ws.on("message", async (msg, isBinary) => {
      // Binary data = audio from client → forward to Deepgram
      if (isBinary) {
        const dg = deepgramConnections.get(ws);
        if (dg && dg.readyState === WebSocket.OPEN) {
          dg.send(msg);
        }
        return;
      }

      try {
        const cmd = JSON.parse(msg.toString());
        if (cmd.type === "start-audio") {
          startDeepgram(ws);
          return;
        }
        if (cmd.type === "stop-audio") {
          stopDeepgram(ws);
          return;
        }
        if (cmd.type === "analyze" && cmd.text?.trim()) {
          const ctx = cmd.currentTopic || undefined;
          const latest = autocorrectSpeech((cmd.latest || "").trim());
          cmd.text = autocorrectSpeech(cmd.text);
          const mem = getMemory(ws);

          // Try latest alone first — if it matches a topic well, use it directly
          const latestWords = latest.split(/\s+/).filter(w => w.length > 1);
          let analyzeText = latest;
          const hasPronounRef = PRONOUN_REF.test(latest);
          const needsContext = latestWords.length <= 3 || hasPronounRef;
          if (latest && needsContext && mem.utterances.length > 0) {
            const quickCheck = heuristicAnalyze(latest, ctx);
            if (quickCheck.result.confidence < 0.4 || hasPronounRef) {
              analyzeText = buildContextFromMemory(ws, latest);
            }
          }

          // Step 1: Show loading
          ws.send(JSON.stringify({ type: "analyzing" }));

          // Step 2: Run heuristic + RAG in parallel (no API calls)
          const fast = analyzeText
            ? heuristicAnalyze(analyzeText, ctx)
            : heuristicAnalyze(cmd.text, ctx);
          const ragText = analyzeText || cmd.text.trim().split(/\s+/).slice(-15).join(" ");
          const rag = await ragAnalyze(ragText, ctx);

          // Step 3: Minimum confidence gate — if no clear match, keep current topic
          let skipAnalysis = false;
          const rawQuestion = latest || analyzeText || cmd.text;
          const earlyLotCheck = /lô\s*(?:số\s*)?\d+|bao\s*nhiêu\s*lô|mấy\s*lô|rổ\s*hàng|lô\s*đất|lô\s*nào|thuộc\s*mẫu|diện\s*tích\s*lô/i.test(rawQuestion);
          // Higher threshold when switching away from current topic
          const isSwitching = ctx && fast.result.topic !== ctx;
          const minConf = isSwitching ? 0.35 : 0.25;
          const tooWeak = fast.result.confidence < minConf && ctx;
          // Câu hỏi VÀ yêu cầu thông tin đều phải đi tiếp để AI trả lời, dù không match topic.
          // Yêu cầu thông tin = không có động từ hiển thị nhưng có nhắc tới dự án
          // ("chi tiết pháp lý dự án"). Trước đây cổng này chỉ xét isQuestion nên
          // chặn mất cả lớp câu đó trước khi tới tầng Q&A.
          const isDisplayCommand = DISPLAY_VERB.test(rawQuestion);
          const isInfoRequest = !isDisplayCommand && !!fast.hasProjectWord;
          const needsAnswer = isQuestion(rawQuestion) || isInfoRequest;
          if ((fast.result.topic === "Chủ đề khác" || tooWeak) && ctx && !earlyLotCheck && !needsAnswer) {
            ws.send(JSON.stringify({ type: "analysis", engine: "skip", topic: ctx, summary: ctx, keywords: [], confidence: 0, relatedTopics: [], knowledge: [] }));
            addToMemory(ws, latest || cmd.text, ctx);
            skipAnalysis = true;
          }

          // (out-of-scope check moved to after finalResult)

          if (!skipAnalysis) {
          // Step 4: Decide final result — minimize API calls
          let finalResult: { engine: string; result: any } | null = null;
          const ragTopic = rag?.result?.topic || fast.result.topic;

          if (fast.result.topic === ragTopic) {
            // Both agree → trust, no API call
            finalResult = { engine: "rag+heuristic", result: { ...fast.result, confidence: Math.max(fast.result.confidence, rag?.result?.confidence || 0) } };
          } else if (fast.result.confidence >= 0.4) {
            // Heuristic reasonably confident → trust it (lowered from 0.5)
            finalResult = { engine: fast.engine, result: fast.result };
          } else if (rag && rag.result.confidence > fast.result.confidence + 0.2) {
            // RAG is significantly more confident → trust RAG
            finalResult = { engine: "rag", result: rag.result };
          } else if (rag && canCallAi()) {
            // Disagree, both uncertain → AI judge (throttled)
            const judge = await aiJudge(analyzeText || cmd.text, fast.result.topic, ragTopic, ctx);
            finalResult = judge || { engine: fast.engine, result: fast.result };
          } else if (!rag && fast.result.confidence < 0.2 && canCallAi()) {
            // RAG failed, heuristic very weak → AI analyze (throttled, lowered from 0.3)
            const ai = await aiAnalyze(cmd.text, ctx);
            finalResult = ai || { engine: fast.engine, result: fast.result };
          } else {
            // Fallback: use whichever is more confident between heuristic and RAG
            if (rag && rag.result.confidence > fast.result.confidence) {
              finalResult = { engine: "rag", result: rag.result };
            } else {
              finalResult = { engine: fast.engine, result: fast.result };
            }
          }

          const finalTopic = finalResult.result.topic;
          const knowledge = getTopicKnowledge(finalTopic);

          // TV chỉ đổi ảnh MỘT LẦN, sau khi phân tích xong.
          // Trước đây có giai đoạn "fast": hiện ngay ảnh heuristic đoán (0.5s) rồi Claude
          // ghi đè sau — nhưng thực tế trên màn hình là ảnh nhảy hai lần, khó chịu hơn là chờ.
          // Lệnh hiển thị đơn giản vẫn ~0.6s vì không gọi AI; chỉ câu cần suy nghĩ mới chờ lâu.
          const questionText = latest || analyzeText || cmd.text;
          // needsAnswer tính ở cổng SKIP phía trên (câu hỏi HOẶC yêu cầu thông tin)
          const willCallAi = needsAnswer && !fast.mentionsOffTopic;

          // Q&A: only call API if question + topic has knowledge + throttle OK
          let answer: string | null = null;
          const isLotQuestion = /lô\s*(?:số\s*)?\d+|bao\s*nhiêu\s*lô|mấy\s*lô|rổ\s*hàng|lô\s*đất|lô\s*nào|thuộc\s*mẫu|diện\s*tích\s*lô/i.test(questionText);
          // Tra bảng lô — nhanh (0.5s) và miễn phí, nhưng CHỈ dùng làm câu trả lời
          // trọn vẹn khi khách hỏi thuần về lô. Câu ghép ("lô 12 mẫu gì, tổng sàn
          // cosmo bao nhiêu") thì đưa kết quả này cho Claude trả lời nốt vế sau.
          let lotBrandTopic: string | null = null;
          let lotFact: string | null = null;
          if (isLotQuestion) {
            const lotMatch = questionText.match(/lô\s*(?:số\s*)?(\d+)/i);
            if (lotMatch) {
              const lotNum = parseInt(lotMatch[1]);
              const lot = LOT_DATA.find(l => l.lot === lotNum);
              if (lot) {
                const brand = lotModelToBrand(lot.model);
                // Không dùng markdown: TV render text thuần, dấu ** sẽ hiện nguyên xi
                lotFact = `Lô ${lot.lot}: ${lot.model}, đất ${lot.landArea}m², sàn ${lot.floorArea}m².`;
                // Find exterior topic for this brand to show images
                const brandLower = brand.toLowerCase();
                const exteriorTopic = topicsData?.topics.find(t => t.id.startsWith("ssot__") && t.name.toLowerCase() === brandLower);
                if (exteriorTopic) lotBrandTopic = exteriorTopic.name;
              } else {
                lotFact = `Không tìm thấy lô số ${lotNum} trong rổ hàng. Dự án có 50 lô (số 1-50).`;
              }
            } else {
              // General lot question
              const brandCounts: Record<string, number> = {};
              for (const l of LOT_DATA) {
                const b = lotModelToBrand(l.model);
                brandCounts[b] = (brandCounts[b] || 0) + 1;
              }
              const summary = Object.entries(brandCounts).map(([b, c]) => `${b}: ${c} lô`).join(", ");
              lotFact = `Rổ hàng gồm ${LOT_DATA.length} lô: ${summary}.`;
            }
          }
          // Bảng lô chỉ có: mẫu nhà, diện tích đất, diện tích sàn. Khách hỏi thứ khác
          // (giá, phòng ngủ, tầng, pháp lý...) thì phải để Claude trả lời, nếu không
          // sẽ đọc vanh vách diện tích trong khi khách hỏi giá.
          const asksBeyondLotTable = /giá|tiền|tỷ|phòng|tầng|tiện ích|pháp lý|sổ|hướng|nội thất|ngoại thất|thang máy|so sánh/i.test(questionText);
          // Câu ghép = có dấu phẩy hoặc liên từ nối hai ý → cần Claude trả lời đầy đủ.
          // KHÔNG dùng \b với từ tiếng Việt có dấu: \bvà\b không bao giờ khớp vì "à"
          // không phải ký tự word trong JS (xem ghi chú tương tự ở CLAUSE_BREAK).
          const isCompoundQuestion = /[,;]|(?:^|\s)(và|còn|hoặc|nữa)(?=\s|$)/i.test(questionText) || asksBeyondLotTable;
          if (lotFact && !isCompoundQuestion) answer = lotFact;
          // ── GIAI ĐOẠN 2: Claude tinh chỉnh — chọn topic + file ảnh cụ thể ──
          let aiTopic: string | null = null;
          let aiImages: string[] = [];
          // Bỏ qua AI khi heuristic đã chắc chắn ngoài phạm vi (bitcoin, bóng đá...) — tiết kiệm API
          if (!answer && willCallAi && canCallQa()) {
            const history = mem.transcript.map(m => `${m.role}: ${m.text}`);
            // Đưa kết quả tra bảng lô làm dữ kiện đã biết để Claude không phải tra lại
            const q = lotFact ? `${questionText}\n\n[Dữ kiện đã tra được từ rổ hàng: ${lotFact}]` : questionText;
            const smart = await generateAnswer(q, finalTopic, history);
            if (smart) {
              answer = smart.answer;
              if (smart.showImages) {
                if (smart.topic) aiTopic = smart.topic;
                aiImages = smart.images;
              }
            }
          }
          // Lưới an toàn: Claude lỗi/bị chặn mà đã tra được lô → vẫn trả lời phần đó
          if (!answer && lotFact) answer = lotFact;

          // Khách nhắc từ 2 mẫu nhà trở lên → luôn ghép ảnh của TỪNG mẫu, tính bằng code.
          // Chỉ ghi đè khi ảnh Claude chọn chưa phủ hết các mẫu được nhắc tới —
          // nếu Claude đã tự ghép đúng thì tôn trọng lựa chọn của nó.
          const cmpImages = buildComparisonImages(questionText);
          if (cmpImages) {
            const brandsIn = (list: string[]) => new Set(
              list.map(p => (p.match(/(cosmo|fusion|opus|signature|cashmere)/i)?.[1] || "").toLowerCase()).filter(Boolean)
            );
            // Khách có nêu phòng cụ thể không? "so sánh BẾP cosmo với fusion" thì phải
            // chiếu bếp; còn "so sánh cosmo với fusion" trần trụi là so cả căn nhà →
            // chỉ chiếu ngoại thất, đừng trộn tủ quần áo với giường ngủ vì không đối chiếu được.
            const namesARoom = ROOM_WORDS.test(questionText);
            const claudeCoversLess = brandsIn(aiImages).size < brandsIn(cmpImages).size;
            if (claudeCoversLess || !namesARoom) {
              aiImages = cmpImages;
              aiTopic = null; // ảnh trải nhiều mẫu, không quy về một topic nào
            }
          }

          // ── [OUT-OF-SCOPE] Báo ngoài phạm vi khi heuristic không match keyword nào ──
          // Để tắt tính năng này: xóa block if/else bên dưới, giữ lại chỉ nội dung trong else
          const heuristicWeak = fast.result.confidence < 0.15;
          const ragOnly = finalResult.engine === "rag";
          // Đã có câu trả lời từ AI (dựa trên kiến thức dự án) → không phải out-of-scope
          const isOutOfScope = !isLotQuestion && !answer && (fast.mentionsOffTopic || (!ctx && heuristicWeak && ragOnly));
          if (isOutOfScope) {
            ws.send(JSON.stringify({ type: "analysis", engine: "out-of-scope", topic: finalTopic, summary: "", keywords: [], confidence: 0, relatedTopics: [], knowledge: [], outOfScope: true }));
          } else {
            // Lọc ảnh theo từ khóa: "diện tích" → chỉ hiện ảnh sơ đồ diện tích
            let imageFilter: string | undefined;
            const qLower = (latest || analyzeText || cmd.text).toLowerCase();
            if (qLower.includes("diện tích") || qLower.includes("dien tich") || qLower.includes("m2") || qLower.includes("mét vuông")) {
              imageFilter = "dien-tich";
            }
            // Ưu tiên topic: lô→brand (tra bảng) > AI tự chọn > heuristic/RAG
            // Câu hỏi có answer mà không chọn được ảnh minh họa → chỉ trả lời, giữ ảnh cũ
            const imageTopic = lotBrandTopic || aiTopic;
            const answerOnly = !!answer && isQuestion(questionText) && !imageTopic && aiImages.length === 0;
            const topicOverride = imageTopic || finalResult.result.topic;
            // Ảnh trải nhiều mẫu nhà → báo cho UI biết đang so sánh những mẫu nào,
            // để cột Phân tích không hiện trơ trọi tên một mẫu gây hiểu nhầm
            const models = modelNamesOf(aiImages);
            ws.send(JSON.stringify({
              type: "analysis", engine: finalResult.engine, ...finalResult.result,
              topic: topicOverride, knowledge, answer, imageFilter, answerOnly,
              // Danh sách file ảnh Claude chọn — ghi đè ảnh của topic (có thể ghép nhiều topic)
              images: aiImages.length > 0 ? aiImages : undefined,
              compareOf: models.length > 1 ? models : undefined,
              phase: "final",
            }));
          }
          // ── [END OUT-OF-SCOPE] ──

          // Save to conversation memory — cả lời khách lẫn câu trả lời của máy
          addToMemory(ws, latest || cmd.text, finalTopic);
          if (answer) addAnswerToMemory(ws, answer);
          } // end if (!skipAnalysis)
        }
      } catch {}
    });

    ws.on("close", () => {
      stopDeepgram(ws);
      clients.delete(ws);
      console.log(`[WS] Client disconnected (${clients.size})`);
    });
  });

  // ── REST ──
  app.get("/api/health", (_req, res) => res.json({
    status: "ok",
    gemini: !!process.env.GEMINI_API_KEY,
    claude: !!process.env.ANTHROPIC_API_KEY,
    topics: topicsData?.total || 0,
    images: topicsData?.totalImages || 0,
    knowledge: topicsData?.totalKnowledge || 0,
    cached: Object.keys(cache).length,
  }));

  app.get("/api/topics", (_req, res) => {
    if (!topicsData) rebuild();
    res.json(topicsData);
  });

  app.post("/api/rescan", (_req, res) => {
    loadCache();
    const d = rebuild();
    res.json({ ok: true, topics: d.total, images: d.totalImages, knowledge: d.totalKnowledge });
  });

  app.post("/api/learn", async (_req, res) => {
    if (analyzing) return res.json({ ok: false, message: "Already analyzing", progress });
    res.json({ ok: true, message: "Started" });
    analyzeAll();
  });

  app.get("/api/learn-status", (_req, res) => res.json({ analyzing, progress, cached: Object.keys(cache).length }));

  app.post("/api/analyze", async (req, res) => {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: "empty" });
    const { engine, result } = await analyzeText(text);
    const knowledge = searchKnowledge(text);
    res.json({ ok: true, engine, knowledge, ...result });
  });

  app.get("/api/knowledge", (_req, res) => {
    const q = (_req.query.q as string || "").trim();
    if (q) return res.json(searchKnowledge(q));
    res.json(knowledgeBase);
  });

  app.get("/api/knowledge/:topicPath", (req, res) => {
    const tp = req.params.topicPath.replace(/__/g, "/");
    res.json(knowledgeBase[tp] || cache[tp]?.knowledge || []);
  });

  // ── Upload & auto-classify images ──
  app.post("/api/upload", express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "15mb" }), async (req, res) => {
    try {
      if (!req.body || !req.body.length) return res.status(400).json({ error: "No image data" });
      const contentType = req.headers["content-type"] || "image/jpeg";
      const ext = contentType.includes("png") ? ".png" : contentType.includes("webp") ? ".webp" : ".jpg";
      const mime = contentType.split(";")[0].trim();
      const b64 = (req.body as Buffer).toString("base64");

      // Step 1: Classify image (Gemini → Claude fallback)
      const topics = topicsData?.topics || [];
      const topicList = topics.map((t, i) => `${i + 1}. "${t.name}" [path: ${t.path}]`).join("\n");
      const classifyPrompt = `Phân loại hình ảnh bất động sản này vào đúng thư mục.

Danh sách thư mục hiện có:
${topicList}

Phân tích hình ảnh và chọn thư mục PHÙ HỢP NHẤT.
Trả về JSON: {"path": "topic_path", "name": "tên thư mục", "confidence": 0.0-1.0, "reason": "lý do chọn", "suggestedFilename": "tên-file-gợi-ý"}

Quy tắc:
- Nội thất (phòng ngủ, bếp, phòng khách, WC...) → noi_that/[brand]/[tầng_phòng]
- Ngoại thất (mặt tiền, phối cảnh...) → ngoai_that/[brand]/...
- Tiện ích (hồ bơi, sân chơi, công viên...) → tien_ich/...
- Tiến độ xây dựng → tien_do/xay_dung
- Bản đồ, sơ đồ → vi_tri/ hoặc so_do_phan_lo
- Pháp lý (giấy tờ, sổ hồng...) → phap_ly/...
- Nếu không chắc, đặt confidence < 0.5
- suggestedFilename nên mô tả nội dung, dùng dấu gạch ngang, không dấu tiếng Việt`;

      let classifyText = "{}";
      // Claude primary
      try {
        const c = claude();
        if (c) {
          const r = await c.messages.create({
            model: CLAUDE_FAST, max_tokens: 1024,
            messages: [{ role: "user", content: [
              { type: "text", text: classifyPrompt + "\nTrả về CHỈ JSON, không markdown." },
              { type: "image", source: { type: "base64", media_type: mime as any, data: b64 } },
            ]}],
          });
          const tb = r.content.find((b: any) => b.type === "text");
          const p = tb && tb.type === "text" ? extractJson(tb.text) : null;
          classifyText = p ? JSON.stringify(p) : "{}";
        } else {
          throw new Error("No Claude API key");
        }
      } catch (claudeErr: any) {
        console.warn(`[Upload] Claude failed: ${claudeErr.message?.slice(0, 100)}`);
        // Gemini fallback
        try {
          const ai = gemini();
          const r = await retryGemini(() => ai.models.generateContent({
            model: "gemini-2.0-flash",
            contents: [{ role: "user", parts: [
              { text: classifyPrompt },
              { inlineData: { mimeType: mime, data: b64 } },
            ]}],
            config: { responseMimeType: "application/json", temperature: 0 },
          }));
          classifyText = r.text || "{}";
        } catch (geminiErr: any) {
          throw new Error("Cả Claude và Gemini đều lỗi. Vui lòng thử lại sau.");
        }
      }

      const parsed = JSON.parse(classifyText);
      const topicPath = parsed.path || "";
      const confidence = parsed.confidence || 0;
      const reason = parsed.reason || "";
      const suggestedName = parsed.suggestedFilename || `upload-${Date.now()}`;

      if (!topicPath || confidence < 0.3) {
        // Low confidence → save to _unsorted folder
        const unsortedDir = path.join(SOURCE_DIRS[0], "_unsorted");
        if (!fs.existsSync(unsortedDir)) fs.mkdirSync(unsortedDir, { recursive: true });
        const filename = `${suggestedName}${ext}`;
        fs.writeFileSync(path.join(unsortedDir, filename), req.body as Buffer);
        return res.json({
          status: "unsorted",
          message: `Không xác định được thư mục (confidence: ${(confidence * 100).toFixed(0)}%). Đã lưu vào _unsorted/`,
          filename,
          path: "_unsorted",
          reason,
          confidence,
          suggestions: parsed.path ? [{ path: parsed.path, name: parsed.name }] : [],
        });
      }

      // Step 2: Save to the classified folder
      const targetDir = path.join(findSourceDir(topicPath) || SOURCE_DIRS[0], topicPath);
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
      const filename = `${suggestedName}${ext}`;
      const targetPath = path.join(targetDir, filename);
      // Avoid overwriting
      let finalPath = targetPath;
      let counter = 1;
      while (fs.existsSync(finalPath)) {
        finalPath = path.join(targetDir, `${suggestedName}-${counter}${ext}`);
        counter++;
      }
      fs.writeFileSync(finalPath, req.body as Buffer);
      const finalFilename = path.basename(finalPath);

      console.log(`[Upload] ${finalFilename} → ${topicPath} (${(confidence * 100).toFixed(0)}%)`);

      res.json({
        status: "classified",
        message: `Đã phân loại vào: ${parsed.name || topicPath}`,
        filename: finalFilename,
        path: topicPath,
        name: parsed.name || topicPath,
        reason,
        confidence,
      });
    } catch (e: any) {
      console.error("[Upload] Error:", e.message?.slice(0, 200));
      res.status(500).json({ error: "Phân loại thất bại: " + (e.message || "unknown") });
    }
  });

  for (const dir of SOURCE_DIRS) {
    app.use("/images", express.static(dir, { maxAge: "1h" }));
  }
  if (SSOT_DIR) {
    app.use("/images", express.static(SSOT_DIR, { maxAge: "1h" }));
  }

  const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
  app.use(vite.middlewares);

  server.listen(PORT, () => {
    console.log(`\n🚀  http://localhost:${PORT}`);
    if (SSOT_DIR) console.log(`📁  ${SSOT_DIR} (SSOT)`);
    console.log(`🎙️  STT: ${DEEPGRAM_KEY ? "Deepgram Nova-2 ✓" : "Web Speech API (miễn phí)"}`);
    console.log(`🧠  Claude: ${process.env.ANTHROPIC_API_KEY ? "✓ (primary)" : "✗"}`);
    console.log(`🧠  Gemini: ${process.env.GEMINI_API_KEY ? "✓ (fallback + embedding)" : "✗"}`);
    console.log(`📊  ${Object.keys(cache).length} topics cached`);
    console.log(`🔍  ${embeddingsCache.length} RAG embeddings`);
    console.log(`📚  ${Object.keys(knowledgeBase).length} topics with knowledge`);
    console.log(`\n💡  POST /api/learn → AI tự học keywords + đọc kiến thức`);
    console.log(`💡  Thêm file .md vào folder chủ đề → tự nhận diện kiến thức`);
    console.log(`💡  Thêm folder/ảnh mới → tự phân tích & hiển thị\n`);
  });
}

startServer().catch(console.error);
