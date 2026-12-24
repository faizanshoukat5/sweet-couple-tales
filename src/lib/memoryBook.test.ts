import assert from 'node:assert/strict';

const { bookMemories, photoCount, photoBoxes, wrapText, photoFileName, extensionFor } = await import('./memoryBook');

const m = (id: string, user_id: string, memory_date: string, photos: string[] = []) => ({ id, user_id, title: id, memory_date, photos, cover_photo: null });
const all = [m('new', 'me', '2026-05-01', ['a', 'b']), m('theirs', 'you', '2026-01-02', ['c']), m('old', 'me', '2025-12-31')];
const ids = (x: { id: string }[]) => x.map(i => i.id);
assert.deepEqual(ids(bookMemories(all, { year: null, includePartner: true, userId: 'me' })), ['old', 'theirs', 'new'], 'oldest first');
assert.deepEqual(ids(bookMemories(all, { year: 2026, includePartner: false, userId: 'me' })), ['new']);
assert.deepEqual(ids(bookMemories(all, { year: 2024, includePartner: true, userId: 'me' })), []);
assert.equal(photoCount(all), 3);
assert.equal(photoCount([{ ...all[0], cover_photo: 'a' }]), 2, 'a cover that is also a photo counts once');

const area = { x: 10, y: 20, w: 110, h: 210 };
for (const n of [1, 2, 3, 4]) {
  const boxes = photoBoxes(n, area, 10);
  assert.equal(boxes.length, n);
  for (const b of boxes) assert.ok(b.x >= 10 && b.y >= 20 && b.x + b.w <= 120 && b.y + b.h <= 230, `inside the area (${n})`);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = boxes[i], b = boxes[j];
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `no overlap (${n})`);
  }
}
assert.deepEqual(photoBoxes(0, area, 10), []);

const width = (s: string) => Array.from(s).length;
assert.deepEqual(wrapText('one two three', 7, width), ['one two', 'three']);
assert.deepEqual(wrapText('a\n\nb', 10, width), ['a', '', 'b'], 'their own line breaks stay');
assert.deepEqual(wrapText('\n hi \r\n', 10, width), ['hi']);
assert.deepEqual(wrapText('abcdefgh ij', 3, width), ['abc', 'def', 'gh', 'ij'], 'a long word is cut');
assert.deepEqual(wrapText('', 5, width), []);
assert.ok(wrapText('\u{1F469}\u200D\u2764\uFE0F\u200D\u{1F468}'.repeat(3), 6, width).every(l => !l.startsWith('\u200D')), 'an emoji is never cut in two');

const used = new Set<string>();
assert.equal(photoFileName('2026-05-01', 'Beach: day? 1/2', 1, 'jpg', used), '2026-05-01 Beach day 1 2 1.jpg');
assert.equal(photoFileName('2026-05-01', 'Beach: day? 1/2', 1, 'jpg', used), '2026-05-01 Beach day 1 2 1 (2).jpg');
assert.equal(photoFileName('2026-05-01', '...', 1, 'png', used), '2026-05-01 memory 1.png');
assert.ok(photoFileName('2026-05-01', 'x'.repeat(200), 1, 'jpg', used).length < 85);
assert.equal(extensionFor('image/png'), 'png');
assert.equal(extensionFor(''), 'jpg');
console.log('memory book: ok');
