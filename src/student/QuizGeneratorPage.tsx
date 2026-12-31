import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, CheckCircle2, XCircle, RotateCcw, AlertCircle, Trash2 } from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import { generateQuizQuestions } from '../services/aiService';
import { deleteQuizAttempt, getUserQuizzes, saveQuizAttempt } from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { SUBJECTS, formatDate } from '../utils/format';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import type { QuizAttempt, QuizDifficulty, QuizQuestionItem } from '../types';

export function QuizGeneratorPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [numQuestions, setNumQuestions] = useState(5);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Active quiz state
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [lastScore, setLastScore] = useState<{ score: number; total: number; pct: number } | null>(null);

  // History
  const [history, setHistory] = useState<QuizAttempt[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<QuizAttempt | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoadingHistory(true);
      try {
        const rows = await getUserQuizzes(user!.uid, 40);
        if (!cancelled) setHistory(rows);
      } catch (err) {
        if (!cancelled) showToast(getFriendlyFirestoreError(err), 'error');
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, showToast]);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (topic.trim().length < 2) {
      setError('Please enter a specific topic (e.g., Binary Trees, Normalization, Virtual Memory).');
      return;
    }
    setGenerating(true);
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
    setLastScore(null);
    try {
      const qs = await generateQuizQuestions({
        topic: topic.trim(),
        subject,
        difficulty,
        numQuestions,
      });
      setQuestions(qs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmitQuiz() {
    if (!user || questions.length === 0) return;
    if (Object.keys(answers).length < questions.length) {
      setError('Please answer all questions before submitting.');
      return;
    }
    setError('');
    let score = 0;
    const graded: QuizQuestionItem[] = questions.map((q, idx) => {
      const selected = answers[idx];
      if (selected === q.correctIndex) score += 1;
      return { ...q, selectedIndex: selected };
    });

    const pct = Math.round((score / questions.length) * 100);
    setQuestions(graded);
    setSubmitted(true);
    setLastScore({ score, total: questions.length, pct });

    setSavingResult(true);
    try {
      const saved = await saveQuizAttempt({
        userId: user.uid,
        userName: profile?.fullName || user.displayName || 'Student',
        topic: topic.trim(),
        subject,
        difficulty,
        questions: graded,
        score,
        totalQuestions: questions.length,
      });
      setHistory((prev) => [saved, ...prev]);
      showToast(`Quiz saved: ${score}/${questions.length} (${pct}%)`, 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingResult(false);
    }
  }

  function resetQuiz() {
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);
    setLastScore(null);
    setError('');
  }

  async function handleDeleteHistory() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteQuizAttempt(deleteTarget.quizId);
      setHistory((prev) => prev.filter((q) => q.quizId !== deleteTarget.quizId));
      setDeleteTarget(null);
      showToast('Quiz record deleted.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          AI Quiz Generator
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate custom multiple-choice quizzes, review detailed explanations, and save every score to your account.
        </p>
      </div>

      {/* Configurator */}
      {questions.length === 0 && (
        <form
          onSubmit={(e) => void handleGenerate(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quiz-topic" className="block text-sm font-medium text-slate-700 mb-1.5">
                Topic
              </label>
              <input
                id="quiz-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Dijkstra's Algorithm, SQL Joins, CPU Scheduling"
                maxLength={160}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                required
              />
            </div>

            <div>
              <label htmlFor="quiz-subject" className="block text-sm font-medium text-slate-700 mb-1.5">
                Subject
              </label>
              <select
                id="quiz-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-slate-700 mb-1.5">Difficulty</p>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['easy', 'medium', 'hard'] as QuizDifficulty[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setDifficulty(level)}
                    className={`flex-1 rounded-md py-2 text-xs font-medium capitalize transition-colors ${
                      difficulty === level
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="quiz-count" className="block text-sm font-medium text-slate-700 mb-1.5">
                Number of Questions: <span className="tabular-nums font-semibold">{numQuestions}</span>
              </label>
              <input
                id="quiz-count"
                type="range"
                min={3}
                max={15}
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
                className="w-full accent-indigo-600 mt-2"
              />
              <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
                <span>3</span>
                <span>10</span>
                <span>15</span>
              </div>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
          >
            {generating && <Loader2 className="h-4 w-4 animate-spin" />}
            {generating ? 'Generating Questions…' : 'Generate Quiz'}
          </button>
        </form>
      )}

      {/* Active Quiz View */}
      {questions.length > 0 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">{topic}</h2>
              <p className="text-xs text-slate-500 capitalize">
                {subject} · {difficulty} · {questions.length} questions
              </p>
            </div>
            <button
              type="button"
              onClick={resetQuiz}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Quiz
            </button>
          </div>

          {submitted && lastScore && (
            <div className="rounded-xl border border-slate-200 bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-indigo-200">Quiz Complete</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums">
                  {lastScore.score} / {lastScore.total}{' '}
                  <span className="text-lg font-medium text-slate-300">({lastScore.pct}%)</span>
                </p>
              </div>
              <p className="text-sm text-slate-300 max-w-sm">
                {savingResult
                  ? 'Saving attempt to Firestore…'
                  : 'Your score and full answer breakdown have been saved to My Progress.'}
              </p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            {questions.map((q, idx) => {
              const selected = answers[idx];
              const isCorrect = submitted && selected === q.correctIndex;
              return (
                <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm sm:text-base font-medium text-slate-900 leading-snug">
                      <span className="text-slate-400 mr-2 tabular-nums">{idx + 1}.</span>
                      {q.question}
                    </h3>
                    {submitted &&
                      (isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-rose-600 shrink-0" />
                      ))}
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = selected === optIdx;
                      const isAnswer = optIdx === q.correctIndex;

                      let cls = 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
                      if (!submitted && isPicked) {
                        cls = 'border-indigo-600 bg-indigo-50 text-indigo-900 font-medium';
                      } else if (submitted && isAnswer) {
                        cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium';
                      } else if (submitted && isPicked && !isAnswer) {
                        cls = 'border-rose-400 bg-rose-50 text-rose-900';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [idx]: optIdx }))}
                          className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors disabled:cursor-default ${cls}`}
                        >
                          <span className="font-mono text-xs text-slate-400 mt-0.5 shrink-0">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {submitted && (
                    <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">Explanation: </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!submitted && (
            <div className="flex items-center justify-between gap-4 pt-2">
              <p className="text-xs text-slate-500 tabular-nums">
                {Object.keys(answers).length} of {questions.length} answered
              </p>
              <button
                type="button"
                disabled={savingResult}
                onClick={() => void handleSubmitQuiz()}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
              >
                Submit Quiz
              </button>
            </div>
          )}
        </div>
      )}

      {/* Past Quiz Attempts */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Recent Quiz History ({history.length})
        </h2>
        {loadingHistory ? (
          <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Loading quiz history…
          </div>
        ) : history.length === 0 ? (
          <p className="py-8 text-sm text-slate-500">
            No quizzes attempted yet. Generate your first quiz above to start tracking scores.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th className="pb-3 pr-4">Topic</th>
                  <th className="pb-3 pr-4">Subject</th>
                  <th className="pb-3 pr-4">Difficulty</th>
                  <th className="pb-3 pr-4 text-right">Score</th>
                  <th className="pb-3 pr-4">Date</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((item) => (
                  <tr key={item.quizId} className="hover:bg-slate-50/60">
                    <td className="py-3 pr-4 font-medium text-slate-900">{item.topic}</td>
                    <td className="py-3 pr-4 text-slate-600">{item.subject}</td>
                    <td className="py-3 pr-4 text-slate-600 capitalize">{item.difficulty}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      {item.score}/{item.totalQuestions} ({item.percentage}%)
                    </td>
                    <td className="py-3 pr-4 text-slate-500 text-xs whitespace-nowrap">
                      {formatDate(item.createdAt)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete quiz ${item.topic}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete quiz attempt?"
        description={`Remove the saved attempt for "${deleteTarget?.topic || ''}" from your history?`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void handleDeleteHistory()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
