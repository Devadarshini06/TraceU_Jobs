import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import { useBrand } from 'contexts/BrandContext';
import { TraceUFullLogo } from './TraceULogoMark';

// ==============================|| TRACEU LOGO MAIN ||============================== //

export default function LogoMain() {
  const { companyName, companyLogo } = useBrand();

  if (!companyLogo && (!companyName || companyName === 'TraceU Technologies' || companyName === 'TraceU Jobs')) {
    return <TraceUFullLogo height={38} />;
  }

  return (
    <Stack direction="row" alignItems="center" spacing={1.2}>
      {companyLogo ? (
        <Box
          component="img"
          src={companyLogo}
          alt={companyName || 'Logo'}
          sx={{
            width: 34,
            height: 34,
            borderRadius: '8px',
            objectFit: 'contain',
            bgcolor: '#ffffff',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
            flexShrink: 0
          }}
        />
      ) : null}
      <Box sx={{ textAlign: 'left' }}>
        <Typography sx={{ fontWeight: 800, fontSize: 16, color: '#111827', letterSpacing: '-0.3px', whiteSpace: 'nowrap', lineHeight: 1.2 }}>
          {companyName || 'TraceU Jobs'}
        </Typography>
        <Typography sx={{ fontSize: 10, color: '#6b7280', fontWeight: 500, letterSpacing: '0px', whiteSpace: 'nowrap' }}>
          Recruitment & Talent Acquisition
        </Typography>
      </Box>
    </Stack>
  );
}
