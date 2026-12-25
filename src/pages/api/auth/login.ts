import type { NextApiRequest, NextApiResponse } from "next";
import { checkPassword, clientIp, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { tooMany } from "@/lib/limits";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string" || password.length > 200) {
    return res.status(400).json({ error: "Enter your email and password." });
  }
  const address = email.trim().toLowerCase();
  if (tooMany(`login ${clientIp(req)}`, 20, 15) || tooMany(`login ${clientIp(req)} ${address}`, 8, 15)) {
    return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
  }
  const user = db().prepare("SELECT id, password FROM users WHERE email = ?").get(address);
  if (!(await checkPassword(password, user?.password)) || !user) return res.status(401).json({ error: "Wrong email or password." });

  startSession(res, user.id);
  res.status(200).json({ email: address });
}
