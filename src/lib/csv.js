const FORMULA_START = /^\s*[=+\-@]/;
const LEADING_CONTROL = /^[\t\r]/;

export function guardCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(text) || LEADING_CONTROL.test(text)) return `'${text}`;
  return text;
}

export function csvEscape(value) {
  const text = guardCsvCell(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers, rows) {
  const lines = [headers.map(csvEscape)];
  for (const row of rows) lines.push(row.map(csvEscape));
  return `${lines.map((cells) => cells.join(',')).join('\r\n')}\r\n`;
}

function isoDate(value) {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return '';
}

export const LEARNER_CSV_HEADERS = [
  'Name',
  'Email',
  'Role',
  'Status',
  'Completed topics',
  'Topic tests',
  'Entry quiz score',
  'Study time (seconds)',
  'Last active',
  'Joined',
];

export function buildLearnersCsv(learners) {
  const rows = learners.map((learner) => [
    learner.name ?? '',
    learner.email ?? '',
    learner.role === 'ADMIN' ? 'Admin' : 'Learner',
    learner.disabled ? 'Disabled' : 'Active',
    learner.completedTopics ?? 0,
    learner.testAttempts ?? 0,
    learner.entry?.score ?? '',
    learner.studySeconds ?? 0,
    isoDate(learner.lastActiveAt),
    isoDate(learner.createdAt),
  ]);
  return toCsv(LEARNER_CSV_HEADERS, rows);
}

export const ATTEMPT_CSV_HEADERS = [
  'User email',
  'User name',
  'Topic slug',
  'Topic title',
  'Score (%)',
  'Result',
  'Correct',
  'Total',
  'Started at',
  'Submitted at',
];

export function buildAttemptsCsv(attempts) {
  const rows = attempts.map((attempt) => [
    attempt.userEmail ?? '',
    attempt.userName ?? '',
    attempt.topicSlug ?? '',
    attempt.topicTitle ?? '',
    attempt.score ?? '',
    attempt.passed === true ? 'Passed' : attempt.passed === false ? 'Failed' : '',
    attempt.correctCount ?? '',
    attempt.totalCount ?? '',
    isoDate(attempt.startedAt),
    isoDate(attempt.submittedAt),
  ]);
  return toCsv(ATTEMPT_CSV_HEADERS, rows);
}
