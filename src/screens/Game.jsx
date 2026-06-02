/* Worldle+ game screens. Unified guess loop across Flag / Shape / Language / Food.
 *
 * What the player guesses per mode:
 *   flag, silhouette -> a COUNTRY
 *   language         -> a LANGUAGE (clued by the origin country's flag)
 *   food             -> a DISH     (clued by the origin country's flag)
 *
 * Distance / arrow / proximity feedback always works because every guessable
 * item carries its country's lat/lng (languages & dishes resolve to their origin
 * country). The geography facts come only from the verified dataset. */
import { useState, useRef, useEffect, useMemo } from "react";
import { Engine } from "../lib/engine.js";
import { Store } from "../lib/store.js";
import { getSilhouette } from "../lib/geo.js";
import { dailyPickIndex } from "../lib/daily.js";
import { COUNTRIES } from "../data/countries.js";
import { LANGUAGES, FOODS } from "../data/culture.js";
import { GuessInput, GuessRow, Confetti, useToast } from "../components/ui.jsx";
import { ResultOverlay } from "./Results.jsx";

/* ---------- Normalized guess pools ----------
   Each entry: { name (what you type), iso2 (origin flag), lat/lng + country
   facts (for proximity & hints), item (raw culture record), __sub (reveal). */
function langPool() {
  return LANGUAGES.map((it) => {
    const c = COUNTRIES.find((x) => x.name === it.country) || {};
    return { ...c, name: it.language, iso2: c.iso2, item: it, __sub: c.name };
  });
}
function foodPool() {
  return FOODS.map((it) => {
    const c = COUNTRIES.find((x) => x.name === it.country) || {};
    return { ...c, name: it.dish, iso2: c.iso2, item: it, __sub: c.name };
  });
}

/* ---------- Prompt renderers ---------- */
function PromptCard({ children, tall }) {
  return (
    <div className="card" style={{
      display: "grid", placeItems: "center", padding: 18,
      minHeight: tall ? 230 : 170, marginBottom: 14, overflow: "hidden",
    }}>{children}</div>
  );
}

function PromptLabel({ children }) {
  return (
    <div className="muted" style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", marginBottom: 14 }}>
      {children}
    </div>
  );
}

function FlagImg({ iso2, alt }) {
  return (
    <img
      src={`https://flagcdn.com/w320/${iso2}.png`}
      alt={alt}
      style={{ width: "min(72%, 250px)", borderRadius: 8, boxShadow: "0 8px 26px -10px var(--shadow)", border: "1px solid var(--border)" }}
    />
  );
}

function FlagPrompt({ target }) {
  return (
    <PromptCard>
      <FlagImg iso2={target.iso2} alt="Mystery flag" />
    </PromptCard>
  );
}

function SilhouettePrompt({ target }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let on = true; setData(null); setErr(false);
    getSilhouette(target.id, 300)
      .then((r) => { if (on) (r ? setData(r) : setErr(true)); })
      .catch(() => on && setErr(true));
    return () => { on = false; };
  }, [target.id]);
  return (
    <PromptCard tall>
      {data ? (
        <svg viewBox={`0 0 ${data.size} ${data.size}`} width="230" height="230" style={{ animation: "fadeIn .4s ease" }} role="img" aria-label="Mystery country outline">
          <path d={data.d} fill="var(--text)" stroke="var(--accent)" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      ) : err ? (
        <span className="muted" style={{ fontSize: 14 }}>Outline unavailable</span>
      ) : (
        <div style={{ width: 34, height: 34, borderRadius: "50%", border: "3px solid var(--border)", borderTopColor: "var(--accent)", animation: "spin .8s linear infinite" }} />
      )}
    </PromptCard>
  );
}

function LanguagePrompt({ target }) {
  return (
    <PromptCard>
      <div style={{ textAlign: "center" }}>
        <PromptLabel>Spoken in</PromptLabel>
        <FlagImg iso2={target.iso2} alt="Country flag" />
        <div className="muted" style={{ fontSize: 14, marginTop: 14 }}>What language is spoken here?</div>
      </div>
    </PromptCard>
  );
}

function FoodPrompt({ target }) {
  return (
    <PromptCard>
      <div style={{ textAlign: "center" }}>
        <PromptLabel>Cuisine of</PromptLabel>
        <FlagImg iso2={target.iso2} alt="Country flag" />
        <div className="muted" style={{ fontSize: 14, marginTop: 14 }}>What dish comes from here?</div>
      </div>
    </PromptCard>
  );
}

