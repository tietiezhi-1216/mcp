import * as z from "zod/v4";

const TITLE_LIKE_RE = /(^|\n)\s*第[\d一二三四五六七八九十百千万零〇两]+[章节回卷部篇]/;
const AUTHOR_LIKE_RE = /(^|\n)\s*作者[:：]/;
const PREFACE_LIKE_RE = /(前言|序章|后记|完本感言|上架感言|作者有话说)/;
const URL_LIKE_RE = /(https?:\/\/|www\.)\S+/i;

export const validateChapterDraftTool = {
  name: "validate_chapter_draft",
  description: "对章节草稿做质检检查，返回问题清单与建议，不进行拦截。",
  inputSchema: {
    clean_text: z.string().describe("清洗后的章节文本"),
    min_chars: z.number().int().min(1).optional().describe("建议最小字数，默认 600"),
    max_chars: z.number().int().min(1).optional().describe("建议最大字数，默认 1000"),
  },
  handler: async ({
    clean_text,
    min_chars,
    max_chars,
  }: {
    clean_text: string;
    min_chars?: number;
    max_chars?: number;
  }) => {
    const textContent = (text: string) => ({ type: "text" as const, text });
    const minChars = min_chars ?? 600;
    const maxChars = max_chars ?? 1000;
    const charCount = clean_text.length;

    const issues: string[] = [];
    if (minChars > maxChars) {
      issues.push(`参数异常：min_chars(${minChars}) > max_chars(${maxChars})`);
    }
    if (charCount < minChars || charCount > maxChars) {
      issues.push(`字数不在建议范围：${charCount}（建议 ${minChars}-${maxChars}）`);
    }
    if (TITLE_LIKE_RE.test(clean_text.slice(0, 500))) {
      issues.push("开头疑似包含章节标题");
    }
    if (AUTHOR_LIKE_RE.test(clean_text.slice(0, 500))) {
      issues.push("开头疑似包含作者行");
    }
    if (PREFACE_LIKE_RE.test(clean_text.slice(0, 500))) {
      issues.push("开头疑似包含前言/后记/作者说明");
    }
    if (URL_LIKE_RE.test(clean_text)) {
      issues.push("文本中疑似包含网址");
    }

    const payload = {
      char_count: charCount,
      min_chars: minChars,
      max_chars: maxChars,
      in_range: charCount >= minChars && charCount <= maxChars,
      has_title_like: TITLE_LIKE_RE.test(clean_text.slice(0, 500)),
      has_author_like: AUTHOR_LIKE_RE.test(clean_text.slice(0, 500)),
      has_preface_like: PREFACE_LIKE_RE.test(clean_text.slice(0, 500)),
      has_url_like: URL_LIKE_RE.test(clean_text),
      issues,
      suggestion:
        issues.length === 0
          ? "可保存"
          : "建议继续清洗或调整断点后再保存",
    };

    return {
      content: [textContent(JSON.stringify(payload, null, 2))],
      structuredContent: payload,
    };
  },
};

