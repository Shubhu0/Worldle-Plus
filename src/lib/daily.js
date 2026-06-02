/* Worldle+ daily-lineup loader.
   Fetches the AI-curated public/daily.json once. If it's missing or stale
   (not for today's UTC date), callers fall back to deterministic seeding. */

let _promise = null;

export function todayKey() {
  return new Date().toISOString().slice(0, 10); // UTC YYYY-MM-DD, matches midnight-UTC rollover
}

export function loadDaily() {
  if (_promise) return _promise;
  _promise = fetch(import.meta.env.BASE_URL + "daily.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d && d.date === todayKey() ? d : null)) // ignore stale files
    .catch(() => null);
  return _promise;
}

/* Resolve the curated pick for a mode to an index into its guess pool.
   Pools are normalized so the typed value (country / language / dish) is `.name`.
   Returns -1 when there's no valid curated pick (caller uses seeded index). */
export function dailyPickIndex(modeKey, pool, daily) {
  const sel = daily && daily.modes && daily.modes[modeKey];
  if (!sel) return -1;
  return pool.findIndex((x) => x.name === sel);
}
