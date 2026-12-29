import {useEffect, useState} from 'react';
import {useColorScheme} from 'react-native';
import {
  MD3DarkTheme,
  MD3LightTheme,
  type MD3Theme,
} from 'react-native-paper';
import {SmsForwarder} from '../native/SmsForwarderModule';

// Hand-tuned expressive fallbacks used when Material You dynamic color is
// unavailable (Android < 12, or the system bridge fails).
const DARK_FALLBACK: MD3Theme = {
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

const LIGHT_FALLBACK: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#15803d',
    onPrimary: '#ffffff',
    primaryContainer: '#dcfce7',
    onPrimaryContainer: '#052e16',
    secondary: '#4338ca',
    onSecondary: '#ffffff',
    secondaryContainer: '#e0e7ff',
    onSecondaryContainer: '#1e1b4b',
    tertiary: '#b45309',
    onTertiary: '#ffffff',
    tertiaryContainer: '#fef3c7',
    onTertiaryContainer: '#451a03',
    background: '#fafafa',
    onBackground: '#171717',
    surface: '#ffffff',
    onSurface: '#171717',
    surfaceVariant: '#f0f0f0',
    onSurfaceVariant: '#404040',
    outline: '#737373',
  },
};

export function useDynamicTheme(): MD3Theme {
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const fallback = isDark ? DARK_FALLBACK : LIGHT_FALLBACK;
  const [theme, setTheme] = useState<MD3Theme>(fallback);

  useEffect(() => {
    setTheme(fallback);
    let cancelled = false;
    SmsForwarder.getDynamicColors(isDark)
      .then(colors => {
        if (cancelled || !colors) {
          return;
        }
        const base = isDark ? MD3DarkTheme : MD3LightTheme;
        setTheme({
          ...base,
          colors: {
            ...base.colors,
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
  }, [isDark, fallback]);

  return theme;
}
