import { useState } from "react";

/** Who is signed in, and the way out. */
export default function Account({ email, className = "" }: { email: string; className?: string }) {
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.assign("/");
  }

  return (
    <div className={`flex items-center gap-3 text-sm text-gray-400 ${className}`}>
      <span className="truncate">{email}</span>
      <button onClick={logout} disabled={busy} className="shrink-0 text-white underline underline-offset-4 cursor-pointer">Log out</button>
    </div>
  );
}
