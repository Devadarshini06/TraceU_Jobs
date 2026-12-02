import Box from '@mui/material/Box';
import { useBrand } from 'contexts/BrandContext';
import TraceULogoMark from './TraceULogoMark';

// ==============================|| TRACEU LOGO ICON ||============================== //

export default function LogoIcon() {
  const { companyName, companyLogo, primaryColor } = useBrand();

  if (companyLogo) {
    return (
      <Box
        component="img"
        src={companyLogo}
        alt={companyName || 'Logo'}
        sx={{
          width: 32,
          height: 32,
          borderRadius: '8px',
          objectFit: 'contain',
          bgcolor: '#ffffff',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
          flexShrink: 0
        }}
      />
    );
  }

  return <TraceULogoMark size={32} primaryColor={primaryColor || '#530EF0'} />;
}
