import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { getDashboardPathForRole } from './utils/formatters';
import ProtectedRoute from './components/layout/ProtectedRoute';
import PublicLayout from './components/layout/PublicLayout';
import AppLayout from './components/layout/AppLayout';
import Spinner from './components/ui/Spinner';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import EventsPage from './pages/EventsPage';
import EventDetailsPage from './pages/EventDetailsPage';
import StudentDashboardPage from './pages/StudentDashboardPage';
import MyRegistrationsPage from './pages/MyRegistrationsPage';
import OrganizerDashboardPage from './pages/OrganizerDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import NotFoundPage from './pages/NotFoundPage';

function AdaptiveEventsLayout() {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Spinner fullScreen label="Loading CampusPulse..." />;
  return isAuthenticated ? <AppLayout /> : <PublicLayout />;
}

function DashboardRedirect() {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return <Spinner fullScreen label="Loading dashboard..." />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getDashboardPathForRole(user?.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public landing & auth */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
            </Route>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Smart dashboard redirect */}
            <Route path="/dashboard" element={<DashboardRedirect />} />

            {/* Events accessible both publicly and inside the authenticated dashboard shell */}
            <Route element={<AdaptiveEventsLayout />}>
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:id" element={<EventDetailsPage />} />
            </Route>

            {/* Student routes */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/student/dashboard" element={<StudentDashboardPage />} />
              <Route path="/registrations/my" element={<MyRegistrationsPage />} />
            </Route>

            {/* Organizer routes */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['organizer']}>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/organizer/dashboard" element={<OrganizerDashboardPage />} />
            </Route>

            {/* Admin routes */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            </Route>

            {/* 404 */}
            <Route element={<PublicLayout />}>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
