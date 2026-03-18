/**
 * Determines if a query should be routed to the AI chat
 * rather than the local regex-based smart search.
 *
 * Returns true = show "Ask TasteDNA AI" option.
 */

const QUESTION_STARTERS = /^(why|how|can|could|would|should|is|are|does|do|what makes|what's|tell me|explain|help me|suggest|recommend)/i;
const COMPLEX_QUERY = /\b(because|since|instead|although|however|actually|really|exactly|specifically)\b/i;
const AI_TRIGGER = /\b(ai|ask ai|chat|assistant)\b/i;
const MULTI_CLAUSE = /[,;]\s*\w/;

export function detectChatIntent(query: string, localResultFound: boolean): boolean {
  const q = query.trim();
  if (q.length < 8) return false;

  // Explicit AI trigger always routes to chat
  if (AI_TRIGGER.test(q)) return true;

  // If local search found a good result, don't suggest AI (unless it's clearly conversational)
  if (localResultFound) {
    // Still suggest AI for why/how/explain questions even when local found something
    if (QUESTION_STARTERS.test(q) && (q.includes('why') || q.includes('how') || q.includes('explain'))) {
      return true;
    }
    return false;
  }

  // No local result — suggest AI for conversational queries
  if (QUESTION_STARTERS.test(q)) return true;
  if (COMPLEX_QUERY.test(q)) return true;
  if (MULTI_CLAUSE.test(q)) return true;

  // Long queries without local results are likely conversational
  if (q.split(/\s+/).length >= 6) return true;

  return false;
}
