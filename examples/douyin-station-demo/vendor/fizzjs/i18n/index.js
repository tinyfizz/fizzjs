// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export const SUPPORTED_LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'es', 'pt-BR', 'tr'];

function formatTemplate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_m, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}

export function createI18n(options = {}) {
  const messages = {};
  const fallback = options.fallback || 'en';
  let locale = options.locale || fallback;

  const mergeDict = (loc, dict) => {
    if (!loc || !dict || typeof dict !== 'object') return;
    messages[loc] = messages[loc] ? { ...messages[loc], ...dict } : { ...dict };
  };

  if (options.messages && typeof options.messages === 'object') {
    const keys = Object.keys(options.messages);
    for (let i = 0; i < keys.length; i++) {
      mergeDict(keys[i], options.messages[keys[i]]);
    }
  }

  const lookup = (key) => {
    const direct = messages[locale] && messages[locale][key];
    if (direct !== undefined) return direct;
    const base = locale.includes('-') ? locale.split('-')[0] : '';
    if (base && messages[base] && messages[base][key] !== undefined) return messages[base][key];
    if (messages[fallback] && messages[fallback][key] !== undefined) return messages[fallback][key];
    return undefined;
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
