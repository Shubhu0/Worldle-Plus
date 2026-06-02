/* Worldle+ shared UI atoms. */
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Engine } from "../lib/engine.js";

/* Proximity -> heat color (red -> amber -> green) */
export function proxColor(p) {
  const hue = Math.round(p * 132); // 0 red .. 132 green
  return `hsl(${hue} 64% 45%)`;
}

/* ---------- Toast ---------- */
export function useToast() {
  const [msg, setMsg] = useState(null);
  const timer = useRef(null);
  const show = useCallback((m) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 1800);
  }, []);
  const node = msg ? (
    <div style={{
      position: "fixed", left: "50%", top: 74, transform: "translateX(-50%)",
      background: "var(--text)", color: "var(--bg)", padding: "10px 16px",
      borderRadius: 10, fontWeight: 700, fontSize: 14, zIndex: 60,
      boxShadow: "0 10px 30px -10px rgba(0,0,0,.4)", animation: "slideUp .2s ease",
    }}>{msg}</div>
  ) : null;
  return [node, show];
}

/* ---------- Autocomplete guess input ---------- */
export function GuessInput({ pool, exclude, onGuess, onInvalid, disabled, placeholder, hideFlags, noun }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const boxRef = useRef(null);
  const what = noun || "country";

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const ex = new Set(exclude || []);
    return pool
      .filter((p) => !ex.has(p.name) && p.name.toLowerCase().includes(t))
      .sort((a, b) => a.name.toLowerCase().indexOf(t) - b.name.toLowerCase().indexOf(t))
      .slice(0, 6);
  }, [q, pool, exclude]);

  useEffect(() => { setHi(0); }, [q]);
  useEffect(() => {
    const onDoc = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const pick = (item) => {
    if (!item) return;
    onGuess(item);
    setQ(""); setOpen(false);
  };

  // Free-text submit: accept any typed text, but only a valid option for THIS
  // challenge counts. Invalid input is rejected (no guess consumed).
  const submit = () => {
    const text = q.trim();
    if (!text) return;
    const exact = pool.find((p) => p.name.toLowerCase() === text.toLowerCase());
    if (exact) {
      if ((exclude || []).includes(exact.name)) { onInvalid && onInvalid(`Already guessed ${exact.name}`); return; }
      pick(exact); return;
    }
    // If they were tabbing through suggestions, take the highlighted one.
    if (open && results.length) { pick(results[hi]); return; }
    onInvalid && onInvalid(`"${text}" isn't a valid ${what}`);
  };

  const onKey = (e) => {
    if (e.key === "ArrowDown" && open && results.length) { e.preventDefault(); setHi((h) => Math.min(h + 1, results.length - 1)); }
    else if (e.key === "ArrowUp" && open && results.length) { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); submit(); }
    else if (e.key === "Escape") setOpen(false);
  };

  const ready = !disabled && !!q.trim();
  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={q}
          disabled={disabled}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={placeholder || "Type a country…"}
          aria-label={placeholder || "Guess"}
          autoComplete="off"
          style={{
            flex: 1, padding: "13px 15px", fontSize: 16, fontFamily: "inherit",
            border: "var(--card-border)", background: "var(--surface)", color: "var(--text)",
            borderRadius: "var(--radius-sm)", outline: "none",
          }}
        />
        <button
          onClick={submit}
          disabled={!ready}
          style={{
            padding: "0 18px", border: "none", borderRadius: "var(--radius-sm)",
            background: ready ? "var(--accent)" : "var(--tile-empty)",
            color: ready ? "var(--accent-ink)" : "var(--faint)",
            fontWeight: 800, fontSize: 15, letterSpacing: "0.01em",
            transition: "background .15s",
          }}
        >Guess</button>
      </div>
      {open && results.length > 0 && (
        <ul style={{
          listStyle: "none", margin: "6px 0 0", padding: 6, position: "absolute",
          left: 0, right: 0, zIndex: 30, background: "var(--surface)",
          border: "var(--card-border)", borderRadius: "var(--radius-sm)",
          boxShadow: "0 14px 36px -14px var(--shadow)", maxHeight: 280, overflowY: "auto",
        }}>
          {results.map((r, i) => (
            <li key={r.name}>
              <button
                onMouseEnter={() => setHi(i)}
                onClick={() => pick(r)}
                style={{
                  width: "100%", textAlign: "left", display: "flex", alignItems: "center",
                  gap: 10, padding: "10px 11px", border: "none", borderRadius: 8,
                  background: i === hi ? "var(--accent-soft)" : "transparent",
                  color: "var(--text)", fontSize: 15, fontWeight: 600,
                }}
              >
                {!hideFlags && r.iso2 && <img src={`https://flagcdn.com/24x18/${r.iso2}.png`} width="24" height="18" alt="" style={{ borderRadius: 2, flexShrink: 0 }} />}
                <span>{r.name}</span>
                {r.country && <span className="muted" style={{ fontSize: 12, marginLeft: "auto" }}>{r.country}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Guess row (proximity feedback) ---------- */
export function GuessRow({ guess, target, exact, index }) {
  const d = exact ? 0 : Engine.distanceKm(guess, target);
  const prox = exact ? 1 : Engine.proximity(d);
  const b = exact ? null : Engine.arrowFor(Engine.bearing(guess, target));
  const pct = Math.round(prox * 100);
  return (
    <div style={{
      position: "relative", display: "flex", alignItems: "center", gap: 10,
      padding: "12px 14px", borderRadius: "var(--radius-sm)", overflow: "hidden",
      border: "var(--card-border)", background: "var(--surface)",
      animation: `pop .28s ${index * 0.02}s both`,
    }}>
      <div style={{
        position: "absolute", inset: 0, width: `${pct}%`,
        background: exact ? "var(--accent)" : proxColor(prox),
        opacity: exact ? 0.16 : 0.13, transition: "width .5s ease",
      }} />
      {guess.iso2 && <img src={`https://flagcdn.com/24x18/${guess.iso2}.png`} width="24" height="18" alt="" style={{ borderRadius: 2, position: "relative", flexShrink: 0 }} />}
      <span style={{ position: "relative", fontWeight: 700, fontSize: 15, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {guess.name}
      </span>
      <span className="mono" style={{ position: "relative", fontSize: 13, color: "var(--muted)", minWidth: 64, textAlign: "right" }}>
        {exact ? "—" : Engine.fmtKm(d)}
      </span>
      <span style={{ position: "relative", fontSize: 18, width: 24, textAlign: "center" }}>
        {exact ? "🎉" : b.arrow}
      </span>
      <span className="mono" style={{ position: "relative", fontWeight: 700, fontSize: 14, minWidth: 44, textAlign: "right", color: exact ? "var(--accent)" : "var(--text)" }}>
        {pct}%
      </span>
    </div>
  );
}

/* ---------- Confetti ---------- */
export function Confetti({ fire }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!fire) return;
    const cv = ref.current; const ctx = cv.getContext("2d");
    const W = cv.width = cv.offsetWidth; const H = cv.height = cv.offsetHeight;
    const colors = ["#16a34a", "#eab308", "#2563eb", "#e11d48", "#a855f7", "#f97316"];
    const N = 140;
    const parts = Array.from({ length: N }, () => ({
      x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.32,
      vx: (Math.random() - 0.5) * 12, vy: Math.random() * -9 - 4,
      r: Math.random() * 6 + 3, c: colors[(Math.random() * colors.length) | 0],
      a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3,
    }));
    let raf, t = 0;
    const tick = () => {
      t++; ctx.clearRect(0, 0, W, H);
      parts.forEach((p) => {
        p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.a += p.va; p.vx *= 0.99;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 120);
        ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6); ctx.restore();
      });
      if (t < 120) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [fire]);
  return <canvas ref={ref} style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 50 }} />;
}
