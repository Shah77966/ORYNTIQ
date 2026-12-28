import http from 'node:http';
import { SMTPServer } from 'smtp-server';
import { E2E_SMTP_PORT, E2E_SMTP_HTTP_PORT } from './e2e-env.mjs';

const messages = [];
let nextId = 1;

function splitHeaders(raw) {
  const match = /\r?\n\r?\n/.exec(raw);
  if (!match) return { headers: {}, body: raw };
  const headerBlock = raw.slice(0, match.index);
  const body = raw.slice(match.index + match[0].length);
  const headers = {};
  let current = null;
  for (const line of headerBlock.split(/\r?\n/)) {
    if (/^[ \t]/.test(line) && current) {
      headers[current] += ` ${line.trim()}`;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    current = line.slice(0, colon).trim().toLowerCase();
    headers[current] = line.slice(colon + 1).trim();
  }
  return { headers, body };
}

function decodeTransfer(body, encoding) {
  const normalized = String(encoding || '7bit').toLowerCase();
  if (normalized === 'base64') {
    return Buffer.from(body.replace(/\s+/g, ''), 'base64').toString('utf8');
  }
  if (normalized === 'quoted-printable') {
    return body
      .replace(/=\r?\n/g, '')
      .replace(/=([0-9A-Fa-f]{2})/g, (_match, hex) =>
        String.fromCharCode(parseInt(hex, 16)),
      );
  }
  return body;
}

function collectParts(raw, collected = { text: [], html: [] }) {
  const { headers, body } = splitHeaders(raw);
  const contentType = headers['content-type'] || 'text/plain';
  if (contentType.toLowerCase().startsWith('multipart/')) {
    const boundaryMatch = /boundary="?([^";]+)"?/i.exec(contentType);
    if (boundaryMatch) {
      const boundary = boundaryMatch[1];
      const pieces = body.split(`--${boundary}`);
      for (const piece of pieces.slice(1)) {
        if (piece.startsWith('--')) break;
        const cleaned = piece.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
        if (cleaned.trim()) collectParts(cleaned, collected);
      }
      return collected;
    }
  }
  const decoded = decodeTransfer(body, headers['content-transfer-encoding']);
  if (contentType.toLowerCase().startsWith('text/html')) collected.html.push(decoded);
  else collected.text.push(decoded);
  return collected;
}

function decodeHeader(value) {
  return String(value || '')
    .replace(/=\?([^?]+)\?([bqBQ])\?([^?]+)\?=/g, (_match, _charset, encoding, text) => {
      if (encoding.toLowerCase() === 'b') return Buffer.from(text, 'base64').toString('utf8');
      return text
        .replace(/_/g, ' ')
        .replace(/=([0-9A-Fa-f]{2})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
    })
    .trim();
}

function parseMessage(raw) {
  const { headers } = splitHeaders(raw);
  const parts = collectParts(raw);
  const to = decodeHeader(headers.to || '');
  const from = decodeHeader(headers.from || '');
  return {
    from,
    to,
    subject: decodeHeader(headers.subject || ''),
    text: parts.text.join('\n'),
    html: parts.html.join('\n'),
  };
}

const smtpServer = new SMTPServer({
  authOptional: true,
  hideSTARTTLS: true,
  logger: false,
  onData(stream, session, callback) {
    const chunks = [];
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', (error) => callback(error));
    stream.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const parsed = parseMessage(raw);
      messages.push({
        id: nextId++,
        receivedAt: new Date().toISOString(),
        envelopeFrom: session.envelope.mailFrom?.address ?? '',
        envelopeTo: (session.envelope.rcptTo ?? []).map((entry) => entry.address),
        ...parsed,
      });
      callback(null, 'OK: message captured');
    });
  },
});

const httpServer = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  if (url.pathname === '/health') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ ok: true, messages: messages.length }));
    return;
  }
  if (url.pathname === '/messages' && request.method === 'GET') {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ messages }));
    return;
  }
  if (url.pathname === '/messages' && request.method === 'DELETE') {
    messages.length = 0;
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ ok: true }));
    return;
  }
  response.writeHead(404, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ error: 'not found' }));
});

smtpServer.on('error', (error) => {
  console.error(`[e2e-smtp] server error: ${error.message}`);
});

smtpServer.listen(E2E_SMTP_PORT, '127.0.0.1', () => {
  httpServer.listen(E2E_SMTP_HTTP_PORT, '127.0.0.1', () => {
    console.log(
      `[e2e-smtp] SMTP on 127.0.0.1:${E2E_SMTP_PORT}, HTTP capture on 127.0.0.1:${E2E_SMTP_HTTP_PORT}`,
    );
  });
});

function shutdown() {
  httpServer.close(() => {
    smtpServer.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
