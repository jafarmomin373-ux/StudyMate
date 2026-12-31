import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, CheckCircle2, Circle, Trash2, Loader2, CalendarDays, ListTodo } from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import {
  createStudyTask,
  deleteStudyTask,
  getUserStudyTasks,
  toggleStudyTask,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { SUBJECTS, todayISO } from '../utils/format';
import { useToast } from '../components/common/Toast';
import type { StudyTask, TaskPriority } from '../types';

export function StudyPlannerPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'week'>('list');
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [dueDate, setDueDate] = useState(todayISO());
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const rows = await getUserStudyTasks(user!.uid, 100);
        if (!cancelled) setTasks(rows);
      } catch (err) {
        if (!cancelled) showToast(getFriendlyFirestoreError(err), 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, showToast]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    try {
      const created = await createStudyTask({
        userId: user.uid,
        userName: profile?.fullName || user.displayName || 'Student',
        title,
        subject,
        notes,
        dueDate,
        priority,
        durationMinutes,
      });
      setTasks((prev) => [...prev, created].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
      setTitle('');
      setNotes('');
      showToast('Study goal added to your planner.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(task: StudyTask) {
    const next = !task.completed;
    setTasks((prev) =>
      prev.map((t) => (t.taskId === task.taskId ? { ...t, completed: next } : t))
    );
    try {
      await toggleStudyTask(
        task.taskId,
        next,
        user?.uid,
        profile?.fullName || user?.displayName || 'Student',
        task.title
      );
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) => (t.taskId === task.taskId ? { ...t, completed: !next } : t))
      );
      showToast(getFriendlyFirestoreError(err), 'error');
    }
  }

  async function handleDelete(taskId: string) {
    try {
      await deleteStudyTask(taskId);
      setTasks((prev) => prev.filter((t) => t.taskId !== taskId));
      showToast('Study task removed.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    }
  }

  const filteredTasks = useMemo(() => {
    if (filter === 'pending') return tasks.filter((t) => !t.completed);
    if (filter === 'completed') return tasks.filter((t) => t.completed);
    return tasks;
  }, [tasks, filter]);

  const completedCount = tasks.filter((t) => t.completed).length;
  const totalMinutes = tasks.reduce((acc, t) => acc + t.durationMinutes, 0);
  const completedMinutes = tasks
    .filter((t) => t.completed)
    .reduce((acc, t) => acc + t.durationMinutes, 0);
  const completionPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const weekDays = useMemo(() => {
    const out: Array<{ iso: string; day: string; dateNum: string; tasks: StudyTask[] }> = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      out.push({
        iso,
        day: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateNum: String(d.getDate()),
        tasks: tasks.filter((t) => t.dueDate === iso),
      });
    }
    return out;
  }, [tasks]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Study Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Plan daily study blocks, prioritize subjects, and track completion across the week.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListTodo className="h-3.5 w-3.5" />
            Task List
          </button>
          <button
            type="button"
            onClick={() => setView('week')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === 'week' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            7-Day Schedule
          </button>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Overall Completion</p>
            <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {completionPct}%
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {completedCount} of {tasks.length} goals completed · {completedMinutes} / {totalMinutes} min scheduled
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Create Task Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-slate-900">Add Study Goal</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-5">
            <label htmlFor="task-title" className="block text-xs font-medium text-slate-600 mb-1">
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Revise Graph Traversal & BFS practice set"
              maxLength={200}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="task-subject" className="block text-xs font-medium text-slate-600 mb-1">
              Subject
            </label>
            <select
              id="task-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="task-date" className="block text-xs font-medium text-slate-600 mb-1">
              Target Date
            </label>
            <input
              id="task-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="task-duration" className="block text-xs font-medium text-slate-600 mb-1">
              Minutes
            </label>
            <input
              id="task-duration"
              type="number"
              min={5}
              max={480}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-6">
            <label htmlFor="task-notes" className="block text-xs font-medium text-slate-600 mb-1">
              Notes (optional)
            </label>
            <input
              id="task-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Chapters 4.1-4.3, solve 5 past exam questions"
              maxLength={500}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="task-priority" className="block text-xs font-medium text-slate-600 mb-1">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add Goal
            </button>
          </div>
        </div>
      </form>

      {/* Task List or 7-Day Calendar */}
      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Loading your study plan…
        </div>
      ) : view === 'list' ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">Your Tasks</h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'pending', 'completed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    filter === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No study tasks match this filter yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredTasks.map((task) => (
                <li key={task.taskId} className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => void handleToggle(task)}
                      aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                      className="mt-0.5 text-slate-400 hover:text-indigo-600 shrink-0"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {task.subject} · {task.dueDate} · {task.durationMinutes} min ·{' '}
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-rose-600 font-medium'
                              : task.priority === 'medium'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                          }
                        >
                          {task.priority} priority
                        </span>
                      </p>
                      {task.notes && <p className="mt-1 text-xs text-slate-500">{task.notes}</p>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDelete(task.taskId)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((col) => {
            const isToday = col.iso === todayISO();
            return (
              <div
                key={col.iso}
                className={`rounded-xl border p-3.5 min-h-[200px] ${
                  isToday ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-2 mb-2.5">
                  <span className={`text-xs font-medium ${isToday ? 'text-indigo-700' : 'text-slate-500'}`}>
                    {col.day}
                  </span>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {col.dateNum}
                  </span>
                </div>
                {col.tasks.length === 0 ? (
                  <p className="text-[11px] text-slate-400">Open day</p>
                ) : (
                  <div className="space-y-2">
                    {col.tasks.map((task) => (
                      <button
                        key={task.taskId}
                        type="button"
                        onClick={() => void handleToggle(task)}
                        className={`w-full rounded-lg border p-2 text-left text-xs transition-colors ${
                          task.completed
                            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900 line-through'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300'
                        }`}
                      >
                        <p className="font-medium leading-snug">{task.title}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                          {task.durationMinutes} min
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
