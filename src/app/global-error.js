'use client';

import './globals.css';

export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            role="alert"
            style={{
              maxWidth: 480,
              textAlign: 'center',
              padding: '2rem 1.5rem',
              borderRadius: 20,
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}
          >
            <h1>Something went wrong</h1>
            <p style={{ color: 'var(--text-2)' }}>
              The app could not load this page. Please try again.
              {error?.digest ? (
                <>
                  {' '}
                  <span style={{ color: 'var(--text-3)' }}>Reference: {error.digest}</span>
                </>
              ) : null}
            </p>
            <button type="button" className="btn btn-primary" onClick={() => reset()}>
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
