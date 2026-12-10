import React, { useEffect, useRef, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import CheckCircleOutlined from '@ant-design/icons/CheckCircleOutlined';
import CloseCircleOutlined from '@ant-design/icons/CloseCircleOutlined';
import CalendarOutlined from '@ant-design/icons/CalendarOutlined';
import ArrowRightOutlined from '@ant-design/icons/ArrowRightOutlined';
import StarOutlined from '@ant-design/icons/StarOutlined';
import StarFilled from '@ant-design/icons/StarFilled';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import EyeOutlined from '@ant-design/icons/EyeOutlined';
import DownloadOutlined from '@ant-design/icons/DownloadOutlined';
import UploadOutlined from '@ant-design/icons/UploadOutlined';
import MailOutlined from '@ant-design/icons/MailOutlined';
import PhoneOutlined from '@ant-design/icons/PhoneOutlined';
import EnvironmentOutlined from '@ant-design/icons/EnvironmentOutlined';
import UserOutlined from '@ant-design/icons/UserOutlined';
import SaveOutlined from '@ant-design/icons/SaveOutlined';
import ThunderboltOutlined from '@ant-design/icons/ThunderboltOutlined';
import {
  ALL_APPLICATION_STAGES,
  PIPELINE_STAGES,
  PRIMARY_PURPLE,
  STAGE_COLORS,
  computeSkillComparison,
  formatDate,
  formatDateTime,
  getInitials,
  getNextStage,
  getStageLabel,
  parseJSONSafe,
  parseSkillsList
} from './constants';

export default function ApplicationDetailsDrawer({
  open,
  onClose,
  application,
  jobs = [],
  recruiters = [],
  onStageChange,
  onSaveDetails,
  onScheduleInterview,
  onToggleTalentPool,
  onViewResume,
  onUploadResume,
  onViewCandidateProfile,
  savingDetails = false,
  uploadingResume = false
}) {
  const [notes, setNotes] = useState('');
  const [recruiter, setRecruiter] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [editMatchScore, setEditMatchScore] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (application) {
      setNotes(application.recruiter_notes || '');
      setRecruiter(application.assigned_recruiter || '');
      setSelectedJobId(application.job_id ? String(application.job_id) : '');
      setEditMatchScore(application.match_score !== undefined && application.match_score !== null ? String(application.match_score) : '');
    }
  }, [application]);

  if (!application) return null;

  const candidate = application.candidate || {};
  const job = application.job || {};
  const stage = String(application.stage || 'applied').toLowerCase();
  const stageStyle = STAGE_COLORS[stage] || STAGE_COLORS.applied;
  const nextStage = getNextStage(stage);
  const matchScore = Number(application.match_score ?? 0);

  const skills = parseSkillsList(candidate.skills);
  const certifications = parseSkillsList(candidate.certifications);
  const workHistory = parseJSONSafe(candidate.work_experience_json, []);
  const questionResponses = parseJSONSafe(application.question_responses_json, []);
  const stageHistory = parseJSONSafe(application.stage_history_json, []);
  const { matched, missing } = computeSkillComparison(candidate.skills, job);

  const currentPipelineIdx = PIPELINE_STAGES.findIndex((s) => s.value === stage);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onUploadResume) {
      onUploadResume(application, file);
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
          width: { xs: '100%', sm: 580, md: 680 },
          bgcolor: 'background.default',
          borderLeft: '1px solid',
          borderColor: 'divider'
        }
      }}
    >
      {/* Sticky Header */}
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
                width: 52,
                height: 52,
                bgcolor: PRIMARY_PURPLE,
                color: '#fff',
                fontWeight: 700,
                fontSize: 18,
                flexShrink: 0
              }}
            >
              {getInitials(candidate.name)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="h5" sx={{ fontWeight: 700 }} noWrap>
                  {candidate.name || 'Candidate'}
                </Typography>
                <Chip
                  size="small"
                  label={getStageLabel(stage)}
                  sx={{
                    height: 22,
                    fontSize: 11,
                    fontWeight: 600,
                    bgcolor: (t) => (t.palette.mode === 'dark' ? stageStyle.darkBg : stageStyle.bg),
                    color: (t) => (t.palette.mode === 'dark' ? stageStyle.darkColor : stageStyle.color),
                    border: '1px solid',
                    borderColor: (t) => (t.palette.mode === 'dark' ? 'transparent' : stageStyle.border)
                  }}
                />
              </Stack>
              <Typography variant="body2" color="text.secondary" noWrap>
                Applied for <strong>{job.title || `Job #${application.job_id}`}</strong> • {job.department || 'General'}
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={onClose} size="small" aria-label="Close application details">
            <CloseOutlined />
          </IconButton>
        </Stack>

        {/* Action Buttons Bar */}
        <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
          {stage !== 'shortlisted' && stage !== 'rejected' && (
            <Button
              size="small"
              variant="contained"
              startIcon={<CheckCircleOutlined />}
              onClick={() => onStageChange(application, 'shortlisted')}
              sx={{ bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' }, textTransform: 'none', borderRadius: '8px' }}
            >
              Shortlist
            </Button>
          )}
          {nextStage && (
            <Button
              size="small"
              variant="outlined"
              endIcon={<ArrowRightOutlined />}
              onClick={() => onStageChange(application, nextStage)}
              sx={{ borderColor: PRIMARY_PURPLE, color: PRIMARY_PURPLE, textTransform: 'none', borderRadius: '8px' }}
            >
              Move to {getStageLabel(nextStage)}
            </Button>
          )}
          <Button
            size="small"
            variant="outlined"
            startIcon={<CalendarOutlined />}
            onClick={() => onScheduleInterview(application)}
            sx={{ textTransform: 'none', borderRadius: '8px' }}
          >
            Schedule Interview
          </Button>
          {stage !== 'rejected' && (
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<CloseCircleOutlined />}
              onClick={() => onStageChange(application, 'rejected')}
              sx={{ textTransform: 'none', borderRadius: '8px' }}
            >
              Reject
            </Button>
          )}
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
          {candidate.id && (
            <Button
              size="small"
              variant="text"
              startIcon={<UserOutlined />}
              onClick={() => onViewCandidateProfile(candidate)}
              sx={{ textTransform: 'none', color: PRIMARY_PURPLE, fontWeight: 600 }}
            >
              Full Profile
            </Button>
          )}
        </Stack>
      </Box>

      {/* Body */}
      <Box sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Pipeline Stage Progress & Status Switcher */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }} flexWrap="wrap" gap={1}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Recruitment Stage
            </Typography>
            <Select
              size="small"
              value={stage}
              onChange={(e) => onStageChange(application, e.target.value)}
              sx={{ minWidth: 160, height: 32, fontSize: 12.5, borderRadius: '8px' }}
            >
              {ALL_APPLICATION_STAGES.map((st) => (
                <MenuItem key={st.value} value={st.value} sx={{ fontSize: 13 }}>
                  {st.label}
                </MenuItem>
              ))}
            </Select>
          </Stack>
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
            {PIPELINE_STAGES.map((st, idx) => {
              const isCompleted = currentPipelineIdx >= 0 && idx < currentPipelineIdx;
              const isCurrent = st.value === stage;
              return (
                <Chip
                  key={st.value}
                  size="small"
                  label={st.label}
                  onClick={() => onStageChange(application, st.value)}
                  sx={{
                    cursor: 'pointer',
                    fontSize: 11.5,
                    fontWeight: isCurrent ? 700 : 500,
                    bgcolor: isCurrent
                      ? PRIMARY_PURPLE
                      : isCompleted
                        ? 'rgba(83, 14, 240, 0.14)'
                        : 'action.hover',
                    color: isCurrent
                      ? '#fff'
                      : isCompleted
                        ? PRIMARY_PURPLE
                        : 'text.secondary'
                  }}
                />
              );
            })}
          </Box>
        </Paper>

        {/* AI Matching Score & Skill Comparison */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <ThunderboltOutlined style={{ color: PRIMARY_PURPLE, fontSize: 16 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                AI Matching & Skill Comparison
              </Typography>
            </Stack>
            <Chip
              size="small"
              label={`${matchScore}% Match`}
              sx={{
                fontWeight: 700,
                bgcolor: matchScore >= 80 ? '#DCFCE7' : matchScore >= 60 ? '#FEF3C7' : '#FEE2E2',
                color: matchScore >= 80 ? '#15803D' : matchScore >= 60 ? '#B45309' : '#B91C1C'
              }}
            />
          </Stack>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, Math.max(0, matchScore))}
            sx={{
              height: 8,
              borderRadius: 4,
              mb: 1.5,
              bgcolor: 'action.hover',
              '& .MuiLinearProgress-bar': {
                bgcolor: matchScore >= 80 ? '#10B981' : matchScore >= 60 ? '#F59E0B' : '#EF4444',
                borderRadius: 4
              }
            }}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                Matched Skills ({matched.length})
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {matched.length > 0 ? (
                  matched.map((s) => (
                    <Chip key={s} size="small" label={s} sx={{ bgcolor: '#ECFDF5', color: '#047857', fontSize: 11.5 }} />
                  ))
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    No direct skill overlaps
                  </Typography>
                )}
              </Stack>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                Missing / Unverified Skills ({missing.length})
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {missing.length > 0 ? (
                  missing.map((s) => (
                    <Chip key={s} size="small" label={s} sx={{ bgcolor: '#FEF2F2', color: '#B91C1C', fontSize: 11.5 }} />
                  ))
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    All listed job skills matched
                  </Typography>
                )}
              </Stack>
            </Box>
          </Box>
        </Paper>

        {/* Candidate Personal Info & Applied Job Details */}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.25 }}>
              Candidate Information
            </Typography>
            <Stack spacing={0.75}>
              <Stack direction="row" spacing={1} alignItems="center">
                <MailOutlined style={{ color: '#64748B', fontSize: 13 }} />
                <Typography variant="caption" noWrap>{candidate.email || '—'}</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <PhoneOutlined style={{ color: '#64748B', fontSize: 13 }} />
                <Typography variant="caption">{candidate.phone || '—'}</Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <EnvironmentOutlined style={{ color: '#64748B', fontSize: 13 }} />
                <Typography variant="caption">{candidate.location || '—'}</Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                Experience: <strong>{candidate.experience || '—'}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Notice Period: <strong>{candidate.notice_period || '—'}</strong>
              </Typography>
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.25 }}>
              Applied Job Details
            </Typography>
            <Stack spacing={0.75}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {job.title || `Job #${application.job_id}`}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Department: <strong>{job.department || '—'}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Location: <strong>{job.location || '—'}</strong> ({job.work_mode || 'Hybrid'})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Job Type: <strong>{String(job.job_type || 'full_time').replace(/_/g, ' ')}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Applied On: <strong>{formatDate(application.applied_at)}</strong>
              </Typography>
            </Stack>
          </Paper>
        </Box>

        {/* Resume & Documents */}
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
              No resume uploaded for this candidate.
            </Typography>
          )}
        </Paper>

        {/* Education, Work Experience, Skills & Certifications */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Qualifications, Experience & Skills
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
            Education
          </Typography>
          <Typography variant="body2" sx={{ mb: 1.25 }}>
            {candidate.education_degree || 'Not specified'}
            {candidate.education_school ? ` — ${candidate.education_school}` : ''}
            {candidate.education_period ? ` (${candidate.education_period})` : ''}
          </Typography>

          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
            Work Experience
          </Typography>
          {Array.isArray(workHistory) && workHistory.length > 0 ? (
            <Stack spacing={1} sx={{ mb: 1.25 }}>
              {workHistory.map((w, idx) => (
                <Box key={idx} sx={{ pl: 1.25, borderLeft: '2px solid', borderColor: PRIMARY_PURPLE }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {w.role || w.title} {w.company ? `@ ${w.company}` : ''}
                  </Typography>
                  {w.period && (
                    <Typography variant="caption" color="text.secondary">
                      {w.period}
                    </Typography>
                  )}
                </Box>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" sx={{ mb: 1.25 }}>
              {candidate.current_role || 'Role not specified'}
              {candidate.company ? ` @ ${candidate.company}` : ''} ({candidate.experience || '—'})
            </Typography>
          )}

          {skills.length > 0 && (
            <>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                Skills
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: certifications.length > 0 ? 1.25 : 0 }}>
                {skills.map((s) => (
                  <Chip key={s} size="small" label={s} sx={{ fontSize: 11.5 }} />
                ))}
              </Stack>
            </>
          )}

          {certifications.length > 0 && (
            <>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                Certifications
              </Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                {certifications.map((c) => (
                  <Chip key={c} size="small" variant="outlined" label={c} sx={{ fontSize: 11.5 }} />
                ))}
              </Stack>
            </>
          )}
        </Paper>

        {/* Job-Specific Question Responses */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
            Screening Question Responses
          </Typography>
          {Array.isArray(questionResponses) && questionResponses.length > 0 ? (
            <Stack spacing={1.25}>
              {questionResponses.map((qr, idx) => (
                <Box key={idx} sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'action.hover' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block' }}>
                    {qr.question || `Question ${idx + 1}`}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.25 }}>
                    {qr.answer || '—'}
                  </Typography>
                </Box>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No screening question responses recorded for this application.
            </Typography>
          )}
        </Paper>

        {/* Edit Application, Recruiter Assignment & Internal HR Notes */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
            Edit Application Details &amp; HR Notes
          </Typography>
          <Stack spacing={1.5}>
            {jobs.length > 0 && (
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                  Applied Role / Job
                </Typography>
                <Select
                  fullWidth
                  size="small"
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  sx={{ borderRadius: '8px' }}
                >
                  {jobs.map((j) => (
                    <MenuItem key={j.id} value={String(j.id)}>
                      {j.title} {j.company ? `(${j.company})` : ''}
                    </MenuItem>
                  ))}
                  {selectedJobId && !jobs.some((j) => String(j.id) === selectedJobId) && (
                    <MenuItem value={selectedJobId}>{job.title || `Job #${selectedJobId}`}</MenuItem>
                  )}
                </Select>
              </Box>
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                  Assigned Recruiter
                </Typography>
                <Select
                  fullWidth
                  size="small"
                  displayEmpty
                  value={recruiter}
                  onChange={(e) => setRecruiter(e.target.value)}
                  sx={{ borderRadius: '8px' }}
                >
                  <MenuItem value="">Unassigned</MenuItem>
                  {recruiters.map((r) => (
                    <MenuItem key={r} value={r}>
                      {r}
                    </MenuItem>
                  ))}
                  {recruiter && !recruiters.includes(recruiter) && (
                    <MenuItem value={recruiter}>{recruiter}</MenuItem>
                  )}
                </Select>
              </Box>
              <Box sx={{ width: { xs: '100%', sm: 140 } }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                  Match Score (%)
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  inputProps={{ min: 0, max: 100 }}
                  value={editMatchScore}
                  onChange={(e) => setEditMatchScore(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
                />
              </Box>
            </Stack>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mb: 0.5 }}>
                Internal HR Notes
              </Typography>
              <TextField
                fullWidth
                multiline
                minRows={3}
                placeholder="Add interview feedback, compensation expectations, or internal review notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: '8px' } }}
              />
            </Box>
            <Stack direction="row" justifyContent="flex-end">
              <Button
                size="small"
                variant="contained"
                startIcon={<SaveOutlined />}
                disabled={savingDetails}
                onClick={() =>
                  onSaveDetails(application.id, {
                    assigned_recruiter: recruiter,
                    recruiter_notes: notes,
                    ...(selectedJobId ? { job_id: Number(selectedJobId) } : {}),
                    ...(editMatchScore !== '' ? { match_score: Math.min(100, Math.max(0, Number(editMatchScore) || 0)) } : {})
                  })
                }
                sx={{ bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' }, textTransform: 'none', borderRadius: '8px' }}
              >
                {savingDetails ? 'Saving...' : 'Save Application Changes'}
              </Button>
            </Stack>
          </Stack>
        </Paper>

        {/* Application Timeline & Stage History */}
        <Paper variant="outlined" sx={{ p: 2, borderRadius: '12px' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
            Application Timeline & Status History
          </Typography>
          <Stack spacing={1.25}>
            <Box sx={{ pl: 1.5, borderLeft: '2px solid', borderColor: PRIMARY_PURPLE }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Application Submitted
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatDateTime(application.applied_at)}
              </Typography>
            </Box>
            {Array.isArray(stageHistory) &&
              stageHistory.map((entry, idx) => (
                <Box key={idx} sx={{ pl: 1.5, borderLeft: '2px solid', borderColor: PRIMARY_PURPLE }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    Moved to {getStageLabel(entry.stage)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatDateTime(entry.timestamp)}
                    {entry.note ? ` • ${entry.note}` : ''}
                  </Typography>
                </Box>
              ))}
          </Stack>
        </Paper>
      </Box>
    </Drawer>
  );
}

