import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Plus, Trash2, Edit3, ExternalLink, AlertCircle } from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import {
  createAnnouncement,
  deleteAnnouncement,
  getAllAnnouncementsAdmin,
  updateAnnouncement,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { formatDate } from '../utils/format';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import type { AnnouncementCategory, AnnouncementRecord } from '../types';

export function ContentManagementPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<AnnouncementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('announcement');
  const [resourceUrl, setResourceUrl] = useState('');
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AnnouncementRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const rows = await getAllAnnouncementsAdmin(100);
        if (!cancelled) setItems(rows);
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

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setMessage('');
    setCategory('announcement');
    setResourceUrl('');
    setPublished(true);
  }

  function startEdit(item: AnnouncementRecord) {
    setEditingId(item.announcementId);
    setTitle(item.title);
    setMessage(item.message);
    setCategory(item.category);
    setResourceUrl(item.resourceUrl || '');
    setPublished(item.published);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim() || !message.trim()) return;
    if (resourceUrl.trim() && !resourceUrl.trim().startsWith('https://')) {
      setError('Resource URL must start with https://');
      return;
    }
    setError('');
    setSaving(true);
    const authorName = profile?.fullName || user.displayName || 'Administrator';
    try {
      if (editingId) {
        await updateAnnouncement(editingId, {
          title,
          message,
          category,
          resourceUrl,
          published,
          authorName,
        });
        setItems((prev) =>
          prev.map((item) =>
            item.announcementId === editingId
              ? { ...item, title: title.trim(), message: message.trim(), category, resourceUrl: resourceUrl.trim(), published }
              : item
          )
        );
        showToast('Content updated.', 'success');
      } else {
        const created = await createAnnouncement({
          title,
          message,
          category,
          resourceUrl,
          published,
          authorUid: user.uid,
          authorName,
        });
        setItems((prev) => [created, ...prev]);
        showToast(published ? 'Published to student dashboards.' : 'Saved as draft.', 'success');
      }
      resetForm();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteAnnouncement(deleteTarget.announcementId);
      setItems((prev) => prev.filter((i) => i.announcementId !== deleteTarget.announcementId));
      setDeleteTarget(null);
      showToast('Content item deleted.', 'success');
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
          Content Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Publish announcements, study resources, educational materials, and notifications directly to student dashboards.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {editingId ? 'Edit Content Item' : 'Publish New Content'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8">
            <label htmlFor="cms-title" className="block text-xs font-medium text-slate-600 mb-1">
              Title
            </label>
            <input
              id="cms-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Midterm Revision Guide — DBMS & Operating Systems"
              maxLength={200}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>
          <div className="md:col-span-4">
            <label htmlFor="cms-category" className="block text-xs font-medium text-slate-600 mb-1">
              Category
            </label>
            <select
              id="cms-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              <option value="announcement">Announcement</option>
              <option value="resource">Study Resource</option>
              <option value="material">Educational Material</option>
              <option value="notification">Important Notification</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="cms-message" className="block text-xs font-medium text-slate-600 mb-1">
            Message / Description
          </label>
          <textarea
            id="cms-message"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={4000}
            placeholder="Write the announcement details or study resource overview…"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-8">
            <label htmlFor="cms-url" className="block text-xs font-medium text-slate-600 mb-1">
              Resource URL (optional, https:// only)
            </label>
            <input
              id="cms-url"
              type="url"
              value={resourceUrl}
              onChange={(e) => setResourceUrl(e.target.value)}
              placeholder="https://example.edu/notes/dbms-guide.pdf"
              maxLength={500}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <label className="md:col-span-4 inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer md:mt-5">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Publish to student dashboards
          </label>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {editingId ? 'Save Changes' : published ? 'Publish Item' : 'Save Draft'}
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
          Managed Content ({items.length})
        </h2>
        {loading ? (
          <div className="flex items-center gap-2 py-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Loading content items…
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            No announcements or resources published yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => (
              <div key={item.announcementId} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                    <span className="text-xs text-slate-400 capitalize">· {item.category}</span>
                    <span
                      className={`text-xs font-medium ${
                        item.published ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      · {item.published ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{item.message}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-400">
                    <span>{item.authorName} · {formatDate(item.createdAt)}</span>
                    {item.resourceUrl && (
                      <a
                        href={item.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800"
                      >
                        Resource link
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    aria-label={`Edit ${item.title}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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
        title="Delete content item?"
        description={`"${deleteTarget?.title || ''}" will be removed from all dashboards immediately.`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
