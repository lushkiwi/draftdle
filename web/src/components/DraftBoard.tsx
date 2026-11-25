import { type Slot, sideBoard } from "../game/draft";
import type { Champion, Game, Side } from "../game/types";
import type { RoundStatus } from "../game/round";
import { ChampIcon } from "./ChampIcon";
import { TeamBadge } from "./TeamBadge";

interface Props {
  game: Game;
  step: number;
  status: RoundStatus;
  champs: Map<string, Champion>;
}

export function DraftBoard({ game, step, status, champs }: Props) {
  const over = status !== "playing";
  return (
    <section className="board" aria-label="Draft">
      {(["blue", "red"] as const).map((side) => (
        <SideColumn key={side} side={side} game={game} step={step} over={over} status={status} champs={champs} />
      ))}
    </section>
  );
}

function SideColumn({
  side, game, step, over, status, champs,
}: { side: Side; game: Game; step: number; over: boolean; status: RoundStatus; champs: Map<string, Champion> }) {
  const team = game[side];
  const board = sideBoard(game, side, step, over);
  const won = over && game.winner === side;
  return (
    <div className={`side side--${side}`}>
      <header className="side__team">
        <TeamBadge team={team} side={side} />
        <div className="side__names">
          <span className="side__short">{team.short}</span>
          {team.name !== team.short && <span className="side__full">{team.name}</span>}
        </div>
        {won && <span className="side__won">Won</span>}
      </header>
      <ol className="bans" aria-label={`${team.short} bans`}>
        {board.bans.map((s, i) => (
          <BanSlot key={s.step} slot={s} n={i + 1} status={status} champs={champs} />
        ))}
      </ol>
      <ol className="picks" aria-label={`${team.short} picks`}>
        {board.picks.map((s, i) => (
          <PickSlot key={s.step} slot={s} n={i + 1} status={status} champs={champs} />
        ))}
      </ol>
    </div>
  );
}

function slotClass(base: string, s: Slot, status: RoundStatus): string {
  const cls = [base, `${base}--${s.state}`];
  if (s.isAnswer && status !== "playing") cls.push(`${base}--answer`, `${base}--${status}`);
  return cls.join(" ");
}

function BanSlot({ slot, n, status, champs }: { slot: Slot; n: number; status: RoundStatus; champs: Map<string, Champion> }) {
  const champ = slot.champion ? champs.get(slot.champion) : undefined;
  let label: string;
  if (slot.state === "current") label = `Ban ${n}: being chosen now`;
  else if (slot.state === "empty") label = `Ban ${n}: not yet`;
  else label = slot.champion ? `Ban ${n}: ${champ?.name ?? slot.champion}` : `Ban ${n}: no ban`;
  return (
    <li className={slotClass("ban", slot, status)} aria-label={label} aria-current={slot.state === "current" ? "step" : undefined}>
      {slot.state === "done" && slot.champion ? (
        <ChampIcon champ={champ} id={slot.champion} size={32} decorative />
      ) : slot.state === "done" ? (
        <span className="ban__none" aria-hidden="true">no ban</span>
      ) : slot.state === "current" ? (
        <span className="slot__q" aria-hidden="true">?</span>
      ) : null}
    </li>
  );
}

function PickSlot({ slot, n, status, champs }: { slot: Slot; n: number; status: RoundStatus; champs: Map<string, Champion> }) {
  const champ = slot.champion ? champs.get(slot.champion) : undefined;
  const name = champ?.name ?? slot.champion ?? "";
  return (
    <li className={slotClass("pick", slot, status)} aria-current={slot.state === "current" ? "step" : undefined}>
      <span className="pick__art">
        {slot.state === "done" && slot.champion ? (
          <ChampIcon champ={champ} id={slot.champion} size={48} decorative />
        ) : slot.state === "current" ? (
          <span className="slot__q" aria-hidden="true">?</span>
        ) : null}
      </span>
      <span className="pick__label">
        <span className="pick__n">Pick {n}</span>
        <span className="pick__name">
          {slot.state === "done" ? name : slot.state === "current" ? "Picking…" : ""}
        </span>
      </span>
    </li>
  );
}
