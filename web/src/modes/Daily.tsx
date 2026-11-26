import { useCallback, useEffect, useMemo, useState } from "react";
import { Countdown } from "../components/Countdown";
import { RoundView } from "../components/RoundView";
import { ShareButton } from "../components/ShareButton";
import { StatsView } from "../components/Stats";
import { deriveDaily, planDaily, resolveStep } from "../game/puzzle";
import { newRound, type RoundState } from "../game/round";
import { shareText } from "../game/share";
import { dailyStats, type DailyRecords } from "../game/stats";
import { readJSON, writeJSON } from "../game/storage";
import type { Game, Puzzle } from "../game/types";
import { localDateString } from "../game/util";
import type { AppData } from "./types";

const RECORDS_KEY = "daily";

export function loadRecords(): DailyRecords {
  const r = readJSON<DailyRecords>(RECORDS_KEY, {});
  return r && typeof r === "object" ? r : {};
}

interface Props {
  data: AppData;
  shareUrl: string;
}

type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; puzzle: Puzzle; round: RoundState };

export function Daily({ data, shareUrl }: Props) {
  const [today, setToday] = useState(localDateString);
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [records, setRecords] = useState<DailyRecords>(loadRecords);

  useEffect(() => {
    let cancelled = false;
    setLoad({ kind: "loading" });
    (async () => {
      const plan = planDaily(today, data.daily, data.index);
      if (!plan) throw new Error("No games available yet.");
      // A round already started today wins, so a schedule or index change mid-day can't swap it.
      const saved = loadRecords()[today];
      let game: Game | null = null;
      let step = 0;
      if (saved) {
        try {
          game = await data.source.game(saved.gameId);
          if (game.actions[saved.step]?.champion) step = saved.step;
          else game = null;
        } catch {
          game = null;
        }
      }
      if (!game) {
        try {
          game = await data.source.game(plan.gameId);
          step = resolveStep(game, plan);
        } catch {
          // Scheduled game missing: fall back to the deterministic pick for the date.
          const d = deriveDaily(today, data.index.games);
          if (!d) throw new Error("No games available yet.");
          game = await data.source.game(d.gameId);
          step = resolveStep(game, { step: null, stepRoll: d.stepRoll });
        }
      }
      const resumed = saved && saved.gameId === game.id && saved.step === step;
      const round: RoundState = resumed
        ? { guesses: saved.guesses, status: saved.status, gaveUp: false }
        : newRound();
      const puzzle: Puzzle = { game, step, mode: "daily", number: plan.number, date: today };
      if (!cancelled) setLoad({ kind: "ready", puzzle, round });
    })().catch((e: unknown) => {
      if (!cancelled) setLoad({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    });
    return () => {
      cancelled = true;
    };
  }, [today, data]);

  const onChange = useCallback(
    (round: RoundState) => {
      setLoad((l) => (l.kind === "ready" ? { ...l, round } : l));
      if (load.kind !== "ready") return;
      const { puzzle } = load;
      const next: DailyRecords = {
        ...loadRecords(),
        [today]: {
          number: puzzle.number ?? 0,
          gameId: puzzle.game.id,
          step: puzzle.step,
          guesses: round.guesses,
          status: round.status,
        },
      };
      writeJSON(RECORDS_KEY, next);
      setRecords(next);
    },
    [load, today],
  );

  const rollover = useCallback(() => setToday(localDateString()), []);
  const stats = useMemo(() => dailyStats(records, today), [records, today]);

  if (load.kind === "loading") return <p className="loading">Loading today's draft…</p>;
  if (load.kind === "error") return <p className="error">Couldn't load today's draft: {load.message}</p>;

  const { puzzle, round } = load;
  const label = puzzle.number && puzzle.number >= 1 ? `Daily #${puzzle.number}` : "Daily preview";
  return (
    <>
      <div className="modebar">
        <h2 className="modebar__title">{label}</h2>
      </div>
      <RoundView
        key={`${puzzle.date}:${puzzle.game.id}:${puzzle.step}`}
        puzzle={puzzle}
        round={round}
        champions={data.champions}
        champs={data.champs}
        onChange={onChange}
        result={
          <>
            <div className="result__actions">
              <ShareButton text={shareText(puzzle, round, shareUrl)} mode="daily" />
            </div>
            <Countdown onRollover={rollover} />
            <StatsView stats={stats} highlight={round.status === "won" ? round.guesses.length : undefined} />
          </>
        }
      />
    </>
  );
}
