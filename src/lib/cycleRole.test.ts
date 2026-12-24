import assert from 'node:assert/strict';

const { followsPartner, toGender, PARTNER_CARE, SYMPTOM_HELP } = await import('./cycleRole');

assert.equal(followsPartner('male'), true);
assert.equal(followsPartner('female'), false);
assert.equal(followsPartner(null), false, 'not answered yet keeps the tracker, as before');

assert.equal(toGender('female'), 'female');
assert.equal(toGender('x'), null);
assert.equal(toGender('other'), null, 'an old third answer counts as not answered, so it is asked again');
assert.equal(toGender(undefined), null);

for (const key of ['period', 'follicular', 'fertile', 'luteal'] as const) assert.ok(PARTNER_CARE[key].tips.length >= 3, key);
assert.ok(SYMPTOM_HELP.Cramps);

console.log('cycleRole: ok');
