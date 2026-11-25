import { MAX_GUESSES } from "../game/round";
import { HINTS } from "../game/hints";

export function HowTo() {
  return (
    <div className="howto">
      <p>
        A real pro draft from LCK, LPL, LEC, LCS, Worlds, MSI or First Stand is paused just before one
        ban or pick. Guess which champion went there.
      </p>
      <ul>
        <li>You have {MAX_GUESSES} guesses. Each wrong guess unlocks a hint, in this order:</li>
      </ul>
      <ol className="howto__hints">
        {HINTS.map((h) => (
          <li key={h.id}>{h.title}</li>
        ))}
      </ol>
      <ul>
        <li>Champions already banned or picked in this draft can't be guessed.</li>
        <li>
          Once the Fearless hint is showing, champions the drafting team has burned earlier in the series
          can't be guessed for a pick.
        </li>
        <li>
          <strong>Daily</strong>: one draft per day, the same for everyone. <strong>Infinite</strong>: random
          drafts, filtered by league and year.
        </li>
      </ul>
    </div>
  );
}
