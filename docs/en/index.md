# FizzJS Documentation

Welcome to the documentation for **FizzJS** — a tiny, zero-DOM, AI-friendly 2D game engine for instant casual games, designed to run consistently across **Web H5**, **Douyin Station (`dy`)**, **Douyin & WeChat Minigames (`tt` / `wx`)**, **single-file HTML cards**, and **global HTML5 portals** *(with 3D planned as a future extension)*.

> **Status**: RFC / Pre-v0.1 design phase. APIs and module boundaries described here are the engineering blueprint for v0.0.1–v0.4 implementation.

[简体中文文档](../zh-CN/index.md)

---

## Guide Index

1. **[Architecture & Design](./architecture.md)**
   Module layout (`core`, `2d`, `juice`, `host/*`, `extensions/*`), `HostAdapter` abstraction, separation of concerns from business platform layers, coordinate spaces, and tiered bundle budgets.
2. **[Getting Started](./getting-started.md)**
   Planned installation, minimal 2D game with `HostAdapter` + `fizzjs/juice`, race-safe dual-scene setup for Douyin Station (`dy`), and portable asset guidelines.
3. **[API Specification](./api-design.md)**
   Complete design contract for `HostAdapter`, `createApp`, `SafeLayout`, `ThemeConfig`, scene-scoped `TweenManager`, `Node2D`, `Sprite`, `CustomNode2D`, `NineSlice`, `Text2D`, `fizzjs/juice`, and lifecycle/disposal hooks.
4. **[Platform Compatibility & Contracts](./platform-compatibility.md)**
   Platform maturity matrix, Canvas 2D contract rules derived from real container probes, build-time channel isolation, and release verification criteria.

---

## Core Design Principles

- **Explicit Host Abstraction**: All platform capabilities (clock, frame scheduling, image creation, viewport, safe area, visibility, pointer input) enter through `HostAdapter`.
- **Contract-First Canvas 2D**: Stay inside the verified portable Canvas 2D subset to reduce compatibility and review risks on restricted minigame hosts.
- **Built-in Game Juice**: Make polished feel (`NineSlice`, spring tweens, pooled particles, screen shake, floating text) effortless for both humans and AI agents.
- **Pure Engine, Clean Boundaries**: Keep monetization, ads, cloud saves, sharing, and channel policies in your application/platform layer — not inside FizzJS core.
