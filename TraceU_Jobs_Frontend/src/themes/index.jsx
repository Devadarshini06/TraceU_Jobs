import PropTypes from 'prop-types';
import { useMemo } from 'react';

// material-ui
import { createTheme, StyledEngineProvider, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';

// project imports
import Palette from './palette';
import Typography from './typography';
import CustomShadows from './shadows';
import componentsOverride from './overrides';
import { useBrand } from 'contexts/BrandContext';

// ==============================|| DEFAULT THEME - MAIN ||============================== //

export default function ThemeCustomization({ children }) {
  const { themeMode, primaryColor } = useBrand();

  const theme = useMemo(() => Palette(themeMode, 'default', primaryColor), [themeMode, primaryColor]);

  const themeTypography = Typography(`'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`);
  const themeCustomShadows = useMemo(() => CustomShadows(theme), [theme]);

  const themeOptions = useMemo(
    () => ({
      breakpoints: {
        values: {
          xs: 0,
          sm: 768,
          md: 1024,
          lg: 1266,
          xl: 1440
        }
      },
      direction: 'ltr',
      mixins: {
        toolbar: {
          minHeight: 60,
          paddingTop: 8,
          paddingBottom: 8
        }
      },
      palette: theme.palette,
      customShadows: themeCustomShadows,
      typography: themeTypography
    }),
    [theme, themeTypography, themeCustomShadows]
  );

  const themes = createTheme(themeOptions);
  themes.components = componentsOverride(themes);

  return (
    <StyledEngineProvider injectFirst>
      <ThemeProvider theme={themes}>
        <CssBaseline enableColorScheme />
        {themeMode === 'dark' && (
          <GlobalStyles
            styles={{
              'html[data-theme="dark"], html[data-theme="dark"] body, html[data-theme="dark"] #root': {
                backgroundColor: '#000000',
                color: '#f8fafc'
              },
              'html[data-theme="dark"] .MuiPaper-root, html[data-theme="dark"] .MuiCard-root': {
                backgroundColor: '#0d0d10',
                color: '#f8fafc',
                borderColor: '#27272a'
              },
              'html[data-theme="dark"] .MuiAppBar-root, html[data-theme="dark"] .MuiDrawer-paper': {
                backgroundColor: '#09090b',
                color: '#f8fafc',
                borderColor: '#27272a'
              },
              'html[data-theme="dark"] .MuiTableHead-root, html[data-theme="dark"] .MuiTableHead-root .MuiTableCell-root': {
                backgroundColor: '#141418',
                color: '#e4e4e7'
              },
              'html[data-theme="dark"] .MuiTableCell-root': {
                color: '#f4f4f5',
                borderColor: '#27272a'
              },
              'html[data-theme="dark"] .MuiInputBase-root': {
                color: '#f8fafc'
              },
              'html[data-theme="dark"] .MuiOutlinedInput-notchedOutline': {
                borderColor: '#3f3f46'
              },
              'html[data-theme="dark"] .MuiDivider-root': {
                borderColor: '#27272a'
              },
              'html[data-theme="dark"] .MuiTab-root': {
                color: '#a1a1aa'
              },
              'html[data-theme="dark"] .MuiTab-root.Mui-selected': {
                color: '#a78bfa'
              },
              'html[data-theme="dark"] .MuiInputLabel-root, html[data-theme="dark"] .MuiSelect-icon': {
                color: '#a1a1aa'
              },
              'html[data-theme="dark"] .MuiFormLabel-root': {
                color: '#e4e4e7'
              },
              'html[data-theme="dark"] .MuiIconButton-colorDefault, html[data-theme="dark"] .MuiIconButton-colorInherit': {
                color: '#e4e4e7'
              },
              'html[data-theme="dark"] .MuiTablePagination-root, html[data-theme="dark"] .MuiTablePagination-selectIcon': {
                color: '#e4e4e7'
              },
              'html[data-theme="dark"] .MuiListItemIcon-root': {
                color: '#e4e4e7'
              },
              'html[data-theme="dark"] .anticon[style*="83, 14, 240"], html[data-theme="dark"] .anticon[style*="105, 41, 226"], html[data-theme="dark"] span[style*="83, 14, 240"], html[data-theme="dark"] span[style*="105, 41, 226"]': {
                color: '#C4B5FD !important'
              },
              'html[data-theme="dark"] .MuiTypography-root[style*="rgb(15, 23, 42)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(30, 41, 59)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(17, 24, 39)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(51, 65, 85)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(55, 65, 81)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(71, 85, 105)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(31, 41, 55)"]': {
                color: '#f1f5f9 !important'
              },
              'html[data-theme="dark"] .MuiTypography-root[style*="rgb(100, 116, 139)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(107, 114, 128)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(75, 85, 99)"]': {
                color: '#a1a1aa !important'
              },
              'html[data-theme="dark"] .MuiTypography-root[style*="rgb(83, 14, 240)"], html[data-theme="dark"] .MuiTypography-root[style*="rgb(105, 41, 226)"]': {
                color: '#c4b5fd !important'
              },
              'html[data-theme="dark"] .MuiChip-outlined': {
                color: '#e4e4e7',
                borderColor: '#3f3f46'
              },
              'html[data-theme="dark"] .MuiDialog-paper, html[data-theme="dark"] .MuiMenu-paper, html[data-theme="dark"] .MuiPopover-paper': {
                backgroundColor: '#141418',
                color: '#f8fafc',
                border: '1px solid #27272a'
              },
              'html[data-theme="dark"] .MuiMenuItem-root': {
                color: '#f4f4f5'
              },
              'html[data-theme="dark"] .MuiMenuItem-root:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.08)'
              },
              'html[data-theme="dark"] .MuiButton-outlinedInherit, html[data-theme="dark"] .MuiButton-textInherit': {
                color: '#e4e4e7',
                borderColor: '#3f3f46'
              },
              'html[data-theme="dark"] svg line[stroke="#e5e7eb"], html[data-theme="dark"] svg line[stroke="#E5E7EB"], html[data-theme="dark"] svg line[stroke="#F3F4F6"]': {
                stroke: '#27272a !important'
              },
              'html[data-theme="dark"] svg path[stroke="#E5E7EB"], html[data-theme="dark"] svg circle[stroke="#F3F4F6"]': {
                stroke: '#27272a !important'
              },
              'html[data-theme="dark"] svg polyline[stroke="#6929e2"], html[data-theme="dark"] svg polyline[stroke="#530EF0"], html[data-theme="dark"] svg path[stroke="#530EF0"], html[data-theme="dark"] svg circle[stroke="#530EF0"]': {
                stroke: '#a78bfa !important'
              },
              'html[data-theme="dark"] svg circle[fill="#530EF0"]': {
                fill: '#a78bfa !important',
                stroke: '#0d0d10 !important'
              },
              'html[data-theme="dark"] svg polyline[stroke="#10b981"], html[data-theme="dark"] svg polyline[stroke="#10B981"], html[data-theme="dark"] svg path[stroke="#10B981"]': {
                stroke: '#34d399 !important'
              },
              'html[data-theme="dark"] svg text[fill="#111827"], html[data-theme="dark"] svg text[fill="#1E293B"]': {
                fill: '#f8fafc !important'
              },
              'html[data-theme="dark"] svg text[fill="#9ca3af"], html[data-theme="dark"] svg text[fill="#9CA3AF"]': {
                fill: '#a1a1aa !important'
              }
            }}
          />
        )}
        {children}
      </ThemeProvider>
    </StyledEngineProvider>
  );
}

ThemeCustomization.propTypes = { children: PropTypes.node };
