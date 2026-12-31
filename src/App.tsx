import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './authentication/AuthContext';
import { ProtectedRoute } from './authentication/ProtectedRoute';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastProvider } from './components/common/Toast';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

import { StudentLayout } from './layouts/StudentLayout';
import { StudentDashboard } from './student/StudentDashboard';
import { AIAssistantPage } from './student/AIAssistantPage';
import { NotesSummarizerPage } from './student/NotesSummarizerPage';
import { QuizGeneratorPage } from './student/QuizGeneratorPage';
import { FlashcardsPage } from './student/FlashcardsPage';
import { StudyPlannerPage } from './student/StudyPlannerPage';
import { ProgressPage } from './student/ProgressPage';
import { ProfilePage } from './student/ProfilePage';
import { SettingsPage } from './student/SettingsPage';

import { AdminLayout } from './layouts/AdminLayout';
import { AdminOverviewPage } from './admin/AdminOverviewPage';
import { AllUsersPage } from './admin/AllUsersPage';
import { UserDetailPage } from './admin/UserDetailPage';
import { UserActivityPage } from './admin/UserActivityPage';
import { QuizAnalyticsPage } from './admin/QuizAnalyticsPage';
import { StudyAnalyticsPage } from './admin/StudyAnalyticsPage';
import { ContentManagementPage } from './admin/ContentManagementPage';
import { ReportsPage } from './admin/ReportsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Student Portal */}
              <Route
                path="/student"
                element={
                  <ProtectedRoute requiredRole="user">
                    <StudentLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StudentDashboard />} />
                <Route path="assistant" element={<AIAssistantPage />} />
                <Route path="summarizer" element={<NotesSummarizerPage />} />
                <Route path="quizzes" element={<QuizGeneratorPage />} />
                <Route path="flashcards" element={<FlashcardsPage />} />
                <Route path="planner" element={<StudyPlannerPage />} />
                <Route path="progress" element={<ProgressPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Separate Admin Portal */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminOverviewPage />} />
                <Route path="users" element={<AllUsersPage />} />
                <Route path="users/:uid" element={<UserDetailPage />} />
                <Route path="activity" element={<UserActivityPage />} />
                <Route path="quiz-analytics" element={<QuizAnalyticsPage />} />
                <Route path="study-analytics" element={<StudyAnalyticsPage />} />
                <Route path="content" element={<ContentManagementPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="profile" element={<ProfilePage />} />
              </Route>

              {/* Catch-all */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
