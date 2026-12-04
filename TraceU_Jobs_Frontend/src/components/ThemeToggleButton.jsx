import React from 'react';
import PropTypes from 'prop-types';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import SunOutlined from '@ant-design/icons/SunOutlined';
import MoonOutlined from '@ant-design/icons/MoonOutlined';
import { useBrand } from 'contexts/BrandContext';

export default function ThemeToggleButton({ sx = {} }) {
  const { themeMode, toggleThemeMode } = useBrand();
  const isDark = themeMode === 'dark';

  return (
    <Tooltip title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
      <IconButton
        onClick={toggleThemeMode}
        aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        size="small"
        sx={{
          width: 36,
          height: 36,
          borderRadius: '10px',
          border: '1px solid',
          borderColor: isDark ? '#27272A' : '#E5E7EB',
          bgcolor: isDark ? '#141418' : '#FAFAFB',
          color: isDark ? '#FBBF24' : '#4B5563',
          transition: 'all 0.15s ease',
          '&:hover': {
            bgcolor: isDark ? '#1C1C22' : '#F3F4F6',
            borderColor: isDark ? '#3F3F46' : '#D1D5DB'
          },
          ...sx
        }}
      >
        {isDark ? <SunOutlined style={{ fontSize: 16 }} /> : <MoonOutlined style={{ fontSize: 16 }} />}
      </IconButton>
    </Tooltip>
  );
}

ThemeToggleButton.propTypes = {
  sx: PropTypes.object
};

