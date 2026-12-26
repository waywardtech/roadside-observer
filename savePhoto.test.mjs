import assert from 'node:assert/strict';
import test from 'node:test';
import { displayUri, isCachedPhoto, preserveCachedPhotos, savePhoto } from './src/services/savePhoto.ts';

function fixture() {
  const events = [];
  const storage = {
    documentDirectory: 'file:///journal/',
    async copyAsync({from, to}) { events.push(['copy', from, to]); },
    async deleteAsync(uri) { events.push(['delete', uri]); },
  };
  return { events, storage };
}

test('copy succeeds before the database references a photo', async () => {
  const { events, storage } = fixture();
  await savePhoto('cache', 'journal', storage, async row => events.push(['save', row]));
  const destination = events[0][2];
  assert.ok(destination.startsWith(storage.documentDirectory));
  assert.deepEqual(events, [['copy', 'cache', destination], ['save', {uri: destination, note: 'journal'}]]);
});

test('database failure rolls back only the new copy', async () => {
  const { events, storage } = fixture();
  await assert.rejects(savePhoto('cache', '', storage, async () => { throw Error('database'); }), /database/);
  assert.deepEqual(events[1], ['delete', events[0][2]]);
  assert.notEqual(events[0][2], 'cache');
});

test('failed copy never writes a row and cleanup preserves the cause', async () => {
  const { events, storage } = fixture();
  storage.copyAsync = async () => { throw Error('storage full'); };
  storage.deleteAsync = async () => { throw Error('cleanup'); };
  await assert.rejects(savePhoto('cache', '', storage, async () => events.push('insert')), /storage full/);
  assert.deepEqual(events, []);
});

test('only migrate JPEGs within the current app cache', () => {
  const root = 'file:///app/cache/';
  assert.ok(isCachedPhoto(root + 'Camera/abc-123.jpg', root));
  for (const suffix of ['../other.jpg', 'Camera/%2E%2E/x.jpg', 'photo.png', 'x.jpg?url=other']) {
    assert.equal(isCachedPhoto(root + suffix, root), false);
  }
  assert.equal(isCachedPhoto('file:///app/old/image.jpg', root), false);
  assert.equal(isCachedPhoto(root + 'a.jpg', null), false);
});

test('continue past evicted images and discard only a stale replacement copy', async () => {
  const { storage, events } = fixture();
  storage.cacheDirectory = 'file:///cache/';
  const copy = storage.copyAsync;
  storage.copyAsync = async options => {
    if (options.from.endsWith('1.jpg')) throw new Error('evicted');
    return copy(options);
  };
  const entries = [1, 2, 3].map(id => ({ id, note: 'keep', uri: storage.cacheDirectory + id + '.jpg' }));
  const changed = [];
  const result = await preserveCachedPhotos(entries, storage, async (id, oldUri, newUri) => {
    assert.equal(entries[id - 1].uri, oldUri);
    changed.push([id, newUri]);
    return id === 3;
  });
  assert.deepEqual(result, { saved: 1, failed: 2 });
  assert.deepEqual(changed.map(([id]) => id), [2, 3]);
  const deleted = events.filter(([op]) => op === 'delete').map(([, uri]) => uri);
  assert.ok(deleted.every(uri => uri.startsWith(storage.documentDirectory)));
  assert.ok(deleted.includes(changed[0][1]));
  assert.ok(!deleted.includes(changed[1][1]));
});

test('resolve generated photo names after an app container move', () => {
  const root = 'file:///new/Documents/';
  const name = 'roadside-123-abc.jpg';
  assert.equal(displayUri('file:///old/Documents/' + name, root), root + name);
  for (const uri of ['file:///cache/x.jpg', 'https://example.org/' + name]) {
    assert.equal(displayUri(uri, root), uri);
  }
});
