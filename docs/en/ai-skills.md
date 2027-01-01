# AI Skills & Workflow

FizzJS ships an official AI Skill inside the `fizzjs` npm package (`skills/fizzjs/`) together with `llms.txt`, `REFERENCE.md`, starter templates, and headless verification scripts. Coding agents can read the exact layout, zero-DOM, and lifecycle contracts for your installed SDK version and verify gameplay automatically in Node.js.

The Skill runs independently. [FizzDev](https://fizzjs.tinyfizz.com/skills/fizzjs/references/fizzdev.md) is optional. Use it only if already installed. Upgrade the SDK and any installed official extensions together.

For an interactive browser showcase of engine features, open the [Live Demo](../demo/).

---

## 1. Install the Skill for Coding Agents

Install the skill **inside each game project** from its installed `fizzjs` package so the agent reads the exact version your project uses:

```sh
npm install fizzjs
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs
```

| Tool / Environment | Recommended Setup |
| :--- | :--- |
| **Codex, Gemini CLI, Antigravity, Cursor** | Run `install.mjs` above — installs to `.agents/skills/fizzjs` (auto-discovered per project). |
| **Claude Code** | Run `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --target .claude/skills/fizzjs` |
| **Web Chats (ChatGPT, Gemini, Claude)** | Share [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) or [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) (or [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt) for cross-module tasks). |

> **Tip**: The installer refuses to overwrite an existing skill directory by default so local customizations are never lost unexpectedly.

---

## 2. Multi-Version Projects & SDK Upgrades

When you maintain older games on an earlier `fizzjs` release while building new games on a newer release at the same time:

1. **Always install per project, never globally.** Each game repository keeps its own `.agents/skills/fizzjs/` generated from its own `node_modules/fizzjs`, so an older game and a newer game never pull mismatched rules or APIs.
2. **Sync the skill whenever you upgrade `fizzjs`.** The installer writes `.fizzjs-version` inside the skill folder. After bumping `fizzjs` in one project, refresh that project's skill:

```sh
npm install fizzjs@0.10.0
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --update
```

From 0.9.1, `--update` requires the FizzJS owner and version markers and a matching skill name. Move an unmarked installation (including 0.9.0) aside and run the installer without flags. Updates verify a staged copy and print the backup path. Recover local edits from that backup. Use real directory paths without symbolic links. Add `.fizzjs-*` (for example `.agents/skills/.fizzjs-*`) to `.gitignore` so local update backup directories are not committed.

3. **Guard against version drift in CI or `package.json`.** Add a check or sync hook so developers and agents immediately notice if `node_modules/fizzjs` and `.agents/skills/fizzjs` diverge:

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --check
```

4. **Treat installed `.d.ts` declarations as the runtime truth.** Running `check-api.mjs` validates your game directly against the current project's installed `node_modules/fizzjs` types, catching any outdated API calls even if someone forgets to refresh the skill.

---

## 3. Built-In Starter Templates (Source Reference)

The skill bundles ten compact, deterministic scene factories (`50–90` lines each) designed for agents and developers to copy and adapt. Except for the standalone tap game, copy the scene together with `stage.mjs` and `messages.mjs` (plus `buddy.mjs` and `@tinyfizz/fizzjs-rig` for character scenes, or `@tinyfizz/fizzjs-motion` for dress-up).

| Genre | ID | Source |
| :--- | :--- | :--- |
| Tap & combo | `tap-game` | [tap-game/scene.mjs](../../skills/fizzjs/assets/tap-game/scene.mjs) |
| Match three | `match-3` | [templates/match-3.mjs](../../skills/fizzjs/assets/templates/match-3.mjs) |
| Drag & merge | `merge` | [templates/merge.mjs](../../skills/fizzjs/assets/templates/merge.mjs) |
| Idle / incremental | `idle` | [templates/idle.mjs](../../skills/fizzjs/assets/templates/idle.mjs) |
| Side runner | `runner` | [templates/runner.mjs](../../skills/fizzjs/assets/templates/runner.mjs) |
| Virtual pet | `virtual-pet` | [templates/virtual-pet.mjs](../../skills/fizzjs/assets/templates/virtual-pet.mjs) |
| Dress up | `dress-up` | [templates/dress-up.mjs](../../skills/fizzjs/assets/templates/dress-up.mjs) |
| Memory cards | `cards` | [templates/cards.mjs](../../skills/fizzjs/assets/templates/cards.mjs) |
| Interest card | `interest-card` | [templates/interest-card.mjs](../../skills/fizzjs/assets/templates/interest-card.mjs) |
| Interactive character | `character` | [templates/character.mjs](../../skills/fizzjs/assets/templates/character.mjs) |

All ten templates support live locale switching (`en`, `zh-CN`, `ja`, `ko`, `es`, `pt-BR`) via `createGameScene(app, locale)` and `game.setLocale(locale)` without resetting progress.

---

## 4. Automated Verification After AI Edits

After an AI agent creates or modifies a game scene, run the project-local checks shipped with the skill:

```sh
# 1. Verify FizzJS imports, method names, and argument types against installed .d.ts
node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json

# 2. Verify layered character art, slots, and rig motion (when using Rig2D)
node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json

# 3. Verify gameplay loops, restarts, and HUD layout in headless Node.js
node .agents/skills/fizzjs/scripts/check-games.mjs merge --json
```

When adapting a template into your own game, pass your scene factory to `acceptGame` from `.agents/skills/fizzjs/scripts/acceptance.mjs` and assert real gameplay outcomes (score, board state, reset invariants, and unmount/remount cleanup).

### Common Failure Fixes

- **Tap has no effect** — Check the target's center coordinates and verify no HUD decoration intercepts input (`interactive: false` for decorative nodes).
- **HUD overlaps on narrow screens** — Build overlays inside `scene.hud` with `SafeBox2D`, leave a `flex: 1` spacer for gameplay, and test `320 × 568` and landscape viewports.
- **Old callback fires after restart** — Clear pending timers in `reset()` and call `scene.cancelPointers(true)` before resetting board state.
- **Replay differs with the same seed** — Route all randomness through `app.rng` (and `app.rng.fork(...)` for visuals) and isolate `fizzjs/storage` namespaces per game.

---

## Skill Resources

[SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) · [Template guide](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [Acceptance testing](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [Troubleshooting](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md) · [Benchmarks](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
