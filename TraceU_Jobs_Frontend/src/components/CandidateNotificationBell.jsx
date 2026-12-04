import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import BellOutlined from '@ant-design/icons/BellOutlined';
import CheckOutlined from '@ant-design/icons/CheckOutlined';
import ThemeToggleButton from 'components/ThemeToggleButton';

import {
  getCandidateNotifications,
  markCandidateNotificationRead,
  markAllCandidateNotificationsRead
} from 'api/candidateAuth';

export default function CandidateNotificationBell() {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = () => {
    getCandidateNotifications()
      .then((res) => {
        const data = res?.data || {};
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setUnreadCount(Number(data.unread_count || 0));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => clearInterval(timer);
  }, []);

  const handleOpen = (e) => {
    setAnchorEl(e.currentTarget);
    loadNotifications();
  };

  const handleClose = () => setAnchorEl(null);

  const handleItemClick = async (item) => {
    if (!item.is_read) {
      await markCandidateNotificationRead(item.id).catch(() => {});
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    handleClose();
    navigate(item.type === 'internship' ? '/candidate/internships' : '/candidate/jobs');
  };

  const handleMarkAll = async () => {
    await markAllCandidateNotificationsRead().catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  return (
    <>
      <ThemeToggleButton />
      <IconButton
        size="small"
        onClick={handleOpen}
        sx={{ bgcolor: 'action.hover', color: 'text.primary', '&:hover': { bgcolor: 'action.selected' } }}
      >
        <Badge badgeContent={unreadCount} color="error" max={99}>
          <BellOutlined style={{ fontSize: 16 }} />
        </Badge>
      </IconButton>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { width: 340, maxHeight: 420, borderRadius: '14px', mt: 1, boxShadow: '0 10px 30px rgba(0,0,0,0.12)' } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.5 }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography sx={{ fontWeight: 700, fontSize: 14, color: 'text.primary' }}>Notifications</Typography>
            {unreadCount > 0 && (
              <Chip label={unreadCount} size="small" sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: '#F3EDFF', color: '#530EF0' }} />
            )}
          </Stack>
          {unreadCount > 0 && (
            <Button size="small" startIcon={<CheckOutlined />} onClick={handleMarkAll} sx={{ textTransform: 'none', fontSize: 11.5, color: '#530EF0' }}>
              Mark all read
            </Button>
          )}
        </Stack>
        <Divider />

        <Box sx={{ maxHeight: 340, overflowY: 'auto' }}>
          {notifications.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center', color: '#6B7280', fontSize: 13 }}>
              No notifications yet. New jobs & internships will appear here!
            </Box>
          ) : (
            notifications.map((n) => (
              <Box
                key={n.id}
                onClick={() => handleItemClick(n)}
                sx={{
                  px: 2,
                  py: 1.5,
                  cursor: 'pointer',
                  bgcolor: n.is_read ? 'background.paper' : 'rgba(139, 92, 246, 0.12)',
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  '&:hover': { bgcolor: 'action.hover' }
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.3 }}>
                  <Chip
                    label={n.type === 'internship' ? 'Internship' : 'New Job'}
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: 10,
                      fontWeight: 700,
                      bgcolor: n.type === 'internship' ? '#FEF3C7' : '#ECFDF5',
                      color: n.type === 'internship' ? '#D97706' : '#059669'
                    }}
                  />
                  {!n.is_read && <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: '#530EF0' }} />}
                </Stack>
                <Typography sx={{ fontWeight: 700, fontSize: 13, color: '#111827' }}>{n.title}</Typography>
                <Typography sx={{ fontSize: 12, color: '#6B7280', mt: 0.2 }}>{n.message}</Typography>
              </Box>
            ))
          )}
        </Box>
      </Popover>
    </>
  );
}

