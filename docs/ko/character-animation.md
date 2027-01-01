# 2D 캐릭터 애니메이션

> 캐릭터 검증에는 `fizzjs@0.10.0`과 `@tinyfizz/fizzjs-rig@0.3.0`을 사용합니다. 검증 도구는 `PosePlayer.clipTimeMs`로 재생 시간을 읽습니다. 업그레이드할 때 뼈대 하나에 스프링을 하나만 설정하세요. 대상이 중복되면 오류가 발생합니다.

[레서판다의 표정과 모자 바꾸기](https://fizzjs.tinyfizz.com/character-slots/?lang=ko) · [장면 소스](../../skills/fizzjs/assets/character-slots/scene.mjs) · [아트 리소스 목록](../../skills/fizzjs/assets/character-slots/character-art.json)

## 레이어별 이미지 준비

출시용 캐릭터와 시각 효과를 보여 주는 데모에는 투명 PNG를 미리 불러와 각 레이어를 `Sprite`로 표시하세요. 임시 도형은 시제품과 테스트에 사용하고, 벡터 스타일이 목표인 경우에는 벡터 원화를 사용하세요.

- 사용 권한을 확인하고 디자인 크기의 공통 캔버스에 원본을 보관하세요. `smile.png`처럼 슬롯 내 종류를 파일명에 넣으세요. 2배로 내보낸 104 × 68픽셀 이미지는 디자인 단위로 52 × 34 크기로 표시합니다.
- 회전할 때 틈이 생기지 않도록 관절 부분을 겹치세요. 투명 여백을 포함한 레이어 크기를 기준으로 회전 중심을 기록하고 `pivotX`, `pivotY`를 정규화한 `anchor`에 연결하세요. 고개를 기울여 `zIndex`를 확인하세요.
- 교체할 눈과 입은 얼굴 바탕에 그리지 마세요. 모든 입 모양은 같은 캔버스와 기준점으로 내보내세요. 마운트 전에 모든 이미지를 불러오고 누락된 파일은 이름을 표시하세요.

## 재생 중 표정과 액세서리 바꾸기

예제의 `scene.mjs`에서 `preloadTextures`와 `createCharacter`를 가져오세요. `const textures = await preloadTextures(app)`으로 이미지를 한 번에 불러온 뒤 `const actor = createCharacter(textures)`로 캐릭터를 만드세요. `actor.rig`의 위치를 정하고 `scene.add(actor.rig)`를 한 번 호출한 다음 `actor.poses.play('sway')`로 몸을 흔들게 하세요. 재생 중에 다음 예제 메서드를 사용하세요.

- **크기와 기준점이 같을 때** — `actor.setExpression('laugh')`로 기존 입 노드의 `Sprite.texture`를 바꿉니다. `smile`, `laugh`, `surprise` 중 선택하며 알 수 없는 값은 `smile`로 돌아갑니다.
- **모양이 다를 때** — `actor.setAccessory('crown')`로 뼈에 연결된 자식 노드의 `visible`을 바꿉니다. `cap`과 `crown` 중 하나만 표시하며 `none`이나 알 수 없는 값은 둘 다 숨깁니다.

눈은 `BlinkController`만 제어하도록 하세요. 노드와 텍스처를 재사용해 재생 중인 동작과 진행 상태를 유지하세요. 움직이는 동안 아홉 가지 조합을 모두 시험하고 `actor.snapshot()`과 화면을 비교하세요. 위치가 어긋나거나 이미지가 잘리거나 모자가 겹치거나 노드 수가 늘어나는지 확인하세요.

저장소에서는 `npm run check:character`를, SDK를 설치한 프로젝트에서는 `node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --json`을 실행하세요. 직접 만든 이미지도 대상 기기에서 확인하세요.

## 직접 만든 캐릭터 검증

`character-slots` 폴더 전체를 복사합니다. `character-art.json`에서 ID, 파일명, 크기, 앵커와 관절 위치를 수정한 뒤 해당 폴더에서 `node sync-art.mjs`를 실행하면 PNG를 정적으로 참조하는 `art.mjs`가 생성됩니다. `source/`의 편집 가능한 레이어에는 Apache-2.0 라이선스가 적용됩니다. 제한된 환경에서는 `preloadTextures(app, urls)`에 전체 경로 목록을 전달하거나 `createCharacter(textures)`에 디코딩한 이미지를 전달합니다.

`--entry`를 생략하면 내장 레서판다만 검사합니다. 같은 슬롯, 뼈대와 흔들림 클립을 사용할 경우 신뢰할 수 있는 프로젝트 루트에서 다음 명령을 실행하고 보고서의 `scope`, `id`, `resources`를 확인합니다. 뼈대가 다르면 검사 코드도 조정합니다.

```bash
node node_modules/fizzjs/skills/fizzjs/scripts/check-character.mjs --entry ./character-slots/scene.mjs --json
```

저장소에서 `npm run test:character-browser`를 실행하면 정지한 모습 9가지를 기준 이미지와 비교하고 이미지 및 레이어 오류를 주입합니다. 일시 정지 중에는 옷이나 화면 크기가 바뀔 때 다시 그립니다. 어두운 배경에서 흰 테두리를 살피고 관절의 겹침, 입의 기준점과 모자의 그리기 순서를 확인합니다. 눈 크기는 눈 깜박임 컨트롤러만 조절하도록 합니다.

### 캐릭터 검증 설정

[character-check.json](../../skills/fizzjs/assets/character-slots/character-check.json)

장면은 다시 생성한 관절 좌표를 사용합니다. `character-check.json`에서 주기 `periodMs`, 트랙별 최소 변화 폭 `minRange`, 눈 깜박임 횟수 범위, 관절 허용 오차, 슬롯 기본값과 그리기 순서를 설정합니다. 슬롯 ID는 리소스 목록과 일치해야 합니다. 여덟 주기 동안 각 조작을 개별 검사합니다. 같은 키와 URL로 동시에 요청하면 한 번만 로드합니다. 캐시된 URL을 변경하기 전에 `unload(key)`를 호출하세요.

`--json`을 사용하면 로그는 표준 오류로 보내고 표준 출력에 보고서 하나만 기록합니다. 기본 시간 제한은 15초입니다. 데스크톱과 모바일에서 각각 정상 화면을 확인한 후 오류를 주입합니다. `dist/regression/character-slots/` 아래에서 예상 밖의 차이는 `failures/`, 주입한 예시는 `faults/`의 `expected.png`, `actual.png`, `diff.png`, `report.json`으로 확인합니다. `npm run test:consumer-browser`로 패키지를 Vite 프로덕션 빌드 후 하위 경로에서 검증합니다.

### 스키마와 오류 진단

[character-art.schema.json](https://fizzjs.tinyfizz.com/schemas/character-art.schema.json) · [character-check.schema.json](https://fizzjs.tinyfizz.com/schemas/character-check.schema.json)

아래 두 스키마를 편집기에서 사용할 수 있습니다. CLI는 오프라인으로 검증합니다. 전체 PNG에는 `frame`을 생략합니다. 아틀라스에서는 원본 픽셀 단위로 `x`, `y`, `w`, `h`를 지정하고 텍스처와 함께 변경합니다. 처음 선택된 버튼과 접근성 레이블이 기본 모습과 일치하는지 확인하세요.

`periodMs`는 클립 길이를 `speed`의 절댓값으로 나눈 값입니다. `PosePlayer.clipTimeMs`는 반복해도 누적되는 밀리초 단위 시계입니다. 역재생 시 감소하고 클립 재생 중이 아니면 `null`입니다. `CHARACTER_PERIOD_MISMATCH`가 발생하면 `issues[]`의 `expectedMs`와 `actualMs`를 비교한 후 뼈, 단계와 `hint`를 확인하세요.

`restRotation`은 기본 각도를 라디안으로 기록합니다. 이동 트랙의 `bounds`는 기본 위치 기준 변위 범위입니다. `maxClosedRatio`는 눈을 떴을 때 대비 감았을 때 높이 비율의 상한입니다. `minClosedMs`와 `maxClosedMs`로 눈을 감는 시간을 설정합니다. 빈도에는 자연스러운 깜박임만 포함합니다. CLI에는 모바일 또는 데스크톱 하나만 설정해도 됩니다. 공식 예제에서는 두 화면에서 각각 정지 모습 9개와 흔들림, 눈 깜박임, 모자 추적을 담은 동작 프레임 7개를 검사합니다. 기준 PNG, 색상 표본, 크기와 설정도 대조합니다.

## 이미지 없이 뼈대 테스트하기

탭하면 점프하고 스스로 눈을 깜박이는 캐릭터를 만드세요.

Vite의 빈 진입 파일에 붙여 넣으세요. 이미지 없이 원 세 개로 캐릭터를 그립니다.

```bash
npm install fizzjs@0.10.0 @tinyfizz/fizzjs-rig@0.3.0
```

```js
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createWebHost } from 'fizzjs/host/web';
import { createRigFromManifest } from '@tinyfizz/fizzjs-rig';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);
const app = createApp({ host: createWebHost({ canvas }), seed: 42 });
const scene = new Scene2D({ background: '#14172b' });

const { rig, poses } = createRigFromManifest({
  x: 360,
  y: 780,
  skeleton: [
    { name: 'body', children: [{ name: 'eyes', y: -18, zIndex: 1 }] },
  ],
  features: ['jump', 'blink'],
}, null, { rng: app.rng.fork('character') });

const body = new Circle2D({ radius: 96, anchor: 'center', fill: '#34d399' });
rig.attach('body', body);
for (const x of [-32, 32]) {
  rig.attach('eyes', new Circle2D({
    x, radius: 11, anchor: 'center', fill: '#14172b', interactive: false,
  }));
}
body.onTap(() => poses.play('jump', { blendMs: 60 }));
scene.add(rig);
app.mount(scene);
app.start();
```

## 뼈대의 움직임

`eyes`는 `body`의 자식 뼈입니다. 점프하면 두 눈도 몸을 따라 움직이고 눈을 깜박일 때는 눈의 세로 배율만 바뀝니다.

장면이 `Rig2D`를 자동으로 갱신하므로 `rig.tick()`을 다시 호출하면 두 번 진행됩니다. 꼬리에는 `SpringFollow`, 머리에는 `LookAt2D`, 눈에는 `BlinkController`를 사용하세요.

## 도형을 스프라이트로 교체하기

PNG를 미리 로드한 뒤 `part` 또는 `image`가 있는 뼈마다 `resolvePart(def, bone)`에서 `Sprite`를 반환하세요. [데모](../demo/)에서 고화질과 벡터 버전을 비교하세요.

의상 교체와 프레임 애니메이션에는 `@tinyfizz/fizzjs-motion`의 `Paperdoll2D`와 `SpriteAnimator`를 사용하세요. 잔상과 타격 정지는 `@tinyfizz/fizzjs-effects`에서 제공합니다.

gzip 35 KiB 한도는 `core + 2d + juice + host/web`에 적용됩니다. 선택 패키지와 이미지는 별도로 측정하세요.

## JSON 검증

[RigManifest](https://fizzjs.tinyfizz.com/schemas/rig-manifest.schema.json) · [PoseClipDef](https://fizzjs.tinyfizz.com/schemas/animation-clip.schema.json) · [AI Skill](https://fizzjs.tinyfizz.com/skills/fizzjs/references/character-animation.md)

FizzJS 프로젝트에 Ajv를 개발 의존성으로 설치하고 파일 이름을 바꾸세요. 뼈 참조를 확인하려면 클립을 매니페스트의 `clips`에 넣으세요.

```bash
npm install --save-dev ajv@8
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs manifest rig.json
node node_modules/fizzjs/skills/fizzjs/scripts/validate-rig.mjs clip action.json
```

뼈마다 스프링은 하나만 지정합니다. JSON 클립은 최소 16ms입니다. 단발 재생은 첫 키 이전과 마지막 키 이후에 각각 해당 포즈를 유지합니다. `--json`으로 오류를 받습니다.

`speed: -1`로 단발 애니메이션을 끝에서 역재생합니다. 속도가 0이거나 유한하지 않으면 재생을 유지하고 `false`를 반환합니다. JSON Pointer는 공백을 유지하고 `/`와 `~`를 이스케이프합니다. 빈 문자열 `""`은 문서의 루트를 가리킵니다.
