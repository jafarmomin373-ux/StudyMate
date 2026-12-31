import { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  adminGetAllFlashcards,
  adminGetAllStudyTasks,
  adminGetAllSummaries,
  adminGetAllUsers,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import type { FlashcardDeck, StudyTask, SummaryRecord, UserProfile } from '../types';

export function StudyAnalyticsPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [summaries, setSummaries] = useState<SummaryRecord[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [u, s, d, t] = await Promise.all([
          adminGetAllUsers(250),
          adminGetAllSummaries(250),
          adminGetAllFlashcards(200),
          adminGetAllStudyTasks(300),
        ]);
        if (cancelled) return;
        setUsers(u);
        setSummaries(s);
        setDecks(d);
        setTasks(t);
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

  const courseDist = useMemo(() => {
    const map = new Map<string, number>();
    users.forEach((u) => {
      const key = u.course || 'Unspecified';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({
        name: name.length > 20 ? `${name.slice(0, 18)}…` : name,
        students: count,
      }))
      .sort((a, b) => b.students - a.students);
  }, [users]);

  const semesterDist = useMemo(() => {
    const map = new Map<string, number>();
    users.forEach((u) => {
      const key = u.semester || 'Unspecified';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, students: count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users]);

  const completedTasks = tasks.filter((t) => t.completed).length;
  const totalCards = decks.reduce((s, d) => s + d.cards.length, 0);
  const learnedCards = decks.reduce((s, d) => s + d.learnedCount, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading study analytics…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Study Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Course-wise and semester-wise student distribution alongside tool adoption metrics.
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
          { label: 'Saved Summaries', value: summaries.length, note: 'Notes summarized by students' },
          { label: 'Flashcard Decks', value: decks.length, note: `${totalCards} total cards created` },
          { label: 'Cards Mastered', value: learnedCards, note: totalCards ? `${Math.round((learnedCards / totalCards) * 100)}% mastery rate` : 'No cards yet' },
          { label: 'Goals Completed', value: `${completedTasks}/${tasks.length}`, note: 'Study planner progress' },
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
          <h2 className="font-display text-base font-semibold text-slate-900">
            Course-Wise User Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Registered accounts grouped by course</p>
          {courseDist.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No users registered yet.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={courseDist} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="students" name="Students" fill="#4f46e5" radius={[0, 6, 6, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Semester-Wise User Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Registered accounts grouped by semester</p>
          {semesterDist.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No users registered yet.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={semesterDist} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="students" name="Students" fill="#0f172a" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
