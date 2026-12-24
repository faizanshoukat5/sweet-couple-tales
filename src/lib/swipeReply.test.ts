import assert from 'node:assert/strict';

const { swipeDirection, swipeOffset, swipeReplies, SWIPE_TRIGGER, SWIPE_MAX } = await import('./swipeReply');

assert.equal(swipeDirection(4, 3, false), null, 'a tap');
assert.equal(swipeDirection(2, 40, false), false, 'scrolling');
assert.equal(swipeDirection(20, 19, true), false, 'a slanted scroll');
assert.equal(swipeDirection(30, 5, false), 1);
assert.equal(swipeDirection(30, 5, true), 1);
assert.equal(swipeDirection(-30, 5, true), -1, 'your own can also slide towards the middle');
assert.equal(swipeDirection(-30, 5, false), false, 'your partner’s only slides right');

assert.equal(swipeOffset(30, 1), 30);
assert.equal(swipeOffset(-30, 1), 0, 'going back never pushes it the other way');
assert.equal(swipeOffset(-30, -1), -30);
assert.ok(swipeOffset(100, 1) > SWIPE_TRIGGER && swipeOffset(100, 1) < 100);
assert.equal(swipeOffset(1000, 1), SWIPE_MAX);

assert.equal(swipeReplies(SWIPE_TRIGGER - 1, 1), false);
assert.equal(swipeReplies(SWIPE_TRIGGER, 1), true);
assert.equal(swipeReplies(-SWIPE_TRIGGER, -1), true);
assert.equal(swipeReplies(SWIPE_TRIGGER, -1), false);

console.log('swipeReply: ok');
