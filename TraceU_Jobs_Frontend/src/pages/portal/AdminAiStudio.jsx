import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCandidates, updateCandidate } from 'api/adminCandidates';
import { getJobs } from 'api/adminJobs';

// material-ui
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Card from '@mui/material/Card';
import Avatar from '@mui/material/Avatar';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';

// icons
import ThunderboltOutlined from '@ant-design/icons/ThunderboltOutlined';
import FileTextOutlined from '@ant-design/icons/FileTextOutlined';
import EditOutlined from '@ant-design/icons/EditOutlined';
import TeamOutlined from '@ant-design/icons/TeamOutlined';
import AimOutlined from '@ant-design/icons/AimOutlined';
import CopyOutlined from '@ant-design/icons/CopyOutlined';
import RightOutlined from '@ant-design/icons/RightOutlined';
import CloudUploadOutlined from '@ant-design/icons/CloudUploadOutlined';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import FileWordOutlined from '@ant-design/icons/FileWordOutlined';
import FileImageOutlined from '@ant-design/icons/FileImageOutlined';
import CheckCircleFilled from '@ant-design/icons/CheckCircleFilled';
import CheckCircleOutlined from '@ant-design/icons/CheckCircleOutlined';
import InfoCircleFilled from '@ant-design/icons/InfoCircleFilled';
import WarningFilled from '@ant-design/icons/WarningFilled';
import CloseCircleFilled from '@ant-design/icons/CloseCircleFilled';
import DownloadOutlined from '@ant-design/icons/DownloadOutlined';
import ZoomInOutlined from '@ant-design/icons/ZoomInOutlined';
import ZoomOutOutlined from '@ant-design/icons/ZoomOutOutlined';
import PlusOutlined from '@ant-design/icons/PlusOutlined';

// avatar assets
import avatar1 from 'assets/images/users/avatar-1.png';
import avatar3 from 'assets/images/users/avatar-3.png';
import avatar4 from 'assets/images/users/avatar-4.png';
import avatar5 from 'assets/images/users/avatar-5.png';

