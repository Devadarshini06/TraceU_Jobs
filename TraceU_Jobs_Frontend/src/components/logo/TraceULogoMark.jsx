import PropTypes from 'prop-types';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { useId } from 'react';

// ==============================|| TRACEU JOBS LOGO MARK ||============================== //

export default function TraceULogoMark({ size = 36, primaryColor = '#6929e2', sx = {} }) {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `traceu-bg-${uid}`;
  const accentGradId = `traceu-accent-${uid}`;

  return (
    <Box
      component="svg"
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="TraceU Jobs"
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        display: 'block',
        userSelect: 'none',
        ...sx
      }}
    >
      <defs>
        <linearGradient id={bgGradId} x1="4" y1="2" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={primaryColor} />
          <stop offset="55%" stopColor="#5B21B6" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
        <linearGradient id={accentGradId} x1="26" y1="7" x2="37" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Rounded squircle badge */}
      <rect x="2" y="2" width="40" height="40" rx="12" fill={`url(#${bgGradId})`} />
      <rect x="2.75" y="2.75" width="38.5" height="38.5" rx="11.25" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" />

      {/* Subtle orbital career arc */}
      <path
        d="M10.5 29.5C15.5 33.5 28.5 31.5 34.5 17.5"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Stylized geometric "T" + rising talent mark */}
      <path
        d="M11.5 14.5C11.5 13.1193 12.6193 12 14 12H27.5C28.6046 12 29.5 12.8954 29.5 14C29.5 15.1046 28.6046 16 27.5 16H22.2V31C22.2 32.1046 21.3046 33 20.2 33H19.4C18.2954 33 17.4 32.1046 17.4 31V16H14C12.6193 16 11.5 14.8807 11.5 14.5Z"
        fill="white"
      />

      {/* Golden talent / opportunity node */}
      <circle cx="32" cy="12" r="4" fill={`url(#${accentGradId})`} />
      <circle cx="32" cy="12" r="4" stroke="#4C1D95" strokeOpacity="0.25" strokeWidth="1" />
    </Box>
  );
}

TraceULogoMark.propTypes = {
  size: PropTypes.number,
  primaryColor: PropTypes.string,
  sx: PropTypes.object
};

export function TraceUFullLogo({ height = 40, sx = {} }) {
  const muiTheme = useTheme();
  const isDark = muiTheme.palette.mode === 'dark';
  const numericHeight = typeof height === 'number' ? height : 38;
  const scale = numericHeight / 40;

  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={1.15}
      sx={{
        display: 'inline-flex',
        height,
        flexShrink: 0,
        userSelect: 'none',
        ...sx
      }}
    >
      <TraceULogoMark size={Math.round(36 * scale)} />
      <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', lineHeight: 1 }}>
        <Stack direction="row" alignItems="center" spacing={0.65}>
          <Typography
            component="span"
            sx={{
              fontFamily: "'Inter', sans-serif",
              fontWeight: 800,
              fontSize: Math.round(20 * scale),
              letterSpacing: '-0.03em',
              lineHeight: 1.05,
              color: isDark ? '#F8FAFC' : '#1E1B4B',
              whiteSpace: 'nowrap'
            }}
          >
            TraceU
          </Typography>
          <Box
            component="span"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              px: `${Math.round(7 * scale)}px`,
              py: `${Math.round(2.5 * scale)}px`,
              borderRadius: '7px',
              background: 'linear-gradient(135deg, #6929e2 0%, #530EF0 100%)',
              color: '#ffffff',
              fontFamily: "'Inter', sans-serif",
              fontWeight: 700,
              fontSize: Math.round(12 * scale),
              letterSpacing: '0.01em',
              lineHeight: 1.1,
              boxShadow: '0 2px 8px rgba(105, 41, 226, 0.25)'
            }}
          >
            Jobs
          </Box>
        </Stack>
        <Typography
          component="span"
          sx={{
            fontFamily: "'Inter', sans-serif",
            fontWeight: 600,
            fontSize: Math.max(8, Math.round(8.5 * scale)),
            letterSpacing: '0.18em',
            color: isDark ? '#A1A1AA' : '#6B7280',
            textTransform: 'uppercase',
            mt: `${Math.round(3 * scale)}px`,
            lineHeight: 1,
            whiteSpace: 'nowrap'
          }}
        >
          Dream • Apply • Grow
        </Typography>
      </Box>
    </Stack>
  );
}

TraceUFullLogo.propTypes = {
  height: PropTypes.oneOfType([PropTypes.number, PropTypes.object]),
  sx: PropTypes.object
};
