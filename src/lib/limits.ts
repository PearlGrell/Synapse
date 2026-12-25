import { db } from "./db";

/** Requests a day, for one account and for the whole site. A document searches and writes for every topic. */
const LIMITS = {
  blueprint: { user: 10, site: 100, name: "blueprints" },
  update: { user: 20, site: 200, name: "edits" },
  content: { user: 3, site: 10, name: "documents" },
};
export type Kind = keyof typeof LIMITS;

const SITE = 0; // user ids start at 1
const today = () => new Date().toISOString().slice(0, 10);

function used(userId: number, kind: Kind): number {
  return db().prepare("SELECT count FROM usage WHERE day = ? AND user_id = ? AND kind = ?").get(today(), userId, kind)?.count ?? 0;
}

export type Allowance = { name: string; left: number; limit: number };

/** What an account can still do today. The site-wide limit can run out first. */
export function allowances(userId?: number): Allowance[] {
  return (Object.keys(LIMITS) as Kind[]).map((kind) => {
    const { user, site, name } = LIMITS[kind];
    const mine = userId === undefined ? 0 : used(userId, kind);
    return { name, limit: user, left: Math.max(0, Math.min(user - mine, site - used(SITE, kind))) };
  });
}

/** Counts a request before it runs. Returns why not, if a limit is reached. */
export function reserve(userId: number, kind: Kind): string | null {
  const { user, site, name } = LIMITS[kind];
  if (used(userId, kind) >= user) return `You’ve used today’s ${user} ${name}. Come back tomorrow.`;
  if (used(SITE, kind) >= site) return `Synapse has reached today’s limit for ${name}. Come back tomorrow.`;
  db().prepare("DELETE FROM usage WHERE day < ?").run(today());
  for (const id of [userId, SITE]) {
    db().prepare("INSERT INTO usage VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET count = count + 1").run(today(), id, kind);
  }
  return null;
}

export function release(userId: number, kind: Kind) {
  for (const id of [userId, SITE]) {
    db().prepare("UPDATE usage SET count = count - 1 WHERE day = ? AND user_id = ? AND kind = ? AND count > 0").run(today(), id, kind);
  }
}

const attempts = new Map<string, { count: number; until: number }>();

/** True once a key has been used more than `max` times within the window. Kept in memory. */
export function tooMany(key: string, max: number, minutes: number) {
  const now = Date.now();
  if (attempts.size > 5000) for (const [k, a] of attempts) if (a.until < now) attempts.delete(k);
  let entry = attempts.get(key);
  if (!entry || entry.until < now) attempts.set(key, (entry = { count: 0, until: now + minutes * 60_000 }));
  return ++entry.count > max;
}
