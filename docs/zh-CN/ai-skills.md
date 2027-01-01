# AI Skill 与自动化验收

FizzJS 在 npm 包中内置了官方 AI Skill（`skills/fizzjs/`），配套 `llms.txt`、`REFERENCE.md`、起步代码模板与 Node.js 无头验收脚本。编程助手可以直接读取当前项目所用 SDK 版本的布局、零 DOM 与生命周期契约，并在改完代码后自动验证玩法。

Skill 可独立运行。[FizzDev](https://fizzjs.tinyfizz.com/skills/fizzjs/references/fizzdev.md) 仅在已安装时作为可选工具使用。升级 SDK 时请一并升级项目已使用的官方扩展。

如果想直接在浏览器体验引擎交互效果，请打开 [在线 Demo](../demo/)。

---

## 1. 给 AI 编程助手安装 FizzJS Skill

推荐在**每个游戏项目内部**从已安装的 `fizzjs` 包里安装 Skill，让 AI 读取与当前项目完全一致的 SDK 版本规范：

```sh
npm install fizzjs
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs
```

| 工具 / 使用方式 | 推荐接入方式 |
| :--- | :--- |
| **Codex、Gemini CLI、Antigravity、Cursor** | 直接运行上面的 `install.mjs`，安装到项目内 `.agents/skills/fizzjs`（各工具按项目自动发现）。 |
| **Claude Code** | 运行 `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --target .claude/skills/fizzjs` |
| **网页版对话（ChatGPT、Gemini、Claude）** | 直接提供在线链接：[llms.txt](https://fizzjs.tinyfizz.com/llms.txt) 或 [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md)（跨模块任务可使用 [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt)）。 |

> **提示**：安装脚本默认不会覆盖已存在的 Skill 目录，避免意外覆盖你的本地定制内容。

---

## 2. 多版本项目共存与 SDK 升级同步

如果团队同时维护多个游戏——老游戏停留在旧版 `fizzjs`，新游戏采用新版 `fizzjs`——按下面四条做法即可确保 Skill 永远匹配正确：

1. **按项目本地安装，不要全局安装。** 每个游戏仓库各自维护一份由本仓库 `node_modules/fizzjs` 生成的 `.agents/skills/fizzjs/`，老项目和新项目并行开发时互不串版本。
2. **升级某个项目的 SDK 时同步刷新 Skill。** 安装脚本会在目标目录写入 `.fizzjs-version` 记录版本号。升级 `fizzjs` 后执行 `--update` 即可对齐到新版本：

```sh
npm install fizzjs@0.10.0
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --update
```

从 0.9.1 起，`--update` 会核对 FizzJS 归属标记、版本标记和技能名称。请先移走没有标记的旧目录（包括 0.9.0），再运行不带参数的安装命令。更新会校验临时副本并输出备份路径，可从备份中取回本地修改。请使用不含符号链接的真实目录路径。建议将 `.fizzjs-*`（如 `.agents/skills/.fizzjs-*`）加入 `.gitignore`，避免将本地更新备份目录提交到仓库。

3. **在 CI 或 `package.json` 中检查版本漂移。** 运行 `--check` 可校验本地 Skill 与当前 `node_modules/fizzjs` 版本是否一致，不一致则非零退出：

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --check
```

4. **以本地 `node_modules/fizzjs` 的 `.d.ts` 类型声明为最终真源。** 每次 AI 改完代码后跑 `check-api.mjs`，会直接对照当前项目真实安装的 SDK 类型检查导入与参数，即使忘了更新 Skill 也能第一时间拦下不兼容调用。

---

## 3. 内置起步模板（AI 参考源码）

Skill 内置了 10 套极简、确定性的场景工厂（每个约 50–90 行），专门用于给 AI 或开发者复制起步与编写无头断言。除点击计分可单独复制外，其余模板需一并复制 `stage.mjs` 和 `messages.mjs`（虚拟宠物与互动角色还需 `buddy.mjs` 与 `@tinyfizz/fizzjs-rig`，换装需 `@tinyfizz/fizzjs-motion`）。

| 玩法类型 | ID | 模板源码 |
| :--- | :--- | :--- |
| 点击计分与连击 | `tap-game` | [tap-game/scene.mjs](../../skills/fizzjs/assets/tap-game/scene.mjs) |
| 三消 | `match-3` | [templates/match-3.mjs](../../skills/fizzjs/assets/templates/match-3.mjs) |
| 拖拽合成 | `merge` | [templates/merge.mjs](../../skills/fizzjs/assets/templates/merge.mjs) |
| 放置经营 | `idle` | [templates/idle.mjs](../../skills/fizzjs/assets/templates/idle.mjs) |
| 跑酷 | `runner` | [templates/runner.mjs](../../skills/fizzjs/assets/templates/runner.mjs) |
| 虚拟宠物 | `virtual-pet` | [templates/virtual-pet.mjs](../../skills/fizzjs/assets/templates/virtual-pet.mjs) |
| 换装 | `dress-up` | [templates/dress-up.mjs](../../skills/fizzjs/assets/templates/dress-up.mjs) |
| 翻牌配对 | `cards` | [templates/cards.mjs](../../skills/fizzjs/assets/templates/cards.mjs) |
| 互动兴趣卡 | `interest-card` | [templates/interest-card.mjs](../../skills/fizzjs/assets/templates/interest-card.mjs) |
| 互动角色 | `character` | [templates/character.mjs](../../skills/fizzjs/assets/templates/character.mjs) |

十套模板均支持六语实时切换（`en`、`zh-CN`、`ja`、`ko`、`es`、`pt-BR`）：通过 `createGameScene(app, 'zh-CN')` 初始化，调用 `game.setLocale('zh-CN')` 切换语言且保留当前进度。

---

## 4. AI 改完代码后的自动化验收

让 AI 生成或修改场景后，在项目内依次运行 Skill 自带的验收命令：

```sh
# 1. 对照当前项目已安装的 .d.ts 校验 FizzJS 导入、方法名与参数类型
node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json

# 2. 校验分层角色贴图、插槽与骨骼动作（使用 Rig2D 时）
node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json

# 3. 在 Node.js 无头环境中验收玩法循环、重开与安全区布局
node .agents/skills/fizzjs/scripts/check-games.mjs merge --json
```

改编成自己的游戏时，将场景工厂传给 `.agents/skills/fizzjs/scripts/acceptance.mjs` 导出的 `acceptGame`，断言真实的分数变化、棋盘状态、重开清理与场景复挂行为。

### 常见验收失败排查

- **点击无效** — 检查目标中心位置，以及 `scene.hud` 里的装饰节点是否拦截了输入（纯装饰需设 `interactive: false`）。
- **窄屏下 HUD 重叠** — 在 `scene.hud` 上使用 `SafeBox2D`，为玩法区预留 `flex: 1` 弹性占位，并在 `320 × 568` 和横屏视口复测。
- **重开后旧回调仍触发** — 在 `reset()` 中清理未完成的计时器，并在重置棋盘前调用 `scene.cancelPointers(true)`。
- **相同种子回放结果不一致** — 统一使用 `app.rng`（表现层随机用 `app.rng.fork(...)`），并为每个游戏隔离 `fizzjs/storage` 命名空间。

---

## Skill 相关资料

[SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) · [模板使用说明](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [自动化验收](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [常见错误修复](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md) · [性能基准](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
