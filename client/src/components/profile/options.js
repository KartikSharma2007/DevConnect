// Choices that match the backend (apps/profiles/models.py)
export const ROLE_OPTIONS = [
  ['frontend', 'Frontend Developer'],
  ['backend', 'Backend Developer'],
  ['fullstack', 'Full Stack Developer'],
  ['devops', 'DevOps Engineer'],
  ['ai', 'AI/ML Engineer'],
  ['mobile', 'Mobile Developer'],
  ['uiux', 'UI/UX Designer'],
  ['student', 'Student'],
  ['professional', 'Professional'],
  ['other', 'Other'],
];

export const EXPERIENCE_LEVEL_OPTIONS = [
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
  ['expert', 'Expert'],
];

export const AVAILABILITY_OPTIONS = [
  ['looking_for_teammates', 'Looking for Teammates'],
  ['looking_for_projects', 'Looking for Projects'],
  ['open_to_networking', 'Open to Networking'],
  ['looking_for_internship', 'Looking for Internship'],
  ['looking_for_job', 'Looking for Job'],
  ['open_source_contributor', 'Open Source Contributor'],
  ['freelance_collaboration', 'Freelance Collaboration'],
  ['not_looking', 'Not Currently Looking'],
];

export const EMPLOYMENT_TYPE_OPTIONS = [
  ['full_time', 'Full-time'],
  ['part_time', 'Part-time'],
  ['internship', 'Internship'],
  ['freelance', 'Freelance'],
  ['contract', 'Contract'],
  ['self_employed', 'Self-employed'],
  ['volunteer', 'Volunteer'],
];

export const PROFICIENCY_OPTIONS = [
  ['beginner', 'Beginner'],
  ['intermediate', 'Intermediate'],
  ['advanced', 'Advanced'],
  ['expert', 'Expert'],
];

export const labelFor = (options, value) => options.find(([v]) => v === value)?.[1] || value || '';