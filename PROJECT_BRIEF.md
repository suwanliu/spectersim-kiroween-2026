# Kiroween 2026 — SpecterSim (`Skeleton Crew` 一鱼三吃作战手册)

> **新会话启动必读**：本目录是全新独立的 **Kiroween 2026 Hackathon (`Skeleton Crew` 赛道)** 项目工作区，同时兼容 **make.fun 两场低竞争模拟游戏赛**。请先阅读本文件与 `.kiro/` 下全部文档，再开始编码。

---

## 1. 硬性时间线（2026-12-03 起）

| 截止时间 (UTC) | 北京时间 | 目标赛事 | 状态 / 备注 |
| :--- | :--- | :--- | :--- |
| `2026-12-04 02:00` | `12-04 10:00` | `make.fun` `best-colony-sim-game-20261203-0200` | 可选（`$1.00 USDC` Solana 报名费，Top 50 付费，35 人报名） |
| `2026-12-04 04:00` | `12-04 12:00` | `make.fun` `best-tycoon-game-20261203-0400` | 可选（`$0.25 USDC` Solana 报名费，Top 50 付费，34 人报名） |
| `2026-12-04 12:00` | `12-04 20:00` | `make.fun` `nonogram-solver-01-run-20261202` | 已 100% 1-CPU Docker 验完（`/home/ubuntu/.makefun/work/nonogram-solver-01-run-20261202/dist_final/`），2 分钟压哨交 |
| **`2026-12-04 22:00`** | **`12-05 06:00`** | **Kiroween 2026 Hackathon (Devpost)** | **主线还愿 + 冲 Skeleton Crew ($5k) + Bonus Blog (2,000 Kiro credits) + Best Demo ($1k)** |

---

## 2. 官方硬合规红线（Stage One Pass/Fail，缺一即淘汰）

### Kiroween 2026 (https://kiroween.devpost.com/rules)
1. **全新项目**：2026-10-30 后新建的独立**公开 GitHub 仓库**（不能是 GitLab/Bitbucket）。
2. **开源协议**：根目录必须有 GitHub 可自动识别的 `LICENSE`（已预置 MIT）。
3. **`/.kiro` 目录必须公开提交**：**严禁将 `.kiro/` 加入 `.gitignore`**；必须真实包含 Specs、Steering、Hooks、Custom Agents 等 Kiro 实战产物，且真实使用 `kiro-cli` 参与构建。
4. **`Skeleton Crew` 赛道专属要求**：仓库必须包含 **1 个精炼通用的核心骨架** + **2 个独立应用文件夹**，展示骨架的多用途灵活性：
   - `packages/sim-core/`：通用 2D 网格、时间循环、经济系统、实体 A\* 寻路、事件总线与存档骨架。
   - `apps/crypt-colony/`：**Crypt Colony**（幽灵殖民地模拟）。
   - `apps/phantom-tycoon/`：**Phantom Tycoon**（幽灵大亨经营）。
5. **可访问 Live App URL**：零后端纯静态打包（`base: './'`），部署到 GitHub Pages，免登录秒开，评审期内永不宕机。
6. **英文交付物**：
   - `< 3 分钟` 公开 YouTube Demo 视频（展示两个应用真实运行 + 骨架复用 + Kiro 开发流，无版权音乐/素材）。
   - 深度 Kiro 使用 Write-up（逐项覆盖 CLI/IDE、Specs vs Vibe Coding、Steering、Hooks、Custom Agents、PBT）。
   - **Bonus Blog Prize（100 名 × 2,000 Kiro credits）**：在 Dev.to / Hashnode / Medium 发一篇公开英文博客，必须明确写明 *"written as part of the Kiroween 2026 hackathon"*。

### make.fun 两场游戏赛（可选叠加）
- 均为纯静态文件 `game/index.html`（**零外网请求**，桌面 Chrome 直接打开可玩）+ `vendor/makefun-game.ts`（从 kit 原样复制）+ `main.ts`（Node 22）+ `3–4 张` 实机截图（`screenshots/`）+ AI coding transcripts。
- **Colony Sim 截图必备 5 要素**：俯视定居点房间/地块、命名殖民者正在干活、资源计数、地图上打开的建造菜单、天数/季节显示。
- **Tycoon 截图必备 6 要素**：标题界面、可建造槽位地块、至少 3 种带造价的建筑、金钱和天数计数器、顾客/员工视图、利润结算界面。
- 钱包提示：make.fun 绑定地址为 Solana `AuiNR5eArKGjRsYydTvqk4Zw5Cn1PH8fyoBzuQRRa2tu`（GoFrantic 余额在 Base 链 USDC，跨 `$3–$5` 到 Solana USDC + `$1` SOL 即可支付）。

