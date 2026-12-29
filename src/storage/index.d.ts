// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import type { HostAdapter, HostStorageAdapter } from '../core/index.js';

export interface StorageOptions {
  namespace?: string;
}

export interface StorageClient {
  readonly temporary: boolean;
  get(key: string, fallback?: string | null): string | null;
  set(key: string, value: string | number | boolean): void;
  remove(key: string): void;
  getJSON<T = unknown>(key: string, fallback?: null | undefined): T | null;
  getJSON<T>(key: string, fallback: T): T;
  setJSON(key: string, value: unknown): void;
  clear(): void;
}

export declare function createMemoryStorage(): HostStorageAdapter;
export declare function createStorage(host: HostAdapter | { storage?: HostStorageAdapter } | null | undefined, options?: StorageOptions): StorageClient;
