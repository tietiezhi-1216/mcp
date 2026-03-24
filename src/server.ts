import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SERVER_INFO } from "@/config";
import { getProgressTool } from "@/tools/getProgress";
import { readNovelLineTool } from "@/tools/readNovelLine";
import { saveChapterTool } from "@/tools/saveChapter";
import { validateChapterDraftTool } from "@/tools/validateChapterDraft";

export const createServer = (): McpServer => {
  const server = new McpServer(SERVER_INFO);

  server.registerTool(
    readNovelLineTool.name,
    {
      description: readNovelLineTool.description,
      inputSchema: readNovelLineTool.inputSchema,
    },
    readNovelLineTool.handler
  );

  server.registerTool(
    getProgressTool.name,
    {
      description: getProgressTool.description,
      inputSchema: getProgressTool.inputSchema,
    },
    getProgressTool.handler
  );

  server.registerTool(
    validateChapterDraftTool.name,
    {
      description: validateChapterDraftTool.description,
      inputSchema: validateChapterDraftTool.inputSchema,
    },
    validateChapterDraftTool.handler
  );

  server.registerTool(
    saveChapterTool.name,
    {
      description: saveChapterTool.description,
      inputSchema: saveChapterTool.inputSchema,
    },
    saveChapterTool.handler
  );

  return server;
};
