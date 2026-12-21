import { useState, useEffect, useCallback, useContext, useRef } from 'react';
import { flushSync } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  User, Bell, Shield, Lock, Palette, HelpCircle, AlertCircle, CheckCircle, Info, X, ArrowLeft,
  Settings as SettingsIcon, Calendar, UserCheck, Mail, Smartphone, Globe, Zap,
  Moon, Sun, Monitor, Eye, EyeOff, Fingerprint, Wifi, ShieldCheck,
  LifeBuoy, BookOpen, MessageSquare, Link2, Users, LayoutDashboard, Activity, Trash2, PauseCircle, Image,
  Briefcase, GraduationCap, FolderOpen, FileCode, Award, FileText, Plus, Minus, Edit2, ExternalLink,
  Star, BarChart2, MapPin, UserX, Search, WifiOff, Phone, UserCheck as UserCheckIcon, MoreHorizontal, House, FolderGit2, ChevronRight, ChevronDown, LogOut, Check
} from 'lucide-react';
import { clearAuth, logout, getMe } from '../../store/slices/authSlice';
import { fetchAllSettings, updateAccountSettings, updateProfileSettings, updateNotificationSettings, updateSecuritySettings, updateHelpSettings, setupTwoFactor, verifyTwoFactor, disableTwoFactor, fetchLoginActivity, fetchUserSessions, revokeSession, revokeAllSessions, logoutAllDevices, fetchConnectedApplications, revokeConnectedApplication, fetchBlockedUsers, blockUser, unblockUser } from '../../store/slices/settingsSlice';
import { fetchProfile } from '../../store/slices/profileSlice';
import axiosInstance from '../../utils/axios';
import { AppearanceContext } from '../../context/AppearanceContext';
import { addToast } from '../../components/Toast';
import CropAvatarModal from '../../components/profile/CropAvatarModal';
import BlockedUsers from '../../components/BlockedUsers';
import { HamburgerIcon } from '../../layouts/Navbar';
import { GithubIcon as Github, LinkedinIcon as Linkedin } from '../../components/BrandIcons';

const TABS = [
  { id: 'account', label: 'Account Settings', icon: User, description: 'Name, email, age, gender' },
  { id: 'profile', label: 'Profile Settings', icon: LayoutDashboard, description: 'Bio, links, experience, skills' },
  { id: 'privacy', label: 'Privacy Settings', icon: Shield, description: 'Visibility, messages, data sharing' },
  { id: 'security', label: 'Security Settings', icon: Lock, description: 'Password, 2FA, sessions, login activity' },
  { id: 'notifications', label: 'Notification Settings', icon: Bell, description: 'Email, push, in-app preferences' },
  { id: 'appearance', label: 'Appearance Settings', icon: Palette, description: 'Theme, font, language, density' },
  { id: 'help', label: 'Help & Support', icon: HelpCircle, description: 'Documentation, feedback, support' },
];

/* Drawer animation (same feel as the main menu) */
const navRoot = { closed: {}, open: {} };
const navBackdrop = { closed: { opacity: 0, transition: { duration: 0.25 } }, open: { opacity: 1, transition: { duration: 0.25 } } };
const navPanel = {
  closed: { x: '100%', transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } },
  open: { x: 0, transition: { type: 'spring', damping: 34, stiffness: 320, staggerChildren: 0.04, delayChildren: 0.08 } },
};
const navItem = {
  closed: { opacity: 0, x: 28, transition: { duration: 0.12 } },
  open: { opacity: 1, x: 0, transition: { type: 'spring', damping: 26, stiffness: 320 } },
};
const navClose = {
  closed: { rotate: 90, opacity: 0, scale: 0.6, transition: { duration: 0.18 } },
  open: { rotate: 0, opacity: 1, scale: 1, transition: { type: 'spring', damping: 14, stiffness: 260, delay: 0.1 } },
};

const fieldClasses =
  'w-full rounded-lg border border-slate-200 px-3.5 py-3 text-base sm:py-2.5 sm:text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light';

const Field = ({ label, children, hint, required = false }) => (
  <div className="flex flex-col gap-1.5">
    <label className="text-sm font-semibold text-slate-900 flex items-center gap-1">
      {label}
      {required && <span className="text-red-500" aria-hidden="true">*</span>}
    </label>
    {children}
    {hint && <p className="text-xs text-slate-400">{hint}</p>}
  </div>
);

