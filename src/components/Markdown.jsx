import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function MarkdownLink({ node: _node, href, children, ...props }) {
  const external = typeof href === 'string' && /^https?:\/\//i.test(href);
  return (
    <a
      href={href}
      {...props}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}

const components = { a: MarkdownLink };

export default function Markdown({ children, className = '' }) {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
