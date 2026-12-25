import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { NextApiHandler, NextApiRequest, NextApiResponse } from "next";
import { db } from "./db";
import { release, reserve, type Kind } from "./limits";

export type User = { id: number; email: string };

const COOKIE = "synapse_session";
const SESSION_DAYS = 30;
const DAY = 86_400_000;

// ---------- passwords ----------

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key)));
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}:${(await derive(password, salt)).toString("base64")}`;
}

/** Takes as long without a stored hash, so timing doesn't tell which emails have accounts. */
export async function checkPassword(password: string, stored?: string) {
  const [salt, hash] = (stored ?? `${"A".repeat(22)}==:${"A".repeat(43)}=`).split(":").map((s) => Buffer.from(s, "base64"));
  return timingSafeEqual(await derive(password, salt), hash) && stored !== undefined;
}

// ---------- sessions ----------

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function setCookie(res: NextApiResponse, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

export function startSession(res: NextApiResponse, userId: number) {
  const token = randomBytes(32).toString("base64url");
  db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  db().prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .run(hashToken(token), userId, Date.now() + SESSION_DAYS * DAY);
  setCookie(res, token, SESSION_DAYS * 86_400);
}

type WithCookies = IncomingMessage & { cookies: Partial<Record<string, string>> };

export function endSession(req: WithCookies, res: NextApiResponse) {
  const token = req.cookies[COOKIE];
  if (token) db().prepare("DELETE FROM sessions WHERE token = ?").run(hashToken(token));
  setCookie(res, "", 0);
}

export function getUser(req: WithCookies): User | null {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  const row = db().prepare(
    "SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?",
  ).get(hashToken(token), Date.now());
  return row ? { id: row.id, email: row.email } : null;
}

// ---------- requests ----------

/** Caddy replaces this header with the address that really connected. */
export function clientIp(req: NextApiRequest) {
  const forwarded = req.headers["x-forwarded-for"];
  return String(forwarded ?? "").split(",").pop()?.trim() || req.socket.remoteAddress || "unknown";
}

/** Only signed-in users get through. With a kind, the request also counts towards the daily limits. */
export function protect(handler: NextApiHandler, kind?: Kind): NextApiHandler {
  return async (req, res) => {
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const user = getUser(req);
    if (!user) return res.status(401).json({ error: "Please log in to continue." });
    if (!kind) return handler(req, res);

    const refused = reserve(user.id, kind);
    if (refused) return res.status(429).json({ error: refused });
    try {
      await handler(req, res);
    } catch (error) {
      release(user.id, kind);
      throw error;
    }
    if (res.statusCode >= 400) release(user.id, kind); // failed requests are free
  };
}
