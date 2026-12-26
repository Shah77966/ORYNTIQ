'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AREAS, getAreaName } from '@/lib/areas.js';
import {
  IconArrowRight,
  IconBook,
  IconClipboard,
  IconClock,
  IconSearch,
} from './icons.jsx';
import styles from './TopicsBrowser.module.css';

const LEVEL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export default function TopicsBrowser({ topics }) {
  const [query, setQuery] = useState('');
  const [area, setArea] = useState('all');

  const presentAreas = AREAS.filter((item) => topics.some((topic) => topic.area === item.id));
  const needle = query.trim().toLowerCase();

  const filtered = topics.filter((topic) => {
    if (area !== 'all' && topic.area !== area) return false;
    if (!needle) return true;
    const haystack = [
      topic.title,
      topic.summary,
      getAreaName(topic.area),
      LEVEL_LABELS[topic.level] ?? topic.level,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(needle);
  });

  const hasFilters = needle.length > 0 || area !== 'all';

  function clearFilters() {
    setQuery('');
    setArea('all');
  }

  if (topics.length === 0) {
    return (
      <div className="card card-pad">
        <div className="empty-state">
          <span className="empty-icon">
            <IconBook size={26} />
          </span>
          <h2>No topics are published yet</h2>
          <p>
            Lessons appear here after content is seeded. If you run this site yourself, run{' '}
            <code>npm run db:seed</code> and refresh this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={`card card-pad ${styles.controls}`}>
        <div className={styles.searchField}>
          <label htmlFor="topic-search" className="label">
            Search topics
          </label>
          <div className={styles.searchInputWrap}>
            <span className={styles.searchIcon} aria-hidden="true">
              <IconSearch size={18} />
            </span>
            <input
              id="topic-search"
              type="search"
              className={`input ${styles.searchInput}`}
              placeholder="Try 'vectors', 'agents' or 'python'"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
          </div>
        </div>

        <div className={styles.filters} role="group" aria-label="Filter by area">
          <button
            type="button"
            className={`${styles.filterChip} ${area === 'all' ? styles.filterChipActive : ''}`}
            aria-pressed={area === 'all'}
            onClick={() => setArea('all')}
          >
            All areas
          </button>
          {presentAreas.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`${styles.filterChip} ${area === item.id ? styles.filterChipActive : ''}`}
              aria-pressed={area === item.id}
              onClick={() => setArea(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className={styles.resultRow}>
          <p className="small muted" style={{ margin: 0 }} aria-live="polite">
            Showing {filtered.length} of {topics.length} topics
          </p>
          {hasFilters ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card card-pad">
          <div className="empty-state">
            <span className="empty-icon">
              <IconSearch size={24} />
            </span>
            <h2>No topics match your filters</h2>
            <p>Try a shorter search word, or clear the filters to see every lesson again.</p>
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.grid}>
          {filtered.map((topic) => (
            <article key={topic.slug} className={`card card-pad card-hover ${styles.card}`}>
              <div className={styles.cardTop}>
                <span className="badge badge-primary">{getAreaName(topic.area)}</span>
                <span className="badge badge-accent">
                  {LEVEL_LABELS[topic.level] ?? topic.level}
                </span>
              </div>
              <h2 className={styles.cardTitle}>
                <Link href={`/topics/${topic.slug}`} className={styles.titleLink}>
                  {topic.title}
                </Link>
              </h2>
              <p className={styles.summary}>{topic.summary}</p>
              <div className={styles.meta}>
                <span className={styles.metaItem}>
                  <IconClock size={15} />
                  {topic.minutes} min read
                </span>
                <span className={styles.metaItem}>
                  <IconClipboard size={15} />
                  {topic.questionCount} quiz questions
                </span>
              </div>
              {topic.prerequisites.length > 0 ? (
                <p className={styles.prereq}>
                  Builds on: {topic.prerequisites.map((item) => item.title).join(', ')}
                </p>
              ) : (
                <p className={styles.prereq}>No prerequisite topics. A good place to start.</p>
              )}
              <div className={styles.cardFooter}>
                <Link
                  href={`/topics/${topic.slug}`}
                  className={styles.startLink}
                  aria-label={`Open lesson: ${topic.title}`}
                >
                  Open lesson
                  <IconArrowRight size={16} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
