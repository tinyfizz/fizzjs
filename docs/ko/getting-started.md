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

## 3. Douyin Station (`dy`)

피드와 상세 화면을 별도 장면으로 만드세요. `switchToken`으로 늦게 로드된 이전 장면을 폐기하고 첫 렌더링 후 `ready()`를 한 번만 호출합니다.

```js
import { createApp } from 'fizzjs/core';
import { createDouyinStationHost } from '@tinyfizz/fizzjs-host-minigame/douyin-station';
import { createFeedScene } from './scenes/feed.js';

const ready = dy.deferFeedReady();
const app = createApp({
  host: createDouyinStationHost({ canvas, dy }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});
app.start();

let currentSceneName = null;
let targetSceneName = null;
let switchToken = 0;
let readySent = false;

function signalReadyOnce() {
  if (readySent) return;
  readySent = true;
  app.afterNextRender(() => ready());
}

async function ensureScene(nextName) {
  targetSceneName = nextName;
  if (currentSceneName === nextName) return;
  const token = ++switchToken;

  try {
    const nextScene =
      nextName === 'detail'
        ? (await import('./scenes/detail.js')).createDetailScene(app)
        : createFeedScene(app);

    if (token !== switchToken || targetSceneName !== nextName) {
      nextScene.dispose?.();
      return;
    }

    currentSceneName = nextName;
    app.replaceScene(nextScene);
    signalReadyOnce();
  } catch {
    if (token === switchToken && nextName === 'detail') {
      currentSceneName = 'feed';
      app.replaceScene(createFeedScene(app));
      signalReadyOnce();
    }
  }
}

dy.onLifecycleChange(({ scene, visible }) => {
  if (visible === false) {
    app.pause();
    return;
  }
  app.resume();
  ensureScene(scene === 'detail' ? 'detail' : 'feed');
});
```

## 4. 리소스 호환성

스프라이트는 PNG(2배 또는 3배), 배경은 JPEG(품질 80–85%), 오디오는 MP3(44.1 kHz), 글꼴은 시스템 글꼴이나 TTF 서브셋을 사용하세요.

일부 환경은 WebP, OGG, WOFF2를 지원하지 않습니다. iframe에서는 `./assets/` 같은 상대 경로를 사용하세요.

[플랫폼 호환성](./platform-compatibility.md)
