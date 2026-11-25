// Small line icons for the hint cards and roles. Drawn for Draftdle on a 24px grid.
import type { HintId } from "../game/hints";
import type { Role } from "../game/types";

const base = {
  width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
};

const HINT_PATHS: Record<HintId, JSX.Element> = {
  // trophy
  event: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
    </>
  ),
  // stacked games
  series: (
    <>
      <rect x="4" y="9" width="16" height="11" rx="2" />
      <path d="M6.5 6h11M9 3h6" />
    </>
  ),
  // flame
  fearless: (
    <path d="M12 3c.5 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1.2-3.6 2.4-4.6.2 1.5.9 2.6 2.1 3.1C11 9 11.3 5.6 12 3Z" />
  ),
  // two people
  rosters: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M15.5 5.3a3 3 0 0 1 0 5.4M17 14a5.5 5.5 0 0 1 3.5 5" />
    </>
  ),
  // crosshair
  role: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  // bars
  meta: <path d="M5 20V12M10 20V6M15 20v-9M20 20V4M3 20h18" />,
};

export function HintIcon({ id }: { id: HintId }) {
  return <svg {...base}>{HINT_PATHS[id]}</svg>;
}

export function LockIcon() {
  return (
    <svg {...base} width={16} height={16}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Role marks: a lane map for the three lanes, a fang for jungle, a shield for support. */
const ROLE_PATHS: Record<Role, JSX.Element> = {
  top: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" opacity="0.35" />
      <path d="M4 15V4h11" strokeWidth="3.2" />
    </>
  ),
  mid: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" opacity="0.35" />
      <path d="M7 17 17 7" strokeWidth="3.2" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" opacity="0.35" />
      <path d="M9 20h11V9" strokeWidth="3.2" />
    </>
  ),
  jungle: <path d="M7 3c1 5 2.5 8 5 10.5C14.5 11 16 8 17 3c2 4 2.5 9-1 13l-4 5-4-5c-3.5-4-3-9-1-13Z" />,
  support: (
    <>
      <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z" />
      <path d="M12 8.5v6M9 11.5h6" />
    </>
  ),
};

export function RoleIcon({ role, size = 18 }: { role: Role; size?: number }) {
  return (
    <svg {...base} width={size} height={size} className={`role-icon role-icon--${role}`}>
      {ROLE_PATHS[role]}
    </svg>
  );
}
