import type { Allowance } from "@/lib/limits";

/** What is left of today's limits. They start again at midnight UTC. */
export default function Limits({ limits, className = "" }: { limits: Allowance[]; className?: string }) {
  return (
    <div className={`text-sm text-gray-400 ${className}`}>
      <p>Left today</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {limits.map(({ name, left, limit }) => (
          <li key={name} className={left === 0 ? "text-red-400" : undefined}>
            <span className={left === 0 ? "" : "text-white"}>{left} of {limit}</span> {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
