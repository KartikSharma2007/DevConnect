import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import axiosInstance from '../../utils/axios';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const [stats, setStats] = useState({
    users: 0,
    projects: 0,
    connections: 0,
    messages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchStats = async () => {
      if (!isAuthenticated) return;

      try {
        setLoading(true);
        const response = await axiosInstance.get('/accounts/stats/');
        setStats(response.data);
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to fetch stats');
        console.error('Error fetching admin stats:', err);
      } finally {
        setLoading(false);
      }
    };

    if (isAuthenticated && user?.is_staff) {
      fetchStats();
    }
  }, [isAuthenticated, user]);

  if (!isAuthenticated) {
    navigate('/login');
    return null;
  }

  if (!user?.is_staff) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center gap-2 text-center text-slate-500">
        <ShieldAlert size={28} className="text-slate-300" />
        Access denied: Admin only.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-slate-500">Welcome, {user.username}!</p>
        </div>

        <div>
          <h2 className="mb-3 text-lg font-bold text-slate-900">Statistics</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Users', key: 'users' },
              { label: 'Projects', key: 'projects' },
              { label: 'Connections', key: 'connections' },
              { label: 'Messages', key: 'messages' },
            ].map(({ label }) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <h3 className="text-sm font-semibold text-slate-500">{label}</h3>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-500 animate-pulse">Loading...</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-slate-500">Welcome, {user.username}!</p>
        </div>

        <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4">
          Error loading statistics: {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-slate-500">Welcome, {user.username}!</p>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold text-slate-900">Statistics</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Users', key: 'users' },
              { label: 'Projects', key: 'projects' },
              { label: 'Connections', key: 'connections' },
              { label: 'Messages', key: 'messages' },
            ].map(({ label, key }) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <h3 className="text-sm font-semibold text-slate-500">{label}</h3>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                  {stats[key] >= 1000 ? `${(stats[key] / 1000).toFixed(1)}K` : stats[key]}
                </p>
              </div>
            ))}
          </div>
      </div>
    </div>
  );
};

export default AdminDashboard;