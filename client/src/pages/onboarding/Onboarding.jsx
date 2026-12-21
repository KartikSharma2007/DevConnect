import { useState, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Upload, UserCircle2, Loader2, CheckCircle } from 'lucide-react';
import axiosInstance from '../../utils/axios';
import { updateProfile } from '../../store/slices/profileSlice';
import { fetchProfile } from '../../store/slices/profileSlice';

const SKILL_OPTIONS = ['JavaScript', 'Python', 'React', 'Django', 'MySQL'];
const INTEREST_OPTIONS = ['Gaming', 'Music', 'Reading', 'Travel', 'Open Source'];

const fieldClasses =
  'w-full rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-light';

const CheckboxPill = ({ id, name, value, checked, onChange }) => (
  <label
    htmlFor={id}
    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
      checked
        ? 'border-brand bg-brand-light text-brand-dark'
        : 'border-slate-200 text-slate-600 hover:border-slate-300'
    }`}
  >
    <input
      type="checkbox"
      id={id}
      name={name}
      value={value}
      checked={checked}
      onChange={onChange}
      className="h-4 w-4 accent-brand"
    />
    {value}
  </label>
);

const StepHeading = ({ title, desc }) => (
  <div className="mb-5">
    <h2 className="text-lg font-bold text-slate-900">{title}</h2>
    <p className="mt-0.5 text-sm text-slate-500">{desc}</p>
  </div>
);

const Onboarding = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, success, profile } = useSelector((state) => state.profile);

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    avatar: '',
    role: '',
    bio: '',
    location: '',
    skills: [],
    interests: [],
    experience_level: '',
    github_url: '',
    linkedin_url: '',
    portfolio_url: '',
    website_url: '',
    availability: '',
  });
  const [submitError, setSubmitError] = useState(null);
  const fileInputRef = useRef(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    let newValue = value;

    if (type === 'checkbox') {
      newValue = checked;
    } else if (name === 'skills' || name === 'interests') {
      // Handle multi-select
      if (checked) {
        newValue = [...formData[name], value];
      } else {
        newValue = formData[name].filter((item) => item !== value);
      }
    }

    setFormData((prev) => ({
      ...prev,
      [name]: newValue,
    }));
    setSubmitError(null);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    setSubmitError(null);

    // Filter out empty arrays for skills and interests
    const profileData = {
      ...formData,
      skills: formData.skills.length > 0 ? formData.skills : undefined,
      interests: formData.interests.length > 0 ? formData.interests : undefined,
    };

    // Remove undefined values
    Object.keys(profileData).forEach((key) => profileData[key] === undefined && delete profileData[key]);

    try {
      // Step 1: Update User model (first_name, last_name)
      const userData = {
        first_name: formData.first_name,
        last_name: formData.last_name,
      };
      await axiosInstance.patch('/auth/me/update/', userData);

      // Step 2: Update Profile basic fields (excluding skills and interests)
      const { skills, interests, first_name, last_name, avatar, ...basicProfileData } = profileData;
      if (Object.keys(basicProfileData).length > 0) {
        await axiosInstance.patch('/users/me/profile/', basicProfileData);
      }

      // Step 3: Add skills (if any)
      if (skills && skills.length > 0) {
        // First, get all available skills to map names to IDs
        let skillMap = {};
        try {
          const skillSearch = await axiosInstance.get('/users/skills/');
          skillMap = Object.fromEntries(skillSearch.data.map(s => [s.name.toLowerCase(), s.id]));
        } catch (e) {
          console.error('Failed to fetch skills list:', e);
        }

        for (const skillName of skills) {
          try {
            const skillId = skillMap[skillName.toLowerCase()];
            if (skillId) {
              await axiosInstance.post('/users/me/profile/skills/', {
                skill_id: skillId,
                proficiency: 'intermediate', // Default proficiency
              });
              console.log('Skill added:', skillName);
            } else {
              console.warn('Skill not found in catalog:', skillName);
            }
          } catch (skillError) {
            console.error('Failed to add skill:', skillName, skillError);
          }
        }
      }

      // Step 4: Add interests (if any)
      if (interests && interests.length > 0) {
        // First, get all available interests to map names to IDs
        let interestMap = {};
        try {
          const interestSearch = await axiosInstance.get('/users/interests/');
          interestMap = Object.fromEntries(interestSearch.data.map(i => [i.name.toLowerCase(), i.id]));
        } catch (e) {
          console.error('Failed to fetch interests list:', e);
        }

        for (const interestName of interests) {
          try {
            const interestId = interestMap[interestName.toLowerCase()];
            if (interestId) {
              await axiosInstance.post('/users/me/profile/interests/', {
                interest_id: interestId,
              });
              console.log('Interest added:', interestName);
            } else {
              console.warn('Interest not found in catalog:', interestName);
            }
          } catch (interestError) {
            console.error('Failed to add interest:', interestName, interestError);
          }
        }
      }

      // Refresh the full profile to get updated data
      await dispatch(fetchProfile()).unwrap();

      // Navigate to dashboard
      navigate('/dashboard');
    } catch (error) {
      console.error('Onboarding submission error:', error);
      setSubmitError(error.response?.data?.message || error.message || 'Failed to complete onboarding. Please try again.');
    }
  };

  const handleSkip = () => {
    navigate('/dashboard');
  };

  const handleNext = () => {
    if (step < 10) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  // Progress calculation
  const progress = (step - 1) * 10; // 0% to 90%

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 text-slate-400">
        <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-slate-200 border-t-brand" />
        <p className="text-sm">Saving your profile...</p>
      </div>
    );
  }

  if (success) {
    navigate('/dashboard');
    return null;
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7F9FB] px-6 py-14">
      <div className="pointer-events-none absolute inset-0 bg-grid" />
      <div className="relative w-full max-w-xl space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">Welcome to DevConnect!</h1>
          <p className="mt-1 text-slate-500">Let&apos;s set up your developer profile</p>
          <div className="mx-auto mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-dark to-brand transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-slate-400">Step {step} of 10</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-lg2">
          {step === 1 && (
            <div>
              <StepHeading title="Basic Information" desc="Let's start with the basics" />
              <div className="space-y-4">
                <div>
                  <label htmlFor="first_name" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    First Name
                  </label>
                  <input
                    type="text"
                    id="first_name"
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleChange}
                    required
                    placeholder="Enter your first name"
                    className={fieldClasses}
                  />
                </div>
                <div>
                  <label htmlFor="last_name" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    Last Name
                  </label>
                  <input
                    type="text"
                    id="last_name"
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleChange}
                    required
                    placeholder="Enter your last name"
                    className={fieldClasses}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <StepHeading title="Profile Picture" desc="Add a photo to help people recognize you" />
              <label
                className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-slate-200 px-6 py-10 text-center transition-colors hover:border-brand/40 hover:bg-brand-light/30"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  {formData.avatar ? (
                    <img src={formData.avatar} alt="Preview" className="h-full w-full rounded-full object-cover" />
                  ) : (
                    <UserCircle2 size={44} />
                  )}
                </div>
                <p className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
                  <Upload size={15} /> Click to upload or drag &amp; drop
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const formData = new FormData();
                      formData.append('avatar', file);
                      try {
                        const response = await axiosInstance.patch('/users/me/profile/', formData);
                        setFormData(prev => ({ ...prev, avatar: response.data.avatar }));
                      } catch (error) {
                        console.error('Failed to upload avatar:', error);
                      }
                    }
                  }}
                />
                <p className="text-xs text-slate-400">Recommended size: 400x400px</p>
              </label>
            </div>
          )}

          {step === 3 && (
            <div>
              <StepHeading title="What's your developer role?" desc="This helps others find you for the right opportunities" />
              <div>
                <label htmlFor="role" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Role
                </label>
                <select
                  id="role"
                  name="role"
                  value={formData.role}
                  onChange={handleChange}
                  required
                  className={fieldClasses}
                >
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
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <StepHeading title="Tell us about yourself" desc="Write a short bio about your background and interests" />
              <div>
                <label htmlFor="bio" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Bio
                </label>
                <textarea
                  id="bio"
                  name="bio"
                  value={formData.bio}
                  onChange={handleChange}
                  maxLength="500"
                  placeholder="Tell us about your development journey, technologies you love, etc."
                  rows="4"
                  className={fieldClasses}
                />
                <p className="mt-1 text-right text-xs text-slate-400">{formData.bio.length}/500 characters</p>
              </div>
            </div>
          )}

          {step === 5 && (
            <div>
              <StepHeading title="Where are you located?" desc="This helps with local networking opportunities" />
              <div>
                <label htmlFor="location" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Location
                </label>
                <input
                  type="text"
                  id="location"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  placeholder="City, Country or Remote"
                  className={fieldClasses}
                />
              </div>
            </div>
          )}

          {step === 6 && (
            <div>
              <StepHeading title="What are your technical skills?" desc="Select your skills and proficiency levels" />
              <label className="mb-1.5 block text-sm font-semibold text-slate-900">Select Skills</label>
              <div className="flex flex-wrap gap-2">
                {SKILL_OPTIONS.map((skill) => (
                  <CheckboxPill
                    key={skill}
                    id={`skill-${skill.toLowerCase()}`}
                    name="skills"
                    value={skill}
                    checked={formData.skills.includes(skill)}
                    onChange={handleChange}
                  />
                ))}
              </div>
            </div>
          )}

          {step === 7 && (
            <div>
              <StepHeading title="What are your interests?" desc="Help us show you relevant developers and projects" />
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => (
                  <CheckboxPill
                    key={interest}
                    id={`interest-${interest.toLowerCase().replace(/\s+/g, '-')}`}
                    name="interests"
                    value={interest}
                    checked={formData.interests.includes(interest)}
                    onChange={handleChange}
                  />
                ))}
              </div>
            </div>
          )}

          {step === 8 && (
            <div>
              <StepHeading title="What's your experience level?" desc="This helps match you with appropriate opportunities" />
              <div>
                <label htmlFor="experience_level" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Experience Level
                </label>
                <select
                  id="experience_level"
                  name="experience_level"
                  value={formData.experience_level}
                  onChange={handleChange}
                  required
                  className={fieldClasses}
                >
                  <option value="">Select your experience level</option>
                  <option value="beginner">Beginner (0-2 years)</option>
                  <option value="intermediate">Intermediate (2-5 years)</option>
                  <option value="advanced">Advanced (5-10 years)</option>
                  <option value="expert">Expert (10+ years)</option>
                </select>
              </div>
            </div>
          )}

          {step === 9 && (
            <div>
              <StepHeading title="Share your online presence" desc="Link to your GitHub, portfolio, or other profiles" />
              <div className="space-y-4">
                <div>
                  <label htmlFor="github_url" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    id="github_url"
                    name="github_url"
                    value={formData.github_url}
                    onChange={handleChange}
                    placeholder="https://github.com/yourusername"
                    className={fieldClasses}
                  />
                </div>
                <div>
                  <label htmlFor="linkedin_url" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    LinkedIn URL
                  </label>
                  <input
                    type="url"
                    id="linkedin_url"
                    name="linkedin_url"
                    value={formData.linkedin_url}
                    onChange={handleChange}
                    placeholder="https://linkedin.com/in/yourusername"
                    className={fieldClasses}
                  />
                </div>
                <div>
                  <label htmlFor="portfolio_url" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    Portfolio URL
                  </label>
                  <input
                    type="url"
                    id="portfolio_url"
                    name="portfolio_url"
                    value={formData.portfolio_url}
                    onChange={handleChange}
                    placeholder="https://yourportfolio.com"
                    className={fieldClasses}
                  />
                </div>
                <div>
                  <label htmlFor="website_url" className="mb-1.5 block text-sm font-semibold text-slate-900">
                    Personal Website
                  </label>
                  <input
                    type="url"
                    id="website_url"
                    name="website_url"
                    value={formData.website_url}
                    onChange={handleChange}
                    placeholder="https://yourwebsite.com"
                    className={fieldClasses}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 10 && (
            <div>
              <StepHeading title="How would you like to collaborate?" desc="Let others know what you're looking for" />
              <div>
                <label htmlFor="availability" className="mb-1.5 block text-sm font-semibold text-slate-900">
                  Looking for
                </label>
                <select
                  id="availability"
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
              </div>
            </div>
          )}

          {submitError && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              {submitError}
            </div>
          )}

          <div className="mt-7 flex items-center justify-between border-t border-slate-100 pt-6">
            <div className="flex gap-2.5">
              {step > 1 && (
                <button
                  onClick={handlePrev}
                  className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Previous
                </button>
              )}
              {step < 10 ? (
                <button
                  onClick={handleNext}
                  className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
                >
                  {step === 9 ? 'Almost done...' : 'Next'}
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={isLoading}
                  className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60 flex items-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving profile...
                    </>
                  ) : (
                    'Finish Setup'
                  )}
                </button>
              )}
            </div>
            <button onClick={handleSkip} className="text-sm font-medium text-slate-400 hover:text-slate-600">
              Skip for now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;