---

## 3. 三模型黄金分工流水线

| 阶段 | 负责模型 / 工具 | 核心职责 |
| :--- | :--- | :--- |
| **1. 规范与美术宪法** | **Kiro (`claude-opus-5.5`)** | 通过 `kiro-cli` 完善 `.kiro/specs/`、`design.md`、配色/Canvas 美术渲染策略，确保无廉价 AI 模板味。 |
| **2. 核心骨架与双应用开发** | **Codex (`gpt-6.2-sol`)** | 实现 `packages/sim-core`、`apps/crypt-colony`、`apps/phantom-tycoon`、WebAudio 程序化音效、`Vitest + fast-check` 属性测试（PBT）、Vite 静态构建与 Playwright 自动截屏脚本。 |
| **3. 视觉验收闭环（2 轮）** | **Antigravity (`Gemini`)** | 直接读取 Playwright 生成的 1280×720 实机截图，像素级挑刺（重叠/对比度/辨识度/HUD 遮挡），驱动 Codex 精修直到达到独立游戏水准。 |
| **4. 打包、部署与提交物** | **Codex + Kiro** | GitHub Pages 部署、ffmpeg 合成 <3 分钟 Demo 视频、生成英文 Devpost Write-up 与 Dev.to 博客草稿。 |

### 工具与环境备忘
- **Node 22 路径**：`/home/ubuntu/.local/node22/bin/node`（默认 `/usr/bin/node` 是 v18，请勿误用）。
- **开源最佳实践**：使用 **Vite + React 19 + TypeScript + Tailwind CSS + HTML5 Canvas 2D + Zustand + Vitest + `fast-check`**；零外部 CDN/字体请求（全部本地或系统字体栈 + Canvas 绘制）。

---

## 3.5 三模型额度防滥用与安全调度铁律（新会话必须遵守）

| 模型 / 角色 | 额度特性 | 严禁行为（红线） | 标准安全调度方式 |
| :--- | :--- | :--- | :--- |
| **Antigravity / Neon**<br>（总控 & 视觉验收） | **周额度最紧** | 1. 禁止亲自手写大段业务/前端代码；<br>2. **严禁未经用户明确要求调用 `/swarm`**；<br>3. 禁止反复轮询后台任务。 | 仅负责拆解任务、审核产出、**读取 Playwright 截图做像素级视觉验收**，把重活全部委派给 Codex / Kiro。 |
| **Kiro (`claude-opus-5.5`)**<br>（架构 & 美术刀锋） | 剩余 `~9,950` credits（12-31 过期） | 1. **禁止开启多轮自主工具循环**（不加 `--trust-tools=` 会失控烧 credits）；<br>2. 禁止让 Kiro 跑构建/修 lint/写样板代码；<br>3. 禁止塞入臃肿无关上下文。 | **强制单发调用**（每轮仅 ~2–10 credits，本项目总预算 ≤ 200 credits）：<br>`kiro-cli chat --no-interactive --trust-tools= --model claude-opus-5.5 < prompt.txt > out.txt`<br>只用于：完善 `design.md`、产出 Canvas 美术/HUD 方案、写英文 Devpost/Blog 终稿。 |
| **Codex (`gpt-6.2-sol`)**<br>（主力工程 & 测试） | **5h 滚动额度** | 1. 禁止同时拉起 `>2` 个并发 `codex exec` 打穿 5h 窗口；<br>2. 禁止不带验收命令盲派任务导致返工空转；<br>3. 禁止同一坑位连续死磕超 2 轮。 | 串行或最多 2 路并发（如 App1 / App2 各 1 路）：<br>`codex exec --skip-git-repo-check -o out.txt - < task.txt`<br>每次派单必须附带硬验收命令（`npm test && npm run build`）；**连续 2 轮无净进展立即止损**，交由协调者或 Opus 定位根因后再派。 |

---

## 4. 新会话开局指令（直接复制即可开干）

```text
请先阅读 /home/ubuntu/agent-job-platform/kiroween-2026/PROJECT_BRIEF.md（务必严格遵守 §3.5 三模型额度防滥用铁律）以及 .kiro/ 目录下的 steering 和 specs 文档。
按 tasks.md 阶段 1 开始执行：
1. 在该目录下初始化独立 git 仓库与 workspace（packages/sim-core、apps/crypt-colony、apps/phantom-tycoon）；
2. 用单发 kiro-cli（--no-interactive --trust-tools=）完善 design.md 与核心不变量，再由 Codex 实现 packages/sim-core 与 fast-check PBT 测试；
3. 按 design-system.md 实现两款游戏并跑通 Playwright 1280x720 实机截图视觉闭环。
```
