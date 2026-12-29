# 빠른 시작

## 1. 설치 및 모듈 가져오기

```bash
npm install fizzjs
```

필요한 모듈만 하위 경로에서 가져오세요.

```js
import { createApp, Ease } from 'fizzjs/core';
import {
  Button2D,
  Circle2D,
  Grid2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';
```

## 2. AI로 첫 게임 만들기

Vite 같은 웹 프로젝트의 진입 파일에 다음 코드를 붙여 넣으세요. 원을 탭하면 점수가 올라갑니다. 카메라가 흔들려도 HUD는 고정됩니다.

```js
import { createApp } from 'fizzjs/core';
import {
  Button2D,
  Circle2D,
  Rect2D,
  SafeBox2D,
  Scene2D,
  Stack2D,
  Text2D,
} from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

const canvas = document.createElement('canvas');
canvas.style.cssText = 'display:block;position:fixed;inset:0;width:100%;height:100%;touch-action:none';
document.body.appendChild(canvas);

const app = createApp({
  host: createWebHost({ canvas }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});

const scene = new Scene2D({ background: '#14172b' });
const juice = createJuice(scene);
let score = 0;

// 1. Gameplay target in World layer (moves with camera shake)
const mascot = new Circle2D({
  x: 360,
  y: 760,
  radius: 86,
  anchor: 'center',
  fill: '#34d399',
});
scene.add(mascot);

// 2. Declarative Safe-Area HUD (immune to camera shake, clears avoidAreas)
const hud = new SafeBox2D({
  mode: 'centeredBand',
  padding: [40, 24, 56, 24],
  gap: 16,
});

const header = new Stack2D({
  direction: 'row',
  justify: 'space-between',
  padding: [14, 20],
  fill: '#1e293b',
  radius: 18,
});
const scoreText = new Text2D({ text: 'Score: 0', fontSize: 32, fontWeight: 'bold', fill: '#fde047' });
header.add(new Text2D({ text: 'Fizz Tap', fontSize: 32, fontWeight: 'bold' }), scoreText);

const spacer = new Rect2D({ flex: 1, fill: null }); // transparent gap passes clicks to mascot

const resetBtn = new Button2D({
  text: 'Reset',
  height: 92,
  fill: '#f97316',
  pressedFill: '#ea580c',
  radius: 24,
  onTap: () => {
    score = 0;
    scoreText.text = 'Score: 0';
    juice.pop(resetBtn);
  },
});

mascot.onTap((pt) => {
  score += 1;
  scoreText.text = `Score: ${score}`;
  juice.pop(mascot);
  juice.burst(pt);
  juice.floatText(pt, '+1');
  juice.shake(scene.camera, 6, 120);
});

hud.add(header, spacer, resetBtn);
scene.hud.add(hud);
app.mount(scene);
app.start();
```

[2D 캐릭터 애니메이션](./character-animation.md) — 탭하면 점프하고 스스로 눈을 깜박이는 캐릭터를 만드세요.

## 3. Node.js 무헤드 검증 (`fizzjs/host/headless`)

`fizzjs/core`와 `fizzjs/2d`는 브라우저 DOM에 의존하지 않으므로, 브라우저를 띄우지 않고도 Node.js에서 동일한 장면을 실행하고 탭 입력과 게임 상태를 밀리초 단위로 검증할 수 있습니다.

```js
import assert from 'node:assert/strict';
import { createApp } from 'fizzjs/core';
import { Circle2D, Scene2D } from 'fizzjs/2d';
import { createHeadlessHost, tapNode } from 'fizzjs/host/headless';

const host = createHeadlessHost({ width: 390, height: 844, dpr: 2 });
const app = createApp({ host, designWidth: 720, designHeight: 1560 });

let score = 0;
const scene = new Scene2D({ background: '#14172b' });
const target = new Circle2D({ x: 360, y: 760, radius: 86, anchor: 'center', fill: '#34d399' });
target.onTap(() => { score += 1; });
scene.add(target);

app.mount(scene);
app.start();
host.advanceFrame(16);

assert.equal(tapNode(app, target), true);
assert.equal(score, 1);
```

동일한 게임 로직을 모바일 WebView나 iframe, 또는 TikTok Minis 같은 미니게임 런타임(`@tinyfizz/fizzjs-host-minigame`)으로 배포할 때는 `host` 어댑터만 교체하면 됩니다. 자세한 내용은 [플랫폼 호환성](./platform-compatibility.md)을 참고하세요.

## 4. 리소스 호환성

스프라이트는 PNG(2배 또는 3배), 배경은 JPEG(품질 80–85%), 오디오는 MP3(44.1 kHz), 글꼴은 시스템 글꼴이나 TTF 서브셋을 사용하세요.

일부 환경은 WebP, OGG, WOFF2를 지원하지 않습니다. iframe에서는 `./assets/` 같은 상대 경로를 사용하세요.

[플랫폼 호환성](./platform-compatibility.md)
