import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePicks, sortWeeks } from '../scripts/lib/picks.mjs';

const w = JSON.parse(readFileSync(new URL('../data/picks/2026-12-26.json', import.meta.url), 'utf8'));
const ids = new Set(w.items.map((i) => i.series));

test('掘り出し物：見本の週は検証を通る（土曜・3〜5件）', () => {
  assert.deepEqual(validatePicks([w], ids), []);
});
test('掘り出し物：存在しないシリーズ・件数・土曜以外・公式でない埋め込みは弾く', () => {
  assert.ok(validatePicks([w], new Set()).length >= 3);
  assert.ok(validatePicks([{ ...w, items: w.items.slice(0, 2) }], ids).some((e) => e.includes('3〜5件')));
  assert.ok(validatePicks([{ ...w, weekend: '2026-12-27' }], ids).some((e) => e.includes('土曜日')));
  const bad = { ...w, items: w.items.map((i, n) => (n === 0 ? { ...i, embed: '<iframe src="https://example.com"></iframe>' } : i)) };
  assert.ok(validatePicks([bad], ids).length >= 1);
});
test('掘り出し物：新しい週が先頭', () => {
  assert.equal(sortWeeks([{ weekend: '2026-12-19' }, { weekend: '2026-12-26' }])[0].weekend, '2026-12-26');
});
