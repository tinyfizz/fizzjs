// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { createI18n } from 'fizzjs/i18n';
import { languages, messages, resolveLocale } from './locales.js';

const key = 'fizzjs_locale';
const url = new URL(location.href);
let saved;
try {
  saved = localStorage.getItem(key);
} catch {
  // Storage may be unavailable in embedded previews.
}
export const i18n = createI18n({
  locale: resolveLocale(url.searchParams.get('lang'), saved, navigator.languages || [navigator.language]),
  messages,
});

const select = document.getElementById('demo-language');
const home = document.querySelector('.home-link');
const homeUrl = new URL(home.href);
for (const code of languages) {
  const option = new Option(messages[code].name, code);
  option.lang = code;
  select.add(option);
}

function updateShell() {
  document.documentElement.lang = i18n.locale;
  document.title = i18n.t('title');
  select.value = i18n.locale;
  select.setAttribute('aria-label', i18n.t('language'));
  homeUrl.searchParams.set('lang', i18n.locale);
  home.href = homeUrl.href;
  document.getElementById('home-label').textContent = i18n.t('home');
  document.getElementById('sb-title').textContent = i18n.t('title');
  document.getElementById('sb-sub').textContent = i18n.t('subtitle');
  const loader = document.getElementById('boot-loader');
  if (loader) {
    loader.querySelector('.boot-title').textContent = i18n.t('title');
    loader.querySelector('.boot-sub').textContent = i18n.t('loading');
  }
}

updateShell();

export function bindLanguagePicker(refresh) {
  select.onchange = () => {
    i18n.setLocale(select.value);
    updateShell();
    refresh();
    try {
      localStorage.setItem(key, i18n.locale);
    } catch {
      // The current page can still switch languages.
    }
    url.searchParams.set('lang', i18n.locale);
    history.replaceState(history.state, '', url);
  };
}

export function cycleLanguage() {
  select.value = languages[(select.selectedIndex + 1) % languages.length];
  select.dispatchEvent(new Event('change'));
}
