import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CalendarOutlined from '@ant-design/icons/CalendarOutlined';
import CheckCircleOutlined from '@ant-design/icons/CheckCircleOutlined';
import CloseCircleOutlined from '@ant-design/icons/CloseCircleOutlined';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import RightOutlined from '@ant-design/icons/RightOutlined';
import StarOutlined from '@ant-design/icons/StarOutlined';
import {
  PIPELINE_STAGES,
  RECRUITER_OPTIONS,
  computeSkillComparison,
  getNextStage,
  getStageMeta,
  parseJsonSafe,
  parseSkills
} from './atsUtils';

export default function ApplicationDetailsDrawer({
  open,
  application,
  onClose,
  onStageChange,
  onSaveDetails,
  onScheduleInterview,
  onAddToTalentPool,
  onViewResume
}) {
  const [recruiter, setRecruiter] = useState('Unassigned');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (application) {
      setRecruiter(application.assigned_recruiter || 'Unassigned');
      setNotes(application.recruiter_notes || '');
    }
  }, [application]);

  if (!application) return null;

  const cand = application.candidate || {};
  const job = application.job || {};
  const stageMeta = getStageMeta(application.stage);
  const nextStage = getNextStage(application.stage);
  const { matched, other } = computeSkillComparison(cand.skills, job.requirements);
  const certs = parseSkills(cand.certifications);
  const history = parseJsonSafe(application.stage_history_json, []);
  const responses = parseJsonSafe(application.question_responses_json, []);

  const handleSaveMeta = async () => {
    setSaving(true);
    try {
      await onSaveDetails(application.id, {
        assigned_recruiter: recruiter === 'Unassigned' ? '' : recruiter,
        recruiter_notes: notes
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 560 }, bgcolor: 'background.paper' } }}>
      <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2.25, height: '100%', overflowY: 'auto' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Avatar src={cand.photo_url || undefined} sx={{ width: 48, height: 48, bgcolor: '#530EF0', fontWeight: 700 }}>
              {(cand.name || 'C').slice(0, 2).toUpperCase()}
            </Avatar>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 700, color: 'text.primary' }}>
                {cand.name || 'Candidate'}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Applied for <strong>{job.title || `Job #${application.job_id}`}</strong> • {job.department || 'General'}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                <Chip label={stageMeta.label} size="small" sx={{ bgcolor: stageMeta.bg, color: stageMeta.color, fontWeight: 700, fontSize: 11 }} />
                <Chip label={`AI Match: ${application.match_score || 0}%`} size="small" sx={{ bgcolor: 'rgba(83, 14, 240, 0.14)', color: '#A78BFA', fontWeight: 700, fontSize: 11 }} />
              </Stack>
            </Box>
          </Stack>
          <IconButton onClick={onClose} size="small">
            <CloseOutlined />
          </IconButton>
        </Stack>

        {/* Action Buttons */}
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button variant="contained" size="small" startIcon={<CheckCircleOutlined />} onClick={() => onStageChange(application, 'shortlisted')} sx={{ bgcolor: '#530EF0', textTransform: 'none', borderRadius: '8px' }}>
            Shortlist
          </Button>
          {nextStage && (
            <Button variant="outlined" size="small" endIcon={<RightOutlined />} onClick={() => onStageChange(application, nextStage)} sx={{ textTransform: 'none', borderRadius: '8px' }}>
              Move to {getStageMeta(nextStage).label}
            </Button>
          )}
          <Button variant="outlined" size="small" startIcon={<CalendarOutlined />} onClick={() => onScheduleInterview(application)} sx={{ textTransform: 'none', borderRadius: '8px' }}>
            Schedule Interview
          </Button>
          <Button variant="outlined" size="small" startIcon={<StarOutlined />} onClick={() => onAddToTalentPool(cand)} sx={{ textTransform: 'none', borderRadius: '8px' }}>
            Add to Talent Pool
          </Button>
          <Button variant="outlined" color="error" size="small" startIcon={<CloseCircleOutlined />} onClick={() => onStageChange(application, 'rejected')} sx={{ textTransform: 'none', borderRadius: '8px' }}>
            Reject
          </Button>
        </Stack>

        <Divider />

        {/* Candidate & Job Summary */}
        <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: 'background.default', border: '1px solid', borderColor: 'divider' }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75, color: 'text.primary' }}>
            Candidate & Job Details
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.primary' }}>
            {cand.email} • {cand.phone || 'No phone'} • {cand.location || 'Location N/A'}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
            Experience: {cand.experience || 'N/A'} • Education: {cand.education_degree || 'N/A'} ({cand.education_school || 'N/A'})
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
            Job: {job.title} • {job.company || 'Company'} • {job.location || 'Remote'} ({job.job_type || 'Full-Time'})
          </Typography>
        </Box>

        {/* AI Skill Comparison */}
        <Box>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
              AI Matching & Skill Comparison
            </Typography>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#8B5CF6' }}>
              {application.match_score || 0}%
            </Typography>
          </Stack>
          <LinearProgress variant="determinate" value={Math.min(100, Number(application.match_score || 0))} sx={{ height: 7, borderRadius: 4, mb: 1.25 }} />
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {matched.map((sk) => (
              <Chip key={`m-${sk}`} label={`✓ ${sk}`} size="small" sx={{ bgcolor: 'rgba(16, 185, 129, 0.14)', color: '#10B981', fontWeight: 600, fontSize: 11 }} />
            ))}
            {other.map((sk) => (
              <Chip key={`o-${sk}`} label={sk} size="small" variant="outlined" sx={{ fontSize: 11 }} />
            ))}
            {certs.map((c) => (
              <Chip key={`c-${c}`} label={`Cert: ${c}`} size="small" sx={{ bgcolor: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6', fontSize: 11 }} />
            ))}
          </Stack>
        </Box>

        {/* Resume */}
        <Box sx={{ p: 1.5, borderRadius: '10px', border: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <FilePdfOutlined style={{ color: '#530EF0', fontSize: 18 }} />
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
              {cand.resume_name || 'Resume not attached'}
            </Typography>
          </Stack>
          {cand.resume_url && (
            <Button size="small" onClick={() => onViewResume(cand)} sx={{ textTransform: 'none' }}>
              Preview Resume
            </Button>
          )}
        </Box>

        {/* Job-Specific Question Responses */}
        {Array.isArray(responses) && responses.length > 0 && (
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75, color: 'text.primary' }}>
              Screening Question Responses
            </Typography>
            <Stack spacing={1}>
              {responses.map((q, idx) => (
                <Box key={idx} sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'background.default', border: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.primary', display: 'block' }}>{q.question}</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>{q.answer}</Typography>
                </Box>
              ))}
            </Stack>
          </Box>
        )}

        {/* Recruiter Assignment & Notes */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Recruiter Assignment & Internal HR Notes
          </Typography>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField select fullWidth size="small" label="Assigned Recruiter" value={recruiter} onChange={(e) => setRecruiter(e.target.value)}>
                {RECRUITER_OPTIONS.map((r) => (
                  <MenuItem key={r} value={r}>{r}</MenuItem>
                ))}
              </TextField>
              <TextField
                select
                fullWidth
                size="small"
                label="Application Status"
                value={String(application.stage || 'applied').toLowerCase()}
                onChange={(e) => onStageChange(application, e.target.value)}
              >
                {PIPELINE_STAGES.map((st) => (
                  <MenuItem key={st.value} value={st.value}>{st.label}</MenuItem>
                ))}
              </TextField>
            </Stack>
            <TextField
              fullWidth
              multiline
              rows={3}
              size="small"
              label="Internal HR Notes"
              placeholder="Add interview feedback, recruiter observations, or next steps..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Box>
              <Button variant="contained" size="small" disabled={saving} onClick={handleSaveMeta} sx={{ bgcolor: '#530EF0', textTransform: 'none', borderRadius: '8px' }}>
                {saving ? 'Saving...' : 'Save Recruiter & Notes'}
              </Button>
            </Box>
          </Stack>
        </Box>

        {/* Application Timeline & History */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Application Timeline & Status History
          </Typography>
          <Stack spacing={1}>
            <Box sx={{ pl: 1.5, borderLeft: '2px solid #530EF0' }}>
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                Application Submitted
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {application.applied_at ? new Date(application.applied_at).toLocaleString() : 'N/A'}
              </Typography>
            </Box>
            {Array.isArray(history) && history.map((h, idx) => (
              <Box key={idx} sx={{ pl: 1.5, borderLeft: '2px solid', borderColor: 'divider' }}>
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                  Moved to {getStageMeta(h.stage).label}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      </Box>
    </Drawer>
  );
}

ApplicationDetailsDrawer.propTypes = {
  open: PropTypes.bool,
  application: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onStageChange: PropTypes.func.isRequired,
  onSaveDetails: PropTypes.func.isRequired,
  onScheduleInterview: PropTypes.func.isRequired,
  onAddToTalentPool: PropTypes.func.isRequired,
  onViewResume: PropTypes.func.isRequired
};

