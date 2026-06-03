/* Worldle+ persistence — daily game state + aggregate stats in localStorage. */
const KEY = "worldleplus.v1";
function loadAll() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; }
  catch (e) { return {}; }
}
function saveAll(s) { localStorage.setItem(KEY, JSON.stringify(s)); }

function blankStats() {
  return { played: 0, wins: 0, streak: 0, maxStreak: 0, dist: [0, 0, 0, 0, 0, 0, 0, 0], lastPuzzle: null };
}
// Per-mode game record for a given puzzle number
function getGame(mode, puzzle) {
  const all = loadAll();
  const g = all.games && all.games[mode];
  if (g && g.puzzle === puzzle) return g;
  return null;
}
function saveGame(mode, game) {
  const all = loadAll();
  all.games = all.games || {};
  all.games[mode] = game;
  saveAll(all);
}
function getStats(mode) {
  const all = loadAll();
  return (all.stats && all.stats[mode]) || blankStats();
}
// Record a finished game once. won + guesses (1..N) for distribution.
function recordResult(mode, puzzle, won, guesses) {
  const all = loadAll();
  all.stats = all.stats || {};
  const st = all.stats[mode] || blankStats();
  if (st.lastRecorded === puzzle) { return st; } // already recorded
  st.played += 1;
  if (won) {
    st.wins += 1;
    // streak continues if previous puzzle was the day before
    st.streak = st.lastResultPuzzle === puzzle - 1 && st.lastResultWon ? st.streak + 1 : 1;
    st.maxStreak = Math.max(st.maxStreak, st.streak);
    st.lastWinPuzzle = puzzle;
    if (guesses >= 1 && guesses <= 8) st.dist[guesses - 1] += 1;
  } else {
    st.streak = 0;
  }
  st.lastRecorded = puzzle;
  st.lastResultPuzzle = puzzle;
  st.lastResultWon = won;
  all.stats[mode] = st;
  saveAll(all);
  return st;
}
function getPref(k, d) { const all = loadAll(); return (all.prefs && all.prefs[k] != null) ? all.prefs[k] : d; }
function setPref(k, v) { const all = loadAll(); all.prefs = all.prefs || {}; all.prefs[k] = v; saveAll(all); }

export const Store = { getGame, saveGame, getStats, recordResult, getPref, setPref, blankStats };
