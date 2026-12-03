import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

export const signal = {
  yellow: '#F4D53F',
  graphite: '#20232B',
  navigationText: '#CDD1DA',
};

export function ledgerTheme(dark: boolean) {
  const base = dark ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    roundness: 2,
    colors: {
      ...base.colors,
      primary: dark ? signal.yellow : '#303743', onPrimary: dark ? signal.graphite : '#FFFFFF',
      primaryContainer: signal.yellow, onPrimaryContainer: signal.graphite,
      secondaryContainer: signal.yellow, onSecondaryContainer: signal.graphite,
      ...(dark ? {
        background: '#16181E', surface: '#252831', surfaceVariant: '#353944',
        onSurface: '#F1F2F4', onSurfaceVariant: '#C0C5D0', outline: '#8992A3',
        error: '#FFB4AB', errorContainer: '#652B25', onErrorContainer: '#FFDAD6',
        elevation: { ...base.colors.elevation, level0: 'transparent', level1: '#252831', level2: '#30343F' },
      } : {
        background: '#F1F2F4', surface: '#FFFFFF', surfaceVariant: '#E7E9EE',
        onSurface: signal.graphite, onSurfaceVariant: '#596171', outline: '#7A8496',
        error: '#9F3026', errorContainer: '#FFF0ED', onErrorContainer: '#9F3026',
        elevation: { ...base.colors.elevation, level0: 'transparent', level1: '#FFFFFF', level2: '#E7E9EE' },
      }),
    },
  };
}
