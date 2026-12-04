import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getHrRequisitions,
  createHrRequisition,
  updateHrRequisition,
  updateHrRequisitionStatus,
  deleteHrRequisition
} from 'api/hrRequisitions';

// material-ui
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Card from '@mui/material/Card';
import Avatar from '@mui/material/Avatar';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import IconButton from '@mui/material/IconButton';
import Checkbox from '@mui/material/Checkbox';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Pagination from '@mui/material/Pagination';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Menu from '@mui/material/Menu';

// icons
import PlusOutlined from '@ant-design/icons/PlusOutlined';
import SearchOutlined from '@ant-design/icons/SearchOutlined';
import FilterOutlined from '@ant-design/icons/FilterOutlined';
import MoreOutlined from '@ant-design/icons/MoreOutlined';
import ArrowUpOutlined from '@ant-design/icons/ArrowUpOutlined';
import ArrowDownOutlined from '@ant-design/icons/ArrowDownOutlined';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import EditOutlined from '@ant-design/icons/EditOutlined';
import CopyOutlined from '@ant-design/icons/CopyOutlined';
import ExportOutlined from '@ant-design/icons/ExportOutlined';
import FileTextOutlined from '@ant-design/icons/FileTextOutlined';
import ClockCircleOutlined from '@ant-design/icons/ClockCircleOutlined';
import CheckCircleOutlined from '@ant-design/icons/CheckCircleOutlined';
import CloseCircleOutlined from '@ant-design/icons/CloseCircleOutlined';
import ShopOutlined from '@ant-design/icons/ShopOutlined';
import UserOutlined from '@ant-design/icons/UserOutlined';

// avatar assets
import avatar1 from 'assets/images/users/avatar-1.png';
import avatar2 from 'assets/images/users/avatar-2.png';
import avatar3 from 'assets/images/users/avatar-3.png';
import avatar4 from 'assets/images/users/avatar-4.png';
import avatar5 from 'assets/images/users/avatar-5.png';

