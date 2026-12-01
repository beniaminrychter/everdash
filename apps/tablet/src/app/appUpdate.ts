import { hardReload } from './hardReload';

export const APP_VERSION_META_NAME = 'everdash-app-version';
export const AUTO_RELOAD_STORAGE_KEY = 'everdash:auto-reload-version:v1';
export const AUTO_RELOAD_COOLDOWN_MS = 5 * 60_000;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface AutoReloadAttempt {
  version: string;
  at: number;
}

let updateReloadInFlight = false;

export function readClientAppVersion(doc: Document | undefined = document): string | null {
  if (!doc) {
    return null;
  }

  const meta = doc.querySelector(`meta[name="${APP_VERSION_META_NAME}"]`);
  const content = meta?.getAttribute('content')?.trim();

  return content || null;
}

function getSessionStorage(): StorageLike | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

function readAutoReloadAttempt(storage?: StorageLike): AutoReloadAttempt | null {
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(AUTO_RELOAD_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'version' in parsed &&
      'at' in parsed &&
      typeof parsed.version === 'string' &&
      typeof parsed.at === 'number' &&
      Number.isFinite(parsed.at)
    ) {
      return { at: parsed.at, version: parsed.version };
    }
  } catch {
    // Ignore malformed or restricted session storage.
  }

  return null;
}

export function recordAutoReloadAttempt(
  version: string,
  storage: StorageLike | undefined = getSessionStorage(),
  now = Date.now(),
): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(AUTO_RELOAD_STORAGE_KEY, JSON.stringify({ at: now, version }));
  } catch {
    // Storage may be unavailable in private browsing.
  }
}

export function clearAutoReloadAttempt(
  storage: StorageLike | undefined = getSessionStorage(),
): void {
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(AUTO_RELOAD_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}

export function shouldAutoReloadForAppVersion({
  clientVersion,
  serverVersion,
  storage,
  now = Date.now(),
  cooldownMs = AUTO_RELOAD_COOLDOWN_MS,
}: {
  clientVersion: string | null;
  serverVersion: string | undefined;
  storage?: StorageLike;
  now?: number;
  cooldownMs?: number;
}): boolean {
  const normalizedServer = serverVersion?.trim();

  if (!clientVersion || !normalizedServer) {
    return false;
  }

  if (normalizedServer === clientVersion) {
    clearAutoReloadAttempt(storage);

    return false;
  }

  const previous = readAutoReloadAttempt(storage);

  if (previous && previous.version === normalizedServer && now - previous.at < cooldownMs) {
    return false;
  }

  return true;
}

/**
 * Checks whether the server is serving a newer tablet build than the one currently loaded
 * and triggers a hard reload to clear caches/service workers and fetch the latest bundle.
 */
export function checkForAppUpdate(
  serverVersion: string | undefined,
  reload: () => Promise<void> = hardReload,
): boolean {
  if (updateReloadInFlight) {
    return true;
  }

  const normalizedServer = serverVersion?.trim();
  const storage = getSessionStorage();
  const clientVersion = readClientAppVersion();

  if (
    !normalizedServer ||
    !shouldAutoReloadForAppVersion({
      clientVersion,
      serverVersion: normalizedServer,
      storage,
    })
  ) {
    return false;
  }

  updateReloadInFlight = true;
  recordAutoReloadAttempt(normalizedServer, storage);

  void reload().catch(() => {
    // If the server is mid-restart or unreachable, allow the next poll to retry cleanly.
    updateReloadInFlight = false;
    clearAutoReloadAttempt(storage);
  });

  return true;
}
