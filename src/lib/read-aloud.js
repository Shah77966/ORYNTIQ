function plainText(value) {
  return String(value ?? '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/^[ \t]{0,3}(#{1,6}|>|[-*+]|\d+\.)[ \t]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function addSection(parts, label, values) {
  const cleaned = values.map((value) => plainText(value)).filter(Boolean);
  if (cleaned.length > 0) parts.push(`${label}. ${cleaned.join(' ')}`);
}

export function buildLessonSpeechText(content, { title = '', summary = '' } = {}) {
  const parts = [];
  const safe = content && typeof content === 'object' ? content : {};
  const list = (value) => (Array.isArray(value) ? value : []);

  if (plainText(title)) parts.push(plainText(title));
  if (plainText(summary)) parts.push(plainText(summary));

  addSection(parts, 'Why it matters', list(safe.whyItMatters));
  addSection(parts, 'Simple explanation', list(safe.simple));
  addSection(parts, 'Go deeper', list(safe.deep));
  if (plainText(safe.diagramCaption)) {
    addSection(parts, 'Diagram', [safe.diagramCaption]);
  }

  const worked = safe.workedExample && typeof safe.workedExample === 'object' ? safe.workedExample : null;
  if (worked) {
    const workedParts = [];
    const workedTitle = plainText(worked.title);
    if (workedTitle) {
      workedParts.push(/[.!?]$/.test(workedTitle) ? workedTitle : `${workedTitle}.`);
    }
    if (plainText(worked.scenario)) workedParts.push(plainText(worked.scenario));
    list(worked.steps).forEach((step, index) => {
      const cleanStep = plainText(step);
      if (cleanStep) workedParts.push(`Step ${index + 1}: ${cleanStep}`);
    });
    if (plainText(worked.result)) workedParts.push(plainText(worked.result));
    if (worked.code?.content && String(worked.code.content).trim()) {
      workedParts.push('The lesson includes a code example on the page.');
    }
    if (workedParts.length > 0) {
      parts.push(`Worked example. ${workedParts.join(' ')}`);
    }
  }

  const exercise = safe.exercise && typeof safe.exercise === 'object' ? safe.exercise : null;
  if (exercise && plainText(exercise.prompt)) {
    addSection(parts, 'Try it yourself', [exercise.prompt]);
  }

  const mistakes = list(safe.mistakes)
    .map((mistake) => plainText(mistake))
    .filter(Boolean);
  if (mistakes.length > 0) {
    parts.push(
      `Common mistakes. ${mistakes
        .map((mistake, index) => `Mistake ${index + 1}: ${mistake}`)
        .join(' ')}`,
    );
  }

  const glossary = list(safe.glossary)
    .map((item) => {
      if (!item || typeof item !== 'object') return '';
      const term = plainText(item.term);
      const definition = plainText(item.definition);
      return term && definition ? `${term}: ${definition}` : '';
    })
    .filter(Boolean);
  if (glossary.length > 0) {
    parts.push(`Glossary. ${glossary.join(' ')}`);
  }

  const resources = list(safe.resources)
    .map((resource) => {
      if (!resource || typeof resource !== 'object') return '';
      const name = plainText(resource.title);
      const note = plainText(resource.note);
      if (name && note) return `${name}. ${note}`;
      return name || note;
    })
    .filter(Boolean);
  if (resources.length > 0) {
    parts.push(`Resources to go further. ${resources.join(' ')}`);
  }

  return parts.join('\n\n');
}

export function splitSpeechText(text, maxLength = 220) {
  const normalized = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  const limit = Number.isFinite(maxLength) ? Math.max(20, Math.trunc(maxLength)) : 220;
  const sentenceMatches = normalized.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [normalized];
  const sentences = sentenceMatches.map((sentence) => sentence.trim()).filter(Boolean);
  const chunks = [];
  let buffer = '';

  function flushBuffer() {
    if (!buffer) return;
    chunks.push(buffer);
    buffer = '';
  }

  function breakLongSentence(sentence) {
    const words = sentence.split(' ').filter(Boolean);
    let line = '';
    for (const word of words) {
      if (line && line.length + 1 + word.length > limit) {
        chunks.push(line);
        line = '';
      }
      if (word.length > limit) {
        if (line) {
          chunks.push(line);
          line = '';
        }
        for (let index = 0; index < word.length; index += limit) {
          chunks.push(word.slice(index, index + limit));
        }
        continue;
      }
      line = line ? `${line} ${word}` : word;
    }
    if (line) chunks.push(line);
  }

  for (const sentence of sentences) {
    if (buffer && buffer.length + 1 + sentence.length > limit) {
      flushBuffer();
    }
    if (sentence.length > limit) {
      flushBuffer();
      breakLongSentence(sentence);
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    }
  }
  flushBuffer();
  return chunks;
}
