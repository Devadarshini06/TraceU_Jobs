import { useLayoutEffect, useMemo } from 'react';
import { Outlet } from 'react-router-dom';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

import Palette from 'themes/palette';
import Typography from 'themes/typography';
import CustomShadows from 'themes/shadows';
import componentsOverride from 'themes/overrides';
import { useBrand } from 'contexts/BrandContext';

export default function ForceLightTheme() {
  const { primaryColor, themeMode } = useBrand();

  useLayoutEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', 'light');
      document.documentElement.style.colorScheme = 'light';
    }
    return () => {
      if (typeof document !== 'undefined') {
        const mode = themeMode === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', mode);
        document.documentElement.style.colorScheme = mode;
      }
    };
  }, [themeMode]);

  const lightTheme = useMemo(() => {
    const base = Palette('light', 'default', primaryColor);
    const typography = Typography(`'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`);
    const customShadows = CustomShadows(base);
    const created = createTheme({
      breakpoints: {
        values: { xs: 0, sm: 768, md: 1024, lg: 1266, xl: 1440 }
      },
      direction: 'ltr',
      mixins: {
        toolbar: { minHeight: 60, paddingTop: 8, paddingBottom: 8 }
      },
      palette: base.palette,
      customShadows,
      typography
    });
    created.components = componentsOverride(created);
    return created;
  }, [primaryColor]);

  return (
    <ThemeProvider theme={lightTheme}>
      <CssBaseline enableColorScheme />
      <Outlet />
    </ThemeProvider>
  );
}

