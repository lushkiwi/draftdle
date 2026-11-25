import { useEffect, useRef, useState } from "react";
import { msUntilLocalMidnight } from "../game/util";

function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return [h, m, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Time to the next local midnight; calls `onRollover` once when it passes. */
export function Countdown({ onRollover }: { onRollover?: () => void }) {
  const [left, setLeft] = useState(() => msUntilLocalMidnight());
  const start = useRef(Date.now() + left);
  useEffect(() => {
    const t = window.setInterval(() => {
      const ms = start.current - Date.now();
      if (ms <= 0) {
        window.clearInterval(t);
        onRollover?.();
      }
      setLeft(ms);
    }, 1000);
    return () => window.clearInterval(t);
  }, [onRollover]);
  return (
    <p className="countdown">
      Next draft in <time className="countdown__t">{fmt(left)}</time>
    </p>
  );
}
