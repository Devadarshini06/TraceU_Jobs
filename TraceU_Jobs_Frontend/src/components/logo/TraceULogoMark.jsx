import PropTypes from 'prop-types';
import Box from '@mui/material/Box';

// ==============================|| TRACEU JOBS SVG LOGO MARK ||============================== //

export default function TraceULogoMark({ size = 36, primaryColor = '#530EF0', sx = {} }) {
  const gradId = `traceu-grad-${primaryColor.replace('#', '')}`;
  const accentId = `traceu-accent-${primaryColor.replace('#', '')}`;

  return (
    <Box
      sx={{
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        borderRadius: `${Math.round(size * 0.26)}px`,
        boxShadow: `0 4px 12px ${primaryColor}40`,
        ...sx
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="TraceU Jobs Logo"
      >
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={primaryColor} />
            <stop offset="55%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#311075" />
          </linearGradient>
          <linearGradient id={accentId} x1="14" y1="14" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DDD6FE" />
          </linearGradient>
        </defs>

        {/* Rounded squircle background */}
        <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${gradId})`} />
        <rect x="2.75" y="2.75" width="42.5" height="42.5" rx="11.25" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />

        {/* Stylized 'T' crossbar + 'U' career trace path */}
        <path
          d="M13 15.5H31"
          stroke={`url(#${accentId})`}
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M22 15.5V27.5C22 31.6421 25.134 34.5 29 34.5C32.866 34.5 35.5 31.6421 35.5 27.5V22.5"
          stroke="#FFFFFF"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* AI Talent Node / Beacon */}
        <circle cx="35.5" cy="15.5" r="3.4" fill="#38BDF8" />
        <circle cx="35.5" cy="15.5" r="1.4" fill="#FFFFFF" />
      </svg>
    </Box>
  );
}

TraceULogoMark.propTypes = {
  size: PropTypes.number,
  primaryColor: PropTypes.string,
  sx: PropTypes.object
};

