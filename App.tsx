import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, View, Text, TextInput, Button, FlatList, Image } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system';
import { displayUri, isCachedPhoto, preserveCachedPhotos, savePhoto } from './src/services/savePhoto';
import { initDB, insertEntry, getEntries, replacePhotoUri, type SavedEntry } from './src/services/database';

export default function App() {
  const [permission, requestPermission, refreshPermission] = useCameraPermissions();
  const [entries, setEntries] = useState<SavedEntry[]>([]);
  const [note, setNote] = useState('');
  const cameraRef = useRef<CameraView>(null);
  const capturing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [migrating, setMigrating] = useState(false);

  const preserve = async () => {
    if (capturing.current) return;
    capturing.current = true;
    setMigrating(true);
    try {
      const { saved, failed } = await preserveCachedPhotos(entries, FileSystem, replacePhotoUri);
      setEntries(await getEntries());
      Alert.alert('Photo storage', saved + ' copied. ' + failed + ' unavailable or unchanged.');
    } catch {
      Alert.alert('Refresh needed', 'Reopen the journal to see which photos were copied.');
    } finally {
      capturing.current = false;
      setMigrating(false);
    }
  };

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

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void refreshPermission().catch(() => setCameraError(true));
      }
    });
    return () => listener.remove();
  }, [refreshPermission]);

  useEffect(() => {
    if (!permission?.granted) setCameraReady(false);
  }, [permission?.granted]);

  const capture = async () => {
    if (!cameraRef.current || capturing.current || !cameraReady || !ready) return;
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
  const cached = entries.some(entry => isCachedPhoto(entry.uri, FileSystem.cacheDirectory));
  const canCapture = permission?.granted && !cameraError;
  return (
    <View style={{ flex: 1 }}>
      {!permission ? <Text>Checking camera permission…</Text> : !permission.granted ? (
        <Button title={permission.canAskAgain ? 'Grant Camera' : 'Open camera settings'}
          onPress={() => permission.canAskAgain ? void requestPermission() : void Linking.openSettings()} />
      ) : cameraError ? (
        <Button title="Retry camera" onPress={() => setCameraError(false)} />
      ) : (
        <CameraView ref={cameraRef} style={{ flex: 1 }}
          onCameraReady={() => setCameraReady(true)}
          onMountError={() => { setCameraReady(false); setCameraError(true); }} />
      )}
      {canCapture && <>
        <TextInput
          accessibilityLabel="Photo note"
          placeholder="Notes (plates, stickers, meaning...)"
          value={note}
          editable={!saving}
          onChangeText={setNote}
          style={{ borderWidth: 1, padding: 8 }}
        />
        <Button title={saving ? 'Saving…' : 'Capture'} disabled={!ready || !cameraReady || saving || migrating} onPress={capture} />
      </>}
      {cached && <Button title={migrating ? 'Copying…' : 'Keep cached photos in journal'}
        disabled={saving || migrating} onPress={preserve} />}
      <FlatList
        style={{ flex: 1 }}
        data={entries}
        keyExtractor={entry => String(entry.id)}
        ListEmptyComponent={<Text style={{ padding: 16 }}>{ready ? (canCapture ? 'Take a photo to start your journal.' : 'Your journal is empty.') : 'Opening journal…'}</Text>}
        renderItem={({ item: e }) => (
          <View style={{ margin: 10 }}>
            <Image source={{ uri: displayUri(e.uri, FileSystem.documentDirectory) }} style={{ height: 100 }} />
            <Text>{e.note}</Text>
          </View>
        )}
      />
    </View>
  );
}
