import type { DailyStats } from "../game/stats";

export function StatsView({ stats, highlight }: { stats: DailyStats; highlight?: number }) {
  const max = Math.max(1, ...stats.distribution);
  return (
    <div className="stats">
      <dl className="stats__grid">
        <Stat label="Played" value={stats.played} />
        <Stat label="Win %" value={stats.winPct} />
        <Stat label="Streak" value={stats.currentStreak} />
        <Stat label="Max streak" value={stats.maxStreak} />
      </dl>
      <h3 className="stats__sub">Guess distribution</h3>
      <ol className="dist" aria-label="Wins by number of guesses">
        {stats.distribution.map((n, i) => (
          <li key={i} className="dist__row">
            <span className="dist__k">{i + 1}</span>
            <span
              className={`dist__bar${highlight === i + 1 ? " is-current" : ""}`}
              style={{ width: `${Math.max(8, (n / max) * 100)}%` }}
            >
              <span className="sr-only">{i + 1} guess{i ? "es" : ""}: </span>
              {n}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <dt className="stat__k">{label}</dt>
      <dd className="stat__v">{value}</dd>
    </div>
  );
}
