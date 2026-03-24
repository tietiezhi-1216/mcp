import * as z from "zod/v4";

const DEFAULT_MAX_LINES = 1;
const MAX_LINES_LIMIT = 20;
const MAX_TARGET_CHARS = 5000;
const DEFAULT_CHUNK_WHEN_NO_LIMIT = 1200;
const SOFT_LOOKBACK = 120;

const getNovelsDir = (): string => {
  return process.env.NOVELS_DIR ?? `${process.cwd()}/novels`;
};

const resolveNovelPath = (novelName: string): string => {
  const name = novelName.trim();
  if (!name) {
    throw new Error("小说名称不能为空");
  }

  if (name.includes("/") || name.includes("\\") || name.includes("..")) {
    throw new Error("小说名称不合法，请仅传入文件名");
  }

  const fileName = name.endsWith(".txt") ? name : `${name}.txt`;
  return `${getNovelsDir()}/${fileName}`;
};

type OutputLine = {
  text: string;
  consumed_chars: number;
  line_start_cursor: number;
  line_end_cursor: number;
};

type ReadNovelPayload = {
  novel_name: string;
  start_cursor: number;
  next_cursor: number;
  total_consumed_chars: number;
  batch_chars: number;
  batch_text: string;
  eof: boolean;
  lines: OutputLine[];
};

const pickSplitOffset = (source: string, desiredOffset: number): number => {
  const effectiveDesired = Math.min(source.length, Math.max(1, desiredOffset));

  const searchStart = Math.max(1, effectiveDesired - SOFT_LOOKBACK);
  const window = source.slice(searchStart, effectiveDesired + 1);

  const findLastIndexBySet = (set: string[]): number => {
    let best = -1;
    for (const ch of set) {
      const idx = window.lastIndexOf(ch);
      if (idx > best) {
        best = idx;
      }
    }
    return best;
  };

  // 1) 优先在换行处切，最接近“行”语义。
  const newlineIdx = findLastIndexBySet(["\n"]);
  if (newlineIdx >= 0) {
    return searchStart + newlineIdx + 1;
  }

  // 2) 句号/问号/感叹号等强语义边界。
  const strongPunctuationIdx = findLastIndexBySet(["。", "！", "？", "!", "?", "…"]);
  if (strongPunctuationIdx >= 0) {
    return searchStart + strongPunctuationIdx + 1;
  }

  // 3) 逗号/分号等弱边界。
  const weakPunctuationIdx = findLastIndexBySet(["，", "、", ",", "；", ";", "：", ":", "）", ")", "”", "\""]);
  if (weakPunctuationIdx >= 0) {
    return searchStart + weakPunctuationIdx + 1;
  }

  // 4) 空白边界。
  const whitespaceIdx = findLastIndexBySet([" ", "\t"]);
  if (whitespaceIdx >= 0) {
    return searchStart + whitespaceIdx + 1;
  }

  // 5) 实在找不到合适边界，硬切。
  return effectiveDesired;
};

export const readNovelLineTool = {
  name: "read_novel_line",
  description:
    "按游标增量读取小说文本。输入小说名和 cursor，每次返回一到多行文本及累计字符消耗。",
  inputSchema: {
    novel_name: z.string().describe("小说名称（默认按 novels/<name>.txt 查找）"),
    cursor: z.number().int().min(0).describe("读取起始字符索引，首次传 0"),
    max_lines: z
      .number()
      .int()
      .min(1)
      .max(MAX_LINES_LIMIT)
      .optional()
      .describe(`本次最多返回行数，默认 ${DEFAULT_MAX_LINES}，最大 ${MAX_LINES_LIMIT}`),
    target_chars: z
      .number()
      .int()
      .min(1)
      .max(MAX_TARGET_CHARS)
      .optional()
      .describe(`本次目标读取字符数，达到后提前停止，最大 ${MAX_TARGET_CHARS}`),
  },
  handler: async ({
    novel_name,
    cursor,
    max_lines,
    target_chars,
  }: {
    novel_name: string;
    cursor: number;
    max_lines?: number;
    target_chars?: number;
  }) => {
    const textContent = (text: string) => ({ type: "text" as const, text });

    try {
      const novelPath = resolveNovelPath(novel_name);
      const novelFile = Bun.file(novelPath);

      if (!(await novelFile.exists())) {
        return {
          isError: true,
          content: [
            textContent(`未找到小说文件：${novelPath}`),
          ],
        };
      }

      const fullText = await novelFile.text();
      if (cursor > fullText.length) {
        return {
          isError: true,
          content: [
            textContent(`cursor 越界：${cursor}，当前文本长度为 ${fullText.length}`),
          ],
        };
      }

      const startCursor = cursor;
      const lineLimit = max_lines ?? DEFAULT_MAX_LINES;
      const targetChars = target_chars ?? Number.MAX_SAFE_INTEGER;
      const lines: OutputLine[] = [];
      let currentCursor = startCursor;

      while (
        lines.length < lineLimit &&
        currentCursor < fullText.length &&
        currentCursor - startCursor < targetChars
      ) {
        const lineStartCursor = currentCursor;
        const consumed = currentCursor - startCursor;
        const remainingBudget =
          targetChars === Number.MAX_SAFE_INTEGER
            ? DEFAULT_CHUNK_WHEN_NO_LIMIT
            : Math.max(1, targetChars - consumed);
        const desiredEnd = Math.min(fullText.length, currentCursor + remainingBudget);
        const localSource = fullText.slice(currentCursor, desiredEnd);

        let splitOffset = pickSplitOffset(localSource, localSource.length);
        if (splitOffset <= 0) {
          splitOffset = Math.min(localSource.length, remainingBudget);
        }
        currentCursor = currentCursor + splitOffset;

        let rawChunk = fullText.slice(lineStartCursor, currentCursor);
        if (rawChunk.endsWith("\n")) {
          rawChunk = rawChunk.slice(0, -1);
        }
        if (rawChunk.endsWith("\r")) {
          rawChunk = rawChunk.slice(0, -1);
        }

        lines.push({
          text: rawChunk,
          consumed_chars: currentCursor - startCursor,
          line_start_cursor: lineStartCursor,
          line_end_cursor: currentCursor,
        });
      }

      const payload: ReadNovelPayload = {
        novel_name,
        start_cursor: startCursor,
        next_cursor: currentCursor,
        total_consumed_chars: currentCursor - startCursor,
        batch_chars: currentCursor - startCursor,
        batch_text: lines.map((line) => line.text).join("\n"),
        eof: currentCursor >= fullText.length,
        lines,
      };

      return {
        content: [textContent(JSON.stringify(payload, null, 2))],
        structuredContent: payload,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "未知错误";
      return {
        isError: true,
        content: [textContent(`读取失败：${message}`)],
      };
    }
  },
};
