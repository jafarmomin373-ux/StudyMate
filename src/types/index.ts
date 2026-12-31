import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'disabled';
export type SummaryMode = 'short' | 'detailed' | 'keypoints' | 'exam';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type TaskPriority = 'low' | 'medium' | 'high';
export type ActivityType =
  | 'login'
  | 'quiz'
  | 'summary'
  | 'flashcards'
  | 'planner'
  | 'assistant'
  | 'profile'
  | 'content';
export type AnnouncementCategory = 'announcement' | 'resource' | 'notification' | 'material';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  college: string;
  course: string;
  semester: string;
  role: UserRole;
  accountStatus: AccountStatus;
  bio?: string;
  dailyGoalMinutes?: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
  selectedIndex?: number;
  explanation: string;
}

export interface QuizAttempt {
  quizId: string;
  userId: string;
  topic: string;
  subject: string;
  difficulty: QuizDifficulty;
  questions: QuizQuestionItem[];
  score: number;
  totalQuestions: number;
  percentage: number;
  createdAt?: Timestamp | null;
}

export interface SummaryRecord {
  summaryId: string;
  userId: string;
  title: string;
  mode: SummaryMode;
  originalText: string;
  generatedSummary: string;
  createdAt?: Timestamp | null;
}

export interface FlashcardItem {
  id: string;
  question: string;
  answer: string;
  learned: boolean;
}

export interface FlashcardDeck {
  flashcardId: string;
  userId: string;
  topic: string;
  subject: string;
  cards: FlashcardItem[];
  learnedCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StudyTask {
  taskId: string;
  userId: string;
  title: string;
  subject: string;
  notes?: string;
  dueDate: string; // YYYY-MM-DD
  priority: TaskPriority;
  durationMinutes: number;
  completed: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ChatMessageRecord {
  messageId: string;
  userId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt?: Timestamp | null;
}

export interface ActivityLog {
  activityId: string;
  userId: string;
  userName: string;
  activityType: ActivityType;
  description: string;
  timestamp?: Timestamp | null;
}

export interface AnnouncementRecord {
  announcementId: string;
  title: string;
  message: string;
  category: AnnouncementCategory;
  resourceUrl?: string;
  published: boolean;
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}
