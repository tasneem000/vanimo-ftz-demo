export const MAX_PROMPT_LENGTH = 1000;

export const SECRETARIAT_CONTACT =
  'contact the Secretariat of Vanimo Free Trade Zone Holdings Limited at invest@vanimoftz.gov.pg or +675 7000 0000';

export const FALLBACK_ERROR = `We could not complete your inquiry right now. Please try again in a moment, or ${SECRETARIAT_CONTACT}.`;

export const RATE_LIMIT_MESSAGE = `Too many requests from this connection. Please wait a few minutes and try again, or ${SECRETARIAT_CONTACT}.`;

export const SERVICE_UNAVAILABLE_MESSAGE = `We are temporarily unable to complete your investment inquiry due to a service interruption. For immediate assistance, please ${SECRETARIAT_CONTACT}.`;

export const NETWORK_ERROR_MESSAGE = `We could not reach the advisor. Check your connection and try again, or ${SECRETARIAT_CONTACT}.`;

export const SESSION_ERROR_MESSAGE = `Could not start a secure chat session. Please try again, or ${SECRETARIAT_CONTACT}.`;

/**
 * Maps HTTP / network failures to visitor-facing copy.
 * @param {{ status?: number, error?: string, isNetwork?: boolean } | null | undefined} failure
 * @returns {string}
 */
export function messageForChatFailure(failure) {
  if (!failure) return FALLBACK_ERROR;

  if (failure.isNetwork || failure.status === 0) {
    return NETWORK_ERROR_MESSAGE;
  }

  if (failure.status === 429) {
    return RATE_LIMIT_MESSAGE;
  }

  if (failure.status === 503) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }

  if (typeof failure.error === 'string' && failure.error.trim()) {
    return failure.error;
  }

  return FALLBACK_ERROR;
}

export const STARTER_CHIPS = [
  {
    label: 'Fiscal incentives',
    prompt:
      'What fiscal incentives and SEZ tax benefits does Vanimo FTZ offer investors?',
  },
  {
    label: 'Power near Wutung',
    prompt:
      'What is the plan for electricity and power supply near the Wutung border with Indonesia?',
  },
  {
    label: 'How to invest',
    prompt:
      'How can I invest in Vanimo FTZ, including industrial land, PPP packages, and contacting the Secretariat?',
  },
];
