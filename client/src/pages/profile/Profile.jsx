import { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin, Pencil, Plus, ChevronDown, Globe, Briefcase, GraduationCap, FolderGit2,
  Sparkles, Award, User, Users, Link2, Heart, Eye, Mail, Phone, Calendar, UserCheck,
  Share2, BadgeCheck, ArrowUpRight, Check,
} from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../../components/BrandIcons';
import { usePrivacy } from '../../hooks/usePrivacy';
import {
  fetchProfile, updateProfile, saveProfileSection, deleteProfileSection,
  addSkillToProfile, removeSkillFromProfile, addInterestToProfile, removeInterestFromProfile,
} from '../../store/slices/profileSlice';
import { Modal } from '../../components/profile/ui';
import { addToast } from '../../components/Toast';
import axiosInstance from '../../utils/axios';
import { Trash2 } from 'lucide-react';
import {
  focusRing, Reveal, SectionCard, SideCard, EmptyState, ProfileHero, CoverButton, Chip, LiveDot,
  SectionTabs, ExperienceList, EducationList, ProjectGrid, CertificationList, SkillsPanel, LinkList,
  InterestChips,
} from '../../components/profile/ProfileSections';
import {
  MobileProfile, MobileCoverButton, MobileStrengthCard, MobileBio, MobileConnectionStrip, MobileContactRows,
} from '../../components/profile/MobileProfile';
import {
  IntroForm, AboutForm, LinksForm, ExperienceForm, EducationForm, ProjectForm,
  CertificationForm, CatalogManager,
} from '../../components/profile/SectionForms';
import {
  ROLE_OPTIONS, EXPERIENCE_LEVEL_OPTIONS, AVAILABILITY_OPTIONS, labelFor,
} from '../../components/profile/options';

const displayName = (user) => {
  if (!user) return '';
  const full = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return full || user.username;
};

const strengthLevel = (value) => {
  if (value >= 90) return 'All-Star';
  if (value >= 70) return 'Advanced';
  if (value >= 40) return 'Intermediate';
  return 'Beginner';
};

// Which modal fixes each checklist item
const CHECKLIST_TARGET = {
  headline: 'intro', role: 'intro', location: 'intro', availability: 'intro',
  bio: 'about', links: 'links', skills: 'skills',
  experience: 'experience', education: 'education', projects: 'project',
};

const MODAL_TITLES = {
  intro: 'Edit intro',
  about: 'Edit about',
  links: 'Edit links',
  experience: 'experience',
  education: 'education',
  project: 'project',
  certification: 'certification',
  skills: 'Manage skills',
  interests: 'Manage interests',
};

const ADD_MENU = [
  ['about', 'About', User],
  ['experience', 'Experience', Briefcase],
  ['education', 'Education', GraduationCap],
  ['project', 'Project', FolderGit2],
  ['skills', 'Skills', Sparkles],
  ['certification', 'Certification', Award],
  ['links', 'Links', Link2],
];

const RING_R = 34;
const RING_C = 2 * Math.PI * RING_R;

// Owned (team) projects live in a different list from portfolio projects
const projectSection = (item) =>
  item.owner !== undefined || item.category !== undefined || item.short_description !== undefined
    ? 'owned_projects'
    : 'portfolio_projects';

