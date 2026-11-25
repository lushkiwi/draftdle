import type { Champion } from "../game/types";
import { MAX_GUESSES } from "../game/round";
import { ChampIcon } from "./ChampIcon";

export function GuessList({ wrong, champs }: { wrong: string[]; champs: Map<string, Champion> }) {
  if (!wrong.length) return null;
  return (
    <section className="guesses" aria-label="Wrong guesses">
      <ol className="guesses__list">
        {wrong.map((id) => {
          const c = champs.get(id);
          return (
            <li key={id} className="guess">
              <ChampIcon champ={c} id={id} size={28} decorative />
              <span>{c?.name ?? id}</span>
              <span className="sr-only">, wrong</span>
            </li>
          );
        })}
      </ol>
      <p className="guesses__count">
        {wrong.length}/{MAX_GUESSES} wrong
      </p>
    </section>
  );
}
