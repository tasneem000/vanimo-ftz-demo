/**
 * Removes a trailing GFM table that was cut off before any data row.
 * Prevents an empty header bar when generation hits the token cap.
 *
 * @param {string} markdown
 * @returns {string}
 */
export function dropIncompleteTrailingTable(markdown) {
  const text = String(markdown || '').replace(/\s+$/, '');
  if (!text.includes('|')) {
    return String(markdown || '');
  }

  const lines = text.split('\n');
  let end = lines.length - 1;
  while (end >= 0 && lines[end].trim() === '') {
    end -= 1;
  }
  if (end < 0) {
    return text;
  }

  let start = end;
  while (start >= 0 && /^\s*\|/.test(lines[start])) {
    start -= 1;
  }
  start += 1;

  if (start > end) {
    return text;
  }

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

  const kept = lines.slice(0, start);
  while (kept.length > 0 && kept[kept.length - 1].trim() === '') {
    kept.pop();
  }

  return kept.join('\n').trimEnd();
}
