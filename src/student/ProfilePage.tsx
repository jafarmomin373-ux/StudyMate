import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Save } from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import { logActivity, updateOwnProfile } from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { COURSES, SEMESTERS, formatDate } from '../utils/format';
import { useToast } from '../components/common/Toast';

export function ProfilePage() {
  const { user, profile, refreshProfile, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [course, setCourse] = useState(COURSES[0]);
  const [semester, setSemester] = useState(SEMESTERS[0]);
  const [bio, setBio] = useState('');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(90);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setCollege(profile.college || '');
    setCourse(profile.course || COURSES[0]);
    setSemester(profile.semester || SEMESTERS[0]);
    setBio(profile.bio || '');
    setDailyGoalMinutes(profile.dailyGoalMinutes || 90);
  }, [profile]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim()) {
      showToast('Full name is required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile(user.uid, {
        fullName,
        college,
        course,
        semester,
        bio,
        dailyGoalMinutes,
      });
      await refreshProfile();
      void logActivity(user.uid, fullName.trim(), 'profile', 'Updated academic profile details');
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {isAdmin ? 'Admin Profile' : 'My Profile'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your personal and academic information. Your sign-in email is managed by Firebase Authentication.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">Email Address</p>
            <p className="mt-1 font-medium text-slate-900">{user?.email || '—'}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Account Role</p>
            <p className="mt-1 font-medium text-slate-900">
              {isAdmin ? 'Administrator' : 'Student'} · {user?.emailVerified ? 'Email Verified' : 'Unverified'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Member Since</p>
            <p className="mt-1 font-medium text-slate-900">{formatDate(profile?.createdAt)}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Firebase UID</p>
            <p className="mt-1 font-mono text-xs text-slate-600 truncate">{user?.uid}</p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4 pt-2">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={120}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>

          <div>
            <label htmlFor="prof-college" className="block text-sm font-medium text-slate-700 mb-1.5">
              College / University
            </label>
            <input
              id="prof-college"
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              maxLength={160}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-course" className="block text-sm font-medium text-slate-700 mb-1.5">
                Course
              </label>
              <select
                id="prof-course"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                {COURSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-semester" className="block text-sm font-medium text-slate-700 mb-1.5">
                Semester
              </label>
              <select
                id="prof-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-goal" className="block text-sm font-medium text-slate-700 mb-1.5">
              Daily Study Goal (minutes)
            </label>
            <input
              id="prof-goal"
              type="number"
              min={10}
              max={720}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full sm:w-44 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-sm font-medium text-slate-700 mb-1.5">
              Bio / Study Focus
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={500}
              placeholder="Preparing for final semester exams in Distributed Systems and ML…"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}
