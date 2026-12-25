import assert from 'node:assert/strict';

const { isInviteCode, invitePath, inviteLink, whatsappShareUrl, rememberInvite, pendingInvite, forgetInvite } = await import('./pendingInvite');

const code = 'a'.repeat(32);
assert.equal(isInviteCode(code), true);
for (const bad of ['', 'abc', 'A'.repeat(32), `${code}/..`, null, undefined, 5]) assert.equal(isInviteCode(bad), false, String(bad));

assert.equal(invitePath(code), `/invite/${code}`);
assert.equal(inviteLink('https://coupleconnect.tech', code), `https://coupleconnect.tech/invite/${code}`);
assert.match(whatsappShareUrl('https://coupleconnect.tech/invite/x'), /^https:\/\/wa\.me\/\?text=Join%20me.*https%3A%2F%2Fcoupleconnect\.tech%2Finvite%2Fx$/);

const saved = new Map<string, string>();
const store = {
  getItem: (k: string) => saved.get(k) ?? null,
  setItem: (k: string, v: string) => void saved.set(k, v),
  removeItem: (k: string) => void saved.delete(k),
};
const day = 24 * 60 * 60 * 1000;

assert.equal(pendingInvite(store), null);
rememberInvite('not-a-code', store);
assert.equal(pendingInvite(store), null, 'only real codes are kept');
rememberInvite(code, store, 1000);
assert.equal(pendingInvite(store, 1000 + 13 * day), code);
assert.equal(pendingInvite(store, 1000 + 15 * day), null, 'too old');
forgetInvite(store);
assert.equal(pendingInvite(store, 1000), null);

// broken or blocked storage never breaks the page
saved.set('cc-invite', '{nonsense');
assert.equal(pendingInvite(store), null);
const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
rememberInvite(code, blocked);
assert.equal(pendingInvite(blocked), null);
forgetInvite(blocked);

console.log('pendingInvite: ok');
