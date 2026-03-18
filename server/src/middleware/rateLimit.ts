const FREE_LIMIT = 5; // messages per day

interface SessionEntry {
  count: number;
  date: string;
}

const sessions = new Map<string, SessionEntry>();

function today(): string {
  return new Date().toDateString();
}

export function checkRateLimit(sessionId: string, isPro: boolean): { allowed: boolean; remaining: number } {
  if (isPro) return { allowed: true, remaining: Infinity };

  const d = today();
  let entry = sessions.get(sessionId);

  if (!entry || entry.date !== d) {
    entry = { count: 0, date: d };
    sessions.set(sessionId, entry);
  }

  if (entry.count >= FREE_LIMIT) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: FREE_LIMIT - entry.count };
}

export function getUsage(sessionId: string): { used: number; limit: number } {
  const d = today();
  const entry = sessions.get(sessionId);
  if (!entry || entry.date !== d) return { used: 0, limit: FREE_LIMIT };
  return { used: entry.count, limit: FREE_LIMIT };
}

// Cleanup old sessions every hour
setInterval(() => {
  const d = today();
  for (const [key, entry] of sessions) {
    if (entry.date !== d) sessions.delete(key);
  }
}, 60 * 60 * 1000);
