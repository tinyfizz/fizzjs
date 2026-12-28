# 2D 캐릭터 애니메이션

탭하면 점프하고 스스로 눈을 깜박이는 캐릭터를 만드세요.

Vite의 빈 진입 파일에 붙여 넣으세요. 이미지 없이 원 세 개로 캐릭터를 그립니다.

```bash
npm install fizzjs @tinyfizz/fizzjs-rig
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
}, null, { rng: app.rng });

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
