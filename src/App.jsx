/* Worldle+ app shell — routing + light/dark theme. */
import { useState, useEffect } from "react";
import { Home, GameScreen } from "./screens/Game.jsx";
import { StatsView } from "./screens/Results.jsx";
import { loadDaily } from "./lib/daily.js";

// Baked design defaults (the design tool's live tweaks panel is not shipped).
const ACCENT = "green";
const FONT = "grotesk";
const LOOK = "soft";
const MAX_GUESSES = 6;
const HINT_BASE = 1; // "normal"

export default function App() {
  const [theme, setTheme] = useState("light");
  const [view, setView] = useState("home");
  const [mode, setMode] = useState("flag");
  const [tick, setTick] = useState(0); // force re-read of stored game state
  const [daily, setDaily] = useState(null);
  const [dailyReady, setDailyReady] = useState(false);

  // Apply theme tokens to <html>
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = theme;
    r.dataset.accent = ACCENT;
    r.dataset.font = FONT;
    r.dataset.look = LOOK;
  }, [theme]);

  // Load the AI-curated daily lineup once (falls back to null = seeded mode).
  useEffect(() => {
    loadDaily().then((d) => { setDaily(d); setDailyReady(true); });
  }, []);

  const goPlay = (m) => { setMode(m); setView("game"); };
  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <div className="app">
      <div className="shell">
        <header className="hdr">
          <div className="brand">
            <span className="globe">🌍</span>
            <span>Worldle<span className="plus">+</span></span>
          </div>
          <div className="hdr-actions">
            <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle light / dark">
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {dailyReady && view === "home" && <Home onPlay={goPlay} daily={daily} />}
          {dailyReady && view === "game" && (
            <GameScreen
              key={mode}
              modeKey={mode}
              maxGuesses={MAX_GUESSES}
              hintBase={HINT_BASE}
              daily={daily}
              onShowStats={() => setView("stats")}
              onSolved={() => setTick((x) => x + 1)}
            />
          )}
          {view === "stats" && <StatsView key={"stats" + tick} />}
        </main>

        <nav className="nav">
          <button className={view === "home" || view === "game" ? "active" : ""} onClick={() => setView("home")}>
            <span className="ico">🎯</span>Play
          </button>
          <button className={view === "stats" ? "active" : ""} onClick={() => setView("stats")}>
            <span className="ico">📊</span>Stats
          </button>
        </nav>
      </div>
    </div>
  );
}
