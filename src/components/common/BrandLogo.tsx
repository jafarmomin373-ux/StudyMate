interface BrandLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export function BrandLogo({ variant = 'dark', compact = false }: BrandLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-slate-900';
  const accentBg = variant === 'light' ? 'bg-indigo-500' : 'bg-indigo-600';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${accentBg} text-white shadow-sm`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 7.5 12 3l10 4.5-10 4.5-10-4.5Z" />
          <path d="M6 10.2v5.3c0 1.4 2.7 3 6 3s6-1.6 6-3v-5.3" />
          <path d="M22 7.5v6" />
        </svg>
      </span>
      {!compact && (
        <span className={`font-display text-[17px] font-bold tracking-tight ${textColor}`}>
          StudyMate AI
        </span>
      )}
    </span>
  );
}
