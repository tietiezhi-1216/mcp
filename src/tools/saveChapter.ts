import * as z from "zod/v4";

const getOutputDir = (): string => {
  return process.env.CHAPTERS_DIR ?? `${process.cwd()}/chapters`;
};

const sanitizeNovelName = (novelName: string): string => {
  const name = novelName.trim();
  if (!name) {
    throw new Error("小说名称不能为空");
  }
  if (name.includes("/") || name.includes("\\") || name.includes("..")) {
    throw new Error("小说名称不合法，请仅传入安全名称");
  }
  return name;
};

const padChapterNo = (chapterNo: number): string => {
  return String(chapterNo).padStart(4, "0");
};

const CHAPTER_TITLE_RE = /^\s*第[\d一二三四五六七八九十百千万零〇两]+[章节回卷部篇][^\n]*$/;
const AUTHOR_NOTE_RE = /(作者[有话说]?|前言|序章|完本感言|上架感言|后记)/;

const hasDisallowedLeadingLines = (text: string): { bad: boolean; reason: string } => {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 8);

  for (const line of lines) {
    if (CHAPTER_TITLE_RE.test(line)) {
      return { bad: true, reason: `clean_text 前部包含章节标题行：${line}` };
    }
    if (AUTHOR_NOTE_RE.test(line)) {
      return { bad: true, reason: `clean_text 前部包含疑似作者说明：${line}` };
    }
    if (line.startsWith("《") && line.endsWith("》")) {
      return { bad: true, reason: `clean_text 前部包含书名壳：${line}` };
    }
  }

  return { bad: false, reason: "" };
};

const hasDisallowedLeadingBlock = (text: string): { bad: boolean; reason: string } => {
  const head = text.slice(0, 400).trim();
  if (!head) {
    return { bad: true, reason: "clean_text 为空" };
  }

  const patterns: Array<{ re: RegExp; label: string }> = [
    { re: /《[^》]+》/, label: "书名壳" },
    { re: /作者[:：]/, label: "作者行" },
    { re: /第[\d一二三四五六七八九十百千万零〇两]+[章节回卷部篇]/, label: "章节标题" },
    { re: /(前言|序章|后记|完本感言|上架感言|作者有话说)/, label: "作者说明" },
  ];

  for (const item of patterns) {
    if (item.re.test(head)) {
      return { bad: true, reason: `clean_text 前 400 字包含${item.label}` };
    }
  }

  return { bad: false, reason: "" };
};

