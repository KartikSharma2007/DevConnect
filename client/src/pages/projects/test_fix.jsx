import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createProject } from '../../store/slices/projectSlice';

const TestFix = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error, success } = useSelector((state) => state.project);
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    title: '',
    short_description: '',
    category: '',
    status: 'planning',
    difficulty: 'beginner',
    full_description: '',
    github_url: '',
    live_url: '',
    demo_url: '',
    technologies: [],
    required_skills: [],
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    setFormData(prev => ({ ...prev, [name]: newValue }));
  };

  const handleTechChange = (tech) => {
    setFormData(prev => ({
      ...prev,
      technologies: prev.technologies.includes(tech)
        ? prev.technologies.filter(t => t !== tech)
        : [...prev.technologies, tech]
    }));
  };

  const handleSkillChange = (skill) => {
    setFormData(prev => ({
      ...prev,
      required_skills: prev.required_skills.includes(skill)
        ? prev.required_skills.filter(s => s !== skill)
        : [...prev.required_skills, skill]
    }));
  };

  const goToNextStep = () => {
    if (step < 3) setStep(step + 1);
  };

  const goToPrevStep = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const projectData = {
      title: formData.title,
      short_description: formData.short_description,
      full_description: formData.full_description,
      category: formData.category,
      status: formData.status,
      difficulty: formData.difficulty,
      github_url: formData.github_url,
      live_url: formData.live_url,
      demo_url: formData.demo_url,
      technologies: formData.technologies,
      required_skills: formData.required_skills,
    };
    dispatch(createProject(projectData));
    setStep(1);
    setFormData({
      title: '',
      short_description: '',
      category: '',
      status: 'planning',
      difficulty: 'beginner',
      full_description: '',
      github_url: '',
      live_url: '',
      demo_url: '',
      technologies: [],
      required_skills: [],
    });
  };

  const categories = [
    'Web Development',
    'Mobile Development',
    'AI/ML',
    'Data Science',
    'DevOps',
    'Cybersecurity',
    'Open Source',
    'Blockchain',
    'Other'
  ];

  const statuses = ['planning', 'recruiting', 'active', 'completed', 'archived'];
  const difficulties = ['beginner', 'intermediate', 'advanced'];

  const technologies = [
    'React', 'Vue', 'Angular', 'Svelte', 'HTML', 'CSS', 'JavaScript', 'TypeScript',
    'Node.js', 'Express', 'Django', 'Flask', 'Spring Boot', 'ASP.NET',
    'Python', 'Java', 'C#', 'C++', 'Go', 'Rust', 'PHP', 'Ruby', 'Swift', 'Kotlin',
    'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Elasticsearch',
    'AWS', 'Azure', 'Google Cloud', 'Docker', 'Kubernetes',
    'TensorFlow', 'PyTorch', 'Scikit-learn', 'Pandas', 'NumPy',
    'Git', 'GitHub', 'GitLab', 'Jira', 'Trello', 'Slack'
  ];

  const skills = [
    'Frontend Development', 'Backend Development', 'Fullstack Development',
    'Mobile Development', 'UI/UX Design', 'Graphic Design', 'DevOps',
    'Database Administration', 'API Development', 'Testing/QA',
    'Project Management', 'Technical Writing', 'Data Analysis',
    'Machine Learning', 'Cybersecurity', 'Blockchain Development'
  ];

  if (isLoading && !success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p className="loading-text">Creating project...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="create-project-page">
      <div className="container mx-auto px-4 py-8">
        <div className="page-header">
          <h1 className="text-3xl font-bold text-primary">Create New Project</h1>
          <p className="text-muted max-w-xl">
            Share your project idea and find collaborators to bring it to life
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-danger-bg rounded-lg text-danger">
            <div className="flex items-center space-x-3">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
              <span>{error}</span>
            </div>
          </div>
        )}

        {success && (
          <div className="mb-6 p-4 bg-success-bg rounded-lg text-success">
            <div className="flex items-center space-x-3">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 5.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.031 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
              </svg>
              <span>Project created successfully!</span>
            </div>
          </div>
        )}

        <div className="create-project-form">
          <div className="stepper mb-8">
            <div className="flex items-center space-x-4">
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <div className={`w-3 h-3 rounded-full ${step >= 1 ? 'bg-primary' : 'bg-muted'}`}></div>
                  <div className="w-1 h-px bg-muted"></div>
                </div>
                <h3 className="text-lg font-medium text-primary">Step 1: Basic Information</h3>
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <div className="w-1 h-px bg-muted"></div>
                  <div className={`w-3 h-3 rounded-full ${step >= 2 ? 'bg-primary' : 'bg-muted'}`}></div>
                </div>
                <h3 className="text-lg font-medium text-primary">Step 2: Project Details</h3>
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <div className="w-1 h-px bg-muted"></div>
                  <div className={`w-3 h-3 rounded-full ${step === 3 ? 'bg-primary' : 'bg-muted'}`}></div>
                </div>
                <h3 className="text-lg font-medium text-primary">Step 3: Requirements</h3>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Basic Info */}
            {step === 1 && (
              <>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label htmlFor="title" className="block text-sm font-medium text-primary mb-1">
                      Project Title
                    </label>
                    <input
                      type="text"
                      id="title"
                      name="title"
                      value={formData.title}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      placeholder="Enter project title"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="short_description" className="block text-sm font-medium text-primary mb-1">
                      Short Description
                    </label>
                    <textarea
                      id="short_description"
                      name="short_description"
                      value={formData.short_description}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      rows="3"
                      placeholder="Briefly describe your project"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="category" className="block text-sm font-medium text-primary mb-1">
                      Category
                    </label>
                    <select
                      id="category"
                      name="category"
                      value={formData.category}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent transition-all"
                    >
                      <option value="">Select a category</option>
                      {categories.map(category => (
                        <option key={category} value={category.toLowerCase()}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="status" className="block text-sm font-medium text-primary mb-1">
                      Project Status
                    </label>
                    <select
                      id="status"
                      name="status"
                      value={formData.status}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent transition-all"
                    >
                      {statuses.map(status => (
                        <option key={status} value={status}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="difficulty" className="block text-sm font-medium text-primary mb-1">
                      Difficulty Level
                    </label>
                    <select
                      id="difficulty"
                      name="difficulty"
                      value={formData.difficulty}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary focus:border-transparent transition-all"
                    >
                      {difficulties.map(difficulty => (
                        <option key={difficulty} value={difficulty}>
                          {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            {/* Step 2: Project Details */}
            {step === 2 && (
              <>
                <div>
                  <label htmlFor="full_description" className="block text-sm font-medium text-primary mb-1">
                    Full Description
                  </label>
                  <textarea
                    id="full_description"
                    name="full_description"
                    value={formData.full_description}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    rows="6"
                    placeholder="Detailed description of your project, features, goals, etc."
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="github_url" className="block text-sm font-medium text-primary mb-1">
                      GitHub Repository URL (optional)
                    </label>
                    <input
                      type="url"
                      id="github_url"
                      name="github_url"
                      value={formData.github_url}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      placeholder="https://github.com/username/project"
                    />
                  </div>

                  <div>
                    <label htmlFor="live_url" className="block text-sm font-medium text-primary mb-1">
                      Live Demo URL (optional)
                    </label>
                    <input
                      type="url"
                      id="live_url"
                      name="live_url"
                      value={formData.live_url}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      placeholder="https://your-project.com"
                    />
                  </div>

                  <div>
                    <label htmlFor="demo_url" className="block text-sm font-medium text-primary mb-1">
                      Demo Video URL (optional)
                    </label>
                    <input
                      type="url"
                      id="demo_url"
                      name="demo_url"
                      value={formData.demo_url}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                      placeholder="https://youtu.be/... or https://streamable.com/..."
                    />
                  </div>
                </div>
              </>
            )}

            {/* Step 3: Requirements */}
            {step === 3 && (
              <>
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-bold text-primary mb-2">Technologies Used</h2>
                    <p className="text-muted mb-4">
                      Select the technologies your project uses or plans to use
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {technologies.map(tech => (
                        <label key={tech} className="flex items-center space-x-2 bg-primary-bg rounded px-3 py-2 text-primary cursor-pointer transition_all hover:bg-primary-dark/20">
                          <input
                            type="checkbox"
                            checked={formData.technologies.includes(tech)}
                            onChange={() => handleTechChange(tech)}
                            className="h-4 w-4 text-primary"
                          />
                          <span>{tech}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8">
                    <h2 className="text-xl font-bold text-primary mb-2">Required Skills</h2>
                    <p className="text-muted mb-4">
                      What skills are you looking for in collaborators?
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {skills.map(skill => (
                        <label key={skill} className="flex items-center space-x-2 bg-secondary-bg rounded px-3 py-2 text-secondary cursor-pointer transition_all hover:bg-secondary-dark/20">
                          <input
                            type="checkbox"
                            checked={formData.required_skills.includes(skill)}
                            onChange={() => handleSkillChange(skill)}
                            className="h-4 w-4 text-secondary"
                          />
                          <span>{skill}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-between items-center mt-8">
              {step > 1 && (
                <button
                  type="button"
                  onClick={goToPrevStep}
                  className="btn btn-outline"
                >
                  Previous Step
                </button>
              )}
              {step < 3 ? (
                <button
                  type="button"
                  onClick={goToNextStep}
                  className="btn btn-primary"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isLoading}
                >
                  {isLoading ? 'Creating Project...' : 'Create Project'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default TestFix;