import React, { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, SafeAreaView, StatusBar, Platform, KeyboardAvoidingView, View, Text, TextInput, Button, FlatList, Image } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system';
import { displayUri, isCachedPhoto, preserveCachedPhotos, savePhoto } from './src/services/savePhoto';
import { initDB, insertEntry, getEntries, replacePhotoUri, type SavedEntry } from './src/services/database';

function JournalPhoto({ uri }: { uri: string }) {
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) return (
    <View style={{ padding: 12 }}>
      <Text>Photo unavailable on this device.</Text>
      <Button title="Retry loading photo" onPress={() => setUnavailable(false)} />
    </View>
  );
  return <Image source={{ uri }} onError={() => setUnavailable(true)}
    accessibilityLabel="Journal photo" accessible resizeMode="contain"
    style={{ height: 180, backgroundColor: '#162330' }} />;
}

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

  const enableCamera = async () => {
    try {
      if (permission?.canAskAgain) await requestPermission();
      else await Linking.openSettings();
    } catch {
      Alert.alert('Camera access unavailable', 'Check camera access in your device settings. You can still browse your journal.');
    }
  };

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

  if (failed) return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text>Could not open the journal. Check available storage and try again.</Text>
      <Button title="Retry opening journal" onPress={initialize} />
    </View>
  );
  const cached = entries.some(entry => isCachedPhoto(entry.uri, FileSystem.cacheDirectory));
  const canCapture = permission?.granted && !cameraError;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f4f7fa',
      paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', color: '#162330', padding: 12 }}>
          Roadside journal{ready ? ' (' + entries.length + ')' : ''}
        </Text>
        {!permission ? <Text>Checking camera permission…</Text> : !permission.granted ? (
          <Button title={permission.canAskAgain ? 'Grant Camera' : 'Open camera settings'}
            onPress={enableCamera} />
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
            placeholderTextColor="#536272"
            returnKeyType="done"
            style={{ borderWidth: 1, borderColor: '#758696', borderRadius: 8, margin: 10,
              fontSize: 16, color: '#162330', backgroundColor: 'white', padding: 12 }}
          />
          <Button title={saving ? 'Saving…' : !cameraReady ? 'Starting camera…' : 'Take photo'} disabled={!ready || !cameraReady || saving || migrating} onPress={capture} />
        </>}
        {cached && <Button title={migrating ? 'Copying…' : 'Keep cached photos in journal'}
          disabled={saving || migrating} onPress={preserve} />}
        <FlatList
          style={{ flex: 1 }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          data={entries}
          keyExtractor={entry => String(entry.id)}
          ListEmptyComponent={<Text style={{ padding: 16 }}>{ready ? (canCapture ? 'Take a photo to start your journal.' : 'Your journal is empty.') : 'Opening journal…'}</Text>}
          renderItem={({ item }) => {
            const uri = displayUri(item.uri, FileSystem.documentDirectory);
            return (
              <View style={{ margin: 10, borderRadius: 10, overflow: 'hidden', backgroundColor: 'white' }}>
                <JournalPhoto key={uri} uri={uri} />
                {!!item.note && <Text selectable style={{ color: '#162330', fontSize: 16, padding: 12 }}>{item.note}</Text>}
              </View>
            );
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
