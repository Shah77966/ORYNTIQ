'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './MermaidDiagram.module.css';

let mermaidPromise = null;

function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => mod.default ?? mod);
  }
  return mermaidPromise;
}

export default function MermaidDiagram({ code, label = 'Diagram', compact = false }) {
  const reactId = useId();
  const rawId = `mmd${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const renderCount = useRef(0);
  const [state, setState] = useState({ status: 'loading', svg: '' });

  useEffect(() => {
    let active = true;
    let observer = null;

    async function draw() {
      try {
        const mermaid = await loadMermaid();
        if (!active) return;
        const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'default';
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          suppressErrorRendering: true,
          theme,
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        });
        renderCount.current += 1;
        const { svg } = await mermaid.render(`${rawId}-${renderCount.current}`, code);
        if (active) setState({ status: 'ready', svg });
      } catch {
        if (active) setState({ status: 'error', svg: '' });
      }
    }

    draw();
    observer = new MutationObserver(() => {
      draw();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    return () => {
      active = false;
      if (observer) observer.disconnect();
    };
  }, [code, rawId]);

  return (
    <figure className={`${styles.figure} ${compact ? styles.compact : ''}`}>
      {state.status === 'ready' ? (
        <div
          className={styles.svg}
          role="img"
          aria-label={label}
          dangerouslySetInnerHTML={{ __html: state.svg }}
        />
      ) : state.status === 'error' ? (
        <div className={styles.fallback} role="note">
          <p>This diagram could not be drawn here, but the text explains the same idea.</p>
        </div>
      ) : (
        <div className={styles.loading} role="status" aria-label="Loading diagram">
          <span className="spinner" aria-hidden="true" />
          <span>Drawing diagram…</span>
        </div>
      )}
    </figure>
  );
}
