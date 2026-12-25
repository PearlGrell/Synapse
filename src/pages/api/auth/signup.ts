import type { NextApiRequest, NextApiResponse } from "next";
import { clientIp, hashPassword, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { tooMany } from "@/lib/limits";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") return res.status(400).json({ error: "Enter an email and a password." });

  const address = email.trim().toLowerCase();
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8 || password.length > 200) return res.status(400).json({ error: "Use a password with 8 to 200 characters." });
  if (tooMany(`signup ${clientIp(req)}`, 10, 60)) return res.status(429).json({ error: "Too many sign-ups from here. Try again in an hour." });

  const added = db().prepare("INSERT INTO users (email, password, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
    .run(address, await hashPassword(password), Date.now());
  if (!Number(added.changes)) return res.status(409).json({ error: "This email already has an account. Log in instead." });

  startSession(res, Number(added.lastInsertRowid));
  res.status(201).json({ email: address });
}
