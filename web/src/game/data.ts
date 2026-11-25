import type { ChampionsFile, DailyFile, Game, IndexFile } from "./types";

export type Fetcher = (url: string) => Promise<Response>;

/** Base-aware data URL. With Vite's `base: "./"` this stays relative to the page. */
export function dataUrl(path: string, base: string = import.meta.env?.BASE_URL ?? "./"): string {
  return `${base.endsWith("/") ? base : base + "/"}data/${path}`;
}

async function getJSON<T>(url: string, fetcher: Fetcher): Promise<T> {
  const res = await fetcher(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export interface DataSource {
  champions(): Promise<ChampionsFile>;
  index(): Promise<IndexFile>;
  /** null when daily.json is missing or unreadable; the site then derives puzzles itself. */
  daily(): Promise<DailyFile | null>;
  game(id: string): Promise<Game>;
}

/** Loads data files lazily and caches each one, so a game file is fetched at most once. */
export function createDataSource(fetcher: Fetcher = (u) => fetch(u), base?: string): DataSource {
  const cache = new Map<string, Promise<unknown>>();
  const once = <T>(key: string, load: () => Promise<T>): Promise<T> => {
    if (!cache.has(key)) {
      const p = load();
      cache.set(key, p);
      p.catch(() => cache.delete(key)); // allow a retry after a failure
    }
    return cache.get(key) as Promise<T>;
  };
  return {
    champions: () => once("champions", () => getJSON<ChampionsFile>(dataUrl("champions.json", base), fetcher)),
    index: () => once("index", () => getJSON<IndexFile>(dataUrl("index.json", base), fetcher)),
    daily: () =>
      once("daily", () =>
        getJSON<DailyFile>(dataUrl("daily.json", base), fetcher).then(
          (d) => (d && Array.isArray(d.puzzles) ? d : null),
          () => null,
        ),
      ),
    game: (id) =>
      once(`game:${id}`, () =>
        getJSON<Game>(dataUrl(`games/${encodeURIComponent(id)}.json`, base), fetcher).then((g) => {
          if (!Array.isArray(g.actions) || g.actions.length === 0) throw new Error(`Game ${id} has no actions`);
          return g;
        }),
      ),
  };
}