const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { profile, loading } = useSelector((state) => state.profile);
  const { isAuthenticated } = useSelector((state) => state.auth);

  const [modal, setModal] = useState(null); // { type, item }
  const [confirm, setConfirm] = useState(null); // { section, item, label }
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    if (!profile?.user?.id) return;
    axiosInstance.get(`/users/${profile.user.id}/profile/online/`)
      .then((res) => setIsOnline(res.data.is_online))
      .catch(() => setIsOnline(false));
  }, [profile?.user?.id]);

  useEffect(() => {
    if (isAuthenticated) dispatch(fetchProfile());
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const open = (type, item = null) => {
    setMenuOpen(false);
    setModal({ type, item });
  };
  const close = useCallback(() => setModal(null), []);

  // Dispatch a thunk and throw its error payload when it fails (forms show it)
  const run = async (action) => {
    const res = await dispatch(action);
    if (res.meta.requestStatus === 'rejected') throw res.payload || { message: 'Something went wrong.' };
    return res;
  };

  const runChecklist = (key) => {
    if (key === 'avatar') return navigate('/settings');
    return open(CHECKLIST_TARGET[key] || 'intro');
  };

  // Hooks must run on every render, so this stays ABOVE the early returns below.
  const privacy = usePrivacy(profile, true);

  if (!isAuthenticated) {
    return <div className="flex min-h-[240px] items-center justify-center text-sm text-slate-400">Please log in to view your profile.</div>;
  }
  if (loading && !profile) {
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
      </div>
    );
  }
  if (!profile) {
    return <div className="flex min-h-[240px] items-center justify-center text-sm text-slate-400">Profile not found.</div>;
  }

  const name = displayName(profile.user);
  const username = profile.user?.username;
  const avatar =
    profile.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=08A6B8&color=fff&size=256&bold=true`;
  const skills = profile.skills || [];
  const interests = profile.interests || [];
  const experiences = profile.experiences || [];
  const education = profile.education || [];
  const projects = [...(profile.portfolio_projects || []), ...(profile.owned_projects || [])];
  const certifications = profile.certifications || [];
  const checklist = profile.checklist || [];
  const missing = checklist.filter((c) => !c.done);
  const strength = profile.profile_completion || 0;

  const askDelete = (section, label) => (item) =>
    setConfirm({ section, item, label: label(item) });

  const roleLabel = labelFor(ROLE_OPTIONS, profile.role);
  const levelLabel = labelFor(EXPERIENCE_LEVEL_OPTIONS, profile.experience_level);
  const availabilityLabel = labelFor(AVAILABILITY_OPTIONS, profile.availability);
  const isOpen = !!profile.availability && profile.availability !== 'not_looking';

  const links = [
    ['github_url', 'GitHub', GithubIcon],
    ['linkedin_url', 'LinkedIn', LinkedinIcon],
    ['portfolio_url', 'Portfolio', Briefcase],
    ['website_url', 'Website', Globe],
  ]
    .filter(([key]) => profile[key])
    .map(([key, label, icon]) => ({ href: profile[key], label, icon }));

  const handleShare = async () => {
    const url = `${window.location.origin}/developers/${username}`;
    try {
      await navigator.clipboard.writeText(url);
      addToast({ verb: 'system', description: 'Public profile link copied' });
    } catch {
      setNotice(url);
    }
  };

  /* ----------------------------- modal body ----------------------------- */
  const renderModal = () => {
    const { type, item } = modal;
    const common = { onDone: close, onCancel: close };
    const saveProfile = (data) => run(updateProfile(data));
    const sectionProps = (section) => ({
      item,
      onSave: (data) => run(saveProfileSection({ section, id: item?.id, data })),
      onDelete: item ? () => run(deleteProfileSection({ section, id: item.id })) : undefined,
      ...common,
    });

    switch (type) {
      case 'intro': return <IntroForm profile={profile} onSave={saveProfile} {...common} />;
      case 'about': return <AboutForm profile={profile} onSave={saveProfile} {...common} />;
      case 'links': return <LinksForm profile={profile} onSave={saveProfile} {...common} />;
      case 'experience': return <ExperienceForm {...sectionProps('experiences')} />;
      case 'education': return <EducationForm {...sectionProps('education')} />;
      case 'project': return <ProjectForm {...sectionProps('portfolio_projects')} />;
      case 'certification': return <CertificationForm {...sectionProps('certifications')} />;
      case 'skills':
        return (
          <>
            <CatalogManager
              noun="skill"
              catalogUrl="/users/skills/"
              withProficiency
              current={skills.map((s) => ({ id: s.skill.id, name: s.skill.name, proficiency: s.proficiency }))}
              onAdd={(id, proficiency) => run(addSkillToProfile({ skill_id: id, proficiency }))}
              onRemove={(id) => run(removeSkillFromProfile(id))}
            />
            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
              <button type="button" onClick={close} className="btn-solid rounded-full px-6 py-2 text-sm font-semibold">Done</button>
            </div>
          </>
        );
      case 'interests':
        return (
          <>
            <CatalogManager
              noun="interest"
              catalogUrl="/users/interests/"
              current={interests.map((i) => ({ id: i.interest.id, name: i.interest.name }))}
              onAdd={(id) => run(addInterestToProfile({ interest_id: id }))}
              onRemove={(id) => run(removeInterestFromProfile(id))}
            />
            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
              <button type="button" onClick={close} className="btn-solid rounded-full px-6 py-2 text-sm font-semibold">Done</button>
            </div>
          </>
        );
      default: return null;
    }
  };

  const modalTitle = modal
    ? ['experience', 'education', 'project', 'certification'].includes(modal.type)
      ? `${modal.item ? 'Edit' : 'Add'} ${MODAL_TITLES[modal.type]}`
      : MODAL_TITLES[modal.type]
    : '';

  /* ----------------------------- hero pieces ----------------------------- */

  const renderAddMenu = ({
    wrapperClass = '',
    buttonClass = 'px-5 py-2.5 text-sm',
    label = 'Add section',
  } = {}) => (
    <div className={`relative ${wrapperClass}`}>
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        className={`btn-solid inline-flex items-center justify-center gap-1.5 rounded-full font-semibold ${buttonClass} ${focusRing}`}
      >
        <Plus size={15} /> {label} <ChevronDown size={15} />
      </button>
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
          <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-lg2">
            {ADD_MENU.map(([type, label, Icon]) => (
              <button
                key={type}
                type="button"
                role="menuitem"
                onClick={() => open(type)}
                className="flex min-h-11 w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-brand-light hover:text-brand-dark"
              >
                <Icon size={16} className="text-slate-400" /> {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
  const addMenu = renderAddMenu();

  const actions = (
    <>
      <button
        type="button"
        onClick={() => open('intro')}
        className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-brand hover:bg-brand-light hover:text-brand-dark ${focusRing}`}
      >
        <Pencil size={14} /> Edit profile
      </button>
      {addMenu}
    </>
  );

  const meta = (
    <>
      {roleLabel && <Chip tone="brand">{roleLabel}</Chip>}
      {levelLabel && <Chip tone="indigo" icon={BadgeCheck}>{levelLabel}</Chip>}
      {profile.location && <Chip icon={MapPin}>{profile.location}</Chip>}
      {privacy.canViewAge && profile.user?.age && <Chip icon={Calendar}>Age {profile.user.age}</Chip>}
      {privacy.canViewGender && profile.user?.gender && (
        <Chip icon={UserCheck}>
          {profile.user.gender.charAt(0).toUpperCase() + profile.user.gender.slice(1).replace('_', ' ')}
        </Chip>
      )}
      {isOpen && <Chip tone="green"><LiveDot /> Open to: {availabilityLabel}</Chip>}
      {privacy.shouldShowOnline && isOnline && <Chip tone="green"><LiveDot /> Online</Chip>}
    </>
  );

  const tabs = [
    { id: 'about', label: 'About' },
    { id: 'experience', label: 'Experience' },
    { id: 'projects', label: 'Projects' },
    { id: 'skills', label: 'Skills' },
    { id: 'education', label: 'Education' },
    { id: 'certifications', label: 'Certifications' },
  ];

  /* ----------------------------- mobile pieces ----------------------------- */

  const connections = profile.connections || [];
  const hasContact = (privacy.canViewEmail && profile.user?.email) || (privacy.canViewPhone && profile.user?.phone_number);

  const mobileActions = (
    <>
      <button
        type="button"
        onClick={() => open('intro')}
        className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition active:bg-slate-50 ${focusRing}`}
      >
        <Pencil size={15} /> Edit profile
      </button>
      {renderAddMenu({ wrapperClass: 'flex-1', buttonClass: 'min-h-11 w-full px-4 text-sm', label: 'Add' })}
    </>
  );

  const mobileSections = [
    {
      id: 'about',
      title: 'About',
      icon: User,
      onEdit: () => open('about'),
      children: profile.bio ? (
        <MobileBio text={profile.bio} />
      ) : (
        <EmptyState text="Summarise who you are, what you build and what you're looking for." actionLabel="Add about" onAction={() => open('about')} />
      ),
    },
    ...(connections.length ? [{
      id: 'connections',
      title: 'Connections',
      icon: Users,
      count: connections.length,
      children: <MobileConnectionStrip items={connections} />,
    }] : []),
    {
      id: 'experience',
      title: 'Experience',
      icon: Briefcase,
      count: experiences.length,
      onAdd: () => open('experience'),
      children: experiences.length ? (
        <ExperienceList items={experiences} editable onEdit={(i) => open('experience', i)} onDelete={askDelete('experiences', (i) => i.title)} />
      ) : (
        <EmptyState text="Add your internships, jobs or freelance work." actionLabel="Add experience" onAction={() => open('experience')} />
      ),
    },
    {
      id: 'projects',
      title: 'Projects',
      icon: FolderGit2,
      count: projects.length,
      onAdd: () => open('project'),
      children: projects.length ? (
        <ProjectGrid items={projects} editable navigate={navigate} onEdit={(i) => open('project', i)} onDelete={(i) => setConfirm({ section: projectSection(i), item: i, label: i.title })} />
      ) : (
        <EmptyState text="Showcase what you've built — add links to the live project and source code." actionLabel="Add project" onAction={() => open('project')} />
      ),
    },
    {
      id: 'skills',
      title: 'Skills',
      icon: Sparkles,
      count: skills.length,
      onEdit: () => open('skills'),
      children: skills.length ? (
        <SkillsPanel items={skills} editable onRemove={(item) => dispatch(removeSkillFromProfile(item.skill.id))} />
      ) : (
        <EmptyState text="Add the technologies you work with." actionLabel="Add skills" onAction={() => open('skills')} />
      ),
    },
    {
      id: 'education',
      title: 'Education',
      icon: GraduationCap,
      count: education.length,
      onAdd: () => open('education'),
      children: education.length ? (
        <EducationList items={education} editable onEdit={(i) => open('education', i)} onDelete={askDelete('education', (i) => i.school)} />
      ) : (
        <EmptyState text="Add your school, college or courses." actionLabel="Add education" onAction={() => open('education')} />
      ),
    },
    {
      id: 'certifications',
      label: 'Certifications',
      title: 'Licenses & certifications',
      icon: Award,
      count: certifications.length,
      onAdd: () => open('certification'),
      children: certifications.length ? (
        <CertificationList items={certifications} editable onEdit={(i) => open('certification', i)} onDelete={askDelete('certifications', (i) => i.name)} />
      ) : (
        <EmptyState text="Add courses and certificates you've earned." actionLabel="Add certification" onAction={() => open('certification')} />
      ),
    },
    {
      id: 'interests',
      title: 'Interests',
      icon: Heart,
      nav: false,
      onEdit: () => open('interests'),
      children: interests.length ? (
        <InterestChips items={interests} />
      ) : (
        <EmptyState text="What are you passionate about?" actionLabel="Add interests" onAction={() => open('interests')} />
      ),
    },
    ...(hasContact ? [{
      id: 'contact',
      title: 'Contact',
      icon: Mail,
      nav: false,
      children: (
        <MobileContactRows
          email={privacy.canViewEmail ? profile.user?.email : null}
          phone={privacy.canViewPhone ? profile.user?.phone_number : null}
        />
      ),
    }] : []),
  ];

  const noticeNode = notice ? (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{notice}</div>
  ) : null;

  return (
    <div className="mx-auto w-full max-w-content">
      {/* ============================ MOBILE ============================ */}
      <div className="md:hidden">
        {noticeNode && <div className="mb-4">{noticeNode}</div>}
        <MobileProfile
          hero={{
            avatar,
            avatarAlt: `${name}'s avatar`,
            name,
            username,
            headline: profile.headline,
            headlineFallback: (
              <button
                type="button"
                onClick={() => open('intro')}
                className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-dark"
              >
                <Plus size={14} /> Add a headline
              </button>
            ),
            coverRight: (
              <>
                <MobileCoverButton as={Link} to={`/developers/${username}`}>
                  <Eye size={15} /> Public view
                </MobileCoverButton>
                <MobileCoverButton type="button" onClick={handleShare} aria-label="Copy public profile link" title="Copy public profile link">
                  <Share2 size={16} />
                </MobileCoverButton>
              </>
            ),
            meta,
            links,
            onEditLinks: () => open('links'),
            actions: mobileActions,
            stats: [
              ['Connections', connections.length || profile.connectionsCount || 0, '/profile/connections'],
              ['Projects', projects.length, '/profile/projects'],
              ['Skills', skills.length, '/profile/skills'],
              ['Roles', experiences.length, '/profile/roles'],
            ],
          }}
          afterHero={<MobileStrengthCard value={strength} level={strengthLevel(strength)} missing={missing} onStep={runChecklist} />}
          sections={mobileSections}
        />
      </div>

      {/* ============================ DESKTOP ============================ */}
      <div className="hidden space-y-5 md:block">
      {noticeNode}

      {/* ============================ HERO ============================ */}
      <Reveal>
        <ProfileHero
          avatar={avatar}
          avatarAlt={`${name}'s avatar`}
          name={name}
          username={username}
          headline={profile.headline}
          headlineFallback={
            <button
              type="button"
              onClick={() => open('intro')}
              className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-dark hover:underline"
            >
              <Plus size={14} /> Add a headline
            </button>
          }
          avatarBadge={null}
          coverLeft={null}
          coverRight={
            <>
              <CoverButton as={Link} to={`/developers/${username}`}>
                <Eye size={15} /> <span className="hidden sm:inline">View public profile</span>
              </CoverButton>
              <CoverButton type="button" onClick={handleShare} aria-label="Copy public profile link" title="Copy public profile link" className="!w-9 !px-0">
                <Share2 size={16} />
              </CoverButton>
            </>
          }
          actions={actions}
          meta={meta}
          stats={[
            ['Connections', (profile.connections || []).length || profile.connectionsCount || 0, '/profile/connections'],
            ['Projects', projects.length, '/profile/projects'],
            ['Skills', skills.length, '/profile/skills'],
            ['Roles', experiences.length, '/profile/roles'],
          ]}
        />
      </Reveal>

      <Reveal delay={0.05}>
        <SectionTabs items={tabs} />
      </Reveal>

      {/* ============================ BODY ============================ */}
      <div className="hidden grid-cols-1 gap-6 md:grid lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-6">
          {(profile.connections || []).length > 0 && (
            <SectionCard id="connections" icon={Users} title="Connections" count={profile.connections.length}>
              <div className="grid gap-3 sm:grid-cols-2">
                {profile.connections.map((connection) => (
                  <div key={connection.id} className="flex items-center gap-2 rounded-2xl border border-slate-200 p-3">
                    <Link to={`/developers/${connection.username}`} className="flex min-w-0 flex-1 items-center gap-3">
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
                    <button
                      type="button"
                      title="Remove connection"
                      aria-label={`Remove connection with ${connection.full_name || connection.username}`}
                      onClick={async () => {
                        const relation = (await axiosInstance.get('/connections/').catch(() => ({ data: [] }))).data;
                        const items = relation?.results || (Array.isArray(relation) ? relation : []);
                        const match = items.find((item) =>
                          ['connected', 'accepted'].includes(item.status) &&
                          (item.sender?.id === connection.id || item.receiver?.id === connection.id)
                        );
                        if (!match) return;
                        await axiosInstance.delete(`/connections/${match.id}/delete/`);
                        await dispatch(fetchProfile());
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
          <Reveal delay={0.1}>
            <SectionCard id="about" icon={User} title="About" onEdit={() => open('about')}>
              {profile.bio ? (
                <p className="whitespace-pre-line leading-[1.8] text-slate-600">{profile.bio}</p>
              ) : (
                <EmptyState text="Summarise who you are, what you build and what you're looking for." actionLabel="Add about" onAction={() => open('about')} />
              )}
            </SectionCard>
          </Reveal>

          <SectionCard id="experience" icon={Briefcase} title="Experience" count={experiences.length} onAdd={() => open('experience')}>
            {experiences.length > 0 ? (
              <ExperienceList items={experiences} editable onEdit={(i) => open('experience', i)} onDelete={askDelete('experiences', (i) => i.title)} />
            ) : (
              <EmptyState text="Add your internships, jobs or freelance work." actionLabel="Add experience" onAction={() => open('experience')} />
            )}
          </SectionCard>

          <SectionCard id="projects" icon={FolderGit2} title="Projects" count={projects.length} onAdd={() => open('project')}>
            {projects.length > 0 ? (
              <ProjectGrid
                items={projects}
                editable
                navigate={navigate}
                onEdit={(i) => open('project', i)}
                onDelete={(i) => setConfirm({ section: projectSection(i), item: i, label: i.title })}
              />
            ) : (
              <EmptyState text="Showcase what you've built — add links to the live project and source code." actionLabel="Add project" onAction={() => open('project')} />
            )}
          </SectionCard>

          <SectionCard id="skills" icon={Sparkles} title="Skills" count={skills.length} onEdit={() => open('skills')}>
            {skills.length > 0 ? (
              <SkillsPanel items={skills} editable onRemove={(item) => dispatch(removeSkillFromProfile(item.skill.id))} />
            ) : (
              <EmptyState text="Add the technologies you work with." actionLabel="Add skills" onAction={() => open('skills')} />
            )}
          </SectionCard>

          <SectionCard id="education" icon={GraduationCap} title="Education" count={education.length} onAdd={() => open('education')}>
            {education.length > 0 ? (
              <EducationList items={education} editable onEdit={(i) => open('education', i)} onDelete={askDelete('education', (i) => i.school)} />
            ) : (
              <EmptyState text="Add your school, college or courses." actionLabel="Add education" onAction={() => open('education')} />
            )}
          </SectionCard>

          <SectionCard id="certifications" icon={Award} title="Licenses & certifications" count={certifications.length} onAdd={() => open('certification')}>
            {certifications.length > 0 ? (
              <CertificationList items={certifications} editable onEdit={(i) => open('certification', i)} onDelete={askDelete('certifications', (i) => i.name)} />
            ) : (
              <EmptyState text="Add courses and certificates you've earned." actionLabel="Add certification" onAction={() => open('certification')} />
            )}
          </SectionCard>
        </div>

        {/* ---------------------------- sidebar ---------------------------- */}
        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:self-start">
          {/* profile strength */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#0b2a3a] to-[#06424b] p-6 text-white shadow-lg2">
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,rgba(8,166,184,0.55),transparent)]" />
            <div aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-brand via-indigo-400 to-brand" />
            <div className="relative z-10">
              <div className="flex items-center gap-4">
                <div className="relative h-20 w-20 shrink-0">
                  <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90" aria-hidden>
                    <defs>
                      <linearGradient id="pfRing" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#22d3ee" />
                        <stop offset="100%" stopColor="#818cf8" />
                      </linearGradient>
                    </defs>
                    <circle cx="40" cy="40" r={RING_R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="6" />
                    <circle
                      cx="40" cy="40" r={RING_R} fill="none" stroke="url(#pfRing)" strokeWidth="6" strokeLinecap="round"
                      strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - strength / 100)}
                      style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold">{strength}%</span>
                </div>
                <div>
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-slate-400">Profile strength</p>
                  <p className="text-2xl font-extrabold tracking-tight text-cyan-200">{strengthLevel(strength)}</p>
                </div>
              </div>

              {missing.length > 0 ? (
                <>
                  <p className="mt-5 text-sm text-slate-300">Complete these to stand out:</p>
                  <ul className="mt-3 space-y-1.5">
                    {missing.slice(0, 6).map((item) => (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => runChecklist(item.key)}
                          className="flex w-full items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-left text-sm transition-colors hover:bg-white/15"
                        >
                          <span className="shrink-0 rounded-full bg-cyan-400/20 px-2 py-0.5 text-xs font-bold text-cyan-200">+{item.points}%</span>
                          <span className="flex-1">{item.label}</span>
                          <ArrowUpRight size={14} className="shrink-0 text-slate-400" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-5 flex items-center gap-2 text-sm text-emerald-300">
                  <Check size={16} /> Your profile is complete — great work!
                </p>
              )}
            </div>
          </div>

          <SideCard title="Links" icon={Link2} onEdit={() => open('links')}>
            {links.length > 0 ? (
              <LinkList links={links} />
            ) : (
              <EmptyState text="Link your GitHub, LinkedIn or portfolio." actionLabel="Add links" onAction={() => open('links')} />
            )}
          </SideCard>

          {(privacy.canViewEmail || privacy.canViewPhone) && (profile.user?.email || profile.user?.phone_number) && (
            <SideCard title="Contact" icon={Mail}>
              <div className="space-y-2">
                {privacy.canViewEmail && profile.user?.email && (
                  <a href={`mailto:${profile.user.email}`} className="flex items-center gap-3 rounded-xl p-1 text-sm text-slate-600 hover:text-brand-dark">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Mail size={16} /></span>
                    <span className="min-w-0 flex-1 truncate">{profile.user.email}</span>
                  </a>
                )}
                {privacy.canViewPhone && profile.user?.phone_number && (
                  <a href={`tel:${profile.user.phone_number}`} className="flex items-center gap-3 rounded-xl p-1 text-sm text-slate-600 hover:text-brand-dark">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Phone size={16} /></span>
                    <span className="min-w-0 flex-1 truncate">{profile.user.phone_number}</span>
                  </a>
                )}
              </div>
            </SideCard>
          )}

          <SideCard title="Interests" icon={Heart} onEdit={() => open('interests')}>
            {interests.length > 0 ? (
              <InterestChips items={interests} />
            ) : (
              <EmptyState text="What are you passionate about?" actionLabel="Add interests" onAction={() => open('interests')} />
            )}
          </SideCard>
        </aside>
      </div>

      </div>

      {/* ============================ MODALS ============================ */}
      {modal && (
        <Modal title={modalTitle} onClose={close} wide={['experience', 'project'].includes(modal.type)}>
          {renderModal()}
        </Modal>
      )}

      {confirm && (
        <Modal title="Delete this entry?" onClose={() => setConfirm(null)}>
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{confirm.label}</strong> will be removed from your profile. This can&apos;t be undone.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={() => setConfirm(null)} className="rounded-full px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                const { section, item } = confirm;
                setConfirm(null);
                const res = await dispatch(deleteProfileSection({ section, id: item.id }));
                if (res.meta.requestStatus === 'rejected') setNotice('Could not delete. Please try again.');
              }}
              className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        </Modal>
      )}

    </div>
  );
};

export default Profile;