import type { CSSProperties } from "react";
import type { Hint } from "../game/hints";
import type { Champion } from "../game/types";
import { ROLE_LABEL } from "../game/util";
import { ChampIcon } from "./ChampIcon";
import { HintIcon, LockIcon, RoleIcon } from "./HintIcons";

interface Props {
  hints: Hint[];
  revealed: number;
  champs: Map<string, Champion>;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

const LEAGUE_COLOR: Record<string, string> = {
  LCK: "#f0b94d",
  LPL: "#ff5b4f",
  LEC: "#2fd3c6",
  LCS: "#3d8bff",
  Worlds: "#d6b46a",
  MSI: "#a77bff",
  "First Stand": "#3fcf8e",
};

export function HintList({ hints, revealed, champs }: Props) {
  const shown = Math.min(revealed, hints.length);
  return (
    <section className="hints" aria-labelledby="hints-title">
      <div className="divider">
        <h2 id="hints-title" className="divider__title">Hints</h2>
        <ol className="hints__track" aria-label={`${shown} of ${hints.length} hints unlocked`}>
          {hints.map((h, i) => (
            <li key={h.id} className={i < shown ? "is-on" : ""} />
          ))}
        </ol>
      </div>
      <ol className="hints__list">
        {hints.map((h, i) => {
          const open = i < revealed;
          const next = i === revealed;
          return (
            <li
              key={h.id}
              className={`hint hint--${h.id}${open ? " hint--open" : ""}${next ? " hint--next" : ""}`}
            >
              <header className="hint__head">
                <span className="hint__icon"><HintIcon id={h.id} /></span>
                <h3 className="hint__title">{h.title}</h3>
                {open ? (
                  <span className="hint__n">{ROMAN[i] ?? i + 1}</span>
                ) : (
                  <span className="hint__locked">
                    <LockIcon />
                    {next ? "Next wrong guess" : `After ${i + 1} wrong`}
                  </span>
                )}
              </header>
              {open && (
                <div className="hint__body">
                  <HintContent hint={h} champs={champs} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function HintContent({ hint, champs }: { hint: Hint; champs: Map<string, Champion> }) {
  switch (hint.id) {
    case "event": {
      const color = LEAGUE_COLOR[hint.league] ?? "var(--muted)";
      return (
        <>
          <span className="league-tag" style={{ "--league": color } as CSSProperties}>{hint.league}</span>
          <p className="hint__big">{hint.event}</p>
          <p className="hint__sub">
            {hint.stage && <span>{hint.stage}</span>}
            <span>{hint.date}</span>
          </p>
        </>
      );
    }
    case "series": {
      const done = hint.score.reduce((n, s) => n + s.wins, 0);
      return (
        <div className="series">
          <div className="stat-block">
            <span className="stat-block__k">Patch</span>
            <span className="stat-block__v">{hint.patch ?? "?"}</span>
          </div>
          <div className="series__right">
            {hint.bestOf > 1 ? (
              <>
                <div className="scoreline" aria-label={hint.text}>
                  <span className="scoreline__team scoreline__team--blue">{hint.score[0].short}</span>
                  <span className="scoreline__n">{hint.score[0].wins}</span>
                  <span className="scoreline__dash">–</span>
                  <span className="scoreline__n">{hint.score[1].wins}</span>
                  <span className="scoreline__team scoreline__team--red">{hint.score[1].short}</span>
                </div>
                <ol className="pips" aria-hidden="true">
                  {Array.from({ length: hint.bestOf }, (_, i) => (
                    <li key={i} className={i < done ? "is-played" : i === hint.gameNumber - 1 ? "is-now" : ""} />
                  ))}
                </ol>
                <p className="hint__sub"><span>Game {hint.gameNumber} of a {hint.format}</span></p>
              </>
            ) : (
              <>
                <p className="hint__big">Best of 1</p>
                <p className="hint__sub"><span>A single game, no series</span></p>
              </>
            )}
          </div>
        </div>
      );
    }
    case "fearless": {
      const label = { hard: "Hard Fearless", soft: "Soft Fearless", none: "Standard draft" }[hint.mode];
      return (
        <>
          <span className={`mode-badge mode-badge--${hint.mode}`}>{label}</span>
          <p className="hint__rule">{hint.rule}</p>
          {hint.mode !== "none" && hint.champions.length === 0 && (
            <p className="hint__sub">
              <span>{hint.gameNumber <= 1 ? "Game 1: nothing burned yet" : `Nothing burned for ${hint.team} yet`}</span>
            </p>
          )}
          {hint.champions.length > 0 && (
            <>
              <p className="hint__label">
                Burned for {hint.team} <span className="hint__count">{hint.champions.length}</span>
              </p>
              <ul className="burned" aria-label={`Unavailable to ${hint.team}`}>
                {hint.champions.map((id) => (
                  <li key={id} title={champs.get(id)?.name ?? id}>
                    <ChampIcon champ={champs.get(id)} id={id} size={34} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      );
    }
    case "rosters":
      return (
        <div className="rosters">
          {hint.teams.map((t) => (
            <div key={t.side} className={`roster roster--${t.side}${t.side === hint.acting ? " is-acting" : ""}`}>
              <h4 className="roster__team">
                {t.short}
                {t.side === hint.acting && <span className="roster__tag">Drafting</span>}
              </h4>
              <ul>
                {t.players.map((p) => (
                  <li key={p.role + p.name} className="roster__row">
                    <RoleIcon role={p.role} size={16} />
                    <span className="sr-only">{ROLE_LABEL[p.role] ?? p.role}: </span>
                    <span className="roster__name">{p.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );
    case "role":
      return (
        <div className="role-hint">
          <span className="role-hint__mark">
            {hint.role ? <RoleIcon role={hint.role} size={34} /> : <span aria-hidden="true">?</span>}
          </span>
          <div>
            <p className="hint__big">{hint.role ? ROLE_LABEL[hint.role] : "Off-meta"}</p>
            <p className="hint__sub">
              <span>
                {hint.player
                  ? `${hint.team}'s ${hint.player} plays it`
                  : hint.role
                    ? hint.kind === "ban" ? "Where it's usually played" : "Its usual role"
                    : "Rarely picked in pro play"}
              </span>
            </p>
          </div>
        </div>
      );
    case "meta": {
      const pct = hint.presence === null ? null : Math.round(hint.presence * 100);
      return (
        <>
          <ul className="tag-chips" aria-label="Classes">
            {(hint.tags.length ? hint.tags : ["Class unknown"]).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {pct !== null && (
            <div className="presence">
              <div className="presence__top">
                <span className="hint__label">Presence on {hint.patch}</span>
                <span className="presence__v">{pct}%</span>
              </div>
              <div className="meter" role="img" aria-label={`Picked or banned in ${pct}% of games`}>
                <span style={{ width: `${Math.max(pct, 2)}%` }} />
              </div>
              <p className="hint__sub"><span>of games it was picked or banned</span></p>
            </div>
          )}
        </>
      );
    }
  }
}
