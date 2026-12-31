import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Save, Ban, CheckCircle2, Trash2, AlertCircle } from 'lucide-react';
import {
  adminDeleteUserRecord,
  adminUpdateUserProfile,
  getUserActivityLogs,
  getUserProfile,
  getUserQuizzes,
  getUserSummaries,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { COURSES, SEMESTERS, formatDate, formatDateTime, formatRelativeTime } from '../utils/format';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import type { ActivityLog, QuizAttempt, SummaryRecord, UserProfile } from '../types';

export function UserDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [summaries, setSummaries] = useState<SummaryRecord[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Editable fields
  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [course, setCourse] = useState(COURSES[0]);
  const [semester, setSemester] = useState(SEMESTERS[0]);
  const [saving, setSaving] = useState(false);

  const [confirmAction, setConfirmAction] = useState<'toggle' | 'delete' | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [p, q, s, a] = await Promise.all([
          getUserProfile(uid!),
          getUserQuizzes(uid!, 50),
          getUserSummaries(uid!, 50),
          getUserActivityLogs(uid!, 30),
        ]);
        if (cancelled) return;
        setProfile(p);
        if (p) {
          setFullName(p.fullName || '');
          setCollege(p.college || '');
          setCourse(p.course || COURSES[0]);
          setSemester(p.semester || SEMESTERS[0]);
        }
        setQuizzes(q);
        setSummaries(s);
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
  }, [uid]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!uid || !profile) return;
    setSaving(true);
    try {
      await adminUpdateUserProfile(uid, {
        fullName: fullName.trim(),
        college: college.trim(),
        course,
        semester,
      });
      setProfile({ ...profile, fullName: fullName.trim(), college: college.trim(), course, semester });
      showToast('User profile updated.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus() {
    if (!uid || !profile) return;
    const nextStatus = profile.accountStatus === 'active' ? 'disabled' : 'active';
    setActionBusy(true);
    try {
      await adminUpdateUserProfile(uid, { accountStatus: nextStatus });
      setProfile({ ...profile, accountStatus: nextStatus });
      setConfirmAction(null);
      showToast(
        nextStatus === 'disabled' ? 'User account disabled.' : 'User account re-enabled.',
        'success'
      );
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDelete() {
    if (!uid) return;
    setActionBusy(true);
    try {
      await adminDeleteUserRecord(uid);
      setConfirmAction(null);
      showToast('User profile record removed from Firestore.', 'success');
      navigate('/admin/users');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Loading user details…
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <Link to="/admin/users" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
          <ArrowLeft className="h-4 w-4" />
          Back to All Users
        </Link>
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">
            {error || 'User profile not found in Cloud Firestore.'}
          </p>
        </div>
      </div>
    );
  }

  const avgScore =
    quizzes.length > 0
      ? Math.round(quizzes.reduce((sum, q) => sum + q.percentage, 0) / quizzes.length)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Users
          </Link>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {profile.fullName}
          </h1>
          <p className="text-sm text-slate-600">
            {profile.email} · <span className="capitalize font-medium">{profile.accountStatus}</span> ·{' '}
            <span className="capitalize">{profile.role}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmAction('toggle')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              profile.accountStatus === 'active'
                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {profile.accountStatus === 'active' ? (
              <>
                <Ban className="h-3.5 w-3.5" />
                Disable Account
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Enable Account
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction('delete')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Record
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Meta Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Firebase UID</p>
          <p className="mt-1.5 font-mono text-xs text-slate-900 break-all">{profile.uid}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Registered / Last Activity</p>
          <p className="mt-1.5 text-sm font-medium text-slate-900">{formatDate(profile.createdAt)}</p>
          <p className="text-xs text-slate-500">{formatDateTime(profile.lastLoginAt)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Quiz Performance</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {quizzes.length ? `${avgScore}%` : '—'}
          </p>
          <p className="text-xs text-slate-500">{quizzes.length} attempts</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Saved Summaries</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {summaries.length}
          </p>
          <p className="text-xs text-slate-500">{activities.length} logged actions</p>
        </div>
      </div>

      {/* Edit Profile */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-slate-900">
          Edit Profile Metadata
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">College / University</label>
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Course</label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile Changes
        </button>
      </form>

      {/* Quiz History + Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Quiz History ({quizzes.length})
          </h2>
          {quizzes.length === 0 ? (
            <p className="text-sm text-slate-500">No quizzes attempted by this user.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {quizzes.slice(0, 12).map((q) => (
                <li key={q.quizId} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{q.topic}</p>
                    <p className="text-xs text-slate-500">{q.subject} · {formatDate(q.createdAt)}</p>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-900 shrink-0">
                    {q.score}/{q.totalQuestions} ({q.percentage}%)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Saved Summaries ({summaries.length})
          </h2>
          {summaries.length === 0 ? (
            <p className="text-sm text-slate-500">No saved summaries yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {summaries.slice(0, 12).map((s) => (
                <li key={s.summaryId} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{s.title}</p>
                    <p className="text-xs text-slate-500 capitalize">{s.mode}</p>
                  </div>
                  <span className="text-xs text-slate-500 whitespace-nowrap">{formatDate(s.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Activity */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">Study Activity</h2>
        {activities.length === 0 ? (
          <p className="text-sm text-slate-500">No activity recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {activities.slice(0, 15).map((act) => (
              <li key={act.activityId} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <p className="text-sm text-slate-700">{act.description}</p>
                <span className="text-xs text-slate-500 whitespace-nowrap tabular-nums">
                  {formatRelativeTime(act.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={confirmAction === 'toggle'}
        title={profile.accountStatus === 'active' ? 'Disable this account?' : 'Re-enable this account?'}
        description={
          profile.accountStatus === 'active'
            ? `${profile.fullName} will be blocked from accessing the Student Portal until re-enabled.`
            : `${profile.fullName} will regain access to their StudyMate AI workspace.`
        }
        confirmLabel={profile.accountStatus === 'active' ? 'Disable Account' : 'Enable Account'}
        destructive={profile.accountStatus === 'active'}
        loading={actionBusy}
        onConfirm={() => void handleToggleStatus()}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmDialog
        open={confirmAction === 'delete'}
        title="Delete user profile record?"
        description={`This deletes ${profile.fullName}'s Firestore profile document. To delete the underlying Firebase Auth login, use the Firebase Console or an Admin SDK script on an upgraded project.`}
        confirmLabel="Delete Record"
        destructive
        loading={actionBusy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
