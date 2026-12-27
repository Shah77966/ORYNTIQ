const DATE_FORMAT = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

const DATE_TIME_FORMAT = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function parseDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = parseDate(value);
  return date ? DATE_FORMAT.format(date) : '—';
}

export function formatDateTime(value) {
  const date = parseDate(value);
  return date ? `${DATE_TIME_FORMAT.format(date)} UTC` : '—';
}
