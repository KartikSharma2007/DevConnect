// Default cover art for projects that were created without an image.
// Each project always gets the same cover (picked from its id), and
// `assignProjectCovers` makes sure projects shown together get different covers.
import coverLaunch from '../assets/project-cover-launch.webp';
import coverIdea from '../assets/project-cover-idea.webp';
import coverGrowth from '../assets/project-cover-growth.webp';
import coverLaptop from '../assets/project-cover-laptop.webp';
import coverTeamwork from '../assets/project-cover-teamwork.webp';

export const PROJECT_COVERS = [coverLaunch, coverIdea, coverGrowth, coverLaptop, coverTeamwork];

// Small string/number hash so ids look random but never change between renders
const hashId = (id) => {
  const s = String(id ?? '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h ^ (h >>> 15)) >>> 0;
};

export const getProjectCover = (project) =>
  PROJECT_COVERS[hashId(project?.id ?? project?.title) % PROJECT_COVERS.length];

// Returns { [projectId]: coverUrl } for the projects that have no image of their own,
// avoiding repeats inside the list (reuses covers only when there are more than five).
export const assignProjectCovers = (projects) => {
  const used = new Set();
  const result = {};
  (projects || []).forEach((project) => {
    if (project?.image) return;
    const start = hashId(project?.id ?? project?.title) % PROJECT_COVERS.length;
    let pick = start;
    for (let step = 0; step < PROJECT_COVERS.length; step += 1) {
      const candidate = (start + step) % PROJECT_COVERS.length;
      if (!used.has(candidate)) {
        pick = candidate;
        break;
      }
    }
    used.add(pick);
    if (used.size === PROJECT_COVERS.length) used.clear();
    result[project.id] = PROJECT_COVERS[pick];
  });
  return result;
};