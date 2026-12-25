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
