'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { splitSpeechText } from '@/lib/read-aloud.js';
import { IconPause, IconPlay, IconSpeaker, IconStop } from './icons.jsx';
import styles from './Lesson.module.css';

export default function ReadAloudButton({ text }) {
  const chunks = useMemo(() => splitSpeechText(text), [text]);
  const [status, setStatus] = useState('idle');
  const [chunkIndex, setChunkIndex] = useState(0);
  const [error, setError] = useState('');
  const sessionRef = useRef(0);

  const stop = useCallback(() => {
    sessionRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
    setChunkIndex(0);
    setError('');
  }, []);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const start = useCallback(() => {
    if (chunks.length === 0) return;
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof window.SpeechSynthesisUtterance !== 'function'
    ) {
      setError('Read aloud is not supported in this browser.');
      setStatus('unsupported');
      return;
    }

    const synth = window.speechSynthesis;
    sessionRef.current += 1;
    const session = sessionRef.current;
    synth.cancel();
    setError('');
    setStatus('speaking');
    setChunkIndex(0);

    let index = 0;
    const speakNext = () => {
      if (sessionRef.current !== session) return;
      if (index >= chunks.length) {
        setStatus('idle');
        setChunkIndex(0);
        return;
      }
      setChunkIndex(index);
      const utterance = new window.SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = document.documentElement.lang || 'en-US';
      utterance.rate = 1;
      utterance.onend = () => {
        if (sessionRef.current !== session) return;
        index += 1;
        speakNext();
      };
      utterance.onerror = (event) => {
        if (sessionRef.current !== session) return;
        if (event?.error === 'interrupted' || event?.error === 'canceled') return;
        sessionRef.current += 1;
        setError('Read aloud stopped unexpectedly. Please try again.');
        setStatus('idle');
      };
      synth.speak(utterance);
    };
    speakNext();
  }, [chunks]);

  function pause() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.pause();
    setStatus('paused');
  }

  function resume() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.resume();
    setStatus('speaking');
  }

  if (chunks.length === 0) return null;

  let message = '';
  if (status === 'speaking') message = `Reading part ${chunkIndex + 1} of ${chunks.length}`;
  else if (status === 'paused') message = `Paused at part ${chunkIndex + 1} of ${chunks.length}`;

  return (
    <div className={styles.readAloud} role="group" aria-label="Read aloud controls">
      {status === 'idle' || status === 'unsupported' ? (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={start}
          disabled={status === 'unsupported'}
        >
          <IconSpeaker size={17} />
          Read aloud
        </button>
      ) : status === 'speaking' ? (
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={pause}>
            <IconPause size={16} />
            Pause
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={stop}>
            <IconStop size={16} />
            Stop
          </button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={resume}>
            <IconPlay size={16} />
            Resume
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={stop}>
            <IconStop size={16} />
            Stop
          </button>
        </>
      )}
      {error ? (
        <p className={styles.readAloudStatus} role="alert">
          {error}
        </p>
      ) : message ? (
        <p className={styles.readAloudStatus} role="status" aria-live="polite">
          {message}
        </p>
      ) : null}
    </div>
  );
}
