import { Globe, Smartphone, Brain, BarChart3, Server, ShieldCheck, GitBranch, Boxes, Layers } from 'lucide-react';

// Values match apps/projects/models.py + serializers.py
export const CATEGORY_OPTIONS = [
  { value: 'web', label: 'Web Development', icon: Globe },
  { value: 'mobile', label: 'Mobile Development', icon: Smartphone },
  { value: 'ai', label: 'AI / ML', icon: Brain },
  { value: 'data', label: 'Data Science', icon: BarChart3 },
  { value: 'devops', label: 'DevOps', icon: Server },
  { value: 'cybersecurity', label: 'Cybersecurity', icon: ShieldCheck },
  { value: 'opensource', label: 'Open Source', icon: GitBranch },
  { value: 'blockchain', label: 'Blockchain', icon: Boxes },
  { value: 'other', label: 'Other', icon: Layers },
];

export const STATUS_OPTIONS = [
  { value: 'planning', label: 'Planning', hint: 'Still shaping the idea' },
  { value: 'recruiting', label: 'Recruiting', hint: 'Looking for teammates' },
  { value: 'active', label: 'Active', hint: 'Building right now' },
  { value: 'completed', label: 'Completed', hint: 'Project is finished' },
  { value: 'archived', label: 'Archived', hint: 'No longer active' },
];

export const DIFFICULTY_OPTIONS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
];

export const TIME_COMMITMENT_OPTIONS = [
  { value: 'casual', label: 'Casual', hint: '1–5 hrs / week' },
  { value: 'part_time', label: 'Part-time', hint: '5–15 hrs / week' },
  { value: 'full_time', label: 'Full-time', hint: '15+ hrs / week' },
];

export const ROLE_OPTIONS = [
  { value: 'frontend', label: 'Frontend' },
  { value: 'backend', label: 'Backend' },
  { value: 'fullstack', label: 'Full Stack' },
  { value: 'mobile', label: 'Mobile' },
  { value: 'uiux', label: 'UI/UX Design' },
  { value: 'devops', label: 'DevOps' },
  { value: 'ai', label: 'AI / ML' },
  { value: 'qa', label: 'QA / Testing' },
  { value: 'pm', label: 'Product / PM' },
  { value: 'other', label: 'Other' },
];

export const labelOf = (options, value) => options.find((o) => o.value === value)?.label || value || '';
export const categoryOf = (value) => CATEGORY_OPTIONS.find((o) => o.value === value) || CATEGORY_OPTIONS[CATEGORY_OPTIONS.length - 1];

export const STATUS_STYLES = {
  planning: 'bg-blue-50 text-blue-700',
  recruiting: 'bg-emerald-50 text-emerald-700',
  active: 'bg-brand-light text-brand-dark',
  completed: 'bg-purple-50 text-purple-700',
  archived: 'bg-slate-100 text-slate-500',
};