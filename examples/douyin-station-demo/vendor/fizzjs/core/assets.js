// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export class AssetLoader {
  constructor(host, theme = null) {
    this._host = host;
    this._theme = theme || {};
    this._cache = new Map();
    this._generation = 0;
    this._pendingTokens = new Map();
  }

  setTheme(theme) {
    this._theme = theme || {};
  }

  color(name, fallback = '#ffffff') {
    const colors = this._theme && this._theme.colors;
    return (colors && colors[name]) || fallback;
  }

  string(name, fallback = '') {
    const strings = this._theme && this._theme.strings;
    return (strings && strings[name]) || fallback;
  }

  get(key) {
    return this._cache.get(key) || null;
  }

  has(key) {
    return this._cache.has(key);
  }

  unload(key) {
    this._cache.delete(key);
    this._pendingTokens.set(key, (this._pendingTokens.get(key) || 0) + 1);
  }

  clear() {
    this._generation += 1;
    this._pendingTokens.clear();
    this._cache.clear();
  }

  async load(manifest) {
    const entries = Object.entries(manifest || {});
    const overrides = (this._theme && this._theme.textures) || {};

    await Promise.all(
      entries.map(([key, defaultUrl]) => {
        const url = overrides[key] || defaultUrl;
        if (this._cache.has(key)) return Promise.resolve();
        return this._loadImage(key, url);
      }),
    );
  }

  _loadImage(key, url) {
    const gen = this._generation;
    const token = (this._pendingTokens.get(key) || 0) + 1;
    this._pendingTokens.set(key, token);
    return new Promise((resolve, reject) => {
      const img = this._host.createImage();
      const cleanup = () => {
        img.onload = null;
        img.onerror = null;
      };
      img.onload = () => {
        cleanup();
        if (this._generation !== gen || this._pendingTokens.get(key) !== token) {
          resolve(null);
          return;
        }
        this._cache.set(key, img);
        resolve(img);
      };
      img.onerror = (err) => {
        cleanup();
        if (this._generation !== gen || this._pendingTokens.get(key) !== token) {
          resolve(null);
          return;
        }
        reject(new Error(`FizzJS: failed to load asset "${key}" from "${url}"` + (err ? `: ${err}` : '')));
      };
      img.src = url;
    });
  }
}
