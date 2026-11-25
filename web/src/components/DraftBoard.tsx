import { phaseOf, type Slot, sideBoard } from "../game/draft";
import type { Champion, Game, Side, Team } from "../game/types";
import type { RoundStatus } from "../game/round";
import { ChampArt, ChampIcon } from "./ChampIcon";
import { TeamBadge } from "./TeamBadge";

interface Props {
  game: Game;
  step: number;
  status: RoundStatus;
  champs: Map<string, Champion>;
}

/** Broadcast-style draft: a scorebug with both teams, then each side's bans and picks. */
export function DraftBoard({ game, step, status, champs }: Props) {
  const over = status !== "playing";
  const total = game.actions.length;
  return (
    <section className="board" aria-label="Draft">
      <header className="scorebug">
        <TeamPlate team={game.blue} side="blue" won={over && game.winner === "blue"} />
        <div className="scorebug__mid">
          <span className="scorebug__phase">{over ? "Draft complete" : phaseOf(step)}</span>
          <span className="scorebug__vs" aria-hidden="true">VS</span>
          <span className="scorebug__step">
            {over ? `${total} / ${total}` : `Turn ${step + 1} / ${total}`}
          </span>
        </div>
        <TeamPlate team={game.red} side="red" won={over && game.winner === "red"} />
      </header>
      <div className="board__cols">
        {(["blue", "red"] as const).map((side) => (
          <SideColumn key={side} side={side} game={game} step={step} over={over} status={status} champs={champs} />
        ))}
      </div>
    </section>
  );
}

function TeamPlate({ team, side, won }: { team: Team; side: Side; won: boolean }) {
  return (
    <div className={`plate plate--${side}`}>
      <TeamBadge team={team} side={side} />
      <div className="plate__names">
        <span className="plate__short">{team.short}</span>
        {team.name !== team.short && <span className="plate__full">{team.name}</span>}
      </div>
      {won && <span className="plate__won">Victory</span>}
    </div>
  );
}

function SideColumn({
  side, game, step, over, status, champs,
}: { side: Side; game: Game; step: number; over: boolean; status: RoundStatus; champs: Map<string, Champion> }) {
  const team = game[side];
  const board = sideBoard(game, side, step, over);
  return (
    <div className={`side side--${side}`}>
      <ol className="bans" aria-label={`${team.short} bans`}>
        {board.bans.map((s, i) => (
          <BanSlot key={s.step} slot={s} n={i + 1} status={status} champs={champs} />
        ))}
      </ol>
      <ol className="picks" aria-label={`${team.short} picks`}>
        {board.picks.map((s, i) => (
          <PickSlot key={s.step} slot={s} n={i + 1} side={side} status={status} champs={champs} />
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
        <ChampIcon champ={champ} id={slot.champion} size={34} decorative />
      ) : slot.state === "done" ? (
        <span className="ban__none" aria-hidden="true">—</span>
      ) : slot.state === "current" ? (
        <span className="slot__q" aria-hidden="true">?</span>
      ) : null}
    </li>
  );
}

function PickSlot({
  slot, n, side, status, champs,
}: { slot: Slot; n: number; side: Side; status: RoundStatus; champs: Map<string, Champion> }) {
  const champ = slot.champion ? champs.get(slot.champion) : undefined;
  const name = champ?.name ?? slot.champion ?? "";
  const code = `${side === "blue" ? "B" : "R"}${n}`;
  return (
    <li className={slotClass("pick", slot, status)} aria-current={slot.state === "current" ? "step" : undefined}>
      {slot.state === "done" && slot.champion && <ChampArt id={slot.champion} className="pick__art" wide />}
      <span className="pick__code" aria-hidden="true">{code}</span>
      <span className="pick__name">
        <span className="sr-only">Pick {n}: </span>
        {slot.state === "done" ? name : slot.state === "current" ? (
          <><span className="slot__q" aria-hidden="true">?</span><span className="pick__now">Picking</span></>
        ) : ""}
      </span>
    </li>
  );
}