/* ---------- Hint strip ---------- */
function HintStrip({ hints, revealed }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
      {hints.map((h, i) => {
        const open = i < revealed;
        return (
          <div key={h.label} style={{
            display: "flex", alignItems: "center", gap: 6, padding: "7px 11px",
            borderRadius: 999, fontSize: 13, fontWeight: 600,
            border: "var(--card-border)",
            background: open ? "var(--surface)" : "var(--surface-2)",
            color: open ? "var(--text)" : "var(--faint)",
            animation: open ? "pop .25s ease" : "none",
          }}>
            <span className="muted" style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".03em" }}>{h.label}</span>
            {open ? <b style={{ fontWeight: 800 }}>{h.value}</b> : <span>🔒</span>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Mode config ----------
   guessPool() is BOTH the autocomplete/validation pool and the indexable list
   today's target is drawn from. `noun` drives the placeholder + invalid toast.
   hideFlags hides dropdown thumbnails whenever a flag is the clue/answer. */
export const MODE_META = {
  flag: {
    label: "Flag", salt: 1, Prompt: FlagPrompt, guessPool: () => COUNTRIES,
    noun: "country", placeholder: "Guess the country…", hideFlags: true,
    hints: (t) => [
      { label: "Continent", value: t.continent },
      { label: "Population", value: Engine.popBracket(t.pop) },
      { label: "Capital", value: t.capital[0] + "···" },
      { label: "Borders", value: t.neighbors + (t.neighbors === 1 ? " country" : " countries") },
    ],
  },
  silhouette: {
    label: "Shape", salt: 2, Prompt: SilhouettePrompt, guessPool: () => COUNTRIES,
    noun: "country", placeholder: "Guess the country…", hideFlags: false,
    hints: (t) => [
      { label: "Continent", value: t.continent },
      { label: "Population", value: Engine.popBracket(t.pop) },
      { label: "Area", value: Engine.fmtArea(t.area) },
      { label: "Capital", value: t.capital },
    ],
  },
  language: {
    label: "Language", salt: 3, Prompt: LanguagePrompt, guessPool: () => langPool(),
    noun: "language", placeholder: "Guess the language…", hideFlags: true,
    hints: (t) => [
      { label: "Family", value: t.item.family },
      { label: "Script", value: t.item.script },
      { label: "Speakers", value: t.item.speakers },
      { label: "Continent", value: t.continent },
    ],
  },
  food: {
    label: "Food", salt: 4, Prompt: FoodPrompt, guessPool: () => foodPool(),
    noun: "dish", placeholder: "Guess the dish…", hideFlags: true,
    hints: (t) => [
      { label: "Ingredients", value: t.item.ingredients.join(", ") },
      { label: "Method", value: t.item.method },
      { label: "Origin", value: t.item.period },
      { label: "Continent", value: t.continent },
    ],
  },
};

export function GameScreen({ modeKey, maxGuesses, hintBase, daily, onShowStats, onSolved }) {
  const meta = MODE_META[modeKey];
  const pool = meta.guessPool();
  // Day number drives the shared puzzle #; the AI-curated lineup (when present)
  // overrides which item is today's target, otherwise we use the seeded index.
  const { index: seedIndex, puzzle } = useMemo(() => Engine.dailyIndex(pool.length, meta.salt), [pool.length, meta.salt]);
  const index = useMemo(() => {
    const picked = dailyPickIndex(modeKey, pool, daily);
    return picked >= 0 ? picked : seedIndex;
  }, [modeKey, pool, daily, seedIndex]);
  const target = useMemo(() => ({ ...pool[index], __puzzle: puzzle }), [pool, index, puzzle]);

  const saved = useMemo(() => Store.getGame(modeKey, puzzle), [modeKey, puzzle]);
  const [guesses, setGuesses] = useState(() =>
    saved ? saved.guesses.map((n) => pool.find((p) => p.name === n)).filter(Boolean) : []);
  const [status, setStatus] = useState(saved ? saved.status : "playing");
  const [showResult, setShowResult] = useState(false);
  const [fire, setFire] = useState(false);
  const [toastNode, toast] = useToast();
  const listRef = useRef(null);

  const hints = meta.hints(target);
  const revealed = Math.max(0, Math.min(hints.length, hintBase + guesses.length));

  const onGuess = (item) => {
    if (status !== "playing") return;
    const ng = [...guesses, item];
    setGuesses(ng);
    const won = item.name === target.name;
    const next = won ? "won" : ng.length >= maxGuesses ? "lost" : "playing";
    setStatus(next);
    Store.saveGame(modeKey, { puzzle, guesses: ng.map((g) => g.name), status: next });
    if (next !== "playing") {
      Store.recordResult(modeKey, puzzle, won, ng.length);
      if (won) { setFire(true); setTimeout(() => setFire(false), 2500); }
      setTimeout(() => setShowResult(true), won ? 720 : 480);
      onSolved && onSolved();
    } else {
      toast(`${Engine.fmtKm(Engine.distanceKm(item, target))} away`);
    }
  };

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [guesses.length]);

  const finished = status !== "playing";
  const left = maxGuesses - guesses.length;

  return (
    <div style={{ padding: "4px var(--step) 20px", animation: "fadeIn .25s ease" }}>
      {fire && <Confetti fire={fire} />}
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "6px 2px 12px" }}>
        <h2 style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em", margin: 0 }}>{meta.label} Challenge</h2>
        <span className="mono muted" style={{ fontSize: 13 }}>#{puzzle}</span>
      </div>

      <meta.Prompt target={target} />
      <HintStrip hints={hints} revealed={revealed} />

      {!finished && (
        <div style={{ marginBottom: 14 }}>
          <GuessInput
            pool={pool}
            exclude={guesses.map((g) => g.name)}
            onGuess={onGuess}
            onInvalid={(msg) => toast(msg)}
            disabled={finished}
            placeholder={meta.placeholder}
            hideFlags={meta.hideFlags}
            noun={meta.noun}
          />
          <div className="muted" style={{ fontSize: 12.5, fontWeight: 600, textAlign: "center", marginTop: 9 }}>
            {left} {left === 1 ? "guess" : "guesses"} left
          </div>
        </div>
      )}

      <div ref={listRef} style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: finished ? "none" : 320, overflowY: "auto" }}>
        {guesses.map((g, i) => (
          <GuessRow key={i} guess={g} target={target} exact={g.name === target.name} index={i} />
        ))}
      </div>

      {finished && (
        <button onClick={() => setShowResult(true)} style={{
          width: "100%", marginTop: 16, padding: "14px", borderRadius: "var(--radius-sm)",
          background: status === "won" ? "var(--accent)" : "var(--surface-2)",
          color: status === "won" ? "var(--accent-ink)" : "var(--text)",
          fontWeight: 800, fontSize: 15, border: status === "won" ? "none" : "var(--card-border)",
        }}>
          {status === "won" ? `Solved in ${guesses.length} — view & share` : "View answer & share"}
        </button>
      )}

      {toastNode}
      {showResult && (
        <ResultOverlay
          modeKey={modeKey} label={meta.label} target={target}
          guesses={guesses} won={status === "won"} maxGuesses={maxGuesses}
          onClose={() => setShowResult(false)} onShowStats={() => { setShowResult(false); onShowStats(); }}
        />
      )}
    </div>
  );
}

