import { headers } from 'next/headers';
import './globals.css';

export const metadata = {
  title: {
    default: 'AI Learning Map',
    template: '%s · AI Learning Map',
  },
  description:
    'Learn AI step by step: math, Python, machine learning, LLMs, RAG, agents and deployment.',
  applicationName: 'AI Learning Map',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6fb' },
    { media: '(prefers-color-scheme: dark)', color: '#070b18' },
  ],
};

const themeInitScript = `(function(){try{var t=localStorage.getItem('ai-learning-theme');if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default async function RootLayout({ children }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
