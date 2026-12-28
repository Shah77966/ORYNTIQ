import Link from 'next/link';
import Logo from '@/components/Logo.jsx';
import ThemeToggle from '@/components/ThemeToggle.jsx';
import { AREAS } from '@/lib/areas.js';
import { TOPIC_SEQUENCE } from '@/lib/curriculum.js';
import { getCurrentUser } from '@/lib/session.js';
import {
  IconArrowRight,
  IconCheck,
  IconClipboard,
  IconEye,
  IconLayers,
  IconSearch,
  IconSparkles,
  IconTarget,
} from '@/components/icons.jsx';
import styles from './Landing.module.css';

const STEPS = [
  {
    title: 'Take the entry quiz',
    text: 'Answer a few questions in every area. Pick "I don\'t know" when you are unsure. We show your strong and weak areas.',
  },
  {
    title: 'Study short lessons',
    text: 'Each lesson uses simple English. You get a diagram, a worked example, a small exercise and a visual mode.',
  },
  {
    title: 'Pass the topic test',
    text: 'Each test has 5 questions. You need 80% to pass. Every answer comes with a clear explanation.',
  },
  {
    title: 'Follow a track or roadmap',
    text: 'Start with a guided track, or pick a goal like "Build a RAG app". We order the lessons and track your progress.',
  },
];

const FEATURES = [
  {
    icon: IconEye,
    title: 'Visual mode',
    text: 'Turn any topic into step-by-step diagrams with plain text that explains each step.',
  },
  {
    icon: IconTarget,
    title: 'Progress you can see',
    text: 'Completion, scores, weak areas, a daily streak and the next best topic to study.',
  },
  {
    icon: IconLayers,
    title: 'Guided tracks and roadmaps',
    text: 'Follow a ready-made path, or build a private roadmap from a goal and share it with a link.',
  },
  {
    icon: IconSearch,
    title: 'Find any topic fast',
    text: 'Search all topics and filter by area. Start from the basics or jump to agents.',
  },
  {
    icon: IconClipboard,
    title: 'Honest tests',
    text: 'Tests are graded on the server. You never see the answers until you submit.',
  },
  {
    icon: IconSparkles,
    title: 'Plain language',
    text: 'Every technical word is explained the first time it appears and added to a glossary.',
  },
];

const PATH_PREVIEW = [
  { title: 'Math basics', sub: 'Vectors, probability, gradients', state: 'done' },
  { title: 'Python for AI', sub: 'Data, loops, NumPy, APIs', state: 'done' },
  { title: 'Machine learning', sub: 'Features, loss, overfitting', state: 'active' },
  { title: 'Transformers', sub: 'Attention and tokens', state: 'todo' },
  { title: 'RAG', sub: 'Retrieval, embeddings, answers', state: 'todo' },
];

