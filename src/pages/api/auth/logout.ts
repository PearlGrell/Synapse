import type { NextApiRequest, NextApiResponse } from "next";
import { endSession } from "@/lib/auth";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  endSession(req, res);
  res.status(200).json({ ok: true });
}
