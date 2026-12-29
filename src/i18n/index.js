// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export const SUPPORTED_LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'es', 'pt-BR', 'tr'];

function formatTemplate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, k) => Object.hasOwn(vars, k) && vars[k] !== undefined ? String(vars[k]) : match);
}

export function createI18n(options = {}) {
  const messages = Object.create(null);
  const fallback = options.fallback || 'en';
  let locale = options.locale || fallback;

  const mergeDict = (loc, dict) => {
    if (!loc || !dict || typeof dict !== 'object') return;
    Object.assign(messages[loc] ??= Object.create(null), dict);
  };

  if (options.messages && typeof options.messages === 'object') {
    const keys = Object.keys(options.messages);
    for (let i = 0; i < keys.length; i++) {
      mergeDict(keys[i], options.messages[keys[i]]);
    }
  }

  const lookup = (key) => {
    const direct = messages[locale]?.[key];
    if (direct !== undefined) return direct;
    const base = locale.includes('-') ? locale.split('-')[0] : '';
    return messages[base]?.[key] ?? messages[fallback]?.[key];
  };

  return {
    get locale() {
      return locale;
    },
    setLocale(next) {
      if (typeof next === 'string' && next.trim()) locale = next.trim();
      return locale;
    },
    addMessages(loc, dict) {
      mergeDict(loc, dict);
    },
    has(key) {
      return lookup(key) !== undefined;
    },
    t(key, vars) {
      const raw = lookup(key);
      if (raw === undefined) return String(key);
      return formatTemplate(String(raw), vars);
    },
  };
}
