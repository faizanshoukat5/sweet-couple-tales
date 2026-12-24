import assert from 'node:assert/strict';

const { photoKey, memoryPhotoRef, memoryRefs, albumContents, albumCover, dateRangeLabel, suggestName, albumSuggestions } = await import('./albums');

// where a picture lives
assert.equal(memoryPhotoRef('uid/a.jpg'), 'memory-photos/uid/a.jpg');
assert.equal(memoryPhotoRef('memory-photos/uid/a.jpg'), 'memory-photos/uid/a.jpg');
assert.equal(memoryPhotoRef('https://x.test/a.jpg'), 'https://x.test/a.jpg');

const m = (id: string, date: string, extra: object = {}) => ({ id, title: `T${id}`, memory_date: date, photos: [`u/${id}.jpg`], tags: [], is_favorite: false, ...extra });
assert.deepEqual(memoryRefs(m('1', '2026-01-01', { cover_photo: 'u/1b.jpg', photos: ['u/1.jpg', 'u/1b.jpg'] })), ['memory-photos/u/1b.jpg', 'memory-photos/u/1.jpg'], 'cover first, no repeats');

// an album: its memories oldest first, then the photos added from the device
const memories = [m('1', '2026-03-05'), m('2', '2026-01-09'), m('3', '2026-02-01')];
const links = [{ album_id: 'A', memory_id: '1' }, { album_id: 'A', memory_id: '2' }, { album_id: 'A', memory_id: '2' }, { album_id: 'B', memory_id: '3' }];
const photos = [{ id: 'p', album_id: 'A', url: 'u/albums/A/x.jpg' }, { id: 'q', album_id: 'B', url: 'u/albums/B/y.jpg' }];
const a = albumContents('A', memories, links, photos);
assert.deepEqual(a.memories.map(x => x.id), ['2', '1']);
assert.deepEqual(a.refs, ['memory-photos/u/2.jpg', 'memory-photos/u/1.jpg', 'u/albums/A/x.jpg']);
assert.equal(albumCover(null, a.refs), 'memory-photos/u/2.jpg');
assert.equal(albumCover('chosen', a.refs), 'chosen');
assert.equal(albumCover(null, []), null);
// a cover taken from the partner's memory goes when that picture is no longer in the album
const me = '11111111-1111-1111-1111-111111111111', them = '22222222-2222-2222-2222-222222222222';
assert.equal(albumCover(`memory-photos/${them}/a.jpg`, [`memory-photos/${them}/a.jpg`], me), `memory-photos/${them}/a.jpg`);
assert.equal(albumCover(`memory-photos/${them}/a.jpg`, [`memory-photos/${me}/b.jpg`], me), `memory-photos/${me}/b.jpg`);
assert.equal(albumCover(`memory-photos/${me}/old.jpg`, [`memory-photos/${me}/b.jpg`], me), `memory-photos/${me}/old.jpg`);

// the same file, however it was saved
const web = 'https://x.supabase.co/storage/v1/object/public/memory-photos/u/1.jpg';
assert.equal(photoKey(web), 'memory-photos/u/1.jpg');
assert.equal(photoKey('https://x.supabase.co/storage/v1/object/sign/album-photos/u/a.jpg?token=t'), 'album-photos/u/a.jpg');
assert.equal(photoKey('u/albums/A/x.jpg'), 'album-photos/u/albums/A/x.jpg');
assert.equal(photoKey('memory-photos/u/1.jpg'), 'memory-photos/u/1.jpg');
const twice = albumContents('A', memories, links, [...photos, { id: 'r', album_id: 'A', url: web }]);
assert.deepEqual(twice.refs, a.refs, 'a picture already there through its memory is not shown twice');
assert.deepEqual(twice.photos.map(p => p.id), ['p']);

assert.equal(dateRangeLabel([]), '');
assert.equal(dateRangeLabel(['2026-03-31', '2026-03-01']), 'March 2026');
assert.equal(dateRangeLabel(['2026-01-05', '2026-03-01']), 'Jan to Mar 2026');
assert.equal(dateRangeLabel(['2025-12-31', '2026-01-01']), 'Dec 2025 to Jan 2026');

assert.equal(suggestName([]), '');
assert.equal(suggestName([m('1', '2026-03-05')]), 'T1');
assert.equal(suggestName([m('1', '2026-03-05', { tags: ['beach'] }), m('2', '2026-03-06', { tags: ['beach', 'sun'] })]), 'Beach, March 2026');
assert.equal(suggestName([m('1', '2026-03-05', { is_favorite: true }), m('2', '2026-04-06', { is_favorite: true })]), 'Our favourites');
assert.equal(suggestName([m('1', '2026-03-05'), m('2', '2026-04-06')]), 'Mar to Apr 2026');

// suggestions: groups of two or more that no album holds yet
const many = [
  m('1', '2026-03-05', { tags: ['beach'], is_favorite: true }), m('2', '2026-03-06', { tags: ['beach'], is_favorite: true }),
  m('3', '2026-02-01'), m('4', '2026-02-02'), m('5', '2026-01-01'),
];
assert.deepEqual(albumSuggestions(many, []).map(s => s.label), ['Favourites', 'March 2026', 'February 2026', '#beach']);
const taken = [{ album_id: 'A', memory_id: '1' }, { album_id: 'A', memory_id: '2' }];
assert.deepEqual(albumSuggestions(many, taken).map(s => s.label), ['February 2026'], 'what an album already holds is not offered again');

console.log('albums: ok');
