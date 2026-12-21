import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Briefcase, Globe, MapPin, ArrowLeft, ArrowUpRight, UserPlus, Check, MessageCircle, Layers,
  Target, X, Share2, Pencil, Award, GraduationCap, FolderGit2, UserRound, Link2, LogIn,
  Heart, Mail, Phone, Calendar, UserCheck, Compass, BadgeCheck, Loader2, Users,
} from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../../components/BrandIcons';
import { usePrivacy } from '../../hooks/usePrivacy';
import { sendConnectionRequest } from '../../store/slices/connectionSlice';
import { fetchUserByUsername } from '../../store/slices/authSlice';
import { startConversation } from '../../store/slices/chatSlice';
import axiosInstance from '../../utils/axios';
import { addToast } from '../../components/Toast';
import ProfileActionMenu from '../../components/ProfileActionMenu';
import {
  ROLE_OPTIONS, EXPERIENCE_LEVEL_OPTIONS, AVAILABILITY_OPTIONS, labelFor,
} from '../../components/profile/options';
import {
  focusRing, categoryOf, Reveal, SectionCard, SideCard, ProfileHero, CoverButton, Chip, LiveDot,
  SectionTabs, ExperienceList, EducationList, ProjectGrid, CertificationList, SkillsPanel, LinkList,
  InterestChips, FactRow,
} from '../../components/profile/ProfileSections';
import {
  MobileProfile, MobileCoverButton, MobileBio, MobileConnectionStrip, MobileContactRows,
} from '../../components/profile/MobileProfile';

/* ------------------------------------------------------------------ */
/* Skill-match ring                                                    */
/* ------------------------------------------------------------------ */

