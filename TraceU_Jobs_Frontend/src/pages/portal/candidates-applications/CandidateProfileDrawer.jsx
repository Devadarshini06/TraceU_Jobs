import React, { useRef } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography
} from '@mui/material';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import EditOutlined from '@ant-design/icons/EditOutlined';
import MailOutlined from '@ant-design/icons/MailOutlined';
import PhoneOutlined from '@ant-design/icons/PhoneOutlined';
import EnvironmentOutlined from '@ant-design/icons/EnvironmentOutlined';
import LinkedinFilled from '@ant-design/icons/LinkedinFilled';
import GithubOutlined from '@ant-design/icons/GithubOutlined';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import DownloadOutlined from '@ant-design/icons/DownloadOutlined';
import UploadOutlined from '@ant-design/icons/UploadOutlined';
import EyeOutlined from '@ant-design/icons/EyeOutlined';
import StarOutlined from '@ant-design/icons/StarOutlined';
import StarFilled from '@ant-design/icons/StarFilled';
import PlusOutlined from '@ant-design/icons/PlusOutlined';
import WarningOutlined from '@ant-design/icons/WarningOutlined';
import RightOutlined from '@ant-design/icons/RightOutlined';
import {
  CANDIDATE_STATUS_COLORS,
  PRIMARY_PURPLE,
  STAGE_COLORS,
  formatDate,
  getCandidateStatusLabel,
  getInitials,
  getStageLabel,
  parseJSONSafe,
  parseSkillsList
} from './constants';

