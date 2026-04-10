/**
 * Tokenizer unit tests.
 *
 * When jieba is installed (@node-rs/jieba), Chinese tests exercise the real
 * segmentation path. When jieba is unavailable, they exercise the basic fallback.
 */

import { describe, test, expect } from "vitest";
import {
  isLikelyChinese,
  tokenizeForFts,
  tokenizeQuery,
  basicSanitize,
  isJiebaAvailable,
} from "../src/tokenize.js";

// =============================================================================
// isLikelyChinese
// =============================================================================

describe("isLikelyChinese", () => {
  test("returns false for empty string", () => {
    expect(isLikelyChinese("")).toBe(false);
  });

  test("returns true for Chinese text", () => {
    expect(isLikelyChinese("机器学习是人工智能的一个分支")).toBe(true);
    expect(isLikelyChinese("向量数据库")).toBe(true);
  });

  test("returns false for English text", () => {
    expect(isLikelyChinese("machine learning")).toBe(false);
    expect(isLikelyChinese("hello world")).toBe(false);
  });

  test("returns false for short Chinese text below threshold", () => {
    // 2 CJK chars in a long English string — below 15%
    expect(isLikelyChinese("hello world is a test 这是 some more text")).toBe(false);
  });

  test("returns true for mixed Chinese-English text with enough CJK", () => {
    // ~50% CJK characters
    expect(isLikelyChinese("使用BM25进行全文搜索")).toBe(true);
  });

  test("handles mixed content", () => {
    expect(isLikelyChinese("向量 search")).toBe(true);
    expect(isLikelyChinese("BM25 打分")).toBe(true);
  });
});

// =============================================================================
// basicSanitize
// =============================================================================

describe("basicSanitize", () => {
  test("preserves letters and numbers", () => {
    expect(basicSanitize("hello123")).toBe("hello123");
  });

  test("preserves underscores", () => {
    expect(basicSanitize("my_variable")).toBe("my_variable");
  });

  test("preserves apostrophes", () => {
    expect(basicSanitize("don't")).toBe("don't");
  });

  test("lowercases output", () => {
    expect(basicSanitize("Hello")).toBe("hello");
    expect(basicSanitize("MY_VAR")).toBe("my_var");
  });

  test("strips punctuation", () => {
    expect(basicSanitize("hello!")).toBe("hello");
    expect(basicSanitize("test@value")).toBe("testvalue");
  });

  test("preserves unicode letters", () => {
    expect(basicSanitize("café")).toBe("café");
    expect(basicSanitize("日本語")).toBe("日本語");
  });
});

// =============================================================================
// tokenizeForFts
// =============================================================================

describe("tokenizeForFts", () => {
  test("returns empty string for empty input", () => {
    expect(tokenizeForFts("")).toBe("");
  });

  test("tokenizes English text", () => {
    expect(tokenizeForFts("hello world")).toBe("hello world");
  });

  test("lowercases and strips punctuation", () => {
    expect(tokenizeForFts("Hello, World!")).toBe("hello world");
  });

  test("handles multiple spaces", () => {
    expect(tokenizeForFts("  hello   world  ")).toBe("hello world");
  });

  test("segments Chinese text with jieba", () => {
    // With jieba: "机器学习" → "机器 学习"
    // Without jieba: stays as "机器学习"
    const result = tokenizeForFts("机器学习");
    if (isJiebaAvailable()) {
      expect(result).toBe("机器 学习");
    } else {
      expect(result).toBe("机器学习");
    }
  });

  test("segments longer Chinese text", () => {
    const result = tokenizeForFts("机器学习是人工智能的一个分支");
    if (isJiebaAvailable()) {
      expect(result).toBe("机器 学习 是 人工智能 的 一个 分支");
    } else {
      expect(result).toBe("机器学习是人工智能的一个分支");
    }
  });

  test("handles mixed Chinese-English", () => {
    const result = tokenizeForFts("使用BM25进行全文搜索");
    if (isJiebaAvailable()) {
      // jieba preserves original casing for Latin words
      expect(result).toBe("使用 BM25 进行 全文 搜索");
    } else {
      expect(result).toBe("使用bm25进行全文搜索");
    }
  });
});

// =============================================================================
// tokenizeQuery
// =============================================================================

describe("tokenizeQuery", () => {
  test("returns empty array for empty input", () => {
    expect(tokenizeQuery("")).toEqual([]);
  });

  test("splits on whitespace and sanitizes", () => {
    expect(tokenizeQuery("hello world")).toEqual(["hello", "world"]);
  });

  test("strips punctuation and lowercases", () => {
    expect(tokenizeQuery("Hello, World!")).toEqual(["hello", "world"]);
  });

  test("handles multiple spaces", () => {
    expect(tokenizeQuery("  hello   world  ")).toEqual(["hello", "world"]);
  });

  test("segments Chinese with jieba", () => {
    const result = tokenizeQuery("机器学习");
    if (isJiebaAvailable()) {
      expect(result).toEqual(["机器", "学习"]);
    } else {
      expect(result).toEqual(["机器学习"]);
    }
  });
});

// =============================================================================
// isJiebaAvailable
// =============================================================================

describe("isJiebaAvailable", () => {
  test("returns boolean", () => {
    expect(typeof isJiebaAvailable()).toBe("boolean");
  });
});
