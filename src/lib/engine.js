/* Worldle+ engine — geometry, daily seeding, formatting, share cards. */
const R = 6371; // km
const toRad = (d) => (d * Math.PI) / 180;
const toDeg = (r) => (r * 180) / Math.PI;

// Great-circle distance in km
export function distanceKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const la1 = toRad(a.lat), la2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Initial bearing a->b, 0..360 (0 = North)
export function bearing(a, b) {
  const la1 = toRad(a.lat), la2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

// Map a bearing to one of 8 compass arrows
const ARROWS = ["⬆️", "↗️", "➡️", "↘️", "⬇️", "↙️", "⬅️", "↖️"];
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export function arrowFor(b) {
  const i = Math.round(b / 45) % 8;
  return { arrow: ARROWS[i], compass: COMPASS[i], deg: b };
}

// Proximity 0..1 — 1 means exact. Earth half-circumference ~20015 km.
export const MAX = 20015;
export function proximity(km) {
  return Math.max(0, 1 - km / MAX);
}

// 5 emoji squares representing proximity (Worldle-style)
export function proximitySquares(prox) {
  const full = Math.floor(prox * 5);
  const frac = prox * 5 - full;
  let s = "";
  for (let i = 0; i < 5; i++) {
    if (i < full) s += "🟩";
    else if (i === full && frac >= 0.5) s += "🟨";
    else s += "⬜";
  }
  return s;
}

// Deterministic daily index — same for everyone, no repeat within `len`.
function dayNumber(epochDay) {
  // days since 2024-01-01
  const base = Date.UTC(2024, 0, 1) / 86400000;
  return Math.floor(epochDay - base);
}
function todayEpochDay() {
  return Math.floor(Date.now() / 86400000);
}
// hashed seed from the day number -> picks an index, offset by mode so modes differ
export function dailyIndex(len, modeSalt) {
  const n = dayNumber(todayEpochDay());
  let seed = (n * 2654435761 + modeSalt * 40503) >>> 0;
  // hash
  seed = (seed ^ (seed >>> 15)) * 2246822507 >>> 0;
  seed = (seed ^ (seed >>> 13)) * 3266489909 >>> 0;
  seed = (seed ^ (seed >>> 16)) >>> 0;
  return { index: seed % len, puzzle: n + 1 };
}

// Formatting helpers
export function fmtKm(km) {
  if (km < 1) return "0 km";
  if (km >= 1000) return Math.round(km).toLocaleString() + " km";
  return Math.round(km) + " km";
}
export function fmtPop(p) {
  if (p >= 1e9) return (p / 1e9).toFixed(2).replace(/\.?0+$/, "") + "B";
  if (p >= 1e6) return (p / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
  if (p >= 1e3) return Math.round(p / 1e3) + "K";
  return "" + p;
}
export function popBracket(p) {
  if (p >= 1e9) return "Over 1 billion";
  if (p >= 1e8) return "100M – 1B";
  if (p >= 5e7) return "50M – 100M";
  if (p >= 2e7) return "20M – 50M";
  if (p >= 1e7) return "10M – 20M";
  if (p >= 5e6) return "5M – 10M";
  if (p >= 1e6) return "1M – 5M";
  return "Under 1M";
}
export function fmtArea(a) {
  return a.toLocaleString() + " km²";
}

export const Engine = {
  distanceKm, bearing, arrowFor, proximity, proximitySquares,
  dailyIndex, fmtKm, fmtPop, popBracket, fmtArea, MAX,
};
