import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  FileText,
  HelpCircle,
  Layers,
  MessageSquareText,
  Megaphone,
  ExternalLink,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../authentication/AuthContext';
import {
  getPublishedAnnouncements,
  getUserActivityLogs,
  getUserFlashcards,
  getUserQuizzes,
  getUserStudyTasks,
  getUserSummaries,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import type {
  ActivityLog,
  AnnouncementRecord,
  FlashcardDeck,
  QuizAttempt,
  StudyTask,
  SummaryRecord,
} from '../types';
import { formatRelativeTime } from '../utils/format';

export function StudentDashboard() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [summaries, setSummaries] = useState<SummaryRecord[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [q, s, d, t, a, ann] = await Promise.all([
          getUserQuizzes(user!.uid, 50),
          getUserSummaries(user!.uid, 50),
          getUserFlashcards(user!.uid, 50),
          getUserStudyTasks(user!.uid, 100),
          getUserActivityLogs(user!.uid, 15),
          getPublishedAnnouncements(6),
        ]);
        if (cancelled) return;
        setQuizzes(q);
        setSummaries(s);
        setDecks(d);
        setTasks(t);
        setActivities(a);
        setAnnouncements(ann);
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
  }, [user]);

  const stats = useMemo(() => {
    const totalQuizzes = quizzes.length;
    const avgScore =
      totalQuizzes > 0
        ? Math.round(quizzes.reduce((sum, q) => sum + q.percentage, 0) / totalQuizzes)
        : 0;
    const completedGoals = tasks.filter((t) => t.completed).length;
    const studySessions = totalQuizzes + summaries.length + decks.length + completedGoals;
    return { totalQuizzes, avgScore, studySessions, completedGoals, totalGoals: tasks.length };
  }, [quizzes, summaries, decks, tasks]);

  const weeklyChartData = useMemo(() => {
    const days: { key: string; label: string; activities: number; quizzes: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().slice(0, 10);
      const label = date.toLocaleDateString('en-US', { weekday: 'short' });
      days.push({ key, label, activities: 0, quizzes: 0 });
    }
    const lookup = new Map(days.map((d) => [d.key, d]));

    activities.forEach((act) => {
      const key = act.timestamp?.toDate?.()?.toISOString?.()?.slice(0, 10);
      if (key && lookup.has(key)) {
        lookup.get(key)!.activities += 1;
      }
    });
    quizzes.forEach((q) => {
      const key = q.createdAt?.toDate?.()?.toISOString?.()?.slice(0, 10);
      if (key && lookup.has(key)) {
        lookup.get(key)!.quizzes += 1;
      }
    });
    return days;
  }, [activities, quizzes]);

  const firstName = (profile?.fullName || user?.displayName || 'Student').split(' ')[0];

  const quickTools = [
    { label: 'AI Study Assistant', desc: 'Ask questions & get step-by-step help', to: '/student/assistant', icon: MessageSquareText },
    { label: 'Notes Summarizer', desc: 'Turn long lectures into exam notes', to: '/student/summarizer', icon: FileText },
    { label: 'AI Quiz Generator', desc: 'Practice MCQs & track accuracy', to: '/student/quizzes', icon: HelpCircle },
    { label: 'Smart Flashcards', desc: 'Active recall flip decks', to: '/student/flashcards', icon: Layers },
    { label: 'Study Planner', desc: 'Manage daily goals & schedule', to: '/student/planner', icon: CalendarDays },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Loading your dashboard from Firestore…
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {[profile?.course, profile?.semester, profile?.college].filter(Boolean).join(' · ') ||
              'Track your study sessions, saved notes, and weekly progress.'}
          </p>
        </div>
        <Link
          to="/student/quizzes"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          Start a Practice Quiz
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Quizzes Attempted', value: stats.totalQuizzes, note: 'Saved in your history' },
          { label: 'Average Quiz Score', value: stats.totalQuizzes ? `${stats.avgScore}%` : '—', note: stats.totalQuizzes ? 'Across all subjects' : 'No attempts yet' },
          { label: 'Study Sessions', value: stats.studySessions, note: 'Quizzes, notes, decks & goals' },
          {
            label: 'Completed Goals',
            value: stats.completedGoals,
            note: stats.totalGoals ? `of ${stats.totalGoals} planned tasks` : 'Add goals in Planner',
          },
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

      {/* Main Grid: Chart + Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Weekly Learning Activity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Activity events and quiz attempts over the last 7 days
              </p>
            </div>
            <Link to="/student/progress" className="text-xs font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap">
              Full progress
            </Link>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                  }}
                />
                <Bar dataKey="activities" name="Study Actions" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="quizzes" name="Quizzes" fill="#0f172a" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Quick Access</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Jump straight into an AI study workflow</p>
          <div className="divide-y divide-slate-100">
            {quickTools.map((tool) => (
              <Link
                key={tool.to}
                to={tool.to}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <tool.icon className="h-4 w-4 text-indigo-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 group-hover:text-indigo-700 transition-colors truncate">
                      {tool.label}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{tool.desc}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Activities + Admin Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Recent Activity
          </h2>
          {activities.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500">No study activity logged yet.</p>
              <Link
                to="/student/assistant"
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-800"
              >
                Ask your first study question
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activities.slice(0, 7).map((act) => (
                <li key={act.activityId} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800 leading-snug">{act.description}</p>
                    <p className="mt-0.5 text-xs text-slate-400 capitalize">{act.activityType}</p>
                  </div>
                  <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                    {formatRelativeTime(act.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="h-4 w-4 text-indigo-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Announcements & Resources
            </h2>
          </div>

          {announcements.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No published announcements at this time.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {announcements.map((item) => (
                <div key={item.announcementId} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <span className="text-[11px] text-slate-400 capitalize shrink-0">
                      {item.category}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 line-clamp-3">
                    {item.message}
                  </p>
                  {item.resourceUrl && (
                    <a
                      href={item.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Open resource
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
