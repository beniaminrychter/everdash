import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OAuthTransactions } from '../apps/server/src/auth/admin-state';
import { AdminSessions } from '../apps/server/src/auth/admin-sessions';
import {
  transactionCookie,
  clearTransactionCookie,
  adminCookie,
  clearAdminCookie,
  tabletCookie,
  clearTabletCookie,
  tabletSameSite,
  readCookie,
  readTabletSessionHeader,
  resolveTabletSession,
  TABLET_COOKIE_MAX_AGE,
} from '../apps/server/src/auth/admin-cookies';

const input = {
  origin: 'https://ha.example',
  clientId: 'https://dash.example/',
  redirectUri: 'https://dash.example/api/manage/auth/callback',
  intent: 'login' as const,
};

test('transactions are independently random, browser bound, single use and expire', () => {
  let now = 0;
  const store = new OAuthTransactions({ now: () => now, capacity: 2 });
  const first = store.create(input);
  const second = store.create(input);
  assert.notEqual(first.state, first.binding);
  assert.notEqual(first.state, second.state);
  assert.notEqual(first.binding, second.binding);
  assert.equal(store.consume(first.state, second.binding), null);
  assert.equal(store.consume('wrong', first.binding), null);
  assert.deepEqual(store.consume(first.state, first.binding), input);
  assert.equal(store.consume(first.state, first.binding), null);
  now = 600_000;
  assert.equal(store.consume(second.state, second.binding), null);
});

test('transaction capacity evicts oldest and prunes expired records', () => {
  let now = 0;
  const store = new OAuthTransactions({ now: () => now, capacity: 2 });
  const first = store.create(input);
  const second = store.create(input);
  const third = store.create(input);
  assert.equal(store.consume(first.state, first.binding), null);
  assert.deepEqual(store.consume(second.state, second.binding), input);
  now = 600_000;
  const fourth = store.create(input);
  assert.equal(store.consume(third.state, third.binding), null);
  assert.deepEqual(store.consume(fourth.state, fourth.binding), input);
});

test('admin sessions enforce absolute expiry, origin, generation and local logout', () => {
  let now = 0;
  const sessions = new AdminSessions({ now: () => now, capacity: 2 });
  const identity = { userId: 'admin', origin: input.origin, generation: 'generation-1' };
  const token = sessions.issue(identity);
  assert.equal(sessions.read(`${token}x`, identity.origin, identity.generation), null);
  assert.equal(sessions.read(token, 'https://other.example', identity.generation), null);
  assert.equal(sessions.read(token, identity.origin, 'generation-2'), null);
  now = 28_799_999;
  assert.deepEqual(sessions.read(token, identity.origin, identity.generation), identity);
  now = 28_800_000;
  assert.equal(sessions.read(token, identity.origin, identity.generation), null);
  const a = sessions.issue(identity);
  const b = sessions.issue(identity);
  sessions.logout(a);
  assert.equal(sessions.read(a, identity.origin, identity.generation), null);
  assert.deepEqual(sessions.read(b, identity.origin, identity.generation), identity);
  const c = sessions.issue(identity);
  const d = sessions.issue(identity);
  assert.equal(sessions.read(b, identity.origin, identity.generation), null);
  assert.ok(sessions.read(c, identity.origin, identity.generation));
  assert.ok(sessions.read(d, identity.origin, identity.generation));
});

test('cookies have scoped security attributes and reject ambiguous or unsafe values', () => {
  const tx = transactionCookie('abc_123', true);
  const path = /(?:^|; )Path=([^;]+)/.exec(tx)?.[1];
  assert.ok(path);
  const callback = '/api/manage/auth/callback';
  assert.ok(callback === path || callback.startsWith(`${path}/`));
  assert.match(
    tx,
    /^everdash_oauth=abc_123; Path=\/api\/manage\/auth; HttpOnly; SameSite=Lax; Max-Age=600; Secure$/,
  );
  assert.match(
    clearTransactionCookie(true),
    /^everdash_oauth=; Path=\/api\/manage\/auth; HttpOnly; SameSite=Lax; Max-Age=0; Secure$/,
  );
  assert.match(
    adminCookie('abc_123', false),
    /^everdash_admin=abc_123; Path=\/api\/manage; HttpOnly; SameSite=Strict$/,
  );
  assert.match(
    clearAdminCookie(true),
    /^everdash_admin=; Path=\/api\/manage; HttpOnly; SameSite=Strict; Max-Age=0; Secure$/,
  );
  assert.equal(readCookie('other=x; everdash_oauth=abc_123', 'everdash_oauth'), 'abc_123');
  assert.equal(readCookie('everdash_oauth=one; everdash_oauth=two', 'everdash_oauth'), null);
  assert.equal(readCookie('everdash_oauth=bad%20value', 'everdash_oauth'), null);
  assert.equal(readCookie('everdash_oauth=one=two', 'everdash_oauth'), null);
  assert.throws(() => adminCookie('bad;value', false));
  const fixedNow = Date.UTC(2026, 11, 4, 12, 0, 0);
  const expectedExpires = new Date(fixedNow + TABLET_COOKIE_MAX_AGE * 1000).toUTCString();
  assert.equal(
    tabletCookie('dev.nonce.sig', true, 'Lax', fixedNow),
    `everdash_tablet=dev.nonce.sig; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${TABLET_COOKIE_MAX_AGE}; Expires=${expectedExpires}; Secure`,
  );
  assert.equal(
    tabletCookie('dev.nonce.sig', false, null, fixedNow),
    `everdash_tablet=dev.nonce.sig; Path=/api; HttpOnly; Max-Age=${TABLET_COOKIE_MAX_AGE}; Expires=${expectedExpires}`,
  );
  assert.equal(
    clearTabletCookie(true, null),
    'everdash_tablet=; Path=/api; HttpOnly; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure',
  );
  assert.equal(readTabletSessionHeader('dev.nonce.sig'), 'dev.nonce.sig');
  assert.equal(readTabletSessionHeader('  dev.nonce.sig  '), 'dev.nonce.sig');
  assert.equal(readTabletSessionHeader(['dev.nonce.sig']), null);
  assert.equal(readTabletSessionHeader('bad value'), null);
  assert.equal(readTabletSessionHeader(undefined), null);

  assert.deepEqual(
    resolveTabletSession(
      { cookie: 'everdash_tablet=good.cookie.sig', 'x-everdash-device': 'good.header.sig' },
      (session) => session === 'good.cookie.sig' || session === 'good.header.sig',
    ),
    { session: 'good.cookie.sig', fromCookie: true },
  );
  assert.deepEqual(
    resolveTabletSession(
      { cookie: 'everdash_tablet=stale.cookie.sig', 'x-everdash-device': 'good.header.sig' },
      (session) => session === 'good.header.sig',
    ),
    { session: 'good.header.sig', fromCookie: false },
  );
  assert.equal(
    resolveTabletSession(
      { cookie: 'everdash_tablet=stale.cookie.sig', 'x-everdash-device': 'bad.header.sig' },
      () => false,
    ),
    null,
  );
  assert.equal(
    tabletSameSite(
      'Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1',
    ),
    null,
  );
  assert.equal(
    tabletSameSite(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 12_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    ),
    null,
  );
  assert.equal(
    tabletSameSite(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Safari/605.1.15',
    ),
    null,
  );
  assert.equal(
    tabletSameSite(
      'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    ),
    'Lax',
  );
  assert.equal(tabletSameSite(undefined), 'Lax');
});
