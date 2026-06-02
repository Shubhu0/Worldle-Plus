/* Worldle+ result overlay, share card, stats view. */
import { useState } from "react";
import { Engine } from "../lib/engine.js";
import { Store } from "../lib/store.js";

export function buildShareText(label, puzzle, rows, won, maxGuesses) {
  const head = `Worldle+ 🌍 ${label} #${puzzle}`;
  const score = `${won ? rows.length : "X"}/${maxGuesses}`;
  const grid = rows.map((r) => Engine.proximitySquares(r.prox) + " " + (r.exact ? "🎯" : r.arrow)).join("\n");
  return `${head}\n${score}\n\n${grid}`;
}

export function ResultOverlay({ modeKey, label, target, guesses, won, maxGuesses, onClose, onShowStats }) {
  const rows = guesses.map((g) => {
    const exact = g.name === target.name;
    const d = exact ? 0 : Engine.distanceKm(g, target);
    return { prox: exact ? 1 : Engine.proximity(d), exact, arrow: exact ? "🎉" : Engine.arrowFor(Engine.bearing(g, target)).arrow };
  });
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = buildShareText(label, target.__puzzle, rows, won, maxGuesses);
    try { await navigator.clipboard.writeText(text); } catch (e) {}
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 55, background: "color-mix(in oklch, var(--bg) 40%, rgba(0,0,0,.5))",
      display: "flex", alignItems: "flex-end", justifyContent: "center", animation: "fadeIn .2s ease",
    }}>
      <div onClick={(e) => e.stopPropagation()} className="card" style={{
        width: "100%", maxWidth: "var(--maxw)", margin: "0 auto", borderBottomLeftRadius: 0, borderBottomRightRadius: 0,
        padding: "22px var(--step) calc(26px + env(safe-area-inset-bottom))", animation: "slideUp .28s cubic-bezier(.2,.8,.2,1)",
        borderBottom: "none",
      }}>
        <div style={{ width: 40, height: 4, borderRadius: 4, background: "var(--border)", margin: "0 auto 18px" }} />
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: won ? "var(--accent)" : "var(--muted)" }}>
            {won ? "Solved" : "Out of guesses"}
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", margin: "6px 0 14px" }}>
            {won ? (rows.length === 1 ? "First try! 🤯" : `Nice — ${rows.length}/${maxGuesses}`) : "Next time!"}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "center", marginBottom: 18 }}>
          <img src={`https://flagcdn.com/80x60/${target.iso2}.png`} width="64" height="48" alt="" style={{ borderRadius: 6, boxShadow: "0 4px 14px -6px var(--shadow)" }} />
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: "-0.01em" }}>{target.name}</div>
            <div className="muted" style={{ fontSize: 14 }}>{target.__sub || target.country || target.capital}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, margin: "0 auto 18px", maxWidth: 240 }}>
          {rows.map((r, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 17, letterSpacing: "2px" }}>
              <span>{Engine.proximitySquares(r.prox)}</span>
              <span>{r.exact ? "🎯" : r.arrow}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={share} style={{
            flex: 1, padding: "14px", border: "none", borderRadius: "var(--radius-sm)",
            background: "var(--accent)", color: "var(--accent-ink)", fontWeight: 800, fontSize: 15,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          }}>
            {copied ? "Copied! ✓" : "Share result"}
          </button>
          <button onClick={onShowStats} style={{
            padding: "14px 18px", border: "var(--card-border)", borderRadius: "var(--radius-sm)",
            background: "var(--surface)", color: "var(--text)", fontWeight: 700, fontSize: 15,
          }}>Stats</button>
        </div>
        <button onClick={onClose} style={{
          width: "100%", marginTop: 10, padding: "10px", border: "none", background: "none",
          color: "var(--muted)", fontWeight: 600, fontSize: 14,
        }}>Close</button>
      </div>
    </div>
  );
}

/* ---------- Stats view ---------- */
const MODE_TABS = [
  { key: "flag", label: "Flag" },
  { key: "silhouette", label: "Shape" },
  { key: "language", label: "Lang" },
  { key: "food", label: "Food" },
];
function StatNum({ n, label }) {
  return (
    <div style={{ textAlign: "center", flex: 1 }}>
      <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.02em" }}>{n}</div>
      <div className="muted" style={{ fontSize: 11, fontWeight: 600, marginTop: 2 }}>{label}</div>
    </div>
  );
}
export function StatsView() {
  const [tab, setTab] = useState("flag");
  const st = Store.getStats(tab);
  const winPct = st.played ? Math.round((st.wins / st.played) * 100) : 0;
  const maxDist = Math.max(1, ...st.dist);
  return (
    <div style={{ padding: "8px var(--step) 28px", animation: "fadeIn .25s ease" }}>
      <h2 style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", margin: "10px 2px 14px" }}>Statistics</h2>
      <div style={{ display: "flex", gap: 6, marginBottom: 18 }}>
        {MODE_TABS.map((m) => (
          <button key={m.key} onClick={() => setTab(m.key)} style={{
            flex: 1, padding: "9px", borderRadius: "var(--radius-sm)", fontWeight: 700, fontSize: 14,
            border: "var(--card-border)",
            background: tab === m.key ? "var(--accent)" : "var(--surface)",
            color: tab === m.key ? "var(--accent-ink)" : "var(--text)",
          }}>{m.label}</button>
        ))}
      </div>
      <div className="card" style={{ padding: "20px 16px", display: "flex", marginBottom: 16 }}>
        <StatNum n={st.played} label="Played" />
        <StatNum n={winPct + "%"} label="Win rate" />
        <StatNum n={st.streak} label="Streak" />
        <StatNum n={st.maxStreak} label="Max streak" />
      </div>
      <div className="card" style={{ padding: "18px 16px" }}>
        <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 14 }}>
          Guess distribution
        </div>
        {st.dist.slice(0, 6).map((c, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 7 }}>
            <span className="mono" style={{ width: 14, fontSize: 13, color: "var(--muted)" }}>{i + 1}</span>
            <div style={{ flex: 1, background: "var(--tile-empty)", borderRadius: 5, height: 22, overflow: "hidden" }}>
              <div style={{
                width: `${(c / maxDist) * 100}%`, minWidth: c ? 26 : 0, height: "100%",
                background: "var(--accent)", borderRadius: 5, display: "flex", alignItems: "center",
                justifyContent: "flex-end", paddingRight: 7, color: "var(--accent-ink)", fontSize: 12,
                fontWeight: 800, transition: "width .5s ease",
              }}>{c > 0 ? c : ""}</div>
            </div>
          </div>
        ))}
        {st.played === 0 && <div className="muted" style={{ fontSize: 14, textAlign: "center", marginTop: 6 }}>No games yet — go play!</div>}
      </div>
    </div>
  );
}
