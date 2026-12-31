import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  adminGetAllActivityLogs,
  adminGetAllFlashcards,
  adminGetAllQuizzes,
  adminGetAllStudyTasks,
  adminGetAllSummaries,
  adminGetAllUsers,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { formatRelativeTime } from '../utils/format';
import type {
  ActivityLog,
  FlashcardDeck,
  QuizAttempt,
  StudyTask,
  SummaryRecord,
  UserProfile,
} from '../types';

export function AdminOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [summaries, setSummaries] = useState<SummaryRecord[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [u, q, s, d, t, a] = await Promise.all([
          adminGetAllUsers(250),
          adminGetAllQuizzes(300),
          adminGetAllSummaries(250),
          adminGetAllFlashcards(200),
          adminGetAllStudyTasks(300),
          adminGetAllActivityLogs(120),
        ]);
        if (cancelled) return;
        setUsers(u);
        setQuizzes(q);
        setSummaries(s);
        setDecks(d);
        setTasks(t);
        setActivities(a);
      } catch (err) {
        if (!cancelled) setError(getFriendlyFirestoreError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const kpis = useMemo(() => {
    const activeUsers = users.filter((u) => u.accountStatus === 'active').length;
    const weekAgo = Date.now() - 7 * 86_400_000;
    const newRegs = users.filter((u) => (u.createdAt?.toMillis?.() || 0) >= weekAgo).length;
    const studySessions = quizzes.length + summaries.length + decks.length + tasks.filter((t) => t.completed).length;
    const avgQuizScore =
      quizzes.length > 0
        ? Math.round(quizzes.reduce((sum, q) => sum + q.percentage, 0) / quizzes.length)
        : 0;
    return { totalUsers: users.length, activeUsers, newRegs, studySessions, avgQuizScore };
  }, [users, quizzes, summaries, decks, tasks]);

  const userGrowthData = useMemo(() => {
    const days: Array<{ key: string; label: string; users: number }> = [];
    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        users: 0,
      });
    }
    const dayEndMs = (key: string) => new Date(`${key}T23:59:59Z`).getTime();
    days.forEach((entry) => {
      const end = dayEndMs(entry.key);
      entry.users = users.filter((u) => {
        const ms = u.createdAt?.toMillis?.() || 0;
        return ms > 0 && ms <= end;
      }).length;
    });
    return days;
  }, [users]);

  const subjectPerfData = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    quizzes.forEach((q) => {
      const prev = map.get(q.subject) || { total: 0, count: 0 };
      map.set(q.subject, { total: prev.total + q.percentage, count: prev.count + 1 });
    });
    return Array.from(map.entries())
      .map(([subject, val]) => ({
        subject: subject.length > 16 ? `${subject.slice(0, 14)}…` : subject,
        avgScore: Math.round(val.total / val.count),
        attempts: val.count,
      }))
      .slice(0, 6);
  }, [quizzes]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Aggregating live platform metrics…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Platform Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live metrics computed directly from registered Cloud Firestore collections.
          </p>
        </div>
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          Manage Users
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Registered Users', value: kpis.totalUsers, note: `${kpis.newRegs} new in 7 days` },
          { label: 'Active Accounts', value: kpis.activeUsers, note: `${kpis.totalUsers - kpis.activeUsers} disabled` },
          { label: 'Quizzes Attempted', value: quizzes.length, note: quizzes.length ? `${kpis.avgQuizScore}% avg score` : 'No attempts yet' },
          { label: 'Study Sessions', value: kpis.studySessions, note: `${summaries.length} notes · ${decks.length} decks` },
          { label: 'Activity Events', value: activities.length, note: 'Logged across platform' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{kpi.note}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">User Growth (14 Days)</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Cumulative registered accounts over time</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={userGrowthData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Area type="monotone" dataKey="users" name="Total Users" stroke="#4f46e5" strokeWidth={2} fill="url(#growthGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Quiz Score by Subject</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Platform average accuracy across top subjects</p>
          {subjectPerfData.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No quiz attempts recorded yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectPerfData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v) => [`${v}%`, 'Avg Score']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Bar dataKey="avgScore" fill="#0f172a" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Platform Activity */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Recent Platform Activity</h2>
          <Link to="/admin/activity" className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
            View all logs
          </Link>
        </div>
        {activities.length === 0 ? (
          <p className="py-8 text-sm text-slate-500">No platform activity logged yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activities.slice(0, 8).map((act) => (
              <li key={act.activityId} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800">
                    <span className="font-semibold text-slate-900">{act.userName || 'User'}</span>{' '}
                    <span className="text-slate-600">— {act.description}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400 capitalize">{act.activityType}</p>
                </div>
                <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">
                  {formatRelativeTime(act.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
