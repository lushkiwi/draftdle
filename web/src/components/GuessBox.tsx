import { useEffect, useId, useMemo, useRef, useState } from "react";
import { exactChampion, searchChampions, type Unavailable, UNAVAILABLE_LABEL } from "../game/round";
import type { Champion } from "../game/types";
import { ChampIcon } from "./ChampIcon";

interface Props {
  champions: Champion[];
  reasonFor: (id: string) => Unavailable | null;
  onGuess: (id: string) => void;
  /** Short status for screen readers and sighted users (e.g. why a pick was refused). */
  onMessage: (text: string) => void;
  label: string;
}

/** Champion search following the ARIA 1.2 combobox pattern (list autocomplete). */
export function GuessBox({ champions, reasonFor, onGuess, onMessage, label }: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // Track the highlighted option by champion id so it can't point past a shrinking result list.
  const [activeId, setActiveId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const options = useMemo(
    () => searchChampions(champions, query).map((c) => ({ c, reason: reasonFor(c.id) })),
    [champions, query, reasonFor],
  );

  const active = activeId ? options.findIndex((o) => o.c.id === activeId) : -1;
  const setActive = (i: number) => setActiveId(options[i]?.c.id ?? null);

  function updateQuery(q: string) {
    setQuery(q);
    setOpen(q.length > 0);
    // Highlight the first choosable match for the new text.
    const first = q ? searchChampions(champions, q).find((c) => !reasonFor(c.id)) : undefined;
    setActiveId(first?.id ?? null);
  }

  useEffect(() => {
    if (!open || active < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function choose(index: number) {
    const o = options[index];
    if (!o) return;
    if (o.reason) {
      onMessage(`${o.c.name}: ${UNAVAILABLE_LABEL[o.reason].toLowerCase()}.`);
      return;
    }
    onGuess(o.c.id);
    updateQuery("");
    inputRef.current?.focus();
  }

  function move(delta: number) {
    if (!options.length) return;
    setOpen(true);
    const n = options.length;
    setActive(active < 0 ? (delta > 0 ? 0 : n - 1) : (((active + delta) % n) + n) % n);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (e.altKey) setOpen(true);
        else move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "PageDown":
        if (open) { e.preventDefault(); move(8); }
        break;
      case "PageUp":
        if (open) { e.preventDefault(); move(-8); }
        break;
      case "Enter": {
        e.preventDefault();
        if (open && active >= 0) choose(active);
        else {
          const exact = exactChampion(champions, query);
          if (exact) choose(options.findIndex((o) => o.c.id === exact.id));
          else if (query) onMessage("Choose a champion from the list.");
        }
        break;
      }
      case "Escape":
        e.preventDefault();
        if (open) setOpen(false);
        else updateQuery("");
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  }

  const showList = open && options.length > 0;
  const activeOption = showList && active >= 0 ? `${id}-opt-${options[active].c.id}` : undefined;

  return (
    <div className="combo">
      <label htmlFor={`${id}-input`} className="combo__label">
        {label}
      </label>
      <div className="combo__field">
        <input
          ref={inputRef}
          id={`${id}-input`}
          className="combo__input"
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Type a champion…"
          value={query}
          onChange={(e) => updateQuery(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => setOpen(false)}
          onClick={() => query && setOpen(true)}
        />
        <button
          type="button"
          className="btn btn--primary combo__submit"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (active >= 0) choose(active);
            else {
              const exact = exactChampion(champions, query);
              if (exact) choose(options.findIndex((o) => o.c.id === exact.id));
              else onMessage(query ? "Choose a champion from the list." : "Type a champion name first.");
            }
            inputRef.current?.focus();
          }}
        >
          Lock in
        </button>
      </div>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label="Champions"
        className="combo__list"
        hidden={!showList}
      >
        {showList &&
          options.map((o, i) => (
            <li
              key={o.c.id}
              id={`${id}-opt-${o.c.id}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              aria-disabled={o.reason ? true : undefined}
              className={`combo__opt${i === active ? " is-active" : ""}${o.reason ? " is-disabled" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => active !== i && setActive(i)}
              onClick={() => choose(i)}
            >
              <ChampIcon champ={o.c} size={32} decorative />
              <span className="combo__name">{o.c.name}</span>
              {o.reason && <span className="combo__why">{UNAVAILABLE_LABEL[o.reason]}</span>}
            </li>
          ))}
      </ul>
    </div>
  );
}
