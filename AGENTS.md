# AGENTS.md

## 项目概览

本仓库是使用 `bun init` 初始化的 Bun 优先 TypeScript 项目。

- 运行时：Bun（`type: "module"`）
- 入口模块：`index.ts`
- 语言：TypeScript（`tsconfig.json` 启用 `strict`）
- 包管理器：Bun

本仓库对代理的核心要求是：所有开发流程优先使用 Bun 原生 API 与 Bun CLI。

## 初始化与安装命令

- 安装依赖：`bun install`
- 运行入口文件：`bun run index.ts`（或 `bun index.ts`）
- 类型检查（不产物）：`bunx tsc --noEmit`

如果依赖状态不同步，请重新执行 `bun install` 以更新 `bun.lock`。

## 开发工作流

- 实现时保持 Bun 原生优先，除非明确要求，否则不要引入 Node 专属工具链。
- 如 `package.json` 新增 scripts，使用 `bun run <script>` 执行。
- 开发服务或应用时可使用 `bun --hot <file>` 启用热更新。

当前项目结构精简，尚未定义脚本命令，优先直接使用 Bun 命令。

## 测试说明

- 运行全部测试：`bun test`
- 运行指定测试文件：`bun test <path-to-test-file>`
- 按测试名称匹配运行：`bun test -t "<name>"`

测试框架应使用 Bun 测试 API（`import { test, expect } from "bun:test"`）。

## 代码风格与技术约束

- 使用 TypeScript 与 ESM 风格导入。
- 保持 `tsconfig.json` 的严格约束不被削弱。
- 优先使用 Bun API，避免 Node 生态替代方案：
- `Bun.serve()` 替代 Express 类服务器
- `bun:sqlite` 替代 `better-sqlite3`
- `Bun.redis` 替代 `ioredis`
- `Bun.sql` 替代 `pg`/`postgres.js`
- 内置 `WebSocket` 替代 `ws`
- 可行时优先 `Bun.file`，避免手写 `node:fs` 读写
- Bun 会自动加载 `.env`，默认不要引入 `dotenv`。

## 构建与部署

- 使用 `bun build <entry>` 构建 TypeScript/CSS/HTML 入口。
- 示例：`bun build index.ts`

后续如新增部署流程，除维护者明确要求外，生产命令也应保持 Bun 化。

## 提交流程（PR）建议

提交改动前，代理应至少执行：

1. `bun install` (if dependencies changed)
2. `bunx tsc --noEmit`
3. `bun test`

若当前尚无测试用例，至少保证类型检查通过，并为行为变更补充或更新测试。

## 安全注意事项

- 不要提交密钥、令牌等敏感信息，使用环境变量管理。
- API/服务端代码需校验外部输入。
- 依赖保持最小化，能用 Bun 内置能力就不要新增第三方库。

## 常见问题排查

- 如果依赖变更后 `bunx tsc` 失败，请先重跑 `bun install`。
- 如果出现模块解析错误，请检查导入是否符合 ESM 与 bundler 解析规则。
- 如运行异常，先用 `bun index.ts` 直接执行，排除脚本包装层问题。
