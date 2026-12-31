import { useEffect, useState, type ChangeEvent } from 'react';
import { Upload, Loader2, Save, Trash2, FileText, AlertCircle, Copy, Check } from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import { summarizeNotes } from '../services/aiService';
import { deleteSummary, getUserSummaries, saveSummary } from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { MarkdownBlock } from '../components/common/MarkdownBlock';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import type { SummaryMode, SummaryRecord } from '../types';
import { formatDate } from '../utils/format';

const MODES: Array<{ value: SummaryMode; label: string; desc: string }> = [
  { value: 'short', label: 'Short Summary', desc: 'Crisp overview + 3 key takeaways' },
  { value: 'detailed', label: 'Detailed Summary', desc: 'Full structured Markdown breakdown' },
  { value: 'keypoints', label: 'Key Points', desc: 'Definitions, facts & formulas list' },
  { value: 'exam', label: 'Exam Notes', desc: 'High-yield review + likely Q&A' },
];

export function NotesSummarizerPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [mode, setMode] = useState<SummaryMode>('exam');
  const [generated, setGenerated] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const [savedList, setSavedList] = useState<SummaryRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<SummaryRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoadingSaved(true);
      try {
        const list = await getUserSummaries(user!.uid, 50);
        if (!cancelled) setSavedList(list);
      } catch (err) {
        if (!cancelled) showToast(getFriendlyFirestoreError(err), 'error');
      } finally {
        if (!cancelled) setLoadingSaved(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, showToast]);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setError('Please upload a text document smaller than 1 MB.');
      return;
    }
    try {
      const content = await file.text();
      setSourceText(content.slice(0, 40000));
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setError('');
      showToast(`Loaded "${file.name}"`, 'info');
    } catch {
      setError('Could not read the uploaded file. Please try a .txt or .md file.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleGenerate() {
    setError('');
    if (sourceText.trim().length < 20) {
      setError('Please paste or upload at least 20 characters of study material.');
      return;
    }
    setGenerating(true);
    try {
      const result = await summarizeNotes({
        text: sourceText.trim(),
        mode,
        title: title.trim() || undefined,
      });
      setGenerated(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summarization failed.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!user || !generated.trim()) return;
    setSaving(true);
    try {
      const saved = await saveSummary({
        userId: user.uid,
        userName: profile?.fullName || user.displayName || 'Student',
        title: title.trim() || `Study Summary (${mode})`,
        mode,
        originalText: sourceText.trim(),
        generatedSummary: generated.trim(),
      });
      setSavedList((prev) => [saved, ...prev]);
      showToast('Summary saved to your account.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSummary(deleteTarget.summaryId);
      setSavedList((prev) => prev.filter((item) => item.summaryId !== deleteTarget.summaryId));
      setDeleteTarget(null);
      showToast('Summary deleted.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleCopy() {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Unable to copy text to clipboard.', 'error');
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Notes Summarizer
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Paste lecture text or upload `.txt`, `.md`, or `.csv` notes to generate structured summaries and exam sheets.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input panel */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="summary-title" className="text-sm font-semibold text-slate-900">
              Source Notes
            </label>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors">
              <Upload className="h-3.5 w-3.5" />
              Upload Document
              <input
                type="file"
                accept=".txt,.md,.csv,.json,text/plain,text/markdown"
                onChange={(e) => void handleFileUpload(e)}
                className="sr-only"
              />
            </label>
          </div>

          <input
            id="summary-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g., Operating Systems — Process Synchronization)"
            maxLength={160}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />

          <textarea
            rows={10}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste lecture notes, textbook excerpts, or article text here…"
            maxLength={40000}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100 resize-y"
          />

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">{sourceText.length.toLocaleString()} / 40,000 chars</span>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700 mb-2">Summary Format</p>
            <div className="grid grid-cols-2 gap-2">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMode(m.value)}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    mode === m.value
                      ? 'border-indigo-600 bg-indigo-50/70 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-xs font-semibold">{m.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
          >
            {generating && <Loader2 className="h-4 w-4 animate-spin" />}
            {generating ? 'Generating Summary…' : 'Generate Summary'}
          </button>
        </div>

        {/* Output panel */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <h2 className="font-display text-base font-semibold text-slate-900">Generated Notes</h2>
            {generated && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto pt-4 max-h-[520px]">
            {generating ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-sm text-slate-500">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                Structuring your revision notes…
              </div>
            ) : generated ? (
              <MarkdownBlock content={generated} />
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <FileText className="h-8 w-8 text-slate-300" />
                <p className="mt-3 text-sm text-slate-500">
                  Your summarized notes will appear here ready to save to your account.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Saved Summaries */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Saved Summaries ({savedList.length})
        </h2>
        {loadingSaved ? (
          <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Loading saved summaries…
          </div>
        ) : savedList.length === 0 ? (
          <p className="py-8 text-sm text-slate-500">
            No summaries saved yet. Generate a summary above and click Save to keep it here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedList.map((item) => (
              <div key={item.summaryId} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setTitle(item.title);
                      setMode(item.mode);
                      setSourceText(item.originalText);
                      setGenerated(item.generatedSummary);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-left text-sm font-semibold text-slate-900 hover:text-indigo-700 transition-colors"
                  >
                    {item.title}
                  </button>
                  <p className="mt-0.5 text-xs text-slate-500 capitalize">
                    {item.mode} · Saved {formatDate(item.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setTitle(item.title);
                      setMode(item.mode);
                      setSourceText(item.originalText);
                      setGenerated(item.generatedSummary);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete saved summary?"
        description={`"${deleteTarget?.title || ''}" will be permanently removed from your account.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