const MatchRing = ({ value, size = 92 }) => {
  const stroke = Math.round(size / 10);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#matchGrad${size})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (c * value) / 100 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
        <defs>
          <linearGradient id={`matchGrad${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#08A6B8" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
      </svg>
      <div className={`absolute inset-0 flex items-center justify-center font-extrabold text-slate-900 ${size < 80 ? 'text-sm' : 'text-xl'}`}>{value}%</div>
    </div>
  );
};

const primaryBtn = `inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand to-brand-dark px-6 py-2.5 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_rgba(8,166,184,0.9)] transition hover:-translate-y-0.5 disabled:opacity-70 ${focusRing}`;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const DeveloperDetail = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { username } = useParams();
  const { otherUser, isAuthenticated, user } = useSelector((state) => state.auth);

  const [notFound, setNotFound] = useState(false);
  const [myProfile, setMyProfile] = useState(null);
  const [fullProfile, setFullProfile] = useState(null);
  const [connectStatus, setConnectStatus] = useState('idle'); // idle | sending | sent | error
  const [connectError, setConnectError] = useState('');
  const [messaging, setMessaging] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [blockStatus, setBlockStatus] = useState({ blocked: false, i_blocked_them: false });

  // Load the developer being viewed
  useEffect(() => {
    if (!username) return;
    setNotFound(false);
    setConnectStatus('idle');
    setConnectError('');
    dispatch(fetchUserByUsername(username)).then((res) => {
      if (fetchUserByUsername.rejected.match(res)) setNotFound(true);
    });
  }, [dispatch, username]);

  // Load the developer's full profile (experience, education, projects, certifications)
  const viewedId = otherUser && otherUser.username === username ? otherUser.id : null;
  useEffect(() => {
    setFullProfile(null);
    if (!viewedId) return undefined;
    let cancelled = false;
    axiosInstance
      .get(`/users/${viewedId}/profile/`)
      .then((res) => !cancelled && setFullProfile(res.data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [viewedId]);

  useEffect(() => {
    if (!viewedId) {
      setIsOnline(false);
      return;
    }
    axiosInstance.get(`/users/${viewedId}/profile/online/`)
      .then((res) => setIsOnline(res.data.is_online))
      .catch(() => setIsOnline(false));
  }, [viewedId]);

  useEffect(() => {
    if (!viewedId || !isAuthenticated) {
      setBlockStatus({ blocked: false, i_blocked_them: false });
      return;
    }
    axiosInstance.get(`/blocks/check/${viewedId}/`)
      .then((res) => setBlockStatus(res.data))
      .catch(() => setBlockStatus({ blocked: false, i_blocked_them: false }));
  }, [viewedId, isAuthenticated]);

  useEffect(() => {
    const refresh = () => {
      if (viewedId) {
        axiosInstance.get(`/blocks/check/${viewedId}/`)
          .then((res) => setBlockStatus(res.data))
          .catch(() => {});
      }
    };
    window.addEventListener('block-state-changed', refresh);
    return () => window.removeEventListener('block-state-changed', refresh);
  }, [viewedId]);

  useEffect(() => {
    if (!viewedId || !isAuthenticated) return;
    let cancelled = false;
    const refreshRelation = () => {
      axiosInstance.get('/connections/')
        .then((res) => {
        if (cancelled) return;
        const items = res.data?.results || (Array.isArray(res.data) ? res.data : []);
        const relation = items.find((item) =>
          item.sender?.id === viewedId || item.receiver?.id === viewedId
        );
        if (!relation) {
          setConnectStatus('idle');
        } else if (['connected', 'accepted'].includes(relation.status)) {
          setConnectStatus('connected');
        } else if (relation.status === 'request_sent' && relation.sender?.id === user?.id) {
          setConnectStatus('sent');
        } else if (relation.status === 'request_sent' && relation.receiver?.id === user?.id) {
          setConnectStatus('received');
        }
      })
        .catch(() => {});
    };
    refreshRelation();
    window.addEventListener('connection-state-changed', refreshRelation);
    return () => {
      cancelled = true;
      window.removeEventListener('connection-state-changed', refreshRelation);
    };
  }, [viewedId, isAuthenticated, user?.id]);

  // Load my own profile (for the skill-match percentage)
  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    axiosInstance
      .get(`/users/${user.id}/profile/`)
      .then((res) => setMyProfile(res.data))
      .catch(() => {});
  }, [isAuthenticated, user?.id]);

  // Close the avatar viewer with Escape
  useEffect(() => {
    if (!showAvatarModal) return undefined;
    const onKey = (e) => e.key === 'Escape' && setShowAvatarModal(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAvatarModal]);

  // Ignore a previously-viewed developer while the new one is loading
  const viewed = otherUser && otherUser.username === username ? otherUser : null;
  const profile = fullProfile || viewed?.profile || null;

  // Hooks stay above the early returns below
  const privacy = usePrivacy(profile, false);

  const skills = useMemo(() => profile?.skills || [], [profile]);
  const experiences = useMemo(() => profile?.experiences || [], [profile]);
  const education = profile?.education || [];
  const projects = useMemo(
    () => [...(profile?.portfolio_projects || []), ...(profile?.owned_projects || [])],
    [profile]
  );
  const certifications = profile?.certifications || [];
  const interests = profile?.interests || [];

  // skill match
  const { matchScore, sharedIds } = useMemo(() => {
    const mine = (myProfile?.skills || []).map((s) => s.skill?.id).filter(Boolean);
    const theirs = skills.map((s) => s.skill?.id).filter(Boolean);
    const shared = mine.filter((id) => theirs.includes(id));
    return {
      matchScore: mine.length > 0 ? Math.round((shared.length / mine.length) * 100) : 0,
      sharedIds: new Set(shared),
    };
  }, [myProfile, skills]);
  const sharedSkills = skills.filter((s) => sharedIds.has(s.skill?.id));

  // years of experience (earliest start -> now)
  const experienceYears = useMemo(() => {
    const starts = experiences.map((e) => e.start_date).filter(Boolean).sort();
    if (!starts.length) return 0;
    const [y, m] = starts[0].split('-').map(Number);
    const now = new Date();
    return Math.max(0, Math.floor(((now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m)) / 12));
  }, [experiences]);

  /* ---------------------------- states ---------------------------- */

  if (notFound) {
    return (
      <div className="mx-auto flex min-h-[380px] max-w-md flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-light text-brand">
          <UserRound size={28} />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Developer not found</h2>
        <p className="text-sm text-slate-500">We couldn’t find anyone with the username @{username}.</p>
        <Link to="/developers" className={`inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark ${focusRing}`}>
          <ArrowLeft size={15} /> Back to developers
        </Link>
      </div>
    );
  }

  if (!viewed) {
    return (
      <div className="mx-auto w-full max-w-content animate-pulse space-y-6" aria-busy="true">
        <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white">
          <div className="h-48 bg-slate-200" />
          <div className="space-y-3 px-10 pb-8">
            <div className="-mt-16 h-32 w-32 rounded-full bg-slate-300 ring-4 ring-white" />
            <div className="h-7 w-56 rounded bg-slate-200" />
            <div className="h-4 w-80 rounded bg-slate-100" />
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_330px]">
          <div className="h-72 rounded-3xl bg-slate-100" />
          <div className="h-72 rounded-3xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-slate-400">
        This developer hasn&apos;t set up a profile yet.
      </div>
    );
  }

  /* ---------------------------- derived ---------------------------- */

  const profileUser = profile.user || viewed;
  const name = [profileUser.first_name, profileUser.last_name].filter(Boolean).join(' ') || profileUser.username;
  const firstName = profileUser.first_name || profileUser.username;
  const avatar =
    profile.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=08A6B8&color=fff&size=256&bold=true`;
  const isMe = profileUser.id === user?.id;
  const roleLabel = labelFor(ROLE_OPTIONS, profile.role);
  const levelLabel = labelFor(EXPERIENCE_LEVEL_OPTIONS, profile.experience_level);
  const availabilityLabel = labelFor(AVAILABILITY_OPTIONS, profile.availability);
  const open = !!profile.availability && profile.availability !== 'not_looking';

  const links = [
    profile.github_url && { href: profile.github_url, label: 'GitHub', icon: GithubIcon },
    profile.linkedin_url && { href: profile.linkedin_url, label: 'LinkedIn', icon: LinkedinIcon },
    profile.portfolio_url && { href: profile.portfolio_url, label: 'Portfolio', icon: Briefcase },
    profile.website_url && { href: profile.website_url, label: 'Website', icon: Globe },
  ].filter(Boolean);

  const email = privacy.canViewEmail ? profileUser.email : null;
  const phone = privacy.canViewPhone ? profileUser.phone_number : null;
  const age = privacy.canViewAge ? profileUser.age : null;
  const gender = privacy.canViewGender && profileUser.gender
    ? profileUser.gender.charAt(0).toUpperCase() + profileUser.gender.slice(1).replace('_', ' ')
    : null;

  const tabs = [
    { id: 'about', label: 'About' },
    skills.length > 0 && { id: 'skills', label: 'Skills' },
    experiences.length > 0 && { id: 'experience', label: 'Experience' },
    projects.length > 0 && { id: 'projects', label: 'Projects' },
    education.length > 0 && { id: 'education', label: 'Education' },
    certifications.length > 0 && { id: 'certifications', label: 'Certifications' },
  ].filter(Boolean);

  /* ---------------------------- actions ---------------------------- */

  const handleConnect = async () => {
    if (connectStatus === 'sending' || connectStatus === 'sent') return;
    setConnectStatus('sending');
    setConnectError('');
    const result = await dispatch(sendConnectionRequest(profileUser.id));
    if (sendConnectionRequest.fulfilled.match(result)) {
      setConnectStatus('sent');
    } else {
      const payload = result.payload || {};
      const msg = payload.error || payload.detail || payload.message || 'Could not send request';
      if (String(msg).toLowerCase().includes('already exists')) {
        setConnectStatus('sent');
      } else {
        setConnectError(String(msg));
        setConnectStatus('error');
      }
    }
  };

  const handleMessage = async () => {
    if (messaging) return;
    setMessaging(true);
    const result = await dispatch(startConversation(profileUser.id));
    setMessaging(false);
    if (startConversation.fulfilled.match(result)) {
      navigate(`/messages/${result.payload.id}`);
    } else {
      const payload = result.payload || {};
      const msg = payload.error || payload.detail || payload.message || 'Failed to start conversation';
      addToast({ verb: 'system', description: msg });
    }
  };

  const handleAccept = async () => {
    const connection = (await axiosInstance.get('/connections/', { params: { direction: 'received', status: 'request_sent' } })).data;
    const items = connection?.results || (Array.isArray(connection) ? connection : []);
    const relation = items.find((item) => item.sender?.id === viewedId);
    if (!relation) return;
    setConnectStatus('sending');
    const res = await axiosInstance.patch(`/connections/${relation.id}/accept/`).catch(() => null);
    setConnectStatus(res ? 'connected' : 'received');
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ title: `${name} on DevConnect`, url });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const t = document.createElement('textarea');
        t.value = url;
        document.body.appendChild(t);
        t.select();
        document.execCommand('copy');
        document.body.removeChild(t);
      }
      addToast({ verb: 'system', description: 'Profile link copied' });
    } catch {
      /* user cancelled share */
    }
  };

  const actions = isMe ? (
    <Link
      to="/profile"
      className={`inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 ${focusRing}`}
    >
      <Pencil size={15} /> Edit my profile
    </Link>
  ) : isAuthenticated ? (
    <>
      {blockStatus.blocked && (
        <button type="button" disabled className={`inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-400 ${focusRing}`}>
          Restricted
        </button>
      )}
      {!blockStatus.blocked && (
        connectStatus === 'received' ? (
          <button type="button" onClick={handleAccept} className={`inline-flex items-center justify-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-700 ${focusRing}`}>
            <Check size={16} /> Accept
          </button>
        ) : (
          <button
            type="button"
            onClick={handleConnect}
            disabled={['sending', 'sent', 'connected'].includes(connectStatus)}
            className={`inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition disabled:cursor-default ${focusRing} ${
              ['sent', 'connected'].includes(connectStatus)
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-800 hover:border-brand/50 hover:bg-brand-light hover:text-brand-dark'
            }`}
          >
            {connectStatus === 'sending' ? <Loader2 size={16} className="animate-spin" /> : connectStatus === 'sent' ? <Check size={16} /> : <UserPlus size={16} />}
            {connectStatus === 'sending' ? 'Sending…' : connectStatus === 'sent' ? 'Requested' : connectStatus === 'connected' ? 'Connected' : connectStatus === 'error' ? 'Retry' : 'Connect'}
          </button>
        )
      )}
      {!blockStatus.blocked && (
        <button type="button" onClick={handleMessage} disabled={messaging} className={primaryBtn}>
          {messaging ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
          {messaging ? 'Opening…' : 'Message'}
        </button>
      )}
      <ProfileActionMenu
        userId={profileUser.id}
        userName={name}
        profileUrl={`${window.location.origin}/developers/${profileUser.username}`}
        isConnected={connectStatus === 'connected'}
        onRemoved={() => setConnectStatus('idle')}
      />
    </>
  ) : (
    <Link to="/login" className={primaryBtn}>
      <LogIn size={16} /> Sign in to connect
    </Link>
  );

  const meta = (
    <>
      {roleLabel && <Chip tone="brand">{roleLabel}</Chip>}
      {levelLabel && <Chip tone="indigo" icon={BadgeCheck}>{levelLabel}</Chip>}
      {profile.location && <Chip icon={MapPin}>{profile.location}</Chip>}
      {open && <Chip>{availabilityLabel}</Chip>}
    </>
  );

  /* ----------------------------- mobile pieces ----------------------------- */

  const connections = profile.connections || [];
  const mobileBtn = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition';

  const mobileConnect = connectStatus === 'received' ? (
    <button type="button" onClick={handleAccept} className={`${mobileBtn} border border-emerald-200 bg-emerald-50 text-emerald-700 ${focusRing}`}>
      <Check size={16} /> Accept
    </button>
  ) : (
    <button
      type="button"
      onClick={handleConnect}
      disabled={['sending', 'sent', 'connected'].includes(connectStatus)}
      className={`${mobileBtn} border disabled:cursor-default ${focusRing} ${
        ['sent', 'connected'].includes(connectStatus)
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-slate-200 bg-white text-slate-800 active:bg-brand-light'
      }`}
    >
      {connectStatus === 'sending' ? <Loader2 size={16} className="animate-spin" /> : ['sent', 'connected'].includes(connectStatus) ? <Check size={16} /> : <UserPlus size={16} />}
      {connectStatus === 'sending' ? 'Sending…' : connectStatus === 'sent' ? 'Requested' : connectStatus === 'connected' ? 'Connected' : connectStatus === 'error' ? 'Retry' : 'Connect'}
    </button>
  );

  const mobileActions = isMe ? (
    <Link to="/profile" className={`${mobileBtn} bg-slate-900 text-white active:bg-slate-700 ${focusRing}`}>
      <Pencil size={15} /> Edit my profile
    </Link>
  ) : isAuthenticated ? (
    <>
      {blockStatus.blocked ? (
        <button type="button" disabled className={`${mobileBtn} border border-slate-200 bg-slate-100 text-slate-400`}>
          Restricted
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={handleMessage}
            disabled={messaging}
            className={`${mobileBtn} bg-gradient-to-r from-brand to-brand-dark text-white shadow-[0_10px_20px_-12px_rgba(8,166,184,0.9)] disabled:opacity-70 ${focusRing}`}
          >
            {messaging ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
            {messaging ? 'Opening…' : 'Message'}
          </button>
          {mobileConnect}
        </>
      )}
      <ProfileActionMenu
        userId={profileUser.id}
        userName={name}
        profileUrl={`${window.location.origin}/developers/${profileUser.username}`}
        isConnected={connectStatus === 'connected'}
        onRemoved={() => setConnectStatus('idle')}
      />
    </>
  ) : (
    <Link to="/login" className={`${mobileBtn} bg-gradient-to-r from-brand to-brand-dark text-white ${focusRing}`}>
      <LogIn size={16} /> Sign in to connect
    </Link>
  );

  const mobileMeta = (
    <>
      {roleLabel && <Chip tone="brand">{roleLabel}</Chip>}
      {levelLabel && <Chip tone="indigo" icon={BadgeCheck}>{levelLabel}</Chip>}
      {profile.location && <Chip icon={MapPin}>{profile.location}</Chip>}
      {open && <Chip tone="green"><LiveDot /> Open to: {availabilityLabel}</Chip>}
      {age && <Chip icon={Calendar}>Age {age}</Chip>}
      {gender && <Chip icon={UserCheck}>{gender}</Chip>}
    </>
  );

  const emptyLine = (text) => <p className="text-sm text-slate-400">{text}</p>;

  const mobileSections = [
    {
      id: 'about',
      title: 'About',
      icon: UserRound,
      children: profile.bio ? <MobileBio text={profile.bio} /> : emptyLine(`${firstName} hasn’t written a summary yet.`),
    },
    ...(connections.length ? [{
      id: 'connections',
      title: 'Connections',
      icon: Users,
      count: connections.length,
      children: <MobileConnectionStrip items={connections} />,
    }] : []),
    ...(skills.length ? [{
      id: 'skills',
      title: 'Skills',
      icon: Layers,
      count: skills.length,
      children: <SkillsPanel items={skills} sharedIds={sharedIds} />,
    }] : []),
    ...(experiences.length ? [{
      id: 'experience',
      title: 'Experience',
      icon: Briefcase,
      count: experiences.length,
      children: <ExperienceList items={experiences} />,
    }] : []),
    ...(projects.length ? [{
      id: 'projects',
      title: 'Projects',
      icon: FolderGit2,
      count: projects.length,
      children: <ProjectGrid items={projects} navigate={navigate} />,
    }] : []),
    ...(education.length ? [{
      id: 'education',
      title: 'Education',
      icon: GraduationCap,
      count: education.length,
      children: <EducationList items={education} />,
    }] : []),
    ...(certifications.length ? [{
      id: 'certifications',
      label: 'Certifications',
      title: 'Licenses & certifications',
      icon: Award,
      count: certifications.length,
      children: <CertificationList items={certifications} />,
    }] : []),
    ...(interests.length ? [{
      id: 'interests',
      title: 'Interests',
      icon: Heart,
      nav: false,
      children: <InterestChips items={interests} />,
    }] : []),
    ...(email || phone ? [{
      id: 'contact',
      title: 'Contact',
      icon: Mail,
      nav: false,
      children: <MobileContactRows email={email} phone={phone} />,
    }] : []),
  ];

  const mobileAfterHero = !isAuthenticated ? (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-[#0b2a3a] to-[#06424b] p-4 text-white shadow-lg2">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[radial-gradient(closest-side,rgba(8,166,184,0.5),transparent)]" />
      <div className="relative">
        <h3 className="text-lg font-extrabold leading-tight">Work with {firstName}</h3>
        <p className="mt-1 text-sm text-white/75">Create a free DevConnect account to connect, chat and team up on projects.</p>
        <Link to="/register" className={`mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-slate-900 ${focusRing}`}>
          Join for free <ArrowUpRight size={14} />
        </Link>
      </div>
    </section>
  ) : !isMe && myProfile ? (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
      {(myProfile.skills || []).length === 0 ? (
        <p className="text-sm text-slate-500">
          Add skills to your <Link to="/profile" className="font-semibold text-brand-dark">profile</Link> to see how well you match with {firstName}.
        </p>
      ) : (
        <div className="flex items-center gap-3.5">
          <MatchRing value={matchScore} size={64} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[0.95rem] font-bold text-slate-900">
              <Target size={15} className="text-brand" />
              {matchScore >= 60 ? 'Great fit' : matchScore >= 30 ? 'Some overlap' : 'Different stacks'}
            </p>
            <p className="mt-0.5 text-[0.82rem] leading-snug text-slate-500">
              You share {sharedSkills.length} skill{sharedSkills.length === 1 ? '' : 's'} with {firstName}.
            </p>
            {sharedSkills.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {sharedSkills.slice(0, 4).map((s) => (
                  <span key={s.id} className={`rounded-full px-2 py-0.5 text-[0.7rem] font-semibold ring-1 ${categoryOf(s.skill).chip}`}>
                    {s.skill?.name}
                  </span>
                ))}
                {sharedSkills.length > 4 && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.7rem] font-semibold text-slate-500">+{sharedSkills.length - 4}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  ) : null;

  return (
    <div className="mx-auto w-full max-w-content">
      {/* ------------------------------ mobile ------------------------------ */}
      <div className="md:hidden">
        <MobileProfile
          hero={{
            avatar,
            avatarAlt: `${name}'s avatar`,
            onAvatarClick: () => setShowAvatarModal(true),
            statusDot: privacy.shouldShowOnline && isOnline ? 'Online' : null,
            name,
            username: profileUser.username,
            headline: profile.headline,
            coverLeft: (
              <MobileCoverButton as={Link} to="/developers">
                <ArrowLeft size={15} /> Developers
              </MobileCoverButton>
            ),
            coverRight: (
              <MobileCoverButton type="button" onClick={handleShare} aria-label="Share profile" title="Share profile">
                <Share2 size={16} />
              </MobileCoverButton>
            ),
            meta: mobileMeta,
            links,
            actions: mobileActions,
            note: connectStatus === 'error' && connectError ? (
              <p className="mt-3 text-sm font-medium text-rose-600">{connectError}</p>
            ) : null,
            stats: [
              ['Connections', profile.connectionsCount || 0, `/developers/${username}/connections`],
              ['Projects', projects.length, `/developers/${username}/projects`],
              ['Skills', skills.length, `/developers/${username}/skills`],
              ['Roles', experiences.length, `/developers/${username}/roles`],
            ],
          }}
          afterHero={mobileAfterHero}
          sections={mobileSections}
        />
      </div>

      {/* ------------------------------ desktop ------------------------------ */}
      <div className="hidden space-y-5 md:block">
      {/* ------------------------------ hero ------------------------------ */}
      <Reveal>
        <ProfileHero
          avatar={avatar}
          avatarAlt={`${name}'s avatar`}
          onAvatarClick={() => setShowAvatarModal(true)}
          statusDot={privacy.shouldShowOnline && isOnline ? 'Online' : null}
          name={name}
          username={profileUser.username}
          headline={profile.headline}
          coverLeft={
            <CoverButton as={Link} to="/developers">
              <ArrowLeft size={15} /> All developers
            </CoverButton>
          }
          coverRight={
            <CoverButton type="button" onClick={handleShare} aria-label="Share profile" title="Share profile" className="!w-9 !px-0">
              <Share2 size={16} />
            </CoverButton>
          }
          actions={actions}
          note={
            connectStatus === 'error' && connectError ? (
              <p className="mt-3 text-sm font-medium text-rose-600 md:text-right">{connectError}</p>
            ) : null
          }
          meta={meta}
          stats={[
            ['Connections', profile.connectionsCount || 0, `/developers/${username}/connections`],
            ['Projects', projects.length, `/developers/${username}/projects`],
            ['Skills', skills.length, `/developers/${username}/skills`],
            ['Roles', experiences.length, `/developers/${username}/roles`],
          ]}
        />
      </Reveal>

      <Reveal delay={0.05}>
        <SectionTabs items={tabs} />
      </Reveal>

      {/* ------------------------------ body ------------------------------ */}
      <div className="hidden grid-cols-1 gap-6 md:grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-6">
          <Reveal delay={0.1}>
            <SectionCard id="about" icon={UserRound} title="About">
              {profile.bio ? (
                <p className="whitespace-pre-line leading-[1.8] text-slate-600">{profile.bio}</p>
              ) : (
                <p className="text-sm text-slate-400">{firstName} hasn’t written a summary yet.</p>
              )}
            </SectionCard>
          </Reveal>

          {(profile.connections || []).length > 0 && (
            <SectionCard id="connections" icon={Users} title="Connections" count={profile.connections.length}>
              <div className="grid gap-3 sm:grid-cols-2">
                {profile.connections.map((connection) => (
                  <Link
                    key={connection.id}
                    to={`/developers/${connection.username}`}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3 transition hover:border-brand/40 hover:bg-brand-light/30"
                  >
                    {connection.avatar ? (
                      <img src={connection.avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-light font-bold text-brand-dark">
                        {(connection.full_name || connection.username || '?').charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{connection.full_name || connection.username}</p>
                      <p className="truncate text-xs text-slate-500">@{connection.username}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </SectionCard>
          )}

          {skills.length > 0 && (
            <SectionCard id="skills" icon={Layers} title="Skills" count={skills.length}>
              <SkillsPanel items={skills} sharedIds={sharedIds} />
            </SectionCard>
          )}

          {experiences.length > 0 && (
            <SectionCard id="experience" icon={Briefcase} title="Experience" count={experiences.length}>
              <ExperienceList items={experiences} />
            </SectionCard>
          )}

          {projects.length > 0 && (
            <SectionCard id="projects" icon={FolderGit2} title="Projects" count={projects.length}>
              <ProjectGrid items={projects} navigate={navigate} />
            </SectionCard>
          )}

          {education.length > 0 && (
            <SectionCard id="education" icon={GraduationCap} title="Education" count={education.length}>
              <EducationList items={education} />
            </SectionCard>
          )}

          {certifications.length > 0 && (
            <SectionCard id="certifications" icon={Award} title="Licenses & certifications" count={certifications.length}>
              <CertificationList items={certifications} />
            </SectionCard>
          )}
        </div>

        {/* ----------------------------- sidebar ----------------------------- */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:self-start">
          {!isAuthenticated && (
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#0b2a3a] to-[#06424b] p-6 text-white shadow-lg2">
              <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,rgba(8,166,184,0.55),transparent)]" />
              <div className="relative">
                <h3 className="text-lg font-extrabold leading-tight">Work with {firstName}</h3>
                <p className="mt-1.5 text-sm text-white/75">Create a free DevConnect account to connect, chat and team up on projects.</p>
                <Link
                  to="/register"
                  className={`mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:-translate-y-0.5 ${focusRing}`}
                >
                  Join for free <ArrowUpRight size={14} />
                </Link>
              </div>
            </div>
          )}

          {isAuthenticated && !isMe && myProfile && (
            <SideCard title="Skill match" icon={Target}>
              {(myProfile.skills || []).length === 0 ? (
                <p className="text-sm text-slate-500">
                  Add skills to your <Link to="/profile" className="font-semibold text-brand-dark hover:underline">profile</Link> to see how well you match with {firstName}.
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-4">
                    <MatchRing value={matchScore} />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {matchScore >= 60 ? 'Great fit' : matchScore >= 30 ? 'Some overlap' : 'Different stacks'}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        You share {sharedSkills.length} skill{sharedSkills.length === 1 ? '' : 's'} with {firstName}.
                      </p>
                    </div>
                  </div>
                  {sharedSkills.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {sharedSkills.slice(0, 8).map((s) => (
                        <span key={s.id} className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${categoryOf(s.skill).chip}`}>
                          {s.skill?.name}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </SideCard>
          )}

          <SideCard title="At a glance" icon={Compass}>
            <div className="space-y-4">
              <FactRow icon={Check} label="Availability">
                {profile.availability ? (
                  <span className={open ? 'text-emerald-700' : 'text-slate-500'}>
                    {availabilityLabel}
                    <span className="block text-xs font-medium text-slate-400">
                      {open ? 'Open to collaborate' : 'Not taking requests'}
                    </span>
                  </span>
                ) : (
                  <span className="font-medium text-slate-400">Not specified</span>
                )}
              </FactRow>
              {profile.location && <FactRow icon={MapPin} label="Location">{profile.location}</FactRow>}
              {roleLabel && <FactRow icon={Briefcase} label="Role">{roleLabel}</FactRow>}
              {age && <FactRow icon={Calendar} label="Age">{age}</FactRow>}
              {gender && <FactRow icon={UserCheck} label="Gender">{gender}</FactRow>}
            </div>
          </SideCard>

          {(email || phone) && (
            <SideCard title="Contact" icon={Mail}>
              <div className="space-y-2">
                {email && (
                  <a href={`mailto:${email}`} className="flex items-center gap-3 rounded-xl p-1 text-sm text-slate-600 hover:text-brand-dark">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Mail size={16} /></span>
                    <span className="min-w-0 flex-1 truncate">{email}</span>
                  </a>
                )}
                {phone && (
                  <a href={`tel:${phone}`} className="flex items-center gap-3 rounded-xl p-1 text-sm text-slate-600 hover:text-brand-dark">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Phone size={16} /></span>
                    <span className="min-w-0 flex-1 truncate">{phone}</span>
                  </a>
                )}
              </div>
            </SideCard>
          )}

          <SideCard title="Links" icon={Link2}>
            {links.length > 0 ? (
              <LinkList links={links} />
            ) : (
              <p className="text-sm text-slate-400">No links added yet</p>
            )}
          </SideCard>

          {interests.length > 0 && (
            <SideCard title="Interests" icon={Heart}>
              <InterestChips items={interests} />
            </SideCard>
          )}
        </aside>
      </div>

      </div>

      {/* --------------------------- avatar viewer --------------------------- */}
      <AnimatePresence>
        {showAvatarModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
            onClick={() => setShowAvatarModal(false)}
            role="dialog"
            aria-modal="true"
            aria-label={`${name}'s profile picture`}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className="relative max-h-[90vh] max-w-[90vw]"
              onClick={(e) => e.stopPropagation()}
            >
              <img src={avatar} alt={`${name}'s profile picture`} className="max-h-[80vh] max-w-full rounded-3xl object-contain shadow-2xl" />
              <button
                type="button"
                onClick={() => setShowAvatarModal(false)}
                className="absolute -right-3 -top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-lg transition hover:bg-slate-100"
                aria-label="Close photo"
              >
                <X size={18} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DeveloperDetail;