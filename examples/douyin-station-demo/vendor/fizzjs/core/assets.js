// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export class AssetLoader {
  constructor(host, theme = null) {
    this._host = host;
    this._theme = theme || {};
    this._cache = new Map();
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
  }

  clear() {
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
    return new Promise((resolve, reject) => {
      const img = this._host.createImage();
      img.onload = () => {
        this._cache.set(key, img);
        resolve(img);
      };
      img.onerror = (err) => {
        reject(new Error(`FizzJS: failed to load asset "${key}" from "${url}"` + (err ? `: ${err}` : '')));
      };
      img.src = url;
    });
  }
}
