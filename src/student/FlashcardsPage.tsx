import { useEffect, useState, type FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Loader2,
  RotateCw,
  Trash2,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { useAuth } from '../authentication/AuthContext';
import { generateFlashcards } from '../services/aiService';
import {
  deleteFlashcardDeck,
  getUserFlashcards,
  saveFlashcardDeck,
  updateFlashcardDeck,
} from '../services/firestoreService';
import { getFriendlyFirestoreError } from '../firebase/config';
import { SUBJECTS, formatDate } from '../utils/format';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useToast } from '../components/common/Toast';
import type { FlashcardDeck } from '../types';

export function FlashcardsPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [source, setSource] = useState('');
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [numCards, setNumCards] = useState(8);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(true);
  const [activeDeck, setActiveDeck] = useState<FlashcardDeck | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [updatingLearned, setUpdatingLearned] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FlashcardDeck | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      setLoadingDecks(true);
      try {
        const rows = await getUserFlashcards(user!.uid, 50);
        if (!cancelled) {
          setDecks(rows);
          if (rows.length > 0) setActiveDeck(rows[0]);
        }
      } catch (err) {
        if (!cancelled) showToast(getFriendlyFirestoreError(err), 'error');
      } finally {
        if (!cancelled) setLoadingDecks(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, showToast]);

  async function handleGenerate(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError('');
    if (source.trim().length < 3) {
      setError('Please enter a topic or paste study notes to create flashcards.');
      return;
    }
    setGenerating(true);
    try {
      const result = await generateFlashcards({
        source: source.trim(),
        subject,
        numCards,
      });
      const saved = await saveFlashcardDeck({
        userId: user.uid,
        userName: profile?.fullName || user.displayName || 'Student',
        topic: result.deckTitle,
        subject,
        cards: result.cards,
      });
      setDecks((prev) => [saved, ...prev]);
      setActiveDeck(saved);
      setCardIdx(0);
      setFlipped(false);
      setSource('');
      showToast(`Created deck with ${saved.cards.length} flashcards.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate flashcards.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggleLearned() {
    if (!activeDeck) return;
    const card = activeDeck.cards[cardIdx];
    if (!card) return;
    setUpdatingLearned(true);
    const updatedCards = activeDeck.cards.map((c, idx) =>
      idx === cardIdx ? { ...c, learned: !c.learned } : c
    );
    const updatedDeck: FlashcardDeck = {
      ...activeDeck,
      cards: updatedCards,
      learnedCount: updatedCards.filter((c) => c.learned).length,
    };
    try {
      await updateFlashcardDeck(activeDeck.flashcardId, updatedCards);
      setActiveDeck(updatedDeck);
      setDecks((prev) =>
        prev.map((d) => (d.flashcardId === updatedDeck.flashcardId ? updatedDeck : d))
      );
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setUpdatingLearned(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteFlashcardDeck(deleteTarget.flashcardId);
      const next = decks.filter((d) => d.flashcardId !== deleteTarget.flashcardId);
      setDecks(next);
      if (activeDeck?.flashcardId === deleteTarget.flashcardId) {
        setActiveDeck(next[0] || null);
        setCardIdx(0);
        setFlipped(false);
      }
      setDeleteTarget(null);
      showToast('Flashcard deck deleted.', 'success');
    } catch (err) {
      showToast(getFriendlyFirestoreError(err), 'error');
    } finally {
      setDeleting(false);
    }
  }

  const currentCard = activeDeck?.cards[cardIdx];
  const masteryPct =
    activeDeck && activeDeck.cards.length > 0
      ? Math.round((activeDeck.learnedCount / activeDeck.cards.length) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Smart Flashcards
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate active-recall decks from topics or notes, flip to check answers, and mark mastered cards.
        </p>
      </div>

      {/* Generator */}
      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-slate-900">Create New Deck</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label htmlFor="fc-source" className="block text-xs font-medium text-slate-600 mb-1">
              Topic or pasted notes
            </label>
            <textarea
              id="fc-source"
              rows={2}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="e.g., Database Normalization (1NF, 2NF, 3NF, BCNF) or paste lecture bullets…"
              maxLength={30000}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100 resize-y"
              required
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="fc-subject" className="block text-xs font-medium text-slate-600 mb-1">
              Subject
            </label>
            <select
              id="fc-subject"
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
          <div className="md:col-span-3">
            <label htmlFor="fc-count" className="block text-xs font-medium text-slate-600 mb-1">
              Cards: <span className="tabular-nums font-semibold">{numCards}</span>
            </label>
            <select
              id="fc-count"
              value={numCards}
              onChange={(e) => setNumCards(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {[5, 8, 10, 12, 15].map((n) => (
                <option key={n} value={n}>
                  {n} flashcards
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={generating}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
        >
          {generating && <Loader2 className="h-4 w-4 animate-spin" />}
          {generating ? 'Generating Deck…' : 'Generate & Save Flashcards'}
        </button>
      </form>

      {/* Main Split: Active Viewer + Decks List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Viewer */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
          {loadingDecks ? (
            <div className="flex items-center justify-center py-24 gap-2 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              Loading decks…
            </div>
          ) : !activeDeck || !currentCard ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Layers className="h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">No flashcard deck selected</p>
              <p className="mt-1 text-xs text-slate-500">
                Generate a deck above to start flipping and mastering concepts.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {activeDeck.topic}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {activeDeck.subject} · {activeDeck.learnedCount}/{activeDeck.cards.length} mastered ({masteryPct}%)
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Card {cardIdx + 1} / {activeDeck.cards.length}
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${masteryPct}%` }}
                />
              </div>

              {/* Flip Card */}
              <div
                onClick={() => setFlipped((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    setFlipped((prev) => !prev);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label="Flip flashcard"
                className="perspective-1200 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
              >
                <div
                  className={`relative h-64 sm:h-72 w-full preserve-3d transition-transform duration-500 ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-7">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Question</span>
                      <span>{currentCard.learned ? 'Mastered' : 'Click to flip'}</span>
                    </div>
                    <p className="font-display text-lg sm:text-xl font-semibold text-slate-900 text-center leading-snug">
                      {currentCard.question}
                    </p>
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <RotateCw className="h-3.5 w-3.5" />
                        Tap to reveal answer
                      </span>
                    </div>
                  </div>

                  {/* Back */}
                  <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-xl border border-indigo-200 bg-slate-900 text-white p-7">
                    <div className="flex items-center justify-between text-xs text-indigo-200">
                      <span>Answer</span>
                      <span>{currentCard.learned ? 'Mastered' : 'Click to return'}</span>
                    </div>
                    <p className="text-sm sm:text-base leading-relaxed text-center text-slate-100">
                      {currentCard.answer}
                    </p>
                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                        <RotateCw className="h-3.5 w-3.5" />
                        Tap to view question
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={cardIdx === 0}
                    onClick={() => {
                      setCardIdx((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={cardIdx === activeDeck.cards.length - 1}
                    onClick={() => {
                      setCardIdx((i) => Math.min(activeDeck.cards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={updatingLearned}
                  onClick={() => void handleToggleLearned()}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${
                    currentCard.learned
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Check className="h-4 w-4" />
                  {currentCard.learned ? 'Marked as Learned' : 'Mark as Learned'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Saved Decks Sidebar */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
            Saved Decks ({decks.length})
          </h2>
          {decks.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No decks saved yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {decks.map((deck) => {
                const selected = activeDeck?.flashcardId === deck.flashcardId;
                return (
                  <li
                    key={deck.flashcardId}
                    className={`flex items-start justify-between gap-2 py-3 px-2 -mx-2 rounded-lg transition-colors ${
                      selected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDeck(deck);
                        setCardIdx(0);
                        setFlipped(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="text-sm font-semibold text-slate-900 truncate">{deck.topic}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {deck.learnedCount}/{deck.cards.length} learned · {formatDate(deck.createdAt)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(deck)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                      aria-label={`Delete deck ${deck.topic}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete flashcard deck?"
        description={`Remove "${deleteTarget?.topic || ''}" and all its flashcards permanently?`}
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
