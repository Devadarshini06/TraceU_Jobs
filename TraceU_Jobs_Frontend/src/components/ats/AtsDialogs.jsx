import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { CANDIDATE_STATUSES } from './atsUtils';

const EMPTY_CANDIDATE = {
  name: '',
  email: '',
  phone: '',
  current_role: 'Software Engineer',
  department: 'Engineering',
  experience: '2+ yrs',
  skills: '',
  certifications: '',
  education_degree: '',
  education_school: '',
  education_period: '',
  location: 'Bengaluru',
  status: 'active',
  notice_period: '',
  salary: '',
  about: ''
};

export function CandidateFormDialog({ open, initialCandidate, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY_CANDIDATE);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialCandidate) {
      setForm({ ...EMPTY_CANDIDATE, ...initialCandidate });
    } else {
      setForm(EMPTY_CANDIDATE);
    }
  }, [initialCandidate, open]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {initialCandidate ? 'Edit Candidate Profile' : 'Add New Candidate'}
        </DialogTitle>
        <DialogContent dividers>
          <Grid container spacing={2} sx={{ pt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required size="small" label="Full Name" value={form.name} onChange={handleChange('name')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required type="email" size="small" label="Email Address" value={form.email} onChange={handleChange('email')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth size="small" label="Phone Number" value={form.phone} onChange={handleChange('phone')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth size="small" label="Current Role" value={form.current_role} onChange={handleChange('current_role')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth size="small" label="Department" value={form.department} onChange={handleChange('department')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth size="small" label="Experience" value={form.experience} onChange={handleChange('experience')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth size="small" label="Current Location" value={form.location} onChange={handleChange('location')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth size="small" label="Skills (comma separated)" placeholder="React, Node.js, Go" value={form.skills} onChange={handleChange('skills')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth size="small" label="Certifications" placeholder="AWS Certified, PMP" value={form.certifications} onChange={handleChange('certifications')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth size="small" label="Highest Qualification" placeholder="B.Tech CS" value={form.education_degree} onChange={handleChange('education_degree')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth size="small" label="Institution / University" value={form.education_school} onChange={handleChange('education_school')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField select fullWidth size="small" label="Candidate Status" value={form.status} onChange={handleChange('status')}>
                {CANDIDATE_STATUSES.map((s) => (
                  <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth size="small" label="Notice Period" value={form.notice_period} onChange={handleChange('notice_period')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth size="small" label="Expected Salary" value={form.salary} onChange={handleChange('salary')} />
            </Grid>
            <Grid size={12}>
              <TextField fullWidth multiline rows={2} size="small" label="Profile Summary" value={form.about} onChange={handleChange('about')} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving} sx={{ bgcolor: '#530EF0', textTransform: 'none', borderRadius: '8px' }}>
            {saving ? 'Saving...' : initialCandidate ? 'Save Changes' : 'Add Candidate'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

CandidateFormDialog.propTypes = {
  open: PropTypes.bool,
  initialCandidate: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired
};

export function ScheduleInterviewDialog({ open, application, onClose, onSchedule }) {
  const [scheduledAt, setScheduledAt] = useState('');
  const [interviewer, setInterviewer] = useState('HR Manager');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      tomorrow.setMinutes(0, 0, 0);
      setScheduledAt(tomorrow.toISOString().slice(0, 16));
      setInterviewer(application?.assigned_recruiter || 'HR Manager');
      setNotes('');
    }
  }, [open, application]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!application) return;
    setSaving(true);
    try {
      await onSchedule({
        applicationId: application.id,
        scheduledAt: new Date(scheduledAt).toISOString(),
        interviewer,
        notes
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle sx={{ fontWeight: 700 }}>Schedule Interview</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Candidate: <strong>{application?.candidate?.name}</strong> • {application?.job?.title}
            </Typography>
            <TextField
              fullWidth
              required
              type="datetime-local"
              size="small"
              label="Interview Date & Time"
              InputLabelProps={{ shrink: true }}
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
            <TextField fullWidth required size="small" label="Interviewer Name" value={interviewer} onChange={(e) => setInterviewer(e.target.value)} />
            <TextField fullWidth multiline rows={2} size="small" label="Interview Notes / Round Details" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving} sx={{ bgcolor: '#530EF0', textTransform: 'none', borderRadius: '8px' }}>
            {saving ? 'Scheduling...' : 'Confirm Schedule'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

ScheduleInterviewDialog.propTypes = {
  open: PropTypes.bool,
  application: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSchedule: PropTypes.func.isRequired
};

export function ConfirmActionDialog({ open, title, message, confirmLabel = 'Confirm', onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{message}</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} sx={{ textTransform: 'none' }}>Cancel</Button>
        <Button variant="contained" color="error" disabled={busy} onClick={handleConfirm} sx={{ textTransform: 'none', borderRadius: '8px' }}>
          {busy ? 'Processing...' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ConfirmActionDialog.propTypes = {
  open: PropTypes.bool,
  title: PropTypes.string,
  message: PropTypes.string,
  confirmLabel: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired
};

