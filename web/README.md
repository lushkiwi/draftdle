# Draftdle web

Static Vite + React + TypeScript site. It reads the JSON in `public/data/` (written by the
pipeline; see `../docs/DATA.md`) and loads champion icons from Data Dragon. No backend.

```sh
npm install
npm run dev      # dev server at http://localhost:5173
npm test         # vitest: game logic in src/game/
npm run build    # type-check, then build to dist/
npm run preview  # serve dist/
```

`dist/` is self-contained (data files are copied from `public/`) and uses relative URLs, so it
can be served from any static host or sub-path.

## Layout

- `src/game/`: pure game logic, no React: data loading, puzzle choice (daily schedule and
  seeded fallback, infinite filters), hints (`HINTS` in `hints.ts` sets their order), guess
  validation, share text, stats, storage.
- `src/components/`, `src/modes/`: the UI. `modes/Daily.tsx` and `modes/Infinite.tsx` own each
  mode's state and storage.
- `src/assets/fonts/`: self-hosted Sofia Sans and Sofia Sans Condensed (SIL OFL, see
  `public/fonts/OFL.txt`).
