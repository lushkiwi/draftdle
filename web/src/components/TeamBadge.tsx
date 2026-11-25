import { useState } from "react";
import type { Side, Team } from "../game/types";

/** Team logo, or a badge with the short name if there's no logo or it fails to load. */
export function TeamBadge({ team, side, size = 40 }: { team: Team; side: Side; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (team.logo && !failed) {
    return (
      <img
        className="team-logo"
        src={team.logo}
        alt={`${team.name} logo`}
        width={size}
        height={size}
        onError={() => setFailed(true)}
      />
    );
  }
  const color = team.color && /^#[0-9a-f]{3,8}$/i.test(team.color) ? team.color : undefined;
  const label = team.short.length > 4 ? team.short.replace(/[^A-Za-z0-9]/g, "").slice(0, 3) : team.short;
  return (
    <span
      className={`team-badge team-badge--${side}`}
      style={{ width: size, height: size, ...(color ? { background: color } : {}) }}
      role="img"
      aria-label={`${team.name} logo`}
    >
      {label.toUpperCase()}
    </span>
  );
}
