export const NOTE_MAX_LENGTH = 5000;

export function normalizeNoteBody(value) {
  return value.trim();
}

export function isNoteDirty(draft, savedBody) {
  return (draft ?? '').trim() !== (savedBody ?? '');
}
