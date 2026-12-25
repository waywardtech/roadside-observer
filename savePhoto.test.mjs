import assert from 'node:assert/strict';
import test from 'node:test';
import { savePhoto } from './src/services/savePhoto.ts';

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
