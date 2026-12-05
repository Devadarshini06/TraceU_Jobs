import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import { ALL_APPLICATION_STAGES, PRIMARY_PURPLE } from './constants';

export function ScheduleInterviewDialog({ open, onClose, application, onSubmit, loading = false }) {
  const [scheduledAt, setScheduledAt] = useState('');
  const [interviewer, setInterviewer] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      tomorrow.setMinutes(0, 0, 0);
      setScheduledAt(tomorrow.toISOString().slice(0, 16));
      setInterviewer(application?.assigned_recruiter || '');
      setNotes('');
    }
  }, [open, application]);

  if (!application) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!scheduledAt) {
      setError('Please choose an interview date and time.');
      return;
    }
    if (!interviewer.trim()) {
      setError('Please enter an interviewer name.');
      return;
    }
    onSubmit({
      applicationId: application.id,
      scheduledAt: new Date(scheduledAt).toISOString(),
      interviewer: interviewer.trim(),
      notes: notes.trim()
    });
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Schedule Interview
        </Typography>
        <IconButton size="small" onClick={onClose}>
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Candidate: <strong>{application.candidate?.name}</strong> — {application.job?.title || `Job #${application.job_id}`}
          </Typography>
          <Stack spacing={2}>
            <div>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Date & Time *
              </Typography>
              <TextField
                fullWidth
                size="small"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
            </div>
            <div>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Interviewer *
              </Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="e.g. Sarah Jenkins (Tech Lead)"
                value={interviewer}
                onChange={(e) => setInterviewer(e.target.value)}
              />
            </div>
            <div>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Interview Notes / Meeting Link
              </Typography>
              <TextField
                fullWidth
                multiline
                minRows={2}
                placeholder="Round details, Google Meet / Zoom link, focus areas..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} color="inherit" sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            sx={{ bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' }, textTransform: 'none', borderRadius: '8px' }}
          >
            {loading ? 'Scheduling...' : 'Schedule & Move to Interview'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function CreateApplicationDialog({ open, onClose, candidate, jobs = [], onSubmit, loading = false }) {
  const [jobId, setJobId] = useState('');
  const [stage, setStage] = useState('applied');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setJobId(jobs[0]?.id || '');
      setStage('applied');
    }
  }, [open, jobs]);

  if (!candidate) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!jobId) {
      setError('Please select a job opening.');
      return;
    }
    const selectedJob = jobs.find((j) => Number(j.id) === Number(jobId));
    onSubmit({
      candidateId: candidate.id,
      candidateName: candidate.name,
      candidateEmail: candidate.email,
      jobId: Number(jobId),
      jobTitle: selectedJob?.title || '',
      stage
    });
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Link Candidate to Job
        </Typography>
        <IconButton size="small" onClick={onClose}>
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Creating an application for centralized profile <strong>{candidate.name}</strong> ({candidate.email}).
          </Typography>
          <Stack spacing={2}>
            <div>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Select Job *
              </Typography>
              <Select fullWidth size="small" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                {jobs.map((j) => (
                  <MenuItem key={j.id} value={j.id}>
                    {j.title} — {j.department}
                  </MenuItem>
                ))}
              </Select>
            </div>
            <div>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Initial Stage
              </Typography>
              <Select fullWidth size="small" value={stage} onChange={(e) => setStage(e.target.value)}>
                {ALL_APPLICATION_STAGES.slice(0, 7).map((st) => (
                  <MenuItem key={st.value} value={st.value}>
                    {st.label}
                  </MenuItem>
                ))}
              </Select>
            </div>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} color="inherit" sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            sx={{ bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' }, textTransform: 'none', borderRadius: '8px' }}
          >
            {loading ? 'Creating...' : 'Create Application'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function ConfirmActionDialog({ open, onClose, title, message, confirmLabel = 'Confirm', confirmColor = 'error', onConfirm, loading = false }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          {message}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} color="inherit" sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={confirmColor}
          disabled={loading}
          onClick={onConfirm}
          sx={{ textTransform: 'none', borderRadius: '8px' }}
        >
          {loading ? 'Processing...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

