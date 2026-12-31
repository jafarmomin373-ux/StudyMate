import { useEffect, useState } from 'react';
import { Download, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  adminGetAllActivityLogs,
  adminGetAllQuizzes,
  adminGetAllStudyTasks,
  adminGetAllUsers,
} from '../services/firestoreService';
import { FIREBASE_CONFIG_META, getFriendlyFirestoreError } from '../firebase/config';
import { downloadCsv, formatDate, formatDateTime } from '../utils/format';
import { useToast } from '../components/common/Toast';
import type { ActivityLog, QuizAttempt, StudyTask, UserProfile } from '../types';

export function ReportsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const [u, q, t, a] = await Promise.all([
          adminGetAllUsers(250),
          adminGetAllQuizzes(300),
          adminGetAllStudyTasks(300),
          adminGetAllActivityLogs(200),
        ]);
        if (cancelled) return;
        setUsers(u);
        setQuizzes(q);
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

  const exportUsers = () => {
    downloadCsv(
      `studymate-users-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['UID', 'Full Name', 'Email', 'College', 'Course', 'Semester', 'Role', 'Status', 'Created'],
      users.map((u) => [
        u.uid,
        u.fullName,
        u.email,
        u.college,
        u.course,
        u.semester,
        u.role,
        u.accountStatus,
        formatDate(u.createdAt),
      ])
    );
    showToast('Users CSV exported.', 'success');
  };

  const exportQuizzes = () => {
    downloadCsv(
      `studymate-quizzes-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Quiz ID', 'User ID', 'Topic', 'Subject', 'Difficulty', 'Score', 'Total', 'Percentage', 'Date'],
      quizzes.map((q) => [
        q.quizId,
        q.userId,
        q.topic,
        q.subject,
        q.difficulty,
        q.score,
        q.totalQuestions,
        q.percentage,
        formatDate(q.createdAt),
      ])
    );
    showToast('Quizzes CSV exported.', 'success');
  };

  const exportActivity = () => {
    downloadCsv(
      `studymate-activity-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Activity ID', 'User ID', 'User Name', 'Type', 'Description', 'Timestamp'],
      activities.map((a) => [
        a.activityId,
        a.userId,
        a.userName,
        a.activityType,
        a.description,
        formatDateTime(a.timestamp),
      ])
    );
    showToast('Activity log CSV exported.', 'success');
  };

  const exportTasks = () => {
    downloadCsv(
      `studymate-study-tasks-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Task ID', 'User ID', 'Title', 'Subject', 'Due Date', 'Priority', 'Minutes', 'Completed'],
      tasks.map((t) => [
        t.taskId,
        t.userId,
        t.title,
        t.subject,
        t.dueDate,
        t.priority,
        t.durationMinutes,
        t.completed ? 'Yes' : 'No',
      ])
    );
    showToast('Study tasks CSV exported.', 'success');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        Preparing downloadable reports…
      </div>
    );
  }

  const reportCards = [
    {
      title: 'Registered Users Directory',
      count: `${users.length} records`,
      desc: 'Full academic cohort roster excluding passwords or authentication secrets.',
      onDownload: exportUsers,
    },
    {
      title: 'Quiz Attempts & Scores',
      count: `${quizzes.length} records`,
      desc: 'Topic, subject, difficulty, score breakdown, and completion dates.',
      onDownload: exportQuizzes,
    },
    {
      title: 'Platform Activity Audit Log',
      count: `${activities.length} records`,
      desc: 'Chronological record of student and admin actions.',
      onDownload: exportActivity,
    },
    {
      title: 'Study Planner Goals',
      count: `${tasks.length} records`,
      desc: 'Scheduled subjects, priorities, time budgets, and completion status.',
      onDownload: exportTasks,
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Reports & Exports
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate sanitized CSV exports directly from live Cloud Firestore data.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {reportCards.map((card) => (
          <div key={card.title} className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-base font-semibold text-slate-900">{card.title}</h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">{card.count}</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600">{card.desc}</p>
            </div>
            <div>
              <button
                type="button"
                onClick={card.onDownload}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Admin Access Note */}
      <div className="rounded-xl border border-slate-200 bg-slate-900 text-slate-100 p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-indigo-300" />
          <h2 className="font-display text-base font-semibold text-white">
            Admin Role Initialization & Security
          </h2>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
          Administrative privileges are never granted from the registration form. In project{' '}
          <span className="font-mono text-xs text-white">{FIREBASE_CONFIG_META.projectId}</span>,
          admins are verified in <span className="font-mono text-xs text-white">firestore.rules</span>{' '}
          via the verified project owner account or a document created inside the protected{' '}
          <span className="font-mono text-xs text-white">/admins/&#123;uid&#125;</span> collection
          through the Firebase Console or a trusted Firebase Admin SDK script.
        </p>
      </div>
    </div>
  );
}
