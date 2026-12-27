'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AREAS } from '@/lib/areas.js';
import { putJson } from '@/lib/fetch-json.js';
import { IconArrowLeft, IconCheck } from './icons.jsx';
import styles from './Admin.module.css';

const LEVELS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

const JSON_FIELDS = [
  {
    key: 'whyItMatters',
    label: 'Why it matters',
    hint: 'JSON array of paragraphs (strings). At least one.',
  },
  {
    key: 'simple',
    label: 'Simple explanation',
    hint: 'JSON array of paragraphs (strings). At least two.',
  },
  {
    key: 'deep',
    label: 'Go deeper',
    hint: 'JSON array of paragraphs (strings). At least two.',
  },
  {
    key: 'workedExample',
    label: 'Worked example',
    hint: 'JSON object: { title, scenario, steps: [strings], code?: { language, content }, result }.',
  },
  {
    key: 'exercise',
    label: 'Try it yourself',
    hint: 'JSON object: { prompt, starterCode?: { language, content }, hints: [strings], solution }.',
  },
  {
    key: 'mistakes',
    label: 'Common mistakes',
    hint: 'JSON array of strings. At least four.',
  },
  {
    key: 'diagram',
    label: 'Diagram',
    hint: 'JSON string with Mermaid diagram source.',
  },
  {
    key: 'diagramCaption',
    label: 'Diagram caption',
    hint: 'JSON string.',
  },
  {
    key: 'visualSteps',
    label: 'Visual steps',
    hint: 'JSON array of { title, description, diagram }.',
  },
  {
    key: 'glossary',
    label: 'Glossary',
    hint: 'JSON array of { term, definition }. At least five.',
  },
  {
    key: 'resources',
    label: 'Resources',
    hint: 'JSON array of { title, url, type, note }. Three to six HTTPS links.',
  },
];

const QUIZ_FIELD = {
  key: 'quiz',
  label: 'Quiz questions',
  hint: 'JSON array of { id, question, choices: [strings], answer, explanation }. At least ten.',
};

function pretty(value) {
  return JSON.stringify(value, null, 2);
}

function fieldMessages(fieldErrors, field) {
  return Object.entries(fieldErrors)
    .filter(([key]) => key === field || key.startsWith(`${field}.`))
    .map(([key, message]) => ({
      key,
      message: key === field ? message : `${key.slice(field.length + 1)}: ${message}`,
    }));
}

function hasError(fieldErrors, field) {
  return Object.keys(fieldErrors).some((key) => key === field || key.startsWith(`${field}.`));
}

function FieldErrors({ fieldErrors, field }) {
  const messages = fieldMessages(fieldErrors, field);
  if (messages.length === 0) return null;
  return (
    <ul className={styles.fieldErrors} role="alert">
      {messages.map((item) => (
        <li key={item.key}>{item.message}</li>
      ))}
    </ul>
  );
}

