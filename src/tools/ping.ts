import type { ToolTextResult } from "@/types/tool";

export const pingTool = {
  name: "ping",
  description: "基础连通性测试，返回 pong。",
  inputSchema: {},
  handler: async (): Promise<ToolTextResult> => {
    return {
      content: [{ type: "text", text: "pong" }],
    };
  },
};
