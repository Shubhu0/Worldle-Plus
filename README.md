# Worldle+

A daily geography guessing game — implemented in **Vite + React** from a [Claude Design](https://claude.ai/design) handoff bundle.

Four daily modes share one guess loop with great-circle distance, compass-arrow, and proximity-% feedback:

- 🏳️ **Flag** — name the country from its flag
- 🗺️ **Shape** — identify the country from its silhouette (d3-geo + topojson)
- 💬 **Language** — guess the country from a greeting
- 🍜 **Food** — find where a dish comes from

Every player gets the same puzzle each day (deterministic daily seeding). Progress and stats (win rate, streaks, guess distribution) persist in `localStorage`.

## Run

```bash
npm install
npm run dev      # start dev server
npm run build    # production build to dist/
npm run preview  # preview the build
```

## Structure

```
src/
  main.jsx            entry
  App.jsx             shell: header, routing (Play / Stats), light/dark toggle
  styles.css          design system (theme tokens via data-* on <html>)
  data/               COUNTRIES, CITIES, LANGUAGES, FOODS
  lib/                engine (geometry/seeding), store (localStorage), geo (silhouettes)
  components/ui.jsx   GuessInput, GuessRow, Confetti, toast
  screens/            Game (Home + GameScreen + modes), Results (overlay + stats)
```

## Daily content (AI-curated lineup)

Each day's puzzle lineup is **curated by Claude from the verified dataset** — Claude only chooses *which* real country/language/dish appears (loosely tied to a theme); it never invents geography facts, so distances, capitals, and populations stay accurate.

- `scripts/generate-daily.mjs` produces `public/daily.json` (today's lineup + theme) and appends to `public/daily-archive.json` (history, used to avoid recent repeats).
- With `ANTHROPIC_API_KEY` set it uses Claude (`claude-sonnet-4-6`); **without a key it falls back to deterministic seeded curation**, so it always produces a valid file.
- The app fetches `daily.json` at runtime. If it's missing or stale (not today's UTC date), the app falls back to the built-in deterministic daily seeding — the game never breaks.
- `.github/workflows/daily-puzzle.yml` runs the generator daily at 00:05 UTC and commits the result. Add your key as the `ANTHROPIC_API_KEY` repo secret to enable AI curation in CI.

Run it manually:

```bash
npm run gen:daily                        # seeded fallback
ANTHROPIC_API_KEY=sk-... npm run gen:daily   # AI-curated
```

## Notes

- Flags are served from [flagcdn.com](https://flagcdn.com); country outlines from [world-atlas](https://github.com/topojson/world-atlas) via jsDelivr. An internet connection is needed for these assets.
- The design's live "tweaks" panel (accent / look / font / difficulty switchers) was design-tool scaffolding and is not shipped. Those defaults are baked in: green accent, soft look, Hanken Grotesk, 6 guesses, normal hints. Light/dark toggle is kept in the header.
