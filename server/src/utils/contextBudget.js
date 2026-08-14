/**
 * Caps conversation history sent to Gemini by turn count and estimated tokens.
 * Keeps chronological order; drops oldest turns first.
 *
 * @param {{ role: string, content: string }[]} history
 * @param {{ maxTurns?: number, maxTokens?: number }} [options]
 * @returns {{ role: string, content: string }[]}
 */
export function budgetHistory(history, { maxTurns = 6, maxTokens = 3000 } = {}) {
  if (!Array.isArray(history) || history.length === 0) {
    return [];
  }

  const estimate = (text) => Math.round((text || '').length / 4);
  const recent = history.slice(-maxTurns);

  let tokens = 0;
  const kept = [];

  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const turn = recent[i];
    const turnTokens = estimate(turn.content);
    if (kept.length > 0 && tokens + turnTokens > maxTokens) {
      break;
    }
    kept.unshift(turn);
    tokens += turnTokens;
  }

  return kept;
}
