/** International-style numbers: +675 7000 0000, +675-7000-0000, +67570000000 */
const PHONE_PATTERN = /(?<!\[)\+(?:\d[\s().-]?){8,16}\d/g;

/**
 * Turns phone numbers in markdown into `[display](tel:+digits)` links.
 * Skips numbers already inside a markdown or tel: link.
 *
 * @param {string} markdown
 * @returns {string}
 */
export function linkifyPhoneNumbers(markdown) {
  const text = String(markdown || '');
  if (!text.includes('+')) {
    return text;
  }

  return text.replace(PHONE_PATTERN, (match, offset) => {
    const before = text.slice(Math.max(0, offset - 8), offset);
    const after = text.slice(offset + match.length, offset + match.length + 2);

    if (before.endsWith('[') || after.startsWith('](')) {
      return match;
    }
    if (/\(tel:/i.test(before)) {
      return match;
    }

    const tel = `+${match.replace(/\D/g, '')}`;
    if (tel.length < 10) {
      return match;
    }

    return `[${match.trim()}](tel:${tel})`;
  });
}
