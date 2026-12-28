import Link from 'next/link';
import { notFound } from 'next/navigation';
import BookmarkButton from '@/components/BookmarkButton.jsx';
import LessonNotes from '@/components/LessonNotes.jsx';
import LessonTabs from '@/components/LessonTabs.jsx';
import Markdown from '@/components/Markdown.jsx';
import MermaidDiagram from '@/components/MermaidDiagram.jsx';
import StudyHeartbeat from '@/components/StudyHeartbeat.jsx';
import VisualSteps from '@/components/VisualSteps.jsx';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBook,
  IconClipboard,
  IconClock,
  IconCode,
  IconExternal,
  IconEye,
  IconInfo,
  IconLayers,
  IconMap,
  IconSparkles,
  IconTarget,
} from '@/components/icons.jsx';
import styles from '@/components/Lesson.module.css';
import { getAreaName } from '@/lib/areas.js';
import { lessonContentSchema } from '@/lib/content-schema.js';
import { topicOrder } from '@/lib/curriculum.js';
import { prisma } from '@/lib/db.js';
import { buildPrerequisiteCards, getLessonPosition } from '@/lib/lesson-page.js';
import { getCurrentUser, requireUser } from '@/lib/session.js';

const LEVEL_LABELS = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const READ_SECTIONS = [
  { id: 'why-it-matters', label: 'Why it matters' },
  { id: 'simple-explanation', label: 'Simple explanation' },
  { id: 'go-deeper', label: 'Go deeper' },
  { id: 'diagram', label: 'Diagram' },
  { id: 'worked-example', label: 'Worked example' },
  { id: 'try-it', label: 'Try it yourself' },
  { id: 'common-mistakes', label: 'Common mistakes' },
  { id: 'glossary', label: 'Glossary' },
  { id: 'resources', label: 'Resources' },
];

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) return { title: 'Topic' };
  const topic = await prisma.topic.findUnique({
    where: { slug },
    select: { title: true, summary: true, status: true },
  });
  if (!topic || (topic.status !== 'PUBLISHED' && user.role !== 'ADMIN')) notFound();
  return { title: topic.title, description: topic.summary };
}

function SectionHeading({ id, icon: Icon, children }) {
  return (
    <div className={styles.sectionHeader}>
      <span className={styles.sectionIcon} aria-hidden="true">
        <Icon size={18} />
      </span>
      <h2 id={id}>{children}</h2>
    </div>
  );
}

function CodeBlock({ code }) {
  if (!code) return null;
  return (
    <div className={styles.codeBlock}>
      <span className={styles.codeLabel}>{code.language}</span>
      <pre><code>{code.content}</code></pre>
    </div>
  );
}

