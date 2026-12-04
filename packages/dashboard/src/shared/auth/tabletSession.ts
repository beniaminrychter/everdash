export const TABLET_SESSION_HEADER = 'X-EverDash-Device';
export const TABLET_SESSION_STORAGE_KEY = 'everdash:device-session:v1';
export const TABLET_SESSION_DB_NAME = 'everdash-device-session';
export const TABLET_SESSION_STORE_NAME = 'session';
export const TABLET_SESSION_RECORD_KEY = 'current';
// Keep this prefix distinct from `everdash-${encodeURIComponent(scope)}-` so Hard Reload and
// service-worker cache cleanup never remove the device registration backup.
export const TABLET_SESSION_CACHE_NAME = 'everdash-device-session-v1';
const TABLET_SESSION_CACHE_PATH = './__everdash_device_session__';
const TABLET_SESSION_PATTERN = /^[a-f0-9]{32}\.[a-f0-9]{32}\.[a-f0-9]{64}$/;
const DEFAULT_IDB_TIMEOUT_MS = 1000;

export interface AsyncTokenStorage {
  read: () => Promise<string | null>;
  write: (token: string) => Promise<void>;
  clear: () => Promise<void>;
}

export interface SyncTokenStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface TabletSessionStoreOptions {
  localStorage?: SyncTokenStorage | null;
  indexedDb?: AsyncTokenStorage | null;
  cacheStorage?: AsyncTokenStorage | null;
}

export interface TabletSessionStore {
  get: () => string | null;
  load: () => Promise<string | null>;
  save: (token: string) => Promise<void>;
  clear: () => Promise<void>;
  applyHeader: (xhr: Pick<XMLHttpRequest, 'setRequestHeader'>) => void;
}

export function isValidTabletSessionToken(value: unknown): value is string {
  return typeof value === 'string' && TABLET_SESSION_PATTERN.test(value);
}

function defaultLocalStorage(): SyncTokenStorage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage may be disabled in restricted browser modes.
  }

  return null;
}

function withTimeout<T>(operation: Promise<T>, fallback: T, timeoutMs: number): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, timeoutMs);

    operation
      .then((value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      });
  });
}

function openSessionDatabase(timeoutMs = DEFAULT_IDB_TIMEOUT_MS): Promise<IDBDatabase | null> {
  let factory: IDBFactory | undefined;

  try {
    if (typeof window !== 'undefined' && window.indexedDB) {
      factory = window.indexedDB;
    }
  } catch {
    return Promise.resolve(null);
  }

  if (!factory) {
    return Promise.resolve(null);
  }

  return new Promise<IDBDatabase | null>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    try {
      const request = factory.open(TABLET_SESSION_DB_NAME, 1);

      request.addEventListener('upgradeneeded', () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(TABLET_SESSION_STORE_NAME)) {
          db.createObjectStore(TABLET_SESSION_STORE_NAME);
        }
      });

      request.addEventListener('success', () => {
        if (settled) {
          request.result.close();
          return;
        }

        settled = true;
        clearTimeout(timer);
        resolve(request.result);
      });

      const fail = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      };

      request.addEventListener('error', fail);
      request.addEventListener('blocked', fail);
    } catch {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

function createIndexedDbStorage(timeoutMs = DEFAULT_IDB_TIMEOUT_MS): AsyncTokenStorage {
  return {
    read: async () => {
      const db = await openSessionDatabase(timeoutMs);

      if (!db) {
        return null;
      }

      return withTimeout(
        new Promise<string | null>((resolve) => {
          try {
            const tx = db.transaction(TABLET_SESSION_STORE_NAME, 'readonly');
            const store = tx.objectStore(TABLET_SESSION_STORE_NAME);
            const request = store.get(TABLET_SESSION_RECORD_KEY);

            request.addEventListener('success', () => {
              const value = request.result;
              db.close();
              resolve(isValidTabletSessionToken(value) ? value : null);
            });

            const fail = () => {
              db.close();
              resolve(null);
            };

            request.addEventListener('error', fail);
            tx.addEventListener('abort', fail);
          } catch {
            db.close();
            resolve(null);
          }
        }),
        null,
        timeoutMs,
      );
    },

    write: async (token: string) => {
      const db = await openSessionDatabase(timeoutMs);

      if (!db) {
        return;
      }

      await withTimeout(
        new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(TABLET_SESSION_STORE_NAME, 'readwrite');
            const store = tx.objectStore(TABLET_SESSION_STORE_NAME);

            store.put(token, TABLET_SESSION_RECORD_KEY);

            const done = () => {
              db.close();
              resolve();
            };

            tx.addEventListener('complete', done);
            tx.addEventListener('error', done);
            tx.addEventListener('abort', done);
          } catch {
            db.close();
            resolve();
          }
        }),
        undefined,
        timeoutMs,
      );
    },

    clear: async () => {
      const db = await openSessionDatabase(timeoutMs);

      if (!db) {
        return;
      }

      await withTimeout(
        new Promise<void>((resolve) => {
          try {
            const tx = db.transaction(TABLET_SESSION_STORE_NAME, 'readwrite');
            const store = tx.objectStore(TABLET_SESSION_STORE_NAME);

            store.delete(TABLET_SESSION_RECORD_KEY);

            const done = () => {
              db.close();
              resolve();
            };

            tx.addEventListener('complete', done);
            tx.addEventListener('error', done);
            tx.addEventListener('abort', done);
          } catch {
            db.close();
            resolve();
          }
        }),
        undefined,
        timeoutMs,
      );
    },
  };
}