export default function ContentEditor({ topic }) {
  const router = useRouter();
  const { slug } = topic;
  const [status, setStatus] = useState(topic.status);
  const [meta, setMeta] = useState({
    title: topic.lesson.title ?? '',
    area: topic.lesson.area ?? '',
    level: topic.lesson.level ?? '',
    minutes: String(topic.lesson.minutes ?? ''),
    summary: topic.lesson.summary ?? '',
  });
  const [sections, setSections] = useState(() => {
    const initial = {};
    for (const field of JSON_FIELDS) initial[field.key] = pretty(topic.lesson[field.key]);
    initial.quiz = pretty(topic.quiz);
    return initial;
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  function updateMeta(key, value) {
    setMeta((current) => ({ ...current, [key]: value }));
  }

  function updateSection(key, value) {
    setSections((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setFormError('');
    setSaveMessage('');
    setFieldErrors({});

    const payload = {
      title: meta.title,
      area: meta.area,
      level: meta.level,
      minutes: meta.minutes === '' ? null : Number(meta.minutes),
      summary: meta.summary,
      status,
    };
    const parseErrors = {};
    for (const field of JSON_FIELDS) {
      try {
        payload[field.key] = JSON.parse(sections[field.key]);
      } catch {
        parseErrors[field.key] = 'Invalid JSON. Check quotes, commas and brackets.';
      }
    }
    try {
      payload.quiz = JSON.parse(sections.quiz);
    } catch {
      parseErrors.quiz = 'Invalid JSON. Check quotes, commas and brackets.';
    }
    if (Object.keys(parseErrors).length > 0) {
      setFieldErrors(parseErrors);
      setFormError('Some sections are not valid JSON. Fix them and save again.');
      setSaving(false);
      return;
    }

    try {
      const data = await putJson(`/api/admin/content/${slug}`, payload);
      if (data?.topic?.status) setStatus(data.topic.status);
      setSaveMessage('Saved. Learners see these changes on their next page load.');
      router.refresh();
    } catch (err) {
      setFormError(err.message || 'Could not save the lesson. Please try again.');
      if (err.fields) setFieldErrors(err.fields);
    } finally {
      setSaving(false);
    }
  }

  const draftPrerequisites = topic.prerequisites.filter(
    (prerequisite) => prerequisite.status !== 'PUBLISHED',
  );

  return (
    <form className={styles.editorForm} onSubmit={handleSubmit} noValidate>
      <div className={styles.formActions}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <IconCheck size={17} />
          )}
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <Link href="/admin/content" className="btn btn-secondary">
          <IconArrowLeft size={16} />
          Back to content
        </Link>
        {saveMessage ? (
          <span className="text-success small" role="status">
            {saveMessage}
          </span>
        ) : null}
      </div>

      {formError ? (
        <div className="alert alert-error" role="alert">
          <p>{formError}</p>
        </div>
      ) : null}
      {saveMessage ? (
        <div className="alert alert-success" role="status">
          <p>{saveMessage}</p>
        </div>
      ) : null}
      {draftPrerequisites.length > 0 && status === 'PUBLISHED' ? (
        <div className="alert alert-warning" role="status">
          <p>
            This lesson is published, but these prerequisites are not published yet:{' '}
            {draftPrerequisites.map((item) => item.title).join(', ')}.
          </p>
        </div>
      ) : null}

      <section className="card card-pad stack" aria-labelledby="editor-settings-title">
        <div>
          <h2 id="editor-settings-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Lesson settings
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Shown on the topics list and at the top of the lesson.
          </p>
        </div>
        <div className={styles.formGrid}>
          <div className={`${styles.field} ${styles.full}`}>
            <label className="label" htmlFor="content-title">
              Title
            </label>
            <input
              id="content-title"
              className="input"
              type="text"
              value={meta.title}
              onChange={(event) => updateMeta('title', event.target.value)}
              aria-invalid={hasError(fieldErrors, 'title') || undefined}
              maxLength={140}
            />
            <FieldErrors fieldErrors={fieldErrors} field="title" />
          </div>

          <div className={styles.field}>
            <label className="label" htmlFor="content-area">
              Area
            </label>
            <select
              id="content-area"
              className="select"
              value={meta.area}
              onChange={(event) => updateMeta('area', event.target.value)}
              aria-invalid={hasError(fieldErrors, 'area') || undefined}
            >
              <option value="">Choose an area</option>
              {AREAS.map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
            <FieldErrors fieldErrors={fieldErrors} field="area" />
          </div>

          <div className={styles.field}>
            <label className="label" htmlFor="content-level">
              Level
            </label>
            <select
              id="content-level"
              className="select"
              value={meta.level}
              onChange={(event) => updateMeta('level', event.target.value)}
              aria-invalid={hasError(fieldErrors, 'level') || undefined}
            >
              <option value="">Choose a level</option>
              {LEVELS.map((level) => (
                <option key={level.value} value={level.value}>
                  {level.label}
                </option>
              ))}
            </select>
            <FieldErrors fieldErrors={fieldErrors} field="level" />
          </div>

          <div className={styles.field}>
            <label className="label" htmlFor="content-minutes">
              Minutes
            </label>
            <input
              id="content-minutes"
              className="input"
              type="number"
              min={5}
              max={180}
              step={1}
              value={meta.minutes}
              onChange={(event) => updateMeta('minutes', event.target.value)}
              aria-invalid={hasError(fieldErrors, 'minutes') || undefined}
            />
            <FieldErrors fieldErrors={fieldErrors} field="minutes" />
          </div>

          <div className={styles.field}>
            <label className="label" htmlFor="content-status">
              Publishing status
            </label>
            <select
              id="content-status"
              className="select"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="PUBLISHED">Published — visible to learners</option>
              <option value="DRAFT">Draft — admin preview only</option>
            </select>
            <p className="help">
              A published lesson cannot be unpublished while published topics need it as a
              prerequisite.
            </p>
            <FieldErrors fieldErrors={fieldErrors} field="status" />
          </div>

          <div className={`${styles.field} ${styles.full}`}>
            <label className="label" htmlFor="content-summary">
              Summary
            </label>
            <textarea
              id="content-summary"
              className="textarea"
              rows={3}
              value={meta.summary}
              onChange={(event) => updateMeta('summary', event.target.value)}
              aria-invalid={hasError(fieldErrors, 'summary') || undefined}
              maxLength={320}
            />
            <FieldErrors fieldErrors={fieldErrors} field="summary" />
          </div>
        </div>
      </section>

      <section className="card card-pad stack" aria-labelledby="editor-content-title">
        <div>
          <h2 id="editor-content-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Lesson content
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Edit the JSON for each section. The save is checked against the lesson rules: at
            least 1200 words across why it matters, simple explanation and go deeper, with all
            required sections filled in.
          </p>
        </div>

        {JSON_FIELDS.map((field) => {
          const value = sections[field.key] ?? '';
          const rows = Math.min(22, Math.max(6, value.split('\n').length + 1));
          return (
            <div key={field.key} className={styles.jsonField}>
              <div className={styles.jsonLabel}>
                <label className="label" htmlFor={`content-${field.key}`}>
                  {field.label}
                </label>
                <span className="help">{field.hint}</span>
              </div>
              <textarea
                id={`content-${field.key}`}
                className={`textarea input-mono ${styles.codeArea}`}
                rows={rows}
                value={value}
                onChange={(event) => updateSection(field.key, event.target.value)}
                aria-invalid={hasError(fieldErrors, field.key) || undefined}
                spellCheck={false}
              />
              <FieldErrors fieldErrors={fieldErrors} field={field.key} />
            </div>
          );
        })}

        <div className={styles.jsonField}>
          <div className={styles.jsonLabel}>
            <label className="label" htmlFor="content-quiz">
              {QUIZ_FIELD.label}
            </label>
            <span className="help">{QUIZ_FIELD.hint}</span>
          </div>
          <textarea
            id="content-quiz"
            className={`textarea input-mono ${styles.codeArea}`}
            rows={Math.min(28, Math.max(10, (sections.quiz ?? '').split('\n').length + 1))}
            value={sections.quiz ?? ''}
            onChange={(event) => updateSection('quiz', event.target.value)}
            aria-invalid={hasError(fieldErrors, 'quiz') || undefined}
            spellCheck={false}
          />
          <FieldErrors fieldErrors={fieldErrors} field="quiz" />
        </div>
      </section>

      <section className="card card-pad stack" aria-labelledby="editor-relations-title">
        <div>
          <h2 id="editor-relations-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Prerequisites and dependents
          </h2>
          <p className="muted small" style={{ margin: '0.25rem 0 0' }}>
            Prerequisites come from the content files and cannot be changed here.
          </p>
        </div>
        <div className={styles.twoCol}>
          <div>
            <h3 style={{ margin: '0 0 0.4rem', fontSize: '0.95rem' }}>Builds on</h3>
            {topic.prerequisites.length === 0 ? (
              <p className="muted small" style={{ margin: 0 }}>
                No prerequisites.
              </p>
            ) : (
              <div className={styles.tagRow}>
                {topic.prerequisites.map((item) => (
                  <span key={item.slug} className="badge">
                    {item.title}
                    {item.status !== 'PUBLISHED' ? ' (draft)' : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 style={{ margin: '0 0 0.4rem', fontSize: '0.95rem' }}>Needed by</h3>
            {topic.dependents.length === 0 ? (
              <p className="muted small" style={{ margin: 0 }}>
                No topics depend on this lesson yet.
              </p>
            ) : (
              <div className={styles.tagRow}>
                {topic.dependents.map((item) => (
                  <span key={item.slug} className="badge">
                    {item.title}
                    {item.status !== 'PUBLISHED' ? ' (draft)' : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className={styles.formActions}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <IconCheck size={17} />
          )}
          {saving ? 'Saving...' : 'Save changes'}
        </button>
        <Link href="/admin/content" className="btn btn-secondary">
          <IconArrowLeft size={16} />
          Back to content
        </Link>
      </div>
    </form>
  );
}
