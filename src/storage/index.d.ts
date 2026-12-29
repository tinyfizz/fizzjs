// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { HostAdapter, HostStorageAdapter } from '../core/index.js';

export interface StorageOptions {
  namespace?: string;
  /** Owned v0.8 keys. Omit namespace to move bare keys, or specify the old namespace to index its keys. */
  legacyKeys?: readonly string[];
}

export interface StorageClient {
  readonly temporary: boolean;
  get(key: string, fallback?: string | null): string | null;
  set(key: string, value: string | number | boolean): void;
  remove(key: string): void;
  getJSON<T = unknown>(key: string, fallback?: null | undefined): T | null;
  getJSON<T>(key: string, fallback: T): Exclude<T, undefined> | (undefined extends T ? null : never);
  getJSON<T>(key: string, fallback: T | null | undefined): T | null;
  setJSON(key: string, value: unknown): void;
  clear(): void;
}

export declare function createMemoryStorage(): HostStorageAdapter;
export declare function createStorage(host: HostAdapter | { storage?: HostStorageAdapter } | null | undefined, options?: StorageOptions): StorageClient;
