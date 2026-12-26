type Storage = {
  documentDirectory: string | null;
  copyAsync(options: { from: string; to: string }): Promise<void>;
  deleteAsync(uri: string, options: { idempotent: boolean }): Promise<void>;
};

export async function savePhoto(
  source: string,
  note: string,
  storage: Storage,
  insert: (entry: { uri: string; note: string }) => Promise<void>,
) {
  if (!storage.documentDirectory) throw new Error('Document storage unavailable');
  const name = `roadside-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
  const uri = storage.documentDirectory + name;
  try {
    await storage.copyAsync({ from: source, to: uri });
    await insert({ uri, note });
  } catch (error) {
    // Only remove the new copy. Preserve the original error if cleanup fails.
    await storage.deleteAsync(uri, { idempotent: true }).catch(() => {});
    throw error;
  }
}

type PhotoRow = { id: number; note: string; uri: string };

// App container paths can change after an update. Rebase only our generated filenames.
export function displayUri(uri: string, documents: string | null) {
  const name = uri.substring(uri.lastIndexOf('/') + 1);
  return documents && /^roadside-[0-9]+-[a-z0-9]+\.jpg$/.test(name) && uri.startsWith('file:')
    ? documents + name : uri;
}

export function isCachedPhoto(uri: string, cache: string | null) {
  if (!cache || !uri.startsWith(cache)) return false;
  const relative = uri.slice(cache.length);
  return /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.jpe?g$/i.test(relative);
}

export async function preserveCachedPhotos(
  entries: PhotoRow[],
  storage: Storage & { cacheDirectory: string | null },
  replace: (id: number, oldUri: string, newUri: string) => Promise<boolean>,
) {
  let saved = 0;
  let failed = 0;
  for (const entry of entries) {
    if (!isCachedPhoto(entry.uri, storage.cacheDirectory)) continue;
    try {
      await savePhoto(entry.uri, entry.note, storage, async ({ uri }) => {
        if (!(await replace(entry.id, entry.uri, uri))) throw new Error('Entry changed');
      });
      saved++;
    } catch {
      failed++;
    }
  }
  return { saved, failed };
}
