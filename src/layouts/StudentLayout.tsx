import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquareText,
  FileText,
  HelpCircle,
  Layers,
  CalendarDays,
  TrendingUp,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  MailCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../authentication/AuthContext';
import { useToast } from '../components/common/Toast';
import { getInitials } from '../utils/format';

const navItems = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, end: true },
  { label: 'AI Study Assistant', to: '/student/assistant', icon: MessageSquareText },
  { label: 'Notes Summarizer', to: '/student/summarizer', icon: FileText },
  { label: 'AI Quiz Generator', to: '/student/quizzes', icon: HelpCircle },
  { label: 'Smart Flashcards', to: '/student/flashcards', icon: Layers },
  { label: 'Study Planner', to: '/student/planner', icon: CalendarDays },
  { label: 'My Progress', to: '/student/progress', icon: TrendingUp },
  { label: 'My Profile', to: '/student/profile', icon: User },
  { label: 'Settings', to: '/student/settings', icon: Settings },
];

export function StudentLayout() {
  const { user, profile, isAdmin, logout, resendVerificationEmail, refreshEmailVerification } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const currentItem =
    navItems.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ||
    navItems[0];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  async function handleResend() {
    setVerifying(true);
    try {
      await resendVerificationEmail();
      showToast('Verification email sent. Check your inbox.', 'success');
    } catch {
      showToast('Unable to send verification email right now. Try again shortly.', 'error');
    } finally {
      setVerifying(false);
    }
  }

  async function handleRefreshVerified() {
    setVerifying(true);
    try {
      const ok = await refreshEmailVerification();
      showToast(ok ? 'Email address verified.' : 'Email is not verified yet.', ok ? 'success' : 'info');
    } catch {
      showToast('Could not refresh verification status.', 'error');
    } finally {
      setVerifying(false);
    }
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200/80">
        <BrandLogo />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Student navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}

        {isAdmin && (
          <div className="pt-4 mt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                navigate('/admin');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-600" />
              <span>Admin Portal</span>
            </button>
          </div>
        )}
      </nav>

      <div className="border-t border-slate-200 p-3 space-y-2">
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-white">
            {getInitials(profile?.fullName || user?.displayName || user?.email || 'ST')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {profile?.fullName || user?.displayName || 'Student'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {profile?.course || user?.email || 'Student Account'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[82vw] h-full">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">Student Portal</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {currentItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-xs text-slate-500">
            {profile?.semester && <span className="hidden md:inline">{profile.semester}</span>}
          </div>
        </header>

        {user && !user.emailVerified && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-amber-900">
              <div className="flex items-center gap-2">
                <MailCheck className="h-4 w-4 text-amber-700 shrink-0" />
                <span>Verify your email address ({user.email}) to secure your account.</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleResend()}
                  className="font-medium underline underline-offset-2 hover:text-amber-950 disabled:opacity-50"
                >
                  Resend email
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleRefreshVerified()}
                  className="font-medium underline underline-offset-2 hover:text-amber-950 disabled:opacity-50"
                >
                  I verified
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="mx-auto max-w-6xl w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
