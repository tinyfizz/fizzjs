# FizzJS Documentation

**FizzJS** is a `≤ 35 KiB` gzip, AI-ready Canvas 2D engine for instant web and mobile WebView casual games. Build fast-loading games in JavaScript with safe-area HUDs, deterministic Node.js tests, optional skeletal animation, and zero-DOM portability to minigame hosts.

> **Status**: `v0.10.0` — 3-tier engine architecture (`fizzjs` core + `@tinyfizz/fizzjs-*` official extensions + app platform layer) with automated zero-DOM contract checks, tiered gzip budget gates, headless Node.js regression tests, and isolated 6-package tarball + TypeScript consumer verification.

[简体中文文档](../zh-CN/index.md) · [Quick Reference (`REFERENCE.md`)](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) · [Changelog (`CHANGELOG.md`)](https://github.com/tinyfizz/fizzjs/blob/main/CHANGELOG.md) · [AI Skill](https://github.com/tinyfizz/fizzjs/blob/main/skills/fizzjs/SKILL.md)

---

**[2D character animation](./character-animation.md)** — [Change the red panda’s expression and hat](https://fizzjs.tinyfizz.com/character-slots/?lang=en).

## Choose Your Path

### Beginners & AI-Driven Creators
New to game engines? Follow this short path to ship your first playable game:

1. **[SDK Comparison](./comparison.md)** — See how FizzJS compares with KAPLAY, Kontra.js, LeaferJS, and LittleJS in 30 seconds.
2. **[Getting Started](./getting-started.md)** — Copy a minimal declarative example with safe-area HUD and game juice.
3. **Try the [Live Demo](../demo/)** — Feel the responsive layout and tap feedback directly in the browser.
4. **Build with AI**: Give [`REFERENCE.md`](https://github.com/tinyfizz/fizzjs/blob/main/REFERENCE.md) or [`SKILL.md`](https://github.com/tinyfizz/fizzjs/blob/main/skills/fizzjs/SKILL.md) to Claude, Cursor, or ChatGPT to avoid brittle hardcoded coordinates.

### Professional Developers & Publishing Teams
Evaluating bundle budgets, architecture boundaries, zero-DOM contracts, and release gates? Start here:

1. **[SDK Comparison](./comparison.md)** — Compare footprints, rendering backends, and minigame redline safety across 5 engines.
2. **[Architecture & Design](./architecture.md)** — Layered architecture, dependency rules, World/HUD separation, coordinates, and bundle budgets.
3. **[API Specification](./api-design.md)** — Complete interface contract for `HostAdapter`, `fizzjs/core`, `fizzjs/2d`, `fizzjs/juice`, and subpaths.
4. **[Platform Compatibility](./platform-compatibility.md)** — Maturity matrix, `npm run check` redlines, and pre-release checklist.

---

## Full Guide Index

| Group | Guide | Summary |
| :--- | :--- | :--- |
| Start & Compare | **[SDK Comparison](./comparison.md)** | 5-engine selection matrix, when to pick FizzJS, and verified gzip sizes |
| Start & Compare | **[Getting Started](./getting-started.md)** | Subpath imports, minimal game example, headless Node.js testing & portable assets |
| Start & Compare | **[AI Skills & Workflow](./ai-skills.md)** | Install FizzJS Skills in Codex/Gemini/Claude, multi-version sync, starter sources & verification |
| Core Guides | **[Architecture & Design](./architecture.md)** | Layer diagram, `HostAdapter` contract, declarative layout pipeline |
| Core Guides | **[API Specification](./api-design.md)** | Complete reference for all 18 `fizzjs` core subpaths (`core`, `2d`, `juice`, `ui`, `input`, `storage`, `dnd`, `grid`, `fsm`, `physics`, `geometry`, `audio-synth`, `i18n`, `extensions`, `host/*`) |
| Extensions | **[Official Extensions](./extensions.md)** | Full API guides for `@tinyfizz/fizzjs-motion`, `effects`, `rig`, `vector`, and `host-minigame` |
| Extensions | **[2D character animation](./character-animation.md)** | Deep dive into `Rig2D`, `PosePlayer`, `BlinkController`, and layered PNG slots |
| Shipping | **[Platform Compatibility](./platform-compatibility.md)** | Platform matrix, Canvas 2D redlines, channel isolation, release checklist |

---

## Five Core Principles

- **Contract-Safe Zero-DOM Core**: All platform access enters through `HostAdapter`; core/2d/juice stay strictly inside the portable Canvas 2D subset.
- **World vs. Fixed HUD Separation**: `Scene2D` world moves with `camera`; `scene.hud` stays rock-steady and receives pointer hit-testing first.
- **Safe-Area-First Declarative Layout**: `SafeBox2D`, `Stack2D`, and `Grid2D` eliminate fragile hardcoded UI coordinates across notches, system bars, and host `avoidAreas`.
- **Scoped Lifecycle & Determinism**: Scene-scoped `tweens` & `timers`, deterministic `createRng`, optional `fixedStepMs`, and Node.js `headless` testing.
- **Pure Engine, Clean Boundaries**: Monetization, ads, cloud saves, sharing, and channel policies belong in your application's platform layer — never in FizzJS core.

## For coding agents

[AI Skills & Workflow](./ai-skills.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) · [SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md)
