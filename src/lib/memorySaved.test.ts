import assert from 'node:assert/strict';

const { daysSinceSaved, savedLine } = await import('./memorySaved');

const now = new Date(2026, 11, 25, 0, 30);
assert.equal(daysSinceSaved([], now), null);
assert.equal(daysSinceSaved([null, 'nonsense'], now), null);
assert.equal(daysSinceSaved([new Date(2026, 11, 24, 23, 0).toISOString()], now), 1, 'last night is yesterday, however few hours');
assert.equal(daysSinceSaved([new Date(2026, 11, 1).toISOString(), new Date(2026, 11, 20).toISOString()], now), 5, 'the newest counts');

assert.equal(savedLine(null, null), 'Your first memory is waiting.');
assert.equal(savedLine(0, null, 'Emma'), 'You saved one today. Lovely.');
assert.equal(savedLine(0, 0, 'Emma'), 'You both saved one today. Lovely.');
assert.equal(savedLine(3, 0, 'Emma'), 'Emma saved one today. Your turn?');
assert.equal(savedLine(1, 4, 'Emma'), 'Your last one was yesterday.');
assert.equal(savedLine(12, null), 'Your last one was 12 days ago.');
console.log('memory saved line: ok');
