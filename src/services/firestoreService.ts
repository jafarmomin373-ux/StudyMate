import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import type {
  ActivityLog,
  ActivityType,
  AnnouncementCategory,
  AnnouncementRecord,
  ChatMessageRecord,
  FlashcardDeck,
  FlashcardItem,
  QuizAttempt,
  QuizDifficulty,
  QuizQuestionItem,
  StudyTask,
  SummaryMode,
  SummaryRecord,
  TaskPriority,
  UserProfile,
} from '../types';

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function safeUrl(url?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) return trimmed.slice(0, 500);
  return '';
}

// ------------------------------------------------------------------
// Admin registry check
// ------------------------------------------------------------------
export async function checkAdminDocExists(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------
// User Profiles
// ------------------------------------------------------------------
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(input: {
  uid: string;
  fullName: string;
  email: string;
  college: string;
  course: string;
  semester: string;
  role: 'user' | 'admin';
}): Promise<UserProfile> {
  const path = `users/${input.uid}`;
  const payload = {
    uid: input.uid,
    fullName: input.fullName.trim().slice(0, 120) || 'Student',
    email: input.email.trim().slice(0, 254),
    college: input.college.trim().slice(0, 160),
    course: input.course.trim().slice(0, 120),
    semester: input.semester.trim().slice(0, 40),
    role: input.role,
    accountStatus: 'active' as const,
    bio: '',
    dailyGoalMinutes: 90,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', input.uid), payload);
    const snap = await getDoc(doc(db, 'users', input.uid));
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: {
    fullName: string;
    college: string;
    course: string;
    semester: string;
    bio?: string;
    dailyGoalMinutes?: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: updates.fullName.trim().slice(0, 120),
      college: updates.college.trim().slice(0, 160),
      course: updates.course.trim().slice(0, 120),
      semester: updates.semester.trim().slice(0, 40),
      bio: (updates.bio || '').trim().slice(0, 500),
      dailyGoalMinutes: Math.min(720, Math.max(10, Number(updates.dailyGoalMinutes) || 90)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function touchLastLogin(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking best-effort timestamp refresh
  }
}

// ------------------------------------------------------------------
// Activity Logs
// ------------------------------------------------------------------
export async function logActivity(
  userId: string,
  userName: string,
  activityType: ActivityType,
  description: string
): Promise<void> {
  const activityId = makeId('act');
  try {
    await setDoc(doc(db, 'activityLogs', activityId), {
      activityId,
      userId,
      userName: userName.trim().slice(0, 120),
      activityType,
      description: description.trim().slice(0, 300),
      timestamp: serverTimestamp(),
    });
  } catch {
    // Do not interrupt primary student workflow if audit log write fails
  }
}

export async function getUserActivityLogs(userId: string, maxItems = 40): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      orderBy('timestamp', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ActivityLog);
  } catch (error) {
    // Fallback without orderBy in case composite index isn't built yet
    try {
      const qFallback = query(collection(db, path), where('userId', '==', userId), limit(maxItems));
      const snap = await getDocs(qFallback);
      const rows = snap.docs.map((d) => d.data() as ActivityLog);
      return rows.sort(
        (a, b) => (b.timestamp?.toMillis?.() || 0) - (a.timestamp?.toMillis?.() || 0)
      );
    } catch (innerErr) {
      handleFirestoreError(innerErr ?? error, OperationType.LIST, path);
    }
  }
}

// ------------------------------------------------------------------
// Quizzes
// ------------------------------------------------------------------
export async function saveQuizAttempt(input: {
  userId: string;
  userName: string;
  topic: string;
  subject: string;
  difficulty: QuizDifficulty;
  questions: QuizQuestionItem[];
  score: number;
  totalQuestions: number;
}): Promise<QuizAttempt> {
  const quizId = makeId('quiz');
  const percentage =
    input.totalQuestions > 0 ? Math.round((input.score / input.totalQuestions) * 100) : 0;
  const path = `quizzes/${quizId}`;
  const docData = {
    quizId,
    userId: input.userId,
    topic: input.topic.trim().slice(0, 160),
    subject: input.subject.trim().slice(0, 100),
    difficulty: input.difficulty,
    questions: input.questions.slice(0, 25),
    score: input.score,
    totalQuestions: input.totalQuestions,
    percentage,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'quizzes', quizId), docData);
    await logActivity(
      input.userId,
      input.userName,
      'quiz',
      `Scored ${input.score}/${input.totalQuestions} (${percentage}%) on ${input.topic}`
    );
    const snap = await getDoc(doc(db, 'quizzes', quizId));
    return snap.data() as QuizAttempt;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getUserQuizzes(userId: string, maxItems = 50): Promise<QuizAttempt[]> {
  const path = 'quizzes';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as QuizAttempt)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteQuizAttempt(quizId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quizzes', quizId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quizzes/${quizId}`);
  }
}

// ------------------------------------------------------------------
// Summaries
// ------------------------------------------------------------------
export async function saveSummary(input: {
  userId: string;
  userName: string;
  title: string;
  mode: SummaryMode;
  originalText: string;
  generatedSummary: string;
}): Promise<SummaryRecord> {
  const summaryId = makeId('sum');
  const path = `summaries/${summaryId}`;
  try {
    await setDoc(doc(db, 'summaries', summaryId), {
      summaryId,
      userId: input.userId,
      title: input.title.trim().slice(0, 160) || 'Untitled Summary',
      mode: input.mode,
      originalText: input.originalText.slice(0, 40000),
      generatedSummary: input.generatedSummary.slice(0, 30000),
      createdAt: serverTimestamp(),
    });
    await logActivity(
      input.userId,
      input.userName,
      'summary',
      `Saved ${input.mode} summary: ${input.title.trim().slice(0, 80)}`
    );
    const snap = await getDoc(doc(db, 'summaries', summaryId));
    return snap.data() as SummaryRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getUserSummaries(userId: string, maxItems = 50): Promise<SummaryRecord[]> {
  const path = 'summaries';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as SummaryRecord)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSummary(summaryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'summaries', summaryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `summaries/${summaryId}`);
  }
}

// ------------------------------------------------------------------
// Flashcards
// ------------------------------------------------------------------
export async function saveFlashcardDeck(input: {
  userId: string;
  userName: string;
  topic: string;
  subject: string;
  cards: FlashcardItem[];
}): Promise<FlashcardDeck> {
  const flashcardId = makeId('fc');
  const trimmedCards = input.cards.slice(0, 40);
  const learnedCount = trimmedCards.filter((c) => c.learned).length;
  const path = `flashcards/${flashcardId}`;
  try {
    await setDoc(doc(db, 'flashcards', flashcardId), {
      flashcardId,
      userId: input.userId,
      topic: input.topic.trim().slice(0, 160),
      subject: input.subject.trim().slice(0, 100),
      cards: trimmedCards,
      learnedCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      input.userId,
      input.userName,
      'flashcards',
      `Created flashcard deck: ${input.topic.trim().slice(0, 80)} (${trimmedCards.length} cards)`
    );
    const snap = await getDoc(doc(db, 'flashcards', flashcardId));
    return snap.data() as FlashcardDeck;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFlashcardDeck(
  flashcardId: string,
  cards: FlashcardItem[]
): Promise<void> {
  const trimmedCards = cards.slice(0, 40);
  const learnedCount = trimmedCards.filter((c) => c.learned).length;
  try {
    await updateDoc(doc(db, 'flashcards', flashcardId), {
      cards: trimmedCards,
      learnedCount,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `flashcards/${flashcardId}`);
  }
}

export async function getUserFlashcards(userId: string, maxItems = 50): Promise<FlashcardDeck[]> {
  const path = 'flashcards';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as FlashcardDeck)
      .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteFlashcardDeck(flashcardId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'flashcards', flashcardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `flashcards/${flashcardId}`);
  }
}

// ------------------------------------------------------------------
// Study Tasks / Planner
// ------------------------------------------------------------------
export async function createStudyTask(input: {
  userId: string;
  userName: string;
  title: string;
  subject: string;
  notes?: string;
  dueDate: string;
  priority: TaskPriority;
  durationMinutes: number;
}): Promise<StudyTask> {
  const taskId = makeId('task');
  const path = `studyTasks/${taskId}`;
  try {
    await setDoc(doc(db, 'studyTasks', taskId), {
      taskId,
      userId: input.userId,
      title: input.title.trim().slice(0, 200),
      subject: input.subject.trim().slice(0, 100),
      notes: (input.notes || '').trim().slice(0, 500),
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)
        ? input.dueDate
        : new Date().toISOString().slice(0, 10),
      priority: input.priority,
      durationMinutes: Math.min(480, Math.max(5, Math.round(input.durationMinutes))),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      input.userId,
      input.userName,
      'planner',
      `Added study goal: ${input.title.trim().slice(0, 80)}`
    );
    const snap = await getDoc(doc(db, 'studyTasks', taskId));
    return snap.data() as StudyTask;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleStudyTask(
  taskId: string,
  completed: boolean,
  userId?: string,
  userName?: string,
  title?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'studyTasks', taskId), {
      completed,
      updatedAt: serverTimestamp(),
    });
    if (completed && userId && userName && title) {
      await logActivity(userId, userName, 'planner', `Completed goal: ${title.slice(0, 80)}`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `studyTasks/${taskId}`);
  }
}

export async function deleteStudyTask(taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'studyTasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `studyTasks/${taskId}`);
  }
}

export async function getUserStudyTasks(userId: string, maxItems = 100): Promise<StudyTask[]> {
  const path = 'studyTasks';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as StudyTask)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ------------------------------------------------------------------
// AI Study Assistant Chat History
// ------------------------------------------------------------------
export async function saveChatMessage(input: {
  userId: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
}): Promise<ChatMessageRecord> {
  const messageId = makeId('msg');
  try {
    await setDoc(doc(db, 'chatMessages', messageId), {
      messageId,
      userId: input.userId,
      sessionId: input.sessionId,
      role: input.role,
      content: input.content.slice(0, 30000),
      createdAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'chatMessages', messageId));
    return snap.data() as ChatMessageRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chatMessages/${messageId}`);
  }
}

export async function getUserChatMessages(
  userId: string,
  maxItems = 80
): Promise<ChatMessageRecord[]> {
  const path = 'chatMessages';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ChatMessageRecord)
      .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function clearUserChatMessages(userId: string): Promise<void> {
  const path = 'chatMessages';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Announcements & Educational Resources
// ------------------------------------------------------------------
export async function getPublishedAnnouncements(maxItems = 25): Promise<AnnouncementRecord[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AnnouncementRecord)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getAllAnnouncementsAdmin(maxItems = 100): Promise<AnnouncementRecord[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AnnouncementRecord)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAnnouncement(input: {
  title: string;
  message: string;
  category: AnnouncementCategory;
  resourceUrl?: string;
  published: boolean;
  authorUid: string;
  authorName: string;
}): Promise<AnnouncementRecord> {
  const announcementId = makeId('ann');
  try {
    await setDoc(doc(db, 'announcements', announcementId), {
      announcementId,
      title: input.title.trim().slice(0, 200),
      message: input.message.trim().slice(0, 4000),
      category: input.category,
      resourceUrl: safeUrl(input.resourceUrl),
      published: input.published,
      authorUid: input.authorUid,
      authorName: input.authorName.trim().slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      input.authorUid,
      input.authorName,
      'content',
      `${input.published ? 'Published' : 'Drafted'} ${input.category}: ${input.title.slice(0, 80)}`
    );
    const snap = await getDoc(doc(db, 'announcements', announcementId));
    return snap.data() as AnnouncementRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${announcementId}`);
  }
}

export async function updateAnnouncement(
  announcementId: string,
  updates: {
    title: string;
    message: string;
    category: AnnouncementCategory;
    resourceUrl?: string;
    published: boolean;
    authorName: string;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'announcements', announcementId), {
      title: updates.title.trim().slice(0, 200),
      message: updates.message.trim().slice(0, 4000),
      category: updates.category,
      resourceUrl: safeUrl(updates.resourceUrl),
      published: updates.published,
      authorName: updates.authorName.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `announcements/${announcementId}`);
  }
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${announcementId}`);
  }
}

// ------------------------------------------------------------------
// Admin Operations (protected by Firestore Security Rules)
// ------------------------------------------------------------------
export async function adminGetAllUsers(maxItems = 250): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(maxItems)));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminGetAllQuizzes(maxItems = 300): Promise<QuizAttempt[]> {
  try {
    const snap = await getDocs(query(collection(db, 'quizzes'), limit(maxItems)));
    return snap.docs
      .map((d) => d.data() as QuizAttempt)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }
}

export async function adminGetAllSummaries(maxItems = 250): Promise<SummaryRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'summaries'), limit(maxItems)));
    return snap.docs
      .map((d) => d.data() as SummaryRecord)
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'summaries');
  }
}

export async function adminGetAllStudyTasks(maxItems = 300): Promise<StudyTask[]> {
  try {
    const snap = await getDocs(query(collection(db, 'studyTasks'), limit(maxItems)));
    return snap.docs.map((d) => d.data() as StudyTask);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studyTasks');
  }
}

export async function adminGetAllFlashcards(maxItems = 200): Promise<FlashcardDeck[]> {
  try {
    const snap = await getDocs(query(collection(db, 'flashcards'), limit(maxItems)));
    return snap.docs.map((d) => d.data() as FlashcardDeck);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'flashcards');
  }
}

export async function adminGetAllActivityLogs(maxItems = 200): Promise<ActivityLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'activityLogs'), limit(maxItems)));
    return snap.docs
      .map((d) => d.data() as ActivityLog)
      .sort((a, b) => (b.timestamp?.toMillis?.() || 0) - (a.timestamp?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}

export async function adminUpdateUserProfile(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'fullName' | 'college' | 'course' | 'semester' | 'accountStatus' | 'bio' | 'dailyGoalMinutes'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminDeleteUserRecord(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
