'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  READ_SECTIONS,
  VISUAL_SECTION_ID,
  clampVisualStep,
} from '@/lib/lesson-page.js';
import ReadAloudButton from './ReadAloudButton.jsx';
import VisualSteps from './VisualSteps.jsx';
import { IconBook, IconEye } from './icons.jsx';
import styles from './Lesson.module.css';

const SAVE_DELAY_MS = 500;
const VISUAL_SAVE_DELAY_MS = 250;
const SCROLL_OFFSET_PX = 140;

export default function LessonTabs({
  slug,
  readView,
  speechText = '',
  visualSteps = [],
  initialResume = null,
  autoResume = false,
}) {
  const totalSteps = visualSteps.length;
  const [mode, setMode] = useState(
    autoResume && initialResume?.mode === 'visual' ? 'visual' : 'read',
  );
  const [visualStep, setVisualStep] = useState(() =>
    clampVisualStep(initialResume?.visualStep ?? 0, totalSteps),
  );
  const [resume, setResume] = useState(initialResume);
  const [showBanner, setShowBanner] = useState(Boolean(initialResume) && !autoResume);
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const readTabId = `${baseId}-read-tab`;
  const visualTabId = `${baseId}-visual-tab`;
  const readPanelId = `${baseId}-read-panel`;
  const visualPanelId = `${baseId}-visual-panel`;

  const visualStepRef = useRef(visualStep);
  const activeSectionRef = useRef(
    initialResume?.mode === 'read' ? initialResume.section : READ_SECTIONS[0].id,
  );
  const pendingRef = useRef(null);
  const timerRef = useRef(null);
  const readTabRef = useRef(null);
  const visualTabRef = useRef(null);

  useEffect(() => {
    visualStepRef.current = visualStep;
  }, [visualStep]);

  const sendResume = useCallback(
    (payload, keepalive = false) => {
      if (!slug || !payload) return;
      fetch(`/api/topics/${slug}/resume`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
        keepalive,
      }).catch(() => {});
    },
    [slug],
  );

  const flush = useCallback(
    (keepalive = false) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) sendResume(pending, keepalive);
    },
    [sendResume],
  );

  const scheduleSave = useCallback(
    (payload, delay = SAVE_DELAY_MS) => {
      pendingRef.current = payload;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        const pending = pendingRef.current;
        pendingRef.current = null;
        if (pending) sendResume(pending);
      }, delay);
    },
    [sendResume],
  );

  useEffect(() => {
    const onPageHide = () => flush(true);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flush(true);
    };
  }, [flush]);

  useEffect(() => {
    if (mode !== 'read') return undefined;
    let frameId = null;

    const detectSection = () => {
      const scroller = document.documentElement;
      if (window.innerHeight + window.scrollY >= scroller.scrollHeight - 8) {
        return READ_SECTIONS[READ_SECTIONS.length - 1].id;
      }
      let active = READ_SECTIONS[0].id;
      for (const section of READ_SECTIONS) {
        const element = document.getElementById(section.id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= SCROLL_OFFSET_PX) {
          active = section.id;
        }
      }
      return active;
    };

    const updateSection = () => {
      frameId = null;
      if (document.visibilityState === 'hidden') return;
      const nextSection = detectSection();
      if (nextSection === activeSectionRef.current) return;
      activeSectionRef.current = nextSection;
      setShowBanner(false);
      scheduleSave({ mode: 'read', section: nextSection });
    };

    const onScroll = () => {
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(updateSection);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [mode, scheduleSave]);

  useEffect(() => {
    if (!autoResume || !initialResume) return undefined;
    const targetId =
      initialResume.mode === 'visual' ? VISUAL_SECTION_ID : initialResume.section;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [autoResume, initialResume]);

  function changeMode(nextMode) {
    if (nextMode === mode) return;
    setShowBanner(false);
    setMode(nextMode);
    if (nextMode === 'visual') {
      const step = clampVisualStep(visualStepRef.current, totalSteps);
      visualStepRef.current = step;
      setVisualStep(step);
      scheduleSave({ mode: 'visual', visualStep: step }, VISUAL_SAVE_DELAY_MS);
    } else {
      scheduleSave({ mode: 'read', section: activeSectionRef.current });
    }
  }

  function handleVisualStepChange(nextStep) {
    const step = clampVisualStep(nextStep, totalSteps);
    visualStepRef.current = step;
    setVisualStep(step);
    setShowBanner(false);
    scheduleSave({ mode: 'visual', visualStep: step }, VISUAL_SAVE_DELAY_MS);
  }

  function continueFromResume() {
    if (!resume) return;
    setShowBanner(false);
    if (resume.mode === 'visual') {
      const step = clampVisualStep(resume.visualStep ?? 0, totalSteps);
      visualStepRef.current = step;
      setVisualStep(step);
      setMode('visual');
      scheduleSave({ mode: 'visual', visualStep: step }, 0);
      window.setTimeout(() => {
        document.getElementById(VISUAL_SECTION_ID)?.scrollIntoView({ block: 'start' });
      }, 60);
      return;
    }

    activeSectionRef.current = resume.section;
    setMode('read');
    scheduleSave({ mode: 'read', section: resume.section }, 0);
    window.setTimeout(() => {
      document.getElementById(resume.section)?.scrollIntoView({ block: 'start' });
    }, 60);
  }

  function startFromTop() {
    const firstSection = READ_SECTIONS[0].id;
    setShowBanner(false);
    setResume(null);
    setMode('read');
    activeSectionRef.current = firstSection;
    scheduleSave({ mode: 'read', section: firstSection }, 0);
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'auto' }), 0);
  }

  function handleTabKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const order = ['read', 'visual'];
    let nextIndex = order.indexOf(mode);
    if (event.key === 'ArrowRight') nextIndex = (nextIndex + 1) % order.length;
    else if (event.key === 'ArrowLeft') nextIndex = (nextIndex - 1 + order.length) % order.length;
    else if (event.key === 'Home') nextIndex = 0;
    else nextIndex = order.length - 1;
    const nextMode = order[nextIndex];
    changeMode(nextMode);
    (nextMode === 'read' ? readTabRef : visualTabRef).current?.focus();
  }

  return (
    <div className="stack">
      {showBanner && resume ? (
        <section className={styles.resumeBanner} aria-label="Resume lesson">
          <div className={styles.resumeBody}>
            <p className={styles.resumeEyebrow}>Pick up where you left off</p>
            <p className={styles.resumeTitle}>You left off at {resume.label}</p>
            {resume.percent ? (
              <p className={styles.resumeMeta}>{resume.percent}% through this lesson</p>
            ) : null}
          </div>
          <div className={styles.resumeActions}>
            <button type="button" className="btn btn-primary btn-sm" onClick={continueFromResume}>
              Continue lesson
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={startFromTop}>
              Start from top
            </button>
          </div>
        </section>
      ) : null}

      <div
        className={styles.modeBar}
        role="tablist"
        aria-label="Lesson view"
        aria-orientation="horizontal"
      >
        <button
          type="button"
          role="tab"
          id={readTabId}
          ref={readTabRef}
          tabIndex={mode === 'read' ? 0 : -1}
          aria-selected={mode === 'read'}
          aria-controls={readPanelId}
          className={`${styles.modeButton} ${mode === 'read' ? styles.modeButtonActive : ''}`}
          onClick={() => changeMode('read')}
          onKeyDown={handleTabKeyDown}
        >
          <IconBook size={18} />
          Read lesson
        </button>
        <button
          type="button"
          role="tab"
          id={visualTabId}
          ref={visualTabRef}
          tabIndex={mode === 'visual' ? 0 : -1}
          aria-selected={mode === 'visual'}
          aria-controls={visualPanelId}
          className={`${styles.modeButton} ${mode === 'visual' ? styles.modeButtonActive : ''}`}
          onClick={() => changeMode('visual')}
          onKeyDown={handleTabKeyDown}
        >
          <IconEye size={18} />
          Visual mode
        </button>
      </div>

      <div role="tabpanel" id={readPanelId} aria-labelledby={readTabId} hidden={mode !== 'read'}>
        <ReadAloudButton text={speechText} />
        {readView}
      </div>
      <div
        role="tabpanel"
        id={visualPanelId}
        aria-labelledby={visualTabId}
        hidden={mode !== 'visual'}
      >
        <section className={styles.section} aria-labelledby={VISUAL_SECTION_ID}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionIcon} aria-hidden="true">
              <IconEye size={18} />
            </span>
            <h2 id={VISUAL_SECTION_ID}>Visual mode</h2>
          </div>
          <p className={styles.sectionLead}>
            Same idea, fewer words. Move through the diagrams one step at a time with Previous
            and Next.
          </p>
          <VisualSteps
            steps={visualSteps}
            index={visualStep}
            onIndexChange={handleVisualStepChange}
          />
        </section>
      </div>
    </div>
  );
}
