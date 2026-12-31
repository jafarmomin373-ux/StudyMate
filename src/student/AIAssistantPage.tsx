import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Loader2, Trash2, BookOpen, AlertCircle } from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import { askStudyAssistant } from '../services/aiService';
import {
  clearUserChatMessages,
  getUserChatMessages,
  logActivity,
  saveChatMessage,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { MarkdownBlock } from '../components/common/MarkdownBlock';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import type { ChatMessageRecord } from '../types';

const SUGGESTED_PROMPTS = [
  'Explain dynamic programming in simple terms with an example',
  'Give me step-by-step notes on ACID properties in DBMS',
  'Compare TCP and UDP for exam revision',
  'Help me write and trace binary search in Python',
];

export function AIAssistantPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const sessionIdRef = useRef(`session_${Date.now()}`);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoadingHistory(true);
      try {
        const rows = await getUserChatMessages(user!.uid, 80);
        if (!cancelled) setMessages(rows);
      } catch (err) {
        if (!cancelled) setError(getFriendlyFirestoreError(err));
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleSend(textToSend?: string) {
    const message = (textToSend ?? input).trim();
    if (!message || !user || sending) return;

    setError('');
    setInput('');
    setSending(true);

    const historyPayload = messages.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const savedUser = await saveChatMessage({
        userId: user.uid,
        sessionId: sessionIdRef.current,
        role: 'user',
        content: message,
      });
      setMessages((prev) => [...prev, savedUser]);

      const reply = await askStudyAssistant({
        message,
        history: historyPayload,
        course: profile?.course,
        semester: profile?.semester,
      });

      const savedAssistant = await saveChatMessage({
        userId: user.uid,
        sessionId: sessionIdRef.current,
        role: 'assistant',
        content: reply,
      });
      setMessages((prev) => [...prev, savedAssistant]);
      void logActivity(
        user.uid,
        profile?.fullName || user.displayName || 'Student',
        'assistant',
        `Asked AI Tutor: ${message.slice(0, 75)}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to get a response right now.');
    } finally {
      setSending(false);
    }
  }

  async function handleClear() {
    if (!user) return;
    setClearing(true);
    try {
      await clearUserChatMessages(user.uid);
      setMessages([]);
      setConfirmClear(false);
      showToast('Chat history cleared.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setClearing(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void handleSend();
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[540px] rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-900">AI Study Assistant</h1>
          <p className="text-xs text-slate-500">
            Ask conceptual questions, request examples, debug code, or generate step-by-step study notes.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Chat
          </button>
        )}
      </div>

      {/* Message area */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5 bg-slate-50/50">
        {loadingHistory ? (
          <div className="flex items-center justify-center h-full text-sm text-slate-500 gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            Loading your conversation history…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full max-w-xl mx-auto text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
              What are you studying today?
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Start a conversation below. Your questions and explanations are saved privately to your account.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void handleSend(prompt)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.messageId}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-800'
                }`}
              >
                <p
                  className={`text-[11px] font-medium mb-1 ${
                    msg.role === 'user' ? 'text-indigo-100' : 'text-slate-400'
                  }`}
                >
                  {msg.role === 'user' ? 'You' : 'StudyMate AI'}
                </p>
                <MarkdownBlock content={msg.content} invert={msg.role === 'user'} />
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center gap-2.5 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Preparing explanation…
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {error && (
        <div className="mx-5 my-2 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <form onSubmit={onSubmit} className="border-t border-slate-200 bg-white p-4">
        <div className="flex items-end gap-2.5">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Ask a question, paste code, or request revision notes…"
            maxLength={6000}
            className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex h-[46px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmClear}
        title="Clear conversation history?"
        description="This permanently removes all saved AI Study Assistant messages from your account."
        confirmLabel="Clear History"
        destructive
        loading={clearing}
        onConfirm={() => void handleClear()}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
