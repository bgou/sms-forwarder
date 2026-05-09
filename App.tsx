import React, {useEffect} from 'react';
import {PermissionsAndroid, Platform, StatusBar} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {PaperProvider} from 'react-native-paper';
import {
  NavigationContainer,
  DarkTheme as NavDarkTheme,
} from '@react-navigation/native';
import {BottomSheetModalProvider} from '@gorhom/bottom-sheet';
import {AppNavigator} from './src/navigation/AppNavigator';
import {useDynamicTheme} from './src/theme/dynamicTheme';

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
  const theme = useDynamicTheme();

  useEffect(() => {
    requestPermissions();
  }, []);

  // Bridge Paper's MD3 colors into React Navigation's theme so the headers,
  // background, and active-tint follow the dynamic palette.
  const navTheme = {
    ...NavDarkTheme,
    colors: {
      ...NavDarkTheme.colors,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.onSurface,
      border: theme.colors.outline,
      primary: theme.colors.primary,
    },
  };

  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <PaperProvider theme={theme}>
          <NavigationContainer theme={navTheme}>
            <BottomSheetModalProvider>
              <StatusBar
                barStyle="light-content"
                backgroundColor={theme.colors.background}
              />
              <AppNavigator />
            </BottomSheetModalProvider>
          </NavigationContainer>
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
