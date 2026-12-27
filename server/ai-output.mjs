export function normalizeAiDisplayText(value) {
  return String(value || '')
    // Models occasionally return escaped Markdown literally (\*\*title\*\*).
    .replace(/\\([*_`#])/g, '$1')
    .replace(/\\n/g, '\n')
    .replace(/\*\*(.*?)\*\*/gs, '$1')
    .replace(/__(.*?)__/gs, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 8000);
}

const ALLOWED_LATIN_TOKENS = new Set([
  'ai', 'jw.org', 'jw', 'org', 'nvidia', 'nemotron', 'firebase', 'json', 'api'
]);

export function hasUntranslatedLatinWords(value) {
  const tokens = (String(value || '').match(/[A-Za-z][A-Za-z.'-]{2,}/g) || [])
    .map(token => token.replace(/^[.'-]+|[.'-]+$/g, ''));
  return tokens.some(token => token && !ALLOWED_LATIN_TOKENS.has(token.toLowerCase()));
}

