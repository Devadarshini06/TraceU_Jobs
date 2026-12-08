import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import getGreeting from 'utils/getGreeting';
import { getHrDashboard, toggleHrTodo, createHrTodo, deleteHrTodo, updateHrApplicationStage } from 'api/hrDashboard';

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
import Tooltip from '@mui/material/Tooltip';
import LinearProgress from '@mui/material/LinearProgress';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import Divider from '@mui/material/Divider';
import TextField from '@mui/material/TextField';

// icons
import DashboardOutlined from '@ant-design/icons/DashboardOutlined';
import PlusOutlined from '@ant-design/icons/PlusOutlined';
import CalendarOutlined from '@ant-design/icons/CalendarOutlined';
import FileTextOutlined from '@ant-design/icons/FileTextOutlined';
import TeamOutlined from '@ant-design/icons/TeamOutlined';
import UserOutlined from '@ant-design/icons/UserOutlined';
import CheckCircleOutlined from '@ant-design/icons/CheckCircleOutlined';
import ClockCircleOutlined from '@ant-design/icons/ClockCircleOutlined';
import MoreOutlined from '@ant-design/icons/MoreOutlined';
import ArrowUpOutlined from '@ant-design/icons/ArrowUpOutlined';
import RightOutlined from '@ant-design/icons/RightOutlined';
import ShopOutlined from '@ant-design/icons/ShopOutlined';
import UploadOutlined from '@ant-design/icons/UploadOutlined';
import ReadOutlined from '@ant-design/icons/ReadOutlined';
import CloseOutlined from '@ant-design/icons/CloseOutlined';

// avatar assets
import avatar1 from 'assets/images/users/avatar-1.png';
import avatar2 from 'assets/images/users/avatar-2.png';
import avatar3 from 'assets/images/users/avatar-3.png';
import avatar4 from 'assets/images/users/avatar-4.png';
import avatar5 from 'assets/images/users/avatar-5.png';

