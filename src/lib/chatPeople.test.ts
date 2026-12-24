import assert from 'node:assert/strict';

const { resolvePerson, personName, shortUrl, lightPerson } = await import('./chatPeople');

const PHOTO = 'data:image/jpeg;base64,AAAA';
const own = { avatar_url: 'data:image/jpeg;base64,OWN', avatar_emoji: null, display_name: 'Sam', email: 'sam@x.com' };

// each person shows the picture from their own profile
assert.deepEqual(resolvePerson(own, 'Your partner'), { url: 'data:image/jpeg;base64,OWN', emoji: null, name: 'Sam' });
assert.deepEqual(resolvePerson({ avatar_emoji: '🌹' }, 'Your partner'), { url: null, emoji: '🌹', name: 'Your partner' });
assert.deepEqual(resolvePerson(null, 'You'), { url: null, emoji: null, name: 'You' }, 'no profile yet: the letter fallback is drawn');

// names
assert.equal(personName({ display_name: '  ', email: 'a@b.c' }, 'x'), 'a@b.c');
assert.equal(personName(undefined, 'Your partner'), 'Your partner');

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

console.log('chatPeople: ok');
