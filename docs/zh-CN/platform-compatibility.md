# 多端兼容与容器红线

FizzJS 通过严格约束 Canvas 2D 使用边界、显式 `HostAdapter` 注入与自动化脚本门禁，大幅降低浏览器及各类受限小游戏宿主的兼容与审核风险。

---

## 1. 平台支持矩阵（成熟度追踪）

支持状态分级：**规划中（Planned）** → **实验中（Experimental）** → **已验证（Verified）** → **稳定（Stable）**。

| 目标平台 | 宿主适配器 | 当前状态 | 验收目标与说明 |
| :--- | :--- | :---: | :--- |
| **Headless Node.js** | `fizzjs/host/headless` | **已验证（Verified）** | 确定性 `node --test` 覆盖核心、布局、安全区、中文折行与双场景回归 |
| **Web H5 / 现代浏览器** | `fizzjs/host/web` | **实验中（Experimental）** | DPR 1x/2x 竖屏与横屏渲染、指针/触控归一化 |
| 小红书小工具 (`xiaohongshu-minitool`) | `@tinyfizz/fizzjs-host-minigame/xiaohongshu` | 模拟验证 | [WebHost 0.10.0](./api-design.md) · 真机检查胶囊避让和横竖屏切换 |
| **抖音小站（`dy`）** | `@tinyfizz/fizzjs-host-minigame/douyin-station` | **实验中（Experimental）** | 接入 `dy.watchSafeArea()` + `SafeBox2D` 对称安全带；目标 `douyin-interact-bridge-cli check` 零报错 |
| **微信 / 抖音 / TikTok / 快手 / 支付宝小游戏** | `@tinyfizz/fizzjs-host-minigame` | **实验中（Experimental）** | 统一零 DOM 底座（`wx`/`tt`/`TTMinis.game`/`ks`/`my`）+ `HostAudioAdapter` + 胶囊避让安全区 |
| **单文件 HTML / H5 游戏平台** | `fizzjs/host/web` | **规划中（Planned）** | 单 HTML 内联构建 + itch.io / CrazyGames / Poki / YouTube / Yandex / Telegram / Discord |

---

## 2. 自动化 Canvas 2D 与零 DOM 合同红线

每次变更由 `node scripts/check-contracts.mjs`（`npm run check`）强制校验：

| 受限 / 高风险 API | 在受限宿主的实测风险 | FizzJS 规避方式 |
| :--- | :--- | :--- |
| `window` / `document` / `HTMLElement` / `Image` / `Audio` / `localStorage` | 无 DOM 小游戏容器缺失或被拦截 | `src/core`、`src/2d`、`src/juice` 静态扫描禁止出现，统一经 `HostAdapter` 注入 |
| `ctx.lineDashOffset = ...` | 直接拒绝（`Property is not writable in the SDK contract`） | 绝不写入 `lineDashOffset` |
| `Path2D` / `ctx.roundRect` | 超出 SDK 合同或旧 WebView 兼容风险 | 仅用标准 `beginPath()` / `moveTo()` / `lineTo()` / `quadraticCurveTo()` / `arc()` |
| 高频 `ctx.clip()` | 在严格容器合同中触发告警 | 优先使用带透明遮罩的 PNG 或源矩形裁剪 `drawImage` |
| `canvas.ownerDocument` / `canvas.parentElement` | 超出 SDK 合同（无 DOM 树） | 引擎内核零 DOM 遍历 |
| 修改 `CanvasRenderingContext2D.prototype` | 超出 SDK 合同 | 纯工具函数封装，零原型污染 |
| 高级 `globalCompositeOperation` 混合模式 | 触发 `canvas2d.unsupported-advanced-blend-mode` | 仅使用安全模式（`source-over`、`lighter`） |
| 离屏命中画布 | 触发 `container.offscreen-canvas-sustained-allocation` | 100% 纯数学几何命中检测（`Node2D` 与 `Circle2D`） |
| > 200 KB 单体大包 | 触发静态分析 AST 节点预算（> 50,000 节点） | 子路径按需导出，门禁守卫 `≤ 9 / 26 / 35 KiB` gzip |
| `event.canvasX` / `event.canvasY` | 触发 `api.runtime-filtered` | 基于标准 `clientX` / `clientY` 归一化 |

---

## 3. 渠道合规隔离（不放入引擎核心）

外链跳转、二维码浮层、健康游戏忠告、广告 SDK 等渠道策略属于业务平台层（如 `@tinyfizz/platform`）与构建管线，应通过编译期独立入口物理剔除，绝不污染 FizzJS 核心。

---

## 4. 发版前验收清单

1. `npm run check`（`node scripts/check-contracts.mjs`）：零 DOM 红线 0 违规且全部 gzip 体积预算通过；
2. `npm run test:all`：核心、布局、多行中文、World/HUD 相机命中与双场景竞态测试 100% 通过；
3. `examples/douyin-station-demo` 通过 `douyin-interact-bridge-cli check` 输出 0 errors；
4. 浏览器 DPR 1x / 2x 竖屏与横屏画面验收，并在目标设备上复测。

[2D 角色动画](./character-animation.md) — 在目标设备上验证角色动画，检查分层图片加载、关节对齐、横竖屏切换后的触点位置和多角色同屏时的帧耗时。