export default function HrDashboard() {
  const navigate = useNavigate();

  // Selected period dropdown
  const [selectedPeriod, setSelectedPeriod] = useState('Last 30 days');
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Bottom table active tab
  const [activeTab, setActiveTab] = useState('recent');
  const [selectedCandidateApp, setSelectedCandidateApp] = useState(null);

  // To-Do list state
  const [todos, setTodos] = useState([]);
  const [newTodoText, setNewTodoText] = useState('');
  const [showAddTodo, setShowAddTodo] = useState(false);

  const periodToDays = (period) => {
    switch (period) {
      case 'Last 7 days':
        return 7;
      case 'Last 90 days':
        return 90;
      case 'All time':
        return 365;
      default:
        return 30;
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    getHrDashboard(periodToDays(selectedPeriod))
      .then((data) => {
        if (!active) return;
        setDashboardData(data);
        setTodos(Array.isArray(data?.todos) ? data.todos : []);
      })
      .catch(() => {
        if (!active) return;
        setDashboardData(null);
        setTodos([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedPeriod]);

  const reloadDashboard = () => {
    getHrDashboard(periodToDays(selectedPeriod))
      .then((data) => {
        setDashboardData(data);
        setTodos(Array.isArray(data?.todos) ? data.todos : []);
      })
      .catch(() => {});
  };

  const handleAddTodo = async (e) => {
    if (e) e.preventDefault();
    const text = newTodoText.trim();
    if (!text) return;
    try {
      const created = await createHrTodo(text);
      if (created) setTodos((prev) => [...prev, created]);
      setNewTodoText('');
      setShowAddTodo(false);
    } catch {}
  };

  const handleDeleteTodo = async (e, id) => {
    e.stopPropagation();
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await deleteHrTodo(id);
    } catch {
      reloadDashboard();
    }
  };

  const handleStageChange = async (newStage) => {
    if (!selectedCandidateApp) return;
    try {
      await updateHrApplicationStage(selectedCandidateApp.id, newStage);
      setSelectedCandidateApp((prev) => (prev ? { ...prev, stage: newStage } : null));
      reloadDashboard();
    } catch {}
  };

  const toggleTodo = async (id) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)));
    try {
      await toggleHrTodo(id);
    } catch {
      // revert if backend fails
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)));
    }
  };

  const summary = dashboardData?.summary || {};
  const avatars = [avatar1, avatar2, avatar3, avatar4, avatar5];

  const formatRelTime = (isoStr) => {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '—';
    const mins = Math.floor((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatScheduleTime = (isoStr) => {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  // Top 6 KPI stats (from backend summary)
  const kpiStats = [
    {
      title: 'Open Requisitions',
      count: String(summary.open_requisitions ?? 0),
      subtitle: 'Across all departments',
      icon: <FileTextOutlined style={{ fontSize: 18 }} />,
      iconColor: '#6929e2',
      iconBg: '#f3edff'
    },
    {
      title: 'Total Applications',
      count: String(summary.total_applications ?? 0),
      subtitle: 'Applications received',
      icon: <TeamOutlined style={{ fontSize: 18 }} />,
      iconColor: '#2563eb',
      iconBg: '#eff6ff'
    },
    {
      title: 'Shortlisted',
      count: String(summary.shortlisted ?? 0),
      subtitle: 'Candidates shortlisted',
      icon: <UserOutlined style={{ fontSize: 18 }} />,
      iconColor: '#f59e0b',
      iconBg: '#fffbeb'
    },
    {
      title: 'Interviews',
      count: String(summary.interviews ?? 0),
      subtitle: 'Scheduled or in progress',
      icon: <CalendarOutlined style={{ fontSize: 18 }} />,
      iconColor: '#7c3aed',
      iconBg: '#f5f3ff'
    },
    {
      title: 'Offers',
      count: String(summary.offers ?? 0),
      subtitle: 'Offers sent',
      icon: <CheckCircleOutlined style={{ fontSize: 18 }} />,
      iconColor: '#10b981',
      iconBg: '#ecfdf5'
    },
    {
      title: 'Internships',
      count: String(summary.internships ?? 0),
      subtitle: 'Active internships',
      icon: <ReadOutlined style={{ fontSize: 18 }} />,
      iconColor: '#ec4899',
      iconBg: '#fdf2f8'
    }
  ];

  // Hiring Funnel data (from backend)
  const stageColorMap = {
    applied: { label: 'Applied', color: '#6929E2' },
    screening: { label: 'Screening', color: '#3B82F6' },
    shortlisted: { label: 'Shortlisted', color: '#06B6D4' },
    interview: { label: 'Interview', color: '#F59E0B' },
    selected: { label: 'Selected', color: '#EC4899' },
    offered: { label: 'Offered', color: '#8B5CF6' },
    hired: { label: 'Hired', color: '#10B981' }
  };

  const funnelData = (dashboardData?.pipeline_stages || []).map((s) => {
    const key = String(s.stage || '').toLowerCase();
    const meta = stageColorMap[key] || { label: s.stage, color: '#6929E2' };
    const pctNum = Math.min(100, Math.max(0, Number(s.percentage) || 0));
    return {
      stage: meta.label,
      count: s.count ?? 0,
      pct: `${pctNum}%`,
      color: meta.color,
      width: `${pctNum}%`
    };
  });

  // Applications by Source (from backend)
  const sourcePalette = ['#6929E2', '#3B82F6', '#F59E0B', '#06B6D4', '#EC4899', '#10B981'];
  const sourceData = (dashboardData?.applications_by_source || []).map((s, idx) => ({
    label: s.source || 'Direct',
    pctNum: Math.min(100, Math.max(0, Number(s.percentage) || 0)),
    pct: `${s.percentage ?? 0}%`,
    color: sourcePalette[idx % sourcePalette.length]
  }));

  // Dynamic Donut Segments
  let runningOffset = 0;
  const donutSegments = sourceData.map((s) => {
    const seg = { ...s, offset: -runningOffset };
    runningOffset += s.pctNum;
    return seg;
  });

  // Dynamic Trend Polylines
  const trendPoints = dashboardData?.pipeline_trend || [];
  const maxTrendVal = Math.max(1, ...trendPoints.map((pt) => Math.max(pt.applications || 0, pt.hires || 0)));
  const buildPolyline = (key) => {
    if (trendPoints.length === 0) return '';
    if (trendPoints.length === 1) {
      const y = 140 - ((trendPoints[0][key] || 0) / maxTrendVal) * 110;
      return `30,${y.toFixed(1)} 310,${y.toFixed(1)}`;
    }
    return trendPoints
      .map((pt, idx) => {
        const x = 30 + (idx / (trendPoints.length - 1)) * 280;
        const y = 140 - ((pt[key] || 0) / maxTrendVal) * 110;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };
  const appsPolyline = buildPolyline('applications');
  const hiresPolyline = buildPolyline('hires');

  // Recent Applications (from backend)
  const recentApplications = (dashboardData?.recent_applications || []).map((a, idx) => {
    const key = String(a.stage || '').toLowerCase();
    const label = stageColorMap[key]?.label || a.stage || 'Applied';
    const rawSkills = Array.isArray(a.candidate_skills)
      ? a.candidate_skills
      : typeof a.candidate_skills === 'string'
        ? a.candidate_skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    return {
      id: a.id || idx,
      candidateId: a.candidate_id,
      name: a.candidate_name || 'Unknown Candidate',
      email: a.candidate_email || '—',
      phone: a.candidate_phone || '—',
      location: a.candidate_location || '—',
      experience: a.candidate_experience || '—',
      skills: rawSkills,
      source: a.candidate_source || 'Direct',
      resumeUrl: a.candidate_resume_url || '',
      notes: a.candidate_notes || '',
      role: a.role || '—',
      department: a.department || '—',
      code: a.job_code || '—',
      stage: label,
      score: Number(a.match_score) || 0,
      date: formatDate(a.applied_at),
      avatar: avatars[idx % avatars.length]
    };
  });

  const pendingRequisitions = dashboardData?.pending_requisitions || [];
  const activeJobsList = dashboardData?.active_jobs || [];
  const internshipsList = dashboardData?.internships || [];

  // Upcoming Interviews (from backend)
  const upcomingInterviews = (dashboardData?.upcoming_interviews || []).map((iv, idx) => ({
    id: iv.id || idx,
    name: iv.candidate_name || 'Unknown Candidate',
    role: iv.role || '—',
    time: formatScheduleTime(iv.scheduled_at),
    avatar: avatars[idx % avatars.length]
  }));

  return (
    <Box sx={{ width: '100%', minHeight: '100%', pb: 5 }}>
      {/* ========================================================================= */}
      {/* 1. TOP HEADER BANNER & ACTION                                            */}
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
            <Box sx={{ width: 22, height: 22, borderRadius: '6px', bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : '#F3EDFF'), color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>
              <DashboardOutlined />
            </Box>
            <Typography variant="caption" sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, fontSize: 12 }}>
              Dashboard
            </Typography>
          </Stack>
          <Typography
            variant="h1"
            sx={{
              fontWeight: 700, fontSize: { xs: 22, sm: 24 }, color: 'text.primary', letterSpacing: '-0.3px',
              mb: 0.5
            }}
          >
            {getGreeting()}, HR 👋
          </Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: 14, fontWeight: 400, lineHeight: 1.5, mt: 0.5 }}>
            Here's what's happening with your recruitment today.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5} alignItems="center" flexShrink={0}>
          {/* Period Selector */}
          <Select
            size="small"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            startAdornment={<CalendarOutlined style={{ marginRight: 8, color: 'text.secondary' }} />}
            sx={{
              bgcolor: 'background.paper',
              borderRadius: '8px',
              height: 40,
              minHeight: 40,
              fontSize: 13.5,
              fontWeight: 600,
              color: 'text.primary',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' }
            }}
          >
            <MenuItem value="Last 7 days">Last 7 days</MenuItem>
            <MenuItem value="Last 30 days">Last 30 days</MenuItem>
            <MenuItem value="Last 90 days">Last 90 days</MenuItem>
            <MenuItem value="All time">All time</MenuItem>
          </Select>

          {/* Create Job Button */}
          <Button
            variant="contained"
            startIcon={<PlusOutlined />}
            onClick={() => navigate('/hr/jobs')}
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
            Create Job
          </Button>
        </Stack>
      </Box>

      {/* ========================================================================= */}
      {/* 2. TOP 6 KPI METRICS ROW                                                  */}
      {/* ========================================================================= */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {kpiStats.map((kpi, idx) => (
          <Grid key={idx} size={{ xs: 12, sm: 6, md: 4, lg: 2 }}>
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
                justifyContent: 'space-between',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow: '0 8px 24px rgba(105, 41, 226, 0.08)',
                  borderColor: '#ebd9ff'
                }
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="flex-start" sx={{ mb: 1.5 }}>
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: '10px',
                    bgcolor: kpi.iconBg,
                    color: kpi.iconColor,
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
                {kpi.title}
              </Typography>
              <Typography variant="h3" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 28, my: 0.25 }}>
                {kpi.count}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 400 }}>
                {kpi.subtitle}
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ========================================================================= */}
      {/* 3. MIDDLE ROW: TREND CHART + FUNNEL + SOURCE DONUT + TO-DO               */}
      {/* ========================================================================= */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {/* 1. Applications Trend */}
        <Grid size={{ xs: 12, md: 6, lg: 3.5 }}>
          <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                Applications Trend
              </Typography>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#530EF0' }} />
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 600 }}>Applications</Typography>
                </Stack>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#10B981' }} />
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 600 }}>Hires</Typography>
                </Stack>
              </Stack>
            </Stack>

            {/* SVG Smooth Multi-Line Chart */}
            <Box sx={{ width: '100%', height: 180, mt: 1, overflow: 'hidden' }}>
              <svg viewBox="0 0 320 160" width="100%" height="100%" style={{ display: 'block', maxWidth: '100%' }}>
                <defs>
                  <linearGradient id="purpleGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#530EF0" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#530EF0" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {/* Horizontal grid lines */}
                <line x1="25" y1="20" x2="310" y2="20" stroke="#F3F4F6" strokeDasharray="3 3" />
                <line x1="25" y1="60" x2="310" y2="60" stroke="#F3F4F6" strokeDasharray="3 3" />
                <line x1="25" y1="100" x2="310" y2="100" stroke="#F3F4F6" strokeDasharray="3 3" />
                <line x1="25" y1="140" x2="310" y2="140" stroke="#E5E7EB" />

                {/* Y-Axis Labels */}
                <text x="15" y="24" fill="#9CA3AF" fontSize="9" textAnchor="end">{maxTrendVal}</text>
                <text x="15" y="144" fill="#9CA3AF" fontSize="9" textAnchor="end">0</text>

                {/* Applications Line (Purple) */}
                {appsPolyline && (
                  <polyline points={appsPolyline} fill="none" stroke="#530EF0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                )}

                {/* Hires Line (Teal/Green) */}
                {hiresPolyline && (
                  <polyline points={hiresPolyline} fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                )}

                {trendPoints.length === 0 && (
                  <text x="170" y="85" textAnchor="middle" fill="#9CA3AF" fontSize="10.5">
                    {loading ? 'Loading trend...' : 'No trend data for this period'}
                  </text>
                )}
              </svg>
            </Box>

            <Stack direction="row" justifyContent="space-between" sx={{ mt: 1, px: 2 }}>
              {trendPoints.slice(0, 5).map((pt) => {
                const d = new Date(pt.date);
                const label = Number.isNaN(d.getTime()) ? pt.date : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                return (
                  <Typography key={pt.date} variant="caption" sx={{ color: 'text.secondary', fontSize: 11, fontWeight: 400 }}>
                    {label}
                  </Typography>
                );
              })}
            </Stack>
          </Card>
        </Grid>

        {/* 2. Hiring Funnel */}
        <Grid size={{ xs: 12, md: 6, lg: 3 }}>
          <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                Hiring Funnel
              </Typography>
              <Chip label={selectedPeriod} size="small" sx={{ fontSize: 11, height: 22, bgcolor: 'background.default' }} />
            </Stack>

            <Stack spacing={1.3}>
              {funnelData.map((f) => (
                <Box key={f.stage}>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.4 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 600 }}>
                      {f.stage}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 12, fontWeight: 700 }}>
                      {f.count} <span style={{ color: 'text.secondary', fontWeight: 500 }}>{f.pct}</span>
                    </Typography>
                  </Stack>
                  <Box sx={{ width: '100%', height: 7, borderRadius: 3, bgcolor: 'action.hover', overflow: 'hidden' }}>
                    <Box sx={{ width: f.width, height: '100%', bgcolor: f.color, borderRadius: 3 }} />
                  </Box>
                </Box>
              ))}
            </Stack>
          </Card>
        </Grid>

        {/* 3. Applications by Source */}
        <Grid size={{ xs: 12, md: 6, lg: 3 }}>
          <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', height: '100%' }}>
            <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16, mb: 2 }}>
              Applications by Source
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {/* Donut Chart representation */}
              <Box sx={{ position: 'relative', width: 110, height: 110, flexShrink: 0 }}>
                <svg viewBox="0 0 36 36" width="100%" height="100%">
                  <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#E5E7EB" strokeWidth="3.5" />
                  {donutSegments.map((seg) => (
                    <path
                      key={seg.label}
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="4"
                      strokeDasharray={`${seg.pctNum}, 100`}
                      strokeDashoffset={seg.offset}
                    />
                  ))}
                </svg>
                <Box
                  sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    textAlign: 'center'
                  }}
                >
                  <Typography sx={{ fontWeight: 800, fontSize: 14, color: 'text.primary', lineHeight: 1 }}>
                    {summary.total_applications ?? 0}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Total</Typography>
                </Box>
              </Box>

              {/* Legend */}
              <Stack spacing={0.6} sx={{ flex: 1, minWidth: 0 }}>
                {sourceData.length === 0 ? (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {loading ? 'Loading...' : 'No source data yet'}
                  </Typography>
                ) : (
                  sourceData.map((s) => (
                    <Stack key={s.label} direction="row" justifyContent="space-between" alignItems="center">
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                        <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: s.color, flexShrink: 0 }} />
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {s.label}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 11.5 }}>
                        {s.pct}
                      </Typography>
                    </Stack>
                  ))
                )}
              </Stack>
            </Box>
          </Card>
        </Grid>

        {/* 4. My To-Do */}
        <Grid size={{ xs: 12, md: 6, lg: 2.5 }}>
          <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                My To-Do
              </Typography>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography
                  variant="caption"
                  onClick={() => setShowAddTodo((v) => !v)}
                  sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 700, cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                >
                  {showAddTodo ? 'Cancel' : '+ Add'}
                </Typography>
                <Typography
                  variant="caption"
                  onClick={() => navigate('/hr/applications')}
                  sx={{ color: 'text.secondary', fontWeight: 600, cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                >
                  View all &rarr;
                </Typography>
              </Stack>
            </Stack>

            {showAddTodo && (
              <Box component="form" onSubmit={handleAddTodo} sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="Add a task..."
                  value={newTodoText}
                  onChange={(e) => setNewTodoText(e.target.value)}
                />
                <Button type="submit" variant="contained" size="small" sx={{ bgcolor: '#530EF0', textTransform: 'none', minWidth: 56 }}>
                  Save
                </Button>
              </Box>
            )}

            <Stack spacing={1}>
              {todos.length === 0 ? (
                <Typography variant="caption" sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>
                  {loading ? 'Loading...' : 'No pending tasks'}
                </Typography>
              ) : (
                todos.map((todo) => (
                  <Box
                    key={todo.id}
                    onClick={() => toggleTodo(todo.id)}
                    sx={{
                      p: 1.2,
                      borderRadius: '10px',
                      bgcolor: todo.checked ? 'action.hover' : 'background.paper',
                      border: '1px solid #F3F4F6',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 1
                    }}
                  >
                    <Checkbox
                      checked={Boolean(todo.checked)}
                      size="small"
                      sx={{ p: 0, mt: 0.25, color: '#D1D5DB', '&.Mui-checked': { color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0') } }}
                    />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography
                        variant="caption"
                        sx={{
                          display: 'block',
                          fontWeight: 600,
                          color: todo.checked ? 'text.secondary' : 'text.primary',
                          textDecoration: todo.checked ? 'line-through' : 'none',
                          lineHeight: 1.3,
                          fontSize: 12
                        }}
                      >
                        {todo.text}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                        {formatRelTime(todo.created_at)}
                      </Typography>
                    </Box>
                    <IconButton size="small" onClick={(e) => handleDeleteTodo(e, todo.id)} sx={{ p: 0.2, color: 'text.secondary' }}>
                      <CloseOutlined style={{ fontSize: 11 }} />
                    </IconButton>
                  </Box>
                ))
              )}
            </Stack>
          </Card>
        </Grid>
      </Grid>

      {/* ========================================================================= */}
      {/* 4. BOTTOM SECTION: RECENT APPS TABLE + RIGHT COLUMN (INTERVIEWS + ACTIONS) */}
      {/* ========================================================================= */}
      <Grid container spacing={2.5}>
        {/* Left Column (Table) */}
        <Grid size={{ xs: 12, lg: 8.5 }}>
          <Card sx={{ borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper', overflow: 'hidden' }}>
            {/* Table Tabs Header */}
            <Box sx={{ p: 2, px: 2.5, borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Stack direction="row" spacing={2.5}>
                {[
                  { id: 'recent', label: 'Recent Applications' },
                  { id: 'pending', label: 'Pending Requisitions' },
                  { id: 'jobs', label: 'Active Jobs' },
                  { id: 'internships', label: 'Internships' }
                ].map((t) => (
                  <Typography
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    sx={{
                      cursor: 'pointer',
                      fontSize: '0.86rem',
                      fontWeight: activeTab === t.id ? 700 : 500,
                      color: activeTab === t.id ? '#530EF0' : '#6B7280',
                      borderBottom: activeTab === t.id ? '2px solid #530EF0' : 'none',
                      pb: 0.5
                    }}
                  >
                    {t.label}
                  </Typography>
                ))}
              </Stack>

              <Typography
                variant="caption"
                onClick={() =>
                  navigate(
                    activeTab === 'pending'
                      ? '/hr/requisitions'
                      : activeTab === 'jobs'
                        ? '/hr/jobs'
                        : activeTab === 'internships'
                          ? '/hr/internships'
                          : '/hr/applications'
                  )
                }
                sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
              >
                View all &rarr;
              </Typography>
            </Box>

            {/* Table */}
            <TableContainer>
              <Table size="medium">
                {activeTab === 'recent' && (
                  <>
                    <TableHead sx={{ bgcolor: 'background.default' }}>
                      <TableRow>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Candidate</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Job Title</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Stage</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Match Score</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Applied On</TableCell>
                        <TableCell align="right" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {recentApplications.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} align="center" sx={{ py: 4, color: 'text.secondary', fontSize: 13 }}>
                            {loading ? 'Loading applications...' : 'No recent applications yet'}
                          </TableCell>
                        </TableRow>
                      ) : (
                        recentApplications.map((app) => (
                          <TableRow key={app.id} hover sx={{ cursor: 'pointer' }} onClick={() => setSelectedCandidateApp(app)}>
                            <TableCell>
                              <Stack direction="row" spacing={1.5} alignItems="center">
                                <Avatar src={app.avatar} sx={{ width: 34, height: 34 }} />
                                <Box>
                                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>
                                    {app.name}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                                    {app.email}
                                  </Typography>
                                </Box>
                              </Stack>
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 13.5 }}>
                                {app.role}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 400 }}>
                                {app.code}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Chip
                                label={app.stage}
                                size="small"
                                sx={{
                                  fontWeight: 600,
                                  fontSize: 11.5,
                                  height: 22,
                                  bgcolor:
                                    app.stage === 'Shortlisted' ? 'rgba(16, 185, 129, 0.1)' :
                                    app.stage === 'Screening' ? 'rgba(59, 130, 246, 0.1)' :
                                    app.stage === 'Interview' ? 'rgba(245, 158, 11, 0.1)' : '#F3F4F6',
                                  color:
                                    app.stage === 'Shortlisted' ? '#10B981' :
                                    app.stage === 'Screening' ? '#2563EB' :
                                    app.stage === 'Interview' ? '#D97706' : '#6B7280'
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <Box
                                sx={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: '50%',
                                  border: `2.5px solid ${app.score >= 80 ? '#10B981' : '#F59E0B'}`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 800,
                                  fontSize: 11.5,
                                  color: app.score >= 80 ? '#10B981' : '#D97706'
                                }}
                              >
                                {app.score}%
                              </Box>
                            </TableCell>
                            <TableCell sx={{ color: 'text.secondary', fontSize: 13 }}>
                              {app.date}
                            </TableCell>
                            <TableCell align="right">
                              <IconButton
                                size="small"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedCandidateApp(app);
                                }}
                              >
                                <MoreOutlined style={{ color: 'text.secondary' }} />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </>
                )}

                {activeTab === 'pending' && (
                  <>
                    <TableHead sx={{ bgcolor: 'background.default' }}>
                      <TableRow>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Requisition</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Department</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Openings</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Priority</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pendingRequisitions.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary', fontSize: 13 }}>
                            {loading ? 'Loading...' : 'No pending requisitions'}
                          </TableCell>
                        </TableRow>
                      ) : (
                        pendingRequisitions.map((req) => (
                          <TableRow key={req.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate('/hr/requisitions')}>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>{req.title}</Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{req.code}</Typography>
                            </TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{req.department || '—'}</TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{req.openings ?? 1}</TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13, textTransform: 'capitalize' }}>{req.priority || 'normal'}</TableCell>
                            <TableCell>
                              <Chip label={req.status} size="small" sx={{ fontWeight: 600, fontSize: 11.5, textTransform: 'capitalize' }} />
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </>
                )}

                {activeTab === 'jobs' && (
                  <>
                    <TableHead sx={{ bgcolor: 'background.default' }}>
                      <TableRow>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Job Title</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Department</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Location</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Views</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {activeJobsList.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary', fontSize: 13 }}>
                            {loading ? 'Loading...' : 'No active jobs posted yet'}
                          </TableCell>
                        </TableRow>
                      ) : (
                        activeJobsList.map((job) => (
                          <TableRow key={job.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate('/hr/jobs')}>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>{job.title}</Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{job.code}</Typography>
                            </TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{job.department || '—'}</TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{job.location || '—'}</TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{job.views ?? 0}</TableCell>
                            <TableCell>
                              <Chip label={job.status} size="small" sx={{ fontWeight: 600, fontSize: 11.5, bgcolor: 'rgba(16, 185, 129, 0.1)', color: '#10B981', textTransform: 'capitalize' }} />
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </>
                )}

                {activeTab === 'internships' && (
                  <>
                    <TableHead sx={{ bgcolor: 'background.default' }}>
                      <TableRow>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Internship</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Department</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Location</TableCell>
                        <TableCell sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12, textTransform: 'uppercase' }}>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {internshipsList.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} align="center" sx={{ py: 4, color: 'text.secondary', fontSize: 13 }}>
                            {loading ? 'Loading...' : 'No internships posted yet'}
                          </TableCell>
                        </TableRow>
                      ) : (
                        internshipsList.map((intern) => (
                          <TableRow key={intern.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate('/hr/internships')}>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>{intern.title}</Typography>
                              <Typography variant="caption" sx={{ color: 'text.secondary' }}>{intern.code}</Typography>
                            </TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{intern.department || '—'}</TableCell>
                            <TableCell sx={{ color: 'text.primary', fontSize: 13 }}>{intern.location || '—'}</TableCell>
                            <TableCell>
                              <Chip label={intern.status} size="small" sx={{ fontWeight: 600, fontSize: 11.5, textTransform: 'capitalize' }} />
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </>
                )}
              </Table>
            </TableContainer>
          </Card>
        </Grid>

        {/* Right Column (Upcoming Interviews + Quick Actions) */}
        <Grid size={{ xs: 12, lg: 3.5 }}>
          <Stack spacing={2.5}>
            {/* Upcoming Interviews Card */}
            <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper' }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                  Upcoming Interviews
                </Typography>
                <Typography variant="caption" onClick={() => navigate('/hr/applications')} sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}>
                  View all &rarr;
                </Typography>
              </Stack>

              <Stack spacing={1.5}>
                {upcomingInterviews.length === 0 ? (
                  <Typography variant="caption" sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>
                    {loading ? 'Loading...' : 'No upcoming interviews scheduled'}
                  </Typography>
                ) : (
                  upcomingInterviews.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      p: 1.2,
                      px: 1.5,
                      borderRadius: '12px',
                      bgcolor: 'background.default',
                      border: '1px solid #F3F4F6',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}
                  >
                    <Stack direction="row" spacing={1.2} alignItems="center">
                      <Avatar src={item.avatar} sx={{ width: 34, height: 34 }} />
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>
                          {item.name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5, display: 'block' }}>
                          {item.role}
                        </Typography>
                        <Typography variant="caption" sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontSize: 11, fontWeight: 600 }}>
                          {item.time}
                        </Typography>
                      </Box>
                    </Stack>
                    <IconButton size="small" onClick={() => navigate('/hr/applications')}><MoreOutlined style={{ color: 'text.secondary' }} /></IconButton>
                  </Box>
                )))}
              </Stack>
            </Card>

            {/* Quick Actions Card */}
            <Card sx={{ p: 2.5, borderRadius: '16px', border: '1px solid #F3F4F6', bgcolor: 'background.paper' }}>
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16, mb: 2 }}>
                Quick Actions
              </Typography>
              <Grid container spacing={1.5}>
                {[
                  { label: 'Create Job', icon: <PlusOutlined />, color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), bg: '#F3EDFF', to: '/hr/jobs' },
                  { label: 'Create Requisition', icon: <FileTextOutlined />, color: '#10B981', bg: '#ECFDF5', to: '/hr/requisitions' },
                  { label: 'Upload Resume', icon: <UploadOutlined />, color: '#2563EB', bg: '#EFF6FF', to: '/hr/applications' },
                  { label: 'Create Internship', icon: <ReadOutlined />, color: '#EC4899', bg: '#FDF2F8', to: '/hr/internships' }
                ].map((act, i) => (
                  <Grid size={{ xs: 6 }} key={i}>
                    <Box
                      onClick={() => navigate(act.to)}
                      sx={{
                        p: 1.5,
                        borderRadius: '12px',
                        border: '1px solid #F3F4F6',
                        bgcolor: 'background.default',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.15s ease',
                        '&:hover': { bgcolor: act.bg, transform: 'translateY(-2px)' }
                      }}
                    >
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: '10px',
                          bgcolor: act.bg,
                          color: act.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          mx: 'auto',
                          mb: 1,
                          fontSize: 16
                        }}
                      >
                        {act.icon}
                      </Box>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 12, display: 'block' }}>
                        {act.label}
                      </Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </Card>
          </Stack>
        </Grid>
      </Grid>

      {/* Full-Screen Candidate Details Dialog */}
      <Dialog
        fullScreen
        open={Boolean(selectedCandidateApp)}
        onClose={() => setSelectedCandidateApp(null)}
        PaperProps={{ sx: { bgcolor: 'background.default' } }}
      >
        {selectedCandidateApp && (
          <>
            <DialogTitle
              sx={{
                bgcolor: 'background.paper',
                borderBottom: '1px solid', borderColor: 'divider',
                px: { xs: 2.5, md: 4 },
                py: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar src={selectedCandidateApp.avatar} sx={{ width: 48, height: 48 }} />
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: 'text.primary' }}>
                    {selectedCandidateApp.name}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {selectedCandidateApp.role} ({selectedCandidateApp.code}) • {selectedCandidateApp.email}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Button
                  variant="outlined"
                  onClick={() => {
                    setSelectedCandidateApp(null);
                    navigate('/hr/applications');
                  }}
                  sx={{ textTransform: 'none', borderRadius: '8px', borderColor: 'divider', color: 'text.primary', fontWeight: 600 }}
                >
                  Open Applications Page
                </Button>
                <IconButton onClick={() => setSelectedCandidateApp(null)} sx={{ color: 'text.secondary' }}>
                  <CloseOutlined />
                </IconButton>
              </Stack>
            </DialogTitle>

            <DialogContent sx={{ p: { xs: 2.5, md: 4 } }}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 5 }}>
                  <Card sx={{ p: 3, borderRadius: '16px', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary', mb: 2 }}>
                      Candidate &amp; Application Details
                    </Typography>
                    <Stack spacing={1.8}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Stage</Typography>
                        <Select
                          size="small"
                          value={selectedCandidateApp.stage}
                          onChange={(e) => handleStageChange(e.target.value)}
                          sx={{ minWidth: 140, height: 32, fontSize: 13, fontWeight: 600 }}
                        >
                          {['Applied', 'Screening', 'Shortlisted', 'Interview', 'Selected', 'Offered', 'Hired'].map((st) => (
                            <MenuItem key={st} value={st}>
                              {st}
                            </MenuItem>
                          ))}
                        </Select>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Match Score</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: '#10B981' }}>{selectedCandidateApp.score}%</Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Applied On</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{selectedCandidateApp.date}</Typography>
                      </Stack>
                      <Divider />
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Email</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{selectedCandidateApp.email}</Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Phone</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{selectedCandidateApp.phone}</Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Location</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{selectedCandidateApp.location}</Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Experience</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{selectedCandidateApp.experience}</Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>Source</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{selectedCandidateApp.source}</Typography>
                      </Stack>
                      <Divider />
                      <Box>
                        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>Skills</Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                          {selectedCandidateApp.skills.length === 0 ? (
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>No skills listed</Typography>
                          ) : (
                            selectedCandidateApp.skills.map((sk) => (
                              <Chip key={sk} label={sk} size="small" sx={{ bgcolor: 'action.hover', fontWeight: 600 }} />
                            ))
                          )}
                        </Box>
                      </Box>
                      {selectedCandidateApp.notes && (
                        <Box>
                          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 0.5 }}>Notes</Typography>
                          <Typography variant="body2" sx={{ color: 'text.primary' }}>{selectedCandidateApp.notes}</Typography>
                        </Box>
                      )}
                    </Stack>
                  </Card>
                </Grid>

                <Grid size={{ xs: 12, md: 7 }}>
                  <Card sx={{ p: 3, borderRadius: '16px', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', height: '100%', minHeight: 540, display: 'flex', flexDirection: 'column' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        Resume Preview
                      </Typography>
                      {selectedCandidateApp.resumeUrl && (
                        <Button
                          size="small"
                          variant="contained"
                          component="a"
                          href={selectedCandidateApp.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          sx={{ bgcolor: '#530EF0', textTransform: 'none', borderRadius: '8px' }}
                        >
                          Open in New Tab
                        </Button>
                      )}
                    </Stack>
                    {selectedCandidateApp.resumeUrl ? (
                      <Box
                        component="iframe"
                        src={selectedCandidateApp.resumeUrl}
                        title={`${selectedCandidateApp.name} Resume`}
                        sx={{ flex: 1, width: '100%', minHeight: 480, border: '1px solid', borderColor: 'divider', borderRadius: '10px' }}
                      />
                    ) : (
                      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', borderRadius: '10px', border: '1px dashed #D1D5DB', p: 4 }}>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          No resume uploaded for this candidate yet.
                        </Typography>
                      </Box>
                    )}
                  </Card>
                </Grid>
              </Grid>
            </DialogContent>
          </>
        )}
      </Dialog>
    </Box>
  );
}

