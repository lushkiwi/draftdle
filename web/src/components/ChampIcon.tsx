import { useState } from "react";
import type { Champion } from "../game/types";

interface Props {
  champ: Champion | undefined;
  /** Fallback id when the champion isn't in champions.json. */
  id?: string;
  size?: number;
  className?: string;
  /** Set when a nearby label already names the champion. */
  decorative?: boolean;
}

/** Square Data Dragon icon with a lettered fallback if the image fails. */
export function ChampIcon({ champ, id, size = 40, className = "", decorative = false }: Props) {
  const [failed, setFailed] = useState(false);
  const name = champ?.name ?? id ?? "Unknown champion";
  const style = { width: size, height: size };
  if (!champ || failed) {
    return (
      <span
        className={`champ-icon champ-icon--fallback ${className}`}
        style={style}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : name}
        aria-hidden={decorative || undefined}
      >
        {name.slice(0, 2)}
      </span>
    );
  }
  return (
    <img
      className={`champ-icon ${className}`}
      src={champ.icon}
      alt={decorative ? "" : name}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      style={style}
    />
  );
}
