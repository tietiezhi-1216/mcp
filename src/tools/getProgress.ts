import * as z from "zod/v4";

const getOutputDir = (): string => {
  return process.env.CHAPTERS_DIR ?? `${process.cwd()}/chapters`;
};

const getNovelsDir = (): string => {
  return process.env.NOVELS_DIR ?? `${process.cwd()}/novels`;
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

type ChapterMeta = {
  chapter_no: number;
  start_cursor: number;
  end_cursor: number;
  chapter_chars: number;
  split_reason: string;
  raw_file: string;
  clean_file: string;
};

export const getProgressTool = {
  name: "get_progress",
  description: "读取当前小说切分进度，返回下一章节号与下一游标。",
  inputSchema: {
    novel_name: z.string().describe("小说名称"),
  },
  handler: async ({ novel_name }: { novel_name: string }) => {
    const textContent = (text: string) => ({ type: "text" as const, text });

    try {
      const safeNovelName = sanitizeNovelName(novel_name);
      const chapterDir = `${getOutputDir()}/${safeNovelName}`;
      const metaPath = `${chapterDir}/index.jsonl`;
      const novelPath = `${getNovelsDir()}/${safeNovelName}.txt`;

      const metaFile = Bun.file(metaPath);
      const hasMeta = await metaFile.exists();
      let items: ChapterMeta[] = [];

      if (hasMeta) {
        const raw = await metaFile.text();
        items = raw
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => JSON.parse(line) as ChapterMeta);
      }

      const last = items.length > 0 ? items[items.length - 1] : null;
      const nextChapterNo = last ? last.chapter_no + 1 : 1;
      const nextCursor = last ? last.end_cursor : 0;

      const novelFile = Bun.file(novelPath);
      const novelExists = await novelFile.exists();
      const novelLength = novelExists ? (await novelFile.text()).length : null;

      const payload = {
        novel_name: safeNovelName,
        saved_chapters: items.length,
        next_chapter_no: nextChapterNo,
        next_cursor: nextCursor,
        last_chapter: last,
        novel_exists: novelExists,
        novel_length: novelLength,
      };

      return {
        content: [textContent(JSON.stringify(payload, null, 2))],
        structuredContent: payload,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "未知错误";
      return {
        isError: true,
        content: [textContent(`读取进度失败：${message}`)],
      };
    }
  },
};