function sessionCacheUrl(): string | null {
  try {
    if (typeof document !== 'undefined' && document.baseURI) {
      return new URL(TABLET_SESSION_CACHE_PATH, document.baseURI).href;
    }

    if (typeof window !== 'undefined' && window.location) {
      return new URL(TABLET_SESSION_CACHE_PATH, window.location.href).href;
    }
  } catch {
    return null;
  }

  return null;
}

function getBrowserCaches(): CacheStorage | null {
  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      return window.caches;
    }
  } catch {
    // CacheStorage is unavailable on insecure origins or restricted contexts.
  }

  return null;
}

function createCacheStorageBackup(): AsyncTokenStorage {
  return {
    read: async () => {
      const cachesApi = getBrowserCaches();
      const url = sessionCacheUrl();

      if (!cachesApi || !url) {
        return null;
      }

      try {
        const cache = await cachesApi.open(TABLET_SESSION_CACHE_NAME);
        const response = await cache.match(url);

        if (!response) {
          return null;
        }

        const text = (await response.text()).trim();

        return isValidTabletSessionToken(text) ? text : null;
      } catch {
        return null;
      }
    },

    write: async (token: string) => {
      const cachesApi = getBrowserCaches();
      const url = sessionCacheUrl();

      if (!cachesApi || !url || typeof Response !== 'function') {
        return;
      }

      try {
        const cache = await cachesApi.open(TABLET_SESSION_CACHE_NAME);
        await cache.put(
          url,
          new Response(token, {
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          }),
        );
      } catch {
        // CacheStorage backup is best-effort.
      }
    },

    clear: async () => {
      const cachesApi = getBrowserCaches();

      if (!cachesApi) {
        return;
      }

      try {
        await cachesApi.delete(TABLET_SESSION_CACHE_NAME);
      } catch {
        // Ignore cache deletion failures.
      }
    },
  };
}

export function createTabletSessionStore(
  options: TabletSessionStoreOptions = {},
): TabletSessionStore {
  let memoryToken: string | null = null;
  let generation = 0;

  const getLocal = () =>
    options.localStorage === undefined ? defaultLocalStorage() : options.localStorage;
  const indexedDb = options.indexedDb === undefined ? createIndexedDbStorage() : options.indexedDb;
  const cacheStorage =
    options.cacheStorage === undefined ? createCacheStorageBackup() : options.cacheStorage;

  const readLocal = (): string | null => {
    const local = getLocal();

    if (!local) {
      return null;
    }

    try {
      const value = local.getItem(TABLET_SESSION_STORAGE_KEY);
      return isValidTabletSessionToken(value) ? value : null;
    } catch {
      return null;
    }
  };

  const writeLocal = (token: string): void => {
    const local = getLocal();

    if (!local) {
      return;
    }

    try {
      local.setItem(TABLET_SESSION_STORAGE_KEY, token);
    } catch {
      // Ignore storage quota or private-browsing failures.
    }
  };

  const clearLocal = (): void => {
    const local = getLocal();

    if (!local) {
      return;
    }

    try {
      local.removeItem(TABLET_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors during cleanup.
    }
  };

  const writeAll = async (token: string): Promise<void> => {
    writeLocal(token);

    const tasks: Promise<void>[] = [];

    if (indexedDb) {
      tasks.push(indexedDb.write(token).catch(() => undefined));
    }

    if (cacheStorage) {
      tasks.push(cacheStorage.write(token).catch(() => undefined));
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  };

  const get = (): string | null => {
    if (memoryToken) {
      return memoryToken;
    }

    const fromLocal = readLocal();

    if (fromLocal) {
      memoryToken = fromLocal;
    }

    return memoryToken;
  };

  const load = async (): Promise<string | null> => {
    const startGeneration = generation;

    if (memoryToken) {
      return memoryToken;
    }

    const fromLocal = readLocal();

    if (fromLocal) {
      if (generation === startGeneration) {
        memoryToken = fromLocal;
        void writeAll(fromLocal);
      }

      return memoryToken;
    }

    if (indexedDb) {
      const fromIdb = await indexedDb.read().catch(() => null);

      if (generation !== startGeneration) {
        return memoryToken;
      }

      if (isValidTabletSessionToken(fromIdb)) {
        memoryToken = fromIdb;
        void writeAll(fromIdb);
        return memoryToken;
      }
    }

    if (cacheStorage) {
      const fromCache = await cacheStorage.read().catch(() => null);

      if (generation !== startGeneration) {
        return memoryToken;
      }

      if (isValidTabletSessionToken(fromCache)) {
        memoryToken = fromCache;
        void writeAll(fromCache);
        return memoryToken;
      }
    }

    return memoryToken;
  };

  const save = async (token: string): Promise<void> => {
    if (!isValidTabletSessionToken(token)) {
      return;
    }

    generation += 1;
    memoryToken = token;
    await writeAll(token);
  };

  const clear = async (): Promise<void> => {
    generation += 1;
    memoryToken = null;
    clearLocal();

    const tasks: Promise<void>[] = [];

    if (indexedDb) {
      tasks.push(indexedDb.clear().catch(() => undefined));
    }

    if (cacheStorage) {
      tasks.push(cacheStorage.clear().catch(() => undefined));
    }

    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  };

  const applyHeader = (xhr: Pick<XMLHttpRequest, 'setRequestHeader'>): void => {
    const token = get();

    if (token) {
      xhr.setRequestHeader(TABLET_SESSION_HEADER, token);
    }
  };

  return {
    get,
    load,
    save,
    clear,
    applyHeader,
  };
}

const defaultStore = createTabletSessionStore();

export const getTabletSession = defaultStore.get;
export const loadTabletSession = defaultStore.load;
export const saveTabletSession = defaultStore.save;
export const clearTabletSession = defaultStore.clear;
export const applyTabletSessionHeader = defaultStore.applyHeader;
