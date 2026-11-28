import assert from 'node:assert/strict';
import test from 'node:test';
import { convertCard } from '../apps/admin/src/app/draft/builder';
import { adminHomeUrl, apiUrl } from '../apps/admin/src/lib/api';

test('convertCard keeps the name and an entity the new type accepts', () => {
  const outlet = { type: 'outlet', entity: 'switch.kettle', name: 'Kettle' } as const;

  assert.deepEqual(convertCard(outlet, 'toggle'), {
    type: 'toggle',
    entity: 'switch.kettle',
    name: 'Kettle',
  });
  assert.deepEqual(convertCard(outlet, 'light'), { type: 'light', entity: '', name: 'Kettle' });
  assert.deepEqual(convertCard(outlet, 'outlet'), outlet);
});

test('a card can be converted to a clock without carrying over its entity', () => {
  const outlet = { type: 'outlet', entity: 'switch.kettle', name: 'Kettle' } as const;

  assert.deepEqual(convertCard(outlet, 'clock'), { type: 'clock', name: 'Kettle' });
  assert.deepEqual(convertCard({ type: 'clock', display: 'time' }, 'light'), {
    type: 'light',
    entity: '',
  });
});

test('admin URL helpers resolve API and home paths across /admin/, root /, and HA Ingress mounts', () => {
  assert.equal(apiUrl('api/manage/config', '/admin/'), '/api/manage/config');
  assert.equal(apiUrl('/api/manage/config', '/admin/index.html'), '/api/manage/config');
  assert.equal(apiUrl('api/manage/config', '/'), '/api/manage/config');
  assert.equal(
    apiUrl('api/manage/config', '/api/hassio_ingress/token123/'),
    '/api/hassio_ingress/token123/api/manage/config',
  );
  assert.equal(
    apiUrl('api/manage/devices/code', '/api/hassio_ingress/token123/admin/'),
    '/api/hassio_ingress/token123/api/manage/devices/code',
  );

  assert.equal(adminHomeUrl('/admin/'), '/admin/');
  assert.equal(adminHomeUrl('/admin/index.html'), '/admin/');
  assert.equal(adminHomeUrl('/'), '/');
  assert.equal(adminHomeUrl('/api/hassio_ingress/token123/'), '/api/hassio_ingress/token123/');
});
