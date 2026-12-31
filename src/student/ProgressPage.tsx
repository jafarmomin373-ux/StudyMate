import { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../authentication/AuthContext';
import {
  getUserActivityLogs,
  getUserFlashcards,
  getUserQuizzes,
  getUserStudyTasks,
  getUserSummaries,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { formatDate, formatRelativeTime } from '../utils/format';
import type {
  ActivityLog,
  FlashcardDeck,
  QuizAttempt,
  StudyTask,
  SummaryRecord,
} from '../types';

export function ProgressPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [summaries, setSummaries] = useState<SummaryRecord[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [q, s, d, t, a] = await Promise.all([
          getUserQuizzes(user!.uid, 50),
          getUserSummaries(user!.uid, 50),
          getUserFlashcards(user!.uid, 50),
          getUserStudyTasks(user!.uid, 100),
          getUserActivityLogs(user!.uid, 30),
        ]);
        if (cancelled) return;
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
  }, [user]);

  const metrics = useMemo(() => {
    const avgScore =
      quizzes.length > 0
        ? Math.round(quizzes.reduce((s, q) => s + q.percentage, 0) / quizzes.length)
        : 0;
    const completedGoals = tasks.filter((t) => t.completed).length;
    const totalCards = decks.reduce((s, d) => s + d.cards.length, 0);
    const learnedCards = decks.reduce((s, d) => s + d.learnedCount, 0);
    return { avgScore, completedGoals, totalCards, learnedCards };
  }, [quizzes, tasks, decks]);

  const scoreTrendData = useMemo(() => {
    return [...quizzes]
      .reverse()
      .slice(-12)
      .map((q, idx) => ({
        label: `#${idx + 1}`,
        topic: q.topic,
        score: q.percentage,
      }));
  }, [quizzes]);

  const subjectScoresData = useMemo(() => {
    const grouped = new Map<string, { total: number; count: number }>();
    quizzes.forEach((q) => {
      const prev = grouped.get(q.subject) || { total: 0, count: 0 };
      grouped.set(q.subject, { total: prev.total + q.percentage, count: prev.count + 1 });
    });
    return Array.from(grouped.entries()).map(([subject, val]) => ({
      subject: subject.length > 18 ? `${subject.slice(0, 16)}…` : subject,
      average: Math.round(val.total / val.count),
    }));
  }, [quizzes]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading your performance records…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          My Progress
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Private analytics built exclusively from your recorded Firestore study history.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Quizzes', value: quizzes.length, note: 'Completed MCQ attempts' },
          { label: 'Average Score', value: quizzes.length ? `${metrics.avgScore}%` : '—', note: 'Cumulative accuracy' },
          { label: 'Saved Summaries', value: summaries.length, note: 'Stored revision notes' },
          {
            label: 'Flashcards Learned',
            value: `${metrics.learnedCards}/${metrics.totalCards}`,
            note: `${metrics.completedGoals} study goals finished`,
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {item.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Quiz Score Trend</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Percentage accuracy across recent attempts</p>
          {scoreTrendData.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">Complete a quiz to see your trend.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreTrendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [`${value}%`, 'Score']}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.topic || ''}
                    contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 4, fill: '#4f46e5' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Average by Subject</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Performance grouped across attempted subjects</p>
          {subjectScoresData.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No subject breakdown available yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectScoresData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [`${value}%`, 'Average']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Bar dataKey="average" fill="#0f172a" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Quiz History Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Quiz History</h2>
        {quizzes.length === 0 ? (
          <p className="py-8 text-sm text-slate-500">You have not attempted any quizzes yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th className="pb-3 pr-4">Topic</th>
                  <th className="pb-3 pr-4">Subject</th>
                  <th className="pb-3 pr-4">Difficulty</th>
                  <th className="pb-3 pr-4 text-right">Score</th>
                  <th className="pb-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quizzes.map((q) => (
                  <tr key={q.quizId} className="hover:bg-slate-50/60">
                    <td className="py-3 pr-4 font-medium text-slate-900">{q.topic}</td>
                    <td className="py-3 pr-4 text-slate-600">{q.subject}</td>
                    <td className="py-3 pr-4 capitalize text-slate-600">{q.difficulty}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {q.score}/{q.totalQuestions} ({q.percentage}%)
                    </td>
                    <td className="py-3 text-xs text-slate-500 whitespace-nowrap">{formatDate(q.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Activity Feed */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Study Activity Log</h2>
        {activities.length === 0 ? (
          <p className="py-6 text-sm text-slate-500">No activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activities.slice(0, 15).map((act) => (
              <li key={act.activityId} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800">{act.description}</p>
                  <p className="text-xs text-slate-400 capitalize mt-0.5">{act.activityType}</p>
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
