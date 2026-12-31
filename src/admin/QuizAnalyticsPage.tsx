import { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { adminGetAllQuizzes } from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { formatDate } from '../utils/format';
import type { QuizAttempt } from '../types';

const DIFF_COLORS = ['#10b981', '#4f46e5', '#0f172a'];

export function QuizAnalyticsPage() {
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const rows = await adminGetAllQuizzes(300);
        if (!cancelled) setQuizzes(rows);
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

  const stats = useMemo(() => {
    const uniqueStudents = new Set(quizzes.map((q) => q.userId)).size;
    const avgScore =
      quizzes.length > 0
        ? Math.round(quizzes.reduce((s, q) => s + q.percentage, 0) / quizzes.length)
        : 0;
    const totalQuestionsAnswered = quizzes.reduce((s, q) => s + q.totalQuestions, 0);
    return { uniqueStudents, avgScore, totalQuestionsAnswered };
  }, [quizzes]);

  const bySubject = useMemo(() => {
    const map = new Map<string, { attempts: number; sumPct: number }>();
    quizzes.forEach((q) => {
      const prev = map.get(q.subject) || { attempts: 0, sumPct: 0 };
      map.set(q.subject, { attempts: prev.attempts + 1, sumPct: prev.sumPct + q.percentage });
    });
    return Array.from(map.entries()).map(([subject, val]) => ({
      subject: subject.length > 18 ? `${subject.slice(0, 16)}…` : subject,
      attempts: val.attempts,
      average: Math.round(val.sumPct / val.attempts),
    }));
  }, [quizzes]);

  const byDifficulty = useMemo(() => {
    const counts = { easy: 0, medium: 0, hard: 0 };
    quizzes.forEach((q) => {
      counts[q.difficulty] = (counts[q.difficulty] || 0) + 1;
    });
    return [
      { name: 'Easy', value: counts.easy },
      { name: 'Medium', value: counts.medium },
      { name: 'Hard', value: counts.hard },
    ].filter((d) => d.value > 0);
  }, [quizzes]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading quiz analytics…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Quiz Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Aggregate quiz participation, difficulty distribution, and subject accuracy across all students.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Quiz Attempts', value: quizzes.length },
          { label: 'Participating Students', value: stats.uniqueStudents },
          { label: 'Average Platform Score', value: quizzes.length ? `${stats.avgScore}%` : '—' },
          { label: 'Questions Answered', value: stats.totalQuestionsAnswered },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Subject Participation & Average Score
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Grouped by subject across recorded quizzes</p>
          {bySubject.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No quiz data yet.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bySubject} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="average" name="Avg Score %" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Difficulty Mix</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Selected quiz difficulty levels</p>
          {byDifficulty.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No quiz attempts yet.</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byDifficulty} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                    {byDifficulty.map((_, idx) => (
                      <Cell key={idx} fill={DIFF_COLORS[idx % DIFF_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 text-xs text-slate-600">
                {byDifficulty.map((entry, idx) => (
                  <span key={entry.name} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-sm inline-block"
                      style={{ backgroundColor: DIFF_COLORS[idx % DIFF_COLORS.length] }}
                    />
                    {entry.name}: {entry.value}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Recent Quiz Submissions</h2>
        {quizzes.length === 0 ? (
          <p className="py-8 text-sm text-slate-500">No quizzes recorded yet.</p>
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
                {quizzes.slice(0, 20).map((q) => (
                  <tr key={q.quizId}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{q.topic}</td>
                    <td className="py-3 pr-4 text-slate-600">{q.subject}</td>
                    <td className="py-3 pr-4 capitalize text-slate-600">{q.difficulty}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {q.score}/{q.totalQuestions} ({q.percentage}%)
                    </td>
                    <td className="py-3 text-xs text-slate-500">{formatDate(q.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
