import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { GithubIcon } from '../../components/BrandIcons';
import { githubLogin } from '../../store/slices/authSlice';

const GitHubCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  useEffect(() => {
    const handleCallback = async () => {
      if (error) {
        console.error('GitHub OAuth error:', error, errorDescription);
        navigate('/login?error=' + encodeURIComponent(errorDescription || 'GitHub login failed'));
        return;
      }

      if (!code) {
        console.error('No authorization code received from GitHub');
        navigate('/login?error=' + encodeURIComponent('No authorization code received from GitHub'));
        return;
      }

      try {
        await dispatch(githubLogin(code)).unwrap();
        navigate('/dashboard');
      } catch (err) {
        console.error('GitHub login failed:', err);
        navigate('/login?error=' + encodeURIComponent(err?.message || 'GitHub login failed'));
      }
    };

    handleCallback();
  }, [code, error, errorDescription, dispatch, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FB] px-4">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-brand-light">
          <GithubIcon size={32} className="text-brand" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-slate-900">Connecting with GitHub...</h2>
        <p className="text-slate-500">Please wait while we complete the sign-in process.</p>
        <div className="mt-6 flex justify-center">
          <Loader2 size={24} className="animate-spin text-brand" />
        </div>
      </div>
    </div>
  );
};

export default GitHubCallback;