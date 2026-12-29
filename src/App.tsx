import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute, RoleGuard } from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer, ViewSkeleton } from './components/ui';
import { SlidePanelProvider } from './context/SlidePanelContext';
import { ThemeProvider } from './context/ThemeContext';
import { PresenceProvider } from './context/PresenceContext';
import { useAuthStore } from './stores/authStore';

// Lazy load views for optimal bundle size
const Login = lazy(() => import('./views/Login').then(m => ({ default: m.Login })));
const Dashboard = lazy(() => import('./views/Dashboard').then(m => ({ default: m.Dashboard })));
const Students = lazy(() => import('./views/Students').then(m => ({ default: m.Students })));
const Teachers = lazy(() => import('./views/Teachers').then(m => ({ default: m.Teachers })));
const Attendance = lazy(() => import('./views/Attendance').then(m => ({ default: m.Attendance })));
const TeacherAttendance = lazy(() => import('./views/TeacherAttendance').then(m => ({ default: m.TeacherAttendance })));
const Finance = lazy(() => import('./views/Finance').then(m => ({ default: m.Finance })));
const Classes = lazy(() => import('./views/Classes').then(m => ({ default: m.Classes })));
const Nutrition = lazy(() => import('./views/Nutrition').then(m => ({ default: m.Nutrition })));
const WeeklyPlans = lazy(() => import('./views/WeeklyPlans').then(m => ({ default: m.WeeklyPlans })));
const Health = lazy(() => import('./views/Health').then(m => ({ default: m.Health })));
const Evaluations = lazy(() => import('./views/Evaluations').then(m => ({ default: m.Evaluations })));
const Notifications = lazy(() => import('./views/Notifications').then(m => ({ default: m.Notifications })));
const Settings = lazy(() => import('./views/Settings').then(m => ({ default: m.Settings })));
const AuditLog = lazy(() => import('./views/AuditLog').then(m => ({ default: m.AuditLog })));
const Reports = lazy(() => import('./views/Reports').then(m => ({ default: m.Reports })));
const GuardianPortal = lazy(() => import('./views/GuardianPortal').then(m => ({ default: m.GuardianPortal })));

function HomeRoute() {
  const role = useAuthStore((s) => s.user?.role);
  if (role === 'parent') {
    return <Navigate to="/guardian" replace />;
  }
  return (
    <RoleGuard allowedRoles={['admin', 'teacher', 'staff']}>
      <Dashboard />
    </RoleGuard>
  );
}

// TanStack Query client with sensible defaults
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <PresenceProvider>
            <SlidePanelProvider>
              <ToastContainer />
              <BrowserRouter>
                <Suspense fallback={<ViewSkeleton />}>
                  <Routes>
                    {/* Public routes */}
                    <Route path="/login" element={<Login />} />

                    {/* Single persistent AppLayout for all authenticated routes */}
                    <Route
                      element={
                        <ProtectedRoute>
                          <AppLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<HomeRoute />} />

                      {/* Staff + Teacher + Admin routes */}
                      <Route
                        path="students"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher', 'staff']}>
                            <Students />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="classes"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher', 'staff']}>
                            <Classes />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="nutrition"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher', 'staff']}>
                            <Nutrition />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="weekly-plans"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher', 'staff']}>
                            <WeeklyPlans />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="notifications"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher', 'staff', 'parent']}>
                            <Notifications />
                          </RoleGuard>
                        }
                      />

                      {/* Admin-only routes */}
                      <Route
                        path="teachers"
                        element={
                          <RoleGuard allowedRoles={['admin']}>
                            <Teachers />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="teacher-attendance"
                        element={
                          <RoleGuard allowedRoles={['admin']}>
                            <TeacherAttendance />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="finance"
                        element={
                          <RoleGuard allowedRoles={['admin']}>
                            <Finance />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="reports"
                        element={
                          <RoleGuard allowedRoles={['admin']}>
                            <Reports />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="audit-log"
                        element={
                          <RoleGuard allowedRoles={['admin']}>
                            <AuditLog />
                          </RoleGuard>
                        }
                      />

                      {/* Admin + Teacher routes */}
                      <Route
                        path="attendance"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher']}>
                            <Attendance />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="health"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher']}>
                            <Health />
                          </RoleGuard>
                        }
                      />
                      <Route
                        path="evaluations"
                        element={
                          <RoleGuard allowedRoles={['admin', 'teacher']}>
                            <Evaluations />
                          </RoleGuard>
                        }
                      />

                      {/* Settings accessible to all authenticated roles (admin tabs gated inside Settings) */}
                      <Route path="settings" element={<Settings />} />

                      {/* Parent/guardian-only routes */}
                      <Route
                        path="guardian"
                        element={
                          <RoleGuard allowedRoles={['parent']}>
                            <GuardianPortal />
                          </RoleGuard>
                        }
                      />
                    </Route>

                    {/* Catch-all redirect */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </SlidePanelProvider>
          </PresenceProvider>
        </QueryClientProvider>
      </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
