import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// material-ui
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import InputAdornment from '@mui/material/InputAdornment';
import OutlinedInput from '@mui/material/OutlinedInput';
import Paper from '@mui/material/Paper';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';

// assets
import SearchOutlined from '@ant-design/icons/SearchOutlined';

const PORTAL_PAGES = [
  { label: 'Dashboard', slug: 'dashboard' },
  { label: 'Organizations', slug: 'organizations', adminOnly: true },
  { label: 'Requisitions', slug: 'requisitions' },
  { label: 'Jobs', slug: 'jobs' },
  { label: 'Candidates', slug: 'candidates' },
  { label: 'Applications', slug: 'applications' },
  { label: 'Talent Pool', slug: 'talent-pool' },
  { label: 'Internship Program', slug: 'internships' },
  { label: 'AI Studio', slug: 'ai-studio' },
  { label: 'Analytics', slug: 'analytics' },
  { label: 'Settings', slug: 'settings' }
];

// ==============================|| HEADER CONTENT - SEARCH ||============================== //

export default function Search() {
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const portalPrefix = location.pathname.startsWith('/hr')
    ? '/hr'
    : location.pathname.startsWith('/employer')
      ? '/employer'
      : '/admin';

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const matches = PORTAL_PAGES.filter(
    (p) => (!p.adminOnly || portalPrefix === '/admin') && p.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleSelect = (slug) => {
    navigate(`${portalPrefix}/${slug}`);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <Box sx={{ position: 'relative', width: '100%', ml: { xs: 0, md: 1 } }}>
      <FormControl sx={{ width: { xs: '100%', md: 224 } }}>
        <OutlinedInput
          inputRef={inputRef}
          size="small"
          id="header-search"
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches.length > 0) {
              e.preventDefault();
              handleSelect(matches[0].slug);
            }
          }}
          startAdornment={
            <InputAdornment position="start" sx={{ mr: -0.5 }}>
              <SearchOutlined />
            </InputAdornment>
          }
          aria-describedby="header-search-text"
          slotProps={{ input: { 'aria-label': 'Quick jump search' } }}
          placeholder="Ctrl + K"
        />
      </FormControl>
      {open && matches.length > 0 && (
        <Paper
          elevation={6}
          sx={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            width: { xs: '100%', md: 240 },
            zIndex: 1300,
            borderRadius: '10px',
            border: '1px solid #E5E7EB',
            maxHeight: 280,
            overflowY: 'auto'
          }}
        >
          <List dense sx={{ py: 0.5 }}>
            {matches.map((item) => (
              <ListItemButton key={item.slug} onMouseDown={() => handleSelect(item.slug)}>
                <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: 13, fontWeight: 500 }} />
              </ListItemButton>
            ))}
          </List>
        </Paper>
      )}
    </Box>
  );
}
