import { auth } from '../firebase/config';
import type { QuizDifficulty, QuizQuestionItem, SummaryMode } from '../types';

async function getAuthHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to use AI study tools.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function postAI<T>(endpoint: string, body: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new Error('Received an unexpected response from the AI service.');
  }
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'AI request failed.');
  }
  return data as T;
}

export async function askStudyAssistant(payload: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  course?: string;
  semester?: string;
}): Promise<string> {
  const data = await postAI<{ reply: string }>('/api/ai/chat', payload);
  return data.reply;
}

export async function summarizeNotes(payload: {
  text: string;
  mode: SummaryMode;
  title?: string;
}): Promise<string> {
  const data = await postAI<{ summary: string }>('/api/ai/summarize', payload);
  return data.summary;
}

export async function generateQuizQuestions(payload: {
  topic: string;
  subject: string;
  difficulty: QuizDifficulty;
  numQuestions: number;
}): Promise<QuizQuestionItem[]> {
  const data = await postAI<{ questions: QuizQuestionItem[] }>('/api/ai/quiz', payload);
  return data.questions;
}

export async function generateFlashcards(payload: {
  source: string;
  subject?: string;
  numCards: number;
}): Promise<{
  deckTitle: string;
  cards: Array<{ id: string; question: string; answer: string; learned: boolean }>;
}> {
  return postAI('/api/ai/flashcards', payload);
}
