import React from 'react';
import PropTypes from 'prop-types';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseOutlined from '@ant-design/icons/CloseOutlined';
import DownloadOutlined from '@ant-design/icons/DownloadOutlined';
import EditOutlined from '@ant-design/icons/EditOutlined';
import FilePdfOutlined from '@ant-design/icons/FilePdfOutlined';
import MailOutlined from '@ant-design/icons/MailOutlined';
import PhoneOutlined from '@ant-design/icons/PhoneOutlined';
import StarOutlined from '@ant-design/icons/StarOutlined';
import UploadOutlined from '@ant-design/icons/UploadOutlined';
import EnvironmentOutlined from '@ant-design/icons/EnvironmentOutlined';
import { getCandidateStatusMeta, getStageMeta, parseJsonSafe, parseSkills } from './atsUtils';

export default function CandidateProfileDrawer({
  open,
  candidate,
  applications = [],
  onClose,
  onEdit,
  onUploadResume,
  onAddToTalentPool,
  onOpenApplication,
  onViewResume
}) {
  if (!candidate) return null;

  const statusMeta = getCandidateStatusMeta(candidate.status);
  const skills = parseSkills(candidate.skills);
  const certs = parseSkills(candidate.certifications);
  const workExp = parseJsonSafe(candidate.work_experience_json, []);
  const linkedApps = applications.filter(
    (a) => a.candidate_id === candidate.id || String(a.candidate?.email || '').toLowerCase() === String(candidate.email || '').toLowerCase()
  );

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 520 }, bgcolor: 'background.paper' } }}>
      <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2.5, height: '100%', overflowY: 'auto' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Stack direction="row" spacing={1.75} alignItems="center">
            <Avatar src={candidate.photo_url || undefined} sx={{ width: 52, height: 52, bgcolor: '#530EF0', fontWeight: 700 }}>
              {(candidate.name || 'C').slice(0, 2).toUpperCase()}
            </Avatar>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 700, color: 'text.primary' }}>
                {candidate.name}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {candidate.current_role || 'Candidate'} • {candidate.experience || '0+ yrs'}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                <Chip label={statusMeta.label} size="small" sx={{ bgcolor: statusMeta.bg, color: statusMeta.color, fontWeight: 600, fontSize: 11 }} />
                {candidate.in_talent_pool && (
                  <Chip label="In Talent Pool" size="small" sx={{ bgcolor: 'rgba(83, 14, 240, 0.14)', color: '#A78BFA', fontWeight: 600, fontSize: 11 }} />
                )}
              </Stack>
            </Box>
          </Stack>
          <IconButton onClick={onClose} size="small">
            <CloseOutlined />
          </IconButton>
        </Stack>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button variant="contained" size="small" startIcon={<EditOutlined />} onClick={() => onEdit(candidate)} sx={{ bgcolor: '#530EF0', textTransform: 'none', borderRadius: '8px' }}>
            Edit Profile
          </Button>
          {!candidate.in_talent_pool && (
            <Button variant="outlined" size="small" startIcon={<StarOutlined />} onClick={() => onAddToTalentPool(candidate)} sx={{ textTransform: 'none', borderRadius: '8px' }}>
              Add to Talent Pool
            </Button>
          )}
          <Button component="label" variant="outlined" size="small" startIcon={<UploadOutlined />} sx={{ textTransform: 'none', borderRadius: '8px' }}>
            Upload Resume
            <input
              type="file"
              hidden
              accept=".pdf,.doc,.docx"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadResume(candidate, file);
                e.target.value = '';
              }}
            />
          </Button>
        </Stack>

        <Divider />

        {/* Personal & Contact */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Personal Information
          </Typography>
          <Stack spacing={0.8}>
            <Stack direction="row" spacing={1} alignItems="center">
              <MailOutlined style={{ color: '#530EF0', fontSize: 13 }} />
              <Typography variant="body2" sx={{ color: 'text.primary' }}>{candidate.email}</Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <PhoneOutlined style={{ color: '#530EF0', fontSize: 13 }} />
              <Typography variant="body2" sx={{ color: 'text.primary' }}>{candidate.phone || 'Not provided'}</Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <EnvironmentOutlined style={{ color: '#530EF0', fontSize: 13 }} />
              <Typography variant="body2" sx={{ color: 'text.primary' }}>{candidate.location || 'Not specified'}</Typography>
            </Stack>
            {(candidate.notice_period || candidate.salary) && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Notice Period: {candidate.notice_period || 'N/A'} • Expected CTC: {candidate.salary || 'N/A'}
              </Typography>
            )}
            {candidate.about && (
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                {candidate.about}
              </Typography>
            )}
          </Stack>
        </Box>

        {/* Education & Work Experience */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Education & Experience
          </Typography>
          <Box sx={{ p: 1.5, borderRadius: '10px', bgcolor: 'background.default', border: '1px solid', borderColor: 'divider' }}>
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
              {candidate.education_degree || 'Qualification not specified'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
              {candidate.education_school || 'Institution N/A'} {candidate.education_period ? `(${candidate.education_period})` : ''}
            </Typography>
            {Array.isArray(workExp) && workExp.length > 0 ? (
              <Stack spacing={0.75} sx={{ mt: 1.25 }}>
                {workExp.map((exp, idx) => (
                  <Box key={idx} sx={{ pt: 0.75, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>{exp.role || exp.title}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>{exp.company} {exp.period ? `• ${exp.period}` : ''}</Typography>
                  </Box>
                ))}
              </Stack>
            ) : (
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1 }}>
                Current Role: {candidate.current_role || 'N/A'} ({candidate.experience || 'N/A'})
              </Typography>
            )}
          </Box>
        </Box>

        {/* Skills & Certifications */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Skills & Certifications
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {skills.length > 0 ? (
              skills.map((s) => (
                <Chip key={s} label={s} size="small" sx={{ bgcolor: 'rgba(83, 14, 240, 0.12)', color: '#A78BFA', fontWeight: 600, fontSize: 11.5 }} />
              ))
            ) : (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>No skills listed</Typography>
            )}
          </Stack>
          {certs.length > 0 && (
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
              {certs.map((cert) => (
                <Chip key={cert} label={cert} size="small" variant="outlined" sx={{ fontSize: 11 }} />
              ))}
            </Stack>
          )}
        </Box>

        {/* Resume & Documents */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Uploaded Documents
          </Typography>
          <Box sx={{ p: 1.5, borderRadius: '10px', bgcolor: 'background.default', border: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              <FilePdfOutlined style={{ color: '#530EF0', fontSize: 18 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: 'text.primary' }}>
                  {candidate.resume_name || 'No resume uploaded'}
                </Typography>
                {candidate.resume_size && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{candidate.resume_size}</Typography>
                )}
              </Box>
            </Stack>
            {candidate.resume_url && (
              <Stack direction="row" spacing={0.75}>
                <Button size="small" onClick={() => onViewResume(candidate)} sx={{ textTransform: 'none', fontSize: 12 }}>
                  View
                </Button>
                <IconButton component="a" href={candidate.resume_url} download={candidate.resume_name || 'resume.pdf'} size="small">
                  <DownloadOutlined />
                </IconButton>
              </Stack>
            )}
          </Box>
        </Box>

        {/* Associated Job Applications */}
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, color: 'text.primary' }}>
            Associated Job Applications ({linkedApps.length})
          </Typography>
          {linkedApps.length === 0 ? (
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>No job applications linked yet.</Typography>
          ) : (
            <Stack spacing={1}>
              {linkedApps.map((app) => {
                const st = getStageMeta(app.stage);
                return (
                  <Box
                    key={app.id}
                    onClick={() => onOpenApplication(app)}
                    sx={{
                      p: 1.5,
                      borderRadius: '10px',
                      border: '1px solid',
                      borderColor: 'divider',
                      cursor: 'pointer',
                      '&:hover': { bgcolor: 'action.hover' }
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                          {app.job?.title || `Job #${app.job_id}`}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {app.job?.department || 'General'} • AI Match: {app.match_score || 0}%
                        </Typography>
                      </Box>
                      <Chip label={st.label} size="small" sx={{ bgcolor: st.bg, color: st.color, fontWeight: 600, fontSize: 11 }} />
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          )}
        </Box>
      </Box>
    </Drawer>
  );
}

CandidateProfileDrawer.propTypes = {
  open: PropTypes.bool,
  candidate: PropTypes.object,
  applications: PropTypes.array,
  onClose: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onUploadResume: PropTypes.func.isRequired,
  onAddToTalentPool: PropTypes.func.isRequired,
  onOpenApplication: PropTypes.func.isRequired,
  onViewResume: PropTypes.func.isRequired
};

