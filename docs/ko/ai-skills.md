# AI 스킬과 자동 검증

FizzJS는 공식 AI 스킬(`skills/fizzjs/`)을 `fizzjs` npm 패키지에 함께 제공합니다. `llms.txt`, `REFERENCE.md`, 스타터 템플릿, Node.js 헤드리스 검증 스크립트를 통해 코딩 에이전트가 설치된 SDK 버전에 맞는 규칙으로 게임을 작성하고 검증할 수 있습니다.

스킬은 독립적으로 동작합니다. [FizzDev](https://fizzjs.tinyfizz.com/skills/fizzjs/references/fizzdev.md)는 이미 설치된 경우에만 선택적으로 사용하세요. SDK와 설치된 공식 확장 패키지를 함께 업데이트하세요.

브라우저에서 엔진 기능을 직접 체험하려면 [데모](../demo/)를 열어 보세요.

---

## 1. 코딩 에이전트에 스킬 설치하기

에이전트가 현재 프로젝트의 정확한 SDK 버전을 참조하도록 **각 게임 프로젝트 내부**에 설치합니다.

```sh
npm install fizzjs
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs
```

| 도구 / 환경 | 권장 설정 |
| :--- | :--- |
| **Codex, Gemini CLI, Antigravity, Cursor** | 위 `install.mjs` 실행 — 프로젝트 내 `.agents/skills/fizzjs`에 설치됩니다. |
| **Claude Code** | `node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --target .claude/skills/fizzjs` 실행 |
| **웹 채팅 (ChatGPT, Gemini, Claude)** | [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) 또는 [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) 공유(여러 모듈 작업 시 [llms-full.txt](https://fizzjs.tinyfizz.com/llms-full.txt)). |

---

## 2. 다중 버전 프로젝트와 SDK 업그레이드 동기화

구버전 SDK를 쓰는 기존 게임을 유지보수하면서 신버전 SDK로 새 게임을 함께 개발할 때 버전 불일치를 막는 방법입니다.

1. **전역 대신 프로젝트별로 설치합니다.** 각 저장소는 자신의 `node_modules/fizzjs`에서 생성된 `.agents/skills/fizzjs/`를 유지하므로 서로 버전이 섞이지 않습니다.
2. **SDK 업그레이드 시 스킬을 동기화합니다.** 설치 스크립트는 `.fizzjs-version`에 SDK 버전을 기록합니다. 업그레이드 후 `--update`로 갱신합니다.

```sh
npm install fizzjs@0.10.0
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --update
```

0.9.1부터 `--update`는 FizzJS 소유 표시, 버전 표시와 스킬 이름을 확인합니다. 0.9.0 등 표시가 없는 기존 폴더는 옮겨 두고 인수 없이 설치하세요. 업데이트 시 임시 복사본을 검증하고 백업 경로를 출력합니다. 로컬 변경 사항은 이 백업에서 복구하세요. 심볼릭 링크가 없는 실제 경로를 사용하세요. 로컬 업데이트 백업 디렉터리가 커밋되지 않도록 `.fizzjs-*`(예: `.agents/skills/.fizzjs-*`)를 `.gitignore`에 추가하세요.

3. **CI나 스크립트에서 버전 불일치를 검사합니다.**

```sh
node node_modules/fizzjs/skills/fizzjs/scripts/install.mjs --check
```

4. **설치된 `.d.ts` 타입 선언을 최종 기준으로 삼습니다.** `check-api.mjs`는 현재 프로젝트의 `node_modules/fizzjs` 타입을 기준으로 임포트와 인자를 직접 검증합니다.

---

## 3. 내장 스타터 템플릿 (소스 참고)

스킬에는 AI와 개발자가 복사해 확장할 수 있는 10종의 최소 씬 팩토리(각 50~90줄)가 들어 있습니다. 탭 게임을 제외한 나머지는 `stage.mjs`와 `messages.mjs`를 함께 복사합니다(캐릭터 게임은 `buddy.mjs`와 `@tinyfizz/fizzjs-rig`, 옷 입히기는 `@tinyfizz/fizzjs-motion` 필요).

| 장르 | ID | 소스 |
| :--- | :--- | :--- |
| 탭 | `tap-game` | [tap-game/scene.mjs](../../skills/fizzjs/assets/tap-game/scene.mjs) |
| 매치 3 | `match-3` | [templates/match-3.mjs](../../skills/fizzjs/assets/templates/match-3.mjs) |
| 합성 | `merge` | [templates/merge.mjs](../../skills/fizzjs/assets/templates/merge.mjs) |
| 방치형 | `idle` | [templates/idle.mjs](../../skills/fizzjs/assets/templates/idle.mjs) |
| 러너 | `runner` | [templates/runner.mjs](../../skills/fizzjs/assets/templates/runner.mjs) |
| 가상 반려동물 | `virtual-pet` | [templates/virtual-pet.mjs](../../skills/fizzjs/assets/templates/virtual-pet.mjs) |
| 옷 입히기 | `dress-up` | [templates/dress-up.mjs](../../skills/fizzjs/assets/templates/dress-up.mjs) |
| 카드 짝 맞추기 | `cards` | [templates/cards.mjs](../../skills/fizzjs/assets/templates/cards.mjs) |
| 취향 카드 | `interest-card` | [templates/interest-card.mjs](../../skills/fizzjs/assets/templates/interest-card.mjs) |
| 상호작용 캐릭터 | `character` | [templates/character.mjs](../../skills/fizzjs/assets/templates/character.mjs) |

10종 모두 `createGameScene(app, 'ko')`와 `game.setLocale('ko')`로 진행 상태를 유지한 채 6개 언어를 전환할 수 있습니다.

---

## 4. AI 수정 후 자동 검증

```sh
node .agents/skills/fizzjs/scripts/check-api.mjs scene.mjs --json
node .agents/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
node .agents/skills/fizzjs/scripts/check-games.mjs merge --json
```

직접 수정한 게임은 `.agents/skills/fizzjs/scripts/acceptance.mjs`의 `acceptGame`에 씬 팩토리를 전달해 점수, 보드 상태, 재시작 및 재마운트를 검증하세요.

### 자주 발생하는 실패 해결

- **탭이 동작하지 않음** — 대상 중심 좌표와 HUD 장식이 입력을 가로막지 않는지 확인하고 장식은 `interactive: false`로 설정합니다.
- **HUD 겹침** — `scene.hud`에 `SafeBox2D`를 사용하고 게임 영역에 `flex: 1` 공간을 둔 뒤 좁은 화면에서 확인합니다.
- **재시작 후 이전 콜백 실행** — `reset()`에서 타이머를 취소하고 `scene.cancelPointers(true)`를 호출합니다.
- **같은 시드에서 재생 결과 불일치** — 난수는 `app.rng`로 통일하고 저장소 네임스페이스를 게임마다 분리합니다.

---

## 스킬 리소스

[SKILL.md](https://fizzjs.tinyfizz.com/skills/fizzjs/SKILL.md) · [llms.txt](https://fizzjs.tinyfizz.com/llms.txt) · [REFERENCE.md](https://fizzjs.tinyfizz.com/REFERENCE.md) · [템플릿 소스](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [자동 검증](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [문제 해결](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md) · [성능 기준](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
