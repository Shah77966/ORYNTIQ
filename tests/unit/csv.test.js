import { describe, expect, it } from 'vitest';
import {
  ATTEMPT_CSV_HEADERS,
  LEARNER_CSV_HEADERS,
  buildAttemptsCsv,
  buildLearnersCsv,
  csvEscape,
  guardCsvCell,
  toCsv,
} from '../../src/lib/csv.js';

describe('guardCsvCell', () => {
  it.each(['=1+1', '+cmd', '-2+3', '@SUM(A1)', '\t=1', '\r=1', ' =1+1'])(
    'prefixes dangerous cell %j with an apostrophe',
    (value) => {
      expect(guardCsvCell(value)).toBe(`'${value}`);
    },
  );

  it('leaves plain text, positive numbers and blanks alone', () => {
    expect(guardCsvCell('Ada Lovelace')).toBe('Ada Lovelace');
    expect(guardCsvCell(42)).toBe('42');
    expect(guardCsvCell(null)).toBe('');
    expect(guardCsvCell(undefined)).toBe('');
    expect(guardCsvCell('learn@example.com')).toBe('learn@example.com');
  });
});

describe('csvEscape', () => {
  it('quotes values with commas, quotes or newlines', () => {
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape('line 1\nline 2')).toBe('"line 1\nline 2"');
    expect(csvEscape('line 1\r\nline 2')).toBe('"line 1\r\nline 2"');
  });

  it('does not escape plain values', () => {
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape(7)).toBe('7');
  });

  it('quotes guarded values when needed', () => {
    expect(csvEscape('=HYPERLINK("http://x","click")')).toBe(
      '"\'=HYPERLINK(""http://x"",""click"")"',
    );
  });
});

describe('toCsv', () => {
  it('joins header and rows with CRLF and ends with a newline', () => {
    expect(toCsv(['Name', 'Score'], [['Ada', 100], ['Grace', 80]])).toBe(
      'Name,Score\r\nAda,100\r\nGrace,80\r\n',
    );
  });

  it('handles an empty row list', () => {
    expect(toCsv(['Name'], [])).toBe('Name\r\n');
  });
});

describe('buildLearnersCsv', () => {
  const joined = new Date('2026-01-02T03:04:05.000Z');
  const active = new Date('2026-02-03T04:05:06.000Z');

  it('writes a header row and learner rows', () => {
    const csv = buildLearnersCsv([
      {
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'LEARNER',
        disabled: false,
        completedTopics: 2,
        testAttempts: 3,
        entry: { score: 75 },
        studySeconds: 3660,
        lastActiveAt: active,
        createdAt: joined,
      },
      {
        name: null,
        email: 'admin@example.com',
        role: 'ADMIN',
        disabled: true,
        completedTopics: 0,
        testAttempts: 0,
        entry: null,
        studySeconds: 0,
        lastActiveAt: null,
        createdAt: joined,
      },
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe(LEARNER_CSV_HEADERS.join(','));
    expect(lines[1]).toBe(
      'Ada Lovelace,ada@example.com,Learner,Active,2,3,75,3660,2026-02-03T04:05:06.000Z,2026-01-02T03:04:05.000Z',
    );
    expect(lines[2]).toBe(
      ',admin@example.com,Admin,Disabled,0,0,,0,,2026-01-02T03:04:05.000Z',
    );
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('neutralizes formula injection and escapes commas in names', () => {
    const csv = buildLearnersCsv([
      {
        name: '=HYPERLINK("http://evil.example","click"), Doe',
        email: 'evil@example.com',
        role: 'LEARNER',
        disabled: false,
        completedTopics: 0,
        testAttempts: 0,
        entry: null,
        studySeconds: 0,
        lastActiveAt: null,
        createdAt: joined,
      },
    ]);
    const dataLine = csv.split('\r\n')[1];
    expect(dataLine.startsWith('"\'=HYPERLINK(""http://evil.example"",""click""), Doe",')).toBe(
      true,
    );
    expect(csv).toContain("'=HYPERLINK");
  });
});

describe('buildAttemptsCsv', () => {
  const started = new Date('2026-03-01T10:00:00.000Z');
  const submitted = new Date('2026-03-01T10:12:00.000Z');

  it('writes attempt rows with results and blank fields for missing values', () => {
    const csv = buildAttemptsCsv([
      {
        userEmail: 'ada@example.com',
        userName: 'Ada, Lovelace',
        topicSlug: 'math-basics',
        topicTitle: 'Math Basics for AI',
        score: 100,
        passed: true,
        correctCount: 5,
        totalCount: 5,
        startedAt: started,
        submittedAt: submitted,
      },
      {
        userEmail: 'grace@example.com',
        userName: '',
        topicSlug: 'python',
        topicTitle: 'Python for AI',
        score: '',
        passed: null,
        correctCount: '',
        totalCount: '',
        startedAt: started,
        submittedAt: null,
      },
    ]);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe(ATTEMPT_CSV_HEADERS.join(','));
    expect(lines[1]).toBe(
      'ada@example.com,"Ada, Lovelace",math-basics,Math Basics for AI,100,Passed,5,5,2026-03-01T10:00:00.000Z,2026-03-01T10:12:00.000Z',
    );
    expect(lines[2]).toBe(
      'grace@example.com,,python,Python for AI,,,,,2026-03-01T10:00:00.000Z,',
    );
  });
});
