import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';

// Load Firebase projectId for ID token audience verification
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
try {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (typeof raw?.projectId === 'string' && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  }
} catch {
  // Ignore config read errors here; verified below when handling auth requests
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// ------------------------------------------------------------------
// Zero-dependency Firebase ID token verification (no IAM required)
// ------------------------------------------------------------------
interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}
let certCache: CertCache | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase token signing certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAt: now + Math.max(ttlMs, 60_000) };
  return certs;
}

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

interface VerifiedToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedToken> {
  if (!firebaseProjectId) {
    throw new Error('Firebase project ID is not configured.');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signing algorithm.');
  }
  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown token signing key.');
  }
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const valid = verifier.verify(cert, decodeBase64Url(sigB64));
  if (!valid) {
    throw new Error('Invalid authentication token signature.');
  }
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf-8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== firebaseProjectId) {
    throw new Error('Token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Invalid token subject.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Authentication token expired. Please refresh and sign in again.');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Invalid token issued-at timestamp.');
  }
  return {
    uid: payload.sub,
    email: payload.email,
    email_verified: payload.email_verified,
  };
}

interface AuthedRequest extends Request {
  user?: VerifiedToken;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Missing authentication token.' });
      return;
    }
    req.user = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unauthorized request.';
    res.status(401).json({ error: message });
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 500, message: 'Gemini API key is not configured in Settings > Secrets.' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI usage limit reached temporarily. Please wait a moment and try again.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Unable to authorize the Gemini API key. Please verify it in Settings > Secrets.',
    };
  }
  return { status: 500, message: raw || 'AI generation failed. Please try again.' };
}

// ------------------------------------------------------------------
// Request validation schemas
// ------------------------------------------------------------------
const chatSchema = z.object({
  message: z.string().trim().min(1).max(6000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(12000),
      })
    )
    .max(20)
    .optional(),
  course: z.string().max(120).optional(),
  semester: z.string().max(40).optional(),
});

const summarizeSchema = z.object({
  text: z.string().trim().min(20).max(40000),
  mode: z.enum(['short', 'detailed', 'keypoints', 'exam']),
  title: z.string().trim().max(160).optional(),
});

const quizSchema = z.object({
  topic: z.string().trim().min(2).max(160),
  subject: z.string().trim().min(1).max(100),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  numQuestions: z.number().int().min(3).max(15),
});

const flashcardsSchema = z.object({
  source: z.string().trim().min(3).max(30000),
  subject: z.string().trim().max(100).optional(),
  numCards: z.number().int().min(4).max(20),
});

// ------------------------------------------------------------------
// Express App
// ------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

// Health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    firebaseProjectId: firebaseProjectId || null,
  });
});

