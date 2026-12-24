import assert from 'node:assert/strict';

const { listAllFiles, inGroups } = await import('./account');

const tree: Record<string, { name: string; id: string | null }[]> = {
  u: [{ name: 'a.jpg', id: '1' }, { name: 'albums', id: null }, { name: 'b.jpg', id: '2' }, { name: 'c.jpg', id: '3' }],
  'u/albums': [{ name: 'x', id: null }],
  'u/albums/x': [{ name: 'd.jpg', id: '4' }],
};
const asked: string[] = [];
const list = async (folder: string, offset: number, limit: number) => { asked.push(`${folder}@${offset}`); return (tree[folder] ?? []).slice(offset, offset + limit); };

assert.deepEqual(await listAllFiles(list, 'u', 2), ['u/a.jpg', 'u/b.jpg', 'u/c.jpg', 'u/albums/x/d.jpg']);
assert.ok(asked.includes('u@2') && asked.includes('u@4'), 'reads every page');
assert.deepEqual(await listAllFiles(list, 'nobody'), []);
await assert.rejects(listAllFiles(async () => { throw new Error('no'); }, 'u'), /no/);
assert.deepEqual(inGroups([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
assert.deepEqual(inGroups([], 2), []);
console.log('account files: ok');
