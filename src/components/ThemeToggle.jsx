'use client';

import { useSyncExternalStore } from 'react';
import { IconMoon, IconSun } from './icons.jsx';
import styles from './ThemeToggle.module.css';

const listeners = new Set();

function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function getServerSnapshot() {
  return 'light';
}

function toggleTheme() {
  const next = getSnapshot() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    window.localStorage.setItem('ai-learning-theme', next);
  } catch {
    // Storage can be blocked; the theme still applies for this page view.
  }
  for (const listener of listeners) listener();
}

export default function ThemeToggle({ label = true }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const dark = theme === 'dark';
  const text = dark ? 'Switch to light theme' : 'Switch to dark theme';
  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggleTheme}
      aria-label={text}
      title={text}
    >
      {dark ? <IconSun size={18} /> : <IconMoon size={18} />}
      {label && <span className={styles.label}>{dark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
