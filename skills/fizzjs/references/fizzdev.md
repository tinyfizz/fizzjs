# Optional FizzDev commands

Use FizzDev for additional checks or an explicitly requested build in a trusted project. It executes project configuration and game code. The [SDK workflow](testing.md) runs independently, including the copied Tap test and the gameplay acceptance harness.

## Choose an existing installation

FizzDev 0.1.0 requires Node.js 22.12 or newer. Prefer an installed project executable (`./node_modules/.bin/fizzdev` on Unix or `node_modules\.bin\fizzdev.cmd` on Windows). Otherwise use `fizzdev` if available on PATH. Substitute the chosen executable in the examples and check `fizzdev --help --json` for supported commands. Avoid an implicit download through `npx`. Keep the CLI out of game imports and production dependencies.

If unavailable, use the SDK tests and the project's own build scripts. Report any specifically requested CLI step that could not run. If a command runs and fails, retain its exit status and diagnostics. Passing a different test does not resolve that failure.

## Pick the check that answers the question

Run from the game root. For a copied Tap pair, use the actual scene path directly.

```sh
node verify.mjs
fizzdev inspect ./scene.mjs --mode headless --json
```

For a project with a recognized entry such as `src/main.mjs` or `project.entry` in `fizzdev.config.js`, use the commands below as needed. Preserve existing entries and configuration.

| Task | Command |
| --- | --- |
| Check Node, project SDK and Skill versions | `fizzdev doctor --json` |
| Scan imports and zero-DOM rules | `fizzdev check --json` |
| Investigate layout and hit ownership | `fizzdev inspect --out reports/fizzdev --json` |
| Compare same-seed final snapshots | `fizzdev replay --seed 42 --ticks 60 --json` |
| Run doctor, check, headless inspection and replay in order | `fizzdev verify --seed 42 --ticks 60 --json` |
| Produce a Web artifact when requested | `fizzdev build --target web --json` |

Pass `--skill-dir .claude/skills/fizzjs` to doctor or verify for that installation. Replay and verify require `snapshot()` on the game or scene. Replay compares two runs without simulated clicks. Keep game-specific assertions for input, scoring and reset. For projects without snapshots, run the applicable checks separately.

Use dedicated output directories. For Chromium screenshots, use `inspect --mode browser --out reports/fizzdev --json` with a compatible browser installed. Check the actual delivered artifact on its host. Static checks, headless results and Web screenshots each cover different behavior.