export default async function TopicPage({ params }) {
  const user = await requireUser();
  const { slug } = await params;

  const [topic, publishedTopics, completedProgress] = await Promise.all([
    prisma.topic.findUnique({
      where: { slug },
      select: {
        slug: true,
        title: true,
        area: true,
        level: true,
        minutes: true,
        summary: true,
        status: true,
        content: true,
        prerequisites: {
          select: {
            prerequisite: {
              select: { slug: true, title: true, status: true, summary: true, minutes: true },
            },
          },
        },
        bookmarks: {
          where: { userId: user.id },
          select: { createdAt: true },
        },
        notes: {
          where: { userId: user.id },
          select: { body: true, updatedAt: true },
        },
      },
    }),
    prisma.topic.findMany({
      where: { status: 'PUBLISHED' },
      select: { slug: true, title: true },
    }),
    prisma.topicProgress.findMany({
      where: { userId: user.id, completedAt: { not: null } },
      select: { topic: { select: { slug: true } } },
    }),
  ]);

  if (!topic) notFound();
  const isAdmin = user.role === 'ADMIN';
  if (topic.status !== 'PUBLISHED' && !isAdmin) notFound();

  const parsed = lessonContentSchema.safeParse(topic.content);
  if (!parsed.success) {
    return (
      <div className="stack">
        <header className="page-header">
          <div>
            <p className="eyebrow">{getAreaName(topic.area)}</p>
            <h1>{topic.title}</h1>
          </div>
        </header>
        <div className="card card-pad">
          <div className="alert alert-error" role="alert">
            <p>This lesson&apos;s content could not be loaded. An admin may need to re-seed it.</p>
          </div>
        </div>
      </div>
    );
  }

  const content = parsed.data;
  const bookmarked = topic.bookmarks.length > 0;
  const note = topic.notes[0] ?? null;
  const prerequisites = topic.prerequisites
    .map((item) => item.prerequisite)
    .filter((item) => item.status === 'PUBLISHED' || isAdmin)
    .sort((a, b) => topicOrder(a.slug) - topicOrder(b.slug));
  const completedSlugs = new Set(completedProgress.map((item) => item.topic.slug));
  const { cards: prerequisiteCards, completedCount: completedPrerequisiteCount } =
    buildPrerequisiteCards(prerequisites, completedSlugs);

  const orderedTopics = [...publishedTopics].sort(
    (a, b) => topicOrder(a.slug) - topicOrder(b.slug),
  );
  const {
    position,
    total: totalLessons,
    previousTopic,
    nextTopic,
  } = getLessonPosition(orderedTopics, topic.slug);

  const readView = (
    <div className="stack">
      <nav className={styles.outline} aria-label="On this page">
        <span className={styles.outlineLabel}>On this page</span>
        <div className={styles.outlineLinks}>
          {READ_SECTIONS.map((section) => (
            <a key={section.id} href={`#${section.id}`} className={styles.outlineLink}>
              {section.label}
            </a>
          ))}
        </div>
      </nav>

      <section className={styles.section} aria-labelledby="why-it-matters">
        <SectionHeading id="why-it-matters" icon={IconTarget}>
          Why it matters
        </SectionHeading>
        <Markdown className={styles.prose}>{content.whyItMatters.join('\n\n')}</Markdown>
      </section>

      <section className={styles.section} aria-labelledby="simple-explanation">
        <SectionHeading id="simple-explanation" icon={IconBook}>
          Simple explanation
        </SectionHeading>
        <Markdown className={styles.prose}>{content.simple.join('\n\n')}</Markdown>
      </section>

      <section className={styles.section} aria-labelledby="go-deeper">
        <SectionHeading id="go-deeper" icon={IconLayers}>
          Go deeper
        </SectionHeading>
        <Markdown className={styles.prose}>{content.deep.join('\n\n')}</Markdown>
      </section>

      <section className={styles.section} aria-labelledby="diagram">
        <SectionHeading id="diagram" icon={IconMap}>
          Diagram
        </SectionHeading>
        <MermaidDiagram code={content.diagram} label={`Diagram: ${topic.title}`} />
        <p className={styles.diagramCaption}>{content.diagramCaption}</p>
      </section>

      <section className={styles.section} aria-labelledby="worked-example">
        <SectionHeading id="worked-example" icon={IconCode}>
          Worked example
        </SectionHeading>
        <div className={styles.worked}>
          <h3>{content.workedExample.title}</h3>
          <p className={styles.scenario}>{content.workedExample.scenario}</p>
          <ol className={styles.steps}>
            {content.workedExample.steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
          <CodeBlock code={content.workedExample.code} />
          <div className={styles.result}>
            <Markdown className={styles.prose}>{content.workedExample.result}</Markdown>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="try-it">
        <SectionHeading id="try-it" icon={IconClipboard}>
          Try it yourself
        </SectionHeading>
        <Markdown className={styles.prose}>{content.exercise.prompt}</Markdown>
        <div className="stack">
          <CodeBlock code={content.exercise.starterCode} />
          <div>
            <details className={styles.details}>
              <summary>Show hints</summary>
              <ul className={styles.hintList}>
                {content.exercise.hints.map((hint, index) => (
                  <li key={index}>{hint}</li>
                ))}
              </ul>
            </details>
            <details className={styles.details}>
              <summary>Show solution</summary>
              <Markdown className={styles.prose}>{content.exercise.solution}</Markdown>
            </details>
          </div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="common-mistakes">
        <SectionHeading id="common-mistakes" icon={IconInfo}>
          Common mistakes
        </SectionHeading>
        <ol className={styles.mistakeList}>
          {content.mistakes.map((mistake, index) => (
            <li key={index}>{mistake}</li>
          ))}
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="glossary">
        <SectionHeading id="glossary" icon={IconSparkles}>
          Glossary
        </SectionHeading>
        <dl className={styles.glossaryGrid}>
          {content.glossary.map((item) => (
            <div key={item.term} className={styles.glossaryItem}>
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="resources">
        <SectionHeading id="resources" icon={IconExternal}>
          Resources to go further
        </SectionHeading>
        <ul className={styles.resources}>
          {content.resources.map((resource) => (
            <li key={resource.url} className={styles.resource}>
              <div className={styles.resourceMeta}>
                <span className="badge badge-accent">{resource.type}</span>
              </div>
              <a
                href={resource.url}
                className={styles.resourceLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                {resource.title}
                <IconExternal size={15} />
              </a>
              <p className={styles.resourceNote}>{resource.note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );

  const visualView = (
    <section className={styles.section} aria-labelledby="visual-mode">
      <SectionHeading id="visual-mode" icon={IconEye}>
        Visual mode
      </SectionHeading>
      <p className={styles.sectionLead}>
        Same idea, fewer words. Move through the diagrams one step at a time with Previous and
        Next.
      </p>
      <VisualSteps steps={content.visualSteps} />
    </section>
  );

  return (
    <article className="stack">
      <header>
        <nav className={styles.crumbs} aria-label="Breadcrumb">
          <Link href="/topics">Topics</Link>
          <span aria-hidden="true">/</span>
          <span>{getAreaName(topic.area)}</span>
        </nav>
        <h1>{topic.title}</h1>
        <p className="lead">{topic.summary}</p>
        <div className={styles.metaRow}>
          <span className="badge badge-primary">{getAreaName(topic.area)}</span>
          <span className="badge badge-accent">{LEVEL_LABELS[topic.level] ?? topic.level}</span>
          <span className="badge">
            <IconClock size={14} />
            {topic.minutes} min read
          </span>
          {position ? (
            <span className="badge">
              Lesson {position} of {totalLessons}
            </span>
          ) : null}
          {topic.status !== 'PUBLISHED' ? (
            <span className="badge badge-warning">Draft — admin preview</span>
          ) : null}
        </div>
        {prerequisites.length > 0 ? (
          <p className={styles.prereqs}>
            <span>Builds on:</span>
            {prerequisites.map((item) => (
              <Link
                key={item.slug}
                href={`/topics/${item.slug}`}
                className={styles.prereqLink}
              >
                {item.title}
              </Link>
            ))}
          </p>
        ) : null}
        <div className={styles.actions}>
          <BookmarkButton
            key={`bookmark-${topic.slug}`}
            slug={topic.slug}
            initialBookmarked={bookmarked}
          />
          <Link href={`/topics/${topic.slug}/test`} className="btn btn-primary">
            <IconClipboard size={17} />
            Take the topic test
          </Link>
          <Link href="/entry-quiz" className="btn btn-secondary">
            <IconTarget size={17} />
            Entry quiz
          </Link>
        </div>
      </header>

      <StudyHeartbeat slug={topic.slug} />

      {prerequisiteCards.length > 0 ? (
        <section className={styles.refresher} aria-labelledby="quick-refresher">
          <div className={styles.refresherHead}>
            <div>
              <p className={styles.refresherEyebrow}>Before you start</p>
              <h2 id="quick-refresher">Quick refresher</h2>
            </div>
            <span className="badge">
              {completedPrerequisiteCount} of {prerequisiteCards.length} passed
            </span>
          </div>
          <p className={styles.refresherLead}>
            This lesson builds on earlier ideas. Read a prerequisite first if it is new, or use
            these cards for a fast reminder.
          </p>
          <ul className={styles.refresherList}>
            {prerequisiteCards.map((item) => (
              <li key={item.slug} className={styles.refresherItem}>
                <div className={styles.refresherTop}>
                  <Link href={`/topics/${item.slug}`} className={styles.refresherTitle}>
                    {item.title}
                  </Link>
                  <span className={`badge ${item.completed ? 'badge-success' : ''}`}>
                    {item.completed ? 'Passed' : 'Not passed yet'}
                  </span>
                </div>
                <p className={styles.refresherSummary}>{item.summary}</p>
                <div className={styles.refresherMeta}>
                  <span>
                    <IconClock size={14} /> {item.minutes} min
                  </span>
                  <Link
                    href={`/topics/${item.slug}`}
                    className={styles.refresherLink}
                    aria-label={`Review prerequisite: ${item.title}`}
                  >
                    Review lesson
                    <IconArrowRight size={14} />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <LessonTabs readView={readView} visualView={visualView} />

      <LessonNotes
        key={`notes-${topic.slug}`}
        slug={topic.slug}
        initialNote={note?.body ?? ''}
      />

      {previousTopic || nextTopic ? (
        <nav className={styles.lessonNav} aria-label="Lesson navigation">
          {previousTopic ? (
            <Link
              href={`/topics/${previousTopic.slug}`}
              className={`${styles.lessonNavLink} ${styles.lessonNavPrev}`}
            >
              <span className={styles.lessonNavLabel}>
                <IconArrowLeft size={15} />
                Previous lesson
              </span>
              <span className={styles.lessonNavTitle}>{previousTopic.title}</span>
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
          {nextTopic ? (
            <Link
              href={`/topics/${nextTopic.slug}`}
              className={`${styles.lessonNavLink} ${styles.lessonNavNext}`}
            >
              <span className={styles.lessonNavLabel}>
                Next lesson
                <IconArrowRight size={15} />
              </span>
              <span className={styles.lessonNavTitle}>{nextTopic.title}</span>
            </Link>
          ) : (
            <span aria-hidden="true" />
          )}
        </nav>
      ) : null}

      <div>
        <Link href="/topics" className="btn btn-secondary">
          Back to all topics
        </Link>
      </div>
    </article>
  );
}