export default async function LandingPage() {
  const user = await getCurrentUser();
  const primaryHref = user ? '/dashboard' : '/signup';
  const primaryLabel = user ? 'Go to dashboard' : 'Create a free account';

  return (
    <>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Logo />
          <div className={styles.headerActions}>
            <ThemeToggle label={false} />
            {user ? (
              <Link href="/dashboard" className="btn btn-primary btn-sm">
                Dashboard
              </Link>
            ) : (
              <>
                <Link href="/signin" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link href="/signup" className="btn btn-primary btn-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroCopy}>
          <p className="eyebrow">From first principles to production</p>
          <h1 id="hero-title">
            Learn AI, one clear step at a time. <em>From math basics to AI agents.</em>
          </h1>
          <p className="lead">
            ORYNTIQ is a guided path for real understanding. Take a short entry quiz. Study
            simple lessons with diagrams. Pass topic tests. Follow a guided track or build a
            roadmap from where you are to where you want to be.
          </p>
          <div className={styles.heroActions}>
            <Link href={primaryHref} className="btn btn-primary btn-lg">
              {primaryLabel}
              <IconArrowRight size={18} />
            </Link>
            {user ? null : (
              <Link href="/signin" className="btn btn-secondary btn-lg">
                I already have an account
              </Link>
            )}
          </div>
          <p className={styles.heroNote}>
            Free to use. Works on your phone. Light and dark themes. No prior AI knowledge needed.
          </p>
        </div>

        <aside className={styles.pathCard} aria-label="Example learning path">
          <div className={styles.pathHead}>
            <div>
              <p className={styles.pathTitle}>Your learning path</p>
              <p className={styles.pathMeta}>Goal: Build a RAG app</p>
            </div>
            <span className="badge badge-primary">Step 3 of 5</span>
          </div>
          <ol className={styles.pathList}>
            {PATH_PREVIEW.map((item, index) => (
              <li
                key={item.title}
                className={`${styles.pathItem} ${
                  item.state === 'active' ? styles.pathItemActive : ''
                } ${item.state === 'done' ? styles.pathItemDone : ''}`}
              >
                <span className={styles.pathDot} aria-hidden="true">
                  {item.state === 'done' ? <IconCheck size={15} /> : index + 1}
                </span>
                <span className={styles.pathItemText}>
                  <span className={styles.pathItemTitle}>{item.title}</span>
                  <span className={styles.pathItemSub}>{item.sub}</span>
                </span>
                {item.state === 'active' ? (
                  <span className={`badge badge-primary ${styles.pathBadge}`}>Continue</span>
                ) : null}
                {item.state === 'done' ? (
                  <span className={`badge badge-success ${styles.pathBadge}`}>Passed</span>
                ) : null}
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <section className={styles.stats} aria-label="Platform highlights">
        <div className={styles.stat}>
          <div className={styles.statValue}>{TOPIC_SEQUENCE.length}</div>
          <div className={styles.statLabel}>In-depth topics</div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statValue}>8</div>
          <div className={styles.statLabel}>Connected areas</div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statValue}>10+</div>
          <div className={styles.statLabel}>Quiz questions per topic</div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statValue}>80%</div>
          <div className={styles.statLabel}>Pass mark that proves understanding</div>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="how-title">
        <div className={styles.sectionHead}>
          <p className="eyebrow">How it works</p>
          <h2 id="how-title">A simple loop: check, learn, test, follow</h2>
          <p>You always know what to do next. No guessing, no giant unread book.</p>
        </div>
        <div className={styles.steps}>
          {STEPS.map((step, index) => (
            <article key={step.title} className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                {index + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="areas-title">
        <div className={styles.sectionHead}>
          <p className="eyebrow">The map</p>
          <h2 id="areas-title">Eight areas, one connected path</h2>
          <p>
            Each topic lists its prerequisites. Roadmaps use them to put topics in a sensible
            order, and they never loop back on themselves.
          </p>
        </div>
        <div className={styles.areasGrid}>
          {AREAS.map((area, index) => (
            <article key={area.id} className={styles.areaCard}>
              <span className={styles.areaIndex} aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div>
                <h3>{area.name}</h3>
                <p>{area.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="features-title">
        <div className={styles.sectionHead}>
          <p className="eyebrow">Built for learners</p>
          <h2 id="features-title">Everything you need to keep going</h2>
        </div>
        <div className={styles.features}>
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className={styles.feature}>
                <span className={styles.featureIcon} aria-hidden="true">
                  <Icon size={20} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles.cta} aria-labelledby="cta-title">
        <div className={styles.ctaInner}>
          <div>
            <h2 id="cta-title">Start with a two-minute check</h2>
            <p>
              The entry quiz shows your strong and weak areas and tells you exactly where to start.
            </p>
          </div>
          <div className={styles.ctaActions}>
            <Link href={primaryHref} className={`btn btn-lg ${styles.ctaPrimary}`}>
              {primaryLabel}
              <IconArrowRight size={18} />
            </Link>
            {!user ? (
              <Link href="/signin" className={`btn btn-lg ${styles.ctaSecondary}`}>
                Sign in
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>ORYNTIQ · A Smarter Path to Knowledge.</span>
        <span className={styles.footerLinks}>
          {user ? (
            <Link href="/dashboard">Dashboard</Link>
          ) : (
            <>
              <Link href="/signin">Sign in</Link>
              <Link href="/signup">Create account</Link>
            </>
          )}
        </span>
      </footer>
    </>
  );
}
