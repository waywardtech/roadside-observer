import React, { useEffect, useRef, useState } from 'react';
import { Alert, View, Text, TextInput, Button, FlatList, Image } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system';
import { savePhoto } from './src/services/savePhoto';
import { initDB, insertEntry, getEntries, type SavedEntry } from './src/services/database';

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [entries, setEntries] = useState<SavedEntry[]>([]);
  const [note, setNote] = useState('');
  const cameraRef = useRef<CameraView>(null);
  const capturing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const initialize = async () => {
    setFailed(false);
    try {
      await initDB();
      setEntries(await getEntries());
      setReady(true);
    } catch {
      setFailed(true);
    }
  };

  useEffect(() => { void initialize(); }, []);

  const capture = async () => {
    if (!cameraRef.current || capturing.current || !ready) return;
    capturing.current = true;
    setSaving(true);
    try {
      const photo = await cameraRef.current.takePictureAsync();
      if (!photo?.uri) throw new Error('Missing photo');
      await savePhoto(photo.uri, note, FileSystem, insertEntry);
      setNote(previous => previous === note ? '' : previous);
      try {
        setEntries(await getEntries());
      } catch {
        Alert.alert('Photo saved', 'Reopen the journal to refresh the list.');
      }
    } catch {
      Alert.alert('Photo could not be saved', 'Your note is still here. Check storage and try again.');
    } finally {
      capturing.current = false;
      setSaving(false);
    }
  };

  if (failed) return <Button title="Retry opening journal" onPress={initialize} />;
  if (!permission) return <Text>Loading...</Text>;
  if (!permission.granted) {
    return <Button title="Grant Camera" onPress={requestPermission} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <CameraView ref={cameraRef} style={{ flex: 1 }} />
      <TextInput
        accessibilityLabel="Photo note"
        placeholder="Notes (plates, stickers, meaning...)"
        value={note}
        editable={!saving}
        onChangeText={setNote}
        style={{ borderWidth: 1, padding: 8 }}
      />
      <Button title={saving ? 'Saving…' : 'Capture'} disabled={!ready || saving} onPress={capture} />

      <FlatList
        style={{ flex: 1 }}
        data={entries}
        keyExtractor={entry => String(entry.id)}
        ListEmptyComponent={<Text style={{ padding: 16 }}>{ready ? 'Take a photo to start your journal.' : 'Opening journal…'}</Text>}
        renderItem={({ item: e }) => (
          <View style={{ margin: 10 }}>
            <Image source={{ uri: e.uri }} style={{ height: 100 }} />
            <Text>{e.note}</Text>
          </View>
        )}
      />
    </View>
  );
}
