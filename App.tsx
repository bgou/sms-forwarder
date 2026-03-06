import React, {useEffect, useState} from 'react';
import {PermissionsAndroid, Platform, StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {HomeScreen} from './src/screens/HomeScreen';
import {SettingsScreen} from './src/screens/SettingsScreen';

type Screen = 'home' | 'settings';

async function requestPermissions(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    ]);
  } catch (_e) {
    // Permissions will be re-requested if needed
  }
}

export default function App(): React.JSX.Element {
  const [screen, setScreen] = useState<Screen>('home');

  useEffect(() => {
    requestPermissions();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#0f0f0f" />
      {screen === 'settings' ? (
        <SettingsScreen onBack={() => setScreen('home')} />
      ) : (
        <HomeScreen onNavigateToSettings={() => setScreen('settings')} />
      )}
    </SafeAreaProvider>
  );
}
