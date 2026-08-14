/** Milliseconds between each reveal tick. */
export const TYPEWRITER_TICK_MS = 10;

/** Minimum characters revealed per tick. */
export const TYPEWRITER_MIN_CHUNK = 3;

/** Maximum characters revealed per tick. */
export const TYPEWRITER_MAX_CHUNK = 10;

/**
 * Next buffer index for the typewriter, preferring word or line boundaries.
 * @param {string} text
 * @param {number} currentIndex
 * @returns {number}
 */
export function getNextTypewriterIndex(text, currentIndex) {
  const remaining = text.length - currentIndex;
  if (remaining <= TYPEWRITER_MIN_CHUNK) return text.length;

  const target = currentIndex + TYPEWRITER_MIN_CHUNK;
  const nextSpace = text.indexOf(' ', target);
  const nextNewline = text.indexOf('\n', target);
  const boundaries = [nextSpace, nextNewline].filter((i) => i !== -1);

  if (boundaries.length > 0) {
    const boundary = Math.min(...boundaries) + 1;
    if (boundary - currentIndex <= TYPEWRITER_MAX_CHUNK * 2) {
      return Math.min(boundary, text.length);
    }
  }

  return Math.min(currentIndex + TYPEWRITER_MAX_CHUNK, text.length);
}

/**
 * Hides a trailing half-written GFM table while characters are still arriving.
 * @param {string} markdown
 * @returns {string}
 */
export function stabilizeStreamingMarkdown(markdown) {
  const text = String(markdown || '');
  const lines = text.split('\n');
  let end = lines.length - 1;
  while (end >= 0 && lines[end].trim() === '') {
    end -= 1;
  }
  if (end < 0) return text;

  let start = end;
  while (start >= 0 && /^\s*\|/.test(lines[start])) {
    start -= 1;
  }
  start += 1;
  if (start > end) return text;

  const tableLines = lines.slice(start, end + 1);
  const separatorIndex = tableLines.findIndex((line) =>
    /^\s*\|[\s:|-]+\|\s*$/.test(line),
  );
  const dataRows =
    separatorIndex >= 0
      ? tableLines.slice(separatorIndex + 1).filter((line) => /^\s*\|/.test(line))
      : [];

  if (separatorIndex >= 1 && dataRows.length > 0) {
    return text;
  }

  return lines.slice(0, start).join('\n');
}
