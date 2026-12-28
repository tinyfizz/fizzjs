# 게임 템플릿과 자동 검증

표에서 게임을 선택하고 코드로 소스를 확인하세요. 탭 게임을 제외하고 장면과 `stage.mjs` + `messages.mjs`를 함께 복사합니다. 반려동물과 캐릭터에는 `buddy.mjs`와 `@tinyfizz/fizzjs-rig`가, 옷 입히기에는 `@tinyfizz/fizzjs-motion`이 필요합니다. 캐릭터는 기본적으로 로컬에서 동작하며 `setSequence`로 AI가 생성한 동작 목록을 받을 수 있습니다.

10가지 게임 모두 영어, 중국어 간체, 일본어, 한국어, 스페인어, 브라질 포르투갈어를 지원합니다. 언어를 바꿔도 진행 상황이 유지됩니다.

`createGameScene(app, 'ko')` · `game.setLocale('ko')`

| 게임 10종 플레이 | ID |
| --- | --- |
| [탭](../starters/?game=tap-game) | `tap-game` |
| [매치 3](../starters/?game=match-3) | `match-3` |
| [합성](../starters/?game=merge) | `merge` |
| [방치형](../starters/?game=idle) | `idle` |
| [러너](../starters/?game=runner) | `runner` |
| [가상 반려동물](../starters/?game=virtual-pet) | `virtual-pet` |
| [옷 입히기](../starters/?game=dress-up) | `dress-up` |
| [카드 짝 맞추기](../starters/?game=cards) | `cards` |
| [취향 카드](../starters/?game=interest-card) | `interest-card` |
| [상호작용 캐릭터](../starters/?game=character) | `character` |

`game.reset()`은 진행 중인 터치를 취소합니다. `app.mount(null)` 후 같은 장면을 다시 마운트하면 타이머와 레이아웃 감시가 재개됩니다. 턴 도중 전환과 입력 후 HUD를 확인하세요.

## 자동 검증

의존성을 설치한 뒤 저장소에서 다음 명령으로 개별 게임, 전체 템플릿, AI 자료를 차례로 검증합니다. 수정한 장면 생성 함수를 `acceptGame`에 전달하고 입력 후 점수나 보드의 변화를 확인하세요.

```sh
npm run check:games -- merge
npm run check:games
npm run check:ai
npm run --silent check:games -- merge --json
```

750ms 안에 다시 탭하면 콤보가 이어지고 세 번째마다 배율 적용 후 10점이 추가됩니다. 드래그와 스냅은 중첩된 크기와 회전을 반영합니다. 재시작 시 터치를 취소하고 재시작 50회, 장면 재생성 5회, 구독 해제를 검사합니다.

## 검증 실패 해결

- 탭이 안 됨 — 대상 중심과 HUD의 입력 차단 여부를 확인하세요.
- HUD 겹침 — `scene.hud`에 `SafeBox2D`를 추가하고 좁은 화면에서 다시 확인하세요.
- 재시작 후 이전 동작 실행 — 이전 타이머를 취소하고 카드 불일치 중 재시작한 뒤 700ms 기다리세요.
- 재현 결과 불일치 — `app.rng`를 사용하고 저장 데이터를 분리한 뒤 첫 차이를 비교하세요.

[게임 10종 플레이](../starters/) · [템플릿 소스](https://fizzjs.tinyfizz.com/skills/fizzjs/references/templates.md) · [자동 검증](https://fizzjs.tinyfizz.com/skills/fizzjs/references/testing.md) · [문제 해결](https://fizzjs.tinyfizz.com/skills/fizzjs/references/troubleshooting.md)

## 성능 벤치마크

게임 10종, 노드 1,000개, 레이아웃 셀 100개, 입자 500개, 리그 20개와 100개를 측정합니다. Node에서 첫 프레임, P50, P95, P99 및 Canvas 작업 수를 기록합니다. 같은 기기에서 변경 전후를 비교하세요.

```sh
npm run benchmark -- --output before.json
npm run benchmark -- --compare before.json --output after.json
npm run check:perf
npm run perf:trend -- before.json after.json
npx --no-install playwright-core install chromium
npm run test:browser
npm run test:consumer-browser
```

50회 재시작마다 먼저 게임을 진행한 뒤 버튼이 한 번만 반응하고 상태가 복원되는지 확인합니다. Chromium 설치 후 `npm run test:acceptance-faults`로 입력 차단, 입자 누락 및 애니메이션 정지를 감지합니다. 844 × 310 가로 캔버스에서도 안전 영역과 HUD 터치를 확인합니다.

같은 기기에서 5회 측정값의 중앙값을 비교하세요. 장면 재생성과 동일 장면 재마운트를 각각 48회 실행하고 강제 GC 후 힙 순증가를 각 2 MiB로 제한합니다. Chromium에서 6개 언어, 태블릿, 가로 화면, 결과 화면 및 CPU 4배 감속 상태의 네 가지 부하를 검사합니다. 실기기에서도 별도로 측정하세요.

[브라우저 프레임 간격 측정](../starters/?perf=1&game=virtual-pet&lang=ko)

처음 60개 간격을 제외한 뒤 300개를 기록해 JSON으로 저장합니다. 화면 크기 변경, 탭 숨김 또는 언어 변경 시 측정을 다시 시작합니다. [측정 방법 및 참고 결과](https://fizzjs.tinyfizz.com/skills/fizzjs/references/performance.md)
