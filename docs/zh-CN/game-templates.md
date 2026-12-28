# 游戏模板与自动化验收

点选下表中的玩法即可试玩，选择「源码」查看场景代码。点击计分游戏可以单独复制，其他玩法还需复制 `stage.mjs` 和 `messages.mjs`。虚拟宠物和互动角色还需 `buddy.mjs` 与 `@tinyfizz/fizzjs-rig`，换装依赖 `@tinyfizz/fizzjs-motion`。互动角色默认在本地生成动作序列，也可以通过 `setSequence` 接收应用层解析好的 AI 动作列表。

十种模板均支持简体中文、英文、日语、韩语、西班牙语和巴西葡萄牙语。切换语言会保留当前进度。

`createGameScene(app, 'zh-CN')` · `game.setLocale('zh-CN')`

| 试玩 10 种游戏 | ID |
| --- | --- |
| [点击计分](../starters/?game=tap-game) | `tap-game` |
| [三消](../starters/?game=match-3) | `match-3` |
| [拖拽合成](../starters/?game=merge) | `merge` |
| [放置经营](../starters/?game=idle) | `idle` |
| [跑酷](../starters/?game=runner) | `runner` |
| [虚拟宠物](../starters/?game=virtual-pet) | `virtual-pet` |
| [换装](../starters/?game=dress-up) | `dress-up` |
| [翻牌配对](../starters/?game=cards) | `cards` |
| [互动兴趣卡](../starters/?game=interest-card) | `interest-card` |
| [AI 互动角色](../starters/?game=character) | `character` |

调用 `game.reset()` 会取消尚未松开的触点。执行 `app.mount(null)` 后重新挂载同一场景会恢复计时和布局监听。建议在回合中途测试切换，并在操作后检查 HUD。

## 自动化验收

在仓库中安装依赖后，依次运行以下命令可验收单个玩法、全部模板和整套 AI 资源。改编游戏时，把自己的场景工厂传给 `acceptGame`。例如，合成游戏要断言不同数字拖拽后归位、相同数字合成后数值翻倍。仅检查事件是否发出会漏掉命中错误。

```sh
npm run check:games -- merge
npm run check:games
npm run check:ai
npm run --silent check:games -- merge --json
```

750 毫秒内再次点击可延续连击，每第三次命中在倍率计分后额外加 10 分。拖拽和吸附支持嵌套缩放与旋转。重开会取消尚未结束的触控。自动验收覆盖连续重开 50 次、重建场景 5 次及监听器清理。

## 验收失败时怎么修

- 点击无效 — 检查目标中心位置，以及 HUD 装饰是否拦截输入，纯装饰设为 `interactive: false`。
- HUD 重叠 — 在 `scene.hud` 上使用 `SafeBox2D`，为游戏区预留弹性空间，再测窄屏。
- 重开后旧回调仍触发 — 取消上一轮计时器，在翻牌不匹配时重开，翻开新牌并等待 700 毫秒，确认新牌没有被翻回。
- 相同种子回放不同 — 统一使用 `app.rng`，隔离存档，比较首次出现差异的输入和操作前的快照。

[试玩 10 种游戏](../starters/) · [模板源码](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [自动化验收](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [常见错误修复](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md)

## 性能基准

覆盖十种游戏、1,000 个节点、100 个布局单元、500 个粒子以及 20 个和 100 个骨骼角色两档负载。Node 无头测试输出首帧耗时、P50、P95、P99 和模拟 Canvas 操作量。请在同一设备上比较改动前后的耗时。

```sh
npm run benchmark -- --output before.json
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
npx --no-install playwright-core install chromium
npm run test:browser
npm run test:consumer-browser
```

连续 50 次重开前，每轮都要先改变游戏状态，再验证按钮只触发一次且进度已恢复。安装 Chromium 后运行 `npm run test:acceptance-faults`，确认输入被拦截、粒子失效和动画冻结都能被识别。另用 844 × 310 横屏画布检查安全区与 HUD 触控。

在同一台机器上比较 5 次测量的中位数。分别执行 48 次场景重建和同一场景复挂，强制 GC 后每组堆内存净增长上限为 2 MiB。Chromium 覆盖六语、平板、横屏、结算画面和四类负载的 4 倍 CPU 降速测试。真机数据请在手机上另行采样导出。

[测量浏览器帧间隔](../starters/?perf=1&game=virtual-pet&lang=zh-CN)

跳过 60 个预热间隔后采集 300 个样本，可导出 JSON。调整窗口、隐藏页面或切换语言会重新采样。 [测试方法和参考数据](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
