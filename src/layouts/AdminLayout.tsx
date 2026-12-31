import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Users,
  Activity,
  BarChart3,
  BookOpenCheck,
  Megaphone,
  FileSpreadsheet,
  UserCog,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../authentication/AuthContext';
import { getInitials } from '../utils/format';

const adminNavItems = [
  { label: 'Overview', to: '/admin', icon: LayoutGrid, end: true },
  { label: 'All Users', to: '/admin/users', icon: Users },
  { label: 'User Activity', to: '/admin/activity', icon: Activity },
  { label: 'Quiz Analytics', to: '/admin/quiz-analytics', icon: BarChart3 },
  { label: 'Study Analytics', to: '/admin/study-analytics', icon: BookOpenCheck },
  { label: 'Content Management', to: '/admin/content', icon: Megaphone },
  { label: 'Reports', to: '/admin/reports', icon: FileSpreadsheet },
  { label: 'Admin Profile', to: '/admin/profile', icon: UserCog },
];

export function AdminLayout() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentItem =
    adminNavItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || adminNavItems[0];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-navy-950 text-slate-200 border-r border-slate-800">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
        <BrandLogo variant="light" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close admin menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-4 pb-1">
        <p className="text-[11px] font-medium tracking-wide text-indigo-300">
          Administrator Console
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5" aria-label="Admin navigation">
        {adminNavItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`
            }
          >
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}

        <div className="pt-4 mt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              navigate('/student');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition-colors"
          >
            <span>Student Portal</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        </div>
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2">
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-xs font-semibold text-indigo-200">
            {getInitials(profile?.fullName || user?.displayName || user?.email || 'AD')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {profile?.fullName || user?.displayName || 'Administrator'}
            </p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[82vw] h-full">{SidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400">Admin Console</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {currentItem.label}
              </span>
            </div>
          </div>

          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Role-Verified Session
          </span>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="mx-auto max-w-6xl w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
