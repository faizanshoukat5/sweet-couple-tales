import assert from 'node:assert/strict';

const { newPasswordProblem, hasPassword } = await import('./password');

assert.match(newPasswordProblem('12345', '12345')!, /6/);
assert.match(newPasswordProblem('123456', '123457')!, /not the same/);
assert.equal(newPasswordProblem('123456', '123456'), null);

assert.equal(hasPassword(undefined), true);
assert.equal(hasPassword({ provider: 'email', providers: ['email'] }), true);
assert.equal(hasPassword({ provider: 'google', providers: ['google'] }), false);
assert.equal(hasPassword({ provider: 'google', providers: ['google', 'email'] }), true);
assert.equal(hasPassword({ provider: 'github' }), false);
console.log('password rules: ok');
