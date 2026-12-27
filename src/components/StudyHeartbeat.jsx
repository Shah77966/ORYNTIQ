'use client';

import { useEffect, useRef } from 'react';

const INTERVAL_MS = 15000;
const FLUSH_SECONDS = 30;
const MAX_CHUNK_SECONDS = 60;

function sendHeartbeat(slug, seconds, keepalive) {
  fetch('/api/study/heartbeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, seconds }),
    credentials: 'same-origin',
    keepalive,
  }).catch(() => {});
}

export default function StudyHeartbeat({ slug }) {
  const pendingRef = useRef(0);
  const lastTickRef = useRef(0);

  useEffect(() => {
    if (!slug) return undefined;
    pendingRef.current = 0;
    lastTickRef.current = Date.now();

    const flush = (force, keepalive) => {
      const pending = pendingRef.current;
      if (pending < (force ? 1 : FLUSH_SECONDS)) return;
      const seconds = Math.min(pending, MAX_CHUNK_SECONDS);
      pendingRef.current = pending - seconds;
      if (seconds > 0) sendHeartbeat(slug, seconds, keepalive);
    };

    const tick = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      const elapsed = Math.floor((now - lastTickRef.current) / 1000);
      lastTickRef.current = now;
      if (elapsed > 0 && elapsed <= MAX_CHUNK_SECONDS) pendingRef.current += elapsed;
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        tick();
        flush(true, true);
      } else {
        lastTickRef.current = Date.now();
      }
    };

    const onPageHide = () => {
      tick();
      flush(true, true);
    };

    const timer = window.setInterval(() => {
      tick();
      flush(false, false);
    }, INTERVAL_MS);

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      tick();
      flush(true, true);
    };
  }, [slug]);

  return null;
}
