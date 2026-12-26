'use client';

import { useState } from 'react';
import MermaidDiagram from './MermaidDiagram.jsx';
import { IconArrowLeft, IconArrowRight } from './icons.jsx';
import styles from './Lesson.module.css';

export default function VisualSteps({ steps }) {
  const [index, setIndex] = useState(0);
  const total = steps.length;
  const safeIndex = Math.min(index, total - 1);
  const step = steps[safeIndex];

  if (!step) return null;

  return (
    <div className={styles.visualWrap}>
      <div className={styles.visualTop}>
        <span className="badge badge-accent">
          Step {safeIndex + 1} of {total}
        </span>
        <div className={styles.visualButtons}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
            disabled={safeIndex === 0}
          >
            <IconArrowLeft size={16} />
            Previous
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIndex((value) => Math.min(total - 1, value + 1))}
            disabled={safeIndex >= total - 1}
          >
            Next
            <IconArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className={styles.visualBody}>
        <h3>{step.title}</h3>
        <MermaidDiagram code={step.diagram} label={`Diagram for step ${safeIndex + 1}: ${step.title}`} />
        <p className={styles.visualText}>{step.description}</p>
      </div>

      <div className={styles.dots} role="group" aria-label="Choose a visual step">
        {steps.map((item, dotIndex) => (
          <button
            key={item.title}
            type="button"
            className={`${styles.dot} ${dotIndex === safeIndex ? styles.dotActive : ''}`}
            aria-label={`Go to step ${dotIndex + 1}: ${item.title}`}
            aria-current={dotIndex === safeIndex ? 'step' : undefined}
            onClick={() => setIndex(dotIndex)}
          />
        ))}
      </div>
    </div>
  );
}