export const saveChapterTool = {
  name: "save_chapter",
  description: "保存切分后的章节内容到本地文件，并记录章节元信息。",
  inputSchema: {
    novel_name: z.string().describe("小说名称"),
    chapter_no: z.number().int().min(1).describe("章节序号，从 1 开始"),
    start_cursor: z.number().int().min(0).describe("章节起始 cursor"),
    end_cursor: z.number().int().min(0).describe("章节结束 cursor"),
    chapter_chars: z.number().int().min(1).describe("章节字数"),
    min_chars: z.number().int().min(1).optional().describe("章节最小字数，默认 600"),
    max_chars: z.number().int().min(1).optional().describe("章节最大字数，默认 1000"),
    allow_out_of_range: z
      .boolean()
      .optional()
      .describe("是否允许超出字数范围（默认 true）"),
    enforce_clean_guard: z
      .boolean()
      .optional()
      .describe("是否启用 clean_text 前部杂质拦截（默认 false）"),
    split_reason: z.string().optional().describe("切分理由"),
    raw_text: z.string().describe("原始章节正文（未清洗）"),
    clean_text: z.string().describe("清洗后的章节正文"),
  },
  handler: async ({
    novel_name,
    chapter_no,
    start_cursor,
    end_cursor,
    chapter_chars,
    min_chars,
    max_chars,
    allow_out_of_range,
    enforce_clean_guard,
    split_reason,
    raw_text,
    clean_text,
  }: {
    novel_name: string;
    chapter_no: number;
    start_cursor: number;
    end_cursor: number;
    chapter_chars: number;
    min_chars?: number;
    max_chars?: number;
    allow_out_of_range?: boolean;
    enforce_clean_guard?: boolean;
    split_reason?: string;
    raw_text: string;
    clean_text: string;
  }) => {
    const textContent = (text: string) => ({ type: "text" as const, text });

    try {
      const minChars = min_chars ?? 600;
      const maxChars = max_chars ?? 1000;
      const allowOutOfRange = allow_out_of_range ?? true;
      const enforceCleanGuard = enforce_clean_guard ?? false;

      if (minChars > maxChars) {
        return {
          isError: true,
          content: [textContent(`参数错误：min_chars(${minChars}) 不能大于 max_chars(${maxChars})`)],
        };
      }

      if (end_cursor < start_cursor) {
        return {
          isError: true,
          content: [textContent("end_cursor 不能小于 start_cursor")],
        };
      }
      if (chapter_chars !== clean_text.length) {
        return {
          isError: true,
          content: [textContent(`chapter_chars 与 clean_text 长度不一致：${chapter_chars} != ${clean_text.length}`)],
        };
      }
      if (!allowOutOfRange && (chapter_chars < minChars || chapter_chars > maxChars)) {
        return {
          isError: true,
          content: [
            textContent(
              `chapter_chars 不在范围内：${chapter_chars}，要求 ${minChars}-${maxChars}。如为最后一章可设置 allow_out_of_range=true`
            ),
          ],
        };
      }
      if (enforceCleanGuard) {
        const guard = hasDisallowedLeadingLines(clean_text);
        if (guard.bad) {
          return {
            isError: true,
            content: [textContent(`clean_text 质检未通过：${guard.reason}`)],
          };
        }
        const blockGuard = hasDisallowedLeadingBlock(clean_text);
        if (blockGuard.bad) {
          return {
            isError: true,
            content: [textContent(`clean_text 质检未通过：${blockGuard.reason}`)],
          };
        }
      }

      const safeNovelName = sanitizeNovelName(novel_name);
      const novelDir = `${getOutputDir()}/${safeNovelName}`;
      await Bun.$`mkdir -p ${novelDir}`.quiet();

      const chapterId = padChapterNo(chapter_no);
      const rawFilePath = `${novelDir}/${chapterId}.raw.txt`;
      const cleanFilePath = `${novelDir}/${chapterId}.clean.txt`;
      const metaFilePath = `${novelDir}/index.jsonl`;

      const header =
        `# 第 ${chapter_no} 章\n` +
        `start_cursor: ${start_cursor}\n` +
        `end_cursor: ${end_cursor}\n` +
        `chapter_chars: ${chapter_chars}\n` +
        `split_reason: ${split_reason ?? ""}\n\n`;

      await Bun.write(rawFilePath, `${header}${raw_text}`);
      await Bun.write(cleanFilePath, `${header}${clean_text}`);

      const meta = {
        chapter_no,
        start_cursor,
        end_cursor,
        chapter_chars,
        split_reason: split_reason ?? "",
        raw_file: rawFilePath,
        clean_file: cleanFilePath,
      };
      const metaFile = Bun.file(metaFilePath);
      const previous = (await metaFile.exists()) ? await metaFile.text() : "";
      const lines = previous
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length > 0) {
        const lastLine = lines.at(-1);
        if (!lastLine) {
          return {
            isError: true,
            content: [textContent("索引文件状态异常，无法读取最后一章信息")],
          };
        }
        const last = JSON.parse(lastLine) as {
          chapter_no: number;
          end_cursor: number;
        };
        if (chapter_no !== last.chapter_no + 1) {
          return {
            isError: true,
            content: [textContent(`章节号不连续：期望 ${last.chapter_no + 1}，实际 ${chapter_no}`)],
          };
        }
        if (start_cursor !== last.end_cursor) {
          return {
            isError: true,
            content: [textContent(`start_cursor 不连续：期望 ${last.end_cursor}，实际 ${start_cursor}`)],
          };
        }
      }
      await Bun.write(metaFilePath, `${previous}${JSON.stringify(meta)}\n`);

      return {
        content: [
          textContent(
            JSON.stringify(
              {
                success: true,
                novel_name: safeNovelName,
                chapter_no,
                raw_file: rawFilePath,
                clean_file: cleanFilePath,
                meta_file: metaFilePath,
              },
              null,
              2
            )
          ),
        ],
        structuredContent: {
          success: true,
          novel_name: safeNovelName,
          chapter_no,
          raw_file: rawFilePath,
          clean_file: cleanFilePath,
          meta_file: metaFilePath,
        },
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "未知错误";
      return {
        isError: true,
        content: [textContent(`保存章节失败：${message}`)],
      };
    }
  },
};
