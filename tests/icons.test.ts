import assert from 'node:assert/strict';
import test from 'node:test';
import { iconNames } from '@everdash/contracts/iconNames';
import { iconShapes } from '@everdash/ui/ui/Icon/iconShapes';
import { iconGroups } from '../apps/admin/src/features/editor/iconGroups';

test('every supported icon has drawable artwork', () => {
  for (const name of iconNames) {
    assert.ok(iconShapes[name].length > 0, `${name} has no shapes`);
  }
});

test('the picker lists every icon exactly once', () => {
  const grouped = iconGroups.flatMap((group) => group.icons);
  assert.equal(new Set(grouped).size, grouped.length);
  assert.deepEqual([...grouped].sort(), [...iconNames].sort());
});
