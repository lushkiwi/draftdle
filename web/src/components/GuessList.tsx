import type { Champion } from "../game/types";
import { MAX_GUESSES } from "../game/round";
import { ChampIcon } from "./ChampIcon";

/** Seven guess slots, like a ban strip: wrong guesses fill in struck through. */
export function GuessList({ wrong, champs }: { wrong: string[]; champs: Map<string, Champion> }) {
  return (
    <section className="guesses" aria-label="Guesses">
      <span className="guesses__label">Guesses</span>
      <ol className="guesses__list">
        {Array.from({ length: MAX_GUESSES }, (_, i) => {
          const id = wrong[i];
          if (!id) return <li key={i} className="guess guess--empty" aria-hidden="true" />;
          const c = champs.get(id);
          return (
            <li key={id} className="guess" title={c?.name ?? id}>
              <ChampIcon champ={c} id={id} size={30} decorative />
              <span className="sr-only">{c?.name ?? id}, wrong</span>
            </li>
          );
        })}
      </ol>
      <span className="guesses__count">
        {MAX_GUESSES - wrong.length} left
      </span>
    </section>
  );
}
