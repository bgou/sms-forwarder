import {useEffect, useState} from 'react';
import {MD3DarkTheme, type MD3Theme} from 'react-native-paper';
import {SmsForwarder} from '../native/SmsForwarderModule';

// Hand-tuned expressive dark fallback used when Material You dynamic color is
// unavailable (Android < 12, or the system bridge fails). Picks a vivid
// emerald accent that matches the app's prior "active" status color.
const FALLBACK: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#4ade80',
    onPrimary: '#003918',
    primaryContainer: '#1a3a1a',
    onPrimaryContainer: '#bbf7d0',
    secondary: '#a5b4fc',
    onSecondary: '#1e1b4b',
    secondaryContainer: '#312e81',
    onSecondaryContainer: '#e0e7ff',
    tertiary: '#fcd34d',
    onTertiary: '#451a03',
    tertiaryContainer: '#78350f',
    onTertiaryContainer: '#fef3c7',
    background: '#0a0a0a',
    onBackground: '#f5f5f5',
    surface: '#171717',
    onSurface: '#f5f5f5',
    surfaceVariant: '#262626',
    onSurfaceVariant: '#d4d4d4',
    outline: '#525252',
  },
};

export function useDynamicTheme(): MD3Theme {
  const [theme, setTheme] = useState<MD3Theme>(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    SmsForwarder.getDynamicColors()
      .then(colors => {
        if (cancelled || !colors) return;
        setTheme({
          ...MD3DarkTheme,
          colors: {
            ...MD3DarkTheme.colors,
            ...colors,
          },
        });
      })
      .catch(() => {
        // Keep fallback theme on any error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return theme;
}
