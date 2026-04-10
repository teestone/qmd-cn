/**
 * tokenize.ts - Tokenization abstraction layer for FTS5 indexing and querying.
 *
 * Provides Chinese-aware tokenization using jieba, with automatic fallback
 * to the existing basic tokenizer when jieba is unavailable.
 *
 * Priority: @node-rs/jieba > nodejieba > basic (existing sanitizeFTS5Term)
 */

// ---------------------------------------------------------------------------
// Capability probe — top-level await (same pattern as db.ts)
// ---------------------------------------------------------------------------

type JiebaCutFn = (text: string, hmm?: boolean) => string[];

let _jiebaCut: JiebaCutFn | null = null;
let _jiebaAvailable = false;

// Environment variable override to force-disable jieba
if (process.env.QMD_DISABLE_JIEBA !== "1") {
  // Try @node-rs/jieba first (preferred)
  try {
    const jiebaMod = await import("@node-rs/jieba");
    const dictMod = await import("@node-rs/jieba/dict");
    const jieba = new jiebaMod.Jieba();
    jieba.loadDict(dictMod.dict);
    _jiebaCut = (text: string, _hmm?: boolean) => jieba.cut(text);
    _jiebaAvailable = true;
  } catch {
    // @node-rs/jieba not installed — try fallback
    try {
      const jieba = await import("nodejieba");
      _jiebaCut = (text: string, hmm?: boolean) => jieba.cut(text, hmm ?? true);
      _jiebaAvailable = true;
    } catch {
      // Neither available — will use basic tokenizer
    }
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Returns true when jieba is available and enabled.
 */
export function isJiebaAvailable(): boolean {
  return _jiebaAvailable;
}

/**
 * Detect whether text contains enough CJK characters to warrant jieba tokenization.
 * Uses a simple heuristic: if >15% of characters are CJK Unified Ideographs.
 */
export function isLikelyChinese(text: string): boolean {
  if (!text) return false;
  let cjk = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||   // CJK Unified Ideographs
      (code >= 0x3400 && code <= 0x4dbf) ||   // CJK Extension A
      (code >= 0xf900 && code <= 0xfaff)       // CJK Compatibility Ideographs
    ) {
      cjk++;
    }
  }
  return cjk / text.length > 0.15;
}

/**
 * Tokenize text for FTS5 index storage.
 *
 * - Chinese text: jieba cut with HMM, filtered (no whitespace/punctuation tokens)
 * - Non-Chinese text: split on whitespace, apply sanitizeFTS5Term semantics
 *
 * Returns tokens joined by spaces — ready for direct insertion into FTS columns.
 */
export function tokenizeForFts(text: string): string {
  if (!text) return "";

  if (_jiebaAvailable && isLikelyChinese(text)) {
    const tokens = _jiebaCut!(text, true);
    return tokens
      .filter(t => t.trim().length > 0)
      .filter(t => !/^[\s\p{P}]+$/u.test(t))   // remove pure punctuation
      .join(" ");
  }

  // Basic path: lowercase, keep letters/numbers/underscores/apostrophes
  return basicTokenize(text);
}

/**
 * Tokenize a user query for FTS5 matching.
 *
 * Uses the same tokenizer as `tokenizeForFts` to ensure query/document
 * token alignment.
 */
export function tokenizeQuery(text: string): string[] {
  if (!text) return [];

  if (_jiebaAvailable && isLikelyChinese(text)) {
    const tokens = _jiebaCut!(text, true);
    return tokens
      .map(t => t.trim())
      .filter(t => t.length > 0)
      .filter(t => !/^[\s\p{P}]+$/u.test(t));
  }

  // Basic path: split on whitespace, sanitize each term
  return text.split(/\s+/)
    .map(t => basicSanitize(t))
    .filter(t => t.length > 0);
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Basic tokenization for non-Chinese text — mirrors existing sanitizeFTS5Term behavior.
 */
function basicTokenize(text: string): string {
  return text
    .split(/\s+/)
    .map(t => basicSanitize(t))
    .filter(t => t.length > 0)
    .join(" ");
}

/**
 * Keep letters, numbers, underscores, apostrophes. Lowercase.
 * Mirrors the existing sanitizeFTS5Term regex.
 */
export function basicSanitize(term: string): string {
  return term.replace(/[^\p{L}\p{N}'_]/gu, "").toLowerCase();
}