export default function CandidateProfileDrawer({
  open,
  onClose,
  candidate,
  applications = [],
  duplicates = [],
  onEdit,
  onUploadResume,
  onViewResume,
  onToggleTalentPool,
  onCreateApplication,
  onSelectApplication,
  onSelectCandidate,
  uploadingResume = false
}) {
  const fileInputRef = useRef(null);

  if (!candidate) return null;

  const skills = parseSkillsList(candidate.skills);
  const certifications = parseSkillsList(candidate.certifications);
  const workHistory = parseJSONSafe(candidate.work_experience_json, []);
  const statusKey = String(candidate.status || 'active').toLowerCase();
  const statusStyle = CANDIDATE_STATUS_COLORS[statusKey] || CANDIDATE_STATUS_COLORS.active;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onUploadResume) {
      onUploadResume(candidate, file);
    }
    e.target.value = '';
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 540, md: 620 },
          bgcolor: 'background.default',
          borderLeft: '1px solid',
          borderColor: 'divider'
        }
      }}
    >
      {/* Top Sticky Header */}
      <Box
        sx={{
          p: 2.5,
          bgcolor: 'background.paper',
          borderBottom: '1px solid',
          borderColor: 'divider',
          position: 'sticky',
          top: 0,
          zIndex: 10
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
            <Avatar
              src={candidate.photo_url || undefined}
              sx={{
                width: 56,
                height: 56,
                bgcolor: PRIMARY_PURPLE,
                color: '#fff',
                fontWeight: 700,
                fontSize: 20,
                flexShrink: 0
              }}
            >
              {getInitials(candidate.name)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="h5" sx={{ fontWeight: 700 }} noWrap>
                  {candidate.name}
                </Typography>
                <Chip
                  size="small"
                  label={getCandidateStatusLabel(statusKey)}
                  sx={{
                    height: 22,
                    fontSize: 11,
                    fontWeight: 600,
                    bgcolor: (t) => (t.palette.mode === 'dark' ? statusStyle.darkBg : statusStyle.bg),
                    color: (t) => (t.palette.mode === 'dark' ? statusStyle.darkColor : statusStyle.color),
                    border: '1px solid',
                    borderColor: (t) => (t.palette.mode === 'dark' ? 'transparent' : statusStyle.border)
                  }}
                />
                {candidate.in_talent_pool && (
                  <Chip
                    size="small"
                    icon={<StarFilled style={{ fontSize: 11, color: '#D97706' }} />}
                    label="Talent Pool"
                    sx={{ height: 22, fontSize: 11, fontWeight: 600, bgcolor: 'rgba(245, 158, 11, 0.12)', color: '#B45309' }}
                  />
                )}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {candidate.current_role || 'Candidate'} {candidate.department ? `• ${candidate.department}` : ''}
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={onClose} size="small" aria-label="Close profile">
            <CloseOutlined />
          </IconButton>
        </Stack>

        {/* Action Buttons */}
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="contained"
            startIcon={<EditOutlined />}
            onClick={() => onEdit(candidate)}
            sx={{ bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' }, textTransform: 'none', borderRadius: '8px' }}
          >
            Edit Profile
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<PlusOutlined />}
            onClick={() => onCreateApplication(candidate)}
            sx={{ borderColor: PRIMARY_PURPLE, color: PRIMARY_PURPLE, textTransform: 'none', borderRadius: '8px' }}
          >
            Apply to Job
          </Button>
          <Button
            size="small"
            variant="outlined"
            color={candidate.in_talent_pool ? 'warning' : 'inherit'}
            startIcon={candidate.in_talent_pool ? <StarFilled /> : <StarOutlined />}
            onClick={() => onToggleTalentPool(candidate)}
            sx={{ textTransform: 'none', borderRadius: '8px' }}
          >
            {candidate.in_talent_pool ? 'In Talent Pool' : 'Add to Talent Pool'}
          </Button>
        </Stack>
      </Box>

      {/* Body */}
      <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Duplicate Alert */}
        {duplicates.length > 0 && (
          <Alert
            severity="warning"
            icon={<WarningOutlined />}
            sx={{ borderRadius: '10px', alignItems: 'flex-start' }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Potential Duplicate Profile{duplicates.length > 1 ? 's' : ''} Detected ({duplicates.length})
            </Typography>
            <Stack spacing={0.75}>
              {duplicates.map((dup) => (
                <Stack key={dup.id} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <Typography variant="caption">
                    <strong>{dup.name}</strong> ({dup.email}) — {dup.matchReason}
                  </Typography>
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => onSelectCandidate && onSelectCandidate(dup)}
                    sx={{ p: 0, minWidth: 'auto', fontSize: 11, textTransform: 'none', fontWeight: 700 }}
                  >
                    View Profile
                  </Button>
                </Stack>
              ))}
            </Stack>
          </Alert>
        )}

        {/* Personal & Contact Info */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
            Personal & Contact Information
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <MailOutlined style={{ color: '#64748B', fontSize: 14 }} />
              <Typography variant="body2" noWrap>{candidate.email || '—'}</Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <PhoneOutlined style={{ color: '#64748B', fontSize: 14 }} />
              <Typography variant="body2">{candidate.phone || '—'}</Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <EnvironmentOutlined style={{ color: '#64748B', fontSize: 14 }} />
              <Typography variant="body2">{candidate.location || '—'}</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Experience: <strong>{candidate.experience || '—'}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Availability: <strong>{candidate.availability || 'Active'}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Notice Period: <strong>{candidate.notice_period || '—'}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Expected Salary: <strong>{candidate.salary || '—'}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Source: <strong>{candidate.source || 'Direct'}</strong>
            </Typography>
          </Box>
          {(candidate.linkedin_url || candidate.github_url) && (
            <Stack direction="row" spacing={1.5} sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
              {candidate.linkedin_url && (
                <Button
                  size="small"
                  variant="text"
                  startIcon={<LinkedinFilled style={{ color: '#0A66C2' }} />}
                  href={candidate.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textTransform: 'none', fontSize: 12 }}
                >
                  LinkedIn Profile
                </Button>
              )}
              {candidate.github_url && (
                <Button
                  size="small"
                  variant="text"
                  startIcon={<GithubOutlined />}
                  href={candidate.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textTransform: 'none', fontSize: 12 }}
                >
                  GitHub Profile
                </Button>
              )}
            </Stack>
          )}
        </Paper>

        {/* Summary / About */}
        {candidate.about && (
          <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
              Professional Summary
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line', lineHeight: 1.6 }}>
              {candidate.about}
            </Typography>
          </Paper>
        )}

        {/* Skills & Certifications */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Skills & Certifications
          </Typography>
          {skills.length > 0 ? (
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              {skills.map((skill) => (
                <Chip
                  key={skill}
                  label={skill}
                  size="small"
                  sx={{
                    bgcolor: 'rgba(83, 14, 240, 0.08)',
                    color: (t) => (t.palette.mode === 'dark' ? '#C4B5FD' : PRIMARY_PURPLE),
                    fontWeight: 500,
                    fontSize: 12
                  }}
                />
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No skills listed.
            </Typography>
          )}

          {certifications.length > 0 && (
            <>
              <Divider sx={{ my: 1.5 }} />
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                Certifications
              </Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                {certifications.map((cert) => (
                  <Chip key={cert} label={cert} size="small" variant="outlined" sx={{ fontSize: 12 }} />
                ))}
              </Stack>
            </>
          )}
        </Paper>

        {/* Education & Work Experience */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Education
          </Typography>
          {candidate.education_degree || candidate.education_school ? (
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {candidate.education_degree || 'Degree not specified'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {candidate.education_school || 'Institution not specified'}
                {candidate.education_period ? ` • ${candidate.education_period}` : ''}
              </Typography>
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No education details added.
            </Typography>
          )}

          <Divider sx={{ my: 1.5 }} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Work Experience
          </Typography>
          {Array.isArray(workHistory) && workHistory.length > 0 ? (
            <Stack spacing={1.25}>
              {workHistory.map((item, idx) => (
                <Box key={idx} sx={{ pl: 1.5, borderLeft: '2px solid', borderColor: PRIMARY_PURPLE }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {item.role || item.title || 'Role'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                    {item.company || 'Company'} {item.period ? `• ${item.period}` : ''}
                  </Typography>
                  {item.description && (
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.25, display: 'block' }}>
                      {item.description}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          ) : (
            <Box sx={{ pl: 1.5, borderLeft: '2px solid', borderColor: PRIMARY_PURPLE }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {candidate.current_role || 'Current Role'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {candidate.company || 'Company not specified'} • {candidate.experience || 'Experience not specified'}
              </Typography>
            </Box>
          )}
        </Paper>

        {/* Uploaded Documents / Resume */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Resume & Documents
            </Typography>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<UploadOutlined />}
              disabled={uploadingResume}
              onClick={() => fileInputRef.current?.click()}
              sx={{ textTransform: 'none', borderRadius: '8px', fontSize: 12 }}
            >
              {uploadingResume ? 'Uploading...' : candidate.resume_name ? 'Replace Resume' : 'Upload Resume'}
            </Button>
          </Stack>

          {candidate.resume_name || candidate.resume_url ? (
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'action.hover' }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                <FilePdfOutlined style={{ fontSize: 20, color: '#EF4444' }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                    {candidate.resume_name || `${candidate.name}_Resume.pdf`}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {candidate.resume_size || 'Uploaded document'}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={0.5}>
                <Tooltip title="Preview Resume">
                  <IconButton size="small" onClick={() => onViewResume(candidate)}>
                    <EyeOutlined />
                  </IconButton>
                </Tooltip>
                {candidate.resume_url && (
                  <Tooltip title="Download Resume">
                    <IconButton
                      size="small"
                      component="a"
                      href={candidate.resume_url}
                      download={candidate.resume_name || 'resume.pdf'}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <DownloadOutlined />
                    </IconButton>
                  </Tooltip>
                )}
              </Stack>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No resume uploaded yet.
            </Typography>
          )}
        </Paper>

        {/* Associated Job Applications */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Associated Job Applications ({applications.length})
            </Typography>
            <Button
              size="small"
              variant="text"
              startIcon={<PlusOutlined />}
              onClick={() => onCreateApplication(candidate)}
              sx={{ textTransform: 'none', fontSize: 12, color: PRIMARY_PURPLE, fontWeight: 600 }}
            >
              New Application
            </Button>
          </Stack>
          {applications.length > 0 ? (
            <Stack spacing={1}>
              {applications.map((app) => {
                const st = String(app.stage || 'applied').toLowerCase();
                const sc = STAGE_COLORS[st] || STAGE_COLORS.applied;
                return (
                  <Paper
                    key={app.id}
                    variant="outlined"
                    onClick={() => onSelectApplication(app)}
                    sx={{
                      p: 1.5,
                      borderRadius: '10px',
                      cursor: 'pointer',
                      '&:hover': { borderColor: PRIMARY_PURPLE, bgcolor: 'action.hover' }
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                          {app.job?.title || `Job #${app.job_id}`}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {app.job?.department || 'General'} • Applied {formatDate(app.applied_at)} • AI Match: {app.match_score ?? 0}%
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
                        <Chip
                          size="small"
                          label={getStageLabel(st)}
                          sx={{
                            height: 22,
                            fontSize: 11,
                            fontWeight: 600,
                            bgcolor: (t) => (t.palette.mode === 'dark' ? sc.darkBg : sc.bg),
                            color: (t) => (t.palette.mode === 'dark' ? sc.darkColor : sc.color)
                          }}
                        />
                        <RightOutlined style={{ fontSize: 12, color: '#94A3B8' }} />
                      </Stack>
                    </Stack>
                  </Paper>
                );
              })}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              This candidate has not applied to any jobs yet.
            </Typography>
          )}
        </Paper>
      </Box>
    </Drawer>
  );
}