const Alert = ({ type, children, onClose, dismissible = false }) => {
  const config = {
    error: { icon: AlertCircle, iconColor: 'text-red-500', bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', title: 'Error' },
    success: { icon: CheckCircle, iconColor: 'text-emerald-500', bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', title: 'Success' },
    info: { icon: Info, iconColor: 'text-blue-500', bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', title: 'Information' },
    warning: { icon: AlertCircle, iconColor: 'text-amber-500', bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', title: 'Warning' },
  }[type];

  const Icon = config.icon;

  return (
    <div
      className={`relative flex items-start gap-3 rounded-xl border px-4 py-3.5 ${config.bg} ${config.border} ${config.text} animate-in slide-in-from-top-2 duration-300 ease-out`}
      role="alert"
    >
      <div className={`flex shrink-0 items-center justify-center h-8 w-8 rounded-lg ${config.iconColor}/10`}>
        <Icon size={18} className={config.iconColor} aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium leading-relaxed">{children}</div>
      </div>
      {dismissible && onClose && (
        <button
          type="button"
          onClick={onClose}
          className={`flex shrink-0 items-center justify-center h-8 w-8 rounded-lg transition-colors ${config.text}/50 hover:bg-black/5 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white focus:ring-offset-${config.bg.replace('bg-', '')} focus:ring-${config.iconColor}`}
          aria-label="Dismiss"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
};

const SectionCard = ({ title, description, icon: Icon, children }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-8 shadow-card">
    <div className="mb-5 sm:mb-8">
      <div className="flex items-center gap-3">
        <div className="flex shrink-0 items-center justify-center h-10 w-10 rounded-xl bg-brand-light text-brand-dark">
          <Icon size={20} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold leading-tight text-slate-900">{title}</h2>
          <p className="mt-0.5 sm:mt-1 text-[13px] sm:text-sm leading-snug text-slate-500">{description}</p>
        </div>
      </div>
    </div>
    {children}
  </div>
);

/* ------------------------------------------------------------------ */
/* Profile tab helpers.                                                */
/* On tablet / desktop (>= 640px) these render exactly like the plain  */
/* fieldsets and cards they replace. On phones each section and each   */
/* entry becomes a tap-to-open row so the tab is not one endless form. */
/* ------------------------------------------------------------------ */

const ProfileSection = ({ id, open, onToggle, icon: Icon, title, mobileTitle, summary, first = false, legendClass, legendIcon: LegendIcon, children }) => {
  const ref = useRef(null);
  const handleToggle = () => {
    onToggle();
    if (!open) setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  return (
    <fieldset
      ref={ref}
      data-acc-section={id}
      className={`space-y-5 ${first ? '' : 'pt-6 border-t border-slate-200'} border-slate-200 max-sm:scroll-mt-20 max-sm:space-y-0 max-sm:overflow-hidden max-sm:rounded-2xl max-sm:border max-sm:pt-0`}
    >
      <legend className={`${legendClass} max-sm:sr-only`}>
        {LegendIcon && <LegendIcon size={16} className="text-slate-400" />}
        {title}
      </legend>

      {/* Phone header */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-3.5 py-3 text-left sm:hidden"
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${open ? 'bg-brand text-white' : 'bg-brand-light text-brand-dark'}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-tight text-slate-900">{mobileTitle || title}</span>
          {summary && <span className="mt-0.5 block truncate text-xs text-slate-500">{summary}</span>}
        </span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`space-y-5 max-sm:space-y-4 max-sm:border-t max-sm:border-slate-200 max-sm:px-3.5 max-sm:pb-4 max-sm:pt-4 ${open ? '' : 'max-sm:hidden'}`}>
        {children}
      </div>
    </fieldset>
  );
};

const ProfileEntry = ({ id, open, onToggle, label, summary, onRemove, children }) => (
  <div data-acc-entry={id} className="rounded-lg border border-slate-200 p-4 sm:p-5 bg-slate-50 space-y-4 max-sm:space-y-0 max-sm:p-0">
    {/* Tablet / desktop header (unchanged) */}
    <div className="hidden justify-between items-start sm:flex">
      <h5 className="font-medium text-slate-900">{label}</h5>
      <button type="button" onClick={onRemove} className="text-red-500 hover:text-red-700 p-1">
        <X size={18} />
      </button>
    </div>

    {/* Phone header */}
    <div className="flex items-center sm:hidden">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 px-3.5 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-slate-900">{summary || label}</span>
          <span className="block truncate text-xs text-slate-500">{summary ? label : 'Tap to fill in'}</span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-500 active:bg-red-50">
        <X size={18} />
      </button>
    </div>

    <div className={`space-y-4 max-sm:border-t max-sm:border-slate-200 max-sm:px-3.5 max-sm:pb-4 max-sm:pt-4 ${open ? '' : 'max-sm:hidden'}`}>
      {children}
    </div>
  </div>
);

const ToggleSwitch = ({ checked, onChange, name, disabled, label, description }) => (
  <div className="max-sm:grid max-sm:[grid-template-columns:1fr_auto] max-sm:items-center max-sm:gap-x-4 max-sm:gap-y-0.5 max-sm:rounded-xl max-sm:border max-sm:border-slate-200 max-sm:bg-slate-50/70 max-sm:p-3.5 sm:flex sm:flex-col sm:gap-1.5">
    <span className="text-sm font-semibold text-slate-900 max-sm:col-start-1 max-sm:row-start-1">{label}</span>
    <label className="relative inline-flex items-center cursor-pointer max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 max-sm:self-center">
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-label={label}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-brand-light rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand"></div>
    </label>
    {description && <p className="text-xs text-slate-400 max-sm:col-start-1 max-sm:row-start-2">{description}</p>}
  </div>
);

const Settings = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const profile = useSelector((state) => state.profile.profile);
  const user = useSelector((state) => state.auth.user);
  const { account, profile: settingsProfile, security, notifications, appearance, help, loading: settingsLoading, error: settingsError } = useSelector(
    (state) => state.settings
  );
  const appearanceContext = useContext(AppearanceContext);

  const [activeTab, setActiveTab] = useState('account');
  // Phone-only accordion state for the Profile tab
  const [openSection, setOpenSection] = useState('about');
  const [openEntry, setOpenEntry] = useState(null);
  const toggleSection = (id) => setOpenSection((cur) => (cur === id ? null : id));
  const toggleEntry = (id) => setOpenEntry((cur) => (cur === id ? null : id));
  // If the browser flags a field inside a collapsed section, open it so the user can see the problem
  const handleProfileInvalid = (e) => {
    const sec = e.target.closest?.('[data-acc-section]');
    if (!sec) return;
    const ent = e.target.closest?.('[data-acc-entry]');
    flushSync(() => {
      setOpenSection(sec.dataset.accSection);
      if (ent) setOpenEntry(ent.dataset.accEntry);
    });
  };

  // Phone / tablet menu drawer
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setNavOpen(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [navOpen]);
  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];

  // Fetch all settings on component mount
  useEffect(() => {
    dispatch(fetchAllSettings());
  }, [dispatch]);
  const [dismissedAlerts, setDismissedAlerts] = useState({});
  const [verifySending, setVerifySending] = useState(false);

  // Email the signed-in user a fresh verification link
  const sendVerificationEmail = async () => {
    setVerifySending(true);
    try {
      const res = await axiosInstance.post('/auth/me/verify-email/resend/');
      addToast({ verb: 'system', description: res.data?.message || 'Verification email sent.' });
    } catch (error) {
      addToast({ verb: 'system', description: error.response?.data?.error || 'Could not send the verification email. Please try again.' });
    } finally {
      setVerifySending(false);
    }
  };
  const [formData, setFormData] = useState({
    // Account Settings (User model)
    full_name: '',
    username: '',
    email: '',
    pending_email: '',
    phone_number: '',
    date_of_birth: '',
    profile_photo: '',
    email_verified: false,
    is_deactivated: false,
    deactivated_at: '',
    date_joined: '',
    age: '',
    gender: '',
    // Profile Settings (Profile model)
    bio: '',
    location: '',
    role: '',
    experience_level: '',
    github_url: '',
    linkedin_url: '',
    portfolio_url: '',
    website_url: '',
    availability: '',
    headline: '',
    resume: '',
    resume_file: null,
    // Profile Sections
    skills: [], // Array of {id, name, category, proficiency}
    experiences: [], // Array of {title, company, employment_type, location, start_date, end_date, is_current, description}
    education: [], // Array of {school, degree, field_of_study, start_date, end_date, grade, description}
    projects: [], // Array of {title, description, technologies, project_url, repo_url, start_date, end_date}
    // Privacy Settings
    profile_visibility: 'public',
    message_permission: 'connections_only',
    show_email_public: false,
    show_phone_public: false,
    show_online_status: true,
    connection_request_permission: 'connections_only',
    project_visibility: 'public',
    search_engine_visibility: true,
    show_age_public: false,
    show_gender_public: false,
    // Security Settings
    current_password: '',
    new_password: '',
    confirm_password: '',
    two_factor_enabled: false,
    // Notification Settings
    email_new_message: false,
    email_connection_request: false,
    email_project_invite: false,
    email_new_follower: false,
    email_weekly_digest: false,
    in_app_mentions: false,
    in_app_new_message: false,
    in_app_connection_accepted: false,
    in_app_project_updates: false,
    push_new_message: false,
    push_connection_request: false,
    push_mentions: false,
    // Help & Support
    email_support: true,
    feedback_consent: true,
    chat_support: true,
    survey_participation: true,
  });

  const [originalFormData, setOriginalFormData] = useState({});
  const [hasChanges, setHasChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // 2FA Setup modal state
  const [showTwoFactorSetup, setShowTwoFactorSetup] = useState(false);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [cropSrc, setCropSrc] = useState(null); // image src for crop modal
  const [twoFactorSetupData, setTwoFactorSetupData] = useState(null);
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [twoFactorBackupCode, setTwoFactorBackupCode] = useState('');
  const [showBackupCodes, setShowBackupCodes] = useState(false);

  // Password strength
  const [passwordStrength, setPasswordStrength] = useState(0);

  // Password visibility toggles
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Focus states for showing eye icon only on focus + filled
  const [focusedPasswordField, setFocusedPasswordField] = useState(null);

  // Track if password fields have been filled (for save button)
  const hasPasswordChanges = formData.current_password || formData.new_password || formData.confirm_password;

  // Initialize form data from store when profile/user loads
  useEffect(() => {
    if (profile) {
      setFormData(prev => ({
        ...prev,
        bio: profile.bio || '',
        location: profile.location || '',
        role: profile.role || '',
        experience_level: profile.experience_level || '',
        github_url: profile.github_url || '',
        linkedin_url: profile.linkedin_url || '',
        portfolio_url: profile.portfolio_url || '',
        website_url: profile.website_url || '',
        availability: profile.availability || '',
        headline: profile.headline || '',
        profile_visibility: profile.profile_visibility || 'public',
        message_permission: profile.message_permission || 'connections_only',
        show_email_public: profile.show_email_public || false,
      }));
    }
  }, [profile]);

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        age: user.age || '',
        gender: user.gender || '',
      }));
    }
  }, [user]);

  // Initialize form data from settings slice
  useEffect(() => {
    if (settingsProfile) {
      setFormData(prev => ({
        ...prev,
        bio: settingsProfile.bio || '',
        location: settingsProfile.location || '',
        role: settingsProfile.role || '',
        experience_level: settingsProfile.experience_level || '',
        github_url: settingsProfile.github_url || '',
        linkedin_url: settingsProfile.linkedin_url || '',
        portfolio_url: settingsProfile.portfolio_url || '',
        website_url: settingsProfile.website_url || '',
        availability: settingsProfile.availability || '',
        headline: settingsProfile.headline || '',
        resume: settingsProfile.resume || '',
        profile_visibility: settingsProfile.profile_visibility || 'public',
        message_permission: settingsProfile.message_permission || 'connections_only',
        show_email_public: settingsProfile.show_email_public || false,
        show_phone_public: settingsProfile.show_phone_public || false,
        show_online_status: settingsProfile.show_online_status !== false,
        connection_request_permission: settingsProfile.connection_request_permission || 'connections_only',
        project_visibility: settingsProfile.project_visibility || 'public',
        search_engine_visibility: settingsProfile.search_engine_visibility !== false,
        show_age_public: settingsProfile.show_age_public || false,
        show_gender_public: settingsProfile.show_gender_public || false,
        // Load nested sections if available
        skills: settingsProfile.skills || [],
        experiences: settingsProfile.experiences || [],
        education: settingsProfile.education || [],
        projects: settingsProfile.portfolio_projects || [],
      }));
    }
  }, [settingsProfile]);

  useEffect(() => {
    if (account) {
      setFormData(prev => ({
        ...prev,
        full_name: account.full_name || '',
        username: account.username || '',
        email: account.email || '',
        pending_email: account.pending_email || '',
        phone_number: account.phone_number || '',
        date_of_birth: account.date_of_birth || '',
        profile_photo: account.profile_photo || '',
        email_verified: account.email_verified || false,
        is_deactivated: account.is_deactivated || false,
        deactivated_at: account.deactivated_at || '',
        date_joined: account.date_joined || '',
        age: account.age || '',
        gender: account.gender || '',
      }));
    }
  }, [account]);

  useEffect(() => {
    if (security) {
      setFormData(prev => ({
        ...prev,
        two_factor_enabled: security.two_factor_enabled || false,
      }));
    }
  }, [security]);

  useEffect(() => {
    if (notifications) {
      setFormData(prev => ({
        ...prev,
        email_new_message: notifications.email_direct_messages || false,
        email_connection_request: notifications.email_connection_requests || false,
        email_project_invite: notifications.email_project_invites || false,
        email_new_follower: notifications.email_follows || false,
        email_weekly_digest: notifications.email_weekly_digest || false,
        in_app_mentions: notifications.inapp_mentions || false,
        in_app_new_message: notifications.inapp_direct_messages || false,
        in_app_connection_accepted: notifications.inapp_connection_accepted || false,
        in_app_project_updates: notifications.inapp_project_updates || false,
        push_new_message: notifications.push_direct_messages || false,
        push_connection_request: false,
        push_mentions: notifications.push_mentions || false,
      }));
    }
  }, [notifications]);


  useEffect(() => {
    if (help) {
      setFormData(prev => ({
        ...prev,
        email_support: help.preferred_contact_method === 'email',
        feedback_consent: help.feedback_consent !== false,
        chat_support: help.preferred_contact_method !== 'email',
        survey_participation: help.survey_participation !== false,
      }));
    }
  }, [help]);

  // Selectors for security features
  const loginActivity = useSelector((state) => state.settings.loginActivity);
  const userSessions = useSelector((state) => state.settings.userSessions);
  const twoFactorSetup = useSelector((state) => state.settings.twoFactorSetup);
  const connectedApplications = useSelector((state) => state.settings.connectedApplications);
  const blockedUsers = useSelector((state) => state.settings.blockedUsers);
  const loginActivityLoading = useSelector((state) => state.settings.loginActivityLoading);
  const sessionsLoading = useSelector((state) => state.settings.sessionsLoading);
  const applicationsLoading = useSelector((state) => state.settings.applicationsLoading);
  const blockedUsersLoading = useSelector((state) => state.settings.blockedUsersLoading);

  // Fetch security features when security tab is active
  useEffect(() => {
    if (activeTab === 'security') {
      dispatch(fetchLoginActivity());
      dispatch(fetchUserSessions());
      dispatch(fetchConnectedApplications());
    }
  }, [activeTab, dispatch]);

  // Fetch blocked users when privacy tab is active
  useEffect(() => {
    if (activeTab === 'privacy') {
      dispatch(fetchBlockedUsers());
    }
  }, [activeTab, dispatch]);

  // Sync 2FA setup data when it arrives
  useEffect(() => {
    if (twoFactorSetup) {
      setTwoFactorSetupData(twoFactorSetup);
      setShowTwoFactorSetup(true);
      setTwoFactorToken('');
      setShowBackupCodes(true);
    }
  }, [twoFactorSetup]);

  // Check for changes
  useEffect(() => {
    if (Object.keys(originalFormData).length > 0) {
      const changed = Object.keys(formData).some((key) => {
        const current = formData[key];
        const original = originalFormData[key];
        if (typeof current === 'object' || typeof original === 'object') {
          return JSON.stringify(current) !== JSON.stringify(original);
        }
        return current !== original;
      });
      setHasChanges(changed);
    }
  }, [formData, originalFormData]);

  // Track original data when tab changes
  useEffect(() => {
    setOriginalFormData({ ...formData });
    setHasChanges(false);
    setSaveSuccess(false);
    // Clear alerts when switching tabs
    setDismissedAlerts({});
  }, [activeTab]);

  const handleChange = useCallback((e) => {
    const { name, value, type, checked, files } = e.target;

    // Handle file inputs
    if (type === 'file' && files && files.length > 0) {
      const file = files[0];

      // For profile photo, open crop modal instead of direct upload
      if (name === 'profile_photo') {
        const previewUrl = URL.createObjectURL(file);
        setCropSrc(previewUrl);
        return;
      }

      // For other files (resume, etc.), direct upload
      const previewUrl = URL.createObjectURL(file);
      setFormData((prev) => ({
        ...prev,
        [name]: previewUrl,
        // Store the actual file for upload
        [`${name}_file`]: file,
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }, []);

  const [avatarUploading, setAvatarUploading] = useState(false);

  const handleCroppedAvatar = async (croppedFile) => {
    console.log('[Settings] handleCroppedAvatar called, file size:', croppedFile.size);
    // Clean up the preview URL
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
    setPhotoMenuOpen(false);

    // Directly upload the cropped avatar to backend (like Profile page does)
    setAvatarUploading(true);
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('profile_photo', croppedFile);
      console.log('[Settings] Uploading profile_photo directly...');
      const savedAccount = await dispatch(updateAccountSettings(formDataToSend)).unwrap();
      console.log('[Settings] Profile photo uploaded successfully');
      dispatch(getMe());
      setFormData((previous) => ({
        ...previous,
        profile_photo: savedAccount.profile_photo || previous.profile_photo,
        profile_photo_file: null,
      }));
      // Refresh profile data to sync with Profile page
      await dispatch(fetchProfile());
      console.log('[Settings] fetchProfile succeeded after avatar upload');
      addToast({
        verb: 'system',
        description: 'Profile photo updated successfully!',
      });
    } catch (error) {
      console.error('[Settings] Failed to upload profile photo:', error);
      addToast({
        verb: 'system',
        description: 'Failed to update profile photo. Please try again.',
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    // Clean up any pending crop
    if (cropSrc) {
      URL.revokeObjectURL(cropSrc);
      setCropSrc(null);
    }
    setPhotoMenuOpen(false);
    setAvatarUploading(true);
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('profile_photo', '');
      console.log('[Settings] Removing profile_photo...');
      const updatedAccount = await dispatch(updateAccountSettings(formDataToSend)).unwrap();
      setFormData((previous) => ({
        ...previous,
        pending_email: updatedAccount.pending_email || '',
      }));
      console.log('[Settings] Profile photo removed successfully');
      // Refresh profile data to sync with Profile page
      await dispatch(fetchProfile());
      console.log('[Settings] fetchProfile succeeded after avatar removal');
      setFormData((prev) => ({
        ...prev,
        profile_photo: '',
        profile_photo_file: null,
      }));
      addToast({
        verb: 'system',
        description: 'Profile photo removed successfully!',
      });
    } catch (error) {
      console.error('[Settings] Failed to remove profile photo:', error);
      addToast({
        verb: 'system',
        description: 'Failed to remove profile photo. Please try again.',
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      if (activeTab === 'account') {
        // Update user data - use FormData for file uploads
        const formDataToSend = new FormData();
        formDataToSend.append('full_name', formData.full_name);
        formDataToSend.append('email', formData.email);
        formDataToSend.append('phone_number', formData.phone_number);
        if (formData.date_of_birth) {
          formDataToSend.append('date_of_birth', formData.date_of_birth);
        }
        if (formData.age) {
          formDataToSend.append('age', formData.age);
        }
        formDataToSend.append('gender', formData.gender || '');

        // Handle file uploads
        if (formData.profile_photo_file) {
          formDataToSend.append('profile_photo', formData.profile_photo_file);
          console.log('[Settings] Sending profile_photo file, size:', formData.profile_photo_file.size);
        }
        // Handle photo removal
        if (!formData.profile_photo && !formData.profile_photo_file) {
          formDataToSend.append('profile_photo', '');
        }

        console.log('[Settings] Calling updateAccountSettings...');
        await dispatch(updateAccountSettings(formDataToSend)).unwrap();
        console.log('[Settings] updateAccountSettings succeeded');
        dispatch(getMe());
        // Refresh profile data to sync with Profile page (includes user info)
        await dispatch(fetchProfile());
        console.log('[Settings] fetchProfile succeeded');
        setSaveSuccess(true);
      } else if (activeTab === 'profile') {
        // Update profile data - include all profile sections
        const profileData = {
          bio: formData.bio,
          location: formData.location,
          role: formData.role,
          experience_level: formData.experience_level,
          github_url: formData.github_url,
          linkedin_url: formData.linkedin_url,
          portfolio_url: formData.portfolio_url,
          website_url: formData.website_url,
          availability: formData.availability,
          headline: formData.headline,
          profile_visibility: formData.profile_visibility,
          message_permission: formData.message_permission,
          show_email_public: formData.show_email_public,
          // Nested sections
          skills: formData.skills?.filter(s => s.name?.trim()) || [],
          experiences: formData.experiences?.filter(e => e.title?.trim() || e.company?.trim()) || [],
          education: formData.education?.filter(e => e.school?.trim()) || [],
          portfolio_projects: formData.projects?.filter(p => p.title?.trim()) || [],
        };

        // Handle resume file upload
        if (formData.resume_file) {
          const formDataToSend = new FormData();
          Object.entries(profileData).forEach(([key, value]) => {
            if (Array.isArray(value)) {
              formDataToSend.append(key, JSON.stringify(value));
            } else {
              formDataToSend.append(key, value);
            }
          });
          formDataToSend.append('resume', formData.resume_file);
          await dispatch(updateProfileSettings(formDataToSend)).unwrap();
        } else {
          await dispatch(updateProfileSettings(profileData)).unwrap();
        }
        // Refresh profile data to sync with Profile page
        await dispatch(fetchProfile());
        setSaveSuccess(true);
      } else if (activeTab === 'privacy') {
        // Update privacy settings on profile
        await dispatch(updateProfileSettings({
          profile_visibility: formData.profile_visibility,
          message_permission: formData.message_permission,
          show_email_public: formData.show_email_public,
          show_phone_public: formData.show_phone_public,
          show_online_status: formData.show_online_status,
          connection_request_permission: formData.connection_request_permission,
          project_visibility: formData.project_visibility,
          search_engine_visibility: formData.search_engine_visibility,
          show_age_public: formData.show_age_public,
          show_gender_public: formData.show_gender_public,
        })).unwrap();
        // Refresh profile data to sync with Profile page
        await dispatch(fetchProfile());
        addToast({
          verb: 'system',
          description: 'Privacy settings saved successfully!',
        });
      } else if (activeTab === 'notifications') {
        // Update notification preferences
        await dispatch(updateNotificationSettings({
          email_direct_messages: formData.email_new_message,
          email_connection_requests: formData.email_connection_request,
          email_project_invites: formData.email_project_invite,
          email_follows: formData.email_new_follower,
          email_weekly_digest: formData.email_weekly_digest,
          inapp_mentions: formData.in_app_mentions,
          inapp_direct_messages: formData.in_app_new_message,
          inapp_connection_accepted: formData.in_app_connection_accepted,
          inapp_project_updates: formData.in_app_project_updates,
          push_direct_messages: formData.push_new_message,
          push_mentions: formData.push_mentions,
        })).unwrap();
        setSaveSuccess(true);
      } else if (activeTab === 'security') {
        await dispatch(updateSecuritySettings({
          two_factor_enabled: formData.two_factor_enabled,
        })).unwrap();
        // Handle password change
        if (formData.new_password || formData.current_password || formData.confirm_password) {
          if (formData.new_password !== formData.confirm_password) {
            throw new Error('New password and confirmation do not match');
          }
          await axiosInstance.post('/auth/me/password/', {
            current_password: formData.current_password,
            new_password: formData.new_password,
            confirm_password: formData.confirm_password,
          });
          setFormData(prev => ({ ...prev, current_password: '', new_password: '', confirm_password: '' }));
          addToast({
            verb: 'system',
            description: 'Password changed successfully!',
          });
        }
      } else if (activeTab === 'help') {
        // Save help & support preferences via settings slice
        const preferredContactMethod = formData.email_support ? 'email' : 'email';
        await dispatch(updateHelpSettings({
          preferred_contact_method: preferredContactMethod,
          feedback_consent: formData.feedback_consent,
          survey_participation: formData.survey_participation,
        })).unwrap();
        setSaveSuccess(true);
      }

      setOriginalFormData({ ...formData });
      setHasChanges(false);
    } catch (error) {
      console.error('Save error:', error);
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({ ...originalFormData });
    setHasChanges(false);
    setSaveSuccess(false);
    setDismissedAlerts({});
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const [deleteAccountError, setDeleteAccountError] = useState('');
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [deleteAccountReason, setDeleteAccountReason] = useState('');
  const [deleteAccountLoading, setDeleteAccountLoading] = useState(false);
  const [showDeleteAccountPassword, setShowDeleteAccountPassword] = useState(false);
  const [focusedDeletePasswordField, setFocusedDeletePasswordField] = useState(null);
  const [showDeactivateAccountModal, setShowDeactivateAccountModal] = useState(false);
  const [deactivateAccountPassword, setDeactivateAccountPassword] = useState('');
  const [deactivateAccountError, setDeactivateAccountError] = useState('');
  const [deactivateAccountLoading, setDeactivateAccountLoading] = useState(false);
  const [showDeactivateAccountPassword, setShowDeactivateAccountPassword] = useState(false);

  const deleteReasons = [
    'Found a better alternative',
    'Privacy concerns',
    'Not using the platform anymore',
    'Technical issues',
    'Account security concerns',
    'Other',
  ];

  const handleDeleteAccount = async (e) => {
    e?.preventDefault();
    if (!deleteAccountPassword || !deleteAccountReason) return;

    setDeleteAccountLoading(true);
    setDeleteAccountError('');

    try {
      // Use the correct endpoint /auth/me/delete/ with password and reason in request body
      await axiosInstance.delete('/auth/me/delete/', {
        data: {
          password: deleteAccountPassword,
          reason: deleteAccountReason,
        },
      });
      dispatch(logout());
      navigate('/');
    } catch (error) {
      console.error('Delete account error:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.detail || error.response?.data?.message || 'Failed to delete account. Please try again.';
      setDeleteAccountError(errorMessage);
    } finally {
      setDeleteAccountLoading(false);
    }
  };

  const openDeleteAccountModal = () => {
    setDeleteAccountPassword('');
    setDeleteAccountReason('');
    setDeleteAccountError('');
    setShowDeleteAccountPassword(false);
    setFocusedDeletePasswordField(null);
    setShowDeleteAccountModal(true);
  };

  const openDeactivateAccountModal = () => {
    setDeactivateAccountPassword('');
    setDeactivateAccountError('');
    setShowDeactivateAccountPassword(false);
    setShowDeactivateAccountModal(true);
  };

  const closeDeactivateAccountModal = () => {
    if (deactivateAccountLoading) return;
    setShowDeactivateAccountModal(false);
    setDeactivateAccountPassword('');
    setDeactivateAccountError('');
    setShowDeactivateAccountPassword(false);
  };

  const handleDeactivateAccount = async (e) => {
    e?.preventDefault();
    if (!deactivateAccountPassword) return;

    setDeactivateAccountLoading(true);
    setDeactivateAccountError('');
    try {
      await axiosInstance.patch('/auth/me/deactivate/', {
        password: deactivateAccountPassword,
      });
      dispatch(clearAuth());
      setDeactivateAccountPassword('');
      setShowDeactivateAccountModal(false);
      navigate('/login');
    } catch (error) {
      console.error('Deactivate account error:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.detail || error.response?.data?.message || 'Failed to deactivate account. Please try again.';
      setDeactivateAccountError(errorMessage);
      setDeactivateAccountPassword('');
      setShowDeactivateAccountPassword(false);
    } finally {
      setDeactivateAccountLoading(false);
    }
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  };

  // Password strength calculation
  const calculatePasswordStrength = (password) => {
    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (password.length >= 12) strength += 1;
    if (/[A-Z]/.test(password)) strength += 1;
    if (/[a-z]/.test(password)) strength += 1;
    if (/[0-9]/.test(password)) strength += 1;
    if (/[^A-Za-z0-9]/.test(password)) strength += 1;
    return Math.min(strength, 5);
  };

  // Password strength label
  const getPasswordStrengthLabel = (strength) => {
    const labels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
    const colors = ['text-red-500', 'text-orange-500', 'text-amber-500', 'text-lime-500', 'text-emerald-500', 'text-emerald-600'];
    const bgColors = ['bg-red-500', 'bg-orange-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500', 'bg-emerald-600'];
    return { label: labels[strength] || '', color: colors[strength] || '', bgColor: bgColors[strength] || '' };
  };

  // 2FA Handlers
  const handleVerify2FA = async (e) => {
    e.preventDefault();
    if (!twoFactorToken && !twoFactorBackupCode) return;
    try {
      await dispatch(verifyTwoFactor({ token: twoFactorToken || undefined, backup_code: twoFactorBackupCode || undefined })).unwrap();
      setShowTwoFactorSetup(false);
      setTwoFactorSetupData(null);
      setTwoFactorToken('');
      setTwoFactorBackupCode('');
      setShowBackupCodes(false);
    } catch (error) {
      console.error('2FA verify error:', error);
    }
  };

  const handleCopyBackupCodes = () => {
    if (twoFactorSetupData?.backup_codes) {
      navigator.clipboard.writeText(twoFactorSetupData.backup_codes.join('\n'));
      alert('Backup codes copied to clipboard!');
    }
  };

  const handleDownloadBackupCodes = () => {
    if (twoFactorSetupData?.backup_codes) {
      const blob = new Blob([twoFactorSetupData.backup_codes.join('\n')], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'devconnect-backup-codes.txt';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    if (!window.confirm('Are you sure you want to revoke this session?')) return;
    try {
      await dispatch(revokeSession(sessionId)).unwrap();
      dispatch(fetchUserSessions());
    } catch (error) {
      console.error('Revoke session error:', error);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!window.confirm('Are you sure you want to revoke all other sessions?')) return;
    try {
      await dispatch(revokeAllSessions()).unwrap();
      dispatch(fetchUserSessions());
    } catch (error) {
      console.error('Revoke all sessions error:', error);
    }
  };

  const handleLogoutAllDevices = async () => {
    if (!window.confirm('Are you sure you want to log out from all devices? This will revoke all sessions including the current one.')) return;
    try {
      await dispatch(logoutAllDevices()).unwrap();
      dispatch(logout());
      navigate('/login');
    } catch (error) {
      console.error('Logout all devices error:', error);
    }
  };

  const handleRevokeApplication = async (appId) => {
    if (!window.confirm('Are you sure you want to revoke this application?')) return;
    try {
      await dispatch(revokeConnectedApplication(appId)).unwrap();
      dispatch(fetchConnectedApplications());
    } catch (error) {
      console.error('Revoke application error:', error);
    }
  };

  const handleBlockUser = async (userId) => {
    if (!window.confirm('Are you sure you want to block this user?')) return;
    try {
      await dispatch(blockUser(userId)).unwrap();
      dispatch(fetchBlockedUsers());
    } catch (error) {
      console.error('Block user error:', error);
    }
  };

  const handleUnblockUser = async (blockedId) => {
    if (!window.confirm('Are you sure you want to unblock this user?')) return;
    try {
      await dispatch(unblockUser(blockedId)).unwrap();
      dispatch(fetchBlockedUsers());
      addToast({
        verb: 'system',
        description: 'User unblocked successfully!',
      });
    } catch (error) {
      console.error('Unblock user error:', error);
      addToast({
        verb: 'system',
        description: 'Failed to unblock user. Please try again.',
      });
    }
  };

  const formatDeviceInfo = (deviceInfo) => {
    if (!deviceInfo) return 'Unknown device';
    const parts = [];
    if (deviceInfo.browser) parts.push(deviceInfo.browser);
    if (deviceInfo.os) parts.push(deviceInfo.os);
    if (deviceInfo.device_type) parts.push(deviceInfo.device_type.charAt(0).toUpperCase() + deviceInfo.device_type.slice(1));
    return parts.join(' • ') || 'Unknown device';
  };

  const formatLocation = (location, ip) => {
    if (location && location !== 'Unknown Location') return location;
    return ip || 'Unknown location';
  };

  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

// Theme options for radio cards
  const themeOptions = [
    { value: 'light', icon: Sun, label: 'Light', desc: 'Always use light mode' },
    { value: 'dark', icon: Moon, label: 'Dark', desc: 'Always use dark mode' },
    { value: 'system', icon: Monitor, label: 'System', desc: 'Match your OS setting' },
  ];

  const fontSizeOptions = [
    { value: 'small', label: 'Small', desc: 'Compact text' },
    { value: 'medium', label: 'Medium', desc: 'Default size' },
    { value: 'large', label: 'Large', desc: 'Larger text for readability' },
  ];

  const densityOptions = [
    { value: 'compact', label: 'Compact', desc: 'More content on screen' },
    { value: 'comfortable', label: 'Comfortable', desc: 'Balanced spacing' },
    { value: 'spacious', label: 'Spacious', desc: 'More breathing room' },
  ];

  const RadioCard = ({ value, icon: Icon, label, desc, checked, onChange, name }) => (
    <label className={`flex flex-col items-center gap-2.5 rounded-lg border p-4 text-center cursor-pointer transition-all max-sm:flex-row max-sm:gap-3.5 max-sm:p-3.5 max-sm:text-left ${
      checked
        ? 'border-brand bg-brand-light'
        : 'border-slate-200 hover:border-brand/30 hover:bg-slate-50/50'
    }`}>
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <Icon size={28} className={`shrink-0 ${checked ? 'text-brand-dark' : 'text-slate-500'}`} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5 sm:items-center sm:gap-2.5">
        <span className="font-medium text-slate-900">{label}</span>
        <p className="text-xs text-slate-400">{desc}</p>
      </div>
    </label>
  );

  return (
    <div className="dc-settings min-h-screen bg-[#F7F9FB]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="flex h-14 lg:h-16 items-center justify-between gap-2 sm:gap-4">
            {/* Back Button */}
            <button
              onClick={handleBack}
              type="button"
              className="flex h-10 w-10 sm:w-auto shrink-0 items-center justify-center gap-2 rounded-full sm:rounded-lg sm:px-3 sm:py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
              aria-label="Go back"
            >
              <ArrowLeft size={20} />
              <span className="hidden sm:inline">Back</span>
            </button>

            {/* Page Title */}
            <div className="min-w-0 flex-1 text-center">
              <h1 className="flex items-center justify-center gap-2 text-base lg:text-xl font-bold tracking-tight text-slate-900">
                <SettingsIcon size={20} className="text-brand" />
                Settings
              </h1>
              <p className="truncate text-[11px] font-medium leading-tight text-slate-500 lg:hidden">{currentTab.label}</p>
            </div>

            {/* Menu button (phone / tablet) and spacer (desktop) */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() => setNavOpen(true)}
              aria-label="Open settings menu"
              aria-expanded={navOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-800 active:bg-slate-100 lg:hidden"
            >
              <HamburgerIcon size={24} />
            </motion.button>
            <div className="hidden w-10 shrink-0 lg:flex" />
          </div>
        </div>
      </header>

      {/* Phone / tablet: menu drawer (the sidebar is desktop only) */}
      <AnimatePresence>
        {navOpen && (
          <motion.div
            key="settings-drawer"
            variants={navRoot}
            initial="closed"
            animate="open"
            exit="closed"
            className="fixed inset-0 z-[90] !max-h-none lg:hidden"
            style={{ height: '100dvh' }}
            role="dialog"
            aria-modal="true"
            aria-label="Settings menu"
          >
            <motion.button type="button" aria-label="Close menu" variants={navBackdrop} className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setNavOpen(false)} />
            <motion.aside variants={navPanel} className="absolute inset-y-0 right-0 flex h-full w-[86%] max-w-[360px] flex-col bg-white shadow-2xl">
              <motion.div variants={navItem} className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 pl-4 pr-3">
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">Settings</span>
                <motion.button
                  type="button"
                  variants={navClose}
                  whileTap={{ rotate: 90, scale: 0.85 }}
                  onClick={() => setNavOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:bg-slate-200"
                >
                  <X size={20} />
                </motion.button>
              </motion.div>

              <div className="flex-1 overflow-y-auto px-3 pb-3 pt-3">
                <nav aria-label="Settings sections" className="grid gap-1">
                  {TABS.map(({ id, label, icon: Icon, description }) => {
                    const active = activeTab === id;
                    return (
                      <motion.div key={id} variants={navItem}>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-controls={`${id}-panel`}
                          onClick={() => { setActiveTab(id); setNavOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${active ? 'bg-brand-light text-brand-dark' : 'text-slate-700 active:bg-slate-100'}`}
                        >
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-brand text-white' : 'bg-slate-100 text-slate-500'}`}>
                            <Icon size={19} aria-hidden="true" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold">{label}</span>
                            <span className="block truncate text-xs text-slate-400">{description}</span>
                          </span>
                          {active && <Check size={18} className="shrink-0 text-brand" />}
                        </button>
                      </motion.div>
                    );
                  })}
                </nav>

                <motion.p variants={navItem} className="mb-1 mt-5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Go to</motion.p>
                <div className="grid gap-1">
                  {[
                    { to: '/', label: 'Home', icon: House },
                    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
                    { to: '/developers', label: 'Developers', icon: Users },
                    { to: '/projects', label: 'Projects', icon: FolderGit2 },
                    { to: '/messages', label: 'Messages', icon: MessageSquare },
                  ].map(({ to, label, icon: Icon }) => (
                    <motion.div key={to} variants={navItem}>
                      <button
                        type="button"
                        onClick={() => { setNavOpen(false); navigate(to); }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] font-semibold text-slate-700 active:bg-slate-100"
                      >
                        <Icon size={19} className="text-slate-400" aria-hidden="true" />
                        <span className="flex-1">{label}</span>
                        <ChevronRight size={16} className="text-slate-300" />
                      </button>
                    </motion.div>
                  ))}
                </div>
              </div>

              <motion.div variants={navItem} className="shrink-0 border-t border-slate-100 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                <button type="button" onClick={() => { setNavOpen(false); handleLogout(); }} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-rose-600 active:bg-rose-50">
                  <LogOut size={17} /> Log out
                </button>
              </motion.div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4 lg:py-8">
        <div className="grid grid-cols-1 gap-4 lg:gap-6 lg:grid-cols-[280px_1fr]">
          {/* Sidebar Navigation */}
          <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start">
            <nav className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card" aria-label="Settings sections">
              <ul className="flex flex-col gap-1" role="list">
                {TABS.map(({ id, label, icon: Icon, description }) => (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => setActiveTab(id)}
                      role="tab"
                      aria-selected={activeTab === id}
                      aria-controls={`${id}-panel`}
                      className={`flex w-full items-start gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        activeTab === id
                          ? 'bg-brand-light text-brand-dark'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <div className="flex shrink-0 mt-0.5">
                        <Icon size={18} aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <div className="truncate">{label}</div>
                        <div className="text-xs text-slate-400 truncate">{description}</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Quick help card */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
              <div className="flex items-start gap-3">
                <div className="flex shrink-0 items-center justify-center h-8 w-8 rounded-lg bg-blue-50 text-blue-500">
                  <Info size={18} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Changes are saved per section</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Click "Save Changes" in each tab to persist your settings.
                  </p>
                </div>
              </div>
            </div>

            {/* Save status indicator */}
            {hasChanges && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-center gap-2 text-amber-800">
                  <AlertCircle size={18} />
                  <span className="text-sm font-medium">You have unsaved changes</span>
                </div>
              </div>
            )}
          </aside>

          {/* Content Panels */}
          <div className="min-w-0">
            {hasChanges && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-medium text-amber-800 lg:hidden">
                <AlertCircle size={16} className="shrink-0" /> You have unsaved changes
              </div>
            )}
            {/* Account Settings Tab */}
            <div id="account-panel" role="tabpanel" aria-labelledby="account-tab" className="dc-tab-in" hidden={activeTab !== 'account'}>
              <SectionCard
                title="Account Settings"
                description="Manage your basic account information"
                icon={User}
              >
                <form onSubmit={handleSave} className="space-y-6">
                  <fieldset className="space-y-5">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Profile Photo</legend>

                    <div className="flex flex-col items-center gap-4">
                      <div className="relative">
                        <div className="relative w-28 h-28 rounded-full overflow-hidden bg-slate-100 border-2 border-slate-200">
                          {formData.profile_photo ? (
                            <img src={formData.profile_photo} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-full h-full text-slate-400 flex items-center justify-center" size={56} />
                          )}
                        </div>
                        {/* Three dots menu */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setPhotoMenuOpen(!photoMenuOpen)}
                            className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-500 shadow-lg hover:bg-slate-50 hover:text-slate-700 transition-colors"
                            aria-label="Photo options"
                            aria-expanded={photoMenuOpen}
                          >
                            <MoreHorizontal size={18} />
                          </button>
                          {photoMenuOpen && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setPhotoMenuOpen(false)} />
                              <div className="absolute right-0 bottom-full z-50 mb-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg2 animate-in slide-in-from-bottom-2 duration-150">
                                {!formData.profile_photo ? (
                                  <label className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-brand-light hover:text-brand-dark cursor-pointer">
                                    <Image size={16} className="text-slate-400" />
                                    Add Profile Photo
                                    <input type="file" name="profile_photo" accept="image/*" onChange={handleChange} className="sr-only" />
                                  </label>
                                ) : (
                                  <>
                                    <label className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-brand-light hover:text-brand-dark cursor-pointer">
                                      <Image size={16} className="text-slate-400" />
                                      Change Photo
                                      <input type="file" name="profile_photo" accept="image/*" onChange={handleChange} className="sr-only" />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={handleRemovePhoto}
                                      className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 hover:text-red-700"
                                    >
                                      <Trash2 size={16} /> Delete Photo
                                    </button>
                                  </>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 text-center">JPG, PNG up to 5MB</p>
                    </div>
                  </fieldset>

                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Basic Information</legend>

                    <Field label="Full Name" required>
                      <input
                        type="text"
                        name="full_name"
                        value={formData.full_name}
                        onChange={handleChange}
                        required
                        placeholder="Your full name"
                        className={fieldClasses}
                      />
                    </Field>

                    <Field label="Username" required>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">@</span>
                        <input
                          type="text"
                          name="username"
                          value={formData.username}
                          onChange={handleChange}
                          required
                          placeholder="yourusername"
                          className={fieldClasses}
                        />
                      </div>
                      <p className="text-xs text-slate-400">This is your unique handle. Changing it will update your profile URL.</p>
                    </Field>

                    <Field label="Email Address" required>
                      <div className="flex items-center gap-2">
                        <input
                          type="email"
                          name="email"
                          value={formData.email}
                          onChange={handleChange}
                          required
                          className={`${fieldClasses} flex-1`}
                        />
                        {formData.email_verified && !formData.pending_email ? (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                            <CheckCircle size={12} /> Verified
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={sendVerificationEmail}
                            disabled={verifySending}
                            title="Email me a verification link"
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-100 disabled:opacity-60"
                          >
                            <AlertCircle size={12} /> {verifySending ? 'Sending…' : formData.pending_email ? 'Resend' : 'Verify'}
                          </button>
                        )}
                      </div>
                      {formData.pending_email && (
                        <p className="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300">
                          Verify {formData.pending_email} from the link we sent. Your current email stays active until verification.
                        </p>
                      )}
                    </Field>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label="Phone Number" hint="Optional">
                        <input
                          type="tel"
                          name="phone_number"
                          value={formData.phone_number}
                          onChange={handleChange}
                          placeholder="+1 (555) 000-0000"
                          className={fieldClasses}
                        />
                      </Field>
                      <Field label="Date of Birth" hint="Optional">
                        <input
                          type="date"
                          name="date_of_birth"
                          value={formData.date_of_birth}
                          onChange={handleChange}
                          className={fieldClasses}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label="Age" hint="Optional">
                        <input
                          type="number"
                          name="age"
                          value={formData.age}
                          onChange={handleChange}
                          min="13"
                          max="120"
                          placeholder="e.g., 25"
                          className={fieldClasses}
                        />
                      </Field>
                      <Field label="Gender" hint="Optional">
                        <select name="gender" value={formData.gender} onChange={handleChange} className={fieldClasses}>
                          <option value="">Select gender</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="non_binary">Non-binary</option>
                          <option value="prefer_not_to_say">Prefer not to say</option>
                          <option value="other">Other</option>
                        </select>
                      </Field>
                    </div>

                    <Field label="Account Created" hint="Read-only">
                      <input
                        type="text"
                        value={formData.date_joined ? new Date(formData.date_joined).toLocaleDateString() : '—'}
                        readOnly
                        className={`${fieldClasses} bg-slate-50 text-slate-500 cursor-not-allowed`}
                      />
                    </Field>
                  </fieldset>

                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Security</legend>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('security')}
                        className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-left transition-colors hover:border-brand/30 hover:bg-brand-light/50"
                      >
                        <Lock size={20} className="text-brand" />
                        <div>
                          <p className="font-medium text-slate-900">Change Password</p>
                          <p className="text-xs text-slate-500">Update your account password</p>
                        </div>
                      </button>
                    </div>
                  </fieldset>

                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Account Status</legend>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div className="flex shrink-0 items-center justify-center h-10 w-10 rounded-lg bg-red-100 text-red-500">
                            <PauseCircle size={20} aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-red-900">Deactivate Account</p>
                            <p className="mt-0.5 text-sm leading-snug text-red-700">Temporarily disable your account. You can reactivate anytime by logging in.</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={openDeactivateAccountModal}
                          className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors max-sm:h-11 max-sm:w-full"
                        >
                          Deactivate
                        </button>
                      </div>

                      <div className="flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50 p-4 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div className="flex shrink-0 items-center justify-center h-10 w-10 rounded-lg bg-red-200 text-red-600">
                            <Trash2 size={20} aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-red-900">Delete Account</p>
                            <p className="mt-0.5 text-sm leading-snug text-red-700">Permanently delete your account and all data. This action cannot be undone.</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={openDeleteAccountModal}
                          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors max-sm:h-11 max-sm:w-full"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </fieldset>

                  {/* Alerts */}
                  {settingsError && activeTab === 'account' && !dismissedAlerts.settingsError && (
                    <Alert type="error" dismissible onClose={() => setDismissedAlerts(d => ({ ...d, settingsError: true }))}>
                      {settingsError.message || 'Failed to load account settings'}
                    </Alert>
                  )}
                  {saveSuccess && activeTab === 'account' && (
                    <Alert type="success" dismissible onClose={() => setSaveSuccess(false)}>
                      Account settings saved successfully!
                    </Alert>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!hasChanges}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {settingsLoading || isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SectionCard>
            </div>

            {/* Profile Settings Tab */}
            <div id="profile-panel" role="tabpanel" aria-labelledby="profile-tab" className="dc-tab-in" hidden={activeTab !== 'profile'}>
              <SectionCard
                title="Profile Settings"
                description="Customize your public developer profile"
                icon={LayoutDashboard}
              >
                <form onSubmit={handleSave} onInvalidCapture={handleProfileInvalid} className="space-y-6 max-sm:space-y-4">
                  {/* Profile Preview (phone) */}
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white sm:hidden">
                    <div className="dc-dev-banner relative flex items-center gap-3 px-3.5 py-3.5">
                      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-md ring-4 ring-white">
                        {formData.profile_photo ? (
                          <img src={formData.profile_photo} alt="Preview" className="h-full w-full object-cover" />
                        ) : (
                          <User className="h-7 w-7 text-slate-400" />
                        )}
                      </div>
                      <div className="relative min-w-0 flex-1">
                        <p className="truncate text-[15px] font-extrabold leading-tight text-slate-900">{formData.full_name || formData.username || 'Your Name'}</p>
                        <p className="truncate text-xs text-slate-600">@{formData.username || 'username'}</p>
                      </div>
                      <span className="relative shrink-0 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-brand-dark shadow-sm">
                        {formData.profile_visibility === 'public' ? 'Public' : formData.profile_visibility === 'connections_only' ? 'Connections' : 'Private'}
                      </span>
                    </div>
                    <div className="space-y-2.5 px-3.5 py-3">
                      <p className="line-clamp-2 text-[13px] leading-snug text-slate-700">{formData.headline || formData.bio || 'Add a professional headline...'}</p>
                      {(formData.location || formData.role || formData.experience_level) && (
                        <div className="flex flex-wrap gap-1.5 text-xs font-medium text-brand-dark">
                          {formData.location && <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-1"><MapPin size={12} /> {formData.location}</span>}
                          {formData.role && <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-1"><Briefcase size={12} /> {formData.role.replace('_', ' ')}</span>}
                          {formData.experience_level && <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2.5 py-1 capitalize"><Award size={12} /> {formData.experience_level}</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Profile Preview (tablet / desktop) */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 max-sm:hidden">
                    <div className="flex items-center gap-3 mb-4">
                      <Star size={18} className="text-amber-500" />
                      <h4 className="font-semibold text-slate-900">Profile Preview</h4>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-brand-light text-brand font-medium">
                        {formData.profile_visibility === 'public' ? 'Public' : formData.profile_visibility === 'connections_only' ? 'Connections Only' : 'Private'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                      <div className="sm:col-span-1">
                        <div className="w-24 h-24 mx-auto rounded-full bg-slate-200 border-2 border-slate-300 overflow-hidden flex items-center justify-center">
                          {formData.profile_photo ? (
                            <img src={formData.profile_photo} alt="Preview" className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-12 h-12 text-slate-400" />
                          )}
                        </div>
                        <p className="mt-2 text-center text-sm font-medium text-slate-900">{formData.full_name || formData.username || 'Your Name'}</p>
                        <p className="text-center text-xs text-slate-500">@{formData.username || 'username'}</p>
                      </div>
                      <div className="sm:col-span-2 space-y-3">
                        <p className="text-slate-700">{formData.headline || 'Add a professional headline...'}</p>
                        <p className="text-slate-600 text-sm">{formData.bio || 'Tell people about yourself...'}</p>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                          {formData.location && <span className="flex items-center gap-1"><MapPin size={12} /> {formData.location}</span>}
                          {formData.role && <span className="flex items-center gap-1"><Briefcase size={12} /> {formData.role.replace('_', ' ')}</span>}
                          {formData.experience_level && <span className="flex items-center gap-1"><Award size={12} /> {formData.experience_level}</span>}
                        </div>
                        <div className="flex flex-wrap gap-3 text-sm text-brand hover:underline">
                          {formData.github_url && <a href={formData.github_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Github size={14} /> GitHub</a>}
                          {formData.linkedin_url && <a href={formData.linkedin_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Linkedin size={14} /> LinkedIn</a>}
                          {formData.portfolio_url && <a href={formData.portfolio_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><ExternalLink size={14} /> Portfolio</a>}
                          {formData.website_url && <a href={formData.website_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><Globe size={14} /> Website</a>}
                        </div>
                      </div>
                    </div>
                  </div>

                  <ProfileSection id="about" open={openSection === 'about'} onToggle={() => toggleSection('about')} icon={User} title="Professional Headline & About" mobileTitle="Headline & About" summary={formData.headline || 'Headline and bio'} first legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">

                    <Field label="Professional Headline" hint="A brief professional tagline (max 120 characters)">
                      <input
                        type="text"
                        name="headline"
                        value={formData.headline}
                        onChange={handleChange}
                        maxLength="120"
                        placeholder="e.g., Full Stack Developer | React, Node.js & Cloud Architecture"
                        className={fieldClasses}
                      />
                      <p className="text-right text-xs text-slate-400">{formData.headline.length}/120 characters</p>
                    </Field>

                    <Field label="About / Bio" hint="Tell people about yourself (max 500 characters)">
                      <textarea
                        name="bio"
                        value={formData.bio}
                        onChange={handleChange}
                        maxLength="500"
                        placeholder="Tell people about yourself, what you build, and what you're looking for"
                        rows="4"
                        className={fieldClasses}
                      />
                      <p className="text-right text-xs text-slate-400">{formData.bio.length}/500 characters</p>
                    </Field>
                  </ProfileSection>

                  <ProfileSection id="loc" open={openSection === 'loc'} onToggle={() => toggleSection('loc')} icon={MapPin} title="Location & Role" summary={[formData.location, formData.role && formData.role.replace('_', ' ')].filter(Boolean).join(' · ') || 'Location, role, availability'} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label="Location" hint="City, Country">
                        <input
                          type="text"
                          name="location"
                          value={formData.location}
                          onChange={handleChange}
                          placeholder="City, Country"
                          className={fieldClasses}
                        />
                      </Field>
                      <Field label="Role">
                        <select name="role" value={formData.role} onChange={handleChange} className={fieldClasses}>
                          <option value="">Select your role</option>
                          <option value="frontend">Frontend Developer</option>
                          <option value="backend">Backend Developer</option>
                          <option value="fullstack">Full Stack Developer</option>
                          <option value="devops">DevOps Engineer</option>
                          <option value="ai">AI/ML Engineer</option>
                          <option value="mobile">Mobile Developer</option>
                          <option value="uiux">UI/UX Designer</option>
                          <option value="student">Student</option>
                          <option value="professional">Professional</option>
                          <option value="other">Other</option>
                        </select>
                      </Field>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label="Experience Level">
                        <select
                          name="experience_level"
                          value={formData.experience_level}
                          onChange={handleChange}
                          className={fieldClasses}
                        >
                          <option value="">Select experience level</option>
                          <option value="beginner">Beginner</option>
                          <option value="intermediate">Intermediate</option>
                          <option value="advanced">Advanced</option>
                          <option value="expert">Expert</option>
                        </select>
                      </Field>
                      <Field label="Looking For">
                        <select
                          name="availability"
                          value={formData.availability}
                          onChange={handleChange}
                          className={fieldClasses}
                        >
                          <option value="">Select your preferences</option>
                          <option value="looking_for_teammates">Looking for Teammates</option>
                          <option value="looking_for_projects">Looking for Projects</option>
                          <option value="open_to_networking">Open to Networking</option>
                          <option value="looking_for_internship">Looking for Internship</option>
                          <option value="looking_for_job">Looking for Job</option>
                          <option value="open_source_contributor">Open Source Contributor</option>
                          <option value="freelance_collaboration">Freelance Collaboration</option>
                          <option value="not_looking">Not Currently Looking</option>
                        </select>
                      </Field>
                    </div>
                  </ProfileSection>

                  <ProfileSection id="skills" open={openSection === 'skills'} onToggle={() => toggleSection('skills')} icon={FileCode} title="Skills & Technologies" summary={`${formData.skills.filter((x) => x.name).length} skills`} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2" legendIcon={FileCode}>
                    <p className="text-sm text-slate-500 max-sm:hidden">Add your technical skills with proficiency levels</p>

                    <div className="space-y-3">
                      {formData.skills.map((skill, index) => (
                        <div key={index} className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50 max-sm:flex-wrap max-sm:gap-2">
                          <input
                            type="text"
                            value={skill.name}
                            onChange={(e) => {
                              const newSkills = [...formData.skills];
                              newSkills[index] = { ...newSkills[index], name: e.target.value };
                              setFormData(prev => ({ ...prev, skills: newSkills }));
                            }}
                            placeholder="Skill name (e.g., React, Python, AWS)"
                            className={`${fieldClasses} flex-1 max-sm:basis-full`}
                          />
                          <select
                            value={skill.proficiency || 'intermediate'}
                            onChange={(e) => {
                              const newSkills = [...formData.skills];
                              newSkills[index] = { ...newSkills[index], proficiency: e.target.value };
                              setFormData(prev => ({ ...prev, skills: newSkills }));
                            }}
                            className={`${fieldClasses} w-40 max-sm:min-w-0 max-sm:flex-1`}
                          >
                            <option value="beginner">Beginner</option>
                            <option value="intermediate">Intermediate</option>
                            <option value="advanced">Advanced</option>
                            <option value="expert">Expert</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              const newSkills = formData.skills.filter((_, i) => i !== index);
                              setFormData(prev => ({ ...prev, skills: newSkills }));
                            }}
                            className="text-red-500 hover:text-red-700 p-1 max-sm:flex max-sm:h-11 max-sm:w-11 max-sm:items-center max-sm:justify-center"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, skills: [...prev.skills, { name: '', proficiency: 'intermediate' }] }))}
                        className="flex items-center gap-2 text-sm font-medium text-brand hover:text-brand-dark"
                      >
                        <Plus size={18} /> Add Skill
                      </button>
                    </div>
                  </ProfileSection>

                  <ProfileSection id="exp" open={openSection === 'exp'} onToggle={() => toggleSection('exp')} icon={Briefcase} title="Experience" summary={`${formData.experiences.length} ${formData.experiences.length === 1 ? 'entry' : 'entries'}`} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2" legendIcon={Briefcase}>
                    <p className="text-sm text-slate-500 max-sm:hidden">Add your work experience (most recent first)</p>

                    <div className="space-y-4">
                      {formData.experiences.map((exp, index) => (
                        <ProfileEntry key={index} id={`exp-${index}`} open={openEntry === `exp-${index}`} onToggle={() => toggleEntry(`exp-${index}`)} label={`Experience #${index + 1}`} summary={[exp.title, exp.company].filter(Boolean).join(' · ')} onRemove={() => {
                                const newExps = formData.experiences.filter((_, i) => i !== index);
                                setFormData(prev => ({ ...prev, experiences: newExps }));
                              setOpenEntry(null);
                            }}>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Job Title">
                              <input
                                type="text"
                                value={exp.title}
                                onChange={(e) => {
                                  const newExps = [...formData.experiences];
                                  newExps[index] = { ...newExps[index], title: e.target.value };
                                  setFormData(prev => ({ ...prev, experiences: newExps }));
                                }}
                                placeholder="e.g., Senior Software Engineer"
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="Company">
                              <input
                                type="text"
                                value={exp.company}
                                onChange={(e) => {
                                  const newExps = [...formData.experiences];
                                  newExps[index] = { ...newExps[index], company: e.target.value };
                                  setFormData(prev => ({ ...prev, experiences: newExps }));
                                }}
                                placeholder="Company name"
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Field label="Employment Type">
                              <select
                                value={exp.employment_type || ''}
                                onChange={(e) => {
                                  const newExps = [...formData.experiences];
                                  newExps[index] = { ...newExps[index], employment_type: e.target.value };
                                  setFormData(prev => ({ ...prev, experiences: newExps }));
                                }}
                                className={fieldClasses}
                              >
                                <option value="">Select type</option>
                                <option value="full_time">Full-time</option>
                                <option value="part_time">Part-time</option>
                                <option value="internship">Internship</option>
                                <option value="freelance">Freelance</option>
                                <option value="contract">Contract</option>
                                <option value="self_employed">Self-employed</option>
                                <option value="volunteer">Volunteer</option>
                              </select>
                            </Field>
                            <Field label="Location">
                              <input
                                type="text"
                                value={exp.location || ''}
                                onChange={(e) => {
                                  const newExps = [...formData.experiences];
                                  newExps[index] = { ...newExps[index], location: e.target.value };
                                  setFormData(prev => ({ ...prev, experiences: newExps }));
                                }}
                                placeholder="City, Country / Remote"
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                          <div className="pf-grid-2 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Field label="Start Date">
                              <input
                                type="date"
                                value={exp.start_date || ''}
                                onChange={(e) => {
                                  const newExps = [...formData.experiences];
                                  newExps[index] = { ...newExps[index], start_date: e.target.value };
                                  setFormData(prev => ({ ...prev, experiences: newExps }));
                                }}
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="End Date">
                              <input
                                type="date"
                                value={exp.end_date || ''}
                                onChange={(e) => {
                                  const newExps = [...formData.experiences];
                                  newExps[index] = { ...newExps[index], end_date: e.target.value, is_current: false };
                                  setFormData(prev => ({ ...prev, experiences: newExps }));
                                }}
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="Current Role">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={exp.is_current || false}
                                  onChange={(e) => {
                                    const newExps = [...formData.experiences];
                                    newExps[index] = { ...newExps[index], is_current: e.target.checked, end_date: e.target.checked ? '' : exp.end_date };
                                    setFormData(prev => ({ ...prev, experiences: newExps }));
                                  }}
                                  className="h-4 w-4 text-brand"
                                />
                                <span className="text-sm text-slate-700">I currently work here</span>
                              </label>
                            </Field>
                          </div>
                          <Field label="Description">
                            <textarea
                              value={exp.description || ''}
                              onChange={(e) => {
                                const newExps = [...formData.experiences];
                                newExps[index] = { ...newExps[index], description: e.target.value };
                                setFormData(prev => ({ ...prev, experiences: newExps }));
                              }}
                              placeholder="Describe your responsibilities and achievements"
                              rows="3"
                              className={fieldClasses}
                            />
                          </Field>
                        </ProfileEntry>
                      ))}
                      <button
                        type="button"
                        onClick={() => { setOpenEntry(`exp-${formData.experiences.length}`); setFormData(prev => ({ ...prev, experiences: [...prev.experiences, { title: '', company: '', employment_type: '', location: '', start_date: '', end_date: '', is_current: false, description: '' }] })); }}
                        className="flex items-center gap-2 text-sm font-medium text-brand hover:text-brand-dark"
                      >
                        <Plus size={18} /> Add Experience
                      </button>
                    </div>
                  </ProfileSection>

                  <ProfileSection id="edu" open={openSection === 'edu'} onToggle={() => toggleSection('edu')} icon={GraduationCap} title="Education" summary={`${formData.education.length} ${formData.education.length === 1 ? 'entry' : 'entries'}`} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2" legendIcon={GraduationCap}>
                    <p className="text-sm text-slate-500 max-sm:hidden">Add your educational background</p>

                    <div className="space-y-4">
                      {formData.education.map((edu, index) => (
                        <ProfileEntry key={index} id={`edu-${index}`} open={openEntry === `edu-${index}`} onToggle={() => toggleEntry(`edu-${index}`)} label={`Education #${index + 1}`} summary={[edu.degree, edu.school].filter(Boolean).join(' · ')} onRemove={() => {
                                const newEdu = formData.education.filter((_, i) => i !== index);
                                setFormData(prev => ({ ...prev, education: newEdu }));
                              setOpenEntry(null);
                            }}>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="School / University">
                              <input
                                type="text"
                                value={edu.school}
                                onChange={(e) => {
                                  const newEdu = [...formData.education];
                                  newEdu[index] = { ...newEdu[index], school: e.target.value };
                                  setFormData(prev => ({ ...prev, education: newEdu }));
                                }}
                                placeholder="e.g., Stanford University"
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="Degree">
                              <input
                                type="text"
                                value={edu.degree || ''}
                                onChange={(e) => {
                                  const newEdu = [...formData.education];
                                  newEdu[index] = { ...newEdu[index], degree: e.target.value };
                                  setFormData(prev => ({ ...prev, education: newEdu }));
                                }}
                                placeholder="e.g., Bachelor of Science"
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Field of Study">
                              <input
                                type="text"
                                value={edu.field_of_study || ''}
                                onChange={(e) => {
                                  const newEdu = [...formData.education];
                                  newEdu[index] = { ...newEdu[index], field_of_study: e.target.value };
                                  setFormData(prev => ({ ...prev, education: newEdu }));
                                }}
                                placeholder="e.g., Computer Science"
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                          <div className="pf-grid-2 grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <Field label="Start Date">
                              <input
                                type="date"
                                value={edu.start_date || ''}
                                onChange={(e) => {
                                  const newEdu = [...formData.education];
                                  newEdu[index] = { ...newEdu[index], start_date: e.target.value };
                                  setFormData(prev => ({ ...prev, education: newEdu }));
                                }}
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="End Date">
                              <input
                                type="date"
                                value={edu.end_date || ''}
                                onChange={(e) => {
                                  const newEdu = [...formData.education];
                                  newEdu[index] = { ...newEdu[index], end_date: e.target.value };
                                  setFormData(prev => ({ ...prev, education: newEdu }));
                                }}
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="Grade / GPA">
                              <input
                                type="text"
                                value={edu.grade || ''}
                                onChange={(e) => {
                                  const newEdu = [...formData.education];
                                  newEdu[index] = { ...newEdu[index], grade: e.target.value };
                                  setFormData(prev => ({ ...prev, education: newEdu }));
                                }}
                                placeholder="e.g., 3.8/4.0"
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                          <Field label="Description">
                            <textarea
                              value={edu.description || ''}
                              onChange={(e) => {
                                const newEdu = [...formData.education];
                                newEdu[index] = { ...newEdu[index], description: e.target.value };
                                setFormData(prev => ({ ...prev, education: newEdu }));
                              }}
                              placeholder="Activities, honors, relevant coursework..."
                              rows="2"
                              className={fieldClasses}
                            />
                          </Field>
                        </ProfileEntry>
                      ))}
                      <button
                        type="button"
                        onClick={() => { setOpenEntry(`edu-${formData.education.length}`); setFormData(prev => ({ ...prev, education: [...prev.education, { school: '', degree: '', field_of_study: '', start_date: '', end_date: '', grade: '', description: '' }] })); }}
                        className="flex items-center gap-2 text-sm font-medium text-brand hover:text-brand-dark"
                      >
                        <Plus size={18} /> Add Education
                      </button>
                    </div>
                  </ProfileSection>

                  <ProfileSection id="proj" open={openSection === 'proj'} onToggle={() => toggleSection('proj')} icon={FolderOpen} title="Projects & Portfolio" summary={`${formData.projects.length} ${formData.projects.length === 1 ? 'project' : 'projects'}`} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2" legendIcon={FolderOpen}>
                    <p className="text-sm text-slate-500 max-sm:hidden">Showcase your projects and portfolio work</p>

                    <div className="space-y-4">
                      {formData.projects.map((proj, index) => (
                        <ProfileEntry key={index} id={`proj-${index}`} open={openEntry === `proj-${index}`} onToggle={() => toggleEntry(`proj-${index}`)} label={`Project #${index + 1}`} summary={proj.title} onRemove={() => {
                                const newProjs = formData.projects.filter((_, i) => i !== index);
                                setFormData(prev => ({ ...prev, projects: newProjs }));
                              setOpenEntry(null);
                            }}>
                          <Field label="Project Title">
                            <input
                              type="text"
                              value={proj.title}
                              onChange={(e) => {
                                const newProjs = [...formData.projects];
                                newProjs[index] = { ...newProjs[index], title: e.target.value };
                                setFormData(prev => ({ ...prev, projects: newProjs }));
                              }}
                              placeholder="e.g., E-commerce Platform with React & Node.js"
                              className={fieldClasses}
                            />
                          </Field>
                          <Field label="Description">
                            <textarea
                              value={proj.description || ''}
                              onChange={(e) => {
                                const newProjs = [...formData.projects];
                                newProjs[index] = { ...newProjs[index], description: e.target.value };
                                setFormData(prev => ({ ...prev, projects: newProjs }));
                              }}
                              placeholder="Describe the project, your role, and key features"
                              rows="3"
                              className={fieldClasses}
                            />
                          </Field>
                          <Field label="Technologies (comma-separated)">
                            <input
                              type="text"
                              value={proj.technologies ? proj.technologies.join(', ') : ''}
                              onChange={(e) => {
                                const newProjs = [...formData.projects];
                                newProjs[index] = { ...newProjs[index], technologies: e.target.value.split(',').map(t => t.trim()).filter(Boolean) };
                                setFormData(prev => ({ ...prev, projects: newProjs }));
                              }}
                              placeholder="React, Node.js, PostgreSQL, AWS, Docker"
                              className={fieldClasses}
                            />
                          </Field>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Project URL">
                              <input
                                type="url"
                                value={proj.project_url || ''}
                                onChange={(e) => {
                                  const newProjs = [...formData.projects];
                                  newProjs[index] = { ...newProjs[index], project_url: e.target.value };
                                  setFormData(prev => ({ ...prev, projects: newProjs }));
                                }}
                                placeholder="https://your-project.com"
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="Repository URL">
                              <input
                                type="url"
                                value={proj.repo_url || ''}
                                onChange={(e) => {
                                  const newProjs = [...formData.projects];
                                  newProjs[index] = { ...newProjs[index], repo_url: e.target.value };
                                  setFormData(prev => ({ ...prev, projects: newProjs }));
                                }}
                                placeholder="https://github.com/username/repo"
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                          <div className="pf-grid-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="Start Date">
                              <input
                                type="date"
                                value={proj.start_date || ''}
                                onChange={(e) => {
                                  const newProjs = [...formData.projects];
                                  newProjs[index] = { ...newProjs[index], start_date: e.target.value };
                                  setFormData(prev => ({ ...prev, projects: newProjs }));
                                }}
                                className={fieldClasses}
                              />
                            </Field>
                            <Field label="End Date">
                              <input
                                type="date"
                                value={proj.end_date || ''}
                                onChange={(e) => {
                                  const newProjs = [...formData.projects];
                                  newProjs[index] = { ...newProjs[index], end_date: e.target.value };
                                  setFormData(prev => ({ ...prev, projects: newProjs }));
                                }}
                                className={fieldClasses}
                              />
                            </Field>
                          </div>
                        </ProfileEntry>
                      ))}
                      <button
                        type="button"
                        onClick={() => { setOpenEntry(`proj-${formData.projects.length}`); setFormData(prev => ({ ...prev, projects: [...prev.projects, { title: '', description: '', technologies: [], project_url: '', repo_url: '', start_date: '', end_date: '' }] })); }}
                        className="flex items-center gap-2 text-sm font-medium text-brand hover:text-brand-dark"
                      >
                        <Plus size={18} /> Add Project
                      </button>
                    </div>
                  </ProfileSection>

                  <ProfileSection id="links" open={openSection === 'links'} onToggle={() => toggleSection('links')} icon={Link2} title="Social & Professional Links" mobileTitle="Social links" summary={`${[formData.github_url, formData.linkedin_url, formData.portfolio_url, formData.website_url].filter(Boolean).length} of 4 added`} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2" legendIcon={Link2}>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <Field label="GitHub URL" hint="https://github.com/username">
                        <input
                          type="url"
                          name="github_url"
                          value={formData.github_url}
                          onChange={handleChange}
                          placeholder="https://github.com/username"
                          className={fieldClasses}
                        />
                      </Field>
                      <Field label="LinkedIn URL" hint="https://linkedin.com/in/username">
                        <input
                          type="url"
                          name="linkedin_url"
                          value={formData.linkedin_url}
                          onChange={handleChange}
                          placeholder="https://linkedin.com/in/username"
                          className={fieldClasses}
                        />
                      </Field>
                      <Field label="Portfolio URL" hint="https://yourportfolio.com">
                        <input
                          type="url"
                          name="portfolio_url"
                          value={formData.portfolio_url}
                          onChange={handleChange}
                          placeholder="https://yourportfolio.com"
                          className={fieldClasses}
                        />
                      </Field>
                      <Field label="Website URL" hint="https://yourwebsite.com">
                        <input
                          type="url"
                          name="website_url"
                          value={formData.website_url}
                          onChange={handleChange}
                          placeholder="https://yourwebsite.com"
                          className={fieldClasses}
                        />
                      </Field>
                    </div>
                  </ProfileSection>

                  <ProfileSection id="resume" open={openSection === 'resume'} onToggle={() => toggleSection('resume')} icon={FileText} title="Resume / CV Upload" mobileTitle="Resume / CV" summary={formData.resume ? 'Resume uploaded' : 'Not uploaded yet'} legendClass="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2" legendIcon={FileText}>
                    <p className="text-sm text-slate-500">Upload your resume (PDF format, max 5MB)</p>
                    <div className="flex items-center gap-4">
                      {formData.resume ? (
                        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 flex-1 max-sm:flex-wrap">
                          <FileText className="w-10 h-10 text-red-500 max-sm:h-8 max-sm:w-8" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 truncate">Current Resume</p>
                            <p className="text-xs text-slate-500">Click to replace or remove</p>
                          </div>
                          <div className="flex gap-2 max-sm:w-full">
                            <label className="rounded-lg border border-slate-200 px-3 py-1.5 max-sm:flex max-sm:h-10 max-sm:flex-1 max-sm:items-center max-sm:justify-center text-sm font-medium text-slate-700 cursor-pointer hover:bg-slate-50 transition-colors">
                              Replace
                              <input type="file" name="resume" accept=".pdf" onChange={handleChange} className="sr-only" />
                            </label>
                            <button type="button" onClick={() => setFormData(prev => ({ ...prev, resume: '', resume_file: null }))} className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-100 transition-colors max-sm:h-10 max-sm:flex-1">Remove</button>
                          </div>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-slate-300 p-8 text-center cursor-pointer hover:border-brand hover:bg-brand-light/50 transition-colors flex-1 max-sm:gap-2 max-sm:p-5">
                          <FileText className="w-12 h-12 text-slate-400 max-sm:h-9 max-sm:w-9" />
                          <div>
                            <p className="font-medium text-slate-700">Upload Resume (PDF)</p>
                            <p className="text-xs text-slate-400">Drag and drop or click to select</p>
                          </div>
                          <input type="file" name="resume" accept=".pdf" onChange={handleChange} className="sr-only" />
                        </label>
                      )}
                    </div>
                  </ProfileSection>

                  {/* Alerts */}
                  {settingsError && activeTab === 'profile' && !dismissedAlerts.settingsError && (
                    <Alert type="error" dismissible onClose={() => setDismissedAlerts(d => ({ ...d, settingsError: true }))}>
                      {settingsError.message || 'Failed to load profile settings'}
                    </Alert>
                  )}
                  {saveSuccess && activeTab === 'profile' && (
                    <Alert type="success" dismissible onClose={() => setSaveSuccess(false)}>
                      Profile settings saved successfully!
                    </Alert>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!hasChanges}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {settingsLoading || isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SectionCard>
            </div>

            {/* Privacy Settings Tab */}
            <div id="privacy-panel" role="tabpanel" aria-labelledby="privacy-tab" className="dc-tab-in" hidden={activeTab !== 'privacy'}>
              <SectionCard
                title="Privacy Settings"
                description="Control who can see your information, contact you, and find your profile"
                icon={Shield}
              >
                <form onSubmit={handleSave} className="space-y-6">
                  {/* Profile Visibility Section */}
                  <fieldset className="space-y-5">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <Users size={16} className="text-slate-400" />
                      Profile Visibility
                    </legend>

                    <Field label="Profile Visibility">
                      <select
                        name="profile_visibility"
                        value={formData.profile_visibility}
                        onChange={handleChange}
                        className={fieldClasses}
                      >
                        <option value="public">Public — Visible to everyone on the internet</option>
                        <option value="connections_only">Connections only — Only your connections can see your profile</option>
                        <option value="private">Private — Only you can see your profile</option>
                      </select>
                      <p className="text-xs text-slate-400">Controls who can view your profile page and find you in search</p>
                    </Field>

                    <Field label="Search Engine Visibility">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          name="search_engine_visibility"
                          checked={formData.search_engine_visibility}
                          onChange={handleChange}
                          className="h-4 w-4 text-brand"
                        />
                        <div>
                          <p className="font-medium text-slate-900">Allow search engines to index your profile</p>
                          <p className="text-xs text-slate-400">When disabled, your profile won't appear in Google, Bing, etc.</p>
                        </div>
                      </label>
                    </Field>

                    <Field label="Show Online Status">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          name="show_online_status"
                          checked={formData.show_online_status}
                          onChange={handleChange}
                          className="h-4 w-4 text-brand"
                        />
                        <div>
                          <p className="font-medium text-slate-900">Show when you're online</p>
                          <p className="text-xs text-slate-400">Display a green indicator when you're active on DevConnect</p>
                        </div>
                      </label>
                    </Field>
                  </fieldset>

                  {/* Contact & Interaction Section */}
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <MessageSquare size={16} className="text-slate-400" />
                      Contact & Interaction
                    </legend>

                    <Field label="Who can send you connection requests">
                      <select
                        name="connection_request_permission"
                        value={formData.connection_request_permission}
                        onChange={handleChange}
                        className={fieldClasses}
                      >
                        <option value="anyone">Anyone</option>
                        <option value="connections_only">Connections of your connections</option>
                        <option value="none">No one</option>
                      </select>
                      <p className="text-xs text-slate-400">Controls who can send you connection requests</p>
                    </Field>

                    <Field label="Who can message you">
                      <select
                        name="message_permission"
                        value={formData.message_permission}
                        onChange={handleChange}
                        className={fieldClasses}
                      >
                        <option value="anyone">Anyone</option>
                        <option value="connections_only">Connections only</option>
                      </select>
                      <p className="text-xs text-slate-400">Who can send you direct messages</p>
                    </Field>

                    <Field label="Who can view your projects">
                      <select
                        name="project_visibility"
                        value={formData.project_visibility}
                        onChange={handleChange}
                        className={fieldClasses}
                      >
                        <option value="public">Public — Everyone</option>
                        <option value="connections_only">Connections only</option>
                        <option value="private">Only you</option>
                      </select>
                      <p className="text-xs text-slate-400">Controls visibility of your portfolio projects</p>
                    </Field>
                  </fieldset>

                  {/* Public Profile Information Section */}
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <Eye size={16} className="text-slate-400" />
                      Public Profile Information
                    </legend>
                    <p className="text-sm text-slate-500">Choose what personal information is visible on your public profile</p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            name="show_email_public"
                            checked={formData.show_email_public}
                            onChange={handleChange}
                            className="h-4 w-4 text-brand"
                          />
                          <div>
                            <p className="font-medium text-slate-900">Show email address</p>
                            <p className="text-xs text-slate-400">Display your email on your public profile</p>
                          </div>
                        </label>
                      </Field>

                      <Field>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            name="show_phone_public"
                            checked={formData.show_phone_public}
                            onChange={handleChange}
                            className="h-4 w-4 text-brand"
                          />
                          <div>
                            <p className="font-medium text-slate-900">Show phone number</p>
                            <p className="text-xs text-slate-400">Display your phone number on your public profile</p>
                          </div>
                        </label>
                      </Field>

                      <Field>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            name="show_age_public"
                            checked={formData.show_age_public}
                            onChange={handleChange}
                            className="h-4 w-4 text-brand"
                          />
                          <div>
                            <p className="font-medium text-slate-900">Show age</p>
                            <p className="text-xs text-slate-400">Display your age on your public profile</p>
                          </div>
                        </label>
                      </Field>

                      <Field>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            name="show_gender_public"
                            checked={formData.show_gender_public}
                            onChange={handleChange}
                            className="h-4 w-4 text-brand"
                          />
                          <div>
                            <p className="font-medium text-slate-900">Show gender</p>
                            <p className="text-xs text-slate-400">Display your gender on your public profile</p>
                          </div>
                        </label>
                      </Field>
                    </div>
                  </fieldset>

                  {/* Blocked Users Section */}
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <UserX size={16} className="text-slate-400" />
                      Blocked Users
                    </legend>
                    <p className="text-sm text-slate-500">Manage users you've blocked. Blocked users cannot view your profile, message you, or send connection requests.</p>
                    <BlockedUsers />
                  </fieldset>

                  <Alert type="info">
                    <p className="text-sm">Privacy settings are saved when you click "Save Changes" below. Private data (email, phone, age, gender) is never exposed on your public profile unless you explicitly enable the corresponding option above.</p>
                  </Alert>

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!hasChanges}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SectionCard>
            </div>

            {/* Security Settings Tab */}
            <div id="security-panel" role="tabpanel" aria-labelledby="security-tab" className="dc-tab-in" hidden={activeTab !== 'security'}>
              <SectionCard
                title="Security Settings"
                description="Manage your password, two-factor authentication, active sessions, and connected applications"
                icon={Lock}
              >
                <form onSubmit={handleSave} className="space-y-6">
                  {/* Change Password Section */}
                  <fieldset className="space-y-5">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Change Password</legend>

                    <Alert type="info">
                      <div className="space-y-1.5">
                        <p className="font-medium">For security reasons, password change requires current password verification.</p>
                        <ul className="ml-4 list-disc space-y-1 text-sm">
                          <li>Enter your current password</li>
                          <li>Enter a new password (minimum 8 characters)</li>
                          <li>Confirm the new password</li>
                          <li>Submit to update your password securely</li>
                        </ul>
                      </div>
                    </Alert>

                    <Field label="Current Password">
                      <div className="relative">
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          name="current_password"
                          value={formData.current_password}
                          onChange={handleChange}
                          onFocus={() => setFocusedPasswordField('current')}
                          onBlur={() => setFocusedPasswordField(null)}
                          autoComplete="current-password"
                          className={`${fieldClasses} pr-12`}
                        />
                        {(focusedPasswordField === 'current' || formData.current_password) && formData.current_password && (
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-opacity"
                            aria-label={showCurrentPassword ? 'Hide password' : 'Show password'}
                          >
                            {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        )}
                      </div>
                    </Field>
                    <Field label="New Password" hint="Minimum 8 characters">
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          name="new_password"
                          value={formData.new_password}
                          onChange={(e) => {
                            handleChange(e);
                            setPasswordStrength(calculatePasswordStrength(e.target.value));
                          }}
                          onFocus={() => setFocusedPasswordField('new')}
                          onBlur={() => setFocusedPasswordField(null)}
                          minLength="8"
                          autoComplete="new-password"
                          className={`${fieldClasses} pr-12`}
                        />
                        {(focusedPasswordField === 'new' || formData.new_password) && formData.new_password && (
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-opacity"
                            aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          >
                            {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        )}
                      </div>
                      {formData.new_password && (
                        <div className="mt-2">
                          <div className="flex gap-1 mb-1">
                            {[1, 2, 3, 4, 5].map((level) => (
                              <div
                                key={level}
                                className={`h-1.5 flex-1 rounded transition-colors ${
                                  level <= passwordStrength ? getPasswordStrengthLabel(passwordStrength).bgColor : 'bg-slate-200'
                                }`}
                              />
                            ))}
                          </div>
                          <p className="text-xs font-medium" style={{ color: getPasswordStrengthLabel(passwordStrength).color }}>
                            {getPasswordStrengthLabel(passwordStrength).label}
                          </p>
                        </div>
                      )}
                    </Field>
                    <Field label="Confirm New Password">
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          name="confirm_password"
                          value={formData.confirm_password}
                          onChange={handleChange}
                          onFocus={() => setFocusedPasswordField('confirm')}
                          onBlur={() => setFocusedPasswordField(null)}
                          minLength="8"
                          autoComplete="new-password"
                          className={`${fieldClasses} pr-12`}
                        />
                        {(focusedPasswordField === 'confirm' || formData.confirm_password) && formData.confirm_password && (
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-opacity"
                            aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          >
                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        )}
                      </div>
                    </Field>
                  </fieldset>

                  {/* Save Password Changes Button */}
                  <div className="flex justify-end pt-4 border-t border-slate-200">
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasPasswordChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {settingsLoading || isSaving ? 'Saving...' : 'Save Password'}
                    </button>
                  </div>

                  <fieldset className="space-y-4 border-t border-slate-200 pt-6">
                    <legend className="text-sm font-semibold uppercase tracking-wider text-slate-500">Two-factor authentication</legend>
                    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formData.two_factor_enabled ? '2FA is enabled' : '2FA is not enabled'}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Add an authenticator-app verification step to protect sign-in.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => dispatch(setupTwoFactor())}
                        className="shrink-0 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark"
                      >
                        {formData.two_factor_enabled ? 'Manage 2FA' : 'Set up 2FA'}
                      </button>
                    </div>
                  </fieldset>

                  {/* Active Sessions Section */}
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Active Sessions</legend>

                    {sessionsLoading ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="flex items-center justify-between p-4 rounded-lg border border-slate-200 animate-pulse">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100" />
                              <div className="space-y-1">
                                <div className="h-4 w-32 bg-slate-200 rounded" />
                                <div className="h-3 w-40 bg-slate-200 rounded" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : userSessions.length === 0 ? (
                      <p className="text-sm text-slate-500 text-center py-8">No active sessions found</p>
                    ) : (
                      <div className="space-y-3">
                        {userSessions.map((session) => (
                          <div
                            key={session.id}
                            className={`flex items-center justify-between p-4 rounded-lg border ${
                              session.is_current ? 'border-brand-light bg-brand-light/50' : 'border-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`flex h-10 w-10 items-center justify-center rounded-full ${
                                session.device_info?.device_type === 'mobile' ? 'bg-blue-100 text-blue-500' :
                                session.device_info?.device_type === 'tablet' ? 'bg-purple-100 text-purple-500' :
                                'bg-brand-light text-brand-dark'
                              }`}>
                                {session.device_info?.device_type === 'mobile' ? <Smartphone size={18} /> :
                                 session.device_info?.device_type === 'tablet' ? <Monitor size={18} /> :
                                 <Monitor size={18} />}
                              </div>
                              <div>
                                <p className="font-medium text-slate-900">
                                  {session.is_current ? 'Current Session' : formatDeviceInfo(session.device_info)}
                                </p>
                                <p className="text-sm text-slate-500">
                                  {formatLocation(session.location, session.ip_address)} • {formatTimeAgo(session.last_activity)}
                                  {session.is_current && <span className="ml-2 text-brand">(current)</span>}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {session.is_current ? (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Current</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeSession(session.id)}
                                  disabled={sessionsLoading}
                                  className="text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                                >
                                  Revoke
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {userSessions.length > 1 && (
                      <button
                        type="button"
                        onClick={handleRevokeAllSessions}
                        disabled={sessionsLoading}
                        className="w-full rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                      >
                        Revoke All Other Sessions
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleLogoutAllDevices}
                      disabled={sessionsLoading}
                      className="w-full rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
                    >
                      Log Out from All Devices
                    </button>
                  </fieldset>

                  {/* Login Activity Section */}
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Login Activity</legend>

                    {loginActivityLoading ? (
                      <div className="space-y-3">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <div key={i} className="p-4 rounded-lg border border-slate-200 animate-pulse">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100" />
                              <div className="space-y-1">
                                <div className="h-4 w-32 bg-slate-200 rounded" />
                                <div className="h-3 w-40 bg-slate-200 rounded" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : loginActivity.length === 0 ? (
                      <p className="text-sm text-slate-500 text-center py-8">No login activity found</p>
                    ) : (
                      <div className="space-y-3 max-h-96 overflow-y-auto">
                        {loginActivity.map((activity) => (
                          <div key={activity.id} className="p-4 rounded-lg border border-slate-200">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`flex h-10 w-10 items-center justify-center rounded-full ${
                                  activity.status === 'success' ? 'bg-emerald-100 text-emerald-500' : 'bg-red-100 text-red-500'
                                }`}>
                                  {activity.status === 'success' ? <Wifi size={18} /> : <AlertCircle size={18} />}
                                </div>
                                <div>
                                  <p className="font-medium text-slate-900">
                                    {activity.status === 'success' ? 'Successful Login' : 'Failed Login Attempt'}
                                  </p>
                                  <p className="text-sm text-slate-500">
                                    {formatDeviceInfo(activity.device_info)} • {activity.ip_address}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="text-sm text-slate-500">{formatTimeAgo(activity.timestamp)}</span>
                                {activity.failure_reason && (
                                  <p className="text-xs text-red-500 mt-1">{activity.failure_reason}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </fieldset>

                  {/* Connected Applications Section */}
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500">Connected Applications</legend>
                    <p className="text-sm text-slate-500">Manage third-party applications that have access to your account</p>

                    {applicationsLoading ? (
                      <div className="space-y-3">
                        {[1, 2].map((i) => (
                          <div key={i} className="flex items-center justify-between p-4 rounded-lg border border-slate-200 animate-pulse">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100" />
                              <div className="space-y-1">
                                <div className="h-4 w-32 bg-slate-200 rounded" />
                                <div className="h-3 w-40 bg-slate-200 rounded" />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : connectedApplications.length === 0 ? (
                      <div className="rounded-lg border border-slate-200 p-8 text-center">
                        <Link2 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                        <p className="text-slate-500">No connected applications</p>
                        <p className="text-xs text-slate-400 mt-1">Applications you authorize will appear here</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {connectedApplications.map((app) => (
                          <div key={app.id} className="flex items-center justify-between p-4 rounded-lg border border-slate-200">
                            <div className="flex items-center gap-3">
                              {app.icon_url ? (
                                <img src={app.icon_url} alt={app.name} className="w-10 h-10 rounded-lg" />
                              ) : (
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-light text-brand-dark">
                                  <Globe size={20} />
                                </div>
                              )}
                              <div>
                                <p className="font-medium text-slate-900">{app.name}</p>
                                <p className="text-sm text-slate-500">
                                  Connected {formatTimeAgo(app.created_at)} • Last used {app.last_used_at ? formatTimeAgo(app.last_used_at) : 'never'}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRevokeApplication(app.id)}
                              disabled={applicationsLoading}
                              className="text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-50"
                            >
                              Revoke Access
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </fieldset>

                  {/* Alerts */}
                  {settingsError && activeTab === 'security' && !dismissedAlerts.settingsError && (
                    <Alert type="error" dismissible onClose={() => setDismissedAlerts(d => ({ ...d, settingsError: true }))}>
                      {settingsError.message || 'Failed to load security settings'}
                    </Alert>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!hasChanges}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {settingsLoading || isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SectionCard>
            </div>

            {/* Notification Settings Tab */}
            <div id="notifications-panel" role="tabpanel" aria-labelledby="notifications-tab" className="dc-tab-in" hidden={activeTab !== 'notifications'}>
              <SectionCard
                title="Notification Settings"
                description="Choose how and when you want to be notified"
                icon={Bell}
              >
                <form onSubmit={handleSave} className="space-y-6">
                  <fieldset className="space-y-5">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <Mail size={16} className="text-slate-400" />
                      Email Notifications
                    </legend>
                    <p className="text-sm text-slate-500">Receive email updates for these events</p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <ToggleSwitch
                        checked={formData.email_new_message}
                        onChange={handleChange}
                        name="email_new_message"
                        label="New messages"
                        description="When someone sends you a direct message"
                      />
                      <ToggleSwitch
                        checked={formData.email_connection_request}
                        onChange={handleChange}
                        name="email_connection_request"
                        label="Connection requests"
                        description="When someone wants to connect with you"
                      />
                      <ToggleSwitch
                        checked={formData.email_project_invite}
                        onChange={handleChange}
                        name="email_project_invite"
                        label="Project invitations"
                        description="When you're invited to collaborate on a project"
                      />
                      <ToggleSwitch
                        checked={formData.email_new_follower}
                        onChange={handleChange}
                        name="email_new_follower"
                        label="New followers"
                        description="When someone follows your profile"
                      />
                      <ToggleSwitch
                        checked={formData.email_weekly_digest}
                        onChange={handleChange}
                        name="email_weekly_digest"
                        label="Weekly digest"
                        description="Summary of your weekly activity and suggestions"
                      />
                    </div>
                  </fieldset>

                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <Smartphone size={16} className="text-slate-400" />
                      In-App Notifications
                    </legend>
                    <p className="text-sm text-slate-500">Show notifications within DevConnect</p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <ToggleSwitch
                        checked={formData.in_app_mentions}
                        onChange={handleChange}
                        name="in_app_mentions"
                        label="Mentions"
                        description="When you're mentioned in comments or posts"
                      />
                      <ToggleSwitch
                        checked={formData.in_app_new_message}
                        onChange={handleChange}
                        name="in_app_new_message"
                        label="New messages"
                        description="When you receive a direct message"
                      />
                      <ToggleSwitch
                        checked={formData.in_app_connection_accepted}
                        onChange={handleChange}
                        name="in_app_connection_accepted"
                        label="Connection accepted"
                        description="When someone accepts your connection request"
                      />
                      <ToggleSwitch
                        checked={formData.in_app_project_updates}
                        onChange={handleChange}
                        name="in_app_project_updates"
                        label="Project updates"
                        description="Activity on projects you're part of"
                      />
                    </div>
                  </fieldset>

                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <Zap size={16} className="text-slate-400" />
                      Push Notifications
                    </legend>
                    <p className="text-sm text-slate-500">Receive push notifications on your devices (requires browser permission)</p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <ToggleSwitch
                        checked={formData.push_new_message}
                        onChange={handleChange}
                        name="push_new_message"
                        label="New messages"
                        description="Push notification for direct messages"
                      />
                      <ToggleSwitch
                        checked={formData.push_connection_request}
                        onChange={handleChange}
                        name="push_connection_request"
                        label="Connection requests"
                        description="Push notification for new connection requests"
                      />
                      <ToggleSwitch
                        checked={formData.push_mentions}
                        onChange={handleChange}
                        name="push_mentions"
                        label="Mentions"
                        description="Push notification when you're mentioned"
                      />
                    </div>
                  </fieldset>

                  {/* Alerts */}
                  {settingsError && activeTab === 'notifications' && !dismissedAlerts.settingsError && (
                    <Alert type="error" dismissible onClose={() => setDismissedAlerts(d => ({ ...d, settingsError: true }))}>
                      {settingsError.message || 'Failed to load notification settings'}
                    </Alert>
                  )}
                  {saveSuccess && activeTab === 'notifications' && (
                    <Alert type="success" dismissible onClose={() => setSaveSuccess(false)}>
                      Notification settings saved successfully!
                    </Alert>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!hasChanges}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {settingsLoading || isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SectionCard>
            </div>

            {/* Appearance Settings Tab */}
            <div id="appearance-panel" role="tabpanel" aria-labelledby="appearance-tab" className="dc-tab-in" hidden={activeTab !== 'appearance'}>
              <SectionCard
                title="Appearance Settings"
                description="Customize how DevConnect looks and feels"
                icon={Palette}
              >
                <div className="space-y-6">
                  <Field label="Theme">
                    <div className="flex flex-col gap-2.5 sm:grid sm:grid-cols-3 sm:gap-3">
                      {themeOptions.map(({ value, icon: Icon, label, desc }) => (
                        <RadioCard
                          key={value}
                          value={value}
                          icon={Icon}
                          label={label}
                          desc={desc}
                          checked={appearanceContext?.settings?.theme === value}
                          onChange={(e) => appearanceContext?.updateSetting('theme', e.target.value)}
                          name="theme"
                        />
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-slate-500 text-center">
                      Select your preferred color theme. System will follow your OS preference.
                    </p>
                  </Field>

                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <Field label="Font Size">
                      <select
                        value={appearanceContext?.settings?.font_size || 'medium'}
                        onChange={(e) => appearanceContext?.updateSetting('font_size', e.target.value)}
                        className={fieldClasses}
                      >
                        {fontSizeOptions.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      <p className="text-xs text-slate-400">Adjust text size for readability</p>
                    </Field>

                    <Field label="Content Density">
                      <select
                        value={appearanceContext?.settings?.density || 'comfortable'}
                        onChange={(e) => appearanceContext?.updateSetting('density', e.target.value)}
                        className={fieldClasses}
                      >
                        {densityOptions.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                      <p className="text-xs text-slate-400">Control spacing between elements</p>
                    </Field>
                  </div>

                  <Alert type="info">
                    <p className="text-sm">Appearance settings are applied immediately and saved to your account.</p>
                  </Alert>

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={() => appearanceContext?.resetToDefaults()}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Reset to Defaults
                    </button>
                    <button
                      type="button"
                      onClick={() => appearanceContext?.syncWithBackend()}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      Sync with Account
                    </button>
                  </div>
                </div>
              </SectionCard>
            </div>

            {/* Help & Support Tab */}
            <div id="help-panel" role="tabpanel" aria-labelledby="help-tab" className="dc-tab-in" hidden={activeTab !== 'help'}>
              <SectionCard
                title="Help & Support"
                description="Access documentation, contact support, and manage feedback preferences"
                icon={HelpCircle}
              >
                <form onSubmit={handleSave} className="space-y-6">
                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <LifeBuoy size={16} className="text-slate-400" />
                      Support Channels
                    </legend>

                    <ToggleSwitch
                      checked={formData.email_support}
                      onChange={handleChange}
                      name="email_support"
                      label="Email Support"
                      description="Allow support team to contact you via email for account issues"
                    />

                    <ToggleSwitch
                      checked={formData.chat_support}
                      onChange={handleChange}
                      name="chat_support"
                      label="In-App Chat Support"
                      description="Enable live chat with support during business hours"
                    />
                  </fieldset>

                  <fieldset className="space-y-5 pt-6 border-t border-slate-200">
                    <legend className="text-sm font-semibold text-slate-900 uppercase tracking-wider text-slate-500 flex items-center gap-2">
                      <MessageSquare size={16} className="text-slate-400" />
                      Feedback & Improvement
                    </legend>

                    <ToggleSwitch
                      checked={formData.feedback_consent}
                      onChange={handleChange}
                      name="feedback_consent"
                      label="Product Feedback"
                      description="Help us improve by sharing anonymous usage analytics and crash reports"
                    />

                    <ToggleSwitch
                      checked={formData.survey_participation}
                      onChange={handleChange}
                      name="survey_participation"
                      label="User Surveys"
                      description="Occasionally receive short surveys about your experience"
                    />
                  </fieldset>

                  <div className="pt-6 border-t border-slate-200">
                    <h3 className="text-sm font-semibold text-slate-900 mb-4">Quick Links</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <a
                        href="https://github.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-sm transition-colors hover:border-brand/30 hover:bg-brand-light/50"
                      >
                        <BookOpen size={20} className="text-brand" />
                        <div>
                          <p className="font-medium text-slate-900">Documentation</p>
                          <p className="text-xs text-slate-500">Guides, API reference, tutorials</p>
                        </div>
                      </a>
                      <a
                        href="/developers"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-sm transition-colors hover:border-brand/30 hover:bg-brand-light/50"
                      >
                        <Users size={20} className="text-brand" />
                        <div>
                          <p className="font-medium text-slate-900">Community Directory</p>
                          <p className="text-xs text-slate-500">Discover developers and connect</p>
                        </div>
                      </a>
                      <a
                        href="/dashboard"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-sm transition-colors hover:border-brand/30 hover:bg-brand-light/50"
                      >
                        <Activity size={20} className="text-brand" />
                        <div>
                          <p className="font-medium text-slate-900">Your Dashboard</p>
                          <p className="text-xs text-slate-500">View activity and account updates</p>
                        </div>
                      </a>
                      <button
                        type="button"
                        className="flex items-center gap-3 rounded-lg border border-slate-200 p-4 text-sm transition-colors hover:border-brand/30 hover:bg-brand-light/50"
                      >
                        <LifeBuoy size={20} className="text-brand" />
                        <div>
                          <p className="font-medium text-slate-900">Contact Support</p>
                          <p className="text-xs text-slate-500">Email: support@devconnect.io</p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Alerts */}
                  {saveSuccess && activeTab === 'help' && (
                    <Alert type="success" dismissible onClose={() => setSaveSuccess(false)}>
                      Help & Support preferences saved successfully!
                    </Alert>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:-mb-4 max-sm:rounded-b-2xl max-sm:bg-white/95 max-sm:px-4 max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={!hasChanges}
                      className="rounded-lg border border-slate-200 px-6 py-2.5 max-sm:h-12 max-sm:flex-1 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={settingsLoading || isSaving || !hasChanges}
                      className="rounded-lg bg-brand px-6 py-2.5 max-sm:h-12 max-sm:flex-[1.5] text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                    >
                      {settingsLoading || isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </SectionCard>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 sm:mt-8 flex flex-col gap-3 sm:flex-row sm:border-t sm:border-slate-200 sm:pt-6">
              <button
                onClick={handleLogout}
                type="button"
                className="rounded-lg border border-slate-200 px-5 py-2.5 max-sm:h-12 max-sm:w-full max-sm:border-rose-200 max-sm:bg-rose-50 max-sm:text-rose-600 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* 2FA Setup Modal */}
      {showTwoFactorSetup && twoFactorSetupData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-in fade-in">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl animate-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Set Up Two-Factor Authentication</h3>
              <button
                type="button"
                onClick={() => { setShowTwoFactorSetup(false); setTwoFactorSetupData(null); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={24} />
              </button>
            </div>

            <div className="space-y-4">
              <Alert type="info">
                <p className="text-sm">Scan the QR code with your authenticator app (Google Authenticator, Authy, 1Password, etc.)</p>
              </Alert>

              {twoFactorSetupData.qr_code && (
                <div className="flex justify-center">
                  <img src={`data:image/png;base64,${twoFactorSetupData.qr_code}`} alt="2FA QR Code" className="rounded-lg border border-slate-200 p-4 bg-white max-w-xs" />
                </div>
              )}

              <div className="rounded-lg border border-slate-200 p-4 bg-slate-50">
                <p className="text-sm font-medium text-slate-900 mb-2">Manual Entry Key</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-sm font-mono text-slate-700 bg-white px-3 py-2 rounded border border-slate-200 break-all">
                    {twoFactorSetupData.secret}
                  </code>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(twoFactorSetupData.secret)}
                    className="text-sm font-medium text-brand hover:text-brand-dark"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <Alert type="warning">
                <p className="text-sm font-medium">Backup Codes</p>
                <p className="text-sm text-slate-600 mt-1">Save these codes in a safe place. Each code can be used once to access your account if you lose your authenticator app.</p>
              </Alert>

              <div className="rounded-lg border border-slate-200 p-4 bg-slate-50 max-h-48 overflow-y-auto">
                <div className="grid grid-cols-2 gap-2">
                  {twoFactorSetupData.backup_codes?.map((code, index) => (
                    <code key={index} className="text-sm font-mono text-slate-700 bg-white px-2 py-1.5 rounded border border-slate-200 text-center">
                      {code}
                    </code>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyBackupCodes}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Copy All Codes
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBackupCodes}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Download
                </button>
              </div>

              <form onSubmit={handleVerify2FA} className="space-y-4 pt-4 border-t border-slate-200">
                <p className="text-sm text-slate-600">Enter the 6-digit code from your authenticator app to verify and enable 2FA</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={twoFactorToken}
                    onChange={(e) => setTwoFactorToken(e.target.value)}
                    placeholder="123456"
                    maxLength={6}
                    autoComplete="one-time-code"
                    className="flex-1 text-center text-2xl tracking-widest rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light"
                    required
                  />
                </div>
                <p className="text-xs text-slate-400 text-center">Or use a backup code</p>
                <input
                  type="text"
                  value={twoFactorBackupCode}
                  onChange={(e) => setTwoFactorBackupCode(e.target.value)}
                  placeholder="Backup code"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light"
                />
                <button
                  type="submit"
                  disabled={sessionsLoading}
                  className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
                >
                  {sessionsLoading ? 'Verifying...' : 'Verify & Enable 2FA'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Deactivate Account Modal */}
      {showDeactivateAccountModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDeactivateAccountModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-account-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl animate-in slide-in-from-bottom-4 duration-300 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <h3 id="deactivate-account-title" className="text-lg font-bold text-slate-900">
                Deactivate Account
              </h3>
              <button
                type="button"
                onClick={closeDeactivateAccountModal}
                disabled={deactivateAccountLoading}
                className="text-slate-400 hover:text-slate-600 disabled:opacity-50"
                aria-label="Close deactivation dialog"
              >
                <X size={24} />
              </button>
            </div>

            <Alert type="warning">
              Your account will be temporarily disabled and you will be signed out. Log in again to reactivate it.
            </Alert>

            <form onSubmit={handleDeactivateAccount} className="mt-4 space-y-4">
              <Field label="Current Password">
                <div className="relative">
                  <input
                    type={showDeactivateAccountPassword ? 'text' : 'password'}
                    value={deactivateAccountPassword}
                    onChange={(e) => setDeactivateAccountPassword(e.target.value)}
                    autoComplete="current-password"
                    className={`${fieldClasses} pr-12`}
                    required
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowDeactivateAccountPassword((visible) => !visible)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showDeactivateAccountPassword ? 'Hide password' : 'Show password'}
                  >
                    {showDeactivateAccountPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </Field>

              {deactivateAccountError && (
                <Alert type="error">{deactivateAccountError}</Alert>
              )}

              <div className="flex gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={closeDeactivateAccountModal}
                  disabled={deactivateAccountLoading}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deactivateAccountLoading || !deactivateAccountPassword}
                  className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                >
                  {deactivateAccountLoading ? 'Deactivating...' : 'Deactivate Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Account Modal */}
      {showDeleteAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-in fade-in" onClick={() => setShowDeleteAccountModal(false)}>
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-xl animate-in slide-in-from-bottom-4 duration-300" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Delete Account</h3>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setShowDeleteAccountModal(false); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={24} />
              </button>
            </div>

            <Alert type="warning">
              <p className="font-medium">This will permanently delete your account</p>
              <p className="text-sm text-slate-600 mt-1">All your data including profile, connections, messages, and projects will be permanently removed. This action cannot be undone.</p>
            </Alert>

            <form onSubmit={handleDeleteAccount} className="space-y-4" onClick={(e) => e.stopPropagation()}>
              <Field label="Current Password">
                <div className="relative">
                  <input
                    type={showDeleteAccountPassword ? 'text' : 'password'}
                    value={deleteAccountPassword}
                    onChange={(e) => setDeleteAccountPassword(e.target.value)}
                    onFocus={() => setFocusedDeletePasswordField('delete')}
                    onBlur={() => setFocusedDeletePasswordField(null)}
                    autoComplete="current-password"
                    className={`${fieldClasses} pr-12`}
                    required
                  />
                  {(focusedDeletePasswordField === 'delete' || deleteAccountPassword) && deleteAccountPassword && (
                    <button
                      type="button"
                      onClick={() => setShowDeleteAccountPassword(!showDeleteAccountPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none transition-opacity"
                      aria-label={showDeleteAccountPassword ? 'Hide password' : 'Show password'}
                    >
                      {showDeleteAccountPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  )}
                </div>
              </Field>

              <Field label="Reason for leaving" hint="Help us improve by sharing your reason">
                <select
                  value={deleteAccountReason}
                  onChange={(e) => setDeleteAccountReason(e.target.value)}
                  className={fieldClasses}
                  required
                >
                  <option value="">Select a reason</option>
                  {deleteReasons.map((reason) => (
                    <option key={reason} value={reason}>{reason}</option>
                  ))}
                </select>
              </Field>

              {deleteAccountError && (
                <Alert type="error" className="mb-4">
                  {deleteAccountError}
                </Alert>
              )}

              <div className="flex gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowDeleteAccountModal(false); }}
                  className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteAccountLoading}
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
                >
                  {deleteAccountLoading ? 'Deleting...' : 'Delete Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Crop Avatar Modal */}
      {cropSrc && (
        <CropAvatarModal
          src={cropSrc}
          onCrop={handleCroppedAvatar}
          onClose={() => {
            if (cropSrc) URL.revokeObjectURL(cropSrc);
            setCropSrc(null);
          }}
          isUploading={avatarUploading}
        />
      )}
    </div>
  );
};

export default Settings;