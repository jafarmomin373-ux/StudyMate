import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, BrainCircuit, CalendarCheck, Layers, ShieldCheck, BarChart3 } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../authentication/AuthContext';

export function LandingPage() {
  const { user, isAdmin } = useAuth();
  const portalPath = isAdmin ? '/admin' : '/student';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: exactly 3 zones */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#tools" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Study Tools
            </a>
            <a href="#student-portal" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Student Portal
            </a>
            <a href="#admin-portal" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Admin Portal
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Security
            </a>
          </nav>

          <div className="shrink-0">
            <Link
              to={user ? portalPath : '/login'}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Portal' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-indigo-700">
              StudyMate AI · Academic Learning Platform
            </p>
            <h1 className="mt-4 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] text-balance">
              Learn Smarter. Revise Faster. Achieve More.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              One structured workspace pairing a personal AI-powered student environment with a
              dedicated administrative portal for real-time academic analytics, content publishing,
              and role-verified access.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={user ? portalPath : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap"
              >
                {user ? 'Go to Dashboard' : 'Create Student Account'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Existing User Login
                </Link>
              )}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span>Firebase Authentication</span>
              <span aria-hidden="true">·</span>
              <span>Cloud Firestore Isolation</span>
              <span aria-hidden="true">·</span>
              <span>Gemini AI Study Suite</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/studymate_hero_desk_1798655131170.jpg"
                alt="Minimalist student study desk with handwritten notes and laptop"
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core AI Study Tools Row */}
      <section id="tools" className="border-y border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Built for disciplined exam preparation
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Every generated summary, quiz attempt, flashcard deck, and daily goal is persisted
              directly to your personal Firestore account.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {[
              {
                icon: BrainCircuit,
                title: 'AI Study Assistant',
                desc: 'Multi-turn tutor for step-by-step explanations, worked examples, programming questions, and structured revision notes.',
              },
              {
                icon: BookOpen,
                title: 'Notes Summarizer',
                desc: 'Paste lecture transcripts or upload text documents to produce concise, detailed, key-point, or exam-ready notes.',
              },
              {
                icon: BarChart3,
                title: 'AI Quiz Generator',
                desc: 'Generate difficulty-calibrated MCQs by subject and topic with instant scoring, answer reviews, and explanations.',
              },
              {
                icon: Layers,
                title: 'Smart Flashcards',
                desc: 'Convert topics or raw notes into interactive flip cards, mark mastered concepts, and track deck progress over time.',
              },
              {
                icon: CalendarCheck,
                title: 'Study Planner',
                desc: 'Schedule daily study goals by subject, duration, and priority with both task list and weekly schedule views.',
              },
              {
                icon: ShieldCheck,
                title: 'Separate Admin Portal',
                desc: 'Verified administrators monitor real platform registrations, quiz performance, activity logs, and published resources.',
              },
            ].map((item) => (
              <div key={item.title} className="flex flex-col border-t border-slate-200 pt-5">
                <item.icon className="h-5 w-5 text-indigo-600" />
                <h3 className="mt-3 font-display text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Portals Showcase */}
      <section className="mx-auto max-w-6xl px-6 py-20 space-y-20">
        <div id="student-portal" className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3]">
            <img
              src="/src/assets/images/studymate_ai_tutor_1798655129134.jpg"
              alt="Academic computer science and mathematics textbooks beside a warm desk lamp"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="lg:col-span-6">
            <p className="text-xs font-medium text-indigo-700">Portal 01 · Student Workspace</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Focused study tools with private data isolation
            </h2>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
              Students see only their own quiz history, saved summaries, flashcard mastery, study
              schedules, and AI chat history. Weekly performance charts update automatically from
              recorded Firestore sessions alongside published campus announcements.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-slate-700">
              <li>Personal dashboard with live quiz and study-goal statistics</li>
              <li>Document upload support for plain text and Markdown study notes</li>
              <li>Course and semester profile management with verified email display</li>
            </ul>
          </div>
        </div>

        <div id="admin-portal" className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <p className="text-xs font-medium text-indigo-700">Portal 02 · Administrative Console</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Real-time cohort visibility and content governance
            </h2>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
              Administrators sign in to a dedicated console backed by strict Firestore security
              rules. Inspect student records without ever exposing passwords, filter cohorts by
              course or semester, export CSV reports, and publish resources to every student
              dashboard.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-slate-700">
              <li>User directory with search, course/semester filters, and account controls</li>
              <li>Live registration trends, quiz accuracy, and study completion analytics</li>
              <li>Announcement and educational material publishing workflow</li>
            </ul>
          </div>
          <div className="lg:col-span-6 order-1 lg:order-2 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3]">
            <img
              src="/src/assets/images/studymate_admin_workspace_1798655130562.jpg"
              alt="Modern university administration workspace in daylight"
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>

      {/* Security strip */}
      <section id="security" className="border-t border-slate-200 bg-slate-900 text-slate-100">
        <div className="mx-auto max-w-6xl px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              Verified role-based access at every layer
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Public registration never allows self-assigned admin privileges. All AI requests are
              proxied through a server verifying Firebase ID tokens, and Firestore rules isolate
              every private collection to its owner UID or a verified administrator.
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <Link
              to={user ? portalPath : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-medium text-slate-900 hover:bg-indigo-50 transition-colors whitespace-nowrap"
            >
              Get Started Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 bg-navy-950 text-slate-400">
        <div className="mx-auto max-w-6xl px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <span>StudyMate AI · Learn Smarter. Revise Faster. Achieve More.</span>
          <span>© {new Date().getFullYear()} StudyMate AI</span>
        </div>
      </footer>
    </div>
  );
}
