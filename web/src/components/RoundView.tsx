import { type ReactNode, useCallback, useMemo, useState } from "react";
import { actingLine, answerOf, currentAction } from "../game/draft";
import { buildHints } from "../game/hints";
import { trackRound } from "../game/track";
import { guess, MAX_GUESSES, revealedHints, type RoundState, unavailableReason, wrongGuesses } from "../game/round";
import type { Champion, Puzzle } from "../game/types";
import { ChampArt, ChampIcon } from "./ChampIcon";
import { DraftBoard } from "./DraftBoard";
import { GuessBox } from "./GuessBox";
import { GuessList } from "./GuessList";
import { HintList } from "./HintList";

interface Props {
  puzzle: Puzzle;
  round: RoundState;
  champions: Champion[];
  champs: Map<string, Champion>;
  onChange: (next: RoundState) => void;
  /** Rendered in the result card once the round ends (share, stats, next). */
  result?: ReactNode;
  /** Rendered beside the guess box while playing (e.g. Give up). */
  controls?: ReactNode;
}

export function RoundView({ puzzle, round, champions, champs, onChange, result, controls }: Props) {
  const [message, setMessage] = useState("");
  const known = useMemo(() => new Set(champions.map((c) => c.id)), [champions]);
  const hints = useMemo(() => buildHints(puzzle, champs), [puzzle, champs]);
  const revealed = revealedHints(puzzle, round);
  const wrong = wrongGuesses(puzzle, round);
  const action = currentAction(puzzle.game, puzzle.step);
  const playing = round.status === "playing";

  const reasonFor = useCallback((id: string) => unavailableReason(puzzle, round, id), [puzzle, round]);

  const onGuess = useCallback(
    (id: string) => {
      const r = guess(puzzle, round, id, known);
      if (!r.ok) return;
      const name = champs.get(id)?.name ?? id;
      if (r.correct) setMessage(`${name} is right!`);
      else if (r.state.status === "lost") setMessage(`${name} is wrong. Out of guesses.`);
      else {
        const unlocked = hints[revealedHints(puzzle, r.state) - 1];
        setMessage(`${name} is wrong.${unlocked ? ` Hint unlocked: ${unlocked.title}.` : ""}`);
      }
      trackRound(puzzle, round, r.state);
      onChange(r.state);
    },
    [puzzle, round, known, champs, hints, onChange],
  );

  const left = MAX_GUESSES - wrong.length;

  return (
    <div className="round">
      <DraftBoard game={puzzle.game} step={puzzle.step} status={round.status} champs={champs} />

      {playing && (
        <p className={`turn turn--${action.side}`}>
          <span className="turn__team">{puzzle.game[action.side].short}</span>
          <span className="turn__verb">{action.type === "ban" ? "Banning" : "Picking"}</span>
          <span className="sr-only">: {actingLine(puzzle.game, puzzle.step)}</span>
        </p>
      )}

      {playing ? (
        <div className="play">
          <GuessBox
            champions={champions}
            reasonFor={reasonFor}
            onGuess={onGuess}
            onMessage={setMessage}
            label={`Which champion ${action.type === "ban" ? "was banned" : "was picked"} here? ${left} guess${left === 1 ? "" : "es"} left`}
          />
          {controls}
        </div>
      ) : (
        <ResultCard puzzle={puzzle} round={round} champs={champs}>
          {result}
        </ResultCard>
      )}

      <p className="message" role="status" aria-live="polite">
        {message}
      </p>

      <GuessList wrong={wrong} champs={champs} />
      <HintList hints={hints} revealed={revealed} champs={champs} />
    </div>
  );
}

function ResultCard({
  puzzle, round, champs, children,
}: { puzzle: Puzzle; round: RoundState; champs: Map<string, Champion>; children?: ReactNode }) {
  const g = puzzle.game;
  const answer = answerOf(g, puzzle.step);
  const champ = champs.get(answer);
  const action = currentAction(g, puzzle.step);
  const won = round.status === "won";
  const heading = won ? "Victory" : "Defeat";
  const sub = won
    ? `Got it in ${round.guesses.length}/${MAX_GUESSES}`
    : round.gaveUp
      ? "You dodged"
      : "Out of guesses";
  const winner = g.winner ? g[g.winner] : null;
  return (
    <section className={`result result--${won ? "won" : "lost"}`} aria-labelledby="result-title">
      <ChampArt id={answer} kind="centered" className="result__splash" />
      <h2 id="result-title" className="result__title">
        {heading}
        <span className="result__sub">{sub}</span>
      </h2>
      <div className="result__answer">
        <ChampIcon champ={champ} id={answer} size={56} decorative />
        <div>
          <p className="result__line">
            {g[action.side].short} {action.type === "ban" ? "banned" : "picked"} <strong>{champ?.name ?? answer}</strong>
          </p>
          <p className="result__line result__muted">
            {winner ? `${winner.short} won the game` : "Result unknown"} · {g.event}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}
