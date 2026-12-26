import nodemailer from 'nodemailer';

export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST);
}

let cachedTransport = null;
let cachedKey = null;

function getTransport() {
  const key = [process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_SECURE, process.env.SMTP_USER].join('|');
  if (cachedTransport && cachedKey === key) return cachedTransport;
  const port = Number(process.env.SMTP_PORT || 587);
  const options = {
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true',
    pool: true,
    maxConnections: 3,
  };
  if (process.env.SMTP_USER) {
    options.auth = {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS ?? '',
    };
  }
  cachedTransport = nodemailer.createTransport(options);
  cachedKey = key;
  return cachedTransport;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendPasswordResetEmail({ to, resetUrl }) {
  if (!isEmailConfigured()) return { sent: false, reason: 'not_configured' };
  const from = process.env.SMTP_FROM || 'AI Learning Map <no-reply@localhost>';
  const safeUrl = escapeHtml(resetUrl);
  const text = [
    'Hello,',
    '',
    'We received a request to reset your AI Learning Map password.',
    'Open this link to choose a new password. The link works once and expires in 30 minutes:',
    '',
    resetUrl,
    '',
    'If you did not ask for this, you can ignore this email.',
  ].join('\n');
  const html = `
    <div style="font-family: system-ui, sans-serif; line-height: 1.6; color: #101828;">
      <p>Hello,</p>
      <p>We received a request to reset your AI Learning Map password.</p>
      <p>Open this link to choose a new password. The link works once and expires in 30 minutes:</p>
      <p><a href="${safeUrl}" rel="noopener">Reset my password</a></p>
      <p>If you did not ask for this, you can ignore this email.</p>
    </div>
  `;
  await getTransport().sendMail({
    from,
    to,
    subject: 'Reset your AI Learning Map password',
    text,
    html,
  });
  return { sent: true };
}
