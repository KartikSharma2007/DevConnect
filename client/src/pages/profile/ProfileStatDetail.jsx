import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, ExternalLink, FolderGit2, Sparkles, Users } from 'lucide-react';
import axiosInstance from '../../utils/axios';
import { fetchUserByUsername } from '../../store/slices/authSlice';
import { SkillIcon } from '../../components/profile/OrgLogo';
import ProfileActionMenu from '../../components/ProfileActionMenu';

const TITLES = {
  connections: 'Connections',
  projects: 'Projects',
  skills: 'Skills',
  roles: 'Roles',
};

const ProfileStatDetail = () => {
  const { username, stat } = useParams();
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.auth.user);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const isOwnProfile = !username || profile?.user?.id === currentUser?.id;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const load = async () => {
      try {
        if (!username) {
          const res = await axiosInstance.get('/users/me/profile/');
          if (!cancelled) setProfile(res.data);
        } else {
          const result = await dispatch(fetchUserByUsername(username));
          if (fetchUserByUsername.fulfilled.match(result)) {
            const userId = result.payload?.id;
            if (userId) {
              const res = await axiosInstance.get(`/users/${userId}/profile/`);
              if (!cancelled) setProfile(res.data);
            }
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [dispatch, username]);

  const backTo = username ? `/developers/${username}` : '/profile';
  const title = TITLES[stat] || 'Profile';
  const projects = useMemo(
    () => [...(profile?.portfolio_projects || []), ...(profile?.owned_projects || [])],
    [profile],
  );

  if (loading) return <div className="min-h-[240px] text-sm text-slate-400">Loading {title.toLowerCase()}…</div>;
  if (!profile) return <div className="min-h-[240px] text-sm text-slate-400">Profile not found.</div>;

  const cards = {
    connections: (profile.connections || []).map((item) => ({
      id: item.id,
      title: item.full_name || item.username,
      subtitle: `@${item.username}`,
      avatar: item.avatar,
    })),
    projects: projects.map((item) => ({
      id: item.id,
      title: item.title,
      subtitle: item.short_description || item.description || '',
      image: item.image,
      status: item.status,
      project_url: item.project_url || item.live_url || item.demo_url,
      repo_url: item.repo_url || item.github_url,
      technologies: (item.technologies || []).map((tech) => typeof tech === 'string' ? tech : tech?.name).filter(Boolean),
    })),
    skills: (profile.skills || []).map((item) => ({
      id: item.id,
      title: item.skill?.name || item.name,
      subtitle: item.proficiency || '',
    })),
    roles: (profile.experiences || []).map((item) => ({
      id: item.id,
      title: item.title,
      subtitle: [item.company, item.employment_type].filter(Boolean).join(' · '),
      employment_type: item.employment_type,
      location: item.location,
    })),
  };
  const icon = stat === 'connections' ? Users : stat === 'projects' ? FolderGit2 : stat === 'skills' ? Sparkles : Briefcase;
  const Icon = icon;
  const items = cards[stat] || [];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <Link to={backTo} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-dark">
        <ArrowLeft size={16} /> Back to profile
      </Link>
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-light text-brand-dark"><Icon size={21} /></span>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">{items.length} {items.length === 1 ? 'item' : 'items'}</p>
        </div>
      </div>
      {stat === 'connections' && items.length > 0 ? (
        <div className="grid gap-4">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-5">
              <Link to={`/developers/${item.subtitle?.slice(1)}`} className="flex min-w-0 flex-1 items-center gap-4">
                {item.avatar ? <img src={item.avatar} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-light text-xl font-bold text-brand-dark">{(item.title || '?').charAt(0).toUpperCase()}</span>}
                <div className="min-w-0">
                  <p className="truncate text-lg font-bold text-slate-900">{item.title}</p>
                  <p className="truncate text-sm text-slate-500">{item.subtitle}</p>
                </div>
              </Link>
              {isOwnProfile && (
                <ProfileActionMenu
                  userId={item.id}
                  userName={item.title}
                  profileUrl={`${window.location.origin}/developers/${item.subtitle?.slice(1)}`}
                  isConnected
                  onRemoved={(removedUserId) => {
                    setProfile((current) => ({
                      ...current,
                      connections: (current.connections || []).filter((peer) => peer.id !== removedUserId),
                      connectionsCount: Math.max(0, (current.connectionsCount || 1) - 1),
                    }));
                  }}
                />
              )}
            </div>
          ))}
        </div>
      ) : stat === 'projects' && items.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-card">
              {item.image ? (
                <img src={item.image} alt="" className="h-44 w-full object-cover" />
              ) : (
                <div className="flex h-44 items-center justify-center bg-gradient-to-br from-brand-light via-sky-50 to-indigo-100">
                  <FolderGit2 size={44} className="text-brand" />
                </div>
              )}
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold text-slate-900">{item.title}</h2>
                  {item.status && <span className="rounded-full bg-brand-light px-2.5 py-1 text-xs font-semibold capitalize text-brand-dark">{item.status}</span>}
                </div>
                {item.subtitle && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-500">{item.subtitle}</p>}
                {item.technologies?.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{item.technologies.slice(0, 6).map((tech) => <span key={tech} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{tech}</span>)}</div>}
                <div className="mt-5 flex flex-wrap gap-2">
                  {item.project_url && <a href={item.project_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white"><ExternalLink size={14} /> Live project</a>}
                  {item.repo_url && <a href={item.repo_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">View code</a>}
                  <Link to={`/projects/${item.id}`} className="inline-flex items-center rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Project page</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : stat === 'skills' && items.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {items.map((item) => (
            <div key={item.id} className="inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
              <SkillIcon name={item.title} className="h-7 w-7" fallback={<Sparkles size={16} className="text-brand" />} />
              <span className="font-semibold text-slate-800">{item.title}</span>
              {item.subtitle && <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs font-semibold capitalize text-brand-dark">{item.subtitle}</span>}
            </div>
          ))}
        </div>
      ) : stat === 'roles' && items.length > 0 ? (
        <div className="grid gap-5">
          {items.map((item) => (
            <article key={item.id} className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
              <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-brand to-indigo-500" />
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-light text-brand-dark">
                  <Briefcase size={24} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-bold text-slate-900">{item.title}</h2>
                  {item.subtitle && <p className="mt-1 text-sm font-medium text-slate-500">{item.subtitle}</p>}
                </div>
                <span className="self-start rounded-full border border-brand/20 bg-brand-light px-3 py-1.5 text-xs font-bold capitalize text-brand-dark sm:self-center">
                  {item.employment_type || 'Role'}
                </span>
              </div>
              {item.location && <p className="mt-4 text-sm text-slate-500">{item.location}</p>}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No {title.toLowerCase()} to show.</div>
      )}
    </div>
  );
};

export default ProfileStatDetail;
