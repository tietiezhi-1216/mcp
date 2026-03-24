import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SERVER_INFO } from "@/config";
import { echoTool } from "@/tools/echo";
import { pingTool } from "@/tools/ping";

export const createServer = (): McpServer => {
  const server = new McpServer(SERVER_INFO);

  server.registerTool(
    pingTool.name,
    {
      description: pingTool.description,
      inputSchema: pingTool.inputSchema,
    },
    pingTool.handler
  );

  server.registerTool(
    echoTool.name,
    {
      description: echoTool.description,
      inputSchema: echoTool.inputSchema,
    },
    echoTool.handler
  );

  return server;
};
