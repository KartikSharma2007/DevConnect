import { useEffect, useState, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { store } from './store';
import { AppearanceProvider } from './context/AppearanceContext';

// Import components (we'll create these)
import Home from './pages/home/Home.jsx';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import VerifyEmail from './pages/auth/VerifyEmail';
import Dashboard from './pages/dashboard/Dashboard';
import Onboarding from './pages/onboarding/Onboarding';
import Profile from './pages/profile/Profile';
import ProfileStatDetail from './pages/profile/ProfileStatDetail';
import Developers from './pages/developers/Developers';
import DeveloperDetail from './pages/developers/DeveloperDetail';
import Projects from './pages/projects/Projects';
import ProjectDetail from './pages/projects/ProjectDetail';
import CreateProject from './pages/projects/CreateProject';
import Messages from './pages/messages/Messages';
import Notifications from './pages/notifications/Notifications';
import Settings from './pages/settings/Settings';
import AdminDashboard from './pages/admin/AdminDashboard';
import About from './pages/About';
import Contact from './pages/Contact';

// Import layout components
import Navbar from './layouts/Navbar';
import { PrivateRoute } from './routes/PrivateRoute';
import { ToastProvider } from './components/Toast';
// Import auth actions
import { getMe } from './store/slices/authSlice';
import { useNotificationWebSocket, useChatWebSocket } from './hooks/useNotificationWebSocket';

const AppShell = () => {
  useNotificationWebSocket();
  useChatWebSocket();
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const { pathname } = useLocation();
  const isChatPage = pathname.startsWith('/messages');
  const isSettingsPage = pathname === '/settings';
  const dispatch = useDispatch();

  // Desktop sidebar: open by default, remembered between visits
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try {
      return localStorage.getItem('dc.sidebarOpen') !== 'false';
    } catch {
      return true;
    }
  });
  const toggleSidebar = useCallback(() => {
    setSidebarOpen((open) => {
      const next = !open;
      try {
        localStorage.setItem('dc.sidebarOpen', String(next));
      } catch {
        /* storage unavailable: keep in-memory state only */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    // Validate token on app initialization to ensure auth state is correct
    if (!user && isAuthenticated) {
      dispatch(getMe());
    }
  }, [dispatch, isAuthenticated, user]);

  // Members get a left sidebar + slim top bar (desktop) and a top bar with a menu drawer (mobile).
  // md: icon rail (68px + gutters), lg+: full sidebar (244px + gutters).
  const sideGap = sidebarOpen ? 'md:pl-[92px] lg:pl-[268px]' : '';
  const memberPadding = isChatPage
    ? `flex h-[100dvh] flex-col pb-0 pt-14 md:pb-0 md:pt-[84px] ${sideGap}`
    : `min-h-screen pb-[calc(2rem+env(safe-area-inset-bottom))] pt-14 md:pb-16 md:pt-[84px] ${sideGap}`;

  return (
    <div className="min-h-screen">
      {!isSettingsPage && <Navbar sidebarOpen={sidebarOpen} onToggleSidebar={toggleSidebar} />}
      <main className={isAuthenticated && !isSettingsPage ? `min-w-0 transition-[padding] duration-300 ${memberPadding} ${pathname === '/' || pathname === '/home' ? 'bg-white' : ''}` : ''}>
        <Routes>
          {/* Home — visible to everyone, whether logged in or not */}
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />

          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />

          {/* Protected routes */}
          <Route
            path="/onboarding"
            element={
              <PrivateRoute>
                <Onboarding />
              </PrivateRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6 md:px-8 md:py-7">
                  <Dashboard />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/developers"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <Developers />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/developers/:username"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <DeveloperDetail />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/projects"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <Projects />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/projects/create"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <CreateProject />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/projects/:id"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <ProjectDetail />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/messages/*"
            element={
              <PrivateRoute>
                <div className="min-h-0 flex-1 p-3 md:p-5">
                  <Messages />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/notifications"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <Notifications />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <Profile />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/profile/:stat"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <ProfileStatDetail />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/developers/:username/:stat"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <ProfileStatDetail />
                </div>
              </PrivateRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <PrivateRoute>
                <Settings />
              </PrivateRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <PrivateRoute>
                <div className="mx-auto max-w-content px-4 py-5 sm:px-6 md:px-8 md:py-9">
                  <AdminDashboard />
                </div>
              </PrivateRoute>
            }
          />

          {/* Fallback route */}
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </main>
    </div>
  );
};

function App() {
  return (
    <Provider store={store}>
      <AppearanceProvider>
        <Router>
          <ToastProvider>
            <AppShell />
          </ToastProvider>
        </Router>
      </AppearanceProvider>
    </Provider>
  );
}

export default App;