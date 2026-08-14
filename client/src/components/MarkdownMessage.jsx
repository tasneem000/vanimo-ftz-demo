import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '../utils/cn';
import { linkifyPhoneNumbers } from '../utils/linkifyPhones';

/**
 * Renders assistant markdown safely with GFM tables and lists.
 * @param {{ content: string, isStreaming?: boolean }} props
 */
export default function MarkdownMessage({ content, isStreaming = false }) {
  return (
    <div className={cn('markdown-message', isStreaming && 'is-streaming')}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-portal border border-line">
              <table className="w-full border-collapse text-left">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead>{children}</thead>,
          tbody: ({ children }) => <tbody>{children}</tbody>,
          tr: ({ children }) => <tr>{children}</tr>,
          th: ({ children }) => (
            <th className="bg-ink px-3 py-2 text-left text-xs font-semibold text-white">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-paper-3 px-3 py-2 text-xs font-medium text-ink">
              {children}
            </td>
          ),
          ul: ({ children }) => (
            <ul className="my-2 list-disc space-y-1 pl-5 text-sm text-ink">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 list-decimal space-y-1 pl-5 text-sm text-ink">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          a: ({ href, children }) => {
            const isAppLink =
              typeof href === 'string' &&
              (href.startsWith('tel:') || href.startsWith('mailto:'));

            return (
              <a
                href={href}
                className="font-medium text-teal underline underline-offset-2 hover:text-gold-2"
                {...(isAppLink
                  ? {}
                  : { target: '_blank', rel: 'noreferrer' })}
              >
                {children}
              </a>
            );
          },
          strong: ({ children }) => (
            <strong className="font-semibold text-ink">{children}</strong>
          ),
          p: ({ children }) => (
            <p className="mb-2 text-sm leading-relaxed last:mb-0">{children}</p>
          ),
        }}
      >
        {linkifyPhoneNumbers(content ?? '')}
      </ReactMarkdown>
    </div>
  );
}
