function serializeError(error) {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return error;
}

function write(level, event, fields = {}) {
  const entry = { ts: new Date().toISOString(), level, event, ...fields };
  let line;
  try {
    line = JSON.stringify(entry, (key, value) => {
      if (/password|token|secret|authorization|cookie/i.test(key)) return '[redacted]';
      if (value instanceof Error) return serializeError(value);
      return value;
    });
  } catch {
    line = JSON.stringify({ ts: entry.ts, level, event, note: 'unserializable fields' });
  }
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  info(event, fields) {
    write('info', event, fields);
  },
  warn(event, fields) {
    write('warn', event, fields);
  },
  error(event, fields) {
    write('error', event, fields);
  },
};
