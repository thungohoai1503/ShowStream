#!/usr/bin/env node
/**
 * Phát hiện regex dùng \b với chữ tiếng Việt có dấu.
 *
 * VÌ SAO CẦN: trong JavaScript, \b là ranh giới giữa ký tự [A-Za-z0-9_] và ký tự
 * khác. Chữ tiếng Việt có dấu (à, ó, ế, đ, ấ...) KHÔNG thuộc nhóm đó, nên:
 *
 *   /\bvà\b/.test("mẫu gì và giá bao nhiêu")   → false   (à ở cuối)
 *   /\bđó\b/.test("lô đó giá bao nhiêu")       → false   (đ ở đầu, ó ở cuối)
 *   /\bcòn\b/.test("còn lô 24 thì sao")        → true    (c đầu, n cuối: ASCII)
 *
 * Lỗi này IM LẶNG — không ném exception, chỉ âm thầm không khớp. Nguy hiểm nhất
 * là khi một phần alternation vẫn chạy (như "này|kia|vậy" chạy còn "đó|nó|thế"
 * trượt), khiến tính năng trông như đang hoạt động.
 *
 * CÁCH SỬA: thay \b bằng ranh giới khoảng trắng tường minh
 *   /(?:^|\s)(và|đó|nó)(?=\s|$|[,.?!])/i
 *
 * Chạy:  npm run check:regex
 * Exit code 1 nếu phát hiện lỗi (dùng được trong pre-commit / CI).
 */
import fs from "fs";
import path from "path";

const ROOT = process.argv[2] || process.cwd();
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "build", "coverage"]);
const EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs"]);
const SELF = path.basename(new URL(import.meta.url).pathname);

const VN = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const isWordChar = (c) => !!c && /[A-Za-z0-9_]/.test(c);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") && e.name !== ".claude") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p, out); }
    else if (EXTS.has(path.extname(e.name)) && e.name !== SELF) out.push(p);
  }
  return out;
}

/** Tách các regex literal /.../ trên một dòng (bỏ qua comment và phép chia) */
function findRegexLiterals(line) {
  const out = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] !== "/") continue;
    if (line[i + 1] === "/" || line[i + 1] === "*") break;
    let j = i + 1, inClass = false, esc = false, closed = false;
    for (; j < line.length; j++) {
      const c = line[j];
      if (esc) { esc = false; continue; }
      if (c === "\\") { esc = true; continue; }
      if (c === "[") inClass = true;
      else if (c === "]") inClass = false;
      else if (c === "/" && !inClass) { closed = true; break; }
    }
    if (closed && j > i + 1) { out.push({ src: line.slice(i, j + 1), body: line.slice(i + 1, j) }); i = j; }
  }
  return out;
}

function readGroup(re, start) {
  let depth = 0;
  for (let i = start; i < re.length; i++) {
    if (re[i] === "\\") { i++; continue; }
    if (re[i] === "(") depth++;
    else if (re[i] === ")") { depth--; if (depth === 0) return re.slice(start, i + 1); }
  }
  return null;
}

/** Các nhánh có thể xuất hiện ngay SAU vị trí p */
function branchesAfter(re, p) {
  let s = p;
  while (s < re.length && re[s] === "?") s++;
  if (re[s] === "(") {
    const g = readGroup(re, s);
    if (!g) return [];
    return g.slice(1, -1).replace(/^\?:/, "").split("|");
  }
  return [re.slice(s)];
}

/** Các nhánh có thể xuất hiện ngay TRƯỚC vị trí p */
function branchesBefore(re, p) {
  if (re[p - 1] === ")") {
    let depth = 0;
    for (let i = p - 1; i >= 0; i--) {
      if (re[i] === ")") depth++;
      else if (re[i] === "(") { depth--; if (depth === 0) return re.slice(i + 1, p - 1).replace(/^\?:/, "").split("|"); }
    }
    return [];
  }
  return [re.slice(0, p)];
}

const firstReal = (s) => { const m = s.match(/[^\\^(?:\[]/); return m ? m[0] : ""; };
const lastReal = (s) => { const m = s.replace(/[)$?*+]+$/, "").match(/([^\\])$/); return m ? m[1] : ""; };

function checkRegex(body) {
  const problems = [];
  for (let i = 0; i < body.length - 1; i++) {
    if (body[i] !== "\\" || body[i + 1] !== "b") continue;
    if (i > 0 && body[i - 1] === "\\") continue; // \\b = dấu backslash thật
    for (const b of branchesAfter(body, i + 2)) {
      const c = firstReal(b);
      if (c && VN.test(c) && !isWordChar(c)) problems.push(`"${b.slice(0, 14)}" bắt đầu bằng "${c}"`);
    }
    for (const b of branchesBefore(body, i)) {
      const c = lastReal(b);
      if (c && VN.test(c) && !isWordChar(c)) problems.push(`"${b.slice(-14)}" kết thúc bằng "${c}"`);
    }
  }
  return [...new Set(problems)];
}

// ── Tự kiểm tra: nếu scanner hỏng thì phải biết ngay ──
const SELF_TESTS = [
  ["\\bvà\\b", true], ["\\bđó\\b", true], ["\\b(này|đó|nó)\\b", true],
  ["\\bcòn\\b", false], ["\\bcosmo\\b", false], ["(?:^|\\s)và(?=\\s|$)", false],
];
const selfFail = SELF_TESTS.filter(([re, shouldFlag]) => (checkRegex(re).length > 0) !== shouldFlag);
if (selfFail.length) {
  console.error("⛔ Scanner tự kiểm tra THẤT BẠI:", selfFail.map(([r]) => r).join(", "));
  process.exit(2);
}

// ── Quét ──
const files = walk(ROOT);
let bad = 0;
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const { src, body } of findRegexLiterals(line)) {
      if (!body.includes("\\b")) continue;
      const problems = checkRegex(body);
      if (!problems.length) continue;
      bad++;
      console.log(`\n❌ ${rel}:${idx + 1}`);
      console.log(`   ${src.slice(0, 130)}`);
      for (const p of problems) console.log(`      ↳ ${p} → \\b không khớp`);
    }
  });
}

if (bad) {
  console.log(`\n=> ${bad} regex hỏng. Thay \\b bằng (?:^|\\s)...(?=\\s|$|[,.?!])`);
  process.exit(1);
}
console.log(`✅ Quét ${files.length} file — không có \\b nào dùng sai với chữ tiếng Việt`);
