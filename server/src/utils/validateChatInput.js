const MAX_PROMPT_LENGTH = 1000;

const SCRIPT_TAG_PATTERN = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const ORPHAN_SCRIPT_TAG_PATTERN = /<\/?script\b[^>]*>/gi;
const DANGEROUS_CONTROL_CHARS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;

/**
 * Removes raw script tags and non-printable / bidi control characters.
 * @param {string} value
 * @returns {string}
 */
function sanitizePrompt(value) {
  return value
    .replace(SCRIPT_TAG_PATTERN, '')
    .replace(ORPHAN_SCRIPT_TAG_PATTERN, '')
    .replace(DANGEROUS_CONTROL_CHARS, '')
    .trim();
}

export default function validateChatInput(req, res, next) {
  const rawPrompt = req.body?.prompt;

  if (typeof rawPrompt !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'prompt must be a valid string.',
    });
  }

  const prompt = sanitizePrompt(rawPrompt);

  if (!prompt) {
    return res.status(400).json({
      success: false,
      error: 'prompt is required.',
    });
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    return res.status(400).json({
      success: false,
      error: `prompt must be ${MAX_PROMPT_LENGTH} characters or fewer.`,
    });
  }

  req.body.prompt = prompt;
  return next();
}