// AI Study Assistant (multi-turn stateless replay)
app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid study question (1-6000 characters).' });
    return;
  }
  try {
    const ai = getGeminiClient();
    const { message, history = [], course, semester } = parsed.data;
    const studentContext =
      course || semester
        ? ` The student is studying ${course || 'university coursework'}${semester ? ` (${semester})` : ''}.`
        : '';

    const systemInstruction = `You are StudyMate AI, a patient, rigorous academic tutor for university and college students.${studentContext} Give clear, structured explanations using Markdown headings, bullet lists, worked examples, and clean fenced code blocks when programming is asked. When asked for step-by-step explanations, number each step clearly. Avoid filler or unnecessary greetings.`;

    const transcript = history
      .slice(-12)
      .map((item) => `${item.role === 'user' ? 'Student' : 'Tutor'}: ${item.content}`)
      .join('\n\n');

    const prompt = transcript
      ? `Previous conversation:\n${transcript}\n\nStudent: ${message}\n\nRespond as the Tutor.`
      : message;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The AI returned an empty response. Please try rephrasing.' });
      return;
    }
    res.json({ reply });
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// AI Notes Summarizer
app.post('/api/ai/summarize', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = summarizeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide at least 20 characters of notes to summarize.' });
    return;
  }
  try {
    const ai = getGeminiClient();
    const { text, mode, title } = parsed.data;

    const modeInstructions: Record<typeof mode, string> = {
      short:
        'Produce a concise executive summary in 1-2 short paragraphs followed by 3 key takeaway bullets. Keep it crisp and easy to revise in under 60 seconds.',
      detailed:
        'Produce a comprehensive, well-structured summary in Markdown with clear section headings, definitions, mechanisms/relationships, examples from the source, and a brief conclusion.',
      keypoints:
        'Extract the most important concepts, definitions, formulas, and facts as a cleanly organized Markdown list grouped under logical subheadings. Bold key terms.',
      exam:
        'Generate exam-oriented revision notes in Markdown: include (1) Core Definitions & Formulas, (2) High-Yield Concepts to Memorize, (3) Likely Short-Answer Questions with concise model answers, and (4) Quick Revision Checklist.',
    };

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: `${title ? `Document Title: ${title}\n\n` : ''}Study Material:\n"""\n${text}\n"""`,
      system_instruction: `You are an expert academic note-taker. ${modeInstructions[mode]} Stay strictly faithful to the provided material and clarify concepts cleanly without inventing false citations.`,
      store: false,
    });

    const summary = interaction.output_text?.trim();
    if (!summary) {
      res.status(502).json({ error: 'Unable to generate summary from the provided notes.' });
      return;
    }
    res.json({ summary });
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// AI Quiz Generator (structured JSON)
app.post('/api/ai/quiz', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = quizSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please specify a valid topic, subject, difficulty, and question count (3-15).' });
    return;
  }
  try {
    const ai = getGeminiClient();
    const { topic, subject, difficulty, numQuestions } = parsed.data;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Generate exactly ${numQuestions} ${difficulty}-difficulty multiple-choice questions on the topic "${topic}" in the subject "${subject}". Each question must have exactly 4 distinct options, one unambiguously correct answer index (0-3), and a clear 1-3 sentence explanation.`,
      system_instruction:
        'You are a university exam author. Create accurate, unambiguous MCQs with strong distractors and concise explanations. Return strictly valid JSON matching the schema.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctIndex: { type: 'integer' },
                  explanation: { type: 'string' },
                },
                required: ['question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '';
    const data = JSON.parse(raw) as {
      questions?: Array<{
        question: string;
        options: string[];
        correctIndex: number;
        explanation: string;
      }>;
    };

    const questions = (data.questions || [])
      .filter(
        (q) =>
          typeof q?.question === 'string' &&
          Array.isArray(q?.options) &&
          q.options.length === 4 &&
          typeof q?.correctIndex === 'number' &&
          q.correctIndex >= 0 &&
          q.correctIndex <= 3 &&
          typeof q?.explanation === 'string'
      )
      .slice(0, numQuestions);

    if (questions.length === 0) {
      res.status(502).json({ error: 'The AI returned an unexpected quiz format. Please try again.' });
      return;
    }

    res.json({ questions });
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// AI Smart Flashcards Generator (structured JSON)
app.post('/api/ai/flashcards', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = flashcardsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a topic or study notes and choose between 4 and 20 flashcards.' });
    return;
  }
  try {
    const ai = getGeminiClient();
    const { source, subject, numCards } = parsed.data;

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Create exactly ${numCards} concise, high-yield study flashcards${subject ? ` for the subject "${subject}"` : ''} from the following topic or notes:\n\n"""\n${source}\n"""\n\nEach card should have a clear active-recall question on the front and a crisp, accurate answer on the back (1-3 sentences max).`,
      system_instruction:
        'You are a cognitive science learning designer specializing in active recall and spaced repetition flashcards. Return strictly valid JSON matching the schema.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            deckTitle: { type: 'string' },
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  answer: { type: 'string' },
                },
                required: ['question', 'answer'],
              },
            },
          },
          required: ['deckTitle', 'cards'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '';
    const data = JSON.parse(raw) as {
      deckTitle?: string;
      cards?: Array<{ question: string; answer: string }>;
    };

    const cards = (data.cards || [])
      .filter((c) => typeof c?.question === 'string' && typeof c?.answer === 'string' && c.question.trim() && c.answer.trim())
      .slice(0, numCards)
      .map((c, idx) => ({
        id: `card_${Date.now()}_${idx}`,
        question: c.question.trim(),
        answer: c.answer.trim(),
        learned: false,
      }));

    if (cards.length === 0) {
      res.status(502).json({ error: 'The AI returned an unexpected flashcard format. Please try again.' });
      return;
    }

    res.json({
      deckTitle: (data.deckTitle || source.slice(0, 60)).trim().slice(0, 160),
      cards,
    });
  } catch (err) {
    const { status, message } = formatGeminiError(err);
    res.status(status).json({ error: message });
  }
});

// ------------------------------------------------------------------
// Frontend serving (Vite middleware in dev, static dist in prod)
// ------------------------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyMate AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
