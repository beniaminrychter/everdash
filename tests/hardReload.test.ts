import assert from 'node:assert/strict';
import test from 'node:test';
import { clearAppShell, reloadUrl } from '../apps/tablet/src/app/hardReload';
import {
  AUTO_RELOAD_COOLDOWN_MS,
  recordAutoReloadAttempt,
  shouldAutoReloadForAppVersion,
} from '../apps/tablet/src/app/appUpdate';

test('hard reload removes only this app’s scoped worker and caches', async () => {
  const scope = 'https://home.example/local/my-home/';
  const own = `everdash-${encodeURIComponent(scope)}-old`;
  const legacyOwn = `my-home-${encodeURIComponent(scope)}-old`;
  const removed: string[] = [];
  let unregistered = 0;
  await clearAppShell(
    `${scope}index.html`,
    {
      getRegistration: async () => ({
        active: { scriptURL: scope + 'sw.js' },
        scope,
        unregister: async () => {
          unregistered++;
          return true;
        },
      }),
    },
    {
      delete: async (name: string) => {
        removed.push(name);
        return true;
      },
      keys: async () => [
        own,
        legacyOwn,
        'another-app',
        'my-home-' + encodeURIComponent('https://home.example/other/') + '-old',
      ],
    },
  );
  assert.equal(unregistered, 1);
  assert.deepEqual(removed, [own, legacyOwn]);
});

test('hard reload never unregisters a parent worker or another script in the same scope', async () => {
  for (const registration of [
    { active: { scriptURL: 'https://home.example/sw.js' }, scope: 'https://home.example/' },
    {
      active: { scriptURL: 'https://home.example/local/my-home/other-worker.js' },
      scope: 'https://home.example/local/my-home/',
    },
  ]) {
    await clearAppShell('https://home.example/local/my-home/', {
      getRegistration: async () => ({
        ...registration,
        unregister: async () => {
          assert.fail('Unrelated worker removed');
        },
      }),
    });
  }
  await clearAppShell('http://home.example/local/my-home/');
});

test('reload URL replaces the cache-busting marker while preserving query and hash', () => {
  const url = new URL(reloadUrl('https://home.example/app/?mode=test&__reload=old#room', 123));
  assert.equal(url.searchParams.get('mode'), 'test');
  assert.equal(url.searchParams.get('__reload'), '123');
  assert.equal(url.hash, '#room');
});

test('automatic app-update reload triggers on version mismatch and guards against loops', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };

  assert.equal(
    shouldAutoReloadForAppVersion({ clientVersion: null, serverVersion: 'v2', storage }),
    false,
  );
  assert.equal(
    shouldAutoReloadForAppVersion({ clientVersion: 'v1', serverVersion: undefined, storage }),
    false,
  );
  assert.equal(
    shouldAutoReloadForAppVersion({ clientVersion: 'v1', serverVersion: 'v1', storage }),
    false,
  );
  assert.equal(
    shouldAutoReloadForAppVersion({ clientVersion: 'v1', serverVersion: 'v2', storage, now: 1000 }),
    true,
  );

  // Recording an attempt suppresses a second reload for the same version inside the cooldown window.
  recordAutoReloadAttempt('v2', storage, 1000);
  assert.equal(
    shouldAutoReloadForAppVersion({
      clientVersion: 'v1',
      serverVersion: 'v2',
      storage,
      now: 1000 + 5000,
    }),
    false,
  );

  // A newer version or elapsed cooldown is allowed to reload again.
  assert.equal(
    shouldAutoReloadForAppVersion({
      clientVersion: 'v1',
      serverVersion: 'v3',
      storage,
      now: 1000 + 5000,
    }),
    true,
  );
  assert.equal(
    shouldAutoReloadForAppVersion({
      clientVersion: 'v1',
      serverVersion: 'v2',
      storage,
      now: 1000 + AUTO_RELOAD_COOLDOWN_MS,
    }),
    true,
  );

  // Once the client catches up to the server version, the attempt record is cleared.
  assert.equal(
    shouldAutoReloadForAppVersion({ clientVersion: 'v2', serverVersion: 'v2', storage }),
    false,
  );
  assert.equal(store.size, 0);
});
