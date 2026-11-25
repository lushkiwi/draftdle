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

const ART = "https://ddragon.leagueoflegends.com/cdn/img/champion";

/** Data Dragon art for a champion: a face-centred square tile, or the wide centred splash. */
export function champArt(id: string, kind: "tiles" | "centered" = "tiles"): string {
  return `${ART}/${kind}/${id}_0.jpg`;
}

/**
 * Decorative champion art that removes itself if the image fails. `wide` serves the face tile
 * on phones and the wider centred splash where the slot is wide enough to need it.
 */
export function ChampArt({
  id, kind = "tiles", className = "", wide = false,
}: { id: string; kind?: "tiles" | "centered"; className?: string; wide?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  if (wide) {
    return (
      <picture>
        <source media="(min-width: 720px)" srcSet={champArt(id, "centered")} />
        <img
          className={className}
          src={champArt(id, "tiles")}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      </picture>
    );
  }
  return (
    <img
      className={className}
      src={champArt(id, kind)}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
