import { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ExternalLink, PlayCircle, ArrowLeft, Users, Clock, Calendar, Gauge, Loader2, MessageCircle,
  Check, Trash2, UserPlus, X, FileText, Layers, Target, Inbox, ListChecks, ChevronRight,
} from 'lucide-react';
import { GithubIcon } from '../../components/BrandIcons';
import axiosInstance from '../../utils/axios';
import {
  fetchProjectById, sendProjectJoinRequest, respondToProjectJoinRequest, deleteProject,
} from '../../store/slices/projectSlice';
import { fetchProfile } from '../../store/slices/profileSlice';
import { startConversation } from '../../store/slices/chatSlice';
import ProjectTaskBoard from '../../components/ProjectTaskBoard';
import useIsMobile from '../../hooks/useIsMobile';
import {
  MobileSection, MobileSectionNav, MobileBio, MobileCoverButton,
} from '../../components/profile/MobileProfile';
import { Modal, formatError, inputClasses } from '../../components/profile/ui';
import {
  STATUS_STYLES, TIME_COMMITMENT_OPTIONS, ROLE_OPTIONS, categoryOf, labelOf,
} from '../../components/project/projectOptions';

const formatDate = (value) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const linkClasses =
  'inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-brand/40 hover:bg-brand-light hover:text-brand-dark';

const Section = ({ title, children, className = '' }) => (
  <section className={className}>
    <h2 className="mb-4 flex items-center gap-3 text-lg font-bold text-slate-900">
      {title}
      <span className="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent" />
    </h2>
    {children}
  </section>
);

