import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ZapIcon } from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type FormEvent } from "react";

/** Only paths on this site, so a link can't send someone elsewhere after logging in. */
function safePath(next: unknown) {
  return typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "/";
}

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";
  const next = safePath(router.query.next);
  const other = `/${signup ? "login" : "signup"}${next === "/" ? "" : `?next=${encodeURIComponent(next)}`}`;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      await router.replace(next);
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  const field = "h-12 bg-neutral-900 border-neutral-700 text-white text-base md:text-base placeholder:text-neutral-500";
  return (
    <div className="min-h-screen bg-neutral-950 text-white relative overflow-hidden">
      <Head><title>{signup ? "Sign up" : "Log in"} | Synapse</title></Head>
      <div
        className="absolute inset-0 opacity-25"
        style={{ backgroundImage: "radial-gradient(circle, #374151 1px, transparent 1px)", backgroundSize: "20px 20px" }}
      />
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 py-10">
        <div className="w-full max-w-sm space-y-8">
          <div className="text-center space-y-3">
            <Link href="/" className="inline-flex items-center gap-3 text-3xl font-bold"><ZapIcon className="w-9 h-9" />Synapse</Link>
            <h1 className="text-lg text-gray-300">{signup ? "Create an account to build blueprints" : "Log in to build blueprints"}</h1>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">Email</label>
              <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className={field} />
            </div>
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">Password</label>
              <Input id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"}
                required minLength={signup ? 8 : undefined} maxLength={200} className={field} />
              {signup && <p className="text-sm text-gray-400">At least 8 characters. It can’t be reset, so keep it somewhere safe.</p>}
            </div>
            <p role="alert" className="text-sm text-red-400 empty:hidden">{error}</p>
            <Button type="submit" variant="secondary" disabled={busy}
              className="w-full h-12 text-base font-semibold bg-white text-neutral-950 hover:bg-neutral-200">
              {busy ? "One moment..." : signup ? "Sign up" : "Log in"}
            </Button>
          </form>
          <p className="text-center text-sm text-gray-400">
            {signup ? "Already have an account?" : "New here?"}{" "}
            <Link href={other} className="text-white underline underline-offset-4">{signup ? "Log in" : "Sign up"}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
