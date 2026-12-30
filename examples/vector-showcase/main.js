// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import { createApp } from 'fizzjs/core';
import { createWebHost } from 'fizzjs/host/web';
import { createVectorShowcaseScene } from './scene.js';

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);

const host = createWebHost({ canvas });
const app = createApp({
  host,
  designWidth: 960,
  designHeight: 600,
  seed: 42,
});

const showcase = createVectorShowcaseScene(app);
app.mount(showcase.scene);
app.start();

// Expose handle for automated browser verification without polluting scene.js with DOM globals.
globalThis.__VECTOR_SHOWCASE__ = showcase;
