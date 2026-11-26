import { useEffect, useState } from "react";
import { Dialog } from "./components/Dialog";
import { HowTo } from "./components/HowTo";
import { StatsView } from "./components/Stats";
import { createDataSource } from "./game/data";
import { championLookup } from "./game/hints";
import { dailyStats } from "./game/stats";
import { readJSON, writeJSON } from "./game/storage";
import { formatDate, localDateString } from "./game/util";
import { Daily, loadRecords } from "./modes/Daily";
import { Infinite } from "./modes/Infinite";
import type { AppData } from "./modes/types";

type Mode = "daily" | "infinite";

const modeFromHash = (): Mode => (location.hash === "#infinite" ? "infinite" : "daily");

/** The page URL without hash or query, for the share text. */
const shareUrl = () => `${location.origin}${location.pathname}`;

export default function App() {
  const [mode, setMode] = useState<Mode>(modeFromHash);
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState(() => !readJSON<boolean>("seenHelp", false));
  const [stats, setStats] = useState(false);

  useEffect(() => {
    const source = createDataSource();
    Promise.all([source.champions(), source.index(), source.daily()])
      .then(([c, index, daily]) => {
        const champions = [...c.champions].sort((a, b) => a.name.localeCompare(b.name));
        setData({ source, champions, champs: championLookup(champions), index, daily });
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    const onHash = () => setMode(modeFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function switchMode(m: Mode) {
    setMode(m);
    const url = m === "infinite" ? "#infinite" : location.pathname + location.search;
    try {
      history.replaceState(null, "", url);
    } catch {
      // ignore (e.g. sandboxed iframes)
    }
  }

  function closeHelp() {
    setHelp(false);
    writeJSON("seenHelp", true);
  }

  return (
    <div className="app">
      <header className="top">
        <h1 className="brand">
          <svg className="brand__mark" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
            <defs>
              <linearGradient id="brand-gold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f0e6d2" />
                <stop offset="0.5" stopColor="#c8aa6e" />
                <stop offset="1" stopColor="#785a28" />
              </linearGradient>
            </defs>
            <path d="M16 1.5 30.5 16 16 30.5 1.5 16Z" fill="none" stroke="url(#brand-gold)" strokeWidth="1.6" />
            <path d="M15.2 6.5 6.5 16l8.7 9.5Z" fill="#2c8cf4" />
            <path d="M16.8 6.5 25.5 16l-8.7 9.5Z" fill="#e84057" />
          </svg>
          <span className="brand__word">Draftdle</span>
        </h1>
        <nav className="tabs" aria-label="Mode">
          {(["daily", "infinite"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`tab${mode === m ? " is-on" : ""}`}
              aria-pressed={mode === m}
              onClick={() => switchMode(m)}
            >
              {m === "daily" ? "Daily" : "Infinite"}
            </button>
          ))}
        </nav>
        <div className="top__actions">
          <button type="button" className="icon-btn" onClick={() => setStats(true)} aria-label="Daily stats">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M5 20V11M12 20V4M19 20v-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
          <button type="button" className="icon-btn" onClick={() => setHelp(true)} aria-label="How to play">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="12" cy="17.2" r="1.2" fill="currentColor" />
            </svg>
          </button>
        </div>
      </header>

      <main className="main">
        {error && <p className="error">Couldn't load the game data: {error}</p>}
        {!error && !data && <p className="loading">Loading…</p>}
        {data && (mode === "daily" ? (
          <Daily data={data} shareUrl={shareUrl()} />
        ) : (
          <Infinite data={data} shareUrl={shareUrl()} />
        ))}
      </main>

      <footer className="foot">
        {data && <p>Data through {formatDate(data.index.dataThrough)}</p>}
        <p>Draft data: GRID Open Access. Champion images: Riot Data Dragon. Visits are counted anonymously, without cookies.</p>
        <p>
          Part of <a href="https://lolpredictor.pro/">lolpredictor.pro</a>, home of the live Draft Predictor.
        </p>
        <p className="foot__legal">
          Draftdle isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or
          anyone officially involved in producing or managing Riot Games properties. Riot Games, and all
          associated properties are trademarks or registered trademarks of Riot Games, Inc.
        </p>
      </footer>

      <Dialog open={help} onClose={closeHelp} title="How to play">
        <HowTo />
        <button type="button" className="btn btn--primary dialog__cta" onClick={closeHelp}>
          Play
        </button>
      </Dialog>
      <Dialog open={stats} onClose={() => setStats(false)} title="Daily stats">
        {stats && <StatsView stats={dailyStats(loadRecords(), localDateString())} />}
      </Dialog>
    </div>
  );
}
