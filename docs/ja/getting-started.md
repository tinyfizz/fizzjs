# クイックスタート

## 1. インストールとインポート

```bash
npm install fizzjs
```

必要なモジュールだけをサブパスから読み込みます。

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

## 2. AI と初めてのゲームを作る

次のコードを Vite などの Web プロジェクトのエントリーファイルに貼り付けます。丸をタップすると得点が増えます。カメラが揺れても HUD は固定されます。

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

[2D キャラクターアニメーション](./character-animation.md) — タップでジャンプし、自動でまばたきするキャラクターを作ります。

## 3. Node.js でのヘッドレス検証（`fizzjs/host/headless`）

`fizzjs/core` と `fizzjs/2d` はブラウザの DOM に依存しないため、同じシーンを Node.js 上で直接実行し、タップ入力やスコア変化をブラウザなしで高速に検証できます。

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

同じゲームロジックをモバイル WebView や iframe、さらに TikTok Minis などのミニゲームランタイム（`@tinyfizz/fizzjs-host-minigame`）へ展開する場合は、`host` アダプターだけを差し替えます。詳しくは[プラットフォーム互換性](./platform-compatibility.md)を参照してください。

## 4. 素材の互換性

スプライトは PNG（2 倍または 3 倍）、背景は JPEG（品質 80～85%）、音声は MP3（44.1 kHz）、フォントはシステム標準かサブセット化した TTF を使います。

WebP、OGG、WOFF2 は環境によって使えません。iframe では `./assets/` のような相対パスを使います。

[プラットフォーム互換性](./platform-compatibility.md)
