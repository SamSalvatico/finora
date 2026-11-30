import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';
export function ledgerTheme(dark: boolean) {
  const base=dark?MD3DarkTheme:MD3LightTheme;
  return {...base,roundness:2,colors:{...base.colors,...(dark?{
    primary:'#91cfd1',onPrimary:'#003638',primaryContainer:'#174e52',onPrimaryContainer:'#b5eced',
    secondaryContainer:'#334b4e',onSecondaryContainer:'#d4e6e7',background:'#11191b',surface:'#11191b',
    surfaceVariant:'#344549',onSurface:'#dfE5e5',onSurfaceVariant:'#b9cace',outline:'#869b9f',
    elevation:{...base.colors.elevation,level2:'#203033'},
  }:{
    primary:'#235e63',onPrimary:'#ffffff',primaryContainer:'#d5eeee',onPrimaryContainer:'#123d41',
    secondaryContainer:'#e1ebea',onSecondaryContainer:'#26383d',background:'#f5f6f4',surface:'#ffffff',
    surfaceVariant:'#e6edeb',onSurface:'#26383d',onSurfaceVariant:'#53676c',outline:'#6d8185',
    elevation:{...base.colors.elevation,level2:'#eaf0ed'},
  })}};
}
