import assert from 'node:assert/strict';
import {
  DEFAULT_ORDER, defaultLayout, isDefaultLayout, moveSection, normalizeLayout, toRows, toggleSection, visibleOrder, type SectionKey,
} from './dashboardLayout';

// a fresh layout shows everything in the default order
const d = defaultLayout();
assert.deepEqual(d.order, DEFAULT_ORDER);
assert.deepEqual(visibleOrder(d), DEFAULT_ORDER);
assert.ok(isDefaultLayout(d));

// garbage in, a valid layout out
assert.deepEqual(normalizeLayout(null), d);
assert.deepEqual(normalizeLayout('nope'), d);
assert.deepEqual(normalizeLayout({ order: 5, hidden: 'x' }), d);

// a block added to the app later lands where new visitors see it, not at the bottom
const older = normalizeLayout({ order: DEFAULT_ORDER.filter(k => k !== 'add-memory'), hidden: [] });
assert.deepEqual(older.order, DEFAULT_ORDER);

// unknown and repeated keys are dropped; sections missing from the saved order are added
const n = normalizeLayout({ order: ['mood', 'mood', 'bogus', 'love-note'], hidden: ['cycle', 'cycle', 'bogus'] });
assert.ok(n.order[0] === 'mood' && n.order.indexOf('mood') < n.order.indexOf('love-note'), 'the saved order is kept');
assert.equal(n.order.length, DEFAULT_ORDER.length);
assert.equal(new Set(n.order).size, DEFAULT_ORDER.length);
assert.deepEqual(n.hidden, ['cycle']);

// hiding and showing
const hid = toggleSection(d, 'cycle');
assert.ok(!visibleOrder(hid).includes('cycle'));
assert.equal(hid.order.length, DEFAULT_ORDER.length); // a hidden section keeps its place
assert.ok(visibleOrder(toggleSection(hid, 'cycle')).includes('cycle'));
assert.ok(isDefaultLayout(toggleSection(hid, 'cycle')));
assert.ok(!isDefaultLayout(hid));

// moving swaps with the neighbour and stops at the ends
const up = moveSection(d, 'add-memory', -1);
assert.deepEqual(up.order.slice(0, 2), ['add-memory', 'love-note']);
assert.equal(moveSection(d, 'love-note', -1), d);
assert.equal(moveSection(d, 'memories', 1), d);
assert.deepEqual(moveSection(up, 'add-memory', 1).order, DEFAULT_ORDER);
assert.ok(!isDefaultLayout(up));

// rows: Coming up and Cycle share a row only when they are next to each other
assert.deepEqual(toRows(DEFAULT_ORDER), [['love-note'], ['add-memory'], ['on-this-day'], ['mood'], ['coming-up', 'cycle'], ['date-ideas'], ['love-language'], ['memories']]);
assert.deepEqual(toRows(['coming-up', 'mood', 'cycle'] as SectionKey[]), [['coming-up'], ['mood'], ['cycle']]);
assert.deepEqual(toRows(['cycle'] as SectionKey[]), [['cycle']]);
assert.deepEqual(toRows(['cycle', 'coming-up', 'memories'] as SectionKey[]), [['cycle', 'coming-up'], ['memories']]);
assert.deepEqual(toRows([]), []);

// hiding one of the pair gives the other a full row
assert.deepEqual(toRows(visibleOrder(toggleSection(d, 'cycle'))), [['love-note'], ['add-memory'], ['on-this-day'], ['mood'], ['coming-up'], ['date-ideas'], ['love-language'], ['memories']]);

console.log('Dashboard layout checks passed.');
