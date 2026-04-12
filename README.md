# LI.FI Hackathon Frontend + Fullstack-B API

这个仓库现在包含两层能力�?- 前端原型框架（React + Vite�?- 全栈 B 中间件（Express），用于 LI.FI API 转发�?Snapshot 提案提交

## 1. 快速启�?
前置要求�?- Node.js 18+

安装依赖�?```bash
npm install
```

启动前端�?```bash
npm run dev
```

启动后端 API（全�?B）：
```bash
npm run dev:api
```

默认地址�?- 前端：`http://localhost:3000`
- 后端：`http://localhost:8787`

## 2. 环境变量

复制 `.env.example` �?`.env.local` 并填写：

前端相关�?- `VITE_LIFI_BASE_URL`：前�?LI.FI 基础地址（默认开发环境可�?`/api/lifi`�?- `VITE_API_BASE_URL`：前端访问后�?API 的地址（默�?`http://localhost:8787`�?
后端 LI.FI 代理�?- `API_PORT`
- `LIFI_BASE_URL`
- `LIFI_TIMEOUT_MS`

后端 Snapshot�?- `SNAPSHOT_HUB_URL`
- `SNAPSHOT_SPACE`
- `SNAPSHOT_PRIVATE_KEY`
- `SNAPSHOT_CHAIN_ID`
- `SAFE_ADDRESS`
- `OSNAP_PLUGIN_NAME`
- `SNAPSHOT_APP_NAME`

## 3. 全栈 B API 列表

LI.FI 代理�?- `GET /api/lifi/chains`
- `GET /api/lifi/tokens`
- `GET /api/lifi/tools`
- `GET /api/lifi/connections`
- `GET /api/lifi/quote`
- `GET /api/lifi/status`
- `POST /api/lifi/advanced/routes`

Snapshot�?- `GET /api/snapshot/health`
- `POST /api/snapshot/proposals/preview`
- `POST /api/snapshot/proposals/create`

健康检查：
- `GET /api/health`

## 4. 前端入口

策略页中已加入全�?B 操作链路�?- 先跑 LI.FI：`Find Best Yield` + `Optimize All Assets`
- 再点 `Generate Payload`
- 最后点 `Submit Snapshot`

页面会展示：
- 生成�?proposal input/payload
- 提交后的返回结果（成功或错误�?
## 5. 文档

详细交接请看�?- `docs/fullstack-b-handoff.md`
- `docs/reference-alignment.md` (LI.FI examples + Scaffold-ETH 2 �Ա��¼)

## 6. One-Command Startup

```bash
npm run dev:all
```

Optional custom ports (PowerShell):

```powershell
$env:WEB_PORT="3010"; $env:API_PORT="8790"; npm run dev:all
```

## 8. Foundation Upgrade Notes

- Web3 foundation now uses `wagmi + viem` under Vite runtime.
- LI.FI page imports are routed through:
  - `@/features/lifi/api/hooks`
  - `@/features/lifi/model/types`
- Architecture reference:
  - `docs/foundation-architecture.md`

## 7. Delivery Domain (Team QA)

- Primary domain: `https://lifi.jese1357.xyz`
- Fallback Pages domain: `https://9dd11288.lifi-jese1357-frontend.pages.dev`

Notes:
- Local `npm run dev` supports hot reload, but remote domain will not auto-update.
- To publish latest frontend changes, run:

```bash
npm run build
npx wrangler pages deploy dist --project-name lifi-jese1357-frontend
```

Proxy and IP notes:
- Do not bind this Pages site to your local machine IP.
- Team members can access via the domain above (subject to local DNS/proxy policy).