const ProjectDetail = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { id } = useParams();
  const { project: stored, loading } = useSelector((state) => state.project);
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const isMobile = useIsMobile();

  const [joinOpen, setJoinOpen] = useState(false);
  const [joinMessage, setJoinMessage] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [requests, setRequests] = useState([]);

  // Ignore a previously viewed project while the new one loads
  const project = stored && String(stored.id) === String(id) ? stored : null;
  const isOwner = !!(project && isAuthenticated && project.owner?.id === user?.id);

  const reload = useCallback(() => dispatch(fetchProjectById(id)), [dispatch, id]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Owner: pending join requests
  const loadRequests = useCallback(async () => {
    try {
      const res = await axiosInstance.get(`/projects/${id}/join-requests/`);
      const list = Array.isArray(res.data) ? res.data : res.data.results || [];
      setRequests(list.filter((r) => r.status === 'pending'));
    } catch {
      setRequests([]);
    }
  }, [id]);

  useEffect(() => {
    if (isOwner) loadRequests();
  }, [isOwner, loadRequests]);

  const handleJoin = async (e) => {
    e.preventDefault();
    setJoining(true);
    setJoinError('');
    try {
      await dispatch(sendProjectJoinRequest({ projectId: id, message: joinMessage.trim() })).unwrap();
      setJoinOpen(false);
      setJoinMessage('');
      await reload();
    } catch (err) {
      setJoinError(formatError(err) || 'Could not send your request.');
    } finally {
      setJoining(false);
    }
  };

  const respond = async (requestId, response) => {
    await dispatch(respondToProjectJoinRequest({ requestId, response }));
    await Promise.all([loadRequests(), reload()]);
  };

  const handleMessageOwner = async () => {
    setMessaging(true);
    const res = await dispatch(startConversation(project.owner.id));
    setMessaging(false);
    if (startConversation.fulfilled.match(res)) navigate(`/messages/${res.payload.id}`);
  };

  const handleDelete = async () => {
    const res = await dispatch(deleteProject(project.id));
    if (deleteProject.fulfilled.match(res)) {
      // Refresh profile to remove the deleted project from owned_projects
      await dispatch(fetchProfile()).unwrap();
      navigate('/projects');
    }
    setConfirmDelete(false);
  };

  if (!project) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-sm text-slate-400">
        {loading ? 'Loading project...' : (
          <div className="flex flex-col items-center gap-3">
            <p>Project not found</p>
            <Link to="/projects" className="btn-solid rounded-full px-5 py-2 text-sm font-semibold">Back to projects</Link>
          </div>
        )}
      </div>
    );
  }

  const {
    title, short_description, full_description, owner, category, status, difficulty, image,
    github_url, live_url, demo_url, team_size, time_commitment, roles_needed = [], tags = [],
    start_date, end_date, is_open, members = [], member_count, technology_list = [],
    required_skill_list = [], is_member, my_join_status,
  } = project;

  const cat = categoryOf(category);
  const CatIcon = cat.icon;
  const ownerName = [owner?.first_name, owner?.last_name].filter(Boolean).join(' ') || owner?.username;
  const hasLinks = github_url || live_url || demo_url;
  const canRequest = isAuthenticated && !isOwner && !is_member && !my_join_status && is_open !== false && status !== 'completed' && status !== 'archived';

  const userName = (u) => [u?.first_name, u?.last_name].filter(Boolean).join(' ') || u?.username;
  const avatarOf = (u) => u?.profile?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(userName(u) || '?')}&background=6366f1&color=fff&size=96`;

  const modals = (
    <>
      {joinOpen && (
      <Modal title="Request to join" onClose={() => setJoinOpen(false)}>
          <form onSubmit={handleJoin} className="space-y-4">
            <p className="text-sm text-slate-500">Tell the owner why you&apos;d like to join <strong className="text-slate-800">{title}</strong>.</p>
            <textarea value={joinMessage} onChange={(e) => setJoinMessage(e.target.value)} rows={5} maxLength={500} placeholder="Hi! I'm a React developer and I'd love to help with..." className={inputClasses} />
            {joinError && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{joinError}</p>}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setJoinOpen(false)} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
              <button type="submit" disabled={joining} className="btn-solid inline-flex items-center gap-2 rounded-full px-6 py-2 text-sm font-semibold">
                {joining && <Loader2 size={15} className="animate-spin" />} Send request
              </button>
            </div>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <Modal title="Delete this project?" onClose={() => setConfirmDelete(false)}>
          <p className="text-sm text-slate-600"><strong className="text-slate-900">{title}</strong> and all its tasks will be permanently deleted.</p>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="button" onClick={handleDelete} className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700">Delete project</button>
          </div>
        </Modal>
      )}
    </>
  );

  /* ----------------------------- phone layout ----------------------------- */
  if (isMobile) {
    const chip = 'rounded-full px-2.5 py-1 text-xs font-bold capitalize';
    const actionBtn = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition';
    const facts = [
      [Users, `${member_count ?? members.length}/${team_size}`, 'Team size'],
      [Clock, labelOf(TIME_COMMITMENT_OPTIONS, time_commitment), 'Commitment'],
      [Calendar, start_date || end_date ? `${formatDate(start_date) || '—'} → ${formatDate(end_date) || '—'}` : 'Flexible', 'Timeline'],
    ];
    const showTasks = is_member || isOwner;
    const navItems = [
      { id: 'm-about', label: 'About' },
      { id: 'm-stack', label: 'Stack' },
      { id: 'm-roles', label: 'Looking for' },
      { id: 'm-team', label: 'Team' },
      ...(isOwner && requests.length > 0 ? [{ id: 'm-requests', label: 'Requests' }] : []),
      ...(showTasks ? [{ id: 'm-tasks', label: 'Tasks' }] : []),
    ];
    const emptyLine = (text) => <p className="text-sm text-slate-400">{text}</p>;

    return (
      <div className="space-y-4">
        <section className="overflow-hidden rounded-3xl bg-[#071a26] text-white shadow-lg2">
          {/* cover: the project image is shown properly instead of a faint 30% wash */}
          <div className="relative h-44 overflow-hidden">
            {image ? (
              <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <>
                <div
                  aria-hidden
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(360px 180px at 10% -20%, rgba(34,211,238,0.32), transparent 65%), radial-gradient(320px 200px at 100% 130%, rgba(99,102,241,0.40), transparent 65%), linear-gradient(120deg, #06121d 0%, #0b2a3a 55%, #0a4a58 100%)',
                  }}
                />
                <div
                  aria-hidden
                  className="absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_80%_10%,black_10%,transparent_70%)]"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
                    backgroundSize: '28px 28px',
                  }}
                />
                <span className="absolute right-5 top-1/2 flex h-20 w-20 -translate-y-1/2 items-center justify-center rounded-3xl bg-white/10 text-cyan-200 ring-1 ring-white/15">
                  <CatIcon size={38} />
                </span>
              </>
            )}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-[#071a26]" />
            <div className="relative z-10 p-3">
              <MobileCoverButton as={Link} to="/projects">
                <ArrowLeft size={15} /> Projects
              </MobileCoverButton>
            </div>
          </div>

          <div className="relative -mt-12 px-4 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`${chip} ${STATUS_STYLES[status] || STATUS_STYLES.archived}`}>{status}</span>
              <span className={`${chip} inline-flex items-center gap-1 bg-white/15 backdrop-blur`}><CatIcon size={12} /> {cat.label}</span>
              <span className={`${chip} bg-white/10 text-cyan-200 backdrop-blur`}>{difficulty}</span>
            </div>
            <h1 className="mt-3 break-words text-[1.6rem] font-extrabold leading-tight tracking-tight">{title}</h1>
            {short_description && <p className="mt-1.5 text-[0.95rem] leading-snug text-slate-300">{short_description}</p>}
            <Link to={`/developers/${owner?.username}`} className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm text-slate-300">
              <img src={avatarOf(owner)} alt="" className="h-7 w-7 rounded-full object-cover ring-2 ring-white/20" />
              <span>by <strong className="font-semibold text-white">{ownerName}</strong></span>
            </Link>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isOwner && (
                <>
                  <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-white/15 px-4 text-sm font-semibold">Your project</span>
                  <button type="button" onClick={() => setConfirmDelete(true)} className={`${actionBtn} flex-none border border-white/25 text-white/90 active:bg-red-500/20`}>
                    <Trash2 size={15} /> Delete
                  </button>
                </>
              )}
              {!isOwner && is_member && (
                <span className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-400/20 px-4 text-sm font-semibold text-emerald-200"><Check size={15} /> You&apos;re on the team</span>
              )}
              {!isOwner && !is_member && my_join_status === 'pending' && (
                <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-white/15 px-4 text-sm font-semibold">Request sent</span>
              )}
              {!isOwner && !is_member && my_join_status === 'rejected' && (
                <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-white/10 px-4 text-sm font-semibold text-slate-300">Request declined</span>
              )}
              {!isOwner && is_open === false && !is_member && (
                <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-white/10 px-4 text-sm font-semibold text-slate-300">Not accepting members</span>
              )}
              {canRequest && (
                <button type="button" onClick={() => setJoinOpen(true)} className={`${actionBtn} btn-3d w-full flex-none`}>
                  <UserPlus size={16} /> Request to join
                </button>
              )}
              {isAuthenticated && !isOwner && (
                <button type="button" onClick={handleMessageOwner} disabled={messaging} className={`${actionBtn} border border-white/30 bg-white/10 disabled:opacity-60`}>
                  <MessageCircle size={16} /> {messaging ? 'Opening...' : 'Message owner'}
                </button>
              )}
            </div>
          </div>

          {/* quick facts: inline grid because index.css rewrites grid-cols-* classes on phones */}
          <div className="grid gap-px border-t border-white/10 bg-white/10" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {facts.map(([Icon, value, label], i) => (
              <div key={label} className="flex items-center gap-3 bg-[#0a2230] px-4 py-3" style={i === 2 ? { gridColumn: 'span 2' } : undefined}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-cyan-200"><Icon size={16} /></span>
                <div className="min-w-0">
                  <span className="block break-words text-sm font-bold capitalize leading-tight">{value}</span>
                  <span className="text-xs text-slate-400">{label}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {hasLinks && (
          <div className="flex flex-wrap gap-2">
            {github_url && <a href={github_url} target="_blank" rel="noopener noreferrer" className={`${linkClasses} min-h-11 flex-1 justify-center`}><GithubIcon size={16} /> GitHub</a>}
            {live_url && <a href={live_url} target="_blank" rel="noopener noreferrer" className={`${linkClasses} min-h-11 flex-1 justify-center`}><ExternalLink size={16} /> Live site</a>}
            {demo_url && <a href={demo_url} target="_blank" rel="noopener noreferrer" className={`${linkClasses} min-h-11 flex-1 justify-center`}><PlayCircle size={16} /> Demo</a>}
          </div>
        )}

        <MobileSectionNav items={navItems} />

        <MobileSection id="about" icon={FileText} title="About this project">
          {full_description || short_description ? (
            <MobileBio text={full_description || short_description} />
          ) : emptyLine('No description added yet')}
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
              {tags.map((t) => <span key={t} className="font-mono text-xs font-medium text-brand-dark">#{t}</span>)}
            </div>
          )}
        </MobileSection>

        <MobileSection id="stack" icon={Layers} title="Tech stack" count={technology_list.length}>
          {technology_list.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {technology_list.map((t) => (
                <span key={t.id} className="rounded-full bg-slate-100 px-3 py-1.5 font-mono text-[0.8rem] font-medium text-slate-700 ring-1 ring-slate-200">{t.name}</span>
              ))}
            </div>
          ) : emptyLine('No technologies specified')}
        </MobileSection>

        <MobileSection id="roles" icon={Target} title="Looking for">
          {roles_needed.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {roles_needed.map((r) => <span key={r} className="rounded-full bg-brand-light px-3 py-1.5 text-xs font-semibold text-brand-dark">{labelOf(ROLE_OPTIONS, r)}</span>)}
            </div>
          ) : emptyLine('No specific roles listed')}
          {required_skill_list.length > 0 && (
            <>
              <h3 className="mb-2 mt-4 text-sm font-semibold text-slate-500">Required skills</h3>
              <div className="flex flex-wrap gap-2">
                {required_skill_list.map((s) => <span key={s.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">{s.name}</span>)}
              </div>
            </>
          )}
        </MobileSection>

        <MobileSection id="team" icon={Users} title="Team" count={members.length}>
          {members.length > 0 ? (
            <ul className="-my-1 divide-y divide-slate-100">
              {members.map((m) => (
                <li key={m.id}>
                  <Link to={`/developers/${m.user?.username}`} className="flex min-h-14 items-center gap-3 py-2 active:bg-slate-50">
                    <img src={avatarOf(m.user)} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-semibold text-slate-900">{userName(m.user)}</h4>
                      <span className="text-xs capitalize text-slate-400">{m.role}</span>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : emptyLine('No members yet')}
        </MobileSection>

        {isOwner && requests.length > 0 && (
          <MobileSection id="requests" icon={Inbox} title="Join requests" count={requests.length}>
            <ul className="-my-1 divide-y divide-slate-100">
              {requests.map((r) => (
                <li key={r.id} className="py-3">
                  <Link to={`/developers/${r.user?.username}`} className="flex items-start gap-3">
                    <img src={avatarOf(r.user)} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-slate-900">{userName(r.user)}</h4>
                      {r.message && <p className="mt-0.5 line-clamp-3 text-sm text-slate-500">{r.message}</p>}
                    </div>
                  </Link>
                  <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                    <button type="button" onClick={() => respond(r.id, 'accept')} className="btn-solid inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-semibold"><Check size={15} /> Accept</button>
                    <button type="button" onClick={() => respond(r.id, 'reject')} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-slate-200 text-sm font-semibold text-slate-600 active:bg-red-50 active:text-red-600"><X size={15} /> Decline</button>
                  </div>
                </li>
              ))}
            </ul>
          </MobileSection>
        )}

        {showTasks && (
          <MobileSection id="tasks" icon={ListChecks} title="Tasks">
            <ProjectTaskBoard />
          </MobileSection>
        )}

        {modals}
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-900 via-slate-900 to-[#06424b] text-white shadow-lg2">
        {image && <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div
          className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
            backgroundSize: '34px 34px',
          }}
        />
        <div className="orb -left-10 -top-16 h-52 w-52 bg-brand" />
        <div className="orb -bottom-24 right-1/4 h-60 w-60 bg-indigo-500" style={{ animationDelay: '-4s' }} />

        <div className="relative z-10 px-6 py-8 sm:px-10 sm:py-10">
          <Link to="/projects" className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-300 transition-colors hover:text-white">
            <ArrowLeft size={15} /> All projects
          </Link>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 max-w-3xl">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-cyan-200 backdrop-blur"><CatIcon size={24} /></span>
                <div className="flex flex-wrap gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${STATUS_STYLES[status] || STATUS_STYLES.archived}`}>{status}</span>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold backdrop-blur">{cat.label}</span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium capitalize text-cyan-200 backdrop-blur">{difficulty}</span>
                </div>
              </div>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
              {short_description && <p className="mt-2 text-base text-slate-300">{short_description}</p>}
              <Link to={`/developers/${owner?.username}`} className="mt-4 inline-flex items-center gap-2 text-sm text-slate-300 transition-colors hover:text-white">
                <img src={avatarOf(owner)} alt="" className="h-7 w-7 rounded-full object-cover" />
                by <strong className="font-semibold text-white">{ownerName}</strong>
              </Link>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              {isOwner && (
                <>
                  <span className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur">Your project</span>
                  <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-sm font-semibold text-white/90 transition-colors hover:border-red-300/60 hover:bg-red-500/20">
                    <Trash2 size={15} /> Delete
                  </button>
                </>
              )}
              {!isOwner && is_member && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-4 py-2 text-sm font-semibold text-emerald-200"><Check size={15} /> You&apos;re on the team</span>
              )}
              {!isOwner && !is_member && my_join_status === 'pending' && (
                <span className="rounded-full bg-white/15 px-4 py-2 text-sm font-semibold backdrop-blur">Request sent</span>
              )}
              {!isOwner && !is_member && my_join_status === 'rejected' && (
                <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-slate-300">Request declined</span>
              )}
              {canRequest && (
                <button type="button" onClick={() => setJoinOpen(true)} className="btn-3d inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold">
                  <UserPlus size={16} /> Request to join
                </button>
              )}
              {!isOwner && is_open === false && !is_member && (
                <span className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-slate-300">Not accepting members</span>
              )}
              {isAuthenticated && !isOwner && (
                <button type="button" onClick={handleMessageOwner} disabled={messaging} className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold backdrop-blur transition-colors hover:bg-white/20 disabled:opacity-60">
                  <MessageCircle size={16} /> {messaging ? 'Opening...' : 'Message owner'}
                </button>
              )}
            </div>
          </div>

          {/* quick facts */}
          <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4">
            {[
              [Users, `${member_count ?? members.length}/${team_size}`, 'Team'],
              [Clock, labelOf(TIME_COMMITMENT_OPTIONS, time_commitment), 'Commitment'],
              [Gauge, difficulty, 'Difficulty'],
              [Calendar, start_date || end_date ? `${formatDate(start_date) || '—'} → ${formatDate(end_date) || '—'}` : 'Flexible', 'Timeline'],
            ].map(([Icon, value, label]) => (
              <div key={label} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-cyan-200"><Icon size={18} /></span>
                <div className="min-w-0">
                  <span className="block truncate text-sm font-bold capitalize leading-tight">{value}</span>
                  <span className="text-xs text-slate-400">{label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Body */}
      <div className="grid grid-cols-1 gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-12">
          <Section title="About this project">
            {full_description || short_description ? (
              <p className="whitespace-pre-line leading-relaxed text-slate-600">{full_description || short_description}</p>
            ) : (
              <p className="text-sm text-slate-400">No description added yet</p>
            )}
            {tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1">
                {tags.map((t) => <span key={t} className="font-mono text-xs font-medium text-brand-dark">#{t}</span>)}
              </div>
            )}
          </Section>

          <Section title={`Team (${members.length})`}>
            {members.length > 0 ? (
              <div className="grid grid-cols-1 gap-x-10 gap-y-4 sm:grid-cols-2">
                {members.map((m) => (
                  <Link key={m.id} to={`/developers/${m.user?.username}`} className="group flex items-center gap-3">
                    <img src={avatarOf(m.user)} alt="" className="h-11 w-11 rounded-full object-cover" />
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-semibold text-slate-900 transition-colors group-hover:text-brand-dark">{userName(m.user)}</h4>
                      <span className="text-xs capitalize text-slate-400">{m.role}</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-400">No members yet</p>
            )}
          </Section>

          {isOwner && requests.length > 0 && (
            <Section title={`Join requests (${requests.length})`}>
              <ul className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <li key={r.id} className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center">
                    <Link to={`/developers/${r.user?.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <img src={avatarOf(r.user)} alt="" className="h-11 w-11 rounded-full object-cover" />
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-semibold text-slate-900">{userName(r.user)}</h4>
                        {r.message && <p className="line-clamp-2 text-sm text-slate-500">{r.message}</p>}
                      </div>
                    </Link>
                    <div className="flex shrink-0 gap-2">
                      <button type="button" onClick={() => respond(r.id, 'accept')} className="btn-solid inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-semibold"><Check size={14} /> Accept</button>
                      <button type="button" onClick={() => respond(r.id, 'reject')} className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-4 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"><X size={14} /> Decline</button>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {(is_member || isOwner) && (
            <Section title="Tasks">
              <ProjectTaskBoard />
            </Section>
          )}
        </div>

        <aside className="space-y-10">
          <Section title="Tech stack">
            {technology_list.length > 0 ? (
              <div className="flex flex-wrap gap-x-3 gap-y-2">
                {technology_list.map((t) => <span key={t.id} className="font-mono text-sm font-medium text-brand-dark">#{t.name.toLowerCase().replace(/\s+/g, '')}</span>)}
              </div>
            ) : <p className="text-sm text-slate-400">No technologies specified</p>}
          </Section>

          <Section title="Looking for">
            {roles_needed.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {roles_needed.map((r) => <span key={r} className="rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">{labelOf(ROLE_OPTIONS, r)}</span>)}
              </div>
            ) : <p className="text-sm text-slate-400">No specific roles listed</p>}
            {required_skill_list.length > 0 && (
              <>
                <h3 className="mb-2 mt-6 text-xs font-bold uppercase tracking-wider text-slate-400">Required skills</h3>
                <div className="flex flex-wrap gap-2">
                  {required_skill_list.map((s) => <span key={s.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">{s.name}</span>)}
                </div>
              </>
            )}
          </Section>

          <Section title="Links">
            <div className="flex flex-wrap gap-2.5">
              {github_url && <a href={github_url} target="_blank" rel="noopener noreferrer" className={linkClasses}><GithubIcon size={16} /> GitHub</a>}
              {live_url && <a href={live_url} target="_blank" rel="noopener noreferrer" className={linkClasses}><ExternalLink size={16} /> Live site</a>}
              {demo_url && <a href={demo_url} target="_blank" rel="noopener noreferrer" className={linkClasses}><PlayCircle size={16} /> Demo</a>}
              {!hasLinks && <p className="text-sm text-slate-400">No links added yet</p>}
            </div>
          </Section>
        </aside>
      </div>

      {modals}
    </div>
  );
};

export default ProjectDetail;