export default function AdminAiStudio() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // Active top tab
  const [activeTab, setActiveTab] = useState(0); // 0: Resume OCR, 1: AI Suggestions, 2: Candidate Matching, 3: Job Description, 4: Smart Search
  const [zoomLevel, setZoomLevel] = useState(100);
  const [candidatesList, setCandidatesList] = useState([]);
  const [jobsList, setJobsList] = useState([]);
  const [selectedCandidateId, setSelectedCandidateId] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  // Extracted info editable fields (hydrated from selected real candidate)
  const [extractedInfo, setExtractedInfo] = useState({
    name: '',
    email: '',
    phone: '',
    location: '',
    role: '',
    exp: '',
    skills: []
  });

  const syncFromCandidate = (cand) => {
    if (!cand) {
      setExtractedInfo({ name: '', email: '', phone: '', location: '', role: '', exp: '', skills: [] });
      return;
    }
    const rawSkills = Array.isArray(cand.skills)
      ? cand.skills
      : typeof cand.skills === 'string'
        ? cand.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    setExtractedInfo({
      name: cand.name || '',
      email: cand.email || '',
      phone: cand.phone || '',
      location: cand.location || '',
      role: cand.role || cand.current_role || '',
      exp: cand.experience || '',
      skills: rawSkills
    });
  };

  useEffect(() => {
    let active = true;
    Promise.all([getCandidates().catch(() => ({ data: [] })), getJobs().catch(() => ({ data: [] }))]).then(([cRes, jRes]) => {
      if (!active) return;
      const cList = Array.isArray(cRes?.data) ? cRes.data : Array.isArray(cRes) ? cRes : [];
      const jList = Array.isArray(jRes?.data) ? jRes.data : Array.isArray(jRes) ? jRes : [];
      setCandidatesList(cList);
      setJobsList(jList);
      if (cList.length > 0) {
        setSelectedCandidateId(cList[0].id);
        syncFromCandidate(cList[0]);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedCandidate = candidatesList.find((c) => c.id === selectedCandidateId) || null;
  const selectedUpload = selectedCandidate
    ? `${(selectedCandidate.name || 'Candidate').replace(/\s+/g, '_')}_Resume.pdf`
    : 'No Resume Selected';

  const uploads = candidatesList.map((c) => ({
    id: c.id,
    name: `${(c.name || 'Candidate').replace(/\s+/g, '_')}_Resume.pdf`,
    size: c.resume_url ? 'PDF' : 'Profile',
    status: 'Parsed',
    time: c.created_at ? new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Saved',
    type: 'pdf',
    candidate: c
  }));

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setSnackbar({
        open: true,
        message: `Selected "${file.name}". Add or edit candidate details on the right panel to save.`,
        severity: 'info'
      });
    }, 400);
    e.target.value = '';
  };

  const handleSaveExtractedInfo = async () => {
    if (!selectedCandidate) {
      setOpenEditDialog(false);
      return;
    }
    setSavingEdit(true);
    try {
      await updateCandidate(selectedCandidate.id, {
        name: extractedInfo.name,
        email: extractedInfo.email,
        phone: extractedInfo.phone,
        location: extractedInfo.location,
        role: extractedInfo.role,
        experience: extractedInfo.exp
      });
      setCandidatesList((prev) =>
        prev.map((c) =>
          c.id === selectedCandidate.id
            ? {
                ...c,
                name: extractedInfo.name,
                email: extractedInfo.email,
                phone: extractedInfo.phone,
                location: extractedInfo.location,
                role: extractedInfo.role,
                experience: extractedInfo.exp
              }
            : c
        )
      );
      setOpenEditDialog(false);
      setSnackbar({ open: true, message: 'Candidate information updated in database!', severity: 'success' });
    } catch (err) {
      setSnackbar({ open: true, message: err.message || 'Failed to update candidate', severity: 'error' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDownloadReport = () => {
    if (!selectedCandidate) {
      setSnackbar({ open: true, message: 'No candidate selected to export', severity: 'warning' });
      return;
    }
    const blob = new Blob([JSON.stringify(extractedInfo, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(extractedInfo.name || 'candidate').replace(/\s+/g, '_')}_parsed.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSnackbar({ open: true, message: `Downloaded parsed profile for ${extractedInfo.name}`, severity: 'success' });
  };

  const similarCandidates = candidatesList
    .filter((c) => c.id !== selectedCandidateId)
    .slice(0, 3)
    .map((c, idx) => ({
      id: c.id,
      name: c.name || 'Candidate',
      role: c.role || c.current_role || 'Applicant',
      exp: c.experience || '—',
      loc: c.location || '—',
      avatar: [avatar1, avatar3, avatar4, avatar5][idx % 4]
    }));

  const primaryJob = jobsList[0] || null;

  return (
    <Box sx={{ width: '100%', minHeight: '100%', pb: 5 }}>
      {/* Page Header */}
      <Box sx={{ mb: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.8,
              bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : 'rgba(83, 14, 240, 0.08)'),
              color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'),
              px: 1.2,
              py: 0.4,
              borderRadius: '8px',
              fontSize: 13,
              fontWeight: 600
            }}
          >
            <ThunderboltOutlined style={{ fontSize: 14 }} />
            AI Studio
          </Box>
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'flex-start', md: 'center' }}
          justifyContent="space-between"
          spacing={2}
        >
          <Box>
            <Typography
              variant="h1"
              sx={{
                fontWeight: 700, fontSize: { xs: 22, sm: 24 }, color: 'text.primary', letterSpacing: '-0.3px',
                
                mb: 0.5
              }}
            >
              AI Recruitment Studio
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: 14, fontWeight: 400, lineHeight: 1.5, mt: 0.5 }}>
              Your AI assistant for faster, smarter and more accurate hiring.
            </Typography>
          </Box>
        </Stack>
      </Box>

      {/* 5 Top Feature Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {[
          {
            title: 'Resume & Document OCR',
            desc: 'Extract information from resumes, certificates and more.',
            icon: <FileTextOutlined style={{ fontSize: 20 }} />,
            color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'),
            bg: 'rgba(83, 14, 240, 0.08)'
          },
          {
            title: 'Job Description Generator',
            desc: 'Create compelling, role-specific job descriptions with AI.',
            icon: <EditOutlined style={{ fontSize: 20 }} />,
            color: '#7C3AED',
            bg: 'rgba(124, 58, 237, 0.08)'
          },
          {
            title: 'Candidate Matching',
            desc: 'Find the best candidates for your job requirements.',
            icon: <TeamOutlined style={{ fontSize: 20 }} />,
            color: '#2563EB',
            bg: 'rgba(37, 99, 235, 0.08)'
          },
          {
            title: 'Skill Gap Analysis',
            desc: 'Identify missing skills and suggest training or alternative candidates.',
            icon: <AimOutlined style={{ fontSize: 20 }} />,
            color: '#059669',
            bg: 'rgba(5, 150, 105, 0.08)'
          },
          {
            title: 'Duplicate Detection',
            desc: 'Find and merge duplicate candidate profiles.',
            icon: <CopyOutlined style={{ fontSize: 20 }} />,
            color: '#DC2626',
            bg: 'rgba(220, 38, 38, 0.08)'
          }
        ].map((feat, index) => (
          <Grid size={{ xs: 12, sm: 6, md: 2.4 }} key={index}>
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
                cursor: 'pointer',
                '&:hover': {
                  transform: 'translateY(-2px)',
                  boxShadow: '0 8px 24px rgba(105, 41, 226, 0.08)',
                  borderColor: '#ebd9ff'
                }
              }}
            >
              <Box>
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: '10px',
                    bgcolor: feat.bg,
                    color: feat.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    mb: 1.5
                  }}
                >
                  {feat.icon}
                </Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5, mb: 0.5 }}>
                  {feat.title}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5, lineHeight: 1.4, display: 'block' }}>
                  {feat.desc}
                </Typography>
              </Box>
              <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
                <RightOutlined style={{ fontSize: 12, color: feat.color }} />
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Middle Workspace Tabs */}
      <Card
        sx={{
          borderRadius: '16px',
          border: '1px solid #F3F4F6',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          bgcolor: 'background.paper',
          mb: 3
        }}
      >
        <Tabs
          value={activeTab}
          onChange={(e, v) => setActiveTab(v)}
          sx={{
            px: 2,
            borderBottom: '1px solid #F3F4F6',
            '& .MuiTabs-indicator': { bgcolor: '#530EF0', height: 3 },
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 600,
              fontSize: 13.5,
              color: 'text.secondary',
              minHeight: 48,
              '&.Mui-selected': { color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0') }
            }
          }}
        >
          <Tab label="Resume OCR" />
          <Tab label="AI Suggestions" />
          <Tab label="Candidate Matching" />
          <Tab label="Job Description" />
          <Tab label="Smart Search" />
        </Tabs>
      </Card>

      {/* 3-Panel Main Workspace */}
      <Grid container spacing={2.5} alignItems="flex-start">
        {/* Left Panel: Upload Zone & Recent Uploads (width: 3.2/12) */}
        <Grid size={{ xs: 12, lg: 3.2 }}>
          <Stack spacing={2.5}>
            {/* Drag & Drop Upload Zone */}
            <Card
              sx={{
                p: 3,
                borderRadius: '16px',
                border: '2px dashed #D8B4FE',
                bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'rgba(139, 92, 246, 0.18)' : '#FAF5FF'),
                textAlign: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
              }}
            >
              <Box
                sx={{
                  width: 52,
                  height: 52,
                  borderRadius: '50%',
                  bgcolor: 'background.paper',
                  color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 12px',
                  boxShadow: '0 2px 8px rgba(83, 14, 240, 0.15)'
                }}
              >
                <CloudUploadOutlined style={{ fontSize: 26 }} />
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5, mb: 0.5 }}>
                Drag & drop resumes or documents here
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12, display: 'block', mb: 1 }}>
                or click to upload
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block', mb: 2 }}>
                Supported formats: PDF, DOC, DOCX, JPG, PNG (Max 10 MB)
              </Typography>

              <Button
                variant="contained"
                onClick={handleUploadClick}
                disabled={isProcessing}
                startIcon={isProcessing ? <CircularProgress size={16} sx={{ color: '#FFF' }} /> : null}
                sx={{
                  bgcolor: '#530EF0',
                  color: '#FFF',
                  fontWeight: 600,
                  fontSize: 13,
                  textTransform: 'none',
                  borderRadius: '8px',
                  px: 2.5,
                  py: 0.8,
                  boxShadow: '0 4px 12px rgba(83, 14, 240, 0.25)',
                  '&:hover': { bgcolor: '#430bc2' }
                }}
              >
                {isProcessing ? 'Processing OCR...' : 'Upload Files'}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                style={{ display: 'none' }}
                onChange={handleFileSelected}
              />
            </Card>

            {/* Recent Uploads List */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: '16px',
                border: '1px solid #F3F4F6',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                bgcolor: 'background.paper'
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                  Candidate Resumes
                </Typography>
                <Typography
                  variant="caption"
                  onClick={() => navigate(window.location.pathname.startsWith('/hr') ? '/hr/applications' : '/admin/candidates')}
                  sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, cursor: 'pointer' }}
                >
                  View all →
                </Typography>
              </Stack>

              <Stack spacing={1.5}>
                {uploads.length === 0 ? (
                  <Typography variant="caption" sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>
                    No candidates found in database yet.
                  </Typography>
                ) : (
                  uploads.map((up) => {
                    const isSelected = selectedCandidateId === up.id;
                    return (
                      <Box
                        key={up.id}
                        onClick={() => {
                          setSelectedCandidateId(up.id);
                          syncFromCandidate(up.candidate);
                        }}
                        sx={{
                          p: 1.2,
                          borderRadius: '10px',
                          border: isSelected ? '1px solid #C084FC' : '1px solid #F3F4F6',
                          bgcolor: isSelected ? 'rgba(83, 14, 240, 0.04)' : '#FFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          '&:hover': { bgcolor: 'rgba(83, 14, 240, 0.06)' }
                        }}
                      >
                        <Stack direction="row" spacing={1.2} alignItems="center" sx={{ maxWidth: '82%' }}>
                          {up.type === 'pdf' && <FilePdfOutlined style={{ fontSize: 24, color: '#EF4444' }} />}
                          {up.type === 'doc' && <FileWordOutlined style={{ fontSize: 24, color: '#2563EB' }} />}
                          {up.type === 'img' && <FileImageOutlined style={{ fontSize: 24, color: '#F59E0B' }} />}
                          <Box sx={{ overflow: 'hidden' }}>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 600, color: 'text.primary', fontSize: 12.5 }}
                              noWrap
                            >
                              {up.name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block' }}>
                              {up.size} • {up.status} • {up.time}
                            </Typography>
                          </Box>
                        </Stack>

                        {up.status === 'Parsed' && <CheckCircleFilled style={{ color: '#10B981', fontSize: 16 }} />}
                        {up.status === 'Processing' && <CircularProgress size={16} sx={{ color: '#3B82F6' }} />}
                        {up.status === 'Failed' && <CloseCircleFilled style={{ color: '#EF4444', fontSize: 16 }} />}
                      </Box>
                    );
                  })
                )}
              </Stack>
            </Card>
          </Stack>
        </Grid>

        {/* Center Panel: Parsed Document Viewer + Extracted Info (width: 5.6/12) */}
        <Grid size={{ xs: 12, lg: 5.6 }}>
          <Card
            sx={{
              borderRadius: '16px',
              border: '1px solid #F3F4F6',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
              bgcolor: 'background.paper',
              overflow: 'hidden'
            }}
          >
            {/* Viewer Control Bar */}
            <Box
              sx={{
                p: 1.5,
                px: 2,
                bgcolor: '#1E293B',
                color: '#FFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: 13 }}>
                {selectedUpload}
              </Typography>

              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 12 }}>
                  1 / 2
                </Typography>
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <IconButton
                    size="small"
                    sx={{ color: '#FFF' }}
                    onClick={() => setZoomLevel((z) => Math.max(70, z - 10))}
                  >
                    <ZoomOutOutlined style={{ fontSize: 13 }} />
                  </IconButton>
                  <Typography variant="caption" sx={{ color: '#CBD5E1', fontSize: 12 }}>
                    {zoomLevel}%
                  </Typography>
                  <IconButton
                    size="small"
                    sx={{ color: '#FFF' }}
                    onClick={() => setZoomLevel((z) => Math.min(150, z + 10))}
                  >
                    <ZoomInOutlined style={{ fontSize: 13 }} />
                  </IconButton>
                </Stack>
                <IconButton
                  size="small"
                  sx={{ color: '#FFF' }}
                  onClick={handleDownloadReport}
                >
                  <DownloadOutlined style={{ fontSize: 14 }} />
                </IconButton>
              </Stack>
            </Box>

            {/* Split View: Rendered Resume on Left, Extracted Fields on Right */}
            <Grid container>
              {/* Document Sheet */}
              <Grid size={{ xs: 12, md: 6.5 }}
                sx={{
                  p: 2.5,
                  bgcolor: 'background.default',
                  borderRight: { md: '1px solid #F3F4F6' },
                  maxHeight: 620,
                  overflowY: 'auto'
                }}
              >
                <Box
                  sx={{
                    bgcolor: 'background.paper',
                    p: 2.5,
                    borderRadius: '8px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                    border: '1px solid', borderColor: 'divider'
                  }}
                >
                  {/* Candidate Header */}
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                    <Avatar src={avatar1} sx={{ width: 44, height: 44 }} />
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 14 }}>
                        {extractedInfo.name || 'No Candidate Selected'}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: 12 }}>
                        {extractedInfo.role || '—'}
                      </Typography>
                    </Box>
                  </Stack>

                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11, display: 'block', mb: 1.5 }}>
                    {extractedInfo.email || '—'} {extractedInfo.phone ? `• ${extractedInfo.phone}` : ''}
                    <br />
                    {extractedInfo.location || '—'}
                  </Typography>

                  {/* Summary */}
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Profile Overview
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: 11.5, lineHeight: 1.5, my: 0.8 }}>
                    {selectedCandidate
                      ? `${extractedInfo.name} (${extractedInfo.role || 'Candidate'}) with ${extractedInfo.exp || 'relevant'} experience, located in ${extractedInfo.location || 'N/A'}.`
                      : 'Select a candidate from the list to view their parsed resume details.'}
                  </Typography>

                  {/* Experience */}
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', mt: 1.5 }}>
                    Experience
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 12, mt: 0.5 }}>
                    {extractedInfo.role || '—'} • {extractedInfo.exp || '—'}
                  </Typography>

                  {/* Skills */}
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', mt: 1.5 }}>
                    Skills
                  </Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                    {extractedInfo.skills.length === 0 ? (
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>No skills listed</Typography>
                    ) : (
                      extractedInfo.skills.map((s) => (
                        <Chip
                          key={s}
                          label={s}
                          size="small"
                          sx={{ fontSize: 11, height: 20, bgcolor: 'action.hover', color: 'text.primary' }}
                        />
                      ))
                    )}
                  </Box>
                </Box>
              </Grid>

              {/* Extracted Information Panel */}
              <Grid size={{ xs: 12, md: 5.5 }} sx={{ p: 2.5, maxHeight: 620, overflowY: 'auto' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 13.5 }}>
                    Extracted Information
                  </Typography>
                  <Button
                    size="small"
                    onClick={() => setOpenEditDialog(true)}
                    sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, fontSize: 11.5, textTransform: 'none', p: 0 }}
                  >
                    Edit
                  </Button>
                </Stack>

                <Stack spacing={1.2}>
                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                      Full Name
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 12.5 }}>
                      {extractedInfo.name}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                      Email
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 500, color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontSize: 12.5 }}>
                      {extractedInfo.email}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                      Phone
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.primary', fontSize: 12.5 }}>
                      {extractedInfo.phone}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                      Location
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.primary', fontSize: 12.5 }}>
                      {extractedInfo.location}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                      Current Role
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 12.5 }}>
                      {extractedInfo.role}
                    </Typography>
                  </Box>

                  <Box>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                      Total Experience
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.primary', fontSize: 12.5 }}>
                      {extractedInfo.exp}
                    </Typography>
                  </Box>

                  {/* Key Skills */}
                  <Box sx={{ pt: 1, borderTop: '1px solid #F3F4F6' }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        Key Skills ({extractedInfo.skills.length} found)
                      </Typography>
                    </Stack>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.8 }}>
                      {extractedInfo.skills.length === 0 ? (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          No skills recorded
                        </Typography>
                      ) : (
                        extractedInfo.skills.map((sk) => (
                          <Chip
                            key={sk}
                            label={sk}
                            size="small"
                            sx={{
                              bgcolor: 'rgba(83, 14, 240, 0.06)',
                              color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'),
                              fontWeight: 600,
                              fontSize: 11,
                              height: 22,
                              borderRadius: '4px'
                            }}
                          />
                        ))
                      )}
                    </Box>
                  </Box>
                </Stack>
              </Grid>
            </Grid>
          </Card>
        </Grid>

        {/* Right Panel: AI Insights & Job Match Analysis (width: 3.2/12) */}
        <Grid size={{ xs: 12, lg: 3.2 }}>
          <Stack spacing={2.5}>
            {/* AI Insights & Suggestions */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: '16px',
                border: '1px solid #F3F4F6',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                bgcolor: 'background.paper'
              }}
            >
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <ThunderboltOutlined style={{ color: '#530EF0', fontSize: 16 }} />
                <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                  AI Insights & Suggestions
                </Typography>
              </Stack>

              <Stack spacing={1.2}>
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <CheckCircleFilled style={{ color: '#10B981', fontSize: 14, marginTop: 3 }} />
                  <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 12, lineHeight: 1.4 }}>
                    Good match for Software Engineer roles
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <InfoCircleFilled style={{ color: '#3B82F6', fontSize: 14, marginTop: 3 }} />
                  <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 12, lineHeight: 1.4 }}>
                    2 relevant projects found in resume
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <InfoCircleFilled style={{ color: '#3B82F6', fontSize: 14, marginTop: 3 }} />
                  <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 12, lineHeight: 1.4 }}>
                    Consider adding more details about cloud experience (AWS, Azure)
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <WarningFilled style={{ color: '#F59E0B', fontSize: 14, marginTop: 3 }} />
                  <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 12, lineHeight: 1.4 }}>
                    Missing salary expectation
                  </Typography>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <InfoCircleFilled style={{ color: '#3B82F6', fontSize: 14, marginTop: 3 }} />
                  <Typography variant="caption" sx={{ color: 'text.primary', fontSize: 12, lineHeight: 1.4 }}>
                    Resume is well structured and clear
                  </Typography>
                </Stack>
              </Stack>
            </Card>

            {/* Job Match Analysis */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: '16px',
                border: '1px solid #F3F4F6',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                bgcolor: 'background.paper'
              }}
            >
              <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16, mb: 1.5 }}>
                Job Match Analysis
              </Typography>

              {/* Match Gauge */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2 }}>
                <Box sx={{ position: 'relative', width: 90, height: 90 }}>
                  <svg viewBox="0 0 100 100" width="90" height="90">
                    <circle cx="50" cy="50" r="40" fill="transparent" stroke="#F3F4F6" strokeWidth="10" />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      stroke="#10B981"
                      strokeWidth="10"
                      strokeDasharray="251.2"
                      strokeDashoffset="20"
                      strokeLinecap="round"
                      transform="rotate(-90 50 50)"
                    />
                  </svg>
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary', fontSize: 14 }}>
                      92%
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem' }}>
                      Match
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {/* Progress Bars */}
              <Stack spacing={1.2}>
                <Box>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.3 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                      Skills Match
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 11.5 }}>
                      95%
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={95}
                    sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { bgcolor: '#10B981' } }}
                  />
                </Box>

                <Box>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.3 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                      Experience
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 11.5 }}>
                      88%
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={88}
                    sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { bgcolor: '#0D9488' } }}
                  />
                </Box>

                <Box>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.3 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                      Education
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 11.5 }}>
                      90%
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={90}
                    sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { bgcolor: '#3B82F6' } }}
                  />
                </Box>

                <Box>
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.3 }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11.5 }}>
                      Other Factors
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 11.5 }}>
                      85%
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={85}
                    sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', '& .MuiLinearProgress-bar': { bgcolor: '#F97316' } }}
                  />
                </Box>
              </Stack>

              {/* Matched Skills */}
              <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid #F3F4F6' }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 11.5, display: 'block', mb: 0.8 }}>
                  Matched Skills (8/10)
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {['React', 'Node.js', 'JavaScript', 'TypeScript', 'HTML', 'CSS', 'REST APIs', 'Git'].map((s) => (
                    <Chip
                      key={s}
                      label={s}
                      size="small"
                      icon={<CheckCircleFilled style={{ color: '#10B981', fontSize: 11 }} />}
                      sx={{ fontSize: 11, height: 20, bgcolor: 'rgba(16, 185, 129, 0.08)', color: '#065F46' }}
                    />
                  ))}
                </Box>
              </Box>

              {/* Missing / Partial Skills */}
              <Box sx={{ mt: 1.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', fontSize: 11.5, display: 'block', mb: 0.8 }}>
                  Missing / Partial Skills (2)
                </Typography>
                <Stack direction="row" spacing={0.8}>
                  <Chip
                    label="AWS (Missing)"
                    size="small"
                    sx={{ fontSize: 11, height: 20, bgcolor: 'rgba(239, 68, 68, 0.1)', color: '#EF4444', fontWeight: 600 }}
                  />
                  <Chip
                    label="Docker (Partial)"
                    size="small"
                    sx={{ fontSize: 11, height: 20, bgcolor: 'rgba(245, 158, 11, 0.1)', color: '#F59E0B', fontWeight: 600 }}
                  />
                </Stack>
              </Box>
            </Card>

            {/* Similar Candidates List */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: '16px',
                border: '1px solid #F3F4F6',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                bgcolor: 'background.paper'
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="h3" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 16 }}>
                  Similar Candidates
                </Typography>
                <Typography
                  variant="caption"
                  onClick={() => navigate(window.location.pathname.startsWith('/hr') ? '/hr/applications' : '/admin/candidates')}
                  sx={{ color: (theme) => (theme.palette.mode === 'dark' ? '#C4B5FD' : '#530EF0'), fontWeight: 600, cursor: 'pointer' }}
                >
                  View all →
                </Typography>
              </Stack>

              <Stack spacing={1.5}>
                {similarCandidates.length === 0 ? (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    No other candidates in database.
                  </Typography>
                ) : (
                  similarCandidates.map((cand) => (
                    <Stack key={cand.id} direction="row" justifyContent="space-between" alignItems="center">
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Avatar src={cand.avatar} sx={{ width: 32, height: 32 }} />
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: 12.5 }}>
                            {cand.name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 11 }}>
                            {cand.role} • {cand.exp} • {cand.loc}
                          </Typography>
                        </Box>
                      </Stack>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          const found = candidatesList.find((c) => c.id === cand.id);
                          if (found) {
                            setSelectedCandidateId(found.id);
                            syncFromCandidate(found);
                          } else {
                            navigate(window.location.pathname.startsWith('/hr') ? '/hr/applications' : '/admin/candidates');
                          }
                        }}
                        sx={{
                          fontSize: 11,
                          py: 0.2,
                          px: 1,
                          borderRadius: '6px',
                          borderColor: 'divider',
                          color: 'text.primary',
                          textTransform: 'none'
                        }}
                      >
                        View
                      </Button>
                    </Stack>
                  ))
                )}
              </Stack>
            </Card>
          </Stack>
        </Grid>
      </Grid>

      {/* Edit Extracted Info Dialog */}
      <Dialog open={openEditDialog} onClose={() => setOpenEditDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Edit Extracted Information</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              fullWidth
              size="small"
              label="Full Name"
              value={extractedInfo.name}
              onChange={(e) => setExtractedInfo({ ...extractedInfo, name: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              label="Email"
              value={extractedInfo.email}
              onChange={(e) => setExtractedInfo({ ...extractedInfo, email: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              label="Phone"
              value={extractedInfo.phone}
              onChange={(e) => setExtractedInfo({ ...extractedInfo, phone: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              label="Location"
              value={extractedInfo.location}
              onChange={(e) => setExtractedInfo({ ...extractedInfo, location: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              label="Current Role"
              value={extractedInfo.role}
              onChange={(e) => setExtractedInfo({ ...extractedInfo, role: e.target.value })}
            />
            <TextField
              fullWidth
              size="small"
              label="Total Experience"
              value={extractedInfo.exp}
              onChange={(e) => setExtractedInfo({ ...extractedInfo, exp: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setOpenEditDialog(false)} sx={{ textTransform: 'none', color: 'text.secondary' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={savingEdit}
            onClick={handleSaveExtractedInfo}
            sx={{ bgcolor: '#530EF0', textTransform: 'none', fontWeight: 600 }}
          >
            {savingEdit ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

