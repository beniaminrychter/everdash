import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createHomeAssistantClient,
  createSupervisorHomeAssistant,
} from '../apps/server/src/home-assistant/client';
import { HomeAssistantUpstreamError } from '../apps/server/src/home-assistant/errors';

test('uses only the Supervisor API root and server-side bearer credential', async () => {
  let requestUrl = '';
  let authorization = '';
  const client = createSupervisorHomeAssistant({
    token: 'server-only-test-token',
    request: async (input, init) => {
      requestUrl = String(input);
      authorization = new Headers(init?.headers).get('Authorization') ?? '';
      return Response.json([{ entity_id: 'light.ceiling' }], { status: 200 });
    },
  });
  assert.deepEqual(await client.getState('light.ceiling'), [{ entity_id: 'light.ceiling' }]);
  assert.equal(requestUrl, 'http://supervisor/core/api/states/light.ceiling');
  assert.equal(authorization, 'Bearer server-only-test-token');
});

test('uses the configured Home Assistant API root with a server-side bearer credential', async () => {
  let requestUrl = '';
  let authorization = '';
  const client = createHomeAssistantClient({
    apiRoot: 'http://127.0.0.1:8123/api/',
    token: 'local-server-only-test-token',
    request: async (input, init) => {
      requestUrl = String(input);
      authorization = new Headers(init?.headers).get('Authorization') ?? '';
      return Response.json({ entity_id: 'light.ceiling' });
    },
  });

  assert.deepEqual(await client.getState('light.ceiling'), { entity_id: 'light.ceiling' });
  assert.equal(requestUrl, 'http://127.0.0.1:8123/api/states/light.ceiling');
  assert.equal(authorization, 'Bearer local-server-only-test-token');
});

test('rejects Home Assistant API roots that could redirect credentials', () => {
  for (const apiRoot of [
    'ftp://homeassistant.local/api/',
    'http://user:password@homeassistant.local/api/',
    'http://homeassistant.local/other/api/',
    'http://homeassistant.local/api/?next=elsewhere',
    'http://homeassistant.local/api/#fragment',
  ]) {
    assert.throws(
      () => createHomeAssistantClient({ apiRoot, token: 'fixture-token' }),
      /valid Home Assistant API root/,
      apiRoot,
    );
  }
});

test('requests weather forecasts with Home Assistant return_response semantics', async () => {
  let requestUrl = '';
  let requestBody = '';
  const client = createSupervisorHomeAssistant({
    token: 'fixture-token',
    request: async (input, init) => {
      requestUrl = String(input);
      requestBody = String(init?.body);
      return Response.json({ service_response: { forecast: [] } });
    },
  });
  await client.callService('weather', 'get_forecasts', {
    entity_id: 'weather.local',
    type: 'hourly',
  });
  assert.equal(
    requestUrl,
    'http://supervisor/core/api/services/weather/get_forecasts?return_response',
  );
  assert.deepEqual(JSON.parse(requestBody), { entity_id: 'weather.local', type: 'hourly' });
});

test('preserves Home Assistant 401, 403 and 404 meanings', async () => {
  for (const status of [401, 403, 404]) {
    const client = createSupervisorHomeAssistant({
      token: 'fixture-token',
      request: async () => new Response('denied', { status }),
    });
    await assert.rejects(client.getStates(), (error: unknown) => {
      assert.ok(error instanceof HomeAssistantUpstreamError);
      assert.equal(error.statusCode, status);
      assert.match(error.code, /^HA_/);
      return true;
    });
  }
});

test('reports credential failures without assuming Home Assistant is running under Supervisor', async () => {
  const client = createHomeAssistantClient({
    apiRoot: 'http://127.0.0.1:8123/api/',
    token: 'fixture-token',
    request: async () => new Response('denied', { status: 401 }),
  });

  await assert.rejects(client.getStates(), {
    message: 'Home Assistant rejected the server credential.',
  });
});

test('maps upstream timeout and malformed JSON without retrying writes', async () => {
  let calls = 0;
  const timedOut = createSupervisorHomeAssistant({
    token: 'fixture-token',
    request: async () => {
      const error = new Error('timeout');
      error.name = 'TimeoutError';
      throw error;
    },
  });
  await assert.rejects(timedOut.getStates(), { statusCode: 504, code: 'HA_TIMEOUT' });

  const malformed = createSupervisorHomeAssistant({
    token: 'fixture-token',
    request: async () => new Response('<html>not json</html>', { status: 200 }),
  });
  await assert.rejects(malformed.getStates(), { statusCode: 502, code: 'HA_INVALID_JSON' });

  const unavailable = createSupervisorHomeAssistant({
    token: 'fixture-token',
    request: async () => {
      calls += 1;
      return new Response('failed', { status: 503 });
    },
  });
  await assert.rejects(unavailable.callService('light', 'turn_on', { entity_id: 'light.fixture' }));
  assert.equal(calls, 1);
});

test('rejects responses that exceed the configured bound', async () => {
  const client = createSupervisorHomeAssistant({
    token: 'fixture-token',
    request: async () => new Response('"'.padEnd(2 * 1024 * 1024 + 10, 'x'), { status: 200 }),
  });
  await assert.rejects(client.getStates(), { statusCode: 502, code: 'HA_RESPONSE_TOO_LARGE' });
});

test('explains why Napper rejected a change without exposing other upstream messages', async () => {
  const cases: [string, string, number, string, string][] = [
    [
      'log_sleep_start',
      'Napper rejected the log because of a conflict; another nap may still be open',
      500,
      'NAPPER_CONFLICT',
      'Another nap is still open. End it first.',
    ],
    [
      'log_sleep_start',
      "API request failed: 409, message='Conflict', url='https://napper.invalid/logs/secret-id'",
      500,
      'NAPPER_CONFLICT',
      'Another nap is still open. End it first.',
    ],
    [
      'log_sleep_end',
      'Log nap-1 is not an open nap; use update_log to change it',
      400,
      'NAPPER_NAP_ENDED',
      'This nap has already ended.',
    ],
    [
      'update_log',
      'No log found with id nap-1',
      400,
      'NAPPER_LOG_MISSING',
      'This entry no longer exists.',
    ],
    [
      'update_log',
      '400: Bad Request',
      400,
      'NAPPER_UPDATE_REQUIRED',
      'Editing entries needs ha-napper 0.3.0 or newer.',
    ],
    [
      'delete_log',
      'Token private-value was rejected',
      500,
      'HA_UPSTREAM_ERROR',
      'Home Assistant request failed.',
    ],
  ];

  for (const [service, upstream, status, code, message] of cases) {
    const client = createSupervisorHomeAssistant({
      token: 'fixture-token',
      request: async () =>
        upstream.startsWith('400:')
          ? new Response(upstream, { status })
          : Response.json({ message: upstream }, { status }),
    });
    await assert.rejects(client.callService('napper', service, {}), {
      code,
      message,
      statusCode: status,
    });
  }

  const other = createSupervisorHomeAssistant({
    token: 'fixture-token',
    request: async () =>
      Response.json({ message: 'another nap may still be open' }, { status: 500 }),
  });
  await assert.rejects(other.callService('light', 'turn_on', {}), { code: 'HA_UPSTREAM_ERROR' });
});
