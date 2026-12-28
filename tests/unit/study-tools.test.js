import { describe, expect, it } from 'vitest';
import {
  NOTE_MAX_LENGTH,
  isNoteDirty,
  normalizeNoteBody,
} from '../../src/lib/study-tools.js';

describe('study tools helpers', () => {
  it('keeps a 5000 character note limit', () => {
    expect(NOTE_MAX_LENGTH).toBe(5000);
  });

  it('trims outer whitespace but keeps internal line breaks', () => {
    expect(normalizeNoteBody('  first line\n\nsecond line  ')).toBe('first line\n\nsecond line');
  });

  it('detects changed notes while ignoring outer whitespace', () => {
    expect(isNoteDirty('  hello  ', 'hello')).toBe(false);
    expect(isNoteDirty('hello world', 'hello')).toBe(true);
    expect(isNoteDirty('', 'existing note')).toBe(true);
    expect(isNoteDirty('  ', '')).toBe(false);
  });

  it('treats missing values as empty notes', () => {
    expect(isNoteDirty(null, undefined)).toBe(false);
  });
});
