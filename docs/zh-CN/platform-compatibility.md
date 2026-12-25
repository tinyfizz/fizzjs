# 多端兼容与容器红线

FizzJS 通过严格约束 Canvas 2D 使用边界与显式宿主抽象，旨在显著降低浏览器及各类受限小游戏宿主的兼容与审核风险。

---

## 1. 平台支持矩阵（成熟度追踪）

支持状态分级：**规划中（Planned）** → **实验中（Experimental）** → **已验证（Verified）** → **稳定（Stable）**。

| 目标平台 | 宿主适配器 | 当前状态 | 验收目标与说明 |
| :--- | :--- | :---: | :--- |
| **Headless Node.js** | `fizzjs/host/headless` | 规划中（v0.0.1） | 自动化单元测试、模拟触摸与回归验证 |
| **Web H5 / 现代浏览器** | `fizzjs/host/web` | 规划中（v0.0.1） | DPR 1x/2x 竖屏与横屏渲染验收 |
| **抖音小站（`dy`）** | `fizzjs/host/douyin-station` | 规划中（v0.0.1） | 目标：通过指定版本 `douyin-interact-bridge-cli check`（v1.3.0 / SDK 3.0.0+，含 Node 容器探针）零报错 |
| **抖音小游戏（`tt`）** | `fizzjs/host/douyin-minigame` | 规划中（v0.3） | 完成真机验证；引擎体积极小，远低于 4 MB 主包上限 |
| **微信小游戏（`wx`）** | `fizzjs/host/wechat-minigame` | 规划中（v0.3） | 通过微信开发者工具与真机验证 |
| **单文件 HTML / 海外 H5 门户** | `fizzjs/host/web` | 规划中（v0.4） | 验证单 HTML 内联构建与 Poki / CrazyGames / itch.io 适配 |

---

## 2. Canvas 2D 合同红线（设计约束）

基于 `douyin-interact-bridge-cli check`（v1.3.0）Node 容器探针的实测排查，多款第三方开源库会在以下 API 上报错或产生越界告警。**`fizzjs/core` 与 `fizzjs/2d` 严格遵守以下约束：**

| 受限 / 高风险 API | 在受限宿主的实测风险 | FizzJS 规避方式 |
| :--- | :--- | :--- |
| `ctx.lineDashOffset = ...` | 直接拒绝（`Property is not writable in the SDK contract`） | 绝不写入 `lineDashOffset` |
| `Path2D` / `Path2D.prototype` | 标记为超出 SDK 合同 | 使用标准 `beginPath()` / `moveTo()` / `lineTo()` / `arc()` |
| 高频使用 `ctx.clip()` | 在严格容器合同中触发告警 | 优先使用带透明遮罩的 PNG 或源矩形裁剪 `drawImage` |
| `canvas.ownerDocument` / `canvas.parentElement` | 超出 SDK 合同（无 DOM 树） | 显式注入 `HostAdapter`，零 DOM 遍历 |
| 修改 `CanvasRenderingContext2D.prototype` | 超出 SDK 合同 | 纯工具函数封装，零原型污染 |
| 15 种高级 `globalCompositeOperation` 混合模式 | 触发 `canvas2d.unsupported-advanced-blend-mode` | 内置能力仅使用经过验证的安全模式（如 `source-over`、`lighter`） |
| 连续 30 帧新建离屏 Canvas | 触发 `container.offscreen-canvas-sustained-allocation` | 复用固定层缓存；命中检测全部走纯数学计算 |
| > 200 KB 单体大包 | 触发 `api.budget`（静态追踪超 50,000 AST 节点） | 子路径按需导出，控制在分级体积预算内 |
| 读取非契约字段 `event.canvasX` / `event.canvasY` | 触发 `api.runtime-filtered` | 基于标准 `clientX` / `clientY` 扣除画布边界归一化 |

---

## 3. 渠道合规隔离（由构建系统物理隔离，不放在引擎核心）

抖音/微信小游戏严禁外链跳转、个人/群二维码和违规留资，而独立 Web H5 品牌活动与本地白标强依赖这些转化组件。建议由**业务平台层与构建系统**而非 FizzJS 核心来管控渠道策略：

- 为小游戏端与独立 Web 合作端提供**独立构建入口**（如 `entry-minigame.js` 与 `entry-web-partner.js`），从编译期物理剔除转化浮层代码与二维码资源，而非仅靠运行时 `if` 隐藏；
- 发版前对最终构建产物执行平台 CLI 静态与容器校验。

---

## 4. 发版前验收清单

FizzJS 每个版本发布前需完成以下校验：
1. 单元测试与 `headless` 玩法回归测试（覆盖 `TweenManager`、`SafeLayout`、`NineSlice`、`ParticlePool`、命中检测与场景销毁释放）；
2. 分级包体大小与 AST 节点预算检查；
3. 参考双场景示例通过 `douyin-interact-bridge-cli check`（启用 Node 容器探针）输出 **0 errors**；
4. 浏览器 DPR 1x / 2x 竖屏与横屏画面验收，以及 v0.3+ 阶段的真机验收。
