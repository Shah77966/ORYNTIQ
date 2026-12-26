'use client';

import { useId, useState } from 'react';
import { IconBook, IconEye } from './icons.jsx';
import styles from './Lesson.module.css';

export default function LessonTabs({ readView, visualView }) {
  const [mode, setMode] = useState('read');
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const readTabId = `${baseId}-read-tab`;
  const visualTabId = `${baseId}-visual-tab`;
  const readPanelId = `${baseId}-read-panel`;
  const visualPanelId = `${baseId}-visual-panel`;

  return (
    <div className="stack">
      <div className={styles.modeBar} role="tablist" aria-label="Lesson view">
        <button
          type="button"
          role="tab"
          id={readTabId}
          aria-selected={mode === 'read'}
          aria-controls={readPanelId}
          className={`${styles.modeButton} ${mode === 'read' ? styles.modeButtonActive : ''}`}
          onClick={() => setMode('read')}
        >
          <IconBook size={18} />
          Read lesson
        </button>
        <button
          type="button"
          role="tab"
          id={visualTabId}
          aria-selected={mode === 'visual'}
          aria-controls={visualPanelId}
          className={`${styles.modeButton} ${mode === 'visual' ? styles.modeButtonActive : ''}`}
          onClick={() => setMode('visual')}
        >
          <IconEye size={18} />
          Visual mode
        </button>
      </div>

      <div role="tabpanel" id={readPanelId} aria-labelledby={readTabId} hidden={mode !== 'read'}>
        {readView}
      </div>
      <div
        role="tabpanel"
        id={visualPanelId}
        aria-labelledby={visualTabId}
        hidden={mode !== 'visual'}
      >
        {visualView}
      </div>
    </div>
  );
}
