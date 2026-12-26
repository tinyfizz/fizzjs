// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export declare const SUPPORTED_LOCALES: readonly string[];

export interface I18nOptions {
  locale?: string;
  fallback?: string;
  messages?: Record<string, Record<string, string>>;
}

export interface I18nClient {
  readonly locale: string;
  setLocale(next: string): string;
  addMessages(locale: string, dict: Record<string, string>): void;
  has(key: string): boolean;
  t(key: string, vars?: Record<string, string | number | boolean>): string;
}

export declare function createI18n(options?: I18nOptions): I18nClient;
