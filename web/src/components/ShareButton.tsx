import { useEffect, useRef, useState } from "react";
import { track } from "../game/track";

async function copy(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function ShareButton({ text, mode }: { text: string; mode: "daily" | "infinite" }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <div className="share">
      <button
        type="button"
        className="btn btn--primary"
        onClick={async () => {
          const ok = await copy(text);
          track("draftdle_share", { mode, copied: ok });
          setState(ok ? "copied" : "failed");
          window.clearTimeout(timer.current);
          if (ok) timer.current = window.setTimeout(() => setState("idle"), 2500);
        }}
      >
        {state === "copied" ? "Copied" : "Share"}
      </button>
      <span className="sr-only" role="status">
        {state === "copied" ? "Result copied to clipboard" : ""}
      </span>
      {state === "failed" && (
        <label className="share__fallback">
          Copy this:
          <textarea readOnly value={text} rows={3} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
