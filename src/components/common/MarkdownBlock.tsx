import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownBlockProps {
  content: string;
  invert?: boolean;
}

export function MarkdownBlock({ content, invert = false }: MarkdownBlockProps) {
  return (
    <div
      className={`text-sm leading-relaxed space-y-2.5 break-words ${
        invert ? 'text-white' : 'text-slate-700'
      }`}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className={`font-display text-lg font-semibold mt-3 mb-1 ${invert ? 'text-white' : 'text-slate-900'}`}>
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className={`font-display text-base font-semibold mt-3 mb-1 ${invert ? 'text-white' : 'text-slate-900'}`}>
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className={`font-display text-sm font-semibold mt-2.5 mb-0.5 ${invert ? 'text-white' : 'text-slate-900'}`}>
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
          strong: ({ children }) => (
            <strong className={`font-semibold ${invert ? 'text-white' : 'text-slate-900'}`}>{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote
              className={`rounded-lg border px-3.5 py-2 my-2 ${
                invert
                  ? 'border-indigo-400/40 bg-indigo-500/20 text-indigo-50'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {children}
            </blockquote>
          ),
          code: ({ className, children, ...props }) => {
            const isBlock = Boolean(className) || String(children).includes('\n');
            if (isBlock) {
              return (
                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3.5 text-xs text-slate-100 font-mono leading-relaxed my-2">
                  <code className={className} {...props}>
                    {children}
                  </code>
                </pre>
              );
            }
            return (
              <code
                className={`rounded px-1.5 py-0.5 font-mono text-xs ${
                  invert ? 'bg-white/15 text-white' : 'bg-slate-100 text-indigo-700'
                }`}
                {...props}
              >
                {children}
              </code>
            );
          },
          a: ({ href, children }) => {
            const safe = href && /^https?:\/\//i.test(href) ? href : undefined;
            if (!safe) return <span>{children}</span>;
            return (
              <a
                href={safe}
                target="_blank"
                rel="noopener noreferrer"
                className={`underline underline-offset-2 ${
                  invert ? 'text-indigo-200 hover:text-white' : 'text-indigo-600 hover:text-indigo-800'
                }`}
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="overflow-x-auto my-2 rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="bg-slate-50 px-3 py-2 text-left font-semibold text-slate-700">{children}</th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 border-t border-slate-100 text-slate-700">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
