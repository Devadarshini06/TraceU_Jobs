import PropTypes from 'prop-types';
import Box from '@mui/material/Box';
import traceuIcon from 'assets/images/traceu-jobs-icon.png';
import traceuFullLogo from 'assets/images/traceu-jobs-logo.png';

// ==============================|| TRACEU JOBS LOGO MARK ||============================== //

export default function TraceULogoMark({ size = 36, sx = {} }) {
  return (
    <Box
      component="img"
      src={traceuIcon}
      alt="TraceU Jobs"
      sx={{
        width: size,
        height: size,
        objectFit: 'contain',
        flexShrink: 0,
        userSelect: 'none',
        ...sx
      }}
    />
  );
}

TraceULogoMark.propTypes = {
  size: PropTypes.number,
  sx: PropTypes.object
};

export function TraceUFullLogo({ height = 40, sx = {} }) {
  return (
    <Box
      component="img"
      src={traceuFullLogo}
      alt="TraceU Jobs - Dream Apply Grow"
      sx={{
        height,
        width: 'auto',
        maxWidth: '100%',
        objectFit: 'contain',
        display: 'block',
        flexShrink: 0,
        userSelect: 'none',
        ...sx
      }}
    />
  );
}

TraceUFullLogo.propTypes = {
  height: PropTypes.oneOfType([PropTypes.number, PropTypes.object]),
  sx: PropTypes.object
};
