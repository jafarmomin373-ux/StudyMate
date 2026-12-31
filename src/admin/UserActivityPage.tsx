import { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, AlertCircle } from 'lucide-react';
import { adminGetAllActivityLogs } from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { formatDateTime } from '../utils/format';
import type { ActivityLog } from '../types';

const TYPES = ['all', 'login', 'quiz', 'summary', 'flashcards', 'planner', 'assistant', 'profile', 'content'];

export function UserActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const rows = await adminGetAllActivityLogs(200);
        if (!cancelled) setLogs(rows);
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

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (typeFilter !== 'all' && log.activityType !== typeFilter) return false;
      if (term) {
        const hay = `${log.userName} ${log.description} ${log.activityType}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [logs, search, typeFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          User Activity
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Audit learning actions recorded across Student and Admin portals.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by student name or action…"
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 capitalize focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          aria-label="Filter by activity type"
        >
          {TYPES.map((t) => (
            <option key={t} value={t} className="capitalize">
              {t === 'all' ? 'All Activity Types' : t}
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Loading activity logs…
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">No matching activity events found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-5 py-3.5 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((log) => (
                  <tr key={log.activityId} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {log.userName || 'User'}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-slate-600 whitespace-nowrap">
                      {log.activityType}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{log.description}</td>
                    <td className="px-5 py-3 text-right text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTime(log.timestamp)}
                    </td>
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
