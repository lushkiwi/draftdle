import { useCallback, useEffect, useRef, useState } from "react";
import { RoundView } from "../components/RoundView";
import { ShareButton } from "../components/ShareButton";
import { type Filters, filterGames, randomGameId, stepFromRoll } from "../game/puzzle";
import { giveUp, newRound, type RoundState } from "../game/round";
import { shareText } from "../game/share";
import { type Streak, updateStreak } from "../game/stats";
import { readJSON, writeJSON } from "../game/storage";
import { trackRound } from "../game/track";
import type { Puzzle } from "../game/types";
import type { AppData } from "./types";

const FILTERS_KEY = "infinite:filters";
const STREAK_KEY = "infinite:streak";

function loadFilters(data: AppData): Filters {
  const f = readJSON<Partial<Filters>>(FILTERS_KEY, {});
  const leagues = Array.isArray(f.leagues) ? f.leagues.filter((l) => data.index.leagues.includes(l)) : [];
  const years = Array.isArray(f.years) ? f.years.filter((y) => data.index.years.includes(y)) : [];
  return { leagues, years };
}

function loadStreak(): Streak {
  const s = readJSON<Partial<Streak>>(STREAK_KEY, {});
  return { current: Number(s.current) || 0, best: Number(s.best) || 0 };
}

type Load =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "error"; message: string }
  | { kind: "ready"; puzzle: Puzzle; round: RoundState };

export function Infinite({ data, shareUrl }: { data: AppData; shareUrl: string }) {
  const [filters, setFilters] = useState<Filters>(() => loadFilters(data));
  const [streak, setStreak] = useState<Streak>(loadStreak);
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const lastId = useRef<string | undefined>(undefined);
  const request = useRef(0);

  const next = useCallback(
    async (f: Filters) => {
      const req = ++request.current;
      setLoad({ kind: "loading" });
      // A few attempts in case a game file is missing or broken.
      for (let attempt = 0; attempt < 5; attempt++) {
        const id = randomGameId(data.index.games, f, Math.random, lastId.current);
        if (!id) {
          if (req === request.current) setLoad({ kind: "empty" });
          return;
        }
        try {
          const game = await data.source.game(id);
          const step = stepFromRoll(game, Math.random());
          if (req !== request.current) return;
          lastId.current = id;
          setLoad({ kind: "ready", puzzle: { game, step, mode: "infinite" }, round: newRound() });
          return;
        } catch {
          // try another game
        }
      }
      if (req === request.current) setLoad({ kind: "error", message: "Couldn't load a draft. Try again." });
    },
    [data],
  );

  useEffect(() => {
    void next(filters);
    // Only on mount: filter changes apply from the next draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = useCallback((round: RoundState) => {
    setLoad((l) => (l.kind === "ready" ? { ...l, round } : l));
    if (round.status !== "playing") {
      setStreak((s) => {
        const n = updateStreak(s, round.status === "won");
        writeJSON(STREAK_KEY, n);
        return n;
      });
    }
  }, []);

  function updateFilters(f: Filters) {
    setFilters(f);
    writeJSON(FILTERS_KEY, f);
  }

  const pool = filterGames(data.index.games, filters).length;

  return (
    <>
      <div className="modebar">
        <h2 className="modebar__title">Infinite</h2>
        <p className="modebar__streak">
          Streak <strong>{streak.current}</strong> · Best <strong>{streak.best}</strong>
        </p>
      </div>
      <FilterPanel data={data} filters={filters} pool={pool} onChange={updateFilters} onApply={() => next(filters)} />

      {load.kind === "loading" && <p className="loading">Loading a draft…</p>}
      {load.kind === "empty" && <p className="error">No games match these filters. Widen them and try again.</p>}
      {load.kind === "error" && (
        <p className="error">
          {load.message}{" "}
          <button type="button" className="btn" onClick={() => next(filters)}>Retry</button>
        </p>
      )}
      {load.kind === "ready" && (
        <RoundView
          key={`${load.puzzle.game.id}:${load.puzzle.step}`}
          puzzle={load.puzzle}
          round={load.round}
          champions={data.champions}
          champs={data.champs}
          onChange={onChange}
          controls={
            <button
              type="button"
              className="btn btn--ghost"
              title="Give up and see the answer"
              onClick={() => {
                const s = giveUp(load.round);
                trackRound(load.puzzle, load.round, s);
                onChange(s);
              }}
            >
              Dodge
            </button>
          }
          result={
            <div className="result__actions">
              <button type="button" className="btn btn--primary" onClick={() => next(filters)} autoFocus>
                Next draft
              </button>
              <ShareButton text={shareText(load.puzzle, load.round, shareUrl)} mode="infinite" />
            </div>
          }
        />
      )}
    </>
  );
}

function FilterPanel({
  data, filters, pool, onChange, onApply,
}: { data: AppData; filters: Filters; pool: number; onChange: (f: Filters) => void; onApply: () => void }) {
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const summary = [
    filters.leagues.length ? filters.leagues.join(", ") : "All leagues",
    filters.years.length ? [...filters.years].sort().join(", ") : "All years",
  ].join(" · ");
  return (
    <details className="filters">
      <summary>
        <span className="filters__label">Filters</span>
        <span className="filters__summary">{summary}</span>
      </summary>
      <div className="filters__body">
        <fieldset>
          <legend>Leagues</legend>
          <div className="chips">
            {data.index.leagues.map((l) => (
              <label key={l} className="chip">
                <input
                  type="checkbox"
                  checked={filters.leagues.includes(l)}
                  onChange={() => onChange({ ...filters, leagues: toggle(filters.leagues, l) })}
                />
                <span>{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Years</legend>
          <div className="chips">
            {data.index.years.map((y) => (
              <label key={y} className="chip">
                <input
                  type="checkbox"
                  checked={filters.years.includes(y)}
                  onChange={() => onChange({ ...filters, years: toggle(filters.years, y) })}
                />
                <span>{y}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="filters__foot">
          <span>
            {pool} game{pool === 1 ? "" : "s"} · none ticked means all
          </span>
          <button type="button" className="btn" onClick={onApply} disabled={pool === 0}>
            New draft with these filters
          </button>
        </div>
      </div>
    </details>
  );
}
