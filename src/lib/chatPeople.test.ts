import assert from 'node:assert/strict';

// a tiny localStorage for node
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as Storage;

const { resolvePerson, personName, readLook, writeLook, isEmptyLook, lookKey, shortUrl, lightPerson } = await import('./chatPeople');

const PHOTO = 'data:image/jpeg;base64,AAAA';
const own = { avatar_url: 'data:image/jpeg;base64,OWN', avatar_emoji: null, display_name: 'Sam', email: 'sam@x.com' };

// their own picture shows when you picked nothing
assert.deepEqual(resolvePerson(own, null, 'Your partner'), { url: 'data:image/jpeg;base64,OWN', emoji: null, name: 'Sam' });
assert.deepEqual(resolvePerson({ avatar_emoji: '🌹' }, {}, 'Your partner'), { url: null, emoji: '🌹', name: 'Your partner' });
assert.deepEqual(resolvePerson(null, null, 'You'), { url: null, emoji: null, name: 'You' }, 'no profile yet: the letter fallback is drawn');

// what you picked wins over what they uploaded, and the profile itself is not changed
assert.deepEqual(resolvePerson(own, { photo: PHOTO }, 'Your partner'), { url: PHOTO, emoji: null, name: 'Sam' });
assert.deepEqual(resolvePerson(own, { emoji: '😍' }, 'Your partner'), { url: null, emoji: '😍', name: 'Sam' });
assert.equal(own.avatar_url, 'data:image/jpeg;base64,OWN');

// names
assert.equal(personName({ display_name: '  ', email: 'a@b.c' }, 'x'), 'a@b.c');
assert.equal(personName(undefined, 'Your partner'), 'Your partner');

// kept per person on this device
assert.equal(readLook('me', 'her'), null);
assert.equal(writeLook('me', 'her', { emoji: '🥰' }), true);
assert.deepEqual(readLook('me', 'her'), { emoji: '🥰' });
assert.equal(readLook('me', 'someone-else'), null, 'one look per partner');
assert.equal(readLook('other-me', 'her'), null, 'and per login on a shared device');
writeLook('me', 'her', { photo: PHOTO });
assert.deepEqual(readLook('me', 'her'), { photo: PHOTO });
writeLook('me', 'her', null);
assert.equal(readLook('me', 'her'), null);
assert.equal(store.has(lookKey('me', 'her')), false, 'going back to their own picture leaves nothing behind');

// bad data is ignored, never thrown
store.set(lookKey('me', 'her'), 'not json');
assert.equal(readLook('me', 'her'), null);
store.set(lookKey('me', 'her'), JSON.stringify({ photo: 'https://tracker.example/x.png' }));
assert.equal(readLook('me', 'her'), null, 'only a picture that was made on this device (a data URL) is accepted');
assert.equal(isEmptyLook({}), true);
assert.equal(isEmptyLook({ emoji: '😍' }), false);

// a picture is drawn from a short link, one per picture, and the same link every time
const short = shortUrl(PHOTO);
assert.ok(short && short.startsWith('blob:'), 'a data URL becomes a blob: link');
assert.equal(shortUrl(PHOTO), short, 'the same picture always gets the same link');
assert.notEqual(shortUrl('data:image/jpeg;base64,BBBB'), short, 'another picture gets its own');
assert.equal(shortUrl(null), null);
assert.equal(shortUrl('https://example.test/a.png'), 'https://example.test/a.png', 'a web address is left alone');
assert.equal(shortUrl('data:image/svg+xml,<svg/>'), 'data:image/svg+xml,<svg/>', 'anything that is not base64 is left alone (it still works as it is)');
assert.deepEqual(lightPerson({ url: null, emoji: '🌹', name: 'A' }), { url: null, emoji: '🌹', name: 'A' });
assert.equal(lightPerson({ url: PHOTO, emoji: null, name: 'A' }).url, short);

// a device that refuses to store says so
(globalThis as unknown as { localStorage: Storage }).localStorage.setItem = () => { throw new Error('quota'); };
assert.equal(writeLook('me', 'her', { emoji: '😍' }), false);

console.log('chatPeople: ok');
