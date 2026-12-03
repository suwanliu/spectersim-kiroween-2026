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

## 3. Kiro-First 黄金分工流水线

| 阶段 | 负责模型 / 工具 | 核心职责 |
| :--- | :--- | :--- |
| **1. 规范、Custom Agents 与美术宪法** | **Kiro (`kiro-cli`, `claude-opus-5.5`)** | 完善 `.kiro/specs/specter-sim/design.md`、`.kiro/agents/`（`sim-architect`、`visual-polisher`）与配色/Canvas 美术策略。 |
| **2. 核心骨架与双应用主力开发** | **Kiro (`kiro-cli --agent sim-architect`)** | 按小模块切片实现 `packages/sim-core`、`Vitest + fast-check` PBT、`apps/crypt-colony`、`apps/phantom-tycoon`、WebAudio 与 Playwright 截图脚本。 |
| **3. 本地构建验收 & 视觉审图闭环（2 轮）** | **Antigravity (`Gemini`) + Kiro (`visual-polisher`)** | Antigravity 本地运行 `npm test / build / verify-offline / capture` 并直接读取 1280×720 实机截图做像素级挑刺，交回 `kiro-cli` 完成 2 轮视觉精修。 |
| **4. 打包、部署与英文提交物** | **Kiro (`kiro-cli`)** | 生成 GitHub Pages Portal 页、英文 Devpost Write-up 与 Dev.to 博客终稿；本地 ffmpeg 合成 `<3 分钟` Demo 视频。 |

### 工具与环境备忘
- **Node 22 路径**：`/home/ubuntu/.local/node22/bin/node`（默认 `/usr/bin/node` 是 v18，请勿误用）。
- **开源最佳实践**：使用 **Vite + React 19 + TypeScript + Tailwind CSS + HTML5 Canvas 2D + Zustand + Vitest + `fast-check`**；零外部 CDN/字体请求（全部本地或系统字体栈 + Canvas 绘制）。

---

## 3.5 Kiro-First 额度防滥用与安全调度铁律

| 模型 / 角色 | 额度特性 | 严禁行为（红线） | 标准安全调度方式 |
| :--- | :--- | :--- | :--- |
| **Kiro (`kiro-cli`, `claude-opus-5.5`)**<br>（绝对开发主力） | 剩余 `~9,950` credits（12-31 过期） | 1. **禁止给 `--trust-all-tools` 跑无边界 shell 死循环**；<br>2. 禁止单次塞入整个项目级大任务；<br>3. 禁止无验收反馈盲目重试。 | **小模块切片 + 受限工具**：<br>`kiro-cli chat --no-interactive --agent sim-architect --trust-tools=fs_read,fs_write --model claude-opus-5.5 < task.txt`<br>只开放 `fs_read,fs_write` 写文件，本地构建/测试/截屏由总控跑完再精准回传报错。全程预算 ≤ 600 credits。 |
| **Antigravity / Neon**<br>（总控 & 视觉验收） | **周额度最紧** | 1. 禁止亲自手写大段业务/前端代码；<br>2. **严禁未经用户明确要求调用 `/swarm`**；<br>3. 禁止反复轮询后台任务。 | 负责切片派单、执行本地 Node 22 验收门（`typecheck / test / build / playwright`）、读取 1280×720 截图做像素级视觉评审。 |

---

## 4. 新会话开局指令（直接复制即可开干）

```text
请先阅读 /home/ubuntu/agent-job-platform/kiroween-2026/PROJECT_BRIEF.md（务必严格遵守 §3.5 三模型额度防滥用铁律）以及 .kiro/ 目录下的 steering 和 specs 文档。
按 tasks.md 阶段 1 开始执行：
1. 在该目录下初始化独立 git 仓库与 workspace（packages/sim-core、apps/crypt-colony、apps/phantom-tycoon）；
2. 用单发 kiro-cli（--no-interactive --trust-tools=）完善 design.md 与核心不变量，再由 Codex 实现 packages/sim-core 与 fast-check PBT 测试；
3. 按 design-system.md 实现两款游戏并跑通 Playwright 1280x720 实机截图视觉闭环。
```
