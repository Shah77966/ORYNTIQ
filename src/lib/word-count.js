export function countWords(text) {
  if (typeof text !== 'string') return 0;
  const withoutCode = text.replace(/```[\s\S]*?```/g, ' ');
  const tokens = withoutCode
    .replace(/[#>*_`~|]/g, ' ')
    .split(/\s+/)
    .filter((token) => /[A-Za-z0-9]/.test(token));
  return tokens.length;
}