export default function HrRequisitions() {
  const navigate = useNavigate();

  // Active filter tab
  const [activeTab, setActiveTab] = useState('All');

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [priorityFilter, setPriorityFilter] = useState('All Priorities');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [dateFilter, setDateFilter] = useState('Last 30 days');

  // Selected Requisition for Right Side Detail Panel
  const [selectedReq, setSelectedReq] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);

  const handleSelectRow = (e, req) => {
    e.stopPropagation();
    const id = req.id;
    setSelectedRows((prev) => {
      const isAlready = prev.includes(id);
      if (isAlready) {
        const next = prev.filter((r) => r !== id);
        if (selectedReq?.id === id) {
          const remaining = filteredRequisitions.find((r) => next.includes(r.id));
          setSelectedReq(remaining || null);
        }
        return next;
      } else {
        setSelectedReq(req);
        return [...prev, id];
      }
    });
  };

  const handleRowClick = (req) => {
    const id = req.id;
    if (selectedReq?.id === id && selectedRows.includes(id)) {
      setSelectedReq(null);
      setSelectedRows((prev) => prev.filter((r) => r !== id));
    } else {
      setSelectedReq(req);
      setSelectedRows((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const allIds = filteredRequisitions.map((r) => r.id);
      setSelectedRows(allIds);
      if (filteredRequisitions.length > 0) setSelectedReq(filteredRequisitions[0]);
    } else {
      setSelectedRows([]);
      setSelectedReq(null);
    }
  };

  // Drawer subtabs
  const [drawerTab, setDrawerTab] = useState(0);

  // New & Edit Requisition Modal Dialog
  const [openNewDialog, setOpenNewDialog] = useState(false);
  const [editingReq, setEditingReq] = useState(null);
  const [savingReq, setSavingReq] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [rowMenuAnchor, setRowMenuAnchor] = useState(null);
  const [rowMenuReq, setRowMenuReq] = useState(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const [newReq, setNewReq] = useState({ title: '', dept: 'Engineering', headcount: 1, priority: 'High', targetDate: '2025-12-15', summary: '' });
  const [reqErrors, setReqErrors] = useState({});

  const [requisitions, setRequisitions] = useState([]);

  const mapBackendStatus = (raw) => {
    const s = String(raw || '').toLowerCase();
    if (s === 'approved') return 'Approved';
    if (s === 'rejected') return 'Rejected';
    if (s === 'draft') return 'Draft';
    return 'Pending Approval';
  };

  const toBackendStatus = (label) => {
    const s = String(label || '').toLowerCase();
    if (s === 'approved') return 'approved';
    if (s === 'rejected') return 'rejected';
    if (s === 'draft') return 'draft';
    return 'open';
  };

  const avatars = [avatar1, avatar2, avatar3, avatar4, avatar5];

  const loadRequisitions = async () => {
    setLoading(true);
    try {
      const res = await getHrRequisitions();
      const rows = Array.isArray(res?.data) ? res.data : [];
      const mapped = rows.map((r, idx) => ({
        dbId: r.id,
        id: r.code || `REQ-${String(r.id).padStart(4, '0')}`,
        title: r.title,
        dept: r.department || 'Engineering',
        exp: '2+ yrs',
        type: 'Full-time',
        headcount: r.headcount || 1,
        priority: 'Medium',
        manager: 'HR Manager',
        managerRole: r.department || 'Hiring Lead',
        managerAvatar: avatars[idx % avatars.length],
        status: mapBackendStatus(r.status),
        rawStatus: r.status,
        createdOn: r.created_at
          ? new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : '—',
        targetDate: '—',
        location: 'Bengaluru (Hybrid)',
        budget: '—',
        desc: `${r.title} requisition for ${r.department || 'Engineering'} (${r.headcount || 1} headcount).`
      }));
      setRequisitions(mapped);
      setSelectedReq((prev) => (prev ? mapped.find((m) => m.dbId === prev.dbId) || null : null));
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to load requisitions', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequisitions();
  }, []);

  const totalCount = requisitions.length;
  const pendingCount = requisitions.filter((r) => r.status === 'Pending Approval').length;
  const approvedCount = requisitions.filter((r) => r.status === 'Approved').length;
  const rejectedCount = requisitions.filter((r) => r.status === 'Rejected').length;

  // Top KPI Stats (from real DB records)
  const kpiStats = [
    { label: 'Total Requisitions', count: totalCount, sub: 'Across all departments', icon: <FileTextOutlined />, color: '#6929E2', bg: '#F3EDFF' },
    { label: 'Pending Approval', count: pendingCount, sub: 'Awaiting manager / HR approval', icon: <ClockCircleOutlined />, color: '#F59E0B', bg: '#FFFBEB' },
    { label: 'Approved', count: approvedCount, sub: 'Ready for job creation', icon: <CheckCircleOutlined />, color: '#10B981', bg: '#ECFDF5' },
    { label: 'Converted to Jobs', count: approvedCount, sub: 'Published and active', icon: <ShopOutlined />, color: '#2563EB', bg: '#EFF6FF' },
    { label: 'Rejected', count: rejectedCount, sub: 'Needs to be revised', icon: <CloseCircleOutlined />, color: '#EF4444', bg: '#FEF2F2' }
  ];

  // Filtering
  const filteredRequisitions = requisitions.filter((r) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      r.title.toLowerCase().includes(q) ||
      r.id.toLowerCase().includes(q) ||
      r.dept.toLowerCase().includes(q) ||
      r.manager.toLowerCase().includes(q);
    const matchesTab =
      activeTab === 'All'
        ? true
        : activeTab === 'Pending Approval'
          ? r.status === 'Pending Approval'
          : activeTab === 'Approved'
            ? r.status === 'Approved'
            : activeTab === 'Rejected'
              ? r.status === 'Rejected'
              : true;
    const matchesDept = departmentFilter === 'All Departments' || r.dept === departmentFilter;
    const matchesPriority = priorityFilter === 'All Priorities' || r.priority === priorityFilter;
    const matchesStatus = statusFilter === 'All Statuses' || r.status === statusFilter;
    return matchesSearch && matchesTab && matchesDept && matchesPriority && matchesStatus;
  });

  const rowsPerPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredRequisitions.length / rowsPerPage));
  const paginatedRequisitions = filteredRequisitions.slice((page - 1) * rowsPerPage, page * rowsPerPage);

  const handleStatusChange = async (reqItem, nextStatusLabel) => {
    try {
      await updateHrRequisitionStatus(reqItem.dbId, toBackendStatus(nextStatusLabel));
      setSnackbar({ open: true, message: `${reqItem.id} marked as ${nextStatusLabel}`, severity: 'success' });
      await loadRequisitions();
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to update status', severity: 'error' });
    }
  };

  const handleCloneReq = async (reqItem) => {
    try {
      const code = `REQ-${String(Date.now()).slice(-4)}`;
      await createHrRequisition({
        code,
        title: `${reqItem.title} (Copy)`,
        department: reqItem.dept,
        headcount: reqItem.headcount
      });
      setSnackbar({ open: true, message: `Cloned ${reqItem.id} as ${code}`, severity: 'success' });
      await loadRequisitions();
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to clone requisition', severity: 'error' });
    }
  };

  const handleDeleteReq = async (reqItem) => {
    try {
      await deleteHrRequisition(reqItem.dbId);
      if (selectedReq?.dbId === reqItem.dbId) setSelectedReq(null);
      setSnackbar({ open: true, message: `Deleted ${reqItem.id}`, severity: 'info' });
      await loadRequisitions();
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to delete requisition', severity: 'error' });
    }
  };

  return (
    <Box sx={{ width: '100%', minHeight: '100%', pb: 5 }}>
      {/* ========================================================================= */}
      {/* 1. HEADER                                                                */}
      {/* ========================================================================= */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          flexDirection: { xs: 'column', sm: 'row' },
          gap: 2,
          mb: 3
        }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
            <Box sx={{ width: 22, height: 22, borderRadius: '6px', bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : '#F3EDFF'), color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13 }}>
              <FileTextOutlined />
            </Box>
            <Typography variant="caption" sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, fontSize: 12 }}>
              Requisitions
            </Typography>
          </Stack>
          <Typography
            variant="h1"
            sx={{
              fontWeight: 700, fontSize: { xs: 22, sm: 24 }, color: 'text.primary', letterSpacing: '-0.3px',
              
              mb: 0.5
            }}
          >
            Requisition Management
          </Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: 14, fontWeight: 400, lineHeight: 1.5, mt: 0.5 }}>
            Create, track and manage hiring requests from different departments.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5} alignItems="center" flexShrink={0}>
          <Button
            variant="contained"
            startIcon={<PlusOutlined />}
            onClick={() => setOpenNewDialog(true)}
            sx={{
              bgcolor: '#530EF0',
              color: '#FFF',
              fontWeight: 600,
              fontSize: 14,
              borderRadius: '8px',
              height: 40,
              minHeight: 40,
              textTransform: 'none',
              px: 2,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(83, 14, 240, 0.25)',
              '&:hover': { bgcolor: '#430bc2' }
            }}
          >
            Create Requisition
          </Button>
        </Stack>
      </Box>

      {/* ========================================================================= */}
      {/* 2. TOP KPI CARDS (5 CARDS)                                               */}
      {/* ========================================================================= */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {kpiStats.map((kpi, idx) => (
          <Grid size={{ xs: 12, sm: 6, md: 4, lg: 2.4 }} key={idx}>
            <Card
              sx={{
                p: 2.2,
                borderRadius: '16px',
                border: '1px solid #F3F4F6',
                boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                bgcolor: 'background.paper',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: '10px',
                    bgcolor: kpi.bg,
                    color: kpi.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 18
                  }}
                >
                  {kpi.icon}
                </Box>
                {kpi.change && (
                  <Chip
                    icon={<ArrowUpOutlined style={{ fontSize: 10, color: '#10B981' }} />}
                    label={kpi.change}
                    size="small"
                    sx={{
                      bgcolor: 'rgba(16, 185, 129, 0.08)',
                      color: '#10B981',
                      fontWeight: 500, fontSize: 11, height: 22, borderRadius: '6px'
                    }}
                  />
                )}
              </Stack>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 13, fontWeight: 500, display: 'block' }}>
                {kpi.label}
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 28, my: 0.25 }}>
                {kpi.count}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 400 }}>
                {kpi.sub}
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ========================================================================= */}
      {/* 3. FILTER TABS & TOOLBAR                                                 */}
      {/* ========================================================================= */}
      <Stack direction="row" spacing={3} sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}>
        {[
          { id: 'All', label: `All Requisitions (${totalCount})` },
          { id: 'Pending Approval', label: `Pending Approval (${pendingCount})` },
          { id: 'Approved', label: `Approved (${approvedCount})` },
          { id: 'Rejected', label: `Rejected (${rejectedCount})` }
        ].map((tab) => (
          <Typography
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            sx={{
              cursor: 'pointer',
              fontWeight: activeTab === tab.id ? 700 : 500,
              fontSize: 13.5,
              color: activeTab === tab.id ? '#530EF0' : '#6B7280',
              borderBottom: activeTab === tab.id ? '2px solid #530EF0' : 'none',
              pb: 1,
              mb: -1
            }}
          >
            {tab.label}
          </Typography>
        ))}
      </Stack>

      {/* Filters Row */}
      <Card sx={{ p: 1.8, borderRadius: '14px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', mb: 2.5 }}>
        <Grid container spacing={1.5} alignItems="center">
          <Grid size={{ xs: 12, md: 3.8 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by requisition ID, job title, department, hiring manager..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlined style={{ color: 'text.secondary' }} />
                  </InputAdornment>
                )
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3, md: 2 }}>
            <Select fullWidth size="small" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} sx={{ borderRadius: '10px' }}>
              <MenuItem value="All Departments">All Departments</MenuItem>
              <MenuItem value="Engineering">Engineering</MenuItem>
              <MenuItem value="Product">Product</MenuItem>
              <MenuItem value="Design">Design</MenuItem>
              <MenuItem value="Sales">Sales</MenuItem>
            </Select>
          </Grid>

          <Grid size={{ xs: 6, sm: 3, md: 2 }}>
            <Select fullWidth size="small" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} sx={{ borderRadius: '10px' }}>
              <MenuItem value="All Priorities">All Priorities</MenuItem>
              <MenuItem value="High">High</MenuItem>
              <MenuItem value="Medium">Medium</MenuItem>
              <MenuItem value="Low">Low</MenuItem>
            </Select>
          </Grid>

          <Grid size={{ xs: 6, sm: 3, md: 2 }}>
            <Select fullWidth size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ borderRadius: '10px' }}>
              <MenuItem value="All Statuses">All Statuses</MenuItem>
              <MenuItem value="Approved">Approved</MenuItem>
              <MenuItem value="Pending Approval">Pending Approval</MenuItem>
              <MenuItem value="Draft">Draft</MenuItem>
              <MenuItem value="Rejected">Rejected</MenuItem>
            </Select>
          </Grid>

          <Grid size={{ xs: 6, sm: 3, md: 2.2 }}>
            <Stack direction="row" spacing={1}>
              <Select fullWidth size="small" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} sx={{ borderRadius: '10px' }}>
                <MenuItem value="Last 30 days">Last 30 days</MenuItem>
                <MenuItem value="Last 90 days">Last 90 days</MenuItem>
                <MenuItem value="This Year">This Year</MenuItem>
              </Select>
              <Button
                variant="outlined"
                startIcon={<FilterOutlined />}
                onClick={() => setSnackbar({ open: true, message: 'Filter criteria updated', severity: 'info' })}
                sx={{ borderColor: 'divider', color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), borderRadius: '10px', textTransform: 'none', px: 1.5, whiteSpace: 'nowrap' }}
              >
                More
              </Button>
            </Stack>
          </Grid>
        </Grid>
      </Card>

      {/* ========================================================================= */}
      {/* 4. MAIN SPLIT: TABLE + DETAIL PANEL                                      */}
      {/* ========================================================================= */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, gap: 2.5, alignItems: 'flex-start', width: '100%' }}>
        {/* Table Container */}
        <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
          <Card sx={{ borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', overflow: 'hidden' }}>
            {/* Bulk Actions Toolbar */}
            {selectedRows.length > 0 && (
              <Box
                sx={{
                  px: 2.5,
                  py: 1.25,
                  bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : '#FAF5FF'),
                  borderBottom: '1px solid #E9D5FF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1.5
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Chip
                    label={`${selectedRows.length} ${selectedRows.length === 1 ? 'Requisition' : 'Requisitions'} Selected`}
                    size="small"
                    sx={{ bgcolor: '#530EF0', color: '#FFF', fontWeight: 700, fontSize: 12, height: 24 }}
                  />
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                    Bulk Actions:
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      setRequisitions(requisitions.map((r) => (selectedRows.includes(r.id) ? { ...r, status: 'Approved' } : r)));
                      setSnackbar({ open: true, message: `Approved ${selectedRows.length} requisitions!`, severity: 'success' });
                    }}
                    sx={{ textTransform: 'none', fontWeight: 700, fontSize: 12, borderRadius: '6px', height: 30, color: 'text.secondary', borderColor: '#D1D5DB' }}
                  >
                    Approve ({selectedRows.length})
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setSnackbar({ open: true, message: `Exporting data for ${selectedRows.length} requisitions...`, severity: 'success' })}
                    sx={{ textTransform: 'none', fontWeight: 700, fontSize: 12, borderRadius: '6px', height: 30, color: 'text.secondary', borderColor: '#D1D5DB' }}
                  >
                    Export
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    variant="outlined"
                    onClick={() => {
                      setRequisitions(requisitions.filter((r) => !selectedRows.includes(r.id)));
                      setSelectedRows([]);
                      setSelectedReq(null);
                      setSnackbar({ open: true, message: `Deleted ${selectedRows.length} requisitions.`, severity: 'error' });
                    }}
                    sx={{ textTransform: 'none', fontWeight: 700, fontSize: 12, borderRadius: '6px', height: 30 }}
                  >
                    Delete
                  </Button>
                  <Button
                    size="small"
                    onClick={() => setSelectedRows([])}
                    sx={{ textTransform: 'none', color: 'text.secondary', fontSize: 12, fontWeight: 600 }}
                  >
                    Deselect All
                  </Button>
                </Stack>
              </Box>
            )}

            <TableContainer>
              <Table size="medium">
                <TableHead sx={{ bgcolor: 'background.default' }}>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={selectedRows.length === filteredRequisitions.length && filteredRequisitions.length > 0}
                        indeterminate={selectedRows.length > 0 && selectedRows.length < filteredRequisitions.length}
                        onChange={handleSelectAll}
                      />
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Requisition ID</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Job Title</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Department</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Headcount</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Priority</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Hiring Manager</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Status</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Created On</TableCell>
                    <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Target Date</TableCell>
                    <TableCell align="right" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 11.5, textTransform: 'uppercase' }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedRequisitions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} align="center" sx={{ py: 5, color: 'text.secondary', fontSize: 13 }}>
                        {loading ? 'Loading requisitions...' : 'No requisitions found'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRequisitions.map((req) => {
                    const isSelected = selectedReq?.id === req.id;
                    const isChecked = selectedRows.includes(req.id);
                    return (
                      <TableRow
                        key={req.id}
                        hover
                        onClick={() => handleRowClick(req)}
                        sx={{
                          cursor: 'pointer',
                          bgcolor: isSelected || isChecked ? 'rgba(83, 14, 240, 0.04)' : 'inherit'
                        }}
                      >
                        <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            size="small"
                            checked={isChecked}
                            onChange={(e) => handleSelectRow(e, req)}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontSize: 13 }}>
                            {req.id}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>
                            {req.title}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 400 }}>
                            {req.type} • {req.exp}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontSize: 13, color: 'text.secondary' }}>{req.dept}</TableCell>
                        <TableCell sx={{ fontSize: 13, fontWeight: 600, color: 'text.primary' }}>{req.headcount}</TableCell>
                        <TableCell>
                          <Chip
                            label={req.priority}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: 11,
                              fontWeight: 700,
                              bgcolor:
                                req.priority === 'High' ? 'rgba(239, 68, 68, 0.1)' :
                                req.priority === 'Medium' ? 'rgba(139, 92, 246, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                              color:
                                req.priority === 'High' ? '#EF4444' :
                                req.priority === 'Medium' ? '#8B5CF6' : '#10B981'
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Avatar src={req.managerAvatar} sx={{ width: 26, height: 26 }} />
                            <Box>
                              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', display: 'block', lineHeight: 1.1 }}>
                                {req.manager}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                                {req.managerRole}
                              </Typography>
                            </Box>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={req.status}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: 11,
                              fontWeight: 700,
                              bgcolor:
                                req.status === 'Approved' ? 'rgba(16, 185, 129, 0.1)' :
                                req.status === 'Pending Approval' ? 'rgba(245, 158, 11, 0.1)' :
                                req.status === 'Rejected' ? 'rgba(239, 68, 68, 0.1)' : '#F3F4F6',
                              color:
                                req.status === 'Approved' ? '#10B981' :
                                req.status === 'Pending Approval' ? '#D97706' :
                                req.status === 'Rejected' ? '#EF4444' : '#6B7280'
                            }}
                          />
                        </TableCell>
                        <TableCell sx={{ fontSize: 12.5, color: 'text.secondary' }}>{req.createdOn}</TableCell>
                        <TableCell sx={{ fontSize: 12.5, color: 'text.secondary' }}>{req.targetDate}</TableCell>
                        <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              setRowMenuAnchor(e.currentTarget);
                              setRowMenuReq(req);
                            }}
                          >
                            <MoreOutlined style={{ color: 'text.secondary' }} />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    );
                  }))}
                </TableBody>
              </Table>
            </TableContainer>

            {/* Pagination footer */}
            <Box sx={{ p: 2, borderTop: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {filteredRequisitions.length === 0
                  ? 'Showing 0 requisitions'
                  : `Showing ${(page - 1) * rowsPerPage + 1}-${Math.min(page * rowsPerPage, filteredRequisitions.length)} of ${filteredRequisitions.length} requisitions`}
              </Typography>
              <Pagination
                page={page}
                count={totalPages}
                onChange={(_, p) => setPage(p)}
                size="small"
                sx={{ '& .Mui-selected': { bgcolor: '#530EF0 !important', color: '#FFF' } }}
              />
            </Box>
          </Card>
        </Box>

        {/* ======================================================================= */}
        {/* RIGHT DETAIL PANEL (for selected requisition)                          */}
        {/* ======================================================================= */}
        {selectedReq && (
          <Box sx={{ width: { xs: '100%', lg: 380 }, flexShrink: 0 }}>
            <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper' }}>
              {/* Header */}
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontSize: 13.5 }}>
                      {selectedReq.id}
                    </Typography>
                    <Chip
                      label={selectedReq.status}
                      size="small"
                      sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: 'rgba(16, 185, 129, 0.1)', color: '#10B981' }}
                    />
                  </Stack>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 400 }}>
                    Created on {selectedReq.createdOn}
                  </Typography>
                </Box>

                <Stack direction="row" spacing={0.5}>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<EditOutlined />}
                    onClick={() => {
                      setEditingReq(selectedReq);
                      setNewReq({
                        title: selectedReq.title,
                        dept: selectedReq.dept,
                        headcount: selectedReq.headcount,
                        priority: selectedReq.priority,
                        targetDate: selectedReq.targetDate,
                        summary: selectedReq.desc || ''
                      });
                      setOpenNewDialog(true);
                    }}
                    sx={{ bgcolor: '#530EF0', color: '#FFF', textTransform: 'none', borderRadius: '8px', fontSize: 12, px: 1.2 }}
                  >
                    Edit
                  </Button>
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      setRowMenuAnchor(e.currentTarget);
                      setRowMenuReq(selectedReq);
                    }}
                  >
                    <MoreOutlined style={{ color: 'text.secondary' }} />
                  </IconButton>
                  <IconButton size="small" onClick={() => setSelectedReq(null)}><CloseOutlined style={{ color: 'text.secondary', fontSize: 12 }} /></IconButton>
                </Stack>
              </Stack>

              {/* Title & tags */}
              <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary', fontSize: '1.05rem', mb: 0.5 }}>
                {selectedReq.title}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, display: 'block', mb: 2 }}>
                🏢 {selectedReq.dept} • 📍 {selectedReq.location} • 💼 {selectedReq.type}
              </Typography>

              {/* 3 mini stat badges */}
              <Grid container spacing={1} sx={{ mb: 2 }}>
                <Grid size={{ xs: 4 }}>
                  <Box sx={{ p: 1, borderRadius: '10px', bgcolor: 'background.default', border: '1px solid #F3F4F6', textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block' }}>Headcount</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>{selectedReq.headcount}</Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <Box sx={{ p: 1, borderRadius: '10px', bgcolor: 'background.default', border: '1px solid #F3F4F6', textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block' }}>Experience</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>{selectedReq.exp}</Typography>
                  </Box>
                </Grid>
                <Grid size={{ xs: 4 }}>
                  <Box sx={{ p: 1, borderRadius: '10px', bgcolor: 'background.default', border: '1px solid #F3F4F6', textAlign: 'center' }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block' }}>Target Date</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 12 }}>{selectedReq.targetDate}</Typography>
                  </Box>
                </Grid>
              </Grid>

              {/* Drawer Tabs */}
              <Tabs
                value={drawerTab}
                onChange={(e, v) => setDrawerTab(v)}
                sx={{
                  borderBottom: '1px solid #F3F4F6',
                  mb: 2,
                  '& .MuiTabs-indicator': { bgcolor: '#530EF0' },
                  '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: 12.5, minWidth: 60, p: 0.8, color: 'text.secondary', '&.Mui-selected': { color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0') } }
                }}
              >
                <Tab label="Details" />
                <Tab label="Approval Flow" />
                <Tab label="Activity" />
                <Tab label="Linked Job" />
              </Tabs>

              {/* Tab 0: Job Details */}
              {drawerTab === 0 && (
                <Stack spacing={2}>
                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5, mb: 1, display: 'block' }}>
                      📋 Job Details
                    </Typography>
                    <Stack spacing={0.8}>
                      {[
                        { label: 'Job Title', value: selectedReq.title },
                        { label: 'Department', value: selectedReq.dept },
                        { label: 'Employment Type', value: selectedReq.type },
                        { label: 'Experience', value: selectedReq.exp },
                        { label: 'Location', value: selectedReq.location },
                        { label: 'Budget (Annual)', value: selectedReq.budget },
                        { label: 'Positions', value: selectedReq.headcount },
                        { label: 'Target Join Date', value: selectedReq.targetDate }
                      ].map((item, i) => (
                        <Stack key={i} direction="row" justifyContent="space-between">
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>{item.label}</Typography>
                          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 12 }}>{item.value}</Typography>
                        </Stack>
                      ))}
                    </Stack>
                  </Box>

                  <Box>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5, mb: 0.5, display: 'block' }}>
                      📄 Job Description
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, lineHeight: 1.4, display: 'block' }}>
                      {selectedReq.desc}
                    </Typography>
                    <Typography variant="caption" sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 700, fontSize: 12, cursor: 'pointer', mt: 0.5, display: 'inline-block' }}>
                      View Full Description &rarr;
                    </Typography>
                  </Box>

                  {/* Actions */}
                  <Stack spacing={1} sx={{ pt: 1 }}>
                    <Stack direction="row" spacing={1}>
                      <Button
                        fullWidth
                        variant="outlined"
                        onClick={() => handleStatusChange(selectedReq, 'Approved')}
                        sx={{ borderColor: '#10B981', color: '#10B981', fontWeight: 700, textTransform: 'none', borderRadius: '10px', py: 0.8 }}
                      >
                        Approve
                      </Button>
                      <Button
                        fullWidth
                        variant="outlined"
                        onClick={() => handleStatusChange(selectedReq, 'Rejected')}
                        sx={{ borderColor: '#EF4444', color: '#EF4444', fontWeight: 700, textTransform: 'none', borderRadius: '10px', py: 0.8 }}
                      >
                        Reject
                      </Button>
                    </Stack>
                    <Button
                      fullWidth
                      variant="contained"
                      onClick={() => {
                        navigate('/hr/jobs');
                        setSnackbar({ open: true, message: `Converted ${selectedReq.id} to Job`, severity: 'success' });
                      }}
                      sx={{ bgcolor: '#530EF0', color: '#FFF', fontWeight: 700, textTransform: 'none', borderRadius: '10px', py: 1 }}
                    >
                      Convert to Job
                    </Button>
                    <Button
                      fullWidth
                      variant="outlined"
                      onClick={() => handleCloneReq(selectedReq)}
                      sx={{ borderColor: 'divider', color: 'text.primary', fontWeight: 600, textTransform: 'none', borderRadius: '10px', py: 1 }}
                    >
                      Clone Requisition
                    </Button>
                  </Stack>
                </Stack>
              )}

              {drawerTab !== 0 && (
                <Box sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    Information for {drawerTab === 1 ? 'Approval Flow' : drawerTab === 2 ? 'Activity Logs' : 'Linked Job Postings'}.
                  </Typography>
                </Box>
              )}
            </Card>
          </Box>
        )}
      </Box>

      {/* Modal: Create / Edit Requisition */}
      <Dialog
        open={openNewDialog}
        onClose={() => {
          setOpenNewDialog(false);
          setEditingReq(null);
          setReqErrors({});
        }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.05rem', color: 'text.primary' }}>
          {editingReq ? `Edit Requisition ${editingReq.id}` : 'Create New Requisition'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              size="small"
              label="Job Title *"
              placeholder="e.g. Lead Frontend Architect"
              value={newReq.title}
              onChange={(e) => {
                setNewReq({ ...newReq, title: e.target.value });
                if (reqErrors.title) setReqErrors({ ...reqErrors, title: '' });
              }}
              error={Boolean(reqErrors.title)}
              helperText={reqErrors.title}
            />
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <Select
                  fullWidth
                  size="small"
                  value={newReq.dept}
                  onChange={(e) => setNewReq({ ...newReq, dept: e.target.value })}
                >
                  <MenuItem value="Engineering">Engineering</MenuItem>
                  <MenuItem value="Product">Product</MenuItem>
                  <MenuItem value="Design">Design</MenuItem>
                  <MenuItem value="Sales">Sales</MenuItem>
                </Select>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Headcount *"
                  value={newReq.headcount}
                  onChange={(e) => {
                    setNewReq({ ...newReq, headcount: e.target.value });
                    if (reqErrors.headcount) setReqErrors({ ...reqErrors, headcount: '' });
                  }}
                  error={Boolean(reqErrors.headcount)}
                  helperText={reqErrors.headcount}
                />
              </Grid>
            </Grid>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6 }}>
                <Select
                  fullWidth
                  size="small"
                  value={newReq.priority}
                  onChange={(e) => setNewReq({ ...newReq, priority: e.target.value })}
                >
                  <MenuItem value="High">High Priority</MenuItem>
                  <MenuItem value="Medium">Medium Priority</MenuItem>
                  <MenuItem value="Low">Low Priority</MenuItem>
                </Select>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Target Date"
                  value={newReq.targetDate}
                  onChange={(e) => setNewReq({ ...newReq, targetDate: e.target.value })}
                />
              </Grid>
            </Grid>
            <TextField
              fullWidth
              multiline
              rows={3}
              size="small"
              label="Job Description Summary"
              value={newReq.summary}
              onChange={(e) => setNewReq({ ...newReq, summary: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => {
              setOpenNewDialog(false);
              setReqErrors({});
            }}
            sx={{ textTransform: 'none', color: 'text.secondary' }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={savingReq}
            onClick={async () => {
              const errors = {};
              if (!newReq.title.trim()) {
                errors.title = 'Job Title is required';
              } else if (newReq.title.trim().length < 5) {
                errors.title = 'Job Title must be at least 5 characters';
              }

              if (!newReq.headcount || Number(newReq.headcount) <= 0 || isNaN(Number(newReq.headcount))) {
                errors.headcount = 'Headcount must be at least 1';
              }

              if (Object.keys(errors).length > 0) {
                setReqErrors(errors);
                setSnackbar({ open: true, message: 'Please correct the validation errors', severity: 'warning' });
                return;
              }

              setSavingReq(true);
              try {
                if (editingReq) {
                  await updateHrRequisition(editingReq.dbId, {
                    title: newReq.title.trim(),
                    department: newReq.dept,
                    headcount: Number(newReq.headcount)
                  });
                  setSnackbar({ open: true, message: `Updated ${editingReq.id}!`, severity: 'success' });
                } else {
                  const code = `REQ-${String(requisitions.length + 1).padStart(4, '0')}`;
                  await createHrRequisition({
                    code,
                    title: newReq.title.trim(),
                    department: newReq.dept,
                    headcount: Number(newReq.headcount)
                  });
                  setSnackbar({ open: true, message: `New Requisition ${code} Created!`, severity: 'success' });
                }
                setOpenNewDialog(false);
                setEditingReq(null);
                setNewReq({ title: '', dept: 'Engineering', headcount: 1, priority: 'High', targetDate: '2025-12-15', summary: '' });
                setReqErrors({});
                await loadRequisitions();
              } catch (err) {
                setSnackbar({ open: true, message: err.message || 'Failed to save requisition', severity: 'error' });
              } finally {
                setSavingReq(false);
              }
            }}
            sx={{ bgcolor: '#530EF0', color: '#FFF', textTransform: 'none', borderRadius: '8px' }}
          >
            {savingReq ? 'Saving...' : editingReq ? 'Save Changes' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Row Actions Menu */}
      <Menu
        anchorEl={rowMenuAnchor}
        open={Boolean(rowMenuAnchor)}
        onClose={() => {
          setRowMenuAnchor(null);
          setRowMenuReq(null);
        }}
      >
        <MenuItem
          onClick={() => {
            if (rowMenuReq) handleStatusChange(rowMenuReq, 'Approved');
            setRowMenuAnchor(null);
          }}
        >
          Approve
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (rowMenuReq) handleStatusChange(rowMenuReq, 'Rejected');
            setRowMenuAnchor(null);
          }}
        >
          Reject
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (rowMenuReq) handleCloneReq(rowMenuReq);
            setRowMenuAnchor(null);
          }}
        >
          Clone Requisition
        </MenuItem>
        <MenuItem
          sx={{ color: '#EF4444' }}
          onClick={() => {
            if (rowMenuReq) handleDeleteReq(rowMenuReq);
            setRowMenuAnchor(null);
          }}
        >
          Delete Requisition
        </MenuItem>
      </Menu>

      {/* Toast Notification */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

