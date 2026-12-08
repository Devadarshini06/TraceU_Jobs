import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// material-ui
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

// icons
import BankOutlined from '@ant-design/icons/BankOutlined';
import DeleteOutlined from '@ant-design/icons/DeleteOutlined';
import EditOutlined from '@ant-design/icons/EditOutlined';
import EyeOutlined from '@ant-design/icons/EyeOutlined';
import PlusOutlined from '@ant-design/icons/PlusOutlined';
import ReadOutlined from '@ant-design/icons/ReadOutlined';
import SearchOutlined from '@ant-design/icons/SearchOutlined';
import ShopOutlined from '@ant-design/icons/ShopOutlined';
import TeamOutlined from '@ant-design/icons/TeamOutlined';

// api
import {
  getOrganizations,
  createOrganization,
  updateOrganization,
  deleteOrganization
} from 'api/adminOrganizations';

const emptyForm = {
  company_name: '',
  name: '',
  email: '',
  role: 'HR Manager',
  password: ''
};

const validateStrongPassword = (password) => {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, number, and special character';
  }
  return '';
};

export default function AdminOrganizations() {
  const navigate = useNavigate();
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const loadOrganizations = async () => {
    try {
      setLoading(true);
      const res = await getOrganizations();
      setOrganizations(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to load organizations', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrganizations();
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter(
      (org) =>
        (org.company_name || '').toLowerCase().includes(q) ||
        (org.name || '').toLowerCase().includes(q) ||
        (org.email || '').toLowerCase().includes(q)
    );
  }, [organizations, searchQuery]);

  const stats = useMemo(() => {
    const uniqueCompanies = new Set(organizations.map((o) => (o.company_name || '').trim().toLowerCase()).filter(Boolean)).size;
    const totalJobs = organizations.reduce((acc, o) => acc + (o.jobs_count || 0), 0);
    const totalInternships = organizations.reduce((acc, o) => acc + (o.internships_count || 0), 0);
    return {
      uniqueCompanies,
      totalHrAccounts: organizations.length,
      totalJobs,
      totalInternships
    };
  }, [organizations]);

  const openCreateDialog = () => {
    setEditingOrg(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEditDialog = (org) => {
    setEditingOrg(org);
    setForm({
      company_name: org.company_name || '',
      name: org.name || '',
      email: org.email || '',
      role: org.role || 'HR Manager',
      password: ''
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.company_name.trim() || !form.name.trim() || !form.email.trim()) {
      setSnackbar({ open: true, message: 'Company name, HR name, and email are required', severity: 'warning' });
      return;
    }
    if (!editingOrg) {
      const pwError = validateStrongPassword(form.password);
      if (pwError) {
        setSnackbar({ open: true, message: pwError, severity: 'warning' });
        return;
      }
    } else if (form.password.trim() !== '') {
      const pwError = validateStrongPassword(form.password);
      if (pwError) {
        setSnackbar({ open: true, message: pwError, severity: 'warning' });
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingOrg) {
        const payload = {
          company_name: form.company_name.trim(),
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role.trim() || 'HR Manager'
        };
        if (form.password.trim()) {
          payload.password = form.password;
        }
        await updateOrganization(editingOrg.id, payload);
        setSnackbar({ open: true, message: `Updated ${payload.company_name}!`, severity: 'success' });
      } else {
        await createOrganization({
          company_name: form.company_name.trim(),
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role.trim() || 'HR Manager',
          password: form.password
        });
        setSnackbar({ open: true, message: `Organization "${form.company_name.trim()}" HR login created!`, severity: 'success' });
      }
      setDialogOpen(false);
      await loadOrganizations();
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to save organization', severity: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteOrganization(deleteTarget.id);
      setSnackbar({ open: true, message: `Removed ${deleteTarget.company_name} (${deleteTarget.email})`, severity: 'info' });
      setDeleteTarget(null);
      await loadOrganizations();
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to delete organization', severity: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (val) => {
    if (!val) return '—';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  };

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={2} sx={{ mb: 3 }}>
        <Box>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
            <BankOutlined style={{ color: '#6929e2', fontSize: 16 }} />
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#6929e2'), textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Organizations
            </Typography>
          </Stack>
          <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary' }}>
            Registered Companies & HR Logins
          </Typography>
          <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 0.3 }}>
            Manage partner companies and HR accounts. Jobs & internships posted under a company are visible to that company&apos;s HR and all candidates.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<PlusOutlined />}
          onClick={openCreateDialog}
          sx={{
            bgcolor: '#6929e2',
            borderRadius: '10px',
            textTransform: 'none',
            fontWeight: 700,
            px: 2.5,
            py: 1,
            '&:hover': { bgcolor: '#5b1fd9' }
          }}
        >
          Add Organization
        </Button>
      </Stack>

      {/* KPI Cards */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        {[
          { label: 'Registered Companies', value: stats.uniqueCompanies, icon: <BankOutlined />, color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#6929e2'), bg: '#f3edff' },
          { label: 'HR Login Accounts', value: stats.totalHrAccounts, icon: <TeamOutlined />, color: '#2563eb', bg: '#eff6ff' },
          { label: 'Company Jobs', value: stats.totalJobs, icon: <ShopOutlined />, color: '#059669', bg: '#ecfdf5' },
          { label: 'Company Internships', value: stats.totalInternships, icon: <ReadOutlined />, color: '#d97706', bg: '#fffbeb' }
        ].map((kpi) => (
          <Grid key={kpi.label} size={{ xs: 12, sm: 6, md: 3 }}>
            <Card sx={{ p: 2.5, borderRadius: '14px', border: '1px solid #f0f0f5', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary', fontWeight: 600 }}>{kpi.label}</Typography>
                  <Typography sx={{ fontSize: 28, fontWeight: 800, color: 'text.primary', mt: 0.5 }}>{kpi.value}</Typography>
                </Box>
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: '12px',
                    bgcolor: kpi.bg,
                    color: kpi.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20
                  }}
                >
                  {kpi.icon}
                </Box>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Table Card */}
      <Card sx={{ borderRadius: '16px', border: '1px solid #f0f0f5', boxShadow: '0 2px 12px rgba(0,0,0,0.02)' }}>
        <Box sx={{ p: 2.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <TextField
            size="small"
            fullWidth
            placeholder="Search by company name, HR contact name, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined style={{ color: 'text.secondary' }} />
                </InputAdornment>
              )
            }}
            sx={{ maxWidth: 420, '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: 'background.default' } }}
          />
        </Box>

        <TableContainer sx={{ overflowX: 'auto' }}>
          <Table sx={{ minWidth: 880 }}>
            <TableHead sx={{ bgcolor: 'background.default' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>COMPANY / ORGANIZATION</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>HR CONTACT</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>EMAIL</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>JOBS</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>INTERNSHIPS</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>APPLICATIONS</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>REGISTERED ON</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: 11.5, color: 'text.secondary' }}>ACTIONS</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#6929e2') }} />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                    No registered organizations found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((org) => (
                  <TableRow key={org.id} hover>
                    <TableCell>
                      <Stack direction="row" alignItems="center" spacing={1.5}>
                        <Avatar sx={{ width: 34, height: 34, bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : '#f3edff'), color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#6929e2'), fontWeight: 800, fontSize: 13 }}>
                          {(org.company_name || 'O')[0].toUpperCase()}
                        </Avatar>
                        <Box>
                          <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: 'text.primary' }}>{org.company_name}</Typography>
                          <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{org.role || 'HR Manager'}</Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell sx={{ fontSize: 13, fontWeight: 600, color: 'text.primary' }}>{org.name}</TableCell>
                    <TableCell sx={{ fontSize: 13, color: 'text.secondary' }}>{org.email}</TableCell>
                    <TableCell>
                      <Chip label={`${org.jobs_count || 0} Jobs`} size="small" sx={{ bgcolor: '#ecfdf5', color: '#059669', fontWeight: 600, fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Chip label={`${org.internships_count || 0} Internships`} size="small" sx={{ bgcolor: '#fffbeb', color: '#d97706', fontWeight: 600, fontSize: 11 }} />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={`${org.applications_count || 0} Applications`}
                        size="small"
                        clickable
                        onClick={() => navigate(`/admin/applications?org=${encodeURIComponent(org.company_name || '')}`)}
                        sx={{
                          bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : '#f3edff'),
                          color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#6929e2'),
                          fontWeight: 700,
                          fontSize: 11.5
                        }}
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: 12.5, color: 'text.secondary' }}>{formatDate(org.created_at)}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="View Organization Applications">
                        <IconButton
                          size="small"
                          onClick={() => navigate(`/admin/applications?org=${encodeURIComponent(org.company_name || '')}`)}
                          sx={{ color: '#059669' }}
                        >
                          <EyeOutlined />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit Organization">
                        <IconButton size="small" onClick={() => openEditDialog(org)} sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#6929e2') }}>
                          <EditOutlined />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Organization">
                        <IconButton size="small" onClick={() => setDeleteTarget(org)} sx={{ color: '#dc2626' }}>
                          <DeleteOutlined />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>
          {editingOrg ? `Edit Organization — ${editingOrg.company_name}` : 'Add New Organization & HR Login'}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Company / Organization Name *"
              size="small"
              fullWidth
              value={form.company_name}
              onChange={(e) => setForm((p) => ({ ...p, company_name: e.target.value }))}
            />
            <TextField
              label="HR Contact Name *"
              size="small"
              fullWidth
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            />
            <TextField
              label="HR Login Email *"
              type="email"
              size="small"
              fullWidth
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            />
            <TextField
              label="Role"
              size="small"
              fullWidth
              value={form.role}
              onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
            />
            <TextField
              label={editingOrg ? 'New Password (optional)' : 'Password *'}
              type="password"
              size="small"
              fullWidth
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              error={Boolean(form.password && validateStrongPassword(form.password))}
              helperText={
                form.password
                  ? validateStrongPassword(form.password) || 'Strong password'
                  : 'Min 8 chars with uppercase, lowercase, number & special character'
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={submitting} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={submitting}
            sx={{ bgcolor: '#6929e2', textTransform: 'none', fontWeight: 700, '&:hover': { bgcolor: '#5b1fd9' } }}
          >
            {submitting ? 'Saving...' : editingOrg ? 'Save Changes' : 'Create HR Login'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Delete Organization HR Account?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>
            This will remove the HR login for <strong>{deleteTarget?.company_name}</strong> ({deleteTarget?.email}).
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={submitting} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={submitting} sx={{ textTransform: 'none', fontWeight: 700 }}>
            {submitting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={3500} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