/* ---------- Home / mode select ---------- */
const HOME_MODES = [
  { key: "flag", label: "Flag", icon: "🏳️", desc: "Name the country from its flag" },
  { key: "silhouette", label: "Shape", icon: "🗺️", desc: "Identify the country outline" },
  { key: "language", label: "Language", icon: "💬", desc: "Name the language spoken there" },
  { key: "food", label: "Food", icon: "🍜", desc: "Name the dish from that country" },
];
export function Home({ onPlay, daily }) {
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  return (
    <div style={{ padding: "10px var(--step) 24px", animation: "fadeIn .25s ease" }}>
      <div style={{ margin: "8px 2px 4px" }}>
        <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{today}</div>
        <h1 style={{ fontSize: 27, fontWeight: 800, letterSpacing: "-0.025em", margin: "4px 0 0" }}>Today&rsquo;s challenges</h1>
        {daily && daily.theme && (
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 7, marginTop: 10,
            padding: "6px 12px", borderRadius: 999, background: "var(--accent-soft)",
            color: "var(--accent)", fontSize: 12.5, fontWeight: 800, letterSpacing: ".01em",
          }}>
            <span>✨</span>{daily.theme}
          </div>
        )}
        {daily && daily.blurb && (
          <div className="muted" style={{ fontSize: 13, marginTop: 8, lineHeight: 1.45 }}>{daily.blurb}</div>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 18 }}>
        {HOME_MODES.map((m) => {
          const meta = MODE_META[m.key];
          const { puzzle } = Engine.dailyIndex(meta.guessPool().length, meta.salt);
          const g = Store.getGame(m.key, puzzle);
          const done = g && g.status !== "playing";
          const won = g && g.status === "won";
          return (
            <button key={m.key} onClick={() => onPlay(m.key)} className="card" style={{
              display: "flex", alignItems: "center", gap: 14, padding: "16px 16px", textAlign: "left",
              cursor: "pointer", color: "var(--text)", transition: "transform .12s, box-shadow .2s",
            }}
              onMouseDown={(e) => (e.currentTarget.style.transform = "scale(.985)")}
              onMouseUp={(e) => (e.currentTarget.style.transform = "")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "")}
            >
              <div style={{ width: 46, height: 46, borderRadius: 12, background: "var(--accent-soft)", display: "grid", placeItems: "center", fontSize: 24, flexShrink: 0 }}>{m.icon}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: 16.5, whiteSpace: "nowrap" }}>{m.label} Challenge</span>
                  {done && <span style={{ fontSize: 12, fontWeight: 800, color: won ? "var(--accent)" : "var(--muted)" }}>{won ? `✓ ${g.guesses.length}` : "done"}</span>}
                </div>
                <div className="muted" style={{ fontSize: 13.5, marginTop: 2 }}>{m.desc}</div>
              </div>
              <span style={{ fontSize: 20, color: "var(--faint)" }}>{done ? "↻" : "›"}</span>
            </button>
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: 12.5, textAlign: "center", marginTop: 22, lineHeight: 1.5 }}>
        New puzzles every day at midnight UTC.<br />Everyone gets the same challenge.
      </p>
    </div>
  );
}
