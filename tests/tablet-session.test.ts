import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createTabletSessionStore,
  isValidTabletSessionToken,
  TABLET_SESSION_HEADER,
  TABLET_SESSION_STORAGE_KEY,
} from '@everdash/dashboard/shared/auth/tabletSession';
import type {
  AsyncTokenStorage,
  SyncTokenStorage,
} from '@everdash/dashboard/shared/auth/tabletSession';

const VALID_TOKEN = `${'a'.repeat(32)}.${'b'.repeat(32)}.${'c'.repeat(64)}`;
const SECOND_TOKEN = `${'1'.repeat(32)}.${'2'.repeat(32)}.${'3'.repeat(64)}`;

function memoryLocalStorage(initial?: Record<string, string>): SyncTokenStorage & {
  values: Map<string, string>;
} {
  const values = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

function memoryAsyncStorage(initial: string | null = null): AsyncTokenStorage & {
  current: string | null;
} {
  const box = { current: initial };
  return {
    get current() {
      return box.current;
    },
    set current(value: string | null) {
      box.current = value;
    },
    read: async () => box.current,
    write: async (token) => {
      box.current = token;
    },
    clear: async () => {
      box.current = null;
    },
  };
}

test('validates tablet session token format strictly', () => {
  assert.equal(isValidTabletSessionToken(VALID_TOKEN), true);
  assert.equal(isValidTabletSessionToken('short.token.value'), false);
  assert.equal(
    isValidTabletSessionToken(`${'A'.repeat(32)}.${'b'.repeat(32)}.${'c'.repeat(64)}`),
    false,
  );
  assert.equal(isValidTabletSessionToken(null), false);
  assert.equal(isValidTabletSessionToken(undefined), false);
});

test('persists across localStorage, IndexedDB, and CacheStorage and clears all layers', async () => {
  const local = memoryLocalStorage();
  const idb = memoryAsyncStorage();
  const cache = memoryAsyncStorage();
  const store = createTabletSessionStore({
    localStorage: local,
    indexedDb: idb,
    cacheStorage: cache,
  });

  await store.save(VALID_TOKEN);
  assert.equal(store.get(), VALID_TOKEN);
  assert.equal(local.values.get(TABLET_SESSION_STORAGE_KEY), VALID_TOKEN);
  assert.equal(idb.current, VALID_TOKEN);
  assert.equal(cache.current, VALID_TOKEN);

  const headers = new Map<string, string>();
  store.applyHeader({
    setRequestHeader: (name, value) => {
      headers.set(name, value);
    },
  });
  assert.equal(headers.get(TABLET_SESSION_HEADER), VALID_TOKEN);

  await store.clear();
  assert.equal(store.get(), null);
  assert.equal(local.values.has(TABLET_SESSION_STORAGE_KEY), false);
  assert.equal(idb.current, null);
  assert.equal(cache.current, null);
});

test('recovers from IndexedDB or CacheStorage when localStorage is wiped and heals missing layers', async () => {
  const localAfterWipe = memoryLocalStorage();
  const idb = memoryAsyncStorage(VALID_TOKEN);
  const cache = memoryAsyncStorage(null);

  const recoveredFromIdb = createTabletSessionStore({
    localStorage: localAfterWipe,
    indexedDb: idb,
    cacheStorage: cache,
  });

  assert.equal(await recoveredFromIdb.load(), VALID_TOKEN);
  assert.equal(recoveredFromIdb.get(), VALID_TOKEN);
  assert.equal(localAfterWipe.values.get(TABLET_SESSION_STORAGE_KEY), VALID_TOKEN);
  await Promise.resolve();
  assert.equal(cache.current, VALID_TOKEN);

  const localEmpty = memoryLocalStorage();
  const idbEmpty = memoryAsyncStorage(null);
  const cacheBackup = memoryAsyncStorage(SECOND_TOKEN);

  const recoveredFromCache = createTabletSessionStore({
    localStorage: localEmpty,
    indexedDb: idbEmpty,
    cacheStorage: cacheBackup,
  });

  assert.equal(await recoveredFromCache.load(), SECOND_TOKEN);
  assert.equal(localEmpty.values.get(TABLET_SESSION_STORAGE_KEY), SECOND_TOKEN);
  await Promise.resolve();
  assert.equal(idbEmpty.current, SECOND_TOKEN);
});

test('ignores failing storage layers and prevents stale async load from overwriting save or clear', async () => {
  const brokenLocal: SyncTokenStorage = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };

  let resolveSlowRead: ((value: string | null) => void) | undefined;
  const slowIdb: AsyncTokenStorage = {
    read: () =>
      new Promise<string | null>((resolve) => {
        resolveSlowRead = resolve;
      }),
    write: async () => {
      throw new Error('idb write failed');
    },
    clear: async () => {
      throw new Error('idb clear failed');
    },
  };

  const store = createTabletSessionStore({
    localStorage: brokenLocal,
    indexedDb: slowIdb,
    cacheStorage: null,
  });

  const pendingLoad = store.load();
  await store.save(SECOND_TOKEN);
  resolveSlowRead?.(VALID_TOKEN);
  assert.equal(await pendingLoad, SECOND_TOKEN);
  assert.equal(store.get(), SECOND_TOKEN);

  await store.clear();
  assert.equal(store.get(), null);
});
