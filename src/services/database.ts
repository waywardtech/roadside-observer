import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('roadside.db');

export type SavedEntry = { id: number; note: string; uri: string };

export const initDB = async () => {
  await db.execAsync('CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY AUTOINCREMENT, note TEXT, uri TEXT);');
};

export const insertEntry = async (entry: Omit<SavedEntry, 'id'>) => {
  await db.runAsync('INSERT INTO entries (note, uri) VALUES (?, ?)', entry.note, entry.uri);
};

export const getEntries = async () => {
  const result = await db.getAllAsync<SavedEntry>('SELECT * FROM entries ORDER BY id DESC');
  return result;
};

export const replacePhotoUri = async (id: number, oldUri: string, newUri: string) => {
  const result = await db.runAsync(
    'UPDATE entries SET uri = ? WHERE id = ? AND uri = ?', newUri, id, oldUri,
  );
  return result.changes === 1;
};
