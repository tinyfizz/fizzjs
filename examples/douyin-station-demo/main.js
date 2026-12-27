// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createApp } from './vendor/fizzjs/core/index.js';
import { createDouyinStationHost } from './vendor/fizzjs/host/douyin-station.js';
import { createFeedScene } from './scenes/feed.js';

const ready = dy.deferFeedReady();
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);

const app = createApp({
  host: createDouyinStationHost({ canvas, dy }),
  designWidth: 720,
  designHeight: 1560,
  maxDpr: 2,
});

const state = {
  score: 0,
  enterDetail: () => dy.enterDetail(),
};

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
    let nextScene;
    if (nextName === 'detail') {
      const mod = await import('./scenes/detail.js');
      nextScene = mod.createDetailScene(app, state);
    } else {
      nextScene = createFeedScene(app, state);
    }

    if (token !== switchToken || targetSceneName !== nextName) {
      nextScene.dispose();
      return;
    }

    currentSceneName = nextName;
    app.replaceScene(nextScene);
    signalReadyOnce();
  } catch (_err) {
    if (token === switchToken && nextName === 'detail') {
      currentSceneName = 'feed';
      app.mount(createFeedScene(app, state));
      signalReadyOnce();
    }
  }
}

dy.onLifecycleChange((lc) => {
  if (lc && lc.visible === false) {
    app.pause();
    return;
  }
  app.resume();
  const nextName = lc && lc.scene === 'detail' ? 'detail' : 'feed';
  ensureScene(nextName);
});
