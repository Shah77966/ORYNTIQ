import { describe, expect, it } from 'vitest';
import { buildLessonSpeechText, splitSpeechText } from '../../src/lib/read-aloud.js';

describe('lesson read-aloud helpers', () => {
  it('builds clean speech text from lesson content and skips raw code', () => {
    const content = {
      whyItMatters: ['AI **matters** for [everyone](https://example.com).'],
      simple: ['A `model` learns from data.'],
      deep: ['Go deeper into the idea.'],
      diagram: 'flowchart LR A --> B',
      diagramCaption: 'A flow diagram shows the basic pipeline.',
      workedExample: {
        title: 'Sorting numbers',
        scenario: 'We sort a small list.',
        steps: ['Collect the numbers.', 'Compare and swap.'],
        code: { language: 'python', content: 'print("secret code")' },
        result: 'The list is sorted.',
      },
      exercise: {
        prompt: 'Try sorting `items`.',
        hints: ['Start with the smallest number.'],
        starterCode: { language: 'python', content: 'items = []' },
        solution: 'sort items',
      },
      mistakes: ['Skipping **data cleaning**.'],
      glossary: [{ term: 'Model', definition: 'A learned pattern.' }],
      resources: [
        {
          title: 'Visual guide',
          url: 'https://resources.example.com/guide',
          note: 'A helpful walkthrough.',
        },
      ],
    };

    const speech = buildLessonSpeechText(content, {
      title: 'AI Literacy',
      summary: 'A friendly introduction.',
    });

    expect(speech).toContain('AI Literacy\n\nA friendly introduction.');
    expect(speech).toContain('Why it matters. AI matters for everyone.');
    expect(speech).toContain('Simple explanation. A model learns from data.');
    expect(speech).toContain('Diagram. A flow diagram shows the basic pipeline.');
    expect(speech).toContain(
      'Worked example. Sorting numbers. We sort a small list. Step 1: Collect the numbers. Step 2: Compare and swap. The list is sorted. The lesson includes a code example on the page.',
    );
    expect(speech).toContain('Try it yourself. Try sorting items.');
    expect(speech).toContain('Common mistakes. Mistake 1: Skipping data cleaning.');
    expect(speech).toContain('Glossary. Model: A learned pattern.');
    expect(speech).toContain('Resources to go further. Visual guide. A helpful walkthrough.');
    expect(speech).not.toContain('**');
    expect(speech).not.toContain('[everyone]');
    expect(speech).not.toContain('https://example.com');
    expect(speech).not.toContain('https://resources.example.com/guide');
    expect(speech).not.toContain('print("secret code")');
    expect(speech).not.toContain('flowchart LR');
  });

  it('handles missing lesson content gracefully', () => {
    expect(buildLessonSpeechText(null)).toBe('');
    expect(buildLessonSpeechText({})).toBe('');
    expect(buildLessonSpeechText(null, { title: 'Just a title' })).toBe('Just a title');
  });

  it('returns no chunks for blank text', () => {
    expect(splitSpeechText('')).toEqual([]);
    expect(splitSpeechText('   \n\t  ')).toEqual([]);
    expect(splitSpeechText(null)).toEqual([]);
  });

  it('keeps short text as one chunk', () => {
    expect(splitSpeechText('One short sentence.')).toEqual(['One short sentence.']);
  });

  it('splits long text on sentence and word boundaries without losing words', () => {
    const text =
      'First sentence here. Second sentence is a little longer! Is this the third one? Fourth final sentence.';
    const chunks = splitSpeechText(text, 35);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(35);
      expect(chunk.trim()).toBe(chunk);
      expect(chunk.length).toBeGreaterThan(0);
    }
    expect(chunks.join(' ')).toBe(text.replace(/\s+/g, ' ').trim());
  });

  it('hard-splits a single word that is longer than the limit', () => {
    const chunks = splitSpeechText('a'.repeat(95), 20);

    expect(chunks).toEqual(['a'.repeat(20), 'a'.repeat(20), 'a'.repeat(20), 'a'.repeat(20), 'a'.repeat(15)]);
  });
});
