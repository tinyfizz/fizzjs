// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export class AssetLoader {
  constructor(host, theme = null) {
    this._host = host;
    this._theme = theme || {};
    this._cache = new Map();
    this._pending = new Map();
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
    this._pending.delete(key);
  }

  clear() {
    this._pending.clear();
    this._cache.clear();
  }

  async load(manifest) {
    const entries = Object.entries(manifest || {});
    const overrides = (this._theme && this._theme.textures) || {};

    await Promise.all(
      entries.map(([key, defaultUrl]) => {
        const url = overrides[key] || defaultUrl;
        if (this._cache.has(key)) return Promise.resolve();
        const current = this._pending.get(key);
        if (current && current.url === url) return current.promise;
        // Publish the promise before host callbacks can synchronously reenter load().
        const request = { url };
        let begin;
        request.promise = new Promise((resolve, reject) => {
          begin = () => this._loadImage(key, request).then(resolve, reject);
        }).finally(() => {
          if (this._pending.get(key) === request) this._pending.delete(key);
        });
        this._pending.set(key, request);
        begin();
        return request.promise;
      }),
    );
  }

  _loadImage(key, request) {
    const { url } = request;
    return new Promise((resolve, reject) => {
      const img = this._host.createImage();
      const cleanup = () => {
        img.onload = null;
        img.onerror = null;
      };
      img.onload = () => {
        cleanup();
        if (this._pending.get(key) !== request) {
          resolve(null);
          return;
        }
        this._cache.set(key, img);
        resolve(img);
      };
      img.onerror = (err) => {
        cleanup();
        if (this._pending.get(key) !== request) {
          resolve(null);
          return;
        }
        reject(new Error(`FizzJS: failed to load asset "${key}" from "${url}"` + (err ? `: ${err}` : '')));
      };
      img.src = url;
    });
  }
}
