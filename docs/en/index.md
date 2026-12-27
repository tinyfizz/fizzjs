# FizzJS Documentation

Welcome to **FizzJS** — an ultra-light, contract-safe zero-DOM, AI-native 2D casual game engine built for **AI coding workflows** and **multi-channel restricted instant-game containers** (Web H5, single-file HTML cards, Douyin Station `dy`, WeChat/Douyin Minigames `wx`/`tt`, and global H5 portals).

> **Status**: `v0.8.0` — 3-tier engine architecture (`fizzjs` core + `@tinyfizz/fizzjs-*` official extensions + app platform layer) with automated zero-DOM contract checks, tiered gzip budget gates, headless Node.js regression tests, and isolated 4-package tarball + TypeScript consumer verification.

[简体中文文档](../zh-CN/index.md) · [Quick Reference (`REFERENCE.md`)](../../REFERENCE.md) · [Changelog (`CHANGELOG.md`)](../../CHANGELOG.md) · [AI Skill](../../skills/fizzjs/SKILL.md)

---

## Guide Index

1. **[Architecture & Design](./architecture.md)**
   Sharpened positioning, 5-engine selection matrix, module boundaries, `HostAdapter` contract, World vs. Fixed HUD layers, declarative layout pipeline, and verified bundle budgets.
2. **[Getting Started](./getting-started.md)**
   Subpath imports, declarative `SafeBox2D` + `Stack2D` + `Button2D` + `fizzjs/juice` example, race-safe Douyin Station dual-scene pattern, and portable asset rules.
3. **[API Specification](./api-design.md)**
   Complete interface contract for `fizzjs/core`, `fizzjs/2d` (including layout containers and CJK multiline `Text2D`), `fizzjs/juice`, and `fizzjs/host/*`.
4. **[Platform Compatibility & Contracts](./platform-compatibility.md)**
   Platform maturity matrix, Canvas 2D contract redlines enforced by `npm run check`, build-time channel isolation, and release verification checklist.

---

## Five Core Principles

- **Contract-Safe Zero-DOM Core**: All platform access enters through `HostAdapter`; core/2d/juice stay strictly inside the portable Canvas 2D subset.
- **World vs. Fixed HUD Separation**: `Scene2D` world moves with `camera`; `scene.hud` stays rock-steady and receives pointer hit-testing first.
- **Safe-Area-First Declarative Layout**: `SafeBox2D`, `Stack2D`, and `Grid2D` eliminate fragile hardcoded UI coordinates across notches, capsules, and `avoidAreas`.
- **Scoped Lifecycle & Determinism**: Scene-scoped `tweens` & `timers`, deterministic `createRng`, optional `fixedStepMs`, and Node.js `headless` testing.
- **Pure Engine, Clean Boundaries**: Monetization, ads, cloud saves, sharing, and channel policies belong in your application's platform layer — never in FizzJS core.
