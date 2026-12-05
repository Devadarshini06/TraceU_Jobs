import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import UploadOutlined from '@ant-design/icons/UploadOutlined';
import { validateEmail } from 'utils/emailValidation';
import { CANDIDATE_STATUSES, PRIMARY_PURPLE, parseJSONSafe } from './constants';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  current_role: '',
  department: 'Engineering',
  experience: '',
  location: '',
  skills: '',
  certifications: '',
  education_degree: '',
  education_school: '',
  education_period: '',
  company: '',
  notice_period: '',
  salary: '',
  availability: 'Active',
  source: 'Direct',
  status: 'active',
  linkedin_url: '',
  github_url: '',
  about: ''
};

export default function CandidateFormDialog({
  open,
  onClose,
  candidate = null,
  existingCandidates = [],
  onSave,
  saving = false
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [resumeFile, setResumeFile] = useState(null);
  const [error, setError] = useState('');

  const isEdit = Boolean(candidate?.id);

  useEffect(() => {
    if (open) {
      setError('');
      setResumeFile(null);
      if (candidate) {
        setForm({
          name: candidate.name || '',
          email: candidate.email || '',
          phone: candidate.phone || '',
          current_role: candidate.current_role || '',
          department: candidate.department || 'Engineering',
          experience: candidate.experience || '',
          location: candidate.location || '',
          skills: candidate.skills || '',
          certifications: candidate.certifications || '',
          education_degree: candidate.education_degree || '',
          education_school: candidate.education_school || '',
          education_period: candidate.education_period || '',
          company: candidate.company || '',
          notice_period: candidate.notice_period || '',
          salary: candidate.salary || '',
          availability: candidate.availability || 'Active',
          source: candidate.source || 'Direct',
          status: candidate.status || 'active',
          linkedin_url: candidate.linkedin_url || '',
          github_url: candidate.github_url || '',
          about: candidate.about || ''
        });
      } else {
        setForm(EMPTY_FORM);
      }
    }
  }, [open, candidate]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (error) setError('');
  };

  // Duplicate check on email or phone
  const duplicateMatch = React.useMemo(() => {
    const emailLower = form.email.trim().toLowerCase();
    const phoneDigits = form.phone.replace(/\D/g, '').slice(-10);
    return existingCandidates.find((c) => {
      if (isEdit && c.id === candidate.id) return false;
      if (emailLower && c.email?.toLowerCase() === emailLower) return true;
      const otherDigits = String(c.phone || '').replace(/\D/g, '').slice(-10);
      if (phoneDigits.length >= 8 && otherDigits === phoneDigits) return true;
      return false;
    });
  }, [form.email, form.phone, existingCandidates, isEdit, candidate]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Candidate full name is required.');
      return;
    }
    const emailCheck = validateEmail(form.email);
    if (!emailCheck.valid) {
      setError(emailCheck.message || 'Please enter a valid email address.');
      return;
    }
    if (!isEdit && duplicateMatch && duplicateMatch.email?.toLowerCase() === form.email.trim().toLowerCase()) {
      setError(`A candidate with email "${duplicateMatch.email}" already exists (${duplicateMatch.name}).`);
      return;
    }
    onSave(form, resumeFile);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1.5 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            {isEdit ? 'Edit Candidate Profile' : 'Add New Candidate'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {isEdit
              ? 'Changes update the centralized candidate profile across all linked applications.'
              : 'Create a centralized candidate profile that can be linked to multiple job applications.'}
          </Typography>
        </Box>
        <IconButton onClick={onClose} size="small">
          <CloseOutlined />
        </IconButton>
      </DialogTitle>

      <form onSubmit={handleSubmit}>
        <DialogContent dividers sx={{ pt: 2.5 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>
              {error}
            </Alert>
          )}
          {!error && duplicateMatch && (
            <Alert severity="warning" sx={{ mb: 2, borderRadius: '8px' }}>
              Potential duplicate detected: <strong>{duplicateMatch.name}</strong> ({duplicateMatch.email})
              {duplicateMatch.phone ? ` • ${duplicateMatch.phone}` : ''}.
            </Alert>
          )}

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Full Name *
              </Typography>
              <TextField fullWidth size="small" value={form.name} onChange={handleChange('name')} placeholder="e.g. Priya Sharma" />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Email Address *
              </Typography>
              <TextField
                fullWidth
                size="small"
                type="email"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="priya.sharma@email.com"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Phone Number
              </Typography>
              <TextField fullWidth size="small" value={form.phone} onChange={handleChange('phone')} placeholder="+91 98765 43210" />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Current Location
              </Typography>
              <TextField fullWidth size="small" value={form.location} onChange={handleChange('location')} placeholder="Bengaluru" />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Current Role
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.current_role}
                onChange={handleChange('current_role')}
                placeholder="Software Engineer"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Department
              </Typography>
              <TextField fullWidth size="small" value={form.department} onChange={handleChange('department')} placeholder="Engineering" />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Total Experience
              </Typography>
              <TextField fullWidth size="small" value={form.experience} onChange={handleChange('experience')} placeholder="e.g. 3 yrs" />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Skills (comma-separated)
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.skills}
                onChange={handleChange('skills')}
                placeholder="React, Node.js, TypeScript, Go"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Certifications (comma-separated)
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.certifications}
                onChange={handleChange('certifications')}
                placeholder="AWS Solutions Architect, PMP"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Highest Qualification
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.education_degree}
                onChange={handleChange('education_degree')}
                placeholder="B.Tech in Computer Science"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                University / School
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.education_school}
                onChange={handleChange('education_school')}
                placeholder="Anna University"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Graduation Period
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.education_period}
                onChange={handleChange('education_period')}
                placeholder="2019 - 2023"
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Current Company
              </Typography>
              <TextField fullWidth size="small" value={form.company} onChange={handleChange('company')} placeholder="TechSolutions Pvt Ltd" />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Notice Period
              </Typography>
              <TextField fullWidth size="small" value={form.notice_period} onChange={handleChange('notice_period')} placeholder="30 days" />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Expected Salary
              </Typography>
              <TextField fullWidth size="small" value={form.salary} onChange={handleChange('salary')} placeholder="₹14 LPA" />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Candidate Status
              </Typography>
              <Select fullWidth size="small" value={form.status} onChange={handleChange('status')}>
                {CANDIDATE_STATUSES.map((s) => (
                  <MenuItem key={s.value} value={s.value}>
                    {s.label}
                  </MenuItem>
                ))}
              </Select>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Source
              </Typography>
              <Select fullWidth size="small" value={form.source} onChange={handleChange('source')}>
                {['Direct', 'LinkedIn', 'Naukri', 'Referral', 'Careers Portal', 'Imported'].map((src) => (
                  <MenuItem key={src} value={src}>
                    {src}
                  </MenuItem>
                ))}
              </Select>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                Availability
              </Typography>
              <Select fullWidth size="small" value={form.availability} onChange={handleChange('availability')}>
                {['Active', 'Immediate', '15 Days', '30 Days', 'Passive'].map((av) => (
                  <MenuItem key={av} value={av}>
                    {av}
                  </MenuItem>
                ))}
              </Select>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                LinkedIn URL
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.linkedin_url}
                onChange={handleChange('linkedin_url')}
                placeholder="https://linkedin.com/in/..."
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                GitHub URL
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={form.github_url}
                onChange={handleChange('github_url')}
                placeholder="https://github.com/..."
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>
                About / Summary
              </Typography>
              <TextField
                fullWidth
                multiline
                minRows={2}
                value={form.about}
                onChange={handleChange('about')}
                placeholder="Brief summary of candidate background..."
              />
            </Grid>

            <Grid size={{ xs: 12 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Button variant="outlined" component="label" size="small" startIcon={<UploadOutlined />} sx={{ textTransform: 'none' }}>
                  {resumeFile ? 'Change Resume File' : candidate?.resume_name ? 'Replace Resume' : 'Attach Resume'}
                  <input
                    type="file"
                    hidden
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                    onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                  />
                </Button>
                <Typography variant="caption" color="text.secondary">
                  {resumeFile ? resumeFile.name : candidate?.resume_name || 'PDF, DOC, DOCX, PNG, JPG (max 10 MB)'}
                </Typography>
              </Stack>
            </Grid>
          </Grid>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} color="inherit" sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={saving}
            sx={{ bgcolor: PRIMARY_PURPLE, '&:hover': { bgcolor: '#4309C7' }, textTransform: 'none', borderRadius: '8px', px: 3 }}
          >
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Candidate'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

