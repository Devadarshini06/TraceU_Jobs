// material-ui
import { createTheme } from '@mui/material/styles';

// third-party
import { presetPalettes } from '@ant-design/colors';

// project imports
import ThemeOption from './theme';

// ==============================|| DEFAULT THEME - PALETTE ||============================== //

export default function Palette(mode = 'light', presetColor = 'default', customPrimary = null) {
  const colors = presetPalettes;
  const isDark = mode === 'dark';

  let greyPrimary = isDark
    ? [
        '#0d0d10', // 0
        '#141418', // 50
        '#1c1c22', // 100
        '#27272a', // 200
        '#3f3f46', // 300
        '#a1a1aa', // 400
        '#d4d4d8', // 500
        '#e4e4e7', // 600
        '#f4f4f5', // 700
        '#fafafa', // 800
        '#ffffff' // 900
      ]
    : [
        '#ffffff',
        '#fafafa',
        '#f5f5f5',
        '#f0f0f0',
        '#d9d9d9',
        '#bfbfbf',
        '#8c8c8c',
        '#595959',
        '#262626',
        '#141414',
        '#000000'
      ];
  let greyAscent = ['#fafafa', '#bfbfbf', '#434343', '#1f1f1f'];
  let greyConstant = ['#fafafb', '#e6ebf1'];

  colors.grey = [...greyPrimary, ...greyAscent, ...greyConstant];

  const paletteColor = ThemeOption(colors, presetColor, mode);

  // If a custom primary brand color was chosen in Settings (e.g. #530EF0, #2563EB, etc.)
  if (customPrimary) {
    paletteColor.primary = {
      ...paletteColor.primary,
      lighter: customPrimary + '15',
      100: customPrimary + '2b',
      200: customPrimary + '4d',
      light: customPrimary + '80',
      400: customPrimary + 'b3',
      main: customPrimary,
      dark: customPrimary,
      700: customPrimary,
      darker: customPrimary,
      contrastText: '#ffffff'
    };
  }

  return createTheme({
    palette: {
      mode,
      common: {
        black: '#000',
        white: '#fff'
      },
      ...paletteColor,
      text: {
        primary: isDark ? '#f8fafc' : paletteColor.grey[700],
        secondary: isDark ? '#a1a1aa' : paletteColor.grey[500],
        disabled: isDark ? '#71717a' : paletteColor.grey[400]
      },
      action: {
        active: isDark ? '#e4e4e7' : paletteColor.grey[600],
        hover: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)',
        selected: isDark ? 'rgba(139, 92, 246, 0.16)' : 'rgba(83, 14, 240, 0.08)',
        disabled: isDark ? '#52525b' : paletteColor.grey[300],
        disabledBackground: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)'
      },
      divider: isDark ? '#27272a' : paletteColor.grey[200],
      background: {
        paper: isDark ? '#0d0d10' : paletteColor.grey[0],
        default: isDark ? '#000000' : paletteColor.grey.A50
      }
    }
  });
}
