# mcp（Bun + MCP 标准 stdio）

这是一个基于 Bun 的 MCP 基础项目框架，使用标准 `stdio` 传输协议，适合接入 Claude Desktop / Cursor 等 MCP 客户端。

## 安装依赖

```bash
bun install
```

## 启动方式

开发模式（热更新）：

```bash
bun run dev
```

标准启动：

```bash
bun run start
```

## 当前内置工具

- `ping`：连通性检查，返回 `pong`
- `echo`：回显输入文本

## 目录结构

```txt
.
├── index.ts              # 根入口，启动 MCP 服务
└── src
    ├── main.ts           # stdio transport 启动逻辑
    ├── server.ts         # MCP Server 创建与工具注册
    ├── config.ts         # 服务基础配置（name/version）
    ├── tools
    │   ├── ping.ts       # ping 工具
    │   └── echo.ts       # echo 工具
    └── types
        └── tool.ts       # 工具返回类型
```

## 类型检查

```bash
bunx tsc --noEmit
```
