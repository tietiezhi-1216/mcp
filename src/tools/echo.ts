import * as z from "zod/v4";
import type { ToolTextResult } from "@/types/tool";

export const echoTool = {
  name: "echo",
  description: "回显输入文本，用于联调参数解析与工具调用。",
  inputSchema: {
    text: z.string().describe("需要回显的文本"),
  },
  handler: async ({ text }: { text: string }): Promise<ToolTextResult> => {
    return {
      content: [{ type: "text", text }],
    };
  },
};
